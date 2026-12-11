/**
 * Normalizes pasted chart text before parsing. Markdown/HTML noise is removed,
 * whitespace is normalized, and leading spaces stay intact so chord lines keep
 * their alignment. One-token-per-line pastes are rebuilt into inline chords.
 * Pure functions only — no DOM or React imports.
 */

import { reflowPaste } from "@/features/songs/lib/reflow";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  copy: "©",
  reg: "®",
  trade: "™",
};

const MARKDOWN_LINK = /\[([^[\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g;
const ZERO_WIDTH_OR_NBSP = /[\u00A0\u2007\u202F\u200B\u200C\u200D\u2060]/g;

const TAB_WIDTH = 4;

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, body: string) => {
    if (body.startsWith("#")) {
      const hexadecimal = body[1]?.toLowerCase() === "x";
      const value = Number.parseInt(body.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      if (!Number.isFinite(value) || value <= 0 || value > 0x10ffff) return entity;
      return String.fromCodePoint(value);
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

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

const JUNK_EXACT = new Set([
  "transpose",
  "sign up",
  "sign in",
  "log in",
  "login",
  "register",
  "get it on google play",
  "get it on the app store",
  "download on google play",
  "download on the app store",
  "download it on google play",
  "download it on the app store",
  "available on google play",
  "available on the app store",
  "accept cookies",
  "accept all cookies",
  "manage cookies",
  "cookie settings",
  "cookie policy",
  "cookie preferences",
  "cookie notice",
  "privacy policy",
  "terms of service",
  "terms of use",
  "advertisement",
  "advertisements",
]);

const JUNK_PATTERNS = [
  /^(?:https?:\/\/|www\.)\S+$/i,
  /^transpose\b[\s:+\-–—0-9/]*$/i,
  /^(?:sign ?up|sign ?in|log ?in)(?:\s+(?:for|to|with)\b.*)?$/i,
  /^(?:we use|this (?:site|website) uses) cookies?\b/i,
  /^(?:accept|decline|manage) (?:all )?cookies?\b/i,
  /^cookie (?:settings|policy|preferences|notice|banner)$/i,
  /^(?:get it on|download(?: it)? on|available on) (?:google play|the app store|app store|google play store)$/i,
];

function isJunkLine(line: string): boolean {
  const normalized = line
    .replace(/[™®©]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  if (!normalized) return false;
  if (JUNK_EXACT.has(normalized)) return true;
  return JUNK_PATTERNS.some((pattern) => pattern.test(normalized));
}

/** Removes markdown links, tags, entities and page furniture from a paste. */
export function cleanChart(input: string): string {
  if (!input) return "";

  const text = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(ZERO_WIDTH_OR_NBSP, " ")
    .replace(MARKDOWN_LINK, "$1")
    .replace(/<[^>]*>/g, "");

  const decoded = decodeEntities(text)
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/_([^_\n]+)_/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1");

  return reflowPaste(
    decoded
      .split("\n")
      .map((line) => expandTabs(line).replace(/[ \t]+$/, ""))
      .filter((line) => !isJunkLine(line))
      .join("\n"),
  );
}
