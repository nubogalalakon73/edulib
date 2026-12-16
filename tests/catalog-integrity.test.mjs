import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("../lib/data/real-catalog.json", import.meta.url), "utf8"));

test("public catalogue contains imported records, not the 36 fictional works", () => {
  assert.equal(catalog.works.length, 133);
  assert.equal(catalog.authors.length, 355);
  assert.equal(catalog.sources.length, 81);
  assert.equal(catalog.repositories.length, 25);
  for (const work of catalog.works) {
    assert.equal(work.provenance.isDemo, false);
    assert.ok(work.provenance.sourceRecordId);
    assert.ok(work.provenance.importedAt);
    assert.ok(["openalex", "crossref", "doaj", "oai-pmh"].includes(work.provenance.provider));
    assert.ok(!/^w-\d+$/.test(work.id));
    assert.ok(!work.doi?.startsWith("10.5555/edulib"));
  }
});

test("all catalogue relationships resolve", () => {
  const authors = new Set(catalog.authors.map(a => a.id));
  const institutions = new Set(catalog.institutions.map(i => i.id));
  const sources = new Set(catalog.sources.map(s => s.id));
  for (const work of catalog.works) {
    for (const id of work.authorIds) assert.ok(authors.has(id), `missing author ${id}`);
    for (const id of work.institutionIds) assert.ok(institutions.has(id), `missing institution ${id}`);
    if (work.sourceId) assert.ok(sources.has(work.sourceId), `missing source ${work.sourceId}`);
  }
});

test("real repository metadata does not invent OAI endpoints or harvest dates", () => {
  for (const repository of catalog.repositories) {
    assert.equal(repository.provenance.provider, "openalex");
    assert.equal(repository.provenance.isDemo, false);
    assert.ok(/^https:\/\/openalex.org\/S\d+$/.test(repository.provenance.sourceRecordId));
    assert.equal(repository.oaiPmh.status, "unknown");
    assert.equal(repository.oaiPmh.endpoint, null);
    assert.equal(repository.lastHarvest, null);
    assert.ok(["http:", "https:"].includes(new URL(repository.url).protocol));
  }
});

test("production fallback imports real catalogue rather than fixtures", () => {
  const entry = readFileSync(new URL("../lib/data/index.ts", import.meta.url), "utf8");
  assert.ok(entry.includes('"./real-catalog.json"'));
  assert.ok(!entry.includes('from "./works"'));
  assert.ok(!entry.includes('from "./authors"'));
});
