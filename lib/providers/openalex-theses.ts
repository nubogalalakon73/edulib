import { OPENALEX_BASE_URL, OPENALEX_MAILTO_ENV } from "./openalex";
import {
  THESES_MAX_PAGE,
  THESES_PER_PAGE,
  THESES_SANITY_MAX_TOTAL,
  clampPage,
  isInstitutionId,
  isRepositoryId,
  isSubfieldId,
  isThesisId,
  mapThesis,
  normalizeQuery,
  normalizeYears,
  parseGroups,
  thesisFacetPath,
  thesisSearchPath,
  THESIS_SELECT,
  type OpenAlexThesisWork,
  type ThesisDegree,
  type ThesisRecord,
  type ThesisSearchResult,
} from "@/lib/theses";

/** Live OpenAlex reads are cached for an hour to stay polite to the public API. */
const REVALIDATE_SECONDS = 3600;

export type Fetcher = (input: string, init?: RequestInit & { next?: { revalidate?: number } }) => Promise<Response>;

function withCredentials(path: string): string {
  const url = new URL(`${OPENALEX_BASE_URL}${path}`);
  const mail = process.env[OPENALEX_MAILTO_ENV]?.trim();
  if (mail) url.searchParams.set("mailto", mail);
  const key = process.env.OPENALEX_API_KEY?.trim();
  if (key) url.searchParams.set("api_key", key);
  return url.toString();
}

export async function getJson(path: string, fetcher: Fetcher, revalidate: number = REVALIDATE_SECONDS): Promise<unknown> {
  const url = withCredentials(path);
  const init = {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
    next: { revalidate },
  };
  let res = await fetcher(url, init);
  if (!res.ok && url.includes("api_key=") && [401, 403, 429].includes(res.status)) {
    const retry = new URL(url);
    retry.searchParams.delete("api_key");
    res = await fetcher(retry.toString(), init);
  }
  if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
  return res.json();
}

export interface RawThesisParams {
  q?: string | string[];
  year?: string | string[];
  kampus?: string | string[];
  jurusan?: string | string[];
  page?: string | string[];
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function searchTheses(
  raw: RawThesisParams,
  options: { fetcher?: Fetcher; now?: Date; degree?: ThesisDegree } = {},
): Promise<ThesisSearchResult> {
  const fetcher = options.fetcher ?? (fetch as Fetcher);
  const now = options.now ?? new Date();
  const q = normalizeQuery(first(raw.q));
  const years = normalizeYears(raw.year, now);
  const kampus = first(raw.kampus);
  // kampus takes an institution id (I...); repository ids (S...) from earlier links still work.
  const campus = isInstitutionId(kampus) ? kampus : null;
  const repository = isRepositoryId(kampus) ? kampus : null;
  const jurusan = first(raw.jurusan);
  const subfield = isSubfieldId(jurusan) ? jurusan : null;
  const degree = options.degree ?? null;
  const page = clampPage(first(raw.page));
  const params = {
    q,
    years,
    repository: repository ?? undefined,
    campus: campus ?? undefined,
    subfield: subfield ?? undefined,
    degree: degree ?? undefined,
    page,
  };

  const empty: ThesisSearchResult = {
    items: [],
    total: 0,
    page,
    totalPages: 1,
    q,
    years,
    repository,
    campus,
    subfield,
    degree,
    campuses: [],
    subfields: [],
    yearCounts: [],
    available: false,
  };

  try {
    const [list, byCampus, bySubfield, byYear] = await Promise.all([
      getJson(thesisSearchPath(params, now), fetcher),
      getJson(thesisFacetPath("campus", params, now), fetcher).catch(() => null),
      getJson(thesisFacetPath("subfield", params, now), fetcher).catch(() => null),
      getJson(thesisFacetPath("year", params, now), fetcher).catch(() => null),
    ]);
    const data = list as { meta?: { count?: number }; results?: OpenAlexThesisWork[] };
    const total = typeof data.meta?.count === "number" ? data.meta.count : 0;
    // A total this large means a filter was ignored upstream; never show it as theses.
    if (total > THESES_SANITY_MAX_TOTAL) return empty;
    const items = (data.results ?? [])
      .map((work) => mapThesis(work, now))
      .filter((item): item is ThesisRecord => item !== null)
      // On a degree page, drop records that state another degree outright.
      .filter((item) => !degree || !item.degree || item.degree === degree);
    return {
      ...empty,
      items,
      total: total || items.length,
      totalPages: Math.max(1, Math.min(THESES_MAX_PAGE, Math.ceil((total || items.length) / THESES_PER_PAGE))),
      campuses: byCampus ? parseGroups(byCampus, "campus") : [],
      subfields: bySubfield ? parseGroups(bySubfield, "subfield") : [],
      yearCounts: byYear ? parseGroups(byYear, "year") : [],
      available: true,
    };
  } catch {
    return empty;
  }
}

/**
 * One thesis by OpenAlex id. Returns null (404) unless the record is an
 * Indonesian campus thesis inside the active five-year window.
 */
export async function getThesis(
  id: string,
  options: { fetcher?: Fetcher; now?: Date } = {},
): Promise<ThesisRecord | null | "unavailable"> {
  if (!isThesisId(id)) return null;
  const fetcher = options.fetcher ?? (fetch as Fetcher);
  const now = options.now ?? new Date();
  try {
    const url = withCredentials(`/works/${id}?select=${THESIS_SELECT}`);
    const res = await fetcher(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
    const work = (await res.json()) as OpenAlexThesisWork;
    // A single-record read has no list filter, so the thesis rules are checked here.
    if (work.type !== "dissertation") return null;
    const indonesian = (work.authorships ?? []).some((a) => (a.institutions ?? []).some((i) => i.country_code === "ID"));
    if (!indonesian) return null;
    return mapThesis(work, now);
  } catch {
    return "unavailable";
  }
}

/** Other theses from the same campus repository, for the detail page. */
export async function relatedTheses(
  record: ThesisRecord,
  options: { fetcher?: Fetcher; now?: Date } = {},
): Promise<ThesisRecord[]> {
  if (!record.repositoryId) return [];
  const fetcher = options.fetcher ?? (fetch as Fetcher);
  const now = options.now ?? new Date();
  try {
    const data = (await getJson(thesisSearchPath({ repository: record.repositoryId, page: 1 }, now), fetcher)) as {
      results?: OpenAlexThesisWork[];
    };
    return (data.results ?? [])
      .map((work) => mapThesis(work, now))
      .filter((item): item is ThesisRecord => item !== null && item.id !== record.id)
      .slice(0, 5);
  } catch {
    return [];
  }
}
