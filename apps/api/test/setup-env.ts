import { loadEnvFile } from "../src/config/load-env-file.js";

// End-to-end tests use the same .env as the app (DATABASE_URL in particular).
loadEnvFile();
