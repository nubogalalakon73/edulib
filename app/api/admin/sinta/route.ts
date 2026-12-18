import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { getSintaAccreditationSummary } from "@/lib/db/sinta";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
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
    return NextResponse.json({ ok: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.error("EDULIB /api/admin/sinta failed", message);
    return NextResponse.json(
      { ok: false, error: "query_failed", detail: message.slice(0, 300) },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
