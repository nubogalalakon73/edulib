import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal-document";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: t.terms.title,
    description: t.terms.intro,
    path: "/terms",
  });
}

export default async function TermsPage() {
  const { t } = await getI18n();
  return <LegalDocument doc={t.terms} demoLabel={t.common.sampleData} />;
}
