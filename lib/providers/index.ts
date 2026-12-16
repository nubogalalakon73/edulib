import { crossrefProvider } from "./crossref";
import { garudaProvider } from "./garuda";
import { oaiPmhProvider } from "./oai-pmh";
import { openAlexProvider } from "./openalex";
import { sampleProvider } from "./sample";
import type { AcademicDataProvider, ProviderStatus } from "./types";

export { sampleProvider, openAlexProvider, crossrefProvider, garudaProvider, oaiPmhProvider };
export * from "./types";

export interface ProviderDescriptor {
  id: string;
  name: string;
  status: ProviderStatus;
  docsUrl?: string;
  env: string[];
  note: string;
}

/**
 * Shown on the About page and used by operators to see what is connected.
 * Only the demonstration provider is active in this preview.
 */
export const providerRegistry: ProviderDescriptor[] = [
  {
    id: sampleProvider.id,
    name: sampleProvider.name,
    status: "demo",
    docsUrl: sampleProvider.docsUrl,
    env: [],
    note: "Bundled sample records. Active by default.",
  },
  {
    id: openAlexProvider.id,
    name: openAlexProvider.name,
    status: "prepared",
    docsUrl: openAlexProvider.docsUrl,
    env: ["OPENALEX_MAILTO"],
    note: "Connector contract and endpoint constants exist; no request is made.",
  },
  {
    id: crossrefProvider.id,
    name: crossrefProvider.name,
    status: "prepared",
    docsUrl: crossrefProvider.docsUrl,
    env: ["CROSSREF_MAILTO"],
    note: "Metadata and DOI mapping notes exist; no request is made.",
  },
  {
    id: garudaProvider.id,
    name: garudaProvider.name,
    status: "prepared",
    docsUrl: garudaProvider.docsUrl,
    env: ["GARUDA_API_BASE_URL", "GARUDA_API_KEY"],
    note: "Requires an approved GARUDA endpoint before enabling.",
  },
  {
    id: oaiPmhProvider.id,
    name: oaiPmhProvider.name,
    status: "prepared",
    docsUrl: oaiPmhProvider.docsUrl,
    env: ["OAI_PMH_ALLOWLIST"],
    note: "URL builder exists for representative harvesting; no harvest runs here.",
  },
];

const PROVIDERS: Record<string, AcademicDataProvider> = {
  sample: sampleProvider,
  "edulib-sample": sampleProvider,
  openalex: openAlexProvider,
  crossref: crossrefProvider,
  garuda: garudaProvider,
  "oai-pmh": oaiPmhProvider,
};

/**
 * Select the active provider with EDULIB_DATA_PROVIDER (default: sample).
 * A prepared provider throws ProviderNotConfiguredError, which API routes
 * translate to HTTP 501 instead of inventing live data.
 */
export function getActiveProvider(): AcademicDataProvider {
  const key = (process.env.EDULIB_DATA_PROVIDER ?? "sample").toLowerCase();
  return PROVIDERS[key] ?? sampleProvider;
}
