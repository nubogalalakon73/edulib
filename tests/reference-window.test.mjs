import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  REFERENCE_YEAR_COUNT, getReferenceWindow, publicationYear, isRecentPublication,
  onlyRecentReferences, referenceYearSql, openAlexYearFilter, crossrefYearFilter, doajYearQuery,
} from "../lib/reference-policy.ts";

const now = new Date("2026-12-16T12:00:00.000Z");

test("exactly five publication years including the current UTC year", () => {
  const window = getReferenceWindow(now);
  assert.equal(REFERENCE_YEAR_COUNT, 5);
  assert.equal(window.fromYear, 2022);
  assert.equal(window.toYear, 2026);
  assert.equal(window.label, "2022–2026");
  assert.deepEqual(window.years, [2026, 2025, 2024, 2023, 2022]);
  assert.equal(window.fromDate, "2022-01-01");
  assert.equal(window.untilDate, "2026-12-31");
});

test("publication-year boundaries reject old, future and unknown records", () => {
  for (const invalid of [2021, 2027, 1893, 0, null, undefined, "", "unknown", "2024junk", 2024.5, true, Infinity]) {
    assert.equal(isRecentPublication(invalid, now), false, String(invalid));
  }
  for (const valid of [2022, 2023, 2024, 2025, 2026, "2025"]) {
    assert.equal(isRecentPublication(valid, now), true, String(valid));
  }
  assert.equal(publicationYear(null), null);
  assert.equal(publicationYear("2024-01-01"), null);
});

test("window advances at the UTC New Year without hardcoded dates", () => {
  assert.equal(getReferenceWindow(new Date("2026-12-31T23:59:59.999Z")).label, "2022–2026");
  assert.equal(getReferenceWindow(new Date("2027-01-01T00:00:00.000Z")).label, "2023–2027");
  assert.equal(getReferenceWindow(new Date("2027-01-01T00:30:00+07:00")).label, "2022–2026");
  assert.equal(isRecentPublication(2022, new Date("2027-01-01T00:00:00Z")), false);
});

test("provider requests use publication dates/years, not deposit dates", () => {
  assert.equal(openAlexYearFilter([], now), "publication_year:2022-2026");
  assert.equal(openAlexYearFilter(["2021", "2024", "2027"], now), "publication_year:2024");
  assert.equal(crossrefYearFilter(now), "from-pub-date:2022-01-01,until-pub-date:2026-12-31");
  assert.equal(doajYearQuery("education", [], now), "(education) AND bibjson.year:[2022 TO 2026]");
  assert.equal(doajYearQuery("education", ["2024"], now), "(education) AND (bibjson.year:2024)");
});

test("SQL constraints use fixed internal identifiers and precede pagination", () => {
  assert.equal(referenceYearSql("w.year", now), "w.year BETWEEN 2022 AND 2026");
  assert.throws(() => referenceYearSql("year); DROP TABLE works; --", now));
  for (const path of ["lib/db/search.ts", "lib/providers/db.ts", "lib/db/repositories.ts"]) {
    assert.match(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), /referenceYearSql/);
  }
});

test("snapshot view is bounded while the full source archive remains intact", () => {
  const archive = JSON.parse(readFileSync(new URL("../lib/data/real-catalog.json", import.meta.url), "utf8"));
  const all = archive.works;
  const recent = onlyRecentReferences(all, now);
  assert.equal(all.length, 133);
  assert.equal(recent.length, 26);
  assert.ok(all.some(work => work.year < 2022));
  assert.ok(recent.every(work => work.year >= 2022 && work.year <= 2026));
  assert.equal(onlyRecentReferences([{ year: null }, { year: 2021 }, { year: 2022 }, { year: 2026 }, { year: 2027 }], now).length, 2);
});
