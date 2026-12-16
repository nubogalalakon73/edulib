import { onlyRecentReferences } from "@/lib/reference-policy";
import type { Work } from "@/lib/types";
import { toWork } from "./normalize";
import {
  ProviderNotConfiguredError,
  type AcademicDataProvider,
  type ProviderSearchQuery,
  type ProviderSearchResult,
} from "./types";

/**
 * Sinta (Science and Technology Index) connector — Kemdikbud official API.
 *
 * Sinta's API is credentialed: it requires an API account issued by the Sinta
 * team (SINTA_API_USERNAME / SINTA_API_PASSWORD). Without credentials this
 * provider throws ProviderNotConfiguredError so the API route returns 501
 * instead of scraping the public website.
 *
 * Flow: POST {base}/consumer/login -> token, then POST searches with
 * Authorization: Bearer <token>. See the Sinta API Manual Book v3 for the
 * UniQ identifier (SINTA_API_UNIQ) issued to your institution.
 */
export const SINTA_BASE_URL =
  process.env.SINTA_API_BASE_URL ?? "http://apisinta.kemdikbud.go.id";

const PER_PAGE = 10;

function credentials(): { username: string; password: string } {
  const username = process.env.SINTA_API_USERNAME?.trim();
  const password = process.env.SINTA_API_PASSWORD?.trim();
  if (!username || !password) {
    throw new ProviderNotConfiguredError("sinta", [
      "SINTA_API_USERNAME",
      "SINTA_API_PASSWORD",
    ]);
  }
  return { username, password };
}

async function login(): Promise<string> {
  const { username, password } = credentials();
  const res = await fetch(`${SINTA_BASE_URL}/consumer/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Sinta login HTTP ${res.status}`);
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new Error("Sinta login returned no token");
  return data.token;
}

export const sintaProvider: AcademicDataProvider = {
  id: "sinta",
  name: "Sinta",
  status: "prepared",
  docsUrl: "https://sinta.kemdikbud.go.id",
  capabilities: {
    works: true,
    authors: true,
    sources: true,
    institutions: true,
    repositories: false,
    citations: true,
    verifiedFullText: false,
  },
  async searchWorks(query: ProviderSearchQuery) {
    const page = query.page ?? 1;
    const token = await login();
    const env = process.env.SINTA_API_ENV?.trim() || "prod";
    const uniq = process.env.SINTA_API_UNIQ?.trim() || "default";

    const res = await fetch(
      `${SINTA_BASE_URL}/v3/${env}/${uniq}/author/search/${encodeURIComponent(query.query)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items: PER_PAGE, page }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Sinta search HTTP ${res.status}`);
    const data = (await res.json()) as {
      data?: Array<Record<string, unknown>>;
      total?: number;
    };

    const items: Work[] = onlyRecentReferences((data.data ?? []).map((row, index) =>
      toWork({
        provider: "sinta",
        externalId: String(row.id ?? row.sinta_id ?? index),
        title: String(row.title ?? row.name ?? "Tanpa judul"),
        authorNames: row.authors
          ? String(row.authors)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        year:
          typeof row.year === "number"
            ? row.year
            : typeof row.year === "string" && /^\d{4}$/.test(row.year)
              ? Number.parseInt(row.year, 10)
              : null,
        sourceName: row.journal ? String(row.journal) : null,
        doi: row.doi ? String(row.doi) : null,
        oa: "open",
        originalUrl: row.url
          ? String(row.url)
          : row.doi
            ? `https://doi.org/${String(row.doi)}`
            : null,
      }),
    ));

    const total = data.total ?? items.length;
    const result: ProviderSearchResult<Work> = {
      provider: this.id,
      demo: false,
      total,
      page,
      perPage: PER_PAGE,
      totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
      items,
    };
    return result;
  },
  async getWork() {
    credentials();
    return null;
  },
};
