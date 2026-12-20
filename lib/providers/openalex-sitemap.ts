import { getReferenceWindow } from "@/lib/reference-policy";
import { absoluteUrl } from "@/lib/seo";
import { SITEMAP_CACHE_SECONDS, SITEMAP_MAX_URLS, type SitemapUrl } from "@/lib/sitemap";
import { isSubfieldId, isThesisId, thesisFilter, THESES_SANITY_MAX_TOTAL } from "@/lib/theses";
import { getJson, type Fetcher } from "./openalex-theses";

const PER_PAGE = 200;
const MAX_PAGES = Math.ceil(SITEMAP_MAX_URLS / PER_PAGE);
/** OpenAlex accepts up to 100 OR values in one filter; 50 keeps URLs short. */
const ISSN_BATCH = 50;

export interface ThesisSitemapGroup {
  year: string;
  subfield: string;
  count: number;
}

interface OpenAlexPage {
  meta?: { count?: number; next_cursor?: string | null };
  results?: Array<{ id?: string; updated_date?: string; issn?: string[] | null }>;
  group_by?: Array<{ key?: string; count?: number }>;
}

function guard(page: OpenAlexPage): OpenAlexPage {
  // OpenAlex silently ignores filters it does not know and returns the whole index.
  if ((page.meta?.count ?? 0) > THESES_SANITY_MAX_TOTAL) throw new Error("OpenAlex ignored the sitemap filter");
  return page;
}

function shortId(value: string | undefined): string {
  return (value ?? "").replace(/^https?:\/\/openalex\.org\//i, "");
}

/**
 * One sitemap file per publication year and OpenAlex subfield keeps every file
 * far below 50,000 URLs (the largest group is a few thousand titles).
 */
export async function thesisSitemapGroups(
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
): Promise<ThesisSitemapGroup[]> {
  const { fromYear, toYear } = getReferenceWindow(now);
  const groups: ThesisSitemapGroup[] = [];
  for (let y = toYear; y >= fromYear; y--) {
    const year = String(y);
    let cursor: string | null = "*";
    for (let page = 0; cursor && page < 10; page++) {
      const usp = new URLSearchParams({
        filter: thesisFilter({ years: [year] }, now),
        group_by: "primary_topic.subfield.id",
        "per-page": String(PER_PAGE),
        cursor,
      });
      const data = guard((await getJson(`/works?${usp}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage);
      for (const group of data.group_by ?? []) {
        const subfield = (group.key ?? "").replace(/^https?:\/\/openalex\.org\/subfields\//i, "");
        if (isSubfieldId(subfield) && typeof group.count === "number" && group.count > 0) {
          groups.push({ year, subfield, count: group.count });
        }
      }
      cursor = data.group_by?.length ? data.meta?.next_cursor ?? null : null;
    }
  }
  return groups;
}

/** Detail-page URLs for one year and subfield, walked with OpenAlex cursor paging. */
export async function thesisSitemapUrls(
  year: string,
  subfield: string,
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
): Promise<SitemapUrl[]> {
  const urls: SitemapUrl[] = [];
  let cursor: string | null = "*";
  for (let page = 0; cursor && page < MAX_PAGES; page++) {
    const usp = new URLSearchParams({
      filter: thesisFilter({ years: [year], subfield }, now),
      select: "id,updated_date",
      "per-page": String(PER_PAGE),
      cursor,
    });
    const data = guard((await getJson(`/works?${usp}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage);
    for (const item of data.results ?? []) {
      const id = shortId(item.id);
      if (!isThesisId(id)) continue;
      urls.push({ loc: absoluteUrl(`/skripsi/${id}`), lastmod: item.updated_date?.slice(0, 10), changefreq: "monthly", priority: 0.5 });
    }
    cursor = data.results?.length ? data.meta?.next_cursor ?? null : null;
  }
  return urls;
}

export function normalizeIssn(value: string | null | undefined): string | null {
  const clean = (value ?? "").toUpperCase().replace(/[^0-9X]/g, "");
  return /^\d{7}[\dX]$/.test(clean) ? `${clean.slice(0, 4)}-${clean.slice(4)}` : null;
}

/**
 * Journal pages for Sinta-accredited journals: their ISSNs are looked up in
 * OpenAlex, and each match becomes the journal's own /sources page.
 */
export async function journalSitemapUrls(
  issns: readonly (string | null | undefined)[],
  fetcher: Fetcher = fetch,
): Promise<SitemapUrl[]> {
  const unique = [...new Set(issns.map(normalizeIssn).filter((v): v is string => Boolean(v)))];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += ISSN_BATCH) batches.push(unique.slice(i, i + ISSN_BATCH));
  const ids = new Set<string>();
  const CONCURRENCY = 4;
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const pages = await Promise.all(
      batches.slice(i, i + CONCURRENCY).map(async batch => {
        const usp = new URLSearchParams({ filter: `issn:${batch.join("|")}`, select: "id,issn", "per-page": String(PER_PAGE) });
        const data = (await getJson(`/sources?${usp}`, fetcher, SITEMAP_CACHE_SECONDS)) as OpenAlexPage;
        if ((data.meta?.count ?? 0) > batch.length * 4) throw new Error("OpenAlex ignored the ISSN filter");
        return data;
      }),
    );
    for (const data of pages) {
      for (const item of data.results ?? []) {
        const id = shortId(item.id);
        if (/^S\d{4,12}$/.test(id)) ids.add(id);
      }
    }
  }
  return [...ids].sort().map(id => ({ loc: absoluteUrl(`/sources/source-${id}`), changefreq: "monthly", priority: 0.6 }));
}
