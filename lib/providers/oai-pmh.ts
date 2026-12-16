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

      const yearMatch = dates.join(" ").match(/\b(19|20)\d{2}\b/);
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
          year: yearMatch ? Number.parseInt(yearMatch[0], 10) : null,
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
