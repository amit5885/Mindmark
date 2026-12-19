import type { ContentView } from "@mindmark/shared";
import { useEffect, useRef } from "react";
import { TYPE_LABELS } from "../../contents/content-types";
import {
  loadTwitterWidgets,
  safeHref,
  youtubeEmbedUrl,
  youtubeVideoId,
} from "../../contents/embed";
import { DeleteIcon } from "../icons/DeleteIcon";
import { ShareIcon } from "../icons/ShareIcon";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";

interface CardProps {
  content: ContentView;
  /** Owner actions; left out on the read-only shared page. */
  onEdit?: () => void;
  onDelete?: () => void;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function Card({ content, onEdit, onDelete }: CardProps) {
  const href = safeHref(content.url);
  return (
    <article
      aria-label={content.title}
      className="max-w-72 min-w-72 min-h-48 p-4 bg-white rounded-md border border-gray-200 overflow-hidden flex flex-col"
    >
      <div className="flex justify-between gap-2">
        <h2 className="flex items-start gap-2 text-md break-words min-w-0">
          <span className="shrink-0" aria-label={TYPE_LABELS[content.type].one}>
            {content.type === "twitter" ? (
              <TwitterIcon />
            ) : content.type === "youtube" ? (
              <YoutubeIcon />
            ) : (
              <span className="text-xs text-gray-500 border rounded px-1">
                {TYPE_LABELS[content.type].one}
              </span>
            )}
          </span>
          {content.title}
        </h2>
        <div className="flex items-start gap-2 text-gray-500 shrink-0">
          {href && (
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Open link">
              <ShareIcon />
            </a>
          )}
          {onEdit && (
            <button type="button" onClick={onEdit} className="cursor-pointer text-sm underline">
              Edit
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} aria-label="Delete" className="cursor-pointer">
              <DeleteIcon />
            </button>
          )}
        </div>
      </div>

      <div className="pt-4 grow">
        <Preview content={content} href={href} />
      </div>

      {content.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1 pt-3" aria-label="Tags">
          {content.tags.map((tag) => (
            <li key={tag} className="text-xs bg-purple-200 text-purple-600 rounded-full px-2 py-0.5">
              #{tag}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-gray-500 pt-2">Added {dateFormat.format(new Date(content.createdAt))}</p>
    </article>
  );
}

function Preview({ content, href }: { content: ContentView; href: string | undefined }) {
  if (content.type === "youtube") {
    const id = youtubeVideoId(content.url);
    if (id) {
      return (
        <iframe
          className="w-full aspect-video"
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
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-purple-600 underline break-all">
      {new URL(href).hostname.replace(/^www\./, "")}
    </a>
  );
}

/** X's script turns the blockquote into the tweet; until then it's a link. */
function Tweet({ href }: { href: string }) {
  const ref = useRef<HTMLQuoteElement>(null);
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
    <div>
      <blockquote ref={ref} className="twitter-tweet">
        <a href={href.replace("//x.com", "//twitter.com")}>View post on X</a>
      </blockquote>
    </div>
  );
}
