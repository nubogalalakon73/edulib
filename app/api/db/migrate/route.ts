import { NextResponse, type NextRequest } from "next/server";
import { ensureSchema, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    if (!db) {
      return NextResponse.json(
        { ok: false, error: "database_not_configured" },
        { status: 503 },
      );
    }
    await db.prepare("SELECT 1 AS ok").first();
    return NextResponse.json({ ok: true, database: "postgres", status: "connected" });
  } catch {
    return NextResponse.json(
      { ok: false, error: "postgres_unavailable" },
      { status: 503 },
    );
  }
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export async function POST(request: NextRequest) {
  const token = process.env.EDULIB_MIGRATE_TOKEN;

  if (isProduction()) {
    if (!token) {
      return NextResponse.json({ ok: false, error: "migration_disabled" }, { status: 403 });
    }
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${token}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  } else if (token) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${token}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await ensureSchema();
    return NextResponse.json(result);
  } catch (error) {
    console.error("EDULIB /api/db/migrate failed", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ ok: false, error: "migration_failed" }, { status: 500 });
  }
}
