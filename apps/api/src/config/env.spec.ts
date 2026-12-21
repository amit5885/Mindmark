import { parseEnv } from "./env.js";

const DATABASE_URL = "postgres://user:s3cret-pass@localhost:5433/mindmark";
const JWT_ACCESS_SECRET = "x".repeat(32);
const valid = { DATABASE_URL, JWT_ACCESS_SECRET };

describe("parseEnv", () => {
  it("accepts a valid environment and applies defaults", () => {
    expect(parseEnv(valid)).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      DATABASE_URL,
      JWT_ACCESS_SECRET,
      AUTH_RATE_LIMIT_PER_MINUTE: 10,
      TRUST_PROXY: 0,
      AI_PROVIDER: "gemini",
      CHAT_RATE_LIMIT_PER_MINUTE: 10,
    });
  });

  it("treats an empty GEMINI_API_KEY as no key", () => {
    expect(parseEnv({ ...valid, GEMINI_API_KEY: "" }).GEMINI_API_KEY).toBeUndefined();
    expect(parseEnv({ ...valid, GEMINI_API_KEY: "abc" }).GEMINI_API_KEY).toBe("abc");
  });

  it("reads TRUST_PROXY as a number of proxies, at most 5", () => {
    expect(parseEnv({ ...valid, TRUST_PROXY: "2" }).TRUST_PROXY).toBe(2);
    expect(() => parseEnv({ ...valid, TRUST_PROXY: "-1" })).toThrow(/TRUST_PROXY/);
    expect(() => parseEnv({ ...valid, TRUST_PROXY: "true" })).toThrow(/TRUST_PROXY/);
  });

  it("turns PORT into a number", () => {
    expect(parseEnv({ ...valid, PORT: "8080" }).PORT).toBe(8080);
  });

  it("accepts the postgresql:// spelling", () => {
    const url = "postgresql://u:p@db:5432/x";
    expect(parseEnv({ ...valid, DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseEnv({ JWT_ACCESS_SECRET })).toThrow(/DATABASE_URL/);
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    expect(() =>
      parseEnv({ ...valid, DATABASE_URL: "mongodb://localhost:27017/x" }),
    ).toThrow(/DATABASE_URL: must be a postgres/);
  });

  it.each(["0", "70000", "abc", "3.5", ""])("rejects PORT=%j", (PORT) => {
    expect(() => parseEnv({ ...valid, PORT })).toThrow(/PORT/);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: "staging" })).toThrow(
      /NODE_ENV/,
    );
  });

  it("reports every problem at once", () => {
    expect(() => parseEnv({ PORT: "abc", NODE_ENV: "staging" })).toThrow(
      /NODE_ENV[\s\S]*PORT[\s\S]*DATABASE_URL/,
    );
  });

  it("requires a JWT secret of at least 32 characters", () => {
    expect(() => parseEnv({ DATABASE_URL })).toThrow(/JWT_ACCESS_SECRET: is required/);
    expect(() => parseEnv({ DATABASE_URL, JWT_ACCESS_SECRET: "short" })).toThrow(
      /JWT_ACCESS_SECRET: must be at least 32 characters/,
    );
  });

  it("never puts values (which may hold passwords) in the error", () => {
    let message = "";
    try {
      parseEnv({
        DATABASE_URL: "mysql://root:s3cret-pass@db/x",
        PORT: "abc",
        JWT_ACCESS_SECRET: "s3cret-pass",
      });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DATABASE_URL/);
    expect(message).not.toContain("s3cret-pass");
  });
});
