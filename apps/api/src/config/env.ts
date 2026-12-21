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
  // Sign-in and sign-up attempts allowed per IP address per minute; sign-in
  // attempts are also limited to this many per email address.
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  // How many proxies stand in front of the API (0: none, the default). The
  // visitor's IP address, used by the sign-in limit, is read from the
  // X-Forwarded-For header only through this many proxies; with 0 the header
  // is ignored, so nobody can fake their address by sending it.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  // "Ask AI about your cards": which AI answers. "gemini" uses Google's free
  // tier (fine for development; Google may use what it's sent to improve its
  // products). "anthropic" uses Claude (paid, nothing used for training).
  AI_PROVIDER: z.enum(["gemini", "anthropic"]).default("gemini"),
  // Optional; each provider has its own default (see chat.module.ts).
  AI_MODEL: z.string().min(1).optional(),
  // Gemini's key, from Google AI Studio. Claude's credentials aren't listed:
  // the Anthropic SDK finds ANTHROPIC_API_KEY or an `ant auth login` profile
  // itself. Without credentials the app runs and chat answers 503.
  // Empty counts as unset, so tests can switch off a key from .env.
  GEMINI_API_KEY: z
    .string()
    .optional()
    .transform((key) => key || undefined),
  // Questions each user may ask per minute. Every question costs money.
  CHAT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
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
