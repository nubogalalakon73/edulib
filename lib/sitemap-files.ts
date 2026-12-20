import { getCatalogMode } from "@/lib/catalog-mode";
import { getDb, type DbClient } from "@/lib/db";
import { countDbSitemapEntity, dbSitemapUrls, sintaIssns } from "@/lib/db/sitemap";
import { journalSitemapUrls, thesisSitemapGroups, thesisSitemapUrls } from "@/lib/providers/openalex-sitemap";
import type { Fetcher } from "@/lib/providers/openalex-theses";
import {
  DB_SITEMAP_ENTITIES,
  dbChunkCount,
  staticSitemapEntries,
  type SitemapFile,
  type SitemapUrl,
} from "@/lib/sitemap";

export interface SitemapSources {
  db: DbClient | null;
  catalogDb: DbClient | null;
  fetcher: Fetcher;
  now: Date;
}

export async function defaultSitemapSources(): Promise<SitemapSources> {
  const db = await getDb().catch(() => null);
  const catalogDb = db && (await getCatalogMode()) === "database" ? db : null;
  return { db, catalogDb, fetcher: fetch, now: new Date() };
}

export interface SitemapListing {
  files: SitemapFile[];
  /** True when a part could not be read; the index is then cached briefly. */
  partial: boolean;
}

/** Every sitemap file, in index order. Parts that fail are left out, not faked. */
export async function listSitemapFiles(sources: SitemapSources): Promise<SitemapListing> {
  const files: SitemapFile[] = [{ kind: "pages" }];
  let partial = false;

  if (sources.catalogDb) {
    for (const entity of DB_SITEMAP_ENTITIES) {
      try {
        const chunks = dbChunkCount(await countDbSitemapEntity(sources.catalogDb, entity));
        for (let chunk = 1; chunk <= chunks; chunk++) files.push({ kind: "db", entity, chunk });
      } catch {
        partial = true;
      }
    }
  }

  if (sources.db) {
    try {
      if ((await sintaIssns(sources.db)).length > 0) files.push({ kind: "journals" });
    } catch {
      partial = true;
    }
  }

  try {
    for (const group of await thesisSitemapGroups(sources.fetcher, sources.now)) {
      files.push({ kind: "theses", year: group.year, subfield: group.subfield });
    }
  } catch {
    partial = true;
  }

  return { files, partial };
}

/** URLs of one file, or null when the file does not exist (404). Errors propagate (503). */
export async function sitemapFileUrls(file: SitemapFile, sources: SitemapSources): Promise<SitemapUrl[] | null> {
  switch (file.kind) {
    case "pages":
      return staticSitemapEntries();
    case "db": {
      if (!sources.catalogDb) return null;
      const urls = await dbSitemapUrls(sources.catalogDb, file.entity, file.chunk);
      return urls.length ? urls : null;
    }
    case "journals": {
      if (!sources.db) return null;
      const urls = await journalSitemapUrls(await sintaIssns(sources.db), sources.fetcher);
      return urls.length ? urls : null;
    }
    case "theses": {
      const urls = await thesisSitemapUrls(file.year, file.subfield, sources.fetcher, sources.now);
      return urls.length ? urls : null;
    }
  }
}
