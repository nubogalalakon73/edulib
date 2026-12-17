import { createHash } from "node:crypto";
import * as XLSX from "xlsx";

/**
 * Parse Sinta journal accreditation workbooks from ministry decrees
 * (SK Kementerian). Accepts .xlsx, .xls, and .csv. Column names are matched
 * loosely so the original decree export can be uploaded without editing.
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
  raw: string;
}

export interface SintaParseResult {
  sheetName: string;
  headers: string[];
  detectedColumns: string[];
  totalDataRows: number;
  rows: SintaAccreditationRecord[];
  errors: string[];
  skipped: number;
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
  // Pass 1: exact aliases. Pass 2: loose matching for remaining headers.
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

/** Merge two rows so split header cells such as "Nama" / "Jurnal" still match. */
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

/** OCR from PDF conversion often reads digit 1 as L, l, or I. */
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

interface SheetCandidate {
  sheetName: string;
  matrix: unknown[][];
  headerRowIndex: number;
  headerSpan: number;
  headers: string[];
  headerMap: Partial<Record<Field, number>>;
  score: number;
  complete: boolean;
}

const MAX_HEADER_SCAN_ROWS = 40;

function describeHeaders(row: unknown[]): string {
  const labels = row.map((cell) => cellText(cell)).filter(Boolean);
  if (labels.length === 0) return "(kosong)";
  return labels.slice(0, 10).join(", ") + (labels.length > 10 ? ", ..." : "");
}

export function parseSintaWorkbook(buffer: Buffer, filename: string): SintaParseResult {
  const workbook = readWorkbook(buffer, filename);
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("Berkas tidak memiliki sheet.");
  }

  let best: SheetCandidate | null = null;
  let bestPartial: SheetCandidate | null = null;
  let firstNonEmpty: { sheetName: string; row: unknown[] } | null = null;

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
    const scanLimit = Math.min(matrix.length, MAX_HEADER_SCAN_ROWS);
    for (let i = 0; i < scanLimit; i += 1) {
      const rowVariants: Array<{ cells: unknown[]; span: number }> = [
        { cells: matrix[i] ?? [], span: 1 },
      ];
      if (i + 1 < matrix.length) {
        rowVariants.push({ cells: mergeHeaderRows(matrix[i] ?? [], matrix[i + 1] ?? []), span: 2 });
      }
      for (const variant of rowVariants) {
        const { map, score } = buildHeaderMap(variant.cells);
        const hasJournal = map.journalName !== undefined;
        if (!hasJournal) continue;
        const complete = map.rank !== undefined;
        const effectiveScore = score + (complete ? 10 : 0);
        const headers = variant.cells.map((cell, index) => {
          const text = cellText(cell);
          return text || `Kolom ${index + 1}`;
        });
        const candidate: SheetCandidate = {
          sheetName: candidateSheetName,
          matrix,
          headerRowIndex: i,
          headerSpan: variant.span,
          headers,
          headerMap: map,
          score: effectiveScore,
          complete,
        };
        if (complete && (!best || effectiveScore > best.score)) best = candidate;
        if (!bestPartial || score > bestPartial.score) bestPartial = candidate;
      }
    }
  }

  if (!best) {
    const detail = bestPartial
      ? ` Header yang terbaca: ${bestPartial.headers.slice(0, 12).join(", ")}.`
      : firstNonEmpty
        ? ` Contoh isi baris pertama: ${describeHeaders(firstNonEmpty.row)}.`
        : "";
    throw new Error(
      `Kolom wajib tidak ditemukan. Pastikan ada header nama jurnal dan peringkat Sinta.${detail}`,
    );
  }

  const { sheetName, matrix, headerRowIndex, headerSpan, headers, headerMap } = best;
  const dataStartIndex = headerRowIndex + headerSpan;
  const detectedColumns = Object.keys(headerMap);
  const valueAt = (row: unknown[], field: Field): unknown => {
    const index = headerMap[field];
    return index === undefined ? "" : row[index];
  };

  const rows: SintaAccreditationRecord[] = [];
  const errors: string[] = [];
  let skipped = 0;
  let totalDataRows = 0;
  const MAX_ROWS = 20_000;

  for (let i = dataStartIndex; i < matrix.length; i += 1) {
    const row = matrix[i] ?? [];
    if (row.every((cell) => cellText(cell) === "")) continue;
    totalDataRows += 1;
    if (rows.length >= MAX_ROWS) {
      errors.push(`Baris ${i + 1}: melewati batas ${MAX_ROWS} baris.`);
      skipped += 1;
      continue;
    }
    const journalName = cellText(valueAt(row, "journalName"));
    const rank = normalizeSintaRank(valueAt(row, "rank"));
    if (!journalName) {
      skipped += 1;
      if (errors.length < 50) errors.push(`Baris ${i + 1}: nama jurnal kosong.`);
      continue;
    }
    if (!rank) {
      skipped += 1;
      if (errors.length < 50) {
        errors.push(`Baris ${i + 1}: peringkat Sinta tidak dikenali (${cellText(valueAt(row, "rank")) || "kosong"}).`);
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
    const record: SintaAccreditationRecord = {
      id,
      journalName,
      issn: issnRaw || null,
      eissn: eissnRaw || null,
      rank,
      decreeNumber,
      decreeYear,
      sourceUrl,
      raw: JSON.stringify({
        row: i + 1,
        journalName,
        issn: issnRaw || null,
        eissn: eissnRaw || null,
        rank,
        decreeNumber,
        decreeYear,
        sourceUrl,
      }),
    };
    rows.push(record);
  }

  return { sheetName, headers, detectedColumns, totalDataRows, rows, errors, skipped };
}
