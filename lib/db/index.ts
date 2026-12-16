import { getCloudflareContext } from "@opennextjs/cloudflare";
import { schemaSql } from "./schema";

export type D1DatabaseLike = {
  prepare: (query: string) => {
    bind: (...values: unknown[]) => { run: () => Promise<unknown>; all: () => Promise<{ results?: unknown[] }>; first: () => Promise<unknown> };
    run: () => Promise<unknown>;
    all: () => Promise<{ results?: unknown[] }>;
    first: () => Promise<unknown>;
  };
  exec: (query: string) => Promise<unknown>;
  batch: (statements: unknown[]) => Promise<unknown[]>;
};

export async function getD1(): Promise<D1DatabaseLike | null> {
  try {
    const context = await getCloudflareContext({ async: true });
    const db = (context?.env as { DB?: D1DatabaseLike } | undefined)?.DB;
    return db ?? null;
  } catch {
    return null;
  }
}

export async function ensureSchema(): Promise<{ ok: boolean; applied: boolean }> {
  const db = await getD1();
  if (!db) {
    throw new Error("D1 binding DB is not available in this environment.");
  }

  let existing: unknown = null;
  try {
    existing = await db
      .prepare("select id from schema_migrations where id = ?")
      .bind("0001_initial")
      .first();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/no such table/i.test(message)) {
      throw error;
    }
    existing = null;
  }

  let applied = false;

  if (!existing) {
    const executableSql = schemaSql
      .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .filter((line) => !line.trim().toLowerCase().startsWith("pragma"))
    .join("\n")
    .trim();

    const statements = executableSql
      .split(";")
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await db.prepare(statement).run();
    }
    await db
      .prepare("insert or ignore into schema_migrations (id) values (?)")
      .bind("0001_initial")
      .run();
    applied = true;
  }

  // Migration 0002: allow DOAJ and Sinta in data_sources.kind and register
  // their master rows. SQLite cannot alter a CHECK constraint in place, so
  // the table is rebuilt. The swap must NOT run inside a transaction:
  // PRAGMA foreign_keys is a no-op once a transaction is open, and
  // source_records.provider references data_sources, so dropping the old
  // table with enforcement on would be rejected. Statements therefore run
  // sequentially (autocommit) with enforcement relaxed, followed by an
  // explicit foreign_key_check before the migration is recorded.
  const existing0002 = await db
    .prepare("select id from schema_migrations where id = ?")
    .bind("0002_data_sources_kinds")
    .first();

  if (!existing0002) {
    const registerMasterRows = async () => {
      await db
        .prepare(
          "insert or ignore into data_sources (id, name, kind, status, base_url, docs_url) values ('doaj', 'DOAJ', 'doaj', 'connected', 'https://doaj.org/api/v4', 'https://doaj.org/api/v4/docs')",
        )
        .run();
      await db
        .prepare(
          "insert or ignore into data_sources (id, name, kind, status, base_url, docs_url) values ('sinta', 'Sinta', 'sinta', 'prepared', 'http://apisinta.kemdikbud.go.id', 'https://sinta.kemdikbud.go.id')",
        )
        .run();
      await db
        .prepare(
          "update data_sources set status = 'connected' where id in ('openalex', 'crossref', 'oai-pmh')",
        )
        .run();
    };

    // Fresh databases (current schemaSql) already allow the new kinds.
    const tableRow = (await db
      .prepare(
        "select sql from sqlite_master where type = 'table' and name = 'data_sources'",
      )
      .first()) as { sql?: string } | null;
    const alreadyAllowsNewKinds = Boolean(tableRow?.sql?.includes("'doaj'"));

    if (alreadyAllowsNewKinds) {
      await registerMasterRows();
    } else {
      await db.prepare("pragma foreign_keys = off").run();
      try {
        await db.prepare("drop table if exists data_sources_new").run();
        await db
          .prepare(
            "create table data_sources_new (id text primary key, name text not null, kind text not null check (kind in ('openalex', 'crossref', 'doaj', 'sinta', 'garuda', 'oai-pmh', 'sample', 'other')), status text not null default 'prepared' check (status in ('demo', 'prepared', 'connected')), base_url text, docs_url text, created_at text not null default (datetime('now')))",
          )
          .run();
        await db
          .prepare(
            "insert or ignore into data_sources_new (id, name, kind, status, base_url, docs_url, created_at) select id, name, kind, status, base_url, docs_url, created_at from data_sources",
          )
          .run();
        await db.prepare("drop table if exists data_sources").run();
        await db
          .prepare("alter table data_sources_new rename to data_sources")
          .run();
      } finally {
        await db.prepare("pragma foreign_keys = on").run();
      }

      const violations = await db.prepare("pragma foreign_key_check").all();
      if ((violations.results ?? []).length > 0) {
        throw new Error(
          "Migration 0002 aborted: foreign key violations remain after data_sources rebuild.",
        );
      }

      await registerMasterRows();
    }

    await db
      .prepare("insert or ignore into schema_migrations (id) values (?)")
      .bind("0002_data_sources_kinds")
      .run();
    applied = true;
  }

  // Migration 0003: ingestion audit log + OAI-PMH harvest checkpoints.
  // Pure CREATE TABLE IF NOT EXISTS — no rebuild, safe on populated DBs.
  const existing0003 = await db
    .prepare("select id from schema_migrations where id = ?")
    .bind("0003_ingestion_reliability")
    .first();

  if (!existing0003) {
    await db
      .prepare(
        "create table if not exists ingestion_runs (id integer primary key autoincrement, provider text not null, query text not null default '', fetched integer not null default 0, inserted integer not null default 0, updated integer not null default 0, skipped integer not null default 0, failures text not null default '[]', created_at text not null default (datetime('now')))",
      )
      .run();
    await db
      .prepare(
        "create table if not exists harvest_checkpoints (endpoint text primary key, resumption_token text, records_seen integer not null default 0, updated_at text not null default (datetime('now')))",
      )
      .run();
    await db
      .prepare("insert or ignore into schema_migrations (id) values (?)")
      .bind("0003_ingestion_reliability")
      .run();
    applied = true;
  }

  return { ok: true, applied };
}
