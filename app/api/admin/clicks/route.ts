import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { emptyOutboundClickSummary, getOutboundClickSummary } from "@/lib/db/outbound-clicks";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Outbound Cumlaude click counts for the admin dashboard. */
export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`admin-clicks:${auth.via}`, 60, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }
  try {
    const db = await getDb();
    if (!db) {
      return NextResponse.json(
        { ok: true, ...emptyOutboundClickSummary("Database belum terhubung; klik keluar belum dapat dihitung.") },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const summary = await getOutboundClickSummary(db);
    return NextResponse.json({ ok: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("EDULIB /api/admin/clicks failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { ok: false, error: "clicks_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
