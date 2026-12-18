import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getAdminStatus } from "@/lib/db/admin-status";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Database, source and provenance status for the admin dashboard. */
export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const probe = request.nextUrl.searchParams.get("probe") === "1";
  const limit = probe ? 6 : 120;
  const rate = checkRateLimit(`admin-status:${auth.via}:${probe ? "probe" : "read"}`, limit, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }
  try {
    const status = await getAdminStatus({ probe });
    return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("EDULIB /api/admin/status failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { ok: false, error: "status_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
