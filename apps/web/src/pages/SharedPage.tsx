import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { Logo } from "../components/icons/Logo";
import { buttonBase } from "../components/ui/Button";
import { CardGrid } from "../components/ui/CardGrid";
import { cx } from "../lib/cx";
import { ThemeMenu } from "../theme/ThemeMenu";
import { useSharedCollection } from "../share/useShare";

/**
 * Adds <meta name="..." content="..."> while the page is open. The secret
 * token is in this page's address, so: keep the page out of search engines,
 * and send other sites at most our origin, never the full address. (Full
 * "no-referrer" would break YouTube's player, which needs to see the origin.
 * Links in cards add rel="noreferrer" themselves.)
 */
function usePageMeta(name: string, content: string) {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = name;
    meta.content = content;
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [name, content]);
}

/** What anyone with a share link sees: the owner's cards, read-only. */
export function SharedPage() {
  const { token = "" } = useParams();
  const list = useSharedCollection(token);
  usePageMeta("robots", "noindex, nofollow");
  usePageMeta("referrer", "strict-origin-when-cross-origin");

  const notFound = list.error instanceof ApiError && list.error.status === 404;
  const owner = list.data?.pages[0]?.owner.displayName;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-bg/80 px-6 backdrop-blur">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <Logo className="size-6 text-accent" />
          Mindmark
        </Link>
        <div className="flex items-center gap-1">
          <ThemeMenu />
          <Link to="/signup" className={cx(buttonBase, "h-8 px-3 text-sm text-accent hover:bg-accent-soft")}>
            Make your own
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        {notFound ? (
          <div role="alert" className="mx-auto mt-16 max-w-md text-center">
            <h1 className="text-xl font-semibold">This link doesn't work</h1>
            <p className="mt-2 text-sm text-muted">This share link doesn't work. It may have been turned off.</p>
          </div>
        ) : (
          <>
            {owner && (
              <div className="mb-6">
                <h1 className="text-2xl font-semibold tracking-tight">{owner}'s cards</h1>
                <p className="mt-1 text-sm text-muted">A read-only collection shared from Mindmark.</p>
              </div>
            )}
            <CardGrid list={list} empty="Nothing shared here yet." />
          </>
        )}
      </main>
    </div>
  );
}
