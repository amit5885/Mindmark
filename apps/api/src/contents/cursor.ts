import { isUuid } from "../common/uuid.js";

/**
 * "Load more" position: the last card of the previous page. Pages are ordered
 * by (created_at, id) newest first, so the next page is everything strictly
 * after that pair. Unlike "skip the first N", this stays correct when cards
 * are added or deleted between pages (nothing is skipped or shown twice).
 *
 * Opaque to clients: base64url of {"t": ISO time, "id": uuid}.
 */
export interface Cursor {
  createdAt: Date;
  id: string;
}

export function encodeCursor({ createdAt, id }: Cursor): string {
  return Buffer.from(JSON.stringify({ t: createdAt.toISOString(), id })).toString(
    "base64url",
  );
}

/** Null for anything that isn't a cursor this API made. */
export function decodeCursor(raw: string): Cursor | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof value !== "object" || value === null) return null;
    const { t, id } = value as { t?: unknown; id?: unknown };
    if (typeof t !== "string" || !isUuid(id)) return null;
    const createdAt = new Date(t);
    if (Number.isNaN(createdAt.getTime()) || createdAt.toISOString() !== t) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}
