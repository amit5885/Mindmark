import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "./ThemeProvider";
import { ThemeMenu } from "./ThemeMenu";
import { isDark, readChoice, saveChoice, THEME_KEY } from "./theme";

/** A controllable stand-in for the system's dark-mode setting. */
function fakeSystem(dark: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const media = {
    matches: dark,
    addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
  };
  vi.stubGlobal("matchMedia", () => media);
  return {
    set(next: boolean) {
      media.matches = next;
      for (const fn of listeners) fn({ matches: next } as MediaQueryListEvent);
    },
  };
}

const htmlIsDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("theme rules", () => {
  it("is dark when chosen, or when following a dark system", () => {
    expect(isDark("dark", false)).toBe(true);
    expect(isDark("light", true)).toBe(false);
    expect(isDark("system", true)).toBe(true);
    expect(isDark("system", false)).toBe(false);
  });

  it("remembers light or dark, and forgets 'system'", () => {
    saveChoice("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(readChoice()).toBe("dark");
    saveChoice("system");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(readChoice()).toBe("system");
  });

  it("ignores unknown saved values and blocked storage", () => {
    localStorage.setItem(THEME_KEY, "purple");
    expect(readChoice()).toBe("system");
    const blocked = { getItem: () => { throw new Error("denied"); } };
    expect(readChoice(blocked)).toBe("system");
  });
});

describe("theme menu", () => {
  function renderMenu() {
    return render(
      <ThemeProvider>
        <ThemeMenu />
      </ThemeProvider>,
    );
  }

  it("follows the system, also when it changes", async () => {
    const system = fakeSystem(true);
    renderMenu();
    await waitFor(() => expect(htmlIsDark()).toBe(true));
    act(() => system.set(false));
    await waitFor(() => expect(htmlIsDark()).toBe(false));
  });

  it("lets the user pick, saves the pick, and it beats the system", async () => {
    fakeSystem(false);
    renderMenu();
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "Theme" }));
    await u.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
    await waitFor(() => expect(htmlIsDark()).toBe(true));
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");

    await u.click(screen.getByRole("button", { name: "Theme" }));
    expect(screen.getByRole("menuitemradio", { name: "Dark" }).getAttribute("aria-checked")).toBe("true");
    await u.click(screen.getByRole("menuitemradio", { name: "System" }));
    await waitFor(() => expect(htmlIsDark()).toBe(false));
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });
});
