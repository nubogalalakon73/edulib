import { unstable_cache } from "next/cache";
import { fetchDiscoveryCoverage } from "@/lib/coverage";

// The year arguments are part of the cache key: a New Year must not reuse
// last year's five-publication-year scope. Global source counts are not summed.
export const readDiscoveryCoverage = unstable_cache(async (fromYear: number, toYear: number) => {
  if (toYear - fromYear !== 4) throw new Error("Invalid source coverage window");
  const fetcher: typeof fetch = (input, init) => fetch(input, {
    ...init,
    headers: {
      ...Object.fromEntries(new Headers(init?.headers).entries()),
      ...(process.env.OPENALEX_API_KEY ? { Authorization: `Bearer ${process.env.OPENALEX_API_KEY}` } : {}),
    },
  });
  return fetchDiscoveryCoverage(fetcher);
}, ["edulib-discovery-coverage-v1"], { revalidate: 3600 });
