import { describe, expect, it } from "vitest";
import type { RawRow } from "../pdfLayout";
import { chartLines } from "@/features/songs/lib/preserve";
import { planViewColumns, splitRowsInHalf } from "../viewLayout";

function row(text: string, kind: RawRow["kind"], source: number): RawRow {
  return { text, kind, height: 1, source };
}

function trimmedWeight(rows: RawRow[]): number {
  return rows.reduce((sum, item) => sum + (item.kind === "empty" ? 0.95 : 1.45), 0);
}

describe("splitRowsInHalf", () => {
  it("balances two columns by row height", () => {
    const rows = [
      row("Verse", "label", 0),
      row("C", "chord", 1),
      row("la", "lyric", 1),
      row("", "empty", 2),
      row("C", "chord", 3),
      row("la", "lyric", 3),
      row("C", "chord", 4),
      row("la", "lyric", 4),
    ];

    const split = splitRowsInHalf(rows);
    const left = trimmedWeight(rows.slice(0, split));
    const right = trimmedWeight(rows.slice(split));

    expect(split).toBeGreaterThan(0);
    expect(split).toBeLessThan(rows.length);
    expect(Math.abs(left - right)).toBeLessThan(3);
  });

  it("never splits a chord line from the lyric under it", () => {
    const rows = [
      row("la", "lyric", 0),
      row("la", "lyric", 1),
      row("C", "chord", 2),
      row("la", "lyric", 2),
      row("la", "lyric", 3),
    ];

    expect(splitRowsInHalf(rows)).not.toBe(3);
  });

  it("never leaves a section label at the bottom of a column", () => {
    const rows = [
      row("la", "lyric", 0),
      row("Chorus", "label", 1),
      row("C", "chord", 2),
      row("la", "lyric", 2),
      row("la", "lyric", 3),
      row("la", "lyric", 4),
    ];

    expect(splitRowsInHalf(rows)).not.toBe(2);
  });

  it("refuses to split when every row belongs to one source", () => {
    const rows = [
      row("C", "chord", 0),
      row("C", "chord", 0),
      row("la", "lyric", 0),
      row("la", "lyric", 0),
    ];

    expect(splitRowsInHalf(rows)).toBe(rows.length);
  });
});

describe("planViewColumns", () => {
  it("wraps a long chord line and its lyric at the same column", () => {
    const content = [
      "C       G       Am      F       G",
      "Hello   there   this    is      so",
    ].join("\n");

    const view = planViewColumns(chartLines(content), 480, 12);
    expect(view.maxChars).toBe(30);

    const allRows = [...view.left, ...view.right];
    const chords = allRows.filter((item) => item.kind === "chord");
    const lyrics = allRows.filter((item) => item.kind === "lyric");

    expect(chords).toHaveLength(2);
    expect(lyrics).toHaveLength(2);
    expect(chords[0].text).toHaveLength(30);
    expect(lyrics[0].text).toHaveLength(30);
    expect(chords.every((item) => item.text.length <= view.maxChars)).toBe(true);
    expect(lyrics.every((item) => item.text.length <= view.maxChars)).toBe(true);
  });

  it("trims blank rows from the start and end of each column", () => {
    const content = ["", "", "[G]Hello", "world", "", ""].join("\n");
    const view = planViewColumns(chartLines(content), 900, 14);
    const all = [...view.left, ...view.right];

    expect(all[0].kind).not.toBe("empty");
    expect(all[all.length - 1].kind).not.toBe("empty");
  });

  it("leaves one side empty for content that cannot be split", () => {
    const view = planViewColumns(chartLines("[G]Hello"), 900, 14);
    expect(view.left.length === 0 || view.right.length === 0).toBe(true);
  });
});
