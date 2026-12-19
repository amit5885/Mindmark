import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * A refresh token is "<session id>.<secret>". The id finds the session row
 * even when the secret is an old one, which is how reuse of a stolen token is
 * detected. The secret is 32 random bytes (256 bits); only its hash is stored.
 */
export interface RefreshToken {
  sessionId: string;
  secret: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET = /^[A-Za-z0-9_-]{43}$/; // 32 bytes, base64url, no padding

export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function formatRefreshToken({ sessionId, secret }: RefreshToken): string {
  return `${sessionId}.${secret}`;
}

/** Returns null for anything that is not a well-formed token. */
export function parseRefreshToken(raw: unknown): RefreshToken | null {
  if (typeof raw !== "string") return null;
  const [sessionId, secret, ...rest] = raw.split(".");
  if (rest.length > 0 || !sessionId || !secret) return null;
  if (!UUID.test(sessionId) || !SECRET.test(secret)) return null;
  return { sessionId, secret };
}

/** SHA-256 is enough here: the secret is random, not a guessable password. */
export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

/** Constant-time comparison of two hex hashes. */
export function sameHash(a: string, b: string | null): boolean {
  if (b === null || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
