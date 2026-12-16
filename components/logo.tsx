import Link from "next/link";
import type { Locale } from "@/lib/types";

interface LogoProps {
  locale: Locale;
  tone?: "light" | "dark";
  className?: string;
}

export function Wordmark({ tone = "light", className = "" }: Omit<LogoProps, "locale">) {
  return (
    <span
      className={`inline-flex items-baseline font-extrabold leading-none tracking-[-0.06em] ${
        tone === "light" ? "text-ink" : "text-white"
      } ${className}`}
    >
      <span>edu</span>
      <span className="text-orange">lib</span>
    </span>
  );
}

export function Logo({ locale, tone = "light", className = "" }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label={locale === "en" ? "EDULIB home" : "Beranda EDULIB"}
      className={`inline-flex shrink-0 items-center rounded-sm ${className}`}
    >
      <Wordmark tone={tone} className="text-[28px]" />
    </Link>
  );
}
