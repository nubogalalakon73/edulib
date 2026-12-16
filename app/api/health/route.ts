import { getCatalogMode } from "@/lib/catalog-mode";

export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json({ ok: true, catalog: await getCatalogMode(), release: "real-catalog-v1" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
