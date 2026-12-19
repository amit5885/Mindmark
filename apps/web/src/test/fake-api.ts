/**
 * Replaces fetch with a fake API for tests. Routes are "METHOD /path" (the
 * part after /api/v1, without the query string). A route answers with:
 * - a reply ({ status, body }),
 * - a list of replies, used in order (the last one repeats),
 * - or a function of the request.
 * Every call is recorded, so tests can check what was sent.
 */

export interface Reply {
  status: number;
  body?: unknown;
}

export interface FakeRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

export type Route = Reply | Reply[] | ((req: FakeRequest) => Reply | Promise<Reply>);

export const ALICE = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "alice@example.com",
  displayName: "Alice",
  createdAt: "2026-12-19T10:00:00.000Z",
};

export const signedIn: Reply = { status: 200, body: { user: ALICE } };
export const signedOut: Reply = {
  status: 401,
  body: { statusCode: 401, error: "Unauthorized", message: "Not signed in" },
};

export function errorReply(status: number, message: string, details?: unknown): Reply {
  return { status, body: { statusCode: status, error: "Error", message, details } };
}

export function fakeApi(routes: Record<string, Route>) {
  const calls: FakeRequest[] = [];
  const used = new Map<string, number>();

  const fetchFake = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const method = init?.method ?? "GET";
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const req: FakeRequest = { method, path, query: url.searchParams, body };
    calls.push(req);

    const key = `${method} ${path}`;
    const route = routes[key];
    let reply: Reply;
    if (route === undefined) {
      reply = errorReply(404, `No fake API route for ${key}`);
    } else if (typeof route === "function") {
      reply = await route(req);
    } else if (Array.isArray(route)) {
      const n = used.get(key) ?? 0;
      used.set(key, n + 1);
      reply = route[Math.min(n, route.length - 1)]!;
    } else {
      reply = route;
    }
    return new Response(
      reply.body === undefined ? null : JSON.stringify(reply.body),
      { status: reply.status, headers: { "Content-Type": "application/json" } },
    );
  });

  vi.stubGlobal("fetch", fetchFake);
  return {
    calls,
    /** Calls to one route, e.g. callsTo("POST /auth/refresh"). */
    callsTo: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key),
    /** Adds or replaces a route after the fake was made. */
    route: (key: string, route: Route) => {
      routes[key] = route;
    },
  };
}
