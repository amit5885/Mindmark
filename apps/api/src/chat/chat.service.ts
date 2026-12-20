import { Inject, Injectable } from "@nestjs/common";
import type { ChatRequest, ChatResponse } from "@mindmark/shared";
import { ContentsService } from "../contents/contents.service.js";
import { CHAT_MODEL, type ChatModel } from "./chat-model.js";
import { buildContext, CHAT_MAX_CARDS, INSTRUCTIONS } from "./chat-prompt.js";

/** Answers a question about the signed-in user's cards (and only theirs). */
@Injectable()
export class ChatService {
  constructor(
    @Inject(ContentsService) private readonly contents: ContentsService,
    @Inject(CHAT_MODEL) private readonly model: ChatModel,
  ) {}

  async ask(userId: string, { messages }: ChatRequest): Promise<ChatResponse> {
    const { cards, total } = await this.contents.newest(userId, CHAT_MAX_CARDS);
    return this.model.reply({
      instructions: INSTRUCTIONS,
      context: buildContext(cards, total, new Date()),
      messages,
    });
  }
}
