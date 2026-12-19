import type { ContentView } from "@mindmark/shared";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/errors";
import { useCurrentUser, useLogout } from "../auth/useAuth";
import { PlusIcon } from "../components/icons/PlusIcon";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Sidebar } from "../components/ui/Sidebar";
import { ContentFormModal } from "../contents/ContentFormModal";
import { filterFromSearch, TYPE_LABELS } from "../contents/content-types";
import { useContentList, useDeleteContent, type ContentFilter } from "../contents/useContents";

/** null = closed, "new" = adding, a card = editing it. */
type FormState = null | "new" | ContentView;

export default function Dashboard() {
  const { user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filter = filterFromSearch(searchParams);
  const [form, setForm] = useState<FormState>(null);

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

  if (list.isPending) return <p role="status">Loading cards…</p>;
  if (list.isError) {
    return (
      <div role="alert" className="flex items-center gap-2">
        <p>{errorMessage(list.error)}</p>
        <Button variant="secondary" size="sm" text="Try again" onClick={() => void list.refetch()} />
      </div>
    );
  }

  const cards = list.data.pages.flatMap((page) => page.items);
  if (cards.length === 0) {
    const filtered = filter.type || filter.tag;
    return (
      <p className="text-gray-500">
        {filtered ? "No cards match this filter." : "No cards yet. Add your first link with “Add card”."}
      </p>
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-4">
        {cards.map((card) => (
          <Card key={card.id} content={card} onEdit={() => onEdit(card)} onDelete={() => handleDelete(card)} />
        ))}
      </div>
      {list.hasNextPage && (
        <div className="flex justify-center mt-6">
          <Button
            variant="secondary"
            text={list.isFetchingNextPage ? "Loading…" : "Load more"}
            loading={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          />
        </div>
      )}
    </>
  );
}
