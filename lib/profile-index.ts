/**
 * When an author or institution profile is worth offering to search engines.
 *
 * Many profiles are built from a single paper's author list: no ORCID, no
 * affiliation, no website and one publication. Those pages stay reachable for
 * visitors (no 404s for URLs Google already knows), but they are marked
 * noindex and left out of the sitemap until the record gains real content.
 *
 * The sitemap SQL in lib/db/sitemap.ts applies the same rule, counting only
 * works in the reference window, so a URL in the sitemap is never noindex.
 */
export const MIN_PROFILE_WORKS_FOR_INDEX = 3;

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && value.trim());
}

/** A slug with nothing after the prefix (for example "author-") is never indexed. */
export function hasProfileSlug(id: string, prefix: "author-" | "institution-"): boolean {
  return id.startsWith(prefix) ? id.length > prefix.length : id.trim().length > 0;
}

export interface AuthorProfileSignals {
  id: string;
  orcid?: string | null;
  affiliationCount: number;
  workCount: number;
}

export function isIndexableAuthorProfile(profile: AuthorProfileSignals): boolean {
  if (!hasProfileSlug(profile.id, "author-")) return false;
  return (
    hasText(profile.orcid) ||
    profile.affiliationCount > 0 ||
    profile.workCount >= MIN_PROFILE_WORKS_FOR_INDEX
  );
}

export interface InstitutionProfileSignals {
  id: string;
  website?: string | null;
  workCount: number;
}

export function isIndexableInstitutionProfile(profile: InstitutionProfileSignals): boolean {
  if (!hasProfileSlug(profile.id, "institution-")) return false;
  return hasText(profile.website) || profile.workCount >= MIN_PROFILE_WORKS_FOR_INDEX;
}
