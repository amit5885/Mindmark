import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useCurrentUser, useLogout } from "../auth/useAuth";
import type { ContentFilter } from "../contents/useContents";
import { ThemeMenu } from "../theme/ThemeMenu";
import { Brand } from "./ui/Brand";
import { Button } from "./ui/Button";
import { NavDrawer, Sidebar } from "./ui/Sidebar";

interface AppShellProps {
  /** The card list's filter, or null on the chat page. */
  filter: ContentFilter | null;
  /** Says where the skip link jumps, e.g. "Skip to cards". */
  skipLabel: string;
  children: ReactNode;
}

/** The frame of the signed-in pages: sidebar (or phone menu), header, main area. */
export function AppShell({ filter, skipLabel, children }: AppShellProps) {
  const { user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  const signedInAs = (
    <span className="text-sm text-muted">
      Signed in as <span className="font-medium text-fg">{user?.displayName}</span>
    </span>
  );

  function handleLogout() {
    logout.mutate(undefined, { onSettled: () => navigate("/signin", { replace: true }) });
  }

  return (
    <div className="min-h-dvh">
      <SkipLink label={skipLabel} />
      <Sidebar filter={filter} />
      <div className="lg:ml-64">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <NavDrawer filter={filter} footer={signedInAs} />
            <Brand to="/dashboard" className="lg:hidden" />
            {/* Phones show it in the menu instead. */}
            <p className="hidden truncate lg:block">{signedInAs}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <ThemeMenu />
            <Button variant="ghost" size="sm" icon={<LogOut className="size-4" />} loading={logout.isPending} onClick={handleLogout}>
              {/* Icon only on phones; the name stays for screen readers. */}
              <span className="sr-only sm:not-sr-only">Log out</span>
            </Button>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 outline-none sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * The first thing Tab reaches: jumps past the sidebar (one link per tag) to
 * the page's content. Hidden until focused. Moves focus itself instead of
 * following "#main", so the address keeps only the filter.
 */
function SkipLink({ label }: { label: string }) {
  return (
    <a
      href="#main"
      onClick={(event) => {
        event.preventDefault();
        document.getElementById("main")?.focus();
      }}
      // not-sr-only resets padding, so the padding is set on focus too.
      className="sr-only rounded-lg border border-line bg-surface text-sm font-medium shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2"
    >
      {label}
    </a>
  );
}
