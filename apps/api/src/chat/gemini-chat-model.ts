import { ApiError, FinishReason, GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { Logger } from "@nestjs/common";
import type { ChatResponse } from "@mindmark/shared";
import { busy, MAX_OUTPUT_TOKENS, notSetUp, TIMEOUT_MS, unavailable } from "./chat-errors.js";
import type { ChatModel, ChatModelRequest } from "./chat-model.js";

/** Finish reasons meaning Gemini wouldn't answer (safety and similar filters). */
const DECLINED = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.RECITATION,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
]);

/**
 * Answers with Google Gemini, through Google's official SDK. Its free tier
 * suits development; Google may use free-tier content to improve its
 * products, so switch AI_PROVIDER to "anthropic" before real users come.
 */
export class GeminiChatModel implements ChatModel {
  private readonly logger = new Logger("GeminiChatModel");
  private client: GoogleGenAI | undefined;

  /** `apiKey` undefined: chat answers 503 "not set up"; the app still starts. */
  constructor(
    private readonly model: string,
    private readonly apiKey: string | undefined,
    private readonly createClient: (apiKey: string) => GoogleGenAI = (apiKey) =>
      new GoogleGenAI({ apiKey, httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 3 } } }),
  ) {}

  async reply({ instructions, context, messages }: ChatModelRequest): Promise<ChatResponse> {
    if (!this.apiKey) {
      this.logger.error("GEMINI_API_KEY is not set");
      throw notSetUp();
    }
    let response: GenerateContentResponse;
    try {
      this.client ??= this.createClient(this.apiKey);
      response = await this.client.models.generateContent({
        model: this.model,
        // Gemini calls the assistant "model".
        contents: messages.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] })),
        config: {
          systemInstruction: `${instructions}\n\n${context}`,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        },
      });
    } catch (error) {
      throw this.toHttpError(error);
    }

    const text = (response.text ?? "").trim();
    const finish = response.candidates?.[0]?.finishReason;
    if (response.promptFeedback?.blockReason || (finish && DECLINED.has(finish))) {
      return { reply: text || "Sorry, I can't help with that one.", finish: "declined" };
    }
    if (finish === FinishReason.MAX_TOKENS) {
      return { reply: text || "That answer got too long. Try a narrower question.", finish: "cut_off" };
    }
    return { reply: text || "I don't have an answer for that.", finish: "complete" };
  }

  /** The browser gets a plain reason; the log gets the details. */
  private toHttpError(error: unknown): Error {
    if (error instanceof ApiError) {
      // Gemini answers a wrong key with 400 and the reason API_KEY_INVALID
      // in the message; the SDK gives no other way to tell.
      if (error.status === 401 || error.status === 403 || /API_KEY_INVALID|API key not valid/.test(error.message)) {
        this.logger.error(`Gemini refused the key (${error.status}): check GEMINI_API_KEY`);
        return notSetUp();
      }
      if (error.status === 429) {
        this.logger.warn("Gemini rate limit or free quota reached");
        return busy();
      }
      this.logger.error(`Gemini request failed (${error.status}): ${error.message}`);
      return unavailable();
    }
    // Network failures and timeouts reach us as fetch's own errors.
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError" || error.message === "fetch failed")) {
      this.logger.error(`Gemini unreachable: ${error.message}`);
      return unavailable();
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
