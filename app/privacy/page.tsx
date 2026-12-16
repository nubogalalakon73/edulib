import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal-document";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: t.privacy.title,
    description: t.privacy.intro,
    path: "/privacy",
  });
}

export default async function PrivacyPage() {
  const { t } = await getI18n();
  return <LegalDocument doc={t.privacy} demoLabel={t.common.sampleData} />;
}
