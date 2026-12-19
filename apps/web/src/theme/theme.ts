/**
 * Light or dark: follows the computer's setting unless the user picks one.
 * The choice is kept in localStorage (it's a display preference, not account
 * data, so it isn't sent to the API). index.html applies it before the page
 * draws, so there is no white flash in dark mode; keep both in step.
 */

export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "mindmark-theme";

const CHOICES: readonly ThemeChoice[] = ["system", "light", "dark"];

export function readChoice(storage: Pick<Storage, "getItem"> = localStorage): ThemeChoice {
  try {
    const value = storage.getItem(THEME_KEY);
    return CHOICES.includes(value as ThemeChoice) ? (value as ThemeChoice) : "system";
  } catch {
    // Storage blocked (some private modes): just follow the system.
    return "system";
  }
}

export function saveChoice(choice: ThemeChoice, storage: Pick<Storage, "setItem" | "removeItem"> = localStorage) {
  try {
    if (choice === "system") storage.removeItem(THEME_KEY);
    else storage.setItem(THEME_KEY, choice);
  } catch {
    // Not saved; the choice still applies until the page is closed.
  }
}

export function systemPrefersDark(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function isDark(choice: ThemeChoice, prefersDark: boolean): boolean {
  return choice === "dark" || (choice === "system" && prefersDark);
}

/** Switches the page's colors (see the "dark" class in index.css). */
export function applyTheme(dark: boolean, root: HTMLElement = document.documentElement) {
  root.classList.toggle("dark", dark);
}
