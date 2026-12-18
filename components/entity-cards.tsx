import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";
import {
  getAuthorCitations,
  getAuthorWorks,
  getInstitutionAuthors,
  getInstitutionWorks,
  getSourceCitations,
  getSourceWorks,
  institutionById,
} from "@/lib/data";
import { initials, unitLabel } from "@/lib/i18n";
import type { Author, Institution, Source } from "@/lib/types";

function Monogram({ text, tone = "light" }: { text: string; tone?: "light" | "dark" }) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border text-xs font-bold tracking-wide ${
        tone === "dark"
          ? "border-ink bg-ink text-white"
          : "border-line bg-soft text-ink"
      }`}
    >
      {text}
    </div>
  );
}

export function AuthorResultCard({ author, t, locale = "id" }: { author: Author; t: Dictionary; locale?: "en" | "id" }) {
  const worksCount = getAuthorWorks(author.id).length;
  const citations = getAuthorCitations(author.id);
  const live = author.indexWorksCount !== undefined;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  return (
    <article className="border-b border-line py-6 first:pt-0 last:border-b-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <Monogram text={initials(author.name)} tone="dark" />
          <div className="min-w-0">
            <h3 className="text-[17px] font-bold leading-snug font-heading">
              <Link href={`/authors/${author.id}`} className="transition-colors hover:text-orange-hover">
                {author.name}
              </Link>
            </h3>
            <p className="mt-1 text-xs leading-5 text-muted">
              {author.orcid ? (
                <>
                  <span className="font-medium text-charcoal">ORCID</span> {author.orcid}
                </>
              ) : null}
              {author.orcid && author.affiliationIds.length > 0 ? <span aria-hidden="true"> · </span> : null}
              {author.affiliationIds.map((id, index) => (
                <span key={id}>
                  <Link href={`/institutions/${id}`} className="transition-colors hover:text-orange-hover">
                    {author.affiliationNames?.[index] ?? institutionById.get(id)?.name ?? id}
                  </Link>
                  {index < author.affiliationIds.length - 1 ? "; " : ""}
                </span>
              ))}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {author.topics.map((topic) => (
                <span key={topic} className="chip cursor-default hover:border-line hover:text-charcoal">
                  {topic}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              {live ? (
                <>
                  <span className="font-semibold tabular-nums text-charcoal">
                    {(author.indexWorksCount ?? 0).toLocaleString(numberLocale)}
                  </span>{" "}
                  {locale === "id" ? "publikasi" : "works"} · OpenAlex ({locale === "id" ? "semua tahun" : "all years"})
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold tabular-nums text-charcoal">
                    {(author.indexCitedByCount ?? 0).toLocaleString(numberLocale)}
                  </span>{" "}
                  {locale === "id" ? "sitasi" : "citations"} · OpenAlex
                </>
              ) : (
                <>
                  <span className="font-semibold tabular-nums text-charcoal">{worksCount}</span>{" "}
                  {unitLabel(t, "works", worksCount)}
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold tabular-nums text-charcoal">{citations}</span>{" "}
                  {unitLabel(t, "citations", citations)}
                </>
              )}
            </p>
          </div>
        </div>
        <Link href={`/authors/${author.id}`} className="btn btn-outline btn-sm self-start">
          {t.common.viewProfile}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function SourceResultCard({ source, t, locale = "id", sintaRank }: { source: Source; t: Dictionary; locale?: "en" | "id"; sintaRank?: string | null }) {
  const worksCount = getSourceWorks(source.id).length;
  const citations = getSourceCitations(source.id);
  const live = source.indexWorksCount !== undefined;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  return (
    <article className="border-b border-line py-6 first:pt-0 last:border-b-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <Monogram text="J" />
          <div className="min-w-0">
            <h3 className="text-[17px] font-bold leading-snug font-heading">
              <Link href={`/sources/${source.id}`} className="transition-colors hover:text-orange-hover">
                {source.name}
              </Link>
            </h3>
            <p className="mt-1 text-xs leading-5 text-muted">
              {t.sourceDetail.issn} {source.issn}
              <span aria-hidden="true"> · </span>
              {t.sourceDetail.eissn} {source.eissn}
              <span aria-hidden="true"> · </span>
              {source.publisher}
              {sintaRank ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="inline-flex items-center rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Sinta {sintaRank}
                  </span>
                </>
              ) : null}
            </p>
            <p className="mt-2 line-clamp-2 max-w-2xl text-[13.5px] leading-6 text-muted">
              {source.description.en}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="chip cursor-default hover:border-line hover:text-charcoal">
                {t.fields[source.field]}
              </span>
              <span className="inline-flex items-center rounded border border-orange/30 bg-orange-tint px-2 py-0.5 text-[11px] font-medium leading-5 text-charcoal">
                {t.sourceOa[source.openAccess]}
              </span>
            </div>
            <p className="mt-3 text-xs text-muted">
              {live ? (
                <>
                  <span className="font-semibold tabular-nums text-charcoal">
                    {(source.indexWorksCount ?? 0).toLocaleString(numberLocale)}
                  </span>{" "}
                  {locale === "id" ? "publikasi" : "works"} · OpenAlex ({locale === "id" ? "semua tahun" : "all years"})
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold tabular-nums text-charcoal">
                    {(source.indexCitedByCount ?? 0).toLocaleString(numberLocale)}
                  </span>{" "}
                  {locale === "id" ? "sitasi" : "citations"} · OpenAlex
                </>
              ) : (
                <>
                  <span className="font-semibold tabular-nums text-charcoal">{worksCount}</span>{" "}
                  {unitLabel(t, "works", worksCount)}
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold tabular-nums text-charcoal">{citations}</span>{" "}
                  {unitLabel(t, "citations", citations)}
                </>
              )}
            </p>
          </div>
        </div>
        <Link href={`/sources/${source.id}`} className="btn btn-outline btn-sm self-start">
          {t.common.viewJournal}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function InstitutionResultCard({ institution, t, locale = "id" }: { institution: Institution; t: Dictionary; locale?: "en" | "id" }) {
  const worksCount = getInstitutionWorks(institution.id).length;
  const authorsCount = getInstitutionAuthors(institution.id).length;
  const live = institution.indexWorksCount !== undefined;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  return (
    <article className="border-b border-line py-6 first:pt-0 last:border-b-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <Monogram text={institution.shortName.slice(0, 3).toUpperCase()} />
          <div className="min-w-0">
            <h3 className="text-[17px] font-bold leading-snug font-heading">
              <Link href={`/institutions/${institution.id}`} className="transition-colors hover:text-orange-hover">
                {institution.name}
              </Link>
            </h3>
            <p className="mt-1 text-xs leading-5 text-muted">
              {t.institutionTypes[institution.type]}
              {institution.city || institution.province ? (
                <>
                  <span aria-hidden="true"> · </span>
                  {institution.city}
                  {institution.province ? `, ${institution.province}` : ""}
                </>
              ) : null}
              {institution.country ? (
                <>
                  <span aria-hidden="true"> · </span>
                  {institution.country}
                </>
              ) : null}
            </p>
            <p className="mt-2 line-clamp-2 max-w-2xl text-[13.5px] leading-6 text-muted">
              {institution.description.en}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {institution.fieldKeys.map((field) => (
                <span key={field} className="chip cursor-default hover:border-line hover:text-charcoal">
                  {t.fields[field]}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              {live ? (
                <>
                  <span className="font-semibold tabular-nums text-charcoal">
                    {(institution.indexWorksCount ?? 0).toLocaleString(numberLocale)}
                  </span>{" "}
                  {locale === "id" ? "publikasi" : "works"} · OpenAlex ({locale === "id" ? "semua tahun" : "all years"})
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold tabular-nums text-charcoal">
                    {(institution.indexCitedByCount ?? 0).toLocaleString(numberLocale)}
                  </span>{" "}
                  {locale === "id" ? "sitasi" : "citations"} · OpenAlex
                </>
              ) : (
                <>
                  <span className="font-semibold tabular-nums text-charcoal">{worksCount}</span>{" "}
                  {unitLabel(t, "works", worksCount)}
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold tabular-nums text-charcoal">{authorsCount}</span>{" "}
                  {unitLabel(t, "authors", authorsCount)}
                </>
              )}
            </p>
          </div>
        </div>
        <Link href={`/institutions/${institution.id}`} className="btn btn-outline btn-sm self-start">
          {t.common.viewInstitution}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

