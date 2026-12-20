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
import { Pagination } from "@/components/pagination";
import { getI18n } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { byNewest, getSource } from "@/lib/data";
import { getSourceDetailFromDb } from "@/lib/db/search";
import { getDb } from "@/lib/db";
import { getSintaAccreditationForIssn } from "@/lib/db/sinta";
import { getSourceMetrics } from "@/lib/queries";
import { getReferenceWindow } from "@/lib/reference-policy";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/lib/types";

interface SourcePageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<SearchParams>;
}

export async function generateMetadata({ params }: SourcePageProps): Promise<Metadata> {
  const { id } = await params;
  const source = (await getSourceDetailFromDb(id))?.source ?? getSource(id);
  if (!source) return { title: "Journal not found" };
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: source.name,
    description: `${t.sourceDetail.eyebrow}: ${source.name}. ${source.description[locale]}`,
    path: `/sources/${source.id}`,
  });
}

export default async function SourceDetailPage({ params, searchParams }: SourcePageProps) {
  const { id } = await params;
  const query = (await searchParams) ?? {};
  const { locale, t } = await getI18n();
  const dbDetail = await getSourceDetailFromDb(id, query);
  const source = dbDetail?.source ?? getSource(id);
  if (!source) notFound();

  const db = await getDb();
  const sinta = db ? await getSintaAccreditationForIssn(db, source.issn, source.eissn) : null;

  const metrics = dbDetail?.metrics ?? getSourceMetrics(source.id);
  const workList = [...metrics.works].sort(byNewest);
  const totalWorks = dbDetail?.totalWorks ?? workList.length;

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
              { label: t.nav.sources, href: "/search?type=sources" },
              { label: source.name },
            ]}
          />
        </div>
      </div>

      <header className="border-b border-line bg-white">
        <div className="container-edu py-8 lg:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-orange/30 bg-orange-tint text-orange-hover"
            >
              <span className="text-2xl font-semibold leading-none">J</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{t.sourceDetail.eyebrow}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <h1 className="text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
                  {source.name}
                </h1>
                {source.provenance.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
                <span>
                  {t.sourceDetail.issn} <span className="font-medium text-charcoal">{source.issn}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t.sourceDetail.eissn}{" "}
                  <span className="font-medium text-charcoal">{source.eissn}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{source.publisher}</span>
                <span aria-hidden="true">·</span>
                <span>{source.country}</span>
              </div>

              <p className="mt-4 max-w-3xl text-pretty text-[15px] leading-7 text-charcoal">
                {source.description[locale]}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded border border-orange/40 bg-orange-tint px-2.5 py-1.5 text-xs font-semibold text-ink">
                  {t.sourceOa[source.openAccess]}
                </span>
                {sinta ? (
                  <span className="inline-flex items-center rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800">
                    Sinta {sinta.rank}
                  </span>
                ) : null}
                <Link
                  href={`/search?q=${encodeURIComponent(t.fields[source.field])}&type=works`}
                  className="chip px-2.5 py-1.5 text-xs"
                >
                  {t.fields[source.field]}
                </Link>
              </div>

              {!source.provenance.isDemo ? null : (
                <p className="mt-4 max-w-2xl text-xs leading-5 text-muted">
                  {t.sourceDetail.metricsNote}
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container-edu py-8 lg:py-10">
        <MetricGrid>
          <MetricCard label={t.sourceDetail.indexedWorks} value={totalWorks} />
          <MetricCard label={t.sourceDetail.citationsReceived} value={metrics.citations} />
          <MetricCard label={t.sourceDetail.openAccessShare} value={`${metrics.oaShare}%`} />
          <MetricCard label={t.sourceDetail.activePeriod} value={metrics.activePeriod} />
        </MetricGrid>
        <p className="mt-3 text-xs leading-5 text-muted">{t.sourceDetail.metricsNote}</p>
        {source.provenance.provider === "openalex" ? (
          <p className="mt-1 text-xs leading-5 text-muted">
            {locale === "id"
              ? "Diambil langsung dari OpenAlex untuk referensi lima tahun terakhir. Publikasi terindeks adalah total lima tahun; metrik lain mengikuti rekaman pada halaman ini."
              : "Fetched live from OpenAlex for the last five years. Indexed publications are the five-year total; other metrics cover the records on this page."}
          </p>
        ) : null}

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-10">
          <section className="min-w-0 lg:col-span-8" aria-labelledby="source-records-title">
            <div className="border-b border-line pb-4">
              <h2
                id="source-records-title"
                className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading"
              >
                {t.sourceDetail.publicationRecords}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {source.provenance.provider === "openalex"
                  ? locale === "id"
                    ? `${totalWorks} publikasi ${getReferenceWindow().label} di indeks OpenAlex (bukan jumlah record tersimpan di EDULIB)`
                    : `${totalWorks} publications for ${getReferenceWindow().label} in the OpenAlex index (not records stored in EDULIB)`
                  : format(t.sourceDetail.publicationCountLabel, { count: totalWorks })}
              </p>
            </div>
            <div className="mt-5">
              {workList.length > 0 ? (
                <CompactWorkList works={workList} t={t} locale={locale} cards={dbDetail?.cardsByWorkId} />
              ) : (
                <p className="rounded-lg border border-dashed border-line bg-soft/50 px-5 py-8 text-sm text-muted">
                  {t.sourceDetail.noWorks}
                </p>
              )}
            </div>
            <Pagination
              basePath={`/sources/${source.id}`}
              params={query}
              page={dbDetail?.page ?? 1}
              totalPages={dbDetail?.totalPages ?? 1}
              labels={{ previous: t.pagination.previous, next: t.pagination.next, label: t.pagination.label, pageOf: t.pagination.pageOf }}
            />
            <div className="mt-8"><SponsoredBanner t={t} placement="detail-page" variant="inline" creative={pickCreative("sources")} /></div>
          </section>

          <aside className="min-w-0 lg:col-span-4">
            <div className="overflow-hidden rounded-lg border border-line bg-white lg:sticky lg:top-24">
              <h2 className="border-b border-line px-5 py-4 text-sm font-bold text-ink font-heading">
                {t.sourceDetail.eyebrow}
              </h2>
              <dl className="divide-y divide-line">
                {fact(t.sourceDetail.issn, source.issn)}
                {fact(t.sourceDetail.eissn, source.eissn)}
                {sinta
                  ? fact(
                      "Akreditasi Sinta",
                      <span className="inline-flex items-center gap-1.5">
                        <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          {sinta.rank}
                        </span>
                        {sinta.decreeNumber ? <span className="text-xs text-muted">{sinta.decreeNumber}{sinta.decreeYear ? ` (${sinta.decreeYear})` : ""}</span> : null}
                      </span>,
                    )
                  : null}
                {fact(t.sourceDetail.publisher, source.publisher)}
                {fact(t.sourceDetail.country, source.country)}
                {fact(
                  t.sourceDetail.scope,
                  <span className="leading-6">{source.description[locale]}</span>,
                )}
                {fact(
                  t.sourceDetail.openAccessInfo,
                  <span className="inline-flex items-center rounded border border-orange/40 bg-orange-tint px-2 py-1 text-xs font-semibold text-ink">
                    {t.sourceOa[source.openAccess]}
                  </span>,
                )}
                {fact(
                  t.sourceDetail.website,
                  source.website ? (
                    <a
                      href={source.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all text-xs font-medium text-orange-hover hover:text-orange"
                    >
                      {source.website.replace(/^https?:\/\//, "")}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  ) : (
                    <span>—</span>
                  ),
                )}
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
