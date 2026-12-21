import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errorReply, fakeApi, signedIn, signedOut } from "../test/fake-api";
import { renderApp } from "../test/render";

const visitor = { "GET /auth/me": signedOut, "POST /auth/refresh": signedOut };

describe("landing page", () => {
  it("tells visitors what Mindmark is and leads to sign-up", async () => {
    fakeApi(visitor);
    const app = renderApp("/");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Keep what you meant to come back to.");
    for (const name of ["Three small habits, one calm place.", "Ask what you've kept.", "Start with one link."]) {
      expect(screen.getByRole("heading", { name })).toBeTruthy();
    }
    await userEvent.setup().click(screen.getByRole("link", { name: "Start your Mindmark" }));
    await screen.findByRole("heading", { name: "Create your account" });
    expect(app.location()).toBe("/signup");
  });

  it("has a sign-in link in the header", async () => {
    fakeApi(visitor);
    const app = renderApp("/");
    const header = screen.getByRole("navigation", { name: "Account" });
    await userEvent.setup().click(within(header).getByRole("link", { name: "Sign in" }));
    await screen.findByRole("heading", { name: "Sign in" });
    expect(app.location()).toBe("/signin");
  });

  it("sends signed-in visitors on to their cards", async () => {
    fakeApi({ "GET /auth/me": signedIn, "GET /contents": { status: 200, body: { items: [], nextCursor: null } }, "GET /tags": { status: 200, body: [] } });
    const app = renderApp("/");
    await screen.findByRole("heading", { name: "All cards" });
    expect(app.location()).toBe("/dashboard");
  });

  it("still shows when the API is down", async () => {
    fakeApi({ "GET /auth/me": errorReply(500, "Internal server error") });
    renderApp("/");
    // Shown at once, and not replaced by an error once the check fails.
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Keep what you meant to come back to.");
  });

  it("is where unknown addresses lead", async () => {
    fakeApi(visitor);
    const app = renderApp("/no-such-page");
    expect(await screen.findByRole("link", { name: "Start your Mindmark" })).toBeTruthy();
    expect(app.location()).toBe("/");
  });
});
