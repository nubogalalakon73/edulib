import { getRepositoryDetailFromDb, getRepositoryWorksFromDb } from "@/lib/db/repositories";
import { getReferenceWindow, isRecentPublication } from "@/lib/reference-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const url = new URL(request.url);
  const year = url.searchParams.get("year") ?? "";
  const q = url.searchParams.get("q") ?? "";
  if ((year && !isRecentPublication(year)) || q.length > 500) {
    return Response.json({ ok: false, error: "invalid_reference_query", referenceWindow: getReferenceWindow() }, { status: 400 });
  }
  const detail = await getRepositoryDetailFromDb(slug);
  if (!detail) return Response.json({ ok: false, error: "not_found" }, { status: 404 });
  const result = await getRepositoryWorksFromDb(detail.repository.id, {
    q, year, type: url.searchParams.get("type") ?? "",
    sort: url.searchParams.get("sort") ?? "newest", page: url.searchParams.get("page") ?? "1",
  });
  const unavailable = !result || result.unavailable === true;
  return Response.json({
    ok: !unavailable,
    error: unavailable ? "source_unavailable" : null,
    repositoryId: detail.repository.id,
    referenceWindow: getReferenceWindow(),
    total: unavailable ? null : result.total ?? result.totalAll,
    page: result?.page ?? 1,
    perPage: result?.perPage ?? 8,
    totalPages: unavailable ? null : result.totalPages ?? 1,
    items: result?.cards ?? [],
    notice: result?.sourceNotice ?? "Publication list is not available for this source.",
  }, { status: unavailable ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
