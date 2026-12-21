import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../api/client";
import { ALICE, errorReply, fakeApi, signedIn, signedOut } from "../test/fake-api";
import { renderApp } from "../test/render";

const user = () => userEvent.setup();

async function fillSignin(email: string, password: string) {
  const u = user();
  await u.type(await screen.findByLabelText("Email"), email);
  await u.type(screen.getByLabelText("Password"), password);
  await u.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("signed out", () => {
  it("sends visitors of private pages to sign-in", async () => {
    fakeApi({ "GET /auth/me": signedOut, "POST /auth/refresh": signedOut });
    const app = renderApp("/dashboard");
    await screen.findByRole("heading", { name: "Sign in" });
    expect(app.location()).toBe("/signin");
  });

  it("shows a server failure instead of pretending the user is signed out", async () => {
    fakeApi({ "GET /auth/me": errorReply(500, "Internal server error") });
    const app = renderApp("/dashboard");
    await screen.findByText("Something went wrong on our side. Please try again.");
    expect(app.location()).toBe("/dashboard");
  });
});

describe("sign in", () => {
  it("checks the form before sending anything", async () => {
    const fake = fakeApi({ "GET /auth/me": signedOut, "POST /auth/refresh": signedOut });
    renderApp("/signin");
    await user().click(await screen.findByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email address")).toBeTruthy();
    expect(screen.getByText("Password is required")).toBeTruthy();
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");
    expect(fake.callsTo("POST /auth/signin")).toHaveLength(0);
  });

  it("shows the API's message for a wrong password and stays on the page", async () => {
    fakeApi({
      "GET /auth/me": signedOut,
      "POST /auth/refresh": signedOut,
      "POST /auth/signin": errorReply(401, "Invalid email or password"),
    });
    const app = renderApp("/signin");
    await fillSignin("alice@example.com", "wrong-password");
    expect((await screen.findByRole("alert")).textContent).toBe("Invalid email or password");
    expect(app.location()).toBe("/signin");
  });

  it("shows the rate-limit message", async () => {
    fakeApi({
      "GET /auth/me": signedOut,
      "POST /auth/refresh": signedOut,
      "POST /auth/signin": errorReply(429, "Too many attempts, try again in a minute"),
    });
    renderApp("/signin");
    await fillSignin("alice@example.com", "whatever-1");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Too many attempts, try again in a minute",
    );
  });

  it("signs in, sends normalized input, and opens the page that was asked for", async () => {
    const fake = fakeApi({
      "GET /auth/me": signedOut,
      "POST /auth/refresh": signedOut,
      "POST /auth/signin": signedIn,
    });
    const app = renderApp("/dashboard?tag=ai");
    await screen.findByRole("heading", { name: "Sign in" });
    await fillSignin("  Alice@Example.com ", "alice-password");

    await screen.findByText("Alice");
    expect(app.location()).toBe("/dashboard?tag=ai");
    expect(fake.callsTo("POST /auth/signin")[0]!.body).toEqual({
      email: "alice@example.com",
      password: "alice-password",
    });
  });

  it("never sends the user on to another site after signing in", async () => {
    fakeApi({ "GET /auth/me": signedIn });
    const app = renderApp({ pathname: "/signin", state: { from: "//evil.example/phish" } });
    await screen.findByText("Alice");
    expect(app.location()).toBe("/dashboard");
  });

  it("sends an already signed-in user to the dashboard", async () => {
    fakeApi({ "GET /auth/me": signedIn });
    const app = renderApp("/signin");
    await screen.findByText("Alice");
    expect(app.location()).toBe("/dashboard");
  });
});

describe("sign up", () => {
  async function fillSignup(values: { email: string; displayName: string; password: string }) {
    const u = user();
    await u.type(await screen.findByLabelText("Email"), values.email);
    await u.type(screen.getByLabelText("Display name"), values.displayName);
    await u.type(screen.getByLabelText(/^Password/), values.password);
    await u.click(screen.getByRole("button", { name: "Sign up" }));
  }

  it("applies the same rules as the API", async () => {
    const fake = fakeApi({ "GET /auth/me": signedOut, "POST /auth/refresh": signedOut });
    renderApp("/signup");
    await fillSignup({ email: "nope", displayName: "   ", password: "short" });
    expect(screen.getByText("Enter a valid email address")).toBeTruthy();
    expect(screen.getByText("Display name is required")).toBeTruthy();
    expect(screen.getByText("Password must be at least 8 characters")).toBeTruthy();
    expect(fake.callsTo("POST /auth/signup")).toHaveLength(0);
  });

  it("explains when the email is already taken", async () => {
    fakeApi({
      "GET /auth/me": signedOut,
      "POST /auth/refresh": signedOut,
      "POST /auth/signup": errorReply(409, "An account with this email already exists"),
    });
    renderApp("/signup");
    await fillSignup({ email: "alice@example.com", displayName: "Alice", password: "password-1" });
    expect((await screen.findByRole("alert")).textContent).toBe(
      "An account with this email already exists",
    );
  });

  it("shows field problems the API found", async () => {
    fakeApi({
      "GET /auth/me": signedOut,
      "POST /auth/refresh": signedOut,
      "POST /auth/signup": errorReply(400, "Validation failed", [
        { field: "email", message: "Email is too long" },
      ]),
    });
    renderApp("/signup");
    await fillSignup({ email: "alice@example.com", displayName: "Alice", password: "password-1" });
    await screen.findByText("Email is too long");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("creates the account and lands signed in on the dashboard", async () => {
    const fake = fakeApi({
      "GET /auth/me": signedOut,
      "POST /auth/refresh": signedOut,
      "POST /auth/signup": { status: 201, body: { user: ALICE } },
    });
    const app = renderApp("/signup");
    await fillSignup({ email: "alice@example.com", displayName: " Alice ", password: "password-1" });
    await screen.findByText("Alice");
    expect(app.location()).toBe("/dashboard");
    expect(fake.callsTo("POST /auth/signup")[0]!.body).toEqual({
      email: "alice@example.com",
      displayName: "Alice",
      password: "password-1",
    });
  });
});

describe("log out and session end", () => {
  it("logs out, forgets the user, and protects pages again", async () => {
    const fake = fakeApi({
      "GET /auth/me": [signedIn, signedOut],
      "POST /auth/refresh": signedOut,
      "POST /auth/logout": { status: 204 },
    });
    const app = renderApp("/dashboard");
    await user().click(await screen.findByRole("button", { name: "Log out" }));
    await screen.findByRole("heading", { name: "Sign in" });
    expect(app.location()).toBe("/signin");
    expect(fake.callsTo("POST /auth/logout")).toHaveLength(1);
    expect(app.client.getQueryData(["me"])).toBeNull();
  });

  it("still signs out locally when the logout request fails (e.g. offline)", async () => {
    fakeApi({
      "GET /auth/me": signedIn,
      "POST /auth/logout": errorReply(500, "Internal server error"),
    });
    const app = renderApp("/dashboard");
    await user().click(await screen.findByRole("button", { name: "Log out" }));
    await waitFor(() => expect(app.location()).toBe("/signin"));
  });

  it("sends the user to sign-in when the session ends while they are working", async () => {
    fakeApi({
      "GET /auth/me": signedIn,
      "GET /tags": signedOut,
      "POST /auth/refresh": signedOut,
    });
    const app = renderApp("/dashboard");
    await screen.findByText("Alice");
    // Any request that finds the session gone (e.g. expired after 30 days).
    await app.client.fetchQuery({ queryKey: ["tags"], queryFn: () => api("/tags") }).catch(() => {});
    await screen.findByRole("heading", { name: "Sign in" });
    expect(app.location()).toBe("/signin");
  });
});
