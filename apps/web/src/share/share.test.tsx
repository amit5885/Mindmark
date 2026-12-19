import type { ContentView } from "@mindmark/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errorReply, fakeApi, signedIn, type Reply } from "../test/fake-api";
import { renderApp } from "../test/render";

const TOKEN = "abcdefghijklmnopqrstuvwxyz012345";
const off: Reply = { status: 200, body: { shared: false, token: null, sharedSince: null } };
const on: Reply = {
  status: 200,
  body: { shared: true, token: TOKEN, sharedSince: "2026-12-19T10:00:00.000Z" },
};

function card(n: number): ContentView {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    url: `https://example.com/${n}`,
    type: "article",
    title: `Card ${n}`,
    tags: [],
    createdAt: "2026-12-19T10:00:00.000Z",
    updatedAt: "2026-12-19T10:00:00.000Z",
  };
}

const dashboardRoutes = {
  "GET /auth/me": signedIn,
  "GET /contents": { status: 200, body: { items: [], nextCursor: null } },
  "GET /tags": { status: 200, body: { tags: [] } },
};

async function openShare(u: ReturnType<typeof userEvent.setup>) {
  await u.click(await screen.findByRole("button", { name: "Share" }));
  return screen.getByRole("dialog", { name: "Share your cards" });
}

describe("share button", () => {
  it("creates a link, shows the full address and copies it", async () => {
    const fake = fakeApi({ ...dashboardRoutes, "GET /share": off, "POST /share": on });
    renderApp("/dashboard");
    const u = userEvent.setup(); // also gives the test a working clipboard
    const dialog = await openShare(u);
    await u.click(await within(dialog).findByRole("button", { name: "Create share link" }));

    const link = await within(dialog).findByRole("textbox", { name: "Share link" });
    const url = `${window.location.origin}/share/${TOKEN}`;
    expect((link as HTMLInputElement).value).toBe(url);
    expect(fake.callsTo("POST /share")).toHaveLength(1);

    await u.click(within(dialog).getByRole("button", { name: "Copy link" }));
    await within(dialog).findByText("Copied!");
    await expect(navigator.clipboard.readText()).resolves.toBe(url);
  });

  it("asks to copy by hand when the clipboard isn't available", async () => {
    fakeApi({ ...dashboardRoutes, "GET /share": on });
    renderApp("/dashboard");
    const u = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    const dialog = await openShare(u);
    await u.click(await within(dialog).findByRole("button", { name: "Copy link" }));
    await within(dialog).findByText(/Couldn't copy/);
  });

  it("stops sharing after confirming", async () => {
    const fake = fakeApi({ ...dashboardRoutes, "GET /share": on, "DELETE /share": { status: 204 } });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderApp("/dashboard");
    const u = userEvent.setup();
    const dialog = await openShare(u);
    await u.click(await within(dialog).findByRole("button", { name: "Stop sharing" }));
    await within(dialog).findByRole("button", { name: "Create share link" });
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(fake.callsTo("DELETE /share")).toHaveLength(1);
  });

  it("keeps sharing when the stop isn't confirmed", async () => {
    const fake = fakeApi({ ...dashboardRoutes, "GET /share": on });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderApp("/dashboard");
    const u = userEvent.setup();
    const dialog = await openShare(u);
    await u.click(await within(dialog).findByRole("button", { name: "Stop sharing" }));
    expect(fake.callsTo("DELETE /share")).toHaveLength(0);
    expect(within(dialog).getByRole("textbox", { name: "Share link" })).toBeTruthy();
  });

  it("shows a failure", async () => {
    fakeApi({ ...dashboardRoutes, "GET /share": off, "POST /share": errorReply(500, "boom") });
    renderApp("/dashboard");
    const u = userEvent.setup();
    const dialog = await openShare(u);
    await u.click(await within(dialog).findByRole("button", { name: "Create share link" }));
    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "Something went wrong on our side. Please try again.",
    );
  });
});

describe("public share page", () => {
  it("shows the owner's cards read-only, without anyone signed in", async () => {
    const fake = fakeApi({
      [`GET /shared/${TOKEN}`]: {
        status: 200,
        body: { owner: { displayName: "Alice" }, items: [card(1)], nextCursor: null },
      },
    });
    renderApp(`/share/${TOKEN}`);
    await screen.findByRole("heading", { name: "Alice's cards" });
    const article = screen.getByRole("article", { name: "Card 1" });
    expect(within(article).queryByRole("button")).toBeNull();
    expect(fake.calls.map((c) => c.path)).toEqual([`/shared/${TOKEN}`]);
  });

  it("loads more cards with the cursor", async () => {
    const fake = fakeApi({
      [`GET /shared/${TOKEN}`]: (req) =>
        req.query.get("cursor") === "next"
          ? { status: 200, body: { owner: { displayName: "Alice" }, items: [card(2)], nextCursor: null } }
          : { status: 200, body: { owner: { displayName: "Alice" }, items: [card(1)], nextCursor: "next" } },
    });
    renderApp(`/share/${TOKEN}`);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Load more" }));
    await screen.findByRole("article", { name: "Card 2" });
    expect(fake.calls).toHaveLength(2);
  });

  it("explains a link that was turned off", async () => {
    fakeApi({ [`GET /shared/${TOKEN}`]: errorReply(404, "Share link not found") });
    renderApp(`/share/${TOKEN}`);
    expect((await screen.findByRole("alert")).textContent).toMatch(/turned off/);
  });

  it("keeps the page out of search engines and the address away from other sites", async () => {
    fakeApi({
      [`GET /shared/${TOKEN}`]: {
        status: 200,
        body: { owner: { displayName: "Alice" }, items: [card(1)], nextCursor: null },
      },
    });
    const app = renderApp(`/share/${TOKEN}`);
    await screen.findByRole("heading", { name: "Alice's cards" });
    const meta = (name: string) =>
      document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content;
    expect(meta("robots")).toBe("noindex, nofollow");
    expect(meta("referrer")).toBe("strict-origin-when-cross-origin");
    const link = within(screen.getByRole("article", { name: "Card 1" })).getAllByRole("link")[0]!;
    expect(link.getAttribute("rel")).toContain("noreferrer");

    app.unmount();
    await waitFor(() => expect(meta("robots")).toBeUndefined());
  });
});
