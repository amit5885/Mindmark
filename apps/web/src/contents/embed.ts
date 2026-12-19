import { parseHttpUrl } from "@mindmark/shared";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * The video id of a YouTube link, or null if there is none. Handles
 * youtube.com/watch?v=ID, youtu.be/ID and /shorts/, /embed/, /live/ links.
 */
export function youtubeVideoId(raw: string): string | null {
  const url = parseHttpUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (host === "youtu.be") id = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = parts[0] === "watch" ? url.searchParams.get("v") : undefined;
    if (["shorts", "embed", "live"].includes(parts[0] ?? "")) id = parts[1];
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/** Player address; the no-cookie domain sets no tracking cookies until play. */
export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

/** Only http(s) links become clickable (the API enforces this too). */
export function safeHref(raw: string): string | undefined {
  return parseHttpUrl(raw)?.href;
}

interface TwitterWidgets {
  widgets?: { load: (element?: HTMLElement) => void };
}

let twitterScript: Promise<TwitterWidgets | undefined> | null = null;

/**
 * Loads X's embed script once, and only when a tweet is on screen: signed-out
 * pages and users without tweets never contact X.
 */
export function loadTwitterWidgets(): Promise<TwitterWidgets | undefined> {
  twitterScript ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://platform.twitter.com/widgets.js";
    script.async = true;
    script.onload = () => resolve((window as { twttr?: TwitterWidgets }).twttr);
    // Blocked or offline: the plain link in the card still works.
    script.onerror = () => {
      twitterScript = null;
      resolve(undefined);
    };
    document.head.appendChild(script);
  });
  return twitterScript;
}
