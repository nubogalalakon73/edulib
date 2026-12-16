import Link from "next/link";
import { ExternalLink, MapPin } from "lucide-react";
import { OaiBadge } from "@/components/badges";
import type { Dictionary } from "@/lib/dictionaries";
import { compactNumber } from "@/lib/i18n";
import { institutionById } from "@/lib/data";
import type { Institution, Locale, Repository } from "@/lib/types";

function monogramOf(shortName: string): string {
  const parts = shortName.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return parts
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }
  if (shortName.length <= 5) return shortName.toUpperCase();
  return shortName.slice(0, 3).toUpperCase();
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function RepositoryItem({
  repository,
  locale,
  t,
  institution: institutionProp,
}: {
  repository: Repository;
  locale: Locale;
  t: Dictionary;
  institution?: Institution | null;
}) {
  const institution =
    institutionProp ?? institutionById.get(repository.institutionId) ?? null;

  return (
    <article className="border-b border-line py-7 first:pt-0 last:border-b-0">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-line bg-soft text-[11px] font-bold tracking-[0.02em] text-ink"
          >
            {monogramOf(institution?.shortName ?? "EDU")}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted">
              <span className="inline-flex items-center rounded border border-line bg-soft px-2 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-charcoal">
                {t.institutionTypes[repository.institutionType]}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {repository.city}, {repository.province}
              </span>
              <OaiBadge status={repository.oaiPmh.status} t={t} />
            </div>

            <h2 className="mt-2 text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink">
              <Link
                href={`/repositories/${repository.slug}`}
                className="transition-colors hover:text-orange-hover"
              >
                {institution?.name ?? repository.repositoryName}
              </Link>
            </h2>
            <p className="mt-0.5 text-sm font-medium text-charcoal">{repository.repositoryName}</p>
            <p className="mt-2 max-w-3xl text-[13.5px] leading-6 text-muted">
              {repository.description[locale]}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {repository.subjects.map((subject) => (
                <Link
                  key={subject}
                  href={`/repositories?subject=${encodeURIComponent(subject)}`}
                  className="chip"
                >
                  {t.fields[subject]}
                </Link>
              ))}
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
              <a
                href={repository.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-orange-hover transition-colors hover:text-orange"
              >
                {hostOf(repository.url)}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <span>
                {t.repoDetail.software}: <span className="text-charcoal">{repository.software}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-row flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-4 lg:w-[220px] lg:flex-col lg:items-stretch lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div className="min-w-[110px] lg:text-right">
            <div className="text-2xl font-semibold leading-none tabular-nums tracking-[-0.02em] text-ink">
              {compactNumber(repository.publicationsCount, locale)}
            </div>
            <div className="mt-1.5 text-[11px] leading-4 text-muted">
              {t.repoDirectory.publications}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:flex-col">
            <a
              href={repository.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm w-full"
            >
              {t.common.visitRepository}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <Link
              href={`/repositories/${repository.slug}#publications`}
              className="btn btn-primary btn-sm w-full"
            >
              {t.common.explorePublications}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
