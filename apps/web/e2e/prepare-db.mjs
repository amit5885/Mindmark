// Run before the API starts in browser tests (see playwright.config.ts):
// a brand-new database built from the committed migrations, the same way
// the API's own end-to-end tests do it. Plain JavaScript, so Node runs it
// as is.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const name = decodeURIComponent(new URL(url).pathname.slice(1));
// Everything in it is deleted: never let this point at a real database.
if (!/^[a-z0-9_]+_test$/.test(name)) {
  throw new Error(`Refusing to use database "${name}": its name must end in "_test"`);
}

const admin = new URL(url);
admin.pathname = "/postgres";
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
try {
  await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${name}`);
} finally {
  await client.end();
}

const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  const migrationsFolder = fileURLToPath(new URL("../../api/drizzle", import.meta.url));
  await migrate(drizzle({ client: pool }), { migrationsFolder });
} finally {
  await pool.end();
}
console.log(`Browser test database "${name}" is ready`);
