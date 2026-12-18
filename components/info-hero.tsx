export function InfoHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <section className="border-b border-line bg-soft/70">
      <div className="container-edu py-10 lg:py-14">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-balance text-[32px] font-bold leading-[1.12] tracking-[-0.04em] text-ink sm:text-[44px] font-heading">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-pretty text-[16px] leading-8 text-muted">{intro}</p>
      </div>
    </section>
  );
}
