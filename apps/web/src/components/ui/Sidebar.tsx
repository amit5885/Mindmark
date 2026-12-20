import { CONTENT_TYPES } from "@mindmark/shared";
import * as RadixDialog from "@radix-ui/react-dialog";
import { Hash, LayoutGrid, Menu, Sparkles, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { filterHref, TYPE_LABELS } from "../../contents/content-types";
import { TYPE_ICONS } from "../../contents/type-icons";
import { useTags, type ContentFilter } from "../../contents/useContents";
import { cx } from "../../lib/cx";
import { Brand } from "./Brand";
import { IconButton } from "./IconButton";

/** Same width as Tailwind's `lg`: from here on the sidebar is always shown. */
const WIDE = "(min-width: 64rem)";

function FilterLink({
  to,
  active,
  label,
  onNavigate,
  children,
}: {
  to: string;
  active: boolean;
  /** Name for screen readers when the visible text isn't enough. */
  label?: string;
  onNavigate?: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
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

interface FiltersProps {
  /** The card list's filter, or null on the chat page. */
  filter: ContentFilter | null;
  /** Called when a link is picked (the drawer closes then). */
  onNavigate?: () => void;
}

/** "Ask AI", then what the card list shows: all cards, one type, or one tag. */
function Filters({ filter, onNavigate }: FiltersProps) {
  const tags = useTags();
  // Tags no card uses any more stay in the database (count 0); hide them.
  const used = tags.data?.filter((tag) => tag.count > 0);
  const none = filter !== null && !filter.type && !filter.tag;

  return (
    <nav aria-label="Main" className="flex flex-col">
      <FilterLink to="/chat" active={filter === null} onNavigate={onNavigate}>
        <Sparkles className="size-4" aria-hidden="true" />
        Ask AI
      </FilterLink>
      <h2 className="mt-6 mb-1 px-2.5 text-xs font-medium text-muted">Cards</h2>
      <div className="flex flex-col gap-0.5">
        <FilterLink to={filterHref({})} active={none} onNavigate={onNavigate}>
          <LayoutGrid className="size-4" aria-hidden="true" />
          All cards
        </FilterLink>
        {CONTENT_TYPES.map((type) => (
          <FilterLink key={type} to={filterHref({ type })} active={filter?.type === type} onNavigate={onNavigate}>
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
            active={filter?.tag === tag.name}
            label={`#${tag.name} (${tag.count})`}
            onNavigate={onNavigate}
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

/** The filters as a fixed column on the left; on narrow screens it isn't shown (see NavDrawer). */
export function Sidebar({ filter }: { filter: ContentFilter | null }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto border-r border-line bg-surface px-3 py-5 lg:flex">
      <div className="mb-6 px-2.5">
        <Brand to="/dashboard" />
      </div>
      <Filters filter={filter} />
    </aside>
  );
}

/**
 * On narrow screens: a menu button that slides the filters in from the left.
 * Radix keeps focus inside, closes on Escape or a tap outside, and returns
 * focus to the button. Picking a filter closes it, and so does widening the
 * window until the fixed sidebar is back.
 */
export function NavDrawer({ filter, footer }: { filter: ContentFilter | null; footer?: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const media = window.matchMedia?.(WIDE);
    if (!media) return;
    const onChange = () => media.matches && setOpen(false);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [open]);

  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Trigger asChild>
        <IconButton label="Open menu" icon={<Menu className="size-5" />} className="-ml-1.5 lg:hidden" />
      </RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-overlay lg:hidden" />
        <RadixDialog.Content
          aria-describedby={undefined}
          className="drawer fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-line bg-surface px-3 py-4 shadow-xl lg:hidden"
        >
          <RadixDialog.Title className="sr-only">Menu</RadixDialog.Title>
          <div className="mb-5 flex items-center justify-between pl-2.5">
            <Brand to="/dashboard" />
            <RadixDialog.Close asChild>
              <IconButton label="Close menu" icon={<X className="size-5" />} />
            </RadixDialog.Close>
          </div>
          <Filters filter={filter} onNavigate={() => setOpen(false)} />
          {footer && <div className="mt-auto border-t border-line px-2.5 pt-4">{footer}</div>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
