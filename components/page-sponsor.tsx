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

/** Pages where the search box comes first; their promotions sit below it instead. */
const SEARCH_FIRST_PATHS = new Set(["/", "/search"]);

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
  // The homepage and search page open with the search box: no promotion above it.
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
