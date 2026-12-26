import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getMemberDownload, safeNextPath } from "@/lib/downloads";
import { googleConfigured } from "@/lib/google-oauth";
import type { SearchParams } from "@/lib/types";
import { getLocale } from "@/lib/i18n";
import { MemberSignupForm } from "@/components/member-signup-form";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Daftar Anggota", description: "Daftar akun anggota EDULIB.", path: "/member/signup", noIndex: true });
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MemberSignupPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const rawNext = first(params.next);
  const next = rawNext ? safeNextPath(rawNext, "") || undefined : undefined;
  const download = getMemberDownload(first(params.unduh) ?? (next?.match(/^\/api\/unduh\/([^/?#]+)/) ?? next?.match(/[?&]unduh=([^&#]+)/))?.[1] ?? "");
  const googleHref = googleConfigured()
    ? `/api/member/google/start${next ? `?next=${encodeURIComponent(next)}` : ""}`
    : undefined;
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">Daftar Anggota EDULIB</h1>
          <p className="mt-2 text-sm text-muted">Buat akun gratis untuk menyimpan publikasi, mengelola koleksi, dan melacak riset.</p>
          {download && (
            <p className="mt-4 rounded-md border border-orange/30 bg-orange-tint px-3 py-2 text-sm text-charcoal">
              {download.title} ({download.sizeLabel}) khusus anggota. Daftar gratis atau masuk, lengkapi nama dan instansi, lalu unduh dari dashboard anggota.
            </p>
          )}
          <MemberSignupForm next={next} googleHref={googleHref} />
        </div>
      </div>
    </div>
  );
}