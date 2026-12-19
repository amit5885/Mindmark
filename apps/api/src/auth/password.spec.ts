import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password.js";

describe("passwords", () => {
  it("hashes with Argon2id and a random salt", async () => {
    const a = await hashPassword("correct horse battery");
    const b = await hashPassword("correct horse battery");
    expect(a).toMatch(/^\$argon2id\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain("correct horse battery");
  });

  it("accepts the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("correct horse battery");
    await expect(verifyPassword(stored, "correct horse battery")).resolves.toBe(true);
    await expect(verifyPassword(stored, "correct horse batterY")).resolves.toBe(false);
  });

  it("rejects everything when the stored hash is malformed", async () => {
    await expect(verifyPassword("not-a-hash", "anything")).resolves.toBe(false);
    await expect(verifyPassword("", "")).resolves.toBe(false);
  });

  it("dummy check always fails", async () => {
    await expect(verifyAgainstDummy("dummy password for timing only")).resolves.toBe(
      false,
    );
  });
});
