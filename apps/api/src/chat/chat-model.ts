import type { ChatMessage, ChatResponse } from "@mindmark/shared";

/**
 * What the chat needs from an AI model. The real one calls Claude
 * (AnthropicChatModel); tests use a fake, so they cost nothing and don't
 * need the network.
 */
export interface ChatModel {
  reply(request: ChatModelRequest): Promise<ChatResponse>;
}

export interface ChatModelRequest {
  /** How to behave. The same for every user and question. */
  instructions: string;
  /** The user's cards and today's date. Changes only when they do. */
  context: string;
  messages: ChatMessage[];
}

/** Injection token for the ChatModel. */
export const CHAT_MODEL = Symbol("CHAT_MODEL");
