import { test as base, expect, type Page } from "@playwright/test";

/**
 * Every test gets a page that can't reach the internet: YouTube players and
 * X's tweet script are blocked, so tests are fast, don't depend on other
 * sites being up, and send them nothing. Only localhost is allowed.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort());
    await use(context);
  },
});

export { expect };

let counter = 0;

/** A user nobody else has used in this run. */
export function newUser(name = "Alice") {
  counter += 1;
  return {
    displayName: name,
    email: `${name.toLowerCase()}-${Date.now()}-${counter}@example.com`,
    password: "correct-horse-battery",
  };
}

export type TestUser = ReturnType<typeof newUser>;

export async function signUp(page: Page, user: TestUser) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Display name").fill(user.displayName);
  await page.getByLabel(/^Password/).fill(user.password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText(`Signed in as ${user.displayName}`)).toBeVisible();
}

export async function signIn(page: Page, user: TestUser) {
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function addCard(
  page: Page,
  card: { url: string; title: string; tags?: string; type?: string },
) {
  await page.getByRole("button", { name: "Add card" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a card" });
  await dialog.getByLabel("Link").fill(card.url);
  await dialog.getByLabel("Title").fill(card.title);
  if (card.type) await dialog.getByLabel("Type").selectOption({ label: card.type });
  if (card.tags) await dialog.getByLabel(/^Tags/).fill(card.tags);
  await dialog.getByRole("button", { name: "Add card" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("article", { name: card.title })).toBeVisible();
}
