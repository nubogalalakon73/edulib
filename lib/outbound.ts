import type { SponsorCreative, SponsorPlacement } from "@/lib/marketing";

export type OutboundCreative = SponsorCreative | "default";

/**
 * Sends one anonymous click count to EDULIB. Only the fixed placement and
 * creative id are sent; no visitor data leaves the browser. Counting must
 * never block the outbound Cumlaude link.
 */
export function trackOutboundClick(placement: SponsorPlacement, creative: OutboundCreative): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({ placement, creative });
  try {
    if (typeof navigator.sendBeacon === "function") {
      const queued = navigator.sendBeacon("/api/outbound", new Blob([body], { type: "application/json" }));
      if (queued) return;
    }
  } catch {
    // Fall through to fetch below.
  }
  try {
    void fetch("/api/outbound", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      keepalive: true,
    });
  } catch {
    // Ignore network errors; the promotion link still opens.
  }
}
