import type { Metadata } from "next";
import type { Locale } from "@/lib/types";

export const SITE_NAME = "EDULIB";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://edulib.example.org").replace(/\/$/, "");

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function languageAlternates(path: string): Record<string, string> {
  const separator = path.includes("?") ? "&" : "?";
  // Next.js normalizes a relative "/?lang=..." URL to the bare origin, so the
  // root path uses an absolute URL to keep the query that selects a language.
  const localized = (locale: "id" | "en") =>
    path === "/" ? absoluteUrl(`/?lang=${locale}`) : `${path}${separator}lang=${locale}`;
  return {
    "id-ID": localized("id"),
    en: localized("en"),
    "x-default": path,
  };
}

interface PageMetaOptions {
  locale: Locale;
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  noIndex?: boolean;
  /**
   * Skip the `languages` alternates in the Metadata API. Used for the root
   * path, where Next.js drops the "?lang=" query from alternate URLs.
   * The page renders those link tags itself instead.
   */
  manualLanguageAlternates?: boolean;
}

export function pageMetadata({
  locale,
  title,
  description,
  path,
  type = "website",
  noIndex = false,
  manualLanguageAlternates = false,
}: PageMetaOptions): Metadata {
  return {
    title,
    description,
    alternates: manualLanguageAlternates
      ? { canonical: path }
      : { canonical: path, languages: languageAlternates(path) },
    robots: noIndex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${title} — ${SITE_NAME}`,
      description,
      url: path,
      siteName: SITE_NAME,
      locale: locale === "id" ? "id_ID" : "en_US",
      type: type === "profile" ? "profile" : type,
    },
    twitter: {
      card: "summary",
      title: `${title} — ${SITE_NAME}`,
      description,
    },
  };
}
