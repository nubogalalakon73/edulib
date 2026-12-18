export type Locale = "id" | "en";

export type WorkType =
  | "article"
  | "review"
  | "conference"
  | "chapter"
  | "preprint"
  | "report"
  | "thesis";

export type FieldKey =
  | "education"
  | "economics"
  | "computing"
  | "health"
  | "engineering"
  | "environment"
  | "agriculture"
  | "social"
  | "law"
  | "islamic"
  | "library"
  | "marine";

export type InstitutionType =
  | "university"
  | "institute"
  | "polytechnic"
  | "research"
  | "government"
  | "other";

export type InstitutionTypeKey = InstitutionType;

export type RepositorySoftware =
  | "DSpace 7"
  | "DSpace 6"
  | "EPrints 3.4"
  | "InvenioRDM"
  | "Custom"
  | "Unknown";

export type CollectionType =
  | "theses"
  | "dissertations"
  | "journalArticles"
  | "conferencePapers"
  | "researchReports"
  | "books"
  | "datasets"
  | "patents";

export type OAStatus = "open" | "closed" | "unknown";

export type SourceOAStatus = "full" | "hybrid" | "subscription" | "unknown";

export type OaiStatus = "available" | "unavailable" | "unknown";

export type SortKey =
  | "relevance"
  | "newest"
  | "oldest"
  | "cited"
  | "alphabetical"
  | "publications"
  | "updated";

export type SizeBucket = "0-2500" | "2501-5000" | "5001-10000" | "10001+";

export interface LocalizedText {
  en: string;
  id: string;
}

export interface Provenance {
  provider: string;
  sourceRecordId: string;
  importedAt: string;
  isDemo: boolean;
}

export interface Institution {
  id: string;
  name: string;
  shortName: string;
  type: InstitutionType;
  country: string;
  city: string;
  province?: string;
  website: string;
  fieldKeys: FieldKey[];
  foundingYear?: number;
  description: LocalizedText;
  /** OpenAlex all-time counters for live records (not five-year counts). */
  indexWorksCount?: number;
  indexCitedByCount?: number;
  provenance: Provenance;
}

export interface Author {
  id: string;
  name: string;
  orcid: string;
  affiliationIds: string[];
  /** Display names parallel to affiliationIds for live records. */
  affiliationNames?: string[];
  topics: string[];
  /** OpenAlex all-time counters for live records (not five-year counts). */
  indexWorksCount?: number;
  indexCitedByCount?: number;
  provenance: Provenance;
}

export interface Source {
  id: string;
  name: string;
  issn: string;
  eissn: string;
  publisher: string;
  country: string;
  field: FieldKey;
  openAccess: SourceOAStatus;
  website: string;
  description: LocalizedText;
  /** OpenAlex all-time index counters for live source records (not five-year counts). */
  indexWorksCount?: number;
  indexCitedByCount?: number;
  provenance: Provenance;
}

export interface Work {
  id: string;
  title: string;
  abstract: string;
  language: "en" | "id";
  type: WorkType;
  year: number;
  publicationDate: string;
  sourceId: string;
  authorIds: string[];
  institutionIds: string[];
  /** Display names parallel to authorIds/institutionIds, when the provider supplies them (used by ingestion). */
  authorNames?: string[];
  institutionNames?: string[];
  field: FieldKey;
  topics: string[];
  doi: string | null;
  oa: OAStatus;
  oaVerified: boolean;
  license: string | null;
  originalUrl: string | null;
  repositoryId: string | null;
  volume?: string;
  issue?: string;
  pages?: string;
  references: string[];
  provenance: Provenance;
}

export interface OaiPmhInfo {
  status: OaiStatus;
  endpoint: string | null;
  lastChecked: string | null;
}

export interface Repository {
  id: string;
  slug: string;
  institutionId: string;
  /** Host organisation name from the live provider, when not in the local catalogue. */
  institutionName?: string;
  repositoryName: string;
  description: LocalizedText;
  city: string;
  province: string;
  country: string;
  institutionType: InstitutionType;
  subjects: FieldKey[];
  software: RepositorySoftware;
  /** Historical all-year provider total. Never display as a five-year count. */
  publicationsCount: number;
  referencePublications?: {
    count: number;
    fromYear: number;
    toYear: number;
    source: "openalex" | "database";
    checkedAt: string;
  };
  /** Index profile is distinct from the repository/source website. */
  indexUrl?: string;
  url: string;
  oaiPmh: OaiPmhInfo;
  collectionTypes: CollectionType[];
  lastHarvest: string | null;
  updatedAt: string;
  provenance: Provenance;
}

export type SearchParamValue = string | string[] | undefined;
export type SearchParams = Record<string, SearchParamValue>;
