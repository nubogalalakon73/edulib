import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getDb, type DbClient } from "@/lib/db";
import { ensureMemberTables } from "@/lib/member-schema";

export const MEMBER_SESSION_COOKIE = "edulib_member_session";
export const MEMBER_SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export interface Member {
  id: string;
  email: string;
  name: string;
  affiliation: string | null;
  interests: string[];
  bio: string | null;
  orcid: string | null;
  publicProfile: boolean;
  status: "active" | "suspended";
  createdAt: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = parts[1];
  const derived = parts[2];
  let computed: Buffer;
  try {
    computed = scryptSync(password, salt, 64);
  } catch {
    return false;
  }
  const storedBuf = Buffer.from(derived, "hex");
  if (storedBuf.length !== computed.length) return false;
  return timingSafeEqual(storedBuf, computed);
}

async function ensureMemberColumns(db: DbClient): Promise<void> {
  await ensureMemberTables(db);
}

export async function createMemberAccount(
  email: string,
  password: string,
  name: string,
): Promise<{ ok: true; member: Member } | { ok: false; error: string }> {
  const db = await getDb();
  if (!db) return { ok: false, error: "database_unavailable" };
  await ensureMemberColumns(db);
  const normalized = normalizeEmail(email);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { ok: false, error: "invalid_email" };
  }
  if (password.length < 8) return { ok: false, error: "weak_password" };
  const existing = await db
    .prepare("SELECT id FROM members WHERE email = ?")
    .bind(normalized)
    .first();
  if (existing) return { ok: false, error: "email_taken" };
  const id = randomBytes(16).toString("hex");
  const hash = hashPassword(password);
  await db
    .prepare(
      "INSERT INTO members (id, email, password_hash, name) VALUES (?, ?, ?, ?)",
    )
    .bind(id, normalized, hash, name.trim() || normalized.split("@")[0])
    .run();
  const row = (await db
    .prepare(
      "SELECT id, email, name, affiliation, interests, bio, orcid, public_profile, status, created_at FROM members WHERE id = ?",
    )
    .bind(id)
    .first()) as Record<string, unknown> | null;
  if (!row) return { ok: false, error: "create_failed" };
  return { ok: true, member: rowToMember(row) };
}

export async function authenticateMember(
  email: string,
  password: string,
): Promise<{ ok: true; member: Member } | { ok: false; error: string }> {
  const db = await getDb();
  if (!db) return { ok: false, error: "database_unavailable" };
  await ensureMemberColumns(db);
  const normalized = normalizeEmail(email);
  const row = (await db
    .prepare(
      "SELECT id, email, password_hash, name, affiliation, interests, bio, orcid, public_profile, status, created_at FROM members WHERE email = ?",
    )
    .bind(normalized)
    .first()) as Record<string, unknown> | null;
  if (!row) return { ok: false, error: "invalid_credentials" };
  if (!verifyPassword(password, String(row.password_hash))) {
    return { ok: false, error: "invalid_credentials" };
  }
  if (String(row.status ?? "active") === "suspended") {
    return { ok: false, error: "account_suspended" };
  }
  return { ok: true, member: rowToMember(row) };
}

/**
 * Sign-in with Google: an account is matched on the Google-verified email, or
 * created with an unusable random password (the member can set one later via
 * "Lupa password").
 */
export async function findOrCreateGoogleMember(
  email: string,
  name: string,
): Promise<{ ok: true; member: Member; created: boolean } | { ok: false; error: string }> {
  const db = await getDb();
  if (!db) return { ok: false, error: "database_unavailable" };
  await ensureMemberColumns(db);
  const normalized = normalizeEmail(email);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return { ok: false, error: "invalid_email" };
  const row = (await db
    .prepare(
      "SELECT id, email, name, affiliation, interests, bio, orcid, public_profile, status, created_at FROM members WHERE email = ?",
    )
    .bind(normalized)
    .first()) as Record<string, unknown> | null;
  if (row) {
    if (String(row.status ?? "active") === "suspended") return { ok: false, error: "account_suspended" };
    return { ok: true, member: rowToMember(row), created: false };
  }
  const created = await createMemberAccount(normalized, randomBytes(32).toString("hex"), name.trim().slice(0, 100));
  if (!created.ok) return created;
  return { ok: true, member: created.member, created: true };
}

function rowToMember(row: Record<string, unknown>): Member {
  let interests: string[] = [];
  try {
    interests = JSON.parse(String(row.interests ?? "[]"));
  } catch {
    interests = [];
  }
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name ?? ""),
    affiliation: row.affiliation ? String(row.affiliation) : null,
    interests,
    bio: row.bio ? String(row.bio) : null,
    orcid: row.orcid ? String(row.orcid) : null,
    publicProfile: Number(row.public_profile ?? 0) === 1,
    status: String(row.status ?? "active") === "suspended" ? "suspended" : "active",
    createdAt: String(row.created_at ?? ""),
  };
}

export async function createMemberSession(memberId: string): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  await ensureMemberTables(db);
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + MEMBER_SESSION_MAX_AGE_SECONDS * 1000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  await db
    .prepare("INSERT INTO member_sessions (token, member_id, expires_at) VALUES (?, ?, ?)")
    .bind(token, memberId, expiresAt)
    .run();
  return token;
}

export async function verifyMemberSession(
  token: string | null | undefined,
): Promise<Member | null> {
  if (!token) return null;
  const db = await getDb();
  if (!db) return null;
  await ensureMemberColumns(db);
  const row = (await db
    .prepare(
      "SELECT m.id, m.email, m.name, m.affiliation, m.interests, m.bio, m.orcid, m.public_profile, m.status, m.created_at, s.expires_at FROM members m JOIN member_sessions s ON s.member_id = m.id WHERE s.token = ?",
    )
    .bind(token)
    .first()) as Record<string, unknown> | null;
  if (!row) return null;
  const expires = new Date(String(row.expires_at).replace(" ", "T") + "Z").getTime();
  if (!Number.isFinite(expires) || expires <= Date.now() || String(row.status ?? "active") === "suspended") {
    await db.prepare("DELETE FROM member_sessions WHERE token = ?").bind(token).run();
    return null;
  }
  return rowToMember(row);
}

export async function deleteMemberSession(token: string | null | undefined): Promise<void> {
  if (!token) return;
  const db = await getDb();
  if (!db) return;
  await db.prepare("DELETE FROM member_sessions WHERE token = ?").bind(token).run();
}

export function readCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export async function getMemberFromRequest(request: Request): Promise<Member | null> {
  const token = readCookieValue(request.headers.get("cookie"), MEMBER_SESSION_COOKIE);
  return verifyMemberSession(token);
}