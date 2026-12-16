import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getRepositorySearchFromDb } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

const FILTER_KEYS = ["type", "province", "country", "subject", "software", "size", "oai"] as const;

/** JSON repository directory endpoint backed by PostgreSQL. */
export async function GET(request: NextRequest) {
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "db_unavailable", message: "DATABASE_URL is not configured." },
      { status: 503 },
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const params: Record<string, string | string[]> = {};
  const q = searchParams.get("q");
  if (q !== null) params.q = q;
  const page = searchParams.get("page");
  if (page !== null) params.page = page;
  const sort = searchParams.get("sort");
  if (sort !== null) params.sort = sort;
  for (const key of FILTER_KEYS) {
    const values = searchParams.getAll(key);
    if (values.length === 1) params[key] = values[0];
    if (values.length > 1) params[key] = values;
  }

  try {
    const result = await getRepositorySearchFromDb(params as any);
    return NextResponse.json(
      {
        ok: true,
        query: result.q,
        page: result.page,
        perPage: result.perPage,
        total: result.total,
        totalPages: result.totalPages,
        items: result.items,
        facets: result.facets,
        activeFilterCount: result.activeFilterCount,
        notice:
          "Repository records come from the EDULIB database. Counts, OAI-PMH endpoints, and harvest dates are demonstration data until verified.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("EDULIB /api/repositories failed", error);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
