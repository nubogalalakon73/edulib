import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  FileText,
  Library,
} from "lucide-react";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { pickCreative } from "@/lib/marketing";
import { HomeSearchForm } from "@/components/search-form";
import { Wordmark } from "@/components/logo";
import { catalogMetadata } from "@/lib/data";
import { readDiscoveryCoverage } from "@/lib/coverage-server";
import { getReferenceWindow } from "@/lib/reference-policy";
import { DiscoveryCoverageStats } from "@/components/discovery-coverage";
import { getI18n } from "@/lib/i18n";
import { SITE_URL, absoluteUrl, pageMetadata } from "@/lib/seo";
import { homeStructuredData, jsonLdString } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const base = pageMetadata({
    locale,
    title: t.home.heading,
    description: t.meta.description,
    path: "/",
    manualLanguageAlternates: true,
  });
  // Homepage share tags as Didi set them (metatags.io layout, 21 Dec 2026):
  // plain title without the site-name suffix, URL with a trailing slash,
  // plus meta name="title" and twitter:url. The image stays edulib's own
  // hero thumbnail (DEFAULT_OG_IMAGE) from pageMetadata.
  const homeUrl = `${SITE_URL}/`;
  return {
    ...base,
    openGraph: { ...base.openGraph, title: t.home.heading, url: homeUrl },
    twitter: { ...base.twitter, title: t.home.heading },
    other: { title: t.home.heading, "twitter:url": homeUrl },
  };
}

const INTEGRATION_NAMES = ["OpenAlex", "DOAJ", "Crossref", "OAI-PMH"];

export default async function HomePage() {
  const { locale, t } = await getI18n();

  const window = getReferenceWindow();
  const coverage = await readDiscoveryCoverage(window.fromYear, window.toYear);

  const cards = [
    {
      href: "/search?type=works",
      title: t.home.cardPublications.title,
      desc: t.home.cardPublications.desc,
      cta: t.home.cardPublications.cta,
      Icon: FileText,
      index: "01",
    },
    {
      href: "/search?type=sources",
      title: t.home.cardJournals.title,
      desc: t.home.cardJournals.desc,
      cta: t.home.cardJournals.cta,
      Icon: BookOpen,
      index: "02",
    },
    {
      href: "/repositories",
      title: t.home.cardRepositories.title,
      desc: t.home.cardRepositories.desc,
      cta: t.home.cardRepositories.cta,
      Icon: Library,
      index: "03",
    },
    {
      href: "/search?type=institutions",
      title: t.home.cardInstitutions.title,
      desc: t.home.cardInstitutions.desc,
      cta: t.home.cardInstitutions.cta,
      Icon: Building2,
      index: "04",
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(homeStructuredData(t.meta.description)) }} />
      {/* Next.js strips the ?lang= query from root alternate URLs, so the
          homepage emits its hreflang links directly. */}
      <link rel="alternate" hrefLang="id-ID" href={absoluteUrl("/?lang=id")} />
      <link rel="alternate" hrefLang="en" href={absoluteUrl("/?lang=en")} />
      <link rel="alternate" hrefLang="x-default" href={absoluteUrl("/")} />
      <section className="border-b border-line bg-white" data-release={catalogMetadata.release}>
        <div className="container-edu pb-12 pt-12 sm:pb-14 sm:pt-16 lg:pb-16 lg:pt-20">
          <div className="mx-auto max-w-4xl text-center">
            <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase leading-none tracking-[0.16em] text-muted sm:text-[11px]">
              <span className="h-1.5 w-1.5 bg-orange" aria-hidden="true" />
              {t.home.eyebrow}
            </p>

            <div className="mt-6 sm:mt-7">
              <Wordmark className="text-[64px] leading-none sm:text-[88px] lg:text-[104px]" priority />
            </div>

            <h1 className="mt-5 text-balance text-[24px] font-bold tracking-[-0.04em] text-ink sm:text-[32px] font-heading">
              {t.home.heading}
            </h1>
            <p className="mx-auto mt-3 max-w-2xl font-heading text-pretty text-[15px] font-bold leading-7 tracking-[-0.02em] text-muted sm:text-base" data-heading-subtitle="home">
              {t.home.supporting}
            </p>

            <div className="mt-8 sm:mt-9">
              <HomeSearchForm t={t} locale={locale} />
            </div>

            <DiscoveryCoverageStats initial={coverage} locale={locale} />
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-white py-5 sm:py-6">
        <div className="container-edu">
          <div className="mx-auto max-w-4xl">
            <SponsoredBanner t={t} placement="home-search" creative={pickCreative("home")} />
          </div>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="container-edu">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-7">
              <p className="eyebrow">{t.home.discoveryEyebrow}</p>
              <h2 className="mt-3 text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[34px] font-heading">
                {t.home.discoveryTitle}
              </h2>
            </div>
            <p className="text-pretty text-[14.5px] leading-7 text-muted lg:col-span-5">
              {t.home.discoveryIntro}
            </p>
          </div>

          <div className="mt-9 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(({ href, title, desc, cta, Icon, index }) => (
              <Link
                key={href}
                href={href}
                className="group flex flex-col bg-white p-6 transition-colors duration-150 hover:bg-soft"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-orange-tint text-orange-hover">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums tracking-[0.14em] text-muted/70">
                    {index}
                  </span>
                </div>
                <h3 className="mt-5 text-[17px] font-bold tracking-[-0.02em] text-ink transition-colors group-hover:text-orange-hover font-heading">
                  {title}
                </h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-6 text-muted">{desc}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-orange-hover">
                  {cta}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-soft">
        <div className="container-edu py-8 lg:py-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
            <div className="max-w-xl">
              <h2 className="text-[15px] font-bold text-ink font-heading">{t.home.sourceStripTitle}</h2>
              <p className="mt-1.5 text-[13.5px] leading-6 text-muted">
                {t.home.sourceStripText}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {INTEGRATION_NAMES.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-semibold text-charcoal"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-orange" aria-hidden="true" />
                  {name}
                </span>
              ))}
              <Link
                href="/about#data-sources"
                className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-orange-hover transition-colors hover:text-orange"
              >
                {t.footer.dataSources}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
