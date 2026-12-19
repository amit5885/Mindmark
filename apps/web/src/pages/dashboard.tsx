import type { ContentView } from "@mindmark/shared";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/errors";
import { useCurrentUser, useLogout } from "../auth/useAuth";
import { PlusIcon } from "../components/icons/PlusIcon";
import { ShareIcon } from "../components/icons/ShareIcon";
import { Button } from "../components/ui/Button";
import { CardGrid } from "../components/ui/CardGrid";
import { Sidebar } from "../components/ui/Sidebar";
import { ContentFormModal } from "../contents/ContentFormModal";
import { filterFromSearch, TYPE_LABELS } from "../contents/content-types";
import { useContentList, useDeleteContent, type ContentFilter } from "../contents/useContents";
import { ShareModal } from "../share/ShareModal";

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

  function handleLogout() {
    logout.mutate(undefined, { onSettled: () => navigate("/signin", { replace: true }) });
  }

  return (
    <div>
      <Sidebar filter={filter} />
      <main className="p-4 ml-72 min-h-screen bg-gray-100">
        <header className="flex justify-between items-center gap-2 mb-4">
          <p className="text-gray-700">
            Signed in as <span className="font-semibold">{user?.displayName}</span>
          </p>
          <div className="flex gap-2">
            <Button variant="primary" text="Add card" startIcon={<PlusIcon />} onClick={() => setForm("new")} />
            <Button variant="secondary" text="Share" startIcon={<ShareIcon />} onClick={() => setSharing(true)} />
            <Button
              variant="secondary"
              text={logout.isPending ? "Logging out…" : "Log out"}
              loading={logout.isPending}
              onClick={handleLogout}
            />
          </div>
        </header>
        <h1 className="text-xl mb-4">{filterTitle(filter)}</h1>
        <CardList filter={filter} onEdit={setForm} />
        {sharing && <ShareModal onClose={() => setSharing(false)} />}
        {form && (
          <ContentFormModal editing={form === "new" ? undefined : form} onClose={() => setForm(null)} />
        )}
      </main>
    </div>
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
