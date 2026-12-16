import type { Work } from "@/lib/types";
import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
} from "./types";

/**
 * Crossref connector contract.
 *
 * Target endpoints (not called in this preview):
 *   GET {base}/works?query=...&rows=...&offset=...
 *   GET {base}/works/{doi}
 *
 * Normalization notes:
 *   - message.DOI -> Work.doi; message.URL -> Work.originalUrl
 *   - message.title[0], message.abstract -> title/abstract (keep original language)
 *   - message.author[] with ORCID -> Author.orcid
 *   - message.container-title / ISSN -> Source
 *   - message.license[].URL -> Work.license
 *   - Crossref does not provide reliable open-access verification by itself;
 *     leave Work.oaVerified false unless a separate source verifies access.
 */
export const CROSSREF_BASE_URL = process.env.CROSSREF_API_BASE_URL ?? "https://api.crossref.org";
export const CROSSREF_MAILTO_ENV = "CROSSREF_MAILTO";

function unavailable(): never {
  throw new ProviderNotConfiguredError("crossref", [CROSSREF_MAILTO_ENV]);
}

export const crossrefProvider: AcademicDataProvider = {
  id: "crossref",
  name: "Crossref",
  status: "prepared",
  docsUrl: "https://api.crossref.org/swagger-ui/index.html",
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
  async searchSources(): Promise<never> {
    unavailable();
  },
};
