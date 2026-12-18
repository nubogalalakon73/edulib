import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getMemberFromRequest } from "@/lib/member-auth";
import { parseSavedMetadata, resolveWorkForLibrary, type SavedWorkMetadata } from "@/lib/member-saved";

export const dynamic = "force-dynamic";

const MAX_NOTE_LENGTH = 2000;

function parseMetadata(value: unknown): SavedWorkMetadata {
  return parseSavedMetadata(value);
}

function maskText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

export async function GET(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  try {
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
  } catch (error) {
    console.error("EDULIB member saved list failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "load_failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { workKey?: unknown; title?: unknown; authors?: unknown; year?: unknown; url?: unknown; metadata?: unknown; notes?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const workKey = maskText(body.workKey);
  const requestedTitle = maskText(body.title);
  if (!workKey || workKey.length > 200) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  let notes: string | null = null;
  if (body.notes !== undefined && body.notes !== null) {
    if (typeof body.notes !== "string") {
      return NextResponse.json({ ok: false, error: "invalid_notes" }, { status: 400 });
    }
    const trimmed = body.notes.trim();
    if (trimmed.length > MAX_NOTE_LENGTH) {
      return NextResponse.json({ ok: false, error: "invalid_notes" }, { status: 400 });
    }
    notes = trimmed || null;
  }

  try {
    const resolved = await resolveWorkForLibrary(db, workKey);
    const title = resolved?.title || (requestedTitle && requestedTitle !== workKey ? requestedTitle : "");
    if (!title) {
      return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
    }
    const authors = resolved?.authors || maskText(body.authors);
    const parsedYear = typeof body.year === "number" && Number.isFinite(body.year) ? body.year : null;
    const year = resolved?.year ?? parsedYear;
    const url = resolved?.url || (typeof body.url === "string" ? body.url.trim() || null : null);
    const metadata = {
      ...parseMetadata(body.metadata),
      ...(resolved?.metadata ?? {}),
    };

    const id = crypto.randomUUID();
    await db
      .prepare(
        "INSERT INTO member_saved_works (id, member_id, work_key, title, authors, year, url, metadata, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (member_id, work_key) DO UPDATE SET title = EXCLUDED.title, authors = EXCLUDED.authors, year = EXCLUDED.year, url = EXCLUDED.url, metadata = EXCLUDED.metadata, notes = COALESCE(EXCLUDED.notes, member_saved_works.notes)",
      )
      .bind(id, member.id, workKey, title, authors, year, url, JSON.stringify(metadata), notes)
      .run();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member save work failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { id?: unknown; workKey?: unknown; notes?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const id = maskText(body.id);
  const workKey = maskText(body.workKey);
  if (!id && !workKey) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  if (body.notes === undefined || (body.notes !== null && typeof body.notes !== "string")) {
    return NextResponse.json({ ok: false, error: "invalid_notes" }, { status: 400 });
  }
  const trimmed = body.notes === null ? "" : body.notes.trim();
  if (trimmed.length > MAX_NOTE_LENGTH) {
    return NextResponse.json({ ok: false, error: "invalid_notes" }, { status: 400 });
  }
  const notes = trimmed || null;
  try {
    if (id) {
      await db
        .prepare("UPDATE member_saved_works SET notes = ? WHERE id = ? AND member_id = ?")
        .bind(notes, id, member.id)
        .run();
    } else {
      await db
        .prepare("UPDATE member_saved_works SET notes = ? WHERE work_key = ? AND member_id = ?")
        .bind(notes, workKey, member.id)
        .run();
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member saved note update failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const member = await getMemberFromRequest(request);
  if (!member) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  let body: { workKey?: unknown; id?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const id = maskText(body.id);
  const workKey = maskText(body.workKey);
  if (!id && !workKey) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  try {
    if (workKey) {
      await db.prepare("DELETE FROM member_saved_works WHERE member_id = ? AND work_key = ?").bind(member.id, workKey).run();
    } else {
      await db.prepare("DELETE FROM member_saved_works WHERE member_id = ? AND id = ?").bind(member.id, id).run();
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("EDULIB member unsave work failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "delete_failed" }, { status: 500 });
  }
}
