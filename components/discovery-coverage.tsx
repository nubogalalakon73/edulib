"use client";

import { useEffect, useState } from "react";
import { getReferenceWindow } from "@/lib/reference-policy";
import { COVERAGE_IDS, type CoverageId, type DiscoveryCoverage } from "@/lib/coverage";
import type { Locale } from "@/lib/types";

export function DiscoveryCoverageStats({ initial, locale }: { initial: DiscoveryCoverage; locale: Locale }) {
  const [coverage, setCoverage] = useState(initial);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/discovery/coverage", { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then((data: DiscoveryCoverage | null) => {
        if (!data || data.provider !== "OpenAlex" || data.storedByEdulib !== false || !Array.isArray(data.metrics)) return;
        if (data.metrics.length !== COVERAGE_IDS.length || !COVERAGE_IDS.every(id => data.metrics.some(metric => metric.id === id))) return;
        const window = getReferenceWindow();
        setCoverage({ ...data, metrics: data.metrics.map(metric => ({
          ...metric,
          count: metric.count !== null && Number.isSafeInteger(metric.count) && metric.count >= 0 &&
            ((metric.id !== "works" && metric.id !== "theses") || (metric.fromYear === window.fromYear && metric.toYear === window.toYear))
            ? metric.count : null,
        })) });
      }).catch(() => { /* Keep the genuine, dated server-rendered snapshot. */ });
    return () => controller.abort();
  }, []);

  const id = locale === "id";
  const labels: Record<CoverageId, string> = id
    ? { works: "Publikasi ilmiah", theses: "Skripsi", authors: "Profil penulis", journals: "Jurnal", repositories: "Repositori" }
    : { works: "Scholarly publications", theses: "Theses", authors: "Author profiles", journals: "Journals", repositories: "Repositories" };
  const format = new Intl.NumberFormat(id ? "id-ID" : "en-GB");
  const oldest = coverage.metrics.filter(metric => metric.count !== null).map(metric => metric.checkedAt).sort()[0];
  const retrieved = oldest && !Number.isNaN(new Date(oldest).getTime())
    ? new Intl.DateTimeFormat(id ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(oldest)) : "";

  return (
    <section className="mx-auto mt-8 max-w-5xl" aria-label={id ? "Cakupan indeks OpenAlex" : "OpenAlex index coverage"} data-discovery-coverage="OpenAlex">
      <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-orange-hover">{id ? "Jelajahi cakupan ilmiah global" : "Explore a global scholarly index"}</p>
      <dl className="mt-4 grid grid-cols-2 gap-y-6 border-t border-line pt-6 lg:grid-cols-5 lg:gap-y-0">
        {coverage.metrics.map((metric, index) => (
          <div key={metric.id} className={`min-w-0 px-1 sm:px-3 ${index > 0 ? "lg:border-l lg:border-line" : ""}`} data-coverage-id={metric.id} data-coverage-count={metric.count ?? "unavailable"} data-coverage-scope={metric.scope}>
            <dt className="text-xs font-medium text-charcoal">{labels[metric.id]}</dt>
            <dd className="mt-2">
              <span className="block whitespace-nowrap text-[clamp(1.35rem,3.3vw,2rem)] lg:text-[1.7rem] font-bold leading-none tracking-[-0.045em] text-ink" title={metric.count === null ? undefined : format.format(metric.count)}>{metric.count === null ? "—" : format.format(metric.count)}</span>
              <span className="mt-2 block text-[10px] leading-4 text-muted">{metric.scope === "reference-window" ? `${metric.fromYear}–${metric.toYear}` : (id ? "direktori global" : "global directory")} · OpenAlex</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mx-auto mt-4 max-w-3xl text-[11px] leading-5 text-muted">
        {id ? "Angka adalah cakupan indeks sumber OpenAlex, bukan jumlah data tersimpan di EDULIB. Publikasi dan skripsi memakai batas 5 tahun; direktori penulis, jurnal, dan repositori mencakup semua tahun." : "Figures describe OpenAlex source-index coverage, not records stored in EDULIB. Publications and theses use a five-year window; author, journal and repository directory totals cover all years."}
        {retrieved ? ` ${id ? "Data per" : "As of"} ${retrieved}. ` : " "}
        <a href="/api/discovery/coverage" target="_blank" rel="noopener noreferrer" className="font-medium text-orange-hover underline underline-offset-2">{id ? "Lihat sumber angka" : "View count provenance"}</a>
      </p>
    </section>
  );
}
