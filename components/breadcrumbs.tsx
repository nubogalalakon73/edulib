import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { absoluteUrl } from "@/lib/seo";

interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href && index < items.length - 1 ? { item: absoluteUrl(item.href) } : {}),
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                {item.href && !isLast ? (
                  <Link href={item.href} className="whitespace-nowrap transition-colors hover:text-orange-hover">
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={`${isLast ? "max-w-[16rem] truncate font-medium text-charcoal sm:max-w-md" : ""}`}
                  >
                    {item.label}
                  </span>
                )}
                {!isLast ? <ChevronRight className="h-3 w-3 shrink-0 text-muted/60" aria-hidden="true" /> : null}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
