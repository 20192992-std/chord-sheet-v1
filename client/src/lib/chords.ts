/**
 * Pure chord-chart helpers: detection, section labels, parsing and transposition.
 * No DOM or React imports so these stay easy to unit test.
 */

import { cleanChart } from "./clean";

export type Segment = { chord: string; text: string };

export type SheetLine =
  | { kind: "empty" }
  | { kind: "label"; text: string }
  | { kind: "content"; segments: Segment[] };

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

const NOTE_INDEX: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  "E#": 5,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
  "B#": 0,
};

/** One legal chunk of a chord suffix: quality, tension or altered tone. */
const CHORD_PART =
  /^(?:maj|min|dim|aug|sus|add|no|alt|M|m|°|ø|Δ|\+|-|\d{1,2}|#\d{1,2}|b\d{1,2}|\/\d{1,2})/i;

const SECTION_NAME =
  /^(?:intro|verse|chorus|pre[- ]?chorus|post[- ]?chorus|bridge|hook|refrain|solo|interlude|instrumental|break|build|drop|tag|outro|ending|coda|vamp|turnaround|channel)(?:\s+\d+)?(?:\s*\([^)]*\))?$/i;

const PAREN_MARKER = /\((?:x\d+|\d+x)\)$/i;

function isPlainChord(value: string): boolean {
  const match = /^([A-G])([#b]?)(.*)$/.exec(value);
  if (!match) return false;

  let rest = match[3];
  const slash = rest.lastIndexOf("/");
  if (slash !== -1) {
    const bass = rest.slice(slash + 1);
    if (/^[A-G][#b]?$/.test(bass)) {
      rest = rest.slice(0, slash);
    } else if (!/^\d{1,2}$/.test(bass)) {
      return false;
    }
  }

  let guard = 0;
  while (rest.length > 0) {
    if (guard++ > 12) return false;
    const part = CHORD_PART.exec(rest);
    if (!part) return false;
    rest = rest.slice(part[0].length);
  }
  return true;
}

/** True for repeat counts, barlines, dashes, percent signs and "N.C.". */
export function isMarker(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const bare = trimmed
    .replace(/^[([]+/, "")
    .replace(/[)\],;]+$/, "");

  if (/^[x×]\d+$/i.test(bare) || /^\d+[x×]$/i.test(bare)) return true;
  if (/^[|]+$/.test(bare) || /^-+$/.test(bare) || /^\.+$/.test(bare)) return true;
  if (bare === "%" || bare === "*") return true;

  const compact = bare.replace(/[.\s]/g, "").toUpperCase();
  return compact === "NC" || compact === "N/C" || compact === "NOC";
}

/**
 * True when the token is a chord (or a dash-joined run of chords such as
 * "AM---F-G--"). Unknown trailing marks are ignored rather than treated as errors.
 */
export function isChord(value: string): boolean {
  if (!value) return false;

  const text = value
    .trim()
    .replace(/^[|:]+/, "")
    .replace(/[|.,;]+$/, "")
    .replace(PAREN_MARKER, "");

  if (!text || isMarker(text)) return false;

  if (text.includes("-")) {
    const pieces = text.split(/-+/).filter(Boolean);
    return pieces.length > 0 && pieces.every(isPlainChord);
  }
  return isPlainChord(text);
}

/** A chord line is made only of chords and harmless markers, with >= 1 chord. */
export function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let chords = 0;
  for (const token of tokens) {
    if (isMarker(token)) continue;
    if (!isChord(token)) return false;
    chords += 1;
  }
  return chords > 0;
}

/** Detects bracket chords such as "[G]Amazing [D]grace" on a line. */
export function hasInlineChords(line: string): boolean {
  const pattern = /\[([^[\]]*)\]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line)) !== null) {
    const parts = match[1].trim().split(/\s+/).filter(Boolean);
    if (
      parts.length > 0 &&
      parts.every((part) => isChord(part) || isMarker(part)) &&
      parts.some((part) => isChord(part))
    ) {
      return true;
    }
  }
  return false;
}

/** Returns the label text for "[Verse 1]", "[Chorus]", "Bridge:", etc. */
export function parseSectionLabel(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const bracketed = /^\[([^[\]]+)\]$/.exec(trimmed);
  const colon = /^([^:]{1,40}):$/.exec(trimmed);
  const inner = (bracketed?.[1] ?? colon?.[1] ?? "").trim();
  if (!inner) return null;

  const withoutMarker = inner.replace(PAREN_MARKER, "").trim();
  return SECTION_NAME.test(withoutMarker) ? inner : null;
}

/** Parses "[G]Amazing [D]grace" into one chord segment per word. */
export function parseInline(line: string): Segment[] {
  const segments: Segment[] = [];
  let current: Segment = { chord: "", text: "" };
  let position = 0;

  const push = () => {
    if (current.chord || current.text) {
      segments.push(current);
      current = { chord: "", text: "" };
    }
  };

  const pattern = /\[([^[\]]*)\]/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    current.text += line.slice(position, match.index);
    position = match.index + match[0].length;

    const inner = match[1].trim();
    const parts = inner.split(/\s+/).filter(Boolean);
    const chordBracket =
      parts.length > 0 &&
      parts.every((part) => isChord(part) || isMarker(part)) &&
      parts.some((part) => isChord(part));

    if (!chordBracket) {
      current.text += `[${match[1]}]`;
      continue;
    }

    if (current.text) push();
    if (current.chord) current.chord = `${current.chord} ${inner}`;
    else current.chord = inner;
  }

  current.text += line.slice(position);
  push();
  if (segments.length === 0) segments.push({ chord: "", text: "" });
  return segments;
}

function nearestWordIndex(words: { start: number; end: number }[], position: number): number {
  if (position < words[0].start) return 0;
  for (let i = 0; i < words.length; i += 1) {
    if (position < words[i].end) return i;
    const next = words[i + 1];
    if (next && position < next.start) return i + 1;
  }
  return words.length - 1;
}

/**
 * Pairs a monospace-aligned chord line with the lyric line under it and returns
 * segments where each chord sits above the word at its column.
 */
export function parseAboveLine(chordLine: string, lyricLine: string): Segment[] {
  const chords: { chord: string; at: number }[] = [];
  const tokenPattern = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(chordLine)) !== null) {
    if (isChord(match[0])) chords.push({ chord: match[0], at: match.index });
  }

  const words: { start: number; end: number }[] = [];
  const wordPattern = /\S+/g;
  while ((match = wordPattern.exec(lyricLine)) !== null) {
    words.push({ start: match.index, end: match.index + match[0].length });
  }

  if (words.length === 0) {
    return chords.map((item) => ({ chord: item.chord, text: "" }));
  }

  const buckets: string[][] = words.map(() => []);
  for (const chord of chords) {
    buckets[nearestWordIndex(words, chord.at)].push(chord.chord);
  }

  return words.map((word, index) => {
    const nextStart =
      index + 1 < words.length ? words[index + 1].start : lyricLine.length;
    const start = index === 0 ? 0 : word.start;
    return {
      chord: buckets[index].join(" "),
      text: lyricLine.slice(start, nextStart),
    };
  });
}

/** Parses a whole chart, auto-detecting inline vs. above-line chord formats. */
export function parseSong(content: string): SheetLine[] {
  const lines = cleanChart(content).split("\n");
  const result: SheetLine[] = [];
  let index = 0;

  while (index < lines.length) {
    const raw = lines[index];
    const trimmed = raw.trim();

    if (!trimmed) {
      result.push({ kind: "empty" });
      index += 1;
      continue;
    }

    const label = parseSectionLabel(trimmed);
    if (label) {
      result.push({ kind: "label", text: label });
      index += 1;
      continue;
    }

    if (hasInlineChords(raw)) {
      result.push({ kind: "content", segments: parseInline(raw) });
      index += 1;
      continue;
    }

    if (isChordLine(raw)) {
      const next = lines[index + 1];
      const nextIsLyric =
        next !== undefined &&
        next.trim() !== "" &&
        !parseSectionLabel(next) &&
        !hasInlineChords(next) &&
        !isChordLine(next);

      if (nextIsLyric) {
        result.push({ kind: "content", segments: parseAboveLine(raw, next) });
        index += 2;
        continue;
      }

      result.push({ kind: "content", segments: parseAboveLine(raw, "") });
      index += 1;
      continue;
    }

    result.push({
      kind: "content",
      segments: [{ chord: "", text: raw.replace(/\s+$/, "") }],
    });
    index += 1;
  }

  return result;
}

export function transposeNote(note: string, semitones: number, preferFlats = false): string {
  const match = /^([A-G])([#b]?)$/.exec(note.trim());
  if (!match) return note;

  const pitch = NOTE_INDEX[match[1] + match[2]];
  if (pitch === undefined) return note;

  const shifted = ((pitch + semitones) % 12 + 12) % 12;
  return (preferFlats ? FLAT_NAMES : SHARP_NAMES)[shifted];
}

function shiftPlainChord(chord: string, semitones: number, preferFlats: boolean): string {
  const match = /^([A-G][#b]?)(.*)$/.exec(chord);
  if (!match) return chord;

  const root = transposeNote(match[1], semitones, preferFlats);
  const rest = match[2].replace(
    /\/([A-G][#b]?)$/,
    (_full, bass: string) => `/${transposeNote(bass, semitones, preferFlats)}`,
  );
  return root + rest;
}

function shiftPiece(piece: string, semitones: number, preferFlats: boolean): string {
  const paren = /^(.+?)(\((?:x\d+|\d+x)\))$/i.exec(piece);
  if (paren) {
    return isPlainChord(paren[1])
      ? shiftPlainChord(paren[1], semitones, preferFlats) + paren[2]
      : piece;
  }
  return isPlainChord(piece) ? shiftPlainChord(piece, semitones, preferFlats) : piece;
}

/**
 * Transposes every chord inside a string, keeping spaces, dashes and barlines.
 * Also respells roots when the sharps/flats preference is toggled at 0 semitones.
 */
export function transposeChord(chord: string, semitones: number, preferFlats = false): string {
  if (!chord) return chord;
  return chord
    .split(/(\s+|[-|]+)/)
    .map((piece) => (!piece || /^[\s\-|]+$/.test(piece) ? piece : shiftPiece(piece, semitones, preferFlats)))
    .join("");
}

/** Returns a transposed key name, or null when the key is not a simple chord name. */
export function transposeKey(
  key: string,
  semitones: number,
  preferFlats = false,
): string | null {
  const trimmed = key.trim();
  if (!trimmed || trimmed.includes("/") || !isChord(trimmed)) return null;
  return transposeChord(trimmed, semitones, preferFlats);
}
