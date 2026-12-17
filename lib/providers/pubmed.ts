import { getReferenceWindow, isRecentPublication, onlyRecentReferences } from "@/lib/reference-policy";
import type { Work } from "@/lib/types";
import { toWork } from "./normalize";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

/**
 * Live PubMed connector using NCBI E-utilities (esearch + esummary).
 * No API key is required; NCBI_API_KEY raises the rate limit and NCBI_EMAIL
 * identifies the caller.
 */
export const PUBMED_BASE_URL =
  process.env.PUBMED_API_BASE_URL ?? "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
export const NCBI_API_KEY_ENV = "NCBI_API_KEY";
export const NCBI_EMAIL_ENV = "NCBI_EMAIL";

const PER_PAGE = 10;

interface PubmedSummary {
  uid?: string;
  title?: string;
  pubdate?: string;
  source?: string;
  authors?: Array<{ name?: string }>;
  articleids?: Array<{ idtype?: string; value?: string }>;
}

function baseParams(): URLSearchParams {
  const params = new URLSearchParams({ db: "pubmed", tool: "edulib" });
  const email = process.env[NCBI_EMAIL_ENV]?.trim();
  const apiKey = process.env[NCBI_API_KEY_ENV]?.trim();
  if (email) params.set("email", email);
  if (apiKey) params.set("api_key", apiKey);
  return params;
}

async function fetchJson(path: string, params: URLSearchParams): Promise<unknown> {
  const res = await fetch(`${PUBMED_BASE_URL}${path}?${params}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`PubMed HTTP ${res.status}`);
  return res.json();
}

function yearOf(pubdate: string | undefined): number | null {
  const match = (pubdate ?? "").match(/(?:19|20)\d{2}/);
  return match ? Number.parseInt(match[0], 10) : null;
}

function mapSummary(item: PubmedSummary): Work {
  const doi =
    item.articleids?.find((entry) => entry.idtype === "doi")?.value ?? null;
  const uid = item.uid ?? "";
  return toWork({
    provider: "pubmed",
    externalId: uid || doi || item.title || "unknown",
    title: (item.title ?? "Tanpa judul").replace(/<[^>]+>/g, ""),
    year: yearOf(item.pubdate),
    publicationDate: null,
    type: "article",
    sourceName: item.source || null,
    authorNames: (item.authors ?? [])
      .map((author) => author.name)
      .filter((name): name is string => Boolean(name)),
    doi,
    oa: "unknown",
    oaVerified: false,
    originalUrl: uid ? `https://pubmed.ncbi.nlm.nih.gov/${uid}/` : doi ? `https://doi.org/${doi}` : null,
  });
}

function summarize(
  payload: unknown,
  ids: string[],
  page: number,
  total: number,
): ProviderSearchResult<Work> {
  const result = (payload as { result?: Record<string, PubmedSummary> & { uids?: string[] } })?.result;
  if (!result || !Array.isArray(result.uids)) throw new Error("PubMed unexpected response");
  const items = onlyRecentReferences(
    result.uids
      .filter((uid) => ids.includes(uid))
      .map((uid) => mapSummary({ ...result[uid], uid })),
  );
  return {
    provider: "pubmed",
    demo: false,
    total,
    page,
    perPage: PER_PAGE,
    totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
    items,
  };
}

export const pubmedProvider: AcademicDataProvider = {
  id: "pubmed",
  name: "PubMed",
  status: "connected",
  docsUrl: "https://www.ncbi.nlm.nih.gov/books/NBK25501/",
  capabilities: {
    works: true,
    authors: false,
    sources: false,
    institutions: false,
    repositories: false,
    citations: false,
    verifiedFullText: false,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const { fromDate, untilDate } = getReferenceWindow();
    const escaped = query.query.replace(/["\\]/g, " ").trim();
    const term = escaped
      ? `(${escaped}) AND ("${fromDate}"[Date - Publication] : "${untilDate}"[Date - Publication])`
      : `"${fromDate}"[Date - Publication] : "${untilDate}"[Date - Publication]`;
    const searchParams = baseParams();
    searchParams.set("retmode", "json");
    searchParams.set("term", term);
    searchParams.set("retmax", String(PER_PAGE));
    searchParams.set("retstart", String((page - 1) * PER_PAGE));
    searchParams.set("sort", "pub+date");
    const searchData = (await fetchJson("/esearch.fcgi", searchParams)) as {
      esearchresult?: { idlist?: string[]; count?: string };
    };
    const esearch = searchData.esearchresult;
    if (!esearch || !Array.isArray(esearch.idlist)) {
      throw new Error("PubMed unexpected response");
    }
    const ids = esearch.idlist.filter((id) => /^\d+$/.test(id));
    const total = Number.parseInt(esearch.count ?? "0", 10) || 0;
    if (ids.length === 0) return summarize({ result: { uids: [] } }, ids, page, total);
    const summaryParams = baseParams();
    summaryParams.set("retmode", "json");
    summaryParams.set("id", ids.join(","));
    const summaryData = await fetchJson("/esummary.fcgi", summaryParams);
    return summarize(summaryData, ids, page, total);
  },
  async getWork(id: string) {
    const uid = id.replace(/^pubmed-/, "");
    if (!/^\d+$/.test(uid)) return null;
    const params = baseParams();
    params.set("retmode", "json");
    params.set("id", uid);
    const result = summarize(await fetchJson("/esummary.fcgi", params), [uid], 1, 1);
    const work = result.items[0] ?? null;
    return work && isRecentPublication(work.year) ? work : null;
  },
};
