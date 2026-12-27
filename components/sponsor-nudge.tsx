"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CONSENT_EVENT, readConsent } from "@/lib/cookie-consent";
import { usePathname } from "next/navigation";
import { isCtaOnlyPath } from "@/lib/promotion-free-paths";
import { ArrowUpRight, X } from "lucide-react";
import { creativeForPage, cumlaudeReferralUrl, type SponsorCreative } from "@/lib/marketing";
import { trackOutboundClick } from "@/lib/outbound";
import type { Dictionary } from "@/lib/dictionaries";

/**
 * One small, labelled Cumlaude card in a page corner (a bottom bar on phones).
 * Not a full-screen interstitial and never shown the moment a page opens. It
 * shows at most once per visit and twice per week, and stays quiet for 7 days
 * after a close and 30 days after a click. Only timestamps are kept, in this
 * browser's storage; nothing is sent to a server.
 */

const STATE_KEY = "edulib_sponsor_nudge_v1";
const SESSION_KEY = "edulib_sponsor_nudge_session_v1";
const LIBRARY_KEY = "edulib_library_v1";
const LIBRARY_EVENT = "edulib-library-change";
const DAY = 24 * 60 * 60 * 1000;
/** First page of a visit: wait longer, so a reader arriving from a search sees the page first. */
export const FIRST_PAGE_DWELL_MS = 15_000;
export const LATER_PAGE_DWELL_MS = 8_000;
/** Reading at least this share of a page also brings the card, after a short settle. */
const SCROLL_SHARE = 0.4;
const SCROLL_SETTLE_MS = 5_000;
const SAVED_TRIGGER = 3;
const EXCLUDED_PATHS = /^\/(about|privacy|terms|legal|contact|help|faq|signin|dashboard|member\/(?:forgot|reset)-password)(\/|$)/;

interface NudgeState {
  shown: number[];
  dismissedAt?: number;
  clickedAt?: number;
}

interface SessionState {
  pageViews: number;
  shown: boolean;
}

function readJson<T>(storage: Storage | undefined, key: string, fallback: T): T {
  try {
    const raw = storage?.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage: Storage | undefined, key: string, value: unknown) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // Private modes can refuse storage; the card then simply stays rare.
  }
}

function savedCount(): number {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LIBRARY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function allowedToShow(state: NudgeState, session: SessionState, now: number): boolean {
  if (session.shown) return false;
  if (state.clickedAt && now - state.clickedAt < 30 * DAY) return false;
  if (state.dismissedAt && now - state.dismissedAt < 7 * DAY) return false;
  return state.shown.filter((at) => now - at < 7 * DAY).length < 2;
}

export function creativeForPath(pathname: string, params: { type?: string | null; q?: string | null } = {}): SponsorCreative {
  return creativeForPage(pathname, params);
}

function isTyping(): boolean {
  const active = document.activeElement;
  return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement;
}

interface SponsorNudgeProps {
  label: string;
  close: string;
  dialogLabel: string;
  creatives: Dictionary["sponsored"]["creatives"];
}

export function SponsorNudge({ label, close, dialogLabel, creatives }: SponsorNudgeProps) {
  const pathname = usePathname() ?? "/";
  const [creative, setCreative] = useState<SponsorCreative | null>(null);
  const [count, setCount] = useState(0);
  const [entered, setEntered] = useState(false);
  const arrivedAt = useRef(0);
  const lastSaved = useRef(0);

  const show = useCallback((next: SponsorCreative, saved = 0) => {
    const now = Date.now();
    const state = readJson<NudgeState>(window.localStorage, STATE_KEY, { shown: [] });
    const session = readJson<SessionState>(window.sessionStorage, SESSION_KEY, { pageViews: 0, shown: false });
    // Never on top of the cookie banner: wait until the visitor has chosen.
    if (readConsent() === null) return false;
    if (!allowedToShow(state, session, now)) return false;
    if (EXCLUDED_PATHS.test(window.location.pathname) || isCtaOnlyPath(window.location.pathname)) return false;
    writeJson(window.localStorage, STATE_KEY, { ...state, shown: [...state.shown.filter((at) => now - at < 7 * DAY), now] });
    writeJson(window.sessionStorage, SESSION_KEY, { ...session, shown: true });
    setCount(saved);
    setEntered(false);
    setCreative(next);
    return true;
  }, []);

  const dismiss = useCallback(() => {
    const state = readJson<NudgeState>(window.localStorage, STATE_KEY, { shown: [] });
    writeJson(window.localStorage, STATE_KEY, { ...state, dismissedAt: Date.now() });
    setCreative(null);
  }, []);

  const clicked = useCallback(() => {
    const state = readJson<NudgeState>(window.localStorage, STATE_KEY, { shown: [] });
    writeJson(window.localStorage, STATE_KEY, { ...state, clickedAt: Date.now() });
    setCreative(null);
  }, []);

  // The card never appears the moment a page opens. It comes after a dwell
  // (longer on the first page of a visit), once 40% of the page has been read,
  // or on desktop exit intent, whichever happens first.
  useEffect(() => {
    arrivedAt.current = Date.now();
    if (EXCLUDED_PATHS.test(pathname) || isCtaOnlyPath(pathname)) return;
    const session = readJson<SessionState>(window.sessionStorage, SESSION_KEY, { pageViews: 0, shown: false });
    const pageViews = session.pageViews + 1;
    writeJson(window.sessionStorage, SESSION_KEY, { ...session, pageViews });
    if (session.shown) return;
    const dwell = pageViews < 2 ? FIRST_PAGE_DWELL_MS : LATER_PAGE_DWELL_MS;
    let done = false;
    const tryShow = () => {
      if (done) return;
      if (isTyping()) return;
      const search = new URLSearchParams(window.location.search);
      done = show(creativeForPath(pathname, { type: search.get("type"), q: search.get("q") })) || done;
    };

    let timer = window.setTimeout(function attempt() {
      if (isTyping()) {
        timer = window.setTimeout(attempt, 5_000);
        return;
      }
      tryShow();
    }, dwell);

    function onScroll() {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return;
      if (window.scrollY / scrollable < SCROLL_SHARE) return;
      if (Date.now() - arrivedAt.current < SCROLL_SETTLE_MS) return;
      tryShow();
    }

    const finePointer = window.matchMedia("(pointer: fine)").matches;
    function onLeave(event: MouseEvent) {
      if (!finePointer || event.relatedTarget || event.clientY > 0) return;
      if (Date.now() - arrivedAt.current < SCROLL_SETTLE_MS) return;
      tryShow();
    }
    // The dwell may pass while the cookie banner is still open: try again once it closes.
    const dwellUntil = arrivedAt.current + dwell;
    function onConsent() {
      if (Date.now() >= dwellUntil) window.setTimeout(tryShow, 1_500);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mouseout", onLeave);
    window.addEventListener(CONSENT_EVENT, onConsent);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onConsent);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseout", onLeave);
    };
  }, [pathname, show]);

  // Strongest signal: the visitor has just saved their third reference.
  useEffect(() => {
    lastSaved.current = savedCount();
    function onLibraryChange() {
      const current = savedCount();
      const grew = current > lastSaved.current;
      lastSaved.current = current;
      if (grew && current >= SAVED_TRIGGER) show("tersimpan", current);
    }
    window.addEventListener(LIBRARY_EVENT, onLibraryChange);
    return () => window.removeEventListener(LIBRARY_EVENT, onLibraryChange);
  }, [show]);

  useEffect(() => {
    if (!creative) return;
    const frame = window.requestAnimationFrame(() => setEntered(true));
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
    };
  }, [creative, dismiss]);

  if (!creative) return null;
  const copy = creatives[creative];
  const title = copy.title.replace("{count}", String(count));
  const href = cumlaudeReferralUrl("popup", creative);

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label={dialogLabel}
      data-sponsored="cumlaude"
      data-sponsor-placement="popup"
      data-sponsor-creative={creative}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-orange/25 bg-orange-tint px-4 py-3 text-ink shadow-lg sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-w-sm sm:rounded-xl sm:border sm:px-5 sm:py-4 motion-safe:transition motion-safe:duration-300 ${
        entered ? "translate-y-0 opacity-100" : "motion-safe:translate-y-4 motion-safe:opacity-0"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <span className="rounded bg-ink px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white">{label}</span>
          <p className="mt-2 text-sm font-bold leading-snug font-heading">{title}</p>
          <p className="mt-1 hidden text-xs leading-5 text-charcoal sm:block">{copy.body}</p>
          <a
            href={href}
            target="_blank"
            rel="sponsored noopener noreferrer"
            onClick={() => {
              clicked();
              trackOutboundClick("popup", creative);
            }}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-ink px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-hover"
          >
            {copy.cta}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={close}
          className="-mr-1 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-white hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
