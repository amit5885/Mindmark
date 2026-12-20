import type { ContentView } from "@mindmark/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errorReply, fakeApi, signedIn, type FakeRequest, type Reply } from "../test/fake-api";
import { renderApp } from "../test/render";

let seq = 0;
function card(title: string, extra: Partial<ContentView> = {}): ContentView {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    url: `https://example.com/${seq}`,
    type: "article",
    title,
    tags: [],
    createdAt: "2026-12-19T10:00:00.000Z",
    updatedAt: "2026-12-19T10:00:00.000Z",
    ...extra,
  };
}

/**
 * A tiny in-memory API for cards: filters, pages of `pageSize`, and changes
 * that later reads see, like the real one.
 */
function cardApi(initial: ContentView[], pageSize = 50) {
  const cards = [...initial];
  const list = (req: FakeRequest): Reply => {
    const type = req.query.get("type");
    const tag = req.query.get("tag");
    const matching = cards.filter((c) => (!type || c.type === type) && (!tag || c.tags.includes(tag)));
    const start = Number(req.query.get("cursor") ?? 0);
    const items = matching.slice(start, start + pageSize);
    const next = start + pageSize < matching.length ? String(start + pageSize) : null;
    return { status: 200, body: { items, nextCursor: next } };
  };
  const tags = (): Reply => {
    const counts = new Map<string, number>();
    for (const c of cards) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return { status: 200, body: { tags: [...counts].map(([name, count]) => ({ name, count })) } };
  };
  const fake = fakeApi({
    "GET /auth/me": signedIn,
    "GET /contents": list,
    "GET /tags": tags,
    "POST /contents": (req) => {
      const body = req.body as Pick<ContentView, "url" | "title" | "tags"> & { type?: ContentView["type"] };
      if (cards.some((c) => c.url === body.url)) {
        return errorReply(409, "You already saved this link", { existingId: "x" });
      }
      const created = card(body.title, { url: body.url, type: body.type ?? "article", tags: body.tags });
      cards.unshift(created);
      return { status: 201, body: { content: created } };
    },
  });
  return { cards, fake };
}

const user = () => userEvent.setup();
const cardTitles = () => screen.queryAllByRole("article").map((a) => a.getAttribute("aria-label"));

describe("cards list", () => {
  it("shows the user's cards, newest first, with their tags", async () => {
    cardApi([card("Newest", { tags: ["ai"] }), card("Older")]);
    renderApp("/dashboard");
    await screen.findByRole("article", { name: "Newest" });
    expect(cardTitles()).toEqual(["Newest", "Older"]);
    const newest = screen.getByRole("article", { name: "Newest" });
    expect(within(within(newest).getByRole("list", { name: "Tags" })).getByText("#ai")).toBeTruthy();
  });

  it("says so when there are no cards yet", async () => {
    cardApi([]);
    renderApp("/dashboard");
    await screen.findByText(/No cards yet/);
  });

  it("loads more cards on request, using the cursor", async () => {
    const { fake } = cardApi([card("1"), card("2"), card("3")], 2);
    renderApp("/dashboard");
    await screen.findByRole("article", { name: "2" });
    expect(cardTitles()).toEqual(["1", "2"]);
    await user().click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByRole("article", { name: "3" });
    expect(cardTitles()).toEqual(["1", "2", "3"]);
    expect(fake.callsTo("GET /contents").at(-1)!.query.get("cursor")).toBe("2");
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("shows a failure with a way to try again", async () => {
    let fail = true;
    fakeApi({
      "GET /auth/me": signedIn,
      "GET /tags": { status: 200, body: { tags: [] } },
      "GET /contents": () =>
        fail ? errorReply(500, "Internal server error") : { status: 200, body: { items: [card("Back")], nextCursor: null } },
    });
    renderApp("/dashboard");
    await screen.findByText("Something went wrong on our side. Please try again.");
    fail = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("article", { name: "Back" });
  });

  it("never makes a non-web link clickable", async () => {
    cardApi([card("Odd", { url: "javascript:alert(1)" })]);
    renderApp("/dashboard");
    const odd = await screen.findByRole("article", { name: "Odd" });
    expect(within(odd).queryByRole("link")).toBeNull();
  });
});

describe("filters", () => {
  it("filters by type from the sidebar and keeps it in the address", async () => {
    const { fake } = cardApi([card("Talk", { type: "youtube", url: "https://youtu.be/dQw4w9WgXcQ" }), card("Post")]);
    const app = renderApp("/dashboard");
    await screen.findByRole("article", { name: "Post" });
    await user().click(screen.getByRole("link", { name: /Videos/ }));
    await waitFor(() => expect(cardTitles()).toEqual(["Talk"]));
    expect(app.location()).toBe("/dashboard?type=youtube");
    expect(fake.callsTo("GET /contents").at(-1)!.query.get("type")).toBe("youtube");
    expect(screen.getByRole("heading", { name: "Videos" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Videos/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByTitle("Talk").getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
  });

  it("lists tags with counts and filters by one", async () => {
    cardApi([card("A", { tags: ["ai"] }), card("B", { tags: ["ai", "go"] }), card("C")]);
    renderApp("/dashboard");
    const aiLink = await screen.findByRole("link", { name: "#ai (2)" });
    await user().click(aiLink);
    await waitFor(() => expect(cardTitles()).toEqual(["A", "B"]));
    expect(screen.getByRole("heading", { name: "#ai" })).toBeTruthy();
  });

  it("hides tags no card uses any more", async () => {
    fakeApi({
      "GET /auth/me": signedIn,
      "GET /contents": { status: 200, body: { items: [], nextCursor: null } },
      "GET /tags": { status: 200, body: { tags: [{ name: "gone", count: 0 }] } },
    });
    renderApp("/dashboard");
    await screen.findByText("No tags yet.");
    expect(screen.queryByRole("link", { name: /#gone/ })).toBeNull();
  });

  it("opens the filters in a menu (for phones); picking one closes it", async () => {
    cardApi([card("A", { tags: ["ai"] }), card("B")]);
    const app = renderApp("/dashboard");
    await screen.findByRole("article", { name: "A" });
    const menuButton = screen.getByRole("button", { name: "Open menu" });
    await user().click(menuButton);

    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(within(menu).getByText("Alice")).toBeTruthy();
    await user().click(within(menu).getByRole("link", { name: "#ai (1)" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(app.location()).toBe("/dashboard?tag=ai");
    await waitFor(() => expect(cardTitles()).toEqual(["A"]));
    expect(document.activeElement).toBe(menuButton);
  });

  it("closes the menu with Escape", async () => {
    cardApi([card("A")]);
    renderApp("/dashboard");
    await user().click(await screen.findByRole("button", { name: "Open menu" }));
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeTruthy();
    await user().keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opens with the filter from the address and says when nothing matches", async () => {
    const { fake } = cardApi([card("A")]);
    renderApp("/dashboard?tag=nothing");
    await screen.findByText("No cards match this filter.");
    expect(fake.callsTo("GET /contents")[0]!.query.get("tag")).toBe("nothing");
  });
});

describe("adding a card", () => {
  async function openForm() {
    await user().click(await screen.findByRole("button", { name: "Add card" }));
    return screen.getByRole("dialog", { name: "Add a card" });
  }

  it("checks the form with the shared rules before sending", async () => {
    const { fake } = cardApi([]);
    renderApp("/dashboard");
    const dialog = await openForm();
    await user().type(within(dialog).getByLabelText("Link"), "ftp://example.com");
    await user().click(within(dialog).getByRole("button", { name: "Add card" }));
    expect(within(dialog).getByText("Enter a full web link starting with http:// or https://")).toBeTruthy();
    expect(within(dialog).getByText("Title is required")).toBeTruthy();
    expect(fake.callsTo("POST /contents")).toHaveLength(0);
  });

  it("shows the detected type, saves, closes and shows the new card and tag", async () => {
    const { fake } = cardApi([card("Old")]);
    renderApp("/dashboard");
    const dialog = await openForm();
    const u = user();
    await u.type(within(dialog).getByLabelText("Link"), "https://x.com/someone/status/1");
    expect(within(dialog).getByRole("option", { name: "Detect from link (Tweet)" })).toBeTruthy();
    await u.type(within(dialog).getByLabelText("Title"), "  A thread ");
    await u.type(within(dialog).getByLabelText(/^Tags/), "ai, AI, reading");
    await u.click(within(dialog).getByRole("button", { name: "Add card" }));

    await screen.findByRole("article", { name: "A thread" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cardTitles()).toEqual(["A thread", "Old"]);
    expect(fake.callsTo("POST /contents")[0]!.body).toEqual({
      url: "https://x.com/someone/status/1",
      title: "A thread",
      tags: ["ai", "reading"],
    });
    await screen.findByRole("link", { name: "#reading (1)" });
  });

  it("sends a chosen type instead of detecting one", async () => {
    const { fake } = cardApi([]);
    renderApp("/dashboard");
    const dialog = await openForm();
    const u = user();
    await u.type(within(dialog).getByLabelText("Link"), "https://example.com/paper");
    await u.type(within(dialog).getByLabelText("Title"), "Paper");
    await u.selectOptions(within(dialog).getByLabelText("Type"), "Document");
    await u.click(within(dialog).getByRole("button", { name: "Add card" }));
    await screen.findByRole("article", { name: "Paper" });
    expect(fake.callsTo("POST /contents")[0]!.body).toMatchObject({ type: "document" });
  });

  it("explains a duplicate link and keeps the form open", async () => {
    cardApi([card("Saved", { url: "https://example.com/dup" })]);
    renderApp("/dashboard");
    const dialog = await openForm();
    const u = user();
    await u.type(within(dialog).getByLabelText("Link"), "https://example.com/dup");
    await u.type(within(dialog).getByLabelText("Title"), "Again");
    await u.click(within(dialog).getByRole("button", { name: "Add card" }));
    expect((await within(dialog).findByRole("alert")).textContent).toBe("You already saved this link");
  });

  it("moves focus into the dialog, and back to the button when it closes", async () => {
    cardApi([]);
    renderApp("/dashboard");
    const opener = await screen.findByRole("button", { name: "Add card" });
    await user().click(opener);
    const dialog = screen.getByRole("dialog", { name: "Add a card" });
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByLabelText("Link")));
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    await user().keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("closes with Escape without saving", async () => {
    const { fake } = cardApi([]);
    renderApp("/dashboard");
    await openForm();
    await user().keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fake.callsTo("POST /contents")).toHaveLength(0);
  });
});

describe("editing and deleting", () => {
  it("edits title, type and tags (not the link) and shows the change", async () => {
    const target = card("Before", { tags: ["ai"] });
    const { fake } = cardApi([target]);
    fake.route("PATCH /contents/" + target.id, (req) => {
      Object.assign(target, req.body);
      return { status: 200, body: { content: target } };
    });
    renderApp("/dashboard");
    const article = await screen.findByRole("article", { name: "Before" });
    await user().click(within(article).getByRole("button", { name: "Edit" }));
    const dialog = screen.getByRole("dialog", { name: "Edit card" });
    expect(within(dialog).queryByLabelText("Link")).toBeNull();
    expect((within(dialog).getByLabelText(/^Tags/) as HTMLInputElement).value).toBe("ai");

    const u = user();
    const title = within(dialog).getByLabelText("Title");
    await u.clear(title);
    await u.type(title, "After");
    await u.click(within(dialog).getByRole("button", { name: "Save" }));

    await screen.findByRole("article", { name: "After" });
    expect(fake.callsTo(`PATCH /contents/${target.id}`)[0]!.body).toEqual({
      title: "After",
      type: "article",
      tags: ["ai"],
    });
  });

  it("deletes after confirming, and refreshes the list and tags", async () => {
    const target = card("Doomed", { tags: ["old"] });
    const { cards, fake } = cardApi([target, card("Keeper")]);
    fake.route(`DELETE /contents/${target.id}`, () => {
      cards.splice(cards.indexOf(target), 1);
      return { status: 204 };
    });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    renderApp("/dashboard");
    await screen.findByRole("link", { name: "#old (1)" });
    const article = screen.getByRole("article", { name: "Doomed" });
    await user().click(within(article).getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith(`Delete "Doomed"? This can't be undone.`);
    await waitFor(() => expect(cardTitles()).toEqual(["Keeper"]));
    await waitFor(() => expect(screen.queryByRole("link", { name: /#old/ })).toBeNull());
  });

  it("does nothing when the delete isn't confirmed", async () => {
    const target = card("Safe");
    const { fake } = cardApi([target]);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderApp("/dashboard");
    const article = await screen.findByRole("article", { name: "Safe" });
    await user().click(within(article).getByRole("button", { name: "Delete" }));
    expect(fake.calls.some((c) => c.method === "DELETE")).toBe(false);
  });
});
