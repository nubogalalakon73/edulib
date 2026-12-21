import type { Author, Source, Work } from "@/lib/types";

function compact<T extends Record<string, unknown>>(value: T): T {
  for (const key of Object.keys(value)) {
    const item = value[key];
    if (item === undefined || item === null || item === "") delete value[key];
  }
  return value;
}

/**
 * schema.org ScholarlyArticle for a publication detail page. Only values
 * EDULIB actually holds are included; unknown fields are left out.
 */
export function workJsonLd(
  work: Work,
  authors: Author[],
  source: Source | null | undefined,
  pageUrl: string,
): Record<string, unknown> {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: work.title,
    name: work.title,
    url: pageUrl,
    datePublished: work.publicationDate || String(work.year),
    inLanguage: work.language === "id" ? "id-ID" : "en",
  };
  if (work.abstract) data.abstract = work.abstract;
  if (work.license) data.license = work.license;
  if (work.pages) data.pagination = work.pages;
  if (authors.length > 0) {
    data.author = authors.map((author) =>
      compact({
        "@type": "Person",
        name: author.name,
        sameAs: author.orcid ? `https://orcid.org/${author.orcid}` : undefined,
      }),
    );
  }
  if (work.doi) {
    data.identifier = { "@type": "PropertyValue", propertyID: "DOI", value: work.doi };
    data.sameAs = `https://doi.org/${work.doi}`;
  }
  if (source) {
    const periodical = compact({
      "@type": "Periodical",
      name: source.name,
      issn: source.issn || undefined,
      eissn: source.eissn || undefined,
      publisher: source.publisher ? { "@type": "Organization", name: source.publisher } : undefined,
    });
    if (work.volume) {
      const volume = compact({
        "@type": "PublicationVolume",
        volumeNumber: work.volume,
        isPartOf: periodical,
      });
      data.isPartOf = work.issue
        ? { "@type": "PublicationIssue", issueNumber: work.issue, isPartOf: volume }
        : volume;
    } else if (work.issue) {
      data.isPartOf = { "@type": "PublicationIssue", issueNumber: work.issue, isPartOf: periodical };
    } else {
      data.isPartOf = periodical;
    }
  }
  return data;
}
