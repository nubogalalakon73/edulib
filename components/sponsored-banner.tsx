import { ArrowUpRight } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";

/**
 * Labelled sponsored placement. It sits after the primary search interface
 * and is visually separate from organic results. Links carry rel="sponsored".
 */
export function SponsoredBanner({ t }: { t: Dictionary }) {
  return (
    <aside
      aria-label={t.sponsored.label}
      className="rounded-lg border border-line bg-orange-tint px-4 py-4 sm:px-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 sm:items-center">
          <div
            aria-hidden="true"
            className="relative hidden h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-white sm:flex"
          >
            <span className="h-5 w-5 rotate-45 rounded-[3px] bg-[#1F4193]" />
            <span className="absolute bottom-1.5 right-1.5 h-2.5 w-1 rotate-45 rounded-sm bg-orange" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-4 tracking-[0.12em] text-white">
                {t.sponsored.label}
              </span>
              <span className="text-[10px] font-semibold uppercase leading-4 tracking-[0.12em] text-muted">
                {t.sponsored.partner}
              </span>
            </div>
            <p className="mt-1.5 text-[15px] font-semibold leading-snug text-ink">
              {t.sponsored.copy}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <a
            href="https://cumlaude.cc"
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="btn btn-dark btn-sm"
          >
            {t.sponsored.cta}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <p className="max-w-xs text-[11px] leading-4 text-muted sm:text-right">
            {t.sponsored.note}
          </p>
        </div>
      </div>
    </aside>
  );
}
