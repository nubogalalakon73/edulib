import { createHash, randomBytes } from "node:crypto";
import { getDb, type DbClient } from "@/lib/db";
import { escapeHtml, isEmailConfigured, sendEmail, type SendEmailResult } from "@/lib/email";
import { hashPassword } from "@/lib/member-auth";
import { SITE_URL } from "@/lib/seo";

/** A reset link is valid for one hour and can be used once. */
export const RESET_TOKEN_TTL_MINUTES = 60;
/** At most one new reset email per account in this window. */
export const RESET_REQUEST_COOLDOWN_MINUTES = 2;
export const MIN_PASSWORD_LENGTH = 8;

const RESET_TABLE_SQL = `
create table if not exists member_password_resets (
  token_hash text primary key,
  member_id text not null references members (id) on delete cascade,
  expires_at text not null,
  used_at text,
  created_at text not null default (to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS'))
);
create index if not exists member_password_resets_member_idx on member_password_resets (member_id);
`;

let tableReady: Promise<void> | null = null;

/** Additive, idempotent: creates the reset-token table on first use. */
async function ensureResetTable(db: DbClient): Promise<void> {
  tableReady ??= db.exec(RESET_TABLE_SQL).then(() => undefined, (error) => {
    tableReady = null;
    throw error;
  });
  return tableReady;
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createResetToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashResetToken(token) };
}

/** Same text timestamp format the members/session tables use (UTC). */
export function toDbTimestamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

export function fromDbTimestamp(value: unknown): number {
  return new Date(String(value).replace(" ", "T") + "Z").getTime();
}

export function isPlausibleToken(token: string): boolean {
  return /^[a-f0-9]{64}$/.test(token);
}

export function resetUrl(token: string, siteUrl = process.env.EDULIB_PUBLIC_URL?.trim() || SITE_URL): string {
  const url = new URL("/member/reset-password", `${siteUrl.replace(/\/+$/, "")}/`);
  url.searchParams.set("token", token);
  return url.toString();
}

export function buildResetEmail(name: string, link: string): { subject: string; text: string; html: string } {
  const greeting = name.trim() ? `Halo ${name.trim()},` : "Halo,";
  const subject = "Atur ulang password EDULIB Anda";
  const text = [
    greeting,
    "",
    "Kami menerima permintaan untuk mengatur ulang password akun EDULIB Anda.",
    `Buka tautan ini dalam ${RESET_TOKEN_TTL_MINUTES} menit untuk membuat password baru:`,
    link,
    "",
    "Tautan hanya bisa dipakai sekali. Jika Anda tidak meminta ini, abaikan email ini; password Anda tidak berubah.",
    "",
    "EDULIB",
  ].join("\n");
  const safeLink = escapeHtml(link);
  const html = `<!doctype html><html lang="id"><body style="margin:0;padding:24px;background:#f6f6f4;font-family:Arial,Helvetica,sans-serif;color:#1d1d1b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6e4df;border-radius:8px;padding:28px">
<p style="margin:0 0 16px;font-size:15px">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6">Kami menerima permintaan untuk mengatur ulang password akun EDULIB Anda. Tautan berikut berlaku ${RESET_TOKEN_TTL_MINUTES} menit dan hanya bisa dipakai sekali.</p>
<p style="margin:24px 0"><a href="${safeLink}" style="display:inline-block;background:#e8731a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:bold;font-size:15px">Buat password baru</a></p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#6b6b66">Jika tombol tidak bisa dibuka, salin tautan ini ke browser:<br><span style="word-break:break-all">${safeLink}</span></p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#6b6b66">Jika Anda tidak meminta ini, abaikan email ini. Password Anda tidak berubah.</p>
</div></body></html>`;
  return { subject, text, html };
}

export type RequestResetResult =
  | { ok: true }
  | { ok: false; error: "database_unavailable" | "invalid_email" | "email_not_configured" };

/**
 * Always answers ok for a well-formed email so the response never reveals
 * whether an account exists. Sends at most one email per cooldown window.
 */
export async function requestPasswordReset(
  rawEmail: string,
  deps: { db?: DbClient | null; send?: (message: Parameters<typeof sendEmail>[0]) => Promise<SendEmailResult>; now?: () => Date } = {},
): Promise<RequestResetResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "invalid_email" };
  const db = deps.db === undefined ? await getDb() : deps.db;
  if (!db) return { ok: false, error: "database_unavailable" };
  // Say so up front when sending is not set up; this reveals nothing about accounts.
  if (!deps.send && !isEmailConfigured()) return { ok: false, error: "email_not_configured" };
  const send = deps.send ?? sendEmail;
  const now = deps.now?.() ?? new Date();

  await ensureResetTable(db);
  const member = (await db
    .prepare("SELECT id, name FROM members WHERE email = ?")
    .bind(email)
    .first()) as { id: string; name: string | null } | null;
  if (!member) return { ok: true };

  const recent = (await db
    .prepare(
      "SELECT created_at FROM member_password_resets WHERE member_id = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1",
    )
    .bind(member.id)
    .first()) as { created_at: string } | null;
  if (recent) {
    const age = now.getTime() - fromDbTimestamp(recent.created_at);
    if (Number.isFinite(age) && age >= 0 && age < RESET_REQUEST_COOLDOWN_MINUTES * 60_000) return { ok: true };
  }

  const { token, tokenHash } = createResetToken();
  const expiresAt = toDbTimestamp(new Date(now.getTime() + RESET_TOKEN_TTL_MINUTES * 60_000));
  // Older unused links stop working once a new one is issued.
  await db.prepare("DELETE FROM member_password_resets WHERE member_id = ? AND used_at IS NULL").bind(member.id).run();
  await db
    .prepare("INSERT INTO member_password_resets (token_hash, member_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(tokenHash, member.id, expiresAt, toDbTimestamp(now))
    .run();

  const message = buildResetEmail(String(member.name ?? ""), resetUrl(token));
  const result = await send({ to: email, ...message, idempotencyKey: `edulib-reset-${tokenHash.slice(0, 32)}` });
  if (!result.ok) {
    await db.prepare("DELETE FROM member_password_resets WHERE token_hash = ?").bind(tokenHash).run();
    if (result.error === "email_not_configured") return { ok: false, error: "email_not_configured" };
    console.error("EDULIB password reset email failed");
  }
  return { ok: true };
}

export type ResetPasswordResult =
  | { ok: true }
  | { ok: false; error: "database_unavailable" | "invalid_token" | "weak_password" };

/** Consumes a reset token once, sets the new password and signs out every session. */
export async function resetPassword(
  token: string,
  newPassword: string,
  deps: { db?: DbClient | null; now?: Date } = {},
): Promise<ResetPasswordResult> {
  const now = deps.now ?? new Date();
  if (newPassword.length < MIN_PASSWORD_LENGTH) return { ok: false, error: "weak_password" };
  if (!isPlausibleToken(token)) return { ok: false, error: "invalid_token" };
  const db = deps.db === undefined ? await getDb() : deps.db;
  if (!db) return { ok: false, error: "database_unavailable" };
  await ensureResetTable(db);

  const tokenHash = hashResetToken(token);
  // Mark used first; the IS NULL guard makes a second, concurrent use fail.
  const claimed = (await db
    .prepare(
      "UPDATE member_password_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL RETURNING member_id, expires_at",
    )
    .bind(toDbTimestamp(now), tokenHash)
    .first()) as { member_id: string; expires_at: string } | null;
  if (!claimed) return { ok: false, error: "invalid_token" };
  const expires = fromDbTimestamp(claimed.expires_at);
  if (!Number.isFinite(expires) || expires <= now.getTime()) return { ok: false, error: "invalid_token" };

  await db.batch([
    db.prepare("UPDATE members SET password_hash = ?, updated_at = ? WHERE id = ?").bind(hashPassword(newPassword), toDbTimestamp(now), claimed.member_id),
    db.prepare("DELETE FROM member_sessions WHERE member_id = ?").bind(claimed.member_id),
    db.prepare("DELETE FROM member_password_resets WHERE member_id = ? AND token_hash <> ?").bind(claimed.member_id, tokenHash),
  ]);
  return { ok: true };
}
