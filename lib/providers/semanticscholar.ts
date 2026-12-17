import { getReferenceWindow, isRecentPublication, onlyRecentReferences } from "@/lib/reference-policy";
import type { Work } from "@/lib/types";
import { toWork } from "./normalize";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

/**
 * Live Semantic Scholar Academic Graph connector.
 * No API key is required for low-volume use; SEMANTIC_SCHOLAR_API_KEY raises
 * the shared rate limit.
 */
export const SEMANTIC_SCHOLAR_BASE_URL =
  process.env.SEMANTIC_SCHOLAR_API_BASE_URL ?? "https://api.semanticscholar.org/graph/v1";
export const SEMANTIC_SCHOLAR_API_KEY_ENV = "SEMANTIC_SCHOLAR_API_KEY";

const PER_PAGE = 10;
const FIELDS = [
  "paperId",
  "title",
  "abstract",
  "year",
  "publicationDate",
  "authors",
  "venue",
  "externalIds",
  "openAccessPdf",
  "url",
  "publicationTypes",
].join(",");

interface SemanticScholarPaper {
  paperId?: string;
  title?: string;
  abstract?: string | null;
  year?: number | null;
  publicationDate?: string | null;
  authors?: Array<{ name?: string }>;
  venue?: string | null;
  externalIds?: { DOI?: string | null } | null;
  openAccessPdf?: { url?: string | null } | null;
  url?: string | null;
  publicationTypes?: string[] | null;
}

function headers(): Record<string, string> {
  const key = process.env[SEMANTIC_SCHOLAR_API_KEY_ENV]?.trim();
  return {
    Accept: "application/json",
    ...(key ? { "x-api-key": key } : {}),
  };
}

async function fetchJson(path: string): Promise<unknown> {
  const res = await fetch(`${SEMANTIC_SCHOLAR_BASE_URL}${path}`, {
    headers: headers(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Semantic Scholar HTTP ${res.status}`);
  return res.json();
}

function mapPaper(paper: SemanticScholarPaper): Work {
  const doi = paper.externalIds?.DOI ?? null;
  const paperType = (paper.publicationTypes ?? []).join(" ").toLowerCase();
  const type = paperType.includes("review")
    ? "review"
    : paperType.includes("conference")
      ? "conference"
      : "article";
  return toWork({
    provider: "semanticscholar",
    externalId: paper.paperId ?? doi ?? paper.title ?? "unknown",
    title: paper.title ?? "Tanpa judul",
    abstract: paper.abstract ?? "",
    year: paper.year ?? null,
    publicationDate: paper.publicationDate ?? null,
    type,
    sourceName: paper.venue || null,
    authorNames: (paper.authors ?? [])
      .map((author) => author.name)
      .filter((name): name is string => Boolean(name)),
    doi,
    oa: paper.openAccessPdf?.url ? "open" : "unknown",
    oaVerified: false,
    originalUrl:
      paper.url ??
      paper.openAccessPdf?.url ??
      (doi ? `https://doi.org/${doi}` : null),
  });
}

function wrap(
  items: Work[],
  total: number,
  page: number,
): ProviderSearchResult<Work> {
  return {
    provider: "semanticscholar",
    demo: false,
    total,
    page,
    perPage: PER_PAGE,
    totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
    items,
  };
}

export const semanticScholarProvider: AcademicDataProvider = {
  id: "semanticscholar",
  name: "Semantic Scholar",
  status: "connected",
  docsUrl: "https://api.semanticscholar.org/api-docs/",
  capabilities: {
    works: true,
    authors: false,
    sources: false,
    institutions: false,
    repositories: false,
    citations: true,
    verifiedFullText: false,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const { fromYear, toYear } = getReferenceWindow();
    const offset = (page - 1) * PER_PAGE;
    const qs = new URLSearchParams({
      query: query.query,
      year: `${fromYear}-${toYear}`,
      limit: String(PER_PAGE),
      offset: String(offset),
      fields: FIELDS,
    });
    const data = (await fetchJson(`/paper/search?${qs}`)) as {
      total?: number;
      data?: SemanticScholarPaper[];
    };
    if (!Array.isArray(data.data)) throw new Error("Semantic Scholar unexpected response");
    const items = onlyRecentReferences(data.data.map(mapPaper));
    return wrap(items, data.total ?? items.length, page);
  },
  async getWork(id: string) {
    const paperId = id.replace(/^semanticscholar-/, "");
    if (!/^[a-z0-9]+$/i.test(paperId)) return null;
    const data = (await fetchJson(
      `/paper/${encodeURIComponent(paperId)}?fields=${FIELDS}`,
    )) as SemanticScholarPaper;
    const work = data.paperId ? mapPaper(data) : null;
    return work && isRecentPublication(work.year) ? work : null;
  },
};
