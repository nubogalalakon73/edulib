import { catalogMetadata } from "@/lib/data";
import type { Locale } from "@/lib/types";

/**
 * The thin bar above the header: what edulib offers, in plain words. Data
 * sources and the reference window are listed in the footer and on /about.
 */
export function DataSourceBar({ locale }: { locale: Locale }) {
  const id = locale === "id";
  return (
    <div className="border-b border-line bg-soft" data-catalog-release={catalogMetadata.release}>
      <div className="container-edu flex items-center justify-center gap-2 py-2 text-center text-[11px] text-charcoal">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
        <span>
          {id
            ? "Gratis, tanpa akun: cari jurnal, publikasi, skripsi, tesis, dan repositori kampus Indonesia dalam satu tempat."
            : "Free, no account needed: search journals, publications, theses and Indonesian campus repositories in one place."}
        </span>
      </div>
    </div>
  );
}
