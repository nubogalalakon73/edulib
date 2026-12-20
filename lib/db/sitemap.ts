import type { DbClient } from "@/lib/db";
import { referenceYearSql } from "@/lib/reference-policy";
import { absoluteUrl } from "@/lib/seo";
import { DB_SITEMAP_CHUNK, type DbSitemapEntity, type SitemapUrl } from "@/lib/sitemap";

/**
 * Read-only queries for the sitemap. Each returns the public ids of pages the
 * detail loaders can render: non-demo works in the reference window and the
 * authors, journals and institutions linked to them.
 */
function idSql(entity: DbSitemapEntity): string {
  const recent = referenceYearSql("w.year");
  switch (entity) {
    case "works":
      return `SELECT w.id AS id FROM works w WHERE w.is_demo = 0 AND ${recent}`;
    case "authors":
      return `SELECT DISTINCT wa.author_id AS id FROM work_authors wa JOIN works w ON w.id = wa.work_id WHERE w.is_demo = 0 AND ${recent}`;
    case "sources":
      return `SELECT DISTINCT w.source_id AS id FROM works w WHERE w.source_id IS NOT NULL AND w.is_demo = 0 AND ${recent}`;
    case "institutions":
      return `SELECT DISTINCT wi.institution_id AS id FROM work_institutions wi JOIN works w ON w.id = wi.work_id WHERE w.is_demo = 0 AND ${recent}`;
  }
}

export async function countDbSitemapEntity(db: DbClient, entity: DbSitemapEntity): Promise<number> {
  const row = (await db.prepare(`SELECT COUNT(*) AS total FROM (${idSql(entity)}) ids`).first()) as { total?: number | string } | null;
  return Number(row?.total ?? 0);
}

export async function dbSitemapUrls(db: DbClient, entity: DbSitemapEntity, chunk: number): Promise<SitemapUrl[]> {
  const rows = await db
    .prepare(`SELECT id FROM (${idSql(entity)}) ids ORDER BY id LIMIT ? OFFSET ?`)
    .bind(DB_SITEMAP_CHUNK, (chunk - 1) * DB_SITEMAP_CHUNK)
    .all();
  const priority = entity === "sources" ? 0.6 : 0.5;
  return ((rows.results ?? []) as Array<{ id?: unknown }>)
    .map(row => String(row.id ?? ""))
    .filter(Boolean)
    .map(id => ({ loc: absoluteUrl(`/${entity}/${encodeURIComponent(id)}`), changefreq: "monthly" as const, priority }));
}

export async function sintaIssns(db: DbClient): Promise<string[]> {
  const rows = await db.prepare(`SELECT issn, eissn FROM sinta_journal_accreditations`).all();
  const values: string[] = [];
  for (const row of (rows.results ?? []) as Array<{ issn?: unknown; eissn?: unknown }>) {
    if (row.issn) values.push(String(row.issn));
    if (row.eissn) values.push(String(row.eissn));
  }
  return values;
}
