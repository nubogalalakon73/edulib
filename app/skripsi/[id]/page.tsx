import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { DegreeBadge } from "@/components/thesis-card";
import { getI18n } from "@/lib/i18n";
import { intentFromQuery } from "@/lib/marketing";
import { getThesis, relatedTheses } from "@/lib/providers/openalex-theses";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { subfieldLabel } from "@/lib/subfield-labels";
import { ABSTRACT_DETAIL_CHARS, isThesisId, thesisJsonLd, truncate } from "@/lib/theses";

export const dynamic = "force-dynamic";

interface ThesisPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ThesisPageProps): Promise<Metadata> {
  const { id } = await params;
  const { locale, t } = await getI18n();
  if (!isThesisId(id)) return pageMetadata({ locale, title: t.theses.title, description: t.theses.description, path: "/skripsi", noIndex: true });
  const record = await getThesis(id);
  if (!record || record === "unavailable") {
    return pageMetadata({ locale, title: t.theses.title, description: t.theses.description, path: `/skripsi/${id}`, noIndex: true });
  }
  const label = record.degree ? t.theses.degree[record.degree] : t.theses.eyebrow;
  const description = truncate(
    [label, record.campus, String(record.year), record.abstract].filter(Boolean).join(" · "),
    160,
  );
  return pageMetadata({ locale, title: record.title, description, path: `/skripsi/${record.id}`, type: "article" });
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="border-b border-line py-3 last:border-b-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="mt-1 text-[14px] leading-6 text-ink">{value}</dd>
    </div>
  );
}

export default async function ThesisPage({ params }: ThesisPageProps) {
  const { id } = await params;
  if (!isThesisId(id)) notFound();
  const { locale, t } = await getI18n();
  const record = await getThesis(id);

  if (record === "unavailable") {
    return (
      <div className="container-edu py-14">
        <Breadcrumbs items={[{ label: t.theses.backToList, href: "/skripsi" }, { label: id }]} />
        <p className="mt-6 max-w-xl text-sm leading-6 text-muted" data-theses-state="unavailable">{t.theses.detailUnavailable}</p>
      </div>
    );
  }
  if (!record) notFound();

  const related = await relatedTheses(record);
  const creative = (record.degree ? intentFromQuery(record.degree) : null) ?? "skripsi";
  const jsonLd = JSON.stringify(thesisJsonLd(record, absoluteUrl(`/skripsi/${record.id}`))).replace(/</g, "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="container-edu py-8 lg:py-10">
        <Breadcrumbs
          items={[
            { label: t.theses.backToList, href: "/skripsi" },
            ...(record.campus && (record.campusId || record.repositoryId)
              ? [{ label: record.campus, href: `/skripsi?kampus=${record.campusId ?? record.repositoryId}` }]
              : []),
            { label: record.title },
          ]}
        />

        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:gap-10">
          <article className="min-w-0 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <DegreeBadge record={record} t={t} />
              <span className="text-[12px] tabular-nums text-muted">{record.year}</span>
            </div>
            <h1 className="mt-3 text-balance text-[26px] font-bold leading-[1.2] tracking-[-0.03em] text-ink sm:text-[32px] font-heading">
              {record.title}
            </h1>
            {record.authors.length ? (
              <p className="mt-3 text-[14px] text-charcoal">
                {t.theses.by} <span className="font-medium">{record.authors.join(", ")}</span>
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-2">
              {record.recordUrl ? (
                <a href={record.recordUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md">
                  {record.linkIsCampus ? t.theses.openRecord : t.theses.openSource}
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
              {record.fileUrl && record.fileUrl !== record.recordUrl ? (
                <a href={record.fileUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-md">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  {record.linkIsCampus ? t.theses.openFile : t.theses.openFileOther}
                </a>
              ) : null}
            </div>

            {record.abstract ? (
              <section className="mt-8">
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-ink font-heading">{t.theses.abstract}</h2>
                <p className="mt-3 text-pretty text-[15px] leading-7 text-charcoal">{truncate(record.abstract, ABSTRACT_DETAIL_CHARS)}</p>
                {record.abstract.length > ABSTRACT_DETAIL_CHARS && record.recordUrl ? (
                  <p className="mt-2 text-[13px] text-muted">{t.theses.readMore}</p>
                ) : null}
              </section>
            ) : null}

            <div className="mt-8">
              <SponsoredBanner t={t} placement="detail-page" variant="inline" creative={creative} />
            </div>

            <p className="mt-8 text-[11px] leading-5 text-muted">{t.theses.sourceNote}</p>
          </article>

          <aside className="min-w-0 lg:col-span-4">
            <dl className="rounded-lg border border-line px-5 py-2">
              {record.campus ? <Fact label={t.theses.campus} value={record.campus} /> : null}
              {record.repositoryName ? <Fact label={t.theses.repository} value={record.repositoryName} /> : null}
              <Fact label={t.theses.year} value={<span className="tabular-nums">{record.year}</span>} />
              <Fact
                label={t.theses.level}
                value={
                  record.degree && record.degreeSource
                    ? `${t.theses.degree[record.degree]} (${t.theses.degreeFrom[record.degreeSource]})`
                    : t.theses.degree.unknown
                }
              />
              {record.subfield ? (
                <Fact label={t.theses.major} value={subfieldLabel(record.subfield.id, record.subfield.label, locale)} />
              ) : null}
            </dl>

            {related.length ? (
              <section className="mt-8">
                <h2 className="text-[15px] font-bold tracking-[-0.02em] text-ink font-heading">{t.theses.related}</h2>
                <ul className="mt-3 space-y-3">
                  {related.map((item) => (
                    <li key={item.id}>
                      <Link href={`/skripsi/${item.id}`} className="text-[13.5px] leading-5 text-charcoal transition-colors hover:text-orange-hover">
                        {item.title}
                      </Link>
                      <span className="ml-1.5 text-[12px] tabular-nums text-muted">{item.year}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </aside>
        </div>
      </div>
    </>
  );
}
