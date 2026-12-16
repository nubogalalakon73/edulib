import { getWork } from "@/lib/data";
import {
  getAuthorSearch,
  getInstitutionSearch,
  getRepositorySearch,
  getSourceSearch,
  getWorkSearch,
} from "@/lib/queries";
import type { SearchParams } from "@/lib/types";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

function toParams(query: ProviderSearchQuery, extra: Record<string, string> = {}): SearchParams {
  const params: SearchParams = { q: query.query, ...extra };
  if (query.page && query.page > 1) params.page = String(query.page);
  for (const [key, value] of Object.entries(query.filters ?? {})) {
    if (value !== undefined) params[key] = value;
  }
  return params;
}

function wrap<T>(
  result: { items: T[]; total: number; page: number; perPage: number; totalPages: number },
  providerId: string,
  demo: boolean,
): ProviderSearchResult<T> {
  return {
    provider: providerId,
    demo,
    items: result.items,
    total: result.total,
    page: result.page,
    perPage: result.perPage,
    totalPages: result.totalPages,
  };
}

/**
 * Demonstration provider. It reads only from the bundled sample dataset and
 * never performs a network request.
 */
export const sampleProvider: AcademicDataProvider = {
  id: "edulib-sample",
  name: "EDULIB Demonstration Provider",
  status: "demo",
  docsUrl: "/about#data-sources",
  capabilities: {
    works: true,
    authors: true,
    sources: true,
    institutions: true,
    repositories: true,
    citations: true,
    verifiedFullText: false,
  },
  async searchWorks(query) {
    return wrap(getWorkSearch(toParams(query)), this.id, true);
  },
  async getWork(id) {
    return getWork(id) ?? null;
  },
  async searchAuthors(query) {
    return wrap(getAuthorSearch(toParams(query)), this.id, true);
  },
  async searchSources(query) {
    return wrap(getSourceSearch(toParams(query)), this.id, true);
  },
  async searchInstitutions(query) {
    return wrap(getInstitutionSearch(toParams(query)), this.id, true);
  },
  async searchRepositories(query) {
    return wrap(getRepositorySearch(toParams(query)), this.id, true);
  },
};
