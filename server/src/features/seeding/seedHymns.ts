/** Adds the bundled public-domain hymns to the current database. */
import { closeDatabase, initializeDatabase } from "../../infrastructure/database/db";
import { HYMNS, seedHymns } from "./hymns";

async function main(): Promise<void> {
  await initializeDatabase({ seed: false });
  const added = await seedHymns();

  if (added > 0) {
    console.log(`Added ${added} of ${HYMNS.length} hymns to Neon Postgres.`);
  } else {
    console.log(`All ${HYMNS.length} hymns are already in Neon Postgres.`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(closeDatabase);
