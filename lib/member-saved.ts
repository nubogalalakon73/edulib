import type { DbClient } from "@/lib/db";
import { getSource, getWork, getWorkAuthors } from "@/lib/data";

export interface SavedWorkMetadata {
  abstract?: string;
  doi?: string | null;
  sourceId?: string;
  sourceName?: string;
  sourceUrl?: string;
  journalUrl?: string | null;
  publisher?: string | null;
  issn?: string | null;
  eissn?: string | null;
  type?: string;
  language?: string;
  publicationDate?: string;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  field?: string;
  workUrl?: string;
  doiUrl?: string | null;
  [key: string]: unknown;
}

export interface SavedWorkEnrichment {
  title: string;
  authors: string;
  year: number | null;
  url: string | null;
  metadata: SavedWorkMetadata;
}

export function parseSavedMetadata(value: unknown): SavedWorkMetadata {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as SavedWorkMetadata;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as SavedWorkMetadata;
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return {};
}

type WorkRow = {
  id: string;
  title: string;
  abstract: string | null;
  year: number;
  publication_date: string | null;
  source_id: string | null;
  doi: string | null;
  original_url: string | null;
  type: string | null;
  language: string | null;
  volume: string | null;
  issue: string | null;
  pages: string | null;
  field: string | null;
};

type SourceRow = {
  name: string;
  website: string | null;
  publisher: string | null;
  issn: string | null;
  eissn: string | null;
};

function buildUrl(originalUrl: string | null | undefined, doi: string | null | undefined, website: string | null | undefined): string | null {
  if (originalUrl) return originalUrl;
  if (doi) return `https://doi.org/${doi}`;
  if (website) return website;
  return null;
}

function buildMetadata(input: {
  abstract?: string | null;
  doi?: string | null;
  sourceId?: string | null;
  sourceName?: string | null;
  journalUrl?: string | null;
  publisher?: string | null;
  issn?: string | null;
  eissn?: string | null;
  type?: string | null;
  language?: string | null;
  publicationDate?: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  field?: string | null;
  workId: string;
}): SavedWorkMetadata {
  const metadata: SavedWorkMetadata = {
    workUrl: `/works/${input.workId}`,
  };
  if (input.abstract) metadata.abstract = input.abstract;
  if (input.doi) {
    metadata.doi = input.doi;
    metadata.doiUrl = `https://doi.org/${input.doi}`;
  }
  if (input.sourceId) {
    metadata.sourceId = input.sourceId;
    metadata.sourceUrl = `/sources/${input.sourceId}`;
  }
  if (input.sourceName) metadata.sourceName = input.sourceName;
  if (input.journalUrl) metadata.journalUrl = input.journalUrl;
  if (input.publisher) metadata.publisher = input.publisher;
  if (input.issn) metadata.issn = input.issn;
  if (input.eissn) metadata.eissn = input.eissn;
  if (input.type) metadata.type = input.type;
  if (input.language) metadata.language = input.language;
  if (input.publicationDate) metadata.publicationDate = input.publicationDate;
  if (input.volume) metadata.volume = input.volume;
  if (input.issue) metadata.issue = input.issue;
  if (input.pages) metadata.pages = input.pages;
  if (input.field) metadata.field = input.field;
  return metadata;
}

/**
 * Resolve a work key to complete bibliographic data from the database or the
 * bundled catalogue. Used when saving from compact lists, where the client may
 * not have full metadata, and to repair older saved rows that only stored an ID.
 */
export async function resolveWorkForLibrary(
  db: DbClient | null,
  workKey: string,
): Promise<SavedWorkEnrichment | null> {
  const key = workKey.trim();
  if (!key) return null;

  if (db) {
    const row = (await db
      .prepare(
        "SELECT id, title, abstract, year, publication_date, source_id, doi, original_url, type, language, volume, issue, pages, field FROM works WHERE id = ?",
      )
      .bind(key)
      .first()) as WorkRow | null;

    if (row) {
      const authorRes = await db
        .prepare(
          "SELECT a.name FROM work_authors wa JOIN authors a ON a.id = wa.author_id WHERE wa.work_id = ? ORDER BY wa.position ASC",
        )
        .bind(key)
        .all();
      const authors = ((authorRes.results ?? []) as Array<Record<string, unknown>>)
        .map((item) => String(item.name ?? "").trim())
        .filter(Boolean)
        .join(", ");

      let source: SourceRow | null = null;
      if (row.source_id) {
        source = (await db
          .prepare("SELECT name, website, publisher, issn, eissn FROM sources WHERE id = ?")
          .bind(row.source_id)
          .first()) as SourceRow | null;
      }

      const doi = row.doi ?? null;
      const url = buildUrl(row.original_url, doi, source?.website);
      const metadata = buildMetadata({
        abstract: row.abstract,
        doi,
        sourceId: row.source_id,
        sourceName: source?.name,
        journalUrl: source?.website,
        publisher: source?.publisher,
        issn: source?.issn,
        eissn: source?.eissn,
        type: row.type,
        language: row.language,
        publicationDate: row.publication_date,
        volume: row.volume,
        issue: row.issue,
        pages: row.pages,
        field: row.field,
        workId: row.id,
      });

      return {
        title: row.title,
        authors,
        year: row.year ?? null,
        url,
        metadata,
      };
    }
  }

  const work = getWork(key);
  if (!work) return null;
  const source = getSource(work.sourceId);
  const authors = getWorkAuthors(work).map((author) => author.name).join(", ");
  const url = buildUrl(work.originalUrl, work.doi, source?.website);
  const metadata = buildMetadata({
    abstract: work.abstract,
    doi: work.doi,
    sourceId: work.sourceId,
    sourceName: source?.name,
    journalUrl: source?.website,
    publisher: source?.publisher,
    issn: source?.issn,
    eissn: source?.eissn,
    type: work.type,
    language: work.language,
    publicationDate: work.publicationDate,
    volume: work.volume,
    issue: work.issue,
    pages: work.pages,
    field: work.field,
    workId: work.id,
  });

  return {
    title: work.title,
    authors,
    year: work.year ?? null,
    url,
    metadata,
  };
}
