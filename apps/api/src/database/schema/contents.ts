import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { CONTENT_TYPES, type ContentType } from "@mindmark/shared";
import { createdAt, id, updatedAt } from "./columns.js";
import { users } from "./users.js";

// A Postgres enum built from the shared list: values can be added later with a
// migration; removing one is harder, so only add types we are sure about.
export const contentType = pgEnum("content_type", CONTENT_TYPES);

export type { ContentType };

/** A saved link, shown as a card. */
export const contents = pgTable(
  "contents",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: contentType("type").notNull(),
    title: text("title").notNull(),
    // Exactly as the user gave it; this is what gets opened.
    url: text("url").notNull(),
    // Cleaned copy, only for spotting duplicates (see contents/url.ts).
    normalizedUrl: text("normalized_url").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Listing a user's cards, newest first, page by page. id breaks ties
    // between cards saved in the same millisecond.
    index("contents_user_id_created_at_id_idx").on(
      t.userId,
      t.createdAt.desc(),
      t.id.desc(),
    ),
    // A user can't save the same link twice. Decided here, atomically, so
    // two saves at the same moment can't both get through.
    unique("contents_user_id_normalized_url_key").on(t.userId, t.normalizedUrl),
    // Lets content_tags reference (id, user_id) together, so a card can only
    // get tags of the same user. See content_tags.
    unique("contents_id_user_id_key").on(t.id, t.userId),
    check(
      "contents_title_length",
      sql`char_length(btrim(${t.title})) between 1 and 300`,
    ),
    check("contents_url_length", sql`char_length(${t.url}) between 1 and 2048`),
    // Only web links: a "javascript:" link would run code when clicked.
    check("contents_url_http", sql`${t.url} ~* '^https?://'`),
  ],
);

export type Content = typeof contents.$inferSelect;
export type NewContent = typeof contents.$inferInsert;
