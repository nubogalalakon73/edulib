import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "no_db" }, { status: 503 });
  const tables = ["member_collections", "member_collection_items", "member_saved_works", "member_search_history", "member_sessions", "members"];
  const out: Record<string, string[]> = {};
  for (const t of tables) {
    const res = await db.prepare(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ? ORDER BY ordinal_position",
    ).bind(t).all();
    out[t] = (res.results ?? []).map((r) => String((r as Record<string, unknown>).column_name));
  }
  return NextResponse.json({ ok: true, columns: out });
}