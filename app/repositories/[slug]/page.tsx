import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, MapPin, Search } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { pickCreative } from "@/lib/marketing";
import { DemoPill, OaiBadge } from "@/components/badges";
import { WorkCard } from "@/components/work-card";
import { Pagination } from "@/components/pagination";
import { getReferenceWindow } from "@/lib/reference-policy";
import { knownMetadata, referencePublicationCount, repositoryIndexUrl, repositoryLocation, repositoryWebsiteUrl } from "@/lib/repositories/metadata";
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
  const institutionLabel = institution?.name ?? repository.repositoryName;
  const website = repositoryWebsiteUrl(repository);
  const indexUrl = repositoryIndexUrl(repository);
  const visitUrl = website ?? indexUrl ?? undefined;
  const visitLabel = website
    ? (locale === "id" ? "Buka situs sumber" : "Visit source website")
    : (locale === "id" ? "Lihat profil OpenAlex" : "View OpenAlex profile");
  const location = repositoryLocation(repository, locale);
  const count = referencePublicationCount(repository);
  const referenceWindow = getReferenceWindow();

  // Publications come from PostgreSQL (works.repository_id, SQL filters). The bundled
  // dataset is only an explicit fallback when the database is unavailable.
  const publicationResult = await getRepositoryWorksFromDb(repository.id, query);
  const cachedWorks = publicationResult ? null : getRepositoryWorksSearch(repository.id, query);
  const worksResult = {
    q: publicationResult?.q ?? cachedWorks?.q ?? "",
    year: publicationResult?.year ?? cachedWorks?.year ?? "",
    type: publicationResult?.type ?? cachedWorks?.type ?? "",
    sort: publicationResult?.sort ?? cachedWorks?.sort ?? "relevance",
    totalAll: publicationResult?.totalAll ?? cachedWorks?.all.length ?? 0,
    total: publicationResult?.total ?? publicationResult?.totalAll ?? cachedWorks?.items.length ?? 0,
    page: publicationResult?.page ?? 1,
    totalPages: publicationResult?.totalPages ?? 1,
    sourceNotice: publicationResult?.sourceNotice ?? (locale === "id" ? "Daftar dari metadata yang sudah tersedia di katalog." : "Records currently available in the catalogue."),
    unavailable: publicationResult?.unavailable ?? false,
    items: publicationResult
      ? publicationResult.cards
      : (cachedWorks?.items ?? []).map((work) => toWorkCardData(work)),
    years: publicationResult?.years ?? cachedWorks?.years ?? [],
    types: publicationResult?.types ?? cachedWorks?.types ?? [],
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
              { label: institutionLabel },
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
              {monogramOf(institutionLabel)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{t.repoDetail.eyebrow}</p>
              <h1 className="mt-2.5 text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
                {institutionLabel}
              </h1>
              <p className="mt-1.5 font-heading text-[15px] font-bold tracking-[-0.02em] text-charcoal" data-heading-subtitle="repository">
                {repository.repositoryName}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                  {t.institutionTypes[repository.institutionType]}
                </span>
                {location ? <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />{location}
                </span> : null}
                <OaiBadge status={repository.oaiPmh.status} t={t} />
                {repository.provenance.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
              </div>

              <p className="mt-5 max-w-3xl text-pretty text-[15px] leading-7 text-charcoal">
                {repository.description[locale]}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={visitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-md"
                >
                  {visitLabel}
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
                <a href="#publications" className="btn btn-outline btn-md">
                  {t.repoDetail.explore}
                </a>
                {institution ? <Link href={`/institutions/${institution.id}`} className="btn btn-outline btn-md">
                  {t.common.viewInstitution}
                </Link> : null}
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
                className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading"
              >
                {t.repoDetail.publicationsTitle}
              </h2>
              {!worksResult.unavailable ? <p className="mt-1 text-sm text-muted">
                {worksResult.sourceNotice.includes("OpenAlex")
                  ? locale === "id"
                    ? `${worksResult.total} publikasi ${referenceWindow.label} di indeks OpenAlex untuk repositori ini`
                    : `${worksResult.total} publications for ${referenceWindow.label} in the OpenAlex index for this repository`
                  : format(t.repoDetail.publicationsSubtitle, { count: worksResult.total })} · {referenceWindow.label}
              </p> : null}
              <p role="status" className="mt-2 text-xs leading-5 text-muted" data-publications-source={publicationResult ? "source-scoped" : "catalogue"}>{worksResult.sourceNotice}</p>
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
                    <option value="">{t.repoDetail.allYears} ({referenceWindow.label})</option>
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
                <h3 className="text-base font-bold text-ink font-heading">{worksResult.unavailable ? (locale === "id" ? "Daftar publikasi belum dapat dimuat" : "Publication list temporarily unavailable") : t.repoDetail.noWorksTitle}</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                  {worksResult.unavailable
                    ? (locale === "id" ? "Gunakan tautan situs sumber. Gangguan API bukan berarti jumlah publikasinya nol." : "Visit the source website. An API outage does not mean zero publications.")
                    : worksResult.sourceNotice.includes("OpenAlex")
                      ? (locale === "id" ? `Tidak ada publikasi ${referenceWindow.label} di indeks OpenAlex yang cocok dengan pencarian dan filter saat ini.` : `No ${referenceWindow.label} publications in the OpenAlex index match the current search and filters.`)
                      : t.repoDetail.noWorksText}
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

            {!worksResult.unavailable ? <Pagination basePath={`/repositories/${repository.slug}`} params={query} page={worksResult.page} totalPages={worksResult.totalPages} labels={{ previous: t.pagination.previous, next: t.pagination.next, label: t.pagination.label, pageOf: t.pagination.pageOf }} /> : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={visitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
              >
                {visitLabel}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <div className="mt-8"><SponsoredBanner t={t} placement="detail-page" variant="inline" creative={pickCreative("repositories")} /></div>
          </section>

          <aside className="order-first min-w-0 lg:order-last lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-lg border border-line bg-white">
                <h2 className="border-b border-line px-5 py-4 text-sm font-bold text-ink font-heading">
                  {t.repoDetail.profileTitle}
                </h2>
                <dl className="divide-y divide-line">
                  {fact(
                    website ? (locale === "id" ? "Situs sumber" : "Source website") : "OpenAlex",
                    <a
                      href={visitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all font-medium text-orange-hover transition-colors hover:text-orange"
                    >
                      {visitUrl ? hostOf(visitUrl) : t.repoDetail.notAvailable}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>,
                  )}
                  {fact(
                    t.repoDetail.location,
                    location || t.repoDetail.notAvailable,
                  )}
                  {fact(t.repoDetail.software, knownMetadata(repository.software) ? repository.software : t.repoDetail.notAvailable)}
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
                        {count === null ? "—" : compactNumber(count, locale)}
                      </span>
                      <span className="mt-1.5 block text-[11px] text-muted">
                        {locale === "id" ? "metadata publikasi" : "publication records"} {referenceWindow.label} · {repository.referencePublications?.source === "database" ? "Supabase" : "OpenAlex"}
                      </span>
                    </>,
                  )}
                  {fact(
                    t.repoDetail.collectionTypes,
                    repository.collectionTypes.length ? <div className="flex flex-wrap gap-1.5">
                      {repository.collectionTypes.map((type) => (
                        <span key={type} className="chip cursor-default hover:border-line hover:text-charcoal">
                          {t.collectionTypes[type]}
                        </span>
                      ))}
                    </div> : t.repoDetail.notAvailable,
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
                href={visitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-md mt-4 w-full"
              >
                {visitLabel}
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
