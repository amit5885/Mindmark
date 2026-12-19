import { randomBytes } from "node:crypto";

/**
 * Share tokens: 24 random bytes (192 bits) as 32 URL-safe characters. That's
 * far beyond guessing, so the link itself is the permission to view.
 */
const TOKEN = /^[A-Za-z0-9_-]{32}$/;

export function newShareToken(): string {
  return randomBytes(24).toString("base64url");
}

export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN.test(value);
}
