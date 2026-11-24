/** All SQL for songs lives here; every statement is prepared once. */
import type { Song, SongInput } from "../../shared/types";
import { db } from "./db";

const COLUMNS =
  "id, title, artist, original_key, content, original, created_at, updated_at";

const listStatement = db.prepare(
  `SELECT ${COLUMNS} FROM songs ORDER BY updated_at DESC, id DESC`,
);
const searchStatement = db.prepare(
  `SELECT ${COLUMNS} FROM songs
   WHERE title LIKE ? ESCAPE '\\' OR artist LIKE ? ESCAPE '\\'
   ORDER BY updated_at DESC, id DESC`,
);
const getStatement = db.prepare(`SELECT ${COLUMNS} FROM songs WHERE id = ?`);
const insertStatement = db.prepare(
  `INSERT INTO songs (title, artist, original_key, content, original, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);
const updateStatement = db.prepare(
  `UPDATE songs
   SET title = ?, artist = ?, original_key = ?, content = ?,
       original = COALESCE(?, original), updated_at = ?
   WHERE id = ?`,
);
const deleteStatement = db.prepare("DELETE FROM songs WHERE id = ?");

function likePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function listSongs(query: string): Song[] {
  if (!query) return listStatement.all() as Song[];
  const pattern = likePattern(query);
  return searchStatement.all(pattern, pattern) as Song[];
}

export function getSong(id: number): Song | null {
  return (getStatement.get(id) as Song | undefined) ?? null;
}

export function createSong(input: SongInput): Song {
  const now = new Date().toISOString();
  const result = insertStatement.run(
    input.title,
    input.artist,
    input.original_key,
    input.content,
    input.original ?? input.content,
    now,
    now,
  );
  return getSong(Number(result.lastInsertRowid)) as Song;
}

export function updateSong(id: number, input: SongInput): Song | null {
  const result = updateStatement.run(
    input.title,
    input.artist,
    input.original_key,
    input.content,
    input.original,
    new Date().toISOString(),
    id,
  );
  return result.changes === 0 ? null : getSong(id);
}

export function deleteSong(id: number): boolean {
  return deleteStatement.run(id).changes > 0;
}
