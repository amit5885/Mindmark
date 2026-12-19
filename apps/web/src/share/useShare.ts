import type { SharedCollection, ShareStatus } from "@mindmark/shared";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../api/client";

const SHARE = ["share"] as const;

/** Whether the signed-in user's collection is shared, and its token. */
export function useShareStatus() {
  return useQuery({ queryKey: SHARE, queryFn: () => api<ShareStatus>("/share") });
}

export function useEnableShare() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<ShareStatus>("/share", { method: "POST" }),
    onSuccess: (status) => client.setQueryData(SHARE, status),
  });
}

export function useDisableShare() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/share", { method: "DELETE" }),
    onSuccess: () =>
      client.setQueryData<ShareStatus>(SHARE, { shared: false, token: null, sharedSince: null }),
  });
}

/** The address to give people. */
export function shareUrl(token: string): string {
  return `${window.location.origin}/share/${encodeURIComponent(token)}`;
}

/** What a visitor of a share link sees; pages of cards like the dashboard. */
export function useSharedCollection(token: string) {
  return useInfiniteQuery({
    queryKey: ["shared", token],
    queryFn: ({ pageParam }) =>
      api<SharedCollection>(`/shared/${encodeURIComponent(token)}`, {
        query: { cursor: pageParam },
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
