import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ThemeContext } from "./context";
import { applyTheme, isDark, readChoice, saveChoice, systemPrefersDark, type ThemeChoice } from "./theme";

/** Keeps the page's light/dark colors in step with the choice and the system. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<ThemeChoice>(() => readChoice());
  const [prefersDark, setPrefersDark] = useState(systemPrefersDark);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const dark = isDark(choice, prefersDark);
  useEffect(() => applyTheme(dark), [dark]);

  const state = useMemo(
    () => ({
      choice,
      dark,
      choose: (next: ThemeChoice) => {
        saveChoice(next);
        setChoice(next);
      },
    }),
    [choice, dark],
  );
  return <ThemeContext.Provider value={state}>{children}</ThemeContext.Provider>;
}
