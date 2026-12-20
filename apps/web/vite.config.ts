import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// In development the website calls /api on its own address and Vite forwards
// it to the API. To the browser they are one site, which the API's
// SameSite=Strict cookies require (see the README). In production a reverse
// proxy does the same job.
const API_TARGET = process.env.API_URL ?? "http://localhost:3000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // One file of ~530 KB (~172 KB gzipped), measured 2026-12-20: React ~215,
    // zod ~84, router + TanStack Query ~73, Radix + icons ~60, our code ~36.
    // Splitting per page saved almost nothing (every page needs React, zod
    // and Radix) and made the dashboard wait for a second download. Warn
    // again if it grows noticeably.
    chunkSizeWarningLimit: 600,
  },
  server: {
    proxy: {
      "/api": { target: API_TARGET, changeOrigin: false },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test/setup.ts"],
    restoreMocks: true,
    // Tests see CSS as empty, except index.css: the contrast test reads its colors.
    css: { include: [/index\.css/] },
  },
});
