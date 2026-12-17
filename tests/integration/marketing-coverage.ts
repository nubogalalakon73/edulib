import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fetchDiscoveryCoverage, getCoverageSnapshot } from "@/lib/coverage";
import { CUMLAUDE_ORIGIN, SPONSOR_PLACEMENTS, cumlaudeReferralUrl } from "@/lib/marketing";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { getDictionary } from "@/lib/dictionaries";
import { SITE_URL, absoluteUrl, languageAlternates, pageMetadata } from "@/lib/seo";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";

async function main() {
  const fixed = new Date("2026-12-17T12:00:00Z");
  const snapshot = getCoverageSnapshot(fixed);
  assert.equal(snapshot.provider, "OpenAlex");
  assert.equal(snapshot.storedByEdulib, false);
  assert.ok(snapshot.metrics.every(metric => typeof metric.count === "number" && metric.count > 1000));
  assert.equal(snapshot.metrics.find(metric => metric.id === "works")?.scope, "reference-window");
  assert.equal(snapshot.metrics.find(metric => metric.id === "journals")?.scope, "global");
  const paths: string[] = [];
  const fake: typeof fetch = async input => {
    const url = new URL(String(input)); paths.push(url.toString());
    assert.equal(url.origin, "https://api.openalex.org");
    assert.equal(url.searchParams.get("per_page"), "1");
    assert.equal(url.searchParams.has("api_key"), false);
    return new Response(JSON.stringify({ meta: { count: 1234567 } }), { headers: { "Content-Type": "application/json" } });
  };
  const refreshed = await fetchDiscoveryCoverage(fake, fixed);
  assert.equal(paths.length, 4);
  assert.ok(paths.some(path => new URL(path).searchParams.get("filter") === "publication_year:2022-2026"));
  assert.ok(paths.some(path => new URL(path).searchParams.get("filter") === "type:journal"));
  assert.ok(paths.some(path => new URL(path).searchParams.get("filter") === "type:repository"));
  assert.ok(refreshed.metrics.every(metric => metric.origin === "live" && metric.count === 1234567));
  const unavailable: typeof fetch = async () => new Response("Throttled", { status: 429 });
  const fallback = await fetchDiscoveryCoverage(unavailable, fixed);
  assert.deepEqual(fallback, snapshot, "outages keep genuine dated values, not invented marketing counters");
  const invalid: typeof fetch = async () => new Response(JSON.stringify({ meta: { count: "999999999" } }), { headers: { "Content-Type": "application/json" } });
  assert.deepEqual(await fetchDiscoveryCoverage(invalid, fixed), snapshot);
  const nextYear = getCoverageSnapshot(new Date("2027-01-01T00:00:00Z"));
  assert.equal(nextYear.metrics.find(metric => metric.id === "works")?.count, null);
  assert.equal(nextYear.metrics.find(metric => metric.id === "works")?.origin, "unavailable");
  assert.ok(!JSON.stringify(refreshed).includes("api_key="));
  console.log("Coverage: true source snapshots, publication/global scopes, real refresh, outage and New Year guards passed");

  for (const placement of SPONSOR_PLACEMENTS) {
    const url = new URL(cumlaudeReferralUrl(placement));
    assert.equal(url.origin, new URL(CUMLAUDE_ORIGIN).origin);
    assert.equal(url.pathname, "/");
    assert.equal(url.searchParams.get("utm_source"), "edulib");
    assert.equal(url.searchParams.get("utm_medium"), "referral");
    assert.equal(url.searchParams.get("utm_content"), placement);
    assert.deepEqual([...url.searchParams.keys()].sort(), ["utm_campaign", "utm_content", "utm_medium", "utm_source"]);
  }
  for (const locale of ["id", "en"] as const) {
    for (const variant of ["full", "strip", "inline", "footer"] as const) {
      const t = getDictionary(locale);
      const markup = renderToStaticMarkup(createElement(SponsoredBanner, { t, variant, placement: variant === "footer" ? "site-footer" : "home-search" }));
      assert.ok(markup.includes('data-sponsored="cumlaude"'));
      assert.ok(markup.includes('rel="sponsored noopener noreferrer"'));
      assert.ok(markup.includes('target="_blank"'));
      assert.ok(markup.includes(t.sponsored.label));
      assert.ok(markup.includes("https://cumlaude.cc/?utm_source=edulib"));
    }
  }
  console.log("Promotions: labelled ID/EN variants, correct host, fixed attribution and no search/user input passed");

  assert.equal(SITE_URL, "https://edulib.cc");
  for (const path of ["/", "/repositories", "/search?q=education", "//elsewhere.example/path", "\\elsewhere.example/path"]) {
    assert.equal(new URL(absoluteUrl(path)).origin, SITE_URL);
  }
  assert.equal(languageAlternates("/")["id-ID"], "https://edulib.cc/?lang=id");
  assert.equal(pageMetadata({ locale: "id", title: "Title", description: "Description", path: "/repositories" }).alternates?.canonical, "https://edulib.cc/repositories");
  assert.ok(sitemap().every(entry => entry.url.startsWith(`${SITE_URL}/`)));
  assert.equal(robots().sitemap, `${SITE_URL}/sitemap.xml`);
  assert.equal(robots().host, SITE_URL);
  console.log("Launch domain: canonical/hreflang/sitemap/robots use edulib.cc without a forced runtime redirect");
}
main().catch(error => { console.error(error); process.exit(1); });
