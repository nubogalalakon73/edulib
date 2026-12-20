import type { Metadata } from "next";
import type { Locale } from "@/lib/types";

export const SITE_NAME = "EDULIB";
// Canonical domain agreed for launch. This is metadata only: keep all internal
// navigation relative and do not redirect the working Vercel site before DNS.
export const SITE_URL = "https://edulib.cc";

// Link-preview image (1200 × 630) built from the official edulib logo.
export const DEFAULT_OG_IMAGE = {
  url: "/brand/edulib-og.png",
  width: 1200,
  height: 630,
  alt: "edulib",
};

export function absoluteUrl(path: string): string {
  const relative = `/${path.replace(/^[\\/]+/, "")}`;
  return new URL(relative, `${SITE_URL}/`).toString();
}

export function languageAlternates(path: string): Record<string, string> {
  const separator = path.includes("?") ? "&" : "?";
  return {
    "id-ID": absoluteUrl(`${path}${separator}lang=id`),
    en: absoluteUrl(`${path}${separator}lang=en`),
    "x-default": absoluteUrl(path),
  };
}

interface PageMetaOptions {
  locale: Locale;
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  noIndex?: boolean;
  manualLanguageAlternates?: boolean;
}

export function pageMetadata({ locale, title, description, path, type = "website", noIndex = false, manualLanguageAlternates = false }: PageMetaOptions): Metadata {
  const preview = process.env.VERCEL_ENV === "preview";
  return {
    title, description,
    alternates: manualLanguageAlternates
      ? { canonical: absoluteUrl(path) }
      : { canonical: absoluteUrl(path), languages: languageAlternates(path) },
    robots: noIndex || preview ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${title} — ${SITE_NAME}`, description, url: absoluteUrl(path),
      siteName: SITE_NAME, locale: locale === "id" ? "id_ID" : "en_US", type,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image", title: `${title} — ${SITE_NAME}`, description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}
