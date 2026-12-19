import { createHash } from "node:crypto";
import * as XLSX from "xlsx";
import { readDecreeRows } from "./sinta-decree-rows";

/** Parse Sinta journal accreditation workbooks from ministry decrees
 * (SK Kementerian). Accepts .xlsx, .xls, and .csv. Column names are matched
 * loosely so the original decree export can be uploaded without editing.
 * Processes every sheet and every repeated header block in a sheet. A sheet
 * with no recognizable header (common in PDF-to-Excel decree attachments) is
 * read row by row instead; see sinta-decree-rows.ts.
 */
export type SintaRank = "S1" | "S2" | "S3" | "S4" | "S5" | "S6";

export interface SintaAccreditationRecord {
  id: string;
  journalName: string;
  issn: string | null;
  eissn: string | null;
  rank: SintaRank;
  decreeNumber: string | null;
  decreeYear: number | null;
  sourceUrl: string | null;
  warnings: string[];
  needsReview: boolean;
  raw: string;
}

export interface SintaParseResult {
  sheetName: string;
  headers: string[];
  detectedColumns: string[];
  totalDataRows: number;
  rows: SintaAccreditationRecord[];
  errors: string[];
  /** Duplicate rows inside the workbook that were not stored. */
  skipped: number;
  /** Rows rejected because required values were missing or invalid. */
  failed: number;
  /** Valid rows that need a reviewer to check incomplete or ambiguous fields. */
  reviewRows: number;
}

type Field =
  | "journalName"
  | "issn"
  | "eissn"
  | "rank"
  | "decreeNumber"
  | "decreeYear"
  | "sourceUrl";

const ALIASES: Record<Field, string[]> = {
  journalName: [
    "namajurnal",
    "journalname",
    "journaltitle",
    "journal",
    "namajurnalilmiah",
    "title",
    "judul",
    "juduljurnal",
    "namamajalah",
  ],
  issn: ["issn", "pissn", "printissn", "issnprint", "issncetak"],
  eissn: ["eissn", "onlineissn", "issnonline", "issnelektronik", "issne", "eissnonline"],
  rank: [
    "peringkat",
    "peringkatsinta",
    "peringkatakreditasi",
    "peringkatakreditasijurnal",
    "peringkatjurnal",
    "akreditasi",
    "akreditasijurnal",
    "statusakreditasi",
    "sinta",
    "rank",
    "ranking",
    "sintarank",
    "sintaranking",
    "nilai",
    "keterangan",
    "keterangansk",
    "ket",
    "kategori",
    "kategoriakreditasi",
    "status",
  ],
  decreeNumber: [
    "nomorsk",
    "nosk",
    "sk",
    "nomorkeputusan",
    "keputusan",
    "nomorskmenteri",
    "skkementerian",
    "decreednumber",
    "sknumber",
    "nomor",
  ],
  decreeYear: ["tahunsk", "tahun", "year", "tahunakreditasi", "tahunberlaku", "tahunpenetapan"],
  sourceUrl: ["url", "link", "sumber", "sourceurl", "tautan"],
};

function normHeader(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

interface HeaderMatch {
  map: Partial<Record<Field, number>>;
  score: number;
}

function fuzzyMatch(header: string): Field | null {
  const has = (...parts: string[]) => parts.every((part) => header.includes(part));
  const hasJournal = header.includes("jurnal") || header.includes("journal");
  if (
    hasJournal && (header.includes("nama") || header.includes("judul") || header.includes("title") || header.includes("name"))
  ) {
    return "journalName";
  }
  if (header === "jurnal" || header === "journal") return "journalName";
  if (header.includes("issn") || has("e", "issn")) {
    if (header.includes("eissn") || header.includes("online") || header.includes("elektronik")) return "eissn";
    if (header.includes("issn") && !header.includes("tahun")) return "issn";
  }
  if (header === "doi") return null;
  const mentionsYear = header.includes("tahun") || header.includes("year");
  if (
    !mentionsYear &&
    (header.includes("peringkat") ||
      header.includes("akreditasi") ||
      header.includes("sinta") ||
      header === "rank" ||
      header === "ranking" ||
      header.includes("keterangan") ||
      header === "ket" ||
      header === "status")
  ) {
    return "rank";
  }
  if (
    mentionsYear &&
    (header.includes("sk") ||
      header.includes("akreditasi") ||
      header.includes("penetapan") ||
      header.includes("berlaku") ||
      header.includes("dekret"))
  ) {
    return "decreeYear";
  }
  if (
    header === "sk" ||
    header === "nosk" ||
    (header.includes("nomor") && header.includes("sk")) ||
    header.includes("keputusan") ||
    header.includes("decree")
  ) {
    return "decreeNumber";
  }
  if (header.includes("url") || header.includes("link") || header.includes("tautan")) return "sourceUrl";
  return null;
}

function buildHeaderMap(row: unknown[]): HeaderMatch {
  const map: Partial<Record<Field, number>> = {};
  const cells = row.map(normHeader);
  let score = 0;
  for (const exact of [true, false]) {
    cells.forEach((header, index) => {
      if (!header) return;
      for (const [field, aliases] of Object.entries(ALIASES) as Array<[Field, string[]]>) {
        if (map[field] !== undefined) continue;
        const matched = exact ? aliases.includes(header) : fuzzyMatch(header) === field;
        if (matched) {
          map[field] = index;
          score += exact ? 3 : 1;
          break;
        }
      }
    });
  }
  return { map, score };
}

function mergeHeaderRows(upper: unknown[], lower: unknown[]): unknown[] {
  const length = Math.max(upper.length, lower.length);
  const merged: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    const a = cellText(upper[index]);
    const b = cellText(lower[index]);
    if (!a) merged.push(b);
    else if (!b || normHeader(a) === normHeader(b)) merged.push(a);
    else merged.push(`${a} ${b}`);
  }
  return merged;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function normalizeIssn(value: string): string {
  return value.replace(/[^0-9Xx]/g, "").toUpperCase();
}

/** A normalized ISSN has 8 characters; the last one is a digit or X. */
function isValidIssn(value: string): boolean {
  return /^\d{7}[\dX]$/.test(value);
}

function rowWarnings(input: {
  journalName: string;
  issn: string | null;
  eissn: string | null;
  decreeNumber: string | null;
  decreeYear: number | null;
  sourceUrl: string | null;
  rawDecreeYear: string;
  rawSourceUrl: string;
}): string[] {
  const warnings: string[] = [];
  if (!input.issn && !input.eissn) warnings.push("ISSN dan e-ISSN kosong");
  if (input.issn && !isValidIssn(input.issn)) warnings.push("Format ISSN tidak lazim");
  if (input.eissn && !isValidIssn(input.eissn)) warnings.push("Format e-ISSN tidak lazim");
  if (!input.decreeNumber) warnings.push("Nomor SK kosong");
  if (!input.rawDecreeYear) warnings.push("Tahun SK kosong");
  else if (input.decreeYear === null) warnings.push("Tahun SK tidak valid");
  else if (input.decreeYear < 2000 || input.decreeYear > new Date().getUTCFullYear() + 1) {
    warnings.push("Tahun SK di luar rentang wajar");
  }
  if (!input.rawSourceUrl) warnings.push("Sumber dokumen kosong");
  else if (!input.sourceUrl) warnings.push("URL sumber dokumen tidak valid");
  if (input.journalName.length < 3) warnings.push("Nama jurnal terlalu pendek");
  return warnings;
}

function rankDigit(char: string | undefined): string | null {
  if (!char) return null;
  if (char === "L" || char === "l" || char === "I") return "1";
  if (/^[1-6]$/.test(char)) return char;
  return null;
}

export function normalizeSintaRank(value: unknown): SintaRank | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 6) {
    return `S${value}` as SintaRank;
  }
  const text = cellText(value).toUpperCase();
  const standalone = rankDigit(text);
  if (standalone) return `S${standalone}` as SintaRank;
  const target = text.match(/(?:KE|MENJADI)\s+PERINGKAT\s*([1-6LI])\b/);
  const targetDigit = rankDigit(target?.[1]);
  if (targetDigit) return `S${targetDigit}` as SintaRank;
  const match =
    text.match(/\bS\s*([1-6LI])\b/) ?? text.match(/(?:SINTA|PERINGKAT|AKREDITASI)\D{0,6}([1-6LI])\b/);
  const digit = rankDigit(match?.[1]);
  if (digit) return `S${digit}` as SintaRank;
  return null;
}

function hashId(parts: Array<string | number | null>): string {
  return createHash("sha1").update(parts.map((part) => part ?? "").join("|")).digest("hex").slice(0, 24);
}

function readWorkbook(buffer: Buffer, filename: string): XLSX.WorkBook {
  if (/\.csv$/i.test(filename)) {
    const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
    return XLSX.read(text, { type: "string", raw: false });
  }
  return XLSX.read(buffer, { type: "buffer", cellDates: false });
}

interface HeaderInfo {
  span: number;
  map: Partial<Record<Field, number>>;
  headers: string[];
  score: number;
  complete: boolean;
}

const MAX_HEADER_SCAN_ROWS = 40;

function describeHeaders(row: unknown[]): string {
  const labels = row.map((cell) => cellText(cell)).filter(Boolean);
  if (labels.length === 0) return "(kosong)";
  return labels.slice(0, 10).join(", ") + (labels.length > 10 ? ", ..." : "");
}

/** Detect a complete header (journalName + rank) at row i, trying 1- or 2-row merge. */
function detectHeader(matrix: unknown[][], i: number): HeaderInfo | null {
  const variants: Array<{ cells: unknown[]; span: number }> = [{ cells: matrix[i] ?? [], span: 1 }];
  if (i + 1 < matrix.length) {
    // Only merge when the upper row already looks like a (partial) header,
    // so a data row followed by a header is not mistaken for one header.
    const upperScore = buildHeaderMap(matrix[i] ?? []).score;
    if (upperScore > 0) {
      variants.push({ cells: mergeHeaderRows(matrix[i] ?? [], matrix[i + 1] ?? []), span: 2 });
    }
  }
  let best: HeaderInfo | null = null;
  for (const variant of variants) {
    const { map, score } = buildHeaderMap(variant.cells);
    const hasJournal = map.journalName !== undefined;
    if (!hasJournal) continue;
    const complete = map.rank !== undefined;
    const effectiveScore = score + (complete ? 10 : 0);
    if (!complete) continue;
    const headers = variant.cells.map((cell, index) => {
      const text = cellText(cell);
      return text || `Kolom ${index + 1}`;
    });
    if (!best || effectiveScore > best.score) {
      best = { span: variant.span, map, headers, score: effectiveScore, complete };
    }
  }
  return best;
}

export function parseSintaWorkbook(buffer: Buffer, filename: string): SintaParseResult {
  const workbook = readWorkbook(buffer, filename);
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("Berkas tidak memiliki sheet.");
  }

  const allRows: SintaAccreditationRecord[] = [];
  const allErrors: string[] = [];
  let totalDataRows = 0;
  let skipped = 0;
  let failed = 0;
  let firstHeader: { sheetName: string; headers: string[]; detectedColumns: string[] } | null = null;
  let firstNonEmpty: { sheetName: string; row: unknown[] } | null = null;

  const seenIds = new Set<string>();
  let decreeSection: SintaRank | null = null;

  for (const candidateSheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[candidateSheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      raw: false,
      blankrows: false,
    });
    if (matrix.length === 0) continue;
    if (!firstNonEmpty) {
      const firstRow = matrix.find((row) => row.some((cell) => cellText(cell) !== ""));
      if (firstRow) firstNonEmpty = { sheetName: candidateSheetName, row: firstRow };
    }

    // Find all header blocks in this sheet.
    let sheetHasHeader = false;
    let i = 0;
    while (i < matrix.length) {
      const header = detectHeader(matrix, i);
      if (!header) {
        i += 1;
        continue;
      }
      sheetHasHeader = true;
      const { span, map: headerMap } = header;
      const dataStartIndex = i + span;
      // Determine end of this data block: next header row or end of sheet.
      let end = dataStartIndex;
      while (end < matrix.length) {
        if (detectHeader(matrix, end)) break;
        end += 1;
      }

      if (!firstHeader) {
        firstHeader = {
          sheetName: candidateSheetName,
          headers: header.headers,
          detectedColumns: Object.keys(headerMap),
        };
      }

      const valueAt = (row: unknown[], field: Field): unknown => {
        const index = headerMap[field];
        return index === undefined ? "" : row[index];
      };

      for (let r = dataStartIndex; r < end; r += 1) {
        const row = matrix[r] ?? [];
        if (row.every((cell) => cellText(cell) === "")) continue;
        totalDataRows += 1;
        if (allRows.length >= 20000) {
          failed += 1;
          if (allErrors.length < 50) allErrors.push(`Baris ${r + 1}: melewati batas 20000 baris.`);
          continue;
        }
        const journalName = cellText(valueAt(row, "journalName"));
        const rank = normalizeSintaRank(valueAt(row, "rank"));
        if (!journalName) {
          failed += 1;
          if (allErrors.length < 50) allErrors.push(`Baris ${r + 1}: nama jurnal kosong.`);
          continue;
        }
        if (!rank) {
          failed += 1;
          if (allErrors.length < 50) {
            allErrors.push(`Baris ${r + 1}: peringkat Sinta tidak dikenali (${cellText(valueAt(row, "rank")) || "kosong"}).`);
          }
          continue;
        }
        const issnRaw = normalizeIssn(cellText(valueAt(row, "issn")));
        const eissnRaw = normalizeIssn(cellText(valueAt(row, "eissn")));
        const decreeNumber = cellText(valueAt(row, "decreeNumber")) || null;
        const yearRaw = cellText(valueAt(row, "decreeYear"));
        const yearMatch = yearRaw.match(/(?:19|20)\d{2}/);
        const decreeYear = yearMatch ? Number.parseInt(yearMatch[0], 10) : null;
        const sourceUrlRaw = cellText(valueAt(row, "sourceUrl"));
        const sourceUrl = /^https?:\/\//i.test(sourceUrlRaw) ? sourceUrlRaw : null;
        const id = `sinta-acc-${hashId([
          journalName.toLowerCase(),
          eissnRaw || issnRaw,
          decreeYear,
          decreeNumber?.toLowerCase() ?? null,
        ])}`;
        if (seenIds.has(id)) {
          // duplicate across sheets/blocks; count as skipped
          skipped += 1;
          continue;
        }
        seenIds.add(id);
        const warnings = rowWarnings({
          journalName,
          issn: issnRaw || null,
          eissn: eissnRaw || null,
          decreeNumber,
          decreeYear,
          sourceUrl,
          rawDecreeYear: yearRaw,
          rawSourceUrl: sourceUrlRaw,
        });
        const record: SintaAccreditationRecord = {
          id,
          journalName,
          issn: issnRaw || null,
          eissn: eissnRaw || null,
          rank,
          decreeNumber,
          decreeYear,
          sourceUrl,
          warnings,
          needsReview: warnings.length > 0,
          raw: JSON.stringify({
            row: r + 1,
            sheet: candidateSheetName,
            journalName,
            issn: issnRaw || null,
            eissn: eissnRaw || null,
            rank,
            decreeNumber,
            decreeYear,
            sourceUrl,
            warnings,
          }),
        };
        allRows.push(record);
      }

      i = end;
    }

    if (!sheetHasHeader) {
      const decree = readDecreeRows(matrix, decreeSection);
      decreeSection = decree.section;
      failed += decree.failed;
      for (const message of decree.errors) {
        if (allErrors.length < 50) allErrors.push(`${candidateSheetName}: ${message}`);
      }
      for (const item of decree.rows) {
        totalDataRows += 1;
        if (allRows.length >= 20000) {
          failed += 1;
          continue;
        }
        const id = `sinta-acc-${hashId([item.journalName.toLowerCase(), item.issn, null, null])}`;
        if (seenIds.has(id)) {
          skipped += 1;
          continue;
        }
        seenIds.add(id);
        const warnings = rowWarnings({
          journalName: item.journalName,
          issn: null,
          eissn: item.issn,
          decreeNumber: null,
          decreeYear: null,
          sourceUrl: null,
          rawDecreeYear: "",
          rawSourceUrl: "",
        });
        allRows.push({
          id,
          journalName: item.journalName,
          issn: null,
          eissn: item.issn,
          rank: item.rank,
          decreeNumber: null,
          decreeYear: null,
          sourceUrl: null,
          warnings,
          needsReview: warnings.length > 0,
          raw: JSON.stringify({
            row: item.row,
            sheet: candidateSheetName,
            layout: "lampiran-sk",
            journalName: item.journalName,
            issn: null,
            eissn: item.issn,
            rank: item.rank,
            decreeNumber: null,
            decreeYear: null,
            sourceUrl: null,
            warnings,
          }),
        });
      }
    }
  }

  if (allRows.length === 0) {
    const detail = firstHeader
      ? ` Header yang terbaca: ${firstHeader.headers.slice(0, 12).join(", ")}.`
      : firstNonEmpty
        ? ` Contoh isi baris pertama: ${describeHeaders(firstNonEmpty.row)}.`
        : "";
    throw new Error(`Kolom wajib tidak ditemukan. Pastikan ada header nama jurnal dan peringkat Sinta.${detail}`);
  }

  // Flag conflicting rows for the same journal and identifier. Never merge or
  // discard them automatically: a reviewer decides which decree is correct.
  const groups = new Map<string, SintaAccreditationRecord[]>();
  for (const record of allRows) {
    const key = `${record.journalName.toLowerCase()}|${record.eissn || record.issn || ""}`;
    const list = groups.get(key) ?? [];
    list.push(record);
    groups.set(key, list);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const signatures = new Set(
      group.map((record) => `${record.rank}|${record.decreeNumber ?? ""}|${record.decreeYear ?? ""}`),
    );
    if (signatures.size < 2) continue;
    for (const record of group) {
      const message = "Ada baris lain dengan jurnal dan identitas sama tetapi peringkat/SK berbeda";
      if (!record.warnings.includes(message)) record.warnings.push(message);
      record.needsReview = true;
      try {
        const raw = JSON.parse(record.raw) as Record<string, unknown>;
        raw.warnings = record.warnings;
        record.raw = JSON.stringify(raw);
      } catch {
        // Keep the original raw JSON when it cannot be parsed.
      }
    }
  }

  return {
    sheetName: firstHeader?.sheetName ?? workbook.SheetNames[0],
    headers: firstHeader?.headers ?? [],
    detectedColumns: firstHeader?.detectedColumns ?? [],
    totalDataRows,
    rows: allRows,
    errors: allErrors,
    skipped,
    failed,
    reviewRows: allRows.filter((record) => record.needsReview).length,
  };
}
