import { parseSong } from "@/features/songs/lib/chords";

export function formatDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function excerpt(content: string, max = 120): string {
  const text = parseSong(content)
    .flatMap((line) => (line.kind === "content" ? line.segments.map((s) => s.text) : []))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}
