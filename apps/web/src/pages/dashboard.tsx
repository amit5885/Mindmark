import type { ContentView } from "@mindmark/shared";
import { Plus, Share2 } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/errors";
import { AppShell } from "../components/AppShell";
import { Button } from "../components/ui/Button";
import { CardGrid } from "../components/ui/CardGrid";
import { ContentFormModal } from "../contents/ContentFormModal";
import { filterFromSearch, TYPE_LABELS } from "../contents/content-types";
import { useContentList, useDeleteContent, type ContentFilter } from "../contents/useContents";
import { ShareModal } from "../share/ShareModal";

/** null = closed, "new" = adding, a card = editing it. */
type FormState = null | "new" | ContentView;

export default function Dashboard() {
  const [searchParams] = useSearchParams();
  const filter = filterFromSearch(searchParams);
  const [form, setForm] = useState<FormState>(null);
  const [sharing, setSharing] = useState(false);

  return (
    <AppShell filter={filter} skipLabel="Skip to cards">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 font-serif text-3xl font-medium tracking-[-0.01em] break-words">{filterTitle(filter)}</h1>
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
      {sharing && <ShareModal onClose={() => setSharing(false)} />}
      {form && <ContentFormModal editing={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
    </AppShell>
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
