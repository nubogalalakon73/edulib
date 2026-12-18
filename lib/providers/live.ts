import { doajYearQuery, getReferenceWindow, isRecentPublication, onlyRecentReferences, openAlexYearFilter } from "@/lib/reference-policy";
import { cache } from "react";
import { authors as cachedAuthors, getWork, institutions as cachedInstitutions, sources as cachedSources } from "@/lib/data";
import {
  getAuthorSearch, getInstitutionSearch, getRepositorySearch, getSourceSearch,
  getWorkSearch, paramInt, paramOne, paramValues, parseWorkFilters, parseRepoFilters, repoFilterCount, PER_PAGE,
  toWorkCardData, workFilterCount, FIELD_ORDER, WORK_TYPE_ORDER,
  type EntityResult, type RepositorySearchResult, type WorkCardData,
} from "@/lib/queries";
import { enrichRepository, enrichRepositoryInstitution } from "@/lib/repositories/metadata";
import type { Author, FieldKey, Institution, Repository, SearchParams, Source, Work } from "@/lib/types";
import type { DbWorkSearchResult, WorkDetailData, AuthorDetailData, SourceDetailData, InstitutionDetailData } from "@/lib/db/search";
import { arxivProvider } from "./arxiv";
import { provenance, slugify, toWork } from "./normalize";
import { pubmedProvider } from "./pubmed";
import { semanticScholarProvider } from "./semanticscholar";
import type { AcademicDataProvider, ProviderSearchResult, ProviderSearchQuery } from "./types";

type Json = Record<string, unknown>;
const object = (value: unknown): Json => value && typeof value === "object" && !Array.isArray(value) ? value as Json : {};
const array = (value: unknown): Json[] => Array.isArray(value) ? value.map(object) : [];
const text = (value: unknown): string => typeof value === "string" ? value : "";
const num = (value: unknown): number => Number.isFinite(Number(value)) ? Number(value) : 0;
const shortId = (value: unknown) => text(value).split("/").pop()?.toLowerCase() ?? "";
const safeUrl = (value: unknown): string | null => /^https?:\/\//i.test(text(value)) ? text(value) : null;
const cooldown = new Map<string, number>();
let openAlexKeyCooldownUntil = 0;

// OpenAlex basic paging allows at most 10,000 results (page * per_page <= 10,000).
export const OPENALEX_MAX_RESULTS = 10_000;
export const OPENALEX_MAX_PAGE = Math.max(1, Math.floor(OPENALEX_MAX_RESULTS / PER_PAGE));

// Cache successes briefly; honor throttling without hammering the provider.
export const readAcademicJson = cache(async (input: string): Promise<Json> => {
  const url = new URL(input);
  if ((cooldown.get(url.host) ?? 0) > Date.now()) throw new Error("provider_rate_limited");
  const key = process.env.OPENALEX_API_KEY?.trim();
  const useKey = url.host === "api.openalex.org" && Boolean(key) && Date.now() >= openAlexKeyCooldownUntil;
  if (useKey && key) url.searchParams.set("api_key", key);
  const usedKey = url.searchParams.has("api_key");
  const init: RequestInit = {
    headers: { Accept: "application/json" },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(5000),
  };
  let response = await fetch(url, init);
  // If the configured key is inactive, rejected, or over quota, try OpenAlex anonymously.
  if (!response.ok && usedKey && [401, 403, 429].includes(response.status)) {
    openAlexKeyCooldownUntil = Date.now() + 5 * 60 * 1000;
    const retryUrl = new URL(url);
    retryUrl.searchParams.delete("api_key");
    response = await fetch(retryUrl, init);
  } else if (usedKey && response.ok) {
    openAlexKeyCooldownUntil = 0;
  }
  if (!response.ok) {
    if (response.status === 429) {
      const seconds = Math.min(3600, Math.max(60, Number(response.headers.get("retry-after")) || 60));
      cooldown.set(url.host, Date.now() + seconds * 1000);
    }
    throw new Error(`upstream_http_${response.status}`);
  }
  return object(await response.json());
});

export interface LiveWork extends Work {
  liveAuthors: Author[];
  liveInstitutions: Institution[];
  liveSource: Source | null;
  externalCitedBy: number;
}

function mapAuthor(raw: Json): Author {
  const name = text(raw.display_name);
  const institutions = array(raw.last_known_institutions);
  return {
    id: `author-${shortId(raw.id)}`, name,
    orcid: text(raw.orcid).replace("https://orcid.org/", ""),
    affiliationIds: institutions.map(i => `institution-${shortId(i.id)}`).filter(id => id !== "institution-"),
    affiliationNames: institutions.map(i => text(i.display_name)),
    topics: array(raw.topics).map(t => text(t.display_name)).filter(Boolean).slice(0, 6),
    indexWorksCount: raw.works_count === undefined ? undefined : num(raw.works_count),
    indexCitedByCount: raw.cited_by_count === undefined ? undefined : num(raw.cited_by_count),
    provenance: provenance("openalex", text(raw.id)),
  };
}
function mapInstitution(raw: Json): Institution {
  const geo = object(raw.geo);
  return {
    id: `institution-${shortId(raw.id)}`, name: text(raw.display_name), shortName: text(raw.display_name),
    type: raw.type === "education" ? "university" : "other",
    country: text(raw.country_code), city: text(geo.city), province: text(geo.region),
    website: safeUrl(raw.homepage_url) ?? "", fieldKeys: [], description: { en: "", id: "" },
    provenance: provenance("openalex", text(raw.id)),
  };
}
function mapSource(raw: Json): Source {
  const issns = Array.isArray(raw.issn) ? raw.issn.map(text) : [];
  return {
    id: `source-${shortId(raw.id)}`, name: text(raw.display_name), issn: text(raw.issn_l),
    eissn: issns.find(i => i !== raw.issn_l) ?? "", publisher: text(raw.host_organization_name),
    country: text(raw.country_code), field: "library", openAccess: raw.is_oa ? "full" : "unknown",
    website: safeUrl(raw.homepage_url) ?? safeUrl(raw.id) ?? "", description: { en: "", id: "" },
    provenance: provenance("openalex", text(raw.id)),
  };
}
export function mapLiveOpenAlex(raw: Json): LiveWork {
  const authorships = array(raw.authorships);
  const liveAuthors = authorships.map(a => mapAuthor(object(a.author))).filter(a => a.name);
  const uniqueInstitutions = new Map<string, Institution>();
  for (const a of authorships) for (const i of array(a.institutions)) {
    if (i.id) uniqueInstitutions.set(text(i.id), mapInstitution(i));
  }
  const liveInstitutions = [...uniqueInstitutions.values()];
  const location = object(raw.primary_location), source = object(location.source);
  const liveSource = source.id ? mapSource(source) : null;
  const words: [number, string][] = [];
  for (const [word, positions] of Object.entries(object(raw.abstract_inverted_index))) {
    if (Array.isArray(positions)) for (const pos of positions) if (typeof pos === "number") words.push([pos, word]);
  }
  const doi = text(raw.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") || null;
  const work = toWork({
    provider: "openalex", externalId: shortId(raw.id), title: text(raw.display_name),
    abstract: words.sort((a,b) => a[0]-b[0]).map(w => w[1]).join(" "),
    year: num(raw.publication_year) || null, publicationDate: text(raw.publication_date), type: text(raw.type),
    language: raw.language === "id" ? "id" : "en", doi,
    oa: object(raw.open_access).is_oa ? "open" : "unknown", oaVerified: false,
    originalUrl: safeUrl(location.landing_page_url) ?? safeUrl(raw.doi) ?? safeUrl(raw.id),
    authorNames: liveAuthors.map(a => a.name), institutionNames: liveInstitutions.map(i => i.name),
    topics: array(raw.topics).map(t => text(t.display_name)).filter(Boolean).slice(0,8),
  });
  return { ...work, sourceId: liveSource?.id ?? "", authorIds: liveAuthors.map(a=>a.id), institutionIds: liveInstitutions.map(i=>i.id), liveAuthors, liveInstitutions, liveSource, externalCitedBy: num(raw.cited_by_count) };
}
export function mapLiveDoaj(raw: Json): LiveWork {
  const bib = object(raw.bibjson), id = text(raw.id), journal = object(bib.journal);
  const doi = text(array(bib.identifier).find(i => i.type === "doi")?.id) || null;
  const link = array(bib.link).find(l => l.type === "fulltext") ?? array(bib.link)[0];
  const work = toWork({
    provider: "doaj", externalId: id, title: text(bib.title), abstract: text(bib.abstract).replace(/<[^>]+>/g," "),
    year: num(bib.year) || null, sourceName: text(journal.title),
    authorNames: array(bib.author).map(a => text(a.name)).filter(Boolean), doi,
    oa: "open", oaVerified: false, originalUrl: safeUrl(link?.url) ?? (doi ? `https://doi.org/${doi}` : `https://doaj.org/article/${id}`),
  });
  const liveAuthors = (work.authorNames ?? []).map((name, index): Author => ({
    id: `doaj-author-${id}-${index}`, name, orcid: "", affiliationIds: [], topics: [],
    provenance: provenance("doaj", `${id}:author:${index}`),
  }));
  const liveSource: Source = { id: work.sourceId, name: text(journal.title), issn: "", eissn: "", publisher: text(journal.publisher), country: text(journal.country), field: work.field, openAccess: "full", website: work.originalUrl ?? "", description: { en:"", id:"" }, provenance: provenance("doaj", id) };
  return { ...work, authorIds: liveAuthors.map(a=>a.id), liveAuthors, liveInstitutions: [], liveSource, externalCitedBy: 0 };
}
export function liveWorkCard(work: LiveWork): WorkCardData {
  return { ...toWorkCardData(work), authors: work.liveAuthors, institutionIds: work.liveInstitutions.map(i=>i.id), institutionNames: work.liveInstitutions.map(i=>i.name), sourceName: work.liveSource?.name ?? "", citedByCount: work.externalCitedBy };
}

function fromProviderWork(work: Work): LiveWork {
  const names = work.authorNames ?? [];
  const liveAuthors: Author[] = names.map((name, index) => ({
    id: work.authorIds[index] ?? `author-${slugify(name)}-${index}`,
    name,
    orcid: "",
    affiliationIds: [],
    topics: [],
    provenance: provenance(work.provenance.provider, `${work.provenance.sourceRecordId}:author:${index}`),
  }));
  const sourceName = work.sourceId
    .replace(/^source-/, "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  const liveSource: Source | null = work.sourceId
    ? {
        id: work.sourceId,
        name: sourceName,
        issn: "",
        eissn: "",
        publisher: "",
        country: "",
        field: work.field,
        openAccess: work.oa === "open" ? "full" : "unknown",
        website: work.originalUrl ?? "",
        description: { en: "", id: "" },
        provenance: provenance(work.provenance.provider, work.provenance.sourceRecordId),
      }
    : null;
  return {
    ...work,
    authorIds: liveAuthors.map((author) => author.id),
    liveAuthors,
    liveInstitutions: [],
    liveSource,
    externalCitedBy: 0,
  };
}

export interface LiveSearchResult extends DbWorkSearchResult {
  dataMode: "live" | "real-snapshot";
  providerName: string;
  sourceNotice: string;
}

export async function searchLiveWorks(params: SearchParams): Promise<LiveSearchResult> {
  const q = paramOne(params,"q").trim().slice(0,500), filters = parseWorkFilters(params);
  const page = Math.min(OPENALEX_MAX_PAGE, Math.max(1, Number.parseInt(paramOne(params,"page","1"),10)||1));
  const snapshot = (): LiveSearchResult => {
    const result = getWorkSearch(params);
    return { ...result, cards: result.items.map(toWorkCardData), dataMode: "real-snapshot", providerName: "catalog-snapshot", sourceNotice: "Snapshot metadata nyata. API langsung tidak tersedia atau filter diterapkan pada katalog lokal; hasil bukan data demonstrasi." };
  };
  // Browse/filter the whole real snapshot when no query or unsupported facets are selected.
  if (filters.years.some(year => !isRecentPublication(year))) return { ...snapshot(), sourceNotice: `Tahun di luar rentang. Referensi dibatasi pada ${getReferenceWindow().label}.` };
  if (filters.fields.length || filters.institutions.length || filters.sources.length || filters.countries.length) return snapshot();
  const base = getWorkSearch(params);
  const finish = (upstreamItems: LiveWork[], total: number, providerName: string): LiveSearchResult => {
    const items = onlyRecentReferences(upstreamItems);
    // If upstream ignored the year filter, do not publish its unfiltered count
    // or an incomplete page. Try the next provider / bounded real snapshot.
    if (items.length !== upstreamItems.length) throw new Error("provider_year_filter_not_honored");
    return ({
    ...base, q, items, base: items, cards: items.map(liveWorkCard), total, page, perPage: PER_PAGE,
    totalPages: Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total/PER_PAGE))), filters,
    // Provider queries do not return global facet counts. Show filter options
    // without fabricated counts; real counts appear when a snapshot fallback is used.
    facets: {
      years: getReferenceWindow().years.map(year => ({ value: String(year), count: 0 })),
      types: WORK_TYPE_ORDER.map(value => ({ value, count: 0 })),
      fields: FIELD_ORDER.map(value => ({ value, count: 0 })),
      countries: base.facets.countries.map(facet => ({ value: facet.value, count: 0 })),
      sources: base.facets.sources.map(facet => ({ value: facet.value, count: 0 })),
      institutions: base.facets.institutions.map(facet => ({ value: facet.value, count: 0 })),
      languages: ["id", "en"].map(value => ({ value, count: 0 })),
      oaOpen: 0,
    },
    activeFilterCount: workFilterCount(filters), dataMode: "live", providerName,
    sourceNotice: `Hasil API langsung ${providerName} · referensi ${getReferenceWindow().label}. Belum disimpan ke Supabase; metadata dan sitasi mengikuti penyedia.`,
  });
  };
  try {
    const query = new URLSearchParams({ "per-page":String(PER_PAGE), page:String(page) });
    if (q) query.set("search", q);
    const clauses: string[] = [openAlexYearFilter(filters.years)];
    if (filters.types.length) clauses.push(`type:${filters.types.map(t=>t==="conference"?"proceedings-article":t==="chapter"?"book-chapter":t).join("|")}`);
    if (filters.languages.length) clauses.push(`language:${filters.languages.join("|")}`);
    if (filters.oaOnly) clauses.push("is_oa:true");
    if (clauses.length) query.set("filter",clauses.join(","));
    const sort=paramOne(params,"sort");
    if (sort === "newest" || (!q && !sort)) query.set("sort","publication_date:desc");
    if (sort === "oldest") query.set("sort","publication_date:asc");
    if (sort === "cited") query.set("sort","cited_by_count:desc");
    const data = await readAcademicJson(`https://api.openalex.org/works?${query}`);
    return finish(array(data.results).map(mapLiveOpenAlex), num(object(data.meta).count), "OpenAlex");
  } catch { /* The next source is explicit and retains its own provenance. */ }
  if (filters.languages.length || (filters.types.length && !filters.types.includes("article")) || paramOne(params,"sort")==="cited") return snapshot();
  try {
    const escaped=q.replace(/[+\-!(){}\[\]^"~*?:\\/]/g," ").trim();
    const expression = doajYearQuery(escaped, filters.years);
    const qs=new URLSearchParams({page:String(page),pageSize:String(PER_PAGE)});
    if (paramOne(params,"sort")==="newest") qs.set("sort","bibjson.year:desc");
    if (paramOne(params,"sort")==="oldest") qs.set("sort","bibjson.year:asc");
    const data=await readAcademicJson(`https://doaj.org/api/v4/search/articles/${encodeURIComponent(expression)}?${qs}`);
    return finish(array(data.results).map(mapLiveDoaj),num(data.total),"DOAJ");
  } catch { /* The next source is explicit and retains its own provenance. */ }
  if (filters.years.length) return snapshot();
  const fallbackProviders = [
    { name: "Semantic Scholar", run: () => semanticScholarProvider.searchWorks({ query: q, page }) },
    { name: "PubMed", run: () => pubmedProvider.searchWorks({ query: q, page }) },
    { name: "arXiv", run: () => arxivProvider.searchWorks({ query: q, page }) },
  ];
  for (const extra of fallbackProviders) {
    try {
      const result = await extra.run();
      if (result.total > 0 && result.items.length === 0) throw new Error("provider_empty_page");
      return finish(result.items.map(fromProviderWork), result.total, extra.name);
    } catch { /* Try the next provider; never publish outside the reference window. */ }
  }
  return snapshot();
}

export async function getLiveWorkDetail(id: string): Promise<WorkDetailData | null> {
  if (getWork(id)) return null; // Consistent snapshot fields for cached records.
  try {
    let work: LiveWork;
    const oa=id.match(/^openalex-(w\d+)$/i), dj=id.match(/^doaj-([a-f0-9]{32})$/i);
    if (oa) work=mapLiveOpenAlex(await readAcademicJson(`https://api.openalex.org/works/${oa[1].toUpperCase()}`));
    else if(dj) work=mapLiveDoaj(await readAcademicJson(`https://doaj.org/api/v4/articles/${dj[1]}`));
    else {
      const provider = id.startsWith("semanticscholar-")
        ? semanticScholarProvider
        : id.startsWith("pubmed-")
          ? pubmedProvider
          : id.startsWith("arxiv-")
            ? arxivProvider
            : null;
      if (!provider) return null;
      const found = await provider.getWork(id);
      if (!found) return null;
      work = fromProviderWork(found);
    }
    if (!isRecentPublication(work.year)) return null;
    return {
      work, authors:work.liveAuthors, institutions:work.liveInstitutions, source:work.liveSource, repository:null,
      citingWorks:[], referencedWorks:[], relatedWorks:[], citedByCount:work.externalCitedBy,
      countries:[...new Set(work.liveInstitutions.map(i=>i.country).filter(Boolean))],
      authorsByWorkId:new Map([[work.id,work.liveAuthors]]), citedByCountById:new Map([[work.id,work.externalCitedBy]]),
      sourceNameById:new Map([[work.sourceId,work.liveSource?.name ?? ""]]),
      institutionNameById:new Map(work.liveInstitutions.map(i=>[i.id,i.name])),
    };
  } catch { return null; }
}

const FIELD_BY_OPENALEX: Array<[RegExp, FieldKey]> = [
  [/education/i, "education"],
  [/econom|business|accounting|finance/i, "economics"],
  [/computer|mathematic|information systems/i, "computing"],
  [/medicine|health|nursing|dentistry|pharmacolog/i, "health"],
  [/engineer|energy|materials|chemical/i, "engineering"],
  [/environment|earth|geograph/i, "environment"],
  [/agricultur|biolog|veterinar|food/i, "agriculture"],
  [/law|criminol/i, "law"],
  [/library|museum/i, "library"],
  [/ocean|marine|fisher/i, "marine"],
  [/social|psycholog|arts|humanities|political|sociolog/i, "social"],
];
function sourceField(raw: Json): FieldKey {
  const names = array(raw.topics).map(t => text(object(t.field).display_name)).filter(Boolean);
  for (const name of names) {
    for (const [pattern, key] of FIELD_BY_OPENALEX) if (pattern.test(name)) return key;
  }
  return "social";
}
function mapLiveSourceRecord(raw: Json): Source {
  const sid = shortId(raw.id);
  const issns = Array.isArray(raw.issn) ? raw.issn.map(text).filter(Boolean) : [];
  const issnL = text(raw.issn_l);
  const homepage = safeUrl(raw.homepage_url);
  const isOa = Boolean(raw.is_oa);
  return {
    id: `source-${sid}`,
    name: text(raw.display_name),
    issn: issnL || issns[0] || "",
    eissn: issns.find((issn) => issn !== issnL) ?? "",
    publisher: text(raw.host_organization_name),
    country: text(raw.country_code),
    field: sourceField(raw),
    openAccess: raw.is_in_doaj ? "full" : isOa ? "hybrid" : "unknown",
    website: homepage ?? "",
    description: {
      en: "Journal metadata from OpenAlex. Counters are all-time OpenAlex index coverage, not a five-year count. Sinta accreditation is not shown unless imported.",
      id: "Metadata jurnal dari OpenAlex. Hitungan adalah cakupan indeks OpenAlex sepanjang tahun, bukan hitungan lima tahun. Akreditasi Sinta tidak ditampilkan kecuali sudah diimpor.",
    },
    indexWorksCount: num(raw.works_count),
    indexCitedByCount: num(raw.cited_by_count),
    provenance: provenance("openalex", text(raw.id)),
  };
}

/** Live OpenAlex journal search (Indonesian and international journals). Falls back to the bundled catalogue on failure. */
const INSTITUTION_TYPE_VALUES = ["education", "government", "facility", "healthcare", "company", "nonprofit", "archive", "funder", "other"] as const;

async function readOpenAlexGroups(url: string): Promise<Array<{ key: string; label: string; count: number }>> {
  try {
    const data = await readAcademicJson(url);
    return array(data.group_by)
      .map((row) => ({
        key: text(row.key),
        label: text(row.key_display_name),
        count: num(row.count),
      }))
      .filter((row) => row.key);
  } catch {
    return [];
  }
}

function sourceFacetUrl(
  filters: string[],
  group: string,
  q: string,
): string {
  const qs = new URLSearchParams({
    filter: filters.join(","),
    group_by: group,
    "per-page": "200",
  });
  if (q) qs.set("search", q);
  return `https://api.openalex.org/sources?${qs}`;
}

function countryFacet(groups: Array<{ key: string; label: string; count: number }>) {
  return groups
    .map((group) => {
      const value = group.key.split("/").pop()?.toUpperCase() ?? "";
      return { value, label: group.label || value, count: group.count };
    })
    .filter((item) => /^[A-Z]{2}$/.test(item.value));
}

export async function searchLiveSources(params: SearchParams): Promise<EntityResult<Source>> {
  try {
    const q = paramOne(params, "q").trim().slice(0, 300);
    const alphabetical = paramOne(params, "sort") === "alphabetical";
    const page = Math.min(OPENALEX_MAX_PAGE, Math.max(1, Number.parseInt(paramOne(params, "page", "1"), 10) || 1));
    const oaSelected = paramOne(params, "oa") === "1";
    const doajSelected = paramOne(params, "doaj") === "1";
    const countries = [...new Set(
      paramValues(params, "country")
        .map((value) => value.toUpperCase())
        .filter((value) => /^[A-Z]{2}$/.test(value)),
    )];
    const sourceFilters = (omit?: "oa" | "doaj" | "country") => {
      const filters = ["type:journal"];
      if (oaSelected && omit !== "oa") filters.push("is_oa:true");
      if (doajSelected && omit !== "doaj") filters.push("is_in_doaj:true");
      if (countries.length > 0 && omit !== "country") filters.push(`country_code:${countries.join("|")}`);
      return filters;
    };
    const qs = new URLSearchParams({
      filter: sourceFilters().join(","),
      sort: alphabetical ? "display_name:asc" : "works_count:desc",
      "per-page": String(PER_PAGE),
      page: String(page),
    });
    if (q) qs.set("search", q);
    const [data, oaGroups, doajGroups, countryGroups] = await Promise.all([
      readAcademicJson(`https://api.openalex.org/sources?${qs}`),
      readOpenAlexGroups(sourceFacetUrl(sourceFilters("oa"), "is_oa", q)),
      readOpenAlexGroups(sourceFacetUrl(sourceFilters("doaj"), "is_in_doaj", q)),
      readOpenAlexGroups(sourceFacetUrl(sourceFilters("country"), "country_code", q)),
    ]);
    const items = array(data.results).map(mapLiveSourceRecord).filter((source) => source.name);
    const total = num(object(data.meta).count);
    const oaCount = oaGroups.find((group) => group.key === "true")?.count;
    const doajCount = doajGroups.find((group) => group.key === "true")?.count;
    return {
      items, total, page, perPage: PER_PAGE, totalPages: Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total / PER_PAGE))),
      providerName: "OpenAlex", dataMode: "live" as const,
      sourceNotice: "Hasil API langsung OpenAlex untuk jurnal. Angka publikasi dan sitasi adalah cakupan indeks OpenAlex sepanjang tahun, belum disimpan ke Supabase.",
      facets: {
        oa: oaCount === undefined ? [] : [{ value: "1", count: oaCount }],
        doaj: doajCount === undefined ? [] : [{ value: "1", count: doajCount }],
        countries: countryFacet(countryGroups),
      },
    };
  } catch {
    return getSourceSearch(params);
  }
}

function mapLiveRepositoryRecord(raw: Json): Repository {
  const sid = shortId(raw.id);
  const hostId = shortId(raw.host_organization);
  const hostName = text(raw.host_organization_name);
  let repositoryName = text(raw.display_name) || hostName || "Repository";
  if (hostName && repositoryName.endsWith(` (${hostName})`)) {
    repositoryName = repositoryName.slice(0, -(hostName.length + 3)).trim();
  }
  return enrichRepository({
    id: `openalex-${sid}`,
    slug: `openalex-${sid}`,
    institutionId: hostId ? `institution-${hostId}` : "",
    institutionName: hostName || undefined,
    repositoryName,
    description: {
      id: "Metadata repositori dari OpenAlex. Jumlah publikasi adalah cakupan indeks OpenAlex; endpoint OAI-PMH belum diverifikasi.",
      en: "Repository metadata from OpenAlex. Publication count is OpenAlex index coverage; OAI-PMH has not been verified.",
    },
    city: "",
    province: "",
    country: text(raw.country_code) || "ID",
    institutionType: "university",
    subjects: [],
    software: "Unknown",
    publicationsCount: num(raw.works_count),
    url: safeUrl(raw.homepage_url) ?? `https://openalex.org/${sid.toUpperCase()}`,
    oaiPmh: { status: "unknown", endpoint: null, lastChecked: null },
    collectionTypes: [],
    lastHarvest: null,
    updatedAt: text(raw.updated_date) || new Date().toISOString(),
    provenance: provenance("openalex", text(raw.id)),
  });
}

/** Live OpenAlex repository directory (Indonesia). Facet filters fall back to the bundled catalogue. */
export async function searchLiveRepositories(params: SearchParams): Promise<RepositorySearchResult & { dataMode?: "live"; providerName?: string }> {
  const filters = parseRepoFilters(params);
  if (repoFilterCount(filters) > 0) return getRepositorySearch(params);
  try {
    const q = paramOne(params, "q").trim().slice(0, 300);
    const requested = paramOne(params, "sort");
    const sort: RepositorySearchResult["sort"] = requested === "alphabetical" ? "alphabetical" : requested === "updated" ? "updated" : q ? "relevance" : "publications";
    const page = Math.min(OPENALEX_MAX_PAGE, Math.max(1, Number.parseInt(paramOne(params, "page", "1"), 10) || 1));
    const snapshotFacets = getRepositorySearch({}).facets;
    const zero = <T extends { value: string }>(list: T[]) => list.map((facet) => ({ value: facet.value, count: 0 }));
    const qs = new URLSearchParams({
      filter: "type:repository,country_code:ID",
      sort: sort === "alphabetical" ? "display_name:asc" : "works_count:desc",
      "per-page": String(PER_PAGE),
      page: String(page),
    });
    if (q) qs.set("search", q);
    const data = await readAcademicJson(`https://api.openalex.org/sources?${qs}`);
    const items = array(data.results).map(mapLiveRepositoryRecord).filter((repo) => repo.repositoryName);
    const total = num(object(data.meta).count);
    return {
      q,
      filters,
      base: items,
      items,
      total,
      page,
      totalPages: Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total / PER_PAGE))),
      perPage: PER_PAGE,
      sort,
      facets: {
        types: zero(snapshotFacets.types),
        provinces: zero(snapshotFacets.provinces),
        countries: zero(snapshotFacets.countries),
        subjects: zero(snapshotFacets.subjects),
        software: zero(snapshotFacets.software),
        sizes: zero(snapshotFacets.sizes),
        oai: zero(snapshotFacets.oai),
      },
      activeFilterCount: 0,
      providerName: "OpenAlex",
      dataMode: "live" as const,
    };
  } catch {
    return getRepositorySearch(params);
  }
}

export async function getLiveRepositoryDetail(
  slug: string,
): Promise<{ repository: Repository; institution: Institution | null } | null> {
  const match = slug.match(/^openalex-(s\d+)$/i);
  if (!match) return null;
  try {
    const raw = await readAcademicJson(`https://api.openalex.org/sources/${match[1].toUpperCase()}`);
    const repository = mapLiveRepositoryRecord(raw);
    const hostName = text(raw.host_organization_name);
    const institution: Institution | null = repository.institutionId
      ? enrichRepositoryInstitution({
          id: repository.institutionId,
          name: hostName || repository.repositoryName,
          shortName: hostName || repository.repositoryName,
          type: "university",
          country: "",
          city: "",
          province: "",
          website: "",
          fieldKeys: [],
          description: { en: "", id: "" },
          provenance: provenance("openalex", text(raw.host_organization)),
        })
      : null;
    return { repository, institution };
  } catch {
    return null;
  }
}

/** Live OpenAlex journal detail with paginated recent (five-year) works. */
export async function getLiveSourceDetail(id: string, params: SearchParams = {}): Promise<SourceDetailData | null> {
  const match = id.match(/^source-(s\d+)$/i);
  if (!match) return null;
  try {
    const sid = match[1].toUpperCase();
    const requestedPage = Math.max(1, paramInt(params, "page", 1));
    const page = Math.min(OPENALEX_MAX_PAGE, requestedPage);
    const [raw, worksData] = await Promise.all([
      readAcademicJson(`https://api.openalex.org/sources/${sid}`),
      readAcademicJson(
        `https://api.openalex.org/works?${new URLSearchParams({
          filter: `locations.source.id:${sid},${openAlexYearFilter([])}`,
          sort: "publication_date:desc",
          per_page: String(PER_PAGE),
          page: String(page),
        })}`,
      ),
    ]);
    const source = mapLiveSourceRecord(raw);
    if (!source.name) return null;
    const works = array(worksData.results).map(mapLiveOpenAlex).filter((work) => isRecentPublication(work.year));
    const cards = works.map(liveWorkCard);
    const years = works.map((work) => work.year).filter(Boolean);
    const cited = works.reduce((sum, work) => sum + work.externalCitedBy, 0);
    const open = works.filter((work) => work.oa === "open").length;
    const total = num(object(worksData.meta).count);
    const totalPages = Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total / PER_PAGE)));
    return {
      source,
      metrics: {
        works,
        citations: cited,
        openAccess: open,
        oaShare: works.length ? Math.round((open / works.length) * 100) : 0,
        activePeriod: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—",
      },
      cardsByWorkId: new Map(cards.map((card) => [card.id, card])),
      totalWorks: total,
      page: Math.min(page, totalPages),
      perPage: PER_PAGE,
      totalPages,
    };
  } catch {
    return null;
  }
}

function mapLiveInstitutionRecord(raw: Json): Institution {
  const sid = shortId(raw.id);
  const geo = object(raw.geo);
  const names = array(raw.topics).map(t => text(object(t.field).display_name)).filter(Boolean);
  const fields: FieldKey[] = [];
  for (const name of names) {
    for (const [pattern, key] of FIELD_BY_OPENALEX) {
      if (pattern.test(name) && !fields.includes(key)) { fields.push(key); break; }
    }
  }
  const rawType = text(raw.type);
  const type: Institution["type"] = rawType === "education" ? "university" : rawType === "government" ? "government" : rawType === "facility" || rawType === "healthcare" ? "research" : "other";
  const name = text(raw.display_name);
  const acronyms = Array.isArray(raw.display_name_acronyms) ? raw.display_name_acronyms : [];
  return {
    id: `institution-${sid}`,
    name,
    shortName: text(acronyms[0]) || name,
    type,
    country: text(raw.country_code),
    city: text(geo.city),
    province: text(geo.region) || undefined,
    website: safeUrl(raw.homepage_url) ?? "",
    fieldKeys: fields.slice(0, 6),
    foundingYear: num(raw.founding_year) || undefined,
    description: {
      en: "Institution metadata from OpenAlex. Counters are all-time OpenAlex index coverage, not a five-year count.",
      id: "Metadata institusi dari OpenAlex. Hitungan adalah cakupan indeks OpenAlex sepanjang tahun, bukan hitungan lima tahun.",
    },
    indexWorksCount: num(raw.works_count),
    indexCitedByCount: num(raw.cited_by_count),
    provenance: provenance("openalex", text(raw.id)),
  };
}

/** Live OpenAlex author search. Falls back to the bundled catalogue on failure. */
export async function searchLiveAuthors(params: SearchParams): Promise<EntityResult<Author>> {
  try {
    const q = paramOne(params, "q").trim().slice(0, 300);
    const alphabetical = paramOne(params, "sort") === "alphabetical";
    const page = Math.min(OPENALEX_MAX_PAGE, Math.max(1, Number.parseInt(paramOne(params, "page", "1"), 10) || 1));
    const filters: string[] = [];
    if (paramOne(params, "orcid") === "1") filters.push("has_orcid:true");
    const country = paramValues(params, "country").find((value) => /^[A-Za-z]{2}$/.test(value));
    if (country) filters.push(`last_known_institutions.country_code:${country.toUpperCase()}`);
    const qs = new URLSearchParams({
      ...(filters.length ? { filter: filters.join(",") } : {}),
      sort: alphabetical ? "display_name:asc" : "works_count:desc",
      "per-page": String(PER_PAGE),
      page: String(page),
    });
    if (q) qs.set("search", q);
    const data = await readAcademicJson(`https://api.openalex.org/authors?${qs}`);
    const items = array(data.results).map(mapAuthor).filter((author) => author.name);
    const total = num(object(data.meta).count);
    return {
      items, total, page, perPage: PER_PAGE, totalPages: Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total / PER_PAGE))),
      providerName: "OpenAlex", dataMode: "live" as const,
      sourceNotice: "Hasil API langsung OpenAlex untuk penulis. Angka publikasi dan sitasi adalah cakupan indeks OpenAlex sepanjang tahun, belum disimpan ke Supabase.",
    };
  } catch {
    return getAuthorSearch(params);
  }
}

/** Live OpenAlex institution search. Falls back to the bundled catalogue on failure. */
function institutionFacetUrl(filters: string[], group: string, q: string): string {
  const qs = new URLSearchParams({
    ...(filters.length ? { filter: filters.join(",") } : {}),
    group_by: group,
    "per-page": "200",
  });
  if (q) qs.set("search", q);
  return `https://api.openalex.org/institutions?${qs}`;
}

export async function searchLiveInstitutions(params: SearchParams): Promise<EntityResult<Institution>> {
  try {
    const q = paramOne(params, "q").trim().slice(0, 300);
    const alphabetical = paramOne(params, "sort") === "alphabetical";
    const page = Math.min(OPENALEX_MAX_PAGE, Math.max(1, Number.parseInt(paramOne(params, "page", "1"), 10) || 1));
    const types = [...new Set(
      paramValues(params, "itype").filter((value): value is typeof INSTITUTION_TYPE_VALUES[number] =>
        (INSTITUTION_TYPE_VALUES as readonly string[]).includes(value),
      ),
    )];
    const countries = [...new Set(
      paramValues(params, "country")
        .map((value) => value.toUpperCase())
        .filter((value) => /^[A-Z]{2}$/.test(value)),
    )];
    const institutionFilters = (omit?: "type" | "country") => {
      const filters: string[] = [];
      if (types.length > 0 && omit !== "type") filters.push(`type:${types.join("|")}`);
      if (countries.length > 0 && omit !== "country") filters.push(`country_code:${countries.join("|")}`);
      return filters;
    };
    const activeFilters = institutionFilters();
    const qs = new URLSearchParams({
      ...(activeFilters.length ? { filter: activeFilters.join(",") } : {}),
      sort: alphabetical ? "display_name:asc" : "works_count:desc",
      "per-page": String(PER_PAGE),
      page: String(page),
    });
    if (q) qs.set("search", q);
    const [data, typeGroups, countryGroups] = await Promise.all([
      readAcademicJson(`https://api.openalex.org/institutions?${qs}`),
      readOpenAlexGroups(institutionFacetUrl(institutionFilters("type"), "type", q)),
      readOpenAlexGroups(institutionFacetUrl(institutionFilters("country"), "country_code", q)),
    ]);
    const items = array(data.results).map(mapLiveInstitutionRecord).filter((institution) => institution.name);
    const total = num(object(data.meta).count);
    const allowedTypes = new Set<string>(INSTITUTION_TYPE_VALUES);
    return {
      items, total, page, perPage: PER_PAGE, totalPages: Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total / PER_PAGE))),
      providerName: "OpenAlex", dataMode: "live" as const,
      sourceNotice: "Hasil API langsung OpenAlex untuk institusi. Angka publikasi dan sitasi adalah cakupan indeks OpenAlex sepanjang tahun, belum disimpan ke Supabase.",
      facets: {
        types: typeGroups
          .filter((group) => allowedTypes.has(group.key))
          .map((group) => ({ value: group.key, label: group.key, count: group.count })),
        countries: countryFacet(countryGroups),
      },
    };
  } catch {
    return getInstitutionSearch(params);
  }
}

/** Live OpenAlex author detail with recent (five-year) works. */
export async function getLiveAuthorDetail(id: string): Promise<AuthorDetailData | null> {
  const match = id.match(/^author-([a-z]\d+)$/i);
  if (!match || cachedAuthors.some((author) => author.id === id)) return null;
  try {
    const sid = match[1].toUpperCase();
    const yearFilter = openAlexYearFilter([]);
    const [raw, worksData, oaData] = await Promise.all([
      readAcademicJson(`https://api.openalex.org/authors/${sid}`),
      readAcademicJson(
        `https://api.openalex.org/works?${new URLSearchParams({
          filter: `author.id:${sid},${yearFilter}`,
          sort: "publication_date:desc",
          "per-page": "25",
        })}`,
      ),
      readAcademicJson(
        `https://api.openalex.org/works?${new URLSearchParams({
          filter: `author.id:${sid},${yearFilter},is_oa:true`,
          "per-page": "1",
        })}`,
      ),
    ]);
    const author = mapAuthor(raw);
    if (!author.name) return null;
    const works = array(worksData.results).map(mapLiveOpenAlex).filter((work) => isRecentPublication(work.year));
    const cards = new Map(works.map((work) => {
      const card = liveWorkCard(work);
      return [card.id, card] as const;
    }));
    const institutionNameById = new Map<string, string>();
    author.affiliationIds.forEach((affiliationId, index) => {
      const name = author.affiliationNames?.[index];
      if (name) institutionNameById.set(affiliationId, name);
    });
    for (const work of works) {
      for (const institution of work.liveInstitutions) institutionNameById.set(institution.id, institution.name);
    }
    const coAuthorMap = new Map<string, Author>();
    for (const work of works) {
      for (const coAuthor of work.liveAuthors) {
        if (coAuthor.id === author.id || !coAuthor.name || coAuthorMap.has(coAuthor.id)) continue;
        coAuthorMap.set(coAuthor.id, coAuthor);
      }
    }
    const window = getReferenceWindow();
    return {
      author,
      works,
      citations: num(raw.cited_by_count),
      openAccessCount: num(object(oaData.meta).count),
      coAuthors: [...coAuthorMap.values()].slice(0, 12),
      institutionNameById,
      cardsByWorkId: cards,
      dataNotice: `Data profil dari OpenAlex. Angka sitasi adalah total sepanjang tahun; daftar publikasi dibatasi ${window.label}.`,
    };
  } catch {
    return null;
  }
}

/** Live OpenAlex institution detail with recent (five-year) works and authors. */
export async function getLiveInstitutionDetail(id: string): Promise<InstitutionDetailData | null> {
  const match = id.match(/^institution-([a-z]\d+)$/i);
  if (!match || cachedInstitutions.some((institution) => institution.id === id)) return null;
  try {
    const sid = match[1].toUpperCase();
    const yearFilter = openAlexYearFilter([]);
    const [raw, worksData] = await Promise.all([
      readAcademicJson(`https://api.openalex.org/institutions/${sid}`),
      readAcademicJson(
        `https://api.openalex.org/works?${new URLSearchParams({
          filter: `institutions.id:${sid},${yearFilter}`,
          sort: "publication_date:desc",
          "per-page": "25",
        })}`,
      ),
    ]);
    const institution = mapLiveInstitutionRecord(raw);
    if (!institution.name) return null;
    const works = array(worksData.results).map(mapLiveOpenAlex).filter((work) => isRecentPublication(work.year));
    const cards = new Map(works.map((work) => {
      const card = liveWorkCard(work);
      return [card.id, card] as const;
    }));
    const authorMap = new Map<string, Author>();
    const authorWorksCountById = new Map<string, number>();
    for (const work of works) {
      for (const author of work.liveAuthors) {
        if (!author.name) continue;
        if (!authorMap.has(author.id)) authorMap.set(author.id, author);
        authorWorksCountById.set(author.id, (authorWorksCountById.get(author.id) ?? 0) + 1);
      }
    }
    const window = getReferenceWindow();
    return {
      institution,
      metrics: {
        works,
        authors: [...authorMap.values()].slice(0, 12),
        citations: num(raw.cited_by_count),
        fields: Array.from(new Set(works.map((work) => work.field))),
      },
      repository: null,
      repositoryWorksCount: 0,
      authorWorksCountById,
      cardsByWorkId: cards,
      dataNotice: `Data institusi dari OpenAlex. Angka sitasi adalah total sepanjang tahun; daftar publikasi dibatasi ${window.label}.`,
    };
  } catch {
    return null;
  }
}

function wrap<T extends {provenance:{isDemo:boolean}}>(result: {items:T[];total:number;page:number;perPage:number;totalPages:number}): ProviderSearchResult<T> {
  return { ...result, provider:"catalog-snapshot", demo:result.items.some(i=>i.provenance.isDemo) };
}
function toParams(input: ProviderSearchQuery): SearchParams {
  return {...input.filters,q:input.query,page:String(input.page??1)};
}
export const liveProvider: AcademicDataProvider = {
  id:"live-discovery", name:"OpenAlex / DOAJ / Semantic Scholar / PubMed / arXiv / real metadata cache", status:"connected",
  capabilities:{works:true,authors:true,sources:true,institutions:true,repositories:true,citations:true,verifiedFullText:false},
  async searchWorks(input){
    const result=await searchLiveWorks(toParams(input));
    return {...result,provider:result.providerName,demo:false};
  },
  async getWork(id){return (await getLiveWorkDetail(id))?.work ?? getWork(id) ?? null;},
  async searchAuthors(input){const result=await searchLiveAuthors(toParams(input));return {...result,provider:result.providerName ?? "catalog-snapshot",demo:result.items.some(i=>i.provenance.isDemo)};},
  async searchSources(input){const result=await searchLiveSources(toParams(input));return {...result,provider:"OpenAlex",demo:false};},
  async searchInstitutions(input){const result=await searchLiveInstitutions(toParams(input));return {...result,provider:result.providerName ?? "catalog-snapshot",demo:result.items.some(i=>i.provenance.isDemo)};},
  async searchRepositories(input){const result=await searchLiveRepositories(toParams(input));return {...result,provider:"OpenAlex",demo:false};},
};
