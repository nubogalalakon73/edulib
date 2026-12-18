import { liveProvider } from "./live";
import { crossrefProvider } from "./crossref";
import { dbProvider } from "./db";
import { doajProvider } from "./doaj";
import { arxivProvider } from "./arxiv";
import { garudaProvider } from "./garuda";
import { pubmedProvider } from "./pubmed";
import { semanticScholarProvider } from "./semanticscholar";
import { oaiPmhProvider } from "./oai-pmh";
import { openAlexProvider } from "./openalex";
import { sampleProvider } from "./sample";
import { sintaProvider } from "./sinta";
import type { AcademicDataProvider, ProviderStatus } from "./types";

export {
  dbProvider,
  sampleProvider,
  openAlexProvider,
  crossrefProvider,
  doajProvider,
  semanticScholarProvider,
  pubmedProvider,
  arxivProvider,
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
    id: dbProvider.id,
    name: dbProvider.name,
    status: "connected",
    docsUrl: dbProvider.docsUrl,
    env: ["DATABASE_URL"],
    note: "Primary structured search over EDULIB's PostgreSQL store (works, authors, sources, institutions, repositories).",
  },
  {
    id: sampleProvider.id,
    name: sampleProvider.name,
    status: "connected",
    docsUrl: sampleProvider.docsUrl,
    env: [],
    note: "Dated cache of real imported metadata, used when upstream APIs are unavailable.",
  },
  {
    id: openAlexProvider.id,
    name: openAlexProvider.name,
    status: "connected",
    docsUrl: openAlexProvider.docsUrl,
    env: ["OPENALEX_API_KEY", "OPENALEX_MAILTO"],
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
    id: semanticScholarProvider.id,
    name: semanticScholarProvider.name,
    status: "connected",
    docsUrl: semanticScholarProvider.docsUrl,
    env: ["SEMANTIC_SCHOLAR_API_KEY"],
    note: "Live paper search via api.semanticscholar.org; API key is optional and raises rate limits.",
  },
  {
    id: pubmedProvider.id,
    name: pubmedProvider.name,
    status: "connected",
    docsUrl: pubmedProvider.docsUrl,
    env: ["NCBI_API_KEY", "NCBI_EMAIL"],
    note: "Live biomedical records via NCBI E-utilities (esearch + esummary); API key is optional.",
  },
  {
    id: arxivProvider.id,
    name: arxivProvider.name,
    status: "connected",
    docsUrl: arxivProvider.docsUrl,
    env: [],
    note: "Live preprints via the arXiv Atom API; results are filtered to the five-year window.",
  },
  {
    id: sintaProvider.id,
    name: sintaProvider.name,
    status: "prepared",
    docsUrl: sintaProvider.docsUrl,
    env: ["SINTA_API_USERNAME", "SINTA_API_PASSWORD"],
    note: "Official Sinta API needs a Kemdikbud account (501 until configured). Journal accreditation from ministry decrees is imported through /dashboard from Excel/CSV.",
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
  db: dbProvider,
  d1: dbProvider, // deprecated alias, kept for existing EDULIB_DATA_PROVIDER values
  sample: sampleProvider,
  "edulib-sample": sampleProvider,
  openalex: openAlexProvider,
  crossref: crossrefProvider,
  doaj: doajProvider,
  semanticscholar: semanticScholarProvider,
  pubmed: pubmedProvider,
  arxiv: arxivProvider,
  sinta: sintaProvider,
  garuda: garudaProvider,
  "oai-pmh": oaiPmhProvider,
  repository: oaiPmhProvider,
};

/**
 * Select the active provider with EDULIB_DATA_PROVIDER (default: db).
 * The database provider is the primary search source; "sample" remains available
 * for offline demos. Credentialed providers (Sinta, GARUDA) throw
 * ProviderNotConfiguredError, which API routes translate to HTTP 501
 * instead of inventing live data.
 */
export function getActiveProvider(): AcademicDataProvider {
  // Missing database credentials must never select fictional demo fixtures.
  if (!process.env.DATABASE_URL?.trim() && !process.env.POSTGRES_URL?.trim()) return liveProvider;
  const key = (process.env.EDULIB_DATA_PROVIDER ?? "db").toLowerCase();
  return PROVIDERS[key] ?? dbProvider;
}
