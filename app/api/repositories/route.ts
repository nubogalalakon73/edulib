import { repositoryApiRecord } from "@/lib/repositories/metadata";
import { getReferenceWindow } from "@/lib/reference-policy";
import { NextResponse, type NextRequest } from "next/server";
import { getRepositorySearchFromDb } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

const FILTER_KEYS = ["type", "province", "country", "subject", "software", "size", "oai"] as const;

/** JSON repository directory endpoint backed by PostgreSQL. */
export async function GET(request: NextRequest) {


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
    const result = await getRepositorySearchFromDb(params);
    return NextResponse.json(
      {
        ok: true,
        referenceWindow: getReferenceWindow(),
        countScope: "reference-window",
        query: result.q,
        page: result.page,
        perPage: result.perPage,
        total: result.total,
        totalPages: result.totalPages,
        items: result.items.map(repositoryApiRecord),
        facets: result.facets,
        activeFilterCount: result.activeFilterCount,
        notice:
          "Repository counters and size filters use the stated five-publication-year window. OpenAlex counts are provider index metadata, not verified full-text harvest totals. OAI-PMH remains unverified.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("EDULIB /api/repositories failed", error);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
