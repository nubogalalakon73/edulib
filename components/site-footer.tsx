import { Suspense } from "react";
import { PageSponsor } from "@/components/page-sponsor";
import Link from "next/link";
import { Wordmark } from "@/components/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { campusDirectoryCopy } from "@/lib/campus-theses-copy";
import type { Dictionary } from "@/lib/dictionaries";
import { cumlaudeInfoUrl } from "@/lib/marketing";
import type { Locale } from "@/lib/types";
import { CONTACT_EMAIL } from "@/lib/site-contact";
import { getReferenceWindow } from "@/lib/reference-policy";

interface SiteFooterProps {
  locale: Locale;
  t: Dictionary;
}

export interface FooterLinkGroup {
  title: string;
  links: { href: string; label: string; external?: boolean }[];
}

/** About, Legal and Help groups shown next to Explore in the footer. */
export function footerLinkGroups(t: Dictionary): FooterLinkGroup[] {
  return [
    {
      title: t.footer.aboutGroup,
      links: [
        { href: "/about", label: t.footer.about },
        { href: cumlaudeInfoUrl("home", "site-footer-about"), label: t.footer.aboutCumlaude, external: true },
        { href: "/about#data-sources", label: t.footer.dataSources },
        { href: "/blog", label: t.footer.blog },
        { href: "/contact", label: t.footer.contact },
      ],
    },
    {
      title: t.footer.legal,
      links: [
        { href: "/privacy", label: t.footer.privacy },
        { href: "/terms", label: t.footer.terms },
        { href: "/legal", label: t.footer.legalOverview },
      ],
    },
    {
      title: t.footer.help,
      links: [
        { href: "/help", label: t.footer.helpCenter },
        { href: "/faq", label: t.footer.faq },
      ],
    },
  ];
}

export function SiteFooter({ locale, t }: SiteFooterProps) {
  const campusDirectoryLabel = campusDirectoryCopy(locale).title;
  const exploreLinks = [
    { href: "/search?type=works", label: t.nav.works },
    { href: "/search?type=authors", label: t.nav.authors },
    { href: "/search?type=sources", label: t.nav.sources },
    { href: "/search?type=institutions", label: t.nav.institutions },
    { href: "/repositories", label: t.nav.repositories },
    { href: "/skripsi/kampus", label: campusDirectoryLabel },
  ];
  const linkGroups = footerLinkGroups(t);

  return (
    <footer className="mt-auto bg-ink text-white">
      <div className="container-edu py-12 lg:py-14">
        <div className="mb-10">
          <Suspense fallback={null}>
            <PageSponsor
              placement="site-footer"
              variant="footer"
              label={t.sponsored.label}
              partner={t.sponsored.partner}
              note={t.sponsored.note}
              creatives={t.sponsored.creatives}
            />
          </Suspense>
        </div>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Wordmark tone="dark" className="text-[30px]" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-orange">
              {t.footer.tagline}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/65">
              {t.footer.description}
            </p>
            <p className="mt-5 text-xs leading-relaxed text-white/45">{t.footer.demo}</p>
            <p className="mt-2 text-xs leading-relaxed text-white/45" data-reference-window={getReferenceWindow().label}>
              {locale === "id"
                ? `Sumber metadata: OpenAlex, Crossref, DOAJ, DataCite, dan repositori kampus (OAI-PMH). Referensi 5 tahun: ${getReferenceWindow().label}.`
                : `Metadata sources: OpenAlex, Crossref, DOAJ, DataCite and campus repositories (OAI-PMH). 5-year references: ${getReferenceWindow().label}.`}{" "}
              <Link href="/about#data-sources" className="underline underline-offset-2 hover:text-orange">
                {locale === "id" ? "Lihat sumber & tanggal" : "Sources & dates"}
              </Link>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 font-heading">
                {t.footer.explore}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {exploreLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-white/75 transition-colors hover:text-orange"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            {linkGroups.map((group) => (
              <div key={group.title}>
                <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 font-heading">
                  {group.title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {group.links.map((link) =>
                    link.external ? (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-white/75 transition-colors hover:text-orange"
                        >
                          {link.label}
                        </a>
                      </li>
                    ) : (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="text-sm text-white/75 transition-colors hover:text-orange"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-white/50 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-5">
            <span>{t.footer.rights}</span>
            <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
            <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-orange">{CONTACT_EMAIL}</a>
            <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
            <span>{t.footer.sponsorNote}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-white/45">{t.footer.language}</span>
            <LanguageSwitcher locale={locale} tone="dark" />
          </div>
        </div>
      </div>
    </footer>
  );
}
