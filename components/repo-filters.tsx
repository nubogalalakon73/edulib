import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { FiltersAutoOpen } from "@/components/filters-auto-open";
import { FilterCheckbox, FilterSection, FilterShowMore } from "@/components/filter-controls";
import type { Dictionary } from "@/lib/dictionaries";
import { format } from "@/lib/i18n";
import { getReferenceWindow } from "@/lib/reference-policy";
import { countryLabel, knownMetadata, provinceLabel } from "@/lib/repositories/metadata";
import { compactHref, paramOne, type RepositorySearchResult } from "@/lib/queries";
import type { FieldKey, InstitutionType, Locale, SearchParams, SizeBucket } from "@/lib/types";

interface Item { value: string; label: string; count: number; }
interface Group { name: string; title: string; items: Item[]; selected: string[]; initial?: number; }
const part = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function FacetGroup({ group, t }: { group: Group; t: Dictionary }) {
  const render = (item: Item) => <FilterCheckbox key={item.value} id={`rf-${group.name}-${part(item.value)}`} name={group.name} value={item.value} label={item.label} count={item.count} defaultChecked={group.selected.includes(item.value)} />;
  const initial = group.initial ?? 99;
  return <>{group.items.slice(0, initial).map(render)}{group.items.length > initial ? <FilterShowMore moreLabel={format(t.filters.showAll, { count: group.items.length })} lessLabel={t.filters.showLess}>{group.items.slice(initial).map(render)}</FilterShowMore> : null}</>;
}

export function RepoFilters({ params, result, t, locale = "id" }: {
  params: SearchParams;
  result: RepositorySearchResult;
  t: Dictionary;
  locale?: Locale;
}) {
  const { filters: f, facets, activeFilterCount: active } = result;
  const groups: Group[] = [
    { name: "type", title: t.filters.institutionType, selected: f.types, items: facets.types.map(v => ({ ...v, label: t.institutionTypes[v.value as InstitutionType] ?? v.value })) },
    { name: "oai", title: t.filters.oaiAvailability, selected: f.oai, items: facets.oai.some(v => v.value === "available" || v.value === "unavailable") ? facets.oai.map(v => ({ ...v, label: v.value === "available" ? t.repoDirectory.oaiAvailable : v.value === "unavailable" ? t.repoDirectory.oaiUnavailable : t.repoDirectory.oaiUnknown })) : [] },
    { name: "province", title: t.filters.province, selected: f.provinces, initial: 7, items: facets.provinces.filter(v => knownMetadata(v.value)).map(v => ({ ...v, label: provinceLabel(v.value, locale) })) },
    { name: "country", title: t.filters.country, selected: f.countries, items: facets.countries.filter(v => knownMetadata(v.value)).map(v => ({ ...v, label: countryLabel(v.value, locale) })) },
    { name: "subject", title: t.filters.subjectArea, selected: f.subjects, initial: 8, items: facets.subjects.map(v => ({ ...v, label: t.fields[v.value as FieldKey] ?? v.value })) },
    { name: "software", title: t.filters.repositorySoftware, selected: f.software, items: facets.software.filter(v => knownMetadata(v.value)).map(v => ({ ...v, label: v.value })) },
    { name: "size", title: `${t.filters.publicationCount} (${getReferenceWindow().label})`, selected: f.sizes, items: facets.sizes.map(v => ({ ...v, label: t.sizeBuckets[v.value as SizeBucket] ?? v.value })) },
  ];
  const visible = groups.map(group => ({ ...group, items: group.items.filter(v => v.value.trim() && v.label.trim() && v.count > 0) })).filter(group => group.items.length);
  return (
    <>
      <FiltersAutoOpen forceOpen={active > 0} />
      <details className="filters-details group rounded-lg border border-line bg-white lg:sticky lg:top-[5.25rem] lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:rounded-none lg:border-0 lg:bg-transparent">
        <summary className="flex cursor-pointer items-center justify-between px-4 py-3.5 lg:hidden"><span className="flex items-center gap-2 text-sm font-semibold text-ink"><SlidersHorizontal className="h-4 w-4 text-orange-hover" aria-hidden="true" />{t.common.filters}{active > 0 ? <span className="rounded-full bg-ink px-1.5 text-[10px] text-white">{active}</span> : null}</span><ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
        <div className="filters-body border-t border-line px-4 pb-3 lg:border-t-0 lg:px-0 lg:pb-0 lg:pr-1">
          <AutoSubmitForm action="/repositories" hidden={{ q: result.q || undefined, sort: paramOne(params, "sort") || undefined }}>
            <div className="flex items-center justify-between pb-1 pt-4 lg:border-b lg:border-ink lg:pb-3 lg:pt-0">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink font-heading"><SlidersHorizontal className="hidden h-4 w-4 text-orange-hover lg:block" aria-hidden="true" />{t.common.filters}{active > 0 ? <span className="rounded-full bg-ink px-1.5 text-[10px] text-white">{active}</span> : null}</h2>
              {active > 0 ? <Link href={compactHref("/repositories", { q: result.q || undefined })} className="text-xs font-medium text-orange-hover hover:text-orange">{t.common.clearAll}</Link> : null}
            </div>
            {visible.map(group => <FilterSection key={group.name} title={group.title}><FacetGroup group={group} t={t} /></FilterSection>)}
            {!visible.length ? <p className="py-4 text-xs text-muted">{locale === "id" ? "Belum ada metadata filter yang tersedia." : "No filter metadata is available."}</p> : null}
            <noscript><button type="submit" className="btn btn-dark btn-sm mt-4 w-full">{t.common.apply}</button></noscript>
          </AutoSubmitForm>
        </div>
      </details>
    </>
  );
}
