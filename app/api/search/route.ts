import { repositoryApiRecord } from "@/lib/repositories/metadata";
import type { Repository } from "@/lib/types";
import { getReferenceWindow, isRecentPublication } from "@/lib/reference-policy";
import { getCatalogMode } from "@/lib/catalog-mode";
import { liveProvider, OPENALEX_MAX_PAGE } from "@/lib/providers/live";
import { NextResponse, type NextRequest } from "next/server";
import {
  getActiveProvider,
  ProviderNotConfiguredError,
  type ProviderSearchResult,
} from "@/lib/providers";

export const dynamic = "force-dynamic";

const FILTER_KEYS = [
  "year",
  "ptype",
  "oa",
  "institution",
  "country",
  "field",
  "source",
  "language",
] as const;

const CATEGORIES = ["works", "authors", "sources", "institutions", "repositories"] as const;
type Category = (typeof CATEGORIES)[number];

/**
 * JSON search endpoint over the active provider. In this preview the active
 * provider is the bundled sample dataset; prepared external connectors return
 * HTTP 501 until an operator configures them.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = (searchParams.get("q") ?? "").trim();
  const category = (searchParams.get("type") ?? "works") as Category;
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  if (!CATEGORIES.includes(category)) {
    return NextResponse.json(
      { ok: false, error: "invalid_category", allowed: CATEGORIES },
      { status: 400 },
    );
  }

  if (query.length > 500 || page > OPENALEX_MAX_PAGE) return NextResponse.json({ ok: false, error: "invalid_search_bounds" }, { status: 400 });
  const filters: Record<string, string | string[]> = {};
  for (const key of FILTER_KEYS) {
    const values = searchParams.getAll(key);
    if (values.length === 1) filters[key] = values[0];
    if (values.length > 1) filters[key] = values;
  }

  if (category === "works" && searchParams.getAll("year").some(year => !isRecentPublication(year))) {
    return NextResponse.json({ ok: false, error: "year_outside_reference_window", message: `Referensi hanya tersedia untuk ${getReferenceWindow().label}.`, referenceWindow: getReferenceWindow() }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const provider = (await getCatalogMode()) === "database" ? getActiveProvider() : liveProvider;

  try {
    let result: ProviderSearchResult<unknown> | null = null;
    const providerQuery = { query, page, filters };

    if (category === "works") {
      result = await provider.searchWorks(providerQuery);
    } else if (category === "authors" && provider.searchAuthors) {
      result = await provider.searchAuthors(providerQuery);
    } else if (category === "sources" && provider.searchSources) {
      result = await provider.searchSources(providerQuery);
    } else if (category === "institutions" && provider.searchInstitutions) {
      result = await provider.searchInstitutions(providerQuery);
    } else if (category === "repositories" && provider.searchRepositories) {
      result = await provider.searchRepositories(providerQuery);
    }

    // Directory endpoints match the live search pages: use OpenAlex when it
    // returns results, and keep local matches as the fallback.
    if (provider.id === "db" && (category === "authors" || category === "sources" || category === "institutions")) {
      try {
        let liveDirectory: ProviderSearchResult<unknown> | null = null;
        if (category === "authors" && liveProvider.searchAuthors) liveDirectory = await liveProvider.searchAuthors(providerQuery);
        else if (category === "sources" && liveProvider.searchSources) liveDirectory = await liveProvider.searchSources(providerQuery);
        else if (category === "institutions" && liveProvider.searchInstitutions) liveDirectory = await liveProvider.searchInstitutions(providerQuery);
        const isLiveDirectory = (liveDirectory as { dataMode?: string } | null)?.dataMode === "live";
        if (liveDirectory && isLiveDirectory && liveDirectory.total > 0) result = liveDirectory;
      } catch {
        // Keep the database result when live directory search fails.
      }
    }

    // When the local database has no match, use live OpenAlex (or the next
    // configured live provider) so the API key is actually exercised.
    if (provider.id === "db" && query && result && result.total === 0) {
      try {
        let liveResult: ProviderSearchResult<unknown> | null = null;
        if (category === "works") liveResult = await liveProvider.searchWorks(providerQuery);
        else if (category === "authors" && liveProvider.searchAuthors) liveResult = await liveProvider.searchAuthors(providerQuery);
        else if (category === "sources" && liveProvider.searchSources) liveResult = await liveProvider.searchSources(providerQuery);
        else if (category === "institutions" && liveProvider.searchInstitutions) liveResult = await liveProvider.searchInstitutions(providerQuery);
        else if (category === "repositories" && liveProvider.searchRepositories) liveResult = await liveProvider.searchRepositories(providerQuery);
        if (liveResult && liveResult.total > 0) result = liveResult;
      } catch {
        // Keep the database response when live fallback fails.
      }
    }

    if (!result) {
      return NextResponse.json(
        {
          ok: false,
          error: "capability_not_supported",
          message: `Provider ${provider.id} cannot search ${category} in this preview.`,
        },
        { status: 501 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        demo: result.demo,
        provider: { id: result.provider, name: result.provider, status: provider.status },
        mode: result.provider === "catalog-snapshot" ? "real-snapshot" : "live-or-database",
        query,
        referenceWindow: getReferenceWindow(),
        category,
        page: result.page,
        perPage: result.perPage,
        total: result.total,
        totalPages: result.totalPages,
        items: category === "repositories" ? (result.items as Repository[]).map(repositoryApiRecord) : result.items,
        notice: result.demo
          ? "Demonstration dataset. Records are sample data, not live scholarly metadata."
          : (result as { sourceNotice?: string }).sourceNotice ?? "Metadata nyata; lihat provenance setiap record.",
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
    console.error("EDULIB /api/search failed", error);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
