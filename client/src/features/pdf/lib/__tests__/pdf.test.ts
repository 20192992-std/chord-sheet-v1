import { describe, expect, it } from "vitest";
import { jsPDF } from "jspdf";
import { chartLines } from "@/features/songs/lib/preserve";
import {
  buildSongbookPdf,
  hasRepeatedSections,
  measureSongFit,
  type SongbookPdfOptions,
  type SongbookPdfSong,
} from "../pdf";
import {
  REFERENCE_FONT_SIZE,
  FONT_SIZE,
  charWidthAt,
  collapseRepeatedSections,
  layoutSong,
  resolveChart,
  type PageMetrics,
} from "../pdfLayout";

function song(title: string, content = "[G]Hello [D]world"): SongbookPdfSong {
  return {
    title,
    artist: "",
    originalKey: "G",
    content,
    transpose: 0,
    preferFlats: false,
  };
}

function options(overrides: Partial<SongbookPdfOptions> = {}): SongbookPdfOptions {
  return {
    name: "Test book",
    date: new Date("2026-01-02T12:00:00Z"),
    songs: [song("Alpha"), song("Beta")],
    includeTitlePage: false,
    includeTableOfContents: false,
    ...overrides,
  };
}

function manyLines(count: number): string {
  return Array.from(
    { length: count },
    (_, index) => `[G]Line ${index + 1} of the same old song [D]again`,
  ).join("\n");
}

function layoutMetrics(overrides: Partial<PageMetrics> = {}): PageMetrics {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.setFont("courier", "normal");
  doc.setFontSize(REFERENCE_FONT_SIZE);
  return {
    charWidth12: doc.getTextWidth("M"),
    columnWidth: 94.5,
    bodyTop: 25,
    contentBottom: 289,
    ...overrides,
  };
}

describe("preserved columns", () => {
  it("keeps every source line exactly as pasted", () => {
    const content = [
      "Intro",
      "G       D/F#      Em",
      "",
      "Amazing   grace  how sweet",
      "    with irregular   spacing",
      "",
      "  trailing spaces stay   ",
    ].join("\n");

    expect(chartLines(content).map((line) => line.text).join("\n")).toBe(content);
  });

  it("transposes chord tokens without moving the lyrics below them", () => {
    const content = ["C7      G       D", "Amazing grace how sweet"].join("\n");
    const lines = chartLines(content, 2, false);

    expect(lines[0].text).toBe("D7      A       E");
    expect(lines[1].text).toBe("Amazing grace how sweet");
    expect(lines[0].text.length).toBe(content.split("\n")[0].length);
  });

  it("keeps shorter transposed chords in the same columns", () => {
    const lines = chartLines("C7   D   G\nWords under the chords", 1, false);

    expect(lines[0].text).toBe("C#7  D#  G#");
    expect(lines[1].text).toBe("Words under the chords");
  });
});

function boundaries(layout: ReturnType<typeof layoutSong>): number[] {
  const indexes: number[] = [];
  let offset = 0;

  layout.pages.forEach((page, index) => {
    if (page.right.length > 0) indexes.push(offset + page.left.length);
    offset += page.rows.length;
    if (index < layout.pages.length - 1) indexes.push(offset);
  });

  return indexes;
}

describe("fixed 10 pt layout", () => {
  it("uses the built-in Helvetica face in generated PDFs", () => {
    const { doc } = buildSongbookPdf(options());
    expect(doc.getFontList()).toHaveProperty("helvetica");
    expect(doc.output()).toContain("/BaseFont /Helvetica");
    expect(doc.output()).not.toContain("IBMPlexMono");
  });

  it("sets a short song at 10 pt on one page", () => {
    const short = Array.from(
      { length: 6 },
      (_, index) => `[G]Short line ${index + 1}`,
    ).join("\n");
    const fit = measureSongFit({
      title: "Short",
      artist: "",
      originalKey: "G",
      content: short,
      transpose: 0,
      preferFlats: false,
    });

    expect(fit).toEqual({ fontSize: FONT_SIZE, pages: 1, wrapped: false });
  });

  it("adds pages instead of shrinking a long song", () => {
    const fit = measureSongFit({
      title: "Too long",
      artist: "",
      originalKey: "G",
      content: manyLines(200),
      transpose: 0,
      preferFlats: false,
    });

    expect(fit.fontSize).toBe(FONT_SIZE);
    expect(fit.pages).toBeGreaterThan(1);
  });

  it("wraps a line wider than the column at 10 pt", () => {
    const content =
      "Amazing grace how sweet the sound that saved a wretch like me and then some more words here";
    const metrics = layoutMetrics({ columns: 1, columnWidth: 94.5 });
    const layout = layoutSong(chartLines(content), metrics);

    expect(layout.fontSize).toBe(FONT_SIZE);
    expect(layout.wrapped).toBe(true);
    expect(layout.pages).toHaveLength(1);

    const rows = layout.pages[0].left;
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((row) => row.text.length <= layout.maxChars)).toBe(true);
    expect(layout.maxChars).toBeGreaterThan(
      Math.floor(metrics.columnWidth / charWidthAt(REFERENCE_FONT_SIZE, metrics)),
    );
  });

  it("wraps proportional-font text to the measured column width", () => {
    const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(REFERENCE_FONT_SIZE);
    const metrics = layoutMetrics({
      charWidth12: doc.getTextWidth("M"),
      columnWidth: 42,
      columns: 1,
      measureText: (text, size) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(size);
        return doc.getTextWidth(text);
      },
    });
    const layout = layoutSong(chartLines("W".repeat(90)), metrics);
    const rows = layout.pages.flatMap((page) => page.rows);

    expect(layout.wrapped).toBe(true);
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((row) => doc.getTextWidth(row.text) <= metrics.columnWidth)).toBe(
      true,
    );
  });

  it("uses the requested PDF size", () => {
    const content = manyLines(120);
    const input = {
      title: "Sized",
      artist: "",
      originalKey: "G",
      content,
      transpose: 0,
      preferFlats: false,
    };
    const small = measureSongFit({ ...input, fontSize: 8 });
    const large = measureSongFit({ ...input, fontSize: 12 });

    expect(small.fontSize).toBe(8);
    expect(large.fontSize).toBe(12);
    expect(large.pages).toBeGreaterThan(small.pages);
  });

  it("never splits between a chord line and its lyric line", () => {
    const lines: string[] = [];
    for (let index = 0; index < 40; index += 1) {
      lines.push("G       D", `Line ${index + 1} with words under the chords`);
    }
    const chart = resolveChart({
      content: lines.join("\n"),
      transpose: 0,
      preferFlats: false,
    });
    const metrics = layoutMetrics({ bodyTop: 250, contentBottom: 289 });
    const layout = layoutSong(chart.lines, metrics);
    const all = layout.pages.flatMap((page) => page.rows);

    expect(layout.pages.length).toBeGreaterThan(1);
    for (const index of boundaries(layout)) {
      expect(all[index - 1].kind === "chord" && all[index].kind === "lyric").toBe(false);
    }
  });

  it("never ends a column on a section label", () => {
    for (let labelAt = 4; labelAt <= 40; labelAt += 7) {
      const lines: string[] = [];
      for (let index = 0; index < 40; index += 1) {
        if (index === labelAt) lines.push("[Chorus]");
        lines.push("G       D", `Line ${index + 1} under the chords`);
      }
      const chart = resolveChart({
        content: lines.join("\n"),
        transpose: 0,
        preferFlats: false,
      });
      const metrics = layoutMetrics({ bodyTop: 250, contentBottom: 289 });
      const layout = layoutSong(chart.lines, metrics);
      const all = layout.pages.flatMap((page) => page.rows);

      for (const index of boundaries(layout)) {
        expect(all[index - 1].kind).not.toBe("label");
      }
    }
  });
});

describe("repeated sections", () => {
  const repeated = [
    "[Verse 1]",
    "[G]One line",
    "",
    "[Chorus]",
    "[G]Same hook",
    "",
    "[Verse 2]",
    "[G]Another line",
    "",
    "[Chorus]",
    "[G]Same hook",
  ].join("\n");

  it("detects an identical repeated labeled section", () => {
    expect(hasRepeatedSections(repeated)).toBe(true);
    expect(hasRepeatedSections("[Verse 1]\n[G]One line")).toBe(false);
  });

  it("prints the repeated section once with an (xN) marker", () => {
    const result = collapseRepeatedSections(chartLines(repeated));
    const labels = result.lines.filter((line) => line.kind === "label");
    const chorusLines = result.lines.filter(
      (line) => line.kind === "lyric" && line.text === "[G]Same hook",
    );

    expect(result.collapsed).toBe(true);
    expect(labels.map((line) => line.text)).toContain("[Chorus] (x2)");
    expect(chorusLines).toHaveLength(1);
  });
});

describe("buildSongbookPdf", () => {
  it("starts every song on its own page", () => {
    const result = buildSongbookPdf(options());

    expect(result.toc).toEqual([
      { title: "Alpha", page: 1 },
      { title: "Beta", page: 2 },
    ]);
    expect(result.doc.getNumberOfPages()).toBe(2);
    expect(result.fits).toEqual([
      { fontSize: FONT_SIZE, pages: 1, wrapped: false },
      { fontSize: FONT_SIZE, pages: 1, wrapped: false },
    ]);
  });

  it("uses the chosen size for every song in the book", () => {
    const result = buildSongbookPdf(
      options({ songs: [song("Alpha"), song("Beta")], fontSize: 12 }),
    );

    expect(result.fits.every((fit) => fit.fontSize === 12)).toBe(true);
  });

  it("lets a long song continue onto the next page", () => {
    const result = buildSongbookPdf(
      options({ songs: [song("Alpha"), song("Long", manyLines(200)), song("Beta")] }),
    );

    const longFit = result.fits[1];
    expect(longFit.fontSize).toBe(FONT_SIZE);
    expect(longFit.pages).toBeGreaterThan(1);
    expect(result.toc.map((entry) => entry.title)).toEqual(["Alpha", "Long", "Beta"]);
    expect(result.toc[1].page).toBe(2);
    expect(result.toc[2].page).toBe(2 + longFit.pages);
    expect(result.doc.getNumberOfPages()).toBe(result.toc[2].page);
  });

  it("reserves a title page and a TOC page before the songs", () => {
    const result = buildSongbookPdf(
      options({
        includeTitlePage: true,
        includeTableOfContents: true,
        songs: [song("Alpha"), song("Beta")],
      }),
    );

    expect(result.toc).toEqual([
      { title: "Alpha", page: 3 },
      { title: "Beta", page: 4 },
    ]);
    expect(result.doc.getNumberOfPages()).toBe(4);
  });

  it("produces exactly ten song pages for a ten-song book", () => {
    const songs = Array.from({ length: 10 }, (_, index) => song(`Song ${index + 1}`));
    const result = buildSongbookPdf(options({ songs }));

    expect(result.doc.getNumberOfPages()).toBe(10);
    expect(result.toc.map((entry) => entry.page)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(result.fits.every((fit) => fit.pages === 1 && fit.fontSize === FONT_SIZE)).toBe(
      true,
    );
  });

  it("numbers songs after front matter without adding pages", () => {
    const songs = Array.from({ length: 10 }, (_, index) => song(`Song ${index + 1}`));
    const result = buildSongbookPdf(
      options({ songs, includeTitlePage: true, includeTableOfContents: true }),
    );

    expect(result.doc.getNumberOfPages()).toBe(12);
    expect(result.toc[0]?.page).toBe(3);
    expect(result.toc[9]?.page).toBe(12);
  });

  it("handles a book with no songs without inventing TOC entries", () => {
    const result = buildSongbookPdf(
      options({ includeTitlePage: true, includeTableOfContents: true, songs: [] }),
    );

    expect(result.toc).toEqual([]);
    expect(result.doc.getNumberOfPages()).toBe(1);
  });
});
