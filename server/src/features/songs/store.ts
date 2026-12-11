/** All SQL for songs lives here. */
import type { Song, SongInput } from "../../../../shared/types";
import { db } from "../../infrastructure/database/db";

const COLUMNS =
  `s.id, s.title, s.artist, s.original_key, s.content, s.original,
   s.created_at, s.updated_at, s.owner_id,
   u.full_name AS owner_name`;

function likePattern(query: string): string {
  return `%${query.replace(/[!%_]/g, (char) => `!${char}`)}%`;
}

export async function listSongs(query: string): Promise<Song[]> {
  const result = query
    ? await db.query<Song>(
        `SELECT ${COLUMNS} FROM songs s LEFT JOIN users u ON u.id = s.owner_id
         WHERE LOWER(s.title) LIKE LOWER($1) ESCAPE '!'
           OR LOWER(s.artist) LIKE LOWER($2) ESCAPE '!'
         ORDER BY s.updated_at DESC, s.id DESC`,
        [likePattern(query), likePattern(query)],
      )
    : await db.query<Song>(
        `SELECT ${COLUMNS} FROM songs s LEFT JOIN users u ON u.id = s.owner_id
         ORDER BY s.updated_at DESC, s.id DESC`,
      );
  return result.rows;
}

export async function getSong(id: number): Promise<Song | null> {
  const result = await db.query<Song>(
    `SELECT ${COLUMNS} FROM songs s LEFT JOIN users u ON u.id = s.owner_id
     WHERE s.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createSong(
  input: SongInput,
  ownerId: number | null = null,
): Promise<Song> {
  const now = new Date().toISOString();
  const result = await db.query<{ id: number }>(
    `INSERT INTO songs
       (title, artist, original_key, content, original, created_at, updated_at, owner_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      input.title,
      input.artist,
      input.original_key,
      input.content,
      input.original ?? input.content,
      now,
      now,
      ownerId,
    ],
  );
  return (await getSong(result.rows[0].id)) as Song;
}

export async function updateSong(id: number, input: SongInput): Promise<Song | null> {
  const result = await db.query(
    `UPDATE songs
     SET title = $1, artist = $2, original_key = $3, content = $4,
         original = COALESCE($5, original), updated_at = $6
     WHERE id = $7`,
    [
      input.title,
      input.artist,
      input.original_key,
      input.content,
      input.original,
      new Date().toISOString(),
      id,
    ],
  );
  return result.rowCount === 0 ? null : getSong(id);
}

export async function deleteSong(id: number): Promise<boolean> {
  const result = await db.query("DELETE FROM songs WHERE id = $1", [id]);
  return result.rowCount !== 0;
}
