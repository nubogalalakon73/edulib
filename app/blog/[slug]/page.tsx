import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogContent } from "@/components/blog-content";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DownloadWithFollowUp } from "@/components/download-with-follow-up";
import { SponsoredBanner } from "@/components/sponsored-banner";
import { BLOG_POSTS, formatBlogDate, getBlogPost, sortedBlogPosts, type BlogBlock } from "@/lib/blog/posts";
import { downloadHref, getMemberDownload } from "@/lib/downloads";
import { getI18n } from "@/lib/i18n";
import { DEFAULT_OG_IMAGE, SITE_NAME, absoluteUrl, pageMetadata } from "@/lib/seo";
import { BlogInfographic } from "@/components/blog-infographic";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_POSTS.map(post => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return { title: "Artikel tidak ditemukan" };
  const base = pageMetadata({
    locale: "id",
    title: post.title,
    description: post.description,
    path: `/blog/${post.slug}`,
    type: "article",
    manualLanguageAlternates: true,
  });
  return {
    ...base,
    openGraph: { ...base.openGraph, type: "article", publishedTime: post.publishedAt, authors: [post.author], tags: post.tags },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();
  const { t } = await getI18n();
  const download = post.download ? getMemberDownload(post.download) : undefined;
  const others = sortedBlogPosts().filter(other => other.slug !== post.slug).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    inLanguage: "id-ID",
    author: { "@type": "Organization", name: post.author },
    publisher: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
    image: DEFAULT_OG_IMAGE.secureUrl,
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    keywords: post.tags.join(", "),
  };

  const infographics = post.body.filter((block): block is Extract<BlogBlock, { type: "infographic" }> => block.type === "infographic");
  const textBlocks = post.body.filter(block => block.type !== "infographic");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <section className="border-b border-line bg-soft/70">
        <div className="container-edu py-8 lg:py-12">
          <Breadcrumbs items={[{ label: "Beranda", href: "/" }, { label: "Blog", href: "/blog" }, { label: post.title }]} />
          <p className="eyebrow mt-6">{post.tags[0]}</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[30px] font-bold leading-[1.15] tracking-[-0.04em] text-ink sm:text-[40px] font-heading">
            {post.title}
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-[16px] leading-8 text-muted">{post.description}</p>
          <p className="meta-label mt-5">{post.author} · {formatBlogDate(post.publishedAt)}</p>
        </div>
      </section>

      {infographics.length > 0 && (
        // Infographics get the full page width, as on Cumlaude's Ruang Baca, before the article.
        <div className="container-edu space-y-8 pt-8 lg:pt-10">
          {infographics.map(block => <BlogInfographic key={block.src} src={block.src} title={block.title} />)}
        </div>
      )}

      <div className="container-edu py-10 lg:py-14">
        <article className="max-w-3xl">
          {download && (
            <div className="mb-8 rounded-lg border border-line bg-soft/70 p-5">
              <p className="meta-label">Unduh materi</p>
              <p className="mt-2 text-[15px] font-semibold leading-6 text-ink">{download.title} ({download.sizeLabel})</p>
              <p className="mt-1 text-[14px] leading-6 text-muted">
                {download.open ? "Gratis, langsung unduh tanpa daftar." : "Gratis untuk anggota EDULIB. Daftar dengan Google atau email, lalu PDF-nya langsung terunduh."}
              </p>
              <DownloadWithFollowUp href={downloadHref(download.slug)} label="Unduh PDF" followUp={download.followUp} />
            </div>
          )}
          <BlogContent blocks={textBlocks} />
          <p className="mt-10 border-t border-line pt-4 text-[13px] leading-6 text-muted">Sumber: {post.source}</p>
          {download?.followUp ? null : (
            <div className="mt-8">
              <SponsoredBanner t={t} placement="detail-page" variant="inline" creative={post.promo} />
            </div>
          )}
        </article>

        {others.length > 0 && (
          <section className="mt-14 max-w-3xl" aria-labelledby="more-posts">
            <h2 id="more-posts" className="text-[20px] font-bold tracking-[-0.03em] text-ink font-heading">Artikel lainnya</h2>
            <ul className="mt-4 space-y-3">
              {others.map(other => (
                <li key={other.slug}>
                  <Link href={`/blog/${other.slug}`} className="text-link text-[15px]">{other.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
