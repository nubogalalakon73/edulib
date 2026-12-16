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

  if (existing) {
    return { ok: true, applied: false };
  }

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

  return { ok: true, applied: true };
}
