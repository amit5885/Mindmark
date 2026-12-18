import { defineConfig } from "vitest/config";

// Unit tests: fast, no database. Files next to the code, named *.spec.ts.
export default defineConfig({
  test: {
    globals: true,
    include: ["src/**/*.spec.ts"],
  },
});
