/** One publication-year policy shared by snapshots, SQL, APIs and ingestion.
 * Five calendar publication years INCLUDING the current UTC year:
 * in 2026 -> 2022–2026; in 2027 -> 2023–2027. This is deliberately not
 * `currentYear - 5 .. currentYear`, which would include six years.
 * Unknown and future publication years fail closed; deposit/fetch dates
 * must never be substituted for a missing publication year.
 */
export const REFERENCE_YEAR_COUNT = 5;

export function getReferenceWindow(now: Date = new Date()) {
  const toYear = now.getUTCFullYear();
  const fromYear = toYear - REFERENCE_YEAR_COUNT + 1;
  return {
    yearCount: REFERENCE_YEAR_COUNT,
    includesCurrentYear: true,
    fromYear,
    toYear,
    fromDate: `${fromYear}-01-01`,
    untilDate: `${toYear}-12-31`,
    label: `${fromYear}–${toYear}`,
    years: Array.from({ length: REFERENCE_YEAR_COUNT }, (_, index) => toYear - index),
  };
}

export function publicationYear(value: unknown): number | null {
  if (typeof value === "number") return Number.isInteger(value) && value >= 1000 && value <= 9999 ? value : null;
  if (typeof value === "string" && /^\d{4}$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function isRecentPublication(year: unknown, now: Date = new Date()): boolean {
  const parsed = publicationYear(year);
  if (parsed === null) return false;
  const { fromYear, toYear } = getReferenceWindow(now);
  return parsed >= fromYear && parsed <= toYear;
}

export function onlyRecentReferences<T extends { year: unknown }>(records: readonly T[], now: Date = new Date()): T[] {
  return records.filter(record => isRecentPublication(record.year, now));
}

/** Identifier validation prevents dynamic SQL identifiers from user input.
 * The interpolated boundaries are integers produced internally, never URL values.
 * Use in WHERE before COUNT / GROUP BY / LIMIT, not as post-pagination filtering.
 */
export function referenceYearSql(column = "w.year", now: Date = new Date()): string {
  if (!/^[a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)?$/i.test(column)) throw new Error("Invalid publication-year SQL column.");
  const { fromYear, toYear } = getReferenceWindow(now);
  return `${column} BETWEEN ${fromYear} AND ${toYear}`;
}

export function openAlexYearFilter(selectedYears: readonly string[] = [], now: Date = new Date()): string {
  const { fromYear, toYear } = getReferenceWindow(now);
  const selected = [...new Set(selectedYears.filter(year => isRecentPublication(year, now)))];
  return `publication_year:${selected.length ? selected.join("|") : `${fromYear}-${toYear}`}`;
}

export function crossrefYearFilter(now: Date = new Date()): string {
  const { fromDate, untilDate } = getReferenceWindow(now);
  return `from-pub-date:${fromDate},until-pub-date:${untilDate}`;
}

export function doajYearQuery(query: string, selectedYears: readonly string[] = [], now: Date = new Date()): string {
  const { fromYear, toYear } = getReferenceWindow(now);
  const selected = [...new Set(selectedYears.filter(year => isRecentPublication(year, now)))];
  const range = selected.length
    ? `(${selected.map(year => `bibjson.year:${year}`).join(" OR ")})`
    : `bibjson.year:[${fromYear} TO ${toYear}]`;
  return `(${query.trim() || "*"}) AND ${range}`;
}
