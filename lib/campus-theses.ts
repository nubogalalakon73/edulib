import { absoluteUrl } from "@/lib/seo";
import type { ThesisRecord } from "@/lib/theses";

/**
 * Campus thesis landing pages: /skripsi/kampus/[slug].
 *
 * One page per OpenAlex repository that also appears in the EDULIB repository
 * directory. The slug is the directory slug (openalex-s<id>). Only pages with
 * enough theses in the active five-year window are offered to search engines.
 */

/** Below this many theses in the window, the page stays out of the sitemap and is noindex. */
export const CAMPUS_THESES_MIN_FOR_INDEX = 5;

const SOURCE_ID = /^S\d{4,12}$/;
const CAMPUS_SLUG = /^openalex-(s\d{4,12})$/i;

/** OpenAlex source id (S...) from a campus page slug, or null for any other slug. */
export function campusSourceId(slug: string | null | undefined): string | null {
  if (!slug) return null;
  const match = slug.match(CAMPUS_SLUG);
  return match ? match[1].toUpperCase() : null;
}

/** Directory slug for an OpenAlex repository source id. */
export function campusSlugForSource(sourceId: string | null | undefined): string | null {
  if (!sourceId || !SOURCE_ID.test(sourceId)) return null;
  return `openalex-${sourceId.toLowerCase()}`;
}

export function campusPath(slug: string): string {
  return `/skripsi/kampus/${encodeURIComponent(slug)}`;
}

/** Any query other than the language switch makes a filtered view (noindex). */
export function campusFilteredView(params: Record<string, unknown>): boolean {
  return Object.keys(params).some((key) => key !== "lang");
}

export function isCampusPageIndexable(input: { available: boolean; total: number; filtered: boolean }): boolean {
  return input.available && !input.filtered && input.total >= CAMPUS_THESES_MIN_FOR_INDEX;
}

export interface CampusSitemapGroup {
  sourceId: string;
  count: number;
}

/** Valid source ids with enough theses, from OpenAlex group counts. */
export function parseCampusSitemapGroups(
  groups: ReadonlyArray<{ key?: string | null; count?: number | null }>,
): CampusSitemapGroup[] {
  const byId = new Map<string, number>();
  for (const group of groups) {
    const id = (group.key ?? "").replace(/^https?:\/\/openalex\.org\//i, "");
    if (!SOURCE_ID.test(id) || typeof group.count !== "number" || !Number.isFinite(group.count) || group.count < CAMPUS_THESES_MIN_FOR_INDEX) continue;
    byId.set(id, group.count);
  }
  return [...byId.entries()]
    .map(([sourceId, count]) => ({ sourceId, count }))
    .sort((a, b) => b.count - a.count || a.sourceId.localeCompare(b.sourceId));
}

export function campusSitemapEntries(groups: readonly CampusSitemapGroup[]): Array<{
  loc: string;
  changefreq: "monthly";
  priority: number;
}> {
  const entries: Array<{ loc: string; changefreq: "monthly"; priority: number }> = [];
  for (const group of groups) {
    const slug = campusSlugForSource(group.sourceId);
    if (slug) entries.push({ loc: absoluteUrl(campusPath(slug)), changefreq: "monthly", priority: 0.6 });
  }
  return entries;
}

/** schema.org CollectionPage + breadcrumb for an indexable campus page. Only shown fields are included. */
export function campusThesesJsonLd(input: {
  name: string;
  description: string;
  campusName: string;
  slug: string;
  items: ReadonlyArray<Pick<ThesisRecord, "id" | "title">>;
  total: number;
}): Record<string, unknown> {
  const pageUrl = absoluteUrl(campusPath(input.slug));
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: pageUrl,
    isPartOf: { "@type": "WebSite", name: "EDULIB", url: absoluteUrl("/") },
    about: { "@type": "CollegeOrUniversity", name: input.campusName },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "EDULIB", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Skripsi", item: absoluteUrl("/skripsi") },
        { "@type": "ListItem", position: 3, name: input.campusName, item: pageUrl },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.total,
      itemListElement: input.items.slice(0, 20).map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/skripsi/${item.id}`),
        name: item.title,
      })),
    },
  };
}