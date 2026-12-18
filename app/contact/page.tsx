import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { InfoHero } from "@/components/info-hero";
import { getI18n } from "@/lib/i18n";
import { cumlaudeInfoUrl } from "@/lib/marketing";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/site-contact";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ locale, title: t.contactPage.title, description: t.contactPage.intro, path: "/contact" });
}

export default async function ContactPage() {
  const { t } = await getI18n();
  const c = t.contactPage;
  return (
    <>
      <InfoHero eyebrow={c.eyebrow} title={c.title} intro={c.intro} />
      <div className="container-edu py-10 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-7">
            <div className="rounded-lg border border-line bg-white p-6 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{c.emailLabel}</p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-2 inline-flex items-center gap-2 break-all text-[22px] font-semibold text-ink hover:text-orange-hover"
              >
                <Mail className="h-5 w-5 shrink-0 text-orange-hover" aria-hidden="true" />
                {CONTACT_EMAIL}
              </a>
              <p className="mt-3 text-sm leading-6 text-muted">{c.copyHint}</p>
            </div>

            <section className="mt-10" aria-labelledby="contact-topics">
              <h2 id="contact-topics" className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                {c.topicsTitle}
              </h2>
              <dl className="mt-5 divide-y divide-line border-t border-line">
                {c.topics.map((topic) => (
                  <div key={topic.title} className="py-4">
                    <dt className="text-[15px] font-semibold text-ink">{topic.title}</dt>
                    <dd className="mt-1 text-[14.5px] leading-6 text-charcoal">{topic.body}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <aside className="space-y-5 lg:col-span-5">
            <div className="rounded-lg border border-line bg-soft/70 p-5">
              <h2 className="text-[17px] font-bold text-ink font-heading">{c.helpTitle}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{c.helpText}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/help" className="btn btn-primary btn-sm">{c.helpCta}</Link>
                <Link href="/faq" className="btn btn-outline btn-sm">{c.faqCta}</Link>
              </div>
            </div>
            <div className="rounded-lg border border-line bg-white p-5">
              <h2 className="text-[17px] font-bold text-ink font-heading">{c.cumlaudeTitle}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{c.cumlaudeText}</p>
              <a
                href={cumlaudeInfoUrl("contact", "contact-page")}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-orange-hover hover:underline"
              >
                {c.cumlaudeCta}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
