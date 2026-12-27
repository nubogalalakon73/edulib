import { defaultSitemapSources, listSitemapFiles } from "@/lib/sitemap-files";
import { latestBlogDate, sitemapFileUrl, sitemapIndexXml, xmlResponse } from "@/lib/sitemap";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Sitemap index: static pages, catalogue entities, Sinta journals and every campus thesis. */
export async function GET(): Promise<Response> {
  const { files, partial, notes } = await listSitemapFiles(await defaultSitemapSources());
  // A partial index (an upstream was down) is only cached for ten minutes.
  const lastmods = new Map<string, string>();
  const pagesDate = latestBlogDate();
  if (pagesDate) lastmods.set(sitemapFileUrl({ kind: "pages" }), pagesDate);
  return xmlResponse(sitemapIndexXml(files.map(sitemapFileUrl), notes, lastmods), partial ? 600 : undefined);
}
