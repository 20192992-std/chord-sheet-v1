import "./env";
import { createApp } from "./app/app";
import { closeDatabase, initializeDatabase } from "./infrastructure/database/db";

const port = Number(process.env.PORT) || 3001;
const app = createApp();

async function start(): Promise<void> {
  await initializeDatabase();
  app.listen(port, () => {
    console.log(`Chord Sheet API listening on http://localhost:${port}`);
  });
}

start().catch(async (error: unknown) => {
  console.error("Could not start the server.", error);
  await closeDatabase();
  process.exitCode = 1;
});
