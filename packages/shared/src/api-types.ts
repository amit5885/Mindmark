import type { ContentType } from "./content-types.js";

// The shapes of API responses. The API builds them; the website reads them.
// Dates are ISO 8601 strings in UTC, e.g. "2026-12-19T08:59:25.685Z".

/**
 * Every error response, whatever went wrong:
 *   { "statusCode": 404, "error": "Not Found", "message": "Card not found" }
 * `details` only when there is more to say (see each route).
 */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
}

/** `details` of a 400 "Validation failed": one entry per problem. */
export interface FieldProblem {
  /** Dotted path of the field, e.g. "email" or "tags.2"; "(body)" for the whole body. */
  field: string;
  message: string;
}

/** `details` of a 409 when saving a link that is already saved. */
export interface DuplicateLinkDetails {
  existingId: string | null;
}

/**
 * `details` of a 401 from POST /auth/refresh when another tab refreshed the
 * same session a moment earlier. Its new cookie is already in the browser:
 * retry the request instead of signing out.
 */
export interface RefreshRetryDetails {
  retry: true;
}

/** What the API ever reveals about a user to themselves. */
export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

/** Body of signup, signin, refresh and me. Tokens travel only in cookies. */
export interface UserResponse {
  user: PublicUser;
}

/** A card. */
export interface ContentView {
  id: string;
  url: string;
  type: ContentType;
  title: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ContentResponse {
  content: ContentView;
}

/** One page of cards, newest first. */
export interface ContentPage {
  items: ContentView[];
  /** Pass as `cursor` to get the next page; null when there are no more. */
  nextCursor: string | null;
}

export interface TagView {
  name: string;
  /** How many of the user's cards have this tag (0 for unused tags). */
  count: number;
}

export interface TagsResponse {
  tags: TagView[];
}

/** The owner's view of their share link. */
export interface ShareStatus {
  shared: boolean;
  token: string | null;
  sharedSince: string | null;
}

/** What a visitor sees: the owner's display name (never the email) and cards. */
export interface SharedCollection extends ContentPage {
  owner: { displayName: string };
}

/**
 * The AI's answer. `finish` says how it ended: "complete"; "cut_off" when it
 * hit the length limit; "declined" when the model wouldn't answer.
 */
export interface ChatResponse {
  reply: string;
  finish: "complete" | "cut_off" | "declined";
}
