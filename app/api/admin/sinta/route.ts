import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { listAdminAudit } from "@/lib/db/audit";
import { getSintaAccreditationSummary } from "@/lib/db/sinta";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Summary of stored SINTA accreditations, recent import runs and audit trail. */
export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`sinta-summary:${auth.via}`, 60, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable", note: "DATABASE_URL belum diatur." },
      { status: 503 },
    );
  }
  try {
    const limit = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "25", 10) || 25;
    const summary = await getSintaAccreditationSummary(db, limit);
    const recentAudit = await listAdminAudit(db, 25);
    return NextResponse.json(
      { ok: true, ...summary, recentAudit },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.error("EDULIB /api/admin/sinta failed", message.slice(0, 200));
    return NextResponse.json(
      { ok: false, error: "query_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
