import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  const rows = await db
    .prepare(
      "SELECT id, query, searched_at FROM member_search_history WHERE member_id = ? ORDER BY searched_at DESC LIMIT 50",
    )
    .bind(member.id)
    .all();
  const items = (rows.results ?? []).map((r) => {
    const row = r as Record<string, unknown>;
    return {
      id: String(row.id),
      query: String(row.query ?? ""),
      filters: {},
      searchedAt: String(row.searched_at),
    };
  });
  return NextResponse.json({ ok: true, items });
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { query?: string; filters?: unknown; resultCount?: number };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const query = String(body.query ?? "").trim();
  if (!query) return NextResponse.json({ ok: false, error: "missing_query" }, { status: 400 });
  const id = crypto.randomUUID();
  await db
    .prepare("INSERT INTO member_search_history (id, member_id, query, result_count) VALUES (?, ?, ?, ?)")
    .bind(id, member.id, query, Number(body.resultCount ?? 0))
    .run();
  return NextResponse.json({ ok: true, id });
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { id?: string; all?: boolean };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (body.all) {
    await db.prepare("DELETE FROM member_search_history WHERE member_id = ?").bind(member.id).run();
  } else if (body.id) {
    await db.prepare("DELETE FROM member_search_history WHERE id = ? AND member_id = ?").bind(body.id, member.id).run();
  } else {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}