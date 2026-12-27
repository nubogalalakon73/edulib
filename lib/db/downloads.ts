import type { DbClient } from "@/lib/db";
import { MEMBER_DOWNLOADS } from "@/lib/downloads";
import { ensureMemberTables } from "@/lib/member-schema";

/** Records one download (memberId null: no account). Callers treat failure as non-fatal so the file still goes out. */
export async function recordMemberDownload(db: DbClient, memberId: string | null, slug: string): Promise<void> {
  await ensureMemberTables(db);
  await db.prepare("INSERT INTO member_downloads (member_id, slug) VALUES (?, ?)").bind(memberId, slug).run();
}

export interface DownloadFileStats {
  slug: string;
  title: string;
  total: number;
  uniqueMembers: number;
  /** Downloads made without an account. */
  anonymous: number;
  last7Days: number;
  lastDownloadedAt: string | null;
}

export interface RecentDownload {
  slug: string;
  title: string;
  downloadedAt: string;
  /** null: downloaded without an account. */
  memberId: string | null;
  name: string;
  email: string;
  affiliation: string | null;
  position: string | null;
  city: string | null;
  province: string | null;
}

export interface DownloadReport {
  files: DownloadFileStats[];
  recent: RecentDownload[];
  generatedAt: string;
}

function titleFor(slug: string): string {
  return MEMBER_DOWNLOADS.find(item => item.slug === slug)?.title ?? slug;
}

function text(value: unknown): string | null {
  return value === null || value === undefined || value === "" ? null : String(value);
}

/** Per-file counts and the latest downloads, for the admin dashboard. */
export async function getDownloadReport(db: DbClient, limit = 50): Promise<DownloadReport> {
  await ensureMemberTables(db);
  const stats = await db
    .prepare(
      `SELECT slug,
              count(*) AS total,
              count(DISTINCT member_id) AS unique_members,
              count(*) FILTER (WHERE member_id IS NULL) AS anonymous,
              count(*) FILTER (WHERE downloaded_at >= to_char((now() at time zone 'utc') - interval '7 days', 'YYYY-MM-DD HH24:MI:SS')) AS last_7d,
              max(downloaded_at) AS last_at
       FROM member_downloads GROUP BY slug`,
    )
    .all();
  const bySlug = new Map(((stats.results ?? []) as Array<Record<string, unknown>>).map(row => [String(row.slug), row]));
  const slugs = [...new Set([...MEMBER_DOWNLOADS.map(item => item.slug), ...bySlug.keys()])];
  const files = slugs.map(slug => {
    const row = bySlug.get(slug);
    return {
      slug,
      title: titleFor(slug),
      total: Number(row?.total ?? 0),
      uniqueMembers: Number(row?.unique_members ?? 0),
      anonymous: Number(row?.anonymous ?? 0),
      last7Days: Number(row?.last_7d ?? 0),
      lastDownloadedAt: text(row?.last_at),
    };
  });

  const recentRows = await db
    .prepare(
      `SELECT d.slug, d.downloaded_at, m.id AS member_id, m.name, m.email, m.affiliation, m.occupation, m.city, m.province
       FROM member_downloads d LEFT JOIN members m ON m.id = d.member_id
       ORDER BY d.downloaded_at DESC LIMIT ?`,
    )
    .bind(Math.min(Math.max(limit, 1), 200))
    .all();
  const recent = ((recentRows.results ?? []) as Array<Record<string, unknown>>).map(row => ({
    slug: String(row.slug),
    title: titleFor(String(row.slug)),
    downloadedAt: String(row.downloaded_at),
    memberId: text(row.member_id),
    name: String(row.name ?? ""),
    email: String(row.email ?? ""),
    affiliation: text(row.affiliation),
    position: text(row.occupation),
    city: text(row.city),
    province: text(row.province),
  }));

  const now = (await db
    .prepare("SELECT to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS') AS now_utc")
    .first()) as Record<string, unknown> | null;
  return { files, recent, generatedAt: String(now?.now_utc ?? "") };
}
