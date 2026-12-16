import { NextResponse, type NextRequest } from "next/server";
import { ingestWorks, INGEST_PROVIDERS, type IngestProviderId } from "@/lib/ingest";

export const dynamic = "force-dynamic";

/**
 * Controlled ingestion endpoint (external API -> D1).
 *
 * POST { "provider": "openalex" | "crossref" | "doaj", "q": "...", "limit": 10 }
 * In production a bearer token is required (EDULIB_INGEST_TOKEN, falling back
 * to EDULIB_MIGRATE_TOKEN). This is an operator action, not a public search.
 */
export async function POST(request: NextRequest) {
  const token = process.env.EDULIB_INGEST_TOKEN || process.env.EDULIB_MIGRATE_TOKEN;

  if (process.env.NODE_ENV === "production" && !token) {
    return NextResponse.json(
      { ok: false, error: "ingest_disabled" },
      { status: 403 },
    );
  }
  if (token && request.headers.get("authorization") !== `Bearer ${token}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let provider = "";
  let query = "";
  let limit = 10;

  try {
    const body = (await request.json()) as {
      provider?: string;
      q?: string;
      query?: string;
      limit?: number;
    };
    provider = String(body.provider ?? "");
    query = String(body.q ?? body.query ?? "").trim();
    if (typeof body.limit === "number") limit = body.limit;
  } catch {
    const params = request.nextUrl.searchParams;
    provider = params.get("provider") ?? "";
    query = (params.get("q") ?? "").trim();
    limit = Number.parseInt(params.get("limit") ?? "10", 10) || 10;
  }

  if (!(provider in INGEST_PROVIDERS)) {
    return NextResponse.json(
      {
        ok: false,
        error: "invalid_provider",
        allowed: Object.keys(INGEST_PROVIDERS),
      },
      { status: 400 },
    );
  }
  if (!query) {
    return NextResponse.json(
      { ok: false, error: "query_required" },
      { status: 400 },
    );
  }

  try {
    const stats = await ingestWorks({
      provider: provider as IngestProviderId,
      query,
      limit,
    });
    return NextResponse.json({ ok: true, ...stats });
  } catch (error) {
    console.error(
      "EDULIB /api/admin/ingest failed",
      error instanceof Error ? error.message : "unknown_error",
    );
    return NextResponse.json(
      { ok: false, error: "ingest_failed" },
      { status: 500 },
    );
  }
}
