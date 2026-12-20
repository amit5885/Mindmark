import type { ChatMessage, ChatResponse } from "@mindmark/shared";
import { useMutation } from "@tanstack/react-query";
import { api } from "../api/client";

/** Sends the whole conversation (chats aren't saved on the server). */
export function useAskAi() {
  return useMutation({
    mutationKey: ["chat"],
    mutationFn: (messages: ChatMessage[]) => api<ChatResponse>("/chat", { method: "POST", body: { messages } }),
  });
}
