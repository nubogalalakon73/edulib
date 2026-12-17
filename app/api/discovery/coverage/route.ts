import { readDiscoveryCoverage } from "@/lib/coverage-server";
import { getReferenceWindow } from "@/lib/reference-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

export async function GET() {
  const { fromYear, toYear } = getReferenceWindow();
  const coverage = await readDiscoveryCoverage(fromYear, toYear);
  return Response.json({
    ok: true, ...coverage,
    notice: "OpenAlex source-index coverage, NOT the number of records stored by EDULIB. Publication counts follow the reference window; author/journal/repository directory counts are global. Snapshot fallbacks retain their original retrieval date.",
  }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
