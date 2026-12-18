import { NextResponse, type NextRequest } from "next/server";
import { ingestWorks, type IngestProviderId } from "@/lib/ingest";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Controlled ingestion endpoint (external API -> PostgreSQL).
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
  const rate = checkRateLimit("admin-ingest", 20, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  const ALLOWED_PROVIDERS = ["openalex", "crossref", "doaj", "oai-pmh"];

  let provider = "";
  let query = "";
  let limit = 10;
  let endpoint: string | undefined;
  let resumptionToken: string | null | undefined;

  try {
    const body = (await request.json()) as {
      provider?: string;
      q?: string;
      query?: string;
      limit?: number;
      endpoint?: string;
      resumptionToken?: string | null;
    };
    provider = String(body.provider ?? "");
    query = String(body.q ?? body.query ?? "").trim();
    if (typeof body.limit === "number") limit = body.limit;
    endpoint = body.endpoint;
    resumptionToken = body.resumptionToken;
  } catch {
    const params = request.nextUrl.searchParams;
    provider = params.get("provider") ?? "";
    query = (params.get("q") ?? "").trim();
    limit = Number.parseInt(params.get("limit") ?? "10", 10) || 10;
    endpoint = params.get("endpoint") ?? undefined;
    resumptionToken = params.get("resumptionToken");
  }

  if (!ALLOWED_PROVIDERS.includes(provider)) {
    return NextResponse.json(
      { ok: false, error: "invalid_provider", allowed: ALLOWED_PROVIDERS },
      { status: 400 },
    );
  }
  if (provider !== "oai-pmh" && !query) {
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
      endpoint,
      resumptionToken,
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
