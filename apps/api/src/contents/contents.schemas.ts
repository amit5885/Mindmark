import { z } from "zod";
import { contentType } from "../database/schema/index.js";
import { parseHttpUrl } from "./url.js";

// Input rules for cards. These will move to a shared package when the
// website starts using them, so both sides validate the same way.

const urlSchema = z
  .string()
  .trim()
  .min(1, "Link is required")
  .max(2048, "Link is too long")
  .refine((raw) => parseHttpUrl(raw) !== null, {
    message: "Enter a full web link starting with http:// or https://",
  });

const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(300, "Title must be at most 300 characters");

const typeSchema = z.enum(contentType.enumValues, {
  error: `Type must be one of: ${contentType.enumValues.join(", ")}`,
});

/**
 * Tag names: trimmed, at most 20, and duplicates ignoring case removed
 * ("AI" and "ai" are one tag; the first spelling wins).
 */
const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Tags can't be empty")
      .max(50, "Tags must be at most 50 characters"),
  )
  .max(20, "At most 20 tags per card")
  .transform((names) => {
    const seen = new Set<string>();
    return names.filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

export const createContentSchema = z.object({
  url: urlSchema,
  title: titleSchema,
  // Detected from the link when left out.
  type: typeSchema.optional(),
  tags: tagsSchema.default([]),
});

/** Only these can change; the link itself can't (delete and re-add instead). */
export const updateContentSchema = z
  .strictObject(
    { title: titleSchema.optional(), type: typeSchema.optional(), tags: tagsSchema.optional() },
    { error: (issue) => (issue.code === "unrecognized_keys" ? "Only title, type and tags can be changed" : undefined) },
  )
  .refine((input) => Object.values(input).some((v) => v !== undefined), {
    message: "Nothing to change",
    // Only when the body is otherwise valid: {"url": ...} should get one clear
    // message ("only title, type and tags..."), not this one as well.
    when: (payload) => payload.issues.length === 0,
  });

export const PAGE_SIZE = 50;

export const listContentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(PAGE_SIZE),
  cursor: z.string().optional(),
  tag: z.string().trim().min(1).max(50).optional(),
  type: typeSchema.optional(),
});

export type CreateContentInput = z.infer<typeof createContentSchema>;
export type UpdateContentInput = z.infer<typeof updateContentSchema>;
export type ListContentsQuery = z.infer<typeof listContentsQuerySchema>;
