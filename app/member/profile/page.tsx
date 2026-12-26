import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/lib/i18n";
import { MEMBER_SESSION_COOKIE, verifyMemberSession } from "@/lib/member-auth";
import { MemberProfileForm } from "@/components/member-profile-form";
import { safeNextPath } from "@/lib/downloads";
import type { SearchParams } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, title: "Profil anggota", description: "Pengaturan akun dan profil.", path: "/member/profile", noIndex: true });
}

export default async function MemberProfilePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const store = await cookies();
  const token = store.get(MEMBER_SESSION_COOKIE)?.value;
  const member = await verifyMemberSession(token);
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const completeBiodata = one(params.lengkapi) === "1";
  const next = completeBiodata ? safeNextPath(one(params.next), "/member#unduhan") : undefined;
  if (!member) {
    const back = completeBiodata ? `/member/profile?${new URLSearchParams({ lengkapi: "1", next: next ?? "/member" })}` : "/member/profile";
    redirect(`/member/login?next=${encodeURIComponent(back)}`);
  }
  return <MemberProfileForm initial={member} completeBiodata={completeBiodata} next={next} />;
}