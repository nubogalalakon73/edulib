import { NextResponse, type NextRequest } from "next/server";
import { authenticateMember, createMemberSession, MEMBER_SESSION_COOKIE, MEMBER_SESSION_MAX_AGE_SECONDS } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }
  let result;
  try {
    result = await authenticateMember(email, password);
  } catch (error) {
    console.error("EDULIB member login failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "login_failed" }, { status: 500 });
  }
  if (!result.ok) {
    const status =
      result.error === "database_unavailable" ? 503 : result.error === "account_suspended" ? 403 : 401;
    return NextResponse.json({ ok: false, error: result.error }, { status });
  }
  let token: string | null = null;
  try {
    token = await createMemberSession(result.member.id);
  } catch (error) {
    console.error("EDULIB member session create failed", error instanceof Error ? error.name : "unknown");
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "session_failed" }, { status: 500 });
  }
  const response = NextResponse.json({ ok: true, member: result.member });
  response.cookies.set(MEMBER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MEMBER_SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
