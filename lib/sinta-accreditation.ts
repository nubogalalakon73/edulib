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
    "journal",
    "nama",
    "namajurnalilmiah",
    "title",
    "judul",
    "juduljurnal",
  ],
  issn: ["issn", "pissn", "printissn", "issnprint", "issncetak"],
  eissn: ["eissn", "onlineissn", "issnonline", "issnelektronik", "issne", "eissnonline"],
  rank: [
    "peringkat",
    "peringkatsinta",
    "peringkatakreditasi",
    "akreditasi",
    "sinta",
    "rank",
    "sintarank",
    "nilai",
    "peringkatakreditasijurnal",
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

function buildHeaderMap(row: unknown[]): Partial<Record<Field, number>> {
  const map: Partial<Record<Field, number>> = {};
  row.forEach((cell, index) => {
    const header = normHeader(cell);
    if (!header) return;
    for (const [field, aliases] of Object.entries(ALIASES) as Array<[Field, string[]]>) {
      if (map[field] !== undefined) continue;
      if (aliases.includes(header)) {
        map[field] = index;
        break;
      }
    }
  });
  return map;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function normalizeIssn(value: string): string {
  return value.replace(/[^0-9Xx]/g, "").toUpperCase();
}

export function normalizeSintaRank(value: unknown): SintaRank | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 6) {
    return `S${value}` as SintaRank;
  }
  const text = cellText(value).toUpperCase();
  if (/^[1-6]$/.test(text)) return `S${text}` as SintaRank;
  const match = text.match(/\bS\s*([1-6])\b/) ?? text.match(/(?:SINTA|PERINGKAT|AKREDITASI)\D{0,4}([1-6])\b/);
  if (match) return `S${match[1]}` as SintaRank;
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

export function parseSintaWorkbook(buffer: Buffer, filename: string): SintaParseResult {
  const workbook = readWorkbook(buffer, filename);
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("Berkas tidak memiliki sheet.");
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
    blankrows: false,
  });
  if (matrix.length === 0) throw new Error("Berkas kosong.");

  let headerRowIndex = -1;
  let headerMap: Partial<Record<Field, number>> = {};
  let bestScore = 0;
  const scanLimit = Math.min(matrix.length, 15);
  for (let i = 0; i < scanLimit; i += 1) {
    const map = buildHeaderMap(matrix[i] ?? []);
    const hasJournal = map.journalName !== undefined;
    const score = Object.keys(map).length + (hasJournal ? 1 : 0);
    if (hasJournal && score > bestScore) {
      bestScore = score;
      headerRowIndex = i;
      headerMap = map;
    }
  }
  if (headerRowIndex < 0 || headerMap.journalName === undefined || headerMap.rank === undefined) {
    throw new Error(
      "Kolom wajib tidak ditemukan. Pastikan ada header nama jurnal dan peringkat Sinta.",
    );
  }

  const headers = (matrix[headerRowIndex] ?? []).map((cell, index) => {
    const text = cellText(cell);
    return text || `Kolom ${index + 1}`;
  });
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

  for (let i = headerRowIndex + 1; i < matrix.length; i += 1) {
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
