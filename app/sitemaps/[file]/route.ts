import { defaultSitemapSources, sitemapFileUrls } from "@/lib/sitemap-files";
import { parseSitemapFile, sitemapErrorReason, unavailableResponse, urlsetXml, xmlResponse } from "@/lib/sitemap";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file: name } = await params;
  const file = parseSitemapFile(name);
  if (!file) return new Response("Not found", { status: 404 });
  try {
    const urls = await sitemapFileUrls(file, await defaultSitemapSources());
    if (!urls) return new Response("Not found", { status: 404 });
    return xmlResponse(urlsetXml(urls));
  } catch (error) {
    // Never serve an empty sitemap when an upstream fails: search engines retry a 503.
    const reason = sitemapErrorReason(error);
    console.error(`[sitemap] ${name} unavailable:`, reason);
    return unavailableResponse(reason);
  }
}
