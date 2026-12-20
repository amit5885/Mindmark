import { render, screen } from "@testing-library/react";
import { linkify } from "./linkify";

const show = (text: string) => render(<p data-testid="out">{linkify(text)}</p>);

describe("linkify", () => {
  it("makes web links clickable, opening in a new tab, and keeps the rest as text", () => {
    show("See Rust ownership (https://example.com/rust) and https://youtu.be/abc.");
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://example.com/rust", "https://youtu.be/abc"]);
    expect(links[0]!.getAttribute("target")).toBe("_blank");
    expect(links[0]!.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByTestId("out").textContent).toBe(
      "See Rust ownership (https://example.com/rust) and https://youtu.be/abc.",
    );
  });

  it("never makes other kinds of links, or HTML", () => {
    show('javascript:alert(1) <a href="https://evil.example">x</a> <b>bold</b>');
    // The quoted address inside the HTML is cut at the quote, but it is a
    // real https address, so it may be a link; nothing else is.
    for (const a of screen.queryAllByRole("link")) expect(a.getAttribute("href")).toMatch(/^https:\/\//);
    expect(screen.getByTestId("out").querySelector("b")).toBeNull();
    expect(screen.getByTestId("out").textContent).toContain("<b>bold</b>");
  });

  it("leaves text without links alone", () => {
    expect(linkify("No links here.")).toEqual(["No links here."]);
  });
});
