import { NextRequest, NextResponse } from "next/server";
import { ingestWorks, type IngestProviderId } from "@/lib/ingest";

export const dynamic = "force-dynamic";
const ALLOWED = new Set<IngestProviderId>(["openalex", "crossref", "doaj"]);

export async function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV !== "preview") {
    return NextResponse.json({ ok: false, error: "preview_only" }, { status: 404 });
  }
  const expected = process.env.EDULIB_INGEST_TOKEN;
  const supplied = request.nextUrl.searchParams.get("token");
  if (!expected || !supplied || supplied !== expected) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const provider = request.nextUrl.searchParams.get("provider") as IngestProviderId | null;
  const query = (request.nextUrl.searchParams.get("q") ?? "Indonesia").trim();
  if (!provider || !ALLOWED.has(provider)) {
    return NextResponse.json({ ok: false, error: "invalid_provider" }, { status: 400 });
  }
  try {
    const stats = await ingestWorks({ provider, query, limit: 50 });
    return NextResponse.json({ ok: true, ...stats }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "ingest_failed" }, { status: 500 });
  }
}
