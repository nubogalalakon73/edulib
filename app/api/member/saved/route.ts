import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";
import { resolveWorkForLibrary, type SavedWorkMetadata } from "@/lib/member-saved";

export const dynamic = "force-dynamic";

function parseMetadata(value: unknown): SavedWorkMetadata {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as SavedWorkMetadata;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as SavedWorkMetadata;
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return {};
}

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

  const items = [];
  for (const r of rows.results ?? []) {
    const row = r as Record<string, unknown>;
    const workKey = String(row.work_key);
    let metadata = parseMetadata(row.metadata);
    let title = String(row.title);
    let authors = String(row.authors ?? "");
    let year = row.year === null ? null : Number(row.year);
    let url = row.url ? String(row.url) : null;

    const needsEnrichment =
      title === workKey || !url || !metadata.abstract || !metadata.sourceId;
    if (needsEnrichment) {
      const resolved = await resolveWorkForLibrary(db, workKey);
      if (resolved) {
        title = resolved.title;
        if (resolved.authors) authors = resolved.authors;
        if (resolved.year !== null) year = resolved.year;
        if (resolved.url) url = resolved.url;
        metadata = { ...metadata, ...resolved.metadata };
        try {
          await db
            .prepare(
              "UPDATE member_saved_works SET title = ?, authors = ?, year = ?, url = ?, metadata = ? WHERE member_id = ? AND work_key = ?",
            )
            .bind(title, authors, year, url, JSON.stringify(metadata), member.id, workKey)
            .run();
        } catch {
          // Keep the enriched response even if the repair update fails.
        }
      }
    }

    items.push({
      id: String(row.id),
      workKey,
      title,
      authors,
      year,
      url,
      metadata,
      notes: row.notes ? String(row.notes) : null,
      savedAt: String(row.saved_at),
    });
  }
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
  const requestedTitle = String(body.title ?? "").trim();
  if (!workKey) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }

  const resolved = await resolveWorkForLibrary(db, workKey);
  const title = resolved?.title || (requestedTitle && requestedTitle !== workKey ? requestedTitle : "");
  if (!title) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  const authors = resolved?.authors || String(body.authors ?? "");
  const year = resolved?.year ?? body.year ?? null;
  const url = resolved?.url || body.url || null;
  const metadata = {
    ...parseMetadata(body.metadata),
    ...(resolved?.metadata ?? {}),
  };

  const id = crypto.randomUUID();
  try {
    await db
      .prepare(
        "INSERT INTO member_saved_works (id, member_id, work_key, title, authors, year, url, metadata, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (member_id, work_key) DO UPDATE SET title = EXCLUDED.title, authors = EXCLUDED.authors, year = EXCLUDED.year, url = EXCLUDED.url, metadata = EXCLUDED.metadata, notes = COALESCE(EXCLUDED.notes, member_saved_works.notes)",
      )
      .bind(id, member.id, workKey, title, authors, year, url, JSON.stringify(metadata), body.notes ?? null)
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
