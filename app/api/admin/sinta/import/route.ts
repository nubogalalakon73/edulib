import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth, parseSintaUpload } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { importSintaAccreditations } from "@/lib/db/sinta";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Import Sinta journal accreditation rows into PostgreSQL/Supabase. */
export async function POST(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const result = await parseSintaUpload(request);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable", note: "DATABASE_URL belum diatur." },
      { status: 503 },
    );
  }
  const MAX_IMPORT_ROWS = 5000;
  if (result.parsed.rows.length > MAX_IMPORT_ROWS) {
    return NextResponse.json(
      { ok: false, error: "too_many_rows", limit: MAX_IMPORT_ROWS },
      { status: 413 },
    );
  }
  try {
    const stats = await importSintaAccreditations(db, result.parsed.rows, {
      filename: result.filename,
      skipped: result.parsed.skipped,
      errors: result.parsed.errors,
    });
    return NextResponse.json(
      { ok: true, ...stats, validRows: result.parsed.rows.length },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    const dbCode =
      error && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : null;
    console.error("EDULIB /api/admin/sinta/import failed", message);
    return NextResponse.json(
      { ok: false, error: "import_failed", detail: message.slice(0, 300), dbCode },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
