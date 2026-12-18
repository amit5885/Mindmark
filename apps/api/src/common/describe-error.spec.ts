import { describeError } from "./describe-error.js";

function refused(address: string): Error {
  return Object.assign(new Error(`connect ECONNREFUSED ${address}`), {
    code: "ECONNREFUSED",
  });
}

describe("describeError", () => {
  it("uses the error message", () => {
    expect(describeError(new Error("boom"))).toBe("boom");
  });

  it("falls back to the error code when the message is empty", () => {
    const error = Object.assign(new Error(""), { code: "ECONNREFUSED" });
    expect(describeError(error)).toBe("ECONNREFUSED");
  });

  it("lists the reasons inside an AggregateError with an empty message", () => {
    const error = new AggregateError(
      [refused("::1:5999"), refused("127.0.0.1:5999")],
      "",
    );
    expect(describeError(error)).toBe(
      "connect ECONNREFUSED ::1:5999; connect ECONNREFUSED 127.0.0.1:5999",
    );
  });

  it("includes the cause of a wrapping error, on one line", () => {
    const error = new Error("Failed query: SELECT 1\nparams: ", {
      cause: refused("127.0.0.1:5433"),
    });
    expect(describeError(error)).toBe(
      "Failed query: SELECT 1 params: (cause: connect ECONNREFUSED 127.0.0.1:5433)",
    );
  });

  it("handles values that are not errors", () => {
    expect(describeError("plain string")).toBe("plain string");
  });
});
