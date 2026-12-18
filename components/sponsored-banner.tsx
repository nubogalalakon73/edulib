import { ArrowUpRight, BookOpen, Sparkles } from "lucide-react";
import { cumlaudeReferralUrl, type SponsorCreative, type SponsorPlacement } from "@/lib/marketing";
import type { Dictionary } from "@/lib/dictionaries";

interface SponsoredBannerProps {
  t: Dictionary;
  placement?: SponsorPlacement;
  variant?: "full" | "strip" | "inline" | "footer";
  /** Context-matched copy and landing page; omitted = the generic promotion. */
  creative?: SponsorCreative;
}

/** Clearly labelled cross-promotion, never an organic result or a paper.
 * Only fixed placement attribution is sent to Cumlaude (no query/user data).
 */
export function SponsoredBanner({ t, placement = "home-search", variant = "full", creative }: SponsoredBannerProps) {
  const href = cumlaudeReferralUrl(placement, creative);
  const copy = creative ? t.sponsored.creatives[creative] : null;
  const cta = copy?.cta ?? t.sponsored.cta;
  if (variant === "strip") return (
    <aside aria-label={`${t.sponsored.label} · Cumlaude`} className="border-b border-orange/20 bg-orange-tint" data-sponsored="cumlaude" data-sponsor-placement={placement} data-sponsor-creative={creative}>
      <div className="container-edu flex items-center justify-between gap-3 py-2.5">
        <div className="min-w-0">
          <span className="text-[9px] font-bold uppercase tracking-[0.13em] text-orange-hover">{t.sponsored.label} · Cumlaude</span>
          <p className="mt-0.5 text-[11px] font-medium leading-4 text-charcoal sm:text-xs">{copy?.title ?? t.sponsored.tagline}</p>
        </div>
        <a href={href} target="_blank" rel="sponsored noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-orange-hover sm:px-4 sm:text-xs">
          {cta}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );

  const dark = variant === "footer";
  return (
    <aside aria-labelledby={`sponsor-title-${placement}`} className={`rounded-xl border px-5 py-5 sm:px-6 sm:py-6 ${dark ? "border-white/15 bg-white/[0.04] text-white" : "border-orange/25 bg-orange-tint text-ink"}`} data-sponsored="cumlaude" data-sponsor-placement={placement} data-sponsor-creative={creative}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-lg border sm:flex ${dark ? "border-white/15 bg-white/10 text-orange" : "border-orange/20 bg-white text-orange-hover"}`} aria-hidden="true"><BookOpen className="h-6 w-6" /></div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${dark ? "bg-orange text-ink" : "bg-ink text-white"}`}>{t.sponsored.label}</span>
              <span className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${dark ? "text-white/60" : "text-muted"}`}>{t.sponsored.partner}</span>
            </div>
            <h2 id={`sponsor-title-${placement}`} className="mt-2 text-base font-bold leading-snug sm:text-lg font-heading">{copy?.title ?? (dark ? t.sponsored.footerHeading : t.sponsored.copy)}</h2>
            <p className={`mt-1.5 max-w-2xl text-xs leading-6 sm:text-[13px] ${dark ? "text-white/65" : "text-charcoal"}`}>{copy?.body ?? t.sponsored.description}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:max-w-[215px] sm:items-end">
          <a href={href} target="_blank" rel="sponsored noopener noreferrer" className={`inline-flex items-center gap-2 rounded-md px-5 py-3 text-sm font-semibold transition-colors ${dark ? "bg-orange text-ink hover:bg-white" : "bg-ink text-white hover:bg-orange-hover"}`}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />{cta}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
          <p className={`text-[10px] leading-4 sm:text-right ${dark ? "text-white/45" : "text-muted"}`}>{t.sponsored.note}</p>
        </div>
      </div>
    </aside>
  );
}
