/** Shared rules for the member biodata: what is asked, what is required, and how it is checked. */

export const PROVINCES = [
  "Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi", "Bengkulu",
  "Sumatera Selatan", "Kepulauan Bangka Belitung", "Lampung", "Banten", "DKI Jakarta", "Jawa Barat",
  "Jawa Tengah", "DI Yogyakarta", "Jawa Timur", "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur",
  "Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara",
  "Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan",
  "Sulawesi Tenggara", "Maluku", "Maluku Utara", "Papua", "Papua Barat", "Papua Barat Daya",
  "Papua Tengah", "Papua Pegunungan", "Papua Selatan", "Luar Indonesia",
] as const;

/** Suggestions only: members may type their own jabatan or status. */
export const POSITION_SUGGESTIONS = [
  "Mahasiswa S1", "Mahasiswa S2", "Mahasiswa S3", "Dosen", "Peneliti", "Guru",
  "Pustakawan", "Tenaga kependidikan", "Praktisi", "Umum",
] as const;

export const PROFILE_LIMITS = {
  city: 100,
  position: 100,
  socialLinks: 5,
  socialLinkLength: 200,
} as const;

/** Biodata a member fills in once before downloading. */
export function biodataComplete(member: {
  name: string;
  affiliation: string | null;
  city?: string | null;
  province?: string | null;
  position?: string | null;
}): boolean {
  return [member.name, member.affiliation, member.city, member.province, member.position].every(value => Boolean(value?.trim()));
}

/**
 * Social media links: plain http(s) addresses only, at most five. Returns null
 * when any entry is not a usable link.
 */
export function cleanSocialLinks(values: readonly unknown[]): string[] | null {
  const links: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") return null;
    const raw = value.trim();
    if (!raw) continue;
    if (raw.length > PROFILE_LIMITS.socialLinkLength) return null;
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return null;
    }
    if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname.includes(".") || url.username || url.password) return null;
    links.push(url.toString());
  }
  if (links.length > PROFILE_LIMITS.socialLinks) return null;
  return [...new Set(links)];
}
