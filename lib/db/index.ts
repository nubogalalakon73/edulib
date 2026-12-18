import { db, isDatabaseConfigured } from "@/db";
import { sql, type SQL } from "drizzle-orm";
import { schemaSql } from "./schema";

export interface BoundStatement {
  run: () => Promise<unknown>;
  all: () => Promise<{ results?: unknown[] }>;
  first: () => Promise<unknown>;
}
export interface PreparedStatement extends BoundStatement {
  bind: (...values: unknown[]) => BoundStatement;
}
export interface DbClient {
  prepare: (query: string) => PreparedStatement;
  exec: (query: string) => Promise<unknown>;
  batch: (statements: unknown[]) => Promise<unknown[]>;
}

type Prepared = BoundStatement & { __query: SQL };

/** Retained query surface for existing modules; execution is exclusively Drizzle.
 * Replaces unquoted `?` placeholders with parameterized SQL (never interpolates
 * user input into raw SQL). Legacy INSERT OR IGNORE is normalized at this boundary.
 */
function querySql(raw: string, values: unknown[]): SQL {
  if (/^\s*pragma\b/i.test(raw)) throw new Error("SQLite PRAGMA is not supported.");
  let text = raw.trim();
  const ignore = /insert\s+or\s+ignore\s+into/i.test(text);
  text = text.replace(/insert\s+or\s+ignore\s+into/gi, "INSERT INTO");
  text = text.replace(/datetime\('now'\)/gi, "cast(now() as text)");
  if (ignore && !/on\s+conflict/i.test(text)) text = text.replace(/;?\s*$/, " ON CONFLICT DO NOTHING");
  const result = sql.empty();
  let buffer = "", quote = "", valueIndex = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      buffer += char;
      if (char === quote) {
        if (text[i + 1] === quote) buffer += text[++i];
        else quote = "";
      }
    } else if (char === "'" || char === '"') {
      quote = char;
      buffer += char;
    } else if (char === "?") {
      if (valueIndex >= values.length) throw new Error("Missing SQL parameter.");
      result.append(sql.raw(buffer));
      result.append(sql`${values[valueIndex++]}`);
      buffer = "";
    } else buffer += char;
  }
  if (valueIndex !== values.length) throw new Error("Unexpected SQL parameter.");
  result.append(sql.raw(buffer));
  return result;
}

export async function getDb(): Promise<DbClient | null> {
  if (!isDatabaseConfigured()) return null;
  return {
    prepare(raw: string): PreparedStatement & { readonly __query: SQL } {
      const bind = (...values: unknown[]): Prepared => {
        const query = querySql(raw, values);
        return {
          __query: query,
          run: () => db.execute(query),
          async all() { const result = await db.execute(query); return { results: result.rows }; },
          async first() { const result = await db.execute(query); return result.rows[0] ?? null; },
        };
      };
      return {
        get __query() { return querySql(raw, []); },
        bind,
        run: () => bind().run(),
        all: () => bind().all(),
        first: () => bind().first(),
      };
    },
    exec: (query: string) => db.execute(sql.raw(query)),
    async batch(statements: unknown[]) {
      return db.transaction(async (tx) => {
        const results: unknown[] = [];
        for (const statement of statements as Prepared[]) results.push(await tx.execute(statement.__query));
        return results;
      });
    },
  };
}

export async function ensureSchema(): Promise<{ ok: boolean; applied: boolean }> {
  if (!isDatabaseConfigured()) throw new Error("DATABASE_URL is not configured.");
  await db.transaction(async (tx) => {
    await tx.execute(sql.raw(schemaSql));
    for (const id of ["0001_initial", "0002_data_sources_kinds", "0003_ingestion_reliability", "0004_provider_kinds_sinta_accreditations", "0005_admin_dashboard_provenance"]) {
      await tx.execute(sql`INSERT INTO schema_migrations (id) VALUES (${id}) ON CONFLICT DO NOTHING`);
    }
  });
  return { ok: true, applied: true };
}
