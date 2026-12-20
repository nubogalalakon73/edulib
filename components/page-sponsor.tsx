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

interface PageSponsorProps {
  placement: Extract<SponsorPlacement, "site-header" | "site-footer">;
  variant: "strip" | "footer";
  label: string;
  partner: string;
  note: string;
  /** Small "try free" tag shown on every ad button. */
  freeTag: string;
  creatives: Dictionary["sponsored"]["creatives"];
}

/**
 * The site-wide top strip and footer promotion, matched to the page being
 * viewed (journal pages lead with the journal creative, a "skripsi" search with
 * the skripsi one, and so on). The footer leads with the page's first follow-up
 * so the two slots never show the same copy at once.
 */
export function PageSponsor({ placement, variant, label, partner, note, freeTag, creatives }: PageSponsorProps) {
  const pathname = usePathname() ?? "/";
  const params = useSearchParams();
  const pageLead = creativeForPage(pathname, { type: params?.get("type"), q: params?.get("q") });
  const lead: SponsorCreative = variant === "footer" ? (ROTATION_FOLLOW_UPS[pageLead][0] ?? pageLead) : pageLead;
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
      freeTag={freeTag}
    />
  );
}
