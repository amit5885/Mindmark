import { CONTENT_TYPES } from "@mindmark/shared";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { filterHref, TYPE_LABELS } from "../../contents/content-types";
import type { ContentFilter } from "../../contents/useContents";
import { useTags } from "../../contents/useContents";
import { Logo } from "../icons/Logo";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";

const TYPE_ICONS: Partial<Record<string, ReactNode>> = {
  twitter: <TwitterIcon />,
  youtube: <YoutubeIcon />,
};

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
      className={`flex items-center gap-4 rounded pl-4 pr-2 py-1 hover:bg-gray-200 transition-all duration-200 ${
        active ? "bg-purple-200 text-purple-600" : ""
      }`}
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
      className="h-screen bg-white border-r-2 border-gray-200 w-72 fixed left-0 top-0 pl-6 pr-4 overflow-y-auto"
    >
      <div className="flex text-2xl font-semibold pt-8 items-center gap-2">
        <div className="text-purple-600">
          <Logo />
        </div>
        Mindmark
      </div>
      <div className="flex flex-col gap-1 pt-8">
        <FilterLink to={filterHref({})} active={none}>
          All cards
        </FilterLink>
        {CONTENT_TYPES.map((type) => (
          <FilterLink key={type} to={filterHref({ type })} active={filter.type === type}>
            {TYPE_ICONS[type] ?? <span className="w-[25px]" />}
            {TYPE_LABELS[type].many}
          </FilterLink>
        ))}
      </div>
      <h2 className="text-sm text-gray-500 pt-6 pb-1 pl-4">Tags</h2>
      <div className="flex flex-col gap-1 pb-8">
        {tags.isPending && <p className="pl-4 text-sm text-gray-500">Loading…</p>}
        {tags.isError && <p className="pl-4 text-sm text-red-600">Couldn't load tags.</p>}
        {used?.length === 0 && <p className="pl-4 text-sm text-gray-500">No tags yet.</p>}
        {used?.map((tag) => (
          <FilterLink
            key={tag.name}
            to={filterHref({ tag: tag.name })}
            active={filter.tag === tag.name}
            label={`#${tag.name} (${tag.count})`}
          >
            <span className="truncate">#{tag.name}</span>
            <span className="ml-auto text-xs text-gray-500">{tag.count}</span>
          </FilterLink>
        ))}
      </div>
    </nav>
  );
}
