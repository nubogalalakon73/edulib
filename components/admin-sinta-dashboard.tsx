"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  History,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { AdminMembersPanel } from "@/components/admin-members-panel";
import { AdminDownloadsPanel } from "@/components/admin-downloads-panel";

function adminErrorMessage(code: string | undefined, status: number, fallback?: string): string {
  if (code === "unauthorized") return "Sesi tidak valid atau sudah berakhir. Silakan masuk lagi.";
  if (code === "admin_disabled") return "Login admin belum dikonfigurasi (EDULIB_ADMIN_TOKEN).";
  if (code === "rate_limited") return "Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.";
  if (code === "preview_required") return "Jalankan pratinjau terlebih dahulu sebelum mengimpor.";
  if (code === "preview_mismatch") {
    return "Berkas atau sesi pratinjau tidak cocok. Jalankan pratinjau ulang pada berkas yang sama.";
  }
  if (code === "confirmation_required") return "Centang konfirmasi bahwa hasil pratinjau sudah diperiksa.";
  if (code === "too_many_rows") return "Jumlah baris melebihi batas impor 5.000 baris.";
  if (code === "file_too_large") return "Ukuran berkas melebihi 5 MB.";
  if (code === "unsupported_file_type") return "Format berkas harus .xlsx, .xls, atau .csv.";
  if (code === "no_valid_rows") return "Tidak ada baris valid yang dapat diimpor.";
  if (code === "database_unavailable") return "Database belum dikonfigurasi (DATABASE_URL).";
  if (code === "status_failed") return "Gagal memuat status backend.";
  return fallback ?? code ?? `HTTP ${status}`;
}

function formatTime(value: string | null | undefined): string {
  if (!value) return "belum ada";
  const iso = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  })} UTC`;
}

function formatBytes(value: number | null | undefined): string {
  const bytes = Number(value ?? 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusBadge({ status }: { status: string }) {
  const good = ["connected", "ok", "completed", "import_only", "declared"].includes(status);
  const warning = ["degraded", "pending", "completed_with_failures", "snapshot", "running"].includes(status);
  const bad = ["error", "failed"].includes(status);
  const tone = good
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : warning
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : bad
        ? "border-red-200 bg-red-50 text-red-700"
        : "border-line bg-soft text-charcoal";
  return (
    <span className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
      {status}
    </span>
  );
}

interface PreviewRow {
  journalName: string;
  issn: string | null;
  eissn: string | null;
  rank: string;
  decreeNumber: string | null;
  decreeYear: number | null;
  sourceUrl: string | null;
  warnings: string[];
  needsReview: boolean;
}

interface PreviewResponse {
  ok: boolean;
  error?: string;
  detail?: string;
  filename?: string;
  sha256?: string;
  sheetName?: string;
  headers?: string[];
  detectedColumns?: string[];
  totalDataRows?: number;
  validRows?: number;
  skipped?: number;
  failed?: number;
  reviewRows?: number;
  errors?: string[];
  previewToken?: string;
  previewExpiresInSeconds?: number;
  preview?: PreviewRow[];
}

interface ImportResponse {
  ok: boolean;
  error?: string;
  detail?: string;
  dbCode?: string | null;
  batchId?: string;
  filename?: string;
  sheetName?: string | null;
  totalRows?: number;
  inserted?: number;
  updated?: number;
  skipped?: number;
  failed?: number;
  errors?: string[];
  status?: string;
  durationMs?: number;
  fileSha256?: string | null;
  fileSize?: number;
  actor?: string;
  createdAt?: string | null;
}

interface SintaRun {
  id: number;
  batchId: string | null;
  source: string;
  filename: string;
  totalRows: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: string[];
  status: string;
  durationMs: number;
  fileSha256: string | null;
  fileSize: number;
  sheetName: string | null;
  headers: string[];
  actor: string;
  createdAt: string;
}

interface AuditRow {
  id: number;
  action: string;
  actor: string;
  via: string;
  target: string | null;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface StoredRow {
  journalName: string;
  issn: string | null;
  eissn: string | null;
  rank: string;
  decreeNumber: string | null;
  decreeYear: number | null;
  sourceUrl: string | null;
  updatedAt: string | null;
}

interface SummaryResponse {
  ok: boolean;
  error?: string;
  detail?: string;
  note?: string;
  total?: number;
  lastImportedAt?: string | null;
  byRank?: Array<{ rank: string; count: number }>;
  recentRuns?: SintaRun[];
  recentRows?: StoredRow[];
  recentAudit?: AuditRow[];
}

interface MetricScope {
  value: number;
  activeValue?: number;
  demo?: number;
  real?: number;
  scope: string;
  updatedAt: string | null;
  source: string;
}

interface StatusResponse {
  ok: boolean;
  error?: string;
  generatedAt?: string;
  database?: {
    configured: boolean;
    connected: boolean;
    latencyMs: number | null;
    serverTime: string | null;
    error: string | null;
    schema: {
      status: string;
      expected: string[];
      applied: Array<{ id: string; appliedAt: string }>;
      pending: string[];
    };
  };
  catalog?: {
    mode: string;
    referenceWindow: { label: string; fromYear: number; toYear: number };
    totals: Record<"works" | "authors" | "sources" | "institutions" | "repositories", MetricScope>;
    lastUpdatedAt: string | null;
  };
  lastSync?: {
    at: string | null;
    source: string | null;
    status: string;
    note: string;
  };
  sources?: Array<{
    id: string;
    name: string;
    declaredStatus: string;
    configured: boolean;
    status: string;
    lastRunAt: string | null;
    lastRunStatus: string | null;
    httpStatus?: number | null;
    checkedLive: boolean;
    checkedAt: string | null;
    note: string;
  }>;
  warnings?: Array<{ code: string; severity: string; message: string; scope?: string }>;
  caveats?: string[];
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

async function fetchStatus(probe = false): Promise<
  { ok: true; data: StatusResponse } | { ok: false; error: string }
> {
  try {
    const res = await fetch(`/api/admin/status${probe ? "?probe=1" : ""}`, { cache: "no-store" });
    const data = (await res.json()) as StatusResponse;
    if (!res.ok || !data.ok) {
      return { ok: false, error: adminErrorMessage(data.error, res.status) };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Gagal memuat status backend." };
  }
}

const TOTAL_LABELS: Array<{ key: keyof NonNullable<StatusResponse["catalog"]>["totals"]; label: string }> = [
  { key: "works", label: "Publikasi" },
  { key: "authors", label: "Penulis" },
  { key: "sources", label: "Jurnal / sumber" },
  { key: "institutions", label: "Institusi" },
  { key: "repositories", label: "Repositori" },
];

const TABS = [
  { id: "status", label: "Status database & sumber", icon: Database },
  { id: "sinta", label: "Impor Excel SINTA", icon: FileSpreadsheet },
  { id: "anggota", label: "Anggota", icon: Users },
  { id: "riwayat", label: "Laporan & provenance", icon: History },
] as const;

export function AdminSintaDashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("status");
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [probeBusy, setProbeBusy] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [busy, setBusy] = useState<"preview" | "import" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError(null);
    const result = await fetchSummary();
    if (result.ok) setSummary(result.data);
    else {
      setSummary(null);
      setSummaryError(result.error);
    }
    setLoadingSummary(false);
  }, []);

  const loadStatus = useCallback(async (probe = false) => {
    if (probe) setProbeBusy(true);
    else setLoadingStatus(true);
    setStatusError(null);
    const result = await fetchStatus(probe);
    if (result.ok) setStatus(result.data);
    else {
      setStatus(null);
      setStatusError(result.error);
    }
    if (probe) setProbeBusy(false);
    else setLoadingStatus(false);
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
    void fetchStatus(false).then((result) => {
      if (!active) return;
      if (result.ok) {
        setStatus(result.data);
        setStatusError(null);
      } else {
        setStatus(null);
        setStatusError(result.error);
      }
      setLoadingStatus(false);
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
    setConfirmChecked(false);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/sinta/preview", { method: "POST", body });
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
    if (!file || !preview?.previewToken) {
      setUploadError("Jalankan pratinjau terlebih dahulu sebelum mengimpor.");
      return;
    }
    if (!confirmChecked) {
      setUploadError("Centang konfirmasi bahwa hasil pratinjau sudah diperiksa.");
      return;
    }
    setBusy("import");
    setUploadError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("previewToken", preview.previewToken);
      body.append("confirm", "1");
      const res = await fetch("/api/admin/sinta/import", { method: "POST", body });
      const data = (await res.json()) as ImportResponse;
      if (!res.ok || !data.ok) {
        const base = adminErrorMessage(data.error, res.status);
        setUploadError(data.detail ? `${base} (${data.detail})` : base);
        return;
      }
      setImportResult(data);
      setConfirmChecked(false);
      setPreview(null);
      setFile(null);
      await Promise.all([loadSummary(), loadStatus(false)]);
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
      <div className="max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Admin</p>
            <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-[-0.04em] text-ink font-heading">
              Dashboard Backend EDULIB
            </h1>
            <p className="mt-3 max-w-3xl text-[15px] leading-7 text-charcoal">
              Status database dan sumber, impor Excel akreditasi jurnal SINTA, anggota terdaftar,
              laporan hasil impor, dan jejak provenance. Setiap angka mengikuti cakupan dan waktu
              pembaruannya.
            </p>
          </div>
          <button type="button" onClick={handleSignOut} className="btn btn-outline btn-sm">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Keluar
          </button>
        </div>

        <div className="mt-7 flex flex-wrap gap-2 border-b border-line pb-3" role="tablist" aria-label="Bagian dashboard">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-[13px] font-semibold transition-colors ${
                  active
                    ? "border-orange bg-orange/10 text-ink"
                    : "border-line bg-white text-charcoal hover:border-orange"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === "status" ? (
          <section className="mt-6 space-y-6" role="tabpanel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-muted">
                {status?.generatedAt
                  ? `Potret status dibuat ${formatTime(status.generatedAt)}. Bukan statistik real time.`
                  : "Memuat status backend..."}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void loadStatus(false)}
                  disabled={loadingStatus}
                  className="btn btn-outline btn-sm disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {loadingStatus ? "Memuat..." : "Muat ulang"}
                </button>
                <button
                  type="button"
                  onClick={() => void loadStatus(true)}
                  disabled={probeBusy}
                  className="btn btn-outline btn-sm disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {probeBusy ? "Memeriksa..." : "Periksa koneksi sumber"}
                </button>
              </div>
            </div>

            {statusError ? (
              <p className="rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
                Gagal memuat status: {statusError}
              </p>
            ) : null}
            {loadingStatus && !status ? (
              <p className="text-[13px] text-muted">Memuat status database dan sumber...</p>
            ) : null}

            {status?.ok && status.database && status.catalog ? (
              <>
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="rounded-lg border border-line bg-white p-5">
                    <p className="meta-label">Database</p>
                    <div className="mt-2 flex items-center gap-2">
                      <StatusBadge status={status.database.connected ? "ok" : "error"} />
                      <span className="text-[13px] text-charcoal">
                        {status.database.connected
                          ? `Terhubung${status.database.latencyMs !== null ? ` · ${status.database.latencyMs} ms` : ""}`
                          : status.database.configured
                            ? "Tidak dapat dihubungi"
                            : "Belum dikonfigurasi"}
                      </span>
                    </div>
                    <p className="mt-2 text-[12px] leading-5 text-muted">
                      Waktu server: {formatTime(status.database.serverTime)}
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-muted">
                      Skema: <StatusBadge status={status.database.schema.status} />{" "}
                      {status.database.schema.pending.length > 0
                        ? `belum tercatat: ${status.database.schema.pending.join(", ")}`
                        : `${status.database.schema.applied.length} migrasi tercatat`}
                    </p>
                  </div>

                  <div className="rounded-lg border border-line bg-white p-5">
                    <p className="meta-label">Mode katalog publik</p>
                    <p className="mt-2 text-[15px] font-semibold text-ink">
                      {status.catalog.mode === "database" ? "Database EDULIB" : "Snapshot read-only"}
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-muted">
                      Jendela publikasi aktif: {status.catalog.referenceWindow.label}. Diperbarui:{" "}
                      {formatTime(status.catalog.lastUpdatedAt)}
                    </p>
                  </div>

                  <div className="rounded-lg border border-line bg-white p-5">
                    <p className="meta-label">Sinkronisasi terakhir</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusBadge status={status.lastSync?.status ?? "unknown"} />
                      <span className="text-[13px] font-medium text-ink">
                        {status.lastSync?.source ?? "belum ada"}
                      </span>
                    </div>
                    <p className="mt-2 text-[12px] leading-5 text-muted">
                      {formatTime(status.lastSync?.at ?? null)}
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-muted">{status.lastSync?.note}</p>
                  </div>
                </div>

                {status.warnings && status.warnings.length > 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <h2 className="text-[16px] font-bold text-ink font-heading">Peringatan</h2>
                    </div>
                    <ul className="mt-3 space-y-2 text-[13px] leading-6 text-charcoal">
                      {status.warnings.map((item) => (
                        <li key={item.code} className="flex gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                          <span>
                            {item.message}
                            {item.scope ? <span className="text-muted"> · {item.scope}</span> : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                    Ringkasan katalog
                  </h2>
                  <p className="mt-1 text-[12px] text-muted">
                    Angka di bawah adalah potret saat halaman dimuat. Cakupan dan waktu pembaruan
                    ditulis pada setiap kartu.
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {TOTAL_LABELS.map((item) => {
                      const metric = status.catalog!.totals[item.key];
                      return (
                        <div key={item.key} className="rounded-md border border-line bg-soft/40 p-4">
                          <p className="meta-label">{item.label}</p>
                          <p className="mt-2 text-[26px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
                            {metric.value.toLocaleString("id-ID")}
                          </p>
                          {item.key === "works" && metric.activeValue !== undefined ? (
                            <p className="mt-2 text-[12px] text-charcoal">
                              Aktif {status.catalog!.referenceWindow.label}:{" "}
                              <strong>{metric.activeValue.toLocaleString("id-ID")}</strong>
                            </p>
                          ) : null}
                          <p className="mt-1 text-[11px] text-muted">
                            Demo {Number(metric.demo ?? 0).toLocaleString("id-ID")} · Nyata{" "}
                            {Number(metric.real ?? 0).toLocaleString("id-ID")}
                          </p>
                          <p className="mt-2 text-[11px] leading-4 text-muted">{metric.scope}</p>
                          <p className="mt-1 text-[11px] leading-4 text-muted">
                            Diperbarui: {formatTime(metric.updatedAt)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  {status.caveats && status.caveats.length > 0 ? (
                    <ul className="mt-4 list-disc space-y-1 pl-5 text-[12px] leading-5 text-muted">
                      {status.caveats.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                    Status sumber data
                  </h2>
                  <p className="mt-1 text-[12px] text-muted">
                    Status tanpa pemeriksaan langsung berasal dari konfigurasi dan catatan impor
                    terakhir, bukan uji koneksi langsung.
                  </p>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-line text-muted">
                          <th className="py-2 pr-3 font-semibold">Sumber</th>
                          <th className="py-2 pr-3 font-semibold">Status</th>
                          <th className="py-2 pr-3 font-semibold">Terkonfigurasi</th>
                          <th className="py-2 pr-3 font-semibold">Impor terakhir</th>
                          <th className="py-2 pr-3 font-semibold">Pemeriksaan langsung</th>
                          <th className="py-2 pr-3 font-semibold">Catatan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(status.sources ?? []).map((source) => (
                          <tr key={source.id} className="border-b border-line/60 align-top">
                            <td className="py-2.5 pr-3 font-semibold text-ink">{source.name}</td>
                            <td className="py-2.5 pr-3">
                              <StatusBadge status={source.status} />
                              <p className="mt-1 text-[11px] text-muted">
                                deklarasi: {source.declaredStatus}
                              </p>
                            </td>
                            <td className="py-2.5 pr-3 text-charcoal">
                              {source.configured ? "Ya" : "Tidak"}
                            </td>
                            <td className="py-2.5 pr-3 text-charcoal">
                              {source.lastRunAt
                                ? `${formatTime(source.lastRunAt)} · ${source.lastRunStatus ?? "—"}`
                                : "belum ada"}
                            </td>
                            <td className="py-2.5 pr-3 text-charcoal">
                              {source.checkedLive
                                ? `${source.checkedAt ? formatTime(source.checkedAt) : "baru saja"}${
                                    source.httpStatus ? ` · HTTP ${source.httpStatus}` : ""
                                  }`
                                : "belum diperiksa"}
                            </td>
                            <td className="py-2.5 pr-3 leading-5 text-muted">{source.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        ) : null}

        {tab === "sinta" ? (
          <section className="mt-6 space-y-6" role="tabpanel">
            {summaryError ? (
              <p className="rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
                Gagal memuat ringkasan: {summaryError}
              </p>
            ) : null}

            <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                1. Unggah berkas Excel/CSV SK Kementerian
              </h2>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Jalur impor Excel SINTA tetap tersedia. Kolom yang dikenali: nama jurnal, ISSN,
                e-ISSN, peringkat SINTA (S1–S6), nomor SK, tahun SK, dan URL sumber dokumen.
                Maksimal 5 MB, 5.000 baris per impor, dan 5 impor per menit. Data akreditasi jurnal
                ini disimpan terpisah dan tidak otomatis menjadi daftar artikel di pencarian.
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
                      setConfirmChecked(false);
                      setUploadError(null);
                    }}
                    className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-charcoal file:mr-3 file:rounded file:border-0 file:bg-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink"
                  />
                </label>
                <button type="submit" disabled={busy !== null || !file} className="btn btn-outline btn-md disabled:opacity-60">
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                  {busy === "preview" ? "Membaca..." : "Pratinjau"}
                </button>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={busy !== null || !file || !preview?.previewToken || !confirmChecked}
                  className="btn btn-primary btn-md disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {busy === "import" ? "Mengimpor..." : "Impor ke database"}
                </button>
              </form>
              <p className="mt-2 text-[12px] leading-5 text-muted">
                Alur wajib: pratinjau → periksa baris dan peringatan → centang konfirmasi → impor.
                Token pratinjau berlaku 30 menit dan terikat pada berkas yang sama.
              </p>
              {uploadError ? <p className="mt-3 text-[13px] text-red-700">Gagal: {uploadError}</p> : null}

              {preview ? (
                <div className="mt-5 rounded-md border border-line bg-soft/60 p-4">
                  <p className="text-[13px] font-semibold text-ink">
                    {preview.filename} · sheet {preview.sheetName} · {preview.validRows} baris valid ·{" "}
                    {preview.reviewRows ?? 0} perlu tinjauan · {preview.skipped ?? 0} duplikat dilewati ·{" "}
                    {preview.failed ?? 0} gagal
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-muted">
                    SHA-256 berkas: <span className="break-all font-mono">{preview.sha256}</span>. Total
                    baris data: {preview.totalDataRows ?? 0}. Pemeriksaan ini belum menulis ke database.
                  </p>
                  {preview.errors && preview.errors.length > 0 ? (
                    <div className="mt-3">
                      <p className="text-[12px] font-semibold text-red-700">Baris gagal</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-[12px] text-red-700">
                        {preview.errors.slice(0, 10).map((message) => (
                          <li key={message}>{message}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[820px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-line text-muted">
                          <th className="py-2 pr-3 font-semibold">Nama jurnal</th>
                          <th className="py-2 pr-3 font-semibold">ISSN</th>
                          <th className="py-2 pr-3 font-semibold">e-ISSN</th>
                          <th className="py-2 pr-3 font-semibold">Peringkat</th>
                          <th className="py-2 pr-3 font-semibold">Nomor SK</th>
                          <th className="py-2 pr-3 font-semibold">Tahun</th>
                          <th className="py-2 pr-3 font-semibold">Sumber dokumen</th>
                          <th className="py-2 pr-3 font-semibold">Tinjauan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(preview.preview ?? []).map((row, index) => (
                          <tr
                            key={`${row.journalName}-${index}`}
                            className={`border-b border-line/60 align-top ${row.needsReview ? "bg-amber-50/60" : ""}`}
                          >
                            <td className="py-1.5 pr-3 text-charcoal">{row.journalName}</td>
                            <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.issn ?? "—"}</td>
                            <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.eissn ?? "—"}</td>
                            <td className="py-1.5 pr-3 font-semibold text-ink">{row.rank}</td>
                            <td className="py-1.5 pr-3 text-charcoal">{row.decreeNumber ?? "—"}</td>
                            <td className="py-1.5 pr-3 tabular-nums text-charcoal">{row.decreeYear ?? "—"}</td>
                            <td className="py-1.5 pr-3 text-charcoal">
                              {row.sourceUrl ? (
                                <a
                                  href={row.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-link"
                                >
                                  tautan
                                </a>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-1.5 pr-3 text-charcoal">
                              {row.needsReview ? (
                                <span className="text-amber-800">
                                  Perlu tinjauan: {row.warnings.join("; ")}
                                </span>
                              ) : (
                                <span className="text-emerald-700">Lengkap</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {(preview.preview ?? []).length > 0 ? (
                    <p className="mt-2 text-[11px] text-muted">
                      Menampilkan {(preview.preview ?? []).length} baris pertama dari pratinjau. Baris
                      bertanda kuning tetap diimpor bila valid, tetapi perlu ditinjau.
                    </p>
                  ) : null}
                  <label className="mt-4 flex items-start gap-2 text-[13px] leading-6 text-charcoal">
                    <input
                      type="checkbox"
                      checked={confirmChecked}
                      onChange={(event) => setConfirmChecked(event.target.checked)}
                      className="mt-1.5"
                    />
                    <span>
                      Saya sudah memeriksa hasil pratinjau, termasuk {preview.failed ?? 0} baris gagal
                      dan {preview.reviewRows ?? 0} baris yang perlu tinjauan, dan menyetujui impor{" "}
                      {preview.validRows ?? 0} baris akreditasi jurnal.
                    </span>
                  </label>
                </div>
              ) : null}

              {importResult ? (
                <div className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-900">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Impor selesai dan tercatat.</p>
                      <p className="mt-1">
                        {importResult.inserted ?? 0} baru · {importResult.updated ?? 0} diperbarui ·{" "}
                        {importResult.skipped ?? 0} dilewati (duplikat) · {importResult.failed ?? 0}{" "}
                        gagal · total {importResult.totalRows ?? 0} baris · {importResult.durationMs ?? 0} ms.
                      </p>
                      <p className="mt-1 text-[12px]">
                        Batch: <span className="font-mono">{importResult.batchId}</span> · sumber{" "}
                        {importResult.sheetName ?? "—"} · SHA-256{" "}
                        <span className="break-all font-mono">{importResult.fileSha256}</span>
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {summary?.ok ? (
              <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
                <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                  2. Akreditasi jurnal tersimpan
                </h2>
                <p className="mt-2 text-[13px] text-charcoal">
                  Total akreditasi jurnal: <strong>{summary.total ?? 0}</strong>. Pembaruan terakhir:{" "}
                  {formatTime(summary.lastImportedAt ?? null)}.
                </p>
                <p className="mt-1 text-[12px] text-muted">
                  Ini adalah daftar akreditasi jurnal, bukan daftar publikasi artikel. Jumlah dan
                  waktu di atas adalah potret saat data dimuat.
                </p>
                {summary.byRank && summary.byRank.length > 0 ? (
                  <p className="mt-1 text-[12px] text-muted">
                    {summary.byRank.map((item) => `${item.rank}: ${item.count}`).join(" · ")}
                  </p>
                ) : null}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="py-2 pr-3 font-semibold">Nama jurnal</th>
                        <th className="py-2 pr-3 font-semibold">ISSN</th>
                        <th className="py-2 pr-3 font-semibold">e-ISSN</th>
                        <th className="py-2 pr-3 font-semibold">Peringkat</th>
                        <th className="py-2 pr-3 font-semibold">Nomor SK</th>
                        <th className="py-2 pr-3 font-semibold">Tahun</th>
                        <th className="py-2 pr-3 font-semibold">Sumber</th>
                        <th className="py-2 pr-3 font-semibold">Diperbarui</th>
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
                          <td className="py-1.5 pr-3 text-charcoal">
                            {row.sourceUrl ? (
                              <a
                                href={row.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-link"
                              >
                                dokumen
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-1.5 pr-3 text-charcoal">{formatTime(row.updatedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {tab === "anggota" ? (
          <section className="mt-6 space-y-6" role="tabpanel">
            <AdminDownloadsPanel />
            <AdminMembersPanel />
          </section>
        ) : null}

        {tab === "riwayat" ? (
          <section className="mt-6 space-y-6" role="tabpanel">
            {summaryError ? (
              <p className="rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
                Gagal memuat riwayat: {summaryError}
              </p>
            ) : null}
            {loadingSummary && !summary ? (
              <p className="text-[13px] text-muted">Memuat laporan impor...</p>
            ) : null}

            <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                Laporan hasil impor SINTA
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                Setiap batch menyimpan waktu, sumber, nama berkas, hash berkas, sheet, aktor, jumlah
                record, dan alasan kegagalan.
              </p>
              {summary?.recentRuns && summary.recentRuns.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {summary.recentRuns.map((run) => (
                    <div key={String(run.id)} className="rounded-md border border-line bg-soft/40 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-[13px] font-semibold text-ink">
                            {run.filename || "tanpa nama"}{" "}
                            <span className="font-normal text-muted">
                              · batch <span className="font-mono">{run.batchId ?? `#${run.id}`}</span>
                            </span>
                          </p>
                          <p className="mt-1 text-[12px] text-muted">
                            {formatTime(run.createdAt)} · sumber {run.source} · sheet {run.sheetName ?? "—"}{" "}
                            · aktor {run.actor} · {formatBytes(run.fileSize)} · {run.durationMs} ms
                          </p>
                          <p className="mt-1 break-all text-[11px] text-muted">
                            SHA-256: <span className="font-mono">{run.fileSha256 ?? "—"}</span>
                          </p>
                        </div>
                        <StatusBadge status={run.status} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-6">
                        <p><span className="text-muted">Total</span><br /><strong>{run.totalRows}</strong></p>
                        <p><span className="text-muted">Masuk</span><br /><strong>{run.inserted}</strong></p>
                        <p><span className="text-muted">Diperbarui</span><br /><strong>{run.updated}</strong></p>
                        <p><span className="text-muted">Dilewati</span><br /><strong>{run.skipped}</strong></p>
                        <p><span className="text-muted">Gagal</span><br /><strong>{run.failed}</strong></p>
                        <p><span className="text-muted">Kolom</span><br /><strong>{run.headers.length}</strong></p>
                      </div>
                      {run.errors.length > 0 ? (
                        <div className="mt-2">
                          <p className="text-[12px] font-semibold text-red-700">Alasan kegagalan</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-[12px] text-red-700">
                            {run.errors.slice(0, 8).map((message) => (
                              <li key={message}>{message}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-[13px] text-muted">Belum ada laporan impor SINTA.</p>
              )}
            </div>

            <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                Jejak audit tindakan admin
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                Mencatat pratinjau, impor, aksi anggota (tangguhkan/aktifkan kembali), dan
                kegagalannya. Token, kata sandi, dan secret tidak disimpan dalam log.
              </p>
              {summary?.recentAudit && summary.recentAudit.length > 0 ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="py-2 pr-3 font-semibold">Waktu</th>
                        <th className="py-2 pr-3 font-semibold">Aksi</th>
                        <th className="py-2 pr-3 font-semibold">Aktor</th>
                        <th className="py-2 pr-3 font-semibold">Via</th>
                        <th className="py-2 pr-3 font-semibold">Target</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 pr-3 font-semibold">Rincian</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentAudit.map((entry) => (
                        <tr key={entry.id} className="border-b border-line/60 align-top">
                          <td className="py-2 pr-3 text-charcoal">{formatTime(entry.createdAt)}</td>
                          <td className="py-2 pr-3 font-mono text-charcoal">{entry.action}</td>
                          <td className="py-2 pr-3 text-charcoal">{entry.actor}</td>
                          <td className="py-2 pr-3 text-charcoal">{entry.via}</td>
                          <td className="py-2 pr-3 break-all text-charcoal">{entry.target ?? "—"}</td>
                          <td className="py-2 pr-3"><StatusBadge status={entry.status} /></td>
                          <td className="py-2 pr-3 break-all font-mono text-[11px] text-muted">
                            {JSON.stringify(entry.metadata)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-4 text-[13px] text-muted">Belum ada tindakan admin yang tercatat.</p>
              )}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
