/** Opens (and creates on first run) the SQLite database and schema. */
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { seedIfEmpty } from "./seed";

const configuredPath = process.env.CHORD_SHEET_DB;
const inMemoryTest = process.env.NODE_ENV === "test" && !configuredPath;

export let databasePath: string;
if (configuredPath) {
  databasePath = configuredPath;
} else if (inMemoryTest) {
  databasePath = ":memory:";
} else {
  const dataDir = path.join(__dirname, "..", "data");
  fs.mkdirSync(dataDir, { recursive: true });
  databasePath = path.join(dataDir, "songs.db");
}

export const db = new Database(databasePath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS songs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    artist TEXT,
    original_key TEXT,
    content TEXT NOT NULL,
    created_at TEXT,
    updated_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_songs_title ON songs(title);

  CREATE TABLE IF NOT EXISTS songbooks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS songbook_songs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    songbook_id INTEGER NOT NULL REFERENCES songbooks(id) ON DELETE CASCADE,
    song_id INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    transpose INTEGER NOT NULL DEFAULT 0,
    use_flats INTEGER NOT NULL DEFAULT 0
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_songbook_songs_position
    ON songbook_songs(songbook_id, position);
  CREATE INDEX IF NOT EXISTS idx_songbook_songs_song
    ON songbook_songs(song_id);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const songColumns = db.prepare("PRAGMA table_info(songs)").all() as { name: string }[];
if (!songColumns.some((column) => column.name === "original")) {
  db.exec("ALTER TABLE songs ADD COLUMN original TEXT");
}

seedIfEmpty(db);
