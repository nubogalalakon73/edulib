import assert from "node:assert/strict";
import type { DbClient } from "@/lib/db";
import { journalSitemapUrls, normalizeIssn, thesisSitemapGroups, thesisSitemapUrls } from "@/lib/providers/openalex-sitemap";
import type { Fetcher } from "@/lib/providers/openalex-theses";
import {
  DB_SITEMAP_CHUNK,
  dbChunkCount,
  escapeXml,
  parseSitemapFile,
  sitemapFileName,
  sitemapFileUrl,
  sitemapErrorReason,
  sitemapIndexXml,
  staticSitemapEntries,
  urlsetXml,
} from "@/lib/sitemap";
import { listSitemapFiles, sitemapFileUrls } from "@/lib/sitemap-files";
import { countDbSitemapEntity } from "@/lib/db/sitemap";
import { isIndexableAuthorProfile, isIndexableInstitutionProfile, MIN_PROFILE_WORKS_FOR_INDEX } from "@/lib/profile-index";
import { authors, institutions } from "@/lib/data";

const NOW = new Date("2026-12-20T00:00:00Z");

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Mock OpenAlex: group_by per year (two cursor pages), works lists (two cursor pages), sources by ISSN. */
function mockOpenAlex(calls: string[]): Fetcher {
  return async (input: string) => {
    calls.push(input);
    const url = new URL(input);
    const filter = url.searchParams.get("filter") ?? "";
    const cursor = url.searchParams.get("cursor");
    if (url.pathname === "/sources") {
      assert.match(filter, /^issn:\d{4}-\d{3}[\dX](\|\d{4}-\d{3}[\dX])*$/);
      return json({ meta: { count: 2 }, results: [
        { id: "https://openalex.org/S1234567", issn: ["1234-5678"] },
        { id: "https://openalex.org/S7654321", issn: ["2345-678X"] },
      ] });
    }
    assert.equal(url.pathname, "/works");
    assert.match(filter, /type:dissertation/);
    assert.match(filter, /authorships\.institutions\.country_code:ID/);
    if (url.searchParams.get("group_by")) {
      assert.equal(url.searchParams.get("group_by"), "primary_topic.subfield.id");
      if (filter.includes("publication_year:2025")) {
        assert.equal(cursor, null, "first request matches the search facets: no cursor");
        return json({ meta: { count: 30000 }, group_by: [
          { key: "https://openalex.org/subfields/3304", count: 4000 },
          { key: "unknown", count: 3 },
          { key: "https://openalex.org/subfields/1402", count: 900 },
        ] });
      }
      if (filter.includes("publication_year:2024")) {
        // 2024 reaches the 200-group cap, so cursor pages add the rest; a failing cursor keeps the first page.
        if (cursor === null) return json({ meta: { count: 20000 }, group_by: Array.from({ length: 200 }, (_, i) => ({ key: `https://openalex.org/subfields/${2000 + i}`, count: 5 })) });
        if (cursor === "*") return json({ meta: { count: 20000, next_cursor: "c2" }, group_by: [{ key: "https://openalex.org/subfields/2000", count: 5 }, { key: "https://openalex.org/subfields/3999", count: 2 }] });
        return json({}, 500);
      }
      return json({ meta: { count: 0 }, group_by: [] });
    }
    assert.match(filter, /primary_topic\.subfield\.id:3304/);
    assert.match(filter, /publication_year:2025/);
    assert.equal(url.searchParams.get("select"), "id");
    assert.equal(cursor, null, "page-based paging like the search pages");
    const page = url.searchParams.get("page");
    if (page === "1") return json({ meta: { count: 250 }, results: [
      { id: "https://openalex.org/W4410000001" },
      { id: "https://openalex.org/W4410000002" },
    ] });
    if (page === "2") return json({ meta: { count: 250 }, results: [{ id: "https://openalex.org/W4410000003" }, { id: "not-an-id" }] });
    throw new Error(`unexpected page ${page}`);
  };
}

/** In-memory stand-in for the read-only sitemap SQL. */
function fakeDb(counts: Record<string, number>, sinta: Array<{ issn: string | null; eissn: string | null }>): DbClient {
  const prepare = (query: string) => {
    const entity = /author_id/.test(query) ? "authors" : /source_id/.test(query) ? "sources" : /institution_id/.test(query) ? "institutions" : "works";
    const bound = (values: unknown[]) => ({
      run: async () => ({}),
      first: async () => ({ total: counts[entity] ?? 0 }),
      all: async () => {
        if (/sinta_journal_accreditations/.test(query)) return { results: sinta };
        const [limit, offset] = values as number[];
        const total = counts[entity] ?? 0;
        const n = Math.max(0, Math.min(limit, total - offset));
        return { results: Array.from({ length: Math.min(n, 3) }, (_, i) => ({ id: `${entity}-${offset + i}` })) };
      },
    });
    return { ...bound([]), bind: (...values: unknown[]) => bound(values) };
  };
  return { prepare, exec: async () => ({}), batch: async () => [] } as unknown as DbClient;
}

async function main() {
  // XML building.
  assert.equal(escapeXml(`a&b<c>"d'`), "a&amp;b&lt;c&gt;&quot;d&apos;");
  const set = urlsetXml([
    { loc: "https://edulib.cc/a?x=1&y=2", lastmod: "2026-11-02", changefreq: "weekly", priority: 0.6 },
    { loc: "https://edulib.cc/a?x=1&y=2" },
    { loc: "https://edulib.cc/b", lastmod: "bad" },
  ]);
  assert.match(set, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(set, /<loc>https:\/\/edulib\.cc\/a\?x=1&amp;y=2<\/loc><lastmod>2026-11-02<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.6<\/priority>/);
  assert.equal(set.match(/<url>/g)?.length, 2, "duplicates removed");
  assert.ok(!set.includes("<lastmod>bad"), "invalid lastmod dropped");
  assert.match(sitemapIndexXml(["https://edulib.cc/sitemaps/pages.xml"]), /<sitemapindex[^>]*>\n<sitemap><loc>https:\/\/edulib\.cc\/sitemaps\/pages\.xml<\/loc><\/sitemap>/);

  // File names round-trip and nothing else is accepted.
  for (const file of [
    { kind: "pages" as const },
    { kind: "journals" as const },
    { kind: "db" as const, entity: "works" as const, chunk: 2 },
    { kind: "theses" as const, year: "2025", subfield: "3304" },
  ]) {
    assert.deepEqual(parseSitemapFile(sitemapFileName(file), NOW), file);
  }
  assert.equal(sitemapFileUrl({ kind: "theses", year: "2025", subfield: "3304" }), "https://edulib.cc/sitemaps/theses-2025-3304.xml");
  for (const bad of ["theses-2019-3304.xml", "theses-2025-33.xml", "works-0.xml", "users-1.xml", "../pages.xml", "pages.xml.gz", "theses-2027-3304.xml"]) {
    assert.equal(parseSitemapFile(bad, NOW), null, bad);
  }
  assert.equal(dbChunkCount(0), 0);
  assert.equal(dbChunkCount(DB_SITEMAP_CHUNK), 1);
  assert.equal(dbChunkCount(DB_SITEMAP_CHUNK + 1), 2);

  // Static pages keep every public page, including the thesis hubs.
  const staticPaths = staticSitemapEntries().map(entry => new URL(entry.loc).pathname);
  for (const path of ["/", "/skripsi", "/tesis", "/disertasi", "/repositories", "/faq"]) assert.ok(staticPaths.includes(path), path);
  assert.ok(staticSitemapEntries().every(entry => entry.loc.startsWith("https://edulib.cc/")));

  // Thin author/institution profiles (no ORCID, affiliation or website, under 3 works) stay out of the sitemap.
  assert.equal(MIN_PROFILE_WORKS_FOR_INDEX, 3);
  assert.equal(isIndexableAuthorProfile({ id: "author-x", orcid: "", affiliationCount: 0, workCount: 1 }), false);
  assert.equal(isIndexableAuthorProfile({ id: "author-x", orcid: "0000-0002-1635-1249", affiliationCount: 0, workCount: 1 }), true);
  assert.equal(isIndexableAuthorProfile({ id: "author-x", orcid: null, affiliationCount: 1, workCount: 1 }), true);
  assert.equal(isIndexableAuthorProfile({ id: "author-x", orcid: "  ", affiliationCount: 0, workCount: 3 }), true);
  assert.equal(isIndexableAuthorProfile({ id: "author-", orcid: "0000-0002-1635-1249", affiliationCount: 2, workCount: 9 }), false, "empty slug");
  assert.equal(isIndexableInstitutionProfile({ id: "institution-i1", website: "", workCount: 2 }), false);
  assert.equal(isIndexableInstitutionProfile({ id: "institution-i1", website: "https://www.mmu.ac.uk", workCount: 1 }), true);
  assert.equal(isIndexableInstitutionProfile({ id: "institution-i1", website: "", workCount: 3 }), true);
  const thinAuthorPaths = new Set(authors.filter(a => !a.orcid && a.affiliationIds.length === 0).map(a => `/authors/${encodeURIComponent(a.id)}`));
  const thinInstitutionPaths = new Set(institutions.filter(i => !i.website).map(i => `/institutions/${encodeURIComponent(i.id)}`));
  const bundledAuthorCount = staticPaths.filter(path => path.startsWith("/authors/")).length;
  const bundledInstitutionCount = staticPaths.filter(path => path.startsWith("/institutions/")).length;
  // The bundled catalogue has no ORCID, affiliation, website or 3-work profile, so none is listed.
  assert.equal(bundledAuthorCount, 0, `bundled authors listed: ${bundledAuthorCount} (thin: ${thinAuthorPaths.size})`);
  assert.equal(bundledInstitutionCount, 0, `bundled institutions listed: ${bundledInstitutionCount} (thin: ${thinInstitutionPaths.size})`);
  assert.ok(staticPaths.some(path => path.startsWith("/works/")), "works stay listed");

  // The database queries carry the same rule.
  const seen: string[] = [];
  const spyDb = { prepare: (query: string) => { seen.push(query); return { bind: () => spyDb.prepare(query), first: async () => ({ total: 0 }), all: async () => ({ results: [] }) }; } } as unknown as DbClient;
  await countDbSitemapEntity(spyDb, "authors");
  await countDbSitemapEntity(spyDb, "institutions");
  assert.match(seen[0], /HAVING MAX\(COALESCE\(TRIM\(a\.orcid\), ''\)\) <> '' OR EXISTS \(SELECT 1 FROM author_affiliations aa WHERE aa\.author_id = wa\.author_id\) OR COUNT\(DISTINCT w\.id\) >= 3/);
  assert.match(seen[0], /wa\.author_id <> 'author-'/);
  assert.match(seen[1], /HAVING MAX\(COALESCE\(TRIM\(i\.website\), ''\)\) <> '' OR COUNT\(DISTINCT w\.id\) >= 3/);

  // Thesis groups: one file per year and subfield, cursor paging, unknown subfield skipped.
  const calls: string[] = [];
  const fetcher = mockOpenAlex(calls);
  const groups = await thesisSitemapGroups(fetcher, NOW);
  const g2025 = groups.filter(g => g.year === "2025");
  assert.deepEqual(g2025, [{ year: "2025", subfield: "3304", count: 4000 }, { year: "2025", subfield: "1402", count: 900 }]);
  const g2024 = groups.filter(g => g.year === "2024");
  assert.equal(g2024.length, 201, "200 from the first request plus one new subfield from the cursor page, no duplicates");
  assert.ok(g2024.some(g => g.subfield === "3999"));
  assert.equal(calls.filter(c => c.includes("group_by") && !c.includes("cursor")).length, 5, "one facet-style request per year");

  const urls = await thesisSitemapUrls("2025", "3304", fetcher, NOW);
  assert.deepEqual(urls.map(u => u.loc), [
    "https://edulib.cc/skripsi/W4410000001",
    "https://edulib.cc/skripsi/W4410000002",
    "https://edulib.cc/skripsi/W4410000003",
  ]);
  assert.equal(calls.filter(c => /[?&]page=/.test(c)).length, 2, "two pages for 250 titles");

  // An ignored filter (whole index returned) is an error, never a giant sitemap.
  const ignoring: Fetcher = async () => json({ meta: { count: 300_000_000, next_cursor: "x" }, results: [{ id: "https://openalex.org/W1234567" }] });
  await assert.rejects(thesisSitemapUrls("2025", "3304", ignoring, NOW));
  await assert.rejects(thesisSitemapGroups(ignoring, NOW));

  // Sinta journals: ISSNs normalised, looked up in OpenAlex, mapped to /sources pages.
  assert.equal(normalizeIssn("1234567x"), "1234-567X");
  assert.equal(normalizeIssn("12-34"), null);
  const journals = await journalSitemapUrls(["1234-5678", "2345678x", null, "bad"], fetcher);
  assert.deepEqual(journals.map(j => j.loc), ["https://edulib.cc/sources/source-S1234567", "https://edulib.cc/sources/source-S7654321"]);

  // Index listing and file lookups with a catalogue database.
  const db = fakeDb({ works: DB_SITEMAP_CHUNK + 5, authors: 10, sources: 0, institutions: 4 }, [{ issn: "1234-5678", eissn: null }]);
  const sources = { db, catalogDb: db, fetcher, now: NOW };
  const listing = await listSitemapFiles(sources);
  assert.equal(listing.partial, false);
  assert.deepEqual(listing.files.map(sitemapFileName).slice(0, 8), [
    "pages.xml", "works-1.xml", "works-2.xml", "authors-1.xml", "institutions-1.xml", "journals.xml",
    "theses-2025-3304.xml", "theses-2025-1402.xml",
  ]);
  assert.equal(listing.files.filter(f => f.kind === "theses" && f.year === "2024").length, 201);
  const works2 = await sitemapFileUrls({ kind: "db", entity: "works", chunk: 2 }, sources);
  assert.equal(works2?.[0].loc, `https://edulib.cc/works/works-${DB_SITEMAP_CHUNK}`);
  assert.equal(await sitemapFileUrls({ kind: "db", entity: "works", chunk: 3 }, sources), null, "past the last chunk is a 404");
  assert.equal(await sitemapFileUrls({ kind: "db", entity: "works", chunk: 1 }, { ...sources, catalogDb: null }), null);

  // Without a database the index still lists pages and theses; an upstream failure marks it partial.
  const failing: Fetcher = async () => json({}, 500);
  const noDb = await listSitemapFiles({ db: null, catalogDb: null, fetcher: failing, now: NOW });
  assert.deepEqual(noDb.files.map(sitemapFileName), ["pages.xml"]);
  assert.equal(noDb.partial, true);
  assert.match(noDb.notes[0], /^theses left out: Error: OpenAlex HTTP 500$/);
  assert.match(sitemapIndexXml(["https://edulib.cc/sitemaps/pages.xml"], ["theses left out: x -- y"]), /<!-- theses left out: x - - y -->\n<sitemapindex/);
  assert.equal(sitemapErrorReason(new Error("bad https://api.openalex.org/works?api_key=secret")), "Error: bad [url]");
  await assert.rejects(sitemapFileUrls({ kind: "theses", year: "2025", subfield: "3304" }, { db: null, catalogDb: null, fetcher: failing, now: NOW }));

  console.log("Sitemap: index, static pages, database chunks, Sinta journals and thesis files per year and subfield passed");
}
main().catch(error => { console.error(error); process.exit(1); });
