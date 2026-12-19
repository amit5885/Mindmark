import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, id } from "./columns.js";
import { contents } from "./contents.js";
import { users } from "./users.js";

/** A user's own tag. Two users can each have a tag called "ai". */
export const tags = pgTable(
  "tags",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Kept as typed ("AI"), but unique per user ignoring case (see below).
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("tags_user_id_name_key").on(t.userId, sql`lower(${t.name})`),
    unique("tags_id_user_id_key").on(t.id, t.userId),
    check("tags_name_length", sql`char_length(btrim(${t.name})) between 1 and 50`),
  ],
);

/**
 * Which card has which tag. user_id is stored here on purpose: both foreign
 * keys include it, so the database itself guarantees a card and its tag
 * belong to the same user, whatever the application code does.
 */
export const contentTags = pgTable(
  "content_tags",
  {
    contentId: uuid("content_id").notNull(),
    tagId: uuid("tag_id").notNull(),
    userId: uuid("user_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.contentId, t.tagId] }),
    foreignKey({
      name: "content_tags_content_fk",
      columns: [t.contentId, t.userId],
      foreignColumns: [contents.id, contents.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "content_tags_tag_fk",
      columns: [t.tagId, t.userId],
      foreignColumns: [tags.id, tags.userId],
    }).onDelete("cascade"),
    // For "all cards with this tag". (content_id lookups use the primary key.)
    index("content_tags_tag_id_idx").on(t.tagId),
  ],
);

export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
