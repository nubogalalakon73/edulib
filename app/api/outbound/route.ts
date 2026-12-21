import { NextResponse, type NextRequest } from "next/server";
import { SPONSOR_CREATIVE_IDS, SPONSOR_PLACEMENTS } from "@/lib/marketing";
import { getDb } from "@/lib/db";
import { recordOutboundClick } from "@/lib/db/outbound-clicks";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PLACEMENTS = new Set<string>(SPONSOR_PLACEMENTS);
const CREATIVES = new Set<string>([...SPONSOR_CREATIVE_IDS, "default"]);

/** Counts one click on a Cumlaude promotion: fixed placement and creative only. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== request.nextUrl.host) {
        return NextResponse.json({ ok: false, error: "forbidden_origin" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: "forbidden_origin" }, { status: 403 });
    }
  }

  const rate = checkRateLimit("outbound-click", 600, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  const record = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const placement = typeof record.placement === "string" ? record.placement : "";
  const creative = typeof record.creative === "string" ? record.creative : "";
  if (!PLACEMENTS.has(placement)) {
    return NextResponse.json({ ok: false, error: "invalid_placement" }, { status: 400 });
  }
  if (!CREATIVES.has(creative)) {
    return NextResponse.json({ ok: false, error: "invalid_creative" }, { status: 400 });
  }

  const db = await getDb();
  if (!db) {
    return NextResponse.json({ ok: false, error: "database_unavailable" }, { status: 503 });
  }
  const stored = await recordOutboundClick(db, placement, creative);
  if (!stored) {
    return NextResponse.json({ ok: false, error: "record_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
