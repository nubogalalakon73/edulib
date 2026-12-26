import { Suspense } from "react";
import { VercelAnalytics } from "@/components/vercel-analytics";
import { PageSponsor } from "@/components/page-sponsor";
import { SponsorNudge } from "@/components/sponsor-nudge";
import { CookieConsent } from "@/components/cookie-consent";
import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DataSourceBar } from "@/components/data-source-bar";
import { getI18n } from "@/lib/i18n";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, languageAlternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t.meta.title,
      template: `%s — ${SITE_NAME}`,
    },
    description: t.meta.description,
    applicationName: SITE_NAME,
    verification: {
      google: "G_-JYahZR8Xo6tMvYuZwCR0tUMajRoxFWvl7H1_l0gE",
    },
    alternates: {
      canonical: `${SITE_URL}/`,
      languages: languageAlternates("/"),
    },
    openGraph: {
      title: t.meta.title,
      description: t.meta.description,
      url: `${SITE_URL}/`,
      siteName: SITE_NAME,
      locale: locale === "id" ? "id_ID" : "en_US",
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: t.meta.title,
      description: t.meta.description,
      images: [{ url: DEFAULT_OG_IMAGE.url, alt: DEFAULT_OG_IMAGE.alt }],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();

  return (
    <html lang={locale}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-orange focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
        >
          {t.common.skipToContent}
        </a>
        <DataSourceBar locale={locale} />
        <SiteHeader locale={locale} labels={t.nav} />
        <Suspense fallback={null}>
          <PageSponsor
            placement="site-header"
            variant="strip"
            label={t.sponsored.label}
            partner={t.sponsored.partner}
            note={t.sponsored.note}
            creatives={t.sponsored.creatives}
          />
        </Suspense>
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter locale={locale} t={t} />
        <SponsorNudge
          label={t.sponsored.label}
          close={t.sponsored.nudge.close}
          dialogLabel={t.sponsored.nudge.dialogLabel}
          creatives={t.sponsored.creatives}
        />
        <CookieConsent
          title={t.cookieConsent.title}
          body={t.cookieConsent.body}
          shortBody={t.cookieConsent.shortBody}
          accept={t.cookieConsent.accept}
          reject={t.cookieConsent.reject}
          learnMore={t.cookieConsent.learnMore}
          privacyHref="/privacy"
        />
        <VercelAnalytics />
      </body>
    </html>
  );
}
