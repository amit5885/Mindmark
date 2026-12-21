import { CHAT_HISTORY_MAX, CHAT_MESSAGE_MAX, chatRequestSchema, type ChatMessage, type ChatResponse } from "@mindmark/shared";
import { ArrowUp, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { errorMessage } from "../api/errors";
import { linkify } from "../chat/linkify";
import { useAskAi } from "../chat/useChat";
import { AppShell } from "../components/AppShell";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import { cx } from "../lib/cx";

const EXAMPLES = [
  "What have I saved most recently?",
  "Group my cards by topic.",
  "Which videos have I saved?",
];

/** A message as shown; answers also say how they ended. */
type Shown = ChatMessage & { finish?: ChatResponse["finish"] };

/**
 * "Ask AI about your cards". The conversation lives only in this page:
 * leaving or reloading it starts over (nothing is saved on the server).
 */
export default function Chat() {
  const ask = useAskAi();
  const [messages, setMessages] = useState<Shown[]>([]);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // Keep the newest message (or "Thinking…") in view.
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length, ask.isPending]);

  // A question whose answer failed is replaced by the next one asked (the
  // conversation must take turns). "Try again" resends it instead.
  const answered = messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
  // Room for one more question?
  const full = answered.length + 1 > CHAT_HISTORY_MAX;

  function send(conversation: Shown[]) {
    const plain = conversation.map(({ role, content }) => ({ role, content }));
    const checked = chatRequestSchema.safeParse({ messages: plain });
    if (!checked.success) {
      setProblem(checked.error.issues[0]!.message);
      return;
    }
    setProblem(null);
    setMessages(conversation);
    ask.mutate(checked.data.messages, {
      onSuccess: ({ reply, finish }) => setMessages([...conversation, { role: "assistant", content: reply, finish }]),
    });
  }

  function askQuestion(question: string) {
    if (ask.isPending || full) return;
    if (!question.trim()) return;
    send([...answered, { role: "user", content: question }]);
    setDraft("");
    input.current?.focus();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    askQuestion(draft);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter makes a new line; typing with an input method
    // (e.g. Japanese) uses Enter to confirm a word, not to send.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      askQuestion(draft);
    }
  }

  function startOver() {
    ask.reset();
    setMessages([]);
    setProblem(null);
    input.current?.focus();
  }

  const failed = ask.isError;

  return (
    <AppShell filter={null} skipLabel="Skip to chat">
      <div className="mx-auto flex max-w-3xl flex-col">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-serif text-3xl font-medium tracking-[-0.01em]">Ask AI</h1>
            <p className="mt-1 text-sm text-muted">
              Questions about your saved cards. The AI sees their titles, links and tags, not the pages themselves.
              Chats aren't saved.
            </p>
          </div>
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="size-4" />}
              className="shrink-0"
              onClick={startOver}
              // A late answer would otherwise land in the new chat.
              disabled={ask.isPending}
            >
              New chat
            </Button>
          )}
        </div>

        {messages.length === 0 ? (
          <div className="rounded-card border border-dashed border-line-strong px-6 py-10 text-center">
            <Sparkles className="mx-auto size-6 text-accent" aria-hidden="true" />
            <p className="mt-3 text-sm text-muted">Try one of these, or ask your own:</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((example) => (
                <Button key={example} size="sm" onClick={() => askQuestion(example)}>
                  {example}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div role="log" aria-label="Conversation" className="flex flex-col gap-4">
            {messages.map((message, i) => (
              <MessageBubble key={i} message={message} />
            ))}
            {ask.isPending && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted">
                <Spinner /> Thinking…
              </p>
            )}
          </div>
        )}

        {failed && (
          <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            <span>{errorMessage(ask.error)}</span>
            <Button
              size="sm"
              onClick={() => {
                send(messages);
                // This button disappears with the error; don't lose focus.
                input.current?.focus();
              }}
            >
              Try again
            </Button>
          </div>
        )}
        <div ref={end} />

        <form onSubmit={handleSubmit} className="sticky bottom-0 mt-6 bg-bg pt-2 pb-4">
          {full ? (
            <p className="rounded-lg bg-surface-muted px-3 py-3 text-sm text-muted">
              This chat is full. Start a new chat to keep asking.
            </p>
          ) : (
            <>
              <label htmlFor="chat-question" className="sr-only">
                Your question
              </label>
              <div className="flex items-end gap-2 rounded-card border border-field-line bg-surface p-2 focus-within:outline-2 focus-within:outline-accent">
                <textarea
                  id="chat-question"
                  ref={input}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={2}
                  maxLength={CHAT_MESSAGE_MAX}
                  placeholder="Ask about your cards…"
                  aria-describedby={problem ? "chat-problem" : "chat-hint"}
                  className="max-h-48 min-h-10 grow resize-none bg-transparent px-2 py-1.5 text-sm text-fg outline-none placeholder:text-muted"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  icon={<ArrowUp className="size-4" />}
                  disabled={ask.isPending || !draft.trim()}
                >
                  Send
                </Button>
              </div>
              {problem ? (
                <p id="chat-problem" className="mt-1.5 text-xs text-danger">
                  {problem}
                </p>
              ) : (
                <p id="chat-hint" className="mt-1.5 text-xs text-muted">
                  Enter to send, Shift+Enter for a new line. The AI can be wrong.
                </p>
              )}
            </>
          )}
        </form>
      </div>
    </AppShell>
  );
}

function MessageBubble({ message }: { message: Shown }) {
  const mine = message.role === "user";
  return (
    <div className={cx("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      <p className="text-xs font-medium text-muted">{mine ? "You" : "AI"}</p>
      <div
        className={cx(
          "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
          mine ? "bg-accent-soft text-accent-soft-fg" : "border border-line bg-surface text-fg",
        )}
      >
        {mine ? message.content : linkify(message.content)}
      </div>
      {message.finish === "cut_off" && <p className="text-xs text-muted">The answer was cut off because it got too long.</p>}
    </div>
  );
}
