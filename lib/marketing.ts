export const CUMLAUDE_ORIGIN = "https://cumlaude.cc/";
export const SPONSOR_PLACEMENTS = ["site-header", "home-search", "search-results", "search-empty", "repository-results", "repository-empty", "site-footer"] as const;
export type SponsorPlacement = typeof SPONSOR_PLACEMENTS[number];

/** Fixed attribution only: never transmit search terms, titles, names or PDFs. */
export function cumlaudeReferralUrl(placement: SponsorPlacement): string {
  const url = new URL(CUMLAUDE_ORIGIN);
  url.searchParams.set("utm_source", "edulib");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", "edulib_discovery");
  url.searchParams.set("utm_content", placement);
  return url.toString();
}
