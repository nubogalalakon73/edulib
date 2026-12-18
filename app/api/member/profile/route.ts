import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: {
    name?: string;
    affiliation?: string | null;
    interests?: string[];
    bio?: string | null;
    orcid?: string | null;
    publicProfile?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const name = String(body.name ?? member.name).trim() || member.name;
  const affiliation = body.affiliation === undefined ? member.affiliation : (body.affiliation ? String(body.affiliation).trim() : null);
  const interests = Array.isArray(body.interests)
    ? body.interests.map((i) => String(i).trim()).filter(Boolean)
    : member.interests;
  const bio = body.bio === undefined ? member.bio : (body.bio ? String(body.bio).trim() : null);
  const orcid = body.orcid === undefined ? member.orcid : (body.orcid ? String(body.orcid).trim() : null);
  const publicProfile = body.publicProfile === undefined ? member.publicProfile : Boolean(body.publicProfile);

  await db
    .prepare(
      "UPDATE members SET name = ?, affiliation = ?, interests = ?, bio = ?, orcid = ?, public_profile = ?, updated_at = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?",
    )
    .bind(name, affiliation, JSON.stringify(interests), bio, orcid, publicProfile ? 1 : 0, member.id)
    .run();
  return NextResponse.json({ ok: true });
}