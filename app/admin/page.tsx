import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminSigninForm } from "@/components/admin-signin-form";
import {
  ADMIN_SESSION_COOKIE,
  isAdminTokenConfigured,
  verifyAdminSessionValue,
} from "@/lib/admin-auth";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({ locale, title: "Admin", description: t.signIn.text, path: "/admin", noIndex: true });
}

export default async function AdminPage() {
  const configured = isAdminTokenConfigured();
  if (configured) {
    const store = await cookies();
    if (verifyAdminSessionValue(store.get(ADMIN_SESSION_COOKIE)?.value)) {
      redirect("/dashboard");
    }
  }
  const { t } = await getI18n();
  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-[22px] font-bold tracking-[-0.03em] text-ink font-heading">Masuk Admin</h1>
          <p className="mt-2 text-sm text-muted">Dashboard Sinta. Gunakan EDULIB_ADMIN_TOKEN.</p>
          <AdminSigninForm labels={t.signIn} disabled={!configured} />
        </div>
      </div>
    </div>
  );
}