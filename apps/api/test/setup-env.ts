import { randomBytes } from "node:crypto";
import { loadEnvFile } from "../src/config/load-env-file.js";
import { testDatabaseUrl } from "./test-db.js";

// Runs in every test file before it loads. The app under test reads
// DATABASE_URL, so point it at the test database, never the dev one.
loadEnvFile();
process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = "test";
// Tests don't depend on a secret in .env (e.g. in CI); a fresh one per run.
process.env.JWT_ACCESS_SECRET ??= randomBytes(48).toString("base64url");
// Tests sign in many times from one address; the rate-limit test sets its own.
process.env.AUTH_RATE_LIMIT_PER_MINUTE = "1000";
