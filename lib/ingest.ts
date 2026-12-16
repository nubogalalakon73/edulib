import { getReferenceWindow, isRecentPublication } from "@/lib/reference-policy";
import { getDb, type DbClient } from "@/lib/db";
import { crossrefProvider } from "@/lib/providers/crossref";
import { doajProvider } from "@/lib/providers/doaj";
import { harvestOaiPmh } from "@/lib/providers/oai-pmh";
import { openAlexProvider } from "@/lib/providers/openalex";
import type { AcademicDataProvider } from "@/lib/providers/types";
import type { Work } from "@/lib/types";

/**
 * Controlled ingestion pipeline: external API -> normalize -> dedupe -> PostgreSQL.
 *
 * Live search answers queries on request; ingestion imports records into
 * EDULIB's PostgreSQL store so the primary `db` provider can serve structured,
 * deduplicated data with provenance. Trigger via POST /api/admin/ingest.
 *
 * Reliability contract:
 * - Every run is persisted to ingestion_runs, including per-record failures
 *   (external id, title, sanitized error) — nothing fails silently.
 * - Transient failures (network, HTTP 429/5xx, timeouts) are retried once.
 * - Re-running an ingestion is safe: all writes are upserts.
 *
 * Deduplication rules (conservative — uncertain records are never merged):
 * 1. source_records unique on (provider, record_type, external_id).
 * 2. Works matched by DOI (works.doi UNIQUE), then by work id.
 * 3. Works matched by exact normalized title + publication year + first
 *    author surname, unless both sides carry different DOIs.
 */

export const INGEST_PROVIDERS = {
  openalex: openAlexProvider,
  crossref: crossrefProvider,
  doaj: doajProvider,
} as const;

export type IngestProviderId = keyof typeof INGEST_PROVIDERS | "oai-pmh";

export interface IngestFailure {
  externalId: string;
  title: string;
  error: string;
}

export interface IngestStats {
  provider: string;
  query: string;
  fetched: number;
  inserted: number;
  updated: number;
  matchedByTitle: number;
  skipped: number;
  excludedByYear: number;
  failures: IngestFailure[];
  nextResumptionToken?: string | null;
}

const DATA_SOURCES: Record<
  string,
  { name: string; kind: string; baseUrl: string; docsUrl: string }
> = {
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
  "oai-pmh": {
    name: "OAI-PMH repositories",
    kind: "oai-pmh",
    baseUrl: "",
    docsUrl: "https://www.openarchives.org/pmh/",
  },
};

function humanize(slugId: string, prefix: string): string {
  const raw = slugId.startsWith(prefix) ? slugId.slice(prefix.length) : slugId;
  const words = raw.split("-").filter(Boolean);
  if (words.length === 0) return raw;
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return raw.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-url]").slice(0, 300);
}

function isTransient(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /fetch|network|timed? ?out|aborted|HTTP 429|HTTP 5\d\d|ECONN|socket|rate/i.test(message);
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (!isTransient(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 800));
    return fn();
  }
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
  db: DbClient,
  provider: string,
  recordType: "work" | "author" | "institution",
  externalId: string,
  raw: unknown,
): Promise<string> {
  const id = `sr-${provider}-${recordType}-${externalId}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 120);
  await db
    .prepare(
      `INSERT INTO source_records (id, provider, external_id, record_type, raw, fetched_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(provider, record_type, external_id)
       DO UPDATE SET raw = excluded.raw, fetched_at = excluded.fetched_at`,
    )
    .bind(id, provider, externalId, recordType, JSON.stringify(raw).slice(0, 20000))
    .run();
  const row = (await db
    .prepare(
      "SELECT id FROM source_records WHERE provider = ? AND record_type = ? AND external_id = ?",
    )
    .bind(provider, recordType, externalId)
    .first()) as { id?: string } | null;
  return String(row?.id ?? id);
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface IngestContext {
  db: DbClient;
  providerId: string;
  stats: IngestStats;
}

async function ingestOneWork(ctx: IngestContext, work: Work): Promise<void> {
  const { db, providerId, stats } = ctx;
  if (!isRecentPublication(work.year)) throw new Error(`Publication year outside ${getReferenceWindow().label}`);

  const workSourceRecordId = await upsertSourceRecord(
    db,
    providerId,
    "work",
    work.provenance.sourceRecordId,
    work,
  );

  // --- Dedupe: DOI, then id, then conservative title+year+first-author ---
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

  if (!exists && work.year && (work.authorNames?.[0] ?? work.authorIds[0])) {
    const firstAuthor = work.authorNames?.[0] ?? "";
    const surname = firstAuthor.trim().split(/\s+/).at(-1)?.toLowerCase() ?? "";
    const normalized = normalizeTitle(work.title);
    if (surname && normalized.length >= 10) {
      const candidates = await db
        .prepare(
          `SELECT w.id AS id, w.title AS title, w.doi AS doi
           FROM works w
           WHERE w.year = ? AND EXISTS (
             SELECT 1 FROM work_authors wa
             JOIN authors a ON a.id = wa.author_id
             WHERE wa.work_id = w.id AND LOWER(a.name) LIKE ?
           ) LIMIT 5`,
        )
        .bind(work.year, `%${surname}%`)
        .all();
      for (const candidate of (candidates.results ?? []) as Array<Record<string, unknown>>) {
        const candidateDoi = candidate.doi ? String(candidate.doi) : null;
        // Never merge records that both carry (different) DOIs.
        if (candidateDoi && work.doi && candidateDoi !== work.doi) continue;
        if (normalizeTitle(String(candidate.title)) === normalized) {
          workId = String(candidate.id);
          exists = true;
          stats.matchedByTitle += 1;
          break;
        }
      }
    }
  }

  const sourceId =
    work.sourceId && work.sourceId !== `${providerId}-source` ? work.sourceId : null;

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
      workSourceRecordId,
    )
    .run();

  await db
    .prepare(
      "INSERT OR IGNORE INTO work_source_records (work_id, source_record_id) VALUES (?, ?)",
    )
    .bind(workId, workSourceRecordId)
    .run();

  // --- Authors & institutions, each with its own source_record provenance ---
  for (const [index, authorId] of work.authorIds.entries()) {
    const name = work.authorNames?.[index] ?? humanize(authorId, "author-");
    const externalId = authorId.replace(/^author-/, "");
    const authorSourceRecordId = await upsertSourceRecord(db, providerId, "author", externalId, {
      id: authorId,
      name,
    });
    await db
      .prepare(
        // orcid stays NULL: the column is UNIQUE and '' would collide.
        `INSERT OR IGNORE INTO authors (id, name, orcid, topics, is_demo, source_record_id)
         VALUES (?, ?, NULL, '[]', 0, ?)`,
      )
      .bind(authorId, name, authorSourceRecordId)
      .run();
    await db
      .prepare(
        "UPDATE authors SET source_record_id = COALESCE(source_record_id, ?) WHERE id = ?",
      )
      .bind(authorSourceRecordId, authorId)
      .run();
    await db
      .prepare(
        "INSERT OR IGNORE INTO work_authors (work_id, author_id, position) VALUES (?, ?, ?)",
      )
      .bind(workId, authorId, index)
      .run();
  }

  for (const [index, institutionId] of work.institutionIds.entries()) {
    const name =
      work.institutionNames?.[index] ?? humanize(institutionId, "institution-");
    const externalId = institutionId.replace(/^institution-/, "");
    const institutionSourceRecordId = await upsertSourceRecord(
      db,
      providerId,
      "institution",
      externalId,
      { id: institutionId, name },
    );
    await db
      .prepare(
        `INSERT OR IGNORE INTO institutions (id, name, short_name, type, country, city, province, website, field_keys, description_en, description_id, is_demo, source_record_id)
         VALUES (?, ?, ?, 'university', '', '', NULL, '', '[]', '', '', 0, ?)`,
      )
      .bind(institutionId, name, name, institutionSourceRecordId)
      .run();
    await db
      .prepare(
        "UPDATE institutions SET source_record_id = COALESCE(source_record_id, ?) WHERE id = ?",
      )
      .bind(institutionSourceRecordId, institutionId)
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
}

async function persistRun(db: DbClient, stats: IngestStats): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO ingestion_runs (provider, query, fetched, inserted, updated, skipped, failures)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        stats.provider,
        stats.query,
        stats.fetched,
        stats.inserted,
        stats.updated,
        stats.skipped,
        JSON.stringify(stats.failures),
      )
      .run();
  } catch {
    // Audit persistence must never fail the ingestion itself.
    console.error("[ingest] failed to persist ingestion_runs row");
  }
}

export async function ingestWorks(input: {
  provider: IngestProviderId;
  query: string;
  limit?: number;
  endpoint?: string;
  resumptionToken?: string | null;
}): Promise<IngestStats> {
  const db = await getDb();
  if (!db) {
    throw new Error("DATABASE_URL is not available in this environment.");
  }

  // Defensive: audit/checkpoint tables also arrive via migration 0003, but
  // ingestion stays runnable on databases that predate it.
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS ingestion_runs (id integer primary key generated by default as identity, provider text not null, query text not null default '', fetched integer not null default 0, inserted integer not null default 0, updated integer not null default 0, skipped integer not null default 0, failures text not null default '[]', created_at text not null default (datetime('now')))",
    )
    .run();
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS harvest_checkpoints (endpoint text primary key, resumption_token text, records_seen integer not null default 0, updated_at text not null default (datetime('now')))",
    )
    .run();

  const providerId = input.provider;
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 500);
  const sourceMeta = DATA_SOURCES[providerId];

  await db
    .prepare(
      `INSERT OR IGNORE INTO data_sources (id, name, kind, status, base_url, docs_url)
       VALUES (?, ?, ?, 'connected', ?, ?)`,
    )
    .bind(providerId, sourceMeta.name, sourceMeta.kind, sourceMeta.baseUrl, sourceMeta.docsUrl)
    .run();

  const stats: IngestStats = {
    provider: providerId,
    query: input.query,
    fetched: 0,
    inserted: 0,
    updated: 0,
    matchedByTitle: 0,
    skipped: 0,
    excludedByYear: 0,
    failures: [],
    nextResumptionToken: null,
  };

  let works: Work[] = [];

  if (providerId === "oai-pmh") {
    const endpoint =
      input.endpoint?.trim() || process.env.OAI_PMH_ENDPOINT?.trim() || "";
    if (!endpoint) {
      throw new Error("OAI-PMH ingestion requires an endpoint (OAI_PMH_ENDPOINT).");
    }
    stats.query = endpoint;

    const resumeFrom =
      input.resumptionToken ??
      (
        (await db
          .prepare("SELECT resumption_token FROM harvest_checkpoints WHERE endpoint = ?")
          .bind(endpoint)
          .first()) as { resumption_token?: string | null } | null
      )?.resumption_token ??
      null;

    const harvest = await withRetry(() =>
      harvestOaiPmh(endpoint, { maxRecords: limit, resumptionToken: resumeFrom }),
    );
    works = harvest.works;
    stats.nextResumptionToken = harvest.nextResumptionToken;

    await db
      .prepare(
        `INSERT INTO harvest_checkpoints (endpoint, resumption_token, records_seen, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(endpoint) DO UPDATE SET
           resumption_token = excluded.resumption_token,
           records_seen = harvest_checkpoints.records_seen + excluded.records_seen,
           updated_at = datetime('now')`,
      )
      .bind(endpoint, harvest.nextResumptionToken, harvest.scanned)
      .run();
  } else {
    works = await withRetry(() =>
      fetchWorks(INGEST_PROVIDERS[providerId], input.query, limit),
    );
  }

  stats.fetched = works.length;
  const ctx: IngestContext = { db, providerId, stats };

  for (const work of works) {
    if (!isRecentPublication(work.year)) {
      stats.excludedByYear += 1;
      continue;
    }
    try {
      await withRetry(() => ingestOneWork(ctx, work));
    } catch (error) {
      stats.skipped += 1;
      const failure: IngestFailure = {
        externalId: work.provenance.sourceRecordId,
        title: work.title.slice(0, 200),
        error: sanitizeError(error),
      };
      stats.failures.push(failure);
      console.error(
        `[ingest] ${providerId} failed for ${failure.externalId} (${failure.title}): ${failure.error}`,
      );
    }
  }

  await persistRun(db, stats);
  return stats;
}
