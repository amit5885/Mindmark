import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter, useLocation, type InitialEntry } from "react-router-dom";
import { createQueryClient } from "../api/query-client";
import { AppRoutes } from "../App";
import { ThemeProvider } from "../theme/ThemeProvider";

function CurrentPath() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

/**
 * Renders the whole app at `path`, with a fresh cache (no state between
 * tests). In StrictMode, like main.tsx, so effects that break when React
 * mounts twice in development fail here too.
 */
export function renderApp(path: InitialEntry) {
  const client = createQueryClient();
  // Tests answer instantly; retrying with delays would only slow them down.
  client.setDefaultOptions({ queries: { retry: false } });
  const result = render(
    <StrictMode>
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
            <CurrentPath />
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </StrictMode>,
  );
  return {
    ...result,
    client,
    /** The URL the app is on now. */
    location: () => result.getByTestId("location").textContent,
  };
}
