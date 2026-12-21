import snapshot from "@/lib/data/discovery-coverage.json";
import { getReferenceWindow } from "@/lib/reference-policy";

export const COVERAGE_IDS = ["works", "theses", "authors", "journals", "repositories"] as const;
export type CoverageId = typeof COVERAGE_IDS[number];
export interface CoverageMetric {
  id: CoverageId;
  count: number | null;
  scope: "reference-window" | "global";
  fromYear: number | null;
  toYear: number | null;
  sourceUrl: string;
  checkedAt: string;
  origin: "live" | "snapshot" | "unavailable";
}
export interface DiscoveryCoverage {
  provider: "OpenAlex";
  storedByEdulib: false;
  metrics: CoverageMetric[];
}

export function coverageQuery(id: CoverageId, fromYear: number, toYear: number): string {
  const params = new URLSearchParams({ per_page: "1", select: "id" });
  if (id === "works") params.set("filter", `publication_year:${fromYear}-${toYear}`);
  // Same scope as lib/theses.ts thesisFilter: Indonesian campus theses in the window.
  if (id === "theses") params.set("filter", `type:dissertation,authorships.institutions.country_code:ID,publication_year:${fromYear}-${toYear}`);
  if (id === "journals") params.set("filter", "type:journal");
  if (id === "repositories") params.set("filter", "type:repository");
  const path = id === "journals" || id === "repositories" ? "sources" : id === "theses" ? "works" : id;
  return `https://api.openalex.org/${path}?${params}`;
}

export function getCoverageSnapshot(now: Date = new Date()): DiscoveryCoverage {
  const window = getReferenceWindow(now);
  return {
    provider: "OpenAlex", storedByEdulib: false,
    metrics: COVERAGE_IDS.map(id => {
      const record = snapshot.metrics.find(metric => metric.id === id)!;
      const windowed = id === "works" || id === "theses";
      const current = !windowed || (record.fromYear === window.fromYear && record.toYear === window.toYear);
      return {
        ...record, id, scope: windowed ? "reference-window" : "global",
        count: current ? record.count : null,
        fromYear: windowed ? window.fromYear : null,
        toYear: windowed ? window.toYear : null,
        origin: current ? "snapshot" : "unavailable",
      };
    }),
  };
}

/** Server route calls this with a request-scoped fetcher. Kept pure for tests.
 * No API keys, mail addresses or search text are ever included in the response.
 */
export async function fetchDiscoveryCoverage(
  fetcher: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<DiscoveryCoverage> {
  const fallback = getCoverageSnapshot(now);
  const window = getReferenceWindow(now);
  const metrics = await Promise.all(fallback.metrics.map(async metric => {
    const sourceUrl = coverageQuery(metric.id, window.fromYear, window.toYear);
    try {
      const response = await fetcher(sourceUrl, {
        headers: { Accept: "application/json" },
        next: { revalidate: 3600 }, signal: AbortSignal.timeout(4500),
      });
      if (!response.ok) return metric;
      const result = await response.json() as { meta?: { count?: unknown } };
      const count = result.meta?.count;
      if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) return metric;
      return { ...metric, count, sourceUrl, checkedAt: now.toISOString(), origin: "live" as const };
    } catch { return metric; }
  }));
  return { ...fallback, metrics };
}
