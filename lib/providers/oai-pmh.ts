import { isRecentPublication, onlyRecentReferences } from "@/lib/reference-policy";
import { toWork } from "./normalize";
import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
  type ProviderSearchQuery,
  type ProviderSearchResult,
} from "./types";

/**
 * Live OAI-PMH connector for university repositories (DSpace, OJS, EPrints).
 *
 * Fetches ListRecords (metadataPrefix=oai_dc) from a configured endpoint and
 * filters records client-side by the query. Configure with OAI_PMH_ENDPOINT,
 * e.g. https://repository.example.ac.id/oai/request (DSpace) or
 * https://journal.example.ac.id/index.php/jurnal/oai (OJS). Alternatively pass
 * filters.endpoint per request.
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

const PER_PAGE = 10;
const MAX_RECORDS_SCANNED = 300;

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function tagValues(block: string, tag: string): string[] {
  const pattern = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "g");
  const values: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(block)) !== null) {
    const text = decodeXml(match[1].replace(/<[^>]+>/g, " "));
    if (text) values.push(text);
  }
  return values;
}

export interface OaiDcRecord {
  headerId: string;
  title: string;
  creators: string[];
  dates: string[];
  identifiers: string[];
  descriptions: string[];
  publishers: string[];
}

/** Parse oai_dc records out of a ListRecords response. */
export function parseOaiDcRecords(xml: string, maxRecords = MAX_RECORDS_SCANNED): OaiDcRecord[] {
  const blocks = xml.match(/<record>[\s\S]*?<\/record>/g)?.slice(0, maxRecords) ?? [];
  return blocks.map((block) => ({
    headerId: tagValues(block, "identifier")[0] ?? "record",
    title: tagValues(block, "dc:title")[0] ?? "Tanpa judul",
    creators: tagValues(block, "dc:creator"),
    dates: tagValues(block, "dc:date"),
    identifiers: tagValues(block, "dc:identifier"),
    descriptions: tagValues(block, "dc:description"),
    publishers: tagValues(block, "dc:publisher"),
  }));
}

export function extractResumptionToken(xml: string): string | null {
  const match = xml.match(/<resumptionToken[^>]*>([^<]+)<\/resumptionToken>/);
  return match ? match[1].trim() : null;
}

function earliestOaiYear(dates: string[]): number | null {
  const years = dates.flatMap(date => [...date.matchAll(/\b((?:19|20)\d{2})\b/g)].map(match => Number(match[1])));
  return years.length ? Math.min(...years) : null;
}

function oaiRecordToWork(record: OaiDcRecord) {
  const year = earliestOaiYear(record.dates);
  const doiId = record.identifiers.find((i) => /10\.\d{4,}/.test(i));
  const doi = doiId ? (doiId.match(/10\.\S+/)?.[0] ?? null) : null;
  const link = record.identifiers.find((i) => /^https?:\/\//.test(i)) ?? "";
  return toWork({
    provider: "oai-pmh",
    externalId: record.headerId,
    title: record.title,
    abstract: record.descriptions[0] ?? "",
    year,
    sourceName: record.publishers[0] ?? null,
    authorNames: record.creators,
    doi,
    oa: "open",
    oaVerified: true,
    originalUrl: link || null,
  });
}

export interface OaiHarvestResult {
  works: ReturnType<typeof oaiRecordToWork>[];
  scanned: number;
  nextResumptionToken: string | null;
}

/**
 * Harvest a repository endpoint page by page, following resumptionToken
 * until it is exhausted or maxRecords is reached. The returned
 * nextResumptionToken is the checkpoint a caller can persist and resume
 * from (null when the harvest completed).
 */
export async function harvestOaiPmh(
  endpoint: string,
  options: { maxRecords?: number; resumptionToken?: string | null } = {},
): Promise<OaiHarvestResult> {
  const maxRecords = Math.min(Math.max(options.maxRecords ?? 100, 1), 500);
  const works: OaiHarvestResult["works"] = [];
  let scanned = 0;
  let token: string | null = options.resumptionToken ?? null;
  let pages = 0;

  while (works.length < maxRecords && pages < 25) {
    pages += 1;
    const url = token
      ? `${endpoint}${endpoint.includes("?") ? "&" : "?"}verb=ListRecords&resumptionToken=${encodeURIComponent(token)}`
      : buildOaiPmhUrl(endpoint, "ListRecords");
    const res = await fetch(url, {
      headers: { Accept: "application/xml, text/xml" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`OAI-PMH HTTP ${res.status}`);
    const xml = await res.text();

    const records = parseOaiDcRecords(xml, maxRecords);
    scanned += records.length;
    for (const record of records) {
      if (works.length >= maxRecords) break;
      works.push(oaiRecordToWork(record));
    }

    token = extractResumptionToken(xml);
    if (!token || records.length === 0) break;
  }

  return { works: onlyRecentReferences(works), scanned, nextResumptionToken: token };
}

function resolveEndpoint(query: ProviderSearchQuery): string {
  const fromFilter = query.filters?.endpoint;
  const candidate =
    (Array.isArray(fromFilter) ? fromFilter[0] : fromFilter) ||
    process.env.OAI_PMH_ENDPOINT ||
    process.env.OAI_PMH_ALLOWLIST?.split(",")[0]?.trim();

  if (!candidate) {
    throw new ProviderNotConfiguredError("oai-pmh", ["OAI_PMH_ENDPOINT"]);
  }

  const parsed = new URL(candidate);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ProviderNotConfiguredError("oai-pmh", ["OAI_PMH_ENDPOINT"]);
  }
  return candidate;
}

export const oaiPmhProvider: AcademicDataProvider = {
  id: "oai-pmh",
  name: "OAI-PMH repositories",
  status: "connected",
  docsUrl: "https://www.openarchives.org/pmh/",
  capabilities: {
    works: true,
    authors: false,
    sources: false,
    institutions: false,
    repositories: true,
    citations: false,
    verifiedFullText: true,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const endpoint = resolveEndpoint(query);
    const url = buildOaiPmhUrl(endpoint, "ListRecords");
    const res = await fetch(url, {
      headers: { Accept: "application/xml, text/xml" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`OAI-PMH HTTP ${res.status}`);

    const xml = await res.text();
    const recordBlocks =
      xml.match(/<record>[\s\S]*?<\/record>/g)?.slice(0, MAX_RECORDS_SCANNED) ?? [];

    const needle = query.query.toLowerCase();
    const matched: ReturnType<typeof toWork>[] = [];

    for (const block of recordBlocks) {
      const titles = tagValues(block, "dc:title");
      const creators = tagValues(block, "dc:creator");
      const dates = tagValues(block, "dc:date");
      const identifiers = tagValues(block, "dc:identifier");
      const descriptions = tagValues(block, "dc:description");
      const publishers = tagValues(block, "dc:publisher");
      const headerId = tagValues(block, "identifier")[0] ?? `record-${matched.length}`;

      const title = titles[0] ?? "Tanpa judul";
      const haystack = [title, ...creators, ...descriptions].join(" ").toLowerCase();
      if (!haystack.includes(needle)) continue;

      const year = earliestOaiYear(dates);
      if (!isRecentPublication(year)) continue;
      const doiId = identifiers.find((i) => /10\.\d{4,}/.test(i));
      const doi = doiId ? (doiId.match(/10\.\S+/)?.[0] ?? null) : null;
      const link =
        identifiers.find((i) => /^https?:\/\//.test(i)) ?? endpoint;

      matched.push(
        toWork({
          provider: "oai-pmh",
          externalId: headerId,
          title,
          abstract: descriptions[0] ?? "",
          year,
          sourceName: publishers[0] ?? null,
          authorNames: creators,
          doi,
          oa: "open",
          oaVerified: true,
          originalUrl: link,
        }),
      );
    }

    const page = query.page ?? 1;
    const start = (page - 1) * PER_PAGE;
    const items = matched.slice(start, start + PER_PAGE);

    const result: ProviderSearchResult<ReturnType<typeof toWork>> = {
      provider: this.id,
      demo: false,
      total: matched.length,
      page,
      perPage: PER_PAGE,
      totalPages: Math.max(1, Math.ceil(matched.length / PER_PAGE)),
      items,
    };
    return result;
  },
  async getWork() {
    return null;
  },
};
