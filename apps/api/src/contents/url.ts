/**
 * Link rules, as pure functions so they are easy to test and reuse.
 *
 * A saved link keeps the URL exactly as typed (for opening it), plus a cleaned
 * copy used only to spot duplicates: "https://www.Example.com/post/?utm_source=x#top"
 * and "https://example.com/post" are the same link.
 */

import type { ContentType } from "../database/schema/index.js";

export type { ContentType };

/** Parses an http(s) URL; null for anything else (javascript:, ftp:, junk). */
export function parseHttpUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname) return null;
  return url;
}

function hostWithoutWww(url: URL): string {
  return url.hostname.replace(/^www\./, "");
}

/**
 * The cleaned form used for duplicate detection:
 * - host lowercase and without "www." (URL already lowercases it and drops
 *   default ports);
 * - no "#fragment" (it only scrolls within the page);
 * - no utm_* parameters (they only track where a click came from);
 * - no trailing "/" on the path.
 * Path case and the order of other parameters are kept: they can matter.
 */
export function normalizeUrl(raw: string): string {
  const url = parseHttpUrl(raw);
  if (!url) throw new Error(`Not an http(s) URL: ${raw}`);

  const params = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (!key.toLowerCase().startsWith("utm_")) params.append(key, value);
  }
  const query = params.toString();
  const path = url.pathname.replace(/\/+$/, "");
  const port = url.port ? `:${url.port}` : "";

  return `${url.protocol}//${hostWithoutWww(url)}${port}${path}${query ? `?${query}` : ""}`;
}

const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);
const TWITTER_HOSTS = new Set(["x.com", "twitter.com", "mobile.twitter.com", "mobile.x.com"]);

/** Guesses the card type from the link; the user can choose another one. */
export function detectContentType(raw: string): ContentType {
  const url = parseHttpUrl(raw);
  if (!url) return "article";
  const host = hostWithoutWww(url);
  if (YOUTUBE_HOSTS.has(host)) return "youtube";
  if (TWITTER_HOSTS.has(host)) return "twitter";
  if (url.pathname.toLowerCase().endsWith(".pdf")) return "document";
  return "article";
}
