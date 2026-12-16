import { publicationYear } from "@/lib/reference-policy";
import type { FieldKey, Provenance, Work, WorkType } from "@/lib/types";

/** Shared helpers to map external scholarly APIs into EDULIB records. */

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function provenance(provider: string, sourceRecordId: string): Provenance {
  return {
    provider,
    sourceRecordId,
    importedAt: new Date().toISOString(),
    isDemo: false,
  };
}

const ID_WORDS =
  /\b(dan|yang|untuk|dengan|pada|dari|pendidikan|pengaruh|analisis|studi|jurnal|universitas|siswa|guru|belajar)\b/i;

export function detectLanguage(text: string): "id" | "en" {
  return ID_WORDS.test(text) ? "id" : "en";
}

const FIELD_KEYWORDS: Array<[FieldKey, RegExp]> = [
  ["education", /educat|pendidikan|school|teaching|learning|kurikulum|pedagog/i],
  ["computing", /comput|artificial intelligence|machine learning|software|informat|data scien/i],
  ["health", /health|medic|nurs|clinical|disease|kesehatan|kedokteran/i],
  ["economics", /econom|business|finance|management|market|ekonomi|bisnis/i],
  ["engineering", /engineer|teknik|construction|mechanical|electrical|civil/i],
  ["environment", /environment|climate|forest|lingkungan|iklim/i],
  ["agriculture", /agricultur|farm|pertanian|agronom/i],
  ["law", /law|legal|hukum|policy|governance/i],
  ["islamic", /islam|muslim|syariah|halal|zakat/i],
  ["marine", /marine|ocean|fisher|kelautan|perikanan/i],
  ["library", /librar|bibliometric|perpustakaan|information scien/i],
  ["social", /social|sosial|sociolog|psycholog|humanit|culture/i],
];

export function guessField(text: string): FieldKey {
  for (const [field, pattern] of FIELD_KEYWORDS) {
    if (pattern.test(text)) return field;
  }
  return "social";
}

export function mapWorkType(raw: string | undefined): WorkType {
  const value = (raw ?? "").toLowerCase();
  if (value.includes("review")) return "review";
  if (value.includes("proceedings") || value.includes("conference")) return "conference";
  if (value.includes("chapter")) return "chapter";
  if (value.includes("preprint") || value.includes("posted-content")) return "preprint";
  if (value.includes("report")) return "report";
  if (value.includes("dissertation") || value.includes("thesis")) return "thesis";
  return "article";
}

export interface ExternalEntityEntry {
  /** Stable provider-side identifier (OpenAlex id, ORCID, ...), when available. */
  externalId?: string;
  name: string;
}

export interface ExternalWorkInput {
  provider: string;
  externalId: string;
  title: string;
  abstract?: string | null;
  language?: "id" | "en";
  type?: string;
  year?: number | null;
  publicationDate?: string | null;
  sourceName?: string | null;
  authorNames?: string[];
  institutionNames?: string[];
  /** Preferred over authorNames/institutionNames: carries external identity for deduplication and provenance. */
  authors?: ExternalEntityEntry[];
  institutions?: ExternalEntityEntry[];
  topics?: string[];
  doi?: string | null;
  oa?: "open" | "closed" | "unknown";
  oaVerified?: boolean;
  license?: string | null;
  originalUrl?: string | null;
  repositoryId?: string | null;
  volume?: string;
  issue?: string;
  pages?: string;
  references?: string[];
}

export function toWork(input: ExternalWorkInput): Work {
  const title = input.title || "Tanpa judul";
  const abstract = input.abstract ?? "";
  const haystack = `${title} ${abstract} ${(input.topics ?? []).join(" ")}`;
  const year = publicationYear(input.year) ?? 0;

  return {
    id: `${input.provider}-${slugify(input.externalId) || "record"}`,
    title,
    abstract,
    language: input.language ?? detectLanguage(haystack),
    type: mapWorkType(input.type),
    year,
    publicationDate: input.publicationDate ?? (year ? `${year}-01-01` : ""),
    sourceId: input.sourceName ? `source-${slugify(input.sourceName)}` : `${input.provider}-source`,
    authorIds: input.authors
      ? input.authors.map((author) =>
          author.externalId
            ? `author-${slugify(author.externalId)}`
            : `author-${slugify(author.name)}`,
        )
      : (input.authorNames ?? []).map((name) => `author-${slugify(name)}`),
    institutionIds: input.institutions
      ? input.institutions.map((institution) =>
          institution.externalId
            ? `institution-${slugify(institution.externalId)}`
            : `institution-${slugify(institution.name)}`,
        )
      : (input.institutionNames ?? []).map((name) => `institution-${slugify(name)}`),
    authorNames: input.authors
      ? input.authors.map((author) => author.name)
      : input.authorNames,
    institutionNames: input.institutions
      ? input.institutions.map((institution) => institution.name)
      : input.institutionNames,
    field: guessField(haystack),
    topics: input.topics ?? [],
    doi: input.doi ?? null,
    oa: input.oa ?? "unknown",
    oaVerified: input.oaVerified ?? false,
    license: input.license ?? null,
    originalUrl: input.originalUrl ?? null,
    repositoryId: input.repositoryId ?? null,
    volume: input.volume,
    issue: input.issue,
    pages: input.pages,
    references: input.references ?? [],
    provenance: provenance(input.provider, input.externalId),
  };
}
