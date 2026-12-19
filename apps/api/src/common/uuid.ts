import { NotFoundException, type PipeTransform } from "@nestjs/common";

/** Lowercase UUID, the form Postgres returns. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/**
 * For ids in URLs (e.g. /contents/:id). Anything that is not an id answers
 * 404, like an id that doesn't exist, instead of reaching the database (where
 * Postgres would reject it with an error that looks like a server bug).
 */
export class IdPipe implements PipeTransform<unknown, string> {
  constructor(private readonly what = "Not found") {}

  transform(value: unknown): string {
    if (!isUuid(value)) throw new NotFoundException(this.what);
    return value;
  }
}
