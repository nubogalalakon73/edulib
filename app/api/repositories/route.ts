import { NextResponse, type NextRequest } from "next/server";
import {
  getActiveProvider,
  ProviderNotConfiguredError,
} from "@/lib/providers";

export const dynamic = "force-dynamic";

const FILTER_KEYS = ["type", "province", "country", "subject", "software", "size"] as const;

/** JSON repository directory endpoint backed by the active provider. */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = (searchParams.get("q") ?? "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const sort = searchParams.get("sort") ?? undefined;

  const filters: Record<string, string | string[]> = {};
  if (sort) filters.sort = sort;
  for (const key of FILTER_KEYS) {
    const values = searchParams.getAll(key);
    if (values.length === 1) filters[key] = values[0];
    if (values.length > 1) filters[key] = values;
  }

  const provider = getActiveProvider();

  try {
    if (!provider.searchRepositories) {
      return NextResponse.json(
        {
          ok: false,
          error: "capability_not_supported",
          message: `Provider ${provider.id} cannot search repositories.`,
        },
        { status: 501 },
      );
    }

    const result = await provider.searchRepositories({ query, page, filters });
    return NextResponse.json(
      {
        ok: true,
        demo: provider.status === "demo",
        provider: { id: provider.id, name: provider.name, status: provider.status },
        query,
        page: result.page,
        perPage: result.perPage,
        total: result.total,
        totalPages: result.totalPages,
        items: result.items,
        notice:
          "Demonstration dataset. Repository counts, OAI-PMH endpoints, and harvest dates are sample data.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) {
      return NextResponse.json(
        {
          ok: false,
          error: "provider_not_configured",
          provider: error.providerId,
          missingEnv: error.missingEnv,
          message: error.message,
        },
        { status: 501 },
      );
    }
    console.error("EDULIB /api/repositories failed", error);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
