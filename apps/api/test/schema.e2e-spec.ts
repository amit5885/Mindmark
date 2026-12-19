import { count, eq } from "drizzle-orm";
import {
  contentTags,
  contents,
  shareLinks,
  tags,
  users,
} from "../src/database/schema/index.js";
import { connectTestDb, truncateAll, type TestDb } from "./test-db.js";

// These tests check the rules the database itself enforces, whatever the
// application code does. Each failure is matched by Postgres error code and
// constraint name, so a test can't pass for the wrong reason.
const UNIQUE = "23505";
const FOREIGN_KEY = "23503";
const CHECK = "23514";
const INVALID_VALUE = "22P02";

async function expectDbError(
  query: PromiseLike<unknown>,
  code: string,
  constraint?: string,
): Promise<void> {
  const error = await Promise.resolve(query).then(
    () => {
      throw new Error("expected the database to reject this query");
    },
    (e: unknown) => e,
  );
  // Drizzle wraps the driver error; the Postgres details are on `cause`.
  const pgError = ((error as Error).cause ?? error) as {
    code?: string;
    constraint?: string;
  };
  expect(pgError.code).toBe(code);
  if (constraint) expect(pgError.constraint).toBe(constraint);
}

describe("database schema", () => {
  let t: TestDb;

  beforeAll(() => {
    t = connectTestDb();
  });
  afterAll(async () => {
    await t.pool.end();
  });
  beforeEach(async () => {
    await truncateAll(t.db);
  });

  async function createUser(email = "amit@example.com") {
    const [user] = await t.db
      .insert(users)
      .values({ email, displayName: "Amit", passwordHash: "hash" })
      .returning();
    return user!;
  }

  async function createContent(userId: string) {
    const [content] = await t.db
      .insert(contents)
      .values({
        userId,
        type: "youtube",
        title: "A video",
        url: "https://youtube.com/watch?v=1",
        normalizedUrl: "https://youtube.com/watch?v=1",
      })
      .returning();
    return content!;
  }

  async function createTag(userId: string, name = "ai") {
    const [tag] = await t.db.insert(tags).values({ userId, name }).returning();
    return tag!;
  }

  describe("users", () => {
    it("creates a user with a random id and timestamps", async () => {
      const user = await createUser();
      expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it("rejects a second account with the same email", async () => {
      await createUser("amit@example.com");
      await expectDbError(
        t.db.insert(users).values({
          email: "amit@example.com",
          displayName: "Other",
          passwordHash: "hash",
        }),
        UNIQUE,
        "users_email_unique",
      );
    });

    it("rejects an email that is not lowercase", async () => {
      await expectDbError(
        t.db.insert(users).values({
          email: "Amit@Example.com",
          displayName: "Amit",
          passwordHash: "hash",
        }),
        CHECK,
        "users_email_lowercase",
      );
    });

    it.each(["", "x".repeat(51)])(
      "rejects a display name of length %#",
      async (displayName) => {
        await expectDbError(
          t.db.insert(users).values({
            email: "a@b.co",
            displayName,
            passwordHash: "hash",
          }),
          CHECK,
          "users_display_name_length",
        );
      },
    );

    it("moves updated_at forward on update", async () => {
      const user = await createUser();
      await new Promise((resolve) => setTimeout(resolve, 10));
      const [updated] = await t.db
        .update(users)
        .set({ displayName: "Amit R" })
        .where(eq(users.id, user.id))
        .returning();
      expect(updated!.updatedAt.getTime()).toBeGreaterThan(
        user.updatedAt.getTime(),
      );
    });
  });

  describe("contents", () => {
    it("saves a card for a user", async () => {
      const user = await createUser();
      const content = await createContent(user.id);
      expect(content.userId).toBe(user.id);
      expect(content.type).toBe("youtube");
    });

    it("rejects a card whose user does not exist", async () => {
      await expectDbError(
        t.db.insert(contents).values({
          userId: "00000000-0000-0000-0000-000000000000",
          type: "twitter",
          title: "x",
          url: "https://x.com/a",
          normalizedUrl: "https://x.com/a",
        }),
        FOREIGN_KEY,
        "contents_user_id_users_id_fk",
      );
    });

    it("rejects an unknown card type", async () => {
      const user = await createUser();
      await expectDbError(
        t.db.insert(contents).values({
          userId: user.id,
          // Deliberately invalid (TypeScript would block it), to test the database.
          type: "instagram" as never,
          title: "x",
          url: "https://instagram.com/p/1",
          normalizedUrl: "https://instagram.com/p/1",
        }),
        INVALID_VALUE,
      );
    });

    it("rejects saving the same (cleaned) link twice for one user", async () => {
      const user = await createUser();
      await createContent(user.id);
      await expectDbError(
        t.db.insert(contents).values({
          userId: user.id,
          type: "youtube",
          title: "Same video again",
          url: "https://www.youtube.com/watch?v=1",
          normalizedUrl: "https://youtube.com/watch?v=1",
        }),
        UNIQUE,
        "contents_user_id_normalized_url_key",
      );
    });

    it("lets two users save the same link", async () => {
      const a = await createUser("a@example.com");
      const b = await createUser("b@example.com");
      await createContent(a.id);
      await expect(createContent(b.id)).resolves.toMatchObject({ userId: b.id });
    });

    it.each(["javascript:alert(1)", "ftp://example.com/x", "example.com"])(
      "rejects a link that isn't http(s): %s",
      async (url) => {
        const user = await createUser();
        await expectDbError(
          t.db
            .insert(contents)
            .values({ userId: user.id, type: "article", title: "x", url, normalizedUrl: url }),
          CHECK,
          "contents_url_http",
        );
      },
    );

    it("stores timestamps with millisecond precision", async () => {
      const user = await createUser();
      const content = await createContent(user.id);
      const { rows } = await t.pool.query<{ exact: string }>(
        "SELECT to_char(created_at, 'US') AS exact FROM contents WHERE id = $1",
        [content.id],
      );
      expect(Number(rows[0]!.exact) % 1000).toBe(0);
    });

    it("rejects a blank title", async () => {
      const user = await createUser();
      await expectDbError(
        t.db.insert(contents).values({
          userId: user.id,
          type: "article",
          title: "   ",
          url: "https://example.com",
          normalizedUrl: "https://example.com",
        }),
        CHECK,
        "contents_title_length",
      );
    });

    it("rejects a URL longer than 2048 characters", async () => {
      const user = await createUser();
      await expectDbError(
        t.db.insert(contents).values({
          userId: user.id,
          type: "article",
          title: "Long",
          url: `https://example.com/${"a".repeat(2048)}`,
          normalizedUrl: `https://example.com/${"a".repeat(2048)}`,
        }),
        CHECK,
        "contents_url_length",
      );
    });
  });

  describe("tags", () => {
    it("treats tag names as the same regardless of case, per user", async () => {
      const user = await createUser();
      await createTag(user.id, "AI");
      await expectDbError(
        t.db.insert(tags).values({ userId: user.id, name: "ai" }),
        UNIQUE,
        "tags_user_id_name_key",
      );
    });

    it("lets two users each have a tag with the same name", async () => {
      const a = await createUser("a@example.com");
      const b = await createUser("b@example.com");
      await createTag(a.id, "ai");
      await expect(createTag(b.id, "ai")).resolves.toMatchObject({ name: "ai" });
    });

    it("rejects a blank tag name", async () => {
      const user = await createUser();
      await expectDbError(
        t.db.insert(tags).values({ userId: user.id, name: " " }),
        CHECK,
        "tags_name_length",
      );
    });
  });

  describe("content_tags", () => {
    it("tags a card with the owner's own tag", async () => {
      const user = await createUser();
      const content = await createContent(user.id);
      const tag = await createTag(user.id);
      await t.db
        .insert(contentTags)
        .values({ contentId: content.id, tagId: tag.id, userId: user.id });
      const [row] = await t.db.select({ n: count() }).from(contentTags);
      expect(row!.n).toBe(1);
    });

    it("rejects tagging a card with another user's tag", async () => {
      const owner = await createUser("owner@example.com");
      const other = await createUser("other@example.com");
      const content = await createContent(owner.id);
      const otherTag = await createTag(other.id);
      await expectDbError(
        t.db.insert(contentTags).values({
          contentId: content.id,
          tagId: otherTag.id,
          userId: owner.id,
        }),
        FOREIGN_KEY,
        "content_tags_tag_fk",
      );
    });

    it("rejects tagging another user's card, even with a matching user_id", async () => {
      const owner = await createUser("owner@example.com");
      const other = await createUser("other@example.com");
      const content = await createContent(owner.id);
      const otherTag = await createTag(other.id);
      await expectDbError(
        t.db.insert(contentTags).values({
          contentId: content.id,
          tagId: otherTag.id,
          userId: other.id,
        }),
        FOREIGN_KEY,
        "content_tags_content_fk",
      );
    });

    it("rejects adding the same tag to a card twice", async () => {
      const user = await createUser();
      const content = await createContent(user.id);
      const tag = await createTag(user.id);
      const row = { contentId: content.id, tagId: tag.id, userId: user.id };
      await t.db.insert(contentTags).values(row);
      await expectDbError(
        t.db.insert(contentTags).values(row),
        UNIQUE,
        "content_tags_content_id_tag_id_pk",
      );
    });
  });

  describe("share_links", () => {
    const token = "a".repeat(24);

    it("allows at most one link per user", async () => {
      const user = await createUser();
      await t.db.insert(shareLinks).values({ userId: user.id, token });
      await expectDbError(
        t.db
          .insert(shareLinks)
          .values({ userId: user.id, token: "b".repeat(24) }),
        UNIQUE,
        "share_links_pkey",
      );
    });

    it("never gives two users the same token", async () => {
      const a = await createUser("a@example.com");
      const b = await createUser("b@example.com");
      await t.db.insert(shareLinks).values({ userId: a.id, token });
      await expectDbError(
        t.db.insert(shareLinks).values({ userId: b.id, token }),
        UNIQUE,
        "share_links_token_unique",
      );
    });

    it("rejects a token shorter than 20 characters", async () => {
      const user = await createUser();
      await expectDbError(
        t.db.insert(shareLinks).values({ userId: user.id, token: "short" }),
        CHECK,
        "share_links_token_length",
      );
    });
  });

  describe("deleting", () => {
    it("deleting a user deletes everything they own, and nothing else", async () => {
      const gone = await createUser("gone@example.com");
      const kept = await createUser("kept@example.com");
      for (const user of [gone, kept]) {
        const content = await createContent(user.id);
        const tag = await createTag(user.id);
        await t.db
          .insert(contentTags)
          .values({ contentId: content.id, tagId: tag.id, userId: user.id });
        await t.db
          .insert(shareLinks)
          .values({ userId: user.id, token: `${user.id}-token` });
      }

      await t.db.delete(users).where(eq(users.id, gone.id));

      for (const table of [contents, tags, contentTags, shareLinks]) {
        const rows = await t.db.select({ userId: table.userId }).from(table);
        expect(rows).toEqual([{ userId: kept.id }]);
      }
    });

    it("deleting a tag removes it from cards but keeps the cards", async () => {
      const user = await createUser();
      const content = await createContent(user.id);
      const tag = await createTag(user.id);
      await t.db
        .insert(contentTags)
        .values({ contentId: content.id, tagId: tag.id, userId: user.id });

      await t.db.delete(tags).where(eq(tags.id, tag.id));

      expect(await t.db.select().from(contentTags)).toEqual([]);
      expect(await t.db.select().from(contents)).toHaveLength(1);
    });

    it("deleting a card removes its tag links but keeps the tags", async () => {
      const user = await createUser();
      const content = await createContent(user.id);
      const tag = await createTag(user.id);
      await t.db
        .insert(contentTags)
        .values({ contentId: content.id, tagId: tag.id, userId: user.id });

      await t.db.delete(contents).where(eq(contents.id, content.id));

      expect(await t.db.select().from(contentTags)).toEqual([]);
      expect(await t.db.select().from(tags)).toHaveLength(1);
    });
  });
});
