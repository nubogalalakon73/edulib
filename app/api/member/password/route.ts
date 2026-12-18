import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest, hashPassword, verifyPassword } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;

export async function PUT(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  if (currentPassword.length > MAX_PASSWORD || newPassword.length > MAX_PASSWORD) {
    return NextResponse.json({ ok: false, error: "too_long" }, { status: 400 });
  }
  if (newPassword.length < MIN_PASSWORD) {
    return NextResponse.json({ ok: false, error: "weak_password" }, { status: 400 });
  }
  if (currentPassword === newPassword) {
    return NextResponse.json({ ok: false, error: "same_password" }, { status: 400 });
  }
  try {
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
  } catch (error) {
    console.error("EDULIB member password change failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "update_failed" }, { status: 500 });
  }
}
