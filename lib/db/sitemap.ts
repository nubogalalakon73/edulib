import type { DbClient } from "@/lib/db";
import { referenceYearSql } from "@/lib/reference-policy";
import { absoluteUrl } from "@/lib/seo";
import { MIN_PROFILE_WORKS_FOR_INDEX } from "@/lib/profile-index";
import { DB_SITEMAP_CHUNK, type DbSitemapEntity, type SitemapUrl } from "@/lib/sitemap";

/**
 * Read-only queries for the sitemap. Each returns the public ids of pages the
 * detail loaders can render: non-demo works in the reference window and the
 * authors, journals and institutions linked to them. Author and institution
 * profiles with no ORCID/affiliation (or website) and fewer than
 * MIN_PROFILE_WORKS_FOR_INDEX works are left out, matching the noindex rule in
 * lib/profile-index.ts.
 */
const MIN_WORKS = Number(MIN_PROFILE_WORKS_FOR_INDEX);

function idSql(entity: DbSitemapEntity): string {
  const recent = referenceYearSql("w.year");
  switch (entity) {
    case "works":
      return `SELECT w.id AS id, w.updated_at AS lastmod FROM works w WHERE w.is_demo = 0 AND ${recent}`;
    case "authors":
      return `SELECT wa.author_id AS id, MAX(w.updated_at) AS lastmod FROM work_authors wa JOIN works w ON w.id = wa.work_id JOIN authors a ON a.id = wa.author_id WHERE w.is_demo = 0 AND ${recent} AND wa.author_id <> 'author-' GROUP BY wa.author_id HAVING MAX(COALESCE(TRIM(a.orcid), '')) <> '' OR EXISTS (SELECT 1 FROM author_affiliations aa WHERE aa.author_id = wa.author_id) OR COUNT(DISTINCT w.id) >= ${MIN_WORKS}`;
    case "sources":
      return `SELECT w.source_id AS id, MAX(w.updated_at) AS lastmod FROM works w WHERE w.source_id IS NOT NULL AND w.is_demo = 0 AND ${recent} GROUP BY w.source_id`;
    case "institutions":
      return `SELECT wi.institution_id AS id, MAX(w.updated_at) AS lastmod FROM work_institutions wi JOIN works w ON w.id = wi.work_id JOIN institutions i ON i.id = wi.institution_id WHERE w.is_demo = 0 AND ${recent} AND wi.institution_id <> 'institution-' GROUP BY wi.institution_id HAVING MAX(COALESCE(TRIM(i.website), '')) <> '' OR COUNT(DISTINCT w.id) >= ${MIN_WORKS}`;
  }
}

export async function countDbSitemapEntity(db: DbClient, entity: DbSitemapEntity): Promise<number> {
  const row = (await db.prepare(`SELECT COUNT(*) AS total FROM (${idSql(entity)}) ids`).first()) as { total?: number | string } | null;
  return Number(row?.total ?? 0);
}

export async function dbSitemapUrls(db: DbClient, entity: DbSitemapEntity, chunk: number): Promise<SitemapUrl[]> {
  const rows = await db
    .prepare(`SELECT id, lastmod FROM (${idSql(entity)}) ids ORDER BY id LIMIT ? OFFSET ?`)
    .bind(DB_SITEMAP_CHUNK, (chunk - 1) * DB_SITEMAP_CHUNK)
    .all();
  const priority = entity === "sources" ? 0.6 : 0.5;
  return ((rows.results ?? []) as Array<{ id?: unknown; lastmod?: unknown }>)
    .filter(row => Boolean(row.id))
    .map(row => ({
      loc: absoluteUrl(`/${entity}/${encodeURIComponent(String(row.id))}`),
      lastmod: row.lastmod ? String(row.lastmod).slice(0, 10) : undefined,
      changefreq: "monthly" as const,
      priority,
    }));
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
