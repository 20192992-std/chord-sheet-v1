import { describe, expect, it } from "vitest";
import { parseSong } from "../chords";
import { cleanChart } from "../clean";

describe("cleanChart", () => {
  it("turns markdown-linked chords into plain chords without moving spaces", () => {
    const input = "[G](https://x.example/g)       [D](https://x.example/d)\nAmazing grace";
    expect(cleanChart(input)).toBe("G       D\nAmazing grace");
  });

  it("parses a chord line where every chord is a markdown link", () => {
    const lines = parseSong(
      "[G](https://x.example/g)       [D](https://x.example/d)\nAmazing grace how sweet",
    );
    const first = lines[0];
    expect(first.kind).toBe("content");
    if (first.kind !== "content") return;

    expect(first.segments[0]).toEqual({ chord: "G", text: "Amazing " });
    expect(first.segments[1]).toEqual({ chord: "D", text: "grace " });
  });

  it("leaves plain bracketed chords and section labels alone", () => {
    expect(cleanChart("[Verse 1]\n[G]Amazing [D]grace")).toBe("[Verse 1]\n[G]Amazing [D]grace");
  });

  it("converts markdown links inside lyrics", () => {
    expect(cleanChart("[Amazing](https://x.example) grace")).toBe("Amazing grace");
  });

  it("strips bold, italic and inline code markers", () => {
    expect(cleanChart("**G**   *D*   `Em`   __C__")).toBe("G   D   Em   C");
  });

  it("strips HTML tags and decodes entities", () => {
    const input = '<span class="chord">G</span>&nbsp;&nbsp;<b>D</b> &amp; C';
    expect(cleanChart(input)).toBe("G  D & C");
  });

  it("normalizes line endings, tabs and trailing whitespace but keeps indentation", () => {
    expect(cleanChart("G\tD\r\n  Amazing\tgrace  ")).toBe("G   D\n  Amazing   grace");
    expect(cleanChart("   [G](https://x.example)   ")).toBe("   G");
  });

  it("normalizes non-breaking and zero-width spaces", () => {
    expect(cleanChart("G\u00A0\u200B D")).toBe("G   D");
    expect(cleanChart("\uFEFF[G]Amazing")).toBe("[G]Amazing");
  });

  it("drops page junk while keeping real lyric lines", () => {
    const input = [
      "Transpose +1 -1",
      "Sign up to save",
      "[G]Amazing grace",
      "We use cookies to improve your experience.",
      "Get it on Google Play™",
      "https://example.com/chords",
      "Cookies and cream",
    ].join("\n");

    expect(cleanChart(input)).toBe("[G]Amazing grace\nCookies and cream");
  });

  it("handles markdown links whose URL contains parentheses", () => {
    const input =
      "[G](https://en.wikipedia.org/wiki/G_(chord))   [D](https://x.example/d)";
    expect(cleanChart(input)).toBe("G   D");
  });

  it("is stable when run twice", () => {
    const messy = "**G** https://x.example\n[G](https://x)  [D](https://x)\nAmazing   ";
    const once = cleanChart(messy);
    expect(cleanChart(once)).toBe(once);
  });
});
