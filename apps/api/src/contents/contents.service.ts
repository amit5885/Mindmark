import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, asc, count, desc, eq, exists, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { isUniqueViolation } from "../common/db-errors.js";
import { DB, type Database } from "../database/database.module.js";
import {
  contentTags,
  contents,
  tags,
  type Content,
  type ContentType,
} from "../database/schema/index.js";
import type {
  CreateContentInput,
  ListContentsQuery,
  UpdateContentInput,
} from "./contents.schemas.js";
import { decodeCursor, encodeCursor } from "./cursor.js";
import { detectContentType, normalizeUrl } from "./url.js";

/** A card as the API returns it. */
export interface ContentView {
  id: string;
  url: string;
  type: ContentType;
  title: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ContentPage {
  items: ContentView[];
  /** Pass as `cursor` to get the next page; null when there are no more. */
  nextCursor: string | null;
}

export interface TagView {
  name: string;
  count: number;
}

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

const NOT_FOUND = "Card not found";

/**
 * Every query is scoped to the signed-in user: another user's card behaves
 * exactly like one that doesn't exist (404), so ids reveal nothing.
 */
@Injectable()
export class ContentsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(userId: string, input: CreateContentInput): Promise<ContentView> {
    const normalizedUrl = normalizeUrl(input.url);
    let id: string;
    try {
      // One transaction: the card and its tags are saved together or not at all.
      id = await this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(contents)
          .values({
            userId,
            url: input.url,
            normalizedUrl,
            title: input.title,
            type: input.type ?? detectContentType(input.url),
          })
          .returning({ id: contents.id });
        await this.setTags(tx, userId, row!.id, input.tags);
        return row!.id;
      });
    } catch (error) {
      if (!isUniqueViolation(error, "contents_user_id_normalized_url_key")) throw error;
      const [existing] = await this.db
        .select({ id: contents.id })
        .from(contents)
        .where(and(eq(contents.userId, userId), eq(contents.normalizedUrl, normalizedUrl)));
      throw new ConflictException({
        message: "You already saved this link",
        details: { existingId: existing?.id ?? null },
      });
    }
    return this.get(userId, id);
  }

  async list(userId: string, query: ListContentsQuery): Promise<ContentPage> {
    const conditions: SQL[] = [eq(contents.userId, userId)];

    if (query.type) conditions.push(eq(contents.type, query.type));

    if (query.tag) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(contentTags)
            .innerJoin(tags, eq(tags.id, contentTags.tagId))
            .where(
              and(
                eq(contentTags.contentId, contents.id),
                sql`lower(${tags.name}) = ${query.tag.toLowerCase()}`,
              ),
            ),
        ),
      );
    }

    if (query.cursor !== undefined) {
      const cursor = decodeCursor(query.cursor);
      if (!cursor) throw new BadRequestException("Invalid cursor");
      // Strictly after the last card of the previous page, newest first.
      conditions.push(
        or(
          lt(contents.createdAt, cursor.createdAt),
          and(eq(contents.createdAt, cursor.createdAt), lt(contents.id, cursor.id)),
        )!,
      );
    }

    // One extra row tells us whether there is a next page.
    const rows = await this.db
      .select()
      .from(contents)
      .where(and(...conditions))
      .orderBy(desc(contents.createdAt), desc(contents.id))
      .limit(query.limit + 1);

    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    return {
      items: await this.withTags(page),
      nextCursor:
        rows.length > query.limit && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.id })
          : null,
    };
  }

  async get(userId: string, id: string): Promise<ContentView> {
    const [row] = await this.db
      .select()
      .from(contents)
      .where(and(eq(contents.id, id), eq(contents.userId, userId)));
    if (!row) throw new NotFoundException(NOT_FOUND);
    const [view] = await this.withTags([row]);
    return view!;
  }

  async update(userId: string, id: string, input: UpdateContentInput): Promise<ContentView> {
    const found = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(contents)
        .set({
          ...(input.title !== undefined && { title: input.title }),
          ...(input.type !== undefined && { type: input.type }),
          // Also when only tags change, so "last edited" stays truthful.
          updatedAt: new Date(),
        })
        .where(and(eq(contents.id, id), eq(contents.userId, userId)))
        .returning({ id: contents.id });
      if (!row) return false;
      if (input.tags !== undefined) await this.setTags(tx, userId, id, input.tags);
      return true;
    });
    if (!found) throw new NotFoundException(NOT_FOUND);
    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    const deleted = await this.db
      .delete(contents)
      .where(and(eq(contents.id, id), eq(contents.userId, userId)))
      .returning({ id: contents.id });
    if (deleted.length === 0) throw new NotFoundException(NOT_FOUND);
  }

  /** The user's tags with how many cards each has, by name. */
  async listTags(userId: string): Promise<TagView[]> {
    return this.db
      .select({ name: tags.name, count: count(contentTags.contentId) })
      .from(tags)
      .leftJoin(contentTags, eq(contentTags.tagId, tags.id))
      .where(eq(tags.userId, userId))
      .groupBy(tags.id, tags.name)
      .orderBy(sql`lower(${tags.name})`);
  }

  /**
   * Makes the card's tags exactly `names`. Missing tags are created; an
   * existing tag keeps its first spelling ("AI" stays "AI" when "ai" is used).
   */
  private async setTags(tx: Tx, userId: string, contentId: string, names: string[]) {
    await tx.delete(contentTags).where(eq(contentTags.contentId, contentId));
    if (names.length === 0) return;

    await tx
      .insert(tags)
      .values(names.map((name) => ({ userId, name })))
      .onConflictDoNothing();
    const found = await tx
      .select({ id: tags.id })
      .from(tags)
      .where(
        and(
          eq(tags.userId, userId),
          inArray(
            sql`lower(${tags.name})`,
            names.map((name) => name.toLowerCase()),
          ),
        ),
      );
    await tx
      .insert(contentTags)
      .values(found.map((tag) => ({ contentId, tagId: tag.id, userId })));
  }

  /** Adds tag names to cards with one query for the whole page (no N+1). */
  private async withTags(rows: Content[]): Promise<ContentView[]> {
    const names = new Map<string, string[]>(rows.map((row) => [row.id, []]));
    if (rows.length > 0) {
      const links = await this.db
        .select({ contentId: contentTags.contentId, name: tags.name })
        .from(contentTags)
        .innerJoin(tags, eq(tags.id, contentTags.tagId))
        .where(inArray(contentTags.contentId, rows.map((row) => row.id)))
        .orderBy(asc(sql`lower(${tags.name})`));
      for (const link of links) names.get(link.contentId)!.push(link.name);
    }
    return rows.map((row) => ({
      id: row.id,
      url: row.url,
      type: row.type,
      title: row.title,
      tags: names.get(row.id)!,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  }
}
