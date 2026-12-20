import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/types";

interface LogoProps {
  locale: Locale;
  tone?: "light" | "dark";
  className?: string;
}

// Vector trace of the official edulib logo (1499 × 415 source artwork).
const LOGO_WIDTH = 1499;
const LOGO_HEIGHT = 415;

/**
 * Brand logo. Its height follows the font size given in `className`
 * (e.g. `text-[28px]`), so existing size classes keep working.
 * `tone="dark"` is the variant for dark backgrounds (white "edu").
 */
export function Wordmark({
  tone = "light",
  className = "",
  priority = false,
}: Omit<LogoProps, "locale"> & { priority?: boolean }) {
  return (
    <span className={`inline-flex items-center leading-none ${className}`}>
      <Image
        src={tone === "light" ? "/brand/edulib-logo.svg" : "/brand/edulib-logo-white.svg"}
        alt="edulib"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority={priority}
        unoptimized
        className="block h-[0.9em] w-auto max-w-none select-none"
        draggable={false}
      />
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
      <Wordmark tone={tone} className="text-[28px]" priority />
    </Link>
  );
}
