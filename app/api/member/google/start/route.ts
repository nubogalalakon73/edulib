import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/downloads";
import { encodeGoogleState, googleAuthUrl, googleConfigured, GOOGLE_STATE_COOKIE, GOOGLE_STATE_MAX_AGE_SECONDS } from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

/** Starts "Daftar/Masuk dengan Google". */
export async function GET(request: Request): Promise<Response> {
  const next = safeNextPath(new URL(request.url).searchParams.get("next"));
  if (!googleConfigured()) {
    return new Response(null, { status: 303, headers: { Location: "/member/login?error=google_unavailable", "Cache-Control": "no-store" } });
  }
  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(googleAuthUrl(state), 303);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(GOOGLE_STATE_COOKIE, encodeGoogleState(state, next), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/member/google",
    maxAge: GOOGLE_STATE_MAX_AGE_SECONDS,
  });
  return response;
}
