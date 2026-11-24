/**
 * Seeds the database with one short, original demo song.
 * No copyrighted lyrics live in this project - the demo text was written for it.
 */
import type Database from "better-sqlite3";

const SAMPLE_TITLE = "Paper Lanterns";
const SAMPLE_ARTIST = "Chord Sheet Demo";
const SAMPLE_KEY = "G";

const SAMPLE_CONTENT = `[Verse 1]
[G]Paper lanterns [C]on the [G]water
[D]Drifting past the [G]pier
[Em]Every little [C]light remembers
[D]Everyone who [G]stood right here

[Chorus]
[C]Hold the [G]morning [D]lightly
[C]Let the [G]river [D]run
[C]We are [G]lanterns [Em]burning
[D]One by one

[Verse 2]
[G]Fold the night in[C]to a [G]letter
[D]Seal it with a [G]thread
[Em]When the morning [C]finds us older
[D]We will read what [G]we have said

[Chorus]
[C]Hold the [G]morning [D]lightly
[C]Let the [G]river [D]run
[C]We are [G]lanterns [Em]burning
[D]One by one

[Bridge]
[Em]Nothing gold is [C]ever hurried
[G]Nothing true is [D]lost
[Em]Every lantern [C]on the water
[D]Pays for what it [G]cost`;

export function seedIfEmpty(db: Database.Database): void {
  const row = db.prepare("SELECT COUNT(*) AS count FROM songs").get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO songs (title, artist, original_key, content, original, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(SAMPLE_TITLE, SAMPLE_ARTIST, SAMPLE_KEY, SAMPLE_CONTENT, SAMPLE_CONTENT, now, now);
}
