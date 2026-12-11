const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  sbquo: "‚",
  bdquo: "„",
  bull: "•",
  middot: "·",
  copy: "©",
  reg: "®",
  trade: "™",
  deg: "°",
  plusmn: "±",
  times: "×",
  divide: "÷",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  sharp: "♯",
  flat: "♭",
  natural: "♮",
  laquo: "«",
  raquo: "»",
  euro: "€",
  pound: "£",
  yen: "¥",
  cent: "¢",
  sect: "§",
  para: "¶",
  dagger: "†",
  Dagger: "‡",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);?/gi, (match, code: string) => {
    if (code[0] === "#") {
      const value =
        code[1]?.toLowerCase() === "x"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      if (!Number.isFinite(value) || value <= 0 || value > 0x10ffff) return match;
      try {
        return String.fromCodePoint(value);
      } catch {
        return match;
      }
    }
    return ENTITIES[code] ?? ENTITIES[code.toLowerCase()] ?? match;
  });
}

function normalize(text: string, dedent = false): string {
  const decoded = decodeEntities(text)
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u200b-\u200d\ufeff]/g, "");

  const lines = decoded.split("\n").map((line) => line.replace(/[ \t]+$/g, ""));
  const output: string[] = [];
  let blank = 0;

  for (const line of lines) {
    if (line.trim() === "") {
      blank += 1;
      continue;
    }
    if (blank > 0 && output.length > 0) output.push("");
    blank = 0;
    output.push(line);
  }

  while (output.length > 0 && output[0].trim() === "") output.shift();
  while (output.length > 0 && output[output.length - 1].trim() === "") output.pop();

  if (dedent) {
    let shared = Number.POSITIVE_INFINITY;
    for (const line of output) {
      if (line === "") continue;
      shared = Math.min(shared, /^[ \t]*/.exec(line)?.[0].length ?? 0);
    }
    if (Number.isFinite(shared) && shared > 0) {
      for (let index = 0; index < output.length; index += 1) {
        output[index] = output[index].slice(shared);
      }
    }
  }

  return output.join("\n");
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, "");
}

function normalizeBlock(html: string): string {
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])\s*>/gi, "\n");
  return normalize(stripTags(text));
}

function extractBlocks(html: string, tag: "pre" | "textarea"): string[] {
  const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  const blocks: string[] = [];

  for (const match of html.matchAll(pattern)) {
    const text = normalizeBlock(match[1]);
    if (text.length >= 20) blocks.push(text);
  }

  return blocks;
}

const MIN_PREFORMATTED_LENGTH = 20;

function stripNoise(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(
      /<(script|style|noscript|svg|math|iframe|object|embed|template|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      " ",
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /[ \t]*<(p|div|li|tr|h[1-6]|section|article|blockquote|table|ul|ol|header|footer|nav|main|aside)\b[^>]*>/gi,
      "",
    )
    .replace(
      /<\/(p|div|li|tr|h[1-6]|section|article|blockquote|table|ul|ol|header|footer|nav|main|aside)\s*>/gi,
      "\n",
    )
    .replace(/<[^>]*>/g, "");
}

export function extractTitle(html: string): string | null {
  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const headingMatch = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const raw = titleMatch?.[1] ?? headingMatch?.[1];
  if (!raw) return null;

  const title = decodeEntities(stripTags(raw)).replace(/\s+/g, " ").trim();
  return title ? title.slice(0, 200) : null;
}

/**
 * Pulls readable text out of a page. Preformatted blocks win because chord
 * charts rely on exact spacing; otherwise block tags become line breaks.
 */
export function extractChartText(html: string): string {
  const withoutHead = html.replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/gi, " ");

  const pre = extractBlocks(withoutHead, "pre");
  if (pre.join("\n\n").length >= MIN_PREFORMATTED_LENGTH) return pre.join("\n\n");

  const textarea = extractBlocks(withoutHead, "textarea");
  if (textarea.join("\n\n").length >= MIN_PREFORMATTED_LENGTH) {
    return textarea.join("\n\n");
  }

  return normalize(stripNoise(withoutHead), true);
}
