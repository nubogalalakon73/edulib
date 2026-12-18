import { getReferenceWindow, isRecentPublication, openAlexYearFilter } from "@/lib/reference-policy";
import { paramInt, paramOne, PER_PAGE } from "@/lib/queries";
import { liveWorkCard, mapLiveOpenAlex, OPENALEX_MAX_PAGE, readAcademicJson } from "@/lib/providers/live";
import type { RepositoryWorksBundle } from "@/lib/db/repositories";
import type { SearchParams, WorkType } from "@/lib/types";

/** Source-scoped discovery, NOT an institution-name search and NOT a DB import.
 * On failure, report unavailability rather than claim zero publications.
 */
export async function getRepositoryWorksFromOpenAlex(repositoryId: string, params: SearchParams): Promise<RepositoryWorksBundle | null> {
  const sourceId = repositoryId.match(/^openalex-(s\d+)$/i)?.[1].toUpperCase();
  if (!sourceId) return null;
  const q = paramOne(params, "q").trim().slice(0, 500);
  const year = paramOne(params, "year");
  const type = paramOne(params, "type");
  const page = Math.min(OPENALEX_MAX_PAGE, Math.max(1, paramInt(params, "page", 1)));
  const sort = paramOne(params, "sort") === "newest" ? "newest" : "relevance";
  const window = getReferenceWindow();
  const base: RepositoryWorksBundle = {
    q, year, type, sort, totalAll: 0, total: 0, cards: [],
    years: window.years.map(String), types: ["article", "review", "conference", "chapter", "preprint", "report", "thesis"],
    page, perPage: PER_PAGE, totalPages: 1,
    sourceNotice: `OpenAlex · ${window.label}. Metadata berasal dari lokasi sumber ini, belum diimpor ke Supabase.`,
  };
  if (year && !isRecentPublication(year)) return { ...base, sourceNotice: `Referensi hanya tersedia untuk ${window.label}.` };
  const typeMap: Record<string, string> = { article: "article", review: "review", conference: "proceedings-article", chapter: "book-chapter", preprint: "preprint", report: "report", thesis: "dissertation" };
  if (type && !typeMap[type]) return { ...base, sourceNotice: "Jenis publikasi tidak didukung." };
  try {
    const filters = [`locations.source.id:${sourceId}`, openAlexYearFilter(year ? [year] : [])];
    if (type) filters.push(`type:${typeMap[type]}`);
    const query = new URLSearchParams({ filter: filters.join(","), per_page: String(PER_PAGE), page: String(page) });
    if (q) query.set("search", q);
    if (sort === "newest" || !q) query.set("sort", "publication_date:desc");
    const data = await readAcademicJson(`https://api.openalex.org/works?${query}`);
    const records = Array.isArray(data.results) ? data.results as Array<Record<string, unknown>> : [];
    const works = records.map(mapLiveOpenAlex);
    if (works.some(work => !isRecentPublication(work.year))) throw new Error("provider_year_filter_not_honored");
    const meta = data.meta as { count?: number } | undefined;
    const total = Number(meta?.count ?? works.length);
    return {
      ...base, totalAll: total, total,
      cards: works.map(liveWorkCard),
      types: base.types as WorkType[],
      totalPages: Math.max(1, Math.min(OPENALEX_MAX_PAGE, Math.ceil(total / PER_PAGE))),
    };
  } catch {
    return { ...base, unavailable: true, sourceNotice: `Daftar publikasi ${window.label} sedang tidak dapat diambil dari OpenAlex. Ini bukan berarti repositori tidak memiliki publikasi; gunakan tautan situs sumber.` };
  }
}
