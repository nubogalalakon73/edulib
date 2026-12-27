import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

/**
 * robots.txt with a Content-Signal line (contentsignals.org): edulib wants to
 * be found and cited by search and AI answers, but not used to train models.
 * Written by hand because Next's robots metadata has no field for it.
 */
export function GET(): Response {
  const preview = process.env.VERCEL_ENV === "preview";
  const lines = preview
    ? ["User-Agent: *", "Disallow: /"]
    : [
        "# Content signals: search=yes (index and link), ai-input=yes (use in AI answers with a link),",
        "# ai-train=no (do not use to train or fine-tune models).",
        "User-Agent: *",
        "Content-Signal: search=yes, ai-input=yes, ai-train=no",
        "Allow: /",
        "Disallow: /api/",
        "Disallow: /admin",
        "Disallow: /dashboard",
        "Disallow: /signin",
        "Disallow: /member",
      ];
  const body = [...lines, "", `Host: ${SITE_URL}`, `Sitemap: ${SITE_URL}/sitemap.xml`, ""].join("\n");
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
