import { NextResponse, type NextRequest } from "next/server";
import { requestPasswordReset } from "@/lib/password-reset";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Starts a password reset. The answer never says whether the account exists. */
export async function POST(request: NextRequest) {
  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  try {
    const result = await requestPasswordReset(String(body.email ?? ""));
    if (result.ok) return NextResponse.json({ ok: true });
    const status = result.error === "invalid_email" ? 400 : 503;
    return NextResponse.json({ ok: false, error: result.error }, { status });
  } catch (error) {
    console.error("EDULIB password reset request failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ ok: false, error: "reset_request_failed" }, { status: 500 });
  }
}
