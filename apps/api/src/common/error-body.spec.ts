import {
  BadRequestException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { toErrorBody } from "./error-body.js";

describe("toErrorBody", () => {
  it("keeps the status and message of an HttpException", () => {
    expect(toErrorBody(new NotFoundException("Card not found"))).toEqual({
      statusCode: 404,
      error: "Not Found",
      message: "Card not found",
    });
  });

  it("handles an HttpException created with a plain string", () => {
    expect(toErrorBody(new HttpException("Slow down", 429))).toEqual({
      statusCode: 429,
      error: "Too Many Requests",
      message: "Slow down",
    });
  });

  it("moves a list of messages into details", () => {
    const exception = new BadRequestException(["title is required", "link is invalid"]);
    expect(toErrorBody(exception)).toEqual({
      statusCode: 400,
      error: "Bad Request",
      message: "Validation failed",
      details: ["title is required", "link is invalid"],
    });
  });

  it("passes through explicit details", () => {
    const exception = new BadRequestException({
      message: "Invalid input",
      details: [{ field: "link", problem: "not a URL" }],
    });
    expect(toErrorBody(exception)).toEqual({
      statusCode: 400,
      error: "Bad Request",
      message: "Invalid input",
      details: [{ field: "link", problem: "not a URL" }],
    });
  });

  it("keeps the message of a 5xx we raised on purpose", () => {
    expect(
      toErrorBody(new ServiceUnavailableException("Database is unreachable")),
    ).toEqual({
      statusCode: 503,
      error: "Service Unavailable",
      message: "Database is unreachable",
    });
  });

  it("hides the message of an unexpected error", () => {
    const body = toErrorBody(
      new Error('relation "users" does not exist at /srv/app/db.ts'),
    );
    expect(body).toEqual({
      statusCode: 500,
      error: "Internal Server Error",
      message: "Internal server error",
    });
  });

  it("handles thrown values that are not errors", () => {
    expect(toErrorBody("boom").statusCode).toBe(500);
    expect(toErrorBody(undefined).statusCode).toBe(500);
  });

  it("exposes client errors from Express middleware (e.g. bad JSON)", () => {
    const error = Object.assign(new Error("Unexpected token } in JSON"), {
      status: 400,
      expose: true,
    });
    expect(toErrorBody(error)).toEqual({
      statusCode: 400,
      error: "Bad Request",
      message: "Unexpected token } in JSON",
    });
  });

  it("does not expose middleware errors that are not marked safe", () => {
    const error = Object.assign(new Error("internal detail"), {
      status: 400,
      expose: false,
    });
    expect(toErrorBody(error).statusCode).toBe(500);
    const serverError = Object.assign(new Error("internal detail"), {
      status: 503,
      expose: true,
    });
    expect(toErrorBody(serverError).message).toBe("Internal server error");
  });
});
