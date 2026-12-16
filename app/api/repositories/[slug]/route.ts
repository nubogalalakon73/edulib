import { NextResponse, type NextRequest } from "next/server";
import { getD1 } from "@/lib/db";
import { getRepositoryDetailFromD1 } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const db = await getD1();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "d1_unavailable", message: "D1 binding DB is not available." },
      { status: 503 },
    );
  }

  const { slug } = await context.params;
  try {
    const detail = await getRepositoryDetailFromD1(slug);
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
