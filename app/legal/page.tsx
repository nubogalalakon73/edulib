import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InfoHero } from "@/components/info-hero";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ locale, title: t.legalPage.title, description: t.legalPage.intro, path: "/legal" });
}

export default async function LegalPage() {
  const { t } = await getI18n();
  const l = t.legalPage;
  return (
    <>
      <InfoHero eyebrow={l.eyebrow} title={l.title} intro={l.intro} />
      <div className="container-edu py-10 lg:py-14">
        <div className="max-w-3xl">
          <div className="grid gap-4 sm:grid-cols-2">
            {l.docs.map((doc) => (
              <Link
                key={doc.href}
                href={doc.href}
                className="group rounded-lg border border-line bg-white p-5 transition-colors hover:border-orange"
              >
                <h2 className="flex items-center justify-between gap-3 text-[18px] font-bold text-ink font-heading">
                  {doc.title}
                  <ArrowRight className="h-4 w-4 shrink-0 text-orange-hover transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted">{doc.body}</p>
              </Link>
            ))}
          </div>

          <section className="mt-12" aria-labelledby="legal-principles">
            <h2 id="legal-principles" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
              {l.principlesTitle}
            </h2>
            <ul className="mt-5 divide-y divide-line border-t border-line">
              {l.principles.map((item) => (
                <li key={item.title} className="py-4">
                  <h3 className="text-[15px] font-bold text-ink font-heading">{item.title}</h3>
                  <p className="mt-1 text-[14.5px] leading-6 text-charcoal">{item.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <p className="mt-8 text-sm text-muted">{l.contactText}</p>
        </div>
      </div>
    </>
  );
}
