import type { DbClient } from "@/lib/db";

export const OUTBOUND_CLICK_NOTE =
  "Dihitung saat pengunjung menekan tautan promosi Cumlaude. Hanya placement dan creative yang dicatat; tanpa data pribadi.";

export interface OutboundClickRow {
  placement: string;
  creative: string;
  clicks: number;
  lastClickedAt: string | null;
}

export interface OutboundClickSummary {
  total: number;
  last30Days: number;
  updatedAt: string | null;
  rows: OutboundClickRow[];
  note: string;
}

export function emptyOutboundClickSummary(note = OUTBOUND_CLICK_NOTE): OutboundClickSummary {
  return { total: 0, last30Days: 0, updatedAt: null, rows: [], note };
}

const OUTBOUND_CLICKS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS outbound_clicks (
  day text not null,
  placement text not null,
  creative text not null,
  clicks integer not null default 0,
  updated_at text not null default (to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')),
  primary key (day, placement, creative)
)`;

/** Adds one click to the daily aggregate for this placement and creative. */
export async function recordOutboundClick(db: DbClient, placement: string, creative: string): Promise<boolean> {
  try {
    await db.exec(OUTBOUND_CLICKS_TABLE_SQL);
    await db
      .prepare(
        `INSERT INTO outbound_clicks (day, placement, creative, clicks, updated_at)
         VALUES (to_char(now() at time zone 'utc', 'YYYY-MM-DD'), ?, ?, 1, to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS'))
         ON CONFLICT (day, placement, creative)
         DO UPDATE SET clicks = outbound_clicks.clicks + 1, updated_at = EXCLUDED.updated_at`,
      )
      .bind(placement, creative)
      .run();
    return true;
  } catch (error) {
    console.error("[outbound] failed to store click", error instanceof Error ? error.name : "unknown");
    return false;
  }
}

export async function getOutboundClickSummary(db: DbClient): Promise<OutboundClickSummary> {
  await db.exec(OUTBOUND_CLICKS_TABLE_SQL);
  const totals = (await db
    .prepare(
      `SELECT COALESCE(SUM(clicks), 0)::int AS total,
              COALESCE(SUM(clicks) FILTER (WHERE day >= to_char((now() at time zone 'utc') - interval '29 days', 'YYYY-MM-DD')), 0)::int AS last30,
              MAX(updated_at) AS updated_at
       FROM outbound_clicks`,
    )
    .first()) as Record<string, unknown> | null;
  const rowsResult = await db
    .prepare(
      `SELECT placement, creative, SUM(clicks)::int AS clicks, MAX(updated_at) AS last_clicked_at
       FROM outbound_clicks
       GROUP BY placement, creative
       ORDER BY clicks DESC, placement ASC, creative ASC
       LIMIT 100`,
    )
    .all();
  return {
    total: Number(totals?.total ?? 0),
    last30Days: Number(totals?.last30 ?? 0),
    updatedAt: totals?.updated_at ? String(totals.updated_at) : null,
    rows: ((rowsResult.results ?? []) as Array<Record<string, unknown>>).map((row) => ({
      placement: String(row.placement ?? ""),
      creative: String(row.creative ?? ""),
      clicks: Number(row.clicks ?? 0),
      lastClickedAt: row.last_clicked_at ? String(row.last_clicked_at) : null,
    })),
    note: OUTBOUND_CLICK_NOTE,
  };
}
