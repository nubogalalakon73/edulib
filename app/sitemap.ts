import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { authors, institutions, refreshPublicReferenceWindow, repositories, sources, works } from "@/lib/data";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  refreshPublicReferenceWindow();
  const paths = [
    "/", "/about", "/repositories", "/skripsi", "/tesis", "/disertasi", "/privacy", "/terms", "/legal", "/contact", "/help", "/faq",
    ...works.map(work => `/works/${encodeURIComponent(work.id)}`),
    ...authors.map(author => `/authors/${encodeURIComponent(author.id)}`),
    ...sources.map(source => `/sources/${encodeURIComponent(source.id)}`),
    ...institutions.map(institution => `/institutions/${encodeURIComponent(institution.id)}`),
    ...repositories.map(repository => `/repositories/${encodeURIComponent(repository.slug)}`),
  ];
  return [...new Set(paths)].map(path => ({
    url: absoluteUrl(path),
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority: path === "/" ? 1 : ["/repositories", "/skripsi", "/tesis", "/disertasi"].includes(path) ? 0.9 : 0.6,
  }));
}
