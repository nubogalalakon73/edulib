import type { Work } from "@/lib/types";
import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
} from "./types";

/**
 * GARUDA connector contract for Indonesian journal and article records.
 *
 * GARUDA does not publish one stable public API contract for all record types.
 * A future adapter must use an approved endpoint and map:
 *   - article title, abstract, keywords -> Work (language "id" or "en" as given)
 *   - journal name, ISSN/e-ISSN, publisher -> Source
 *   - author names and affiliations -> Author / Institution
 *   - article URL -> Work.originalUrl
 *   - no DOI or OA verification unless the source provides it
 *
 * Set GARUDA_API_BASE_URL and GARUDA_API_KEY on the server before enabling it.
 */
export const GARUDA_API_BASE_URL = process.env.GARUDA_API_BASE_URL ?? "";
export const GARUDA_API_KEY_ENV = "GARUDA_API_KEY";

function unavailable(): never {
  throw new ProviderNotConfiguredError("garuda", ["GARUDA_API_BASE_URL", GARUDA_API_KEY_ENV]);
}

export const garudaProvider: AcademicDataProvider = {
  id: "garuda",
  name: "GARUDA",
  status: "prepared",
  docsUrl: "https://garuda.kemdikbud.go.id",
  capabilities: {
    works: true,
    authors: true,
    sources: true,
    institutions: false,
    repositories: false,
    citations: false,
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
