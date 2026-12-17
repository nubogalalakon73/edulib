import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, UserRound } from "lucide-react";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    locale,
    title: t.signIn.title,
    description: t.signIn.text,
    path: "/signin",
    noIndex: true,
  });
}

export default async function SignInPage() {
  const { t } = await getI18n();

  return (
    <div className="container-edu py-12 lg:py-20">
      <div className="mx-auto max-w-xl">
        <div className="rounded-lg border border-line bg-white p-6 shadow-card sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-md bg-orange-tint text-orange-hover">
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="eyebrow mt-5">{t.signIn.eyebrow}</p>
          <h1 className="mt-2.5 text-[28px] font-bold tracking-[-0.04em] text-ink font-heading">
            {t.signIn.title}
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-charcoal">{t.signIn.text}</p>

          <div className="mt-5 flex items-start gap-3 rounded-md border border-line bg-soft px-4 py-3.5 text-[13px] leading-6 text-muted">
            <Bookmark className="mt-0.5 h-4 w-4 shrink-0 text-orange-hover" aria-hidden="true" />
            <p>{t.signIn.savedNote}</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/search?type=works" className="btn btn-primary btn-md">
              {t.signIn.cta}
            </Link>
            <Link href="/" className="btn btn-outline btn-md">
              {t.signIn.home}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
