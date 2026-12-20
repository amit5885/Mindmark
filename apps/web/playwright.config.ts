import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests: a real Chromium drives the real website, which talks to the
 * real API and a real (throwaway) database. Ports differ from the dev ones,
 * so these can run while `pnpm dev:api` / `pnpm dev:web` are running.
 *
 * The database is created fresh for every run (e2e/prepare-db.mjs, run just
 * before the API starts). Its name must end in "_test".
 */
export const DATABASE_URL =
  process.env.BROWSER_TEST_DATABASE_URL ??
  "postgres://mindmark:mindmark@localhost:5433/mindmark_browser_test";

const API_PORT = 3100;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: "./e2e",
  // Tests share one API and database; each signs up its own user, so they
  // don't see each other's data. One at a time keeps failures easy to read.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Fresh database, then the built API as it runs in production (but
      // with NODE_ENV=test).
      command: "node ../web/e2e/prepare-db.mjs && pnpm build && node dist/main.js",
      cwd: "../api",
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NODE_ENV: "test",
        PORT: String(API_PORT),
        DATABASE_URL,
        JWT_ACCESS_SECRET: randomBytes(48).toString("base64url"),
        AUTH_RATE_LIMIT_PER_MINUTE: "1000",
        // Never a real AI, even with keys in apps/api/.env (these win over
        // the file): chat answers 503 "not set up", which the tests check.
        AI_PROVIDER: "gemini",
        GEMINI_API_KEY: "",
      },
    },
    {
      command: `pnpm exec vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      env: { API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});
