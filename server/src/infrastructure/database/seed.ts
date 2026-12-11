/**
 * Seeds an empty database with one short, original demo song plus the bundled
 * public-domain hymn set.
 */
import { seedHymns } from "../../features/seeding/hymns";
import { db } from "./db";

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

export async function seedIfEmpty(): Promise<void> {
  const result = await db.query<{ count: string }>("SELECT COUNT(*) AS count FROM songs");
  if (Number(result.rows[0].count) > 0) return;

  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO songs (title, artist, original_key, content, original, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [SAMPLE_TITLE, SAMPLE_ARTIST, SAMPLE_KEY, SAMPLE_CONTENT, SAMPLE_CONTENT, now, now],
  );

  await seedHymns();
}
