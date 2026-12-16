import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, MapPin, Search } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DemoPill, OaiBadge } from "@/components/badges";
import { WorkCard } from "@/components/work-card";
import { getI18n } from "@/lib/i18n";
import { compactNumber, format, formatDate } from "@/lib/i18n";
import {
  getRepositoryDetailFromDb,
  getRepositoryWorksFromDb,
} from "@/lib/db/repositories";
import {
  getRepositoryWorksSearch,
  toWorkCardData,
} from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";
import type { Repository, SearchParams, WorkType } from "@/lib/types";

interface RepositoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}

function monogramOf(shortName: string): string {
  const parts = shortName.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return parts
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }
  if (shortName.length <= 5) return shortName.toUpperCase();
  return shortName.slice(0, 3).toUpperCase();
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export async function generateMetadata({ params }: RepositoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getRepositoryDetailFromDb(slug);
  if (!detail) {
    return { title: "Repository not found" };
  }
  const { repository, institution } = detail;
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: `${institution?.name ?? repository.repositoryName} — ${t.repoDetail.eyebrow}`,
    description: repository.description[locale],
    path: `/repositories/${repository.slug}`,
  });
}

export default async function RepositoryDetailPage({
  params,
  searchParams,
}: RepositoryPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const { locale, t } = await getI18n();

  const detail = await getRepositoryDetailFromDb(slug);
  if (!detail || !detail.repository) notFound();
  const repository = detail.repository;
  const institution = detail.institution;
  if (!institution) notFound();

  // Publications come from PostgreSQL (works.repository_id, SQL filters). The bundled
  // dataset is only an explicit fallback when the database is unavailable.
  const d1Works = await getRepositoryWorksFromDb(repository.id, query);
  const sampleWorks = d1Works ? null : getRepositoryWorksSearch(repository.id, query);
  const worksResult = {
    q: d1Works?.q ?? sampleWorks?.q ?? "",
    year: d1Works?.year ?? sampleWorks?.year ?? "",
    type: d1Works?.type ?? sampleWorks?.type ?? "",
    sort: d1Works?.sort ?? sampleWorks?.sort ?? "relevance",
    totalAll: d1Works?.totalAll ?? sampleWorks?.all.length ?? 0,
    items: d1Works
      ? d1Works.cards
      : (sampleWorks?.items ?? []).map((work) => toWorkCardData(work)),
    years: d1Works?.years ?? sampleWorks?.years ?? [],
    types: d1Works?.types ?? sampleWorks?.types ?? [],
  };
  const clearWorksHref = `/repositories/${repository.slug}#publications`;
  const hasWorkFilters = Boolean(
    worksResult.q || worksResult.year || worksResult.type || worksResult.sort !== "relevance",
  );

  const fact = (label: string, children: ReactNode) => (
    <div className="px-5 py-3.5">
      <dt className="meta-label">{label}</dt>
      <dd className="mt-1.5 text-sm leading-6 text-charcoal">{children}</dd>
    </div>
  );

  return (
    <>
      <div className="border-b border-line bg-soft/60">
        <div className="container-edu py-4">
          <Breadcrumbs
            items={[
              { label: t.common.breadcrumbHome, href: "/" },
              { label: t.repoDetail.breadcrumbRoot, href: "/repositories" },
              { label: institution.name },
            ]}
          />
        </div>
      </div>

      <section className="border-b border-line bg-white">
        <div className="container-edu py-8 lg:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-line bg-soft text-sm font-bold tracking-wide text-ink"
            >
              {monogramOf(institution.shortName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{t.repoDetail.eyebrow}</p>
              <h1 className="mt-2.5 text-balance text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[36px]">
                {institution.name}
              </h1>
              <p className="mt-1.5 text-[15px] font-medium text-charcoal">
                {repository.repositoryName}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                  {t.institutionTypes[repository.institutionType]}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {repository.city}, {repository.province}, {repository.country}
                </span>
                <OaiBadge status={repository.oaiPmh.status} t={t} />
                {repository.provenance.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
              </div>

              <p className="mt-5 max-w-3xl text-pretty text-[15px] leading-7 text-charcoal">
                {repository.description[locale]}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={repository.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-md"
                >
                  {t.repoDetail.visit}
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
                <a href="#publications" className="btn btn-outline btn-md">
                  {t.repoDetail.explore}
                </a>
                <Link href={`/institutions/${institution.id}`} className="btn btn-outline btn-md">
                  {t.common.viewInstitution}
                </Link>
              </div>

              {repository.provenance.isDemo ? (
                <p className="mt-4 max-w-3xl text-xs leading-5 text-muted">
                  {t.repoDetail.demoNote}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="container-edu py-8 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <section
            id="publications"
            aria-labelledby="repository-publications-title"
            className="min-w-0 lg:col-span-8"
          >
            <div className="border-b border-line pb-4">
              <h2
                id="repository-publications-title"
                className="text-[22px] font-semibold tracking-[-0.02em] text-ink"
              >
                {t.repoDetail.publicationsTitle}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {format(t.repoDetail.publicationsSubtitle, { count: worksResult.totalAll })}
              </p>
            </div>

            <form
              action={`/repositories/${repository.slug}`}
              method="get"
              role="search"
              aria-label={t.repoDetail.searchWithin}
              className="mt-5 rounded-lg border border-line bg-soft/60 p-4"
            >
              <label htmlFor="repo-q" className="meta-label">
                {t.repoDetail.searchWithin}
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="repo-q"
                    type="search"
                    name="q"
                    defaultValue={worksResult.q}
                    placeholder={t.repoDetail.searchPlaceholder}
                    autoComplete="off"
                    className="h-11 w-full rounded-md border border-line bg-white pl-10 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-muted/80 focus:border-orange focus:ring-2 focus:ring-orange/20"
                  />
                </div>
                <button type="submit" className="btn btn-primary h-11 shrink-0 px-5 text-sm">
                  {t.repoDetail.apply}
                </button>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <label className="block">
                  <span className="meta-label">{t.filters.publicationYear}</span>
                  <select name="year" defaultValue={worksResult.year} className="select-edu mt-1.5 h-10 w-full">
                    <option value="">{t.repoDetail.allYears}</option>
                    {worksResult.years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="meta-label">{t.filters.publicationType}</span>
                  <select name="type" defaultValue={worksResult.type} className="select-edu mt-1.5 h-10 w-full">
                    <option value="">{t.repoDetail.allTypes}</option>
                    {worksResult.types.map((type) => (
                      <option key={type} value={type}>
                        {t.workTypes[type as WorkType]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="meta-label">{t.repoDetail.sortLabel}</span>
                  <select name="sort" defaultValue={worksResult.sort} className="select-edu mt-1.5 h-10 w-full">
                    <option value="relevance">{t.sort.relevance}</option>
                    <option value="newest">{t.sort.newest}</option>
                  </select>
                </label>
              </div>

              {hasWorkFilters ? (
                <div className="mt-3">
                  <Link
                    href={clearWorksHref}
                    className="text-xs font-medium text-orange-hover transition-colors hover:text-orange"
                  >
                    {t.repoDetail.clear}
                  </Link>
                </div>
              ) : null}
            </form>

            {worksResult.items.length === 0 ? (
              <div className="mt-6 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-12 text-center">
                <h3 className="text-base font-semibold text-ink">{t.repoDetail.noWorksTitle}</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                  {t.repoDetail.noWorksText}
                </p>
                <div className="mt-4">
                  <Link href={clearWorksHref} className="btn btn-dark btn-sm">
                    {t.repoDetail.clear}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-2 border-t border-line pt-7">
                {worksResult.items.map((work) => (
                  <WorkCard key={work.id} work={work} locale={locale} t={t} />
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={repository.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
              >
                {t.repoDetail.moreAtRepository}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>

          <aside className="order-first min-w-0 lg:order-last lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-lg border border-line bg-white">
                <h2 className="border-b border-line px-5 py-4 text-sm font-semibold text-ink">
                  {t.repoDetail.profileTitle}
                </h2>
                <dl className="divide-y divide-line">
                  {fact(
                    t.repoDetail.officialWebsite,
                    <a
                      href={repository.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all font-medium text-orange-hover transition-colors hover:text-orange"
                    >
                      {hostOf(repository.url)}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>,
                  )}
                  {fact(
                    t.repoDetail.location,
                    `${repository.city}, ${repository.province}, ${repository.country}`,
                  )}
                  {fact(t.repoDetail.software, repository.software)}
                  {fact(
                    t.repoDetail.oaiEndpoint,
                    <>
                      <OaiBadge status={repository.oaiPmh.status} t={t} />
                      {repository.oaiPmh.status === "available" && repository.oaiPmh.endpoint ? (
                        <code className="mt-2 block break-all rounded bg-soft px-2.5 py-2 font-mono text-[11px] leading-5 text-charcoal">
                          {repository.oaiPmh.endpoint}
                        </code>
                      ) : (
                        <p className="mt-2 text-xs leading-5 text-muted">
                          {repository.oaiPmh.status === "unavailable"
                            ? t.repoDetail.oaiUnavailable
                            : t.repoDetail.oaiUnknown}
                          . {t.repoDetail.noEndpoint}
                        </p>
                      )}
                    </>,
                  )}
                  {fact(
                    t.repoDetail.indexedPublications,
                    <>
                      <span className="block text-2xl font-semibold leading-none tabular-nums tracking-[-0.02em] text-ink">
                        {compactNumber(repository.publicationsCount, locale)}
                      </span>
                      <span className="mt-1.5 block text-[11px] text-muted">
                        {t.repoDirectory.publications}
                      </span>
                    </>,
                  )}
                  {fact(
                    t.repoDetail.collectionTypes,
                    <div className="flex flex-wrap gap-1.5">
                      {repository.collectionTypes.map((type) => (
                        <span key={type} className="chip cursor-default hover:border-line hover:text-charcoal">
                          {t.collectionTypes[type]}
                        </span>
                      ))}
                    </div>,
                  )}
                  {fact(
                    t.repoDetail.lastHarvest,
                    repository.lastHarvest
                      ? formatDate(repository.lastHarvest, locale)
                      : t.repoDetail.notAvailable,
                  )}
                </dl>
              </div>

              <a
                href={repository.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-md mt-4 w-full"
              >
                {t.repoDetail.visit}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
              {repository.provenance.isDemo ? (
                <p className="mt-3 text-[11px] leading-5 text-muted">{t.repoDetail.demoNote}</p>
              ) : null}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
