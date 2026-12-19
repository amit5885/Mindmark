import type { z } from "zod";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string> };

/**
 * Checks form values with a shared schema (the same one the API uses), so a
 * form shows the API's exact messages before anything is sent. The first
 * problem per field wins.
 */
export function validate<S extends z.ZodType>(
  schema: S,
  values: unknown,
): ValidationResult<z.output<S>> {
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join(".") || "(body)";
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}
