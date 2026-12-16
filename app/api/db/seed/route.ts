import { NextResponse, type NextRequest } from "next/server";
import { seedSampleData } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = process.env.EDULIB_MIGRATE_TOKEN || process.env.EDULIB_SEED_TOKEN;
  if (token) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${token}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await seedSampleData();
    return NextResponse.json(result);
  } catch (error) {
    console.error("EDULIB /api/db/seed failed", error);
    return NextResponse.json({ ok: false, error: "seed_failed" }, { status: 500 });
  }
}
