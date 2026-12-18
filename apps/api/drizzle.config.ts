import { defineConfig } from "drizzle-kit";
import { parseEnv } from "./src/config/env.js";
import { loadEnvFile } from "./src/config/load-env-file.js";

// Used by `pnpm db:generate` (write a migration from the schema) and
// `pnpm db:migrate` (apply pending migrations). Migrations are plain SQL
// files in ./drizzle, reviewed and committed like code. They are applied on
// purpose, never automatically when the app starts.
loadEnvFile();
const env = parseEnv(process.env);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/database/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: env.DATABASE_URL },
  strict: true,
  verbose: true,
});
