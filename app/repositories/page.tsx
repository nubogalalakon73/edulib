import { Fragment } from "react";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { pickCreative } from "@/lib/marketing";
import { getReferenceWindow } from "@/lib/reference-policy";
import type { Metadata } from "next";
import Link from "next/link";
import { Search, SearchX } from "lucide-react";
import { Pagination } from "@/components/pagination";
import { RepoFilters } from "@/components/repo-filters";
import { RepositoryItem } from "@/components/repository-item";
import { SortSelect } from "@/components/sort-select";
import { getI18n } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { compactHref, type RepoSort } from "@/lib/queries";
import {
  getRepositorySearchFromDb,
  listInstitutionsFromDb,
} from "@/lib/db/repositories";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/lib/types";

interface RepositoriesPageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: t.repoDirectory.title,
    description: t.repoDirectory.description,
    path: "/repositories",
  });
}

export default async function RepositoriesPage({ searchParams }: RepositoriesPageProps) {
  const params = await searchParams;
  const { locale, t } = await getI18n();
  const result = await getRepositorySearchFromDb(params);
  const institutions = await listInstitutionsFromDb();
  const institutionById = new Map(institutions.map((item) => [item.id, item]));

  const sortOptions = (["relevance", "publications", "alphabetical", "updated"] as RepoSort[]).map(
    (value) => ({ value, label: t.sort[value] }),
  );
  const emptyHref =
    result.activeFilterCount > 0
      ? compactHref("/repositories", { q: result.q || undefined })
      : "/repositories";

  return (
    <>
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-8 sm:py-10">
          <p className="eyebrow">{t.repoDirectory.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
            {t.repoDirectory.title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-[15px] leading-7 text-muted">
            {t.repoDirectory.description}
          </p>

          <form
            action="/repositories"
            method="get"
            role="search"
            aria-label={t.repoDirectory.searchAria}
            className="mt-6 flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                defaultValue={result.q}
                placeholder={t.repoDirectory.searchPlaceholder}
                aria-label={t.repoDirectory.searchAria}
                autoComplete="off"
                className="h-12 w-full rounded-md border border-line bg-white pl-11 pr-4 text-[15px] text-ink outline-none transition-colors placeholder:text-muted/80 focus:border-orange focus:ring-2 focus:ring-orange/20"
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary h-12 shrink-0 px-6 text-[15px]"
            >
              <Search className="h-4 w-4 sm:hidden" aria-hidden="true" />
              {t.repoDirectory.searchButton}
            </button>
          </form>
        </div>
      </section>

      <div className="container-edu py-8 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <aside className="min-w-0 lg:col-span-3" aria-label={t.common.filters} data-result-filters="repositories">
            <RepoFilters params={params} result={result} t={t} locale={locale} />
          </aside>

          <div className="min-w-0 lg:col-span-9">
            <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm text-charcoal" role="status" aria-live="polite">
                  {format(t.repoDirectory.count, {
                    shown: result.items.length,
                    total: result.total,
                  })}
                </p>
                <p className="mt-1.5 max-w-xl text-[11px] leading-4 text-muted">
                  {locale === "id"
                    ? `Jumlah repositori mengikuti sumber direktori (direktori OpenAlex untuk repositori Indonesia, atau katalog Supabase). Angka publikasi tiap repositori dan filter jumlah hanya mencakup publikasi ${getReferenceWindow().label}. OAI-PMH tetap belum diverifikasi.`
                    : `The repository total follows its directory source (the OpenAlex directory for Indonesian repositories, or the Supabase catalogue). Each repository's publication count and the size filters cover ${getReferenceWindow().label} publications only. OAI-PMH remains unverified.`}{" "}
                  <Link href="/about" className="font-medium text-orange-hover underline underline-offset-2">
                    {locale === "id" ? "Lihat angka cakupan terverifikasi" : "See verified coverage figures"}
                  </Link>
                </p>
              </div>
              <SortSelect
                basePath="/repositories"
                params={params}
                value={result.sort}
                options={sortOptions}
                label={t.repoDirectory.sortLabel}
              />
            </div>

            {result.total === 0 ? <div className="mt-6"><SponsoredBanner t={t} placement="repository-empty" variant="inline" creative={pickCreative("empty", { query: result.q })} /></div> : null}
            {result.total === 0 ? (
              <div className="mt-8 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-14 text-center">
                <SearchX className="mx-auto h-8 w-8 text-muted/60" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-bold tracking-[-0.03em] text-ink font-heading">
                  {t.repoDirectory.emptyTitle}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-muted">
                  {t.repoDirectory.emptyText}
                </p>
                <div className="mt-5">
                  <Link href={emptyHref} className="btn btn-dark btn-sm">
                    {t.repoDirectory.clearFilters}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-1">
                {result.items.map((repository, index, items) => (
                  <Fragment key={repository.id}>
                  <RepositoryItem
                    repository={repository}
                    locale={locale}
                    t={t}
                    institution={institutionById.get(repository.institutionId)}
                  />
                  {index === Math.min(3, items.length - 1) ? <div className="my-6"><SponsoredBanner t={t} placement="repository-results" variant="inline" creative={pickCreative("repositories")} /></div> : null}
                  </Fragment>
                ))}
              </div>
            )}

            <Pagination
              basePath="/repositories"
              params={params}
              page={result.page}
              totalPages={result.totalPages}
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
