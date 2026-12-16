import type { Author, Institution, Repository, Source, Work } from "@/lib/types";

export type ProviderStatus = "demo" | "prepared" | "connected";

export interface ProviderSearchQuery {
  query: string;
  page?: number;
  filters?: Record<string, string | string[] | undefined>;
}

export interface ProviderSearchResult<T> {
  provider: string;
  demo: boolean;
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  items: T[];
}

export interface ProviderCapabilities {
  works: boolean;
  authors: boolean;
  sources: boolean;
  institutions: boolean;
  repositories: boolean;
  citations: boolean;
  /** True only when the provider verifies full-text availability. */
  verifiedFullText: boolean;
}

/**
 * Contract every data source implements. UI components never call an external
 * API directly; they read normalized records through this layer.
 */
export interface AcademicDataProvider {
  id: string;
  name: string;
  status: ProviderStatus;
  capabilities: ProviderCapabilities;
  docsUrl?: string;
  searchWorks(query: ProviderSearchQuery): Promise<ProviderSearchResult<Work>>;
  getWork(id: string): Promise<Work | null>;
  searchAuthors?(query: ProviderSearchQuery): Promise<ProviderSearchResult<Author>>;
  searchSources?(query: ProviderSearchQuery): Promise<ProviderSearchResult<Source>>;
  searchInstitutions?(query: ProviderSearchQuery): Promise<ProviderSearchResult<Institution>>;
  searchRepositories?(query: ProviderSearchQuery): Promise<ProviderSearchResult<Repository>>;
}

export class ProviderNotConfiguredError extends Error {
  providerId: string;
  missingEnv: string[];

  constructor(providerId: string, missingEnv: string[] = []) {
    super(
      `Provider "${providerId}" is prepared but not connected in this preview. Configure it on the server before enabling live requests.`,
    );
    this.name = "ProviderNotConfiguredError";
    this.providerId = providerId;
    this.missingEnv = missingEnv;
  }
}

export function requireProviderEnv(providerId: string, names: string[]): void {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new ProviderNotConfiguredError(providerId, missing);
  }
}
