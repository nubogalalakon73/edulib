import { defaultSitemapSources, listSitemapFiles } from "@/lib/sitemap-files";
import { sitemapFileUrl, sitemapIndexXml, xmlResponse } from "@/lib/sitemap";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Sitemap index: static pages, catalogue entities, Sinta journals and every campus thesis. */
export async function GET(): Promise<Response> {
  const { files, partial, notes } = await listSitemapFiles(await defaultSitemapSources());
  // A partial index (an upstream was down) is only cached for ten minutes.
  return xmlResponse(sitemapIndexXml(files.map(sitemapFileUrl), notes), partial ? 600 : undefined);
}
