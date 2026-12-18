import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest, hashPassword, verifyPassword } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const currentPassword = String(body.currentPassword ?? "");
  const newPassword = String(body.newPassword ?? "");
  if (newPassword.length < 8) {
    return NextResponse.json({ ok: false, error: "weak_password" }, { status: 400 });
  }
  const row = (await db
    .prepare("SELECT password_hash FROM members WHERE id = ?")
    .bind(member.id)
    .first()) as Record<string, unknown> | null;
  if (!row || !verifyPassword(currentPassword, String(row.password_hash))) {
    return NextResponse.json({ ok: false, error: "invalid_current_password" }, { status: 400 });
  }
  await db
    .prepare("UPDATE members SET password_hash = ?, updated_at = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?")
    .bind(hashPassword(newPassword), member.id)
    .run();
  return NextResponse.json({ ok: true });
}