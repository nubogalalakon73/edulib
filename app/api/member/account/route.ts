import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import {
  deleteMemberSession,
  getMemberFromRequest,
  MEMBER_SESSION_COOKIE,
  readCookieValue,
  verifyPassword,
} from "@/lib/member-auth";
import { removeAvatars } from "@/lib/member-avatar";

export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    return NextResponse.json({ ok: false, error: "missing_password" }, { status: 400 });
  }
  try {
    const row = (await db
      .prepare("SELECT password_hash FROM members WHERE id = ?")
      .bind(member.id)
      .first()) as Record<string, unknown> | null;
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      return NextResponse.json({ ok: false, error: "invalid_password" }, { status: 400 });
    }
    const token = readCookieValue(request.headers.get("cookie"), MEMBER_SESSION_COOKIE);
    // Deleting the member cascades sessions, saved works, collections, notes, and history.
    await db.prepare("DELETE FROM members WHERE id = ?").bind(member.id).run();
    await deleteMemberSession(token);
    await removeAvatars(member.id);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(MEMBER_SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error("EDULIB member account delete failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "delete_failed" }, { status: 500 });
  }
}
