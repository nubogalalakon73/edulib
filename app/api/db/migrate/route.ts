import { NextResponse, type NextRequest } from "next/server";
import { ensureSchema, getD1 } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getD1();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "d1_unavailable", message: "D1 binding DB is not available." },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true, d1: "available" });
}

export async function POST(request: NextRequest) {
  const token = process.env.EDULIB_MIGRATE_TOKEN;
  if (token) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${token}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await ensureSchema();
    return NextResponse.json(result);
  } catch (error) {
    console.error("EDULIB /api/db/migrate failed", error);
    return NextResponse.json({ ok: false, error: "migration_failed" }, { status: 500 });
  }
}
