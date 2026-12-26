import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Member-only downloads. The files are NOT in this repository (it is public):
 * they live on the server in EDULIB_PRIVATE_FILES_DIR, outside public_html,
 * and are served only to signed-in members by /api/unduh/[slug].
 */
export interface MemberDownload {
  slug: string;
  title: string;
  /** File name on the server, inside the private files folder. */
  storedName: string;
  /** File name the visitor's browser saves. */
  downloadName: string;
  contentType: string;
  /** Shown next to the link, e.g. "PDF, 34 MB". */
  sizeLabel: string;
}

export const MEMBER_DOWNLOADS: MemberDownload[] = [
  {
    slug: "sosialisasi-risbang-2027",
    title: "Materi Sosialisasi Program Risbang TA 2027",
    storedName: "sosialisasi-program-risbang-ta-2027.pdf",
    downloadName: "Sosialisasi Program Risbang TA 2027.pdf",
    contentType: "application/pdf",
    sizeLabel: "PDF, 34 MB",
  },
];

export function getMemberDownload(slug: string): MemberDownload | undefined {
  return MEMBER_DOWNLOADS.find(item => item.slug === slug);
}

export function privateFilesDir(): string {
  return process.env.EDULIB_PRIVATE_FILES_DIR?.trim() || join(homedir(), "edulib-private");
}

export function downloadHref(slug: string): string {
  return `/api/unduh/${encodeURIComponent(slug)}`;
}

/** The member dashboard, scrolled to its downloads, with one download marked. */
export function dashboardDownloadPath(slug?: string): string {
  return slug ? `/member?unduh=${encodeURIComponent(slug)}#unduhan` : "/member#unduhan";
}

/** Biodata a member fills in once before downloading: name and institution. */
export function biodataComplete(member: { name: string; affiliation: string | null }): boolean {
  return Boolean(member.name.trim() && member.affiliation?.trim());
}

/** The profile page asking for the missing biodata, then going on to `next`. */
export function completeBiodataPath(next: string): string {
  return `/member/profile?${new URLSearchParams({ lengkapi: "1", next })}`;
}

/**
 * Only same-site paths may be used as a post-sign-in destination, so a crafted
 * link cannot send members to another site.
 */
export function safeNextPath(value: string | null | undefined, fallback = "/member"): string {
  if (!value) return fallback;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\u0000-\u001f]/.test(path)) return fallback;
  return path.slice(0, 300);
}
