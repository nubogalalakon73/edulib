import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { MEMBER_SESSION_COOKIE, verifyMemberSession } from "@/lib/member-auth";
import { MemberDashboard } from "@/components/member-dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Member Workspace", description: "Workspace riset anggota EDULIB.", path: "/member", noIndex: true });
}

export default async function MemberPage() {
  const store = await cookies();
  const token = store.get(MEMBER_SESSION_COOKIE)?.value;
  const member = await verifyMemberSession(token);
  if (!member) {
    redirect("/member/login");
  }
  return <MemberDashboard memberName={member.name || member.email} />;
}