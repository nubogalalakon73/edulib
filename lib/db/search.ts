import { cache } from "react";
import { isRecentPublication, referenceYearSql } from "@/lib/reference-policy";
import {
  searchLiveWorks,
  getLiveWorkDetail,
  searchLiveSources,
  getLiveSourceDetail,
  searchLiveAuthors,
  searchLiveInstitutions,
  getLiveAuthorDetail,
  getLiveInstitutionDetail,
} from "@/lib/providers/live";
import { getCatalogMode } from "@/lib/catalog-mode";
import { getDb, type DbClient } from "@/lib/db";
import {
  fetchWorkCards,
  mapInstitution,
  mapProvenance,
  mapRepository,
  mapWorkRow,
} from "@/lib/db/repositories";
import {
  FIELD_ORDER,
  PER_PAGE,
  WORK_TYPE_ORDER,
  pageCount,
  clampPage,
  paramInt,
  paramOne,
  parseWorkFilters,
  tokenize,
  workFilterCount,
  type EntityResult,
  type Facet,
  type WorkCardData,
  type WorkSearchResult,
} from "@/lib/queries";
import type {
  Author,
  Institution,
  Repository,
  SearchParams,
  Source,
  Work,
} from "@/lib/types";

/**
 * Database-backed equivalents of the lib/queries search functions.
 * Every function returns null when DATABASE_URL is not configured, so pages
 * can fall back to the bundled dataset explicitly. When the database is
 * connected, these are the primary search source.
 */

function like(value: string): string {
  return `%${value.toLowerCase()}%`;
}

/** EDULIB_DATA_PROVIDER=openalex makes live OpenAlex primary on the search pages too. */
function liveOnlyRequested(): boolean {
  const value = (process.env.EDULIB_DATA_PROVIDER ?? "").toLowerCase();
  return value === "openalex" || value === "live" || value === "live-discovery";
}

async function fillWorkRelations(db: DbClient, works: Work[]): Promise<Work[]> {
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

  const group = (rows: unknown, key: string) => {
    const map = new Map<string, string[]>();
    for (const row of (rows as Array<Record<string, unknown>>) ?? []) {
      const workId = String(row.work_id);
      const list = map.get(workId) ?? [];
      list.push(String(row[key]));
      map.set(workId, list);
    }
    return map;
  };
  const authors = group(authorsRes.results, "author_id");
  const institutions = group(institutionsRes.results, "institution_id");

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

function tokenWhere(tokens: string[]): { sql: string; values: unknown[] } {
  const clauses: string[] = [];
  const values: unknown[] = [];
  for (const token of tokens) {
    clauses.push(`(LOWER(w.title) LIKE ? OR LOWER(COALESCE(w.abstract, '')) LIKE ?)`);
    values.push(like(token), like(token));
  }
  return { sql: clauses.join(" AND "), values };
}

export interface DbWorkSearchResult extends WorkSearchResult {
  cards: WorkCardData[];
}

export async function getWorkSearchFromDb(
  params: SearchParams,
): Promise<DbWorkSearchResult | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return searchLiveWorks(params);

  const q = paramOne(params, "q").trim();
  const filters = parseWorkFilters(params);
  if (filters.years.some(year => !isRecentPublication(year))) return searchLiveWorks(params);
  const tokens = tokenize(q);
  const base = tokenWhere(tokens);
  const baseSql = base.sql ? `WHERE ${base.sql}` : "";

  // ---- Facets over the query-matched base set ----
  const facetRows = async (sql: string, values: unknown[]) => {
    const res = await db.prepare(sql).bind(...values).all();
    return ((res.results ?? []) as Array<Record<string, unknown>>)
      .map((row) => ({ value: String(row.value ?? ""), count: Number(row.count ?? 0) }))
      .filter((facet) => facet.value !== "");
  };
  const byOrder = (order: string[]) => (a: Facet, b: Facet) => {
    const ia = order.indexOf(a.value);
    const ib = order.indexOf(b.value);
    return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
  };

  const years = await facetRows(
    `SELECT CAST(w.year AS TEXT) AS value, COUNT(*) AS count ${workFrom()} ${baseSql} GROUP BY w.year ORDER BY w.year DESC`,
    base.values,
  );
  const types = (
    await facetRows(
      `SELECT w.type AS value, COUNT(*) AS count ${workFrom()} ${baseSql} GROUP BY w.type`,
      base.values,
    )
  ).sort(byOrder(WORK_TYPE_ORDER as unknown as string[]));
  const fields = (
    await facetRows(
      `SELECT w.field AS value, COUNT(*) AS count ${workFrom()} ${baseSql} GROUP BY w.field`,
      base.values,
    )
  ).sort(byOrder(FIELD_ORDER as unknown as string[]));
  const countries = await facetRows(
    `SELECT i.country AS value, COUNT(DISTINCT w.id) AS count
     FROM (SELECT * FROM works WHERE ${referenceYearSql("year")}) w
     JOIN work_institutions wi ON wi.work_id = w.id
     JOIN institutions i ON i.id = wi.institution_id
     LEFT JOIN source_records sr ON sr.id = w.source_record_id
     ${baseSql} GROUP BY i.country ORDER BY value ASC`,
    base.values,
  );
  const sourcesFacet = await facetRows(
    `SELECT w.source_id AS value, COUNT(*) AS count ${workFrom()} ${baseSql ? `${baseSql} AND` : "WHERE"} w.source_id IS NOT NULL GROUP BY w.source_id ORDER BY count DESC`,
    base.values,
  );
  const institutionsFacet = await facetRows(
    `SELECT wi.institution_id AS value, COUNT(DISTINCT w.id) AS count
     FROM (SELECT * FROM works WHERE ${referenceYearSql("year")}) w
     JOIN work_institutions wi ON wi.work_id = w.id
     LEFT JOIN source_records sr ON sr.id = w.source_record_id
     ${baseSql} GROUP BY wi.institution_id ORDER BY count DESC`,
    base.values,
  );
  const languages = await facetRows(
    `SELECT w.language AS value, COUNT(*) AS count ${workFrom()} ${baseSql} GROUP BY w.language ORDER BY value ASC`,
    base.values,
  );
  const oaRow = (await db
    .prepare(
      `SELECT COUNT(*) AS count ${workFrom()} ${baseSql ? `${baseSql} AND` : "WHERE"} w.oa_status = 'open' AND w.oa_verified = 1`,
    )
    .bind(...base.values)
    .first()) as { count?: number } | null;

  // ---- Filters ----
  const filterClauses: string[] = [];
  const filterValues: unknown[] = [];
  if (filters.years.length > 0) {
    filterClauses.push(`w.year IN (${filters.years.map(() => "?").join(", ")})`);
    filterValues.push(...filters.years.map((y) => Number.parseInt(y, 10)));
  }
  if (filters.types.length > 0) {
    filterClauses.push(`w.type IN (${filters.types.map(() => "?").join(", ")})`);
    filterValues.push(...filters.types);
  }
  if (filters.oaOnly) {
    filterClauses.push(`w.oa_status = 'open' AND w.oa_verified = 1`);
  }
  if (filters.institutions.length > 0) {
    filterClauses.push(
      `EXISTS (SELECT 1 FROM work_institutions wi WHERE wi.work_id = w.id AND wi.institution_id IN (${filters.institutions.map(() => "?").join(", ")}))`,
    );
    filterValues.push(...filters.institutions);
  }
  if (filters.countries.length > 0) {
    filterClauses.push(
      `EXISTS (SELECT 1 FROM work_institutions wi JOIN institutions i ON i.id = wi.institution_id WHERE wi.work_id = w.id AND i.country IN (${filters.countries.map(() => "?").join(", ")}))`,
    );
    filterValues.push(...filters.countries);
  }
  if (filters.fields.length > 0) {
    filterClauses.push(`w.field IN (${filters.fields.map(() => "?").join(", ")})`);
    filterValues.push(...filters.fields);
  }
  if (filters.sources.length > 0) {
    filterClauses.push(`w.source_id IN (${filters.sources.map(() => "?").join(", ")})`);
    filterValues.push(...filters.sources);
  }
  if (filters.languages.length > 0) {
    filterClauses.push(`w.language IN (${filters.languages.map(() => "?").join(", ")})`);
    filterValues.push(...filters.languages);
  }

  const allClauses = [...(base.sql ? [base.sql] : []), ...filterClauses];
  const allSql = allClauses.length > 0 ? `WHERE ${allClauses.join(" AND ")}` : "";
  const allValues = [...base.values, ...filterValues];

  const requestedSort = paramOne(params, "sort", "relevance");
  const sort = ["relevance", "newest", "oldest", "cited", "alphabetical"].includes(requestedSort)
    ? requestedSort
    : "relevance";
  const orderSql =
    sort === "oldest"
      ? "ORDER BY w.publication_date ASC, w.title ASC"
      : sort === "cited"
        ? "ORDER BY (SELECT COUNT(*) FROM citations c WHERE c.cited_work_id = w.id) DESC, w.year DESC, w.title ASC"
        : sort === "alphabetical"
          ? "ORDER BY w.title ASC"
          : sort === "newest"
            ? "ORDER BY w.publication_date DESC, w.title ASC"
            : q
              ? `ORDER BY (CASE WHEN LOWER(w.title) LIKE ? THEN 0 ELSE 1 END), w.publication_date DESC, w.title ASC`
              : "ORDER BY w.publication_date DESC, w.title ASC";
  const orderValues = sort === "relevance" && q ? [like(q)] : [];

  const totalRow = (await db
    .prepare(`SELECT COUNT(*) AS total ${workFrom()} ${allSql}`)
    .bind(...allValues)
    .first()) as { total?: number } | null;
  const total = Number(totalRow?.total ?? 0);
  // Keep the database as the primary source, but use live OpenAlex when a
  // query has no local matches. Without this, a small database hides the
  // configured live provider completely.
  if (total === 0 && q) return searchLiveWorks(params);
  const totalPages = pageCount(total);
  const page = clampPage(paramInt(params, "page", 1), total);
  const offset = (page - 1) * PER_PAGE;

  const rowsRes = await db
    .prepare(
      `SELECT w.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       ${workFrom()} ${allSql} ${orderSql} LIMIT ? OFFSET ?`,
    )
    .bind(...allValues, ...orderValues, PER_PAGE, offset)
    .all();
  const workRows = (rowsRes.results ?? []) as Array<Record<string, unknown>>;
  const items = await fillWorkRelations(db, workRows.map(mapWorkRow));
  const cards = await fetchWorkCards(db, workRows);

  return {
    q,
    filters,
    base: items,
    items,
    total,
    page,
    totalPages,
    perPage: PER_PAGE,
    sort: sort as WorkSearchResult["sort"],
    facets: {
      years,
      types,
      fields,
      countries,
      sources: sourcesFacet,
      institutions: institutionsFacet,
      languages,
      oaOpen: Number(oaRow?.count ?? 0),
    },
    activeFilterCount: workFilterCount(filters),
    cards,
  };
}

/* ------------------------------------------------------------------ */
/*                        Entity search (SQL)                          */
/* ------------------------------------------------------------------ */

function entityPage<T>(
  items: T[],
  total: number,
  page: number,
): EntityResult<T> {
  return {
    items,
    total,
    page,
    perPage: PER_PAGE,
    totalPages: pageCount(total),
  };
}

function sortParams(params: SearchParams): { alphabetical: boolean; page: number } {
  return {
    alphabetical: paramOne(params, "sort") === "alphabetical",
    page: Math.max(1, paramInt(params, "page", 1)),
  };
}

export async function getAuthorSearchFromDb(
  params: SearchParams,
): Promise<EntityResult<Author> | null> {
  const q = paramOne(params, "q").trim();
  const live = await searchLiveAuthors(params);
  if (live.dataMode === "live" && live.total > 0) return live;
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return live;
  const tokens = tokenize(q);
  const { alphabetical, page } = sortParams(params);

  const clauses: string[] = [];
  const values: unknown[] = [];
  for (const token of tokens) {
    clauses.push(`(LOWER(a.name) LIKE ? OR LOWER(COALESCE(a.topics, '')) LIKE ?)`);
    values.push(like(token), like(`"${token}`));
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const orderSql = alphabetical
    ? "ORDER BY a.name ASC"
    : q
      ? `ORDER BY (CASE WHEN LOWER(a.name) LIKE ? THEN 0 ELSE 1 END), a.name ASC`
      : "ORDER BY a.name ASC";
  const orderValues = !alphabetical && q ? [like(q)] : [];

  const totalRow = (await db
    .prepare(`SELECT COUNT(*) AS total FROM authors a ${whereSql}`)
    .bind(...values)
    .first()) as { total?: number } | null;
  const total = Number(totalRow?.total ?? 0);
  if (total === 0 && q) return live;
  const safePage = clampPage(page, total);

  const rowsRes = await db
    .prepare(
      `SELECT a.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM authors a
       LEFT JOIN source_records sr ON sr.id = a.source_record_id
       ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
    )
    .bind(...values, ...orderValues, PER_PAGE, (safePage - 1) * PER_PAGE)
    .all();

  const items: Author[] = [];
  for (const row of (rowsRes.results ?? []) as Array<Record<string, unknown>>) {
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
  return entityPage(items, total, safePage);
}

export async function getSourceSearchFromDb(
  params: SearchParams,
): Promise<EntityResult<Source> | null> {
  const q = paramOne(params, "q").trim();
  const live = await searchLiveSources(params);
  if (live.dataMode === "live" && live.total > 0) return live;
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return live;
  const tokens = tokenize(q);
  const { alphabetical, page } = sortParams(params);

  const clauses: string[] = [];
  const values: unknown[] = [];
  for (const token of tokens) {
    clauses.push(
      `(LOWER(s.name) LIKE ? OR LOWER(COALESCE(s.publisher, '')) LIKE ? OR LOWER(COALESCE(s.issn, '')) LIKE ? OR LOWER(COALESCE(s.eissn, '')) LIKE ?)`,
    );
    values.push(like(token), like(token), like(token), like(token));
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const orderSql = alphabetical
    ? "ORDER BY s.name ASC"
    : q
      ? `ORDER BY (CASE WHEN LOWER(s.name) LIKE ? THEN 0 ELSE 1 END), s.name ASC`
      : "ORDER BY s.name ASC";
  const orderValues = !alphabetical && q ? [like(q)] : [];

  const totalRow = (await db
    .prepare(`SELECT COUNT(*) AS total FROM sources s ${whereSql}`)
    .bind(...values)
    .first()) as { total?: number } | null;
  const total = Number(totalRow?.total ?? 0);
  if (total === 0 && q) return live;
  const safePage = clampPage(page, total);

  const rowsRes = await db
    .prepare(
      `SELECT s.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM sources s
       LEFT JOIN source_records sr ON sr.id = s.source_record_id
       ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
    )
    .bind(...values, ...orderValues, PER_PAGE, (safePage - 1) * PER_PAGE)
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
  return entityPage(items, total, safePage);
}

export async function getInstitutionSearchFromDb(
  params: SearchParams,
): Promise<EntityResult<Institution> | null> {
  const q = paramOne(params, "q").trim();
  const live = await searchLiveInstitutions(params);
  if (live.dataMode === "live" && live.total > 0) return live;
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return live;
  const tokens = tokenize(q);
  const { alphabetical, page } = sortParams(params);

  const clauses: string[] = [];
  const values: unknown[] = [];
  for (const token of tokens) {
    clauses.push(
      `(LOWER(i.name) LIKE ? OR LOWER(i.short_name) LIKE ? OR LOWER(i.city) LIKE ? OR LOWER(COALESCE(i.province, '')) LIKE ? OR LOWER(i.country) LIKE ?)`,
    );
    values.push(like(token), like(token), like(token), like(token), like(token));
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const orderSql = alphabetical
    ? "ORDER BY i.name ASC"
    : q
      ? `ORDER BY (CASE WHEN LOWER(i.name) LIKE ? THEN 0 ELSE 1 END), i.name ASC`
      : "ORDER BY i.name ASC";
  const orderValues = !alphabetical && q ? [like(q)] : [];

  const totalRow = (await db
    .prepare(`SELECT COUNT(*) AS total FROM institutions i ${whereSql}`)
    .bind(...values)
    .first()) as { total?: number } | null;
  const total = Number(totalRow?.total ?? 0);
  if (total === 0 && q) return live;
  const safePage = clampPage(page, total);

  const rowsRes = await db
    .prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id
       ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
    )
    .bind(...values, ...orderValues, PER_PAGE, (safePage - 1) * PER_PAGE)
    .all();

  const items = ((rowsRes.results ?? []) as Array<Record<string, unknown>>).map(
    mapInstitution,
  );
  return entityPage(items, total, safePage);
}

/* ------------------------------------------------------------------ */
/*                  Counts, stats, and demo detection                  */
/* ------------------------------------------------------------------ */

export interface SearchCounts {
  works: number;
  authors: number;
  sources: number;
  institutions: number;
  repositories: number;
}

export async function getSearchCountsFromDb(q: string): Promise<SearchCounts | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return null;
  const tokens = tokenize(q);

  const countWhere = (fields: string[]) => {
    const clauses: string[] = [];
    const values: unknown[] = [];
    for (const token of tokens) {
      clauses.push(`(${fields.map((f) => `LOWER(${f}) LIKE ?`).join(" OR ")})`);
      values.push(...fields.map(() => like(token)));
    }
    return {
      sql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
      values,
    };
  };

  const count = async (sql: string, values: unknown[]) => {
    const row = (await db.prepare(sql).bind(...values).first()) as {
      total?: number;
    } | null;
    return Number(row?.total ?? 0);
  };

  const worksWhere = countWhere(["w.title", "COALESCE(w.abstract, '')"]);
  const authorsWhere = countWhere(["a.name"]);
  const sourcesWhere = countWhere(["s.name", "COALESCE(s.publisher, '')"]);
  const institutionsWhere = countWhere(["i.name", "i.short_name", "i.city"]);
  const repositoriesWhere = countWhere([
    "r.repository_name",
    "i.name",
    "i.short_name",
    "r.city",
  ]);

  const [works, authors, sources, institutions, repositories] = await Promise.all([
    count(`SELECT COUNT(*) AS total FROM (SELECT * FROM works WHERE ${referenceYearSql("year")}) w ${worksWhere.sql}`, worksWhere.values),
    count(`SELECT COUNT(*) AS total FROM authors a ${authorsWhere.sql}`, authorsWhere.values),
    count(`SELECT COUNT(*) AS total FROM sources s ${sourcesWhere.sql}`, sourcesWhere.values),
    count(
      `SELECT COUNT(*) AS total FROM institutions i ${institutionsWhere.sql}`,
      institutionsWhere.values,
    ),
    count(
      `SELECT COUNT(*) AS total FROM repositories r JOIN institutions i ON i.id = r.institution_id ${repositoriesWhere.sql}`,
      repositoriesWhere.values,
    ),
  ]);

  return { works, authors, sources, institutions, repositories };
}

export interface DatasetStats {
  works: number;
  authors: number;
  sources: number;
  repositories: number;
}

export async function getDatasetStatsFromDb(): Promise<DatasetStats | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return null;
  const count = async (table: string) => {
    const row = (await db
      .prepare(table === "works"
        ? `SELECT COUNT(*) AS total FROM works WHERE ${referenceYearSql("year")}`
        : table === "authors"
          ? `SELECT COUNT(DISTINCT wa.author_id) AS total FROM work_authors wa JOIN works w ON w.id = wa.work_id WHERE ${referenceYearSql()}`
          : table === "sources"
            ? `SELECT COUNT(DISTINCT source_id) AS total FROM works WHERE ${referenceYearSql("year")}`
            : `SELECT COUNT(*) AS total FROM ${table}`)
      .first()) as { total?: number } | null;
    return Number(row?.total ?? 0);
  };
  const [works, authors, sources, repositories] = await Promise.all([
    count("works"),
    count("authors"),
    count("sources"),
    count("repositories"),
  ]);
  return { works, authors, sources, repositories };
}

/**
 * True when the database serves at least one non-demo work (the UI can drop
 * demo labeling), false when it holds only demo records, null when no
 * database is configured.
 */
export async function hasRealWorksFromDb(): Promise<boolean | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return null;
  try {
    const row = (await db
      .prepare(`SELECT COUNT(*) AS total FROM works WHERE is_demo = 0 AND ${referenceYearSql("year")}`)
      .first()) as { total?: number } | null;
    return Number(row?.total ?? 0) > 0;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/*                        Detail loaders (SQL)                         */
/* ------------------------------------------------------------------ */

function mapAuthorRow(row: Record<string, unknown>, affiliationIds: string[]): Author {
  return {
    id: String(row.id),
    name: String(row.name),
    orcid: row.orcid ? String(row.orcid) : "",
    affiliationIds,
    topics: JSON.parse(String(row.topics ?? "[]")) as string[],
    provenance: mapProvenance(row),
  };
}

function mapSourceRow(row: Record<string, unknown>): Source {
  return {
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
  };
}

function workSelect() {
  return `SELECT w.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       ${workFrom()}`;
}

async function worksByIds(
  db: DbClient,
  ids: string[],
): Promise<Array<Record<string, unknown>>> {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => "?").join(", ");
  const res = await db
    .prepare(`${workSelect()} WHERE w.id IN (${placeholders})`)
    .bind(...ids)
    .all();
  return (res.results ?? []) as Array<Record<string, unknown>>;
}

async function cardsByWorkId(
  db: DbClient,
  rows: Array<Record<string, unknown>>,
): Promise<Map<string, WorkCardData>> {
  const cards = await fetchWorkCards(db, rows);
  return new Map(cards.map((card) => [card.id, card]));
}

export interface WorkDetailData {
  work: Work;
  authors: Author[];
  institutions: Institution[];
  source: Source | null;
  repository: Repository | null;
  citingWorks: Work[];
  referencedWorks: Work[];
  relatedWorks: Work[];
  citedByCount: number;
  countries: string[];
  authorsByWorkId: Map<string, { id: string; name: string }[]>;
  citedByCountById: Map<string, number>;
  sourceNameById: Map<string, string>;
  institutionNameById: Map<string, string>;
}

/**
 * One work page asks for the same detail three times in a request (metadata,
 * JSON-LD wrapper and body). cache() keeps that to one database round trip.
 */
export const getWorkDetailFromDb = cache(loadWorkDetailFromDb);

async function loadWorkDetailFromDb(id: string): Promise<WorkDetailData | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return getLiveWorkDetail(id);

  const workRow = (await db
    .prepare(`${workSelect()} WHERE w.id = ?`)
    .bind(id)
    .first()) as Record<string, unknown> | null;
  if (!workRow) return getLiveWorkDetail(id);

  const [work] = await fillWorkRelations(db, [mapWorkRow(workRow)]);

  const authorRowsRes = await db
    .prepare(
      `SELECT a.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM work_authors wa
       JOIN authors a ON a.id = wa.author_id
       LEFT JOIN source_records sr ON sr.id = a.source_record_id
       WHERE wa.work_id = ? ORDER BY wa.position ASC`,
    )
    .bind(id)
    .all();
  const authors: Author[] = [];
  for (const row of (authorRowsRes.results ?? []) as Array<Record<string, unknown>>) {
    const affRes = await db
      .prepare(
        "SELECT institution_id FROM author_affiliations WHERE author_id = ? ORDER BY position ASC",
      )
      .bind(String(row.id))
      .all();
    authors.push(
      mapAuthorRow(
        row,
        ((affRes.results ?? []) as Array<Record<string, unknown>>).map((r) =>
          String(r.institution_id),
        ),
      ),
    );
  }

  const institutionRowsRes = await db
    .prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM work_institutions wi
       JOIN institutions i ON i.id = wi.institution_id
       LEFT JOIN source_records sr ON sr.id = i.source_record_id
       WHERE wi.work_id = ? ORDER BY wi.position ASC`,
    )
    .bind(id)
    .all();
  const institutions = (
    (institutionRowsRes.results ?? []) as Array<Record<string, unknown>>
  ).map(mapInstitution);

  let source: Source | null = null;
  if (work.sourceId) {
    const sourceRow = (await db
      .prepare(
        `SELECT s.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM sources s
         LEFT JOIN source_records sr ON sr.id = s.source_record_id
         WHERE s.id = ?`,
      )
      .bind(work.sourceId)
      .first()) as Record<string, unknown> | null;
    if (sourceRow) source = mapSourceRow(sourceRow);
  }

  let repository: Repository | null = null;
  if (work.repositoryId) {
    const repoRow = (await db
      .prepare(
        `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM repositories r
         LEFT JOIN source_records sr ON sr.id = r.source_record_id
         WHERE r.id = ?`,
      )
      .bind(work.repositoryId)
      .first()) as Record<string, unknown> | null;
    if (repoRow) repository = mapRepository(repoRow);
  }

  const citingRes = await db
    .prepare("SELECT citing_work_id AS id FROM citations WHERE cited_work_id = ?")
    .bind(id)
    .all();
  const referencedRes = await db
    .prepare("SELECT cited_work_id AS id FROM citations WHERE citing_work_id = ?")
    .bind(id)
    .all();
  const citingIds = ((citingRes.results ?? []) as Array<Record<string, unknown>>).map((r) => String(r.id));
  const referencedIds = ((referencedRes.results ?? []) as Array<Record<string, unknown>>).map((r) => String(r.id));

  const relatedRes = await db
    .prepare(
      `${workSelect()} WHERE w.id != ? AND w.field = ? ORDER BY w.publication_date DESC LIMIT 4`,
    )
    .bind(id, work.field)
    .all();
  const relatedRows = (relatedRes.results ?? []) as Array<Record<string, unknown>>;

  const citingRows = await worksByIds(db, citingIds);
  const referencedRows = await worksByIds(db, referencedIds);
  const allExtraRows = [...citingRows, ...referencedRows, ...relatedRows];
  const extraWorks = await fillWorkRelations(db, allExtraRows.map(mapWorkRow));
  const byId = new Map(extraWorks.map((w) => [w.id, w]));
  const citingWorks = citingIds.map((cid) => byId.get(cid)).filter((w): w is Work => Boolean(w));
  const referencedWorks = referencedIds.map((cid) => byId.get(cid)).filter((w): w is Work => Boolean(w));
  const relatedWorks = relatedRows.map((row) => byId.get(String(row.id))).filter((w): w is Work => Boolean(w));

  // Name maps for every work shown on the page.
  const shownWorks = [work, ...citingWorks, ...referencedWorks, ...relatedWorks];
  const shownIds = shownWorks.map((w) => w.id);
  const cards = await cardsByWorkId(db, [
    workRow,
    ...citingRows,
    ...referencedRows,
    ...relatedRows,
  ]);
  const authorsByWorkId = new Map(
    shownWorks.map((w) => [
      w.id,
      cards.get(w.id)?.authors ?? [],
    ]),
  );
  const sourceNameById = new Map(
    shownWorks.map((w) => [w.sourceId, cards.get(w.id)?.sourceName ?? ""]),
  );
  const citedByCountById = new Map(
    shownWorks.map((w) => [w.id, cards.get(w.id)?.citedByCount ?? 0]),
  );
  const institutionNameById = new Map<string, string>();
  for (const institution of institutions) {
    institutionNameById.set(institution.id, institution.name);
  }
  for (const author of authors) {
    for (const affiliationId of author.affiliationIds) {
      if (institutionNameById.has(affiliationId)) continue;
      const row = (await db
        .prepare("SELECT name FROM institutions WHERE id = ?")
        .bind(affiliationId)
        .first()) as { name?: string } | null;
      if (row?.name) institutionNameById.set(affiliationId, String(row.name));
    }
  }

  return {
    work,
    authors,
    institutions,
    source,
    repository,
    citingWorks,
    referencedWorks,
    relatedWorks,
    citedByCount: citingWorks.length,
    countries: Array.from(new Set(institutions.map((i) => i.country).filter(Boolean))),
    authorsByWorkId,
    citedByCountById,
    sourceNameById,
    institutionNameById,
  };
}

export interface AuthorDetailData {
  author: Author;
  works: Work[];
  citations: number;
  openAccessCount: number;
  coAuthors: Author[];
  institutionNameById: Map<string, string>;
  cardsByWorkId: Map<string, WorkCardData>;
  dataNotice?: string;
}

export async function getAuthorDetailFromDb(id: string): Promise<AuthorDetailData | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return getLiveAuthorDetail(id);

  const authorRow = (await db
    .prepare(
      `SELECT a.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM authors a
       LEFT JOIN source_records sr ON sr.id = a.source_record_id
       WHERE a.id = ?`,
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  if (!authorRow) return getLiveAuthorDetail(id);

  const affRes = await db
    .prepare(
      "SELECT institution_id FROM author_affiliations WHERE author_id = ? ORDER BY position ASC",
    )
    .bind(id)
    .all();
  const affiliationIds = ((affRes.results ?? []) as Array<Record<string, unknown>>).map(
    (r) => String(r.institution_id),
  );
  const author = mapAuthorRow(authorRow, affiliationIds);

  const workRowsRes = await db
    .prepare(
      `${workSelect()}
       JOIN work_authors wa ON wa.work_id = w.id
       WHERE wa.author_id = ? ORDER BY w.publication_date DESC`,
    )
    .bind(id)
    .all();
  const workRows = (workRowsRes.results ?? []) as Array<Record<string, unknown>>;
  const works = await fillWorkRelations(db, workRows.map(mapWorkRow));
  const cards = await cardsByWorkId(db, workRows);

  let citations = 0;
  for (const card of cards.values()) citations += card.citedByCount;
  const openAccessCount = works.filter((w) => w.oa === "open" && w.oaVerified).length;

  // Co-authors ranked by shared works.
  const coAuthorIds: string[] = [];
  const seen = new Set<string>();
  for (const work of works) {
    for (const coId of work.authorIds) {
      if (coId !== id && !seen.has(coId)) {
        seen.add(coId);
        coAuthorIds.push(coId);
      }
    }
  }
  const coAuthors: Author[] = [];
  for (const coId of coAuthorIds.slice(0, 50)) {
    const row = (await db
      .prepare(
        `SELECT a.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM authors a
         LEFT JOIN source_records sr ON sr.id = a.source_record_id
         WHERE a.id = ?`,
      )
      .bind(coId)
      .first()) as Record<string, unknown> | null;
    if (!row) continue;
    const coAff = await db
      .prepare(
        "SELECT institution_id FROM author_affiliations WHERE author_id = ? ORDER BY position ASC",
      )
      .bind(coId)
      .all();
    coAuthors.push(
      mapAuthorRow(
        row,
        ((coAff.results ?? []) as Array<Record<string, unknown>>).map((r) =>
          String(r.institution_id),
        ),
      ),
    );
  }

  const institutionNameById = new Map<string, string>();
  for (const affiliationId of affiliationIds) {
    const row = (await db
      .prepare("SELECT name FROM institutions WHERE id = ?")
      .bind(affiliationId)
      .first()) as { name?: string } | null;
    if (row?.name) institutionNameById.set(affiliationId, String(row.name));
  }

  return { author, works, citations, openAccessCount, coAuthors, institutionNameById, cardsByWorkId: cards };
}

export interface SourceDetailData {
  source: Source;
  metrics: {
    works: Work[];
    citations: number;
    openAccess: number;
    oaShare: number;
    activePeriod: string;
  };
  cardsByWorkId: Map<string, WorkCardData>;
  totalWorks?: number;
  page?: number;
  perPage?: number;
  totalPages?: number;
}

export async function getSourceDetailFromDb(id: string, params: SearchParams = {}): Promise<SourceDetailData | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return getLiveSourceDetail(id, params);

  const sourceRow = (await db
    .prepare(
      `SELECT s.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM sources s
       LEFT JOIN source_records sr ON sr.id = s.source_record_id
       WHERE s.id = ?`,
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  if (!sourceRow) return getLiveSourceDetail(id, params);

  const workRowsRes = await db
    .prepare(`${workSelect()} WHERE w.source_id = ? ORDER BY w.publication_date DESC`)
    .bind(id)
    .all();
  const workRows = (workRowsRes.results ?? []) as Array<Record<string, unknown>>;
  const works = await fillWorkRelations(db, workRows.map(mapWorkRow));
  const cards = await cardsByWorkId(db, workRows);

  let citations = 0;
  for (const card of cards.values()) citations += card.citedByCount;
  const openAccess = works.filter((w) => w.oa === "open" && w.oaVerified).length;
  const years = works.map((w) => w.year);

  return {
    source: mapSourceRow(sourceRow),
    metrics: {
      works,
      citations,
      openAccess,
      oaShare: works.length ? Math.round((openAccess / works.length) * 100) : 0,
      activePeriod: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—",
    },
    cardsByWorkId: cards,
  };
}

export interface InstitutionDetailData {
  institution: Institution;
  metrics: {
    works: Work[];
    authors: Author[];
    citations: number;
    fields: string[];
  };
  repository: Repository | null;
  repositoryWorksCount: number;
  authorWorksCountById: Map<string, number>;
  cardsByWorkId: Map<string, WorkCardData>;
  dataNotice?: string;
}

export async function getInstitutionDetailFromDb(
  id: string,
): Promise<InstitutionDetailData | null> {
  const db = !liveOnlyRequested() && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return getLiveInstitutionDetail(id);

  const institutionRow = (await db
    .prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id
       WHERE i.id = ?`,
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  if (!institutionRow) return getLiveInstitutionDetail(id);
  const institution = mapInstitution(institutionRow);

  const workRowsRes = await db
    .prepare(
      `${workSelect()}
       JOIN work_institutions wi ON wi.work_id = w.id
       WHERE wi.institution_id = ? ORDER BY w.publication_date DESC`,
    )
    .bind(id)
    .all();
  const workRows = (workRowsRes.results ?? []) as Array<Record<string, unknown>>;
  const works = await fillWorkRelations(db, workRows.map(mapWorkRow));
  const cards = await cardsByWorkId(db, workRows);

  let citations = 0;
  for (const card of cards.values()) citations += card.citedByCount;

  const authorIds = Array.from(new Set(works.flatMap((w) => w.authorIds)));
  const authors: Author[] = [];
  for (const authorId of authorIds.slice(0, 100)) {
    const row = (await db
      .prepare(
        `SELECT a.*, sr.provider AS source_provider, sr.id AS source_record_id,
                sr.fetched_at AS source_fetched_at
         FROM authors a
         LEFT JOIN source_records sr ON sr.id = a.source_record_id
         WHERE a.id = ?`,
      )
      .bind(authorId)
      .first()) as Record<string, unknown> | null;
    if (!row) continue;
    const affRes = await db
      .prepare(
        "SELECT institution_id FROM author_affiliations WHERE author_id = ? ORDER BY position ASC",
      )
      .bind(authorId)
      .all();
    authors.push(
      mapAuthorRow(
        row,
        ((affRes.results ?? []) as Array<Record<string, unknown>>).map((r) =>
          String(r.institution_id),
        ),
      ),
    );
  }

  const repoRow = (await db
    .prepare(
      `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM repositories r
       LEFT JOIN source_records sr ON sr.id = r.source_record_id
       WHERE r.institution_id = ? LIMIT 1`,
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  const repository = repoRow ? mapRepository(repoRow) : null;

  let repositoryWorksCount = 0;
  if (repository) {
    const countRow = (await db
      .prepare(`SELECT COUNT(*) AS total FROM works WHERE repository_id = ? AND ${referenceYearSql("year")}`)
      .bind(repository.id)
      .first()) as { total?: number } | null;
    repositoryWorksCount = Number(countRow?.total ?? 0);
  }

  const authorWorksCountById = new Map<string, number>();
  for (const work of works) {
    for (const authorId of work.authorIds) {
      authorWorksCountById.set(authorId, (authorWorksCountById.get(authorId) ?? 0) + 1);
    }
  }

  return {
    institution,
    metrics: {
      works,
      authors,
      citations,
      fields: Array.from(new Set(works.map((w) => w.field))),
    },
    repository,
    repositoryWorksCount,
    authorWorksCountById,
    cardsByWorkId: cards,
  };
}
