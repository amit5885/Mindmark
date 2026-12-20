import { z } from "zod";

// Input rules for "ask AI about your cards". Chats aren't saved: the browser
// keeps the conversation and sends all of it with each question.

/** Longest single message, in characters. */
export const CHAT_MESSAGE_MAX = 4000;
/** Most messages in one request (questions and answers together). */
export const CHAT_HISTORY_MAX = 40;

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1, "Message is empty")
    .max(CHAT_MESSAGE_MAX, `Message must be at most ${CHAT_MESSAGE_MAX} characters`),
});

/**
 * The conversation so far: it starts and ends with the user's message and
 * takes turns (user, assistant, user, ...), as the model expects.
 */
export const chatRequestSchema = z
  .object({
    messages: z
      .array(chatMessageSchema)
      .min(1, "Ask a question")
      .max(CHAT_HISTORY_MAX, "This chat is too long; start a new one"),
  })
  .refine(({ messages }) => messages.every((m, i) => m.role === (i % 2 === 0 ? "user" : "assistant")), {
    message: "Messages must take turns, starting with the user",
    path: ["messages"],
  })
  // An empty chat already has its own message ("Ask a question").
  .refine(({ messages }) => messages.length === 0 || messages.at(-1)!.role === "user", {
    message: "The last message must be the user's question",
    path: ["messages"],
  });

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
