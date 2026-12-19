/**
 * True if `error` is Postgres refusing a row because it breaks the given
 * unique constraint. Drizzle wraps the driver error; the details are on
 * `cause`. Letting the constraint decide (instead of checking first) is what
 * makes "only one" rules hold when two requests arrive at the same moment.
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const pg = ((error as Error | undefined)?.cause ?? error) as
    | { code?: string; constraint?: string }
    | undefined;
  return pg?.code === "23505" && pg.constraint === constraint;
}
