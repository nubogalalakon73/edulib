import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { MEMBER_SESSION_COOKIE, verifyMemberSession } from "@/lib/member-auth";
import {
  MEMBER_DOWNLOADS,
  biodataComplete,
  completeBiodataPath,
  dashboardDownloadPath,
  downloadHref,
  getMemberDownload,
} from "@/lib/downloads";
import type { SearchParams } from "@/lib/types";
import { MemberDashboard } from "@/components/member-dashboard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Member Workspace", description: "Workspace riset anggota EDULIB.", path: "/member", noIndex: true });
}

export default async function MemberPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const store = await cookies();
  const token = store.get(MEMBER_SESSION_COOKIE)?.value;
  const member = await verifyMemberSession(token);
  const params = await searchParams;
  const requested = getMemberDownload(Array.isArray(params.unduh) ? params.unduh[0] : params.unduh ?? "");
  if (!member) {
    redirect(requested ? `/member/login?next=${encodeURIComponent(dashboardDownloadPath(requested.slug))}` : "/member/login");
  }
  const complete = biodataComplete(member);
  // Arriving from an article's download button: biodata comes first.
  if (requested && !complete) redirect(completeBiodataPath(dashboardDownloadPath(requested.slug)));
  return (
    <MemberDashboard
      memberName={member.name || member.email}
      avatarVersion={member.avatarFile}
      downloads={MEMBER_DOWNLOADS.map(item => ({ slug: item.slug, title: item.title, sizeLabel: item.sizeLabel, href: downloadHref(item.slug) }))}
      biodataComplete={complete}
      biodataHref={completeBiodataPath(dashboardDownloadPath())}
      highlightDownload={requested?.slug}
    />
  );
}
