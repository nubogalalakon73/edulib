import { getReferenceWindow } from "@/lib/reference-policy";
import { absoluteUrl } from "@/lib/seo";
import { SITEMAP_CACHE_SECONDS, type SitemapUrl } from "@/lib/sitemap";
import { isSubfieldId, isThesisId, thesisFilter, THESES_SANITY_MAX_TOTAL } from "@/lib/theses";
import { getJson, type Fetcher } from "./openalex-theses";

const PER_PAGE = 200;
/** Page-based paging reaches the first 10,000 results of a query. */
const MAX_PAGES = 50;
const GROUP_CAP = 200;
/** OpenAlex accepts up to 100 OR values in one filter; 50 keeps URLs short. */
const ISSN_BATCH = 50;

export interface ThesisSitemapGroup {
  year: string;
  subfield: string;
  count: number;
}

interface OpenAlexPage {
  meta?: { count?: number; next_cursor?: string | null };
  results?: Array<{ id?: string; issn?: string[] | null; updated_date?: string | null }>;
  group_by?: Array<{ key?: string; count?: number }>;
}

function guard(page: OpenAlexPage): OpenAlexPage {
  // OpenAlex silently ignores filters it does not know and returns the whole index.
  if ((page.meta?.count ?? 0) > THESES_SANITY_MAX_TOTAL) throw new Error("OpenAlex ignored the sitemap filter");
  return page;
}

/** OpenAlex's own last-change date for a record, as a sitemap lastmod (YYYY-MM-DD). */
function lastmodOf(value: string | null | undefined): string | undefined {
  const day = (value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
}

function shortId(value: string | undefined): string {
  return (value ?? "").replace(/^https?:\/\/openalex\.org\//i, "");
}

/**
 * One sitemap file per publication year and OpenAlex subfield keeps every file
 * far below 50,000 URLs (the largest group is a few thousand titles). The first
 * request is the same group_by the search facets use; cursor pages are only
 * tried for years that reach OpenAlex's 200-group cap, and a failure there
 * keeps the groups already found.
 */
export async function thesisSitemapGroups(
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
): Promise<ThesisSitemapGroup[]> {
  const { fromYear, toYear } = getReferenceWindow(now);
  const groups: ThesisSitemapGroup[] = [];
  const add = (year: string, data: OpenAlexPage) => {
    for (const group of data.group_by ?? []) {
      const subfield = (group.key ?? "").replace(/^https?:\/\/openalex\.org\/subfields\//i, "");
      if (isSubfieldId(subfield) && typeof group.count === "number" && group.count > 0 && !groups.some(g => g.year === year && g.subfield === subfield)) {
        groups.push({ year, subfield, count: group.count });
      }
    }
  };
  for (let y = toYear; y >= fromYear; y--) {
    const year = String(y);
    const filter = thesisFilter({ years: [year] }, now);
    const firstPage = guard((await getJson(`/works?${new URLSearchParams({ filter, group_by: "primary_topic.subfield.id" })}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage);
    add(year, firstPage);
    if ((firstPage.group_by?.length ?? 0) < GROUP_CAP) continue;
    try {
      let cursor: string | null = "*";
      for (let page = 0; cursor && page < 10; page++) {
        const usp = new URLSearchParams({ filter, group_by: "primary_topic.subfield.id", "per-page": String(GROUP_CAP), cursor });
        const data = guard((await getJson(`/works?${usp}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage);
        add(year, data);
        cursor = data.group_by?.length ? data.meta?.next_cursor ?? null : null;
      }
    } catch {
      // The groups from the first request still cover nearly every title.
    }
  }
  return groups;
}

/**
 * Detail-page URLs for one year and subfield, with the same page-based paging
 * the search pages use (OpenAlex serves up to 10,000 results this way).
 */
export async function thesisSitemapUrls(
  year: string,
  subfield: string,
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
): Promise<SitemapUrl[]> {
  const urls: SitemapUrl[] = [];
  const filter = thesisFilter({ years: [year], subfield }, now);
  let pages = 1;
  for (let page = 1; page <= pages && page <= MAX_PAGES; page++) {
    const usp = new URLSearchParams({ filter, select: "id,updated_date", "per-page": String(PER_PAGE), page: String(page) });
    const data = guard((await getJson(`/works?${usp}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage);
    if (page === 1) pages = Math.ceil((data.meta?.count ?? 0) / PER_PAGE);
    for (const item of data.results ?? []) {
      const id = shortId(item.id);
      if (isThesisId(id)) urls.push({ loc: absoluteUrl(`/skripsi/${id}`), lastmod: lastmodOf(item.updated_date), changefreq: "monthly", priority: 0.5 });
    }
    if (!data.results?.length) break;
  }
  return urls;
}

export function normalizeIssn(value: string | null | undefined): string | null {
  const clean = (value ?? "").toUpperCase().replace(/[^0-9X]/g, "");
  return /^\d{7}[\dX]$/.test(clean) ? `${clean.slice(0, 4)}-${clean.slice(4)}` : null;
}

/**
 * Journal pages for Sinta-accredited journals: their ISSNs are looked up in
 * OpenAlex, and each match becomes the journal's own /sources page. The id
 * is lowercased to match the page's canonical URL (see providers/live.ts).
 */
export async function journalSitemapUrls(
  issns: readonly (string | null | undefined)[],
  fetcher: Fetcher = fetch,
): Promise<SitemapUrl[]> {
  const unique = [...new Set(issns.map(normalizeIssn).filter((v): v is string => Boolean(v)))];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += ISSN_BATCH) batches.push(unique.slice(i, i + ISSN_BATCH));
  const ids = new Map<string, string | undefined>();
  const CONCURRENCY = 4;
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const pages = await Promise.all(
      batches.slice(i, i + CONCURRENCY).map(async batch => {
        const usp = new URLSearchParams({ filter: `issn:${batch.join("|")}`, select: "id,issn,updated_date", "per-page": String(PER_PAGE) });
        const data = (await getJson(`/sources?${usp}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage;
        if ((data.meta?.count ?? 0) > batch.length * 4) throw new Error("OpenAlex ignored the ISSN filter");
        return data;
      }),
    );
    for (const data of pages) {
      for (const item of data.results ?? []) {
        const id = shortId(item.id);
        if (/^S\d{4,12}$/.test(id)) ids.set(id, lastmodOf(item.updated_date));
      }
    }
  }
  return [...ids.keys()].sort().map(id => ({
    loc: absoluteUrl(`/sources/source-${id.toLowerCase()}`),
    lastmod: ids.get(id),
    changefreq: "monthly" as const,
    priority: 0.6,
  }));
}
