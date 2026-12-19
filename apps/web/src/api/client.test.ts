import { errorReply, fakeApi } from "../test/fake-api";
import { api, ApiError } from "./client";

const ok = (body: unknown) => ({ status: 200, body });
const expired = errorReply(401, "Not signed in");

describe("api client", () => {
  it("returns the JSON body, and undefined for 204", async () => {
    fakeApi({ "GET /tags": ok({ tags: [] }), "POST /auth/logout": { status: 204 } });
    await expect(api("/tags")).resolves.toEqual({ tags: [] });
    await expect(api("/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("sends JSON bodies and builds query strings, skipping empty values", async () => {
    const fake = fakeApi({ "POST /contents": ok({}), "GET /contents": ok({}) });
    await api("/contents", { method: "POST", body: { title: "x" } });
    await api("/contents", { query: { tag: "ai", type: undefined, cursor: "" } });
    expect(fake.calls[0]!.body).toEqual({ title: "x" });
    expect(fake.calls[1]!.query.toString()).toBe("tag=ai");
  });

  it("turns error responses into ApiError with the API's body", async () => {
    fakeApi({ "GET /contents/x": errorReply(404, "Card not found") });
    const error = await api("/contents/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: "Card not found" });
  });

  it("copes with an error response that isn't JSON (e.g. a proxy page)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Bad Gateway</html>", { status: 502 })));
    await expect(api("/tags")).rejects.toMatchObject({
      status: 502,
      message: "Something went wrong. Please try again.",
    });
  });

  it("reports a network failure as status 0", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    await expect(api("/tags")).rejects.toMatchObject({ status: 0, body: { error: "Network Error" } });
  });

  describe("expired access token", () => {
    it("refreshes the session once and retries the request", async () => {
      const fake = fakeApi({
        "GET /tags": [expired, ok({ tags: ["retried"] })],
        "POST /auth/refresh": ok({}),
      });
      await expect(api("/tags")).resolves.toEqual({ tags: ["retried"] });
      expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
        "GET /tags",
        "POST /auth/refresh",
        "GET /tags",
      ]);
    });

    it("gives up with 401 when the refresh fails (session over)", async () => {
      const fake = fakeApi({ "GET /tags": expired, "POST /auth/refresh": expired });
      await expect(api("/tags")).rejects.toMatchObject({ status: 401 });
      expect(fake.callsTo("GET /tags")).toHaveLength(1);
    });

    it("retries when another tab refreshed a moment earlier", async () => {
      fakeApi({
        "GET /tags": [expired, ok({ tags: [] })],
        "POST /auth/refresh": errorReply(401, "Session was just refreshed, retry", { retry: true }),
      });
      await expect(api("/tags")).resolves.toEqual({ tags: [] });
    });

    it("shares one refresh between requests that fail at the same moment", async () => {
      let refreshed = false;
      const fake = fakeApi({
        "GET /tags": () => (refreshed ? ok({ tags: [] }) : expired),
        "GET /contents": () => (refreshed ? ok({ items: [] }) : expired),
        "GET /share": () => (refreshed ? ok({ shared: false }) : expired),
        "POST /auth/refresh": async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
          refreshed = true;
          return ok({});
        },
      });
      await Promise.all([api("/tags"), api("/contents"), api("/share")]);
      expect(fake.callsTo("POST /auth/refresh")).toHaveLength(1);
    });

    it("refreshes for /auth/me, which every reload asks first", async () => {
      fakeApi({
        "GET /auth/me": [expired, ok({ user: { id: "u" } })],
        "POST /auth/refresh": ok({}),
      });
      await expect(api("/auth/me")).resolves.toEqual({ user: { id: "u" } });
    });

    it("never refreshes for sign-in routes (401 there means wrong password)", async () => {
      const fake = fakeApi({ "POST /auth/signin": errorReply(401, "Invalid email or password") });
      await expect(api("/auth/signin", { method: "POST", body: {} })).rejects.toMatchObject({
        status: 401,
      });
      expect(fake.callsTo("POST /auth/refresh")).toHaveLength(0);
    });
  });
});
