import {
  formatRefreshToken,
  hashSecret,
  newSecret,
  parseRefreshToken,
  sameHash,
} from "./refresh-token.js";

const SESSION_ID = "3f2b8c1e-9d4a-4b6f-8e2d-1a2b3c4d5e6f";

describe("refresh tokens", () => {
  it("makes 256-bit secrets that differ every time", () => {
    const a = newSecret();
    const b = newSecret();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it("parses what it formats", () => {
    const secret = newSecret();
    const token = formatRefreshToken({ sessionId: SESSION_ID, secret });
    expect(parseRefreshToken(token)).toEqual({ sessionId: SESSION_ID, secret });
  });

  it.each([
    ["not a string", 42],
    ["undefined", undefined],
    ["empty", ""],
    ["no separator", `${SESSION_ID}`],
    ["extra part", `${SESSION_ID}.${"a".repeat(43)}.x`],
    ["bad session id", `not-a-uuid.${"a".repeat(43)}`],
    ["uppercase uuid", `${SESSION_ID.toUpperCase()}.${"a".repeat(43)}`],
    ["short secret", `${SESSION_ID}.abc`],
    ["bad characters", `${SESSION_ID}.${"$".repeat(43)}`],
  ])("rejects a malformed token (%s)", (_, raw) => {
    expect(parseRefreshToken(raw)).toBeNull();
  });

  it("hashes secrets to 64 hex characters, deterministically", () => {
    const secret = newSecret();
    expect(hashSecret(secret)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSecret(secret)).toBe(hashSecret(secret));
    expect(hashSecret(secret)).not.toBe(hashSecret(newSecret()));
  });

  it("compares hashes", () => {
    const h = hashSecret("x");
    expect(sameHash(h, h)).toBe(true);
    expect(sameHash(h, hashSecret("y"))).toBe(false);
    expect(sameHash(h, null)).toBe(false);
    expect(sameHash(h, "short")).toBe(false);
  });
});
