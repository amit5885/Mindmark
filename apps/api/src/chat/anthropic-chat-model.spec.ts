import Anthropic from "@anthropic-ai/sdk";
import { Logger, ServiceUnavailableException } from "@nestjs/common";
import { vi } from "vitest";
import { AnthropicChatModel } from "./anthropic-chat-model.js";

const request = {
  instructions: "Be helpful.",
  context: "<cards></cards>",
  messages: [{ role: "user" as const, content: "What did I save?" }],
};

function message(stop_reason: Anthropic.StopReason, ...texts: string[]): Anthropic.Message {
  return {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-haiku-5-5",
    content: [
      { type: "thinking", thinking: "", signature: "s" },
      ...texts.map((text) => ({ type: "text" as const, text, citations: null })),
    ],
    stop_reason,
    stop_sequence: null,
    usage: {} as Anthropic.Usage,
  } as unknown as Anthropic.Message;
}

/** A model whose SDK client is a stub: `create` resolves or rejects as told. */
function modelWith(create: ReturnType<typeof vi.fn>) {
  const client = { messages: { create } } as unknown as Anthropic;
  return new AnthropicChatModel("claude-haiku-5-5", () => client);
}

const apiError = (status: number, msg = "nope") =>
  Anthropic.APIError.generate(status, { type: "error", error: { type: "x", message: msg } }, msg, new Headers());

describe("AnthropicChatModel", () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });

  it("sends the model, low effort, the instructions, the cards (cached) and the messages", async () => {
    const create = vi.fn().mockResolvedValue(message("end_turn", "Here you go."));
    await modelWith(create).reply(request);
    expect(create).toHaveBeenCalledWith({
      model: "claude-haiku-5-5",
      max_tokens: 8000,
      output_config: { effort: "low" },
      system: [
        { type: "text", text: "Be helpful." },
        { type: "text", text: "<cards></cards>", cache_control: { type: "ephemeral" } },
      ],
      messages: request.messages,
    });
  });

  it("returns the text of the answer, skipping thinking blocks", async () => {
    const create = vi.fn().mockResolvedValue(message("end_turn", "Two cards ", "match."));
    expect(await modelWith(create).reply(request)).toEqual({ reply: "Two cards match.", finish: "complete" });
  });

  it("says when the answer was cut off or declined", async () => {
    expect(await modelWith(vi.fn().mockResolvedValue(message("max_tokens", "Part"))).reply(request)).toEqual({
      reply: "Part",
      finish: "cut_off",
    });
    expect(await modelWith(vi.fn().mockResolvedValue(message("refusal"))).reply(request)).toEqual({
      reply: "Sorry, I can't help with that one.",
      finish: "declined",
    });
  });

  it.each([
    [401, "AI chat isn't set up on this server yet"],
    [403, "AI chat isn't set up on this server yet"],
    [429, "The AI is busy or its free limit is used up. Try again later."],
    [400, "The AI isn't available right now. Try again in a moment."],
    [529, "The AI isn't available right now. Try again in a moment."],
  ])("turns a %i from Claude into a 503 with a plain reason", async (status, reason) => {
    const failing = modelWith(vi.fn().mockRejectedValue(apiError(status, "secret detail")));
    const error = await failing.reply(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as Error).message).toBe(reason);
  });

  it("turns a network failure into a 503", async () => {
    const failing = modelWith(vi.fn().mockRejectedValue(new Anthropic.APIConnectionError({ message: "ECONNRESET" })));
    await expect(failing.reply(request)).rejects.toThrow("The AI isn't available right now.");
  });

  it("answers 503 when no credentials are found, and tries again next time", async () => {
    const createClient = vi.fn(() => {
      throw new Anthropic.AnthropicError("Could not resolve authentication method");
    });
    const model = new AnthropicChatModel("claude-haiku-5-5", createClient);
    await expect(model.reply(request)).rejects.toThrow("AI chat isn't set up on this server yet");
    await expect(model.reply(request)).rejects.toThrow("AI chat isn't set up on this server yet");
    expect(createClient).toHaveBeenCalledTimes(2);
  });

  it("lets our own bugs through unchanged", async () => {
    const bug = new TypeError("oops");
    await expect(modelWith(vi.fn().mockRejectedValue(bug)).reply(request)).rejects.toBe(bug);
  });
});
