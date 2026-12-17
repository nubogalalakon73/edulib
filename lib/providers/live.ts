import { doajYearQuery, getReferenceWindow, isRecentPublication, onlyRecentReferences, openAlexYearFilter } from "@/lib/reference-policy";
import { cache } from "react";
import { authors as cachedAuthors, getWork, sources as cachedSources } from "@/lib/data";
import {
  getAuthorSearch, getInstitutionSearch, getRepositorySearch, getSourceSearch,
  getWorkSearch, paramOne, parseWorkFilters, PER_PAGE, toWorkCardData, workFilterCount,
  type WorkCardData,
} from "@/lib/queries";
import type { Author, Institution, SearchParams, Source, Work } from "@/lib/types";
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

// Cache successes briefly; honor throttling without hammering the provider.
export const readAcademicJson = cache(async (input: string): Promise<Json> => {
  const url = new URL(input);
  if ((cooldown.get(url.host) ?? 0) > Date.now()) throw new Error("provider_rate_limited");
  if (url.host === "api.openalex.org" && process.env.OPENALEX_API_KEY) url.searchParams.set("api_key", process.env.OPENALEX_API_KEY);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(5000),
  });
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
  return {
    id: `author-${shortId(raw.id)}`, name,
    orcid: text(raw.orcid).replace("https://orcid.org/", ""),
    affiliationIds: array(raw.last_known_institutions).map(i => `institution-${shortId(i.id)}`),
    topics: array(raw.topics).map(t => text(t.display_name)).filter(Boolean).slice(0, 6),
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
  const page = Math.min(100, Math.max(1, Number.parseInt(paramOne(params,"page","1"),10)||1));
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
    totalPages: Math.max(1, Math.min(100, Math.ceil(total/PER_PAGE))), filters,
    // Provider queries do not return global facets: do not reuse snapshot facet counts.
    facets: { years: [], types: [], fields: [], countries: [], sources: [], institutions: [], languages: [], oaOpen: 0 },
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
  async searchAuthors(input){return wrap(getAuthorSearch(toParams(input)));},
  async searchSources(input){return wrap(getSourceSearch(toParams(input)));},
  async searchInstitutions(input){return wrap(getInstitutionSearch(toParams(input)));},
  async searchRepositories(input){return wrap(getRepositorySearch(toParams(input)));},
};
