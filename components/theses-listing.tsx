import { Fragment } from "react";
import Link from "next/link";
import { ChevronDown, CloudOff, ExternalLink, Search, SearchX, SlidersHorizontal } from "lucide-react";
import { FiltersAutoOpen } from "@/components/filters-auto-open";
import { Pagination } from "@/components/pagination";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { ThesisCard } from "@/components/thesis-card";
import { getI18n, format } from "@/lib/i18n";
import { campusPath } from "@/lib/campus-theses";
import { campusDirectoryCopy } from "@/lib/campus-theses-copy";
import { campusThesisDirectory } from "@/lib/providers/openalex-campus";
import { pickCreative } from "@/lib/marketing";
import { searchTheses } from "@/lib/providers/openalex-theses";
import { compactHref } from "@/lib/queries";
import { getReferenceWindow } from "@/lib/reference-policy";
import { subfieldLabel } from "@/lib/subfield-labels";
import type { ThesisDegree } from "@/lib/theses";
import type { SearchParams } from "@/lib/types";

export type ThesesBasePath = "/skripsi" | "/tesis" | "/disertasi";

export const THESES_PAGES: ReadonlyArray<{ path: ThesesBasePath; degree: ThesisDegree | null }> = [
  { path: "/skripsi", degree: null },
  { path: "/tesis", degree: "tesis" },
  { path: "/disertasi", degree: "disertasi" },
];

/** Only the unfiltered landing pages are indexed; filtered and paged views stay out of search engines. */
export function isFilteredView(params: SearchParams): boolean {
  return Object.keys(params).some((key) => key !== "lang");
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

export async function ThesesListing({ params, basePath }: { params: SearchParams; basePath: ThesesBasePath }) {
  const { locale, t } = await getI18n();
  const degree = THESES_PAGES.find((page) => page.path === basePath)?.degree ?? null;
  const result = await searchTheses(
    { q: params.q, year: params.year, kampus: params.kampus, jurusan: params.jurusan, page: params.page },
    { degree: degree ?? undefined },
  );
  const window = getReferenceWindow();
  const selectedYear = result.years[0];
  const kampus = result.campus ?? result.repository ?? undefined;
  const jurusan = result.subfield ?? undefined;
  const state = { q: result.q || undefined, year: selectedYear, kampus, jurusan };
  const activeFilterCount = (kampus ? 1 : 0) + (selectedYear ? 1 : 0) + (jurusan ? 1 : 0);
  const creative = pickCreative("theses", { query: [degree, result.q].filter(Boolean).join(" ") });
  const campusDirectoryEntries = await campusThesisDirectory();
  const campusPageByLabel = new Map<string, string>();
  if (Array.isArray(campusDirectoryEntries)) {
    for (const entry of campusDirectoryEntries) {
      campusPageByLabel.set(entry.campusName.trim().toLowerCase(), entry.slug);
      if (entry.repositoryName) campusPageByLabel.set(entry.repositoryName.trim().toLowerCase(), entry.slug);
    }
  }
  const campusDirectoryLabel = campusDirectoryCopy(locale).title;
  const visibleCampuses = result.campuses.slice(0, 6);
  const hiddenCampuses = result.campuses.slice(6);
  const title = degree === "tesis" ? t.theses.tesisTitle : degree === "disertasi" ? t.theses.disertasiTitle : t.theses.title;
  const description =
    degree === "tesis" ? t.theses.tesisDescription : degree === "disertasi" ? t.theses.disertasiDescription : t.theses.description;
  const tabs = [
    { path: "/skripsi" as const, label: t.theses.tabAll },
    { path: "/tesis" as const, label: t.theses.tabTesis },
    { path: "/disertasi" as const, label: t.theses.tabDisertasi },
  ];
  const paginationParams: SearchParams = { q: state.q, year: state.year, kampus: state.kampus, jurusan: state.jurusan };

  return (
    <>
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-8 sm:py-10">
          <p className="eyebrow">{t.theses.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-[15px] leading-7 text-muted">{description}</p>

          <nav aria-label={t.theses.tabsAria} className="mt-5">
            <ul className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const active = tab.path === basePath;
                return (
                  <li key={tab.path}>
                    <Link
                      href={compactHref(tab.path, { q: state.q })}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex h-9 items-center rounded-full border px-4 text-[13px] font-medium transition-colors ${
                        active ? "border-ink bg-ink text-white" : "border-line bg-white text-charcoal hover:border-orange hover:text-orange-hover"
                      }`}
                    >
                      {tab.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <form action={basePath} method="get" role="search" aria-label={t.theses.searchAria} className="mt-5 flex flex-col gap-2 sm:flex-row">
            {state.kampus ? <input type="hidden" name="kampus" value={state.kampus} /> : null}
            {state.year ? <input type="hidden" name="year" value={state.year} /> : null}
            {state.jurusan ? <input type="hidden" name="jurusan" value={state.jurusan} /> : null}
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
                {result.campuses.length || kampus ? (
                  <div>
                    <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted font-heading">{t.theses.filterCampus}</h2>
                    <ul className="mt-2 space-y-0.5">
                      <FacetLink href={compactHref(basePath, { ...state, kampus: undefined })} active={!kampus} label={t.theses.allCampuses} />
                      {visibleCampuses.map((campus) => {
                        const campusPageSlug = campusPageByLabel.get(campus.label.trim().toLowerCase());
                        return (
                          <li key={campus.id} className="flex items-center gap-2">
                            <Link
                              href={compactHref(basePath, { ...state, kampus: campus.id })}
                              aria-current={kampus === campus.id ? "true" : undefined}
                              className={`flex min-w-0 flex-1 items-start justify-between gap-3 rounded-md px-2 py-1.5 text-[13px] leading-5 transition-colors ${
                                kampus === campus.id ? "bg-soft font-semibold text-ink" : "text-charcoal hover:text-orange-hover"
                              }`}
                            >
                              <span className="min-w-0">{campus.label}</span>
                              {typeof campus.count === "number" ? (
                                <span className="shrink-0 tabular-nums text-[12px] text-muted">{campus.count.toLocaleString("id-ID")}</span>
                              ) : null}
                            </Link>
                            {campusPageSlug ? (
                              <Link
                                href={campusPath(campusPageSlug)}
                                className="shrink-0 text-muted transition-colors hover:text-orange-hover"
                                aria-label={campusDirectoryCopy(locale).viewCampus}
                              >
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            ) : null}
                          </li>
                        );
                      })}
                      {hiddenCampuses.length > 0 ? (
                        <li>
                          <details className="group">
                            <summary className="cursor-pointer px-2 py-1.5 text-[12px] font-medium text-muted transition-colors hover:text-orange-hover">
                              {locale === "id" ? `Lihat ${hiddenCampuses.length} kampus lainnya` : `Show ${hiddenCampuses.length} more campuses`}
                            </summary>
                            <ul className="mt-1 space-y-0.5">
                              {hiddenCampuses.map((campus) => {
                                const campusPageSlug = campusPageByLabel.get(campus.label.trim().toLowerCase());
                                return (
                                  <li key={campus.id} className="flex items-center gap-2">
                                    <Link
                                      href={compactHref(basePath, { ...state, kampus: campus.id })}
                                      aria-current={kampus === campus.id ? "true" : undefined}
                                      className={`flex min-w-0 flex-1 items-start justify-between gap-3 rounded-md px-2 py-1.5 text-[13px] leading-5 transition-colors ${
                                        kampus === campus.id ? "bg-soft font-semibold text-ink" : "text-charcoal hover:text-orange-hover"
                                      }`}
                                    >
                                      <span className="min-w-0">{campus.label}</span>
                                      {typeof campus.count === "number" ? (
                                        <span className="shrink-0 tabular-nums text-[12px] text-muted">{campus.count.toLocaleString("id-ID")}</span>
                                      ) : null}
                                    </Link>
                                    {campusPageSlug ? (
                                      <Link
                                        href={campusPath(campusPageSlug)}
                                        className="shrink-0 text-muted transition-colors hover:text-orange-hover"
                                        aria-label={campusDirectoryCopy(locale).viewCampus}
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                      </Link>
                                    ) : null}
                                  </li>
                                );
                              })}
                            </ul>
                          </details>
                        </li>
                      ) : null}
                    </ul>
                    <Link href="/skripsi/kampus" className="mt-2 inline-block text-[12px] font-medium text-orange-hover hover:text-orange">
                      {campusDirectoryLabel}
                    </Link>
                  </div>
                ) : null}

                <div>
                  <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted font-heading">{t.theses.filterYear}</h2>
                  <ul className="mt-2 space-y-0.5">
                    <FacetLink href={compactHref(basePath, { ...state, year: undefined })} active={!selectedYear} label={t.theses.allYears} />
                    {(result.yearCounts.length
                      ? result.yearCounts
                      : window.years.map((year) => ({ id: String(year), label: String(year), count: undefined }))
                    ).map((year) => (
                      <FacetLink
                        key={year.id}
                        href={compactHref(basePath, { ...state, year: year.id })}
                        active={selectedYear === year.id}
                        label={year.id}
                        count={year.count}
                      />
                    ))}
                  </ul>
                </div>

                {result.subfields.length || jurusan ? (
                  <div>
                    <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted font-heading">{t.theses.filterMajor}</h2>
                    <p className="mt-1 text-[11px] leading-4 text-muted">{t.theses.majorNote}</p>
                    <ul className="mt-2 space-y-0.5">
                      <FacetLink href={compactHref(basePath, { ...state, jurusan: undefined })} active={!jurusan} label={t.theses.allMajors} />
                      {result.subfields.map((field) => (
                        <FacetLink
                          key={field.id}
                          href={compactHref(basePath, { ...state, jurusan: field.id })}
                          active={jurusan === field.id}
                          label={subfieldLabel(field.id, field.label, locale)}
                          count={field.count}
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
              {degree ? <p className="mt-1 max-w-xl text-[11px] leading-4 text-muted">{format(t.theses.degreeNote, { word: degree })}</p> : null}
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
                  {activeFilterCount > 0 ? (
                    <div className="mt-5">
                      <Link href={compactHref(basePath, { q: state.q })} className="btn btn-dark btn-sm">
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
                    <ThesisCard record={record} t={t} locale={locale} />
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
                basePath={basePath}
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
