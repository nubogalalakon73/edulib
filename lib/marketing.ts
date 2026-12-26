export const CUMLAUDE_ORIGIN = "https://cumlaude.cc/";
export const SPONSOR_PLACEMENTS = [
  "site-header",
  "home-search",
  "search-results",
  "search-empty",
  "repository-results",
  "repository-empty",
  "detail-page",
  "popup",
  "site-footer",
] as const;
export type SponsorPlacement = typeof SPONSOR_PLACEMENTS[number];

/**
 * Creative catalogue. Each creative lands on one fixed Cumlaude page; the
 * path comes only from this table, never from visitor input.
 */
export const SPONSOR_CREATIVES = {
  umum: "/",
  ide: "/fitur/research-context",
  kutip: "/fitur/evidence-intelligence",
  audit: "/fitur/manuscript-audit",
  skripsi: "/solusi/skripsi",
  tesis: "/solusi/tesis",
  disertasi: "/solusi/disertasi",
  jurnal: "/solusi/jurnal-ilmiah",
  hibah: "/solusi/proposal-hibah",
  tinjauan: "/fitur/evidence-intelligence",
  peneliti: "/solusi/peneliti",
  institusi: "/institusi",
  "naskah-lama": "/fitur/writing-studio",
  "cari-lagi": "/",
  tersimpan: "/",
} as const;
export type SponsorCreative = keyof typeof SPONSOR_CREATIVES;
export const SPONSOR_CREATIVE_IDS = Object.keys(SPONSOR_CREATIVES) as SponsorCreative[];

/** Page contexts that choose which creatives may run. */
export type SponsorContext =
  | "home"
  | "strip"
  | "footer"
  | "works"
  | "work-detail"
  | "authors"
  | "sources"
  | "institutions"
  | "repositories"
  | "theses"
  | "empty";

export const CONTEXT_ROTATION: Record<SponsorContext, readonly SponsorCreative[]> = {
  home: ["umum", "ide"],
  strip: ["umum", "ide", "audit"],
  footer: ["umum", "audit"],
  works: ["kutip", "umum"],
  "work-detail": ["kutip", "audit"],
  authors: ["peneliti", "hibah"],
  sources: ["jurnal"],
  institutions: ["institusi"],
  repositories: ["naskah-lama", "skripsi"],
  theses: ["skripsi", "tesis", "disertasi"],
  empty: ["cari-lagi", "ide"],
};

/**
 * Creatives that take turns in the same slot after the context-matched one,
 * so every ad on the page visibly changes while the visitor reads.
 */
export const ROTATION_FOLLOW_UPS: Record<SponsorCreative, readonly SponsorCreative[]> = {
  umum: ["ide", "audit"],
  ide: ["umum", "audit"],
  kutip: ["audit", "umum"],
  audit: ["umum", "ide"],
  skripsi: ["audit", "naskah-lama"],
  tesis: ["tinjauan", "audit"],
  disertasi: ["kutip", "audit"],
  jurnal: ["audit", "kutip"],
  hibah: ["peneliti", "ide"],
  tinjauan: ["kutip", "audit"],
  peneliti: ["jurnal", "hibah"],
  institusi: ["audit", "peneliti"],
  "naskah-lama": ["skripsi", "audit"],
  "cari-lagi": ["ide", "umum"],
  tersimpan: [],
};

/** The lead creative first, then its follow-ups, without repeats. */
export function rotationFor(creative: SponsorCreative): SponsorCreative[] {
  return [...new Set<SponsorCreative>([creative, ...ROTATION_FOLLOW_UPS[creative]])];
}

/** Milliseconds each creative stays on screen before the next fades in. */
export const ROTATION_INTERVAL_MS = 7000;

/** Checked top to bottom; first match wins. Matching runs on the EDULIB server only. */
const QUERY_INTENTS: readonly { creative: SponsorCreative; pattern: RegExp }[] = [
  { creative: "hibah", pattern: /\b(hibah|pendanaan|bima|pkm|grants?|funding|research proposal)\b/i },
  { creative: "disertasi", pattern: /\b(disertasi|dissertations?|s3|doktor(al)?|doctoral|phd)\b/i },
  { creative: "tesis", pattern: /\b(tesis|theses|thesis|s2|magister)\b/i },
  { creative: "skripsi", pattern: /\b(skripsi|tugas akhir|s1|undergraduate|sarjana)\b/i },
  { creative: "jurnal", pattern: /\b(jurnal|journals?|artikel|articles?|sinta|scopus|publikasi)\b/i },
  { creative: "tinjauan", pattern: /(tinjauan pustaka|literature review|kajian pustaka|state of the art|systematic review)/i },
];

export function intentFromQuery(query: string | undefined | null): SponsorCreative | null {
  const text = (query ?? "").slice(0, 200);
  if (!text.trim()) return null;
  return QUERY_INTENTS.find(({ pattern }) => pattern.test(text))?.creative ?? null;
}

/**
 * Picks a creative for one render. A search topic wins over rotation; otherwise
 * the context's creatives rotate at random so each copy gets measured.
 */
export function pickCreative(
  context: SponsorContext,
  options: { query?: string | null; random?: () => number } = {},
): SponsorCreative {
  if (context === "works" || context === "empty" || context === "theses") {
    const intent = intentFromQuery(options.query);
    if (intent) return intent;
  }
  const pool = CONTEXT_ROTATION[context];
  const random = options.random ?? Math.random;
  const index = Math.floor(random() * pool.length);
  return pool[Math.min(pool.length - 1, Math.max(0, index))];
}

/**
 * The lead creative for the page being viewed, from its path and (on search
 * pages) its type and query. Runs where the page renders; only the creative id
 * ever reaches Cumlaude.
 */
export function creativeForPage(pathname: string, params: { type?: string | null; q?: string | null } = {}): SponsorCreative {
  if (pathname === "/search") {
    const type = params.type ?? "works";
    if (type === "sources") return "jurnal";
    if (type === "institutions") return "institusi";
    if (type === "authors") return "peneliti";
    return intentFromQuery(params.q) ?? (params.q ? "kutip" : "umum");
  }
  if (pathname.startsWith("/sources/")) return "jurnal";
  if (pathname.startsWith("/institutions/")) return "institusi";
  if (pathname.startsWith("/authors/")) return "peneliti";
  if (pathname.startsWith("/repositories")) return intentFromQuery(params.q) ?? "naskah-lama";
  if (pathname.startsWith("/works/")) return "kutip";
  if (pathname.startsWith("/blog")) return "hibah";
  if (pathname === "/tesis") return "tesis";
  if (pathname === "/disertasi") return "disertasi";
  if (pathname === "/skripsi" || pathname.startsWith("/skripsi/")) return intentFromQuery(params.q) ?? "skripsi";
  return "umum";
}

/**
 * Landing links given by the site owner (26 Dec 2026): every banner goes to the
 * same "new project" page, the corner pop-up has its own utm_medium. Fixed
 * strings only: never transmit search terms, titles, names or PDFs.
 */
export const CUMLAUDE_BANNER_URL =
  "https://cumlaude.cc/workspace/projects/new?utm_source=edulib&utm_medium=banner&utm_campaign=proyek-baru";
export const CUMLAUDE_POPUP_URL =
  "https://cumlaude.cc/workspace/projects/new?utm_source=edulib&utm_medium=popup&utm_campaign=proyek-baru";

/** The creative still picks the copy; the destination depends only on the slot. */
export function cumlaudeReferralUrl(placement: SponsorPlacement, creative?: SponsorCreative): string {
  void creative;
  return placement === "popup" ? CUMLAUDE_POPUP_URL : CUMLAUDE_BANNER_URL;
}

/** Fixed Cumlaude info pages linked from EDULIB's footer and contact page. */
export const CUMLAUDE_INFO_PAGES = {
  home: "/",
  about: "/tentang",
  contact: "/kontak",
} as const;

/** Same fixed attribution as ads, for plain (non-ad) links to Cumlaude info pages. */
export function cumlaudeInfoUrl(page: keyof typeof CUMLAUDE_INFO_PAGES, placement: string): string {
  const url = new URL(CUMLAUDE_INFO_PAGES[page], CUMLAUDE_ORIGIN);
  url.searchParams.set("utm_source", "edulib");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", "edulib_discovery");
  url.searchParams.set("utm_content", placement);
  return url.toString();
}
