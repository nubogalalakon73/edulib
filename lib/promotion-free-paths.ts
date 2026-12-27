/**
 * Pages that carry one invitation of their own and no other Cumlaude
 * promotion: no top strip, no box in the page, no footer promotion and no
 * corner card (owner's call, 27 Dec 2026). Client-safe: plain strings only.
 */
export const CTA_ONLY_PATHS: ReadonlySet<string> = new Set([
  "/blog/unduh-materi-sosialisasi-program-risbang-ta-2027",
]);

export function isCtaOnlyPath(pathname: string): boolean {
  return CTA_ONLY_PATHS.has(pathname.replace(/\/+$/, "") || "/");
}
