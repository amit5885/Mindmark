import { isShareToken, newShareToken } from "./share-token.js";

describe("share tokens", () => {
  it("are 32 URL-safe characters and never repeat", () => {
    const tokens = new Set(Array.from({ length: 1000 }, newShareToken));
    expect(tokens.size).toBe(1000);
    for (const token of tokens) expect(isShareToken(token)).toBe(true);
  });

  it.each([
    ["too short", "abc"],
    ["too long", "a".repeat(33)],
    ["bad characters", "a".repeat(31) + "/"],
    ["not a string", 42],
    ["empty", ""],
  ])("rejects %s", (_, value) => {
    expect(isShareToken(value)).toBe(false);
  });
});
