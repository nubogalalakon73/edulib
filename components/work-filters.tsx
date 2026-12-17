import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { FiltersAutoOpen } from "@/components/filters-auto-open";
import { FilterCheckbox, FilterSection, FilterShowMore } from "@/components/filter-controls";
import type { Dictionary } from "@/lib/dictionaries";
import { institutionById, sourceById } from "@/lib/data";
import { format } from "@/lib/i18n";
import { compactHref, type WorkSearchResult } from "@/lib/queries";
import type { FieldKey, SearchParams, WorkType } from "@/lib/types";

interface FacetItem {
  value: string;
  label: string;
  count: number;
}

function idPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function FacetGroup({
  idPrefix,
  name,
  items,
  selected,
  t,
  initial = 99,
}: {
  idPrefix: string;
  name: string;
  items: FacetItem[];
  selected: string[];
  t: Dictionary;
  initial?: number;
}) {
  const renderItem = (item: FacetItem) => (
    <FilterCheckbox
      key={item.value}
      id={`${idPrefix}-${name}-${idPart(item.value)}`}
      name={name}
      value={item.value}
      label={item.label}
      count={item.count}
      defaultChecked={selected.includes(item.value)}
    />
  );
  const first = items.slice(0, initial);
  const rest = items.slice(initial);

  return (
    <>
      {first.map(renderItem)}
      {rest.length > 0 ? (
        <FilterShowMore
          moreLabel={format(t.filters.showAll, { count: items.length })}
          lessLabel={t.filters.showLess}
        >
          {rest.map(renderItem)}
        </FilterShowMore>
      ) : null}
    </>
  );
}

export function WorkFilters({
  params,
  result,
  t,
}: {
  params: SearchParams;
  result: WorkSearchResult;
  t: Dictionary;
}) {
  const filters = result.filters;
  const facets = result.facets;
  const clearHref = compactHref("/search", { q: result.q || undefined, type: "works" });
  const hidden = {
    q: result.q || undefined,
    type: "works",
    sort: result.sort !== "relevance" ? result.sort : undefined,
  };
  const active = result.activeFilterCount;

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
        <ChevronDown
          className="h-4 w-4 text-muted transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="filters-body border-t border-line px-4 pb-3 lg:border-t-0 lg:px-0 lg:pb-0 lg:pr-1">
        <AutoSubmitForm action="/search" hidden={hidden}>
          <div className="flex items-center justify-between pb-1 pt-4 lg:border-b lg:border-ink lg:pb-3 lg:pt-0">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink font-heading">
              <SlidersHorizontal
                className="hidden h-4 w-4 text-orange-hover lg:block"
                aria-hidden="true"
              />
              {t.common.filters}
              {active > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[10px] font-semibold tabular-nums text-white">
                  {active}
                </span>
              ) : null}
            </h2>
            {active > 0 ? (
              <Link
                href={clearHref}
                className="text-xs font-medium text-orange-hover transition-colors hover:text-orange"
              >
                {t.common.clearAll}
              </Link>
            ) : null}
          </div>

          <FilterSection title={t.filters.publicationYear}>
            <FacetGroup
              idPrefix="wf"
              name="year"
              items={facets.years.map((facet) => ({
                value: facet.value,
                label: facet.value,
                count: facet.count,
              }))}
              selected={filters.years}
              t={t}
            />
          </FilterSection>

          <FilterSection title={t.filters.publicationType}>
            <FacetGroup
              idPrefix="wf"
              name="ptype"
              items={facets.types.map((facet) => ({
                value: facet.value,
                label: t.workTypes[facet.value as WorkType] ?? facet.value,
                count: facet.count,
              }))}
              selected={filters.types}
              t={t}
            />
          </FilterSection>

          <FilterSection title={t.filters.openAccess}>
            <FilterCheckbox
              id="wf-oa-only"
              name="oa"
              value="1"
              label={t.filters.oaOnly}
              count={facets.oaOpen}
              defaultChecked={filters.oaOnly}
            />
          </FilterSection>

          <FilterSection title={t.filters.institution}>
            <FacetGroup
              idPrefix="wf"
              name="institution"
              items={facets.institutions.map((facet) => ({
                value: facet.value,
                label: institutionById.get(facet.value)?.name ?? facet.value,
                count: facet.count,
              }))}
              selected={filters.institutions}
              t={t}
              initial={8}
            />
          </FilterSection>

          <FilterSection title={t.filters.country}>
            <FacetGroup
              idPrefix="wf"
              name="country"
              items={facets.countries.map((facet) => ({
                value: facet.value,
                label: facet.value,
                count: facet.count,
              }))}
              selected={filters.countries}
              t={t}
            />
          </FilterSection>

          <FilterSection title={t.filters.researchField}>
            <FacetGroup
              idPrefix="wf"
              name="field"
              items={facets.fields.map((facet) => ({
                value: facet.value,
                label: t.fields[facet.value as FieldKey] ?? facet.value,
                count: facet.count,
              }))}
              selected={filters.fields}
              t={t}
              initial={8}
            />
          </FilterSection>

          <FilterSection title={t.filters.journal}>
            <FacetGroup
              idPrefix="wf"
              name="source"
              items={facets.sources.map((facet) => ({
                value: facet.value,
                label: sourceById.get(facet.value)?.name ?? facet.value,
                count: facet.count,
              }))}
              selected={filters.sources}
              t={t}
              initial={6}
            />
          </FilterSection>

          <FilterSection title={t.filters.language}>
            <FacetGroup
              idPrefix="wf"
              name="language"
              items={facets.languages.map((facet) => ({
                value: facet.value,
                label: t.languages[facet.value as "en" | "id"] ?? facet.value,
                count: facet.count,
              }))}
              selected={filters.languages}
              t={t}
            />
          </FilterSection>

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
