"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/types";

const LOCALE_COOKIE = "edulib_lang";
const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

interface LanguageSwitcherProps {
  locale: Locale;
  tone?: "light" | "dark";
}

export function LanguageSwitcher({ locale, tone = "light" }: LanguageSwitcherProps) {
  const router = useRouter();

  function changeLanguage(next: Locale) {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_MAX_AGE}; samesite=lax`;
    router.refresh();
  }

  const baseButton =
    "rounded px-1 py-0.5 text-xs font-semibold tracking-wide transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange";
  const activeClass = tone === "dark" ? "text-orange" : "text-orange-hover";
  const idleClass =
    tone === "dark" ? "text-white/55 hover:text-white" : "text-muted hover:text-ink";

  return (
    <div
      role="group"
      aria-label={locale === "id" ? "Pilih bahasa" : "Choose language"}
      className="inline-flex items-center gap-0.5"
    >
      <button
        type="button"
        onClick={() => changeLanguage("id")}
        aria-pressed={locale === "id"}
        title="Bahasa Indonesia"
        className={`${baseButton} ${locale === "id" ? activeClass : idleClass}`}
      >
        ID
      </button>
      <span
        aria-hidden="true"
        className={`h-3.5 w-px ${tone === "dark" ? "bg-white/20" : "bg-line"}`}
      />
      <button
        type="button"
        onClick={() => changeLanguage("en")}
        aria-pressed={locale === "en"}
        title="English"
        className={`${baseButton} ${locale === "en" ? activeClass : idleClass}`}
      >
        EN
      </button>
    </div>
  );
}
