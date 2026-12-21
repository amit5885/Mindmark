import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../components/icons/Logo";
import { Brand } from "../components/ui/Brand";
import { ThemeMenu } from "../theme/ThemeMenu";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  onSubmit: () => void;
  /** A problem with the whole form (e.g. wrong password), shown above the button. */
  formError?: string;
  children: ReactNode;
  footer: { text: string; linkText: string; to: string };
}

/**
 * Shared frame of the sign-in and sign-up pages: on wide screens a notebook
 * page saying what Mindmark is for, beside the form; on phones just the form.
 */
export function AuthLayout({ title, subtitle, onSubmit, formError, children, footer }: AuthLayoutProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="flex min-h-dvh">
      <NotebookPanel />

      <div className="flex min-w-0 grow flex-col">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          {/* On wide screens the panel shows the name instead. */}
          <Brand className="lg:invisible" />
          <ThemeMenu />
        </header>
        <main className="flex grow items-start justify-center px-5 pt-[6vh] pb-16 sm:px-8 lg:items-center lg:pt-0">
          <form onSubmit={handleSubmit} noValidate aria-labelledby="auth-title" className="w-full max-w-sm">
            <h1 id="auth-title" className="font-serif text-3xl font-medium tracking-[-0.01em]">
              {title}
            </h1>
            <p className="mt-2 mb-8 text-muted">{subtitle}</p>
            <div className="flex flex-col gap-4">{children}</div>
            {formError && (
              <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
                {formError}
              </p>
            )}
            <p className="mt-8 border-t border-line pt-6 text-center text-sm text-muted">
              {footer.text}{" "}
              <Link to={footer.to} className="font-medium text-accent hover:underline">
                {footer.linkText}
              </Link>
            </p>
          </form>
        </main>
      </div>
    </div>
  );
}

/** Wide screens only: ruled paper with the mark and one line about Mindmark. */
function NotebookPanel() {
  return (
    <aside className="ruled relative hidden w-[44%] max-w-xl shrink-0 flex-col justify-between overflow-hidden border-r border-line bg-surface py-10 pr-12 pl-14 lg:flex">
      {/* The notebook's margin line. */}
      <div aria-hidden="true" className="absolute inset-y-0 left-8 w-px bg-danger/25" />
      <Brand />
      <div>
        <Logo className="size-10 text-accent" />
        <p className="mt-6 font-serif text-[2.1rem] leading-[1.2] font-medium text-balance">
          Every card here is something <span className="marked">you chose to keep.</span>
        </p>
        <p className="mt-5 max-w-sm leading-relaxed text-muted">
          Tweets, videos and articles, saved as cards. Tag them, find them, share them, ask about them.
        </p>
      </div>
      <Link to="/" className="self-start text-sm text-muted hover:text-fg hover:underline">
        What is Mindmark?
      </Link>
    </aside>
  );
}
