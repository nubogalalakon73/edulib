import { isRecentPublication, openAlexYearFilter } from "@/lib/reference-policy";

/**
 * Campus theses (skripsi, tesis, disertasi) from Indonesian institutional
 * repositories, read live from OpenAlex (metadata licensed CC0).
 *
 * EDULIB shows metadata only and links every record back to the campus
 * repository. Full texts are never copied. Degree level is shown only when a
 * record states it explicitly (file name or title); otherwise it stays unknown.
 */

export const THESES_PER_PAGE = 20;
/** OpenAlex basic paging stops at 10,000 results. */
export const THESES_MAX_PAGE = Math.floor(10_000 / THESES_PER_PAGE);
export const THESES_FACET_LIMIT = 20;
export const ABSTRACT_SNIPPET_CHARS = 320;
export const ABSTRACT_DETAIL_CHARS = 900;

export type ThesisDegree = "skripsi" | "tesis" | "disertasi";

export interface ThesisRecord {
  /** OpenAlex work id, e.g. W4400000000. Used in /skripsi/[id]. */
  id: string;
  title: string;
  year: number;
  publicationDate: string | null;
  authors: string[];
  campus: string | null;
  /** OpenAlex institution id of the campus, e.g. I4210105059. */
  campusId: string | null;
  repositoryName: string | null;
  /** OpenAlex source id of the campus repository, e.g. S4306400562. */
  repositoryId: string | null;
  /** Record page in the campus repository (derived from a file URL when possible). */
  recordUrl: string | null;
  /** Direct file link as published by the campus repository, if any. */
  fileUrl: string | null;
  /** True only when the link points at a campus site; otherwise the page says "original source". */
  linkIsCampus: boolean;
  abstract: string;
  degree: ThesisDegree | null;
  /** Where the degree label came from; null when unknown. */
  degreeSource: "repository-type" | "file-name" | "title" | "abstract" | null;
  /** OpenAlex's automatic subject classification (subfield), shown as an estimate of the major. */
  subfield: { id: string; label: string } | null;
}

export interface ThesisSearchParams {
  q?: string;
  years?: string[];
  /** Legacy campus filter by repository source (S...). */
  repository?: string;
  /** Campus filter by OpenAlex institution (I...). */
  campus?: string;
  /** Major filter by OpenAlex subfield id (digits). */
  subfield?: string;
  /** Degree pages (/tesis, /disertasi) narrow the search to records that mention the degree. */
  degree?: ThesisDegree;
  page?: number;
}

export interface ThesisFacet {
  id: string;
  label: string;
  count: number;
}

export interface ThesisSearchResult {
  items: ThesisRecord[];
  total: number;
  page: number;
  totalPages: number;
  q: string;
  years: string[];
  repository: string | null;
  campus: string | null;
  subfield: string | null;
  degree: ThesisDegree | null;
  campuses: ThesisFacet[];
  subfields: ThesisFacet[];
  yearCounts: ThesisFacet[];
  /** False when OpenAlex could not be reached; the page then says so instead of showing zero. */
  available: boolean;
}

const OPENALEX_ID = /^W\d{4,12}$/;
const SOURCE_ID = /^S\d{4,12}$/;
const INSTITUTION_ID = /^I\d{4,12}$/;
const SUBFIELD_ID = /^\d{4}$/;

/**
 * Indonesian theses number about 140,000 in the window. A total far above that
 * means OpenAlex ignored a filter, so the result is treated as unavailable
 * rather than shown as theses.
 */
export const THESES_SANITY_MAX_TOTAL = 3_000_000;

export function isThesisId(value: string): boolean {
  return OPENALEX_ID.test(value);
}

export function isRepositoryId(value: string | undefined | null): value is string {
  return Boolean(value && SOURCE_ID.test(value));
}

export function isInstitutionId(value: string | undefined | null): value is string {
  return Boolean(value && INSTITUTION_ID.test(value));
}

export function isSubfieldId(value: string | undefined | null): value is string {
  return Boolean(value && SUBFIELD_ID.test(value));
}

function shortId(value: string | undefined | null): string | null {
  if (!value) return null;
  const id = value.replace(/^https?:\/\/openalex\.org\//i, "");
  return id || null;
}

/** OpenAlex filter shared by search, facets and the detail-page guard. */
export function thesisFilter(
  params: { years?: readonly string[]; repository?: string | null; campus?: string | null; subfield?: string | null } = {},
  now: Date = new Date(),
): string {
  const parts = [
    "type:dissertation",
    "authorships.institutions.country_code:ID",
    openAlexYearFilter(params.years ?? [], now),
  ];
  if (isRepositoryId(params.repository)) parts.push(`primary_location.source.id:${params.repository}`);
  if (isInstitutionId(params.campus)) parts.push(`authorships.institutions.id:${params.campus}`);
  if (isSubfieldId(params.subfield)) parts.push(`primary_topic.subfield.id:${params.subfield}`);
  return parts.join(",");
}

/**
 * Search text sent to OpenAlex. On a degree page the degree word is required
 * (OpenAlex matches it in the title, abstract, repository type or file text),
 * and the visitor's words are lower-cased and stripped of boolean syntax so
 * they cannot change the query's logic.
 */
export function thesisSearchText(q: string, degree?: ThesisDegree | null): string {
  const clean = normalizeQuery(q);
  if (!degree) return clean;
  const words = clean.replace(/["()]/g, " ").toLowerCase().replace(/\s+/g, " ").trim();
  return words ? `${degree} AND (${words})` : degree;
}

export const THESIS_SELECT = [
  "id",
  "display_name",
  "publication_year",
  "publication_date",
  "type",
  "authorships",
  "primary_location",
  "abstract_inverted_index",
  "primary_topic",
].join(",");

export function normalizeQuery(value: string | undefined | null): string {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
}

export function clampPage(value: unknown): number {
  const page = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isInteger(page) || page < 1) return 1;
  return Math.min(page, THESES_MAX_PAGE);
}

export function normalizeYears(value: string | string[] | undefined, now: Date = new Date()): string[] {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return [...new Set(list.filter((year) => isRecentPublication(year, now)))].sort().reverse();
}

/** Path for one OpenAlex list request. Only validated values reach the URL. */
export function thesisSearchPath(params: ThesisSearchParams, now: Date = new Date()): string {
  const q = normalizeQuery(params.q);
  const search = thesisSearchText(q, params.degree);
  const usp = new URLSearchParams();
  usp.set("filter", thesisFilter(params, now));
  if (search) usp.set("search", search);
  // Degree pages keep OpenAlex relevance, which ranks records naming the degree in the title or abstract first.
  if (!q && !params.degree) usp.set("sort", "publication_date:desc");
  usp.set("per-page", String(THESES_PER_PAGE));
  usp.set("page", String(clampPage(params.page ?? 1)));
  usp.set("select", THESIS_SELECT);
  return `/works?${usp.toString()}`;
}

export type ThesisFacetKind = "campus" | "subfield" | "year";

const FACET_GROUP_BY: Record<ThesisFacetKind, string> = {
  campus: "authorships.institutions.id",
  subfield: "primary_topic.subfield.id",
  year: "publication_year",
};

export function thesisFacetPath(kind: ThesisFacetKind, params: ThesisSearchParams, now: Date = new Date()): string {
  const search = thesisSearchText(normalizeQuery(params.q), params.degree);
  const usp = new URLSearchParams();
  // Each facet ignores its own dimension so a visitor can switch within it.
  usp.set(
    "filter",
    thesisFilter(
      {
        years: kind === "year" ? [] : params.years,
        repository: params.repository,
        campus: kind === "campus" ? null : params.campus,
        subfield: kind === "subfield" ? null : params.subfield,
      },
      now,
    ),
  );
  if (search) usp.set("search", search);
  usp.set("group_by", FACET_GROUP_BY[kind]);
  return `/works?${usp.toString()}`;
}

function reconstructAbstract(inverted: Record<string, number[]> | null | undefined): string {
  if (!inverted) return "";
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(inverted)) {
    for (const pos of positions) words.push({ pos, word });
  }
  words.sort((a, b) => a.pos - b.pos);
  return words.map((w) => w.word).join(" ").replace(/\s+/g, " ").trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

function isFileUrl(url: URL): boolean {
  return /\.(pdf|docx?|rtf|zip)$/i.test(url.pathname);
}

/**
 * Turns a repository file link into the record page it belongs to, for the two
 * URL shapes whose structure is fixed by the software (EPrints and DSpace).
 * Anything else is returned unchanged; nothing is guessed.
 */
export function recordUrlFromFileUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const path = url.pathname;
  // EPrints: /12345/1/file.pdf or /id/eprint/12345/1/file.pdf
  const eprints = path.match(/^(\/(?:id\/eprint\/)?\d+)\/\d+\/[^/]+$/);
  if (eprints && isFileUrl(url)) return `${url.origin}${eprints[1]}/`;
  // DSpace: /bitstream/handle/123/456/file.pdf
  const dspace = path.match(/^(.*?)\/bitstream\/handle\/(\d+\/\d+)\/[^/]+$/);
  if (dspace && isFileUrl(url)) return `${url.origin}${dspace[1]}/handle/${dspace[2]}`;
  return url.toString();
}

/** General-purpose hosts that are never a campus repository. */
const NON_CAMPUS_HOSTS = /(^|\.)(doi\.org|zenodo\.org|figshare\.com|osf\.io|researchgate\.net|academia\.edu|archive\.org)$/i;
const NON_CAMPUS_SOURCE = /\b(zenodo|figshare|osf|researchgate|internet archive)\b/i;

/**
 * A link is called a campus repository link only when its host is an academic
 * domain (.ac.id or .edu) and not a general archive. Anything else is labelled
 * as the original source, which is true either way.
 */
export function isCampusLink(url: string | null | undefined): boolean {
  if (!url) return false;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (NON_CAMPUS_HOSTS.test(host)) return false;
  return /\.ac\.id$/.test(host) || /\.edu(\.[a-z]{2})?$/.test(host);
}

export function isCampusSourceName(name: string | null | undefined): boolean {
  return !name || !NON_CAMPUS_SOURCE.test(name);
}

const DEGREE_PATTERNS: ReadonlyArray<{ degree: ThesisDegree; pattern: RegExp }> = [
  { degree: "disertasi", pattern: /(^|[^a-z])disertasi([^a-z]|$)/i },
  { degree: "tesis", pattern: /(^|[^a-z])tesis([^a-z]|$)/i },
  { degree: "skripsi", pattern: /(^|[^a-z])skripsi([^a-z]|$)/i },
];

/** Document types that campus repositories send with a record, mapped to a degree. */
export function degreeFromRawType(rawType: string | null | undefined): ThesisDegree | null {
  const value = (rawType ?? "").trim().toLowerCase();
  if (!value) return null;
  if (/^(skripsi|undergraduate thesis|bachelorthesis|info:eu-repo\/semantics\/bachelorthesis)$/.test(value)) return "skripsi";
  if (/^(tesis|masterthesis|info:eu-repo\/semantics\/masterthesis|master'?s thesis)$/.test(value)) return "tesis";
  if (/^(dissertation|disertasi|doctoral thesis|doctoralthesis|info:eu-repo\/semantics\/doctoralthesis)$/.test(value)) return "disertasi";
  return null;
}

/** Degree only from an explicit statement; "unknown" is the honest default. */
export function detectDegree(
  fileUrl: string | null,
  title: string,
  rawType?: string | null,
  abstract?: string | null,
): { degree: ThesisDegree | null; source: ThesisRecord["degreeSource"] } {
  const fromType = degreeFromRawType(rawType);
  if (fromType) return { degree: fromType, source: "repository-type" };
  if (fileUrl) {
    let fileName = "";
    try {
      fileName = decodeURIComponent(new URL(fileUrl).pathname.split("/").pop() ?? "");
    } catch {
      fileName = "";
    }
    const match = DEGREE_PATTERNS.find(({ pattern }) => pattern.test(fileName));
    if (match) return { degree: match.degree, source: "file-name" };
  }
  const titleMatch = DEGREE_PATTERNS.find(({ pattern }) => pattern.test(title));
  if (titleMatch) return { degree: titleMatch.degree, source: "title" };
  // Indonesian abstracts usually name the work in their opening ("Skripsi ini ...", "Tesis yang berjudul ...").
  const opening = (abstract ?? "").slice(0, 400);
  const abstractMatches = DEGREE_PATTERNS.filter(({ pattern }) => pattern.test(opening));
  if (abstractMatches.length === 1) return { degree: abstractMatches[0].degree, source: "abstract" };
  return { degree: null, source: null };
}

export interface OpenAlexThesisWork {
  id?: string;
  display_name?: string | null;
  title?: string | null;
  publication_year?: number | null;
  publication_date?: string | null;
  type?: string | null;
  abstract_inverted_index?: Record<string, number[]> | null;
  primary_topic?: { subfield?: { id?: string | null; display_name?: string | null } | null } | null;
  primary_location?: {
    raw_type?: string | null;
    landing_page_url?: string | null;
    pdf_url?: string | null;
    source?: { id?: string | null; display_name?: string | null; host_organization_name?: string | null } | null;
  } | null;
  authorships?: Array<{
    author?: { display_name?: string | null } | null;
    raw_author_name?: string | null;
    institutions?: Array<{ id?: string | null; display_name?: string | null; country_code?: string | null }> | null;
  }> | null;
}

/** Repository display names often end with "(Campus)"; strip it for the label. */
function cleanRepositoryName(name: string | null | undefined): string | null {
  if (!name) return null;
  return name.trim() || null;
}

function cleanAuthor(name: string): string {
  // Some EPrints exports append the student number: "Sinulingga,Risna Br, 215060018".
  return name.replace(/,\s*\d{6,}\s*$/, "").replace(/\s+/g, " ").trim();
}

export function mapThesis(work: OpenAlexThesisWork, now: Date = new Date()): ThesisRecord | null {
  const id = shortId(work.id);
  const year = work.publication_year ?? null;
  const title = (work.display_name ?? work.title ?? "").replace(/\s+/g, " ").trim();
  if (!id || !isThesisId(id) || !title) return null;
  if (work.type && work.type !== "dissertation") return null;
  if (!isRecentPublication(year, now)) return null;

  const location = work.primary_location ?? null;
  const landing = location?.landing_page_url ?? null;
  const pdf = location?.pdf_url ?? null;
  let fileUrl: string | null = null;
  for (const candidate of [pdf, landing]) {
    if (!candidate) continue;
    try {
      if (isFileUrl(new URL(candidate))) {
        fileUrl = candidate;
        break;
      }
    } catch {
      // ignore malformed links
    }
  }
  const recordUrl = recordUrlFromFileUrl(landing ?? pdf);

  const authors = [
    ...new Set(
      (work.authorships ?? [])
        .map((a) => cleanAuthor(a.author?.display_name ?? a.raw_author_name ?? ""))
        .filter(Boolean),
    ),
  ];
  const campusInstitution = (work.authorships ?? [])
    .flatMap((a) => a.institutions ?? [])
    .find((i) => i.display_name && (!i.country_code || i.country_code === "ID"));
  const campus = campusInstitution?.display_name ?? location?.source?.host_organization_name ?? null;
  const campusId = shortId(campusInstitution?.id ?? null);
  const abstract = reconstructAbstract(work.abstract_inverted_index);
  const { degree, source } = detectDegree(fileUrl, title, location?.raw_type, abstract);
  const subfieldId = (work.primary_topic?.subfield?.id ?? "").replace(/^https?:\/\/openalex\.org\/subfields\//i, "");
  const subfieldName = work.primary_topic?.subfield?.display_name ?? "";

  return {
    id,
    title,
    year: year as number,
    publicationDate: work.publication_date ?? null,
    authors,
    campus,
    campusId: isInstitutionId(campusId) ? campusId : null,
    repositoryName: cleanRepositoryName(location?.source?.display_name),
    repositoryId: shortId(location?.source?.id ?? null),
    recordUrl,
    fileUrl,
    linkIsCampus: isCampusLink(recordUrl) && isCampusSourceName(location?.source?.display_name),
    abstract,
    degree,
    degreeSource: source,
    subfield: isSubfieldId(subfieldId) && subfieldName ? { id: subfieldId, label: subfieldName } : null,
  };
}

export function parseGroups(data: unknown, kind: ThesisFacetKind): ThesisFacet[] {
  const groups = (data as { group_by?: Array<{ key?: string; key_display_name?: string; count?: number }> })?.group_by ?? [];
  const items: ThesisFacet[] = [];
  for (const group of groups) {
    if (typeof group.count !== "number" || !group.key) continue;
    const id =
      kind === "campus"
        ? shortId(group.key)
        : kind === "subfield"
          ? group.key.replace(/^https?:\/\/openalex\.org\/subfields\//i, "")
          : group.key;
    if (!id) continue;
    if (kind === "campus" && !isInstitutionId(id)) continue;
    if (kind === "subfield" && !isSubfieldId(id)) continue;
    if (kind === "year" && !isRecentPublication(id)) continue;
    items.push({ id, label: group.key_display_name || id, count: group.count });
  }
  if (kind === "year") return items.sort((a, b) => b.id.localeCompare(a.id));
  return items.sort((a, b) => b.count - a.count).slice(0, THESES_FACET_LIMIT);
}

/** schema.org Thesis for the detail page. Only fields EDULIB can show are included. */
export function thesisJsonLd(record: ThesisRecord, pageUrl: string): Record<string, unknown> {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Thesis",
    name: record.title,
    url: pageUrl,
    datePublished: record.publicationDate ?? String(record.year),
    author: record.authors.map((name) => ({ "@type": "Person", name })),
  };
  if (record.campus) data.sourceOrganization = { "@type": "CollegeOrUniversity", name: record.campus };
  if (record.recordUrl) data.sameAs = record.recordUrl;
  if (record.degree) data.inSupportOf = record.degree;
  if (record.abstract) data.abstract = truncate(record.abstract, ABSTRACT_DETAIL_CHARS);
  return data;
}
