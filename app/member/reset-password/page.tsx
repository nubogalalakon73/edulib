import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { ResetPasswordForm } from "@/components/member-password-forms";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  // The reset token is in the URL: never send it to other sites as a referrer.
  return {
    ...pageMetadata({ locale, title: "Buat Password Baru", description: "Buat password baru untuk akun EDULIB.", path: "/member/reset-password", noIndex: true }),
    referrer: "no-referrer",
  };
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">Buat password baru</h1>
          <p className="mt-2 text-sm text-muted">Setelah disimpan, semua sesi lama akan keluar.</p>
          <ResetPasswordForm token={token} />
        </div>
      </div>
    </div>
  );
}
