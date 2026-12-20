import { ApiError } from "./client";
import { errorMessage, fieldErrors } from "./errors";

const apiError = (status: number, message: string, details?: unknown) =>
  new ApiError(status, { statusCode: status, error: "x", message, details });

describe("error messages", () => {
  it("shows the API's message for client errors", () => {
    expect(errorMessage(apiError(409, "An account with this email already exists"))).toBe(
      "An account with this email already exists",
    );
  });

  it("hides server crash details", () => {
    expect(errorMessage(apiError(500, "Internal server error"))).toBe(
      "Something went wrong on our side. Please try again.",
    );
  });

  it("shows the reason of a deliberate 503, but not of other server errors", () => {
    expect(errorMessage(apiError(503, "AI chat isn't set up on this server yet"))).toBe(
      "AI chat isn't set up on this server yet",
    );
    expect(errorMessage(apiError(502, "upstream details"))).toBe("Something went wrong on our side. Please try again.");
  });

  it("has a fallback for non-API errors", () => {
    expect(errorMessage(new Error("boom"))).toBe("Something went wrong. Please try again.");
  });

  it("maps validation details to fields, first message per field", () => {
    const error = apiError(400, "Validation failed", [
      { field: "email", message: "Enter a valid email address" },
      { field: "email", message: "second" },
      { field: "password", message: "Too short" },
    ]);
    expect(fieldErrors(error)).toEqual({
      email: "Enter a valid email address",
      password: "Too short",
    });
  });

  it("has no field errors for other failures", () => {
    expect(fieldErrors(apiError(401, "x"))).toEqual({});
    expect(fieldErrors(apiError(400, "Invalid cursor"))).toEqual({});
  });
});
