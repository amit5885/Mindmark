import type { ContentType } from "@mindmark/shared";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useCurrentUser } from "../auth/useAuth";
import { Brand } from "../components/ui/Brand";
import { buttonClass } from "../components/ui/button-styles";
import { TYPE_LABELS } from "../contents/content-types";
import { TYPE_ICONS } from "../contents/type-icons";
import { cx } from "../lib/cx";
import { ThemeMenu } from "../theme/ThemeMenu";

/**
 * The public front page. It says what Mindmark does in plain words and shows
 * it with the app's own parts (cards, tags, the chat), drawn here as static
 * examples. Signed-in visitors go straight to their cards.
 *
 * Every claim on this page must be true of the app: no numbers, quotes or
 * features it doesn't have.
 */
export function Landing() {
  const { user } = useCurrentUser();
  // While the check runs the page shows as for a visitor (most are), so
  // nobody waits on a "Loading…" screen to read it.
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Brand />
        <nav aria-label="Account" className="flex items-center gap-1">
          <ThemeMenu />
          <Link to="/signin" className={buttonClass("ghost", "sm")}>
            Sign in
          </Link>
          <Link to="/signup" className={cx(buttonClass("primary", "sm"), "max-sm:hidden")}>
            Create account
          </Link>
        </nav>
      </header>

      <main>
        <Hero />
        <Steps />
        <AskSection />
        <Closing />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted sm:px-8">
          <Brand />
          <p>Made for keeping, not scrolling.</p>
        </div>
      </footer>
    </div>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-28"
    >
      <div>
        <h1
          id="hero-title"
          className="font-serif text-[2.6rem] leading-[1.08] font-medium tracking-[-0.015em] text-balance sm:text-6xl"
        >
          Keep what you <span className="marked">meant to come back to.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
          Mindmark is a quiet place for the tweets, videos and articles you save. Each link becomes a card you can
          tag, find again, share, and ask questions about.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link to="/signup" className={cx(buttonClass("primary"), "h-11 px-5 text-[15px]")}>
            Start your Mindmark
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link to="/signin" className={cx(buttonClass("ghost"), "h-11 px-4 text-[15px]")}>
            I already have an account
          </Link>
        </div>
        <p className="mt-6 text-sm text-muted">No feed, no likes, nothing to scroll. Just what you chose to keep.</p>
      </div>

      <Notebook />
    </section>
  );
}

/** A notebook page with a few example cards laid on it, like the dashboard. */
function Notebook() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md select-none lg:max-w-none">
      <div className="ruled relative overflow-hidden rounded-card border border-line bg-surface px-6 pt-8 pb-10 shadow-[0_1px_0_var(--line),0_18px_40px_-24px_rgb(31_29_26/0.35)] sm:px-10">
        {/* The notebook's margin line. */}
        <div className="absolute inset-y-0 left-4 w-px bg-danger/25 sm:left-6" />
        <div className="flex flex-col gap-4">
          <SampleCard
            type="article"
            title="The slow art of reading one book twice"
            tags={["reading"]}
            date="Dec 3"
            className="lg:-rotate-1"
          />
          <SampleCard
            type="youtube"
            title="A 12-minute walk through spaced repetition"
            tags={["learning", "to-watch"]}
            date="Dec 9"
            className="lg:translate-x-8 lg:rotate-[0.8deg]"
            marked
          />
          <SampleCard
            type="twitter"
            title="Thread: what ten years of keeping a notebook taught me"
            tags={["notes"]}
            date="Dec 14"
            className="lg:-translate-x-2 lg:-rotate-[0.6deg]"
          />
        </div>
      </div>
    </div>
  );
}

function SampleCard({
  type,
  title,
  tags,
  date,
  marked = false,
  className,
}: {
  type: ContentType;
  title: string;
  tags: string[];
  date: string;
  /** Draws the title as if marked with a highlighter. */
  marked?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("rounded-card border border-line bg-surface p-4 shadow-sm", className)}>
      <p className="flex items-center gap-1.5 text-xs text-muted">
        {TYPE_ICONS[type]("size-3.5")}
        {TYPE_LABELS[type].one}
      </p>
      <p className="mt-2 font-serif text-lg leading-snug">
        {marked ? <span className="marked">{title}</span> : title}
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag} className="rounded-md bg-surface-muted px-2 py-0.5 text-xs text-muted">
              #{tag}
            </li>
          ))}
        </ul>
        <p className="shrink-0 text-xs text-muted">Added {date}</p>
      </div>
    </div>
  );
}

const STEPS: { title: string; body: string }[] = [
  {
    title: "Save",
    body: "Paste a link and give it a title. Tweets and YouTube videos show right on the card, so you can read or watch without leaving.",
  },
  {
    title: "Mark",
    body: "Add a few tags, like #reading or #to-watch. Then show only one tag, or only videos, in a single click.",
  },
  {
    title: "Return",
    body: "Come back when you have the time. Share a read-only link to your cards, or ask a question about what you kept.",
  },
];

function Steps() {
  return (
    <section aria-labelledby="steps-title" className="border-y border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <h2 id="steps-title" className="max-w-xl font-serif text-3xl leading-tight font-medium sm:text-4xl">
          Three small habits, one calm place.
        </h2>
        <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t border-line-strong pt-5">
              <p className="font-serif text-4xl leading-none text-accent" aria-hidden="true">
                {i + 1}
              </p>
              <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function AskSection() {
  return (
    <section
      aria-labelledby="ask-title"
      className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28"
    >
      <div>
        <h2 id="ask-title" className="font-serif text-3xl leading-tight font-medium sm:text-4xl">
          Ask what you've kept.
        </h2>
        <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
          Forgot where that video went? Ask in plain words. Mindmark's AI looks through your cards and answers with
          their titles and links.
        </p>
        <ul className="mt-6 flex max-w-lg flex-col gap-2 text-muted">
          <Fact>It reads your cards' titles, links, tags and dates, not the pages behind them.</Fact>
          <Fact>Chats aren't saved. Close the page and they're gone.</Fact>
          <Fact>It can be wrong, so check the cards it names.</Fact>
        </ul>
      </div>

      <div aria-hidden="true" className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:p-6">
        <Bubble who="You">What did I save about reading?</Bubble>
        <Bubble who="AI">
          Two cards are tagged #reading:
          <br />- The slow art of reading one book twice, <FakeLink>example.com/reading-twice</FakeLink>
          <br />- How to take notes in the margins, <FakeLink>example.com/margin-notes</FakeLink>
          <br />
          You also saved a video on spaced repetition, tagged #learning.
        </Bubble>
      </div>
    </section>
  );
}

function Fact({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

/** Looks like a link in an answer (the example isn't clickable). */
function FakeLink({ children }: { children: ReactNode }) {
  return <span className="text-accent underline underline-offset-2 [overflow-wrap:anywhere]">{children}</span>;
}

/** Looks like a message on the Ask AI page. */
function Bubble({ who, children }: { who: "You" | "AI"; children: ReactNode }) {
  const mine = who === "You";
  return (
    <div className={cx("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      <p className="text-xs font-medium text-muted">{who}</p>
      <p
        className={cx(
          "max-w-[90%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
          mine ? "bg-accent-soft text-accent-soft-fg" : "border border-line bg-bg text-fg",
        )}
      >
        {children}
      </p>
    </div>
  );
}

function Closing() {
  return (
    <section aria-labelledby="closing-title" className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-5 py-20 sm:px-8">
        <h2 id="closing-title" className="font-serif text-3xl leading-tight font-medium sm:text-4xl">
          Start with one link.
        </h2>
        <p className="max-w-lg text-lg leading-relaxed text-muted">
          The next thing you'd send to yourself in a chat, so you don't lose it. Keep it here instead.
        </p>
        <Link to="/signup" className={cx(buttonClass("primary"), "h-11 px-5 text-[15px]")}>
          Create your account
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
