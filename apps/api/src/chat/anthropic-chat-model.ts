import Anthropic from "@anthropic-ai/sdk";
import { Logger } from "@nestjs/common";
import type { ChatResponse } from "@mindmark/shared";
import { busy, MAX_OUTPUT_TOKENS, notSetUp, TIMEOUT_MS, unavailable } from "./chat-errors.js";
import type { ChatModel, ChatModelRequest } from "./chat-model.js";

/** Answers with Claude, through the official SDK. */
export class AnthropicChatModel implements ChatModel {
  private readonly logger = new Logger("AnthropicChatModel");
  private client: Anthropic | undefined;

  /**
   * `createClient` is called on the first question, not at startup: without
   * credentials the rest of the app still starts, and chat answers 503.
   */
  constructor(
    private readonly model: string,
    private readonly createClient: () => Anthropic = () =>
      new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 2 }),
  ) {}

  async reply({ instructions, context, messages }: ChatModelRequest): Promise<ChatResponse> {
    let response: Anthropic.Message;
    try {
      this.client ??= this.createClient();
      response = await this.client.messages.create({
        model: this.model,
        max_tokens: MAX_OUTPUT_TOKENS,
        // Questions about a list of cards don't need deep reasoning; low
        // effort is faster and cheaper.
        output_config: { effort: "low" },
        system: [
          { type: "text", text: instructions },
          // The cards stay the same between a user's questions, so they are
          // cached (once they are long enough for the model to cache).
          { type: "text", text: context, cache_control: { type: "ephemeral" } },
        ],
        messages,
      });
    } catch (error) {
      throw this.toHttpError(error);
    }

    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();
    if (response.stop_reason === "refusal") {
      return { reply: text || "Sorry, I can't help with that one.", finish: "declined" };
    }
    if (response.stop_reason === "max_tokens") {
      return { reply: text || "That answer got too long. Try a narrower question.", finish: "cut_off" };
    }
    return { reply: text || "I don't have an answer for that.", finish: "complete" };
  }

  /** The browser gets a plain reason; the log gets the details. */
  private toHttpError(error: unknown): Error {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      this.logger.error(`Claude refused the credentials (${error.status}): check ANTHROPIC_API_KEY or \`ant auth login\``);
      return notSetUp();
    }
    if (error instanceof Anthropic.RateLimitError) {
      this.logger.warn("Claude rate limit reached");
      return busy();
    }
    if (error instanceof Anthropic.APIError) {
      // Includes connection failures and timeouts (no status), overload,
      // and requests Claude rejects, such as a credit balance that's too low.
      this.logger.error(`Claude request failed (${error.status ?? "no response"}): ${error.message}`);
      return unavailable();
    }
    if (error instanceof Anthropic.AnthropicError) {
      // Thrown before any request, e.g. no credentials found at all.
      this.logger.error(`Claude client couldn't start: ${error.message}`);
      return notSetUp();
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
