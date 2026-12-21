import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CAMPUS_THESES_MIN_FOR_INDEX } from "@/lib/campus-theses";
import { campusDirectoryCopy } from "@/lib/campus-theses-copy";
import { campusPath } from "@/lib/campus-theses";
import { getI18n, format } from "@/lib/i18n";
import { campusThesisDirectory } from "@/lib/providers/openalex-campus";
import { getReferenceWindow } from "@/lib/reference-policy";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  const copy = campusDirectoryCopy(locale);
  const window = getReferenceWindow();
  return pageMetadata({
    locale,
    title: copy.title,
    description: format(copy.description, {
      min: CAMPUS_THESES_MIN_FOR_INDEX,
      window: window.label,
    }),
    path: "/skripsi/kampus",
    noIndex: false,
  });
}

export default async function CampusDirectoryPage() {
  const { locale, t } = await getI18n();
  const copy = campusDirectoryCopy(locale);
  const window = getReferenceWindow();
  const entries = await campusThesisDirectory();

  const breadcrumbs = (
    <div className="border-b border-line bg-soft/60">
      <div className="container-edu py-4">
        <Breadcrumbs
          items={[
            { label: t.common.breadcrumbHome, href: "/" },
            { label: t.theses.backToList, href: "/skripsi" },
            { label: copy.title },
          ]}
        />
      </div>
    </div>
  );

  if (entries === "unavailable") {
    return (
      <>
        {breadcrumbs}
        <div className="container-edu py-10" data-campus-directory-state="unavailable">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">{t.theses.unavailableTitle}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{t.theses.unavailableText}</p>
          <Link href="/skripsi" className="btn btn-outline btn-sm mt-6">{t.theses.backToList}</Link>
        </div>
      </>
    );
  }

  return (
    <>
      {breadcrumbs}
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-8 sm:py-10">
          <p className="eyebrow">{t.theses.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[36px] font-heading">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-[15px] leading-7 text-muted">
            {format(copy.description, {
              min: CAMPUS_THESES_MIN_FOR_INDEX,
              window: window.label,
            })}
          </p>
          {entries.length > 0 ? (
            <p className="mt-4 text-sm text-charcoal" role="status" aria-live="polite">
              {format(copy.count, { total: entries.length.toLocaleString(locale === "id" ? "id-ID" : "en-US") })}
            </p>
          ) : null}
        </div>
      </section>

      <div className="container-edu py-8 lg:py-10" data-campus-directory="true">
        {entries.length === 0 ? (
          <div className="mt-8 rounded-lg border border-dashed border-line bg-soft/50 px-6 py-14 text-center">
            <h2 className="mt-3 text-lg font-bold tracking-[-0.03em] text-ink font-heading">{copy.emptyTitle}</h2>
            <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-6 text-muted">{copy.emptyText}</p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => (
              <li key={entry.sourceId} className="rounded-lg border border-line bg-white p-5">
                <h2 className="text-[16px] font-bold tracking-[-0.02em] text-ink font-heading">
                  <Link href={campusPath(entry.slug)} className="hover:text-orange-hover">
                    {entry.campusName}
                  </Link>
                </h2>
                <p className="mt-1 text-[13px] text-muted">{entry.repositoryName}</p>
                <p className="mt-3 text-sm font-medium text-charcoal">
                  {format(copy.thesisCount, {
                    count: entry.thesisCount.toLocaleString(locale === "id" ? "id-ID" : "en-US"),
                  })}
                </p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[13px]">
                  <Link href={campusPath(entry.slug)} className="font-medium text-orange-hover hover:text-orange">
                    {copy.viewCampus}
                  </Link>
                  <Link href={`/repositories/${entry.slug}`} className="inline-flex items-center gap-1.5 font-medium text-charcoal hover:text-orange-hover">
                    {copy.repositoryProfile}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
