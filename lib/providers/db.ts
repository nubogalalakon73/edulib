import { isRecentPublication, referenceYearSql } from "@/lib/reference-policy";
import { getDb, type DbClient } from "@/lib/db";
import {
  mapInstitution,
  mapProvenance,
  mapRepository,
  mapWorkRow,
} from "@/lib/db/repositories";
import type { Author, Institution, Repository, Source, Work } from "@/lib/types";
import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
  type ProviderSearchQuery,
  type ProviderSearchResult,
} from "./types";

/**
 * Database-backed academic search provider.
 *
 * EDULIB's structured store (PostgreSQL/Supabase) is the primary search
 * source: works, authors, sources, institutions, and repositories are
 * queried with SQL filters, sorting, and pagination. External providers
 * (OpenAlex, Crossref, DOAJ, Sinta, OAI-PMH) feed and enrich this store;
 * they are not queried per-request here.
 */
const PER_PAGE = 8;

async function ensureDb(): Promise<DbClient> {
  const db = await getDb();
  if (!db) {
    throw new ProviderNotConfiguredError("db", ["DATABASE_URL"]);
  }
  return db;
}

function tokensOf(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);
}

function wrap<T extends { provenance: { isDemo: boolean } }>(
  items: T[],
  total: number,
  page: number,
  provider: string,
): ProviderSearchResult<T> {
  // Demo labeling follows the records themselves (is_demo in the database), never the
  // provider identity: a result set is "demo" only when every returned
  // record is a demonstration record.
  const demo = items.length > 0 && items.every((item) => item.provenance.isDemo);
  return {
    provider,
    demo,
    total,
    page,
    perPage: PER_PAGE,
    totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
    items,
  };
}

async function fillRelations(
  db: DbClient,
  works: Work[],
): Promise<Work[]> {
  if (works.length === 0) return works;
  const ids = works.map((w) => w.id);
  const placeholders = ids.map(() => "?").join(", ");

  const authorsRes = await db
    .prepare(
      `SELECT work_id, author_id FROM work_authors WHERE work_id IN (${placeholders}) ORDER BY position ASC`,
    )
    .bind(...ids)
    .all();
  const institutionsRes = await db
    .prepare(
      `SELECT work_id, institution_id FROM work_institutions WHERE work_id IN (${placeholders}) ORDER BY position ASC`,
    )
    .bind(...ids)
    .all();

  const byWork = (rows: unknown, key: "author_id" | "institution_id") => {
    const map = new Map<string, string[]>();
    for (const row of (rows as Array<Record<string, unknown>>) ?? []) {
      const workId = String(row.work_id);
      const list = map.get(workId) ?? [];
      list.push(String(row[key]));
      map.set(workId, list);
    }
    return map;
  };
  const authors = byWork(authorsRes.results, "author_id");
  const institutions = byWork(institutionsRes.results, "institution_id");

  return works.map((work) => ({
    ...work,
    authorIds: authors.get(work.id) ?? [],
    institutionIds: institutions.get(work.id) ?? [],
  }));
}

function workFrom() {
  return `FROM (SELECT * FROM works WHERE ${referenceYearSql("year")}) w
       LEFT JOIN source_records sr ON sr.id = w.source_record_id`;
}

export const dbProvider: AcademicDataProvider = {
  id: "db",
  name: "EDULIB Database",
  status: "connected",
  docsUrl: "/about#data-sources",
  capabilities: {
    works: true,
    authors: true,
    sources: true,
    institutions: true,
    repositories: true,
    citations: true,
    verifiedFullText: false,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const db = await ensureDb();
    const page = query.page ?? 1;
    const filters = query.filters ?? {};

    const where: string[] = [];
    const values: unknown[] = [];
    for (const token of tokensOf(query.query)) {
      const like = `%${token}%`;
      where.push(`(LOWER(w.title) LIKE ? OR LOWER(COALESCE(w.abstract, '')) LIKE ?)`);
      values.push(like, like);
    }
    const first = (key: string) => {
      const value = filters[key];
      return Array.isArray(value) ? value[0] : value;
    };
    if (first("year")) {
      if (isRecentPublication(first("year"))) {
        where.push("w.year = ?");
        values.push(Number(first("year")));
      } else where.push("1 = 0");
    }
    const type = first("ptype") ?? first("type");
    if (type) {
      where.push("w.type = ?");
      values.push(type);
    }
    if (first("language")) {
      where.push("w.language = ?");
      values.push(first("language"));
    }
    if (first("field")) {
      where.push("w.field = ?");
      values.push(first("field"));
    }
    if (first("oa") === "open") {
      where.push("w.oa_status = 'open'");
    }
    if (first("source")) {
      where.push("w.source_id = ?");
      values.push(first("source"));
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const totalRow = (await db
      .prepare(`SELECT COUNT(*) AS total ${workFrom()} ${whereSql}`)
      .bind(...values)
      .first()) as { total?: number } | null;
    const total = Number(totalRow?.total ?? 0);

    const rowsRes = await db
      .prepare(
        `SELECT w.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         ${workFrom()} ${whereSql}
         ORDER BY w.year DESC, w.publication_date DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...values, PER_PAGE, (page - 1) * PER_PAGE)
      .all();

    const works = ((rowsRes.results ?? []) as Array<Record<string, unknown>>).map(
      mapWorkRow,
    );
    const items = await fillRelations(db, works);
    return wrap(items, total, page, this.id);
  },
  async getWork(id: string) {
    const db = await ensureDb();
    const row = (await db
      .prepare(
        `SELECT w.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         ${workFrom()} WHERE w.id = ?`,
      )
      .bind(id)
      .first()) as Record<string, unknown> | null;
    if (!row) return null;
    const [work] = await fillRelations(db, [mapWorkRow(row)]);
    return work ?? null;
  },
  async searchAuthors(query: ProviderSearchQuery) {
    const db = await ensureDb();
    const page = query.page ?? 1;
    const like = `%${query.query.toLowerCase()}%`;

    const totalRow = (await db
      .prepare("SELECT COUNT(*) AS total FROM authors WHERE LOWER(name) LIKE ?")
      .bind(like)
      .first()) as { total?: number } | null;

    const rowsRes = await db
      .prepare(
        `SELECT a.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM authors a
         LEFT JOIN source_records sr ON sr.id = a.source_record_id
         WHERE LOWER(a.name) LIKE ? ORDER BY a.name ASC LIMIT ? OFFSET ?`,
      )
      .bind(like, PER_PAGE, (page - 1) * PER_PAGE)
      .all();
    const rows = (rowsRes.results ?? []) as Array<Record<string, unknown>>;

    const items: Author[] = [];
    for (const row of rows) {
      const affRes = await db
        .prepare(
          "SELECT institution_id FROM author_affiliations WHERE author_id = ? ORDER BY position ASC",
        )
        .bind(String(row.id))
        .all();
      items.push({
        id: String(row.id),
        name: String(row.name),
        orcid: row.orcid ? String(row.orcid) : "",
        affiliationIds: ((affRes.results ?? []) as Array<Record<string, unknown>>).map(
          (r) => String(r.institution_id),
        ),
        topics: JSON.parse(String(row.topics ?? "[]")) as string[],
        provenance: mapProvenance(row),
      });
    }
    return wrap(items, Number(totalRow?.total ?? 0), page, this.id);
  },
  async searchSources(query: ProviderSearchQuery) {
    const db = await ensureDb();
    const page = query.page ?? 1;
    const like = `%${query.query.toLowerCase()}%`;

    const totalRow = (await db
      .prepare("SELECT COUNT(*) AS total FROM sources WHERE LOWER(name) LIKE ?")
      .bind(like)
      .first()) as { total?: number } | null;

    const rowsRes = await db
      .prepare(
        `SELECT s.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM sources s
         LEFT JOIN source_records sr ON sr.id = s.source_record_id
         WHERE LOWER(s.name) LIKE ? ORDER BY s.name ASC LIMIT ? OFFSET ?`,
      )
      .bind(like, PER_PAGE, (page - 1) * PER_PAGE)
      .all();

    const items: Source[] = ((rowsRes.results ?? []) as Array<Record<string, unknown>>).map(
      (row) => ({
        id: String(row.id),
        name: String(row.name),
        issn: row.issn ? String(row.issn) : "",
        eissn: row.eissn ? String(row.eissn) : "",
        publisher: row.publisher ? String(row.publisher) : "",
        country: row.country ? String(row.country) : "",
        field: (String(row.field) as Source["field"]) ?? "library",
        openAccess: (row.open_access as Source["openAccess"]) ?? "unknown",
        website: row.website ? String(row.website) : "",
        description: {
          en: String(row.description_en ?? ""),
          id: String(row.description_id ?? ""),
        },
        provenance: mapProvenance(row),
      }),
    );
    return wrap(items, Number(totalRow?.total ?? 0), page, this.id);
  },
  async searchInstitutions(query: ProviderSearchQuery) {
    const db = await ensureDb();
    const page = query.page ?? 1;
    const like = `%${query.query.toLowerCase()}%`;

    const totalRow = (await db
      .prepare(
        "SELECT COUNT(*) AS total FROM institutions WHERE LOWER(name) LIKE ? OR LOWER(short_name) LIKE ?",
      )
      .bind(like, like)
      .first()) as { total?: number } | null;

    const rowsRes = await db
      .prepare(
        `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM institutions i
         LEFT JOIN source_records sr ON sr.id = i.source_record_id
         WHERE LOWER(i.name) LIKE ? OR LOWER(i.short_name) LIKE ?
         ORDER BY i.name ASC LIMIT ? OFFSET ?`,
      )
      .bind(like, like, PER_PAGE, (page - 1) * PER_PAGE)
      .all();

    const items: Institution[] = (
      (rowsRes.results ?? []) as Array<Record<string, unknown>>
    ).map(mapInstitution);
    return wrap(items, Number(totalRow?.total ?? 0), page, this.id);
  },
  async searchRepositories(query: ProviderSearchQuery) {
    const db = await ensureDb();
    const page = query.page ?? 1;
    const like = `%${query.query.toLowerCase()}%`;
    const where =
      "(LOWER(r.repository_name) LIKE ? OR LOWER(i.name) LIKE ? OR LOWER(i.short_name) LIKE ?)";

    const from = `FROM repositories r JOIN institutions i ON i.id = r.institution_id
         LEFT JOIN source_records sr ON sr.id = r.source_record_id`;

    const totalRow = (await db
      .prepare(`SELECT COUNT(*) AS total ${from} WHERE ${where}`)
      .bind(like, like, like)
      .first()) as { total?: number } | null;

    const rowsRes = await db
      .prepare(
        `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         ${from} WHERE ${where}
         ORDER BY r.publications_count DESC LIMIT ? OFFSET ?`,
      )
      .bind(like, like, like, PER_PAGE, (page - 1) * PER_PAGE)
      .all();

    const items: Repository[] = (
      (rowsRes.results ?? []) as Array<Record<string, unknown>>
    ).map(mapRepository);
    return wrap(items, Number(totalRow?.total ?? 0), page, this.id);
  },
};
