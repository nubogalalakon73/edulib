import { Fragment } from "react";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { pickCreative, type SponsorContext } from "@/lib/marketing";
import type { LiveSearchResult } from "@/lib/providers/live";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchX } from "lucide-react";
import { CompactSearchForm } from "@/components/search-form";
import { SortSelect } from "@/components/sort-select";
import { Pagination } from "@/components/pagination";
import { WorkFilters } from "@/components/work-filters";
import { SearchHistoryRecorder } from "@/components/search-history-recorder";
import { EntityFilters, type EntityFilterGroup } from "@/components/entity-filters";
import { WorkCard } from "@/components/work-card";
import {
  AuthorResultCard,
  InstitutionResultCard,
  SourceResultCard,
} from "@/components/entity-cards";
import { getI18n } from "@/lib/i18n";
import { format, resultWord } from "@/lib/i18n";
import {
  compactHref,
  getAuthorSearch,
  getInstitutionSearch,
  getSourceSearch,
  getWorkSearch,
  paramValues,
  searchAuthorsBase,
  searchInstitutionsBase,
  searchRepositoriesBase,
  searchSourcesBase,
  searchWorksBase,
  toWorkCardData,
  type EntityFacetOption,
  type EntitySort,
  type SearchCategory,
  type WorkSort,
} from "@/lib/queries";
import {
  getAuthorSearchFromDb,
  getInstitutionSearchFromDb,
  getSearchCountsFromDb,
  getSourceSearchFromDb,
  getWorkSearchFromDb,
} from "@/lib/db/search";
import { pageMetadata } from "@/lib/seo";
import { getReferenceWindow } from "@/lib/reference-policy";
import { getDb } from "@/lib/db";
import { getSintaAccreditationsForIssns } from "@/lib/db/sinta";
import type { SearchParams } from "@/lib/types";

interface SearchPageProps {
  searchParams: Promise<SearchParams>;
}

const SEARCH_CATEGORIES: SearchCategory[] = [
  "works",
  "authors",
  "sources",
  "institutions",
];

function resolveCategory(raw: string): SearchCategory {
  if (raw === "authors" || raw === "sources" || raw === "institutions" || raw === "repositories") {
    return raw;
  }
  return "works";
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const { locale, t } = await getI18n();
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "";
  return pageMetadata({
    locale,
    title: q ? format(t.search.titleQuery, { query: q }) : t.search.titleAll,
    description: t.search.description,
    path: "/search",
    noIndex: true,
  });
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const { locale, t } = await getI18n();
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "";
  const rawCategory = (Array.isArray(params.type) ? params.type[0] : params.type) ?? "works";
  const category = resolveCategory(rawCategory);

  if (rawCategory === "theses") {
    redirect(compactHref("/skripsi", { q: q || undefined }));
  }
  if (category === "repositories") {
    redirect(compactHref("/repositories", { q: q || undefined }));
  }

  // Database first (PostgreSQL). The bundled dataset is only an explicit
  // fallback when DATABASE_URL is not configured.
  const dbCounts = await getSearchCountsFromDb(q);
  const baseCounts: Record<SearchCategory, number> = dbCounts ?? {
    works: searchWorksBase(q).length,
    authors: searchAuthorsBase(q).length,
    sources: searchSourcesBase(q).length,
    institutions: searchInstitutionsBase(q).length,
    repositories: searchRepositoriesBase(q).length,
  };

  const dbWorksResult = category === "works" ? await getWorkSearchFromDb(params) : null;
  const dbAuthorsResult = category === "authors" ? await getAuthorSearchFromDb(params) : null;
  const dbSourcesResult = category === "sources" ? await getSourceSearchFromDb(params) : null;
  const dbInstitutionsResult =
    category === "institutions" ? await getInstitutionSearchFromDb(params) : null;

  const worksResult = dbWorksResult ?? (category === "works" ? getWorkSearch(params) : null);
  const liveInfo = dbWorksResult as LiveSearchResult | null;
  if (dbWorksResult) baseCounts.works = dbWorksResult.total;
  if (dbSourcesResult) baseCounts.sources = dbSourcesResult.total;
  if (dbAuthorsResult) baseCounts.authors = dbAuthorsResult.total;
  if (dbInstitutionsResult) baseCounts.institutions = dbInstitutionsResult.total;
  const authorsResult =
    dbAuthorsResult ?? (category === "authors" ? getAuthorSearch(params) : null);
  const sourcesResult =
    dbSourcesResult ?? (category === "sources" ? getSourceSearch(params) : null);
  const institutionsResult =
    dbInstitutionsResult ??
    (category === "institutions" ? getInstitutionSearch(params) : null);
  const sintaMap =
    category === "sources" && sourcesResult?.items?.length
      ? await (async () => {
          const db = await getDb();
          if (!db) return new Map();
          return getSintaAccreditationsForIssns(
            db,
            sourcesResult.items.map((s) => ({ issn: s.issn, eissn: s.eissn })),
          );
        })()
      : new Map();
  const usingDb = Boolean(
    dbCounts || dbWorksResult || dbAuthorsResult || dbSourcesResult || dbInstitutionsResult,
  );
  const entityInfo = (dbWorksResult ?? dbSourcesResult ?? dbAuthorsResult ?? dbInstitutionsResult) as
    | { providerName?: string; sourceNotice?: string }
    | null;
  // Context-matched promotion: the query is matched here on the server and only
  // the creative id travels in the referral link.
  const sponsorContext: SponsorContext = category;
  const inlinePromotion = <div className="my-6"><SponsoredBanner t={t} placement="search-results" variant="inline" creative={pickCreative(sponsorContext, { query: q })} /></div>;

  const total =
    worksResult?.total ??
    authorsResult?.total ??
    sourcesResult?.total ??
    institutionsResult?.total ??
    0;
  const page = worksResult?.page ?? authorsResult?.page ?? sourcesResult?.page ?? institutionsResult?.page ?? 1;
  const totalPages =
    worksResult?.totalPages ??
    authorsResult?.totalPages ??
    sourcesResult?.totalPages ??
    institutionsResult?.totalPages ??
    1;

  const categoryTabs: SearchCategory[] = [...SEARCH_CATEGORIES, "repositories"];
  const tabHref = (key: SearchCategory) =>
    key === "repositories"
      ? compactHref("/repositories", { q: q || undefined })
      : compactHref("/search", { q: q || undefined, type: key });

  const summary = q
    ? format(t.search.resultSummary, { count: total, word: resultWord(total, t), query: q })
    : format(t.search.resultSummaryAll, { count: total, word: resultWord(total, t) });

  const activeFilterCount = worksResult?.activeFilterCount ?? 0;
  const sortValue = worksResult
    ? worksResult.sort
    : category === "authors" || category === "sources" || category === "institutions"
      ? ((Array.isArray(params.sort) ? params.sort[0] : params.sort) === "alphabetical"
          ? "alphabetical"
          : "relevance")
      : "relevance";

  const sortOptions =
    category === "works"
      ? (["relevance", "newest", "oldest", "cited"] as WorkSort[]).map((value) => ({
          value,
          label: t.sort[value],
        }))
      : (["relevance", "alphabetical"] as EntitySort[]).map((value) => ({
          value,
          label: t.sort[value],
        }));

  const countryDisplay = (() => {
    try {
      return new Intl.DisplayNames([locale === "id" ? "id-ID" : "en"], { type: "region" });
    } catch {
      return null;
    }
  })();
  const countryLabel = (code: string) => countryDisplay?.of(code) ?? code;
  const institutionTypeLabels: Record<string, string> = locale === "id"
    ? {
        education: "Universitas",
        government: "Lembaga pemerintah",
        facility: "Fasilitas riset",
        healthcare: "Rumah sakit",
        company: "Perusahaan",
        nonprofit: "Nirlaba",
        archive: "Arsip",
        funder: "Pendana",
        other: "Lainnya",
      }
    : {
        education: "University",
        government: "Government",
        facility: "Research facility",
        healthcare: "Healthcare",
        company: "Company",
        nonprofit: "Nonprofit",
        archive: "Archive",
        funder: "Funder",
        other: "Other",
      };
  const institutionTypeLabel = (value: string) => institutionTypeLabels[value] ?? value;
  const facetOptions = (
    facets: EntityFacetOption[] | undefined,
    selected: string[],
    limit: number,
    labelFor: (value: string) => string,
    defaults: string[] = [],
  ): Array<{ value: string; label: string; count?: number }> => {
    const options = facets && facets.length > 0
      ? facets.map((item) => ({
          value: item.value,
          label: labelFor(item.value) || item.label || item.value,
          count: item.count,
        }))
      : defaults.map((value) => ({ value, label: labelFor(value), count: 0 }));
    const result = options.slice(0, limit);
    const selectedValues = [...new Set(selected)];
    for (const value of selectedValues) {
      if (result.some((item) => item.value === value)) continue;
      const found = options.find((item) => item.value === value);
      result.push(found ?? { value, label: labelFor(value), count: 0 });
    }
    return result;
  };
  const sourceSelectedCountries = paramValues(params, "country").map((value) => value.toUpperCase());
  const institutionSelectedTypes = paramValues(params, "itype");
  const institutionSelectedCountries = paramValues(params, "country").map((value) => value.toUpperCase());
  const sourceOaCount = sourcesResult?.facets?.oa?.find((item) => item.value === "1")?.count;
  const sourceDoajCount = sourcesResult?.facets?.doaj?.find((item) => item.value === "1")?.count;

  const entityFilterGroups: EntityFilterGroup[] =
    category === "sources"
      ? [
          {
            name: "oa",
            title: t.filters.openAccess,
            items: [{ value: "1", label: locale === "id" ? "Akses terbuka" : "Open access", count: sourceOaCount }],
          },
          {
            name: "doaj",
            title: locale === "id" ? "Indeks" : "Index",
            items: [{ value: "1", label: "DOAJ", count: sourceDoajCount }],
          },
          {
            name: "country",
            title: t.filters.country,
            items: facetOptions(sourcesResult?.facets?.countries, sourceSelectedCountries, 10, countryLabel, ["ID"]),
          },
        ]
      : category === "authors"
        ? [
            {
              name: "country",
              title: t.filters.country,
              items: [{ value: "ID", label: locale === "id" ? "Afiliasi: Indonesia" : "Affiliation: Indonesia" }],
            },
            {
              name: "orcid",
              title: locale === "id" ? "Profil" : "Profile",
              items: [{ value: "1", label: locale === "id" ? "Punya ORCID" : "Has ORCID" }],
            },
          ]
        : category === "institutions"
          ? [
              {
                name: "itype",
                title: t.filters.institutionType,
                items: facetOptions(
                  institutionsResult?.facets?.types,
                  institutionSelectedTypes,
                  9,
                  institutionTypeLabel,
                  ["education", "government", "healthcare", "facility", "company", "nonprofit", "archive", "other"],
                ),
              },
              {
                name: "country",
                title: t.filters.country,
                items: facetOptions(institutionsResult?.facets?.countries, institutionSelectedCountries, 10, countryLabel, ["ID"]),
              },
            ]
          : [];
  const showFilters = Boolean(worksResult) || entityFilterGroups.length > 0;

  let emptyHref = `/search?type=${category}`;
  let emptyLabel: string = t.common.clearAll;
  if (category === "works") {
    if (activeFilterCount > 0) {
      emptyHref = compactHref("/search", { q: q || undefined, type: "works" });
      emptyLabel = t.search.clearFilters;
    } else {
      emptyHref = "/search?type=works";
      emptyLabel = t.search.browseAll;
    }
  }

  return (
    <>
      <SearchHistoryRecorder query={q} />
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-6 sm:py-8">
          <p className="eyebrow">{t.search.eyebrow}</p>
          <h1 className="mt-2.5 text-balance text-[24px] font-bold tracking-[-0.04em] text-ink sm:text-[28px] font-heading">
            {q ? format(t.search.titleQuery, { query: q }) : t.search.titleAll}
          </h1>

          <div className="mt-5 max-w-3xl">
            <CompactSearchForm
              action="/search"
              defaultValue={q}
              placeholder={t.common.searchPlaceholder}
              buttonLabel={t.search.searchButton}
              ariaLabel={t.common.searchAria}
              hidden={{ type: category }}
            />
          </div>

          <nav aria-label={t.search.tabsLabel} className="mt-4">
            <ul className="flex flex-wrap gap-2">
              {categoryTabs.map((key) => {
                const active = key === category;
                return (
                  <li key={key}>
                    <Link
                      href={tabHref(key)}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium leading-5 transition-colors ${
                        active
                          ? "border-ink bg-ink text-white"
                          : "border-line bg-white text-charcoal hover:border-orange hover:text-orange-hover"
                      }`}
                    >
                      {t.categories[key]}
                      {key !== "repositories" ? (
                        <span
                          className={`text-[11px] tabular-nums ${
                            active ? "text-white/60" : "text-muted"
                          }`}
                        >
                          {baseCounts[key]}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <p className="mt-2.5 max-w-3xl text-[11px] leading-4 text-muted">
            {locale === "id"
              ? `Angka pada tab adalah jumlah catatan yang dapat dicari di katalog EDULIB (database Supabase) untuk ${getReferenceWindow().label}, bukan cakupan indeks OpenAlex.`
              : `Tab counts are records searchable in the EDULIB catalogue (Supabase database) for ${getReferenceWindow().label}, not OpenAlex index coverage.`}{" "}
            <Link href="/about" className="font-medium text-orange-hover underline underline-offset-2">
              {locale === "id" ? "Lihat angka cakupan terverifikasi" : "See verified coverage figures"}
            </Link>
          </p>
        </div>
      </section>

      <div className="container-edu py-8 lg:py-10">
        <div className={showFilters ? "grid gap-8 lg:grid-cols-12 lg:gap-10" : ""}>
          {worksResult ? (
            <aside className="min-w-0 lg:col-span-3" aria-label={t.common.filters} data-result-filters="works">
              <WorkFilters params={params} result={worksResult} t={t} />
            </aside>
          ) : entityFilterGroups.length > 0 ? (
            <aside className="min-w-0 lg:col-span-3" aria-label={t.common.filters} data-result-filters={category}>
              <EntityFilters
                params={params}
                action="/search"
                hidden={{
                  q: q || undefined,
                  type: category,
                  sort: paramValues(params, "sort")[0] || undefined,
                }}
                clearHref={compactHref("/search", {
                  q: q || undefined,
                  type: category,
                  sort: paramValues(params, "sort")[0] || undefined,
                })}
                groups={entityFilterGroups}
                t={t}
              />
            </aside>
          ) : null}

          <div className={showFilters ? "min-w-0 lg:col-span-9" : "min-w-0 max-w-4xl"}>
            <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm text-charcoal" role="status" aria-live="polite">
                  {summary}
                  <span className="text-muted"> · {t.categories[category]}</span>
                </p>
                <p className="mt-1.5 text-[11px] leading-4 text-muted" data-result-source={liveInfo?.providerName ?? entityInfo?.providerName ?? (usingDb ? "database" : "real-snapshot")}>{liveInfo?.sourceNotice ?? entityInfo?.sourceNotice ?? (usingDb ? "Metadata dari Supabase." : "Snapshot metadata nyata; bukan data demonstrasi.")}</p>
              </div>
              <SortSelect
                basePath="/search"
                params={params}
                value={sortValue}
                options={sortOptions}
                label={t.common.sortBy}
              />
            </div>

            {total === 0 ? <div className="mt-6"><SponsoredBanner t={t} placement="search-empty" variant="inline" creative={pickCreative("empty", { query: q })} /></div> : null}
            {total === 0 ? (
              <div className="mt-8 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-14 text-center">
                <SearchX className="mx-auto h-8 w-8 text-muted/60" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-bold tracking-[-0.03em] text-ink font-heading">
                  {t.search.noResultsTitle}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-muted">
                  {t.search.noResultsText}
                </p>
                <p className="mx-auto mt-3 max-w-md text-xs leading-5 text-muted/80">
                  {t.search.emptyHint}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link href={emptyHref} className="btn btn-dark btn-sm">
                    {emptyLabel}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-1">
                {worksResult
                  ? (dbWorksResult
                      ? dbWorksResult.cards
                      : worksResult.items.map((work) => toWorkCardData(work))
                    ).map((card, index, items) => (
                      <Fragment key={card.id}>
                        <WorkCard work={card} locale={locale} t={t} />
                        {index === Math.min(3, items.length - 1) ? inlinePromotion : null}
                      </Fragment>
                    ))
                  : null}
                {authorsResult
                  ? authorsResult.items.map((author, index, items) => (
                      <Fragment key={author.id}><AuthorResultCard author={author} t={t} locale={locale} />{index === Math.min(3, items.length - 1) ? inlinePromotion : null}</Fragment>
                    ))
                  : null}
                {sourcesResult
                  ? sourcesResult.items.map((source, index, items) => {
                      const norm = (v: string | null | undefined) => String(v ?? "").replace(/[^0-9Xx]/g, "").toUpperCase();
                      const rank = sintaMap.get(norm(source.issn))?.rank ?? sintaMap.get(norm(source.eissn))?.rank ?? null;
                      return (
                        <Fragment key={source.id}>
                          <SourceResultCard source={source} t={t} locale={locale} sintaRank={rank} />
                          {index === Math.min(3, items.length - 1) ? inlinePromotion : null}
                        </Fragment>
                      );
                    })
                  : null}
                {institutionsResult
                  ? institutionsResult.items.map((institution, index, items) => (
                      <Fragment key={institution.id}><InstitutionResultCard institution={institution} t={t} locale={locale} />{index === Math.min(3, items.length - 1) ? inlinePromotion : null}</Fragment>
                    ))
                  : null}
              </div>
            )}

            <Pagination
              basePath="/search"
              params={params}
              page={page}
              totalPages={totalPages}
              labels={{
                previous: t.pagination.previous,
                next: t.pagination.next,
                label: t.pagination.label,
                pageOf: t.pagination.pageOf,
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
