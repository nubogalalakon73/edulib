import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminSintaDashboard } from "@/components/admin-sinta-dashboard";
import {
  ADMIN_SESSION_COOKIE,
  isAdminTokenConfigured,
  verifyAdminSessionValue,
} from "@/lib/admin-auth";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    locale,
    title: "Dashboard Admin",
    description: "Status database dan sumber, impor Excel SINTA, anggota, laporan impor, dan provenance.",
    path: "/dashboard",
    noIndex: true,
  });
}

export default async function DashboardPage() {
  const configured = isAdminTokenConfigured();
  const isProduction = process.env.NODE_ENV === "production";

  if (configured) {
    const store = await cookies();
    if (!verifyAdminSessionValue(store.get(ADMIN_SESSION_COOKIE)?.value)) {
      redirect("/signin");
    }
  } else if (isProduction) {
    redirect("/signin");
  }

  return <AdminSintaDashboard />;
}
