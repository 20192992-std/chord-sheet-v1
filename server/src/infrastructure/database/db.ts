import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  Pool,
  type PoolClient,
  type QueryResult,
  type QueryResultRow,
} from "pg";
import "../../env";

type SqlParameter = string | number | boolean | null | Date;
type SqlParameters = SqlParameter[];

interface Migration {
  version: string;
  fileName: string;
}

interface UserRow {
  id: number;
  password_hash: string;
}

const migrations: Migration[] = [
  { version: "0001_initial", fileName: "0001_initial.sql" },
];

let runtimePool: Pool | undefined;
let migrationPool: Pool | undefined;
let migrationsComplete = false;

function getRuntimePool(): Pool {
  if (!runtimePool) throw new Error("Database has not been initialized.");
  return runtimePool;
}

async function ensurePools(): Promise<void> {
  if (runtimePool) return;

  if (process.env.NODE_ENV === "test") {
    const { newDb } = await import("pg-mem");
    const memoryDb = newDb({ autoCreateForeignKeyIndices: true });
    const { Pool: MemoryPool } = memoryDb.adapters.createPg();
    runtimePool = new MemoryPool();
    migrationPool = runtimePool;
    return;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be set to connect to Neon Postgres.");
  }

  runtimePool = new Pool({ connectionString, max: 10 });
  migrationPool = new Pool({
    connectionString: process.env.DATABASE_URL_UNPOOLED || connectionString,
    max: 1,
  });
}

async function runMigrations(): Promise<void> {
  if (migrationsComplete) return;
  const pool = migrationPool;
  if (!pool) throw new Error("Database migration connection is unavailable.");

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      )
    `);

    for (const migration of migrations) {
      await client.query("BEGIN");
      try {
        const applied = await client.query(
          "SELECT version FROM schema_migrations WHERE version = $1",
          [migration.version],
        );
        if (applied.rowCount === 0) {
          const sql = fs.readFileSync(
            path.join(__dirname, "migrations", migration.fileName),
            "utf8",
          );
          await client.query(sql);
          await client.query(
            "INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2)",
            [migration.version, new Date().toISOString()],
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    client.release();
  }
  migrationsComplete = true;
}

async function configureAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) return;

  const existing = await db.query<UserRow>(
    "SELECT id, password_hash FROM users WHERE email = $1",
    [email],
  );
  const fullName = process.env.ADMIN_FULL_NAME?.trim() || "Admin";

  if (existing.rows[0]) {
    await db.query(
      "UPDATE users SET role = 'admin', full_name = $1 WHERE id = $2",
      [fullName, existing.rows[0].id],
    );
    return;
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = `scrypt$${salt}$${crypto.scryptSync(password, salt, 64).toString("hex")}`;
  await db.query(
    `INSERT INTO users (full_name, email, password_hash, created_at, role)
     VALUES ($1, $2, $3, $4, 'admin')`,
    [fullName, email, passwordHash, new Date().toISOString()],
  );
}

export async function initializeDatabase(options: {
  seed?: boolean;
  configureAdmin?: boolean;
} = {}): Promise<void> {
  await ensurePools();
  await runMigrations();

  if (options.configureAdmin ?? process.env.NODE_ENV !== "test") {
    await configureAdmin();
  }
  if (options.seed ?? process.env.NODE_ENV !== "test") {
    const { seedIfEmpty } = await import("./seed");
    await seedIfEmpty();
  }
}

export async function closeDatabase(): Promise<void> {
  const pools = new Set([runtimePool, migrationPool]);
  runtimePool = undefined;
  migrationPool = undefined;
  migrationsComplete = false;
  await Promise.all([...pools].filter((pool) => pool !== undefined).map((pool) => pool.end()));
}

export const db = {
  query<Row extends QueryResultRow = QueryResultRow>(
    text: string,
    values: SqlParameters = [],
  ): Promise<QueryResult<Row>> {
    return getRuntimePool().query<Row>(text, values);
  },

  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getRuntimePool().connect();
    try {
      await client.query("BEGIN");
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
};
