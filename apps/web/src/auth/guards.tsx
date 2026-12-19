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
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  return children;
}

/** Sign-in and sign-up pages: a signed-in user goes straight to the dashboard. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { user, isLoading } = useCurrentUser();
  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}
