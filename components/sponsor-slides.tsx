"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, Sparkles } from "lucide-react";
import { ROTATION_INTERVAL_MS } from "@/lib/marketing";

export interface SponsorSlide {
  creative: string;
  title: string;
  body: string;
  cta: string;
  href: string;
}

interface SponsorSlidesProps {
  slides: SponsorSlide[];
  placement: string;
  variant: "full" | "strip" | "inline" | "footer";
  label: string;
  partner: string;
  note: string;
  /** Small "try free" tag shown on every button; skipped when the button already says it. */
  freeTag: string;
}

/**
 * Shows each slide in turn with a fade. All slides share one grid cell, so the
 * box keeps the height of the tallest slide and the page never shifts.
 * Rotation pauses on hover/focus, in background tabs, and stops entirely when
 * the visitor prefers reduced motion. The first slide is rendered on the server.
 */
export function SponsorSlides({ slides, placement, variant, label, partner, note, freeTag }: SponsorSlidesProps) {
  const [active, setActive] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    if (slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (paused.current || document.hidden) return;
      setActive((current) => (current + 1) % slides.length);
    }, ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const pause = () => { paused.current = true; };
  const resume = () => { paused.current = false; };
  const dark = variant === "footer";
  const current = slides[active] ?? slides[0];
  const tag = (cta: string, size: "sm" | "md") =>
    sameText(cta, freeTag) ? null : (
      <FreeTag text={freeTag} dark={dark} size={size} />
    );

  const dots = slides.length > 1 ? (
    <div className="flex items-center gap-1" aria-hidden="true">
      {slides.map((slide, index) => (
        <span
          key={slide.creative}
          className={`h-1 rounded-full transition-all duration-300 ${index === active ? `w-4 ${dark ? "bg-orange" : "bg-orange-hover"}` : `w-1.5 ${dark ? "bg-white/25" : "bg-ink/15"}`}`}
        />
      ))}
    </div>
  ) : null;

  const layer = (index: number) =>
    `[grid-area:1/1] motion-safe:transition-opacity motion-safe:duration-500 ${index === active ? "opacity-100" : "pointer-events-none invisible opacity-0"}`;

  if (variant === "strip") return (
    <aside
      aria-label={`${label} · Cumlaude`}
      className="border-b border-orange/20 bg-orange-tint"
      data-sponsored="cumlaude"
      data-sponsor-placement={placement}
      data-sponsor-creative={current.creative}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <div className="container-edu grid py-2.5">
        {slides.map((slide, index) => (
          <div key={slide.creative} className={`${layer(index)} flex items-center justify-between gap-3`} aria-hidden={index !== active}>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.13em] text-orange-hover">{label} · Cumlaude</span>
                {index === active ? dots : null}
              </div>
              <p className="mt-0.5 text-[11px] font-medium leading-4 text-charcoal sm:text-xs">{slide.title}</p>
            </div>
            <a
              href={slide.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              tabIndex={index === active ? undefined : -1}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-orange-hover sm:px-4 sm:text-xs"
            >
              {slide.cta}{tag(slide.cta, "sm")}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        ))}
      </div>
    </aside>
  );

  return (
    <aside
      aria-labelledby={`sponsor-title-${placement}`}
      className={`grid rounded-xl border px-5 py-5 sm:px-6 sm:py-6 ${dark ? "border-white/15 bg-white/[0.04] text-white" : "border-orange/25 bg-orange-tint text-ink"}`}
      data-sponsored="cumlaude"
      data-sponsor-placement={placement}
      data-sponsor-creative={current.creative}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
    >
      {slides.map((slide, index) => (
        <div key={slide.creative} className={`${layer(index)} flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between`} aria-hidden={index !== active}>
          <div className="flex min-w-0 items-start gap-4">
            <div className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-lg border sm:flex ${dark ? "border-white/15 bg-white/10 text-orange" : "border-orange/20 bg-white text-orange-hover"}`} aria-hidden="true"><BookOpen className="h-6 w-6" /></div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${dark ? "bg-orange text-ink" : "bg-ink text-white"}`}>{label}</span>
                <span className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${dark ? "text-white/60" : "text-muted"}`}>{partner}</span>
                {dots}
              </div>
              <h2 id={index === active ? `sponsor-title-${placement}` : undefined} className="mt-2 text-base font-bold leading-snug sm:text-lg font-heading">{slide.title}</h2>
              <p className={`mt-1.5 max-w-2xl text-xs leading-6 sm:text-[13px] ${dark ? "text-white/65" : "text-charcoal"}`}>{slide.body}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2 sm:max-w-[215px] sm:items-end">
            <a
              href={slide.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              tabIndex={index === active ? undefined : -1}
              className={`inline-flex items-center gap-2 rounded-md px-5 py-3 text-sm font-semibold transition-colors ${dark ? "bg-orange text-ink hover:bg-white" : "bg-ink text-white hover:bg-orange-hover"}`}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />{slide.cta}{tag(slide.cta, "md")}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <p className={`text-[10px] leading-4 sm:text-right ${dark ? "text-white/45" : "text-muted"}`}>{note}</p>
          </div>
        </div>
      ))}
    </aside>
  );
}

/** True when two labels read the same, ignoring case and spacing. */
export function sameText(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** The "Coba gratis" pill inside an ad button. */
export function FreeTag({ text, dark = false, size = "sm" }: { text: string; dark?: boolean; size?: "sm" | "md" }) {
  return (
    <span
      className={`rounded-full font-bold uppercase tracking-[0.08em] ${size === "md" ? "px-2 py-0.5 text-[10px]" : "px-1.5 py-px text-[9px]"} ${dark ? "bg-ink text-orange" : "bg-orange text-ink"}`}
    >
      {text}
    </span>
  );
}
