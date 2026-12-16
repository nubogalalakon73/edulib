import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getRepositoryDetailFromDb } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "db_unavailable", message: "DATABASE_URL is not configured." },
      { status: 503 },
    );
  }

  const { slug } = await context.params;
  try {
    const detail = await getRepositoryDetailFromDb(slug);
    if (!detail) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    }
    return NextResponse.json(
      {
        ok: true,
        repository: detail.repository,
        institution: detail.institution,
        notice:
          "Repository profile comes from the EDULIB database. Counts, OAI-PMH endpoints, and harvest dates are demonstration data until verified.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("EDULIB /api/repositories/[slug] failed", error);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
