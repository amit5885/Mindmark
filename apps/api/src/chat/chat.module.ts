import { Module } from "@nestjs/common";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { ContentsModule } from "../contents/contents.module.js";
import { AnthropicChatModel } from "./anthropic-chat-model.js";
import { CHAT_MODEL, type ChatModel } from "./chat-model.js";
import { GeminiChatModel } from "./gemini-chat-model.js";
import { ChatRateLimitGuard } from "./chat-rate-limit.guard.js";
import { ChatController } from "./chat.controller.js";
import { ChatService } from "./chat.service.js";

/** Default model per provider: the cheapest that does the job. */
export const DEFAULT_MODELS = {
  gemini: "gemini-3.5-flash-lite",
  anthropic: "claude-haiku-5-5",
} as const;

/** The AI chosen by AI_PROVIDER (and AI_MODEL, if set). */
export function chatModelFor(env: Env): ChatModel {
  const model = env.AI_MODEL ?? DEFAULT_MODELS[env.AI_PROVIDER];
  return env.AI_PROVIDER === "gemini"
    ? new GeminiChatModel(model, env.GEMINI_API_KEY)
    : new AnthropicChatModel(model);
}

@Module({
  imports: [ContentsModule],
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatRateLimitGuard,
    { provide: CHAT_MODEL, inject: [ENV], useFactory: chatModelFor },
  ],
})
export class ChatModule {}
