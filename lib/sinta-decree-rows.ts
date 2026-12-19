/**
 * Fallback reader for decree attachments (lampiran SK) converted from PDF to
 * Excel. These sheets often have OCR-garbled headers ("NAMA JURHAL", "EIS6N"),
 * no rank column, and rows split across columns. Instead of relying on
 * headers, each row is read on its own:
 *
 * - a data row has a cell that is, or starts with, an ISSN (8 characters);
 * - the journal name is the text before that cell, without the row number;
 * - the rank is the last "Peringkat N" in the text after the ISSN, as in
 *   "Akreditasi Naik Peringkat dari Peringkat 3 ke Peringkat 2", or else the
 *   most recent section heading such as "PERINGKAT 2".
 *
 * Rows without a readable ISSN cannot be matched to journals on the site, so
 * they are reported as failed instead of stored.
 */
import type { SintaRank } from "./sinta-accreditation";

export interface DecreeRow {
  /** 1-based row number in the sheet. */
  row: number;
  journalName: string;
  issn: string;
  rank: SintaRank;
}

export interface DecreeRowsResult {
  rows: DecreeRow[];
  failed: number;
  errors: string[];
  /** Section rank in force at the end of the sheet, for the next sheet. */
  section: SintaRank | null;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function toRank(char: string | undefined): SintaRank | null {
  if (!char) return null;
  const digit = char === "l" || char === "L" || char === "I" ? "1" : char;
  return /^[1-6]$/.test(digit) ? (`S${digit}` as SintaRank) : null;
}

/** "PERINGKAT 2" or OCR-split "PERIN GKAT1" standing alone on its row. */
function sectionRank(cells: string[]): SintaRank | null {
  const joined = cells.join("").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = joined.match(/^PERINGKAT([1-6LI])$/);
  return toRank(match?.[1]);
}

const ISSN_AT_START = /^(\d{4})[\s-]?(\d{3}[\dXx])(?![\dXx])/;

function findIssnCell(cells: string[]): { index: number; issn: string; rest: string } | null {
  for (let index = 0; index < cells.length; index += 1) {
    const match = cells[index].match(ISSN_AT_START);
    if (!match) continue;
    // The ISSN is never the first column (row number or name comes first).
    if (index === 0) continue;
    return {
      index,
      issn: `${match[1]}${match[2]}`.toUpperCase(),
      rest: cells[index].slice(match[0].length),
    };
  }
  return null;
}

/**
 * The last "Peringkat N" in the status text is the rank the journal ends at.
 * Tolerates OCR spellings such as "PeringRat 2" and "Perin  kat 2".
 */
function rankFromStatus(status: string): SintaRank | null {
  const matches = [...status.toUpperCase().matchAll(/PERIN\s?G?\s?[A-Z]{0,3}\s*([1-6])(?!\d)/g)];
  const last = matches[matches.length - 1];
  if (last) return toRank(last[1]);
  const standalone = status.toUpperCase().match(/^(?:SINTA\s*)?S\s?([1-6])$/);
  return toRank(standalone?.[1]);
}

function journalNameFrom(cells: string[]): string {
  const parts = cells.filter((cell) => cell && !/^\W*\d{1,4}\W*$/.test(cell));
  return parts.join(" ").replace(/^\d{1,4}\s+/, "").replace(/^[^\p{L}\p{N}(]+/u, "").replace(/\s+/g, " ").trim();
}

function looksLikeDataRow(cells: string[]): boolean {
  const joined = cells.join(" ");
  return /^\W*\d{1,4}\b/.test(cells.find(Boolean) ?? "") && /peringkat/i.test(joined);
}

/**
 * Read one sheet. Pass the section rank the previous sheet ended with,
 * because a decree list often continues across sheets without repeating it.
 */
export function readDecreeRows(matrix: unknown[][], startSection: SintaRank | null = null): DecreeRowsResult {
  const rows: DecreeRow[] = [];
  const errors: string[] = [];
  let failed = 0;
  let currentSection: SintaRank | null = startSection;

  matrix.forEach((rawRow, index) => {
    const cells = (rawRow ?? []).map(text);
    if (cells.every((cell) => !cell)) return;
    const section = sectionRank(cells);
    if (section) {
      currentSection = section;
      return;
    }
    const found = findIssnCell(cells);
    if (!found) {
      if (looksLikeDataRow(cells)) {
        failed += 1;
        if (errors.length < 50) errors.push(`Baris ${index + 1}: ISSN tidak terbaca.`);
      }
      return;
    }
    const journalName = journalNameFrom(cells.slice(0, found.index));
    if (!/[a-z]{2}/i.test(journalName)) return;
    const status = [found.rest, ...cells.slice(found.index + 1)].join(" ");
    const rank = rankFromStatus(status) ?? currentSection;
    if (!rank) {
      failed += 1;
      if (errors.length < 50) errors.push(`Baris ${index + 1}: peringkat Sinta tidak dikenali.`);
      return;
    }
    rows.push({ row: index + 1, journalName, issn: found.issn, rank });
  });

  return { rows, failed, errors, section: currentSection };
}
