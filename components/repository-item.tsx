import Link from "next/link";
import { ExternalLink, MapPin } from "lucide-react";
import { OaiBadge } from "@/components/badges";
import type { Dictionary } from "@/lib/dictionaries";
import { compactNumber, formatDate } from "@/lib/i18n";
import { institutionById } from "@/lib/data";
import { getReferenceWindow } from "@/lib/reference-policy";
import { knownMetadata, referencePublicationCount, repositoryIndexUrl, repositoryLocation, repositoryWebsiteUrl } from "@/lib/repositories/metadata";
import type { Institution, Locale, Repository } from "@/lib/types";

function monogram(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

export function RepositoryItem({ repository, locale, t, institution: institutionProp }: {
  repository: Repository;
  locale: Locale;
  t: Dictionary;
  institution?: Institution | null;
}) {
  const institution = institutionProp ?? institutionById.get(repository.institutionId) ?? null;
  const location = repositoryLocation(repository, locale);
  const website = repositoryWebsiteUrl(repository);
  const index = repositoryIndexUrl(repository);
  const count = referencePublicationCount(repository);
  const window = getReferenceWindow();
  const id = locale === "id";
  const visit = website ? (id ? "Buka situs sumber" : "Visit source website") : (id ? "Lihat profil OpenAlex" : "View OpenAlex profile");
  const description = repository.description[locale];
  const genericDescription = /^(Metadata repositori dari OpenAlex|Repository metadata from OpenAlex)/.test(description);

  return (
    <article className="border-b border-line py-6 first:pt-0 last:border-b-0" data-repository-id={repository.id}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-line bg-soft text-[11px] font-bold tracking-[0.02em] text-ink">
            {monogram(institution?.name ?? repository.institutionName ?? repository.repositoryName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted">
              <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                {t.institutionTypes[repository.institutionType]}
              </span>
              {location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{location}</span> : null}
              <OaiBadge status={repository.oaiPmh.status} t={t} />
            </div>
            <h2 className="mt-2 text-[18px] font-bold leading-snug tracking-[-0.03em] text-ink font-heading">
              <Link href={`/repositories/${repository.slug}`} className="transition-colors hover:text-orange-hover">{institution?.name ?? repository.institutionName ?? repository.repositoryName}</Link>
            </h2>
            <p className="mt-1 font-heading text-sm font-bold tracking-[-0.02em] text-charcoal" data-heading-subtitle="repository">{repository.repositoryName}</p>
            {!genericDescription && description ? <p className="mt-2 max-w-3xl text-[13.5px] leading-6 text-muted">{description}</p> : null}
            {repository.subjects.length ? <div className="mt-3 flex flex-wrap gap-1.5">{repository.subjects.map(subject => <Link key={subject} href={`/repositories?subject=${encodeURIComponent(subject)}`} className="chip">{t.fields[subject]}</Link>)}</div> : null}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
              {website ? <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all font-medium text-orange-hover hover:text-orange">{new URL(website).hostname.replace(/^www\./, "")}<ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" /></a> : null}
              {index ? <a href={index} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-orange-hover">{id ? "Metadata OpenAlex" : "OpenAlex metadata"}<ExternalLink className="h-3 w-3" aria-hidden="true" /></a> : null}
              {knownMetadata(repository.software) ? <span>{t.repoDetail.software}: {repository.software}</span> : null}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-row flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-4 lg:w-[220px] lg:flex-col lg:items-stretch lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div className="min-w-[110px] lg:text-right" data-count-window={window.label} data-reference-count={count ?? "unavailable"}>
            <div className="text-2xl font-semibold leading-none tabular-nums tracking-[-0.02em] text-ink">{count === null ? "—" : compactNumber(count, locale)}</div>
            <div className="mt-1.5 text-[11px] leading-4 text-muted">{id ? "metadata publikasi" : "publication records"} {window.label}</div>
            <div className="mt-1 text-[10px] leading-4 text-muted">{count === null ? (id ? "Hitungan rentang ini belum tersedia" : "Count unavailable for this period") : repository.referencePublications?.source === "database" ? (id ? "katalog Supabase" : "Supabase catalogue") : "indeks OpenAlex"}</div>
            {count !== null && repository.referencePublications?.checkedAt ? <div className="mt-0.5 text-[10px] text-muted">{id ? "Diambil" : "Retrieved"} {formatDate(repository.referencePublications.checkedAt, locale)}</div> : null}
          </div>
          <div className="flex flex-wrap gap-2 lg:flex-col">
            {website || index ? <a href={website ?? index!} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm w-full">{visit}<ExternalLink className="h-3 w-3" aria-hidden="true" /></a> : <span className="text-xs text-muted">{id ? "Alamat belum tersedia" : "Website unavailable"}</span>}
            <Link href={`/repositories/${repository.slug}#publications`} className="btn btn-primary btn-sm w-full">{t.common.explorePublications}</Link>
          </div>
        </div>
      </div>
    </article>
  );
}
