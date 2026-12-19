import { listContentsQuerySchema, type ContentType } from "@mindmark/shared";
import type { ContentFilter } from "./useContents";

export const TYPE_LABELS: Record<ContentType, { one: string; many: string }> = {
  twitter: { one: "Tweet", many: "Tweets" },
  youtube: { one: "Video", many: "Videos" },
  article: { one: "Article", many: "Articles" },
  document: { one: "Document", many: "Documents" },
};

/**
 * The filter lives in the address (?type=youtube or ?tag=ai), so it survives a
 * reload and works with the back button. Values the API would reject are
 * ignored, which shows all cards.
 */
export function filterFromSearch(params: URLSearchParams): ContentFilter {
  const shape = listContentsQuerySchema.shape;
  const type = shape.type.safeParse(params.get("type") ?? undefined);
  const tag = shape.tag.safeParse(params.get("tag") ?? undefined);
  return {
    type: type.success ? type.data : undefined,
    tag: tag.success ? tag.data : undefined,
  };
}

/** "/dashboard?type=youtube" etc.; no filter gives "/dashboard". */
export function filterHref(filter: ContentFilter): string {
  const params = new URLSearchParams();
  if (filter.type) params.set("type", filter.type);
  if (filter.tag) params.set("tag", filter.tag);
  const qs = params.toString();
  return `/dashboard${qs ? `?${qs}` : ""}`;
}

/** "ai, Reading ,, ai" → ["ai", "Reading", "ai"]; the shared rules drop duplicates. */
export function parseTags(text: string): string[] {
  return text
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}
