import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const COOKIE_ACCESS = "edulib_access";
const COOKIE_REFRESH = "edulib_refresh";

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase Auth is not configured.");
  return { url, key };
}

function setSession(response: NextResponse, session: { access_token: string; refresh_token?: string; expires_in?: number }) {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set(COOKIE_ACCESS, session.access_token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: Math.max(60, session.expires_in ?? 3600),
  });
  if (session.refresh_token) response.cookies.set(COOKIE_REFRESH, session.refresh_token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}

function clearSession(response: NextResponse) {
  response.cookies.set(COOKIE_ACCESS, "", { httpOnly: true, path: "/", maxAge: 0 });
  response.cookies.set(COOKIE_REFRESH, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function POST(request: NextRequest) {
  try {
    const { url, key } = config();
    const body = await request.json() as { action?: string; email?: string; password?: string };
    if (body.action === "signout") {
      const token = request.cookies.get(COOKIE_ACCESS)?.value;
      if (token) await fetch(`${url}/auth/v1/logout`, {
        method: "POST", headers: { apikey: key, Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
      const response = NextResponse.json({ ok: true });
      clearSession(response);
      return response;
    }
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email || password.length < 8) {
      return NextResponse.json({ ok: false, error: "Email valid dan password minimal 8 karakter diperlukan." }, { status: 400 });
    }
    const signup = body.action === "signup";
    const endpoint = signup ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password";
    const upstream = await fetch(`${url}${endpoint}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    const payload = await upstream.json().catch(() => ({})) as Record<string, unknown>;
    if (!upstream.ok) {
      const message = typeof payload.msg === "string" ? payload.msg : typeof payload.message === "string" ? payload.message : "Autentikasi gagal.";
      return NextResponse.json({ ok: false, error: message }, { status: upstream.status });
    }
    const response = NextResponse.json({
      ok: true,
      needsEmailConfirmation: signup && !payload.access_token,
      message: signup && !payload.access_token ? "Periksa email untuk mengonfirmasi akun." : "Berhasil masuk.",
    });
    if (typeof payload.access_token === "string") {
      setSession(response, payload as { access_token: string; refresh_token?: string; expires_in?: number });
    }
    return response;
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Auth service unavailable." }, { status: 500 });
  }
}
