import { parseEnv } from "../config/env.js";
import { AnthropicChatModel } from "./anthropic-chat-model.js";
import { chatModelFor } from "./chat.module.js";
import { GeminiChatModel } from "./gemini-chat-model.js";

const base = { DATABASE_URL: "postgres://u:p@localhost:5433/x", JWT_ACCESS_SECRET: "x".repeat(32) };

describe("chatModelFor", () => {
  it("uses Gemini's free tier by default", () => {
    const model = chatModelFor(parseEnv(base));
    expect(model).toBeInstanceOf(GeminiChatModel);
    expect((model as unknown as { model: string }).model).toBe("gemini-3.5-flash-lite");
  });

  it("uses Claude Haiku when AI_PROVIDER is anthropic", () => {
    const model = chatModelFor(parseEnv({ ...base, AI_PROVIDER: "anthropic" }));
    expect(model).toBeInstanceOf(AnthropicChatModel);
    expect((model as unknown as { model: string }).model).toBe("claude-haiku-5-5");
  });

  it("uses AI_MODEL when set", () => {
    const model = chatModelFor(parseEnv({ ...base, AI_PROVIDER: "anthropic", AI_MODEL: "claude-opus-5-5" }));
    expect((model as unknown as { model: string }).model).toBe("claude-opus-5-5");
  });

  it("refuses an unknown provider at startup", () => {
    expect(() => parseEnv({ ...base, AI_PROVIDER: "openai" })).toThrow("AI_PROVIDER");
  });
});
