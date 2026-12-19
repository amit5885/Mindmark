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
import { createdAt, id, updatedAt } from "./columns.js";
import { users } from "./users.js";

// A Postgres enum: values can be added later with a migration; removing one
// is harder, so only add types we are sure about.
export const contentType = pgEnum("content_type", [
  "article",
  "document",
  "twitter",
  "youtube",
]);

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
    url: text("url").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Listing a user's cards, newest first, is the most common query.
    index("contents_user_id_created_at_idx").on(t.userId, t.createdAt.desc()),
    // Lets content_tags reference (id, user_id) together, so a card can only
    // get tags of the same user. See content_tags.
    unique("contents_id_user_id_key").on(t.id, t.userId),
    check(
      "contents_title_length",
      sql`char_length(btrim(${t.title})) between 1 and 300`,
    ),
    check("contents_url_length", sql`char_length(${t.url}) between 1 and 2048`),
  ],
);

export type Content = typeof contents.$inferSelect;
export type NewContent = typeof contents.$inferInsert;
