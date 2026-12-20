import type { ContentView } from "@mindmark/shared";
import { LogOut, Plus, Share2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/errors";
import { useCurrentUser, useLogout } from "../auth/useAuth";
import { Brand } from "../components/ui/Brand";
import { Button } from "../components/ui/Button";
import { CardGrid } from "../components/ui/CardGrid";
import { NavDrawer, Sidebar } from "../components/ui/Sidebar";
import { ContentFormModal } from "../contents/ContentFormModal";
import { filterFromSearch, TYPE_LABELS } from "../contents/content-types";
import { useContentList, useDeleteContent, type ContentFilter } from "../contents/useContents";
import { ShareModal } from "../share/ShareModal";
import { ThemeMenu } from "../theme/ThemeMenu";

/** null = closed, "new" = adding, a card = editing it. */
type FormState = null | "new" | ContentView;

export default function Dashboard() {
  const { user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filter = filterFromSearch(searchParams);
  const [form, setForm] = useState<FormState>(null);
  const [sharing, setSharing] = useState(false);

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
      <SkipLink />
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
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">{filterTitle(filter)}</h1>
            <div className="flex gap-2">
              <Button icon={<Share2 className="size-4" />} onClick={() => setSharing(true)}>
                Share
              </Button>
              <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm("new")}>
                Add card
              </Button>
            </div>
          </div>
          <CardList filter={filter} onEdit={setForm} />
        </main>
      </div>
      {sharing && <ShareModal onClose={() => setSharing(false)} />}
      {form && <ContentFormModal editing={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
    </div>
  );
}

/**
 * The first thing Tab reaches: jumps past the sidebar (one link per tag) to
 * the cards. Hidden until focused. Moves focus itself instead of following
 * "#main", so the address keeps only the filter.
 */
function SkipLink() {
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
      Skip to cards
    </a>
  );
}

function filterTitle(filter: ContentFilter): string {
  if (filter.type) return TYPE_LABELS[filter.type].many;
  if (filter.tag) return `#${filter.tag}`;
  return "All cards";
}

function CardList({ filter, onEdit }: { filter: ContentFilter; onEdit: (card: ContentView) => void }) {
  const list = useContentList(filter);
  const remove = useDeleteContent();

  function handleDelete(card: ContentView) {
    if (!window.confirm(`Delete "${card.title}"? This can't be undone.`)) return;
    remove.mutate(card.id, {
      onError: (error) => window.alert(`Couldn't delete the card: ${errorMessage(error)}`),
    });
  }

  const filtered = filter.type || filter.tag;
  return (
    <CardGrid
      list={list}
      empty={filtered ? "No cards match this filter." : "No cards yet. Add your first link with “Add card”."}
      onEdit={onEdit}
      onDelete={handleDelete}
    />
  );
}
