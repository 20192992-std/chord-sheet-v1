CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE songs (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT,
  original_key TEXT,
  content TEXT NOT NULL,
  original TEXT,
  created_at TEXT,
  updated_at TEXT,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_songs_title ON songs(title);

CREATE TABLE songbooks (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT,
  updated_at TEXT,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE songbook_songs (
  id SERIAL PRIMARY KEY,
  songbook_id INTEGER NOT NULL REFERENCES songbooks(id) ON DELETE CASCADE,
  song_id INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  transpose INTEGER NOT NULL DEFAULT 0,
  use_flats BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX idx_songbook_songs_position
  ON songbook_songs(songbook_id, position);
CREATE INDEX idx_songbook_songs_song ON songbook_songs(song_id);
