import type { Metadata } from "next";
import { ContinueRedirect } from "@/components/continue-redirect";
import { safeNextPath } from "@/lib/downloads";
import type { SearchParams } from "@/lib/types";

export const metadata: Metadata = { title: "Melanjutkan", robots: { index: false, follow: false } };

export default async function MemberContinuePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.next) ? params.next[0] : params.next;
  const next = safeNextPath(raw);
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
        <h1 className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">Berhasil masuk</h1>
        <p className="mt-2 text-sm text-muted">
          Unduhan dimulai sebentar lagi. Kalau belum mulai, <a href={next} className="font-medium text-orange-hover underline">klik di sini</a>.
        </p>
        <p className="mt-4 text-sm"><a href="/member" className="font-medium text-orange-hover underline">Ke akun saya</a></p>
        <ContinueRedirect href={next} />
      </div>
    </div>
  );
}
