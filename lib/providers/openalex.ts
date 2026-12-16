import type { Work } from "@/lib/types";
import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
} from "./types";

/**
 * OpenAlex connector contract.
 *
 * Target endpoints (not called in this preview):
 *   GET {base}/works?search=...&filter=...&page=...
 *   GET {base}/works/{id}
 *   GET {base}/authors?search=...
 *   GET {base}/sources?search=...
 *   GET {base}/institutions?search=...
 *
 * Normalization notes for a future adapter:
 *   - openalex id "https://openalex.org/W..." -> externalIds.openalex
 *   - doi "https://doi.org/..." -> Work.doi (strip resolver prefix)
 *   - open_access.oa_status + best_oa_location -> Work.oa / Work.oaVerified
 *   - cited_by_count is a provider metric; EDULIB keeps its own citation edges
 *   - authorships[].institutions[] -> author/institution relations
 *   - abstract_inverted_index -> Work.abstract
 */
export const OPENALEX_BASE_URL = process.env.OPENALEX_API_BASE_URL ?? "https://api.openalex.org";
export const OPENALEX_MAILTO_ENV = "OPENALEX_MAILTO";

function unavailable(): never {
  throw new ProviderNotConfiguredError("openalex", [OPENALEX_MAILTO_ENV]);
}

export const openAlexProvider: AcademicDataProvider = {
  id: "openalex",
  name: "OpenAlex",
  status: "prepared",
  docsUrl: "https://docs.openalex.org",
  capabilities: {
    works: true,
    authors: true,
    sources: true,
    institutions: true,
    repositories: false,
    citations: true,
    verifiedFullText: false,
  },
  async searchWorks(): Promise<never> {
    unavailable();
  },
  async getWork(): Promise<Work | null> {
    unavailable();
  },
  async searchAuthors(): Promise<never> {
    unavailable();
  },
  async searchSources(): Promise<never> {
    unavailable();
  },
  async searchInstitutions(): Promise<never> {
    unavailable();
  },
};
