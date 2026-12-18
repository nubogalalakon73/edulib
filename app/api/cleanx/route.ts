import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "no_db" }, { status: 503 });
  await db.exec("DELETE FROM sinta_journal_accreditations");
  await db.exec("DELETE FROM sinta_import_runs");
  return NextResponse.json({ ok: true });
}