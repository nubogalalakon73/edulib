import { enrichRepository, enrichRepositoryInstitution } from "@/lib/repositories/metadata";
import { getRepositoryWorksFromOpenAlex } from "@/lib/repositories/publications";
import { searchLiveRepositories, getLiveRepositoryDetail } from "@/lib/providers/live";
import { getReferenceWindow } from "@/lib/reference-policy";
import { isRecentPublication, referenceYearSql } from "@/lib/reference-policy";
import { repositories as cachedRepositories, institutions as cachedInstitutions, getRepositoryBySlug } from "@/lib/data";
import { getCatalogMode } from "@/lib/catalog-mode";
import { getDb } from "./index";
import type {
  Repository,
  Institution,
  InstitutionType,
  FieldKey,
  OaiStatus,
  SearchParams,
  Work,
  WorkType,
} from "@/lib/types";
import {
  normalize,
  tokenize,
  paramValues,
  paramOne,
  paramInt,
  pageCount,
  clampPage,
  PER_PAGE,
  type RepositorySearchResult,
  type RepoFilters,
  type RepoFacets,
  type RepoSort,
  type WorkCardData,
  WORK_TYPE_ORDER,
  REPO_SORTS,
  parseRepoFilters,
  repoFilterCount,
  applyRepoFilters,
  sortRepositories,
  getRepoFacets,
  searchRepositoriesBase,
  getRepositorySearch,
} from "@/lib/queries";

export function mapProvenance(row: Record<string, unknown>) {
  const isDemo = Number(row.is_demo) === 1;
  return {
    provider: String(row.source_provider ?? (isDemo ? "edulib-sample" : "unknown")),
    sourceRecordId: String(row.source_record_id ?? `${isDemo ? "sample" : "unlinked"}:${row.id}`),
    importedAt: String(row.source_fetched_at ?? row.created_at ?? ""),
    isDemo,
  };
}

export function mapInstitution(row: Record<string, unknown>): Institution {
  return enrichRepositoryInstitution({
    id: String(row.id),
    name: String(row.name),
    shortName: String(row.short_name),
    type: row.type as InstitutionType,
    country: String(row.country),
    city: String(row.city),
    province: row.province ? String(row.province) : undefined,
    website: String(row.website),
    fieldKeys: JSON.parse(String(row.field_keys ?? "[]")) as FieldKey[],
    foundingYear:
      row.founding_year === null || row.founding_year === undefined
        ? undefined
        : Number(row.founding_year),
    description: {
      en: String(row.description_en ?? ""),
      id: String(row.description_id ?? ""),
    },
    provenance: mapProvenance(row),
  });
}

export function mapRepository(row: Record<string, unknown>): Repository {
  const window = getReferenceWindow();
  return enrichRepository({
    id: String(row.id),
    slug: String(row.slug),
    institutionId: String(row.institution_id),
    repositoryName: String(row.repository_name),
    description: {
      en: String(row.description_en ?? ""),
      id: String(row.description_id ?? ""),
    },
    city: String(row.city),
    province: String(row.province),
    country: String(row.country ?? "Indonesia"),
    institutionType: row.institution_type as InstitutionType,
    subjects: JSON.parse(String(row.subjects ?? "[]")) as FieldKey[],
    software: String(row.software) as Repository["software"],
    publicationsCount: Number(row.publications_count ?? 0),
    referencePublications: row.reference_publications_count !== undefined ? {
      count: Number(row.reference_publications_count), fromYear: window.fromYear, toYear: window.toYear,
      source: "database", checkedAt: new Date().toISOString(),
    } : undefined,
    url: String(row.url),
    oaiPmh: {
      status: row.oai_pmh_status as OaiStatus,
      endpoint: row.oai_pmh_endpoint ? String(row.oai_pmh_endpoint) : null,
      lastChecked: row.oai_last_checked ? String(row.oai_last_checked) : null,
    },
    collectionTypes: JSON.parse(String(row.collection_types ?? "[]")),
    lastHarvest: row.last_harvest ? String(row.last_harvest) : null,
    updatedAt: String(row.directory_updated_at ?? row.updated_at ?? ""),
    provenance: mapProvenance(row),
  });
}

function emptyResult(params: SearchParams): RepositorySearchResult {
  const q = paramOne(params, "q").trim();
  const filters = parseRepoFilters(params);
  const requested = paramOne(params, "sort") as RepoSort;
  const sort: RepoSort = REPO_SORTS.includes(requested)
    ? requested
    : q
      ? "relevance"
      : "publications";
  return {
    q,
    filters,
    base: [],
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    perPage: PER_PAGE,
    sort,
    facets: {
      types: [],
      provinces: [],
      countries: [],
      subjects: [],
      software: [],
      sizes: [],
      oai: [],
    },
    activeFilterCount: repoFilterCount(filters),
  };
}

function liveOnlyRequested(): boolean {
  const value = (process.env.EDULIB_DATA_PROVIDER ?? "").toLowerCase();
  return value === "openalex" || value === "live" || value === "live-discovery";
}

export async function getRepositorySearchFromDb(
  params: SearchParams,
): Promise<RepositorySearchResult> {
  const q = paramOne(params, "q").trim();
  const filters = parseRepoFilters(params);
  const liveRequested = liveOnlyRequested();
  // Use the full OpenAlex repository directory when no local-only facet filter is active.
  if (!liveRequested && repoFilterCount(filters) === 0) {
    const live = await searchLiveRepositories(params);
    if (live.dataMode === "live" && live.total > 0) return live;
  }
  const db = !liveRequested && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return searchLiveRepositories(params);

  const requested = paramOne(params, "sort") as RepoSort;
  const sort: RepoSort = REPO_SORTS.includes(requested)
    ? requested
    : q
      ? "relevance"
      : "publications";

  const fromSql = `FROM (
       SELECT r0.*, COALESCE(rc.total, 0) AS reference_publications_count
       FROM repositories r0
       LEFT JOIN (SELECT repository_id, COUNT(*) AS total FROM works
                  WHERE ${referenceYearSql("year")} GROUP BY repository_id) rc
         ON rc.repository_id = r0.id
       ) r
       JOIN institutions i ON i.id = r.institution_id
       LEFT JOIN source_records sr ON sr.id = r.source_record_id`;

  // Base (query-only) WHERE, mirroring searchRepositoriesBase() semantics:
  // every token must appear in the repository/institution haystack.
  const baseWhere: string[] = [];
  const baseValues: unknown[] = [];
  for (const token of tokenize(q)) {
    const like = `%${token}%`;
    baseWhere.push(
      `(LOWER(r.repository_name) LIKE ? OR LOWER(i.name) LIKE ? OR LOWER(i.short_name) LIKE ?
        OR LOWER(r.city) LIKE ? OR LOWER(r.province) LIKE ? OR LOWER(r.country) LIKE ?
        OR LOWER(r.institution_type) LIKE ? OR LOWER(r.software) LIKE ? OR LOWER(r.subjects) LIKE ?)`,
    );
    baseValues.push(like, like, like, like, like, like, like, like, like);
  }

  // Filter WHERE, mirroring applyRepoFilters().
  const filterWhere: string[] = [];
  const filterValues: unknown[] = [];
  const inClause = (column: string, values: string[]) => {
    if (values.length === 0) return;
    filterWhere.push(`${column} IN (${values.map(() => "?").join(", ")})`);
    filterValues.push(...values);
  };
  inClause("r.institution_type", filters.types);
  inClause("r.province", filters.provinces);
  inClause("r.country", filters.countries);
  inClause("r.software", filters.software);
  inClause("r.oai_pmh_status", filters.oai);
  if (filters.subjects.length > 0) {
    filterWhere.push(
      `(${filters.subjects.map(() => `r.subjects LIKE ?`).join(" OR ")})`,
    );
    filterValues.push(...filters.subjects.map((subject) => `%"${subject}"%`));
  }
  if (filters.sizes.length > 0) {
    const ranges: Record<string, [number, number]> = {
      "0-2500": [0, 2500],
      "2501-5000": [2501, 5000],
      "5001-10000": [5001, 10000],
      "10001+": [10001, Number.MAX_SAFE_INTEGER],
    };
    const clauses: string[] = [];
    for (const size of filters.sizes) {
      const range = ranges[size];
      if (!range) continue;
      clauses.push(`(r.reference_publications_count BETWEEN ? AND ?)`);
      filterValues.push(range[0], range[1]);
    }
    if (clauses.length > 0) filterWhere.push(`(${clauses.join(" OR ")})`);
  }

  const baseSql = baseWhere.length > 0 ? `WHERE ${baseWhere.join(" AND ")}` : "";
  const allWhere = [...baseWhere, ...filterWhere];
  const allSql = allWhere.length > 0 ? `WHERE ${allWhere.join(" AND ")}` : "";
  const allValues = [...baseValues, ...filterValues];

  const orderSql =
    sort === "alphabetical"
      ? "ORDER BY i.name ASC, r.repository_name ASC"
      : sort === "updated"
        ? "ORDER BY COALESCE(r.directory_updated_at, r.updated_at) DESC, r.reference_publications_count DESC"
        : // "publications", and "relevance" (approximated by size until a SQL
          // relevance score is introduced)
          "ORDER BY r.reference_publications_count DESC, i.name ASC";

  const totalRow = (await db
    .prepare(`SELECT COUNT(*) AS total ${fromSql} ${allSql}`)
    .bind(...allValues)
    .first()) as { total?: number } | null;
  const total = Number(totalRow?.total ?? 0);
  if (total === 0 && q && repoFilterCount(filters) === 0) return searchLiveRepositories(params);
  const totalPages = pageCount(total);
  const page = clampPage(paramInt(params, "page", 1), total);
  const offset = (page - 1) * PER_PAGE;

  const rowsRes = await db
    .prepare(
      `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       ${fromSql} ${allSql} ${orderSql} LIMIT ? OFFSET ?`,
    )
    .bind(...allValues, PER_PAGE, offset)
    .all();
  const items = (rowsRes.results ?? []).map((r) =>
    mapRepository(r as Record<string, unknown>),
  );

  // Facets over the query-matched base set (before facet filters).
  const facetCount = async (column: string) => {
    const res = await db
      .prepare(
        `SELECT ${column} AS value, COUNT(*) AS count ${fromSql} ${baseSql} GROUP BY ${column}`,
      )
      .bind(...baseValues)
      .all();
    return ((res.results ?? []) as Array<Record<string, unknown>>)
      .map((row) => ({ value: String(row.value ?? ""), count: Number(row.count ?? 0) }))
      .filter((facet) => facet.value !== "")
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  };

  const subjectRows = await db
    .prepare(`SELECT r.subjects AS subjects ${fromSql} ${baseSql}`)
    .bind(...baseValues)
    .all();
  const subjectCounts = new Map<string, number>();
  for (const row of (subjectRows.results ?? []) as Array<Record<string, unknown>>) {
    let subjects: string[] = [];
    try {
      subjects = JSON.parse(String(row.subjects ?? "[]")) as string[];
    } catch {
      subjects = [];
    }
    for (const subject of subjects) {
      subjectCounts.set(subject, (subjectCounts.get(subject) ?? 0) + 1);
    }
  }

  const sizeRows = await db
    .prepare(
      `SELECT CASE
         WHEN r.reference_publications_count <= 2500 THEN '0-2500'
         WHEN r.reference_publications_count <= 5000 THEN '2501-5000'
         WHEN r.reference_publications_count <= 10000 THEN '5001-10000'
         ELSE '10001+'
       END AS value, COUNT(*) AS count ${fromSql} ${baseSql} GROUP BY value`,
    )
    .bind(...baseValues)
    .all();

  const facets: RepoFacets = {
    types: await facetCount("r.institution_type"),
    provinces: await facetCount("r.province"),
    countries: await facetCount("r.country"),
    subjects: Array.from(subjectCounts.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    software: await facetCount("r.software"),
    sizes: ((sizeRows.results ?? []) as Array<Record<string, unknown>>).map((row) => ({
      value: String(row.value ?? ""),
      count: Number(row.count ?? 0),
    })),
    oai: await facetCount("r.oai_pmh_status"),
  };

  return {
    q,
    filters,
    base: items,
    items,
    total,
    page,
    totalPages,
    perPage: PER_PAGE,
    sort,
    facets,
    activeFilterCount: repoFilterCount(filters),
  };
}

export async function getRepositoryDetailFromDb(
  slug: string,
): Promise<{ repository: Repository; institution: Institution | null } | null> {
  const liveRequested = liveOnlyRequested();
  const db = !liveRequested && (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) {
    if (!liveRequested) {
      const repository = getRepositoryBySlug(slug);
      if (repository) return { repository, institution: cachedInstitutions.find((i) => i.id === repository.institutionId) ?? null };
    }
    return getLiveRepositoryDetail(slug);
  }
  const rrow = (await db
    .prepare(
      `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at,
              (SELECT COUNT(*) FROM works wr WHERE wr.repository_id = r.id AND ${referenceYearSql("wr.year")}) AS reference_publications_count
       FROM repositories r
       LEFT JOIN source_records sr ON sr.id = r.source_record_id
       WHERE r.slug = ?`,
    )
    .bind(slug)
    .first()) as Record<string, unknown> | null;
  if (!rrow) return getLiveRepositoryDetail(slug);
  const repository = mapRepository(rrow);
  const irow = (await db
    .prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id
       WHERE i.id = ?`,
    )
    .bind(repository.institutionId)
    .first()) as Record<string, unknown> | null;
  const institution = irow ? mapInstitution(irow) : null;
  return { repository, institution };
}

export async function listInstitutionsFromDb(): Promise<Institution[]> {
  const db = (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return cachedInstitutions;
  const ires = await db.prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id`,
    ).all();
  return (ires.results ?? []).map((r) => mapInstitution(r as Record<string, unknown>));
}

export async function getInstitutionFromDb(id: string): Promise<Institution | null> {
  const db = (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return cachedInstitutions.find((i) => i.id === id) ?? null;
  const irow = (await db
    .prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id
       WHERE i.id = ?`,
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  return irow ? mapInstitution(irow) : null;
}

/* -------------------------------------------------------------------------- */
/*                            REPOSITORY WORKS (DB)                           */
/* -------------------------------------------------------------------------- */

export function mapWorkRow(row: Record<string, unknown>): Work {
  return {
    id: String(row.id),
    title: String(row.title),
    abstract: String(row.abstract ?? ""),
    language: row.language === "id" ? "id" : "en",
    type: row.type as WorkType,
    year: Number(row.year),
    publicationDate: String(row.publication_date),
    sourceId: row.source_id ? String(row.source_id) : "",
    authorIds: [],
    institutionIds: [],
    field: String(row.field) as Work["field"],
    topics: JSON.parse(String(row.topics ?? "[]")) as string[],
    doi: row.doi ? String(row.doi) : null,
    oa: (row.oa_status as Work["oa"]) ?? "unknown",
    oaVerified: Number(row.oa_verified) === 1,
    license: row.license ? String(row.license) : null,
    originalUrl: row.original_url ? String(row.original_url) : null,
    repositoryId: row.repository_id ? String(row.repository_id) : null,
    volume: row.volume ? String(row.volume) : undefined,
    issue: row.issue ? String(row.issue) : undefined,
    pages: row.pages ? String(row.pages) : undefined,
    references: [],
    provenance: mapProvenance(row),
  };
}

const WORK_SELECT = `SELECT w.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM works w
       LEFT JOIN source_records sr ON sr.id = w.source_record_id`;

/** Batch-resolve authors, institutions, sources, and citation counts into cards. */
export async function fetchWorkCards(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  workRows: Array<Record<string, unknown>>,
): Promise<WorkCardData[]> {
  workRows = workRows.filter(row => isRecentPublication(row.year));
  if (workRows.length === 0) return [];
  const ids = workRows.map((row) => String(row.id));
  const placeholders = ids.map(() => "?").join(", ");

  const authorsRes = await db
    .prepare(
      `SELECT wa.work_id AS work_id, a.id AS id, a.name AS name
       FROM work_authors wa JOIN authors a ON a.id = wa.author_id
       WHERE wa.work_id IN (${placeholders}) ORDER BY wa.position ASC`,
    )
    .bind(...ids)
    .all();
  const institutionsRes = await db
    .prepare(
      `SELECT wi.work_id AS work_id, i.id AS id, i.name AS name
       FROM work_institutions wi JOIN institutions i ON i.id = wi.institution_id
       WHERE wi.work_id IN (${placeholders}) ORDER BY wi.position ASC`,
    )
    .bind(...ids)
    .all();
  const citationsRes = await db
    .prepare(
      `SELECT cited_work_id AS work_id, COUNT(*) AS count
       FROM citations WHERE cited_work_id IN (${placeholders}) GROUP BY cited_work_id`,
    )
    .bind(...ids)
    .all();
  const sourcesRes = await db
    .prepare(
      `SELECT w.id AS work_id, s.name AS name
       FROM works w LEFT JOIN sources s ON s.id = w.source_id
       WHERE w.id IN (${placeholders})`,
    )
    .bind(...ids)
    .all();

  const group = (rows: unknown) => {
    const map = new Map<string, Array<Record<string, unknown>>>();
    for (const row of (rows as Array<Record<string, unknown>>) ?? []) {
      const key = String(row.work_id);
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return map;
  };
  const authorsByWork = group(authorsRes.results);
  const institutionsByWork = group(institutionsRes.results);
  const sourceByWork = new Map(
    ((sourcesRes.results ?? []) as Array<Record<string, unknown>>).map((row) => [
      String(row.work_id),
      String(row.name ?? ""),
    ]),
  );
  const citedByWork = new Map(
    ((citationsRes.results ?? []) as Array<Record<string, unknown>>).map((row) => [
      String(row.work_id),
      Number(row.count ?? 0),
    ]),
  );

  return workRows.map((row) => {
    const work = mapWorkRow(row);
    const authors = (authorsByWork.get(work.id) ?? []).map((a) => ({
      id: String(a.id),
      name: String(a.name),
    }));
    const institutions = (institutionsByWork.get(work.id) ?? []).map((i) => ({
      id: String(i.id),
      name: String(i.name),
    }));
    return {
      isDemo: work.provenance.isDemo,
      provider: work.provenance.provider,
      id: work.id,
      title: work.title,
      abstract: work.abstract,
      authors,
      year: work.year,
      publicationDate: work.publicationDate,
      sourceId: work.sourceId,
      sourceName: sourceByWork.get(work.id) ?? "",
      institutionIds: institutions.map((i) => i.id),
      institutionNames: institutions.map((i) => i.name),
      citedByCount: citedByWork.get(work.id) ?? 0,
      doi: work.doi,
      oa: work.oa,
      oaVerified: work.oaVerified,
      license: work.license,
      originalUrl: work.originalUrl,
      field: work.field,
      topics: work.topics,
      type: work.type,
      language: work.language,
      repositoryId: work.repositoryId,
    };
  });
}

export interface RepositoryWorksBundle {
  q: string;
  year: string;
  type: string;
  sort: "relevance" | "newest";
  totalAll: number;
  years: string[];
  types: WorkType[];
  cards: WorkCardData[];
  total?: number;
  page?: number;
  perPage?: number;
  totalPages?: number;
  sourceNotice?: string;
  unavailable?: boolean;
}

/**
 * Publications of one repository from the database (works.repository_id), with text,
 * year, and type filters applied in SQL. Returns null when the database is unavailable
 * so callers can fall back to the bundled dataset explicitly.
 */
export async function getRepositoryWorksFromDb(
  repositoryId: string,
  params: SearchParams,
): Promise<RepositoryWorksBundle | null> {
  const db = (await getCatalogMode()) === "database" ? await getDb() : null;
  if (!db) return getRepositoryWorksFromOpenAlex(repositoryId, params);

  const q = paramOne(params, "q").trim();
  const year = paramOne(params, "year");
  const type = paramOne(params, "type");
  const sort = paramOne(params, "sort") === "newest" ? "newest" : "relevance";

  const facetRows = await db
    .prepare(`SELECT year, type FROM works WHERE repository_id = ? AND ${referenceYearSql("year")}`)
    .bind(repositoryId)
    .all();
  const facetList = (facetRows.results ?? []) as Array<Record<string, unknown>>;
  const years = Array.from(new Set(facetList.map((row) => String(row.year)))).sort(
    (a, b) => b.localeCompare(a),
  );
  const types = WORK_TYPE_ORDER.filter((item) =>
    facetList.some((row) => String(row.type) === item),
  );

  const where: string[] = ["w.repository_id = ?", referenceYearSql()];
  const values: unknown[] = [repositoryId];
  for (const token of tokenize(q)) {
    const like = `%${token}%`;
    where.push(`(LOWER(w.title) LIKE ? OR LOWER(COALESCE(w.abstract, '')) LIKE ?)`);
    values.push(like, like);
  }
  if (year) {
    if (isRecentPublication(year)) {
      where.push("w.year = ?");
      values.push(Number(year));
    } else where.push("1 = 0");
  }
  if (type) {
    where.push("w.type = ?");
    values.push(type);
  }

  const totalRow = await db.prepare(`SELECT COUNT(*) AS total FROM works w WHERE ${where.join(" AND ")}`).bind(...values).first() as { total?: number } | null;
  const total = Number(totalRow?.total ?? 0);
  const page = clampPage(paramInt(params, "page", 1), total);
  const rowsRes = await db
    .prepare(
      `${WORK_SELECT} WHERE ${where.join(" AND ")} ORDER BY w.publication_date DESC, w.year DESC LIMIT ? OFFSET ?`,
    )
    .bind(...values, PER_PAGE, (page - 1) * PER_PAGE)
    .all();
  const workRows = (rowsRes.results ?? []) as Array<Record<string, unknown>>;
  const cards = await fetchWorkCards(db, workRows);

  return {
    q,
    year,
    type,
    sort,
    totalAll: facetList.length,
    total, page, perPage: PER_PAGE, totalPages: pageCount(total),
    sourceNotice: `Metadata tersimpan di Supabase · ${getReferenceWindow().label}.`,
    years,
    types,
    cards,
  };
}
