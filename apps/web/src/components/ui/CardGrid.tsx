import type { ContentPage, ContentView } from "@mindmark/shared";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { errorMessage } from "../../api/errors";
import { Button } from "./Button";
import { Card } from "./Card";

interface CardGridProps {
  /** Pages of cards, as useInfiniteQuery gives them. */
  list: UseInfiniteQueryResult<InfiniteData<ContentPage>>;
  /** Shown when there are no cards. */
  empty: ReactNode;
  /** Owner actions; left out for read-only views. */
  onEdit?: (card: ContentView) => void;
  onDelete?: (card: ContentView) => void;
}

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] items-start gap-4";

/** Cards with loading, failure, empty and "Load more" states. */
export function CardGrid({ list, empty, onEdit, onDelete }: CardGridProps) {
  if (list.isPending) {
    return (
      <div className={GRID} role="status" aria-label="Loading cards">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-card border border-line bg-surface-muted" />
        ))}
      </div>
    );
  }
  if (list.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-card border border-line bg-surface p-6">
        <p className="text-sm">{errorMessage(list.error)}</p>
        <Button size="sm" onClick={() => void list.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const cards = list.data.pages.flatMap((page) => page.items);
  if (cards.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line-strong px-6 py-16 text-center text-sm text-muted">
        {empty}
      </div>
    );
  }

  return (
    <>
      <div className={GRID}>
        {cards.map((card) => (
          <Card
            key={card.id}
            content={card}
            onEdit={onEdit && (() => onEdit(card))}
            onDelete={onDelete && (() => onDelete(card))}
          />
        ))}
      </div>
      {list.hasNextPage && (
        <div className="mt-8 flex justify-center">
          <Button loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </>
  );
}
