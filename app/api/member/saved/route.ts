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
      "SELECT id, work_key, title, authors, year, url, metadata, notes, saved_at FROM member_saved_works WHERE member_id = ? ORDER BY saved_at DESC",
    )
    .bind(member.id)
    .all();
  const items = (rows.results ?? []).map((r) => {
    const row = r as Record<string, unknown>;
    let metadata: unknown = {};
    try { metadata = JSON.parse(String(row.metadata ?? "{}")); } catch { metadata = {}; }
    return {
      id: String(row.id),
      workKey: String(row.work_key),
      title: String(row.title),
      authors: String(row.authors ?? ""),
      year: row.year === null ? null : Number(row.year),
      url: row.url ? String(row.url) : null,
      metadata,
      notes: row.notes ? String(row.notes) : null,
      savedAt: String(row.saved_at),
    };
  });
  return NextResponse.json({ ok: true, items });
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { workKey?: string; title?: string; authors?: string; year?: number | null; url?: string | null; metadata?: unknown; notes?: string | null };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const workKey = String(body.workKey ?? "").trim();
  const title = String(body.title ?? "").trim();
  if (!workKey || !title) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  const id = crypto.randomUUID();
  const metadata = JSON.stringify(body.metadata ?? {});
  try {
    await db
      .prepare(
        "INSERT INTO member_saved_works (id, member_id, work_key, title, authors, year, url, metadata, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (member_id, work_key) DO UPDATE SET title = EXCLUDED.title, authors = EXCLUDED.authors, year = EXCLUDED.year, url = EXCLUDED.url, metadata = EXCLUDED.metadata, notes = COALESCE(EXCLUDED.notes, member_saved_works.notes)",
      )
      .bind(id, member.id, workKey, title, String(body.authors ?? ""), body.year ?? null, body.url ?? null, metadata, body.notes ?? null)
      .run();
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { workKey?: string; id?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (body.workKey) {
    await db.prepare("DELETE FROM member_saved_works WHERE member_id = ? AND work_key = ?").bind(member.id, body.workKey).run();
  } else if (body.id) {
    await db.prepare("DELETE FROM member_saved_works WHERE member_id = ? AND id = ?").bind(member.id, body.id).run();
  } else {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}