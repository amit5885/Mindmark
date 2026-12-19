import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { createQueryClient } from "../api/query-client";
import { AppRoutes } from "../App";

function CurrentPath() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

/** Renders the whole app at `path`, with a fresh cache (no state between tests). */
export function renderApp(path: string) {
  const client = createQueryClient();
  // Tests answer instantly; retrying with delays would only slow them down.
  client.setDefaultOptions({ queries: { retry: false } });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
        <CurrentPath />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return {
    ...result,
    client,
    /** The URL the app is on now. */
    location: () => result.getByTestId("location").textContent,
  };
}
