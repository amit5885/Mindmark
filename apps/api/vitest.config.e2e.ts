import { defineConfig } from "vitest/config";

// End-to-end tests: the whole app against a real database (`pnpm db:up` first).
export default defineConfig({
  test: {
    globals: true,
    include: ["test/**/*.e2e-spec.ts"],
    setupFiles: ["test/setup-env.ts"],
  },
});
