import { BadRequestException } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import {
  createContentSchema,
  listContentsQuerySchema,
  updateContentSchema,
} from "./contents.schemas.js";

function fields(run: () => unknown): string[] {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      details: { field: string; message: string }[];
    };
    return body.details.map((d) => `${d.field}: ${d.message}`);
  }
  throw new Error("expected validation to fail");
}

describe("card input rules", () => {
  const create = new ZodValidationPipe(createContentSchema);
  const update = new ZodValidationPipe(updateContentSchema);
  const list = new ZodValidationPipe(listContentsQuerySchema);

  it("trims, defaults tags to none, and leaves type for detection", () => {
    expect(create.transform({ url: " https://x.com/a/status/1 ", title: " Hi " })).toEqual({
      url: "https://x.com/a/status/1",
      title: "Hi",
      tags: [],
    });
  });

  it("removes duplicate tags ignoring case, keeping the first spelling", () => {
    const input = create.transform({
      url: "https://example.com",
      title: "x",
      tags: ["AI", " ai ", "Videos", "videos", "ml"],
    });
    expect(input.tags).toEqual(["AI", "Videos", "ml"]);
  });

  it.each([
    ["javascript:alert(1)", "url: Enter a full web link starting with http:// or https://"],
    ["example.com", "url: Enter a full web link starting with http:// or https://"],
    ["", "url: Link is required"],
  ])("rejects the link %j", (url, problem) => {
    expect(fields(() => create.transform({ url, title: "x" }))).toContain(problem);
  });

  it("rejects bad titles, types and tags", () => {
    expect(
      fields(() =>
        create.transform({
          url: "https://example.com",
          title: "   ",
          type: "instagram",
          tags: ["ok", " ", "x".repeat(51)],
        }),
      ),
    ).toEqual([
      "title: Title is required",
      "type: Type must be one of: article, document, twitter, youtube",
      "tags.1: Tags can't be empty",
      "tags.2: Tags must be at most 50 characters",
    ]);
  });

  it("allows at most 20 tags", () => {
    const tags = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect(fields(() => create.transform({ url: "https://e.com", title: "x", tags }))).toEqual([
      "tags: At most 20 tags per card",
    ]);
  });

  it("edits only title, type and tags, and at least one of them", () => {
    expect(update.transform({ tags: [] })).toEqual({ tags: [] });
    expect(fields(() => update.transform({ url: "https://other.com" }))).toEqual([
      "(body): Only title, type and tags can be changed",
    ]);
    expect(fields(() => update.transform({}))).toEqual(["(body): Nothing to change"]);
  });

  it("reads list options from the query string", () => {
    expect(list.transform({})).toEqual({ limit: 50 });
    expect(list.transform({ limit: "10", tag: " ai ", type: "youtube" })).toEqual({
      limit: 10,
      tag: "ai",
      type: "youtube",
    });
    expect(fields(() => list.transform({ limit: "500" }))).toHaveLength(1);
    expect(fields(() => list.transform({ limit: "0" }))).toHaveLength(1);
  });
});
