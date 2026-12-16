"use client";

import { useRouter } from "next/navigation";
import type { SearchParams } from "@/lib/types";

interface SortOption {
  value: string;
  label: string;
}

interface SortSelectProps {
  basePath: string;
  params: SearchParams;
  value: string;
  options: SortOption[];
  label: string;
  paramKey?: string;
}

function buildSortUrl(basePath: string, params: SearchParams, paramKey: string, value: string) {
  const usp = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    if (key === paramKey || key === "page") continue;
    if (Array.isArray(raw)) {
      for (const item of raw) if (item) usp.append(key, item);
    } else if (raw) {
      usp.set(key, raw);
    }
  }
  usp.set(paramKey, value);
  return `${basePath}?${usp.toString()}`;
}

export function SortSelect({
  basePath,
  params,
  value,
  options,
  label,
  paramKey = "sort",
}: SortSelectProps) {
  const router = useRouter();

  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted">
      <span className="whitespace-nowrap">{label}</span>
      <select
        value={value}
        onChange={(event) =>
          router.push(buildSortUrl(basePath, params, paramKey, event.target.value), {
            scroll: false,
          })
        }
        className="select-edu"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
