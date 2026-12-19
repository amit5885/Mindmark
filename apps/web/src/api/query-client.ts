import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ME } from "../auth/useAuth";
import { ApiError } from "./client";

function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/**
 * One per app (and one per test). A 401 that survives the client's refresh
 * attempt means the session ended (expired, logged out elsewhere, stolen
 * token detected): mark the user signed out, and the guards send them to
 * sign-in.
 */
export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (isSignedOut(error) && query.queryKey[0] !== ME[0]) client.setQueryData(ME, null);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _vars, _ctx, mutation) => {
        const key = mutation.options.mutationKey;
        if (isSignedOut(error) && key?.[0] !== "auth") client.setQueryData(ME, null);
      },
    }),
    defaultOptions: {
      queries: {
        // Retry only what might succeed next time: network and server errors.
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        refetchOnWindowFocus: false,
      },
    },
  });
  return client;
}
