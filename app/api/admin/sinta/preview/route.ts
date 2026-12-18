import { NextResponse, type NextRequest } from "next/server";
import {
  checkAdminAuth,
  createSintaPreviewToken,
  parseSintaUpload,
  SINTA_PREVIEW_TOKEN_TTL_SECONDS,
} from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { recordAdminAudit } from "@/lib/db/audit";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Parse an uploaded Sinta accreditation workbook without writing catalogue rows.
 * A successful preview returns a short-lived token bound to this exact file.
 */
export async function POST(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`sinta-preview:${auth.via}`, 20, 60_000);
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
  const { parsed } = result;
  const previewToken = createSintaPreviewToken({ sha256: result.sha256, filename: result.filename });
  if (!previewToken) {
    return NextResponse.json(
      { ok: false, error: "preview_token_unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const db = await getDb();
  if (db) {
    await recordAdminAudit(db, {
      action: "sinta.preview",
      via: auth.via,
      target: result.filename,
      status: "ok",
      metadata: {
        sha256: result.sha256,
        bytes: result.bytes,
        sheet: parsed.sheetName,
        validRows: parsed.rows.length,
        reviewRows: parsed.reviewRows,
        skipped: parsed.skipped,
        failed: parsed.failed,
      },
    });
  }

  return NextResponse.json(
    {
      ok: true,
      filename: result.filename,
      sha256: result.sha256,
      sheetName: parsed.sheetName,
      headers: parsed.headers,
      detectedColumns: parsed.detectedColumns,
      totalDataRows: parsed.totalDataRows,
      validRows: parsed.rows.length,
      skipped: parsed.skipped,
      failed: parsed.failed,
      reviewRows: parsed.reviewRows,
      errors: parsed.errors,
      previewToken,
      previewExpiresInSeconds: SINTA_PREVIEW_TOKEN_TTL_SECONDS,
      preview: parsed.rows.slice(0, 50).map((row) => ({
        journalName: row.journalName,
        issn: row.issn,
        eissn: row.eissn,
        rank: row.rank,
        decreeNumber: row.decreeNumber,
        decreeYear: row.decreeYear,
        sourceUrl: row.sourceUrl,
        warnings: row.warnings,
        needsReview: row.needsReview,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
