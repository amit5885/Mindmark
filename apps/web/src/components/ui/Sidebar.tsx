import { CONTENT_TYPES } from "@mindmark/shared";
import { Hash, LayoutGrid } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { filterHref, TYPE_LABELS } from "../../contents/content-types";
import { TYPE_ICONS } from "../../contents/type-icons";
import { useTags, type ContentFilter } from "../../contents/useContents";
import { cx } from "../../lib/cx";
import { Logo } from "../icons/Logo";

function FilterLink({
  to,
  active,
  label,
  children,
}: {
  to: string;
  active: boolean;
  /** Name for screen readers when the visible text isn't enough. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={cx(
        "flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors",
        active ? "bg-accent-soft font-medium text-accent-soft-fg" : "text-muted hover:bg-surface-hover hover:text-fg",
      )}
    >
      {children}
    </Link>
  );
}

/** Choose what the card list shows: all cards, one type, or one tag. */
export function Sidebar({ filter }: { filter: ContentFilter }) {
  const tags = useTags();
  // Tags no card uses any more stay in the database (count 0); hide them.
  const used = tags.data?.filter((tag) => tag.count > 0);
  const none = !filter.type && !filter.tag;

  return (
    <nav
      aria-label="Filters"
      className="fixed inset-y-0 left-0 flex w-64 flex-col overflow-y-auto border-r border-line bg-surface px-3 py-5"
    >
      <Link to="/dashboard" className="mb-6 flex items-center gap-2 px-2.5 font-semibold">
        <Logo className="size-6 text-accent" />
        Mindmark
      </Link>
      <div className="flex flex-col gap-0.5">
        <FilterLink to={filterHref({})} active={none}>
          <LayoutGrid className="size-4" aria-hidden="true" />
          All cards
        </FilterLink>
        {CONTENT_TYPES.map((type) => (
          <FilterLink key={type} to={filterHref({ type })} active={filter.type === type}>
            {TYPE_ICONS[type]("size-4")}
            {TYPE_LABELS[type].many}
          </FilterLink>
        ))}
      </div>
      <h2 className="mt-6 mb-1 px-2.5 text-xs font-medium text-muted">Tags</h2>
      <div className="flex flex-col gap-0.5">
        {tags.isPending && <p className="px-2.5 text-sm text-muted">Loading…</p>}
        {tags.isError && <p className="px-2.5 text-sm text-danger">Couldn't load tags.</p>}
        {used?.length === 0 && <p className="px-2.5 text-sm text-muted">No tags yet.</p>}
        {used?.map((tag) => (
          <FilterLink
            key={tag.name}
            to={filterHref({ tag: tag.name })}
            active={filter.tag === tag.name}
            label={`#${tag.name} (${tag.count})`}
          >
            <Hash className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{tag.name}</span>
            <span className="ml-auto text-xs tabular-nums">{tag.count}</span>
          </FilterLink>
        ))}
      </div>
    </nav>
  );
}
