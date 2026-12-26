import type { DbClient } from "@/lib/db";
import { ensureMemberTables } from "@/lib/member-schema";

export type MemberStatus = "active" | "suspended";

export type MemberPeriod = "all" | "7d" | "30d" | "90d" | "365d";

const PERIOD_DAYS: Record<Exclude<MemberPeriod, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "365d": 365,
};

function periodThresholdSql(period: MemberPeriod): string | null {
  if (period === "all") return null;
  const days = PERIOD_DAYS[period];
  return `to_char((now() at time zone 'utc') - interval '${days} days', 'YYYY-MM-DD HH24:MI:SS')`;
}

export interface MemberSummary {
  total: number;
  active: number;
  suspended: number;
  newLast7Days: number;
  newLast30Days: number;
  newLast90Days: number;
  newLast365Days: number;
  lastRegisteredAt: string | null;
  generatedAt: string;
}

export interface MemberListRow {
  id: string;
  email: string;
  name: string;
  affiliation: string | null;
  position: string | null;
  city: string | null;
  province: string | null;
  orcid: string | null;
  publicProfile: boolean;
  status: MemberStatus;
  suspendedAt: string | null;
  suspendedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberListResult {
  rows: MemberListRow[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface MemberDetail extends MemberListRow {
  interests: string[];
  bio: string | null;
  savedWorksCount: number;
  collectionsCount: number;
  searchHistoryCount: number;
  activeSessionsCount: number;
}

function toInt(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

function toStatus(value: unknown): MemberStatus {
  return value === "suspended" ? "suspended" : "active";
}

function rowToMember(row: Record<string, unknown>): MemberListRow {
  return {
    id: String(row.id),
    email: String(row.email ?? ""),
    name: String(row.name ?? ""),
    affiliation: row.affiliation ? String(row.affiliation) : null,
    position: row.occupation ? String(row.occupation) : null,
    city: row.city ? String(row.city) : null,
    province: row.province ? String(row.province) : null,
    orcid: row.orcid ? String(row.orcid) : null,
    publicProfile: toInt(row.public_profile) === 1,
    status: toStatus(row.status),
    suspendedAt: row.suspended_at ? String(row.suspended_at) : null,
    suspendedReason: row.suspended_reason ? String(row.suspended_reason) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export async function getMemberSummary(db: DbClient): Promise<MemberSummary> {
  await ensureMemberTables(db);
  const row = (await db
    .prepare(
      `SELECT
         count(*) AS total,
         count(*) FILTER (WHERE status = 'suspended') AS suspended,
         count(*) FILTER (WHERE status = 'active') AS active,
         count(*) FILTER (WHERE created_at >= to_char((now() at time zone 'utc') - interval '7 days', 'YYYY-MM-DD HH24:MI:SS')) AS new_7d,
         count(*) FILTER (WHERE created_at >= to_char((now() at time zone 'utc') - interval '30 days', 'YYYY-MM-DD HH24:MI:SS')) AS new_30d,
         count(*) FILTER (WHERE created_at >= to_char((now() at time zone 'utc') - interval '90 days', 'YYYY-MM-DD HH24:MI:SS')) AS new_90d,
         count(*) FILTER (WHERE created_at >= to_char((now() at time zone 'utc') - interval '365 days', 'YYYY-MM-DD HH24:MI:SS')) AS new_365d,
         max(created_at) AS last_registered_at
       FROM members`,
    )
    .first()) as Record<string, unknown> | null;
  const generated = (await db
    .prepare("SELECT to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS') AS now_utc")
    .first()) as Record<string, unknown> | null;
  return {
    total: toInt(row?.total),
    active: toInt(row?.active),
    suspended: toInt(row?.suspended),
    newLast7Days: toInt(row?.new_7d),
    newLast30Days: toInt(row?.new_30d),
    newLast90Days: toInt(row?.new_90d),
    newLast365Days: toInt(row?.new_365d),
    lastRegisteredAt: row?.last_registered_at ? String(row.last_registered_at) : null,
    generatedAt: String(generated?.now_utc ?? new Date().toISOString().slice(0, 19).replace("T", " ")),
  };
}

interface MemberFilterInput {
  q?: string;
  status?: "all" | MemberStatus;
  period?: MemberPeriod;
}

function buildMemberFilter(input: MemberFilterInput): {
  where: string;
  bindings: unknown[];
  q: string;
  status: "all" | MemberStatus;
  period: MemberPeriod;
} {
  const q = (input.q ?? "").trim().slice(0, 120);
  const status = input.status === "active" || input.status === "suspended" ? input.status : "all";
  const period: MemberPeriod = input.period && input.period in PERIOD_DAYS ? input.period : "all";
  const clauses: string[] = [];
  const bindings: unknown[] = [];
  if (q) {
    clauses.push(
      "(position(lower(?) in lower(email)) > 0 or position(lower(?) in lower(name)) > 0 or position(lower(?) in lower(coalesce(affiliation, ''))) > 0)",
    );
    bindings.push(q, q, q);
  }
  if (status !== "all") {
    clauses.push("status = ?");
    bindings.push(status);
  }
  const threshold = periodThresholdSql(period);
  if (threshold) {
    clauses.push("created_at >= ?");
    bindings.push(threshold);
  }
  return {
    where: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    bindings,
    q,
    status,
    period,
  };
}

export async function listMembers(
  db: DbClient,
  input: MemberFilterInput & { page?: number; pageSize?: number },
): Promise<MemberListResult> {
  await ensureMemberTables(db);
  const filter = buildMemberFilter(input);
  const page = Math.max(1, Math.trunc(input.page ?? 1) || 1);
  const pageSize = Math.min(Math.max(Math.trunc(input.pageSize ?? 20) || 20, 1), 50);

  const totalRow = (await db
    .prepare(`SELECT count(*) AS total FROM members ${filter.where}`)
    .bind(...filter.bindings)
    .first()) as Record<string, unknown> | null;
  const total = toInt(totalRow?.total);

  const offset = (page - 1) * pageSize;
  const result = await db
    .prepare(
      `SELECT id, email, name, affiliation, occupation, city, province, orcid, public_profile, status, suspended_at, suspended_reason, created_at, updated_at
       FROM members ${filter.where}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...filter.bindings, pageSize, offset)
    .all();
  const rows = ((result.results ?? []) as Array<Record<string, unknown>>).map(rowToMember);
  return { rows, total, page, pageSize, hasMore: offset + rows.length < total };
}

export interface MemberExportResult {
  rows: MemberListRow[];
  total: number;
  generatedAt: string;
  filters: { q: string; status: "all" | MemberStatus; period: MemberPeriod };
}

/** Every member that matches the current filters, without pagination, for admin export. */
export async function listMembersForExport(db: DbClient, input: MemberFilterInput): Promise<MemberExportResult> {
  await ensureMemberTables(db);
  const filter = buildMemberFilter(input);
  const result = await db
    .prepare(
      `SELECT id, email, name, affiliation, occupation, city, province, orcid, public_profile, status, suspended_at, suspended_reason, created_at, updated_at
       FROM members ${filter.where}
       ORDER BY created_at DESC, id DESC`,
    )
    .bind(...filter.bindings)
    .all();
  const rows = ((result.results ?? []) as Array<Record<string, unknown>>).map(rowToMember);
  const generated = (await db
    .prepare("SELECT to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS') AS now_utc")
    .first()) as Record<string, unknown> | null;
  return {
    rows,
    total: rows.length,
    generatedAt: String(generated?.now_utc ?? new Date().toISOString().slice(0, 19).replace("T", " ")),
    filters: { q: filter.q, status: filter.status, period: filter.period },
  };
}

export async function getMemberDetail(db: DbClient, id: string): Promise<MemberDetail | null> {
  await ensureMemberTables(db);
  const row = (await db
    .prepare(
      `SELECT id, email, name, affiliation, occupation, city, province, interests, bio, orcid, public_profile, status, suspended_at, suspended_reason, created_at, updated_at
       FROM members WHERE id = ?`,
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  if (!row) return null;
  let interests: string[] = [];
  try {
    const parsed = JSON.parse(String(row.interests ?? "[]"));
    if (Array.isArray(parsed)) interests = parsed.filter((item): item is string => typeof item === "string").slice(0, 30);
  } catch {
    interests = [];
  }
  const counts = (await db
    .prepare(
      `SELECT
         (SELECT count(*) FROM member_saved_works WHERE member_id = ?) AS saved_works,
         (SELECT count(*) FROM member_collections WHERE member_id = ?) AS collections,
         (SELECT count(*) FROM member_search_history WHERE member_id = ?) AS search_history,
         (SELECT count(*) FROM member_sessions WHERE member_id = ? AND expires_at > to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')) AS active_sessions`,
    )
    .bind(id, id, id, id)
    .first()) as Record<string, unknown> | null;
  return {
    ...rowToMember(row),
    interests,
    bio: row.bio ? String(row.bio) : null,
    savedWorksCount: toInt(counts?.saved_works),
    collectionsCount: toInt(counts?.collections),
    searchHistoryCount: toInt(counts?.search_history),
    activeSessionsCount: toInt(counts?.active_sessions),
  };
}

/**
 * Suspend or reactivate a member account. Suspending also revokes every
 * active session so the account cannot keep using the member APIs.
 */
export async function setMemberStatus(
  db: DbClient,
  id: string,
  action: "suspend" | "reactivate",
  reason?: string,
): Promise<{ ok: true; member: MemberDetail } | { ok: false; error: string }> {
  await ensureMemberTables(db);
  const existing = (await db.prepare("SELECT id FROM members WHERE id = ?").bind(id).first()) as
    | Record<string, unknown>
    | null;
  if (!existing) return { ok: false, error: "member_not_found" };
  if (action === "suspend") {
    const cleanReason = (reason ?? "").trim().slice(0, 300);
    await db
      .prepare(
        `UPDATE members
         SET status = 'suspended',
             suspended_at = to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS'),
             suspended_reason = ?,
             updated_at = to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')
         WHERE id = ?`,
      )
      .bind(cleanReason || null, id)
      .run();
    await db.prepare("DELETE FROM member_sessions WHERE member_id = ?").bind(id).run();
  } else {
    await db
      .prepare(
        `UPDATE members
         SET status = 'active',
             suspended_at = null,
             suspended_reason = null,
             updated_at = to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')
         WHERE id = ?`,
      )
      .bind(id)
      .run();
  }
  const member = await getMemberDetail(db, id);
  if (!member) return { ok: false, error: "member_not_found" };
  return { ok: true, member };
}
