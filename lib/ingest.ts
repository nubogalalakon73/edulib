import { getD1, type D1DatabaseLike } from "@/lib/db";
import { crossrefProvider } from "@/lib/providers/crossref";
import { doajProvider } from "@/lib/providers/doaj";
import { openAlexProvider } from "@/lib/providers/openalex";
import type { AcademicDataProvider } from "@/lib/providers/types";
import type { Work } from "@/lib/types";

/**
 * Controlled ingestion pipeline: external API -> normalize -> dedupe -> D1.
 *
 * This is deliberately separate from live search. Live providers answer a
 * query on request; ingestion imports records into EDULIB's D1 store so the
 * primary search (the `d1` provider) can serve structured, deduplicated
 * data with provenance. Trigger it through POST /api/admin/ingest.
 *
 * Deduplication rules:
 * - source_records are unique on (provider, record_type, external_id).
 * - works are matched by DOI first (works.doi is UNIQUE), then by work id.
 * - imported records are stored with is_demo = 0 and full provenance.
 */

export const INGEST_PROVIDERS = {
  openalex: openAlexProvider,
  crossref: crossrefProvider,
  doaj: doajProvider,
} as const;

export type IngestProviderId = keyof typeof INGEST_PROVIDERS;

export interface IngestStats {
  provider: string;
  query: string;
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
}

const DATA_SOURCES: Record<IngestProviderId, { name: string; kind: string; baseUrl: string; docsUrl: string }> = {
  openalex: {
    name: "OpenAlex",
    kind: "openalex",
    baseUrl: "https://api.openalex.org",
    docsUrl: "https://docs.openalex.org",
  },
  crossref: {
    name: "Crossref",
    kind: "crossref",
    baseUrl: "https://api.crossref.org",
    docsUrl: "https://api.crossref.org/swagger-ui/index.html",
  },
  doaj: {
    name: "DOAJ",
    kind: "doaj",
    baseUrl: "https://doaj.org/api/v4",
    docsUrl: "https://doaj.org/api/v4/docs",
  },
};

function humanize(slugId: string, prefix: string): string {
  const raw = slugId.startsWith(prefix) ? slugId.slice(prefix.length) : slugId;
  const words = raw.split("-").filter(Boolean);
  if (words.length === 0) return raw;
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

async function fetchWorks(
  provider: AcademicDataProvider,
  query: string,
  limit: number,
): Promise<Work[]> {
  const works: Work[] = [];
  let page = 1;
  while (works.length < limit && page <= 5) {
    const result = await provider.searchWorks({ query, page });
    if (result.items.length === 0) break;
    works.push(...result.items);
    if (result.items.length < result.perPage) break;
    page += 1;
  }
  return works.slice(0, limit);
}

async function upsertSourceRecord(
  db: D1DatabaseLike,
  provider: string,
  externalId: string,
  raw: unknown,
): Promise<string> {
  const id = `sr-${provider}-${externalId}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 120);
  await db
    .prepare(
      `INSERT INTO source_records (id, provider, external_id, record_type, raw, fetched_at)
       VALUES (?, ?, ?, 'work', ?, datetime('now'))
       ON CONFLICT(provider, record_type, external_id)
       DO UPDATE SET raw = excluded.raw, fetched_at = excluded.fetched_at`,
    )
    .bind(id, provider, externalId, JSON.stringify(raw).slice(0, 20000))
    .run();
  const row = (await db
    .prepare(
      "SELECT id FROM source_records WHERE provider = ? AND record_type = 'work' AND external_id = ?",
    )
    .bind(provider, externalId)
    .first()) as { id?: string } | null;
  return String(row?.id ?? id);
}

export async function ingestWorks(input: {
  provider: IngestProviderId;
  query: string;
  limit?: number;
}): Promise<IngestStats> {
  const db = await getD1();
  if (!db) {
    throw new Error("D1 binding DB is not available in this environment.");
  }

  const provider = INGEST_PROVIDERS[input.provider];
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 25);
  const sourceMeta = DATA_SOURCES[input.provider];

  await db
    .prepare(
      `INSERT OR IGNORE INTO data_sources (id, name, kind, status, base_url, docs_url)
       VALUES (?, ?, ?, 'connected', ?, ?)`,
    )
    .bind(input.provider, sourceMeta.name, sourceMeta.kind, sourceMeta.baseUrl, sourceMeta.docsUrl)
    .run();

  const works = await fetchWorks(provider, input.query, limit);
  const stats: IngestStats = {
    provider: input.provider,
    query: input.query,
    fetched: works.length,
    inserted: 0,
    updated: 0,
    skipped: 0,
  };

  for (const work of works) {
    try {
      const sourceRecordId = await upsertSourceRecord(
        db,
        input.provider,
        work.provenance.sourceRecordId,
        work,
      );

      // Dedupe by DOI before choosing the work id.
      let workId = work.id;
      let exists = false;
      if (work.doi) {
        const byDoi = (await db
          .prepare("SELECT id FROM works WHERE doi = ?")
          .bind(work.doi)
          .first()) as { id?: string } | null;
        if (byDoi?.id) {
          workId = String(byDoi.id);
          exists = true;
        }
      }
      if (!exists) {
        const byId = (await db
          .prepare("SELECT id FROM works WHERE id = ?")
          .bind(workId)
          .first()) as { id?: string } | null;
        exists = Boolean(byId?.id);
      }

      const sourceId =
        work.sourceId && work.sourceId !== `${input.provider}-source`
          ? work.sourceId
          : null;

      if (sourceId) {
        await db
          .prepare(
            `INSERT OR IGNORE INTO sources (id, name, issn, eissn, publisher, country, field, open_access, website, is_demo, source_record_id)
             VALUES (?, ?, '', '', '', '', ?, 'unknown', '', 0, NULL)`,
          )
          .bind(sourceId, humanize(sourceId, "source-"), work.field)
          .run();
      }

      // Schema CHECK: oa_verified must be 1 unless oa_status is 'unknown'.
      const oaVerified = work.oa === "unknown" ? (work.oaVerified ? 1 : 0) : 1;

      await db
        .prepare(
          `INSERT INTO works (id, title, abstract, language, type, year, publication_date,
             source_id, field, topics, doi, oa_status, oa_verified, license, original_url,
             repository_id, volume, issue, pages, is_demo, source_record_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
           ON CONFLICT(id) DO UPDATE SET
             title = excluded.title,
             abstract = excluded.abstract,
             language = excluded.language,
             type = excluded.type,
             year = excluded.year,
             publication_date = excluded.publication_date,
             source_id = excluded.source_id,
             field = excluded.field,
             topics = excluded.topics,
             doi = excluded.doi,
             oa_status = excluded.oa_status,
             oa_verified = excluded.oa_verified,
             license = excluded.license,
             original_url = excluded.original_url,
             volume = excluded.volume,
             issue = excluded.issue,
             pages = excluded.pages,
             source_record_id = excluded.source_record_id,
             updated_at = datetime('now')`,
        )
        .bind(
          workId,
          work.title,
          work.abstract,
          work.language,
          work.type,
          work.year,
          work.publicationDate,
          sourceId,
          work.field,
          JSON.stringify(work.topics),
          work.doi,
          work.oa,
          oaVerified,
          work.license,
          work.originalUrl,
          work.repositoryId,
          work.volume ?? null,
          work.issue ?? null,
          work.pages ?? null,
          sourceRecordId,
        )
        .run();

      await db
        .prepare(
          "INSERT OR IGNORE INTO work_source_records (work_id, source_record_id) VALUES (?, ?)",
        )
        .bind(workId, sourceRecordId)
        .run();

      for (const [index, authorId] of work.authorIds.entries()) {
        await db
          .prepare(
            // orcid must be NULL (not ''): the column is UNIQUE and multiple
            // empty strings would collide, silently skipping author rows.
            `INSERT OR IGNORE INTO authors (id, name, orcid, topics, is_demo, source_record_id)
             VALUES (?, ?, NULL, '[]', 0, NULL)`,
          )
          .bind(authorId, humanize(authorId, "author-"))
          .run();
        await db
          .prepare(
            "INSERT OR IGNORE INTO work_authors (work_id, author_id, position) VALUES (?, ?, ?)",
          )
          .bind(workId, authorId, index)
          .run();
      }

      for (const [index, institutionId] of work.institutionIds.entries()) {
        await db
          .prepare(
            `INSERT OR IGNORE INTO institutions (id, name, short_name, type, country, city, province, website, field_keys, description_en, description_id, is_demo, source_record_id)
             VALUES (?, ?, ?, 'university', '', '', NULL, '', '[]', '', '', 0, NULL)`,
          )
          .bind(
            institutionId,
            humanize(institutionId, "institution-"),
            humanize(institutionId, "institution-"),
          )
          .run();
        await db
          .prepare(
            "INSERT OR IGNORE INTO work_institutions (work_id, institution_id, position) VALUES (?, ?, ?)",
          )
          .bind(workId, institutionId, index)
          .run();
      }

      // Citation edges for DOI references that already exist in the store.
      for (const refDoi of work.references) {
        const cited = (await db
          .prepare("SELECT id FROM works WHERE doi = ?")
          .bind(refDoi)
          .first()) as { id?: string } | null;
        if (cited?.id && String(cited.id) !== workId) {
          await db
            .prepare(
              "INSERT OR IGNORE INTO citations (citing_work_id, cited_work_id) VALUES (?, ?)",
            )
            .bind(workId, String(cited.id))
            .run();
        }
      }

      if (exists) stats.updated += 1;
      else stats.inserted += 1;
    } catch {
      stats.skipped += 1;
    }
  }

  return stats;
}
