import { Pool, type PoolClient } from "pg";
import { schemaSql } from "./schema";

/**
 * Single database for the whole application: PostgreSQL (Supabase).
 *
 * The data layer intentionally keeps a small prepared-statement surface
 * (prepare -> bind -> run/all/first) so repositories, providers, and
 * ingestion share one query style. The adapter translates the few
 * SQLite-isms that remain in older SQL (positional `?` placeholders,
 * INSERT OR IGNORE, datetime('now')) into PostgreSQL equivalents.
 */

export interface PreparedStatement {
  bind: (...values: unknown[]) => BoundStatement;
  run: () => Promise<unknown>;
  all: () => Promise<{ results?: unknown[] }>;
  first: () => Promise<unknown>;
}

export interface BoundStatement {
  run: () => Promise<unknown>;
  all: () => Promise<{ results?: unknown[] }>;
  first: () => Promise<unknown>;
}

export interface DbClient {
  prepare: (query: string) => PreparedStatement;
  exec: (query: string) => Promise<unknown>;
  batch: (statements: unknown[]) => Promise<unknown[]>;
}

const globalForDb = globalThis as typeof globalThis & {
  __edulibPgPool?: Pool;
};

function databaseUrl(): string | null {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    null
  );
}

function sslFor(url: string) {
  const ca = process.env.DATABASE_SSL_CA?.trim();
  if (ca) {
    return { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true };
  }
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return undefined;
    }
  } catch {
    // Fall through to TLS for unparseable URLs.
  }
  // Managed Postgres (Supabase) terminates TLS with its own CA chain;
  // encryption stays on, certificate pinning is available via DATABASE_SSL_CA.
  return { rejectUnauthorized: false };
}

function getPool(): Pool | null {
  const url = databaseUrl();
  if (!url) return null;
  if (!globalForDb.__edulibPgPool) {
    const pool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 5_000,
      ssl: sslFor(url),
    });
    pool.on("error", (error) => {
      console.error("[db] idle client error:", error.message);
    });
    globalForDb.__edulibPgPool = pool;
  }
  return globalForDb.__edulibPgPool;
}

interface TranslatedStatement {
  text: string;
  pragma: boolean;
}

function translate(rawSql: string): TranslatedStatement {
  let text = rawSql.trim();
  if (/^pragma\b/i.test(text)) {
    return { text, pragma: true };
  }

  let appendConflictNothing = false;
  if (/insert\s+or\s+ignore\s+into/i.test(text)) {
    text = text.replace(/insert\s+or\s+ignore\s+into/i, "INSERT INTO");
    if (!/on\s+conflict/i.test(text)) {
      appendConflictNothing = true;
    }
  }

  text = text.replace(/datetime\('now'\)/gi, "cast(now() as text)");

  let index = 0;
  text = text.replace(/\?/g, () => `$${++index}`);

  if (appendConflictNothing) {
    text = text.replace(/;?\s*$/, " ON CONFLICT DO NOTHING");
  }
  return { text, pragma: false };
}

interface InternalPrepared extends PreparedStatement {
  __translated: TranslatedStatement;
  __values: unknown[];
}

function createPrepare(pool: Pool) {
  return (rawSql: string): PreparedStatement => {
    const translated = translate(rawSql);

    const makeBound = (values: unknown[]): BoundStatement & { __translated: TranslatedStatement; __values: unknown[] } => ({
      __translated: translated,
      __values: values,
      async run() {
        if (translated.pragma) return { changes: 0 };
        return pool.query(translated.text, values);
      },
      async all() {
        if (translated.pragma) return { results: [] };
        const result = await pool.query(translated.text, values);
        return { results: result.rows };
      },
      async first() {
        if (translated.pragma) return null;
        const result = await pool.query(translated.text, values);
        return result.rows[0] ?? null;
      },
    });

    const bound = makeBound([]);
    const prepared: InternalPrepared = {
      __translated: translated,
      __values: [],
      bind: (...values: unknown[]) => makeBound(values),
      run: bound.run,
      all: bound.all,
      first: bound.first,
    };
    return prepared;
  };
}

/**
 * Returns the shared database client, or null when DATABASE_URL is not set
 * (callers then fall back to the bundled dataset explicitly).
 */
export async function getDb(): Promise<DbClient | null> {
  const pool = getPool();
  if (!pool) return null;

  const prepare = createPrepare(pool);

  const client: DbClient = {
    prepare,
    async exec(query: string) {
      return pool.query(query);
    },
    async batch(statements: unknown[]) {
      const pgClient: PoolClient = await pool.connect();
      try {
        await pgClient.query("BEGIN");
        const results: unknown[] = [];
        for (const statement of statements as InternalPrepared[]) {
          if (statement.__translated.pragma) {
            results.push({ changes: 0 });
            continue;
          }
          results.push(
            await pgClient.query(statement.__translated.text, statement.__values),
          );
        }
        await pgClient.query("COMMIT");
        return results;
      } catch (error) {
        await pgClient.query("ROLLBACK");
        throw error;
      } finally {
        pgClient.release();
      }
    },
  };

  return client;
}

/**
 * Applies the PostgreSQL schema (idempotent) and records migration ids.
 * The schema already includes the effects of the historical 0002/0003
 * migrations, so they are simply marked as applied.
 */
export async function ensureSchema(): Promise<{ ok: boolean; applied: boolean }> {
  const db = await getDb();
  if (!db) {
    throw new Error("DATABASE_URL is not available in this environment.");
  }

  const statements = schemaSql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);

  let applied = false;
  const existing = (await db
    .prepare("select id from schema_migrations where id = ?")
    .bind("0001_initial")
    .first()
    .catch(() => null)) as { id?: string } | null;

  if (!existing) {
    for (const statement of statements) {
      await db.prepare(statement).run();
    }
    applied = true;
  }

  for (const id of ["0001_initial", "0002_data_sources_kinds", "0003_ingestion_reliability"]) {
    await db
      .prepare("insert or ignore into schema_migrations (id) values (?)")
      .bind(id)
      .run();
  }

  return { ok: true, applied };
}
