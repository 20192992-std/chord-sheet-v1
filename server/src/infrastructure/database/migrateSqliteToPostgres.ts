import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { closeDatabase, db, initializeDatabase } from "./db";

type SqliteRow = Record<string, string | number | null>;

const sourcePath = process.env.CHORD_SHEET_SQLITE_PATH
  || path.join(__dirname, "..", "..", "..", "data", "songs.db");
const tableNames = ["users", "sessions", "songs", "songbooks", "songbook_songs"] as const;

function readTable(sqlite: Database.Database, table: string): SqliteRow[] {
  return sqlite.prepare(`SELECT * FROM "${table}"`).all() as SqliteRow[];
}

function hasColumn(sqlite: Database.Database, table: string, name: string): boolean {
  const columns = sqlite.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[];
  return columns.some((column) => column.name === name);
}

async function migrate(): Promise<void> {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`SQLite database not found at ${sourcePath}.`);
  }

  const sqlite = new Database(sourcePath, { readonly: true, fileMustExist: true });
  try {
    const source = Object.fromEntries(
      tableNames.map((table) => [table, readTable(sqlite, table)]),
    ) as Record<(typeof tableNames)[number], SqliteRow[]>;

    await initializeDatabase({ seed: false, configureAdmin: false });
    const accountCounts = await db.transaction(async (client) => {
      const existingUsers = await client.query<{ id: number; email: string }>(
        "SELECT id, email FROM users",
      );
      const userIds = new Map<number, number>();
      const existingUserIds = new Map(
        existingUsers.rows.map((user) => [user.email.toLowerCase(), user.id]),
      );
      let existingAccountCount = 0;
      let importedAccountCount = 0;

      for (const user of source.users) {
        const sourceId = Number(user.id);
        const email = String(user.email).trim().toLowerCase();
        const existingId = existingUserIds.get(email);
        if (existingId !== undefined) {
          userIds.set(sourceId, existingId);
          existingAccountCount += 1;
          continue;
        }

        const inserted = await client.query<{ id: number }>(
          `INSERT INTO users (full_name, email, password_hash, role, created_at)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [
            user.full_name,
            email,
            user.password_hash,
            hasColumn(sqlite, "users", "role") ? user.role ?? "user" : "user",
            user.created_at ?? new Date().toISOString(),
          ],
        );
        userIds.set(sourceId, inserted.rows[0].id);
        importedAccountCount += 1;
      }

      for (const session of source.sessions) {
        const userId = userIds.get(Number(session.user_id));
        if (userId === undefined) {
          throw new Error("SQLite session references an account that was not migrated.");
        }
        await client.query(
          `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
           VALUES ($1, $2, $3, $4) ON CONFLICT (token_hash) DO NOTHING`,
          [session.token_hash, userId, session.expires_at, session.created_at],
        );
      }

      const songIds = new Map<number, number>();
      for (const song of source.songs) {
        const ownerId = song.owner_id == null ? null : userIds.get(Number(song.owner_id));
        if (song.owner_id != null && ownerId === undefined) {
          throw new Error("SQLite song references an account that was not migrated.");
        }
        const inserted = await client.query<{ id: number }>(
          `INSERT INTO songs
             (title, artist, original_key, content, original, created_at, updated_at, owner_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [
            song.title,
            song.artist,
            song.original_key,
            song.content,
            hasColumn(sqlite, "songs", "original") ? song.original ?? song.content : song.content,
            song.created_at,
            song.updated_at,
            hasColumn(sqlite, "songs", "owner_id") ? ownerId ?? null : null,
          ],
        );
        songIds.set(Number(song.id), inserted.rows[0].id);
      }

      const songbookIds = new Map<number, number>();
      for (const book of source.songbooks) {
        const ownerId = book.owner_id == null ? null : userIds.get(Number(book.owner_id));
        if (book.owner_id != null && ownerId === undefined) {
          throw new Error("SQLite songbook references an account that was not migrated.");
        }
        const inserted = await client.query<{ id: number }>(
          `INSERT INTO songbooks (name, created_at, updated_at, owner_id)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [
            book.name,
            book.created_at,
            book.updated_at,
            hasColumn(sqlite, "songbooks", "owner_id") ? ownerId ?? null : null,
          ],
        );
        songbookIds.set(Number(book.id), inserted.rows[0].id);
      }

      for (const entry of source.songbook_songs) {
        const songbookId = songbookIds.get(Number(entry.songbook_id));
        const songId = songIds.get(Number(entry.song_id));
        if (songbookId === undefined || songId === undefined) {
          throw new Error("SQLite songbook entry references a record that was not migrated.");
        }
        await client.query(
          `INSERT INTO songbook_songs
             (songbook_id, song_id, position, transpose, use_flats)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            songbookId,
            songId,
            entry.position,
            entry.transpose,
            Boolean(entry.use_flats),
          ],
        );
      }
      return { existingAccountCount, importedAccountCount };
    });

    console.log("Matched existing SQLite accounts by email:", accountCounts.existingAccountCount);
    console.log("Added new SQLite accounts:", accountCounts.importedAccountCount);
    console.log("Migrated SQLite rows to Neon Postgres:", {
      users: source.users.length,
      sessions: source.sessions.length,
      songs: source.songs.length,
      songbooks: source.songbooks.length,
      songbookSongs: source.songbook_songs.length,
    });
  } finally {
    sqlite.close();
  }
}

migrate()
  .catch((error: unknown) => {
    console.error("SQLite to Neon migration failed.", error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
