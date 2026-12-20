import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { recordAdminAudit } from "@/lib/db/audit";
import { listMembersForExport, type MemberPeriod } from "@/lib/db/members-admin";
import { buildMembersXml, buildMembersXlsx, type MemberExportFormat } from "@/lib/member-export";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function exportFilename(format: MemberExportFormat, exportedAt: string): string {
  const stamp = exportedAt.replace(/[-: ]/g, "").slice(0, 14);
  return `edulib-members-${stamp}.${format}`;
}

/** Download all members that match the current filters as Excel (.xlsx) or XML. */
export async function GET(request: NextRequest) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`admin-members-export:${auth.via}`, 10, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" },
      },
    );
  }
  const params = request.nextUrl.searchParams;
  const formatParam = (params.get("format") ?? "xlsx").trim().toLowerCase();
  const format: MemberExportFormat | null =
    formatParam === "xlsx" || formatParam === "excel"
      ? "xlsx"
      : formatParam === "xml"
        ? "xml"
        : null;
  if (!format) {
    return NextResponse.json(
      { ok: false, error: "invalid_format", note: "Format yang didukung: xlsx, excel, xml." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable", note: "DATABASE_URL belum diatur." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const statusParam = params.get("status");
  const status = statusParam === "active" || statusParam === "suspended" ? statusParam : "all";
  const periodParam = params.get("period");
  const period: MemberPeriod =
    periodParam === "7d" || periodParam === "30d" || periodParam === "90d" || periodParam === "365d"
      ? periodParam
      : "all";
  const q = params.get("q") ?? "";
  try {
    const data = await listMembersForExport(db, { q, status, period });
    const filename = exportFilename(format, data.generatedAt);
    const headers = {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
    };
    await recordAdminAudit(db, {
      action: "member.export",
      via: auth.via,
      target: "members",
      status: "ok",
      metadata: {
        format,
        rowCount: data.total,
        filters: data.filters,
      },
    });
    if (format === "xml") {
      const body = buildMembersXml(data.rows, {
        exportedAt: data.generatedAt,
        filters: data.filters,
      });
      return new NextResponse(body, {
        status: 200,
        headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" },
      });
    }
    const body = new Uint8Array(buildMembersXlsx(data.rows));
    return new NextResponse(body, {
      status: 200,
      headers: {
        ...headers,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (error) {
    console.error("EDULIB /api/admin/members/export failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { ok: false, error: "export_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
