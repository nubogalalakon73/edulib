import { getBlogPost, sortedBlogPosts, type BlogBlock, type BlogPost } from "@/lib/blog/posts";
import { getMemberDownload } from "@/lib/downloads";
import { CONTACT_EMAIL } from "@/lib/site-contact";
import { SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/seo";

/**
 * Plain Markdown versions of edulib's main pages for AI agents and LLM tools
 * (llms.txt, and pages requested with Accept: text/markdown). Written from the
 * same data the HTML pages use, so the two say the same thing.
 */

const SUMMARY_ID =
  "Cari publikasi ilmiah, skripsi, tesis, jurnal, penulis, institusi, dan repositori kampus Indonesia dalam satu pencarian di EDULIB.";

const KEY_PAGES: Array<[string, string, string]> = [
  ["Pencarian publikasi", "/search?type=works", "artikel, prosiding, dan publikasi ilmiah dari OpenAlex, Crossref, DOAJ, dan DataCite"],
  ["Jurnal", "/search?type=sources", "jurnal beserta ISSN, penerbit, dan status akreditasi Sinta"],
  ["Skripsi", "/skripsi", "skripsi dari repositori kampus Indonesia"],
  ["Tesis", "/tesis", "tesis magister"],
  ["Disertasi", "/disertasi", "disertasi doktoral"],
  ["Kampus dengan skripsi dan tesis", "/skripsi/kampus", "daftar kampus dan repositorinya"],
  ["Repositori", "/repositories", "repositori institusi yang dipanen lewat OAI-PMH"],
  ["Blog", "/blog", "artikel EDULIB tentang riset dan pendanaan penelitian"],
  ["Tentang EDULIB", "/about", "apa itu EDULIB dan sumber datanya"],
  ["Kontak", "/contact", "cara menghubungi tim EDULIB"],
];

/** Relative [label](/path) links become absolute so they work outside the site. */
function inline(text: string): string {
  return text.replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, (_match, label: string, path: string) => `[${label}](${absoluteUrl(path)})`);
}

function blockMarkdown(block: BlogBlock): string {
  switch (block.type) {
    case "p":
      return inline(block.text);
    case "closing":
      return `**${inline(block.text)}**`;
    case "h2":
      return `## ${block.text}`;
    case "h3":
      return `### ${block.text}`;
    case "ul":
      return block.items.map(item => `- ${inline(item)}`).join("\n");
    case "ol":
      return block.items.map((item, index) => `${index + 1}. ${inline(item)}`).join("\n");
  }
}

export function homeMarkdown(): string {
  const posts = sortedBlogPosts();
  return [
    `# ${SITE_NAME}: mesin pencari akademik`,
    "",
    `> ${SUMMARY_ID}`,
    "",
    "EDULIB adalah katalog penelusuran akademik dwibahasa (Indonesia dan Inggris) untuk Indonesia, Asia Tenggara, dan komunitas riset internasional. EDULIB menampilkan metadata dan ringkasan; teks lengkap tetap berada di penerbit atau repositori kampus. Pencarian gratis, tanpa akun.",
    "",
    "## Halaman utama",
    "",
    ...KEY_PAGES.map(([label, path, note]) => `- [${label}](${absoluteUrl(path)}): ${note}`),
    "",
    "## Cara mencari",
    "",
    `Buka ${SITE_URL}/search?q=KATA+KUNCI. Tambahkan type=works, type=sources, type=authors, atau type=institutions untuk mempersempit jenis hasil.`,
    "",
    "## Artikel terbaru",
    "",
    ...posts.map(post => `- [${post.title}](${absoluteUrl(`/blog/${post.slug}`)}) (${post.publishedAt}): ${post.description}`),
    "",
    "## Kontak",
    "",
    `Email: ${CONTACT_EMAIL}`,
    "",
  ].join("\n");
}

export function blogIndexMarkdown(): string {
  return [
    `# Blog ${SITE_NAME}`,
    "",
    ...sortedBlogPosts().flatMap(post => [
      `## [${post.title}](${absoluteUrl(`/blog/${post.slug}`)})`,
      "",
      `${post.publishedAt} · ${post.author}`,
      "",
      post.description,
      "",
    ]),
  ].join("\n");
}

export function blogPostMarkdown(post: BlogPost): string {
  const download = post.download ? getMemberDownload(post.download) : undefined;
  return [
    `# ${post.title}`,
    "",
    `${post.publishedAt} · ${post.author} · ${absoluteUrl(`/blog/${post.slug}`)}`,
    "",
    `> ${post.description}`,
    "",
    ...(download
      ? [
          download.open
            ? `Unduhan gratis, tanpa daftar: ${download.title}, ${download.sizeLabel}: ${absoluteUrl(`/api/unduh/${download.slug}`)}`
            : `Unduhan khusus anggota (gratis, perlu daftar): ${download.title}, ${download.sizeLabel}. Daftar di ${absoluteUrl("/member/signup")}.`,
          "",
        ]
      : []),
    ...(post.infographic ? [`Infografis: ${absoluteUrl(`/infografis/${post.infographic}.html`)}`, ""] : []),
    ...post.body.flatMap(block => [blockMarkdown(block), ""]),
    `Sumber: ${post.source}`,
    "",
  ].join("\n");
}

/** Markdown for a site path, or null when the path has no Markdown version. */
export function markdownForPath(path: string): string | null {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (clean === "/") return homeMarkdown();
  if (clean === "/blog") return blogIndexMarkdown();
  const slug = clean.match(/^\/blog\/([a-z0-9-]+)$/)?.[1];
  const post = slug ? getBlogPost(slug) : undefined;
  return post ? blogPostMarkdown(post) : null;
}

/** /llms.txt (llmstxt.org): what edulib is and where its main pages are. */
export function llmsTxt(): string {
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${SUMMARY_ID} Katalog dwibahasa (Indonesia dan Inggris); EDULIB menampilkan metadata dan ringkasan, teks lengkap tetap di penerbit atau repositori kampus.`,
    "",
    "Halaman utama dan artikel juga tersedia sebagai Markdown: kirim header `Accept: text/markdown` ke URL yang sama.",
    "",
    "## Halaman utama",
    "",
    ...KEY_PAGES.map(([label, path, note]) => `- [${label}](${absoluteUrl(path)}): ${note}`),
    "",
    "## Artikel",
    "",
    ...sortedBlogPosts().map(post => `- [${post.title}](${absoluteUrl(`/blog/${post.slug}`)}): ${post.description}`),
    "",
    "## Opsional",
    "",
    `- [Sitemap](${absoluteUrl("/sitemap.xml")}): semua halaman yang boleh diindeks`,
    `- [Kebijakan privasi](${absoluteUrl("/privacy")})`,
    `- [Syarat dan ketentuan](${absoluteUrl("/terms")})`,
    `- Kontak: ${CONTACT_EMAIL}`,
    "",
  ].join("\n");
}

