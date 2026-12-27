"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { SponsorSlides, type SponsorSlide } from "@/components/sponsor-slides";
import {
  ROTATION_FOLLOW_UPS,
  creativeForPage,
  cumlaudeReferralUrl,
  rotationFor,
  type SponsorCreative,
  type SponsorPlacement,
} from "@/lib/marketing";
import type { Dictionary } from "@/lib/dictionaries";
import { isCtaOnlyPath } from "@/lib/promotion-free-paths";

/** The search page opens with the search box: no top strip above it. */
const SEARCH_FIRST_PATHS = new Set(["/search"]);

/**
 * Pages with no site-wide strip at all (owner's call, 27 Dec 2026): the
 * homepage carries no Cumlaude box, and a document page (a publication or a
 * thesis) keeps only its one inline box.
 */
export function withoutSiteStrips(pathname: string): boolean {
  return pathname === "/" || isCtaOnlyPath(pathname) || /^\/works\/[^/]+\/?$/.test(pathname) || /^\/skripsi\/(?!kampus(?:\/|$))[^/]+\/?$/.test(pathname);
}

interface PageSponsorProps {
  placement: Extract<SponsorPlacement, "site-header" | "site-footer">;
  variant: "strip" | "footer";
  label: string;
  partner: string;
  note: string;
  creatives: Dictionary["sponsored"]["creatives"];
}

/**
 * The site-wide top strip and footer promotion, matched to the page being
 * viewed (journal pages lead with the journal creative, a "skripsi" search with
 * the skripsi one, and so on). The footer leads with the page's first follow-up
 * so the two slots never show the same copy at once.
 */
export function PageSponsor({ placement, variant, label, partner, note, creatives }: PageSponsorProps) {
  const pathname = usePathname() ?? "/";
  const params = useSearchParams();
  const pageLead = creativeForPage(pathname, { type: params?.get("type"), q: params?.get("q") });
  const lead: SponsorCreative = variant === "footer" ? (ROTATION_FOLLOW_UPS[pageLead][0] ?? pageLead) : pageLead;
  if (withoutSiteStrips(pathname)) return null;
  if (placement === "site-header" && SEARCH_FIRST_PATHS.has(pathname)) return null;
  const slides: SponsorSlide[] = rotationFor(lead).map((id) => ({
    creative: id,
    title: creatives[id].title,
    body: creatives[id].body,
    cta: creatives[id].cta,
    href: cumlaudeReferralUrl(placement, id),
  }));

  return (
    <SponsorSlides
      key={`${placement}-${lead}`}
      slides={slides}
      placement={placement}
      variant={variant}
      label={label}
      partner={partner}
      note={note}
    />
  );
}
