import type { ContentPage, ContentView } from "@mindmark/shared";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { errorMessage } from "../../api/errors";
import { Button } from "./Button";
import { Card } from "./Card";

interface CardGridProps {
  /** Pages of cards, as useInfiniteQuery gives them. */
  list: UseInfiniteQueryResult<InfiniteData<ContentPage>>;
  /** Shown when there are no cards. */
  empty: string;
  /** Owner actions; left out for read-only views. */
  onEdit?: (card: ContentView) => void;
  onDelete?: (card: ContentView) => void;
}

/** Cards with loading, failure, empty and "Load more" states. */
export function CardGrid({ list, empty, onEdit, onDelete }: CardGridProps) {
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
  if (cards.length === 0) return <p className="text-gray-500">{empty}</p>;

  return (
    <>
      <div className="flex flex-wrap gap-4">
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
