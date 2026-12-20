import { cumlaudeReferralUrl, rotationFor, type SponsorCreative, type SponsorPlacement } from "@/lib/marketing";
import type { Dictionary } from "@/lib/dictionaries";
import { SponsorSlides, type SponsorSlide } from "@/components/sponsor-slides";

interface SponsoredBannerProps {
  t: Dictionary;
  placement?: SponsorPlacement;
  variant?: "full" | "strip" | "inline" | "footer";
  /** Context-matched copy shown first; its follow-ups rotate after it. Omitted = the generic promotion. */
  creative?: SponsorCreative;
}

/** Clearly labelled cross-promotion, never an organic result or a paper.
 * Only fixed placement and creative attribution is sent to Cumlaude (no query/user data).
 */
export function SponsoredBanner({ t, placement = "home-search", variant = "full", creative }: SponsoredBannerProps) {
  const slides: SponsorSlide[] = creative
    ? rotationFor(creative).map((id) => ({
        creative: id,
        title: t.sponsored.creatives[id].title,
        body: t.sponsored.creatives[id].body,
        cta: t.sponsored.creatives[id].cta,
        href: cumlaudeReferralUrl(placement, id),
      }))
    : [{
        creative: "default",
        title: variant === "strip" ? t.sponsored.tagline : variant === "footer" ? t.sponsored.footerHeading : t.sponsored.copy,
        body: t.sponsored.description,
        cta: t.sponsored.cta,
        href: cumlaudeReferralUrl(placement),
      }];

  return (
    <SponsorSlides
      slides={slides}
      placement={placement}
      variant={variant}
      label={t.sponsored.label}
      partner={t.sponsored.partner}
      note={t.sponsored.note}
      freeTag={t.sponsored.freeTag}
    />
  );
}
