import { countryLabel, knownMetadata, provinceLabel, referencePublicationCount } from "@/lib/repositories/metadata";
import { refreshPublicReferenceWindow } from "@/lib/data";
import {
  authors,
  getCitedByCount,
  getInstitutionAuthors,
  getInstitutionWorks,
  getRepositoryWorks,
  getSourceWorks,
  getWorkAuthors,
  getWorkCountries,
  getWorkInstitutions,
  institutionById,
  institutions,
  repositories,
  repositoryById,
  sourceById,
  sources,
  workById,
  works,
} from "@/lib/data";
import type {
  Author,
  FieldKey,
  Institution,
  InstitutionType,
  Repository,
  RepositorySoftware,
  SearchParams,
  SizeBucket,
  Source,
  Work,
  WorkType,
} from "@/lib/types";

export const WORK_TYPE_ORDER: WorkType[] = [
  "article",
  "review",
  "conference",
  "chapter",
  "preprint",
  "report",
  "thesis",
];

export const FIELD_ORDER: FieldKey[] = [
  "education",
  "economics",
  "computing",
  "health",
  "engineering",
  "environment",
  "agriculture",
  "social",
  "law",
  "islamic",
  "library",
  "marine",
];

export const INSTITUTION_TYPE_ORDER: InstitutionType[] = [
  "university",
  "polytechnic",
  "institute",
  "research",
  "government",
  "other",
];

export const SOFTWARE_ORDER: RepositorySoftware[] = [
  "DSpace 7",
  "DSpace 6",
  "EPrints 3.4",
  "InvenioRDM",
  "Custom",
];

export const SIZE_ORDER: SizeBucket[] = ["0-2500", "2501-5000", "5001-10000", "10001+"];
export const SIZE_BUCKETS: Record<SizeBucket, [number, number]> = {
  "0-2500": [0, 2500],
  "2501-5000": [2501, 5000],
  "5001-10000": [5001, 10000],
  "10001+": [10001, Number.POSITIVE_INFINITY],
};

const FIELD_SEARCH_TERMS: Record<FieldKey, string> = {
  education: "education pendidikan sekolah learning teaching kurikulum school",
  economics: "economics ekonomi bisnis business finance keuangan management",
  computing: "computing komputasi computer ai artificial intelligence kecerdasan artifisial informatika",
  health: "health kesehatan medicine kedokteran nursing keperawatan public health",
  engineering: "engineering teknik technology teknologi construction infrastruktur",
  environment: "environment lingkungan climate iklim forest hutan earth ilmu bumi sciences science",
  agriculture: "agriculture pertanian agronomy agronomi peatland gambut pangan ilmu hayati life sciences science",
  social: "social sosial humaniora humanities culture budaya philosophy filsafat sciences science",
  law: "law hukum policy kebijakan legal governance tata kelola public publik",
  islamic: "islamic islam studi studies study islam halal zakat syariah",
  library: "library perpustakaan information informasi bibliometric bibliometrik publishing science",
  marine: "marine kelautan fisheries perikanan ocean laut coastal pesisir",
};

export const PER_PAGE = 8;

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(value: string): string[] {
  // Punctuation (for example the "&" in "Economics & Business") must not become
  // a search token, otherwise localized field queries would never match.
  return normalize(value)
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);
}

export function paramValues(params: SearchParams, key: string): string[] {
  const value = params[key];
  if (!value) return [];
  return Array.isArray(value) ? value.filter(Boolean) : [value].filter(Boolean);
}

export function paramOne(params: SearchParams, key: string, fallback = ""): string {
  return paramValues(params, key)[0] ?? fallback;
}

export function paramInt(params: SearchParams, key: string, fallback = 1): number {
  const parsed = Number.parseInt(paramOne(params, key), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function pageCount(total: number, perPage = PER_PAGE): number {
  return Math.max(1, Math.ceil(total / perPage));
}

export function clampPage(page: number, total: number, perPage = PER_PAGE): number {
  return Math.min(Math.max(1, page), pageCount(total, perPage));
}

export function pageHref(basePath: string, params: SearchParams, page: number): string {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "page") continue;
    for (const item of paramValues(params, key)) usp.append(key, item);
  }
  if (page > 1) usp.set("page", String(page));
  const query = usp.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function compactHref(basePath: string, entries: Record<string, string | string[] | undefined>): string {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (Array.isArray(value)) {
      for (const item of value) if (item) usp.append(key, item);
    } else if (value) {
      usp.set(key, value);
    }
  }
  const query = usp.toString();
  return query ? `${basePath}?${query}` : basePath;
}

function canonicalOrder<T extends string>(order: T[], value: string): number {
  const index = order.indexOf(value as T);
  return index === -1 ? order.length : index;
}

function countBy<T>(items: T[], getValues: (item: T) => string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const value of new Set(getValues(item))) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return counts;
}

/* -------------------------------------------------------------------------- */
/*                                  WORKS                                     */
/* -------------------------------------------------------------------------- */

function workFieldTerms(work: Work): string {
  return FIELD_SEARCH_TERMS[work.field] ?? "";
}

function workHaystack(work: Work): string {
  const authorsText = getWorkAuthors(work)
    .map((author) => `${author.name} ${author.topics.join(" ")}`)
    .join(" ");
  const institutionsText = getWorkInstitutions(work)
    .map((institution) => `${institution.name} ${institution.shortName} ${institution.city}`)
    .join(" ");
  const source = sourceById.get(work.sourceId);
  return normalize(
    [
      work.title,
      work.abstract,
      work.doi ?? "",
      work.year,
      work.type,
      work.language,
      work.topics.join(" "),
      workFieldTerms(work),
      authorsText,
      institutionsText,
      source?.name ?? "",
      source?.publisher ?? "",
    ].join(" "),
  );
}

function workRelevance(work: Work, query: string): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 0;
  const title = normalize(work.title);
  const abstract = normalize(work.abstract);
  const topics = normalize(work.topics.join(" "));
  const authorsText = normalize(getWorkAuthors(work).map((a) => a.name).join(" "));
  const institutionsText = normalize(
    getWorkInstitutions(work).map((i) => `${i.name} ${i.shortName}`).join(" "),
  );
  const source = sourceById.get(work.sourceId);
  const sourceText = normalize(source?.name ?? "");
  let score = 0;
  for (const token of tokens) {
    if (title.includes(token)) score += 12;
    if (title.startsWith(token)) score += 4;
    if (topics.includes(token)) score += 5;
    if (abstract.includes(token)) score += 3;
    if (authorsText.includes(token)) score += 4;
    if (institutionsText.includes(token)) score += 3;
    if (sourceText.includes(token)) score += 2;
    if (normalize(work.doi ?? "").includes(token)) score += 8;
    if (workFieldTerms(work).includes(token)) score += 1;
  }
  const phrase = normalize(query);
  if (phrase && title.includes(phrase)) score += 15;
  if (phrase && topics.includes(phrase)) score += 6;
  return score;
}

export function searchWorksBase(query: string): Work[] {
  refreshPublicReferenceWindow();
  const tokens = tokenize(query);
  if (tokens.length === 0) return [...works];
  return works.filter((work) => {
    const haystack = workHaystack(work);
    return tokens.every((token) => haystack.includes(token));
  });
}

export type WorkSort = "relevance" | "newest" | "oldest" | "cited";
export const WORK_SORTS: WorkSort[] = ["relevance", "newest", "oldest", "cited"];

export interface WorkFilters {
  q: string;
  years: string[];
  types: string[];
  oaOnly: boolean;
  institutions: string[];
  countries: string[];
  fields: string[];
  sources: string[];
  languages: string[];
}

export function parseWorkFilters(params: SearchParams): WorkFilters {
  return {
    q: paramOne(params, "q").trim(),
    years: paramValues(params, "year"),
    // `type` selects the search category (works, authors, ...); `ptype` is the
    // publication-type filter, so the two never collide in the URL.
    types: paramValues(params, "ptype"),
    oaOnly: paramOne(params, "oa") === "1",
    institutions: paramValues(params, "institution"),
    countries: paramValues(params, "country"),
    fields: paramValues(params, "field"),
    sources: paramValues(params, "source"),
    languages: paramValues(params, "language"),
  };
}

export function workFilterCount(filters: WorkFilters): number {
  return (
    filters.years.length +
    filters.types.length +
    (filters.oaOnly ? 1 : 0) +
    filters.institutions.length +
    filters.countries.length +
    filters.fields.length +
    filters.sources.length +
    filters.languages.length
  );
}

export function applyWorkFilters(list: Work[], filters: WorkFilters): Work[] {
  return list.filter((work) => {
    if (filters.years.length && !filters.years.includes(String(work.year))) return false;
    if (filters.types.length && !filters.types.includes(work.type)) return false;
    if (filters.oaOnly && !(work.oa === "open" && work.oaVerified)) return false;
    if (
      filters.institutions.length &&
      !filters.institutions.some((id) => work.institutionIds.includes(id))
    ) {
      return false;
    }
    if (
      filters.countries.length &&
      !getWorkCountries(work).some((country) => filters.countries.includes(country))
    ) {
      return false;
    }
    if (filters.fields.length && !filters.fields.includes(work.field)) return false;
    if (filters.sources.length && !filters.sources.includes(work.sourceId)) return false;
    if (filters.languages.length && !filters.languages.includes(work.language)) return false;
    return true;
  });
}

export function sortWorks(list: Work[], sort: WorkSort, query: string): Work[] {
  const copy = [...list];
  if (sort === "oldest") {
    return copy.sort(
      (a, b) => a.publicationDate.localeCompare(b.publicationDate) || a.title.localeCompare(b.title),
    );
  }
  if (sort === "newest") {
    return copy.sort(
      (a, b) => b.publicationDate.localeCompare(a.publicationDate) || a.title.localeCompare(b.title),
    );
  }
  if (sort === "cited") {
    return copy.sort(
      (a, b) =>
        getCitedByCount(b.id) - getCitedByCount(a.id) ||
        b.year - a.year ||
        a.title.localeCompare(b.title),
    );
  }
  return copy.sort(
    (a, b) =>
      workRelevance(b, query) - workRelevance(a, query) ||
      b.publicationDate.localeCompare(a.publicationDate) ||
      a.title.localeCompare(b.title),
  );
}

export interface Facet {
  value: string;
  count: number;
}

export interface WorkFacets {
  years: Facet[];
  types: Facet[];
  fields: Facet[];
  countries: Facet[];
  sources: Facet[];
  institutions: Facet[];
  languages: Facet[];
  oaOpen: number;
}

export function getWorkFacets(base: Work[]): WorkFacets {
  const toFacets = (counts: Map<string, number>): Facet[] =>
    Array.from(counts.entries()).map(([value, count]) => ({ value, count }));

  const years = toFacets(countBy(base, (work) => [String(work.year)])).sort((a, b) =>
    b.value.localeCompare(a.value),
  );
  const types = toFacets(countBy(base, (work) => [work.type])).sort(
    (a, b) => canonicalOrder(WORK_TYPE_ORDER, a.value) - canonicalOrder(WORK_TYPE_ORDER, b.value),
  );
  const fields = toFacets(countBy(base, (work) => [work.field])).sort(
    (a, b) => canonicalOrder(FIELD_ORDER, a.value) - canonicalOrder(FIELD_ORDER, b.value),
  );
  const countries = toFacets(countBy(base, (work) => getWorkCountries(work))).sort((a, b) =>
    a.value.localeCompare(b.value),
  );
  const sourcesFacets = toFacets(countBy(base, (work) => [work.sourceId])).sort(
    (a, b) =>
      b.count - a.count ||
      (sourceById.get(a.value)?.name ?? "").localeCompare(sourceById.get(b.value)?.name ?? ""),
  );
  const institutionFacets = toFacets(countBy(base, (work) => work.institutionIds)).sort(
    (a, b) =>
      b.count - a.count ||
      (institutionById.get(a.value)?.name ?? "").localeCompare(
        institutionById.get(b.value)?.name ?? "",
      ),
  );
  const languages = toFacets(countBy(base, (work) => [work.language])).sort((a, b) =>
    a.value.localeCompare(b.value),
  );
  const oaOpen = base.filter((work) => work.oa === "open" && work.oaVerified).length;

  return {
    years,
    types,
    fields,
    countries,
    sources: sourcesFacets,
    institutions: institutionFacets,
    languages,
    oaOpen,
  };
}

export interface WorkSearchResult {
  q: string;
  filters: WorkFilters;
  base: Work[];
  items: Work[];
  total: number;
  page: number;
  totalPages: number;
  perPage: number;
  sort: WorkSort;
  facets: WorkFacets;
  activeFilterCount: number;
}

export function getWorkSearch(params: SearchParams): WorkSearchResult {
  const q = paramOne(params, "q").trim();
  const filters = parseWorkFilters(params);
  const base = searchWorksBase(q);
  const filtered = applyWorkFilters(base, filters);
  const requestedSort = paramOne(params, "sort", "relevance") as WorkSort;
  const sort: WorkSort = WORK_SORTS.includes(requestedSort) ? requestedSort : "relevance";
  const sorted = sortWorks(filtered, sort, q);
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
    facets: getWorkFacets(base),
    activeFilterCount: workFilterCount(filters),
  };
}

/* -------------------------------------------------------------------------- */
/*                               REPOSITORIES                                 */
/* -------------------------------------------------------------------------- */

export type RepoSort = "relevance" | "alphabetical" | "publications" | "updated";
export const REPO_SORTS: RepoSort[] = ["relevance", "alphabetical", "publications", "updated"];

export interface RepoFilters {
  q: string;
  types: string[];
  provinces: string[];
  countries: string[];
  subjects: string[];
  software: string[];
  sizes: string[];
  oai: string[];
}

export function sizeBucketOf(count: number): SizeBucket {
  if (count <= 2500) return "0-2500";
  if (count <= 5000) return "2501-5000";
  if (count <= 10000) return "5001-10000";
  return "10001+";
}

function repoHaystack(repo: Repository, institutions: Map<string, Institution> = institutionById): string {
  const institution = institutions.get(repo.institutionId);
  return normalize(
    [
      repo.repositoryName,
      institution?.name ?? "",
      institution?.shortName ?? "",
      repo.city,
      repo.province,
      provinceLabel(repo.province, "id"),
      repo.country,
      countryLabel(repo.country, "id"),
      repo.institutionType,
      repo.software,
      repo.subjects.join(" "),
      repo.subjects.map((subject) => FIELD_SEARCH_TERMS[subject] ?? "").join(" "),
      "indonesia",
      "repositori repository",
    ].join(" "),
  );
}

function repoRelevance(repo: Repository, query: string, institutions: Map<string, Institution> = institutionById): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 0;
  const institution = institutions.get(repo.institutionId);
  const name = normalize(`${institution?.name ?? ""} ${institution?.shortName ?? ""}`);
  const repoName = normalize(repo.repositoryName);
  const place = normalize(`${repo.city} ${repo.province}`);
  const meta = normalize(
    `${repo.subjects.map((subject) => FIELD_SEARCH_TERMS[subject] ?? "").join(" ")} ${repo.software} ${repo.institutionType}`,
  );
  let score = 0;
  for (const token of tokens) {
    if (name.includes(token)) score += 12;
    if (repoName.includes(token)) score += 10;
    if (place.includes(token)) score += 5;
    if (meta.includes(token)) score += 3;
  }
  const phrase = normalize(query);
  if (phrase && name.includes(phrase)) score += 10;
  if (phrase && repoName.includes(phrase)) score += 8;
  return score;
}

export function searchRepositoriesBase(query: string, source: Repository[] = repositories, institutions: Map<string, Institution> = institutionById): Repository[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [...source];
  return source.filter((repo) => {
    const haystack = repoHaystack(repo, institutions);
    return tokens.every((token) => haystack.includes(token));
  });
}

export function parseRepoFilters(params: SearchParams): RepoFilters {
  return {
    q: paramOne(params, "q").trim(),
    types: paramValues(params, "type"),
    provinces: paramValues(params, "province"),
    countries: paramValues(params, "country"),
    subjects: paramValues(params, "subject"),
    software: paramValues(params, "software"),
    sizes: paramValues(params, "size"),
    oai: paramValues(params, "oai"),
  };
}

export function repoFilterCount(filters: RepoFilters): number {
  return (
    filters.types.length +
    filters.provinces.length +
    filters.countries.length +
    filters.subjects.length +
    filters.software.length +
    filters.sizes.length +
    filters.oai.length
  );
}

export function applyRepoFilters(list: Repository[], filters: RepoFilters): Repository[] {
  return list.filter((repo) => {
    if (filters.types.length && !filters.types.includes(repo.institutionType)) return false;
    if (filters.provinces.length && !filters.provinces.includes(repo.province)) return false;
    if (filters.countries.length && !filters.countries.includes(repo.country)) return false;
    if (filters.subjects.length && !filters.subjects.some((s) => repo.subjects.includes(s as FieldKey))) {
      return false;
    }
    if (filters.software.length && !filters.software.includes(repo.software)) return false;
    if (filters.sizes.length) {
      const count = referencePublicationCount(repo);
      if (count === null || !filters.sizes.includes(sizeBucketOf(count))) return false;
    }
    if (filters.oai.length && !filters.oai.includes(repo.oaiPmh.status)) return false;
    return true;
  });
}

export function sortRepositories(list: Repository[], sort: RepoSort, query: string, institutions: Map<string, Institution> = institutionById): Repository[] {
  const nameOf = (repo: Repository) =>
    `${institutions.get(repo.institutionId)?.name ?? ""} ${repo.repositoryName}`;
  const copy = [...list];
  if (sort === "alphabetical") {
    return copy.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  }
  if (sort === "updated") {
    return copy.sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) ||
        (referencePublicationCount(b) ?? -1) - (referencePublicationCount(a) ?? -1) ||
        nameOf(a).localeCompare(nameOf(b)),
    );
  }
  if (sort === "publications") {
    return copy.sort(
      (a, b) => (referencePublicationCount(b) ?? -1) - (referencePublicationCount(a) ?? -1) || nameOf(a).localeCompare(nameOf(b)),
    );
  }
  if (!query) {
    return copy.sort(
      (a, b) => (referencePublicationCount(b) ?? -1) - (referencePublicationCount(a) ?? -1) || nameOf(a).localeCompare(nameOf(b)),
    );
  }
  return copy.sort(
    (a, b) =>
      repoRelevance(b, query, institutions) - repoRelevance(a, query, institutions) ||
      (referencePublicationCount(b) ?? -1) - (referencePublicationCount(a) ?? -1) ||
      nameOf(a).localeCompare(nameOf(b)),
  );
}

export interface RepoFacets {
  types: Facet[];
  provinces: Facet[];
  countries: Facet[];
  subjects: Facet[];
  software: Facet[];
  sizes: Facet[];
  oai: Facet[];
}

export function getRepoFacets(base: Repository[]): RepoFacets {
  const toFacets = (counts: Map<string, number>): Facet[] =>
    Array.from(counts.entries()).filter(([value]) => Boolean(value.trim())).map(([value, count]) => ({ value, count }));

  return {
    types: toFacets(countBy(base, (repo) => [repo.institutionType])).sort(
      (a, b) =>
        canonicalOrder(INSTITUTION_TYPE_ORDER, a.value) -
        canonicalOrder(INSTITUTION_TYPE_ORDER, b.value),
    ),
    provinces: toFacets(countBy(base, (repo) => [repo.province])).sort((a, b) =>
      a.value.localeCompare(b.value),
    ),
    countries: toFacets(countBy(base, (repo) => [repo.country])).sort((a, b) =>
      a.value.localeCompare(b.value),
    ),
    subjects: toFacets(countBy(base, (repo) => repo.subjects)).sort(
      (a, b) => canonicalOrder(FIELD_ORDER, a.value) - canonicalOrder(FIELD_ORDER, b.value),
    ),
    software: toFacets(countBy(base, (repo) => [repo.software])).filter(facet => knownMetadata(facet.value)).sort(
      (a, b) => canonicalOrder(SOFTWARE_ORDER, a.value) - canonicalOrder(SOFTWARE_ORDER, b.value),
    ),
    sizes: toFacets(countBy(base, (repo) => { const count = referencePublicationCount(repo); return count === null ? [] : [sizeBucketOf(count)]; })).sort(
      (a, b) => canonicalOrder(SIZE_ORDER, a.value) - canonicalOrder(SIZE_ORDER, b.value),
    ),
    oai: toFacets(countBy(base, (repo) => [repo.oaiPmh.status])).sort((a, b) =>
      a.value.localeCompare(b.value),
    ),
  };
}

export interface RepositorySearchResult {
  q: string;
  filters: RepoFilters;
  base: Repository[];
  items: Repository[];
  total: number;
  page: number;
  totalPages: number;
  perPage: number;
  sort: RepoSort;
  facets: RepoFacets;
  activeFilterCount: number;
}

export function getRepositorySearch(params: SearchParams): RepositorySearchResult {
  const q = paramOne(params, "q").trim();
  const filters = parseRepoFilters(params);
  const base = searchRepositoriesBase(q);
  const filtered = applyRepoFilters(base, filters);
  const requested = paramOne(params, "sort") as RepoSort;
  const sort: RepoSort = REPO_SORTS.includes(requested)
    ? requested
    : q
      ? "relevance"
      : "publications";
  const sorted = sortRepositories(filtered, sort, q);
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

export interface RepoWorksResult {
  q: string;
  year: string;
  type: string;
  sort: "relevance" | "newest";
  all: Work[];
  items: Work[];
  years: string[];
  types: string[];
}

export function getRepositoryWorksSearch(repositoryId: string, params: SearchParams): RepoWorksResult {
  const all = getRepositoryWorks(repositoryId).sort((a, b) =>
    b.publicationDate.localeCompare(a.publicationDate),
  );
  const q = paramOne(params, "q").trim();
  const year = paramOne(params, "year");
  const type = paramOne(params, "type");
  const sort = paramOne(params, "sort") === "newest" ? "newest" : "relevance";
  const tokens = tokenize(q);
  let items = all.filter((work) => {
    if (year && String(work.year) !== year) return false;
    if (type && work.type !== type) return false;
    if (tokens.length === 0) return true;
    const haystack = workHaystack(work);
    return tokens.every((token) => haystack.includes(token));
  });
  if (sort === "relevance" && q) {
    items = [...items].sort(
      (a, b) =>
        workRelevance(b, q) - workRelevance(a, q) ||
        b.publicationDate.localeCompare(a.publicationDate),
    );
  } else {
    items = [...items].sort((a, b) => b.publicationDate.localeCompare(a.publicationDate));
  }
  return {
    q,
    year,
    type,
    sort,
    all,
    items,
    years: Array.from(new Set(all.map((work) => String(work.year)))).sort((a, b) =>
      b.localeCompare(a),
    ),
    types: WORK_TYPE_ORDER.filter((item) => all.some((work) => work.type === item)),
  };
}

/* -------------------------------------------------------------------------- */
/*                          AUTHORS / SOURCES / INSTITUTIONS                  */
/* -------------------------------------------------------------------------- */

export type EntitySort = "relevance" | "alphabetical";
export type SearchCategory = "works" | "authors" | "sources" | "institutions" | "repositories";

export interface EntityFacetOption {
  value: string;
  label?: string;
  count: number;
}

export interface EntityFacets {
  oa?: EntityFacetOption[];
  doaj?: EntityFacetOption[];
  countries?: EntityFacetOption[];
  types?: EntityFacetOption[];
}

export interface EntityResult<T> {
  providerName?: string;
  sourceNotice?: string;
  dataMode?: "live" | "database" | "real-snapshot";
  facets?: EntityFacets;
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

function paginate<T>(list: T[], params: SearchParams): EntityResult<T> {
  const total = list.length;
  const totalPages = pageCount(total);
  const page = clampPage(paramInt(params, "page", 1), total);
  const start = (page - 1) * PER_PAGE;
  return {
    items: list.slice(start, start + PER_PAGE),
    total,
    page,
    perPage: PER_PAGE,
    totalPages,
  };
}

function sortEntities<T>(
  list: T[],
  params: SearchParams,
  query: string,
  nameOf: (item: T) => string,
  scoreOf: (item: T, query: string) => number,
): T[] {
  const sort = paramOne(params, "sort", "relevance");
  const copy = [...list];
  if (sort === "alphabetical") return copy.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return copy.sort((a, b) => {
    const score = scoreOf(b, query) - scoreOf(a, query);
    return score || nameOf(a).localeCompare(nameOf(b));
  });
}

function authorHaystack(author: Author): string {
  const affiliations = author.affiliationIds
    .map((id) => institutionById.get(id))
    .filter((item): item is Institution => Boolean(item))
    .map((institution) => `${institution.name} ${institution.shortName} ${institution.city} ${institution.country}`)
    .join(" ");
  return normalize(`${author.name} ${author.orcid} ${author.topics.join(" ")} ${affiliations} penulis author`);
}

function authorScore(author: Author, query: string): number {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;
  const name = normalize(author.name);
  const topics = normalize(author.topics.join(" "));
  const extra = normalize(authorHaystack(author));
  let score = 0;
  for (const token of tokens) {
    if (name.includes(token)) score += 12;
    if (topics.includes(token)) score += 5;
    if (extra.includes(token)) score += 1;
  }
  return score;
}

export function searchAuthorsBase(query: string): Author[] {
  const tokens = tokenize(query);
  if (!tokens.length) return [...authors];
  return authors.filter((author) => tokens.every((token) => authorHaystack(author).includes(token)));
}

export function getAuthorSearch(params: SearchParams): EntityResult<Author> {
  const q = paramOne(params, "q").trim();
  const list = sortEntities(searchAuthorsBase(q), params, q, (a) => a.name, authorScore);
  return paginate(list, params);
}

function sourceHaystack(source: Source): string {
  return normalize(
    `${source.name} ${source.issn} ${source.eissn} ${source.publisher} ${source.country} ${source.field} ${FIELD_SEARCH_TERMS[source.field] ?? ""} ${source.description.en} ${source.description.id} jurnal journal source`,
  );
}

function sourceScore(source: Source, query: string): number {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;
  const name = normalize(source.name);
  const publisher = normalize(source.publisher);
  let score = 0;
  for (const token of tokens) {
    if (name.includes(token)) score += 12;
    if (publisher.includes(token)) score += 4;
    if (sourceHaystack(source).includes(token)) score += 1;
  }
  return score;
}

export function searchSourcesBase(query: string): Source[] {
  const tokens = tokenize(query);
  if (!tokens.length) return [...sources];
  return sources.filter((source) => tokens.every((token) => sourceHaystack(source).includes(token)));
}

export function getSourceSearch(params: SearchParams): EntityResult<Source> {
  const q = paramOne(params, "q").trim();
  const list = sortEntities(searchSourcesBase(q), params, q, (s) => s.name, sourceScore);
  return paginate(list, params);
}

function institutionHaystack(institution: Institution): string {
  return normalize(
    `${institution.name} ${institution.shortName} ${institution.type} ${institution.city} ${institution.province ?? ""} ${institution.country} ${institution.fieldKeys.map((key) => FIELD_SEARCH_TERMS[key] ?? "").join(" ")} institusi institution university`,
  );
}

function institutionScore(institution: Institution, query: string): number {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;
  const name = normalize(`${institution.name} ${institution.shortName}`);
  const place = normalize(`${institution.city} ${institution.province ?? ""} ${institution.country}`);
  let score = 0;
  for (const token of tokens) {
    if (name.includes(token)) score += 12;
    if (place.includes(token)) score += 5;
    if (institutionHaystack(institution).includes(token)) score += 1;
  }
  return score;
}

export function searchInstitutionsBase(query: string): Institution[] {
  const tokens = tokenize(query);
  if (!tokens.length) return [...institutions];
  return institutions.filter((institution) =>
    tokens.every((token) => institutionHaystack(institution).includes(token)),
  );
}

export function getInstitutionSearch(params: SearchParams): EntityResult<Institution> {
  const q = paramOne(params, "q").trim();
  const list = sortEntities(
    searchInstitutionsBase(q),
    params,
    q,
    (i) => i.name,
    institutionScore,
  );
  return paginate(list, params);
}

/* -------------------------------------------------------------------------- */
/*                         RELATED WORK / ENTITY SUMMARY                       */
/* -------------------------------------------------------------------------- */

export interface WorkCardData {
  isDemo?: boolean;
  provider?: string;
  id: string;
  title: string;
  abstract: string;
  authors: { id: string; name: string }[];
  year: number;
  publicationDate: string;
  sourceId: string;
  sourceName: string;
  institutionIds: string[];
  institutionNames: string[];
  citedByCount: number;
  doi: string | null;
  oa: Work["oa"];
  oaVerified: boolean;
  license: string | null;
  originalUrl: string | null;
  field: FieldKey;
  topics: string[];
  type: WorkType;
  language: Work["language"];
  repositoryId: string | null;
}

export function toWorkCardData(work: Work): WorkCardData {
  return {
    isDemo: work.provenance.isDemo,
    provider: work.provenance.provider,
    id: work.id,
    title: work.title,
    abstract: work.abstract,
    authors: getWorkAuthors(work).map((author) => ({ id: author.id, name: author.name })),
    year: work.year,
    publicationDate: work.publicationDate,
    sourceId: work.sourceId,
    sourceName: sourceById.get(work.sourceId)?.name ?? "",
    institutionIds: work.institutionIds,
    institutionNames: getWorkInstitutions(work).map((institution) => institution.name),
    citedByCount: getCitedByCount(work.id),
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
}

/** Related works share field or topics; return the closest by overlap. */
export function getRelatedWorks(work: Work, limit = 4): Work[] {
  return works
    .filter((candidate) => candidate.id !== work.id)
    .map((candidate) => {
      const topicOverlap = candidate.topics.filter((topic) => work.topics.includes(topic)).length;
      const authorOverlap = candidate.authorIds.filter((id) => work.authorIds.includes(id)).length;
      const sameField = candidate.field === work.field ? 3 : 0;
      const sharedReferences =
        candidate.references.filter((id) => work.references.includes(id)).length +
        (work.references.includes(candidate.id) ? 2 : 0) +
        (candidate.references.includes(work.id) ? 2 : 0);
      return { candidate, score: sameField + topicOverlap * 3 + authorOverlap * 2 + sharedReferences };
    })
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        getCitedByCount(b.candidate.id) - getCitedByCount(a.candidate.id) ||
        b.candidate.publicationDate.localeCompare(a.candidate.publicationDate),
    )
    .slice(0, limit)
    .map((item) => item.candidate);
}

/* -------------------------------------------------------------------------- */
/*                          ENTITY METRICS (SAMPLE ONLY)                      */
/* -------------------------------------------------------------------------- */

export function getAuthorMetrics(authorId: string) {
  const list = works.filter((work) => work.authorIds.includes(authorId));
  return {
    works: list,
    citations: list.reduce((sum, work) => sum + getCitedByCount(work.id), 0),
    openAccess: list.filter((work) => work.oa === "open" && work.oaVerified).length,
  };
}

export function getSourceMetrics(sourceId: string) {
  const list = getSourceWorks(sourceId);
  const citations = list.reduce((sum, work) => sum + getCitedByCount(work.id), 0);
  const openAccess = list.filter((work) => work.oa === "open" && work.oaVerified).length;
  const years = list.map((work) => work.year);
  return {
    works: list,
    citations,
    openAccess,
    oaShare: list.length ? Math.round((openAccess / list.length) * 100) : 0,
    activePeriod: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—",
  };
}

export function getInstitutionMetrics(institutionId: string) {
  const list = getInstitutionWorks(institutionId);
  return {
    works: list,
    authors: getInstitutionAuthors(institutionId),
    citations: list.reduce((sum, work) => sum + getCitedByCount(work.id), 0),
    fields: Array.from(new Set(list.map((work) => work.field))),
  };
}

export function getInstitutionName(id: string): string {
  return institutionById.get(id)?.name ?? "";
}

export function getSourceName(id: string): string {
  return sourceById.get(id)?.name ?? "";
}

export function getRepositoryName(id: string | null): string {
  if (!id) return "";
  return repositoryById.get(id)?.repositoryName ?? "";
}

export function getWorkTypeOrder(): WorkType[] {
  return WORK_TYPE_ORDER;
}

export { works, authors, sources, institutions, repositories, workById, sourceById, institutionById };
