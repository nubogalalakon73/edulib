import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth, parseSintaUpload, verifySintaPreviewToken } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { recordAdminAudit } from "@/lib/db/audit";
import { importSintaAccreditations } from "@/lib/db/sinta";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMPORT_ROWS = 5000;

/**
 * Import reviewed Sinta journal accreditation rows into PostgreSQL/Supabase.
 * The exact previewed file must be confirmed with its preview token.
 */
export async function POST(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`sinta-import:${auth.via}`, 5, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }

  const result = await parseSintaUpload(request);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  if (!result.previewToken) {
    return NextResponse.json(
      { ok: false, error: "preview_required" },
      { status: 428, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!verifySintaPreviewToken(result.previewToken, { sha256: result.sha256, filename: result.filename })) {
    return NextResponse.json(
      { ok: false, error: "preview_mismatch" },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (result.confirm !== "1" && result.confirm !== "true") {
    return NextResponse.json(
      { ok: false, error: "confirmation_required" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (result.parsed.rows.length > MAX_IMPORT_ROWS) {
    return NextResponse.json(
      { ok: false, error: "too_many_rows", limit: MAX_IMPORT_ROWS },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable", note: "DATABASE_URL belum diatur." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  try {
    const stats = await importSintaAccreditations(db, result.parsed.rows, {
      filename: result.filename,
      sheetName: result.parsed.sheetName,
      headers: result.parsed.headers,
      skipped: result.parsed.skipped,
      failed: result.parsed.failed,
      errors: result.parsed.errors,
      fileSha256: result.sha256,
      fileSize: result.bytes,
      actor: "admin",
    });
    await recordAdminAudit(db, {
      action: "sinta.import",
      via: auth.via,
      target: stats.batchId,
      status: "ok",
      metadata: {
        filename: stats.filename,
        fileSha256: stats.fileSha256,
        fileSize: stats.fileSize,
        sheetName: stats.sheetName,
        totalRows: stats.totalRows,
        inserted: stats.inserted,
        updated: stats.updated,
        skipped: stats.skipped,
        failed: stats.failed,
        durationMs: stats.durationMs,
      },
    });
    return NextResponse.json(
      {
        ok: true,
        ...stats,
        validRows: result.parsed.rows.length,
        reviewRows: result.parsed.reviewRows,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    const safeMessage = message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-url]").slice(0, 300);
    const dbCode =
      error && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : null;
    console.error("EDULIB /api/admin/sinta/import failed", safeMessage);
    await recordAdminAudit(db, {
      action: "sinta.import",
      via: auth.via,
      target: result.filename,
      status: "failed",
      metadata: { filename: result.filename, fileSha256: result.sha256, detail: safeMessage },
    });
    return NextResponse.json(
      { ok: false, error: "import_failed", detail: safeMessage, dbCode },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
