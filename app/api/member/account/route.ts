import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { deleteMemberSession, getMemberFromRequest, MEMBER_SESSION_COOKIE } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  const token = request.headers.get("cookie")?.match(/edulib_member_session=([^;]+)/)?.[1];
  await db.prepare("DELETE FROM members WHERE id = ?").bind(member.id).run();
  await deleteMemberSession(token ? decodeURIComponent(token) : null);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(MEMBER_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}