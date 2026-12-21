import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CloudOff, ExternalLink, SearchX } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Pagination } from "@/components/pagination";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { ThesisCard } from "@/components/thesis-card";
import {
  campusFilteredView,
  campusPath,
  campusThesesJsonLd,
  isCampusPageIndexable,
} from "@/lib/campus-theses";
import { campusThesisCopy } from "@/lib/campus-theses-copy";
import { getI18n, format } from "@/lib/i18n";
import { pickCreative } from "@/lib/marketing";
import { getCampusRepository } from "@/lib/providers/openalex-campus";
import { searchTheses } from "@/lib/providers/openalex-theses";
import { compactHref } from "@/lib/queries";
import { getReferenceWindow } from "@/lib/reference-policy";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/lib/types";

export const dynamic = "force-dynamic";

interface CampusPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ params, searchParams }: CampusPageProps): Promise<Metadata> {
  const { slug } = await params;
  const query = await searchParams;
  const { locale, t } = await getI18n();
  const copy = campusThesisCopy(locale);
  const campus = await getCampusRepository(slug);
  if (!campus || campus === "unavailable") {
    return pageMetadata({
      locale,
      title: t.theses.title,
      description: t.theses.description,
      path: campusPath(slug),
      noIndex: true,
    });
  }
  const result = await searchTheses({ kampus: campus.sourceId });
  const window = getReferenceWindow();
  const total = result.total.toLocaleString(locale === "id" ? "id-ID" : "en-US");
  return pageMetadata({
    locale,
    title: format(copy.campusTitle, { campus: campus.campusName, window: window.label }),
    description: format(copy.campusDescription, {
      total,
      campus: campus.campusName,
      window: window.label,
    }),
    path: campusPath(campus.slug),
    noIndex: !isCampusPageIndexable({
      available: result.available,
      total: result.total,
      filtered: campusFilteredView(query),
    }),
  });
}

export default async function CampusThesesPage({ params, searchParams }: CampusPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const { locale, t } = await getI18n();
  const copy = campusThesisCopy(locale);
  const campus = await getCampusRepository(slug);
  if (!campus) notFound();

  const breadcrumbs = (
    <div className="border-b border-line bg-soft/60">
      <div className="container-edu py-4">
        <Breadcrumbs
          items={[
            { label: t.common.breadcrumbHome, href: "/" },
            { label: t.theses.backToList, href: "/skripsi" },
            { label: campus === "unavailable" ? slug : campus.campusName },
          ]}
        />
      </div>
    </div>
  );

  if (campus === "unavailable") {
    return (
      <>
        {breadcrumbs}
        <div className="container-edu py-10" data-campus-state="unavailable">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">{t.theses.unavailableTitle}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{t.theses.unavailableText}</p>
          <Link href="/skripsi" className="btn btn-outline btn-sm mt-6">{t.theses.backToList}</Link>
        </div>
      </>
    );
  }

  const basePath = campusPath(campus.slug);
  const result = await searchTheses({ kampus: campus.sourceId, year: query.year, page: query.page });
  const window = getReferenceWindow();
  const selectedYear = result.years[0];
  const filtered = campusFilteredView(query);
  const indexable = isCampusPageIndexable({ available: result.available, total: result.total, filtered });
  const creative = pickCreative("theses", { query: campus.campusName });
  const heading = format(copy.campusHeading, { campus: campus.campusName });
  const intro = format(copy.campusIntro, {
    repository: campus.repositoryName,
    campus: campus.campusName,
    window: window.label,
  });
  const totalLabel = result.total.toLocaleString(locale === "id" ? "id-ID" : "en-US");
  const description = format(copy.campusDescription, {
    total: totalLabel,
    campus: campus.campusName,
    window: window.label,
  });
  const jsonLd = indexable
    ? JSON.stringify(
        campusThesesJsonLd({
          name: heading,
          description,
          campusName: campus.campusName,
          slug: campus.slug,
          items: result.items,
          total: result.total,
        }),
      ).replace(/</g, "\\u003c")
    : null;
  const yearFacets = result.yearCounts.length
    ? result.yearCounts
    : window.years.map((year) => ({ id: String(year), label: String(year), count: undefined }));

  return (
    <>
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} /> : null}
      {breadcrumbs}

      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-8 sm:py-10">
          <p className="eyebrow">{t.theses.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
            {heading}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-[15px] leading-7 text-muted">{intro}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <Link href={`/repositories/${campus.slug}`} className="inline-flex items-center gap-1.5 font-medium text-orange-hover hover:text-orange">
              {copy.campusRepositoryLink}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/skripsi" className="font-medium text-charcoal hover:text-orange-hover">{t.theses.backToList}</Link>
          </div>
        </div>
      </section>

      <div className="container-edu py-8 lg:py-10" data-campus-page={campus.slug}>
        <div className="border-b border-line pb-5">
          {result.available ? (
            <p className="text-sm text-charcoal" role="status" aria-live="polite">
              {format(t.theses.count, { total: totalLabel })}
            </p>
          ) : null}
          <p className="mt-1.5 max-w-xl text-[11px] leading-4 text-muted">{format(t.theses.countNote, { window: window.label })}</p>
          <p className="mt-1 max-w-xl text-[11px] leading-4 text-muted">{copy.campusScopeNote}</p>

          {result.available && result.total > 0 ? (
            <nav aria-label={t.theses.filterYear} className="mt-4">
              <ul className="flex flex-wrap gap-2">
                <li>
                  <Link
                    href={basePath}
                    aria-current={!selectedYear ? "true" : undefined}
                    className={`inline-flex h-8 items-center rounded-full border px-3 text-[12px] font-medium transition-colors ${
                      !selectedYear ? "border-ink bg-ink text-white" : "border-line bg-white text-charcoal hover:border-orange hover:text-orange-hover"
                    }`}
                  >
                    {t.theses.allYears}
                  </Link>
                </li>
                {yearFacets.map((year) => (
                  <li key={year.id}>
                    <Link
                      href={compactHref(basePath, { year: year.id })}
                      aria-current={selectedYear === year.id ? "true" : undefined}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium tabular-nums transition-colors ${
                        selectedYear === year.id ? "border-ink bg-ink text-white" : "border-line bg-white text-charcoal hover:border-orange hover:text-orange-hover"
                      }`}
                    >
                      {year.id}
                      {typeof year.count === "number" ? (
                        <span className={selectedYear === year.id ? "text-white/80" : "text-muted"}>{year.count.toLocaleString(locale === "id" ? "id-ID" : "en-US")}</span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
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
              <SponsoredBanner t={t} placement="search-empty" variant="inline" creative={pickCreative("empty", { query: campus.campusName })} />
            </div>
            <div className="mt-8 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-14 text-center">
              <SearchX className="mx-auto h-8 w-8 text-muted/60" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold tracking-[-0.03em] text-ink font-heading">{t.theses.emptyTitle}</h2>
              <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-muted">{t.theses.emptyText}</p>
              {selectedYear ? (
                <div className="mt-5">
                  <Link href={basePath} className="btn btn-dark btn-sm">{t.theses.clearFilters}</Link>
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
            params={selectedYear ? { year: selectedYear } : {}}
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
    </>
  );
}