/**
 * Rebuilds charts that copy as one token per line, where chords are glued to
 * the first syllable of a word ("Dsee", "Bm7Coming"). The result uses the
 * inline [chord]word format the parser already renders. Pure functions only.
 */

const LINE_LIMIT = 45;
const MAX_QUALITY_PARTS = 12;

const ROOT = /^[A-G][#b]?/;
const QUALITY_PART =
  /^(?:maj|min|dim|aug|sus|add|no|alt|M|m|°|ø|Δ|\+|-|\d{1,2}|#\d{1,2}|b\d{1,2})/;

/** A section label that may arrive with a trailing number glued on. */
const LABEL_PATTERN =
  /^(intro|verse|chorus|pre[- ]?chorus|post[- ]?chorus|bridge|hook|refrain|solo|interlude|instrumental|break|build|drop|tag|outro|ending|coda|vamp|turnaround|channel)(?:[\s._-]*(\d{1,2}))?(\s*\([^)]*\))?$/i;

const LEADING_JUNK = /^[\s"'`([{<}\])]+/;
const TRAILING_JUNK = /[\s"'`\])}>,;:]+$/;

interface ChordWord {
  text: string;
  chords: { chord: string; at: number }[];
}

type Token =
  | { kind: "label"; label: string }
  | { kind: "chord"; chord: string; text: string }
  | { kind: "word"; text: string };

function isChordName(value: string): boolean {
  const root = ROOT.exec(value);
  if (!root) return false;

  let rest = value.slice(root[0].length);
  const slash = rest.lastIndexOf("/");
  if (slash !== -1) {
    if (!/^[A-G][#b]?$/.test(rest.slice(slash + 1))) return false;
    rest = rest.slice(0, slash);
  }

  let guard = 0;
  while (rest.length > 0) {
    if (guard++ > MAX_QUALITY_PARTS) return false;
    const part = QUALITY_PART.exec(rest);
    if (!part) return false;
    rest = rest.slice(part[0].length);
  }
  return true;
}

/** Longest valid chord prefix of a token, plus the text that follows it. */
function matchChord(token: string): { chord: string; rest: string } | null {
  for (let end = token.length; end >= 1; end -= 1) {
    const candidate = token.slice(0, end);
    if (isChordName(candidate)) {
      return { chord: candidate, rest: token.slice(end) };
    }
  }
  return null;
}

export function matchLabel(token: string): string | null {
  const match = LABEL_PATTERN.exec(token);
  if (!match) return null;

  const name = match[1];
  const number = match[2];
  const suffix = match[3]?.trim();
  return `${name}${number ? ` ${number}` : ""}${suffix ? ` ${suffix}` : ""}`;
}

function trimJunk(token: string): string {
  return token.replace(LEADING_JUNK, "").replace(TRAILING_JUNK, "");
}

function readToken(raw: string): Token | null {
  const token = trimJunk(raw.trim());
  if (!token) return null;

  const wholeLabel = matchLabel(token);
  if (wholeLabel) return { kind: "label", label: wholeLabel };

  const match = matchChord(token);
  if (!match) return { kind: "word", text: token };
  if (!match.rest) return { kind: "chord", chord: match.chord, text: "" };

  const gluedLabel = matchLabel(match.rest);
  if (gluedLabel) return { kind: "label", label: gluedLabel };

  return { kind: "chord", chord: match.chord, text: match.rest };
}

/**
 * True when the paste looks like a token-per-line copy: most non-empty lines
 * are a single short token and enough of them carry a glued chord. The glued
 * requirement keeps normal above-line charts from being rebuilt by mistake.
 */
export function looksFragmented(input: string): boolean {
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 6) return false;

  const single = lines.filter((line) => !/\s/.test(line));
  if (single.length / lines.length < 0.6) return false;

  let glued = 0;
  for (const line of single) {
    const token = readToken(line);
    if (token?.kind === "chord" && token.text.length > 0) glued += 1;
  }

  return glued >= 2 && glued / single.length >= 0.12;
}

/** Loose "one word per line" check used only to offer an explicit rebuild. */
export function looksFragmentedText(input: string): boolean {
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 8) return false;
  const single = lines.filter((line) => !/\s/.test(line));
  return single.length / lines.length >= 0.8;
}

function renderWord(word: ChordWord): string {
  let output = "";
  let cursor = 0;

  for (const { chord, at } of [...word.chords].sort((a, b) => a.at - b.at)) {
    const position = Math.min(Math.max(at, 0), word.text.length);
    if (position >= cursor) output += word.text.slice(cursor, position);
    output += `[${chord}]`;
    cursor = Math.max(cursor, position);
  }

  return output + word.text.slice(cursor);
}

/** Rebuilds a fragmented paste into inline [chord]word lines. */
export function reflowFragments(input: string): string {
  const tokens = input
    .split("\n")
    .map((line) => readToken(line))
    .filter((token): token is Token => token !== null);

  const output: string[] = [];
  let current: ChordWord[] = [];
  let lineChars = 0;
  let previous: ChordWord | null = null;
  let fragmentOpen = false;
  let pending: string[] = [];

  const flush = () => {
    if (current.length > 0) output.push(current.map(renderWord).join(" "));
    current = [];
    lineChars = 0;
    previous = null;
  };

  const addWord = (word: ChordWord) => {
    if (previous) {
      const projected = lineChars + 1 + word.text.length;
      const startsNewLine =
        /[a-z]$/.test(previous.text) && /^[A-Z]/.test(word.text);
      if (startsNewLine || projected > LINE_LIMIT) flush();
    }
    current.push(word);
    lineChars += (lineChars > 0 ? 1 : 0) + word.text.length;
    previous = word;
  };

  const lastWord = (): ChordWord | null => previous;

  for (const token of tokens) {
    if (token.kind === "label") {
      flush();
      pending = [];
      fragmentOpen = false;
      output.push(`[${token.label}]`);
      continue;
    }

    if (token.kind === "chord" && token.text === "") {
      pending.push(token.chord);
      fragmentOpen = false;
      continue;
    }

    if (token.kind === "chord") {
      const target = fragmentOpen ? lastWord() : null;
      if (target && /^[a-z]/.test(token.text)) {
        const offset = target.text.length;
        target.chords.push({ chord: token.chord, at: offset });
        for (const chord of pending) target.chords.push({ chord, at: offset });
        target.text += token.text;
        lineChars += token.text.length;
        pending = [];
        fragmentOpen = false;
        continue;
      }

      addWord({
        text: token.text,
        chords: [
          ...pending.map((chord) => ({ chord, at: 0 })),
          { chord: token.chord, at: 0 },
        ],
      });
      pending = [];
      fragmentOpen = false;
      continue;
    }

    addWord({
      text: token.text,
      chords: pending.map((chord) => ({ chord, at: 0 })),
    });
    pending = [];
    fragmentOpen = true;
  }

  if (pending.length > 0) {
    if (current.length > 0) {
      current.push({ text: "", chords: pending.map((chord) => ({ chord, at: 0 })) });
    } else {
      const chords = pending.map((chord) => `[${chord}]`).join(" ");
      if (output.length > 0) output[output.length - 1] += ` ${chords}`;
      else output.push(chords);
    }
  }

  flush();
  return output.join("\n");
}

/** Reflows the paste only when it looks fragmented; otherwise returns it. */
export function reflowPaste(input: string): string {
  return looksFragmented(input) ? reflowFragments(input) : input;
}
