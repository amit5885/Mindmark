import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { loadEnvFile } from "../src/config/load-env-file.js";
import { recreateDatabase, testDatabaseUrl } from "./test-db.js";

/**
 * Runs once before all end-to-end tests: a brand-new test database, built
 * from the committed migrations. So every run also proves the migrations
 * work from scratch, and no state leaks between runs.
 */
export default async function setup(): Promise<void> {
  loadEnvFile();
  const url = testDatabaseUrl();
  await recreateDatabase(url);

  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" });
  } finally {
    await pool.end();
  }
}
