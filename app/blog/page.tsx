import type { Metadata } from "next";
import Link from "next/link";
import { InfoHero } from "@/components/info-hero";
import { formatBlogDate, sortedBlogPosts } from "@/lib/blog/posts";
import { pageMetadata } from "@/lib/seo";

const TITLE = "Blog EDULIB";
const INTRO = "Panduan singkat mencari referensi dan penelitian terdahulu: untuk skripsi, tesis, disertasi, artikel, dan proposal hibah.";

export function generateMetadata(): Metadata {
  return pageMetadata({ locale: "id", title: TITLE, description: INTRO, path: "/blog", manualLanguageAlternates: true });
}

export default function BlogIndexPage() {
  const posts = sortedBlogPosts();
  return (
    <>
      <InfoHero eyebrow="Blog" title={TITLE} intro={INTRO} />
      <div className="container-edu py-10 lg:py-14">
        <ul className="grid max-w-4xl gap-4">
          {posts.map(post => (
            <li key={post.slug} className="rounded-lg border border-line bg-white p-5 sm:p-6">
              <p className="meta-label">{formatBlogDate(post.publishedAt)} · {post.tags.join(" · ")}</p>
              <h2 className="mt-2 text-[20px] font-bold leading-snug tracking-[-0.02em] text-ink font-heading">
                <Link href={`/blog/${post.slug}`} className="hover:text-orange-hover">{post.title}</Link>
              </h2>
              <p className="mt-2 text-[14.5px] leading-7 text-muted">{post.description}</p>
              <Link href={`/blog/${post.slug}`} className="text-link mt-3 inline-block text-sm">Baca artikel</Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
