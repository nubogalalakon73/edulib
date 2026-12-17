import { isRecentPublication, onlyRecentReferences } from "@/lib/reference-policy";
import type { Work } from "@/lib/types";
import { toWork } from "./normalize";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

/**
 * Live arXiv connector using the public Atom API (export.arxiv.org).
 * No API key is required. arXiv has no server-side 5-year publication filter
 * on the query endpoint, so records outside the reference window are removed
 * before results are returned.
 */
export const ARXIV_BASE_URL =
  process.env.ARXIV_API_BASE_URL ?? "https://export.arxiv.org/api/query";

const PER_PAGE = 10;

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function firstTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return match ? decodeXml(match[1]) : "";
}

function entryId(xml: string): string {
  const raw = firstTag(xml, "id");
  const match = raw.match(/abs\/([^/?#]+?)(?:v\d+)?$/);
  return match ? match[1] : raw;
}

function mapEntry(block: string): Work | null {
  const externalId = entryId(block);
  const title = firstTag(block, "title");
  if (!externalId || !title) return null;
  const published = firstTag(block, "published");
  const year = published ? Number.parseInt(published.slice(0, 4), 10) : null;
  const authors: string[] = [];
  const authorBlocks = block.match(/<author>[\s\S]*?<\/author>/g) ?? [];
  for (const authorBlock of authorBlocks) {
    const name = firstTag(authorBlock, "name");
    if (name) authors.push(name);
  }
  const categories = Array.from(block.matchAll(/<category[^>]*term="([^"]+)"/g), (m) => m[1]);
  const doi = firstTag(block, "arxiv:doi") || null;
  const journalRef = firstTag(block, "arxiv:journal_ref") || null;
  return toWork({
    provider: "arxiv",
    externalId,
    title,
    abstract: firstTag(block, "summary"),
    year: Number.isFinite(year) ? year : null,
    publicationDate: published || null,
    type: "preprint",
    sourceName: journalRef || "arXiv",
    authorNames: authors,
    topics: categories,
    doi,
    oa: "open",
    oaVerified: false,
    originalUrl: `https://arxiv.org/abs/${externalId}`,
  });
}

async function fetchAtom(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { Accept: "application/atom+xml" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`arXiv HTTP ${res.status}`);
  return res.text();
}

function parseFeed(xml: string): { total: number; works: Work[] } {
  if (!xml.includes("<feed")) throw new Error("arXiv unexpected response");
  const totalMatch = xml.match(/<opensearch:totalResults[^>]*>(\d+)<\/opensearch:totalResults>/);
  const blocks = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const works = blocks
    .map(mapEntry)
    .filter((work): work is Work => Boolean(work));
  const total = totalMatch ? Number.parseInt(totalMatch[1], 10) : works.length;
  return { total, works };
}

export const arxivProvider: AcademicDataProvider = {
  id: "arxiv",
  name: "arXiv",
  status: "connected",
  docsUrl: "https://info.arxiv.org/help/api/user-manual.html",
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
    const escaped = query.query.replace(/[:"()]/g, " ").replace(/\s+/g, " ").trim();
    const searchQuery = escaped ? `all:${escaped}` : "all:*";
    const qs = new URLSearchParams({
      search_query: searchQuery,
      start: String((page - 1) * PER_PAGE),
      max_results: String(PER_PAGE),
      sortBy: "submittedDate",
      sortOrder: "descending",
    });
    const xml = await fetchAtom(`${ARXIV_BASE_URL}?${qs}`);
    const { total, works } = parseFeed(xml);
    const items = onlyRecentReferences(works);
    return {
      provider: "arxiv",
      demo: false,
      total,
      page,
      perPage: PER_PAGE,
      totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
      items,
    };
  },
  async getWork(id: string) {
    const slug = id.replace(/^arxiv-/, "");
    let arxivId = slug;
    const modern = slug.match(/^(\d{4})-(\d{4,5})$/);
    const legacy = slug.match(/^([a-z-]+)-(\d{7})$/);
    if (modern) arxivId = `${modern[1]}.${modern[2]}`;
    else if (legacy) arxivId = `${legacy[1]}/${legacy[2]}`;
    const xml = await fetchAtom(`${ARXIV_BASE_URL}?id_list=${encodeURIComponent(arxivId)}`);
    const { works } = parseFeed(xml);
    const work = works[0] ?? null;
    return work && isRecentPublication(work.year) ? work : null;
  },
};
