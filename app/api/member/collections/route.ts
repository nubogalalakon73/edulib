import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 1000;

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  try {
    const rows = await db
      .prepare(
        "SELECT c.id, c.name, c.description, c.created_at, c.updated_at, COUNT(i.id) AS item_count FROM member_collections c LEFT JOIN member_collection_items i ON i.collection_id = c.id WHERE c.member_id = ? GROUP BY c.id, c.name, c.description, c.created_at, c.updated_at ORDER BY c.updated_at DESC",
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
    console.error("EDULIB member collections list failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "load_failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { name?: unknown; description?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const name = readText(body.name);
  if (!name) return NextResponse.json({ ok: false, error: "missing_name" }, { status: 400 });
  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ ok: false, error: "invalid_name" }, { status: 400 });
  }
  const description = readText(body.description) || null;
  if (description && description.length > MAX_DESCRIPTION_LENGTH) {
    return NextResponse.json({ ok: false, error: "invalid_description" }, { status: 400 });
  }
  try {
    const id = crypto.randomUUID();
    await db
      .prepare("INSERT INTO member_collections (id, member_id, name, description) VALUES (?, ?, ?, ?)")
      .bind(id, member.id, name, description)
      .run();
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("EDULIB member collection create failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "create_failed" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { id?: unknown; name?: unknown; description?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const id = readText(body.id);
  if (!id) return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
  const name = readText(body.name);
  if (!name) return NextResponse.json({ ok: false, error: "missing_name" }, { status: 400 });
  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ ok: false, error: "invalid_name" }, { status: 400 });
  }
  const description = readText(body.description) || null;
  if (description && description.length > MAX_DESCRIPTION_LENGTH) {
    return NextResponse.json({ ok: false, error: "invalid_description" }, { status: 400 });
  }
  try {
    const existing = await db
      .prepare("SELECT id FROM member_collections WHERE id = ? AND member_id = ?")
      .bind(id, member.id)
      .first();
    if (!existing) return NextResponse.json({ ok: false, error: "collection_not_found" }, { status: 404 });
    await db
      .prepare(
        "UPDATE member_collections SET name = ?, description = ?, updated_at = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE id = ? AND member_id = ?",
      )
      .bind(name, description, id, member.id)
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member collection update failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "update_failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { id?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const id = readText(body.id);
  if (!id) return NextResponse.json({ ok: false, error: "missing_id" }, { status: 400 });
  try {
    await db.prepare("DELETE FROM member_collections WHERE id = ? AND member_id = ?").bind(id, member.id).run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member collection delete failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "delete_failed" }, { status: 500 });
  }
}
