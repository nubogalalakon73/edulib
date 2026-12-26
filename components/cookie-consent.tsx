"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

import { CONSENT_COOKIE, CONSENT_EVENT, readConsent } from "@/lib/cookie-consent";

const CONSENT_MAX_AGE = 365 * 24 * 60 * 60;

function writeConsent(value: string) {
  try {
    document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

interface CookieConsentProps {
  title: string;
  body: string;
  /** One-line text for small screens. */
  shortBody: string;
  accept: string;
  reject: string;
  learnMore: string;
  privacyHref: string;
}

export function CookieConsent({ title, body, shortBody, accept, reject, learnMore, privacyHref }: CookieConsentProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (readConsent() === null) setVisible(true);
  }, []);

  function acceptAll() {
    writeConsent("all");
    setVisible(false);
  }

  function essentialOnly() {
    writeConsent("essential");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label={title}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white px-3 py-2 shadow-lg sm:px-6 sm:py-4"
    >
      <div className="mx-auto flex max-w-5xl items-center gap-2 sm:gap-3 sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="hidden text-sm font-bold font-heading text-ink sm:block">{title}</p>
          <p className="text-[11.5px] leading-4 text-muted sm:hidden">
            {shortBody}{" "}
            <Link href={privacyHref} className="font-semibold text-orange-hover hover:underline">{learnMore}</Link>
          </p>
          <p className="mt-1 hidden text-sm leading-5 text-muted sm:block">{body}</p>
          <Link href={privacyHref} className="mt-1 hidden text-xs font-semibold text-orange-hover hover:underline sm:inline-block">
            {learnMore}
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={essentialOnly}
            className="rounded-md border border-line px-2 py-1.5 text-[11px] font-semibold text-ink transition-colors hover:bg-soft sm:px-3 sm:py-2 sm:text-xs"
          >
            {reject}
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="rounded-md bg-ink px-2 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-orange-hover sm:px-3 sm:py-2 sm:text-xs"
          >
            {accept}
          </button>
          <button
            type="button"
            onClick={essentialOnly}
            aria-label="Close"
            className="hidden h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-ink sm:inline-flex"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
