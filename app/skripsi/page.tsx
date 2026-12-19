import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, CloudOff, Search, SearchX, SlidersHorizontal } from "lucide-react";
import { FiltersAutoOpen } from "@/components/filters-auto-open";
import { Pagination } from "@/components/pagination";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { ThesisCard } from "@/components/thesis-card";
import { getI18n, format } from "@/lib/i18n";
import { pickCreative } from "@/lib/marketing";
import { searchTheses } from "@/lib/providers/openalex-theses";
import { compactHref } from "@/lib/queries";
import { getReferenceWindow } from "@/lib/reference-policy";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/lib/types";

export const dynamic = "force-dynamic";

interface ThesesPageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ searchParams }: ThesesPageProps): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const params = await searchParams;
  // Only the unfiltered hub is indexed; filtered and paged views stay out of search engines.
  const filtered = Object.keys(params).some((key) => key !== "lang");
  return pageMetadata({
    locale,
    title: t.theses.title,
    description: t.theses.description,
    path: "/skripsi",
    noIndex: filtered,
  });
}

function FacetLink({ href, active, label, count }: { href: string; active: boolean; label: string; count?: number }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "true" : undefined}
        className={`flex items-start justify-between gap-3 rounded-md px-2 py-1.5 text-[13px] leading-5 transition-colors ${
          active ? "bg-soft font-semibold text-ink" : "text-charcoal hover:text-orange-hover"
        }`}
      >
        <span className="min-w-0">{label}</span>
        {typeof count === "number" ? (
          <span className="shrink-0 tabular-nums text-[12px] text-muted">{count.toLocaleString("id-ID")}</span>
        ) : null}
      </Link>
    </li>
  );
}

export default async function ThesesPage({ searchParams }: ThesesPageProps) {
  const params = await searchParams;
  const { locale, t } = await getI18n();
  const result = await searchTheses({ q: params.q, year: params.year, kampus: params.kampus, page: params.page });
  const window = getReferenceWindow();
  const base = { q: result.q || undefined };
  const selectedYear = result.years[0];
  const hasFilters = Boolean(result.repository || result.years.length);
  const activeFilterCount = (result.repository ? 1 : 0) + (result.years.length ? 1 : 0);
  const creative = pickCreative("theses", { query: result.q });
  const paginationParams: SearchParams = {
    q: result.q || undefined,
    year: result.years.length ? result.years : undefined,
    kampus: result.repository ?? undefined,
  };

  return (
    <>
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-8 sm:py-10">
          <p className="eyebrow">{t.theses.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
            {t.theses.title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-[15px] leading-7 text-muted">{t.theses.description}</p>

          <form action="/skripsi" method="get" role="search" aria-label={t.theses.searchAria} className="mt-6 flex flex-col gap-2 sm:flex-row">
            {result.repository ? <input type="hidden" name="kampus" value={result.repository} /> : null}
            {selectedYear ? <input type="hidden" name="year" value={selectedYear} /> : null}
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="search"
                name="q"
                defaultValue={result.q}
                placeholder={t.theses.searchPlaceholder}
                aria-label={t.theses.searchAria}
                autoComplete="off"
                maxLength={200}
                className="h-12 w-full rounded-md border border-line bg-white pl-11 pr-4 text-[15px] text-ink outline-none transition-colors placeholder:text-muted/80 focus:border-orange focus:ring-2 focus:ring-orange/20"
              />
            </div>
            <button type="submit" className="btn btn-primary h-12 shrink-0 px-6 text-[15px]">
              {t.theses.searchButton}
            </button>
          </form>
        </div>
      </section>

      <div className="container-edu py-8 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <aside className="min-w-0 lg:col-span-3" aria-label={t.common.filters} data-result-filters="theses">
            {/* Results come first on phones: the filter list stays folded until opened. */}
            <FiltersAutoOpen />
            <details className="filters-details group rounded-lg border border-line bg-white lg:sticky lg:top-[5.25rem] lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:rounded-none lg:border-0 lg:bg-transparent">
              <summary className="flex cursor-pointer items-center justify-between px-4 py-3.5 lg:hidden">
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <SlidersHorizontal className="h-4 w-4 text-orange-hover" aria-hidden="true" />
                  {t.theses.filterSummary}
                  {activeFilterCount > 0 ? <span className="rounded-full bg-ink px-1.5 text-[10px] text-white">{activeFilterCount}</span> : null}
                </span>
                <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="filters-body space-y-7 border-t border-line px-4 py-4 lg:border-t-0 lg:px-0 lg:py-0 lg:pr-1">
                <div>
                  <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted font-heading">{t.theses.filterYear}</h2>
                  <ul className="mt-2 space-y-0.5">
                    <FacetLink href={compactHref("/skripsi", { ...base, kampus: result.repository ?? undefined })} active={!selectedYear} label={t.theses.allYears} />
                    {(result.yearCounts.length ? result.yearCounts : window.years.map((year) => ({ id: String(year), label: String(year), count: undefined }))).map((year) => (
                      <FacetLink
                        key={year.id}
                        href={compactHref("/skripsi", { ...base, kampus: result.repository ?? undefined, year: year.id })}
                        active={selectedYear === year.id}
                        label={year.id}
                        count={year.count}
                      />
                    ))}
                  </ul>
                </div>
                {result.repositories.length || result.repository ? (
                  <div>
                    <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted font-heading">{t.theses.filterCampus}</h2>
                    <ul className="mt-2 space-y-0.5">
                      <FacetLink href={compactHref("/skripsi", { ...base, year: selectedYear })} active={!result.repository} label={t.theses.allCampuses} />
                      {result.repositories.map((repo) => (
                        <FacetLink
                          key={repo.id}
                          href={compactHref("/skripsi", { ...base, year: selectedYear, kampus: repo.id })}
                          active={result.repository === repo.id}
                          label={repo.label}
                          count={repo.count}
                        />
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </details>
          </aside>

          <div className="min-w-0 lg:col-span-9">
            <div className="border-b border-line pb-5">
              {result.available ? (
                <p className="text-sm text-charcoal" role="status" aria-live="polite">
                  {format(t.theses.count, { total: result.total.toLocaleString(locale === "id" ? "id-ID" : "en-US") })}
                </p>
              ) : null}
              <p className="mt-1.5 max-w-xl text-[11px] leading-4 text-muted">{format(t.theses.countNote, { window: window.label })}</p>
            </div>

            {!result.available ? (
              <div className="mt-8 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-14 text-center" data-theses-state="unavailable">
                <CloudOff className="mx-auto h-8 w-8 text-muted/60" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-bold tracking-[-0.03em] text-ink font-heading">{t.theses.unavailableTitle}</h2>
                <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-muted">{t.theses.unavailableText}</p>
              </div>
            ) : result.items.length === 0 ? (
              <>
                <div className="mt-6">
                  <SponsoredBanner t={t} placement="search-empty" variant="inline" creative={pickCreative("empty", { query: result.q })} />
                </div>
                <div className="mt-8 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-14 text-center">
                  <SearchX className="mx-auto h-8 w-8 text-muted/60" aria-hidden="true" />
                  <h2 className="mt-3 text-lg font-bold tracking-[-0.03em] text-ink font-heading">{t.theses.emptyTitle}</h2>
                  <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-muted">{t.theses.emptyText}</p>
                  {hasFilters ? (
                    <div className="mt-5">
                      <Link href={compactHref("/skripsi", base)} className="btn btn-dark btn-sm">
                        {t.theses.clearFilters}
                      </Link>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="mt-6">
                {result.items.map((record, index, items) => (
                  <Fragment key={record.id}>
                    <ThesisCard record={record} t={t} />
                    {index === Math.min(3, items.length - 1) ? (
                      <div className="my-6">
                        <SponsoredBanner t={t} placement="search-results" variant="inline" creative={creative} />
                      </div>
                    ) : null}
                  </Fragment>
                ))}
              </div>
            )}

            {result.available ? (
              <Pagination
                basePath="/skripsi"
                params={paginationParams}
                page={result.page}
                totalPages={result.totalPages}
                labels={{
                  previous: t.pagination.previous,
                  next: t.pagination.next,
                  label: t.pagination.label,
                  pageOf: t.pagination.pageOf,
                }}
              />
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
