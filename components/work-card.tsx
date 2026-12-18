import { authorById, institutionById, sourceById } from "@/lib/data";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { OaBadge, DemoPill } from "@/components/badges";
import { SaveButton } from "@/components/save-button";
import type { Dictionary } from "@/lib/dictionaries";
import { format } from "@/lib/i18n";
import type { WorkCardData } from "@/lib/queries";
import type { Locale } from "@/lib/types";

interface WorkCardProps {
  work: WorkCardData;
  locale: Locale;
  t: Dictionary;
}

/**
 * Dense result record used on search, repository, and related-work lists.
 * Shows indexed metadata first, then verified access status and actions.
 */
export function WorkCard({ work, locale, t }: WorkCardProps) {
  const citationsLabel =
    work.citedByCount === 1 ? t.workCard.citationUnit : t.workCard.citationsUnit;
  const relatedHref = `/search?q=${encodeURIComponent(t.fields[work.field])}&type=works`;

  return (
    <article className="border-b border-line py-7 first:pt-0 last:border-b-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
              {t.workTypes[work.type]}
            </span>
            <OaBadge oa={work.oa} verified={work.oaVerified} t={t} />
            {work.isDemo ? <DemoPill label={t.common.demoTag} /> : null}
            {work.provider ? <span className="text-[11px] text-muted">{work.provider}</span> : null}
          </div>

          <h3 className="mt-2.5 text-pretty text-[19px] font-bold leading-snug tracking-[-0.02em] text-ink font-heading">
            <Link href={`/works/${work.id}`} className="transition-colors hover:text-orange-hover">
              {work.title}
            </Link>
          </h3>

          <p className="mt-2 text-[13px] leading-6 text-charcoal">
            {work.authors.map((author, index) => (
              <span key={author.id}>
                <Link
                  href={authorById.has(author.id) ? `/authors/${author.id}` : /^author-a\d+$/i.test(author.id) ? `https://openalex.org/${author.id.replace("author-", "").toUpperCase()}` : work.originalUrl ?? `/authors/${author.id}`}
                  className="font-medium transition-colors hover:text-orange-hover"
                >
                  {author.name}
                </Link>
                {index < work.authors.length - 1 ? (
                  <span className="text-muted">, </span>
                ) : null}
              </span>
            ))}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 text-muted">
            <span className="font-semibold tabular-nums text-charcoal">{work.year}</span>
            <span aria-hidden="true">·</span>
            <Link
              href={sourceById.has(work.sourceId) ? `/sources/${work.sourceId}` : /^source-s\d+$/i.test(work.sourceId) ? `https://openalex.org/${work.sourceId.replace("source-", "").toUpperCase()}` : work.originalUrl ?? `/sources/${work.sourceId}`}
              className="font-medium text-charcoal transition-colors hover:text-orange-hover"
            >
              {work.sourceName}
            </Link>
            {work.institutionIds.length > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {work.institutionIds.map((id, index) => (
                    <span key={id}>
                      <Link
                        href={institutionById.has(id) ? `/institutions/${id}` : /^institution-i\d+$/i.test(id) ? `https://openalex.org/${id.replace("institution-", "").toUpperCase()}` : work.originalUrl ?? `/institutions/${id}`}
                        className="transition-colors hover:text-orange-hover"
                      >
                        {work.institutionNames[index]}
                      </Link>
                      {index < work.institutionIds.length - 1 ? "; " : ""}
                    </span>
                  ))}
                </span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>{t.languages[work.language]}</span>
          </div>

          <p className="mt-3 line-clamp-3 text-[14px] leading-6 text-muted">{work.abstract}</p>

          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            {work.doi ? (
              <span className="font-mono text-[11px] text-muted">DOI: {work.doi}</span>
            ) : (
              <span className="text-muted">{t.workCard.noDoi}</span>
            )}
            {work.originalUrl ? (
              <a
                href={work.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t.workCard.openSourceAria}: ${work.title}`}
                className="inline-flex items-center gap-1 font-medium text-orange-hover transition-colors hover:text-orange"
              >
                {t.workCard.originalSource}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link href={`/works/${work.id}`} className="btn btn-primary btn-sm">
              {t.workCard.viewPublication}
            </Link>
            {work.doi ? (
              <a
                href={`https://doi.org/${work.doi}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
              >
                {t.workCard.viewDoi}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            <Link href={relatedHref} className="btn btn-outline btn-sm">
              {t.workCard.relatedWorks}
            </Link>
            <SaveButton
              workId={work.id}
              labels={t.workCard}
              title={work.title}
              authors={work.authors.map((author) => author.name).join(", ")}
              year={work.year}
              url={work.originalUrl ?? null}
              abstract={work.abstract}
              doi={work.doi}
              sourceId={work.sourceId}
              sourceName={work.sourceName}
            />
          </div>
        </div>

        <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end sm:pt-0.5">
          <div
            title={format(t.workCard.citedBy, { count: work.citedByCount })}
            className="min-w-[74px] rounded-md border border-line bg-soft px-3 py-2.5 text-right"
          >
            <div className="text-xl font-semibold leading-none tabular-nums text-ink">
              {work.citedByCount}
            </div>
            <div className="mt-1.5 text-[10px] uppercase leading-none tracking-[0.08em] text-muted">
              {citationsLabel}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
