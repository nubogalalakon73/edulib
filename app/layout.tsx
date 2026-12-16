import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DemoBar } from "@/components/demo-bar";
import { hasRealWorksFromDb } from "@/lib/db/search";
import { getI18n } from "@/lib/i18n";
import { SITE_NAME, SITE_URL, languageAlternates } from "@/lib/seo";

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
    alternates: {
      canonical: "/",
      languages: languageAlternates("/"),
    },
    openGraph: {
      title: t.meta.title,
      description: t.meta.description,
      url: "/",
      siteName: SITE_NAME,
      locale: locale === "id" ? "id_ID" : "en_US",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: t.meta.title,
      description: t.meta.description,
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  // The demo banner is shown only while the app is not serving real
  // (non-demo) records from the database.
  const hasRealWorks = await hasRealWorksFromDb();

  return (
    <html lang={locale}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-orange focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
        >
          {t.common.skipToContent}
        </a>
        {hasRealWorks === true ? null : <DemoBar t={t} />}
        <SiteHeader locale={locale} labels={t.nav} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter locale={locale} t={t} />
      </body>
    </html>
  );
}
