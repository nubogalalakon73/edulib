import { NextResponse, type NextRequest } from "next/server";
import { resetPassword } from "@/lib/password-reset";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Sets a new password from a one-time reset token and signs out all sessions. */
export async function POST(request: NextRequest) {
  let body: { token?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  try {
    const result = await resetPassword(String(body.token ?? ""), String(body.password ?? ""));
    if (result.ok) return NextResponse.json({ ok: true });
    const status = result.error === "database_unavailable" ? 503 : 400;
    return NextResponse.json({ ok: false, error: result.error }, { status });
  } catch (error) {
    console.error("EDULIB password reset failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "reset_failed" }, { status: 500 });
  }
}
