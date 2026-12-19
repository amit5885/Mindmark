/**
 * The kinds of card. The database enum is built from this list, so adding a
 * type here (plus a migration) is the only place it needs to change.
 */
export const CONTENT_TYPES = ["article", "document", "twitter", "youtube"] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];
