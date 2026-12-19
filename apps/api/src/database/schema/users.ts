import { sql } from "drizzle-orm";
import { check, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./columns.js";

export const users = pgTable(
  "users",
  {
    id: id(),
    // Stored lowercase (enforced below), so uniqueness is case-insensitive:
    // "Amit@x.com" and "amit@x.com" are the same account.
    email: text("email").notNull().unique(),
    // Shown publicly, e.g. on share pages. The email never is.
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_email_length", sql`char_length(${t.email}) between 3 and 254`),
    check(
      "users_display_name_length",
      sql`char_length(${t.displayName}) between 1 and 50`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
