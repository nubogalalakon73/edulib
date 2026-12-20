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
import { getAuthorDetailFromDb } from "@/lib/db/search";
import { getI18n } from "@/lib/i18n";
import { format, initials } from "@/lib/i18n";
import {
  authorById,
  byNewest,
  getAuthor,
  getAuthorCitations,
  getAuthorOpenAccessCount,
  getAuthorWorks,
  getCoAuthors,
  institutionById,
} from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { getReferenceWindow } from "@/lib/reference-policy";
import { isIndexableAuthorProfile } from "@/lib/profile-index";

interface AuthorPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { id } = await params;
  const dbDetail = await getAuthorDetailFromDb(id);
  const author = dbDetail?.author ?? getAuthor(id);
  if (!author) return { title: "Author not found" };
  const { locale, t } = await getI18n();
  const affiliations = author.affiliationIds
    .map(
      (affiliationId) =>
        dbDetail?.institutionNameById.get(affiliationId) ??
        institutionById.get(affiliationId)?.name,
    )
    .filter(Boolean)
    .join(", ");
  return pageMetadata({
    locale,
    title: author.name,
    description: `${t.authorDetail.eyebrow}: ${author.name}${
      affiliations ? ` — ${affiliations}` : ""
    }. ${t.authorDetail.profileNote}`,
    path: `/authors/${author.id}`,
    type: "profile",
    // Thin profiles stay reachable but are kept out of search results (lib/profile-index.ts).
    noIndex: !isIndexableAuthorProfile({
      id: author.id,
      orcid: author.orcid,
      affiliationCount: author.affiliationIds.length,
      workCount: dbDetail ? dbDetail.works.length : getAuthorWorks(author.id).length,
    }),
  });
}

export default async function AuthorDetailPage({ params }: AuthorPageProps) {
  const { id } = await params;
  const { locale, t } = await getI18n();
  const dbDetail = await getAuthorDetailFromDb(id);
  const author = dbDetail?.author ?? getAuthor(id);
  if (!author) notFound();

  const workList = dbDetail
    ? [...dbDetail.works].sort(byNewest)
    : getAuthorWorks(author.id).sort(byNewest);
  const citations = dbDetail?.citations ?? getAuthorCitations(author.id);
  const openAccessCount = dbDetail?.openAccessCount ?? getAuthorOpenAccessCount(author.id);
  const coAuthors = dbDetail?.coAuthors ?? getCoAuthors(author.id);
  const institutionNameById = dbDetail?.institutionNameById;
  const orcid = author.orcid?.trim() ?? "";
  const topics = author.topics.filter((topic) => topic?.trim());
  const hasProfileFacts =
    Boolean(orcid) || author.affiliationIds.length > 0 || topics.length > 0 || coAuthors.length > 0;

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
              { label: t.nav.authors, href: "/search?type=authors" },
              { label: author.name },
            ]}
          />
        </div>
      </div>

      <header className="border-b border-line bg-white">
        <div className="container-edu py-8 lg:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-ink text-lg font-bold tracking-wide text-white"
            >
              {initials(author.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{t.authorDetail.eyebrow}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <h1 className="text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
                  {author.name}
                </h1>
                {author.provenance.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">
                {orcid ? (
                  <>
                    <a
                      href={`https://orcid.org/${orcid}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-orange-hover transition-colors hover:text-orange"
                    >
                      ORCID {orcid}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    {author.affiliationIds.length > 0 ? (
                      <span className="hidden h-3 w-px bg-line sm:block" aria-hidden="true" />
                    ) : null}
                  </>
                ) : null}
                {author.affiliationIds.length > 0 ? (
                <span>
                  {t.authorDetail.affiliation}:{" "}
                  {author.affiliationIds.map((affiliationId, index) => (
                        <span key={affiliationId}>
                          <Link
                            href={`/institutions/${affiliationId}`}
                            className="font-medium text-charcoal transition-colors hover:text-orange-hover"
                          >
                            {institutionNameById?.get(affiliationId) ?? institutionById.get(affiliationId)?.name ?? affiliationId}
                          </Link>
                          {index < author.affiliationIds.length - 1 ? "; " : ""}
                        </span>
                      ))}
                </span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {topics.map((topic) => (
                  <Link
                    key={topic}
                    href={`/search?q=${encodeURIComponent(topic)}&type=works`}
                    className="inline-flex items-center rounded-md border border-line bg-white px-2.5 py-1 text-xs font-medium text-charcoal transition-colors hover:border-orange hover:text-orange-hover"
                  >
                    {topic}
                  </Link>
                ))}
              </div>

              {!author.provenance.isDemo ? null : (
                <p className="mt-4 max-w-2xl text-xs leading-5 text-muted">
                {t.authorDetail.profileNote} {t.authorDetail.orcidNote}
              </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container-edu py-8 lg:py-10">
        <MetricGrid>
          <MetricCard
            label={dbDetail?.dataNotice && author.indexWorksCount !== undefined ? (locale === "id" ? "Publikasi di OpenAlex (semua tahun)" : "Works in OpenAlex (all years)") : t.authorDetail.indexedWorks}
            value={dbDetail?.dataNotice && author.indexWorksCount !== undefined ? author.indexWorksCount : workList.length}
          />
          <MetricCard label={t.authorDetail.citedByTotal} value={citations} />
          <MetricCard label={t.authorDetail.openAccessWorks} value={openAccessCount} />
          <MetricCard label={t.authorDetail.coAuthors} value={coAuthors.length} />
        </MetricGrid>
        {dbDetail?.dataNotice ? (
          <p className="mt-3 text-xs leading-5 text-muted">{dbDetail.dataNotice}</p>
        ) : !author.provenance.isDemo ? null : (
          <p className="mt-3 text-xs leading-5 text-muted">{t.authorDetail.metricsNote}</p>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-10">
          <section className="min-w-0 lg:col-span-8" aria-labelledby="author-publications-title">
            <div className="border-b border-line pb-4">
              <h2
                id="author-publications-title"
                className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading"
              >
                {t.authorDetail.publications}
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
                  {t.authorDetail.noWorks}
                </p>
              )}
            </div>
            <div className="mt-8"><SponsoredBanner t={t} placement="detail-page" variant="inline" creative={pickCreative("authors")} /></div>
          </section>

          <aside className="min-w-0 lg:col-span-4">
            {hasProfileFacts ? (
            <div className="overflow-hidden rounded-lg border border-line bg-white lg:sticky lg:top-24">
              <h2 className="border-b border-line px-5 py-4 text-sm font-bold text-ink font-heading">
                {t.authorDetail.eyebrow}
              </h2>
              <dl className="divide-y divide-line">
                {/* Rows with no value are hidden instead of showing a dash with no link. */}
                {orcid
                  ? fact(
                      t.authorDetail.orcid,
                      <a
                        href={`https://orcid.org/${orcid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-orange-hover hover:text-orange"
                      >
                        {orcid}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>,
                    )
                  : null}
                {author.affiliationIds.length > 0
                  ? fact(
                      t.authorDetail.affiliation,
                      author.affiliationIds.map((affiliationId, index) => (
                        <span key={affiliationId}>
                          <Link
                            href={`/institutions/${affiliationId}`}
                            className="font-medium text-orange-hover hover:text-orange"
                          >
                            {institutionNameById?.get(affiliationId) ?? institutionById.get(affiliationId)?.name ?? affiliationId}
                          </Link>
                          {index < author.affiliationIds.length - 1 ? "; " : ""}
                        </span>
                      )),
                    )
                  : null}
                {topics.length > 0
                  ? fact(
                      t.authorDetail.researchTopics,
                      <div className="flex flex-wrap gap-1.5">
                        {topics.map((topic) => (
                          <span key={topic} className="chip cursor-default hover:border-line hover:text-charcoal">
                            {topic}
                          </span>
                        ))}
                      </div>,
                    )
                  : null}
                {coAuthors.length > 0
                  ? fact(
                      t.authorDetail.coAuthors,
                      <span>
                        {coAuthors.map((coAuthor, index) => (
                          <span key={coAuthor.id}>
                            <Link
                              href={`/authors/${coAuthor.id}`}
                              className="transition-colors hover:text-orange-hover"
                            >
                              {coAuthor.name}
                            </Link>
                            {index < coAuthors.length - 1 ? ", " : ""}
                          </span>
                        ))}
                      </span>,
                    )
                  : null}
              </dl>
            </div>
            ) : null}
          </aside>
        </div>
      </div>
    </>
  );
}
