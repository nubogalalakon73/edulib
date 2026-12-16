export async function POST() {
  return Response.json({ ok: false, error: "demo_seeding_removed", message: "Use controlled ingestion for real metadata." }, { status: 410 });
}
