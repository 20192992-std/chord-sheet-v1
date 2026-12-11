/**
 * Two-column reading layout for the song view. Reuses the PDF row chunker so
 * long lines wrap at the same column for a chord line and the lyric under it,
 * then balances the rows across two columns without orphaning a section label
 * or separating a chord line from its lyric.
 */

import { FONT_SIZE, canSplitAt, layoutRows, type RawRow } from "./pdfLayout";
import type { RawLine } from "@/features/songs/lib/preserve";

export const VIEW_GAP = 40;
export const MIN_VIEW_COLUMN = 220;
const CHAR_WIDTH_RATIO = 0.6;
const LINE_WEIGHT = 1.45;
const BLANK_WEIGHT = 0.95;

export interface ViewColumns {
  left: RawRow[];
  right: RawRow[];
  maxChars: number;
  wrapped: boolean;
}

function rowWeight(row: RawRow): number {
  return row.kind === "empty" ? BLANK_WEIGHT : LINE_WEIGHT;
}

/** Index that splits the rows into the two most even reading halves. */
export function splitRowsInHalf(rows: RawRow[]): number {
  if (rows.length < 2) return rows.length;

  const total = rows.reduce((sum, row) => sum + rowWeight(row), 0);
  const half = total / 2;
  let prefix = 0;
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let index = 1; index < rows.length; index += 1) {
    prefix += rowWeight(rows[index - 1]);
    if (!canSplitAt(rows, index)) continue;

    const startsSection =
      rows[index].kind === "label" ||
      (rows[index].kind === "empty" && rows[index + 1]?.kind === "label");
    const bonus = startsSection ? 2.5 : rows[index].kind === "empty" ? 0.5 : 0;
    const score = Math.abs(prefix - half) - bonus;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  }

  return best === -1 ? rows.length : best;
}

function trimEmptyEdges(rows: RawRow[]): RawRow[] {
  let start = 0;
  let end = rows.length;
  while (start < end && rows[start].kind === "empty") start += 1;
  while (end > start && rows[end - 1].kind === "empty") end -= 1;
  return rows.slice(start, end);
}

export function planViewColumns(
  lines: RawLine[],
  width: number,
  fontSize: number,
  gap = VIEW_GAP,
): ViewColumns {
  const columnWidth = Math.max(MIN_VIEW_COLUMN, (width - gap) / 2);
  const maxChars = Math.max(1, Math.floor(columnWidth / (fontSize * CHAR_WIDTH_RATIO)));
  const { rows, wrapped } = layoutRows(lines, FONT_SIZE, maxChars, true);
  const split = splitRowsInHalf(rows);

  return {
    left: trimEmptyEdges(rows.slice(0, split)),
    right: trimEmptyEdges(rows.slice(split)),
    maxChars,
    wrapped,
  };
}
