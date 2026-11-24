/** Songbook persistence: books, ordered entries, per-entry settings, active book. */
import type {
  SongbookDetail,
  SongbookEntry,
  SongbookSummary,
} from "../../shared/types";
import { db } from "./db";

const ACTIVE_KEY = "active_songbook_id";

interface SummaryRow {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
  song_count: number;
}

interface EntryRow {
  entryId: number;
  position: number;
  transpose: number;
  use_flats: number;
  songId: number;
  title: string;
  artist: string | null;
  original_key: string | null;
  content: string;
  original: string | null;
  song_created_at: string;
  song_updated_at: string;
}

const SUMMARY_COLUMNS = `b.id, b.name, b.created_at, b.updated_at,
  (SELECT COUNT(*) FROM songbook_songs e WHERE e.songbook_id = b.id) AS song_count`;

const summaryListStatement = db.prepare(
  `SELECT ${SUMMARY_COLUMNS} FROM songbooks b ORDER BY b.updated_at DESC, b.id DESC`,
);
const summaryGetStatement = db.prepare(
  `SELECT ${SUMMARY_COLUMNS} FROM songbooks b WHERE b.id = ?`,
);
const bookRowStatement = db.prepare(
  "SELECT id, name, created_at, updated_at FROM songbooks WHERE id = ?",
);
const entryColumns = `e.id AS entryId, e.position, e.transpose, e.use_flats,
  s.id AS songId, s.title, s.artist, s.original_key, s.content, s.original,
  s.created_at AS song_created_at, s.updated_at AS song_updated_at`;
const entriesStatement = db.prepare(
  `SELECT ${entryColumns}
   FROM songbook_songs e JOIN songs s ON s.id = e.song_id
   WHERE e.songbook_id = ?
   ORDER BY e.position ASC, e.id ASC`,
);
const entryStatement = db.prepare(
  `SELECT ${entryColumns}
   FROM songbook_songs e JOIN songs s ON s.id = e.song_id
   WHERE e.id = ? AND e.songbook_id = ?`,
);
const entryIdStatement = db.prepare(
  "SELECT id FROM songbook_songs WHERE songbook_id = ? ORDER BY position ASC, id ASC",
);
const insertBookStatement = db.prepare(
  "INSERT INTO songbooks (name, created_at, updated_at) VALUES (?, ?, ?)",
);
const renameBookStatement = db.prepare(
  "UPDATE songbooks SET name = ?, updated_at = ? WHERE id = ?",
);
const deleteBookStatement = db.prepare("DELETE FROM songbooks WHERE id = ?");
const touchBookStatement = db.prepare(
  "UPDATE songbooks SET updated_at = ? WHERE id = ?",
);
const nameExistsStatement = db.prepare("SELECT 1 FROM songbooks WHERE name = ?");
const maxPositionStatement = db.prepare(
  "SELECT MAX(position) AS max FROM songbook_songs WHERE songbook_id = ?",
);
const insertEntryStatement = db.prepare(
  `INSERT INTO songbook_songs (songbook_id, song_id, position, transpose, use_flats)
   VALUES (?, ?, ?, ?, ?)`,
);
const updateEntryStatement = db.prepare(
  "UPDATE songbook_songs SET transpose = ?, use_flats = ? WHERE id = ? AND songbook_id = ?",
);
const deleteEntryStatement = db.prepare(
  "DELETE FROM songbook_songs WHERE id = ? AND songbook_id = ?",
);
const getSettingStatement = db.prepare("SELECT value FROM settings WHERE key = ?");
const setSettingStatement = db.prepare(
  `INSERT INTO settings (key, value) VALUES (?, ?)
   ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
);
const deleteSettingStatement = db.prepare("DELETE FROM settings WHERE key = ?");

function toSummary(row: SummaryRow): SongbookSummary {
  return {
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    updated_at: row.updated_at,
    song_count: Number(row.song_count),
  };
}

function toEntry(row: EntryRow): SongbookEntry {
  return {
    entryId: row.entryId,
    position: row.position,
    transpose: row.transpose,
    use_flats: Boolean(row.use_flats),
    song: {
      id: row.songId,
      title: row.title,
      artist: row.artist,
      original_key: row.original_key,
      content: row.content,
      original: row.original,
      created_at: row.song_created_at,
      updated_at: row.song_updated_at,
    },
  };
}

export function listSongbooks(): SongbookSummary[] {
  return (summaryListStatement.all() as SummaryRow[]).map(toSummary);
}

export function getSongbook(id: number): SongbookSummary | null {
  const row = summaryGetStatement.get(id) as SummaryRow | undefined;
  return row ? toSummary(row) : null;
}

export function getSongbookDetail(id: number): SongbookDetail | null {
  const book = bookRowStatement.get(id) as
    | { id: number; name: string; created_at: string; updated_at: string }
    | undefined;
  if (!book) return null;

  return {
    ...book,
    songs: (entriesStatement.all(id) as EntryRow[]).map(toEntry),
  };
}

export function createSongbook(name: string): SongbookSummary {
  const now = new Date().toISOString();
  const result = insertBookStatement.run(name, now, now);
  return getSongbook(Number(result.lastInsertRowid)) as SongbookSummary;
}

export function renameSongbook(id: number, name: string): SongbookSummary | null {
  const result = renameBookStatement.run(name, new Date().toISOString(), id);
  return result.changes === 0 ? null : getSongbook(id);
}

export function deleteSongbook(id: number): boolean {
  const run = db.transaction(() => {
    const result = deleteBookStatement.run(id);
    if (result.changes === 0) return false;
    const active = getSettingStatement.get(ACTIVE_KEY) as { value: string } | undefined;
    if (active?.value === String(id)) deleteSettingStatement.run(ACTIVE_KEY);
    return true;
  });
  return run();
}

function copyName(name: string): string {
  let candidate = `${name} copy`;
  let suffix = 2;
  while (nameExistsStatement.get(candidate)) {
    candidate = `${name} copy ${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export function duplicateSongbook(id: number): SongbookDetail | null {
  const run = db.transaction(() => {
    const source = bookRowStatement.get(id) as
      | { id: number; name: string }
      | undefined;
    if (!source) return null;

    const now = new Date().toISOString();
    const inserted = insertBookStatement.run(copyName(source.name), now, now);
    const copyId = Number(inserted.lastInsertRowid);

    for (const entry of entriesStatement.all(id) as EntryRow[]) {
      insertEntryStatement.run(
        copyId,
        entry.songId,
        entry.position,
        entry.transpose,
        entry.use_flats,
      );
    }
    return getSongbookDetail(copyId);
  });
  return run();
}

export function addSongToSongbook(
  bookId: number,
  songId: number,
  transpose = 0,
  useFlats = false,
): SongbookEntry | null {
  const run = db.transaction(() => {
    if (!bookRowStatement.get(bookId)) return null;
    const row = maxPositionStatement.get(bookId) as { max: number | null };
    const position = (row.max ?? -1) + 1;
    const inserted = insertEntryStatement.run(
      bookId,
      songId,
      position,
      transpose,
      useFlats ? 1 : 0,
    );
    touchBookStatement.run(new Date().toISOString(), bookId);
    const entry = entryStatement.get(Number(inserted.lastInsertRowid), bookId) as
      | EntryRow
      | undefined;
    return entry ? toEntry(entry) : null;
  });
  return run();
}

export function reorderSongbook(bookId: number, ids: number[]): boolean {
  if (!bookRowStatement.get(bookId)) return false;

  const existing = (entryIdStatement.all(bookId) as { id: number }[]).map(
    (row) => row.id,
  );
  const existingSet = new Set(existing);
  if (
    existing.length !== ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !existingSet.has(id))
  ) {
    return false;
  }

  const temporary = db.prepare(
    "UPDATE songbook_songs SET position = ? WHERE id = ? AND songbook_id = ?",
  );
  const final = db.prepare(
    "UPDATE songbook_songs SET position = ? WHERE id = ? AND songbook_id = ?",
  );

  const run = db.transaction(() => {
    ids.forEach((entryId, index) => temporary.run(-(index + 1), entryId, bookId));
    ids.forEach((entryId, index) => final.run(index, entryId, bookId));
    touchBookStatement.run(new Date().toISOString(), bookId);
  });
  run();
  return true;
}

export function updateSongbookEntry(
  bookId: number,
  entryId: number,
  patch: { transpose?: number; use_flats?: boolean },
): SongbookEntry | null {
  const current = entryStatement.get(entryId, bookId) as EntryRow | undefined;
  if (!current) return null;

  const transpose = patch.transpose ?? current.transpose;
  const useFlats = patch.use_flats ?? Boolean(current.use_flats);
  updateEntryStatement.run(transpose, useFlats ? 1 : 0, entryId, bookId);
  touchBookStatement.run(new Date().toISOString(), bookId);

  const updated = entryStatement.get(entryId, bookId) as EntryRow | undefined;
  return updated ? toEntry(updated) : null;
}

export function removeSongbookEntry(bookId: number, entryId: number): boolean {
  const result = deleteEntryStatement.run(entryId, bookId);
  if (result.changes > 0) {
    touchBookStatement.run(new Date().toISOString(), bookId);
  }
  return result.changes > 0;
}

export function getActiveSongbook(): SongbookSummary | null {
  const row = getSettingStatement.get(ACTIVE_KEY) as { value: string } | undefined;
  if (!row) return null;

  const id = Number(row.value);
  if (!Number.isInteger(id) || id <= 0) {
    deleteSettingStatement.run(ACTIVE_KEY);
    return null;
  }

  const book = getSongbook(id);
  if (!book) {
    deleteSettingStatement.run(ACTIVE_KEY);
    return null;
  }
  return book;
}

export function setActiveSongbook(id: number | null): SongbookSummary | null {
  if (id === null) {
    deleteSettingStatement.run(ACTIVE_KEY);
    return null;
  }

  const book = getSongbook(id);
  if (!book) return null;
  setSettingStatement.run(ACTIVE_KEY, String(id));
  return book;
}
