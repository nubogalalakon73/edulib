import enrichment from "@/lib/data/repository-enrichment.json";
import { getReferenceWindow } from "@/lib/reference-policy";
import type { Institution, Locale, Repository } from "@/lib/types";

export function knownMetadata(value: unknown): value is string {
  return typeof value === "string" && Boolean(value.trim()) && !/^(unknown|null|undefined|n\/?a|-|custom-unknown)$/i.test(value.trim());
}

function httpUrl(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch { return null; }
}

export function repositorySourceId(repository: Pick<Repository, "id" | "provenance">): string | null {
  const raw = repository.provenance.sourceRecordId || repository.id;
  return raw.match(/(?:^|\/|openalex-)(s\d+)$/i)?.[1].toUpperCase() ?? null;
}

export function repositoryIndexUrl(repository: Repository): string | null {
  const id = repositorySourceId(repository);
  return id ? `https://openalex.org/${id}` : null;
}

/** Never call an OpenAlex/DOI profile a university repository website. */
export function repositoryWebsiteUrl(repository: Repository): string | null {
  const url = httpUrl(repository.url);
  if (!url || ["openalex.org", "www.openalex.org", "api.openalex.org", "doi.org", "hdl.handle.net"].includes(url.hostname)) return null;
  return url.toString();
}

export function referencePublicationCount(repository: Repository, now: Date = new Date()): number | null {
  const metric = repository.referencePublications;
  const window = getReferenceWindow(now);
  return metric && metric.fromYear === window.fromYear && metric.toYear === window.toYear && Number.isInteger(metric.count) && metric.count >= 0
    ? metric.count : null;
}

/** Pure overlay; the original provider archive and all-year counts are retained. */
export function enrichRepository(repository: Repository): Repository {
  const sourceId = repositorySourceId(repository);
  const entry = enrichment.entries.find(item => item.sourceId === sourceId);
  if (!entry) return { ...repository, indexUrl: repositoryIndexUrl(repository) ?? undefined };
  const metric = entry.referencePublications;
  return {
    ...repository,
    city: knownMetadata(repository.city) ? repository.city : entry.city ?? "",
    province: knownMetadata(repository.province) ? repository.province : entry.province ?? "",
    country: knownMetadata(repository.country) ? repository.country : entry.country,
    url: repositoryWebsiteUrl(repository) ?? entry.officialUrl ?? repository.url,
    indexUrl: entry.sourceUrl,
    referencePublications: repository.referencePublications ?? (metric ? { ...metric, source: "openalex" } : undefined),
  };
}

export function enrichRepositoryInstitution(institution: Institution): Institution {
  const id = institution.id.match(/^institution-(i\d+)$/i)?.[1].toUpperCase();
  const entry = enrichment.entries.find(item => item.institutionId === id);
  return entry ? {
    ...institution,
    name: entry.institutionName ?? institution.name,
    city: knownMetadata(institution.city) ? institution.city : entry.city ?? "",
    province: knownMetadata(institution.province) ? institution.province : entry.province ?? "",
  } : institution;
}

export function countryLabel(value: string, locale: Locale): string {
  if (!knownMetadata(value)) return "";
  if (!/^[A-Z]{2}$/i.test(value)) return value;
  try { return new Intl.DisplayNames([locale], { type: "region" }).of(value.toUpperCase()) ?? value; }
  catch { return value; }
}

const INDONESIAN_REGIONS: Record<string, string> = {
  "West Sumatra": "Sumatera Barat", "North Sumatra": "Sumatera Utara", "South Sumatra": "Sumatera Selatan",
  "West Java": "Jawa Barat", "Central Java": "Jawa Tengah", "East Java": "Jawa Timur",
  "South Sulawesi": "Sulawesi Selatan", "North Sulawesi": "Sulawesi Utara", "Central Sulawesi": "Sulawesi Tengah",
  "East Kalimantan": "Kalimantan Timur", "West Kalimantan": "Kalimantan Barat", "South Kalimantan": "Kalimantan Selatan",
  "Jakarta": "DKI Jakarta", "Yogyakarta": "Daerah Istimewa Yogyakarta",
};
export function provinceLabel(value: string, locale: Locale): string {
  return knownMetadata(value) ? locale === "id" ? INDONESIAN_REGIONS[value] ?? value : value : "";
}
export function repositoryLocation(repository: Repository, locale: Locale): string {
  const parts = [repository.city, provinceLabel(repository.province, locale), countryLabel(repository.country, locale)].filter(knownMetadata);
  return [...new Set(parts)].join(", ");
}

export function repositoryApiRecord(repository: Repository) {
  return {
    ...repository,
    allTimePublicationsCount: repository.publicationsCount,
    publicationsCount: referencePublicationCount(repository),
    countScope: "reference-window" as const,
    referenceWindow: getReferenceWindow(),
    websiteUrl: repositoryWebsiteUrl(repository),
    indexUrl: repositoryIndexUrl(repository),
  };
}
