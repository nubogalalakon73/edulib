import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminOutboundClicks } from "@/components/admin-outbound-clicks";
import {
  ADMIN_SESSION_COOKIE,
  isAdminTokenConfigured,
  verifyAdminSessionValue,
} from "@/lib/admin-auth";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    locale,
    title: "Klik Keluar Cumlaude",
    description: "Jumlah klik pada tautan promosi Cumlaude per placement dan creative.",
    path: "/dashboard/clicks",
    noIndex: true,
  });
}

export default async function DashboardClicksPage() {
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

  return <AdminOutboundClicks />;
}
