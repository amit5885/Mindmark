import { detectContentType, normalizeUrl, parseHttpUrl } from "./url.js";

describe("parseHttpUrl", () => {
  it.each(["https://example.com", "http://example.com/a?b=1"])("accepts %s", (raw) => {
    expect(parseHttpUrl(raw)).not.toBeNull();
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "ftp://example.com/file",
    "file:///etc/passwd",
    "example.com",
    "not a url",
    "",
  ])("rejects %s", (raw) => {
    expect(parseHttpUrl(raw)).toBeNull();
  });
});

describe("normalizeUrl", () => {
  it.each([
    ["https://www.Example.COM/post/", "https://example.com/post"],
    ["https://example.com/post#comments", "https://example.com/post"],
    ["https://example.com/post?utm_source=x&UTM_Medium=y", "https://example.com/post"],
    ["https://example.com:443/post", "https://example.com/post"],
    ["https://example.com/", "https://example.com"],
    ["https://example.com", "https://example.com"],
    ["https://example.com/a//", "https://example.com/a"],
  ])("cleans %s", (raw, expected) => {
    expect(normalizeUrl(raw)).toBe(expected);
  });

  it("treats all spellings of the same page as one link", () => {
    const spellings = [
      "https://example.com/post",
      "https://www.example.com/post/",
      "https://EXAMPLE.com/post?utm_campaign=launch#intro",
    ];
    expect(new Set(spellings.map(normalizeUrl)).size).toBe(1);
  });

  it("keeps what can change the page: path case, other parameters, their order, ports", () => {
    expect(normalizeUrl("https://example.com/Post")).not.toBe(
      normalizeUrl("https://example.com/post"),
    );
    expect(normalizeUrl("https://youtube.com/watch?v=abc&t=10")).toBe(
      "https://youtube.com/watch?v=abc&t=10",
    );
    expect(normalizeUrl("https://youtube.com/watch?v=abc")).not.toBe(
      normalizeUrl("https://youtube.com/watch?v=xyz"),
    );
    expect(normalizeUrl("http://localhost:8080/a")).toBe("http://localhost:8080/a");
  });

  it("keeps http and https apart (they can be different sites)", () => {
    expect(normalizeUrl("http://example.com")).not.toBe(normalizeUrl("https://example.com"));
  });

  it("refuses non-http links", () => {
    expect(() => normalizeUrl("javascript:alert(1)")).toThrow();
  });
});

describe("detectContentType", () => {
  it.each([
    ["https://www.youtube.com/watch?v=abc", "youtube"],
    ["https://youtu.be/abc", "youtube"],
    ["https://m.youtube.com/watch?v=abc", "youtube"],
    ["https://x.com/user/status/1", "twitter"],
    ["https://twitter.com/user/status/1", "twitter"],
    ["https://example.com/paper.PDF", "document"],
    ["https://example.com/blog/post", "article"],
    ["https://notyoutube.com/watch?v=abc", "article"],
    ["https://youtube.com.evil.example/watch", "article"],
  ])("%s is %s", (raw, type) => {
    expect(detectContentType(raw)).toBe(type);
  });
});
