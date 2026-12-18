import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: {
    collectionId?: string;
    workKey?: string;
    title?: string;
    authors?: string;
    year?: number | null;
    url?: string | null;
    metadata?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.collectionId || !body.workKey || !body.title) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  try {
    const col = await db
      .prepare("SELECT id FROM member_collections WHERE id = ? AND member_id = ?")
      .bind(body.collectionId, member.id)
      .first();
    if (!col) return NextResponse.json({ ok: false, error: "collection_not_found" }, { status: 404 });
    const id = crypto.randomUUID();
    await db
      .prepare(
        "INSERT INTO member_collection_items (id, collection_id, work_key, title, authors, year, url, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (collection_id, work_key) DO NOTHING",
      )
      .bind(
        id,
        body.collectionId,
        String(body.workKey).trim(),
        String(body.title).trim(),
        String(body.authors ?? ""),
        body.year ?? null,
        body.url ?? null,
        JSON.stringify(body.metadata ?? {}),
      )
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "item_add_failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { collectionId?: string; workKey?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.collectionId || !body.workKey) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  try {
    await db
      .prepare(
        "DELETE FROM member_collection_items WHERE collection_id = ? AND work_key = ? AND collection_id IN (SELECT id FROM member_collections WHERE member_id = ?)",
      )
      .bind(body.collectionId, body.workKey, member.id)
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "item_delete_failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}