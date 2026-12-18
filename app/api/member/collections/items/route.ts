import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";
import { parseSavedMetadata, resolveWorkForLibrary } from "@/lib/member-saved";

export const dynamic = "force-dynamic";

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  const collectionId = readText(request.nextUrl.searchParams.get("collectionId"));
  if (!collectionId) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  try {
    const col = await db
      .prepare("SELECT id FROM member_collections WHERE id = ? AND member_id = ?")
      .bind(collectionId, member.id)
      .first();
    if (!col) return NextResponse.json({ ok: false, error: "collection_not_found" }, { status: 404 });
    const rows = await db
      .prepare(
        "SELECT id, work_key, title, authors, year, url, metadata, added_at FROM member_collection_items WHERE collection_id = ? ORDER BY added_at DESC",
      )
      .bind(collectionId)
      .all();
    const items = (rows.results ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id),
        workKey: String(row.work_key),
        title: String(row.title),
        authors: String(row.authors ?? ""),
        year: row.year === null ? null : Number(row.year),
        url: row.url ? String(row.url) : null,
        metadata: parseSavedMetadata(row.metadata),
        addedAt: String(row.added_at),
      };
    });
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    console.error("EDULIB member collection items list failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "load_failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: {
    collectionId?: unknown;
    workKey?: unknown;
    title?: unknown;
    authors?: unknown;
    year?: unknown;
    url?: unknown;
    metadata?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const collectionId = readText(body.collectionId);
  const workKey = readText(body.workKey);
  const requestedTitle = readText(body.title);
  if (!collectionId || !workKey || workKey.length > 200) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  try {
    const col = await db
      .prepare("SELECT id FROM member_collections WHERE id = ? AND member_id = ?")
      .bind(collectionId, member.id)
      .first();
    if (!col) return NextResponse.json({ ok: false, error: "collection_not_found" }, { status: 404 });

    const resolved = await resolveWorkForLibrary(db, workKey);
    const title = resolved?.title || requestedTitle;
    if (!title) {
      return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
    }
    const authors = resolved?.authors || readText(body.authors);
    const parsedYear = typeof body.year === "number" && Number.isFinite(body.year) ? body.year : null;
    const year = resolved?.year ?? parsedYear;
    const url = resolved?.url || (readText(body.url) || null);
    const metadata = {
      ...parseSavedMetadata(body.metadata),
      ...(resolved?.metadata ?? {}),
    };
    const id = crypto.randomUUID();
    await db
      .prepare(
        "INSERT INTO member_collection_items (id, collection_id, work_key, title, authors, year, url, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (collection_id, work_key) DO NOTHING",
      )
      .bind(id, collectionId, workKey, title, authors, year, url, JSON.stringify(metadata))
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member collection item add failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "item_add_failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { collectionId?: unknown; workKey?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const collectionId = readText(body.collectionId);
  const workKey = readText(body.workKey);
  if (!collectionId || !workKey) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  try {
    const col = await db
      .prepare("SELECT id FROM member_collections WHERE id = ? AND member_id = ?")
      .bind(collectionId, member.id)
      .first();
    if (!col) return NextResponse.json({ ok: false, error: "collection_not_found" }, { status: 404 });
    // Only the collection link is removed; global publication data is never touched.
    await db
      .prepare("DELETE FROM member_collection_items WHERE collection_id = ? AND work_key = ?")
      .bind(collectionId, workKey)
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member collection item delete failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "item_delete_failed" }, { status: 500 });
  }
}
