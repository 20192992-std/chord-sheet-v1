/**
 * Preserve-mode layout: every source line keeps its original columns. The body
 * is always 10 pt; when the content does not fit one page, it flows left
 * column, right column, then onto the next page. Lines wider than the column
 * are wrapped at a space, cutting a chord line and the lyric line under it at
 * the same column. The caller supplies active-font width measurements for
 * precise wrapping; character-width metrics remain available as a fallback.
 */

import { chartLines, type RawLine } from "@/features/songs/lib/preserve";

export const PT_TO_MM = 0.35278;
/** Every chart body is set at this size so books look consistent. */
export const FONT_SIZE = 10;
/** Reference size for the fallback character-width estimate. */
export const REFERENCE_FONT_SIZE = 12;

const LINE_FACTOR = 1.16;
const BLANK_FACTOR = 0.6;

export interface PageMetrics {
  /** Approximate glyph advance width at 12 pt, in mm, for fallback wrapping. */
  charWidth12: number;
  columnWidth: number;
  bodyTop: number;
  contentBottom: number;
  measureText?: (text: string, size: number) => number;
  /** Defaults to two columns when omitted. */
  columns?: 1 | 2;
}

export interface ChartInput {
  content: string;
  transpose: number;
  preferFlats: boolean;
  collapseRepeated?: boolean;
}

export interface SongFit {
  /** Fixed body size in points. */
  fontSize: number;
  /** Pages the song occupies, at least 1. */
  pages: number;
  /** True when a source line was too wide for the column and had to wrap. */
  wrapped: boolean;
}

export interface RawRow {
  text: string;
  kind: RawLine["kind"];
  height: number;
  /** Index of the source line, so wrapped chunks stay together when split. */
  source: number;
}

/** One printed page: up to two columns of rows. */
export interface PagePlan {
  rows: RawRow[];
  left: RawRow[];
  right: RawRow[];
}

export interface SongLayout {
  fontSize: number;
  maxChars: number;
  wrapped: boolean;
  pages: PagePlan[];
}

export function charWidthAt(size: number, metrics: PageMetrics): number {
  return (metrics.charWidth12 * size) / REFERENCE_FONT_SIZE;
}

function labelKey(text: string): string {
  return text
    .trim()
    .replace(/^\[|\]$/g, "")
    .replace(/\s*\((?:x\d+|\d+x)\)\s*$/i, "")
    .trim()
    .toLowerCase();
}

function bodyKey(lines: RawLine[]): string | null {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].kind === "empty") start += 1;
  while (end > start && lines[end - 1].kind === "empty") end -= 1;
  if (start >= end) return null;
  return lines
    .slice(start, end)
    .map((line) => `${line.kind}\u0001${line.text}`)
    .join("\n");
}

interface Section {
  lines: RawLine[];
  label: string | null;
  bodyKey: string | null;
}

function splitSections(lines: RawLine[]): Section[] {
  const sections: Section[] = [];
  let current: RawLine[] = [];
  let label: string | null = null;

  const flush = () => {
    if (current.length === 0) return;
    sections.push({
      lines: current,
      label,
      bodyKey: bodyKey(label === null ? current : current.slice(1)),
    });
    current = [];
    label = null;
  };

  for (const line of lines) {
    if (line.kind === "label") {
      flush();
      current = [line];
      label = line.text;
    } else {
      current.push(line);
    }
  }
  flush();
  return sections;
}

/** True when two or more labeled sections repeat identical content. */
export function hasRepeatedSections(content: string): boolean {
  const seen = new Set<string>();
  for (const section of splitSections(chartLines(content))) {
    if (!section.label || !section.bodyKey) continue;
    const key = `${labelKey(section.label)}\u0000${section.bodyKey}`;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

/** Keeps the first copy of each repeated labeled section and marks it "(xN)". */
export function collapseRepeatedSections(lines: RawLine[]): {
  lines: RawLine[];
  collapsed: boolean;
} {
  const sections = splitSections(lines);
  const groupKey = (section: Section): string | null =>
    section.label && section.bodyKey
      ? `${labelKey(section.label)}\u0000${section.bodyKey}`
      : null;

  const counts = new Map<string, number>();
  for (const section of sections) {
    const key = groupKey(section);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const seen = new Set<string>();
  const output: RawLine[] = [];
  let collapsed = false;

  for (const section of sections) {
    const key = groupKey(section);
    const count = key ? counts.get(key) ?? 1 : 1;
    if (!key || count < 2) {
      output.push(...section.lines);
      continue;
    }
    if (seen.has(key)) {
      collapsed = true;
      continue;
    }
    seen.add(key);
    const first = section.lines[0];
    output.push(
      first.kind === "label"
        ? {
            kind: "label",
            text: `${first.text
              .replace(/\s*\((?:x\d+|\d+x)\)\s*$/i, "")
              .trim()} (x${count})`,
          }
        : first,
      ...section.lines.slice(1),
    );
  }

  return { lines: output, collapsed };
}

export function resolveChart(input: ChartInput): {
  lines: RawLine[];
  collapsed: boolean;
} {
  const lines = chartLines(input.content, input.transpose, input.preferFlats);
  if (!input.collapseRepeated) return { lines, collapsed: false };
  return collapseRepeatedSections(lines);
}

function visible(text: string): string {
  return text.replace(/\s+$/, "");
}

function lastSpaceCut(text: string, limit: number): number {
  const space = text.slice(0, limit + 1).lastIndexOf(" ");
  return space > 0 ? space : limit;
}

/**
 * Splits one line into chunks no longer than `limit`. The first chunk may use
 * an exact column so the paired chord and lyric lines break together.
 */
function chunkLine(text: string, limit: number, firstCut?: number): string[] {
  if (text.length <= limit) return [text];

  const chunks: string[] = [];
  let rest = text;
  let cut = firstCut && firstCut > 0 && firstCut <= limit ? firstCut : undefined;

  while (rest.length > limit) {
    const at = cut ?? lastSpaceCut(rest, limit);
    chunks.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^ /, "");
    cut = undefined;
  }
  chunks.push(rest);
  return chunks;
}

function chunkLineByWidth(
  text: string,
  maxWidth: number,
  size: number,
  measureText: (text: string, size: number) => number,
  firstCut?: number,
): string[] {
  const chunks: string[] = [];
  let rest = text;
  let preferredCut = firstCut;

  while (measureText(rest, size) > maxWidth) {
    let fit = 0;
    for (let index = 1; index <= rest.length; index += 1) {
      if (measureText(rest.slice(0, index), size) > maxWidth) break;
      fit = index;
    }

    const cut = preferredCut && preferredCut <= fit
      ? preferredCut
      : lastSpaceCut(rest, fit || 1);
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^ /, "");
    preferredCut = undefined;
  }
  chunks.push(rest);
  return chunks;
}

export function layoutRows(
  lines: RawLine[],
  size: number,
  maxChars: number,
  allowWrap: boolean,
  maxWidth?: number,
  measureText?: (text: string, size: number) => number,
): { rows: RawRow[]; wrapped: boolean; tooWide: boolean } {
  const lineHeight = size * PT_TO_MM * LINE_FACTOR;
  const blankHeight = Math.max(1.1, size * PT_TO_MM * BLANK_FACTOR);
  const rows: RawRow[] = [];
  let wrapped = false;
  let tooWide = false;
  let pairedCut: number | null = null;

  const push = (text: string, kind: RawLine["kind"], height: number, source: number) =>
    rows.push({ text, kind, height, source });

  lines.forEach((line, source) => {
    if (line.kind === "empty") {
      push("", "empty", blankHeight, source);
      pairedCut = null;
      return;
    }

    const text = visible(line.text);
    const over = maxWidth !== undefined && measureText
      ? measureText(text, size) > maxWidth
      : text.length > maxChars;
    const chunk = (value: string, firstCut?: number) =>
      maxWidth !== undefined && measureText
        ? chunkLineByWidth(value, maxWidth, size, measureText, firstCut)
        : chunkLine(value, maxChars, firstCut);

    if (!allowWrap || !over) {
      if (over) tooWide = true;
      push(text, line.kind, lineHeight, source);
      pairedCut = null;
      return;
    }

    if (line.kind === "label") {
      for (const part of chunk(text)) {
        push(part, "label", lineHeight, source);
      }
      pairedCut = null;
      wrapped = true;
      return;
    }

    if (line.kind === "chord") {
      const chunks = chunk(text);
      pairedCut = chunks.length > 1 ? chunks[0].length : null;
      for (const chunk of chunks) push(chunk, "chord", lineHeight, source);
      wrapped = true;
      return;
    }

    const chunks = chunk(text, pairedCut ?? undefined);
    pairedCut = null;
    for (const chunk of chunks) push(chunk, "lyric", lineHeight, source);
    wrapped = true;
  });

  return { rows, wrapped, tooWide };
}

export function canSplitAt(rows: RawRow[], index: number): boolean {
  if (index <= 0 || index >= rows.length) return false;
  const previous = rows[index - 1];
  const next = rows[index];
  if (previous.kind === "label") return false;
  if (previous.source === next.source) return false;
  if (previous.kind === "chord" && next.kind === "lyric") return false;
  return true;
}

function chooseSplit(rows: RawRow[], available: number): number {
  if (rows.length < 2) return rows.length;

  const total = rows.reduce((sum, row) => sum + row.height, 0);
  const half = total / 2;
  let prefix = 0;
  let bestFit = -1;
  let bestFitScore = Infinity;
  let bestOverflow = -1;
  let bestOverflowScore = Infinity;

  for (let index = 1; index < rows.length; index += 1) {
    prefix += rows[index - 1].height;
    if (!canSplitAt(rows, index)) continue;

    const left = prefix;
    const right = total - prefix;
    const score = Math.abs(left - half) - (rows[index].kind === "empty" ? 5 : 0);

    if (left <= available && right <= available) {
      if (score < bestFitScore) {
        bestFitScore = score;
        bestFit = index;
      }
    } else {
      const overflow = Math.max(0, left - available, right - available);
      const overflowScore = overflow * 10 + Math.abs(left - half);
      if (overflowScore < bestOverflowScore) {
        bestOverflowScore = overflowScore;
        bestOverflow = index;
      }
    }
  }

  if (bestFit !== -1) return bestFit;
  if (bestOverflow !== -1) return bestOverflow;
  return rows.length;
}

function rowsHeight(rows: RawRow[]): number {
  return rows.reduce((sum, row) => sum + row.height, 0);
}

/**
 * Last index a column may end on: the furthest row that still fits, backed up
 * to a legal break so a label or a chord/lyric pair is never orphaned.
 */
function columnEnd(rows: RawRow[], start: number, available: number): number {
  let height = 0;
  let end = start;

  while (end < rows.length && height + rows[end].height <= available) {
    height += rows[end].height;
    end += 1;
  }

  if (end >= rows.length) return rows.length;

  while (end > start + 1 && !canSplitAt(rows, end)) end -= 1;
  return end > start ? end : Math.min(rows.length, start + 1);
}

function page(
  source: RawRow[],
  start: number,
  leftEnd: number,
  end: number,
): PagePlan {
  return {
    rows: source.slice(start, end),
    left: source.slice(start, leftEnd),
    right: source.slice(leftEnd, end),
  };
}

/**
 * Flows the rows across pages. A song that fits on one page is balanced across
 * the two columns like before; longer songs fill the left and right columns of
 * each page in turn and continue on a new page.
 */
export function layoutSong(
  lines: RawLine[],
  metrics: PageMetrics,
  size = FONT_SIZE,
): SongLayout {
  const charWidth = charWidthAt(size, metrics);
  const maxChars = Math.max(1, Math.floor(metrics.columnWidth / charWidth));
  const { rows, wrapped } = layoutRows(
    lines,
    size,
    maxChars,
    true,
    metrics.columnWidth,
    metrics.measureText,
  );
  const available = metrics.contentBottom - metrics.bodyTop;
  const twoColumns = (metrics.columns ?? 2) === 2;
  const capacity = available * (twoColumns ? 2 : 1);
  const pages: PagePlan[] = [];

  let start = 0;
  while (start < rows.length) {
    const remaining = rows.slice(start);
    const split =
      twoColumns && remaining.length > 1
        ? chooseSplit(remaining, available)
        : remaining.length;
    const balanced =
      rowsHeight(remaining) <= capacity &&
      rowsHeight(remaining.slice(0, split)) <= available &&
      rowsHeight(remaining.slice(split)) <= available;

    if (balanced) {
      pages.push(page(rows, start, start + split, rows.length));
      break;
    }

    const leftEnd = columnEnd(rows, start, available);
    const end = twoColumns
      ? Math.max(leftEnd, columnEnd(rows, leftEnd, available))
      : leftEnd;
    pages.push(page(rows, start, leftEnd, end));
    start = end;
  }

  if (pages.length === 0) {
    pages.push({ rows: [], left: [], right: [] });
  }

  return {
    fontSize: size,
    maxChars,
    wrapped,
    pages,
  };
}

export function fitOf(layout: SongLayout): SongFit {
  return {
    fontSize: layout.fontSize,
    pages: layout.pages.length,
    wrapped: layout.wrapped,
  };
}
