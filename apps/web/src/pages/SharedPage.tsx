import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { Logo } from "../components/icons/Logo";
import { CardGrid } from "../components/ui/CardGrid";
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
    <main className="min-h-screen bg-gray-100 p-6">
      <header className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2 text-2xl font-semibold">
          <span className="text-purple-600">
            <Logo />
          </span>
          Mindmark
        </div>
        <Link to="/signup" className="text-sm text-purple-600 underline">
          Make your own
        </Link>
      </header>
      {notFound ? (
        <p role="alert">This share link doesn't work. It may have been turned off.</p>
      ) : (
        <>
          {owner && <h1 className="text-xl mb-4">{owner}'s cards</h1>}
          <CardGrid list={list} empty="Nothing shared here yet." />
        </>
      )}
    </main>
  );
}
