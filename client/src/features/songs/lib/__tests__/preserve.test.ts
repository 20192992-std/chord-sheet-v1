import { describe, expect, it } from "vitest";
import {
  chartLines,
  normalizePaste,
  transposeChordLine,
} from "../preserve";
import { looksFragmentedText } from "../reflow";

describe("normalizePaste", () => {
  it("round-trips irregular spacing byte-for-byte", () => {
    const input = "  G       D  \n   Amazing   grace  \n\nG  D\n  words under  ";
    expect(normalizePaste(input)).toBe(input);
  });

  it("converts CRLF and tabs to spaces without moving later columns", () => {
    expect(normalizePaste("G\tD\r\nAmazing\tgrace")).toBe("G   D\nAmazing grace");
  });

  it("converts non-breaking and zero-width characters", () => {
    expect(normalizePaste("G\u00A0\u200B D")).toBe("G  D");
  });

  it("keeps markdown chord links in their original columns on chord lines", () => {
    const input = "[G](https://x.example/g)       [D](https://x.example/d)\nAmazing grace";
    const [chordLine, lyricLine] = normalizePaste(input).split("\n");

    expect(chordLine).not.toContain("http");
    expect(chordLine.indexOf("D")).toBe(input.split("\n")[0].indexOf("[D]"));
    expect(lyricLine).toBe("Amazing grace");
  });

  it("never trims leading or trailing spaces", () => {
    expect(normalizePaste("   G  D   ")).toBe("   G  D   ");
  });
});

describe("transposeChordLine", () => {
  it("keeps later chords in the same columns when roots stay the same length", () => {
    expect(transposeChordLine("G       D", 2)).toBe("A       E");
  });

  it("pads after a shorter chord so later columns do not move", () => {
    expect(transposeChordLine("C#m7 G", -1, true)).toBe("Cm7  Gb");
  });

  it("consumes the following gap when a chord gets longer", () => {
    expect(transposeChordLine("C7 D", 1)).toBe("C#7 D#");
    expect(transposeChordLine("C7   D", 1)).toBe("C#7  D#");
  });
});

describe("chartLines", () => {
  it("classifies above-line charts and transposes chord lines in place", () => {
    const lines = chartLines("G       D\nAmazing grace", 2);

    expect(lines[0]).toEqual({ text: "A       E", kind: "chord" });
    expect(lines[1]).toEqual({ text: "Amazing grace", kind: "lyric" });
  });

  it("transposes inline brackets without changing the surrounding text", () => {
    expect(chartLines("[G]Amazing [D]grace", 2)[0]).toEqual({
      text: "[A]Amazing [E]grace",
      kind: "lyric",
    });
  });

  it("marks labels and blank lines without rewriting them", () => {
    const lines = chartLines("[Verse 1]\n\nChorus\nG\nwords");

    expect(lines[0]).toEqual({ text: "[Verse 1]", kind: "label" });
    expect(lines[1]).toEqual({ text: "", kind: "empty" });
    expect(lines[2]).toEqual({ text: "Chorus", kind: "label" });
    expect(lines[3]).toEqual({ text: "G", kind: "chord" });
    expect(lines[4]).toEqual({ text: "words", kind: "lyric" });
  });
});

describe("looksFragmentedText", () => {
  it("flags a long one-token-per-line paste", () => {
    const fragmented = Array.from({ length: 10 }, (_, index) => `word${index}`).join("\n");
    expect(looksFragmentedText(fragmented)).toBe(true);
  });

  it("ignores normal charts and short pastes", () => {
    expect(looksFragmentedText("G       D\nAmazing grace how sweet")).toBe(false);
    expect(looksFragmentedText("one\ntwo\nthree")).toBe(false);
  });
});
