"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

const CONSENT_COOKIE = "edulib_cookie_consent";
const CONSENT_MAX_AGE = 365 * 24 * 60 * 60;

function readConsent(): string | null {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function writeConsent(value: string) {
  try {
    document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
  } catch {
    // Ignore storage failures.
  }
}

interface CookieConsentProps {
  title: string;
  body: string;
  accept: string;
  reject: string;
  learnMore: string;
  privacyHref: string;
}

export function CookieConsent({ title, body, accept, reject, learnMore, privacyHref }: CookieConsentProps) {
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
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white px-4 py-4 shadow-lg sm:px-6"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold font-heading text-ink">{title}</p>
          <p className="mt-1 text-xs leading-5 text-muted sm:text-sm">{body}</p>
          <Link href={privacyHref} className="mt-1 inline-block text-xs font-semibold text-orange-hover hover:underline">
            {learnMore}
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={essentialOnly}
            className="rounded-md border border-line px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
          >
            {reject}
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="rounded-md bg-ink px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-hover"
          >
            {accept}
          </button>
          <button
            type="button"
            onClick={essentialOnly}
            aria-label="Close"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
