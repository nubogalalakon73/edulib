import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { getDownloadReport } from "@/lib/db/downloads";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Member download counts per file and the latest downloads, for the admin dashboard. */
export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  const rate = checkRateLimit(`admin-downloads:${auth.via}`, 60, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    const report = await getDownloadReport(db);
    return NextResponse.json({ ok: true, ...report }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("EDULIB /api/admin/downloads failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "query_failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
