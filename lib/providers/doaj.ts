import { doajYearQuery, onlyRecentReferences } from "@/lib/reference-policy";
import type { Source, Work } from "@/lib/types";
import { provenance, slugify, toWork } from "./normalize";
import type {
  AcademicDataProvider,
  ProviderSearchQuery,
  ProviderSearchResult,
} from "./types";

/**
 * Live DOAJ connector (https://doaj.org/api/v4). No API key required.
 */
export const DOAJ_BASE_URL = "https://doaj.org/api/v4";

const PER_PAGE = 10;

interface DoajArticle {
  id?: string;
  bibjson?: {
    title?: string;
    author?: Array<{ name?: string }>;
    year?: number;
    identifier?: Array<{ type?: string; id?: string }>;
    link?: Array<{ url?: string; type?: string }>;
    abstract?: string;
    subject?: Array<{ term?: string }>;
    journal?: { title?: string; publisher?: string; country?: string };
  };
}

interface DoajJournal {
  id?: string;
  bibjson?: {
    title?: string;
    pissn?: string;
    eissn?: string;
    publisher?: { name?: string; country?: string };
    link?: Array<{ url?: string }>;
    boai?: boolean;
  };
}

function wrap<T>(
  items: T[],
  total: number,
  page: number,
  provider: string,
): ProviderSearchResult<T> {
  return {
    provider,
    demo: false,
    total,
    page,
    perPage: PER_PAGE,
    totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
    items,
  };
}

export const doajProvider: AcademicDataProvider = {
  id: "doaj",
  name: "DOAJ",
  status: "connected",
  docsUrl: "https://doaj.org/api/v4/docs",
  capabilities: {
    works: true,
    authors: false,
    sources: true,
    institutions: false,
    repositories: false,
    citations: false,
    verifiedFullText: true,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const url = `${DOAJ_BASE_URL}/search/articles/${encodeURIComponent(doajYearQuery(query.query))}?page=${page}&pageSize=${PER_PAGE}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`DOAJ HTTP ${res.status}`);
    const data = (await res.json()) as {
      total?: number;
      results?: DoajArticle[];
    };

    const items = onlyRecentReferences((data.results ?? []).map((article) => {
      const bib = article.bibjson ?? {};
      const doi = bib.identifier?.find((i) => i.type === "doi")?.id ?? null;
      const link =
        bib.link?.find((l) => l.type === "fulltext")?.url ??
        bib.link?.[0]?.url ??
        (doi ? `https://doi.org/${doi}` : "https://doaj.org");
      return toWork({
        provider: "doaj",
        externalId: article.id ?? doi ?? bib.title ?? "unknown",
        title: bib.title ?? "Tanpa judul",
        abstract: bib.abstract ?? "",
        year: bib.year,
        sourceName: bib.journal?.title ?? null,
        authorNames: (bib.author ?? [])
          .map((a) => a.name)
          .filter((n): n is string => Boolean(n)),
        topics: (bib.subject ?? [])
          .map((s) => s.term)
          .filter((t): t is string => Boolean(t))
          .slice(0, 8),
        doi,
        oa: "open",
        oaVerified: true,
        originalUrl: link,
      });
    }));

    return wrap(items, data.total ?? items.length, page, this.id);
  },
  async getWork() {
    return null;
  },
  async searchSources(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const url = `${DOAJ_BASE_URL}/search/journals/${encodeURIComponent(query.query)}?page=${page}&pageSize=${PER_PAGE}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`DOAJ HTTP ${res.status}`);
    const data = (await res.json()) as {
      total?: number;
      results?: DoajJournal[];
    };

    const items: Source[] = (data.results ?? []).map((j) => {
      const bib = j.bibjson ?? {};
      return {
        id: `source-${slugify(bib.title ?? "unknown")}`,
        name: bib.title ?? "Unknown",
        issn: bib.pissn ?? "",
        eissn: bib.eissn ?? "",
        publisher: bib.publisher?.name ?? "",
        country: bib.publisher?.country ?? "",
        field: "library",
        openAccess: bib.boai ? "full" : "unknown",
        website: bib.link?.[0]?.url ?? "",
        description: { en: "", id: "" },
        provenance: provenance("doaj", j.id ?? ""),
      };
    });

    return wrap(items, data.total ?? items.length, page, this.id);
  },
};
