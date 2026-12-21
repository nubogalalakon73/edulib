import {
  campusSlugForSource,
  campusSourceId,
  parseCampusSitemapGroups,
  type CampusSitemapGroup,
} from "@/lib/campus-theses";
import { SITEMAP_CACHE_SECONDS } from "@/lib/sitemap";
import { THESES_SANITY_MAX_TOTAL, thesisFilter } from "@/lib/theses";
import { OPENALEX_BASE_URL, OPENALEX_MAILTO_ENV } from "./openalex";
import { getJson, type Fetcher } from "./openalex-theses";

/** Live OpenAlex reads are cached for an hour to stay polite to the public API. */
const REVALIDATE_SECONDS = 3600;
const SOURCE_SELECT = "id,display_name,host_organization,host_organization_name,type,country_code";
const GROUP_BY = "primary_location.source.id";
const GROUP_PER_PAGE = 200;
const GROUP_MAX_PAGES = 5;
/** OpenAlex accepts up to 100 OR values in one filter; 50 keeps URLs short. */
const ID_BATCH = 50;

function withCredentials(path: string): string {
  const url = new URL(`${OPENALEX_BASE_URL}${path}`);
  const mail = process.env[OPENALEX_MAILTO_ENV]?.trim();
  if (mail) url.searchParams.set("mailto", mail);
  const key = process.env.OPENALEX_API_KEY?.trim();
  if (key) url.searchParams.set("api_key", key);
  return url.toString();
}

export interface CampusRepository {
  slug: string;
  sourceId: string;
  /** OpenAlex institution id of the campus that hosts this repository, when known. */
  institutionId: string | null;
  campusName: string;
  repositoryName: string;
}

function cleanRepositoryName(displayName: string, hostName: string): string {
  const name = displayName.trim();
  if (hostName && name.endsWith(` (${hostName})`)) {
    return name.slice(0, -(hostName.length + 3)).trim() || name;
  }
  return name;
}

/**
 * Resolve a campus page slug against the OpenAlex repository directory: the
 * source must be a repository in Indonesia (the same rule as /repositories).
 * Returns null for unknown or non-directory sources (404) and "unavailable"
 * when OpenAlex itself cannot be reached.
 */
export interface CampusDirectoryEntry {
  slug: string;
  sourceId: string;
  /** OpenAlex institution id of the campus that hosts this repository, when known. */
  institutionId: string | null;
  campusName: string;
  repositoryName: string;
  thesisCount: number;
}

export async function getCampusRepository(
  slug: string,
  options: { fetcher?: Fetcher } = {},
): Promise<CampusRepository | null | "unavailable"> {
  const sourceId = campusSourceId(slug);
  if (!sourceId) return null;
  const fetcher = options.fetcher ?? (fetch as Fetcher);
  try {
    const res = await fetcher(withCredentials(`/sources/${sourceId}?select=${SOURCE_SELECT}`), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
    const raw = (await res.json()) as {
      display_name?: unknown;
      host_organization?: unknown;
      host_organization_name?: unknown;
      type?: unknown;
      country_code?: unknown;
    };
    const institutionId = typeof raw.host_organization === "string" ? raw.host_organization.replace(/^https?:\/\/openalex\.org\//i, "").trim() || null : null;
    if (raw.type !== "repository" || raw.country_code !== "ID") return null;
    const displayName = typeof raw.display_name === "string" ? raw.display_name.trim() : "";
    const hostName = typeof raw.host_organization_name === "string" ? raw.host_organization_name.trim() : "";
    if (!displayName && !hostName) return null;
    const repositoryName = cleanRepositoryName(displayName || hostName, hostName) || hostName;
    return {
      slug: campusSlugForSource(sourceId)!,
      sourceId,
      institutionId: institutionId && /^I\d{4,12}$/.test(institutionId) ? institutionId : null,
      campusName: hostName || repositoryName,
      repositoryName,
    };
  } catch {
    return "unavailable";
  }
}

interface CampusGroupPage {
  meta?: { count?: number; next_cursor?: string | null };
  group_by?: Array<{ key?: string | null; count?: number | null }>;
}

function guard(page: CampusGroupPage): CampusGroupPage {
  // OpenAlex silently ignores filters it does not know and returns the whole index.
  if ((page.meta?.count ?? 0) > THESES_SANITY_MAX_TOTAL) throw new Error("OpenAlex ignored the campus sitemap filter");
  return page;
}

/**
 * Repository sources with at least CAMPUS_THESES_MIN_FOR_INDEX theses in the
 * active window, from one group_by request (cursor pages only when the
 * 200-group cap is reached). Used for the campuses.xml sitemap file.
 */
export async function campusThesisSitemapGroups(
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
): Promise<CampusSitemapGroup[]> {
  const filter = thesisFilter({}, now);
  const collected: Array<{ key?: string | null; count?: number | null }> = [];
  const firstParams = new URLSearchParams({ filter, group_by: GROUP_BY, "per-page": String(GROUP_PER_PAGE) });
  const first = guard((await getJson(`/works?${firstParams}`, fetcher, SITEMAP_CACHE_SECONDS)) as CampusGroupPage);
  collected.push(...(first.group_by ?? []));
  if ((first.group_by?.length ?? 0) >= GROUP_PER_PAGE) {
    try {
      let cursor: string | null = "*";
      for (let page = 0; cursor && page < GROUP_MAX_PAGES; page++) {
        const params = new URLSearchParams({ filter, group_by: GROUP_BY, "per-page": String(GROUP_PER_PAGE), cursor });
        const data = guard((await getJson(`/works?${params}`, fetcher, SITEMAP_CACHE_SECONDS)) as CampusGroupPage);
        collected.push(...(data.group_by ?? []));
        cursor = data.group_by?.length ? data.meta?.next_cursor ?? null : null;
      }
    } catch {
      // The groups from the first request still cover most repositories.
    }
  }
  const withEnough = parseCampusSitemapGroups(collected);
  if (withEnough.length === 0) return [];
  const directory = await directoryRepositoryIds(withEnough.map((group) => group.sourceId), fetcher);
  return withEnough.filter((group) => directory.has(group.sourceId));
}

/**
 * Which of these source ids really appear in the OpenAlex repository directory
 * (type:repository, country_code:ID), the same rule /repositories uses. The
 * campus page returns 404 for any other source, so only these belong in the
 * sitemap. A failed check throws: the caller then leaves the file out.
 */
async function directoryRepositoryIds(ids: readonly string[], fetcher: Fetcher): Promise<Set<string>> {
  const wanted = new Set(ids);
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_BATCH) batches.push(ids.slice(i, i + ID_BATCH));
  const found = new Set<string>();
  const CONCURRENCY = 4;
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const pages = await Promise.all(
      batches.slice(i, i + CONCURRENCY).map(async (batch) => {
        const params = new URLSearchParams({
          filter: `ids.openalex:${batch.join("|")},type:repository,country_code:ID`,
          select: "id",
          "per-page": String(ID_BATCH),
        });
        const data = (await getJson(`/sources?${params}`, fetcher, SITEMAP_CACHE_SECONDS)) as {
          meta?: { count?: number };
          results?: Array<{ id?: string | null }>;
        };
        if ((data.meta?.count ?? 0) > batch.length) throw new Error("OpenAlex ignored the repository directory filter");
        return data;
      }),
    );
    for (const data of pages) {
      for (const item of data.results ?? []) {
        const id = (item.id ?? "").replace(/^https?:\/\/openalex\.org\//i, "");
        if (wanted.has(id)) found.add(id);
      }
    }
  }
  return found;
}

export async function campusThesisDirectory(
  options: { fetcher?: Fetcher; now?: Date } = {},
): Promise<CampusDirectoryEntry[] | "unavailable"> {
  const fetcher = options.fetcher ?? (fetch as Fetcher);
  const now = options.now ?? new Date();
  let groups: CampusSitemapGroup[];
  try {
    groups = await campusThesisSitemapGroups(fetcher, now);
  } catch {
    return "unavailable";
  }
  if (groups.length === 0) return [];

  const ids = groups.map((group) => group.sourceId);
  const counts = new Map(groups.map((group) => [group.sourceId, group.count]));
  const details = new Map<string, { displayName: string; hostName: string; hostOrganization: string | null; type: string; countryCode: string }>();

  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_BATCH) batches.push(ids.slice(i, i + ID_BATCH));

  try {
    for (let i = 0; i < batches.length; i += 4) {
      const pages = await Promise.all(
        batches.slice(i, i + 4).map(async (batch) => {
          const params = new URLSearchParams({
            filter: `ids.openalex:${batch.join("|")},type:repository,country_code:ID`,
            select: SOURCE_SELECT,
            "per-page": String(ID_BATCH),
          });
          const data = (await getJson(`/sources?${params}`, fetcher, SITEMAP_CACHE_SECONDS)) as {
            meta?: { count?: number };
            results?: Array<{
              id?: string | null;
              display_name?: unknown;
              host_organization?: unknown;
              host_organization_name?: unknown;
              type?: unknown;
              country_code?: unknown;
            }>;
          };
          if ((data.meta?.count ?? 0) > batch.length) throw new Error("OpenAlex ignored the repository directory filter");
          return data;
        }),
      );
      for (const data of pages) {
        for (const item of data.results ?? []) {
          const id = (item.id ?? "").replace(/^https?:\/\/openalex\.org\//i, "");
          if (!id) continue;
          const displayName = typeof item.display_name === "string" ? item.display_name.trim() : "";
          const hostName = typeof item.host_organization_name === "string" ? item.host_organization_name.trim() : "";
          const hostOrganization = typeof item.host_organization === "string" ? item.host_organization.replace(/^https?:\/\/openalex\.org\//i, "").trim() || null : null;
          const type = typeof item.type === "string" ? item.type : "";
          const countryCode = typeof item.country_code === "string" ? item.country_code : "";
          details.set(id, { displayName, hostName, hostOrganization, type, countryCode });
        }
      }
    }
  } catch {
    return "unavailable";
  }

  const entries: CampusDirectoryEntry[] = [];
  for (const id of ids) {
    const detail = details.get(id);
    if (!detail || detail.type !== "repository" || detail.countryCode !== "ID") continue;
    const repositoryName = cleanRepositoryName(detail.displayName || detail.hostName, detail.hostName) || detail.hostName;
    const campusName = detail.hostName || repositoryName;
    const slug = campusSlugForSource(id);
    if (!slug) continue;
    const institutionId = detail.hostOrganization && /^I\d{4,12}$/.test(detail.hostOrganization) ? detail.hostOrganization : null;
    entries.push({
      slug,
      sourceId: id,
      institutionId,
      campusName,
      repositoryName,
      thesisCount: counts.get(id) ?? 0,
    });
  }

  return entries.sort((a, b) => b.thesisCount - a.thesisCount || a.campusName.localeCompare(b.campusName));
}
