import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

const MAX_QUERY_LENGTH = 200;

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
        "SELECT id, query, result_count, searched_at FROM member_search_history WHERE member_id = ? ORDER BY searched_at DESC LIMIT 50",
      )
      .bind(member.id)
      .all();
    const items = (rows.results ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id),
        query: String(row.query ?? ""),
        resultCount: Number(row.result_count ?? 0),
        filters: {},
        searchedAt: String(row.searched_at),
      };
    });
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    console.error("EDULIB member history list failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "load_failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { query?: unknown; filters?: unknown; resultCount?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const query = readText(body.query);
  if (!query) return NextResponse.json({ ok: false, error: "missing_query" }, { status: 400 });
  if (query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ ok: false, error: "invalid_query" }, { status: 400 });
  }
  const rawCount = typeof body.resultCount === "number" && Number.isFinite(body.resultCount)
    ? Math.floor(body.resultCount)
    : 0;
  const resultCount = Math.min(Math.max(rawCount, 0), 1000000);
  try {
    const id = crypto.randomUUID();
    await db
      .prepare("INSERT INTO member_search_history (id, member_id, query, result_count) VALUES (?, ?, ?, ?)")
      .bind(id, member.id, query, resultCount)
      .run();
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("EDULIB member history record failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { id?: unknown; all?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const id = readText(body.id);
  try {
    if (body.all === true) {
      await db.prepare("DELETE FROM member_search_history WHERE member_id = ?").bind(member.id).run();
    } else if (id) {
      await db.prepare("DELETE FROM member_search_history WHERE id = ? AND member_id = ?").bind(id, member.id).run();
    } else {
      return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member history delete failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "delete_failed" }, { status: 500 });
  }
}
