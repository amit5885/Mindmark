import { z } from "zod";

/**
 * Every environment variable the API reads, in one place. The app refuses to
 * start if any is missing or malformed, so a bad deploy fails immediately
 * instead of at the first request that happens to need the value.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "must be a postgres:// or postgresql:// URL",
  }),
  // Signs access tokens. Anyone who knows it can log in as any user.
  JWT_ACCESS_SECRET: z
    .string({ error: "is required" })
    .min(32, "must be at least 32 characters (use a long random string)"),
  // Sign-in and sign-up attempts allowed per IP address per minute.
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates raw environment variables. The error lists every problem at once,
 * and only names and reasons: never values, which may contain passwords.
 */
export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
}
