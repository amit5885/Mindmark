import { ApiError, FinishReason, type GoogleGenAI } from "@google/genai";
import { Logger, ServiceUnavailableException } from "@nestjs/common";
import { vi } from "vitest";
import { GeminiChatModel } from "./gemini-chat-model.js";

const request = {
  instructions: "Be helpful.",
  context: "<cards></cards>",
  messages: [
    { role: "user" as const, content: "Hi" },
    { role: "assistant" as const, content: "Hello!" },
    { role: "user" as const, content: "What did I save?" },
  ],
};

/** What the SDK resolves with, reduced to the fields we read. */
const response = (text: string | undefined, finishReason?: FinishReason, blockReason?: string) => ({
  text,
  candidates: finishReason ? [{ finishReason }] : [],
  promptFeedback: blockReason ? { blockReason } : undefined,
});

function modelWith(generateContent: ReturnType<typeof vi.fn>, { apiKey }: { apiKey?: string } = { apiKey: "test-key" }) {
  const createClient = vi.fn(() => ({ models: { generateContent } }) as unknown as GoogleGenAI);
  return { model: new GeminiChatModel("gemini-3.5-flash-lite", apiKey, createClient), createClient };
}

describe("GeminiChatModel", () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });

  it("sends the model, the instructions with the cards, and the conversation in Gemini's roles", async () => {
    const generate = vi.fn().mockResolvedValue(response("Here.", FinishReason.STOP));
    const { model, createClient } = modelWith(generate);
    await model.reply(request);
    expect(createClient).toHaveBeenCalledWith("test-key");
    expect(generate).toHaveBeenCalledWith({
      model: "gemini-3.5-flash-lite",
      contents: [
        { role: "user", parts: [{ text: "Hi" }] },
        { role: "model", parts: [{ text: "Hello!" }] },
        { role: "user", parts: [{ text: "What did I save?" }] },
      ],
      config: { systemInstruction: "Be helpful.\n\n<cards></cards>", maxOutputTokens: 8000 },
    });
  });

  it("returns the answer, or says it was cut off or declined", async () => {
    const reply = (r: ReturnType<typeof response>) => modelWith(vi.fn().mockResolvedValue(r)).model.reply(request);
    expect(await reply(response(" Two cards match. ", FinishReason.STOP))).toEqual({
      reply: "Two cards match.",
      finish: "complete",
    });
    expect(await reply(response("Part", FinishReason.MAX_TOKENS))).toEqual({ reply: "Part", finish: "cut_off" });
    expect(await reply(response(undefined, FinishReason.SAFETY))).toEqual({
      reply: "Sorry, I can't help with that one.",
      finish: "declined",
    });
    expect(await reply(response(undefined, undefined, "PROHIBITED_CONTENT"))).toMatchObject({ finish: "declined" });
  });

  it("answers 503 'not set up' without a key, and never calls Google", async () => {
    const generate = vi.fn();
    const { model, createClient } = modelWith(generate, {});
    await expect(model.reply(request)).rejects.toThrow("AI chat isn't set up on this server yet");
    expect(createClient).not.toHaveBeenCalled();
  });

  it.each([
    [400, "API key not valid. Please pass a valid API key. [reason: API_KEY_INVALID]", "AI chat isn't set up on this server yet"],
    [403, "Permission denied", "AI chat isn't set up on this server yet"],
    [429, "Resource has been exhausted (e.g. check quota).", "The AI is busy or its free limit is used up. Try again later."],
    [400, "Invalid argument", "The AI isn't available right now. Try again in a moment."],
    [503, "The model is overloaded.", "The AI isn't available right now. Try again in a moment."],
  ])("turns a %i (%s) into a 503 with a plain reason", async (status, message, reason) => {
    const { model } = modelWith(vi.fn().mockRejectedValue(new ApiError({ status, message })));
    const error = await model.reply(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as Error).message).toBe(reason);
  });

  it("turns a network failure into a 503, and lets our own bugs through", async () => {
    const offline = modelWith(vi.fn().mockRejectedValue(new TypeError("fetch failed"))).model;
    await expect(offline.reply(request)).rejects.toThrow("The AI isn't available right now.");
    const bug = new TypeError("Cannot read properties of undefined");
    await expect(modelWith(vi.fn().mockRejectedValue(bug)).model.reply(request)).rejects.toBe(bug);
  });
});
