import { CONTACT_EMAIL } from "@/lib/site-contact";
import { SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/seo";

/**
 * Site-wide JSON-LD for the homepage: who runs edulib (Organization), the site
 * with its search box (WebSite + SearchAction) and the catalogue it offers
 * (DataCatalog). Only real facts: no invented social profiles (sameAs) until
 * edulib has them.
 */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/** Profiles that are the same entity as edulib. Empty until real accounts exist. */
export const SAME_AS: string[] = [];

export function homeStructuredData(description: string) {
  const organization: Record<string, unknown> = {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    alternateName: "edulib.cc",
    url: `${SITE_URL}/`,
    logo: absoluteUrl("/brand/edulib-logo.svg"),
    description,
    email: CONTACT_EMAIL,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: CONTACT_EMAIL,
      url: absoluteUrl("/contact"),
      availableLanguage: ["id", "en"],
    },
    areaServed: "ID",
  };
  if (SAME_AS.length > 0) organization.sameAs = SAME_AS;
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        description,
        inLanguage: ["id-ID", "en"],
        publisher: { "@id": ORGANIZATION_ID },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "DataCatalog",
        "@id": `${SITE_URL}/#catalog`,
        name: `${SITE_NAME}: katalog publikasi, jurnal, skripsi, dan repositori`,
        url: `${SITE_URL}/`,
        description,
        inLanguage: ["id-ID", "en"],
        publisher: { "@id": ORGANIZATION_ID },
        isAccessibleForFree: true,
      },
      {
        "@type": "Blog",
        "@id": `${SITE_URL}/blog#blog`,
        name: `Blog ${SITE_NAME}`,
        url: absoluteUrl("/blog"),
        inLanguage: "id-ID",
        publisher: { "@id": ORGANIZATION_ID },
      },
    ],
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so it cannot end the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
