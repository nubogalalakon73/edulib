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
  // the table is rebuilt (foreign keys are relaxed during the swap).
  const existing0002 = await db
    .prepare("select id from schema_migrations where id = ?")
    .bind("0002_data_sources_kinds")
    .first();

  if (!existing0002) {
    const migration0002 = [
      "create table if not exists data_sources_new (id text primary key, name text not null, kind text not null check (kind in ('openalex', 'crossref', 'doaj', 'sinta', 'garuda', 'oai-pmh', 'sample', 'other')), status text not null default 'prepared' check (status in ('demo', 'prepared', 'connected')), base_url text, docs_url text, created_at text not null default (datetime('now')))",
      "insert or ignore into data_sources_new (id, name, kind, status, base_url, docs_url, created_at) select id, name, kind, status, base_url, docs_url, created_at from data_sources",
      "drop table if exists data_sources",
      "alter table data_sources_new rename to data_sources",
      "insert or ignore into data_sources (id, name, kind, status, base_url, docs_url) values ('doaj', 'DOAJ', 'doaj', 'connected', 'https://doaj.org/api/v4', 'https://doaj.org/api/v4/docs')",
      "insert or ignore into data_sources (id, name, kind, status, base_url, docs_url) values ('sinta', 'Sinta', 'sinta', 'prepared', 'http://apisinta.kemdikbud.go.id', 'https://sinta.kemdikbud.go.id')",
      "update data_sources set status = 'connected' where id in ('openalex', 'crossref', 'oai-pmh')",
    ];

    // Run the rebuild as one D1 batch: a single transaction/session, so the
    // foreign_keys pragma applies to the table swap and a failure rolls the
    // whole migration back instead of leaving a half-renamed table.
    await db.batch([
      db.prepare("pragma foreign_keys = off"),
      ...migration0002.map((statement) => db.prepare(statement)),
      db.prepare("pragma foreign_keys = on"),
    ]);
    await db
      .prepare("insert or ignore into schema_migrations (id) values (?)")
      .bind("0002_data_sources_kinds")
      .run();
    applied = true;
  }

  return { ok: true, applied };
}
