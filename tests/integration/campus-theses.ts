import assert from "node:assert/strict";
import { cumlaudeReferralUrl, creativeForPage, pickCreative } from "@/lib/marketing";
import { getThesis, relatedTheses, searchTheses } from "@/lib/providers/openalex-theses";
import {
  clampPage,
  detectDegree,
  isCampusLink,
  mapThesis,
  normalizeYears,
  recordUrlFromFileUrl,
  thesisFacetPath,
  thesisFilter,
  thesisJsonLd,
  thesisSearchPath,
  THESES_MAX_PAGE,
} from "@/lib/theses";

const NOW = new Date("2026-12-19T00:00:00Z");

// Shapes copied from real OpenAlex responses (19 Dec 2026), shortened.
const umm = {
  id: "https://openalex.org/W4410000001",
  display_name: "HUBUNGAN ANTARA KELALAIAN DAN RISIKO MEDIK DALAM PERSPEKTIF PERTANGGUNG JAWABAN HUKUM",
  publication_year: 2025,
  publication_date: "2025-03-01",
  type: "dissertation",
  abstract_inverted_index: { Penelitian: [0], ini: [1], membahas: [2], kelalaian: [3], medik: [4] },
  primary_location: {
    landing_page_url: "https://eprints.umm.ac.id/id/eprint/18089/1/TESIS.pdf",
    pdf_url: "https://eprints.umm.ac.id/id/eprint/18089/1/TESIS.pdf",
    source: { id: "https://openalex.org/S4306400001", display_name: "UMM Institutional Repository (Universitas Muhammadiyah Malang)" },
  },
  authorships: [{ author: { display_name: "Muhammad Fahrul" }, institutions: [{ display_name: "Universitas Muhammadiyah Malang", country_code: "ID" }] }],
};
const unpas = {
  id: "https://openalex.org/W4410000002",
  display_name: "PENGARUH MODEL DISCOVERY LEARNING BERBANTUAN APLIKASI WORDWALL",
  publication_year: 2025,
  type: "dissertation",
  primary_location: {
    landing_page_url: "https://repository.unpas.ac.id/81693/1/COVER.pdf",
    source: { id: "https://openalex.org/S4306400002", display_name: "Universitas Pasundan institutional repositories & scientific journals (Universitas Pasundan)" },
  },
  authorships: [{ author: { display_name: "Sinulingga,Risna Br, 215060018" }, institutions: [{ display_name: "Universitas Pasundan", country_code: "ID" }] }],
};
const stiesia = {
  id: "https://openalex.org/W4410000003",
  display_name: "PENGARUH BRAND IMAGE DAN PRODUCT QUALITY TERHADAP PURCHASE DECISION",
  publication_year: 2025,
  type: "dissertation",
  primary_location: {
    landing_page_url: "http://repository.stiesia.ac.id/id/eprint/8068/",
    pdf_url: null,
    source: { id: "https://openalex.org/S4306400003", display_name: "Stiesia Repositories" },
  },
  authorships: [{ author: { display_name: "ANISAH FAUZIYYAH" }, institutions: [{ display_name: "Sekolah Tinggi Ilmu Ekonomi Indonesia Surabaya", country_code: "ID" }] }],
};
const zenodo = {
  id: "https://openalex.org/W4410000007",
  display_name: "Nguyen Minh Tri - Appendix",
  publication_year: 2026,
  type: "dissertation",
  primary_location: {
    landing_page_url: "https://doi.org/10.5281/zenodo.25016356",
    source: { id: "https://openalex.org/S4306400099", display_name: "Zenodo (CERN European Organization for Nuclear Research)" },
  },
  authorships: [{ author: { display_name: "Nguyen Minh Tri" }, institutions: [{ display_name: "Padjadjaran University", country_code: "ID" }] }],
};
const old2019 = { ...umm, id: "https://openalex.org/W4410000004", publication_year: 2019 };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function main() {
  // Filters and URLs only carry validated values.
  assert.equal(
    thesisFilter({ years: ["2025"], repository: "S4306400001" }, NOW),
    "type:dissertation,authorships.institutions.country_code:ID,publication_year:2025,primary_location.source.id:S4306400001",
  );
  assert.ok(!thesisFilter({ repository: "S1,type:article" }, NOW).includes("type:article"), "campus id is validated");
  assert.deepEqual(normalizeYears(["2019", "2025", "2030", "2025"], NOW), ["2025"], "only the five-year window");
  assert.equal(clampPage("999999"), THESES_MAX_PAGE);
  assert.equal(clampPage("-3"), 1);
  const listPath = thesisSearchPath({ q: "  kepuasan   pelanggan ", page: 2 }, NOW);
  assert.ok(listPath.includes("search=kepuasan+pelanggan"));
  assert.ok(listPath.includes("publication_year%3A2022-2026"));
  assert.ok(!thesisSearchPath({}, NOW).includes("search="));
  assert.ok(thesisSearchPath({}, NOW).includes("sort=publication_date%3Adesc"));
  assert.ok(!thesisFacetPath("publication_year", { years: ["2025"] }, NOW).includes("publication_year%3A2025"), "year facet ignores the chosen year");

  // Record pages come from fixed EPrints/DSpace shapes; other links stay as they are.
  assert.equal(recordUrlFromFileUrl("https://eprints.umm.ac.id/id/eprint/18089/1/TESIS.pdf"), "https://eprints.umm.ac.id/id/eprint/18089/");
  assert.equal(recordUrlFromFileUrl("http://digilib.unila.ac.id/88326/1/1.%20ABSTRAK%20-%20ABSTRACT.pdf"), "http://digilib.unila.ac.id/88326/");
  assert.equal(recordUrlFromFileUrl("https://repo.example.ac.id/bitstream/handle/123456789/42/skripsi.pdf"), "https://repo.example.ac.id/handle/123456789/42");
  assert.equal(recordUrlFromFileUrl("http://repository.stiesia.ac.id/id/eprint/8068/"), "http://repository.stiesia.ac.id/id/eprint/8068/");
  assert.equal(recordUrlFromFileUrl("javascript:alert(1)"), null);

  // Degree only from explicit words.
  assert.deepEqual(detectDegree("https://x.ac.id/1/1/TESIS.pdf", "Judul"), { degree: "tesis", source: "file-name" });
  assert.deepEqual(detectDegree("https://x.ac.id/1/1/COVER.pdf", "Judul biasa"), { degree: null, source: null });
  assert.deepEqual(detectDegree(null, "SKRIPSI: Analisis kinerja"), { degree: "skripsi", source: "title" });
  assert.deepEqual(detectDegree("https://x.ac.id/1/1/hipotesis.pdf", "Uji hipotesis"), { degree: null, source: null }, "'hipotesis' is not 'tesis'");

  const mapped = mapThesis(umm, NOW)!;
  assert.equal(mapped.id, "W4410000001");
  assert.equal(mapped.recordUrl, "https://eprints.umm.ac.id/id/eprint/18089/");
  assert.equal(mapped.fileUrl, "https://eprints.umm.ac.id/id/eprint/18089/1/TESIS.pdf");
  assert.equal(mapped.degree, "tesis");
  assert.equal(mapped.campus, "Universitas Muhammadiyah Malang");
  assert.equal(mapped.repositoryId, "S4306400001");
  assert.equal(mapped.abstract, "Penelitian ini membahas kelalaian medik");
  assert.deepEqual(mapThesis(unpas, NOW)!.authors, ["Sinulingga,Risna Br"], "student number removed");
  assert.equal(mapThesis(unpas, NOW)!.degree, null, "COVER.pdf says nothing about the level");
  assert.equal(mapThesis(stiesia, NOW)!.fileUrl, null);
  assert.equal(mapThesis(old2019, NOW), null, "outside the five-year window");
  assert.equal(mapThesis({ ...umm, type: "article" }, NOW), null);

  // Link labels: "campus repository" only for academic hosts.
  assert.equal(mapped.linkIsCampus, true);
  assert.equal(mapThesis(stiesia, NOW)!.linkIsCampus, true);
  assert.equal(mapThesis(zenodo, NOW)!.linkIsCampus, false, "a DOI to Zenodo is not a campus repository");
  assert.equal(isCampusLink("https://repository.upi.edu/123/"), true);
  assert.equal(isCampusLink("https://zenodo.org/records/1"), false);
  assert.equal(isCampusLink("https://doi.org/10.33612/diss.0000125383"), false);
  assert.equal(isCampusLink("https://example.com/handle/1/2"), false);
  assert.equal(isCampusLink("not a url"), false);

  const ld = thesisJsonLd(mapped, "https://edulib.cc/skripsi/W4410000001");
  assert.equal(ld["@type"], "Thesis");
  assert.equal(ld.sameAs, "https://eprints.umm.ac.id/id/eprint/18089/");

  // Live search with a mocked OpenAlex.
  const calls: string[] = [];
  const fetcher = async (input: string) => {
    calls.push(input);
    const url = new URL(input);
    if (url.searchParams.get("group_by") === "primary_location.source.id") {
      return json({ group_by: [
        { key: "https://openalex.org/S4306400001", key_display_name: "UMM Institutional Repository", count: 8113 },
        { key: "unknown", key_display_name: "unknown", count: 5 },
        { key: "https://openalex.org/S4306400099", key_display_name: "Zenodo (CERN European Organization for Nuclear Research)", count: 900 },
      ] });
    }
    if (url.searchParams.get("group_by") === "publication_year") {
      return json({ group_by: [{ key: "2025", count: 39802 }, { key: "2019", count: 1 }, { key: "2026", count: 47902 }] });
    }
    const single = url.pathname.match(/^\/works\/(W\d+)$/);
    if (single) {
      if (single[1] === "W4410000001") return json(umm);
      if (single[1] === "W4410000005") return json({ ...umm, id: "https://openalex.org/W4410000005", type: "article" });
      if (single[1] === "W4410000006") return json({ ...umm, id: "https://openalex.org/W4410000006", authorships: [{ author: { display_name: "A" }, institutions: [{ display_name: "MIT", country_code: "US" }] }] });
      return json({ error: "not found" }, 404);
    }
    return json({ meta: { count: 140724 }, results: [umm, unpas, stiesia, old2019] });
  };

  const result = await searchTheses({ q: "kelalaian", year: ["2025", "1999"], kampus: "S4306400001", page: "1" }, { fetcher, now: NOW });
  assert.equal(result.available, true);
  assert.equal(result.total, 140724);
  assert.equal(result.items.length, 3, "the old record is dropped");
  assert.deepEqual(result.years, ["2025"]);
  assert.equal(result.repository, "S4306400001");
  assert.deepEqual(result.repositories.map((r) => r.id), ["S4306400001"], "Zenodo is not listed as a campus");
  assert.deepEqual(result.yearCounts.map((y) => y.id), ["2026", "2025"]);
  assert.equal(result.totalPages, THESES_MAX_PAGE, "paging is capped at OpenAlex's 10,000-result limit");
  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => call.startsWith("https://api.openalex.org/works?")));

  const down = await searchTheses({}, { fetcher: async () => json({}, 503), now: NOW });
  assert.equal(down.available, false, "an outage is not reported as zero theses");
  assert.equal(down.total, 0);

  assert.equal((await getThesis("W4410000001", { fetcher, now: NOW }) as { id: string }).id, "W4410000001");
  assert.equal(await getThesis("W4410000009", { fetcher, now: NOW }), null, "unknown id is 404");
  assert.equal(await getThesis("W4410000005", { fetcher, now: NOW }), null, "a journal article is not a thesis");
  assert.equal(await getThesis("W4410000006", { fetcher, now: NOW }), null, "a foreign thesis is not listed");
  assert.equal(await getThesis("../etc", { fetcher, now: NOW }), null);
  assert.equal(await getThesis("W4410000001", { fetcher: async () => json({}, 500), now: NOW }), "unavailable");
  const related = await relatedTheses(mapped, { fetcher, now: NOW });
  assert.ok(related.every((item) => item.id !== mapped.id));

  // Ads: labelled Cumlaude creatives matched to the thesis level, fixed UTM only.
  assert.equal(creativeForPage("/skripsi"), "skripsi");
  assert.equal(creativeForPage("/skripsi", { q: "disertasi manajemen" }), "disertasi");
  assert.equal(pickCreative("theses", { query: "tesis hukum" }), "tesis");
  assert.ok(["skripsi", "tesis", "disertasi"].includes(pickCreative("theses", { random: () => 0.99 })));
  const href = cumlaudeReferralUrl("search-results", "skripsi");
  assert.ok(href.startsWith("https://cumlaude.cc/solusi/skripsi?"));
  assert.ok(!href.includes("kelalaian"));

  console.log("Campus theses: filters, record links, degree labels, five-year guard, outage handling and ads: passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
