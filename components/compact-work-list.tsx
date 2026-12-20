import Link from "next/link";
import { SaveButton } from "@/components/save-button";
import type { Dictionary } from "@/lib/dictionaries";
import {
  getCitedByCount,
  getWorkAuthors,
  sourceById,
} from "@/lib/data";
import type { WorkCardData } from "@/lib/queries";
import type { Locale, Work } from "@/lib/types";

interface CompactWorkListProps {
  works: Work[];
  t: Dictionary;
  locale: Locale;
  /** Precomputed card data (database path). Falls back to the bundled dataset when absent. */
  cards?: Map<string, WorkCardData>;
}

export function CompactWorkList({ works, t, locale, cards }: CompactWorkListProps) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {works.map((work) => {
        const card = cards?.get(work.id);
        const authors = card?.authors ?? getWorkAuthors(work);
        const citations = card?.citedByCount ?? getCitedByCount(work.id);
        const citationLabel = citations === 1 ? t.workCard.citationUnit : t.workCard.citationsUnit;
        return (
          <li key={work.id} className="py-4">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="w-10 shrink-0 pt-0.5 text-[13px] font-semibold tabular-nums text-muted">
                {work.year}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/works/${work.id}`}
                  className="font-heading text-pretty text-[15px] font-bold leading-snug tracking-[-0.02em] text-ink transition-colors hover:text-orange-hover"
                >
                  {work.title}
                </Link>
                <p className="mt-1.5 text-xs leading-5 text-muted">
                  <span className="text-charcoal">
                    {authors.map((author, index) => (
                      <span key={author.id}>
                        <Link
                          href={`/authors/${author.id}`}
                          className="transition-colors hover:text-orange-hover"
                        >
                          {author.name}
                        </Link>
                        {index < authors.length - 1 ? ", " : ""}
                      </span>
                    ))}
                  </span>
                  <span aria-hidden="true"> · </span>
                  {t.workTypes[work.type]}
                  <span aria-hidden="true"> · </span>
                  {card?.sourceName ?? sourceById.get(work.sourceId)?.name}
                  <span aria-hidden="true"> · </span>
                  {t.languages[work.language]}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2 sm:w-24">
                <div
                  className="hidden text-right sm:block"
                  title={`${citations} ${citationLabel}`}
                >
                  <div className="text-sm font-semibold leading-none tabular-nums text-ink">
                    {citations}
                  </div>
                  <div className="mt-1.5 text-[10px] uppercase leading-none tracking-[0.08em] text-muted">
                    {citationLabel}
                  </div>
                </div>
                <SaveButton
                  workId={work.id}
                  labels={t.workCard}
                  iconOnly
                  title={work.title}
                  authors={authors.map((author) => author.name).join(", ")}
                  year={work.year}
                  url={work.originalUrl ?? null}
                  abstract={work.abstract}
                  doi={work.doi}
                  sourceId={work.sourceId}
                  sourceName={card?.sourceName ?? sourceById.get(work.sourceId)?.name}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
