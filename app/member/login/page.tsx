import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getMemberDownload, safeNextPath } from "@/lib/downloads";
import { googleConfigured } from "@/lib/google-oauth";
import type { SearchParams } from "@/lib/types";
import { getLocale } from "@/lib/i18n";
import { MemberSigninForm } from "@/components/member-signin-form";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Masuk Anggota", description: "Masuk ke workspace riset EDULIB.", path: "/member/login", noIndex: true });
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MemberLoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const rawNext = first(params.next);
  const next = rawNext ? safeNextPath(rawNext, "") || undefined : undefined;
  const download = getMemberDownload(first(params.unduh) ?? (next?.match(/^\/api\/unduh\/([^/?#]+)/) ?? next?.match(/[?&]unduh=([^&#]+)/))?.[1] ?? "");
  const errorMessages: Record<string, string> = {
    google_unavailable: "Masuk dengan Google belum tersedia. Silakan pakai email.",
    google_state: "Sesi masuk dengan Google kedaluwarsa. Coba lagi.",
    google_cancelled: "Masuk dengan Google dibatalkan.",
    google_failed: "Masuk dengan Google gagal. Coba lagi, atau pakai email.",
    account_suspended: "Akun ini sedang dinonaktifkan.",
  };
  const error = errorMessages[first(params.error) ?? ""];
  const googleHref = googleConfigured()
    ? `/api/member/google/start${next ? `?next=${encodeURIComponent(next)}` : ""}`
    : undefined;
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">Masuk Anggota EDULIB</h1>
          <p className="mt-2 text-sm text-muted">Akses workspace riset Anda: koleksi, simpanan, dan riwayat pencarian.</p>
          {error && (
            <p className="mt-4 rounded-md border border-line bg-soft px-3 py-2 text-sm text-charcoal" role="alert">{error}</p>
          )}
          {download && (
            <p className="mt-4 rounded-md border border-orange/30 bg-orange-tint px-3 py-2 text-sm text-charcoal">
              {download.title} ({download.sizeLabel}) khusus anggota. Daftar gratis atau masuk, lengkapi nama dan instansi, lalu unduh dari dashboard anggota.
            </p>
          )}
          <MemberSigninForm next={next} googleHref={googleHref} />
        </div>
      </div>
    </div>
  );
}