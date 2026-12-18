import type { Metadata } from "next";
import Link from "next/link";
import { InfoHero } from "@/components/info-hero";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ locale, title: t.help.title, description: t.help.intro, path: "/help" });
}

export default async function HelpPage() {
  const { t } = await getI18n();
  const h = t.help;
  return (
    <>
      <InfoHero eyebrow={h.eyebrow} title={h.title} intro={h.intro} />
      <div className="container-edu py-10 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <nav className="lg:col-span-3" aria-label={h.title}>
            <ul className="flex flex-wrap gap-2 lg:sticky lg:top-28 lg:flex-col lg:gap-1">
              {h.topics.map((topic) => (
                <li key={topic.id}>
                  <a
                    href={`#${topic.id}`}
                    className="block rounded-md px-3 py-1.5 text-sm text-charcoal hover:bg-soft hover:text-orange-hover"
                  >
                    {topic.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 space-y-10 lg:col-span-9">
            {h.topics.map((topic) => (
              <section key={topic.id} id={topic.id} className="scroll-mt-28" aria-labelledby={`${topic.id}-title`}>
                <h2 id={`${topic.id}-title`} className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">
                  {topic.title}
                </h2>
                <ol className="mt-4 space-y-3">
                  {topic.steps.map((step, index) => (
                    <li key={step} className="flex gap-3 text-[15px] leading-7 text-charcoal">
                      <span className="mt-0.5 w-6 shrink-0 text-xs font-semibold tabular-nums tracking-wide text-orange-hover">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            <div className="rounded-lg border border-line bg-soft/70 p-5">
              <h2 className="text-[17px] font-bold text-ink font-heading">{h.stillTitle}</h2>
              <p className="mt-2 text-sm text-muted">{h.stillText}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/faq" className="btn btn-primary btn-sm">{h.faqCta}</Link>
                <Link href="/contact" className="btn btn-outline btn-sm">{h.contactCta}</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
