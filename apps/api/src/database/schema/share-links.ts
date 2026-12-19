import { sql } from "drizzle-orm";
import { check, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns.js";
import { users } from "./users.js";

/**
 * A user's public, read-only link to their whole collection. user_id is the
 * primary key, so a user has at most one link. Turning sharing off deletes
 * the row; turning it on again creates a new token, so old links stop working.
 *
 * The token is stored as-is (not hashed) so the owner can see and copy their
 * link again. Trade-off: anyone who can read the database can open shared
 * collections, but those are meant to be public anyway.
 */
export const shareLinks = pgTable(
  "share_links",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [
    // Guards against weak tokens; generation itself is in the share step.
    check("share_links_token_length", sql`char_length(${t.token}) >= 20`),
  ],
);

export type ShareLink = typeof shareLinks.$inferSelect;
