import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@vercel/functions";
import { rootCertificates } from "node:tls";

const globalDb = globalThis as typeof globalThis & {
  __edulibDrizzle?: NodePgDatabase;
  __edulibPool?: Pool;
};

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim());
}

export function getDrizzle(): NodePgDatabase {
  if (globalDb.__edulibDrizzle) return globalDb.__edulibDrizzle;
  const connectionString = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");
  const parsed = new URL(connectionString);
  const local = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(parsed.hostname);
  const ca = process.env.DATABASE_SSL_CA?.trim()?.replace(/\\n/g, "\n");
  if (ca) {
    for (const param of ["sslmode", "ssl", "sslrootcert"]) parsed.searchParams.delete(param);
  }
  // Supabase transaction pooler on Vercel serverless: keep one client per instance.
  const pool = new Pool({
    connectionString: parsed.toString(),
    max: 1,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 3000,
    allowExitOnIdle: true,
    ssl: local ? false : ca ? { ca: [...rootCertificates, ca], rejectUnauthorized: true } : { rejectUnauthorized: true },
  });
  pool.on("error", () => console.error("[db] idle connection closed"));
  attachDatabasePool(pool);
  globalDb.__edulibPool = pool;
  globalDb.__edulibDrizzle = drizzle(pool);
  return globalDb.__edulibDrizzle;
}

// Lazy, so builds and read-only discovery work before Supabase is configured.
export const db = new Proxy({} as NodePgDatabase, {
  get(_target, key) {
    if (key === "then") return undefined;
    const instance = getDrizzle();
    const value = Reflect.get(instance, key, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
