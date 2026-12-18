import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  try {
    const rows = await db
      .prepare(
        "SELECT c.id, c.name, c.description, c.created_at, c.updated_at, COUNT(i.saved_work_id) AS item_count FROM member_collections c LEFT JOIN member_collection_items i ON i.collection_id = c.id WHERE c.member_id = ? GROUP BY c.id, c.name, c.description, c.created_at, c.updated_at ORDER BY c.updated_at DESC",
      )
      .bind(member.id)
      .all();
    const items = (rows.results ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id),
        name: String(row.name),
        description: row.description ? String(row.description) : null,
        itemCount: Number(row.item_count ?? 0),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      };
    });
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "list_failed";
    const cause = error instanceof Error && (error as { cause?: unknown }).cause
      ? String((error as { cause?: unknown }).cause instanceof Error ? (error as { cause: Error }).cause.message : (error as { cause?: unknown }).cause)
      : "";
    return NextResponse.json({ ok: false, error: cause ? `${message} :: ${cause}` : message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { name?: string; description?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const name = String(body.name ?? "").trim();
  if (!name) return NextResponse.json({ ok: false, error: "missing_name" }, { status: 400 });
  const id = crypto.randomUUID();
  await db
    .prepare("INSERT INTO member_collections (id, member_id, name, description) VALUES (?, ?, ?, ?)")
    .bind(id, member.id, name, body.description ?? null)
    .run();
  return NextResponse.json({ ok: true, id });
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { id?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.id) return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
  await db.prepare("DELETE FROM member_collections WHERE id = ? AND member_id = ?").bind(body.id, member.id).run();
  return NextResponse.json({ ok: true });
}