import { NextResponse, type NextRequest } from "next/server";
import { deleteMemberSession, MEMBER_SESSION_COOKIE, readCookieValue } from "@/lib/member-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = readCookieValue(request.headers.get("cookie"), MEMBER_SESSION_COOKIE);
  await deleteMemberSession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(MEMBER_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}