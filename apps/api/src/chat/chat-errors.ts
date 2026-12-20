import { ServiceUnavailableException } from "@nestjs/common";

// What the browser is told when the AI can't answer, whichever AI it is.
// Details go to the server log only.

export const notSetUp = () => new ServiceUnavailableException("AI chat isn't set up on this server yet");
export const busy = () =>
  new ServiceUnavailableException("The AI is busy or its free limit is used up. Try again later.");
export const unavailable = () =>
  new ServiceUnavailableException("The AI isn't available right now. Try again in a moment.");

/** Room for the model's thinking plus a short answer. */
export const MAX_OUTPUT_TOKENS = 8000;
/** How long one try may take before giving up. */
export const TIMEOUT_MS = 60_000;
