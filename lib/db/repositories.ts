import { getD1 } from "./index";
import type {
  Repository,
  Institution,
  InstitutionType,
  FieldKey,
  OaiStatus,
  SearchParams,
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
  REPO_SORTS,
  parseRepoFilters,
  repoFilterCount,
  applyRepoFilters,
  sortRepositories,
  getRepoFacets,
  searchRepositoriesBase,
} from "@/lib/queries";

function mapProvenance(row: Record<string, unknown>) {
  const isDemo = Number(row.is_demo) === 1;
  return {
    provider: String(row.source_provider ?? (isDemo ? "edulib-sample" : "unknown")),
    sourceRecordId: String(row.source_record_id ?? `${isDemo ? "sample" : "unlinked"}:${row.id}`),
    importedAt: String(row.source_fetched_at ?? row.created_at ?? ""),
    isDemo,
  };
}

function mapInstitution(row: Record<string, unknown>): Institution {
  return {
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
  };
}

function mapRepository(row: Record<string, unknown>): Repository {
  return {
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
  };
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

export async function getRepositorySearchFromD1(
  params: SearchParams,
): Promise<RepositorySearchResult> {
  const db = await getD1();
  if (!db) return emptyResult(params);

  const ires = await db.prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id`,
    ).all();
  const institutions: Institution[] = (ires.results ?? []).map((r) =>
    mapInstitution(r as Record<string, unknown>),
  );
  const rres = await db.prepare(
      `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM repositories r
       LEFT JOIN source_records sr ON sr.id = r.source_record_id`,
    ).all();
  const repositories: Repository[] = (rres.results ?? []).map((r) =>
    mapRepository(r as Record<string, unknown>),
  );

  const institutionById = new Map(institutions.map((i) => [i.id, i]));

  const q = paramOne(params, "q").trim();
  const filters = parseRepoFilters(params);
  const base = searchRepositoriesBase(q, repositories, institutionById);
  const filtered = applyRepoFilters(base, filters);
  const requested = paramOne(params, "sort") as RepoSort;
  const sort: RepoSort = REPO_SORTS.includes(requested)
    ? requested
    : q
      ? "relevance"
      : "publications";
  const sorted = sortRepositories(filtered, sort, q, institutionById);
  const total = sorted.length;
  const totalPages = pageCount(total);
  const page = clampPage(paramInt(params, "page", 1), total);
  const start = (page - 1) * PER_PAGE;

  return {
    q,
    filters,
    base,
    items: sorted.slice(start, start + PER_PAGE),
    total,
    page,
    totalPages,
    perPage: PER_PAGE,
    sort,
    facets: getRepoFacets(base),
    activeFilterCount: repoFilterCount(filters),
  };
}

export async function getRepositoryDetailFromD1(
  slug: string,
): Promise<{ repository: Repository; institution: Institution | null } | null> {
  const db = await getD1();
  if (!db) return null;
  const rrow = (await db
    .prepare(
      `SELECT r.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM repositories r
       LEFT JOIN source_records sr ON sr.id = r.source_record_id
       WHERE r.slug = ?`,
    )
    .bind(slug)
    .first()) as Record<string, unknown> | null;
  if (!rrow) return null;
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

export async function listInstitutionsFromD1(): Promise<Institution[]> {
  const db = await getD1();
  if (!db) return [];
  const ires = await db.prepare(
      `SELECT i.*, sr.provider AS source_provider, sr.id AS source_record_id,
              sr.fetched_at AS source_fetched_at
       FROM institutions i
       LEFT JOIN source_records sr ON sr.id = i.source_record_id`,
    ).all();
  return (ires.results ?? []).map((r) => mapInstitution(r as Record<string, unknown>));
}

export async function getInstitutionFromD1(id: string): Promise<Institution | null> {
  const db = await getD1();
  if (!db) return null;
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
