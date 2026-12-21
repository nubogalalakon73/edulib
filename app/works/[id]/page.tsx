import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WorkDetailPage, { generateMetadata as baseGenerateMetadata } from "./detail-body";
import { getSource, getWork, getWorkAuthors } from "@/lib/data";
import { getWorkDetailFromDb } from "@/lib/db/search";
import { absoluteUrl } from "@/lib/seo";
import { workJsonLd } from "@/lib/work-jsonld";

interface WorkPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(props: WorkPageProps): Promise<Metadata> {
  return baseGenerateMetadata(props);
}

/** Adds schema.org ScholarlyArticle JSON-LD around the detail view. */
export default async function WorkPageWithJsonLd({ params }: WorkPageProps) {
  const { id } = await params;
  const dbDetail = await getWorkDetailFromDb(id);
  const work = dbDetail?.work ?? getWork(id);
  if (!work) notFound();

  const authors = dbDetail?.authors ?? getWorkAuthors(work);
  const source = dbDetail ? dbDetail.source : getSource(work.sourceId);
  const jsonLd = JSON.stringify(
    workJsonLd(work, authors, source, absoluteUrl(`/works/${work.id}`)),
  ).replace(/</g, "\\u003c");
  const content = await WorkDetailPage({ params });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      {content}
    </>
  );
}
