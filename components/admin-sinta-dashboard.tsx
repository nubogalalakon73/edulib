"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSpreadsheet, LogOut, Upload } from "lucide-react";

function adminErrorMessage(code: string | undefined, status: number, fallback?: string): string {
  if (code === "unauthorized") return "Sesi tidak valid atau sudah berakhir. Silakan masuk lagi.";
  if (code === "admin_disabled") return "Login admin belum dikonfigurasi (EDULIB_ADMIN_TOKEN).";
  return fallback ?? code ?? `HTTP ${status}`;
}

interface PreviewRow {
  journalName: string;
  issn: string | null;
  eissn: string | null;
  rank: string;
  decreeNumber: string | null;
  decreeYear: number | null;
}

interface PreviewResponse {
  ok: boolean;
  error?: string;
  detail?: string;
  filename?: string;
  sheetName?: string;
  headers?: string[];
  detectedColumns?: string[];
  totalDataRows?: number;
  validRows?: number;
  skipped?: number;
  errors?: string[];
  preview?: PreviewRow[];
}

interface ImportResponse {
  ok: boolean;
  error?: string;
  detail?: string;
  dbCode?: string | null;
  filename?: string;
  totalRows?: number;
  inserted?: number;
  updated?: number;
  skipped?: number;
  errors?: string[];
}

interface SummaryRow {
  journalName: string;
  issn: string | null;
  eissn: string | null;
  rank: string;
  decreeNumber: string | null;
  decreeYear: number | null;
  updatedAt: string | null;
}

interface SummaryRun {
  id: number | string;
  filename?: string;
  total_rows?: number;
  inserted?: number;
  updated?: number;
  skipped?: number;
  created_at?: string;
}

interface SummaryResponse {
  ok: boolean;
  error?: string;
  detail?: string;
  note?: string;
  total?: number;
  byRank?: Array<{ rank: string; count: number }>;
  recentRuns?: SummaryRun[];
  recentRows?: SummaryRow[];
}

async function fetchSummary(): Promise<
  { ok: true; data: SummaryResponse } | { ok: false; error: string }
> {
  try {
    const res = await fetch("/api/admin/sinta?limit=25", { cache: "no-store" });
    const data = (await res.json()) as SummaryResponse;
    if (!res.ok || !data.ok) {
      const base = adminErrorMessage(data.error, res.status, data.note);
      return { ok: false, error: data.detail ? `${base} (${data.detail})` : base };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Gagal memuat ringkasan." };
  }
}

export function AdminSintaDashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  const [busy, setBusy] = useState<"preview" | "import" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError(null);
    const result = await fetchSummary();
    if (result.ok) {
      setSummary(result.data);
    } else {
      setSummary(null);
      setSummaryError(result.error);
    }
    setLoadingSummary(false);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSummary().then((result) => {
      if (!active) return;
      if (result.ok) {
        setSummary(result.data);
        setSummaryError(null);
      } else {
        setSummary(null);
        setSummaryError(result.error);
      }
      setLoadingSummary(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handlePreview(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setUploadError("Pilih berkas Excel/CSV terlebih dahulu.");
      return;
    }
    setBusy("preview");
    setUploadError(null);
    setImportResult(null);
    setPreview(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/sinta/preview", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as PreviewResponse;
      if (!res.ok || !data.ok) {
        setUploadError(adminErrorMessage(data.error, res.status));
        return;
      }
      setPreview(data);
    } catch {
      setUploadError("Gagal membaca berkas.");
    } finally {
      setBusy(null);
    }
  }

  async function handleImport() {
    if (!file) {
      setUploadError("Pilih berkas Excel/CSV terlebih dahulu.");
      return;
    }
    setBusy("import");
    setUploadError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/sinta/import", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as ImportResponse;
      if (!res.ok || !data.ok) {
        const base = adminErrorMessage(data.error, res.status);
        setUploadError(data.detail ? `${base} (${data.detail})` : base);
        return;
      }
      setImportResult(data);
      await loadSummary();
    } catch {
      setUploadError("Gagal mengimpor berkas.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    try {
      await fetch("/api/admin/session", { method: "DELETE" });
    } catch {
      // Cookie tetap dihapus oleh server bila permintaan berhasil.
    }
    router.push("/signin");
    router.refresh();
  }

  return (
    <div className="container-edu py-10 lg:py-14">
      <div className="max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Admin</p>
            <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-[-0.04em] text-ink font-heading">
              Dashboard Akreditasi Jurnal Sinta
            </h1>
            <p className="mt-3 max-w-3xl text-[15px] leading-7 text-charcoal">
              Jalur samping Sinta: unggah tabel akreditasi jurnal dari SK Kementerian (.xlsx,
              .xls, atau .csv). Data disimpan ke PostgreSQL/Supabase dan tidak memanggil API Sinta.
            </p>
          </div>
          <button type="button" onClick={handleSignOut} className="btn btn-outline btn-sm">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Keluar
          </button>
        </div>

        {summaryError ? (
          <p className="mt-4 rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
            Gagal memuat ringkasan: {summaryError}
          </p>
        ) : null}
        {loadingSummary && !summary ? (
          <p className="mt-4 text-[13px] text-muted">Memuat ringkasan data...</p>
        ) : null}

        <section className="mt-8 rounded-lg border border-line bg-white p-5 sm:p-6">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
            1. Unggah berkas SK Kementerian
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            Kolom yang dikenali: nama jurnal, ISSN, e-ISSN, peringkat Sinta (S1–S6), nomor SK,
            tahun SK. Maksimal 5 MB dan 5.000 baris per impor.
          </p>
          <form onSubmit={handlePreview} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="min-w-[240px] flex-1 text-[13px] font-medium text-charcoal">
              Berkas Excel/CSV
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setPreview(null);
                  setImportResult(null);
                  setUploadError(null);
                }}
                className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-charcoal file:mr-3 file:rounded file:border-0 file:bg-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink"
              />
            </label>
            <button
              type="submit"
              disabled={busy !== null}
              className="btn btn-outline btn-md disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              {busy === "preview" ? "Membaca..." : "Pratinjau"}
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={busy !== null || !file}
              className="btn btn-primary btn-md disabled:opacity-60"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {busy === "import" ? "Mengimpor..." : "Impor ke database"}
            </button>
          </form>
          {uploadError ? (
            <p className="mt-3 text-[13px] text-red-700">Gagal: {uploadError}</p>
          ) : null}

          {preview ? (
            <div className="mt-5 rounded-md border border-line bg-soft/60 p-4">
              <p className="text-[13px] font-semibold text-ink">
                {preview.filename} · sheet {preview.sheetName} · {preview.validRows} baris valid ·{" "}
                {preview.skipped} dilewati
              </p>
              {preview.errors && preview.errors.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-red-700">
                  {preview.errors.slice(0, 10).map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-2 pr-3 font-semibold">Nama jurnal</th>
                      <th className="py-2 pr-3 font-semibold">ISSN</th>
                      <th className="py-2 pr-3 font-semibold">e-ISSN</th>
                      <th className="py-2 pr-3 font-semibold">Peringkat</th>
                      <th className="py-2 pr-3 font-semibold">Nomor SK</th>
                      <th className="py-2 pr-3 font-semibold">Tahun</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(preview.preview ?? []).slice(0, 15).map((row, index) => (
                      <tr key={`${row.journalName}-${index}`} className="border-b border-line/60">
                        <td className="py-1.5 pr-3 text-charcoal">{row.journalName}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.issn ?? "—"}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.eissn ?? "—"}</td>
                        <td className="py-1.5 pr-3 font-semibold text-ink">{row.rank}</td>
                        <td className="py-1.5 pr-3 text-charcoal">{row.decreeNumber ?? "—"}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.decreeYear ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(preview.preview ?? []).length > 15 ? (
                <p className="mt-2 text-[11px] text-muted">Menampilkan 15 baris pertama dari pratinjau.</p>
              ) : null}
            </div>
          ) : null}

          {importResult ? (
            <div className="mt-5 flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Impor selesai: {importResult.inserted ?? 0} baru, {importResult.updated ?? 0}{" "}
                diperbarui, {importResult.skipped ?? 0} dilewati dari {importResult.totalRows ?? 0}{" "}
                baris.
              </p>
            </div>
          ) : null}
        </section>

        {summary?.ok ? (
          <section className="mt-6 rounded-lg border border-line bg-white p-5 sm:p-6">
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
              2. Data tersimpan
            </h2>
            <p className="mt-2 text-[13px] text-charcoal">
              Total akreditasi jurnal: <strong>{summary.total ?? 0}</strong>
            </p>
            {summary.byRank && summary.byRank.length > 0 ? (
              <p className="mt-1 text-[12px] text-muted">
                {summary.byRank.map((item) => `${item.rank}: ${item.count}`).join(" · ")}
              </p>
            ) : null}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 pr-3 font-semibold">Nama jurnal</th>
                    <th className="py-2 pr-3 font-semibold">ISSN</th>
                    <th className="py-2 pr-3 font-semibold">e-ISSN</th>
                    <th className="py-2 pr-3 font-semibold">Peringkat</th>
                    <th className="py-2 pr-3 font-semibold">Nomor SK</th>
                    <th className="py-2 pr-3 font-semibold">Tahun</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary.recentRows ?? []).map((row, index) => (
                    <tr key={`${row.journalName}-${index}`} className="border-b border-line/60">
                      <td className="py-1.5 pr-3 text-charcoal">{row.journalName}</td>
                      <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.issn ?? "—"}</td>
                      <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.eissn ?? "—"}</td>
                      <td className="py-1.5 pr-3 font-semibold text-ink">{row.rank}</td>
                      <td className="py-1.5 pr-3 text-charcoal">{row.decreeNumber ?? "—"}</td>
                      <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.decreeYear ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {summary.recentRuns && summary.recentRuns.length > 0 ? (
              <div className="mt-5">
                <p className="text-[13px] font-semibold text-ink">Riwayat impor terakhir</p>
                <ul className="mt-2 space-y-1 text-[12px] text-muted">
                  {summary.recentRuns.map((run) => (
                    <li key={String(run.id)}>
                      {run.created_at ?? "—"} · {run.filename || "tanpa nama"} ·{" "}
                      {run.inserted ?? 0} baru, {run.updated ?? 0} diperbarui, {run.skipped ?? 0}{" "}
                      dilewati
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
