import { absoluteUrl } from "@/lib/seo";
import { BLOG_POSTS } from "@/lib/blog/posts";
import { authors, institutions, refreshPublicReferenceWindow, repositories, sources, works } from "@/lib/data";
import { isRecentPublication } from "@/lib/reference-policy";
import { isSubfieldId } from "@/lib/theses";
import { isIndexableAuthorProfile, isIndexableInstitutionProfile } from "@/lib/profile-index";

/** Google accepts at most 50,000 URLs per sitemap file. */
export const SITEMAP_MAX_URLS = 50_000;
/** Database entities are split into files of this size, well under the limit. */
export const DB_SITEMAP_CHUNK = 40_000;
/** Sitemaps are rebuilt at most once a day; search engines read them rarely. */
export const SITEMAP_CACHE_SECONDS = 86_400;

export type ChangeFrequency = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";

export interface SitemapUrl {
  loc: string;
  lastmod?: string;
  changefreq?: ChangeFrequency;
  priority?: number;
}

export const DB_SITEMAP_ENTITIES = ["works", "authors", "sources", "institutions"] as const;
export type DbSitemapEntity = (typeof DB_SITEMAP_ENTITIES)[number];

export type SitemapFile =
  | { kind: "pages" }
  | { kind: "journals" }
  | { kind: "db"; entity: DbSitemapEntity; chunk: number }
  | { kind: "theses"; year: string; subfield: string }
  | { kind: "campuses" };

export const STATIC_PATHS = [
  "/", "/about", "/repositories", "/skripsi", "/skripsi/kampus", "/tesis", "/disertasi",
  "/privacy", "/terms", "/legal", "/contact", "/help", "/faq", "/blog",
] as const;

const HUB_PATHS = new Set(["/repositories", "/skripsi", "/skripsi/kampus", "/tesis", "/disertasi"]);

/** Static pages plus the bundled public catalogue (always available, no network). */
export function staticSitemapEntries(): SitemapUrl[] {
  refreshPublicReferenceWindow();
  const authorWorks = new Map<string, number>();
  const institutionWorks = new Map<string, number>();
  for (const work of works) {
    for (const id of new Set(work.authorIds)) authorWorks.set(id, (authorWorks.get(id) ?? 0) + 1);
    for (const id of new Set(work.institutionIds)) institutionWorks.set(id, (institutionWorks.get(id) ?? 0) + 1);
  }
  const indexableAuthors = authors.filter(author => isIndexableAuthorProfile({
    id: author.id,
    orcid: author.orcid,
    affiliationCount: author.affiliationIds.length,
    workCount: authorWorks.get(author.id) ?? 0,
  }));
  const indexableInstitutions = institutions.filter(institution => isIndexableInstitutionProfile({
    id: institution.id,
    website: institution.website,
    workCount: institutionWorks.get(institution.id) ?? 0,
  }));
  const paths = [
    ...STATIC_PATHS,
    ...BLOG_POSTS.map(post => `/blog/${post.slug}`),
    ...works.map(work => `/works/${encodeURIComponent(work.id)}`),
    ...indexableAuthors.map(author => `/authors/${encodeURIComponent(author.id)}`),
    ...sources.map(source => `/sources/${encodeURIComponent(source.id)}`),
    ...indexableInstitutions.map(institution => `/institutions/${encodeURIComponent(institution.id)}`),
    ...repositories.map(repository => `/repositories/${encodeURIComponent(repository.slug)}`),
  ];
  const postDates = new Map(BLOG_POSTS.map(post => [`/blog/${post.slug}`, post.updatedAt ?? post.publishedAt]));
  const latestPost = latestBlogDate();
  return [...new Set(paths)].map(path => ({
    loc: absoluteUrl(path),
    // Only real change dates: a blog post's own date, and /blog's newest post.
    lastmod: postDates.get(path) ?? (path === "/blog" ? latestPost : undefined),
    changefreq: path === "/" ? "daily" : "weekly",
    priority: path === "/" ? 1 : HUB_PATHS.has(path) ? 0.9 : 0.6,
  }));
}

/** The newest blog post's date, which is when the static pages file last changed in content. */
export function latestBlogDate(): string | undefined {
  return BLOG_POSTS.map(post => post.updatedAt ?? post.publishedAt).sort().at(-1);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isDate(value: string | undefined): value is string {
  // W3C date, or date and time with a zone, as sitemaps accept.
  return Boolean(value && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2}))?$/.test(value));
}

export function urlsetXml(urls: readonly SitemapUrl[]): string {
  const seen = new Set<string>();
  const rows: string[] = [];
  for (const url of urls) {
    if (seen.has(url.loc) || rows.length >= SITEMAP_MAX_URLS) continue;
    seen.add(url.loc);
    const parts = [`<loc>${escapeXml(url.loc)}</loc>`];
    if (isDate(url.lastmod)) parts.push(`<lastmod>${url.lastmod}</lastmod>`);
    if (url.changefreq) parts.push(`<changefreq>${url.changefreq}</changefreq>`);
    if (typeof url.priority === "number") parts.push(`<priority>${url.priority.toFixed(1)}</priority>`);
    rows.push(`<url>${parts.join("")}</url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

export function sitemapIndexXml(
  locs: readonly string[],
  notes: readonly string[] = [],
  lastmods: ReadonlyMap<string, string> = new Map(),
): string {
  const rows = [...new Set(locs)].map(loc => {
    const lastmod = lastmods.get(loc);
    return `<sitemap><loc>${escapeXml(loc)}</loc>${isDate(lastmod) ? `<lastmod>${lastmod}</lastmod>` : ""}</sitemap>`;
  });
  const comments = notes.map(note => `<!-- ${escapeXml(note).replace(/--/g, "- -")} -->\n`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n${comments}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</sitemapindex>\n`;
}

export function sitemapFileName(file: SitemapFile): string {
  switch (file.kind) {
    case "pages": return "pages.xml";
    case "journals": return "journals.xml";
    case "db": return `${file.entity}-${file.chunk}.xml`;
    case "theses": return `theses-${file.year}-${file.subfield}.xml`;
    case "campuses": return "campuses.xml";
  }
}

export function sitemapFileUrl(file: SitemapFile): string {
  return absoluteUrl(`/sitemaps/${sitemapFileName(file)}`);
}

/** Only names this module produces are accepted; anything else is a 404. */
export function parseSitemapFile(name: string, now: Date = new Date()): SitemapFile | null {
  if (name === "pages.xml") return { kind: "pages" };
  if (name === "journals.xml") return { kind: "journals" };
  if (name === "campuses.xml") return { kind: "campuses" };
  const db = name.match(/^(works|authors|sources|institutions)-([1-9]\d{0,3})\.xml$/);
  if (db) return { kind: "db", entity: db[1] as DbSitemapEntity, chunk: Number(db[2]) };
  const thesis = name.match(/^theses-(\d{4})-(\d{4})\.xml$/);
  if (thesis && isRecentPublication(thesis[1], now) && isSubfieldId(thesis[2])) {
    return { kind: "theses", year: thesis[1], subfield: thesis[2] };
  }
  return null;
}

export function dbChunkCount(total: number): number {
  return total > 0 ? Math.ceil(total / DB_SITEMAP_CHUNK) : 0;
}

export function xmlResponse(body: string, cacheSeconds: number = SITEMAP_CACHE_SECONDS): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": `public, max-age=3600, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`,
    },
  });
}

/** A short, safe reason for logs and the 503 body: no URLs, keys or stack traces. */
export function sitemapErrorReason(error: unknown): string {
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return raw.replace(/https?:\/\/\S+/g, "[url]").replace(/(api_key|mailto)=\S+/gi, "$1=[hidden]").replace(/[<>&-]{2,}/g, " ").slice(0, 160);
}

export function unavailableResponse(reason?: string): Response {
  return new Response(reason ? `Sitemap temporarily unavailable (${reason})` : "Sitemap temporarily unavailable", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "3600", "Cache-Control": "no-store" },
  });
}
