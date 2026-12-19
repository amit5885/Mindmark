import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../components/icons/Logo";

interface AuthLayoutProps {
  title: string;
  onSubmit: () => void;
  /** A problem with the whole form (e.g. wrong password), shown above the button. */
  formError?: string;
  children: ReactNode;
  footer: { text: string; linkText: string; to: string };
}

/** Shared frame of the sign-in and sign-up pages. */
export function AuthLayout({ title, onSubmit, formError, children, footer }: AuthLayoutProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <main className="min-h-screen w-screen bg-gray-200 flex justify-center items-center">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded p-8 w-full max-w-sm"
        aria-labelledby="auth-title"
      >
        <div className="flex items-center gap-2 text-2xl font-semibold mb-6 justify-center">
          <span className="text-purple-600">
            <Logo />
          </span>
          Mindmark
        </div>
        <h1 id="auth-title" className="text-lg text-center mb-4">
          {title}
        </h1>
        {children}
        {formError && (
          <p role="alert" className="text-sm text-red-600 m-2">
            {formError}
          </p>
        )}
        <p className="text-sm text-center text-gray-600 mt-4">
          {footer.text}{" "}
          <Link to={footer.to} className="text-purple-600 underline">
            {footer.linkText}
          </Link>
        </p>
      </form>
    </main>
  );
}
