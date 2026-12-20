import type { ChatResponse } from "@mindmark/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errorReply, fakeApi, signedIn, type FakeRequest, type Reply } from "../test/fake-api";
import { renderApp } from "../test/render";

const user = () => userEvent.setup();
const answer = (reply: string, finish: ChatResponse["finish"] = "complete"): Reply => ({
  status: 200,
  body: { reply, finish },
});

function chatApi(chat: (req: FakeRequest) => Reply | Promise<Reply>) {
  return fakeApi({
    "GET /auth/me": signedIn,
    "GET /tags": { status: 200, body: { tags: [] } },
    "POST /chat": chat,
  });
}

const question = () => screen.getByRole("textbox", { name: "Your question" });
const conversation = () => screen.getByRole("log", { name: "Conversation" });

describe("Ask AI", () => {
  it("is reached from the sidebar", async () => {
    chatApi(() => answer("hi"));
    const app = renderApp("/dashboard");
    await user().click(await screen.findByRole("link", { name: "Ask AI" }));
    expect(app.location()).toBe("/chat");
    expect(screen.getByRole("heading", { name: "Ask AI" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ask AI" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "All cards" }).getAttribute("aria-current")).toBeNull();
  });

  it("sends the question with Enter, shows Thinking…, then the answer", async () => {
    let release!: () => void;
    const fake = chatApi(() => new Promise((resolve) => (release = () => resolve(answer("You saved 2 videos.")))));
    renderApp("/chat");
    await user().type(await screenQuestion(), "Which videos?{Enter}");

    expect((await within(conversation()).findByRole("status")).textContent?.trim()).toBe("Thinking…");
    expect(within(conversation()).getByText("Which videos?")).toBeTruthy();
    expect(question()).toHaveProperty("value", "");
    release();

    expect(await within(conversation()).findByText("You saved 2 videos.")).toBeTruthy();
    expect(within(conversation()).queryByRole("status")).toBeNull();
    expect(fake.callsTo("POST /chat")[0]!.body).toEqual({ messages: [{ role: "user", content: "Which videos?" }] });
    expect(document.activeElement).toBe(question());
  });

  it("sends the whole conversation each time", async () => {
    const fake = chatApi((req) => answer(`Answer ${(req.body as { messages: unknown[] }).messages.length}`));
    renderApp("/chat");
    await user().type(await screenQuestion(), "First{Enter}");
    await within(conversation()).findByText("Answer 1");
    await user().type(question(), "Second{Enter}");
    await within(conversation()).findByText("Answer 3");
    expect(fake.callsTo("POST /chat")[1]!.body).toEqual({
      messages: [
        { role: "user", content: "First" },
        { role: "assistant", content: "Answer 1" },
        { role: "user", content: "Second" },
      ],
    });
  });

  it("makes a new line with Shift+Enter instead of sending", async () => {
    const fake = chatApi(() => answer("ok"));
    renderApp("/chat");
    await user().type(await screenQuestion(), "line one{Shift>}{Enter}{/Shift}line two");
    expect(question()).toHaveProperty("value", "line one\nline two");
    expect(fake.callsTo("POST /chat")).toHaveLength(0);
  });

  it("sends an example question", async () => {
    const fake = chatApi(() => answer("Here's the newest."));
    renderApp("/chat");
    await user().click(await screen.findByRole("button", { name: "What have I saved most recently?" }));
    await within(conversation()).findByText("Here's the newest.");
    expect(fake.callsTo("POST /chat")).toHaveLength(1);
  });

  it("links web addresses in answers", async () => {
    chatApi(() => answer("Try Rust ownership: https://example.com/rust."));
    renderApp("/chat");
    await user().type(await screenQuestion(), "Rust?{Enter}");
    const link = await within(conversation()).findByRole("link", { name: "https://example.com/rust" });
    expect(link.getAttribute("href")).toBe("https://example.com/rust");
  });

  it("says when an answer was cut off", async () => {
    chatApi(() => answer("A very long", "cut_off"));
    renderApp("/chat");
    await user().type(await screenQuestion(), "Everything{Enter}");
    expect(await screen.findByText("The answer was cut off because it got too long.")).toBeTruthy();
  });

  it("shows why the AI couldn't answer, and tries again", async () => {
    const fake = chatApi(() => errorReply(503, "AI chat isn't set up on this server yet"));
    renderApp("/chat");
    await user().type(await screenQuestion(), "Hello{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("AI chat isn't set up on this server yet");

    fake.route("POST /chat", () => answer("Now it works."));
    await user().click(within(alert).getByRole("button", { name: "Try again" }));
    await within(conversation()).findByText("Now it works.");
    expect(fake.callsTo("POST /chat")[1]!.body).toEqual({ messages: [{ role: "user", content: "Hello" }] });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(question());
  });

  it("replaces a failed question with the next one asked", async () => {
    const fake = chatApi(() => errorReply(503, "The AI isn't available right now. Try again in a moment."));
    renderApp("/chat");
    await user().type(await screenQuestion(), "Lost{Enter}");
    await screen.findByRole("alert");
    fake.route("POST /chat", () => answer("Got it."));
    await user().type(question(), "Instead{Enter}");
    await within(conversation()).findByText("Got it.");
    expect(fake.callsTo("POST /chat")[1]!.body).toEqual({ messages: [{ role: "user", content: "Instead" }] });
    expect(within(conversation()).queryByText("Lost")).toBeNull();
  });

  it("starts over with New chat", async () => {
    chatApi(() => answer("Answer"));
    renderApp("/chat");
    await user().type(await screenQuestion(), "Hi{Enter}");
    await within(conversation()).findByText("Answer");
    await user().click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.getByRole("button", { name: "What have I saved most recently?" })).toBeTruthy();
  });

  it("needs sign-in", async () => {
    fakeApi({ "GET /auth/me": errorReply(401, "Not signed in"), "POST /auth/refresh": errorReply(401, "No session") });
    const app = renderApp("/chat");
    await waitFor(() => expect(app.location()).toBe("/signin"));
  });
});

/** The question box, once the page has loaded. */
async function screenQuestion() {
  return screen.findByRole("textbox", { name: "Your question" });
}
