import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt, id } from "./columns.js";
import { users } from "./users.js";

/**
 * One row per logged-in device/browser. The refresh token itself is never
 * stored, only its SHA-256 hash, so a database leak does not leak logins.
 *
 * Each refresh replaces the token (rotation). The previous hash is kept
 * briefly so two tabs refreshing at the same moment are not mistaken for a
 * stolen token being reused; see SessionsService.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    previousTokenHash: text("previous_token_hash"),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // For "log out everywhere", cleanup of a user's expired sessions, and
    // the cascade when a user is deleted.
    index("sessions_user_id_idx").on(t.userId),
    check("sessions_token_hash_format", sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`),
  ],
);

export type Session = typeof sessions.$inferSelect;
