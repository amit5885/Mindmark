import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { chatRequestSchema, type ChatRequest, type ChatResponse } from "@mindmark/shared";
import { CurrentUser } from "../auth/auth.guard.js";
import type { AuthUser } from "../auth/jwt.strategy.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ChatRateLimitGuard } from "./chat-rate-limit.guard.js";
import { ChatService } from "./chat.service.js";

/** "Ask AI about your cards". Requires sign-in; nothing is saved. */
@Controller("chat")
export class ChatController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  /** 200 with the answer; 429 when asking too often; 503 when the AI can't answer. */
  @Post()
  @HttpCode(200)
  @UseGuards(ChatRateLimitGuard)
  @Header("Cache-Control", "no-store")
  ask(
    @CurrentUser() { userId }: AuthUser,
    @Body(new ZodValidationPipe(chatRequestSchema)) input: ChatRequest,
  ): Promise<ChatResponse> {
    return this.chat.ask(userId, input);
  }
}
