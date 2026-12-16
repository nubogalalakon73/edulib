import { NextResponse, type NextRequest } from "next/server";
import { seedSampleData } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export async function POST(request: NextRequest) {
  const token = process.env.EDULIB_SEED_TOKEN || process.env.EDULIB_MIGRATE_TOKEN;

  if (isProduction()) {
    if (!token) {
      return NextResponse.json({ ok: false, error: "seed_disabled" }, { status: 403 });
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
    const result = await seedSampleData();
    if (!result.ok) {
      return NextResponse.json(result, { status: 409 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("EDULIB /api/db/seed failed", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ ok: false, error: "seed_failed" }, { status: 500 });
  }
}
