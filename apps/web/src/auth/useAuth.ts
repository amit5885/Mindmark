import type {
  PublicUser,
  SigninInput,
  SignupInput,
  UserResponse,
} from "@mindmark/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";

/** Query key for the signed-in user (null when signed out). */
export const ME = ["me"] as const;

async function fetchMe(): Promise<PublicUser | null> {
  try {
    return (await api<UserResponse>("/auth/me")).user;
  } catch (error) {
    // 401 after a failed refresh simply means "not signed in".
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/**
 * Who is signed in, as told by the API (the cookies themselves are invisible
 * to page scripts). `user` is undefined while loading, null when signed out.
 */
export function useCurrentUser() {
  const query = useQuery({ queryKey: ME, queryFn: fetchMe, staleTime: Infinity });
  return { user: query.data, isLoading: query.isPending, error: query.error };
}

export function useSignin() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["auth", "signin"],
    mutationFn: (input: SigninInput) =>
      api<UserResponse>("/auth/signin", { method: "POST", body: input }),
    onSuccess: ({ user }) => client.setQueryData(ME, user),
  });
}

export function useSignup() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["auth", "signup"],
    mutationFn: (input: SignupInput) =>
      api<UserResponse>("/auth/signup", { method: "POST", body: input }),
    onSuccess: ({ user }) => client.setQueryData(ME, user),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["auth", "logout"],
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    // Signed out even if the request failed (e.g. offline): forget
    // everything cached for this user, so the next one sees none of it.
    onSettled: () => {
      client.clear();
      client.setQueryData(ME, null);
    },
  });
}
