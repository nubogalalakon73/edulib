import { unstable_cache } from "next/cache";
import { fetchDiscoveryCoverage } from "@/lib/coverage";

// The year arguments are part of the cache key: a New Year must not reuse
// last year's five-publication-year scope. Global source counts are not summed.
export const readDiscoveryCoverage = unstable_cache(async (fromYear: number, toYear: number) => {
  if (toYear - fromYear !== 4) throw new Error("Invalid source coverage window");
  const key = process.env.OPENALEX_API_KEY?.trim();
  const fetcher: typeof fetch = async (input, init) => {
    const baseHeaders = Object.fromEntries(new Headers(init?.headers).entries());
    const requestUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const isOpenAlex = requestUrl.includes("api.openalex.org");
    if (!key || !isOpenAlex) return fetch(input, { ...init, headers: baseHeaders });
    let response = await fetch(input, {
      ...init,
      headers: { ...baseHeaders, Authorization: `Bearer ${key}` },
    });
    // An over-quota or inactive key must not hide live OpenAlex coverage.
    if ([401, 403, 429].includes(response.status)) {
      response = await fetch(input, { ...init, headers: baseHeaders });
    }
    return response;
  };
  return fetchDiscoveryCoverage(fetcher);
}, ["edulib-discovery-coverage-v2"], { revalidate: 3600 });
