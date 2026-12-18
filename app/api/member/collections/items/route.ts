import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { collectionId?: string; savedWorkId?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.collectionId || !body.savedWorkId) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  // verify ownership
  const col = await db.prepare("SELECT id FROM member_collections WHERE id = ? AND member_id = ?").bind(body.collectionId, member.id).first();
  if (!col) return NextResponse.json({ ok: false, error: "collection_not_found" }, { status: 404 });
  const saved = await db.prepare("SELECT id FROM member_saved_works WHERE id = ? AND member_id = ?").bind(body.savedWorkId, member.id).first();
  if (!saved) return NextResponse.json({ ok: false, error: "saved_work_not_found" }, { status: 404 });
  await db
    .prepare("INSERT INTO member_collection_items (collection_id, saved_work_id) VALUES (?, ?) ON CONFLICT DO NOTHING")
    .bind(body.collectionId, body.savedWorkId)
    .run();
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { collectionId?: string; savedWorkId?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.collectionId || !body.savedWorkId) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  await db
    .prepare(
      "DELETE FROM member_collection_items WHERE collection_id = ? AND saved_work_id = ? AND collection_id IN (SELECT id FROM member_collections WHERE member_id = ?)",
    )
    .bind(body.collectionId, body.savedWorkId, member.id)
    .run();
  return NextResponse.json({ ok: true });
}