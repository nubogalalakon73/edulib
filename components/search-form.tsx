import Link from "next/link";
import { Search } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/types";
import { HOME_TOPICS, HOME_TOPIC_LABEL } from "@/lib/home-topics";

const HOME_CATEGORIES = ["works", "theses", "authors", "sources", "institutions", "repositories"] as const;

const THESES_LABEL: Record<Locale, string> = { id: "Skripsi", en: "Theses" };

export function HomeSearchForm({
  t,
  defaultType = "works",
  locale = "id",
}: {
  t: Dictionary;
  defaultType?: string;
  locale?: Locale;
}) {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      aria-label={t.common.searchAria}
      className="mx-auto w-full max-w-4xl text-left"
    >
      <div className="rounded-lg border border-ink bg-white p-1.5 shadow-card focus-within:ring-2 focus-within:ring-orange/25">
        <div className="flex flex-col gap-1.5 sm:flex-row">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-5 w-5 text-muted"
              aria-hidden="true"
            />
            <input
              name="q"
              type="search"
              placeholder={t.common.searchPlaceholder}
              aria-label={t.common.searchAria}
              autoComplete="off"
              className="h-12 w-full rounded-md bg-transparent pl-11 pr-3 text-[15px] text-ink outline-none placeholder:text-muted/80 sm:h-14 sm:text-base"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary h-11 px-7 text-[15px] sm:h-auto sm:min-w-[128px]"
          >
            <Search className="h-4 w-4 sm:hidden" aria-hidden="true" />
            {t.common.search}
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-2">
        <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          {t.home.categoryLabel}
        </span>
        {HOME_CATEGORIES.map((key) => (
          <label key={key} className="cursor-pointer">
            <input
              type="radio"
              name="type"
              value={key}
              defaultChecked={key === defaultType}
              className="peer sr-only"
            />
            <span className="inline-flex items-center rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-charcoal transition-colors hover:border-orange peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-orange peer-focus-visible:ring-offset-2">
              {key === "theses" ? THESES_LABEL[locale] : t.categories[key]}
            </span>
          </label>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-2">
        <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          {HOME_TOPIC_LABEL[locale]}
        </span>
        {HOME_TOPICS[locale].map((topic) => (
          <Link
            key={topic.query}
            href={`/search?q=${encodeURIComponent(topic.query)}&type=works`}
            className="inline-flex items-center rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-charcoal transition-colors hover:border-orange hover:text-orange-hover"
          >
            {topic.label}
          </Link>
        ))}
      </div>
    </form>
  );
}

interface CompactSearchFormProps {
  action: string;
  defaultValue?: string;
  placeholder: string;
  buttonLabel: string;
  ariaLabel: string;
  hidden?: Record<string, string | undefined>;
  className?: string;
}

export function CompactSearchForm({
  action,
  defaultValue = "",
  placeholder,
  buttonLabel,
  ariaLabel,
  hidden = {},
  className = "",
}: CompactSearchFormProps) {
  return (
    <form
      action={action}
      method="get"
      role="search"
      aria-label={ariaLabel}
      className={`flex w-full items-center gap-2 ${className}`}
    >
      {Object.entries(hidden).map(([key, value]) =>
        value ? <input key={key} type="hidden" name={key} value={value} /> : null,
      )}
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          defaultValue={defaultValue}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          className="h-11 w-full rounded-md border border-line bg-white pl-10 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-muted/80 focus:border-orange focus:ring-2 focus:ring-orange/20"
        />
      </div>
      <button type="submit" className="btn btn-primary h-11 shrink-0 px-5 text-sm">
        {buttonLabel}
      </button>
    </form>
  );
}
