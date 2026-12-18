import { parseEnv } from "./env.js";

const DATABASE_URL = "postgres://user:s3cret-pass@localhost:5433/mindmark";

describe("parseEnv", () => {
  it("accepts a valid environment and applies defaults", () => {
    expect(parseEnv({ DATABASE_URL })).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      DATABASE_URL,
    });
  });

  it("turns PORT into a number", () => {
    expect(parseEnv({ DATABASE_URL, PORT: "8080" }).PORT).toBe(8080);
  });

  it("accepts the postgresql:// spelling", () => {
    const url = "postgresql://u:p@db:5432/x";
    expect(parseEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    expect(() =>
      parseEnv({ DATABASE_URL: "mongodb://localhost:27017/x" }),
    ).toThrow(/DATABASE_URL: must be a postgres/);
  });

  it.each(["0", "70000", "abc", "3.5", ""])("rejects PORT=%j", (PORT) => {
    expect(() => parseEnv({ DATABASE_URL, PORT })).toThrow(/PORT/);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => parseEnv({ DATABASE_URL, NODE_ENV: "staging" })).toThrow(
      /NODE_ENV/,
    );
  });

  it("reports every problem at once", () => {
    expect(() => parseEnv({ PORT: "abc", NODE_ENV: "staging" })).toThrow(
      /NODE_ENV[\s\S]*PORT[\s\S]*DATABASE_URL/,
    );
  });

  it("never puts values (which may hold passwords) in the error", () => {
    let message = "";
    try {
      parseEnv({ DATABASE_URL: "mysql://root:s3cret-pass@db/x", PORT: "abc" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DATABASE_URL/);
    expect(message).not.toContain("s3cret-pass");
  });
});
