import { test } from "node:test";
import assert from "node:assert/strict";
import { readDecreeRows } from "../lib/sinta-decree-rows.ts";

// Rows modelled on a PDF-to-Excel decree attachment (lampiran SK) with
// OCR-garbled headers and no rank column.
const sheet1 = [
  ["KEPUTUSAN DIREKTUR JENDERAL RISET DAN PENGEMBANGAN NOMOR 2/C/C3/KPT/2026"],
  ["NO", "", "NAMA JURHAL", "EISSN", "", "NAMAPENERBIT"],
  ["", "", "", "PERIN", "", "GKAT1"],
  ["1", "", "Universa Medicina", "24072230", "", "Fakultas Kedokteran", "", "Akreditasi Tetap di Peringkat 1 mulai Volume 42"],
  ["2", "", "BISMA (Bisnis dan Manajemen)", "25497790", "", "Universitas Negeri Surabaya", "", "Akreditasi Naik Peringkat dari Peringkat 2 ke Peringkat 1 mulai Volume 16"],
  ["PERINGKAT 2"],
  ["", "1", "Journal of Law and Social Politics", "", "29886740", "", "Politeknik", "", "Akreditasi Baru Peringkat 2 mulai Volume 2"],
];

test("reads journal, ISSN and rank from a decree attachment without headers", () => {
  const result = readDecreeRows(sheet1);
  assert.deepEqual(
    result.rows.map((row) => [row.journalName, row.issn, row.rank]),
    [
      ["Universa Medicina", "24072230", "S1"],
      ["BISMA (Bisnis dan Manajemen)", "25497790", "S1"],
      ["Journal of Law and Social Politics", "29886740", "S2"],
    ],
  );
  assert.equal(result.failed, 0);
  assert.equal(result.section, "S2");
});

test("the rank is where the journal ends up, with OCR spellings", () => {
  const result = readDecreeRows([
    ["70", "Indonesian Journal of Forestry Research", "24068195", "Asosiasi", "", "Akreditasi Turun Peringkat dari Peringkat 1 ke PeringRat 2 mulai Volume 10"],
    ["68", "JEE (Journal of English Education)", "25977091", "Universitas", "", "Akreditasi Baru Perin  kat 2 mulai Volume 9"],
  ]);
  assert.deepEqual(result.rows.map((row) => row.rank), ["S2", "S2"]);
});

test("an ISSN followed by more text in the same cell still counts", () => {
  const result = readDecreeRows([
    ["132", "Jurnal Hutan Tropis", "2337-7992    Fakultas Kehutanan     Akreditasi Naik dari Peringkat 3 ke Peringkat 2"],
  ]);
  assert.deepEqual(result.rows.map((row) => [row.issn, row.rank]), [["23377992", "S2"]]);
});

test("the section rank carries over to the next sheet", () => {
  const result = readDecreeRows(
    [["4", "", "Bioactivities", "", "2963654X", "", "Pandawa Institute", "Akreditasi Baru mulai Volume 1"]],
    "S2",
  );
  assert.deepEqual(result.rows.map((row) => [row.issn, row.rank]), [["2963654X", "S2"]]);
});

test("rows with an unreadable ISSN fail, and prose is ignored", () => {
  const result = readDecreeRows([
    ["Menimbang : bahwa untuk melaksanakan ketentuan Pasal 6 Peraturan Menteri Nomor 9 Tahun 2018"],
    ["91", "", "DELIMA: Jurnal Kajian Kebidanan", "", "302547 IX", "", "STIKes", "", "Akreditasi Baru Peringkat 2 mulai Volume 1"],
  ]);
  assert.equal(result.rows.length, 0);
  assert.equal(result.failed, 1);
  assert.match(result.errors[0], /Baris 2: ISSN tidak terbaca/);
});

test("a row with an ISSN but no rank anywhere fails", () => {
  const result = readDecreeRows([["5", "Jurnal Contoh", "12345678", "Penerbit"]]);
  assert.equal(result.rows.length, 0);
  assert.equal(result.failed, 1);
});
