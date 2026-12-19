import { filterFromSearch, filterHref, parseTags } from "./content-types";
import { safeHref, youtubeVideoId } from "./embed";

describe("youtubeVideoId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=x", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?si=abc", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/live/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ])("finds the id in %s", (url, id) => {
    expect(youtubeVideoId(url)).toBe(id);
  });

  it.each([
    "https://www.youtube.com/@somechannel",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ%22onload%3D",
    "https://example.com/watch?v=dQw4w9WgXcQ",
    "not a link",
  ])("has no id for %s", (url) => {
    expect(youtubeVideoId(url)).toBeNull();
  });
});

describe("safeHref", () => {
  it("allows only http(s) links", () => {
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,hi")).toBeUndefined();
  });
});

describe("filters in the address", () => {
  it("reads a type or tag, ignoring values the API would reject", () => {
    expect(filterFromSearch(new URLSearchParams("type=youtube"))).toEqual({ type: "youtube" });
    expect(filterFromSearch(new URLSearchParams("tag=ai"))).toEqual({ tag: "ai" });
    expect(filterFromSearch(new URLSearchParams("type=podcast&tag="))).toEqual({});
    expect(filterFromSearch(new URLSearchParams(`tag=${"x".repeat(51)}`))).toEqual({});
  });

  it("writes them back, encoded", () => {
    expect(filterHref({})).toBe("/dashboard");
    expect(filterHref({ tag: "c++ & go" })).toBe("/dashboard?tag=c%2B%2B+%26+go");
  });
});

describe("parseTags", () => {
  it("splits on commas and drops blanks", () => {
    expect(parseTags(" ai, Reading ,, ")).toEqual(["ai", "Reading"]);
    expect(parseTags("")).toEqual([]);
  });
});
