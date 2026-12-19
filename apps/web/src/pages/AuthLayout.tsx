import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../components/icons/Logo";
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

/** Shared frame of the sign-in and sign-up pages. */
export function AuthLayout({ title, subtitle, onSubmit, formError, children, footer }: AuthLayoutProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <Logo className="size-6 text-accent" />
          Mindmark
        </Link>
        <ThemeMenu />
      </header>
      <main className="flex grow items-start justify-center px-5 pt-[8vh] pb-16">
        <form onSubmit={handleSubmit} noValidate aria-labelledby="auth-title" className="w-full max-w-sm">
          <h1 id="auth-title" className="text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          <p className="mt-1 mb-8 text-sm text-muted">{subtitle}</p>
          <div className="flex flex-col gap-4">{children}</div>
          {formError && (
            <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {formError}
            </p>
          )}
          <p className="mt-8 text-center text-sm text-muted">
            {footer.text}{" "}
            <Link to={footer.to} className="font-medium text-accent hover:underline">
              {footer.linkText}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
