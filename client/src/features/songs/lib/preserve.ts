/**
 * Preserve-mode helpers. Pasted chart text keeps its original layout: only
 * width-preserving normalization happens on save (line endings, tabs, invisible
 * spaces, markdown chord links). Display and PDF transposition rewrite chord
 * tokens in place without moving later columns when there is room. No reflow or
 * trimming happens here. Pure functions only.
 */

import {
  isChord,
  isChordLine,
  isMarker,
  parseSectionLabel,
  transposeChord,
} from "./chords";
import { matchLabel } from "@/features/songs/lib/reflow";

export type RawLineKind = "empty" | "label" | "chord" | "lyric";

export interface RawLine {
  text: string;
  kind: RawLineKind;
}

const MARKDOWN_LINK = /\[([^[\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g;
const INLINE_BRACKET = /\[([^[\]]*)\]/g;
const TAB_WIDTH = 4;

function expandTabs(line: string): string {
  if (!line.includes("\t")) return line;

  let expanded = "";
  for (const character of line) {
    if (character === "\t") {
      expanded += " ".repeat(TAB_WIDTH - (expanded.length % TAB_WIDTH));
    } else {
      expanded += character;
    }
  }
  return expanded;
}

function isChordToken(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  return (
    isChord(text) ||
    isMarker(text) ||
    text.split(/\s+/).every((part) => isChord(part) || isMarker(part))
  );
}

/** Removes markdown link wrappers from chord links; chord lines keep columns. */
function unwrapChordLinks(line: string): string {
  if (!line.includes("](")) return line;

  const unwrapped = line.replace(MARKDOWN_LINK, (_match, label: string) => label);
  const chordLine = isChordLine(unwrapped);

  return line.replace(MARKDOWN_LINK, (match, label: string) => {
    if (!isChordToken(label)) return match;
    if (!chordLine) return label;
    return label + " ".repeat(Math.max(0, match.length - label.length));
  });
}

/**
 * The only transformations applied before storage. Every one keeps character
 * widths 1:1 on chord lines, so chord/lyric alignment is unchanged. Leading and
 * trailing spaces are never trimmed.
 */
export function normalizePaste(input: string): string {
  if (!input) return "";

  const text = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00A0/g, " ")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "");

  return text
    .split("\n")
    .map((line) => unwrapChordLinks(expandTabs(line)))
    .join("\n");
}

/**
 * Rewrites chord tokens on a chord line, keeping later tokens in their original
 * columns. Shorter chords gain spaces; longer chords consume the following gap,
 * keeping at least one space, and shift the rest when the gap runs out.
 */
export function transposeChordLine(
  line: string,
  semitones: number,
  preferFlats = false,
): string {
  if (semitones === 0 && !preferFlats) return line;

  let output = "";
  let cursor = 0;
  let shift = 0;
  const pattern = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    const token = match[0];
    const gap = line.slice(cursor, match.index);

    if (shift > 0 && gap.length > 0) {
      const room = Math.max(0, gap.length - 1);
      const consumed = Math.min(shift, room);
      output += gap.slice(consumed);
      shift -= consumed;
    } else {
      output += gap;
    }

    const chord = isChord(token)
      ? transposeChord(token, semitones, preferFlats)
      : token;
    output += chord;

    const delta = chord.length - token.length;
    if (delta < 0) output += " ".repeat(-delta);
    else if (delta > 0) shift += delta;

    cursor = match.index + token.length;
  }

  return output + line.slice(cursor);
}

function transposeInlineChords(
  line: string,
  semitones: number,
  preferFlats: boolean,
): string {
  if (semitones === 0 && !preferFlats) return line;

  return line.replace(INLINE_BRACKET, (match, inner: string) => {
    const parts = inner.trim().split(/\s+/).filter(Boolean);
    if (
      parts.length === 0 ||
      !parts.every((part) => isChord(part) || isMarker(part)) ||
      !parts.some((part) => isChord(part))
    ) {
      return match;
    }
    return `[${transposeChord(inner, semitones, preferFlats)}]`;
  });
}

/** True when a line is a section label, without changing its text. */
function isLabelLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return Boolean(parseSectionLabel(trimmed) || matchLabel(trimmed));
}

/** Typed source lines for the preview and PDF, transposed in place. */
export function chartLines(
  content: string,
  transpose = 0,
  preferFlats = false,
): RawLine[] {
  return normalizePaste(content)
    .split("\n")
    .map((line) => {
      if (!line.trim()) return { text: line, kind: "empty" };
      if (isLabelLine(line)) return { text: line, kind: "label" };
      if (isChordLine(line)) {
        return {
          text: transposeChordLine(line, transpose, preferFlats),
          kind: "chord",
        };
      }
      return {
        text: transposeInlineChords(line, transpose, preferFlats),
        kind: "lyric",
      };
    });
}
