import { getReferenceWindow } from "@/lib/reference-policy";
import Link from "next/link";
import { getCatalogMode } from "@/lib/catalog-mode";
import { catalogMetadata } from "@/lib/data";
import type { Locale } from "@/lib/types";

export async function DataSourceBar({ locale }: { locale: Locale }) {
  const mode = await getCatalogMode();
  const id = locale === "id";
  const referenceWindow = getReferenceWindow();
  return (
    <div className="border-b border-line bg-soft" data-catalog-release={catalogMetadata.release}>
      <div className="container-edu flex flex-wrap items-center justify-center gap-x-2 gap-y-1 py-2 text-center text-[11px] text-charcoal">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
        <span>{mode === "database"
          ? (id ? "Metadata dari database Supabase" : "Metadata from Supabase")
          : (id ? "Katalog metadata nyata · snapshot OpenAlex, Crossref, DOAJ & DataCite" : "Real metadata catalogue · OpenAlex, Crossref, DOAJ & DataCite snapshot")}</span>
        <span className="font-medium" data-reference-window={referenceWindow.label}>{id ? "Referensi 5 tahun" : "5-year references"}: {referenceWindow.label}</span>
        <Link href="/about#data-sources" className="underline underline-offset-2">{id ? "Lihat sumber & tanggal" : "Sources & dates"}</Link>
      </div>
    </div>
  );
}
