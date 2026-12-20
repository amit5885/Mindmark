import type { ReactNode } from "react";
import { safeHref } from "../contents/embed";

// Something that looks like a web address. Brackets and quotes end it, so
// "(https://a.com)" doesn't take the ")".
const URL_LIKE = /https?:\/\/[^\s<>"'()[\]{}]+/g;
// Punctuation right after an address ends a sentence; it isn't part of it.
const TRAILING = /[.,;:!?]+$/;

/**
 * Turns web links in plain text into links; everything else stays text
 * (React escapes it, nothing is read as HTML). Only http(s) addresses that
 * parse become links, so an answer can't produce a javascript: link.
 */
export function linkify(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_LIKE)) {
    const raw = match[0].replace(TRAILING, "");
    const href = safeHref(raw);
    if (!href) continue;
    const start = match.index;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <a
        key={start}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        // Long links wrap only where a line runs out, not after every letter.
        className="[overflow-wrap:anywhere] text-accent underline underline-offset-2 hover:no-underline"
      >
        {raw}
      </a>,
    );
    last = start + raw.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
