import { NextResponse, type NextRequest } from "next/server";
import { ensureSchema, getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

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

  const rate = checkRateLimit("db-migrate", 10, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const result = await ensureSchema();
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.error("EDULIB /api/db/migrate failed", message);
    return NextResponse.json({ ok: false, error: "migration_failed" }, { status: 500 });
  }
}
