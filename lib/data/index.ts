import { enrichRepository, enrichRepositoryInstitution } from "@/lib/repositories/metadata";
import { getReferenceWindow, onlyRecentReferences } from "@/lib/reference-policy";
import catalog from "./real-catalog.json";
import type { Author, Institution, Repository, Source, Work } from "@/lib/types";

// Public read-only fallback: genuinely imported metadata, NOT fictional demo
// fixtures. Supabase remains the only persistent application database.
// Snapshot counts describe this catalogue only, never global provider totals.
// Historical source data stays intact in real-catalog.json. Public references
// and linked counts expose only the active five-publication-year window.
export const works = onlyRecentReferences((catalog.works as Work[]).map(work => ({ ...work })));
const visibleWorkIds = new Set(works.map(work => work.id));
for (const work of works) work.references = work.references.filter(id => visibleWorkIds.has(id));
const visibleAuthorIds = new Set(works.flatMap(work => work.authorIds));
const visibleSourceIds = new Set(works.map(work => work.sourceId));
export const authors = (catalog.authors as Author[]).filter(author => visibleAuthorIds.has(author.id));
export const sources = (catalog.sources as Source[]).filter(source => visibleSourceIds.has(source.id));
export const repositories = (catalog.repositories as Repository[]).map(enrichRepository);
const visibleInstitutionIds = new Set([
  ...works.flatMap(work => work.institutionIds),
  ...authors.flatMap(author => author.affiliationIds),
  ...repositories.map(repository => repository.institutionId),
]);
export const institutions = (catalog.institutions as Institution[]).filter(institution => visibleInstitutionIds.has(institution.id)).map(enrichRepositoryInstitution);
export const catalogMetadata = {
  ...catalog.metadata,
  release: "recent-references-v1",
  referenceWindow: getReferenceWindow(),
  archivedWorks: catalog.works.length,
  eligibleWorks: works.length,
};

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

let activeCatalogueYear = getReferenceWindow().toYear;

export function refreshPublicReferenceWindow(now: Date = new Date()): void {
  const window = getReferenceWindow(now);
  if (activeCatalogueYear === window.toYear) return;
  activeCatalogueYear = window.toYear;
  const currentWorks = onlyRecentReferences((catalog.works as Work[]).map(work => ({ ...work })), now);
  const workIds = new Set(currentWorks.map(work => work.id));
  for (const work of currentWorks) work.references = work.references.filter(id => workIds.has(id));
  works.splice(0, works.length, ...currentWorks);
  const authorIds = new Set(works.flatMap(work => work.authorIds));
  const sourceIds = new Set(works.map(work => work.sourceId));
  authors.splice(0, authors.length, ...(catalog.authors as Author[]).filter(author => authorIds.has(author.id)));
  sources.splice(0, sources.length, ...(catalog.sources as Source[]).filter(source => sourceIds.has(source.id)));
  const institutionIds = new Set([
    ...works.flatMap(work => work.institutionIds),
    ...authors.flatMap(author => author.affiliationIds),
    ...repositories.map(repository => repository.institutionId),
  ]);
  institutions.splice(0, institutions.length, ...(catalog.institutions as Institution[]).filter(institution => institutionIds.has(institution.id)).map(enrichRepositoryInstitution));
  workById.clear(); for (const work of works) workById.set(work.id, work);
  authorById.clear(); for (const author of authors) authorById.set(author.id, author);
  sourceById.clear(); for (const source of sources) sourceById.set(source.id, source);
  institutionById.clear(); for (const institution of institutions) institutionById.set(institution.id, institution);
  catalogMetadata.referenceWindow = window;
  catalogMetadata.eligibleWorks = works.length;
}

export const datasetStats = {
  get works() { refreshPublicReferenceWindow(); return works.length; },
  get authors() { refreshPublicReferenceWindow(); return authors.length; },
  get sources() { refreshPublicReferenceWindow(); return sources.length; },
  get institutions() { refreshPublicReferenceWindow(); return institutions.length; },
  get repositories() { return repositories.length; },
};

export function getWork(id: string): Work | undefined {
  refreshPublicReferenceWindow();
  return workById.get(id);
}

export function getAuthor(id: string): Author | undefined {
  refreshPublicReferenceWindow();
  return authorById.get(id);
}

export function getSource(id: string): Source | undefined {
  refreshPublicReferenceWindow();
  return sourceById.get(id);
}

export function getInstitution(id: string): Institution | undefined {
  refreshPublicReferenceWindow();
  return institutionById.get(id);
}

export function getRepository(id: string): Repository | undefined {
  return repositoryById.get(id);
}

export function getRepositoryBySlug(slug: string): Repository | undefined {
  return repositoryBySlug.get(slug);
}

export function getWorkAuthors(work: Work): Author[] {
  refreshPublicReferenceWindow();
  return work.authorIds
    .map((id) => authorById.get(id))
    .filter((item): item is Author => Boolean(item));
}

export function getWorkInstitutions(work: Work): Institution[] {
  refreshPublicReferenceWindow();
  return work.institutionIds
    .map((id) => institutionById.get(id))
    .filter((item): item is Institution => Boolean(item));
}

export function getWorkCountries(work: Work): string[] {
  return Array.from(new Set(getWorkInstitutions(work).map((institution) => institution.country)));
}

export function getCitingWorks(workId: string): Work[] {
  refreshPublicReferenceWindow();
  return works.filter((work) => work.references.includes(workId));
}

export function getCitedByCount(workId: string): number {
  return getCitingWorks(workId).length;
}

export function getReferencedWorks(work: Work): Work[] {
  refreshPublicReferenceWindow();
  return work.references
    .map((id) => workById.get(id))
    .filter((item): item is Work => Boolean(item));
}

export function getAuthorWorks(authorId: string): Work[] {
  refreshPublicReferenceWindow();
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
  refreshPublicReferenceWindow();
  return works.filter((work) => work.sourceId === sourceId);
}

export function getInstitutionWorks(institutionId: string): Work[] {
  refreshPublicReferenceWindow();
  return works.filter((work) => work.institutionIds.includes(institutionId));
}

export function getInstitutionAuthors(institutionId: string): Author[] {
  return authors.filter((author) => author.affiliationIds.includes(institutionId));
}

export function getInstitutionRepository(institutionId: string): Repository | undefined {
  return repositories.find((repository) => repository.institutionId === institutionId);
}

export function getRepositoryWorks(repositoryId: string): Work[] {
  refreshPublicReferenceWindow();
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
