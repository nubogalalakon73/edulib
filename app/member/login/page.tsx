import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { MemberSigninForm } from "@/components/member-signin-form";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Masuk Anggota", description: "Masuk ke workspace riset EDULIB.", path: "/member/login", noIndex: true });
}

export default function MemberLoginPage() {
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">Masuk Anggota EDULIB</h1>
          <p className="mt-2 text-sm text-muted">Akses workspace riset Anda: koleksi, simpanan, dan riwayat pencarian.</p>
          <MemberSigninForm />
        </div>
      </div>
    </div>
  );
}