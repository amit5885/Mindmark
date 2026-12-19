import type { INestApplication } from "@nestjs/common";
import { eq } from "drizzle-orm";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { contents, tags, users } from "../src/database/schema/index.js";
import { createTestApp } from "./test-app.js";
import { connectTestDb, truncateAll, type TestDb } from "./test-db.js";

const CONTENTS = "/api/v1/contents";
const VIDEO = "https://www.youtube.com/watch?v=abc123";

interface Card {
  id: string;
  url: string;
  type: string;
  title: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

describe("contents (e2e)", () => {
  let app: INestApplication;
  let t: TestDb;
  let alice: TestAgent;
  let bob: TestAgent;

  beforeAll(async () => {
    app = await createTestApp();
    t = connectTestDb();
  });
  afterAll(async () => {
    await app.close();
    await t.pool.end();
  });
  beforeEach(async () => {
    await truncateAll(t.db);
    alice = await signedIn("alice@example.com");
    bob = await signedIn("bob@example.com");
  });

  async function signedIn(email: string): Promise<TestAgent> {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post("/api/v1/auth/signup")
      .send({ email, password: "password-123", displayName: email.split("@")[0] })
      .expect(201);
    return agent;
  }

  async function save(agent: TestAgent, body: object): Promise<Card> {
    const res = await agent.post(CONTENTS).send(body).expect(201);
    return res.body.content as Card;
  }

  async function userId(email: string): Promise<string> {
    const [row] = await t.db.select({ id: users.id }).from(users).where(eq(users.email, email));
    return row!.id;
  }

  it("requires sign-in for every route", async () => {
    const anon = request(app.getHttpServer());
    const id = "3f2b8c1e-9d4a-4b6f-8e2d-1a2b3c4d5e6f";
    await anon.get(CONTENTS).expect(401);
    await anon.post(CONTENTS).send({ url: VIDEO, title: "x" }).expect(401);
    await anon.get(`${CONTENTS}/${id}`).expect(401);
    await anon.patch(`${CONTENTS}/${id}`).send({ title: "x" }).expect(401);
    await anon.delete(`${CONTENTS}/${id}`).expect(401);
    await anon.get("/api/v1/tags").expect(401);
  });

  describe("saving", () => {
    it("saves a card, detects its type, and returns it", async () => {
      const res = await alice
        .post(CONTENTS)
        .send({ url: VIDEO, title: "  A video  ", tags: ["AI", "ai", "Videos"] })
        .expect(201);
      expect(res.body).toEqual({
        content: {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          url: VIDEO,
          type: "youtube",
          title: "A video",
          tags: ["AI", "Videos"],
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      });
      // The cleaned link is internal.
      expect(JSON.stringify(res.body)).not.toContain("normalized");
    });

    it("uses the type the user chose over the detected one", async () => {
      const card = await save(alice, { url: VIDEO, title: "x", type: "article" });
      expect(card.type).toBe("article");
    });

    it("refuses a link that is already saved, matched after cleanup", async () => {
      const first = await save(alice, { url: VIDEO, title: "x" });
      const res = await alice
        .post(CONTENTS)
        .send({ url: "https://youtube.com/watch?v=abc123&utm_source=share#t", title: "again" })
        .expect(409);
      expect(res.body).toEqual({
        statusCode: 409,
        error: "Conflict",
        message: "You already saved this link",
        details: { existingId: first.id },
      });
    });

    it("lets different users save the same link", async () => {
      await save(alice, { url: VIDEO, title: "x" });
      await save(bob, { url: VIDEO, title: "x" });
    });

    it("saves exactly one card when the same link is saved five times at once", async () => {
      const results = await Promise.all(
        Array.from({ length: 5 }, () => alice.post(CONTENTS).send({ url: VIDEO, title: "x" })),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
      expect(await t.db.select().from(contents)).toHaveLength(1);
    });

    it("refuses links that aren't http(s), with the standard error body", async () => {
      const res = await alice
        .post(CONTENTS)
        .send({ url: "javascript:alert(document.cookie)", title: "x" })
        .expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        error: "Bad Request",
        message: "Validation failed",
        details: [
          { field: "url", message: "Enter a full web link starting with http:// or https://" },
        ],
      });
    });

    it("creates a new tag once when several cards use it at the same moment", async () => {
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          alice
            .post(CONTENTS)
            .send({ url: `https://example.com/${i}`, title: `${i}`, tags: ["brand-new"] }),
        ),
      );
      expect(results.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
      expect(results.every((r) => r.body.content.tags[0] === "brand-new")).toBe(true);
      expect(await t.db.select().from(tags)).toHaveLength(1);
    });

    it("reuses a tag across cards, keeping its first spelling", async () => {
      await save(alice, { url: "https://example.com/1", title: "1", tags: ["AI"] });
      const second = await save(alice, { url: "https://example.com/2", title: "2", tags: ["ai"] });
      expect(second.tags).toEqual(["AI"]);
      expect(await t.db.select().from(tags)).toHaveLength(1);
    });
  });

  describe("reading one card", () => {
    it("returns the owner's card", async () => {
      const card = await save(alice, { url: VIDEO, title: "x", tags: ["b", "A"] });
      const res = await alice.get(`${CONTENTS}/${card.id}`).expect(200);
      expect(res.body.content).toEqual({ ...card, tags: ["A", "b"] });
    });

    it("answers 404 for another user's card, a missing one, and a malformed id", async () => {
      const card = await save(alice, { url: VIDEO, title: "x" });
      for (const id of [card.id, "3f2b8c1e-9d4a-4b6f-8e2d-1a2b3c4d5e6f", "not-an-id", "1"]) {
        const res = await bob.get(`${CONTENTS}/${id}`).expect(404);
        expect(res.body.message).toBe("Card not found");
      }
    });
  });

  describe("listing", () => {
    it("lists only the user's own cards, newest first", async () => {
      await save(alice, { url: "https://example.com/1", title: "first" });
      await save(alice, { url: "https://example.com/2", title: "second" });
      await save(bob, { url: "https://example.com/3", title: "bob's" });
      const res = await alice.get(CONTENTS).expect(200);
      expect(res.body.items.map((c: Card) => c.title)).toEqual(["second", "first"]);
      expect(res.body.nextCursor).toBeNull();
    });

    it("pages through cards saved in the same millisecond, each exactly once", async () => {
      // 120 cards in one INSERT: all get the same created_at, so only the id
      // keeps the order stable. A paging bug shows up as missing/repeated cards.
      const owner = await userId("alice@example.com");
      await t.db.insert(contents).values(
        Array.from({ length: 120 }, (_, i) => ({
          userId: owner,
          type: "article" as const,
          title: `card ${i}`,
          url: `https://example.com/${i}`,
          normalizedUrl: `https://example.com/${i}`,
        })),
      );

      const seen: string[] = [];
      const pageSizes: number[] = [];
      let cursor: string | null = null;
      do {
        const res: request.Response = await alice
          .get(CONTENTS)
          .query(cursor ? { cursor } : {})
          .expect(200);
        pageSizes.push(res.body.items.length);
        seen.push(...res.body.items.map((c: Card) => c.id));
        cursor = res.body.nextCursor;
      } while (cursor);

      expect(pageSizes).toEqual([50, 50, 20]);
      expect(new Set(seen).size).toBe(120);
      expect(seen).toEqual([...seen].sort().reverse()); // same time: id descending
    });

    it("neither skips nor repeats cards when new ones are saved between pages", async () => {
      for (let i = 0; i < 5; i++) {
        await save(alice, { url: `https://example.com/old-${i}`, title: `old ${i}` });
      }
      const first = await alice.get(CONTENTS).query({ limit: 2 }).expect(200);
      await save(alice, { url: "https://example.com/new", title: "new" });

      const titles = first.body.items.map((c: Card) => c.title);
      let cursor: string | null = first.body.nextCursor;
      while (cursor) {
        const res: request.Response = await alice.get(CONTENTS).query({ limit: 2, cursor }).expect(200);
        titles.push(...res.body.items.map((c: Card) => c.title));
        cursor = res.body.nextCursor;
      }
      expect(titles).toEqual(["old 4", "old 3", "old 2", "old 1", "old 0"]);
    });

    it("filters by tag (ignoring case) and by type", async () => {
      await save(alice, { url: VIDEO, title: "video", tags: ["AI"] });
      await save(alice, { url: "https://x.com/a/status/1", title: "tweet", tags: ["ai"] });
      await save(alice, { url: "https://example.com", title: "article", tags: ["other"] });
      await save(bob, { url: "https://example.com/b", title: "bob ai", tags: ["ai"] });

      const byTag = await alice.get(CONTENTS).query({ tag: "Ai" }).expect(200);
      expect(byTag.body.items.map((c: Card) => c.title).sort()).toEqual(["tweet", "video"]);

      const byType = await alice.get(CONTENTS).query({ type: "twitter" }).expect(200);
      expect(byType.body.items.map((c: Card) => c.title)).toEqual(["tweet"]);

      const both = await alice.get(CONTENTS).query({ tag: "ai", type: "youtube" }).expect(200);
      expect(both.body.items.map((c: Card) => c.title)).toEqual(["video"]);
    });

    it("refuses a cursor it didn't make", async () => {
      const res = await alice.get(CONTENTS).query({ cursor: "made-up" }).expect(400);
      expect(res.body.message).toBe("Invalid cursor");
    });
  });

  describe("editing", () => {
    it("changes title, type and tags, and moves updatedAt", async () => {
      const card = await save(alice, { url: VIDEO, title: "old", tags: ["a", "b"] });
      const res = await alice
        .patch(`${CONTENTS}/${card.id}`)
        .send({ title: "new", type: "article", tags: ["c"] })
        .expect(200);
      expect(res.body.content).toMatchObject({ title: "new", type: "article", tags: ["c"], url: VIDEO });
      expect(Date.parse(res.body.content.updatedAt)).toBeGreaterThan(Date.parse(card.updatedAt));
      expect(res.body.content.createdAt).toBe(card.createdAt);
    });

    it("leaves fields that aren't sent as they were; tags: [] removes all tags", async () => {
      const card = await save(alice, { url: VIDEO, title: "keep", tags: ["a"] });
      const titleOnly = await alice.patch(`${CONTENTS}/${card.id}`).send({ title: "renamed" });
      expect(titleOnly.body.content).toMatchObject({ title: "renamed", type: "youtube", tags: ["a"] });
      const cleared = await alice.patch(`${CONTENTS}/${card.id}`).send({ tags: [] });
      expect(cleared.body.content.tags).toEqual([]);
    });

    it("refuses to change the link", async () => {
      const card = await save(alice, { url: VIDEO, title: "x" });
      const res = await alice
        .patch(`${CONTENTS}/${card.id}`)
        .send({ url: "https://evil.example" })
        .expect(400);
      expect(res.body.details).toEqual([
        { field: "(body)", message: "Only title, type and tags can be changed" },
      ]);
    });

    it("can't edit another user's card", async () => {
      const card = await save(alice, { url: VIDEO, title: "mine" });
      await bob.patch(`${CONTENTS}/${card.id}`).send({ title: "hacked" }).expect(404);
      const res = await alice.get(`${CONTENTS}/${card.id}`);
      expect(res.body.content.title).toBe("mine");
    });
  });

  describe("deleting", () => {
    it("deletes the card", async () => {
      const card = await save(alice, { url: VIDEO, title: "x" });
      await alice.delete(`${CONTENTS}/${card.id}`).expect(204);
      await alice.get(`${CONTENTS}/${card.id}`).expect(404);
      await alice.delete(`${CONTENTS}/${card.id}`).expect(404);
    });

    it("can't delete another user's card", async () => {
      const card = await save(alice, { url: VIDEO, title: "x" });
      await bob.delete(`${CONTENTS}/${card.id}`).expect(404);
      await alice.get(`${CONTENTS}/${card.id}`).expect(200);
    });

    it("frees the link to be saved again", async () => {
      const card = await save(alice, { url: VIDEO, title: "x" });
      await alice.delete(`${CONTENTS}/${card.id}`).expect(204);
      await save(alice, { url: VIDEO, title: "again" });
    });
  });

  describe("tags", () => {
    it("lists the user's tags with card counts, including unused ones", async () => {
      const card = await save(alice, { url: VIDEO, title: "x", tags: ["videos", "AI"] });
      await save(alice, { url: "https://example.com", title: "y", tags: ["ai"] });
      await alice.patch(`${CONTENTS}/${card.id}`).send({ tags: ["AI"] });
      await save(bob, { url: VIDEO, title: "x", tags: ["bob-only"] });

      const res = await alice.get("/api/v1/tags").expect(200);
      expect(res.body).toEqual({
        tags: [
          { name: "AI", count: 2 },
          { name: "videos", count: 0 },
        ],
      });
    });
  });
});
