import type { SongbookEntry } from "@shared/types";
import { isChord, isMarker } from "@/features/songs/lib/chords";
import { chartLines } from "@/features/songs/lib/preserve";
import { looksFragmentedText, reflowFragments } from "@/features/songs/lib/reflow";

export interface PresentationPage {
  songTitle: string;
  artist: string;
  songIndex: number;
  pageIndexInSong: number;
  lines: string[];
}

function strippedLyric(line: string): string {
  return line.replace(/\[([^\]]*)\]/g, (match, inner: string) => {
    const parts = inner.trim().split(/\s+/).filter(Boolean);
    return parts.length > 0 &&
      parts.every((part) => isChord(part) || isMarker(part))
      ? ""
      : match;
  }).trim();
}

export function buildPresentationPages(
  entries: SongbookEntry[],
  linesPerPage = 4,
): PresentationPage[] {
  const target = Math.max(3, Math.min(5, linesPerPage));
  const pages: PresentationPage[] = [];

  entries.forEach((entry, songIndex) => {
    let content = entry.song.content;
    if (looksFragmentedText(content)) content = reflowFragments(content) || content;

    let currentLines: string[] = [];
    let lyricCount = 0;
    let pageIndexInSong = 0;

    const flush = () => {
      if (currentLines.length === 0) return;
      pages.push({
        songTitle: entry.song.title.trim() || "Untitled song",
        artist: entry.song.artist?.trim() ?? "",
        songIndex,
        pageIndexInSong,
        lines: currentLines,
      });
      pageIndexInSong += 1;
      currentLines = [];
      lyricCount = 0;
    };

    for (const raw of chartLines(content, entry.transpose, entry.use_flats)) {
      if (raw.kind === "empty") {
        flush();
        continue;
      }
      if (raw.kind === "chord") continue;

      if (raw.kind === "label") {
        if (lyricCount > 0) flush();
        const label = raw.text.trim();
        if (label) currentLines.push(label);
        continue;
      }

      if (lyricCount >= target) flush();
      const lyric = strippedLyric(raw.text);
      if (!lyric) continue;
      currentLines.push(lyric);
      lyricCount += 1;
    }

    flush();

    if (!pages.some((page) => page.songIndex === songIndex)) {
      pages.push({
        songTitle: entry.song.title.trim() || "Untitled song",
        artist: entry.song.artist?.trim() ?? "",
        songIndex,
        pageIndexInSong: 0,
        lines: [],
      });
    }
  });

  return pages;
}
