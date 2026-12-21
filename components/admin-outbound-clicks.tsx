"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";

interface ClickRow {
  placement: string;
  creative: string;
  clicks: number;
  lastClickedAt: string | null;
}

interface ClicksResponse {
  ok: boolean;
  error?: string;
  total?: number;
  last30Days?: number;
  updatedAt?: string | null;
  rows?: ClickRow[];
  note?: string;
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

export function AdminOutboundClicks() {
  const [data, setData] = useState<ClicksResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/clicks", { cache: "no-store" });
      const body = (await res.json()) as ClicksResponse;
      if (!res.ok || !body.ok) {
        if (body.error === "unauthorized") setError("Sesi tidak valid atau sudah berakhir. Silakan masuk lagi.");
        else if (body.error === "admin_disabled") setError("Login admin belum dikonfigurasi (EDULIB_ADMIN_TOKEN).");
        else setError(body.error ?? `HTTP ${res.status}`);
        setData(null);
      } else {
        setData(body);
      }
    } catch {
      setError("Gagal memuat ringkasan klik keluar.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="container-edu py-10 lg:py-14">
      <div className="max-w-5xl">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-orange-hover transition-colors hover:text-orange"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke dashboard
        </Link>
        <p className="eyebrow mt-4">Admin</p>
        <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-[-0.04em] text-ink font-heading">
          Klik Keluar ke Cumlaude
        </h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-7 text-charcoal">
          {data?.note ??
            "Dihitung saat pengunjung menekan tautan promosi Cumlaude. Hanya placement dan creative yang dicatat; tanpa data pribadi."}
        </p>

        <div className="mt-6 flex items-center justify-between gap-3">
          <p className="text-[12px] text-muted">
            {data ? `Klik terakhir: ${formatTime(data.updatedAt)}. Potret saat dimuat, bukan real time.` : "Memuat ringkasan..."}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="btn btn-outline btn-sm disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? "Memuat..." : "Muat ulang"}
          </button>
        </div>

        {error ? (
          <p className="mt-4 rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
            Gagal memuat: {error}
          </p>
        ) : null}

        {data ? (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-line bg-white p-5">
                <p className="meta-label">Total klik</p>
                <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
                  {Number(data.total ?? 0).toLocaleString("id-ID")}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-white p-5">
                <p className="meta-label">30 hari terakhir</p>
                <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
                  {Number(data.last30Days ?? 0).toLocaleString("id-ID")}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-white p-5">
                <p className="meta-label">Klik terakhir</p>
                <p className="mt-2 text-[14px] font-semibold text-ink">{formatTime(data.updatedAt)}</p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-line bg-white p-5 sm:p-6">
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                Per placement dan creative
              </h2>
              {data.rows && data.rows.length > 0 ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="py-2 pr-3 font-semibold">Placement</th>
                        <th className="py-2 pr-3 font-semibold">Creative</th>
                        <th className="py-2 pr-3 font-semibold">Klik</th>
                        <th className="py-2 pr-3 font-semibold">Klik terakhir</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((row) => (
                        <tr key={`${row.placement}:${row.creative}`} className="border-b border-line/60">
                          <td className="py-2 pr-3 font-medium text-ink">{row.placement}</td>
                          <td className="py-2 pr-3 text-charcoal">{row.creative}</td>
                          <td className="py-2 pr-3 tabular-nums text-charcoal">
                            {row.clicks.toLocaleString("id-ID")}
                          </td>
                          <td className="py-2 pr-3 text-muted">{formatTime(row.lastClickedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-3 text-[13px] text-muted">Belum ada klik tercatat.</p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
