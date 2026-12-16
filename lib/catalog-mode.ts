import { cache } from "react";
import { getDb } from "@/lib/db";

export type CatalogMode = "database" | "real-snapshot";

/** Only select Supabase when it actually contains non-demo publications.
 * Empty/misconfigured databases must not push users back to fictional records.
 */
export const getCatalogMode = cache(async (): Promise<CatalogMode> => {
  try {
    const db = await getDb();
    if (!db) return "real-snapshot";
    const row = await db.prepare("SELECT id FROM works WHERE is_demo = 0 LIMIT 1").first();
    return row ? "database" : "real-snapshot";
  } catch {
    // Public read-only metadata cache stays available during database setup.
    // No credentials or driver errors are exposed to a browser.
    return "real-snapshot";
  }
});
