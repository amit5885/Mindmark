import { loadEnvFile } from "../src/config/load-env-file.js";
import { testDatabaseUrl } from "./test-db.js";

// Runs in every test file before it loads. The app under test reads
// DATABASE_URL, so point it at the test database, never the dev one.
loadEnvFile();
process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = "test";
