import type { ContentView } from "@mindmark/shared";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { TYPE_LABELS } from "../../contents/content-types";
import { loadTwitterWidgets, safeHref, youtubeEmbedUrl, youtubeVideoId } from "../../contents/embed";
import { TYPE_ICONS } from "../../contents/type-icons";
import { XLogo } from "../icons/BrandIcons";
import { useTheme } from "../../theme/context";
import { IconButton } from "./IconButton";

interface CardProps {
  content: ContentView;
  /** Owner actions; left out on the read-only shared page. */
  onEdit?: () => void;
  onDelete?: () => void;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function Card({ content, onEdit, onDelete }: CardProps) {
  const href = safeHref(content.url);
  const host = href ? new URL(href).hostname.replace(/^www\./, "") : null;
  return (
    <article
      aria-label={content.title}
      className="group flex flex-col overflow-hidden rounded-card border border-line bg-surface transition-shadow hover:shadow-md"
    >
      <Preview content={content} href={href} />

      <div className="flex grow flex-col gap-3 p-4">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="flex items-center gap-1.5" title={TYPE_LABELS[content.type].one}>
            {TYPE_ICONS[content.type]("size-3.5")}
            <span>{TYPE_LABELS[content.type].one}</span>
          </span>
          {host && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{host}</span>
            </>
          )}
        </div>

        <h2 className="font-serif text-[17px] leading-snug font-medium break-words">
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline">
              {content.title}
            </a>
          ) : (
            content.title
          )}
        </h2>

        {content.tags.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
            {content.tags.map((tag) => (
              <li key={tag} className="rounded-md bg-surface-muted px-2 py-0.5 text-xs text-muted">
                #{tag}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between pt-1">
          <p className="text-xs text-muted">Added {dateFormat.format(new Date(content.createdAt))}</p>
          <div className="flex items-center gap-0.5">
            {href && (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open link"
                title="Open link"
                className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-fg"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            )}
            {onEdit && <IconButton label="Edit" icon={<Pencil className="size-4" />} onClick={onEdit} />}
            {onDelete && (
              <IconButton
                label="Delete"
                icon={<Trash2 className="size-4" />}
                onClick={onDelete}
                className="hover:text-danger"
              />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function Preview({ content, href }: { content: ContentView; href: string | undefined }) {
  if (content.type === "youtube") {
    const id = youtubeVideoId(content.url);
    if (id) {
      return (
        <iframe
          className="aspect-video w-full border-b border-line bg-surface-muted"
          src={youtubeEmbedUrl(id)}
          title={content.title}
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      );
    }
  }
  if (content.type === "twitter" && href) return <Tweet href={href} />;
  return null;
}

/** X's script turns the blockquote into the tweet; until then it's a link. */
function Tweet({ href }: { href: string }) {
  const ref = useRef<HTMLQuoteElement>(null);
  const { dark } = useTheme();
  useEffect(() => {
    let active = true;
    void loadTwitterWidgets().then((twttr) => {
      if (active && ref.current) twttr?.widgets?.load(ref.current.parentElement ?? undefined);
    });
    return () => {
      active = false;
    };
  }, [href]);
  return (
    <div className="max-h-[28rem] overflow-y-auto border-b border-line bg-surface-muted px-3">
      <blockquote
        ref={ref}
        className="twitter-tweet m-0 py-3"
        data-dnt="true"
        data-theme={dark ? "dark" : "light"}
      >
        {/* Shown until (or instead of, if blocked) X's embed. */}
        <a href={href.replace("//x.com", "//twitter.com")} className="flex items-center gap-2 text-sm text-muted hover:text-fg">
          <XLogo className="size-3.5" /> Open post on X
        </a>
      </blockquote>
    </div>
  );
}
