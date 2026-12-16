import { crossrefProvider } from "./crossref";
import { d1Provider } from "./d1";
import { doajProvider } from "./doaj";
import { garudaProvider } from "./garuda";
import { oaiPmhProvider } from "./oai-pmh";
import { openAlexProvider } from "./openalex";
import { sampleProvider } from "./sample";
import { sintaProvider } from "./sinta";
import type { AcademicDataProvider, ProviderStatus } from "./types";

export {
  d1Provider,
  sampleProvider,
  openAlexProvider,
  crossrefProvider,
  doajProvider,
  sintaProvider,
  garudaProvider,
  oaiPmhProvider,
};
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
 * Live scholarly providers are wired; the demonstration provider remains the
 * default until EDULIB_DATA_PROVIDER selects another one.
 */
export const providerRegistry: ProviderDescriptor[] = [
  {
    id: d1Provider.id,
    name: d1Provider.name,
    status: "connected",
    docsUrl: d1Provider.docsUrl,
    env: [],
    note: "Primary structured search over EDULIB's Cloudflare D1 store (works, authors, sources, institutions, repositories).",
  },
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
    status: "connected",
    docsUrl: openAlexProvider.docsUrl,
    env: ["OPENALEX_MAILTO"],
    note: "Live works, authors, sources, and institutions search via api.openalex.org.",
  },
  {
    id: crossrefProvider.id,
    name: crossrefProvider.name,
    status: "connected",
    docsUrl: crossrefProvider.docsUrl,
    env: ["CROSSREF_MAILTO"],
    note: "Live works and DOI metadata via api.crossref.org.",
  },
  {
    id: doajProvider.id,
    name: doajProvider.name,
    status: "connected",
    docsUrl: doajProvider.docsUrl,
    env: [],
    note: "Live open-access articles and journals via doaj.org/api/v4.",
  },
  {
    id: sintaProvider.id,
    name: sintaProvider.name,
    status: "prepared",
    docsUrl: sintaProvider.docsUrl,
    env: ["SINTA_API_USERNAME", "SINTA_API_PASSWORD"],
    note: "Requires a Kemdikbud Sinta API account; returns 501 until credentials are set.",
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
    status: "connected",
    docsUrl: oaiPmhProvider.docsUrl,
    env: ["OAI_PMH_ENDPOINT"],
    note: "Live OAI-PMH (oai_dc) harvesting from a configured university repository endpoint.",
  },
];

const PROVIDERS: Record<string, AcademicDataProvider> = {
  d1: d1Provider,
  sample: sampleProvider,
  "edulib-sample": sampleProvider,
  openalex: openAlexProvider,
  crossref: crossrefProvider,
  doaj: doajProvider,
  sinta: sintaProvider,
  garuda: garudaProvider,
  "oai-pmh": oaiPmhProvider,
  repository: oaiPmhProvider,
};

/**
 * Select the active provider with EDULIB_DATA_PROVIDER (default: d1).
 * The D1 provider is the primary search source; "sample" remains available
 * for offline demos. Credentialed providers (Sinta, GARUDA) throw
 * ProviderNotConfiguredError, which API routes translate to HTTP 501
 * instead of inventing live data.
 */
export function getActiveProvider(): AcademicDataProvider {
  const key = (process.env.EDULIB_DATA_PROVIDER ?? "d1").toLowerCase();
  return PROVIDERS[key] ?? d1Provider;
}
