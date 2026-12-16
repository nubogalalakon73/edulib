import { crossrefYearFilter, isRecentPublication, onlyRecentReferences } from "@/lib/reference-policy";
import type { Work } from "@/lib/types";
import { toWork } from "./normalize";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

/**
 * Live Crossref connector (https://api.crossref.org).
 * No API key; CROSSREF_MAILTO joins the polite pool.
 */
export const CROSSREF_BASE_URL =
  process.env.CROSSREF_API_BASE_URL ?? "https://api.crossref.org";
export const CROSSREF_MAILTO_ENV = "CROSSREF_MAILTO";

const PER_PAGE = 10;

function mailto(): string {
  return process.env[CROSSREF_MAILTO_ENV]?.trim() || "research@example.com";
}

interface CrossrefItem {
  DOI?: string;
  title?: string[];
  author?: Array<{ given?: string; family?: string; name?: string; ORCID?: string }>;
  "container-title"?: string[];
  publisher?: string;
  published?: { "date-parts"?: number[][] };
  issued?: { "date-parts"?: number[][] };
  created?: { "date-parts"?: number[][] };
  URL?: string;
  abstract?: string;
  subject?: string[];
  type?: string;
  volume?: string;
  issue?: string;
  page?: string;
  license?: Array<{ URL?: string }>;
  "is-referenced-by-count"?: number;
  reference?: Array<{ DOI?: string; key?: string }>;
}

function yearOf(item: CrossrefItem): number | null {
  const parts =
    item.published?.["date-parts"]?.[0] ??
    item.issued?.["date-parts"]?.[0];
  return typeof parts?.[0] === "number" ? parts[0] : null;
}

function dateOf(item: CrossrefItem): string | null {
  const parts =
    item.published?.["date-parts"]?.[0] ??
    item.issued?.["date-parts"]?.[0];
  if (!parts?.[0]) return null;
  const [y, m = 1, d = 1] = parts;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function mapWork(item: CrossrefItem): Work {
  const authors = (item.author ?? [])
    .map((a) => ({
      externalId: a.ORCID?.replace("https://orcid.org/", ""),
      name: a.name ?? [a.given, a.family].filter(Boolean).join(" "),
    }))
    .filter((a) => a.name);
  const abstract = item.abstract
    ? item.abstract.replace(/<[^>]+>/g, "")
    : "";

  return toWork({
    provider: "crossref",
    externalId: item.DOI ?? item.title?.[0] ?? "unknown",
    title: item.title?.[0] ?? "Tanpa judul",
    abstract,
    type: item.type,
    year: yearOf(item),
    publicationDate: dateOf(item),
    sourceName: item["container-title"]?.[0] ?? null,
    authors,
    topics: item.subject ?? [],
    doi: item.DOI ?? null,
    oa: item.license?.length ? "open" : "unknown",
    license: item.license?.[0]?.URL ?? null,
    originalUrl: item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : null),
    volume: item.volume,
    issue: item.issue,
    pages: item.page,
    references: (item.reference ?? [])
      .map((r) => r.DOI)
      .filter((d): d is string => Boolean(d)),
  });
}

async function fetchJson(path: string): Promise<unknown> {
  const separator = path.includes("?") ? "&" : "?";
  const url = `${CROSSREF_BASE_URL}${path}${separator}mailto=${encodeURIComponent(mailto())}`;
  const headers = {
    Accept: "application/json",
    "User-Agent": `EduLib/1.0 (mailto:${mailto()})`,
  };
  let res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 429) {
    // Public-pool throttling: wait briefly, then retry once.
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
  }
  if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
  return res.json();
}

export const crossrefProvider: AcademicDataProvider = {
  id: "crossref",
  name: "Crossref",
  status: "connected",
  docsUrl: "https://api.crossref.org/swagger-ui/index.html",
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
    const offset = (page - 1) * PER_PAGE;
    const data = (await fetchJson(
      `/works?query=${encodeURIComponent(query.query)}&filter=${encodeURIComponent(crossrefYearFilter())}&rows=${PER_PAGE}&offset=${offset}`,
    )) as {
      message?: { "total-results"?: number; items?: CrossrefItem[] };
    };
    const items = onlyRecentReferences((data.message?.items ?? []).map(mapWork));
    const total = data.message?.["total-results"] ?? items.length;
    const result: ProviderSearchResult<Work> = {
      provider: this.id,
      demo: false,
      total,
      page,
      perPage: PER_PAGE,
      totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
      items,
    };
    return result;
  },
  async getWork(id: string) {
    const doi = id.replace(/^crossref-/, "").replace(/-/g, "/");
    const data = (await fetchJson(
      `/works/${encodeURIComponent(doi)}`,
    )) as { message?: CrossrefItem };
    const work = data.message ? mapWork(data.message) : null;
    return work && isRecentPublication(work.year) ? work : null;
  },
};
