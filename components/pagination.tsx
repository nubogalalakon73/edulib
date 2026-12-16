import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "@/lib/i18n";
import { pageHref } from "@/lib/queries";
import type { SearchParams } from "@/lib/types";

interface PaginationProps {
  basePath: string;
  params: SearchParams;
  page: number;
  totalPages: number;
  labels: { previous: string; next: string; label: string; pageOf: string };
}

type PageItem = number | "ellipsis-left" | "ellipsis-right";

function buildPageItems(page: number, totalPages: number): PageItem[] {
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const sorted = Array.from(pages)
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  const items: PageItem[] = [];
  sorted.forEach((value, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && value - previous > 1) {
      items.push(previous === 1 ? "ellipsis-left" : "ellipsis-right");
    }
    items.push(value);
  });
  return items;
}

export function Pagination({ basePath, params, page, totalPages, labels }: PaginationProps) {
  if (totalPages <= 1) return null;
  const items = buildPageItems(page, totalPages);

  return (
    <nav aria-label={labels.label} className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-line pt-6 sm:flex-row">
      <p className="text-xs text-muted">{format(labels.pageOf, { page, total: totalPages })}</p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {page > 1 ? (
          <Link
            href={pageHref(basePath, params, page - 1)}
            className="inline-flex h-9 items-center gap-1 rounded-md border border-line px-3 text-[13px] font-medium text-charcoal transition-colors hover:border-orange hover:text-orange-hover"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>{labels.previous}</span>
          </Link>
        ) : (
          <span className="inline-flex h-9 cursor-not-allowed items-center gap-1 rounded-md border border-line/70 px-3 text-[13px] font-medium text-muted/50">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>{labels.previous}</span>
          </span>
        )}

        {items.map((item) =>
          typeof item === "number" ? (
            <Link
              key={item}
              href={pageHref(basePath, params, item)}
              aria-current={item === page ? "page" : undefined}
              aria-label={`${labels.pageOf.split(" ")[0]} ${item}`}
              className={`inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-2.5 text-[13px] font-semibold tabular-nums transition-colors ${
                item === page
                  ? "border-ink bg-ink text-white"
                  : "border-line text-charcoal hover:border-orange hover:text-orange-hover"
              }`}
            >
              {item}
            </Link>
          ) : (
            <span key={item} className="px-1 text-sm text-muted" aria-hidden="true">
              …
            </span>
          ),
        )}

        {page < totalPages ? (
          <Link
            href={pageHref(basePath, params, page + 1)}
            className="inline-flex h-9 items-center gap-1 rounded-md border border-line px-3 text-[13px] font-medium text-charcoal transition-colors hover:border-orange hover:text-orange-hover"
          >
            <span>{labels.next}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex h-9 cursor-not-allowed items-center gap-1 rounded-md border border-line/70 px-3 text-[13px] font-medium text-muted/50">
            <span>{labels.next}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
