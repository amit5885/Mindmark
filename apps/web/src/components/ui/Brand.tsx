import { Link } from "react-router-dom";
import { cx } from "../../lib/cx";
import { Logo } from "../icons/Logo";

/** The logo and name, linking home. */
export function Brand({ to = "/", className }: { to?: string; className?: string }) {
  return (
    <Link to={to} className={cx("flex items-center gap-2 font-semibold", className)}>
      <Logo className="size-6 text-accent" />
      Mindmark
    </Link>
  );
}
