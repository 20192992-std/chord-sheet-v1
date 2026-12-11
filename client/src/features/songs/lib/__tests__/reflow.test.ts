import { describe, expect, it } from "vitest";
import { cleanChart } from "../clean";
import { looksFragmented, reflowFragments } from "../reflow";

const fragmented = [
  "Verse 1",
  "DI",
  "Bm7",
  "see",
  "the",
  "G",
  "King",
  "D/F#",
  "of",
  "won",
  "Dderful",
  "grace",
].join("\n");

describe("looksFragmented", () => {
  it("recognizes a token-per-line paste with glued chords", () => {
    expect(looksFragmented(fragmented)).toBe(true);
  });

  it("leaves aligned chord/lyric charts alone", () => {
    const chart = Array.from(
      { length: 10 },
      (_, index) => `G       D\nLine ${index + 1} under the chords`,
    ).join("\n");
    expect(looksFragmented(chart)).toBe(false);
  });

  it("does not rebuild a chart whose lines are mostly section labels", () => {
    const labels = ["[Verse 1]", "[Chorus]", "[Verse 2]", "[Bridge]", "[Outro]"].join(
      "\n",
    );
    expect(looksFragmented(labels)).toBe(false);
  });
});

describe("reflowFragments", () => {
  it("rebuilds chords, words and line breaks in inline format", () => {
    expect(reflowFragments(fragmented)).toBe(
      [
        "[Verse 1]",
        "[D]I [Bm7]see the",
        "[G]King [D/F#]of won[D]derful grace",
      ].join("\n"),
    );
  });

  it("strips a chord glued to a section label", () => {
    expect(reflowFragments(["GChorus", "won", "Dderful"].join("\n"))).toBe(
      ["[Chorus]", "won[D]derful"].join("\n"),
    );
  });

  it("drops junk punctuation attached to chords", () => {
    const output = reflowFragments(["G,", "}D", "see"].join("\n"));
    expect(output).toBe("[G][D]see");
    expect(output).not.toMatch(/[,}]/);
  });

  it("keeps the longest valid chord prefix", () => {
    expect(reflowFragments("Bm7add9see")).toBe("[Bm7add9]see");
    expect(reflowFragments("D/F#come")).toBe("[D/F#]come");
  });

  it("wraps rebuilt lines at about 45 characters", () => {
    const lines = reflowFragments(Array.from({ length: 30 }, () => "low").join("\n")).split(
      "\n",
    );
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(45);
  });

  it("is stable when run twice through cleanChart", () => {
    const once = cleanChart(fragmented);
    expect(once).toContain("[D]I [Bm7]see the");
    expect(cleanChart(once)).toBe(once);
  });
});
