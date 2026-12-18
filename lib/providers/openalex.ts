import { isRecentPublication, onlyRecentReferences, openAlexYearFilter } from "@/lib/reference-policy";
import type { Author, Institution, Source, Work } from "@/lib/types";
import { provenance, slugify, toWork } from "./normalize";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

/**
 * Live OpenAlex connector (https://docs.openalex.org).
 * Uses server-only OPENALEX_API_KEY when configured; OPENALEX_MAILTO is optional.
 */
export const OPENALEX_BASE_URL =
  (process.env.OPENALEX_API_BASE_URL ?? "https://api.openalex.org").replace(/\/+$/, "");
export const OPENALEX_MAILTO_ENV = "OPENALEX_MAILTO";

const PER_PAGE = 10;

function buildFetchUrl(path: string): URL {
  const url = new URL(`${OPENALEX_BASE_URL}${path}`);
  const mail = process.env[OPENALEX_MAILTO_ENV]?.trim();
  if (mail) url.searchParams.set("mailto", mail);
  const key = process.env.OPENALEX_API_KEY?.trim();
  if (key) url.searchParams.set("api_key", key);
  return url;
}

interface OpenAlexWork {
  id?: string;
  display_name?: string;
  publication_year?: number;
  publication_date?: string;
  type?: string;
  doi?: string;
  language?: string;
  cited_by_count?: number;
  abstract_inverted_index?: Record<string, number[]> | null;
  primary_location?: {
    source?: { display_name?: string };
    landing_page_url?: string;
  } | null;
  open_access?: { is_oa?: boolean };
  authorships?: Array<{
    author?: { id?: string; display_name?: string };
    institutions?: Array<{ id?: string; display_name?: string }>;
  }>;
  topics?: Array<{ display_name?: string }>;
  keywords?: Array<{ display_name?: string }>;
  referenced_works?: string[];
}

function reconstructAbstract(
  inverted: Record<string, number[]> | null | undefined,
): string {
  if (!inverted) return "";
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(inverted)) {
    for (const pos of positions) words.push({ pos, word });
  }
  words.sort((a, b) => a.pos - b.pos);
  return words.map((w) => w.word).join(" ");
}

function mapWork(work: OpenAlexWork): Work {
  const doi = work.doi
    ? work.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    : null;
  const authors = (work.authorships ?? [])
    .filter((a) => a.author?.display_name)
    .map((a) => ({
      externalId: a.author?.id?.replace("https://openalex.org/", ""),
      name: a.author?.display_name as string,
    }));
  const institutionById = new Map<string, { externalId?: string; name: string }>();
  for (const authorship of work.authorships ?? []) {
    for (const institution of authorship.institutions ?? []) {
      if (!institution.display_name) continue;
      const key = institution.id ?? institution.display_name;
      if (!institutionById.has(key)) {
        institutionById.set(key, {
          externalId: institution.id?.replace("https://openalex.org/", ""),
          name: institution.display_name,
        });
      }
    }
  }
  const institutions = Array.from(institutionById.values());
  const topics = [
    ...(work.topics ?? []).map((t) => t.display_name),
    ...(work.keywords ?? []).map((k) => k.display_name),
  ].filter((t): t is string => Boolean(t));

  return toWork({
    provider: "openalex",
    externalId: work.id?.replace("https://openalex.org/", "") ?? "unknown",
    title: work.display_name ?? "Tanpa judul",
    abstract: reconstructAbstract(work.abstract_inverted_index),
    language: work.language === "id" ? "id" : work.language === "en" ? "en" : undefined,
    type: work.type,
    year: work.publication_year,
    publicationDate: work.publication_date,
    sourceName: work.primary_location?.source?.display_name ?? null,
    authors,
    institutions,
    topics: topics.slice(0, 8),
    doi,
    oa: work.open_access?.is_oa ? "open" : "unknown",
    originalUrl:
      work.primary_location?.landing_page_url ??
      (doi ? `https://doi.org/${doi}` : work.id ?? null),
    references: (work.referenced_works ?? []).map((r) =>
      r.replace("https://openalex.org/", ""),
    ),
  });
}

async function fetchJson(path: string): Promise<unknown> {
  const url = buildFetchUrl(path);
  const usedKey = url.searchParams.has("api_key");
  const init: RequestInit = {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  };
  let res = await fetch(url, init);
  // If the key is inactive, rejected, or over quota, retry OpenAlex anonymously.
  if (!res.ok && usedKey && [401, 403, 429].includes(res.status)) {
    const retryUrl = new URL(url);
    retryUrl.searchParams.delete("api_key");
    res = await fetch(retryUrl, init);
  }
  if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
  return res.json();
}

function wrap<T>(
  items: T[],
  total: number,
  page: number,
  provider: string,
): ProviderSearchResult<T> {
  return {
    provider,
    demo: false,
    total,
    page,
    perPage: PER_PAGE,
    totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
    items,
  };
}

export const openAlexProvider: AcademicDataProvider = {
  id: "openalex",
  name: "OpenAlex",
  status: "connected",
  docsUrl: "https://docs.openalex.org",
  capabilities: {
    works: true,
    authors: true,
    sources: true,
    institutions: true,
    repositories: false,
    citations: true,
    verifiedFullText: false,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const data = (await fetchJson(
      `/works?search=${encodeURIComponent(query.query)}&filter=${encodeURIComponent(openAlexYearFilter())}&per-page=${PER_PAGE}&page=${page}`,
    )) as { meta?: { count?: number }; results?: OpenAlexWork[] };
    const items = onlyRecentReferences((data.results ?? []).map(mapWork));
    return wrap(items, data.meta?.count ?? items.length, page, this.id);
  },
  async getWork(id: string) {
    const clean = id.replace(/^openalex-/, "");
    const data = (await fetchJson(`/works/${encodeURIComponent(clean)}`)) as OpenAlexWork;
    const work = mapWork(data);
    return isRecentPublication(work.year) ? work : null;
  },
  async searchAuthors(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const data = (await fetchJson(
      `/authors?search=${encodeURIComponent(query.query)}&per-page=${PER_PAGE}&page=${page}`,
    )) as {
      meta?: { count?: number };
      results?: Array<{
        id?: string;
        display_name?: string;
        orcid?: string;
        last_known_institutions?: Array<{ display_name?: string }>;
        topics?: Array<{ display_name?: string }>;
      }>;
    };
    const items: Author[] = (data.results ?? []).map((a) => ({
      id: `author-${slugify(a.display_name ?? "unknown")}`,
      name: a.display_name ?? "Unknown",
      orcid: a.orcid ? a.orcid.replace("https://orcid.org/", "") : "",
      affiliationIds: (a.last_known_institutions ?? []).map(
        (i) => `institution-${slugify(i.display_name ?? "")}`,
      ),
      topics: (a.topics ?? [])
        .map((t) => t.display_name)
        .filter((t): t is string => Boolean(t))
        .slice(0, 8),
      provenance: provenance("openalex", a.id ?? ""),
    }));
    return wrap(items, data.meta?.count ?? items.length, page, this.id);
  },
  async searchSources(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const data = (await fetchJson(
      `/sources?search=${encodeURIComponent(query.query)}&per-page=${PER_PAGE}&page=${page}`,
    )) as {
      meta?: { count?: number };
      results?: Array<{
        id?: string;
        display_name?: string;
        issn_l?: string;
        issn?: string[];
        host_organization_name?: string;
        country_code?: string;
        homepage_url?: string;
        is_oa?: boolean;
      }>;
    };
    const items: Source[] = (data.results ?? []).map((s) => ({
      id: `source-${slugify(s.display_name ?? "unknown")}`,
      name: s.display_name ?? "Unknown",
      issn: s.issn_l ?? s.issn?.[0] ?? "",
      eissn: s.issn?.find((i) => i !== s.issn_l) ?? "",
      publisher: s.host_organization_name ?? "",
      country: s.country_code ?? "",
      field: "library",
      openAccess: s.is_oa ? "full" : "unknown",
      website: s.homepage_url ?? "",
      description: { en: "", id: "" },
      provenance: provenance("openalex", s.id ?? ""),
    }));
    return wrap(items, data.meta?.count ?? items.length, page, this.id);
  },
  async searchInstitutions(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const data = (await fetchJson(
      `/institutions?search=${encodeURIComponent(query.query)}&per-page=${PER_PAGE}&page=${page}`,
    )) as {
      meta?: { count?: number };
      results?: Array<{
        id?: string;
        display_name?: string;
        country_code?: string;
        homepage_url?: string;
        type?: string;
      }>;
    };
    const items: Institution[] = (data.results ?? []).map((i) => ({
      id: `institution-${slugify(i.display_name ?? "unknown")}`,
      name: i.display_name ?? "Unknown",
      shortName: i.display_name ?? "",
      type: "university",
      country: i.country_code ?? "",
      city: "",
      website: i.homepage_url ?? "",
      fieldKeys: [],
      description: { en: "", id: "" },
      provenance: provenance("openalex", i.id ?? ""),
    }));
    return wrap(items, data.meta?.count ?? items.length, page, this.id);
  },
};
