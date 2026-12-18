import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { toErrorBody } from "./error-body.js";

/**
 * Sends every error as an `ErrorBody`. Logging:
 * - unexpected errors (bugs, outages): ERROR with the stack trace;
 * - 5xx we raised on purpose (an HttpException): one WARN line, since the
 *   code that raised it already knows and logs why;
 * - 4xx: nothing, they are the client's mistake, not ours.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("Exceptions");

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const body = toErrorBody(exception);
    const where = `${request.method} ${request.originalUrl} -> ${body.statusCode}`;

    if (body.statusCode >= 500) {
      if (exception instanceof HttpException) {
        this.logger.warn(`${where}: ${body.message}`);
      } else {
        this.logger.error(
          where,
          exception instanceof Error ? exception.stack : String(exception),
        );
      }
    }
    response.status(body.statusCode).json(body);
  }
}
