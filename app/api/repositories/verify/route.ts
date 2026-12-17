import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  if (!db) return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  const result = await db.prepare(
    "SELECT id, repository_name, url, oai_pmh_endpoint FROM repositories WHERE is_demo = 0 AND oai_pmh_endpoint IS NOT NULL ORDER BY repository_name"
  ).all();
  const repositories = (result.results ?? []) as Array<Record<string, unknown>>;
  const checks = await Promise.all(repositories.map(async repository => {
    const endpoint = String(repository.oai_pmh_endpoint);
    try {
      const url = new URL(endpoint);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported protocol");
      url.searchParams.set("verb", "Identify");
      const response = await fetch(url, {
        headers: { Accept: "application/xml, text/xml" },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      const xml = await response.text();
      const valid = response.ok && /<OAI-PMH[\s>]/i.test(xml) && /<Identify[\s>]/i.test(xml);
      return {
        id: repository.id,
        name: repository.repository_name,
        endpoint,
        status: valid ? "responding" : "not_verified",
        httpStatus: response.status,
        protocol: valid ? "OAI-PMH 2.0" : null,
      };
    } catch (error) {
      return {
        id: repository.id,
        name: repository.repository_name,
        endpoint,
        status: "unreachable",
        error: error instanceof Error ? error.message : "request_failed",
      };
    }
  }));
  return NextResponse.json({ ok: true, checkedAt: new Date().toISOString(), checks }, {
    headers: { "Cache-Control": "no-store" },
  });
}
