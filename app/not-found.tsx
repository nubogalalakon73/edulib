import Link from "next/link";
import { SearchX } from "lucide-react";
import { getI18n } from "@/lib/i18n";

export default async function NotFound() {
  const { t } = await getI18n();

  return (
    <div className="container-edu py-16 lg:py-24">
      <div className="mx-auto max-w-lg text-center">
        <p className="text-[72px] font-extrabold leading-none tracking-[-0.06em] text-ink sm:text-[96px]">
          4<span className="text-orange">0</span>4
        </p>
        <h1 className="mt-4 text-[26px] font-bold tracking-[-0.04em] text-ink font-heading">
          {t.notFound.title}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-pretty text-[15px] leading-7 text-muted">
          {t.notFound.text}
        </p>
        <div className="mt-6 flex justify-center">
          <Link href="/" className="btn btn-primary btn-md">
            <SearchX className="h-4 w-4" aria-hidden="true" />
            {t.notFound.cta}
          </Link>
        </div>
      </div>
    </div>
  );
}
