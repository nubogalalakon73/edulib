import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { pickCreative } from "@/lib/marketing";
import { DemoPill, OaBadge } from "@/components/badges";
import { SaveButton } from "@/components/save-button";
import { getI18n } from "@/lib/i18n";
import { format, formatDate, initials } from "@/lib/i18n";
import {
  authorById,
  getCitingWorks,
  getReferencedWorks,
  getRepository,
  getSource,
  getWork,
  getWorkAuthors,
  getWorkCountries,
  getWorkInstitutions,
  getCitedByCount,
  institutionById,
  sourceById,
} from "@/lib/data";
import type { Dictionary } from "@/lib/dictionaries";
import type { Locale, Work } from "@/lib/types";
import { getWorkDetailFromDb } from "@/lib/db/search";
import { getRelatedWorks } from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";

interface WorkPageProps {
  params: Promise<{ id: string }>;
}

const SECTION_IDS = [
  "overview",
  "authors",
  "details",
  "institutions",
  "topics",
  "citations",
  "locations",
] as const;

function hostOf(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    return url;
  }
}

function CitedWorkRow({
  work,
  authors,
  sourceName,
  t,
}: {
  work: Work;
  authors: { id: string; name: string }[];
  sourceName?: string;
  t: Dictionary;
}) {
  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <span className="w-10 shrink-0 pt-0.5 text-[13px] font-semibold tabular-nums text-muted">
          {work.year}
        </span>
        <div className="min-w-0">
          <Link
            href={`/works/${work.id}`}
            className="font-heading text-pretty text-sm font-bold leading-snug tracking-[-0.02em] text-ink transition-colors hover:text-orange-hover"
          >
            {work.title}
          </Link>
          <p className="mt-1 text-xs leading-5 text-muted">
            {authors.map((author) => author.name).join(", ")}
            <span aria-hidden="true"> · </span>
            {sourceName ?? sourceById.get(work.sourceId)?.name}
            <span aria-hidden="true"> · </span>
            {t.workTypes[work.type]}
          </p>
        </div>
      </div>
    </li>
  );
}

export async function generateMetadata({ params }: WorkPageProps): Promise<Metadata> {
  const { id } = await params;
  const work = (await getWorkDetailFromDb(id))?.work ?? getWork(id);
  if (!work) return { title: "Publication not found" };
  const { locale, t } = await getI18n();
  const description =
    work.abstract.length > 158 ? `${work.abstract.slice(0, 155).trim()}…` : work.abstract;
  return pageMetadata({
    locale,
    title: work.title,
    description,
    path: `/works/${work.id}`,
    type: "article",
  });
}

export default async function WorkDetailPage({ params }: WorkPageProps) {
  const { id } = await params;
  const { locale, t } = await getI18n();
  const dbDetail = await getWorkDetailFromDb(id);
  const work = dbDetail?.work ?? getWork(id);
  if (!work) notFound();

  const authors = dbDetail?.authors ?? getWorkAuthors(work);
  const institutions = dbDetail?.institutions ?? getWorkInstitutions(work);
  const source = dbDetail ? dbDetail.source : getSource(work.sourceId);
  const repository = dbDetail ? dbDetail.repository : getRepository(work.repositoryId ?? "");
  const citingWorks = dbDetail?.citingWorks ?? getCitingWorks(work.id);
  const references = dbDetail?.referencedWorks ?? getReferencedWorks(work);
  const related = dbDetail?.relatedWorks ?? getRelatedWorks(work, 4);
  const citedByCount = dbDetail?.citedByCount ?? getCitedByCount(work.id);
  const countries = dbDetail?.countries ?? getWorkCountries(work);
  const authorsByWorkId = dbDetail?.authorsByWorkId;
  const citedByCountById = dbDetail?.citedByCountById;
  const sourceNameById = dbDetail?.sourceNameById;
  const institutionNameById = dbDetail?.institutionNameById;

  const sectionLabels: Record<(typeof SECTION_IDS)[number], string> = {
    overview: t.workDetail.navOverview,
    authors: t.workDetail.navAuthors,
    details: t.workDetail.navDetails,
    institutions: t.workDetail.navInstitutions,
    topics: t.workDetail.navTopics,
    citations: t.workDetail.navCitations,
    locations: t.workDetail.navLocations,
  };

  const volumeIssuePages = [
    work.volume ? `${t.workDetail.volume} ${work.volume}` : null,
    work.issue ? `${t.workDetail.issue} ${work.issue}` : null,
    work.pages ? `${t.workDetail.pages} ${work.pages}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const citationAuthorNames = authors
    .map((author) => author.name.replace(/^(Dr\.|Prof\.)\s+/i, ""))
    .join(", ");
  const citationText = `${citationAuthorNames} (${work.year}). ${work.title}. ${source?.name ?? ""}${
    work.volume ? `, ${work.volume}` : ""
  }${work.issue ? `(${work.issue})` : ""}${work.pages ? `, ${work.pages}` : ""}.${
    work.doi ? ` https://doi.org/${work.doi}` : ""
  }`;
  const relatedHref = `/search?q=${encodeURIComponent(t.fields[work.field])}&type=works`;

  const detailRow = (label: string, children: ReactNode) => (
    <div>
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
              { label: t.workDetail.breadcrumbRoot, href: "/search?type=works" },
              { label: work.title },
            ]}
          />
        </div>
      </div>

      <header className="border-b border-line bg-white">
        <div className="container-edu py-8 lg:py-10">
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded border border-line bg-soft px-2.5 py-1.5 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                {t.workTypes[work.type]}
              </span>
              <OaBadge
                oa={work.oa}
                verified={work.oaVerified}
                license={work.license}
                t={t}
                full
              />
              {work.provenance.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
            </div>

            <h1 className="mt-4 text-balance text-[28px] font-bold leading-[1.2] tracking-[-0.04em] text-ink sm:text-[36px] lg:text-[40px] font-heading">
              {work.title}
            </h1>

            <p className="mt-4 text-[15px] leading-7 text-charcoal">
              {authors.map((author, index) => (
                <span key={author.id}>
                  <Link
                    href={authorById.has(author.id) ? `/authors/${author.id}` : /^author-a\d+$/i.test(author.id) ? `https://openalex.org/${author.id.replace("author-", "").toUpperCase()}` : work.originalUrl ?? `/authors/${author.id}`}
                    className="font-medium transition-colors hover:text-orange-hover"
                  >
                    {author.name}
                  </Link>
                  {index < authors.length - 1 ? <span className="text-muted">, </span> : null}
                </span>
              ))}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span className="font-semibold tabular-nums text-charcoal">{work.year}</span>
              <span aria-hidden="true">·</span>
              {source ? (
                <Link
                  href={`/sources/${source.id}`}
                  className="font-medium text-charcoal transition-colors hover:text-orange-hover"
                >
                  {source.name}
                </Link>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>{t.languages[work.language]}</span>
              {countries.length > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{countries.join(", ")}</span>
                </>
              ) : null}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {work.originalUrl ? (
                <a
                  href={work.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-md"
                >
                  {t.workCard.originalSource}
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
              {work.doi ? (
                <a
                  href={`https://doi.org/${work.doi}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-md"
                >
                  {t.workCard.viewDoi}
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
              <Link href={relatedHref} className="btn btn-outline btn-md">
                {t.workCard.relatedWorks}
              </Link>
              <SaveButton workId={work.id} labels={t.workCard} size="md" title={work.title} authors={authors.map((a) => a.name).join(", ")} year={work.year} url={work.originalUrl ?? null} abstract={work.abstract} doi={work.doi} sourceId={work.sourceId} sourceName={source?.name} />
            </div>

            <p className="mt-4 max-w-3xl text-xs leading-5 text-muted">
              {t.workDetail.sampleNotice}
            </p>
          </div>
        </div>
      </header>

      <nav aria-label={t.workDetail.eyebrow} className="sticky top-16 z-20 border-b border-line bg-white">
        <div className="container-edu">
          <ul className="flex gap-6 overflow-x-auto py-3.5">
            {SECTION_IDS.map((sectionId) => (
              <li key={sectionId} className="shrink-0">
                <a
                  href={`#${sectionId}`}
                  className="whitespace-nowrap text-[13px] font-medium text-charcoal transition-colors hover:text-orange-hover"
                >
                  {sectionLabels[sectionId]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="container-edu py-8 lg:py-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 space-y-12 lg:col-span-8">
            <section id="overview" aria-labelledby="overview-title">
              <h2 id="overview-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.overviewTitle}
              </h2>
              <div className="mt-4 rounded-lg border border-line bg-white p-5 sm:p-6">
                <h3 className="meta-label font-bold font-heading">{t.workDetail.abstract}</h3>
                <p className="mt-3 text-pretty text-[15px] leading-8 text-charcoal">
                  {work.abstract || t.workDetail.noAbstract}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-muted">
                  <span>
                    {t.workDetail.languageLabel}:{" "}
                    <span className="font-medium text-charcoal">{t.languages[work.language]}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.filters.researchField}:{" "}
                    <Link
                      href={`/search?q=${encodeURIComponent(t.fields[work.field])}&type=works`}
                      className="font-medium text-orange-hover hover:text-orange"
                    >
                      {t.fields[work.field]}
                    </Link>
                  </span>
                </div>
              </div>
            </section>

            <SponsoredBanner t={t} placement="detail-page" variant="inline" creative={pickCreative("work-detail")} />

            <section id="authors" aria-labelledby="authors-title">
              <h2 id="authors-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.authorsTitle}
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {authors.map((author) => (
                  <div key={author.id} className="flex items-start gap-3 rounded-lg border border-line bg-white p-4">
                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-soft text-[11px] font-bold text-ink"
                    >
                      {initials(author.name)}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={authorById.has(author.id) ? `/authors/${author.id}` : /^author-a\d+$/i.test(author.id) ? `https://openalex.org/${author.id.replace("author-", "").toUpperCase()}` : work.originalUrl ?? `/authors/${author.id}`}
                        className="text-sm font-semibold leading-snug text-ink transition-colors hover:text-orange-hover"
                      >
                        {author.name}
                      </Link>
                      <p className="mt-1 text-xs leading-5 text-muted">
                        {author.affiliationIds.map((affiliationId, index) => (
                          <span key={affiliationId}>
                            <Link
                              href={`/institutions/${affiliationId}`}
                              className="transition-colors hover:text-orange-hover"
                            >
                              {institutionNameById?.get(affiliationId) ?? institutionById.get(affiliationId)?.name ?? affiliationId}
                            </Link>
                            {index < author.affiliationIds.length - 1 ? "; " : ""}
                          </span>
                        ))}
                      </p>
                      <a
                        href={`https://orcid.org/${author.orcid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-orange-hover hover:text-orange"
                      >
                        ORCID {author.orcid}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section id="details" aria-labelledby="details-title">
              <h2 id="details-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.publicationDetailsTitle}
              </h2>
              <dl className="mt-4 grid gap-x-8 gap-y-5 border-t border-line pt-5 sm:grid-cols-2">
                {detailRow(t.workDetail.publicationDate, formatDate(work.publicationDate, locale))}
                {detailRow(t.workDetail.type, t.workTypes[work.type])}
                {detailRow(
                  t.workDetail.source,
                  source ? (
                    <Link
                      href={`/sources/${source.id}`}
                      className="font-medium text-orange-hover hover:text-orange"
                    >
                      {source.name}
                    </Link>
                  ) : (
                    "—"
                  ),
                )}
                {detailRow(t.workDetail.publisher, source?.publisher ?? "—")}
                {detailRow(
                  t.workDetail.doi,
                  work.doi ? (
                    <a
                      href={`https://doi.org/${work.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all font-mono text-[12px] text-orange-hover hover:text-orange"
                    >
                      {work.doi}
                    </a>
                  ) : (
                    t.workCard.noDoi
                  ),
                )}
                {detailRow(t.workDetail.language, t.languages[work.language])}
                {detailRow(t.workDetail.volumeIssuePages, volumeIssuePages || "—")}
                {detailRow(t.workDetail.license, work.license ?? t.oa.noLicense)}
                {detailRow(
                  t.workDetail.oaStatus,
                  <OaBadge
                    oa={work.oa}
                    verified={work.oaVerified}
                    license={work.license}
                    t={t}
                    full
                  />,
                )}
              </dl>

              <div className="mt-6 rounded-lg border border-line bg-soft/70 p-4 sm:p-5">
                <h3 className="meta-label font-bold font-heading">{t.workDetail.citationInfo}</h3>
                <p className="mt-2 break-words text-[13.5px] leading-7 text-charcoal">{citationText}</p>
              </div>
            </section>

            <section id="institutions" aria-labelledby="institutions-title">
              <h2 id="institutions-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.institutionsTitle}
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {institutions.map((institution) => (
                  <Link
                    key={institution.id}
                    href={`/institutions/${institution.id}`}
                    className="group rounded-lg border border-line bg-white p-4 transition-colors hover:border-orange"
                  >
                    <p className="meta-label">{t.institutionTypes[institution.type]}</p>
                    <h3 className="mt-2 text-[15px] font-bold leading-snug text-ink transition-colors group-hover:text-orange-hover font-heading">
                      {institution.name}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      {institution.city}
                      {institution.province ? `, ${institution.province}` : ""} · {institution.country}
                    </p>
                  </Link>
                ))}
              </div>
            </section>

            <section id="topics" aria-labelledby="topics-title">
              <h2 id="topics-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.topicsTitle}
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/search?q=${encodeURIComponent(t.fields[work.field])}&type=works`}
                  className="inline-flex items-center rounded-md border border-orange/40 bg-orange-tint px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-orange"
                >
                  {t.fields[work.field]}
                </Link>
                {work.topics.map((topic) => (
                  <Link
                    key={topic}
                    href={`/search?q=${encodeURIComponent(topic)}&type=works`}
                    className="inline-flex items-center rounded-md border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-charcoal transition-colors hover:border-orange hover:text-orange-hover"
                  >
                    {topic}
                  </Link>
                ))}
              </div>
            </section>

            <section id="citations" aria-labelledby="citations-title">
              <h2 id="citations-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.citationsTitle}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{t.workDetail.citationsNote}</p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-md border border-line bg-white px-4 py-4">
                  <div className="meta-label">{t.workDetail.citedBy}</div>
                  <div className="mt-2 text-2xl font-semibold leading-none tabular-nums text-ink">
                    {citedByCount}
                  </div>
                </div>
                <div className="rounded-md border border-line bg-white px-4 py-4">
                  <div className="meta-label">{t.workDetail.referencesCount}</div>
                  <div className="mt-2 text-2xl font-semibold leading-none tabular-nums text-ink">
                    {references.length}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                <div>
                  <h3 className="text-[13px] font-bold text-ink font-heading">{t.workDetail.citingWorks}</h3>
                  {citingWorks.length > 0 ? (
                    <ul className="mt-2 divide-y divide-line border-y border-line">
                      {citingWorks.map((item) => (
                        <CitedWorkRow
                          key={item.id}
                          work={item}
                          authors={authorsByWorkId?.get(item.id) ?? getWorkAuthors(item)}
                          sourceName={sourceNameById?.get(item.sourceId) ?? sourceById.get(item.sourceId)?.name}
                          t={t}
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm leading-6 text-muted">{t.workDetail.noCiting}</p>
                  )}
                </div>
                <div>
                  <h3 className="text-[13px] font-bold text-ink font-heading">{t.workDetail.references}</h3>
                  {references.length > 0 ? (
                    <ul className="mt-2 divide-y divide-line border-y border-line">
                      {references.map((item) => (
                        <CitedWorkRow
                          key={item.id}
                          work={item}
                          authors={authorsByWorkId?.get(item.id) ?? getWorkAuthors(item)}
                          sourceName={sourceNameById?.get(item.sourceId) ?? sourceById.get(item.sourceId)?.name}
                          t={t}
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm leading-6 text-muted">{t.workDetail.noReferences}</p>
                  )}
                </div>
              </div>
            </section>

            <section id="locations" aria-labelledby="locations-title">
              <h2 id="locations-title" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.workDetail.locationsTitle}
              </h2>
              <div className="mt-4 space-y-3">
                {work.originalUrl ? (
                  <div className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="meta-label">01 · {t.workDetail.originalSource}</p>
                      <p className="mt-1.5 break-all text-sm font-medium text-charcoal">
                        {hostOf(work.originalUrl)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <OaBadge
                        oa={work.oa}
                        verified={work.oaVerified}
                        license={work.license}
                        t={t}
                      />
                      <a
                        href={work.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-sm"
                      >
                        {t.workCard.viewSource}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-line bg-soft/50 px-4 py-4 text-sm text-muted">
                    {t.workDetail.noOriginal}
                  </p>
                )}

                {repository ? (
                  <div className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="meta-label">02 · {t.workDetail.repositoryCopy}</p>
                      <p className="mt-1.5 text-sm font-medium text-charcoal">
                        {repository.repositoryName}
                      </p>
                      <p className="mt-1 break-all text-xs text-muted">{hostOf(repository.url)}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link href={`/repositories/${repository.slug}`} className="btn btn-outline btn-sm">
                        {t.workDetail.viewInRepository}
                      </Link>
                    </div>
                  </div>
                ) : null}

                {work.doi ? (
                  <div className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="meta-label">
                        {repository ? "03" : "02"} · {t.workDetail.doiResolver}
                      </p>
                      <p className="mt-1.5 break-all font-mono text-[12px] text-charcoal">
                        https://doi.org/{work.doi}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <a
                        href={`https://doi.org/${work.doi}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-sm"
                      >
                        {t.workCard.viewDoi}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          <aside className="min-w-0 lg:col-span-4">
            <div className="lg:sticky lg:top-32">
              <div className="rounded-lg border border-line bg-white p-5">
                <p className="meta-label">{t.workDetail.citationsTitle}</p>
                <div className="mt-3 flex items-end gap-2">
                  <span className="text-4xl font-semibold leading-none tabular-nums tracking-[-0.03em] text-ink">
                    {citedByCount}
                  </span>
                  <span className="pb-1 text-xs text-muted">
                    {citedByCount === 1 ? t.workDetail.metricCitation : t.workDetail.metricCitations}
                  </span>
                </div>
                <div className="mt-5">
                  <OaBadge
                    oa={work.oa}
                    verified={work.oaVerified}
                    license={work.license}
                    t={t}
                    full
                  />
                  <p className="mt-2 text-[11px] leading-5 text-muted">
                    {work.oaVerified ? t.oa.verified : t.oa.notVerified}
                  </p>
                </div>

                <dl className="mt-5 space-y-3.5 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="meta-label">{t.workDetail.source}</dt>
                    <dd className="mt-1 text-[13px] font-medium text-charcoal">
                      {source ? (
                        <Link href={`/sources/${source.id}`} className="hover:text-orange-hover">
                          {source.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="meta-label">{t.workDetail.publisher}</dt>
                    <dd className="mt-1 text-[13px] text-charcoal">{source?.publisher ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="meta-label">{t.workDetail.publicationDate}</dt>
                    <dd className="mt-1 text-[13px] text-charcoal">
                      {formatDate(work.publicationDate, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt className="meta-label">{t.workDetail.languageLabel}</dt>
                    <dd className="mt-1 text-[13px] text-charcoal">{t.languages[work.language]}</dd>
                  </div>
                  <div>
                    <dt className="meta-label">{t.workDetail.license}</dt>
                    <dd className="mt-1 text-[13px] text-charcoal">
                      {work.license ?? t.oa.noLicense}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="border-t border-line bg-soft/60">
          <div className="container-edu py-10 lg:py-12">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="eyebrow">{format(t.search.resultSummaryAll, { count: related.length, word: t.common.results })}</p>
                <h2 className="mt-2 text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">
                  {t.workCard.relatedWorks}
                </h2>
              </div>
              <Link
                href={relatedHref}
                className="text-[13px] font-semibold text-orange-hover transition-colors hover:text-orange"
              >
                {t.filters.researchField}: {t.fields[work.field]} →
              </Link>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {related.map((item) => (
                <article key={item.id} className="flex flex-col rounded-lg border border-line bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                      {t.workTypes[item.type]}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-muted">{item.year}</span>
                    <OaBadge oa={item.oa} verified={item.oaVerified} t={t} />
                  </div>
                  <h3 className="mt-3 text-pretty text-[16px] font-bold leading-snug text-ink font-heading">
                    <Link href={`/works/${item.id}`} className="transition-colors hover:text-orange-hover">
                      {item.title}
                    </Link>
                  </h3>
                  <p className="mt-2 flex-1 text-xs leading-5 text-muted">
                    {(authorsByWorkId?.get(item.id) ?? getWorkAuthors(item))
                      .map((author) => author.name)
                      .join(", ")}
                    <span aria-hidden="true"> · </span>
                    {sourceNameById?.get(item.sourceId) ?? sourceById.get(item.sourceId)?.name}
                  </p>
                  <div className="mt-3 text-xs text-muted">
                    {format(t.workCard.citedBy, { count: citedByCountById?.get(item.id) ?? getCitedByCount(item.id) })}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
