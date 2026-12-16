import { formatDate } from "@/lib/i18n";
import assert from "node:assert/strict";
import { repositories } from "@/lib/data";
import { getRepositorySearch } from "@/lib/queries";
import { getReferenceWindow, isRecentPublication } from "@/lib/reference-policy";
import { enrichRepository, countryLabel, knownMetadata, referencePublicationCount, repositoryApiRecord, repositoryIndexUrl, repositoryLocation, repositoryWebsiteUrl } from "@/lib/repositories/metadata";
import { getRepositoryWorksFromOpenAlex } from "@/lib/repositories/publications";

async function main() {
  const andalas = repositories.find(repo => repo.id === "openalex-s4377196922")!;
  assert.ok(andalas);
  assert.equal(andalas.publicationsCount, 100946, "historical provider total is preserved");
  const fixedDate = new Date("2026-12-16T12:00:00Z");
  const activeCount = getReferenceWindow().label === "2022–2026" ? 69 : null;
  assert.equal(referencePublicationCount(andalas, fixedDate), 69, "only the bounded count is presented");
  assert.equal(referencePublicationCount(andalas, new Date("2027-01-01T00:00:00Z")), null, "stale-window counts cannot leak into a new year");
  assert.equal(repositoryWebsiteUrl(andalas), "http://katalog.pustaka.unand.ac.id/");
  assert.equal(repositoryIndexUrl(andalas), "https://openalex.org/S4377196922");
  assert.equal(repositoryLocation(andalas, "id"), "Padang, Sumatera Barat, Indonesia");
  assert.equal(countryLabel("ID", "id"), "Indonesia");
  assert.equal(knownMetadata("Unknown"), false);
  const api = repositoryApiRecord(andalas);
  assert.equal(api.publicationsCount, activeCount);
  assert.equal(api.allTimePublicationsCount, 100946);
  assert.equal(api.countScope, "reference-window");

  const unlinked = enrichRepository({ ...andalas, id: "openalex-s999999999", provenance: { ...andalas.provenance, sourceRecordId: "https://openalex.org/S999999999" }, url: "https://openalex.org/S999999999", referencePublications: undefined });
  assert.equal(referencePublicationCount(unlinked), null);
  assert.equal(repositoryWebsiteUrl(unlinked), null, "an index profile must never be presented as the source website");

  const directory = getRepositorySearch({ sort: "publications" });
  const counts = directory.items.map(repo => referencePublicationCount(repo) ?? -1);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
  assert.ok(directory.facets.provinces.every(facet => facet.value.trim()));
  assert.ok(directory.facets.software.every(facet => knownMetadata(facet.value)));
  const small = getRepositorySearch({ q: "Andalas", size: "0-2500" });
  if (activeCount !== null) assert.ok(small.items.some(repo => repo.id === andalas.id), "size filter uses 69, not 100946");
  assert.ok(small.items.every(repo => referencePublicationCount(repo)! <= 2500));
  assert.equal(formatDate("2026-12-16T12:34:56.000Z", "id"), "16 Desember 2026");
  console.log("Repository counter scope, sorting, size facets, URLs, localized metadata and dates: passed");

  const { fromYear, toYear } = getReferenceWindow();
  const requests: string[] = [];
  globalThis.fetch = async input => {
    requests.push(String(input));
    return new Response(JSON.stringify({ meta: { count: 69 }, results: [{ id: "https://openalex.org/W999991", display_name: "A repository-specific publication", publication_year: fromYear, publication_date: `${fromYear}-02-01` }] }), { headers: { "Content-Type": "application/json" } });
  };
  const works = await getRepositoryWorksFromOpenAlex(andalas.id, {});
  assert.ok(works && !works.unavailable && works.cards.length);
  const query = new URL(requests[0]);
  assert.match(query.searchParams.get("filter")!, /locations\.source\.id:S4377196922/);
  assert.ok(query.searchParams.get("filter")!.includes(`publication_year:${fromYear}-${toYear}`));
  assert.ok(works.cards.every(card => isRecentPublication(card.year)));
  assert.equal(works.total, 69);
  const before = requests.length;
  const forbidden = await getRepositoryWorksFromOpenAlex(andalas.id, { year: String(fromYear - 1) });
  assert.equal(forbidden?.cards.length, 0);
  assert.equal(requests.length, before, "out-of-range input must not call the provider");
  globalThis.fetch = async () => new Response("Unavailable", { status: 503 });
  const outage = await getRepositoryWorksFromOpenAlex(andalas.id, { q: "outage-test" });
  assert.equal(outage?.unavailable, true);
  assert.ok(outage?.sourceNotice?.includes("bukan berarti"));
  console.log("Repository source-scoped five-year publications, invalid-year guard and outage semantics: passed");
}
main().catch(error => { console.error(error); process.exit(1); });
