import { NextResponse, type NextRequest } from "next/server";
import { createMemberAccount, createMemberSession, MEMBER_SESSION_COOKIE, MEMBER_SESSION_MAX_AGE_SECONDS } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string; name?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  let result;
  try {
    result = await createMemberAccount(
      String(body.email ?? ""),
      String(body.password ?? ""),
      String(body.name ?? ""),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "signup_failed";
    const cause =
      error instanceof Error && (error as { cause?: unknown }).cause
        ? String((error as { cause?: unknown }).cause instanceof Error
            ? (error as { cause: Error }).cause.message
            : (error as { cause?: unknown }).cause)
        : "";
    return NextResponse.json(
      { ok: false, error: cause ? `${message} :: ${cause}` : message },
      { status: 500 },
    );
  }
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  const token = await createMemberSession(result.member.id);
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