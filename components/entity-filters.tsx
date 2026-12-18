import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { FiltersAutoOpen } from "@/components/filters-auto-open";
import { FilterCheckbox, FilterSection } from "@/components/filter-controls";
import type { Dictionary } from "@/lib/dictionaries";
import { compactHref, paramValues } from "@/lib/queries";
import type { SearchParams } from "@/lib/types";

export interface EntityFilterGroup {
  name: string;
  title: string;
  items: Array<{ value: string; label: string; count?: number }>;
}

interface EntityFiltersProps {
  params: SearchParams;
  action: string;
  hidden: Record<string, string | undefined>;
  clearHref: string;
  groups: EntityFilterGroup[];
  t: Dictionary;
}

function part(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function EntityFilters({ params, action, hidden, clearHref, groups, t }: EntityFiltersProps) {
  const active = groups.reduce((sum, group) => sum + paramValues(params, group.name).length, 0);
  return (
    <>
      <FiltersAutoOpen forceOpen={active > 0} />
      <details className="filters-details group rounded-lg border border-line bg-white lg:sticky lg:top-[5.25rem] lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:rounded-none lg:border-0 lg:bg-transparent">
        <summary className="flex cursor-pointer items-center justify-between px-4 py-3.5 lg:hidden">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-orange-hover" aria-hidden="true" />
            {t.common.filters}
            {active > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[10px] font-semibold tabular-nums text-white">
                {active}
              </span>
            ) : null}
          </span>
          <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>

        <div className="filters-body border-t border-line px-4 pb-3 lg:border-t-0 lg:px-0 lg:pb-0 lg:pr-1">
          <AutoSubmitForm action={action} hidden={hidden}>
            <div className="flex items-center justify-between pb-1 pt-4 lg:border-b lg:border-ink lg:pb-3 lg:pt-0">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink font-heading">
                <SlidersHorizontal className="hidden h-4 w-4 text-orange-hover lg:block" aria-hidden="true" />
                {t.common.filters}
                {active > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[10px] font-semibold tabular-nums text-white">
                    {active}
                  </span>
                ) : null}
              </h2>
              {active > 0 ? (
                <Link href={clearHref} className="text-xs font-medium text-orange-hover transition-colors hover:text-orange">
                  {t.common.clearAll}
                </Link>
              ) : null}
            </div>

            {groups.map((group) => {
              const selected = paramValues(params, group.name);
              return (
                <FilterSection key={group.name} title={group.title}>
                  {group.items.map((item) => (
                    <FilterCheckbox
                      key={item.value}
                      id={`ef-${group.name}-${part(item.value)}`}
                      name={group.name}
                      value={item.value}
                      label={item.label}
                      count={item.count}
                      defaultChecked={selected.includes(item.value)}
                    />
                  ))}
                </FilterSection>
              );
            })}

            <noscript>
              <button type="submit" className="btn btn-dark btn-sm mt-4 w-full">
                {t.common.apply}
              </button>
            </noscript>
          </AutoSubmitForm>
        </div>
      </details>
    </>
  );
}

export function buildEntityFilterHref(
  q: string,
  category: string,
  params: SearchParams,
): string {
  return compactHref("/search", {
    q: q || undefined,
    type: category,
    sort: paramValues(params, "sort")[0] || undefined,
  });
}
