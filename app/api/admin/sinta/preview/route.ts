import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth, parseSintaUpload } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Parse an uploaded Sinta accreditation workbook without writing to the database. */
export async function POST(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const result = await parseSintaUpload(request);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  const { parsed } = result;
  return NextResponse.json(
    {
      ok: true,
      filename: result.filename,
      sheetName: parsed.sheetName,
      headers: parsed.headers,
      detectedColumns: parsed.detectedColumns,
      totalDataRows: parsed.totalDataRows,
      validRows: parsed.rows.length,
      skipped: parsed.skipped,
      errors: parsed.errors,
      preview: parsed.rows.slice(0, 50).map((row) => ({
        journalName: row.journalName,
        issn: row.issn,
        eissn: row.eissn,
        rank: row.rank,
        decreeNumber: row.decreeNumber,
        decreeYear: row.decreeYear,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
