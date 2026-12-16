import { cookies } from "next/headers";
import { getDictionary, type Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/types";

export const LOCALE_COOKIE = "edulib_lang";
export const DEFAULT_LOCALE: Locale = "id";

export function normalizeLocale(value: string | undefined | null): Locale {
  return value === "en" || value === "id" ? value : DEFAULT_LOCALE;
}

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

export async function getI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = await getLocale();
  return { locale, t: getDictionary(locale) };
}

export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : `{${key}}`,
  );
}

export function resultWord(count: number, t: Dictionary): string {
  return count === 1 ? t.common.result : t.common.results;
}

const UNIT_SINGULAR = {
  works: "work",
  citations: "citation",
  authors: "author",
  fields: "field",
  repositories: "repository",
  publications: "publication",
} as const;

export type UnitPlural = keyof typeof UNIT_SINGULAR;

export function unitLabel(t: Dictionary, key: UnitPlural, count: number): string {
  return count === 1 ? t.common.units[UNIT_SINGULAR[key]] : t.common.units[key];
}

export function compactNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US").format(value);
}

export function formatDate(value: string | null | undefined, locale: Locale): string {
  if (!value) return "—";
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function initials(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Prof\.|Ir\.|Drs\.|Dra\.)\s+/i, "");
  const parts = cleaned.split(/\s+/).filter((part) => part.length > 1);
  const first = parts[0]?.[0] ?? name[0] ?? "E";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}
