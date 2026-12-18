import { getReferenceWindow } from "@/lib/reference-policy";
import { getCatalogMode } from "@/lib/catalog-mode";
import { catalogMetadata, datasetStats } from "@/lib/data";
import { getDatasetStatsFromDb } from "@/lib/db/search";

export const dynamic = "force-dynamic";
export async function GET() {
  const mode = await getCatalogMode();
  const counts = mode === "database" ? await getDatasetStatsFromDb() : datasetStats;
  return Response.json({
    ok: true,
    release: catalogMetadata.release,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    mode,
    demo: false,
    provider: (process.env.EDULIB_DATA_PROVIDER ?? "db").toLowerCase(),
    openAlexKeyConfigured: Boolean(process.env.OPENALEX_API_KEY?.trim()),
    referenceWindow: getReferenceWindow(),
    counts,
    snapshot: catalogMetadata,
    note: mode === "real-snapshot"
      ? "Read-only real metadata snapshot; NOT yet stored in this deployment's Supabase database. Live search uses provider APIs when available."
      : "Structured metadata served from Supabase.",
  }, { headers: { "Cache-Control": "no-store" } });
}
