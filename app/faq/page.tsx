import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { InfoHero } from "@/components/info-hero";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ locale, title: t.faq.title, description: t.faq.intro, path: "/faq" });
}

export default async function FaqPage() {
  const { t } = await getI18n();
  const f = t.faq;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: f.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <InfoHero eyebrow={f.eyebrow} title={f.title} intro={f.intro} />
      <div className="container-edu py-10 lg:py-14">
        <div className="max-w-3xl">
          <div className="divide-y divide-line border-y border-line">
            {f.items.map((item) => (
              <details key={item.q} className="group py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-semibold text-ink marker:hidden hover:text-orange-hover">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pb-5 text-[15px] leading-7 text-charcoal">{item.a}</p>
              </details>
            ))}
          </div>

          <div className="mt-10 rounded-lg border border-line bg-soft/70 p-5">
            <h2 className="text-[17px] font-bold text-ink font-heading">{f.moreTitle}</h2>
            <p className="mt-2 text-sm text-muted">{f.moreText}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/help" className="btn btn-primary btn-sm">{f.helpCta}</Link>
              <Link href="/contact" className="btn btn-outline btn-sm">{f.contactCta}</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
