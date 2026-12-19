import { STATUS_CODES } from "node:http";
import { HttpException } from "@nestjs/common";
import type { ErrorBody } from "@mindmark/shared";

/** Every error response has this shape (see ErrorBody in @mindmark/shared). */

const INTERNAL_ERROR: ErrorBody = {
  statusCode: 500,
  error: "Internal Server Error",
  message: "Internal server error",
};

/** Turns anything thrown during a request into an `ErrorBody`. */
export function toErrorBody(exception: unknown): ErrorBody {
  if (exception instanceof HttpException) return fromHttpException(exception);
  if (isClientHttpError(exception)) {
    return {
      statusCode: exception.status,
      error: reasonPhrase(exception.status),
      message: exception.message,
    };
  }
  // Anything else is a bug or an outage. Its message may contain internals
  // (SQL, file paths), so the client only gets a generic one.
  return { ...INTERNAL_ERROR };
}

function fromHttpException(exception: HttpException): ErrorBody {
  const statusCode = exception.getStatus();
  const response = exception.getResponse();
  const body: ErrorBody = {
    statusCode,
    error: reasonPhrase(statusCode),
    message: exception.message,
  };

  if (typeof response === "string") {
    body.message = response;
  } else if (typeof response === "object" && response !== null) {
    const { message, details } = response as Record<string, unknown>;
    if (typeof message === "string") {
      body.message = message;
    } else if (Array.isArray(message)) {
      // Nest's built-in validation puts one message per problem in an array.
      body.message = "Validation failed";
      body.details = message;
    }
    if (details !== undefined) body.details = details;
  }
  return body;
}

/**
 * Errors from Express middleware such as the JSON body parser (e.g. malformed
 * JSON). They carry a 4xx `status` and set `expose` when the message is safe
 * to show the client.
 */
function isClientHttpError(
  value: unknown,
): value is Error & { status: number; expose: true } {
  if (!(value instanceof Error)) return false;
  const { status, expose } = value as Error & {
    status?: unknown;
    expose?: unknown;
  };
  return (
    typeof status === "number" && status >= 400 && status < 500 && expose === true
  );
}

function reasonPhrase(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? "Error";
}
