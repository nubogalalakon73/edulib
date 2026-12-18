import { NextResponse, type NextRequest } from "next/server";
import { ensureSchema, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "d1_unavailable" },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true, d1: "available" });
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
    const message = error instanceof Error ? error.message : "unknown_error";
    const cause =
      error instanceof Error && (error as { cause?: unknown }).cause
        ? String((error as { cause?: unknown }).cause instanceof Error
            ? (error as { cause: Error }).cause.message
            : (error as { cause?: unknown }).cause)
        : "";
    console.error("EDULIB /api/db/migrate failed", message, cause);
    return NextResponse.json(
      { ok: false, error: cause ? `migration_failed :: ${cause}` : "migration_failed", detail: message },
      { status: 500 },
    );
  }
}
