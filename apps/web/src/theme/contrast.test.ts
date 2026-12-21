import { describe, expect, it } from "vitest";
import css from "../index.css?raw";

/** The color tokens of one theme block in index.css, e.g. { fg: "#18181b" }. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
}

/** WCAG 2 contrast ratio of two #rrggbb colors, from 1 to 21. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const BACKGROUNDS = ["bg", "surface", "surface-muted", "surface-hover"];

/** [foreground, background, minimum]: every pairing the components use. */
const PAIRS: [string, string, number][] = [
  ...BACKGROUNDS.flatMap((bg): [string, string, number][] => [
    ["fg", bg, 4.5],
    ["muted", bg, 4.5],
  ]),
  ["accent", "bg", 4.5],
  ["accent", "surface", 4.5],
  ["accent", "surface-muted", 4.5],
  ["accent", "accent-soft", 4.5],
  ["accent-fg", "accent", 4.5],
  ["accent-fg", "accent-hover", 4.5],
  ["accent-soft-fg", "accent-soft", 4.5],
  // Marked words (.marked) and selected text keep the ink color.
  ["fg", "highlight", 4.5],
  ["danger", "bg", 4.5],
  ["danger", "surface", 4.5],
  ["danger", "danger-soft", 4.5],
  // Not text, but needed to see a control or where focus is. Fields sit on
  // the page, a card or dialog, or (read-only) are filled surface-muted.
  ["field-line", "bg", 3],
  ["field-line", "surface", 3],
  ["field-line", "surface-muted", 3],
  ["accent", "bg", 3],
  ["danger", "surface", 3],
];

describe.each([
  ["light", ":root"],
  ["dark", ".dark"],
])("%s theme contrast", (_name, selector) => {
  const t = tokens(selector);
  it.each(PAIRS)("%s on %s is at least %d:1", (fg, bg, min) => {
    expect(t[fg], fg).toBeDefined();
    expect(t[bg], bg).toBeDefined();
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(min);
  });
});
