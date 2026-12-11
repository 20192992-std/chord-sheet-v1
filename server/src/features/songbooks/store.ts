/** Songbook persistence: books, ordered entries, and per-entry settings. */
import type {
  SongbookDetail,
  SongbookEntry,
  SongbookSummary,
} from "../../../../shared/types";
import type { PoolClient } from "pg";
import { db } from "../../infrastructure/database/db";

interface SummaryRow {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
  song_count: number;
  owner_id: number | null;
  owner_name: string | null;
}

interface EntryRow {
  entryId: number;
  position: number;
  transpose: number;
  use_flats: boolean;
  songId: number;
  title: string;
  artist: string | null;
  original_key: string | null;
  content: string;
  original: string | null;
  song_created_at: string;
  song_updated_at: string;
}

const SUMMARY_COLUMNS = `b.id, b.name, b.created_at, b.updated_at, b.owner_id,
  u.full_name AS owner_name, COUNT(e.id) AS song_count`;
const ENTRY_COLUMNS = `e.id AS "entryId", e.position, e.transpose, e.use_flats,
  s.id AS "songId", s.title, s.artist, s.original_key, s.content, s.original,
  s.created_at AS song_created_at, s.updated_at AS song_updated_at`;

function toSummary(row: SummaryRow): SongbookSummary {
  return {
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    updated_at: row.updated_at,
    song_count: Number(row.song_count),
    owner_id: row.owner_id,
    owner_name: row.owner_name,
  };
}

function toEntry(row: EntryRow): SongbookEntry {
  return {
    entryId: row.entryId,
    position: row.position,
    transpose: row.transpose,
    use_flats: row.use_flats,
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

export async function listSongbooks(ownerId: number): Promise<SongbookSummary[]> {
  const result = await db.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS} FROM songbooks b LEFT JOIN users u ON u.id = b.owner_id
     LEFT JOIN songbook_songs e ON e.songbook_id = b.id
     WHERE b.owner_id = $1
     GROUP BY b.id, b.name, b.created_at, b.updated_at, b.owner_id, u.full_name
     ORDER BY b.updated_at DESC, b.id DESC`,
    [ownerId],
  );
  return result.rows.map(toSummary);
}

export async function getSongbook(id: number): Promise<SongbookSummary | null> {
  const result = await db.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS} FROM songbooks b LEFT JOIN users u ON u.id = b.owner_id
     LEFT JOIN songbook_songs e ON e.songbook_id = b.id
     WHERE b.id = $1
     GROUP BY b.id, b.name, b.created_at, b.updated_at, b.owner_id, u.full_name`,
    [id],
  );
  return result.rows[0] ? toSummary(result.rows[0]) : null;
}

export async function getSongbookDetail(id: number): Promise<SongbookDetail | null> {
  const bookResult = await db.query<{
    id: number;
    name: string;
    created_at: string;
    updated_at: string;
    owner_id: number | null;
    owner_name: string | null;
  }>(
    `SELECT b.id, b.name, b.created_at, b.updated_at, b.owner_id,
            u.full_name AS owner_name
     FROM songbooks b LEFT JOIN users u ON u.id = b.owner_id
     WHERE b.id = $1`,
    [id],
  );
  const book = bookResult.rows[0];
  if (!book) return null;

  const entries = await db.query<EntryRow>(
    `SELECT ${ENTRY_COLUMNS}
     FROM songbook_songs e JOIN songs s ON s.id = e.song_id
     WHERE e.songbook_id = $1
     ORDER BY e.position ASC, e.id ASC`,
    [id],
  );
  return { ...book, songs: entries.rows.map(toEntry) };
}

export async function createSongbook(
  name: string,
  ownerId: number | null = null,
): Promise<SongbookSummary> {
  const now = new Date().toISOString();
  const result = await db.query<{ id: number }>(
    `INSERT INTO songbooks (name, created_at, updated_at, owner_id)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [name, now, now, ownerId],
  );
  return (await getSongbook(result.rows[0].id)) as SongbookSummary;
}

export async function renameSongbook(
  id: number,
  name: string,
): Promise<SongbookSummary | null> {
  const result = await db.query(
    "UPDATE songbooks SET name = $1, updated_at = $2 WHERE id = $3",
    [name, new Date().toISOString(), id],
  );
  return result.rowCount === 0 ? null : getSongbook(id);
}

export async function deleteSongbook(id: number): Promise<boolean> {
  const result = await db.query("DELETE FROM songbooks WHERE id = $1", [id]);
  return result.rowCount !== 0;
}

async function copyName(name: string, client: PoolClient): Promise<string> {
  let candidate = `${name} copy`;
  let suffix = 2;
  while (
    (await client.query("SELECT 1 FROM songbooks WHERE name = $1", [candidate])).rowCount
  ) {
    candidate = `${name} copy ${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function duplicateSongbook(
  id: number,
  ownerId: number | null = null,
): Promise<SongbookDetail | null> {
  const copyId = await db.transaction(async (client) => {
    const source = await client.query<{ name: string }>(
      "SELECT name FROM songbooks WHERE id = $1",
      [id],
    );
    if (!source.rows[0]) return null;

    const now = new Date().toISOString();
    const inserted = await client.query<{ id: number }>(
      `INSERT INTO songbooks (name, created_at, updated_at, owner_id)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [await copyName(source.rows[0].name, client), now, now, ownerId],
    );
    const newId = inserted.rows[0].id;
    const entries = await client.query<EntryRow>(
      `SELECT ${ENTRY_COLUMNS}
       FROM songbook_songs e JOIN songs s ON s.id = e.song_id
       WHERE e.songbook_id = $1
       ORDER BY e.position ASC, e.id ASC`,
      [id],
    );
    for (const entry of entries.rows) {
      await client.query(
        `INSERT INTO songbook_songs
           (songbook_id, song_id, position, transpose, use_flats)
         VALUES ($1, $2, $3, $4, $5)`,
        [newId, entry.songId, entry.position, entry.transpose, entry.use_flats],
      );
    }
    return newId;
  });
  return copyId === null ? null : getSongbookDetail(copyId);
}

export async function addSongToSongbook(
  bookId: number,
  songId: number,
  transpose = 0,
  useFlats = false,
): Promise<SongbookEntry | null> {
  return db.transaction(async (client) => {
    const book = await client.query("SELECT id FROM songbooks WHERE id = $1", [bookId]);
    if (book.rowCount === 0) return null;

    const maxPosition = await client.query<{ max: number | null }>(
      "SELECT MAX(position) AS max FROM songbook_songs WHERE songbook_id = $1",
      [bookId],
    );
    const position = (maxPosition.rows[0].max ?? -1) + 1;
    const inserted = await client.query<{ id: number }>(
      `INSERT INTO songbook_songs
         (songbook_id, song_id, position, transpose, use_flats)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [bookId, songId, position, transpose, useFlats],
    );
    await client.query(
      "UPDATE songbooks SET updated_at = $1 WHERE id = $2",
      [new Date().toISOString(), bookId],
    );
    const entry = await client.query<EntryRow>(
      `SELECT ${ENTRY_COLUMNS}
       FROM songbook_songs e JOIN songs s ON s.id = e.song_id
       WHERE e.id = $1 AND e.songbook_id = $2`,
      [inserted.rows[0].id, bookId],
    );
    return entry.rows[0] ? toEntry(entry.rows[0]) : null;
  });
}

export async function reorderSongbook(bookId: number, ids: number[]): Promise<boolean> {
  return db.transaction(async (client) => {
    const book = await client.query("SELECT id FROM songbooks WHERE id = $1", [bookId]);
    if (book.rowCount === 0) return false;

    const existingRows = await client.query<{ id: number }>(
      "SELECT id FROM songbook_songs WHERE songbook_id = $1 ORDER BY position ASC, id ASC",
      [bookId],
    );
    const existing = existingRows.rows.map((row) => row.id);
    const existingSet = new Set(existing);
    if (
      existing.length !== ids.length ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !existingSet.has(id))
    ) {
      return false;
    }

    for (let index = 0; index < ids.length; index += 1) {
      await client.query(
        "UPDATE songbook_songs SET position = $1 WHERE id = $2 AND songbook_id = $3",
        [-(index + 1), ids[index], bookId],
      );
    }
    for (let index = 0; index < ids.length; index += 1) {
      await client.query(
        "UPDATE songbook_songs SET position = $1 WHERE id = $2 AND songbook_id = $3",
        [index, ids[index], bookId],
      );
    }
    await client.query(
      "UPDATE songbooks SET updated_at = $1 WHERE id = $2",
      [new Date().toISOString(), bookId],
    );
    return true;
  });
}

export async function updateSongbookEntry(
  bookId: number,
  entryId: number,
  patch: { transpose?: number; use_flats?: boolean },
): Promise<SongbookEntry | null> {
  return db.transaction(async (client) => {
    const currentResult = await client.query<EntryRow>(
      `SELECT ${ENTRY_COLUMNS}
       FROM songbook_songs e JOIN songs s ON s.id = e.song_id
       WHERE e.id = $1 AND e.songbook_id = $2`,
      [entryId, bookId],
    );
    const current = currentResult.rows[0];
    if (!current) return null;

    await client.query(
      `UPDATE songbook_songs SET transpose = $1, use_flats = $2
       WHERE id = $3 AND songbook_id = $4`,
      [
        patch.transpose ?? current.transpose,
        patch.use_flats ?? current.use_flats,
        entryId,
        bookId,
      ],
    );
    await client.query(
      "UPDATE songbooks SET updated_at = $1 WHERE id = $2",
      [new Date().toISOString(), bookId],
    );
    const updated = await client.query<EntryRow>(
      `SELECT ${ENTRY_COLUMNS}
       FROM songbook_songs e JOIN songs s ON s.id = e.song_id
       WHERE e.id = $1 AND e.songbook_id = $2`,
      [entryId, bookId],
    );
    return updated.rows[0] ? toEntry(updated.rows[0]) : null;
  });
}

export async function removeSongbookEntry(
  bookId: number,
  entryId: number,
): Promise<boolean> {
  return db.transaction(async (client) => {
    const result = await client.query(
      "DELETE FROM songbook_songs WHERE id = $1 AND songbook_id = $2",
      [entryId, bookId],
    );
    if (result.rowCount !== 0) {
      await client.query(
        "UPDATE songbooks SET updated_at = $1 WHERE id = $2",
        [new Date().toISOString(), bookId],
      );
    }
    return result.rowCount !== 0;
  });
}

/** Songbook ids that already contain a song. */
export async function listSongbookIdsForSong(
  songId: number,
  ownerId: number,
): Promise<number[]> {
  const result = await db.query<{ songbook_id: number }>(
    `SELECT DISTINCT e.songbook_id FROM songbook_songs e
     JOIN songbooks b ON b.id = e.songbook_id
     WHERE e.song_id = $1 AND b.owner_id = $2 ORDER BY e.songbook_id ASC`,
    [songId, ownerId],
  );
  return result.rows.map((row) => row.songbook_id);
}
