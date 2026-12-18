import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { MemberSignupForm } from "@/components/member-signup-form";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Daftar Anggota", description: "Daftar akun anggota EDULIB.", path: "/member/signup", noIndex: true });
}

export default function MemberSignupPage() {
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">Daftar Anggota EDULIB</h1>
          <p className="mt-2 text-sm text-muted">Buat akun gratis untuk menyimpan publikasi, mengelola koleksi, dan melacak riset.</p>
          <MemberSignupForm />
        </div>
      </div>
    </div>
  );
}