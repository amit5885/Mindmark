import type { FieldProblem } from "@mindmark/shared";
import { ApiError } from "./client";

/** A sentence to show the user for any failure. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // The API's own messages are written for people, except for crashes.
    // A 503 is deliberate ("the AI isn't set up", ...), so its reason shows.
    if (error.status >= 500 && error.status !== 503) return "Something went wrong on our side. Please try again.";
    return error.body.message;
  }
  return "Something went wrong. Please try again.";
}

/** Per-field messages from a 400 "Validation failed", keyed by field name. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 400) return {};
  const details = error.body.details;
  if (!Array.isArray(details)) return {};
  const result: Record<string, string> = {};
  for (const problem of details as FieldProblem[]) {
    result[problem.field] ??= problem.message;
  }
  return result;
}
