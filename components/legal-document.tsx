import { DemoPill } from "@/components/badges";

export interface LegalDoc {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: { title: string; body: string }[];
}

export function LegalDocument({ doc, demoLabel }: { doc: LegalDoc; demoLabel: string }) {
  return (
    <>
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-10 lg:py-12">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="eyebrow">{doc.eyebrow}</p>
            <DemoPill label={demoLabel} />
          </div>
          <h1 className="mt-3 text-balance text-[32px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[40px] font-heading">
            {doc.title}
          </h1>
          <p className="mt-3 text-xs text-muted">{doc.updated}</p>
        </div>
      </section>

      <div className="container-edu py-10 lg:py-14">
        <div className="max-w-3xl">
          <p className="text-pretty text-[17px] leading-8 text-charcoal">{doc.intro}</p>
          <div className="mt-8 divide-y divide-line border-t border-line">
            {doc.sections.map((section, index) => (
              <section key={section.title} className="py-6">
                <div className="flex gap-4">
                  <span className="w-6 shrink-0 pt-0.5 text-xs font-semibold tabular-nums tracking-wide text-orange-hover">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-bold leading-snug tracking-[-0.03em] text-ink font-heading">
                      {section.title}
                    </h2>
                    <p className="mt-2 text-[15px] leading-7 text-charcoal">{section.body}</p>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
