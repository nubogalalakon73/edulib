import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { parseSintaWorkbook, type SintaParseResult } from "@/lib/sinta-accreditation";

export const ADMIN_SESSION_COOKIE = "edulib_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export type AdminAuthResult =
  | { ok: true; via: "bearer" | "session" | "local" }
  | { ok: false; status: number; error: string };

export const SINTA_PREVIEW_TOKEN_TTL_SECONDS = 30 * 60;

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
    return { ok: true, via: "local" };
  }
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Bearer ") && verifyAdminToken(header.slice(7).trim())) {
    return { ok: true, via: "bearer" };
  }
  const session = readCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  if (verifyAdminSessionValue(session)) {
    return { ok: true, via: "session" };
  }
  return { ok: false, status: 401, error: "unauthorized" };
}

function previewSigningSecret(): string | null {
  const token = process.env.EDULIB_ADMIN_TOKEN?.trim();
  if (token) return token;
  if (process.env.NODE_ENV !== "production") return "edulib-local-preview-signing";
  return null;
}

/** A preview token binds the confirmed import to the exact file that was reviewed. */
export function createSintaPreviewToken(input: { sha256: string; filename: string }, now = Date.now()): string | null {
  const secret = previewSigningSecret();
  if (!secret) return null;
  const expiresAt = Math.floor(now / 1000) + SINTA_PREVIEW_TOKEN_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sha256: input.sha256, filename: input.filename, exp: expiresAt })).toString("base64url");
  const signature = createHmac("sha256", secret).update(`sinta-preview:${payload}`).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySintaPreviewToken(
  value: string | null | undefined,
  expected: { sha256: string; filename: string },
  now = Date.now(),
): boolean {
  const secret = previewSigningSecret();
  if (!secret || !value) return false;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return false;
  const expectedSignature = createHmac("sha256", secret).update(`sinta-preview:${payload}`).digest("base64url");
  if (!safeEqual(signature, expectedSignature)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sha256?: unknown;
      filename?: unknown;
      exp?: unknown;
    };
    if (typeof decoded.exp !== "number" || decoded.exp * 1000 <= now) return false;
    return decoded.sha256 === expected.sha256 && decoded.filename === expected.filename;
  } catch {
    return false;
  }
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type UploadParseResult =
  | {
      ok: true;
      filename: string;
      bytes: number;
      sha256: string;
      parsed: SintaParseResult;
      previewToken: string | null;
      confirm: string | null;
    }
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
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const parsed = parseSintaWorkbook(buffer, filename);
    if (parsed.rows.length === 0) {
      return {
        ok: false,
        status: 422,
        error: "no_valid_rows",
      };
    }
    const previewToken = form.get("previewToken");
    const confirm = form.get("confirm");
    return {
      ok: true,
      filename,
      bytes: file.size,
      sha256,
      parsed,
      previewToken: typeof previewToken === "string" ? previewToken : null,
      confirm: typeof confirm === "string" ? confirm : null,
    };
  } catch (error) {
    return {
      ok: false,
      status: 422,
      error: error instanceof Error ? error.message : "parse_failed",
    };
  }
}
