/**
 * Loads a .env file into process.env if it exists, using Node's built-in
 * loader (no dotenv dependency). Variables already set in the real environment
 * win over the file, so production can configure the app without a file.
 */
export function loadEnvFile(path = ".env"): void {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
