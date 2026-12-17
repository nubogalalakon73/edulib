import { createHmac, timingSafeEqual } from "node:crypto";
import { parseSintaWorkbook, type SintaParseResult } from "@/lib/sinta-accreditation";

export const ADMIN_SESSION_COOKIE = "edulib_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export type AdminAuthResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function isAdminTokenConfigured(): boolean {
  return Boolean(process.env.EDULIB_ADMIN_TOKEN?.trim());
}

export function verifyAdminToken(candidate: string): boolean {
  const token = process.env.EDULIB_ADMIN_TOKEN?.trim();
  if (!token || !candidate) return false;
  return safeEqual(candidate, token);
}

function signSession(expiresAt: number, token: string): string {
  return createHmac("sha256", token).update(`edulib-admin-session:${expiresAt}`).digest("hex");
}

export function createAdminSessionValue(now = Date.now()): string | null {
  const token = process.env.EDULIB_ADMIN_TOKEN?.trim();
  if (!token) return null;
  const expiresAt = Math.floor(now / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS;
  return `${expiresAt}.${signSession(expiresAt, token)}`;
}

export function verifyAdminSessionValue(value: string | null | undefined, now = Date.now()): boolean {
  const token = process.env.EDULIB_ADMIN_TOKEN?.trim();
  if (!token || !value) return false;
  const [expiresRaw, signature] = value.split(".");
  const expiresAt = Number.parseInt(expiresRaw ?? "", 10);
  if (!Number.isFinite(expiresAt) || !signature || expiresAt * 1000 <= now) return false;
  return safeEqual(signature, signSession(expiresAt, token));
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

/**
 * Operator endpoints accept a Bearer EDULIB_ADMIN_TOKEN header (scripts) or a
 * valid admin session cookie (browser sign-in). In production a missing token
 * disables admin endpoints; local development without the token stays open.
 */
export function checkAdminAuth(request: Request): AdminAuthResult {
  const token = process.env.EDULIB_ADMIN_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, status: 503, error: "admin_disabled" };
    }
    return { ok: true };
  }
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Bearer ") && verifyAdminToken(header.slice(7).trim())) {
    return { ok: true };
  }
  const session = readCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  if (verifyAdminSessionValue(session)) {
    return { ok: true };
  }
  return { ok: false, status: 401, error: "unauthorized" };
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type UploadParseResult =
  | { ok: true; filename: string; bytes: number; parsed: SintaParseResult }
  | { ok: false; status: number; error: string };

export async function parseSintaUpload(request: Request): Promise<UploadParseResult> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { ok: false, status: 400, error: "invalid_form_data" };
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return { ok: false, status: 400, error: "file_required" };
  }
  const filename = file.name || "upload.xlsx";
  if (!/\.(xlsx|xls|csv)$/i.test(filename)) {
    return { ok: false, status: 400, error: "unsupported_file_type" };
  }
  if (file.size === 0) {
    return { ok: false, status: 400, error: "empty_file" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, error: "file_too_large" };
  }
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseSintaWorkbook(buffer, filename);
    if (parsed.rows.length === 0) {
      return {
        ok: false,
        status: 422,
        error: "no_valid_rows",
      };
    }
    return { ok: true, filename, bytes: file.size, parsed };
  } catch (error) {
    return {
      ok: false,
      status: 422,
      error: error instanceof Error ? error.message : "parse_failed",
    };
  }
}
