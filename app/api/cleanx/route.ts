import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "no_db" }, { status: 503 });
  // Remove test member account and cascading data.
  const row = (await db.prepare("SELECT id FROM members WHERE email = ?").bind("buffy-test-7@example.com").first()) as { id?: string } | null;
  if (row?.id) {
    await db.prepare("DELETE FROM member_search_history WHERE member_id = ?").bind(row.id).run();
    await db.prepare("DELETE FROM member_collection_items WHERE collection_id IN (SELECT id FROM member_collections WHERE member_id = ?)").bind(row.id).run();
    await db.prepare("DELETE FROM member_collections WHERE member_id = ?").bind(row.id).run();
    await db.prepare("DELETE FROM member_saved_works WHERE member_id = ?").bind(row.id).run();
    await db.prepare("DELETE FROM member_sessions WHERE member_id = ?").bind(row.id).run();
    await db.prepare("DELETE FROM members WHERE id = ?").bind(row.id).run();
  }
  return NextResponse.json({ ok: true, removed: Boolean(row?.id) });
}