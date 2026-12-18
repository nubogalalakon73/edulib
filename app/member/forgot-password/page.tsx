import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { ForgotPasswordForm } from "@/components/member-password-forms";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Lupa Password", description: "Minta tautan untuk membuat password baru akun EDULIB.", path: "/member/forgot-password", noIndex: true });
}

export default function ForgotPasswordPage() {
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-ink font-heading">Lupa password</h1>
          <p className="mt-2 text-sm text-muted">Masukkan email akun Anda. Kami kirim tautan untuk membuat password baru.</p>
          <ForgotPasswordForm />
        </div>
      </div>
    </div>
  );
}
