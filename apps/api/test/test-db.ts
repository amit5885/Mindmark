import { getTableName, is, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { PgTable } from "drizzle-orm/pg-core";
import pg from "pg";
import type { Database } from "../src/database/database.module.js";
import * as schema from "../src/database/schema/index.js";

/**
 * The test database URL, from TEST_DATABASE_URL. Its name must end in
 * "_test": tests delete all data, so this guard makes it impossible to point
 * them at a development or production database by mistake.
 */
export function testDatabaseUrl(): string {
  const raw = process.env.TEST_DATABASE_URL;
  if (!raw) {
    throw new Error("TEST_DATABASE_URL is not set (see apps/api/.env.example)");
  }
  const name = databaseName(raw);
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against "${name}": the test database name must end in "_test"`,
    );
  }
  return raw;
}

export function databaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.slice(1));
}

/** Drops and recreates the database named in `url` (connects to "postgres"). */
export async function recreateDatabase(url: string): Promise<void> {
  const name = databaseName(url);
  if (!/^[a-z0-9_]+$/.test(name)) {
    throw new Error(`Unexpected characters in test database name "${name}"`);
  }
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
}

export interface TestDb {
  db: Database;
  pool: pg.Pool;
}

export function connectTestDb(): TestDb {
  const pool = new pg.Pool({ connectionString: testDatabaseUrl(), max: 2 });
  return { pool, db: drizzle({ client: pool, schema }) };
}

/** Deletes every row from every table in the schema (new tables included). */
export async function truncateAll(db: Database): Promise<void> {
  const names: string[] = [];
  for (const value of Object.values(schema) as unknown[]) {
    if (is(value, PgTable)) names.push(`"${getTableName(value)}"`);
  }
  await db.execute(sql.raw(`TRUNCATE ${names.join(", ")} CASCADE`));
}
