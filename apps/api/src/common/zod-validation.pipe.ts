import { BadRequestException, type PipeTransform } from "@nestjs/common";
import type { FieldProblem } from "@mindmark/shared";
import type { z } from "zod";

/**
 * Validates (and normalizes, e.g. trims) a request body with a Zod schema.
 * Invalid input becomes a 400 with one `details` entry per problem:
 *   { "message": "Validation failed", "details": [{ "field": "email", "message": "..." }] }
 */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const details: FieldProblem[] = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "(body)",
      message: issue.message,
    }));
    throw new BadRequestException({ message: "Validation failed", details });
  }
}
