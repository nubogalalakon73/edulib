import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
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

  return (
    <>
      <div className="container-edu pt-6">
        <Link
          href="/dashboard/clicks"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-orange-hover transition-colors hover:text-orange"
        >
          Lihat klik keluar ke Cumlaude
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      <AdminSintaDashboard />
    </>
  );
}
