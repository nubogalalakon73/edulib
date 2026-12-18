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
  const sslmode = (parsed.searchParams.get("sslmode") || "").toLowerCase();
  const ca = process.env.DATABASE_SSL_CA?.trim()?.replace(/\\n/g, "\n");
  for (const param of ["sslmode", "ssl", "sslrootcert"]) parsed.searchParams.delete(param);
  let ssl: false | { ca?: string[]; rejectUnauthorized: boolean };
  if (local) {
    ssl = false;
  } else if (ca) {
    ssl = { ca: [...rootCertificates, ca], rejectUnauthorized: true };
  } else if (sslmode === "disable") {
    ssl = false;
  } else if (sslmode === "verify-ca" || sslmode === "verify-full") {
    ssl = { rejectUnauthorized: true };
  } else {
    // require / prefer / allow / (unspecified): encrypt without strict cert verification,
    // matching libpq semantics for managed databases whose CA is not in the default store.
    ssl = { rejectUnauthorized: false };
  }
  const pool = new Pool({
    connectionString: parsed.toString(),
    max: 5,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 3000,
    allowExitOnIdle: true,
    ssl,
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
