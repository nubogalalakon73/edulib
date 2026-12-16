import catalog from "./real-catalog.json";
import type { Author, Institution, Repository, Source, Work } from "@/lib/types";

// Public read-only fallback: genuinely imported metadata, NOT fictional demo
// fixtures. Supabase remains the only persistent application database.
// Snapshot counts describe this catalogue only, never global provider totals.
export const catalogMetadata = catalog.metadata;
export const authors = catalog.authors as Author[];
export const institutions = catalog.institutions as Institution[];
export const repositories = catalog.repositories as Repository[];
export const sources = catalog.sources as Source[];
export const works = catalog.works as Work[];

export const workById = new Map<string, Work>(works.map((item) => [item.id, item]));
export const authorById = new Map<string, Author>(authors.map((item) => [item.id, item]));
export const sourceById = new Map<string, Source>(sources.map((item) => [item.id, item]));
export const institutionById = new Map<string, Institution>(
  institutions.map((item) => [item.id, item]),
);
export const repositoryById = new Map<string, Repository>(
  repositories.map((item) => [item.id, item]),
);
export const repositoryBySlug = new Map<string, Repository>(
  repositories.map((item) => [item.slug, item]),
);

export const datasetStats = {
  works: works.length,
  authors: authors.length,
  sources: sources.length,
  institutions: institutions.length,
  repositories: repositories.length,
};

export function getWork(id: string): Work | undefined {
  return workById.get(id);
}

export function getAuthor(id: string): Author | undefined {
  return authorById.get(id);
}

export function getSource(id: string): Source | undefined {
  return sourceById.get(id);
}

export function getInstitution(id: string): Institution | undefined {
  return institutionById.get(id);
}

export function getRepository(id: string): Repository | undefined {
  return repositoryById.get(id);
}

export function getRepositoryBySlug(slug: string): Repository | undefined {
  return repositoryBySlug.get(slug);
}

export function getWorkAuthors(work: Work): Author[] {
  return work.authorIds
    .map((id) => authorById.get(id))
    .filter((item): item is Author => Boolean(item));
}

export function getWorkInstitutions(work: Work): Institution[] {
  return work.institutionIds
    .map((id) => institutionById.get(id))
    .filter((item): item is Institution => Boolean(item));
}

export function getWorkCountries(work: Work): string[] {
  return Array.from(new Set(getWorkInstitutions(work).map((institution) => institution.country)));
}

export function getCitingWorks(workId: string): Work[] {
  return works.filter((work) => work.references.includes(workId));
}

export function getCitedByCount(workId: string): number {
  return getCitingWorks(workId).length;
}

export function getReferencedWorks(work: Work): Work[] {
  return work.references
    .map((id) => workById.get(id))
    .filter((item): item is Work => Boolean(item));
}

export function getAuthorWorks(authorId: string): Work[] {
  return works.filter((work) => work.authorIds.includes(authorId));
}

export function getCoAuthors(authorId: string): Author[] {
  const ids = new Set<string>();
  for (const work of works) {
    if (!work.authorIds.includes(authorId)) continue;
    for (const coAuthorId of work.authorIds) {
      if (coAuthorId !== authorId) ids.add(coAuthorId);
    }
  }
  return authors.filter((author) => ids.has(author.id));
}

export function getSourceWorks(sourceId: string): Work[] {
  return works.filter((work) => work.sourceId === sourceId);
}

export function getInstitutionWorks(institutionId: string): Work[] {
  return works.filter((work) => work.institutionIds.includes(institutionId));
}

export function getInstitutionAuthors(institutionId: string): Author[] {
  return authors.filter((author) => author.affiliationIds.includes(institutionId));
}

export function getInstitutionRepository(institutionId: string): Repository | undefined {
  return repositories.find((repository) => repository.institutionId === institutionId);
}

export function getRepositoryWorks(repositoryId: string): Work[] {
  return works.filter((work) => work.repositoryId === repositoryId);
}

export function getAuthorCitations(authorId: string): number {
  return getAuthorWorks(authorId).reduce((sum, work) => sum + getCitedByCount(work.id), 0);
}

export function getAuthorOpenAccessCount(authorId: string): number {
  return getAuthorWorks(authorId).filter((work) => work.oa === "open" && work.oaVerified).length;
}

export function getSourceCitations(sourceId: string): number {
  return getSourceWorks(sourceId).reduce((sum, work) => sum + getCitedByCount(work.id), 0);
}

export function getInstitutionCitations(institutionId: string): number {
  return getInstitutionWorks(institutionId).reduce(
    (sum, work) => sum + getCitedByCount(work.id),
    0,
  );
}

/** Sort works newest first. Used by every entity publication list. */
export function byNewest(a: Work, b: Work): number {
  return (
    b.publicationDate.localeCompare(a.publicationDate) ||
    b.year - a.year ||
    a.title.localeCompare(b.title)
  );
}
