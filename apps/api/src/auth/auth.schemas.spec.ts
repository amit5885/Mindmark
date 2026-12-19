import { BadRequestException } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { signinSchema, signupSchema } from "./auth.schemas.js";

const valid = { email: "amit@example.com", password: "12345678", displayName: "Amit" };

function problems(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).getResponse();
  }
  throw new Error("expected validation to fail");
}

describe("auth input rules", () => {
  const signup = new ZodValidationPipe(signupSchema);

  it("trims and lowercases the email, and trims the display name", () => {
    expect(
      signup.transform({ ...valid, email: "  Amit@Example.COM ", displayName: "  Amit " }),
    ).toEqual({ ...valid, email: "amit@example.com", displayName: "Amit" });
  });

  it("keeps the password exactly as typed, spaces included", () => {
    expect(signup.transform({ ...valid, password: "  spaced  " }).password).toBe(
      "  spaced  ",
    );
  });

  it("accepts passwords of 8 to 128 characters", () => {
    expect(() => signup.transform({ ...valid, password: "x".repeat(8) })).not.toThrow();
    expect(() => signup.transform({ ...valid, password: "x".repeat(128) })).not.toThrow();
  });

  it("reports every problem, one entry per field", () => {
    expect(
      problems(() =>
        signup.transform({ email: "nope", password: "short", displayName: "   " }),
      ),
    ).toEqual({
      message: "Validation failed",
      details: [
        { field: "email", message: "Enter a valid email address" },
        { field: "password", message: "Password must be at least 8 characters" },
        { field: "displayName", message: "Display name is required" },
      ],
    });
  });

  it.each([
    ["password too long", { ...valid, password: "x".repeat(129) }, "password"],
    ["display name too long", { ...valid, displayName: "x".repeat(51) }, "displayName"],
    ["email too long", { ...valid, email: `${"a".repeat(250)}@x.co` }, "email"],
    ["missing field", { email: valid.email, password: valid.password }, "displayName"],
  ])("rejects: %s", (_, input, field) => {
    const response = problems(() => signup.transform(input)) as {
      details: { field: string }[];
    };
    expect(response.details.map((d) => d.field)).toContain(field);
  });

  it("rejects a body that is not an object", () => {
    expect(problems(() => signup.transform("hello"))).toMatchObject({
      details: [{ field: "(body)" }],
    });
  });

  it("sign-in does not apply sign-up password rules (old passwords keep working)", () => {
    const signin = new ZodValidationPipe(signinSchema);
    expect(signin.transform({ email: "A@B.co", password: "short" })).toEqual({
      email: "a@b.co",
      password: "short",
    });
  });
});
