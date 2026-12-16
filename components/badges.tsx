import { Lock, Unlock } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";
import type { OaiStatus, OAStatus } from "@/lib/types";

interface OaBadgeProps {
  oa: OAStatus;
  verified: boolean;
  license?: string | null;
  t: Dictionary;
  full?: boolean;
}

export function OaBadge({ oa, verified, license, t, full = false }: OaBadgeProps) {
  const isOpen = oa === "open" && verified;
  const isClosed = oa === "closed" && verified;
  const label = isOpen
    ? full
      ? t.oa.openVerified
      : t.oa.open
    : isClosed
      ? t.oa.closed
      : t.oa.unknown;
  const Icon = isOpen ? Unlock : Lock;

  return (
    <span
      title={isOpen ? t.oa.openVerified : label}
      className={[
        "inline-flex items-center gap-1.5 rounded border font-semibold leading-none",
        full ? "px-2.5 py-1.5 text-xs" : "px-2 py-1 text-[10px] uppercase tracking-[0.08em]",
        isOpen
          ? "border-orange/40 bg-orange-tint text-ink"
          : "border-line bg-soft text-muted",
      ].join(" ")}
    >
      <Icon className={`${full ? "h-3.5 w-3.5" : "h-3 w-3"} shrink-0 ${isOpen ? "text-orange-hover" : ""}`} aria-hidden="true" />
      <span>
        {label}
        {full && isOpen && license ? (
          <span className="font-normal tracking-normal text-charcoal"> · {license}</span>
        ) : null}
      </span>
    </span>
  );
}

export function OaiBadge({ status, t }: { status: OaiStatus; t: Dictionary }) {
  const label =
    status === "available"
      ? t.repoDirectory.oaiAvailable
      : status === "unavailable"
        ? t.repoDirectory.oaiUnavailable
        : t.repoDirectory.oaiUnknown;
  const dot =
    status === "available"
      ? "bg-orange"
      : status === "unavailable"
        ? "bg-muted/50"
        : "bg-muted/30";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] ${
        status === "available"
          ? "border-orange/30 bg-orange-tint text-charcoal"
          : "border-line bg-soft text-muted"
      }`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export function DemoPill({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.1em] text-muted ${className}`}
    >
      {label}
    </span>
  );
}
