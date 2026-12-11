import { describe, expect, it } from "vitest";
import type { SongbookEntry } from "@shared/types";
import { buildPresentationPages } from "./presentation";

function entry(content: string): SongbookEntry {
  return {
    entryId: 1,
    position: 0,
    transpose: 0,
    use_flats: false,
    song: {
      id: 1,
      title: "Test Song",
      artist: "Test Artist",
      original_key: "C",
      content,
      original: content,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  };
}

describe("buildPresentationPages", () => {
  it("removes chord lines and inline chords", () => {
    const pages = buildPresentationPages([
      entry("[Verse 1]\nC   G\nHello [C]world\nGoodbye"),
    ], 4);

    expect(pages).toHaveLength(1);
    expect(pages[0].lines).toEqual(["[Verse 1]", "Hello world", "Goodbye"]);
  });

  it("splits long lyrics into at most the selected line count", () => {
    const pages = buildPresentationPages([
      entry("One\nTwo\nThree\nFour\nFive"),
    ], 3);

    expect(pages.map((page) => page.lines)).toEqual([
      ["One", "Two", "Three"],
      ["Four", "Five"],
    ]);
  });

  it("creates an empty title page for a song with no lyrics", () => {
    const pages = buildPresentationPages([entry("C G Am F")], 4);
    expect(pages).toHaveLength(1);
    expect(pages[0].lines).toEqual([]);
  });
});
