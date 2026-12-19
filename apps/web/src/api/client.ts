import type { ErrorBody, RefreshRetryDetails } from "@mindmark/shared";

/**
 * The website's only way to call the API.
 *
 * - Same-origin relative URLs (/api/v1/...): cookies are sent automatically
 *   and tokens are never visible to this code (they're httpOnly).
 * - When the 15-minute access token runs out, a request answers 401. The
 *   client then refreshes the session once and retries, so the user never
 *   notices. Requests failing at the same moment share one refresh.
 * - Every failure becomes an ApiError carrying the API's ErrorBody.
 */

export const API_BASE = "/api/v1";

export class ApiError extends Error {
  readonly status: number;
  readonly body: ErrorBody;

  constructor(status: number, body: ErrorBody) {
    super(body.message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | undefined>;
}

const NETWORK_ERROR: ErrorBody = {
  statusCode: 0,
  error: "Network Error",
  message: "Can't reach Mindmark. Check your connection and try again.",
};

let refreshing: Promise<boolean> | null = null;

/** Refreshes the session; true if requests can be retried. One at a time. */
function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, { method: "POST" });
      if (res.ok) return true;
      // Another tab refreshed a moment ago; its new cookie is already set.
      const body = (await readJson(res)) as ErrorBody | undefined;
      return (body?.details as RefreshRetryDetails | undefined)?.retry === true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function buildUrl(path: string, query: RequestOptions["query"]): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ""}`;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const hasBody = options.body !== undefined;
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
}

/** Calls the API; resolves with the JSON body (undefined for 204). */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let res = await send(path, options);

  // Sign-in routes answer 401 for a wrong password, not an expired token.
  if (res.status === 401 && !path.startsWith("/auth/")) {
    if (await refreshSession()) res = await send(path, options);
  }

  const body = await readJson(res);
  if (!res.ok) {
    const error = isErrorBody(body)
      ? body
      : { statusCode: res.status, error: res.statusText || "Error", message: "Something went wrong. Please try again." };
    throw new ApiError(res.status, error);
  }
  return body as T;
}

function isErrorBody(value: unknown): value is ErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ErrorBody).message === "string" &&
    typeof (value as ErrorBody).statusCode === "number"
  );
}
