import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
} from "./types";

/**
 * OAI-PMH connector for university repositories.
 *
 * Each repository record carries its own endpoint in Repository.oaiPmh. This
 * helper builds a valid OAI-PMH URL for a future harvesting worker. No harvest
 * is performed by the web preview, and endpoint values in the sample directory
 * are illustrative.
 */
export function buildOaiPmhUrl(
  endpoint: string,
  verb: "Identify" | "ListMetadataFormats" | "ListSets" | "ListIdentifiers" | "ListRecords" | "GetRecord",
  options: { metadataPrefix?: string; from?: string; until?: string; resumptionToken?: string; identifier?: string } = {},
): string {
  const url = new URL(endpoint);
  url.searchParams.set("verb", verb);
  if (verb === "GetRecord" && options.identifier) {
    url.searchParams.set("identifier", options.identifier);
  }
  if (["ListIdentifiers", "ListRecords", "GetRecord"].includes(verb)) {
    url.searchParams.set("metadataPrefix", options.metadataPrefix ?? "oai_dc");
  }
  if (options.from) url.searchParams.set("from", options.from);
  if (options.until) url.searchParams.set("until", options.until);
  if (options.resumptionToken) url.searchParams.set("resumptionToken", options.resumptionToken);
  return url.toString();
}

function unavailable(): never {
  throw new ProviderNotConfiguredError("oai-pmh", ["OAI_PMH_ALLOWLIST"]);
}

export const oaiPmhProvider: AcademicDataProvider = {
  id: "oai-pmh",
  name: "OAI-PMH repositories",
  status: "prepared",
  docsUrl: "https://www.openarchives.org/pmh/",
  capabilities: {
    works: true,
    authors: false,
    sources: false,
    institutions: false,
    repositories: true,
    citations: false,
    verifiedFullText: false,
  },
  async searchWorks(): Promise<never> {
    unavailable();
  },
  async getWork(): Promise<never> {
    unavailable();
  },
  async searchRepositories(): Promise<never> {
    unavailable();
  },
};
