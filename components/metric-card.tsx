import type { ReactNode } from "react";

export function MetricGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{children}</div>;
}

export function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-md border border-line bg-white px-4 py-4">
      <div className="text-[11px] font-semibold uppercase leading-4 tracking-[0.1em] text-muted">
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold leading-none tabular-nums tracking-[-0.02em] text-ink">
        {value}
      </div>
      {hint ? <div className="mt-2 text-[11px] leading-4 text-muted">{hint}</div> : null}
    </div>
  );
}
