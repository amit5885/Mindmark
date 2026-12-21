import { addCard, expect, newUser, signIn, signUp, test } from "./fixtures";

const cardTitles = (page: import("@playwright/test").Page) =>
  page.getByRole("article").evaluateAll((cards) => cards.map((c) => c.getAttribute("aria-label")));

test("sign up, manage cards, log out and sign in again", async ({ page }) => {
  const user = newUser();
  await signUp(page, user);
  await expect(page.getByText(/No cards yet/)).toBeVisible();

  // Add: type detected from the link, or chosen.
  await addCard(page, { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "A talk", tags: "ai, video" });
  await addCard(page, { url: "https://example.com/paper", title: "A paper", tags: "ai", type: "Document" });
  await addCard(page, { url: "https://example.com/blog", title: "A post" });
  expect(await cardTitles(page)).toEqual(["A post", "A paper", "A talk"]);
  await expect(page.getByTitle("A talk")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  );

  // The same link again, written differently, is refused.
  await page.getByRole("button", { name: "Add card" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a card" });
  await dialog.getByLabel("Link").fill("https://EXAMPLE.com/blog/");
  await dialog.getByLabel("Title").fill("Again");
  await dialog.getByRole("button", { name: "Add card" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("You already saved this link");
  await page.keyboard.press("Escape");

  // Filters: by tag and by type, kept in the address.
  await page.getByRole("link", { name: "#ai (2)" }).click();
  await expect(page).toHaveURL(/\/dashboard\?tag=ai$/);
  await expect.poll(() => cardTitles(page)).toEqual(["A paper", "A talk"]);
  await page.getByRole("link", { name: "Documents" }).click();
  await expect.poll(() => cardTitles(page)).toEqual(["A paper"]);
  await page.reload();
  await expect.poll(() => cardTitles(page)).toEqual(["A paper"]);
  await page.getByRole("link", { name: "All cards" }).click();

  // Edit title and tags.
  await page.getByRole("article", { name: "A post" }).getByRole("button", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit card" });
  await edit.getByLabel("Title").fill("A better post");
  await edit.getByLabel(/^Tags/).fill("reading");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("article", { name: "A better post" })).toBeVisible();
  await expect(page.getByRole("link", { name: "#reading (1)" })).toBeVisible();

  // Delete, after confirming.
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("article", { name: "A talk" }).getByRole("button", { name: "Delete" }).click();
  await expect.poll(() => cardTitles(page)).toEqual(["A better post", "A paper"]);
  await expect(page.getByRole("link", { name: /#video/ })).toHaveCount(0);

  // Log out: private pages are closed again, and signing in brings it all back.
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await page.goto("/dashboard?tag=ai");
  await expect(page).toHaveURL(/\/signin$/);
  await signIn(page, user);
  await expect(page).toHaveURL(/\/dashboard\?tag=ai$/);
  await expect.poll(() => cardTitles(page)).toEqual(["A paper"]);
});

test("stays signed in when the 15-minute access token runs out", async ({ page, context }) => {
  await signUp(page, newUser());
  await addCard(page, { url: "https://example.com/kept", title: "Kept" });

  // Same as the token expiring: the browser drops it.
  const cookies = await context.cookies();
  expect(cookies.map((c) => c.name).sort()).toEqual(["mm_access", "mm_refresh"]);
  expect(cookies.every((c) => c.httpOnly && c.sameSite === "Strict")).toBe(true);
  await context.clearCookies({ name: "mm_access" });

  await page.reload();
  await expect(page.getByRole("article", { name: "Kept" })).toBeVisible();
  expect((await context.cookies()).map((c) => c.name)).toContain("mm_access");
});

test("the theme follows the system, and a chosen one survives a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/signin");
  const html = page.locator("html");
  await expect(html).toHaveClass(/\bdark\b/);

  // The system turns light; the user picks dark anyway.
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(html).toHaveClass(/\bdark\b/);

  // Applied by index.html before the app even starts (no white flash):
  // with the app's code blocked, only that early script can set it.
  await page.route("**/src/main.tsx", (route) => route.abort());
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
});

test("a wrong password is refused", async ({ page }) => {
  const user = newUser();
  await signUp(page, user);
  await page.getByRole("button", { name: "Log out" }).click();
  await signIn(page, { ...user, password: "not-the-password" });
  await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
  await expect(page).toHaveURL(/\/signin$/);
});

test("share a read-only link, then turn it off", async ({ page, browser }) => {
  const owner = newUser("Sharer");
  await signUp(page, owner);
  await addCard(page, { url: "https://example.com/shared", title: "Shared card", tags: "public" });

  await page.getByRole("button", { name: "Share" }).click();
  const dialog = page.getByRole("dialog", { name: "Share your cards" });
  await dialog.getByRole("button", { name: "Create share link" }).click();
  const link = await dialog.getByRole("textbox", { name: "Share link" }).inputValue();
  expect(link).toMatch(/^http:\/\/localhost:5174\/share\/[A-Za-z0-9_-]{32}$/);

  // A visitor in a separate browser, never signed in.
  const visitorContext = await browser.newContext();
  await visitorContext.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort());
  const visitor = await visitorContext.newPage();
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: "Sharer's cards" })).toBeVisible();
  const card = visitor.getByRole("article", { name: "Shared card" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button")).toHaveCount(0);
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  expect(await visitor.content()).not.toContain(owner.email);

  page.once("dialog", (d) => void d.accept());
  await dialog.getByRole("button", { name: "Stop sharing" }).click();
  await expect(dialog.getByRole("button", { name: "Create share link" })).toBeVisible();

  await visitor.reload();
  await expect(visitor.getByRole("alert")).toContainText("turned off");
  await visitorContext.close();
});

test("works with the keyboard alone, and focus is always visible", async ({ page }) => {
  await signUp(page, newUser());
  await addCard(page, { url: "https://example.com/k", title: "Keyboard card", tags: "one, two, three" });
  await page.reload();
  await expect(page.getByRole("article", { name: "Keyboard card" })).toBeVisible();

  // First Tab: a link past the sidebar, shown while focused.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to cards" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Add a card without the mouse; focus comes back to the button.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Share" })).toBeFocused();
  await page.keyboard.press("Tab");
  const add = page.getByRole("button", { name: "Add card" });
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByLabel("Link", { exact: true })).toBeFocused();
  await page.keyboard.type("https://example.com/typed");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Typed card");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("article", { name: "Typed card" })).toBeVisible();
  await expect(add).toBeFocused();

  // The theme menu: open, move down to "Dark", pick it.
  await page.getByRole("button", { name: "Theme" }).focus();
  await page.keyboard.press("Enter");
  // Check each step, as a person sees it (keys sent within a millisecond can
  // outrun the menu).
  await expect(page.getByRole("menuitemradio", { name: "System" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveClass(/dark/);

  // Tab through the whole page from the top (now in dark mode): everything
  // that takes focus shows a ring.
  await page.reload();
  await expect(page.getByRole("article", { name: "Typed card" })).toBeVisible();
  const noRing: string[] = [];
  const seen: string[] = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    // A string, as the browser-test setup has no DOM types.
    const focused = (await page.evaluate(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
      return { name: el.tagName + " " + (el.getAttribute("aria-label") || el.textContent.trim().slice(0, 30)), ring };
    })()`)) as { name: string; ring: boolean } | null;
    if (!focused) break;
    seen.push(focused.name);
    if (!focused.ring) noRing.push(focused.name);
  }
  expect(seen).toEqual(expect.arrayContaining(["A Skip to cards", "A #three (1)", "BUTTON Log out", "BUTTON Delete"]));
  expect(noRing).toEqual([]);
});

test("ask AI: the real API says it isn't set up; an answer shows with working links", async ({ page }) => {
  await signUp(page, newUser());
  await page.getByRole("link", { name: "Ask AI" }).click();
  await expect(page).toHaveURL(/\/chat$/);

  // The test API has no AI key, so this is the real "not set up" answer.
  const question = page.getByRole("textbox", { name: "Your question" });
  await question.fill("What did I save about Rust?");
  await question.press("Enter");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("AI chat isn't set up on this server yet");

  // With an AI answering (stubbed here: tests never call a real one).
  let sent: unknown;
  await page.route("**/api/v1/chat", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { reply: "Try Rust ownership: https://example.com/rust.", finish: "complete" } });
  });
  await alert.getByRole("button", { name: "Try again" }).click();
  const log = page.getByRole("log", { name: "Conversation" });
  const link = log.getByRole("link", { name: "https://example.com/rust" });
  await expect(link).toHaveAttribute("href", "https://example.com/rust");
  await expect(link).toHaveAttribute("target", "_blank");
  expect(sent).toEqual({ messages: [{ role: "user", content: "What did I save about Rust?" }] });
  await expect(question).toBeFocused();
});

test("the front page leads a visitor to sign-up, and a signed-in user past it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Keep what you meant to come back to.");
  // The serif is served by this site, not a font service (other sites are blocked here).
  await expect.poll(() => page.evaluate("document.fonts.check('500 16px \"Newsreader Variable\"')")).toBe(true);
  await page.getByRole("link", { name: "Start your Mindmark" }).click();
  await expect(page).toHaveURL(/\/signup$/);

  await signUp(page, newUser());
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  /** True when the page is wider than the screen (it would scroll sideways). */
  const overflows = (page: import("@playwright/test").Page) =>
    page.locator("html").evaluate((html) => html.scrollWidth > html.clientWidth);

  test("filters live in a slide-out menu, dialogs sit at the bottom, nothing scrolls sideways", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    expect(await overflows(page)).toBe(false);

    await signUp(page, newUser());
    await addCard(page, { url: "https://example.com/a-rather-long-address/that-goes-on", title: "Phone card", tags: "mobile" });
    await addCard(page, { url: "https://example.com/other", title: "Other card" });
    expect(await overflows(page)).toBe(false);

    // The fixed sidebar is hidden; the menu button opens the same filters.
    await expect(page.getByRole("link", { name: "#mobile (1)" })).toBeHidden();
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await menu.getByRole("link", { name: "#mobile (1)" }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/\/dashboard\?tag=mobile$/);
    await expect.poll(() => cardTitles(page)).toEqual(["Phone card"]);

    // "Log out" is an icon here, but still named.
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();

    // The add dialog is a sheet along the bottom, full width.
    await page.getByRole("button", { name: "Add card" }).click();
    const box = (await page.getByRole("dialog", { name: "Add a card" }).boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(844);
    expect(Math.round(box.width)).toBe(390);
  });

  test("the front page and sign-in fit the screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Start your Mindmark" })).toBeVisible();
    // The header keeps only "Sign in"; the page's own button does sign-up.
    await expect(page.getByRole("navigation", { name: "Account" }).getByRole("link", { name: "Create account" })).toBeHidden();
    expect(await overflows(page)).toBe(false);
    await page.goto("/signin");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByText("you chose to keep.")).toBeHidden();
    expect(await overflows(page)).toBe(false);
  });

  test("the chat fits the screen and is reached from the menu", async ({ page }) => {
    await signUp(page, newUser());
    await page.route("**/api/v1/chat", (route) =>
      route.fulfill({ json: { reply: "A long answer. ".repeat(40) + "https://example.com/" + "a".repeat(80), finish: "complete" } }),
    );
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Ask AI" }).click();
    await expect(page).toHaveURL(/\/chat$/);
    await page.getByRole("button", { name: "Group my cards by topic." }).click();
    await expect(page.getByRole("log", { name: "Conversation" }).getByRole("link")).toBeVisible();
    expect(await overflows(page)).toBe(false);
    await expect(page.getByRole("textbox", { name: "Your question" })).toBeInViewport();
  });
});
