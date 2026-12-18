import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface FilterCheckboxProps {
  id: string;
  name: string;
  value: string;
  label: string;
  count?: number;
  defaultChecked?: boolean;
}

export function FilterCheckbox({
  id,
  name,
  value,
  label,
  count,
  defaultChecked,
}: FilterCheckboxProps) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start justify-between gap-3 text-[13px] leading-5 text-charcoal transition-colors hover:text-orange-hover"
    >
      <span className="flex min-w-0 items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          name={name}
          value={value}
          defaultChecked={defaultChecked}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-orange focus:ring-2 focus:ring-orange/30"
        />
        <span className="break-words">{label}</span>
      </span>
      {typeof count === "number" && count > 0 ? (
        <span className="shrink-0 pt-px text-[11px] tabular-nums text-muted">{count}</span>
      ) : null}
    </label>
  );
}

export function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-5 first:pt-1 last:border-b-0">
      <h3 className="text-[13px] font-bold leading-5 text-ink font-heading">{title}</h3>
      <div className="mt-3 space-y-2.5">{children}</div>
    </section>
  );
}

export function FilterShowMore({
  moreLabel,
  lessLabel,
  children,
}: {
  moreLabel: string;
  lessLabel: string;
  children: ReactNode;
}) {
  return (
    <details className="group/more pt-0.5">
      <summary className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-orange-hover transition-colors hover:text-orange">
        <span className="group-open/more:hidden">{moreLabel}</span>
        <span className="hidden group-open/more:inline">{lessLabel}</span>
        <ChevronDown
          className="h-3.5 w-3.5 transition-transform group-open/more:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="mt-3 space-y-2.5">{children}</div>
    </details>
  );
}
