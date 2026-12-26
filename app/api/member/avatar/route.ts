import { readFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";
import {
  AVATAR_MAX_BYTES,
  avatarContentType,
  avatarPath,
  detectAvatarType,
  removeAvatars,
  saveAvatar,
} from "@/lib/member-avatar";

export const dynamic = "force-dynamic";

/** The signed-in member's own avatar. */
export async function GET(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return new NextResponse(null, { status: 401 });
  const path = avatarPath(member.avatarFile);
  const type = member.avatarFile ? avatarContentType(member.avatarFile) : null;
  const bytes = path ? await readFile(path).catch(() => null) : null;
  if (!bytes || !type) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "X-Robots-Tag": "noindex",
    },
  });
}

/** Upload a new avatar: PNG, JPEG or WebP, at most 1 MB. */
export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > AVATAR_MAX_BYTES + 64 * 1024) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("avatar");
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_upload" }, { status: 400 });
  }
  if (!file || typeof file === "string") return NextResponse.json({ ok: false, error: "invalid_upload" }, { status: 400 });
  if (file.size > AVATAR_MAX_BYTES) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = detectAvatarType(bytes);
  if (!ext) return NextResponse.json({ ok: false, error: "invalid_type" }, { status: 415 });

  try {
    const stored = await saveAvatar(member.id, bytes, ext);
    await db
      .prepare("UPDATE members SET avatar_file = ?, updated_at = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?")
      .bind(stored, member.id)
      .run();
    await removeAvatars(member.id, stored);
    return NextResponse.json({ ok: true, avatar: stored });
  } catch (error) {
    console.error("EDULIB member avatar upload failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "upload_failed" }, { status: 500 });
  }
}

/** Remove the avatar. */
export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  try {
    await db
      .prepare("UPDATE members SET avatar_file = NULL, updated_at = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE id = ?")
      .bind(member.id)
      .run();
    await removeAvatars(member.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member avatar delete failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "delete_failed" }, { status: 500 });
  }
}
