import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { pickCreative } from "@/lib/marketing";
import { DemoPill } from "@/components/badges";
import { CompactWorkList } from "@/components/compact-work-list";
import { MetricCard, MetricGrid } from "@/components/metric-card";
import { getI18n } from "@/lib/i18n";
import { format, initials, unitLabel } from "@/lib/i18n";
import {
  byNewest,
  getAuthorWorks,
  getInstitution,
  getInstitutionRepository,
  getRepositoryWorks,
} from "@/lib/data";
import { getInstitutionDetailFromDb } from "@/lib/db/search";
import { getInstitutionMetrics } from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";
import { getReferenceWindow } from "@/lib/reference-policy";
import { isIndexableInstitutionProfile } from "@/lib/profile-index";

interface InstitutionPageProps {
  params: Promise<{ id: string }>;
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

export async function generateMetadata({ params }: InstitutionPageProps): Promise<Metadata> {
  const { id } = await params;
  const dbDetail = await getInstitutionDetailFromDb(id);
  const institution = dbDetail?.institution ?? getInstitution(id);
  if (!institution) return { title: "Institution not found" };
  const { locale, t } = await getI18n();
  const workCount = (dbDetail?.metrics ?? getInstitutionMetrics(institution.id)).works.length;
  return pageMetadata({
    locale,
    title: institution.name,
    description: `${t.institutionDetail.eyebrow}: ${institution.name}. ${institution.description[locale]}`,
    path: `/institutions/${institution.id}`,
    // Thin profiles stay reachable but are kept out of search results (lib/profile-index.ts).
    noIndex: !isIndexableInstitutionProfile({ id: institution.id, website: institution.website, workCount }),
  });
}

export default async function InstitutionDetailPage({ params }: InstitutionPageProps) {
  const { id } = await params;
  const { locale, t } = await getI18n();
  const dbDetail = await getInstitutionDetailFromDb(id);
  const institution = dbDetail?.institution ?? getInstitution(id);
  if (!institution) notFound();

  const metrics = dbDetail?.metrics ?? getInstitutionMetrics(institution.id);
  const workList = [...metrics.works].sort(byNewest);
  const repository = dbDetail ? dbDetail.repository : getInstitutionRepository(institution.id);
  const repositoryWorksCount = dbDetail
    ? dbDetail.repositoryWorksCount
    : repository
      ? getRepositoryWorks(repository.id).length
      : 0;
  const authorWorksCountById = dbDetail?.authorWorksCountById;
  const website = institution.website?.trim() ?? "";
  const place = [institution.city, institution.province].map((part) => part?.trim()).filter(Boolean).join(", ");
  const country = institution.country?.trim() ?? "";
  const placeLine = [place, country].filter(Boolean).join(" · ");
  const fieldKeys = institution.fieldKeys.filter((field) => Boolean(t.fields[field]));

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
              { label: t.nav.institutions, href: "/search?type=institutions" },
              { label: institution.name },
            ]}
          />
        </div>
      </div>

      <header className="border-b border-line bg-white">
        <div className="container-edu py-8 lg:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-line bg-soft text-sm font-bold tracking-wide text-ink"
            >
              {monogramOf(institution.shortName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{t.institutionDetail.eyebrow}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <h1 className="text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
                  {institution.name}
                </h1>
                {institution.provenance.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
                <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                  {t.institutionTypes[institution.type]}
                </span>
                {placeLine ? <span>{placeLine}</span> : null}
                {website ? (
                  <>
                    {placeLine ? <span aria-hidden="true">·</span> : null}
                    <a
                      href={website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-orange-hover transition-colors hover:text-orange"
                    >
                      {website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </>
                ) : null}
              </div>

              {institution.description[locale] ? (
                <p className="mt-4 max-w-3xl text-pretty text-[15px] leading-7 text-charcoal">
                  {institution.description[locale]}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-1.5">
                {fieldKeys.map((field) => (
                  <Link
                    key={field}
                    href={`/search?q=${encodeURIComponent(t.fields[field])}&type=works`}
                    className="chip px-2.5 py-1.5 text-xs"
                  >
                    {t.fields[field]}
                  </Link>
                ))}
              </div>

              {!institution.provenance.isDemo ? null : (
                <p className="mt-4 max-w-2xl text-xs leading-5 text-muted">
                  {t.institutionDetail.metricsNote}
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container-edu py-8 lg:py-10">
        <MetricGrid>
          <MetricCard
            label={dbDetail?.dataNotice && institution.indexWorksCount !== undefined ? (locale === "id" ? "Publikasi di OpenAlex (semua tahun)" : "Works in OpenAlex (all years)") : t.institutionDetail.indexedWorks}
            value={dbDetail?.dataNotice && institution.indexWorksCount !== undefined ? institution.indexWorksCount : workList.length}
          />
          <MetricCard label={t.institutionDetail.authorsCount} value={metrics.authors.length} />
          <MetricCard label={t.institutionDetail.citationCount} value={metrics.citations} />
          <MetricCard label={t.institutionDetail.fieldsCount} value={metrics.fields.length} />
        </MetricGrid>
        <p className="mt-3 text-xs leading-5 text-muted">
          {dbDetail?.dataNotice ?? t.institutionDetail.metricsNote}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 space-y-12 lg:col-span-8">
            <section aria-labelledby="institution-publications-title">
              <div className="border-b border-line pb-4">
                <h2
                  id="institution-publications-title"
                  className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading"
                >
                  {t.institutionDetail.publications}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {dbDetail?.dataNotice
                    ? locale === "id"
                      ? `${workList.length} publikasi terbaru ${getReferenceWindow().label} dari OpenAlex`
                      : `${workList.length} latest publications for ${getReferenceWindow().label} from OpenAlex`
                    : format(t.authorDetail.publicationsCount, { count: workList.length })}
                </p>
              </div>
              <div className="mt-5">
                {workList.length > 0 ? (
                  <CompactWorkList works={workList} t={t} locale={locale} cards={dbDetail?.cardsByWorkId} />
                ) : (
                  <p className="rounded-lg border border-dashed border-line bg-soft/50 px-5 py-8 text-sm text-muted">
                    {t.institutionDetail.noWorks}
                  </p>
                )}
              </div>
              <div className="mt-8"><SponsoredBanner t={t} placement="detail-page" variant="inline" creative={pickCreative("institutions")} /></div>
            </section>

            <section aria-labelledby="institution-authors-title">
              <div className="border-b border-line pb-4">
                <h2
                  id="institution-authors-title"
                  className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading"
                >
                  {t.institutionDetail.associatedAuthors}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {metrics.authors.length} {unitLabel(t, "authors", metrics.authors.length)}
                </p>
              </div>

              {metrics.authors.length > 0 ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {metrics.authors.map((author) => {
                    const authorWorks = authorWorksCountById?.get(author.id) ?? getAuthorWorks(author.id).length;
                    return (
                      <Link
                        key={author.id}
                        href={`/authors/${author.id}`}
                        className="group flex items-start gap-3 rounded-lg border border-line bg-white p-4 transition-colors hover:border-orange"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-ink text-[11px] font-bold text-white"
                        >
                          {initials(author.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-orange-hover">
                            {author.name}
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-muted">
                            {author.topics.slice(0, 2).join(" · ")}
                          </span>
                          <span className="mt-1 block text-[11px] text-muted">
                            {authorWorks} {unitLabel(t, "works", authorWorks)}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-5 rounded-lg border border-dashed border-line bg-soft/50 px-5 py-8 text-sm text-muted">
                  {t.institutionDetail.noAuthors}
                </p>
              )}
            </section>
          </div>

          <aside className="min-w-0 lg:col-span-4">
            <div className="overflow-hidden rounded-lg border border-line bg-white lg:sticky lg:top-24">
              <h2 className="border-b border-line px-5 py-4 text-sm font-bold text-ink font-heading">
                {t.institutionDetail.about}
              </h2>
              <dl className="divide-y divide-line">
                {fact(t.institutionDetail.type, t.institutionTypes[institution.type])}
                {place ? fact(t.institutionDetail.location, place) : null}
                {country ? fact(t.institutionDetail.country, country) : null}
                {institution.foundingYear
                  ? fact(t.institutionDetail.founded, institution.foundingYear)
                  : null}
                {/* Rows with no value are hidden instead of showing a dash with no link. */}
                {website
                  ? fact(
                      t.institutionDetail.website,
                      <a
                        href={website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 break-all text-xs font-medium text-orange-hover hover:text-orange"
                      >
                        {website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>,
                    )
                  : null}
                {fieldKeys.length > 0
                  ? fact(
                      t.institutionDetail.researchFields,
                      <div className="flex flex-wrap gap-1.5">
                        {fieldKeys.map((field) => (
                          <span key={field} className="chip cursor-default hover:border-line hover:text-charcoal">
                            {t.fields[field]}
                          </span>
                        ))}
                      </div>,
                    )
                  : null}
                {repository
                  ? fact(
                      t.institutionDetail.repositoryLink,
                      <>
                        <Link
                          href={`/repositories/${repository.slug}`}
                          className="font-medium text-orange-hover hover:text-orange"
                        >
                          {repository.repositoryName}
                        </Link>
                        <span className="mt-1 block text-xs text-muted">
                          {repositoryWorksCount} {unitLabel(t, "works", repositoryWorksCount)} ·{" "}
                          {t.repoDirectory.publications}
                        </span>
                      </>,
                    )
                  : null}
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
