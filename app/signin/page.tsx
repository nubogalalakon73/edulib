import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MemberSigninForm } from "@/components/member-signin-form";
import {
  ADMIN_SESSION_COOKIE,
  isAdminTokenConfigured,
  verifyAdminSessionValue,
} from "@/lib/admin-auth";
import { googleConfigured } from "@/lib/google-oauth";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ locale, title: t.signIn.title, description: t.signIn.text, path: "/signin", noIndex: true });
}

export default async function SignInPage() {
  const configured = isAdminTokenConfigured();

  if (configured) {
    const store = await cookies();
    if (verifyAdminSessionValue(store.get(ADMIN_SESSION_COOKIE)?.value)) {
      redirect("/dashboard");
    }
  }

  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">Masuk Anggota</h1>
          <p className="mt-2 text-sm text-muted">Workspace riset: simpan publikasi, koleksi, riwayat.</p>
          <MemberSigninForm googleHref={googleConfigured() ? "/api/member/google/start" : undefined} />
        </div>
      </div>
    </div>
  );
}