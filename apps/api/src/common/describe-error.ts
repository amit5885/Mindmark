/**
 * A one-line, human-readable reason for a caught error.
 *
 * - Some errors have an empty message: e.g. when "localhost" resolves to both
 *   IPv4 and IPv6 and both connections are refused, Node throws an
 *   AggregateError whose own message is "" and whose reasons are in `errors`.
 * - Some errors wrap the real reason in `cause`: e.g. Drizzle's
 *   "Failed query: ..." error wraps the driver error.
 */
export function describeError(error: unknown): string {
  if (error instanceof AggregateError && error.errors.length > 0) {
    return [...new Set(error.errors.map(describeError))].join("; ");
  }
  if (error instanceof Error) {
    const code = (error as NodeJS.ErrnoException).code;
    const own = (error.message || code || error.name).replace(/\s+/g, " ").trim();
    return error.cause === undefined
      ? own
      : `${own} (cause: ${describeError(error.cause)})`;
  }
  return String(error);
}
