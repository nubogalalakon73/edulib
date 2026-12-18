import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { datasetStats } from "@/lib/data";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/site-contact";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: locale === "en" ? "About" : "Tentang",
    description: t.about.lead,
    path: "/about",
  });
}

export default async function AboutPage() {
  const { locale, t } = await getI18n();

  const indexRows = [
    { label: t.categories.works, value: datasetStats.works, href: "/search?type=works" },
    { label: t.categories.authors, value: datasetStats.authors, href: "/search?type=authors" },
    { label: t.categories.sources, value: datasetStats.sources, href: "/search?type=sources" },
    {
      label: t.categories.institutions,
      value: datasetStats.institutions,
      href: "/search?type=institutions",
    },
    {
      label: t.categories.repositories,
      value: datasetStats.repositories,
      href: "/repositories",
    },
  ];

  return (
    <>
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-10 lg:py-14">
          <p className="eyebrow">{t.about.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[32px] font-bold leading-[1.12] tracking-[-0.04em] text-ink sm:text-[44px] font-heading">
            {t.about.title}
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-[16px] leading-8 text-muted">
            {t.about.lead}
          </p>
        </div>
      </section>

      <div className="container-edu py-10 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <div className="max-w-3xl space-y-4 text-[15px] leading-7 text-charcoal">
              <p>{t.about.p1}</p>
              <p>{t.about.p2}</p>
            </div>

            <section className="mt-12" aria-labelledby="how-title">
              <h2 id="how-title" className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.about.howTitle}
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {t.about.howItems.map((item, index) => (
                  <div key={item.title} className="rounded-lg border border-line bg-white p-5">
                    <span className="text-[11px] font-semibold tabular-nums tracking-[0.14em] text-orange-hover">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-2 text-[16px] font-bold leading-snug text-ink font-heading">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-6 text-muted">{item.text}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="data-sources" className="mt-12 scroll-mt-28" aria-labelledby="sources-title">
              <h2 id="sources-title" className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.about.sourcesTitle}
              </h2>
              <p className="mt-3 max-w-3xl text-[15px] leading-7 text-charcoal">
                {t.about.sourcesIntro}
              </p>
              <div className="mt-5 space-y-3">
                {t.about.sources.map((source) => (
                  <div key={source.name} className="rounded-lg border border-line bg-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[16px] font-bold text-ink font-heading">{source.name}</h3>
                      <span className="inline-flex items-center rounded border border-line bg-soft px-2.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                        {source.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted">{source.text}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-12 grid gap-8 sm:grid-cols-2">
              <div>
                <h2 className="text-[20px] font-bold tracking-[-0.03em] text-ink font-heading">
                  {t.about.demoTitle}
                </h2>
                <p className="mt-3 text-[14px] leading-7 text-charcoal">{t.about.demoText}</p>
              </div>
              <div>
                <h2 className="text-[20px] font-bold tracking-[-0.03em] text-ink font-heading">
                  {t.about.independenceTitle}
                </h2>
                <p className="mt-3 text-[14px] leading-7 text-charcoal">{t.about.independenceText}</p>
              </div>
            </section>

            <section id="contact" className="mt-12 scroll-mt-28 border-t border-line pt-8">
              <h2 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">
                {t.about.contactTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-[15px] leading-7 text-charcoal">
                {t.about.contactText}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn-primary btn-md">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {t.about.contactCta}
                </a>
                <Link href="/contact" className="btn btn-outline btn-md">
                  {t.footer.contact}
                </Link>
                <span className="text-xs text-muted">{t.about.contactNote}</span>
              </div>
            </section>
          </div>

          <aside className="min-w-0 lg:col-span-4">
            <div className="space-y-4 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-lg border border-line bg-white">
                <h2 className="border-b border-line px-5 py-4 text-sm font-bold text-ink font-heading">
                  {t.home.discoveryEyebrow}
                </h2>
                <dl className="divide-y divide-line">
                  {indexRows.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-3 px-5 py-3">
                      <dt className="text-[13px] text-charcoal">{row.label}</dt>
                      <dd className="flex items-center gap-2">
                        <Link
                          href={row.href}
                          className="text-sm font-semibold tabular-nums text-ink transition-colors hover:text-orange-hover"
                        >
                          {row.value}
                        </Link>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-lg border border-orange/30 bg-orange-tint p-5">
                <p className="text-[10px] font-semibold uppercase leading-4 tracking-[0.14em] text-muted">
                  {t.demoBar.split("—")[0].trim()}
                </p>
                <p className="mt-2 text-[13px] leading-6 text-charcoal">{t.footer.demo}</p>
              </div>

              <div className="rounded-lg border border-line bg-soft p-5 text-[13px] leading-6 text-muted">
                {t.sponsored.note}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
