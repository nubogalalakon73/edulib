"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";

interface FileStats {
  slug: string;
  title: string;
  total: number;
  uniqueMembers: number;
  anonymous?: number;
  last7Days: number;
  lastDownloadedAt: string | null;
}

interface RecentDownload {
  slug: string;
  title: string;
  downloadedAt: string;
  memberId: string | null;
  name: string;
  email: string;
  affiliation: string | null;
  position: string | null;
  city: string | null;
  province: string | null;
}

interface Report {
  ok: boolean;
  error?: string;
  files?: FileStats[];
  recent?: RecentDownload[];
  generatedAt?: string;
}

function formatWib(value: string | null | undefined): string {
  if (!value) return "belum ada";
  const date = new Date(`${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB`;
}

function errorMessage(code: string | undefined, status: number): string {
  if (code === "unauthorized") return "Sesi tidak valid atau sudah berakhir. Silakan masuk lagi.";
  if (code === "database_unavailable") return "Database belum dikonfigurasi (DATABASE_URL).";
  if (code === "rate_limited") return "Terlalu banyak permintaan. Tunggu sebentar.";
  return code ?? `HTTP ${status}`;
}

/** Member downloads: totals per file and the latest downloads, newest first. */
export function AdminDownloadsPanel() {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/downloads", { cache: "no-store" });
      const data = (await res.json()) as Report;
      if (!res.ok || !data.ok) setError(errorMessage(data.error, res.status));
      else setReport(data);
    } catch {
      setError("Gagal memuat data unduhan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load once when the panel opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const recent = report?.recent ?? [];
  return (
    <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
            <Download className="h-4 w-4 text-muted" aria-hidden="true" /> Unduhan anggota
          </h2>
          <p className="mt-1 text-[12px] text-muted">
            Tercatat sejak 27 Desember 2026. Unduhan sebelum itu tidak terhitung. Diperbarui: {formatWib(report?.generatedAt)}
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="btn btn-outline btn-sm disabled:opacity-60">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">Gagal memuat unduhan: {error}</p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {(report?.files ?? []).map(file => (
          <div key={file.slug} className="rounded-lg border border-line p-4">
            <p className="meta-label">{file.title}</p>
            <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
              {file.total.toLocaleString("id-ID")}
            </p>
            <p className="mt-2 text-[12px] text-charcoal">
              Anggota berbeda <strong>{file.uniqueMembers.toLocaleString("id-ID")}</strong> · Tanpa akun{" "}
              <strong>{(file.anonymous ?? 0).toLocaleString("id-ID")}</strong> · 7 hari terakhir{" "}
              <strong>{file.last7Days.toLocaleString("id-ID")}</strong>
            </p>
            <p className="mt-1 text-[11px] text-muted">Terakhir diunduh: {formatWib(file.lastDownloadedAt)}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted">
              <th className="py-2 pr-3 font-semibold">Waktu</th>
              <th className="py-2 pr-3 font-semibold">Pengunduh</th>
              <th className="py-2 pr-3 font-semibold">Instansi · jabatan</th>
              <th className="py-2 pr-3 font-semibold">Kota, provinsi</th>
              <th className="py-2 font-semibold">File</th>
            </tr>
          </thead>
          <tbody>
            {recent.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-muted">{loading ? "Memuat..." : "Belum ada unduhan yang tercatat."}</td>
              </tr>
            ) : (
              recent.map((row, index) => (
                <tr key={`${row.memberId}-${row.downloadedAt}-${index}`} className="border-b border-line/70 align-top">
                  <td className="whitespace-nowrap py-2.5 pr-3 text-charcoal">{formatWib(row.downloadedAt)}</td>
                  <td className="py-2.5 pr-3">
                    {row.memberId ? (
                      <>
                        <span className="font-semibold text-ink">{row.name || "—"}</span>
                        <span className="block text-[12px] text-muted">{row.email}</span>
                      </>
                    ) : (
                      <span className="text-muted">Pengunjung tanpa akun</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-charcoal">{[row.affiliation, row.position].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="py-2.5 pr-3 text-charcoal">{[row.city, row.province].filter(Boolean).join(", ") || "—"}</td>
                  <td className="py-2.5 text-charcoal">{row.title}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
