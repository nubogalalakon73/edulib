import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { MEMBER_SESSION_COOKIE, verifyMemberSession } from "@/lib/member-auth";
import { MemberProfileForm } from "@/components/member-profile-form";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Profil anggota", description: "Pengaturan akun dan profil.", path: "/member/profile", noIndex: true });
}

export default async function MemberProfilePage() {
  const store = await cookies();
  const token = store.get(MEMBER_SESSION_COOKIE)?.value;
  const member = await verifyMemberSession(token);
  if (!member) redirect("/member/login");
  return <MemberProfileForm initial={member} />;
}