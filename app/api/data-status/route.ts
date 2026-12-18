import { NextResponse, type NextRequest } from "next/server";
import { getReferenceWindow } from "@/lib/reference-policy";
import { getCatalogMode } from "@/lib/catalog-mode";
import { catalogMetadata, datasetStats } from "@/lib/data";
import { getDatasetStatsFromDb } from "@/lib/db/search";

export const dynamic = "force-dynamic";

interface OpenAlexProbeResult {
  method: "api_key" | "bearer" | "anonymous";
  status: number | null;
  error: string | null;
}

async function probeOpenAlex(): Promise<OpenAlexProbeResult[]> {
  const key = process.env.OPENALEX_API_KEY?.trim();
  const base = "https://api.openalex.org/works?per_page=1&select=id";

  async function run(
    method: OpenAlexProbeResult["method"],
    url: string,
    headers: Record<string, string> = {},
  ): Promise<OpenAlexProbeResult> {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", ...headers },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      let error: string | null = null;
      try {
        const data = (await response.json()) as { error?: unknown; meta?: { notice?: unknown } };
        if (typeof data.error === "string") error = data.error.slice(0, 80);
        else if (typeof data.meta?.notice === "string" && data.meta.notice.includes("No API key")) {
          error = "anonymous_no_key";
        }
      } catch {
        // Non-JSON response; status is enough.
      }
      return { method, status: response.status, error };
    } catch (err) {
      return { method, status: null, error: err instanceof Error ? err.name : "fetch_failed" };
    }
  }

  const results: OpenAlexProbeResult[] = [];
  if (key) {
    results.push(await run("api_key", `${base}&api_key=${encodeURIComponent(key)}`));
    results.push(await run("bearer", base, { Authorization: `Bearer ${key}` }));
  }
  results.push(await run("anonymous", base));
  return results;
}

export async function GET(request: NextRequest) {
  const mode = await getCatalogMode();
  const counts = mode === "database" ? await getDatasetStatsFromDb() : datasetStats;
  const probe = request.nextUrl.searchParams.get("probe");
  const openAlexProbe = probe === "openalex" ? await probeOpenAlex() : undefined;
  return NextResponse.json({
    ok: true,
    release: catalogMetadata.release,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    mode,
    demo: false,
    provider: (process.env.EDULIB_DATA_PROVIDER ?? "db").toLowerCase(),
    openAlexKeyConfigured: Boolean(process.env.OPENALEX_API_KEY?.trim()),
    ...(openAlexProbe ? { openAlexProbe } : {}),
    referenceWindow: getReferenceWindow(),
    counts,
    snapshot: catalogMetadata,
    note: mode === "real-snapshot"
      ? "Read-only real metadata snapshot; NOT yet stored in this deployment's Supabase database. Live search uses provider APIs when available."
      : "Structured metadata served from Supabase.",
  }, { headers: { "Cache-Control": "no-store" } });
}
