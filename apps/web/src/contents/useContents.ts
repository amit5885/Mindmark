import type {
  ContentPage,
  ContentResponse,
  ContentType,
  CreateContentInput,
  TagsResponse,
  UpdateContentInput,
} from "@mindmark/shared";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../api/client";

/** What the card list shows: everything, or one type, or one tag. */
export interface ContentFilter {
  type?: ContentType;
  tag?: string;
}

// Cache keys. Every change to cards refreshes both: a card's tags decide the
// tag counts in the sidebar.
const CONTENTS = ["contents"] as const;
const TAGS = ["tags"] as const;

/** Cards, newest first, 50 at a time; `fetchNextPage` loads more. */
export function useContentList(filter: ContentFilter) {
  return useInfiniteQuery({
    queryKey: [...CONTENTS, filter],
    queryFn: ({ pageParam }) =>
      api<ContentPage>("/contents", {
        query: { type: filter.type, tag: filter.tag, cursor: pageParam },
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useTags() {
  return useQuery({
    queryKey: TAGS,
    queryFn: async () => (await api<TagsResponse>("/tags")).tags,
  });
}

function useRefreshAfterChange() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: CONTENTS }),
      client.invalidateQueries({ queryKey: TAGS }),
    ]);
}

export function useCreateContent() {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: (input: CreateContentInput) =>
      api<ContentResponse>("/contents", { method: "POST", body: input }),
    onSuccess: refresh,
  });
}

export function useUpdateContent() {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: UpdateContentInput }) =>
      api<ContentResponse>(`/contents/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: changes,
      }),
    onSuccess: refresh,
  });
}

export function useDeleteContent() {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/contents/${encodeURIComponent(id)}`, { method: "DELETE" }),
    // Also after a 404: the card is gone either way (e.g. deleted in another tab).
    onSettled: refresh,
  });
}
