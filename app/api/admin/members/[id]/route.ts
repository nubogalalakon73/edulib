import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { recordAdminAudit } from "@/lib/db/audit";
import { getMemberDetail, setMemberStatus } from "@/lib/db/members-admin";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

/** Member profile detail for the admin dashboard. */
export async function GET(request: NextRequest, context: Context) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`admin-members-detail:${auth.via}`, 120, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable", note: "DATABASE_URL belum diatur." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { id } = await context.params;
  try {
    const member = await getMemberDetail(db, id);
    if (!member) {
      return NextResponse.json({ ok: false, error: "member_not_found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, member }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("EDULIB /api/admin/members/[id] failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { ok: false, error: "query_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** Suspend or reactivate a member account. Every action is written to the audit log. */
export async function PATCH(request: NextRequest, context: Context) {
  const auth = checkAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rate = checkRateLimit(`admin-members-action:${auth.via}`, 20, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
    );
  }
  let body: { action?: unknown; reason?: unknown };
  try {
    body = (await request.json()) as { action?: unknown; reason?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const action = body.action === "suspend" || body.action === "reactivate" ? body.action : null;
  if (!action) {
    return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
  }
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  const db = await getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable", note: "DATABASE_URL belum diatur." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { id } = await context.params;
  try {
    const before = await getMemberDetail(db, id);
    if (!before) {
      await recordAdminAudit(db, {
        action: `member.${action}`,
        via: auth.via,
        target: id,
        status: "failed",
        metadata: { reason: "member_not_found" },
      });
      return NextResponse.json({ ok: false, error: "member_not_found" }, { status: 404 });
    }
    if (before.status === (action === "suspend" ? "suspended" : "active")) {
      return NextResponse.json(
        { ok: false, error: action === "suspend" ? "already_suspended" : "already_active" },
        { status: 409 },
      );
    }
    const result = await setMemberStatus(db, id, action, reason);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 404 });
    }
    await recordAdminAudit(db, {
      action: `member.${action}`,
      via: auth.via,
      target: id,
      status: "ok",
      metadata: {
        email: result.member.email,
        previousStatus: before.status,
        newStatus: result.member.status,
        reason: reason || null,
        sessionsRevoked: action === "suspend" ? before.activeSessionsCount : 0,
      },
    });
    return NextResponse.json(
      { ok: true, member: result.member },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("EDULIB /api/admin/members/[id] action failed", error instanceof Error ? error.name : "unknown");
    await recordAdminAudit(db, {
      action: `member.${action}`,
      via: auth.via,
      target: id,
      status: "failed",
      metadata: { detail: "action_failed" },
    });
    return NextResponse.json(
      { ok: false, error: "action_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
