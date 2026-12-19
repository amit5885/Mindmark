import { defineConfig } from "vitest/config";

// End-to-end tests: the whole app against a real, throwaway test database
// (`pnpm db:up` first). Files run one at a time because they share it.
export default defineConfig({
  test: {
    globals: true,
    include: ["test/**/*.e2e-spec.ts"],
    globalSetup: ["test/global-setup.ts"],
    setupFiles: ["test/setup-env.ts"],
    fileParallelism: false,
  },
});
