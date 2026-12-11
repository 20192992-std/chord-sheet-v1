import { jsPDF } from "jspdf";
import { isChord } from "@/features/songs/lib/chords";
import {
  FONT_SIZE,
  PT_TO_MM,
  REFERENCE_FONT_SIZE,
  fitOf,
  layoutSong,
  resolveChart,
  type PageMetrics,
  type PagePlan,
  type RawRow,
  type SongFit,
  type SongLayout,
} from "./pdfLayout";

export { hasRepeatedSections } from "./pdfLayout";
export type { SongFit };

export interface SongPdfInput {
  title: string;
  artist: string;
  originalKey: string;
  content: string;
  transpose: number;
  preferFlats: boolean;
  capo?: number;
  collapseRepeated?: boolean;
  columns?: 1 | 2;
  /** PDF body size in points; defaults to FONT_SIZE (10). */
  fontSize?: number;
}

export interface SongbookPdfSong {
  title: string;
  artist: string;
  originalKey: string;
  content: string;
  transpose: number;
  preferFlats: boolean;
}

export interface SongbookPdfOptions {
  name: string;
  date?: Date;
  songs: SongbookPdfSong[];
  includeTitlePage: boolean;
  includeTableOfContents: boolean;
  collapseRepeated?: boolean;
  columns?: 1 | 2;
  /** PDF body size in points; defaults to FONT_SIZE (10). */
  fontSize?: number;
}

export interface TocEntry {
  title: string;
  page: number;
}

export interface SongPdfResult {
  doc: jsPDF;
  fit: SongFit;
}

export interface SongbookPdfResult {
  doc: jsPDF;
  toc: TocEntry[];
  fits: SongFit[];
}

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 8;
const GUTTER = 5;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const COLUMN_WIDTH = (CONTENT_WIDTH - GUTTER) / 2;
const LEFT_X = MARGIN;
const RIGHT_X = MARGIN + COLUMN_WIDTH + GUTTER;
const CONTENT_BOTTOM = PAGE_HEIGHT - MARGIN;
const FOOTER_Y = PAGE_HEIGHT - 5;

const HEADER_TITLE_SIZE = 15;
const HEADER_META_SIZE = 8.5;
const HEADER_LINE_HEIGHT = HEADER_TITLE_SIZE * PT_TO_MM * 1.18;
const HEADER_META_HEIGHT = 5;

const MIN_PDF_FONT_SIZE = 6;
const MAX_PDF_FONT_SIZE = 18;

function resolveFontSize(size?: number): number {
  if (typeof size !== "number" || !Number.isFinite(size)) return FONT_SIZE;
  return Math.min(MAX_PDF_FONT_SIZE, Math.max(MIN_PDF_FONT_SIZE, size));
}

const CHORD_COLOR: [number, number, number] = [0, 0, 0];
const LYRIC_COLOR: [number, number, number] = [22, 22, 20];
const LABEL_COLOR: [number, number, number] = [95, 98, 92];
const MUTED_COLOR: [number, number, number] = [130, 132, 126];
const RULE_COLOR: [number, number, number] = [205, 203, 194];

interface HeaderLayout {
  titleLines: string[];
  meta: string;
  metaBaseline: number;
  bodyTop: number;
}

function makeDoc(): jsPDF {
  return new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
}

function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "chord-sheet";
}

/** Download name for a song or songbook PDF. */
export function pdfFileName(name: string, fallback: string): string {
  return `${slugify(name.trim() || fallback)}.pdf`;
}

function fitLine(doc: jsPDF, text: string, width: number): string {
  if (doc.getTextWidth(text) <= width) return text;
  let cut = text.length;
  while (cut > 1 && doc.getTextWidth(`${text.slice(0, cut).trimEnd()}…`) > width) {
    cut -= 1;
  }
  return `${text.slice(0, cut).trimEnd()}…`;
}

function headerMeta(song: SongPdfInput): string {
  const parts: string[] = [];
  const artist = song.artist.trim();
  const originalKey = song.originalKey.trim();
  if (artist) parts.push(artist);
  if (originalKey) parts.push(`Original key ${originalKey}`);
  if (song.transpose !== 0) {
    const amount = Math.abs(song.transpose);
    parts.push(`Transposed ${song.transpose > 0 ? "+" : "−"}${amount}`);
  }
  if (song.capo && song.capo > 0) parts.push(`Capo ${song.capo}`);
  return parts.join("   ·   ");
}

function prepareHeader(doc: jsPDF, song: SongPdfInput): HeaderLayout {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(HEADER_TITLE_SIZE);
  const title = song.title.trim() || "Untitled song";
  const titleLines = doc.splitTextToSize(title, CONTENT_WIDTH) as string[];
  const titleHeight = titleLines.length * HEADER_LINE_HEIGHT;
  const meta = headerMeta(song);
  const metaHeight = meta ? HEADER_META_HEIGHT : 0;

  return {
    titleLines,
    meta,
    metaBaseline: MARGIN + titleHeight + 3.2,
    bodyTop: MARGIN + titleHeight + metaHeight + 5.2,
  };
}

function drawHeader(doc: jsPDF, header: HeaderLayout): void {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(HEADER_TITLE_SIZE);
  doc.setTextColor(...LYRIC_COLOR);

  let baseline = MARGIN + HEADER_TITLE_SIZE * PT_TO_MM * 0.86;
  for (const line of header.titleLines) {
    doc.text(line, MARGIN, baseline);
    baseline += HEADER_LINE_HEIGHT;
  }

  if (header.meta) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(HEADER_META_SIZE);
    doc.setTextColor(...LABEL_COLOR);
    doc.text(fitLine(doc, header.meta, CONTENT_WIDTH), MARGIN, header.metaBaseline);
  }
}

function makeMetrics(doc: jsPDF, header: HeaderLayout, columns: 1 | 2 = 2): PageMetrics {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(REFERENCE_FONT_SIZE);
  return {
    charWidth12: doc.getTextWidth("M"),
    columnWidth: columns === 1 ? CONTENT_WIDTH : COLUMN_WIDTH,
    bodyTop: header.bodyTop,
    contentBottom: CONTENT_BOTTOM,
    columns,
    measureText: (text, size) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(size);
      return doc.getTextWidth(text);
    },
  };
}

function drawChordRow(
  doc: jsPDF,
  row: RawRow,
  lyricAnchor: string | undefined,
  startX: number,
  baseline: number,
  size: number,
): void {
  const pattern = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(row.text)) !== null) {
    const chord = isChord(match[0]);
    doc.setFont("helvetica", chord ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(chord ? CHORD_COLOR : LYRIC_COLOR));
    doc.setFont("helvetica", "normal");
    const offsetText = lyricAnchor?.slice(0, match.index) ?? row.text.slice(0, match.index);
    const x = startX + doc.getTextWidth(offsetText);
    doc.setFont("helvetica", chord ? "bold" : "normal");
    doc.text(match[0], x, baseline);
  }
}

function drawRows(
  doc: jsPDF,
  rows: RawRow[],
  startX: number,
  size: number,
  metrics: PageMetrics,
): void {
  const baselineOffset = size * PT_TO_MM * 0.8;
  let y = metrics.bodyTop;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row.kind === "empty") {
      y += row.height;
      continue;
    }

    const baseline = y + baselineOffset;

    if (row.kind === "label") {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(size);
      doc.setTextColor(...LABEL_COLOR);
      doc.text(row.text, startX, baseline);
    } else if (row.kind === "chord") {
      const next = rows[index + 1];
      drawChordRow(
        doc,
        row,
        next?.kind === "lyric" ? next.text : undefined,
        startX,
        baseline,
        size,
      );
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(size);
      doc.setTextColor(...LYRIC_COLOR);
      doc.text(row.text, startX, baseline);
    }

    y += row.height;
  }
}

function drawPage(doc: jsPDF, page: PagePlan, layout: SongLayout, metrics: PageMetrics): void {
  drawRows(doc, page.left, LEFT_X, layout.fontSize, metrics);
  if ((metrics.columns ?? 2) === 2) {
    drawRows(doc, page.right, RIGHT_X, layout.fontSize, metrics);
  }
}

function drawFooters(doc: jsPDF, label: string): void {
  const pageCount = doc.getNumberOfPages();

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_COLOR);
    const text = fitLine(doc, `${label} · page ${page} of ${pageCount}`, CONTENT_WIDTH);
    doc.text(text, PAGE_WIDTH / 2, FOOTER_Y, { align: "center" });
  }
}

function drawTitlePage(doc: jsPDF, name: string, date: Date, songCount: number): void {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(...LYRIC_COLOR);

  const lines = doc.splitTextToSize(name, CONTENT_WIDTH) as string[];
  let y = PAGE_HEIGHT * 0.32;
  lines.forEach((line, index) => {
    doc.text(line, PAGE_WIDTH / 2, y + index * 12, { align: "center" });
  });
  y += lines.length * 12 + 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...LABEL_COLOR);
  const dateLabel = date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  doc.text(dateLabel, PAGE_WIDTH / 2, y, { align: "center" });
  y += 7;
  doc.text(`${songCount} ${songCount === 1 ? "song" : "songs"}`, PAGE_WIDTH / 2, y, {
    align: "center",
  });

  y += 10;
  doc.setDrawColor(...RULE_COLOR);
  doc.setLineWidth(0.35);
  doc.line(
    PAGE_WIDTH / 2 - CONTENT_WIDTH / 4,
    y,
    PAGE_WIDTH / 2 + CONTENT_WIDTH / 4,
    y,
  );
}

function drawTableOfContents(
  doc: jsPDF,
  toc: TocEntry[],
  startPage: number,
  rowsPerPage: number,
): void {
  const lineHeight = 6.4;

  toc.forEach((entry, index) => {
    const pageOffset = Math.floor(index / rowsPerPage);
    const row = index % rowsPerPage;
    doc.setPage(startPage + pageOffset);

    if (row === 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(...LYRIC_COLOR);
      doc.text(
        pageOffset === 0 ? "Contents" : "Contents (continued)",
        MARGIN,
        MARGIN + 6,
      );
      doc.setDrawColor(...RULE_COLOR);
      doc.setLineWidth(0.35);
      doc.line(MARGIN, MARGIN + 10, PAGE_WIDTH - MARGIN, MARGIN + 10);
    }

    const y = MARGIN + 18 + row * lineHeight;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(30, 32, 28);

    const pageLabel = String(entry.page);
    const pageLabelWidth = doc.getTextWidth(pageLabel);
    const title = fitLine(doc, entry.title, CONTENT_WIDTH - pageLabelWidth - 6);
    doc.text(title, MARGIN, y);
    doc.text(pageLabel, PAGE_WIDTH - MARGIN, y, { align: "right" });
  });
}

function tocRowsPerPage(): number {
  return Math.max(1, Math.floor((CONTENT_BOTTOM - (MARGIN + 18)) / 6.4));
}

/** Measures the body only, without producing a download. */
export function measureSongFit(options: SongPdfInput): SongFit {
  const doc = makeDoc();
  const header = prepareHeader(doc, options);
  const metrics = makeMetrics(doc, header, options.columns);
  const chart = resolveChart(options);
  return fitOf(layoutSong(chart.lines, metrics, resolveFontSize(options.fontSize)));
}

/** One song at the chosen size (10 pt by default), flowing onto as many A4 pages as it needs. */
export function buildSongPdf(options: SongPdfInput): SongPdfResult {
  const doc = makeDoc();
  const header = prepareHeader(doc, options);
  const metrics = makeMetrics(doc, header, options.columns);
  const chart = resolveChart(options);
  const layout = layoutSong(chart.lines, metrics, resolveFontSize(options.fontSize));

  layout.pages.forEach((page, index) => {
    if (index > 0) doc.addPage();
    drawHeader(doc, header);
    drawPage(doc, page, layout, metrics);
  });

  drawFooters(doc, "Chord Sheet");

  return { doc, fit: fitOf(layout) };
}

export function exportSongPdf(options: SongPdfInput): SongFit {
  const title = options.title.trim() || "Untitled song";
  const { doc, fit } = buildSongPdf(options);
  doc.save(pdfFileName(title, "song"));
  return fit;
}

export function buildSongbookPdf(options: SongbookPdfOptions): SongbookPdfResult {
  const doc = makeDoc();
  const songs = options.songs;
  const toc: TocEntry[] = [];
  const fits: SongFit[] = [];

  const titlePages = options.includeTitlePage ? 1 : 0;
  const tocPages =
    options.includeTableOfContents && songs.length > 0
      ? Math.max(1, Math.ceil(songs.length / tocRowsPerPage()))
      : 0;

  if (options.includeTitlePage) {
    drawTitlePage(
      doc,
      options.name.trim() || "Songbook",
      options.date ?? new Date(),
      songs.length,
    );
  }

  // Reserve the front matter so each song can start on a fresh page.
  const frontPages = titlePages + tocPages;

  songs.forEach((song, index) => {
    if (index === 0) {
      while (doc.getNumberOfPages() < frontPages + 1) doc.addPage();
    } else {
      doc.addPage();
    }
    const startPage = doc.getNumberOfPages();

    const header = prepareHeader(doc, song);
    const metrics = makeMetrics(doc, header, options.columns);
    const chart = resolveChart({
      ...song,
      collapseRepeated: options.collapseRepeated,
    });
    const layout = layoutSong(chart.lines, metrics, resolveFontSize(options.fontSize));

    layout.pages.forEach((page, index) => {
      if (index > 0) doc.addPage();
      drawHeader(doc, header);
      drawPage(doc, page, layout, metrics);
    });

    fits.push(fitOf(layout));
    toc.push({ title: song.title.trim() || "Untitled song", page: startPage });
  });

  if (tocPages > 0) {
    drawTableOfContents(doc, toc, 1 + titlePages, tocRowsPerPage());
  }

  drawFooters(doc, options.name.trim() || "Songbook");
  return { doc, toc, fits };
}

export function exportSongbookPdf(options: SongbookPdfOptions): void {
  const name = options.name.trim() || "songbook";
  buildSongbookPdf(options).doc.save(pdfFileName(name, "songbook"));
}
