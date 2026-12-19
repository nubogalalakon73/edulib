import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";
import { subfieldLabel } from "@/lib/subfield-labels";
import { ABSTRACT_SNIPPET_CHARS, truncate, type ThesisRecord } from "@/lib/theses";
import type { Locale } from "@/lib/types";

export function DegreeBadge({ record, t }: { record: ThesisRecord; t: Dictionary }) {
  const label = record.degree ? t.theses.degree[record.degree] : t.theses.degree.unknown;
  const title = record.degree && record.degreeSource ? `${label} (${t.theses.degreeFrom[record.degreeSource]})` : label;
  return (
    <span
      title={title}
      className={`inline-flex items-center rounded border px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] ${
        record.degree ? "border-line bg-soft text-charcoal" : "border-dashed border-line text-muted"
      }`}
    >
      {label}
    </span>
  );
}

/** One thesis in a result list: metadata here, full text only at the campus. */
export function ThesisCard({ record, t, locale }: { record: ThesisRecord; t: Dictionary; locale: Locale }) {
  return (
    <article className="border-b border-line py-6 first:pt-0 last:border-b-0" data-thesis-id={record.id}>
      <div className="flex flex-wrap items-center gap-2">
        <DegreeBadge record={record} t={t} />
        {record.campus ? <span className="text-[12px] font-medium text-charcoal">{record.campus}</span> : null}
        {record.subfield ? (
          <span className="text-[12px] text-muted" title={t.theses.majorNote}>
            · {subfieldLabel(record.subfield.id, record.subfield.label, locale)}
          </span>
        ) : null}
      </div>
      <h3 className="mt-2.5 text-pretty text-[18px] font-bold leading-snug tracking-[-0.02em] text-ink font-heading">
        <Link href={`/skripsi/${record.id}`} className="transition-colors hover:text-orange-hover">
          {record.title}
        </Link>
      </h3>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 text-muted">
        <span className="font-semibold tabular-nums text-charcoal">{record.year}</span>
        {record.authors.length ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{record.authors.slice(0, 3).join(", ")}</span>
          </>
        ) : null}
        {record.repositoryName ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{record.repositoryName}</span>
          </>
        ) : null}
      </p>
      {record.abstract ? (
        <p className="mt-2.5 text-pretty text-[13.5px] leading-6 text-charcoal">{truncate(record.abstract, ABSTRACT_SNIPPET_CHARS)}</p>
      ) : null}
      {record.recordUrl ? (
        <a
          href={record.recordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-orange-hover hover:underline"
        >
          {record.linkIsCampus ? t.theses.openRecord : t.theses.openSource}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      ) : null}
    </article>
  );
}
