import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/downloads";
import { decodeGoogleState, fetchGoogleProfile, googleConfigured, GOOGLE_STATE_COOKIE } from "@/lib/google-oauth";
import {
  createMemberSession,
  findOrCreateGoogleMember,
  MEMBER_SESSION_COOKIE,
  MEMBER_SESSION_MAX_AGE_SECONDS,
  readCookieValue,
} from "@/lib/member-auth";

export const dynamic = "force-dynamic";

function sameState(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Relative Location: behind the host's proxy request.url can carry an internal host. */
function back(location: string, clearState = true): Response {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  if (clearState) headers.append("Set-Cookie", `${GOOGLE_STATE_COOKIE}=; Path=/api/member/google; Max-Age=0; HttpOnly; SameSite=Lax`);
  return new Response(null, { status: 303, headers });
}

export async function GET(request: Request): Promise<Response> {
  if (!googleConfigured()) return back("/member/login?error=google_unavailable");
  const params = new URL(request.url).searchParams;
  const saved = decodeGoogleState(readCookieValue(request.headers.get("cookie"), GOOGLE_STATE_COOKIE));
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!saved || !state || !sameState(state, saved.state)) return back("/member/login?error=google_state");
  const next = safeNextPath(saved.next);
  const retry = `?error=google_failed&next=${encodeURIComponent(next)}`;
  if (params.get("error") || !code) return back(`/member/login${retry.replace("google_failed", "google_cancelled")}`);

  let profile;
  try {
    profile = await fetchGoogleProfile(code);
  } catch (error) {
    console.error("EDULIB Google sign-in failed", error instanceof Error ? error.name : "unknown");
    profile = null;
  }
  if (!profile) return back(`/member/login${retry}`);

  const result = await findOrCreateGoogleMember(profile.email, profile.name).catch(() => ({ ok: false as const, error: "signup_failed" }));
  if (!result.ok) {
    const reason = result.error === "account_suspended" ? "account_suspended" : "google_failed";
    return back(`/member/login?error=${reason}&next=${encodeURIComponent(next)}`);
  }
  const token = await createMemberSession(result.member.id).catch(() => null);
  if (!token) return back(`/member/login${retry}`);

  // A download is a server route: land on a page that starts it, so the browser does not stay on Google's page.
  const landing = next.startsWith("/api/") ? `/member/lanjut?next=${encodeURIComponent(next)}` : next;
  const response = new NextResponse(null, { status: 303, headers: { Location: landing, "Cache-Control": "no-store" } });
  response.cookies.set(MEMBER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MEMBER_SESSION_MAX_AGE_SECONDS,
  });
  response.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/api/member/google", maxAge: 0 });
  return response;
}
