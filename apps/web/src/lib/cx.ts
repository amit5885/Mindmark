/** Joins class names, skipping false/undefined: cx("a", on && "b"). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
