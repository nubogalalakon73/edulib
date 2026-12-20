import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { getMemberSummary, listMembers, type MemberPeriod } from "@/lib/db/members-admin";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Summary counts and searchable member list for the admin dashboard. */
export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`admin-members:${auth.via}`, 60, 60_000);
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
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const params = request.nextUrl.searchParams;
  const statusParam = params.get("status");
  const status = statusParam === "active" || statusParam === "suspended" ? statusParam : "all";
  const periodParam = params.get("period");
  const period: MemberPeriod =
    periodParam === "7d" || periodParam === "30d" || periodParam === "90d" || periodParam === "365d"
      ? periodParam
      : "all";
  const page = Number.parseInt(params.get("page") ?? "1", 10) || 1;
  const pageSize = Number.parseInt(params.get("limit") ?? "20", 10) || 20;
  try {
    const [summary, list] = await Promise.all([
      getMemberSummary(db),
      listMembers(db, {
        q: params.get("q") ?? "",
        status,
        period,
        page,
        pageSize,
      }),
    ]);
    return NextResponse.json(
      { ok: true, summary, ...list, filters: { q: (params.get("q") ?? "").trim(), status, period } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("EDULIB /api/admin/members failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { ok: false, error: "query_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
