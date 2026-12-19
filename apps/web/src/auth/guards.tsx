import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { errorMessage } from "../api/errors";
import { useCurrentUser } from "./useAuth";

function FullPageMessage({ children }: { children: ReactNode }) {
  return (
    <div className="h-screen w-screen flex justify-center items-center text-gray-600" role="status">
      {children}
    </div>
  );
}

/** Pages for signed-in users only; others go to sign-in, then come back. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading, error } = useCurrentUser();
  const location = useLocation();
  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (error) return <FullPageMessage>{errorMessage(error)}</FullPageMessage>;
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

/** Where to go after signing in: the page RequireAuth sent the user from. */
function returnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  // Only paths inside this site ("//host" would be another site).
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
    ? from
    : "/dashboard";
}

/**
 * Sign-in and sign-up pages. Once a user is signed in (already, or by
 * submitting the form) this sends them on, back to the page they asked for.
 */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { user, isLoading } = useCurrentUser();
  const location = useLocation();
  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (user) return <Navigate to={returnPath(location.state)} replace />;
  return children;
}
