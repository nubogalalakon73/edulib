import { getReferenceWindow } from "@/lib/reference-policy";
import { repositoryApiRecord } from "@/lib/repositories/metadata";
import { NextResponse, type NextRequest } from "next/server";
import { getRepositoryDetailFromDb } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {


  const { slug } = await context.params;
  try {
    const detail = await getRepositoryDetailFromDb(slug);
    if (!detail) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    }
    return NextResponse.json(
      {
        ok: true,
        repository: repositoryApiRecord(detail.repository),
        referenceWindow: getReferenceWindow(),
        institution: detail.institution,
        notice:
          "Repository metadata follows its recorded provenance. Publication counts refer to the stated five-year window. OAI-PMH availability and full-text harvesting are not implied.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("EDULIB /api/repositories/[slug] failed", error);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
