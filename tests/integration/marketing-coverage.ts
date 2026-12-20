import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fetchDiscoveryCoverage, getCoverageSnapshot } from "@/lib/coverage";
import { CONTEXT_ROTATION, CUMLAUDE_ORIGIN, SPONSOR_CREATIVES, SPONSOR_CREATIVE_IDS, SPONSOR_PLACEMENTS, cumlaudeReferralUrl, intentFromQuery, pickCreative, rotationFor, ROTATION_FOLLOW_UPS, creativeForPage } from "@/lib/marketing";
import { allowedToShow, creativeForPath } from "@/components/sponsor-nudge";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { getDictionary } from "@/lib/dictionaries";
import { SITE_URL, absoluteUrl, languageAlternates, pageMetadata } from "@/lib/seo";
import { staticSitemapEntries } from "@/lib/sitemap";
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

  for (const creative of SPONSOR_CREATIVE_IDS) {
    const url = new URL(cumlaudeReferralUrl("search-results", creative));
    assert.equal(url.origin, new URL(CUMLAUDE_ORIGIN).origin);
    assert.equal(url.pathname, SPONSOR_CREATIVES[creative]);
    assert.equal(url.searchParams.get("utm_content"), `search-results.${creative}`);
    assert.deepEqual([...url.searchParams.keys()].sort(), ["utm_campaign", "utm_content", "utm_medium", "utm_source"]);
    for (const locale of ["id", "en"] as const) {
      const copy = getDictionary(locale).sponsored.creatives[creative];
      assert.ok(copy.title && copy.body && copy.cta, `${locale} copy for ${creative}`);
    }
  }
  assert.equal(intentFromQuery("metode penelitian skripsi DKV"), "skripsi");
  assert.equal(intentFromQuery("proposal hibah BIMA 2027"), "hibah");
  assert.equal(intentFromQuery("tesis magister pendidikan"), "tesis");
  assert.equal(intentFromQuery("Scopus journal desain"), "jurnal");
  assert.equal(intentFromQuery("literature review AI design"), "tinjauan");
  assert.equal(intentFromQuery("desain grafis"), null);
  assert.equal(intentFromQuery("proposal skripsi kualitatif"), "skripsi", "a thesis proposal is not a grant");
  assert.equal(intentFromQuery(""), null);
  assert.equal(pickCreative("works", { query: "skripsi tipografi", random: () => 0 }), "skripsi");
  assert.equal(pickCreative("sources", { query: "skripsi", random: () => 0.99 }), "jurnal", "topic matching only on search results");
  for (const [context, pool] of Object.entries(CONTEXT_ROTATION)) {
    assert.equal(pickCreative(context as keyof typeof CONTEXT_ROTATION, { random: () => 0 }), pool[0]);
    assert.equal(pickCreative(context as keyof typeof CONTEXT_ROTATION, { random: () => 0.999999 }), pool[pool.length - 1]);
  }
  const secretQuery = "skripsi rahasia judul";
  const picked = pickCreative("works", { query: secretQuery });
  assert.ok(!cumlaudeReferralUrl("search-results", picked).includes("rahasia"));
  for (const locale of ["id", "en"] as const) {
    const t = getDictionary(locale);
    const markup = renderToStaticMarkup(createElement(SponsoredBanner, { t, variant: "inline", placement: "detail-page", creative: "jurnal" }));
    assert.ok(markup.includes(t.sponsored.creatives.jurnal.title));
    assert.ok(markup.includes("https://cumlaude.cc/solusi/jurnal-ilmiah?utm_source=edulib"));
    assert.ok(markup.includes("utm_content=detail-page.jurnal"));
    assert.ok(markup.includes(t.sponsored.label));
    assert.ok(markup.includes(t.sponsored.freeTag), "every ad button carries the try-free tag");
  }
  {
    // The "umum" button already reads "Coba gratis", so it gets no second tag.
    const t = getDictionary("id");
    assert.equal(t.sponsored.freeTag, "Coba gratis");
    const markup = renderToStaticMarkup(createElement(SponsoredBanner, { t, variant: "inline", placement: "home-search", creative: "umum" }));
    const umumSlide = markup.split('aria-hidden="false"')[1]?.split("</a>")[0] ?? "";
    assert.equal(umumSlide.split("Coba gratis").length - 1, 1, "no doubled try-free label");
  }
  const now = Date.UTC(2026, 11, 18);
  const day = 24 * 60 * 60 * 1000;
  const fresh = { pageViews: 2, shown: false };
  assert.equal(allowedToShow({ shown: [] }, fresh, now), true);
  assert.equal(allowedToShow({ shown: [] }, { pageViews: 3, shown: true }, now), false, "once per visit");
  assert.equal(allowedToShow({ shown: [now - day, now - 2 * day] }, fresh, now), false, "twice per week");
  assert.equal(allowedToShow({ shown: [now - 8 * day, now - 9 * day] }, fresh, now), true);
  assert.equal(allowedToShow({ shown: [], dismissedAt: now - 6 * day }, fresh, now), false, "7 days after close");
  assert.equal(allowedToShow({ shown: [], dismissedAt: now - 8 * day }, fresh, now), true);
  assert.equal(allowedToShow({ shown: [], clickedAt: now - 29 * day }, fresh, now), false, "30 days after click");
  assert.equal(creativeForPath("/sources/S123"), "jurnal");
  assert.equal(creativeForPath("/institutions/I1"), "institusi");
  assert.equal(creativeForPath("/repositories/unpad"), "naskah-lama");
  assert.equal(creativeForPath("/"), "umum");
  for (const creative of SPONSOR_CREATIVE_IDS) {
    const order = rotationFor(creative);
    assert.equal(order[0], creative);
    assert.equal(new Set(order).size, order.length);
    assert.ok(order.every(id => id in SPONSOR_CREATIVES));
    if (creative !== "tersimpan") assert.ok(order.length >= 2, `${creative} rotates`);
  }
  assert.deepEqual(ROTATION_FOLLOW_UPS.tersimpan, []);
  {
    const t = getDictionary("id");
    const markup = renderToStaticMarkup(createElement(SponsoredBanner, { t, variant: "strip", placement: "site-header", creative: "skripsi" }));
    for (const id of rotationFor("skripsi")) {
      assert.ok(markup.includes(`utm_content=site-header.${id}`), `strip carries ${id}`);
      assert.ok(markup.includes(t.sponsored.creatives[id].title));
    }
    assert.ok(markup.includes('data-sponsor-creative="skripsi"'), "server render starts on the lead creative");
    assert.ok(markup.includes('tabindex="-1"'), "hidden slides are out of the tab order");
  }
  assert.equal(creativeForPage("/search", { type: "sources" }), "jurnal");
  assert.equal(creativeForPage("/search", { type: "institutions" }), "institusi");
  assert.equal(creativeForPage("/search", { type: "authors" }), "peneliti");
  assert.equal(creativeForPage("/search", { q: "skripsi tipografi" }), "skripsi");
  assert.equal(creativeForPage("/search", { type: "works", q: "desain" }), "kutip");
  assert.equal(creativeForPage("/search", {}), "umum");
  assert.equal(creativeForPage("/works/W1"), "kutip");
  assert.equal(creativeForPage("/repositories"), "naskah-lama");
  assert.equal(creativeForPage("/about"), "umum");
  assert.equal(creativeForPath("/search", { type: "sources" }), "jurnal");
  console.log("Dynamic promotions: topic matching, rotation, whitelisted landing pages, ID/EN copy and nudge frequency caps passed");

  assert.equal(SITE_URL, "https://edulib.cc");
  for (const path of ["/", "/repositories", "/search?q=education", "//elsewhere.example/path", "\\elsewhere.example/path"]) {
    assert.equal(new URL(absoluteUrl(path)).origin, SITE_URL);
  }
  assert.equal(languageAlternates("/")["id-ID"], "https://edulib.cc/?lang=id");
  assert.equal(pageMetadata({ locale: "id", title: "Title", description: "Description", path: "/repositories" }).alternates?.canonical, "https://edulib.cc/repositories");
  assert.ok(staticSitemapEntries().every(entry => entry.loc.startsWith(`${SITE_URL}/`)));
  assert.equal(robots().sitemap, `${SITE_URL}/sitemap.xml`);
  assert.equal(robots().host, SITE_URL);
  console.log("Launch domain: canonical/hreflang/sitemap/robots use edulib.cc without a forced runtime redirect");
}
main().catch(error => { console.error(error); process.exit(1); });
