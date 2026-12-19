import type { Metadata } from "next";
import { ThesesListing, isFilteredView } from "@/components/theses-listing";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/lib/types";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const params = await searchParams;
  return pageMetadata({
    locale,
    title: t.theses.disertasiTitle,
    description: t.theses.disertasiDescription,
    path: "/disertasi",
    noIndex: isFilteredView(params),
  });
}

export default async function DisertasiPage({ searchParams }: PageProps) {
  return <ThesesListing params={await searchParams} basePath="/disertasi" />;
}
