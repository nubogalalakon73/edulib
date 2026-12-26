"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, RefreshCw, Search, ShieldAlert, ShieldCheck, UserRound, X } from "lucide-react";

function memberErrorMessage(code: string | undefined, status: number): string {
  if (code === "unauthorized") return "Sesi tidak valid atau sudah berakhir. Silakan masuk lagi.";
  if (code === "admin_disabled") return "Login admin belum dikonfigurasi (EDULIB_ADMIN_TOKEN).";
  if (code === "rate_limited") return "Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.";
  if (code === "database_unavailable") return "Database belum dikonfigurasi (DATABASE_URL).";
  if (code === "member_not_found") return "Akun anggota tidak ditemukan.";
  if (code === "already_suspended") return "Akun ini sudah ditangguhkan.";
  if (code === "already_active") return "Akun ini sudah aktif.";
  if (code === "invalid_action") return "Aksi tidak dikenali.";
  return code ?? `HTTP ${status}`;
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

interface MemberSummary {
  total: number;
  active: number;
  suspended: number;
  newLast7Days: number;
  newLast30Days: number;
  newLast90Days: number;
  newLast365Days: number;
  lastRegisteredAt: string | null;
  generatedAt: string;
}

interface MemberRow {
  id: string;
  email: string;
  name: string;
  affiliation: string | null;
  position?: string | null;
  city?: string | null;
  province?: string | null;
  orcid: string | null;
  publicProfile: boolean;
  status: "active" | "suspended";
  suspendedAt: string | null;
  suspendedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MemberDetail extends MemberRow {
  interests: string[];
  bio: string | null;
  savedWorksCount: number;
  collectionsCount: number;
  searchHistoryCount: number;
  activeSessionsCount: number;
}

interface ListResponse {
  ok: boolean;
  error?: string;
  summary?: MemberSummary;
  rows?: MemberRow[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
}

interface DetailResponse {
  ok: boolean;
  error?: string;
  member?: MemberDetail;
}

const STATUS_OPTIONS = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "suspended", label: "Ditangguhkan" },
] as const;

const PERIOD_OPTIONS = [
  { value: "all", label: "Semua periode" },
  { value: "7d", label: "7 hari terakhir" },
  { value: "30d", label: "30 hari terakhir" },
  { value: "90d", label: "90 hari terakhir" },
  { value: "365d", label: "1 tahun terakhir" },
] as const;

function StatusPill({ status }: { status: MemberRow["status"] }) {
  const active = status === "active";
  return (
    <span
      className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${
        active
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {active ? "Aktif" : "Ditangguhkan"}
    </span>
  );
}

async function fetchList(params: {
  q: string;
  status: string;
  period: string;
  page: number;
}): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  const search = new URLSearchParams({
    q: params.q,
    status: params.status,
    period: params.period,
    page: String(params.page),
    limit: "20",
  });
  try {
    const res = await fetch(`/api/admin/members?${search.toString()}`, { cache: "no-store" });
    const data = (await res.json()) as ListResponse;
    if (!res.ok || !data.ok) {
      return { ok: false, error: memberErrorMessage(data.error, res.status) };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Gagal memuat daftar anggota." };
  }
}

export function AdminMembersPanel() {
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]["value"]>("all");
  const [periodFilter, setPeriodFilter] = useState<(typeof PERIOD_OPTIONS)[number]["value"]>("all");
  const [page, setPage] = useState(1);

  const [summary, setSummary] = useState<MemberSummary | null>(null);
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [reason, setReason] = useState("");
  const [actionBusy, setActionBusy] = useState<"suspend" | "reactivate" | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadList = useCallback(
    async (params: { q: string; status: string; period: string; page: number }) => {
      setLoading(true);
      setListError(null);
      const result = await fetchList(params);
      if (result.ok) {
        setSummary(result.data.summary ?? null);
        setRows(result.data.rows ?? []);
        setTotal(result.data.total ?? 0);
        setHasMore(Boolean(result.data.hasMore));
      } else {
        setListError(result.error);
      }
      setLoading(false);
    },
    [],
  );

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await fetch(`/api/admin/members/${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = (await res.json()) as DetailResponse;
      if (!res.ok || !data.ok || !data.member) {
        setDetail(null);
        setDetailError(memberErrorMessage(data.error, res.status));
        return;
      }
      setDetail(data.member);
    } catch {
      setDetail(null);
      setDetailError("Gagal memuat detail anggota.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchList({ q: "", status: "all", period: "all", page: 1 }).then((result) => {
      if (!active) return;
      if (result.ok) {
        setSummary(result.data.summary ?? null);
        setRows(result.data.rows ?? []);
        setTotal(result.data.total ?? 0);
        setHasMore(Boolean(result.data.hasMore));
        setListError(null);
      } else {
        setListError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setActionMessage(null);
    setActionError(null);
    void loadList({ q: q.trim(), status: statusFilter, period: periodFilter, page: 1 });
  }

  function applyFilter(next: { status?: string; period?: string }) {
    const nextStatus = next.status ?? statusFilter;
    const nextPeriod = next.period ?? periodFilter;
    setStatusFilter(nextStatus as typeof statusFilter);
    setPeriodFilter(nextPeriod as typeof periodFilter);
    setPage(1);
    void loadList({ q: q.trim(), status: nextStatus, period: nextPeriod, page: 1 });
  }

  function openDetail(id: string) {
    setSelectedId(id);
    setActionMessage(null);
    setActionError(null);
    setReason("");
    void loadDetail(id);
  }

  function closeDetail() {
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    setActionMessage(null);
    setActionError(null);
  }

  function exportHref(format: "xlsx" | "xml"): string {
    const search = new URLSearchParams({
      format,
      q: q.trim(),
      status: statusFilter,
      period: periodFilter,
    });
    return `/api/admin/members/export?${search.toString()}`;
  }

  async function runAction(action: "suspend" | "reactivate") {
    if (!detail) return;
    setActionBusy(action);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/admin/members/${encodeURIComponent(detail.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: action === "suspend" ? reason : undefined }),
      });
      const data = (await res.json()) as DetailResponse;
      if (!res.ok || !data.ok || !data.member) {
        setActionError(memberErrorMessage(data.error, res.status));
        return;
      }
      setDetail(data.member);
      setReason("");
      setActionMessage(
        action === "suspend"
          ? "Akun ditangguhkan, semua sesi aktif dicabut, dan tindakan tercatat di audit."
          : "Akun diaktifkan kembali dan tindakan tercatat di audit.",
      );
      await loadList({
        q: q.trim(),
        status: statusFilter,
        period: periodFilter,
        page,
      });
    } catch {
      setActionError("Gagal menyimpan status anggota.");
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">
          {summary
            ? `Potret data anggota dibuat ${formatTime(summary.generatedAt)}. Angka mengikuti seluruh akun terdaftar, bukan statistik real time.`
            : "Memuat ringkasan anggota..."}
        </p>
        <button
          type="button"
          onClick={() => void loadList({ q: q.trim(), status: statusFilter, period: periodFilter, page })}
          disabled={loading}
          className="btn btn-outline btn-sm disabled:opacity-60"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </div>

      {listError ? (
        <p className="rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
          Gagal memuat anggota: {listError}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-line bg-white p-5">
          <p className="meta-label">Total akun terdaftar</p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
            {(summary?.total ?? 0).toLocaleString("id-ID")}
          </p>
          <p className="mt-2 text-[12px] text-charcoal">
            Aktif <strong>{(summary?.active ?? 0).toLocaleString("id-ID")}</strong> · Ditangguhkan{" "}
            <strong>{(summary?.suspended ?? 0).toLocaleString("id-ID")}</strong>
          </p>
          <p className="mt-2 text-[11px] leading-4 text-muted">
            Cakupan: seluruh tabel members. Pendaftaran terakhir: {formatTime(summary?.lastRegisteredAt)}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <p className="meta-label">Akun baru 7 hari</p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
            {(summary?.newLast7Days ?? 0).toLocaleString("id-ID")}
          </p>
          <p className="mt-2 text-[11px] leading-4 text-muted">
            Cakupan: akun dengan created_at dalam 7 hari terakhir (UTC). Diperbarui:{" "}
            {formatTime(summary?.generatedAt)}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <p className="meta-label">Akun baru 30 hari</p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
            {(summary?.newLast30Days ?? 0).toLocaleString("id-ID")}
          </p>
          <p className="mt-2 text-[11px] leading-4 text-muted">
            Cakupan: 30 hari terakhir (UTC) · 90 hari:{" "}
            <strong>{(summary?.newLast90Days ?? 0).toLocaleString("id-ID")}</strong>
          </p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <p className="meta-label">Akun baru 1 tahun</p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums">
            {(summary?.newLast365Days ?? 0).toLocaleString("id-ID")}
          </p>
          <p className="mt-2 text-[11px] leading-4 text-muted">
            Cakupan: 365 hari terakhir (UTC). Diperbarui: {formatTime(summary?.generatedAt)}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
              Daftar anggota
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Cari berdasarkan email, nama, atau afiliasi. Filter status dan periode pendaftaran.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={exportHref("xlsx")} className="btn btn-outline btn-sm">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Ekspor Excel
            </a>
            <a href={exportHref("xml")} className="btn btn-outline btn-sm">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Ekspor XML
            </a>
          </div>
        </div>
        <p className="mt-2 text-[12px] text-muted">
          Ekspor mengikuti filter yang sedang aktif dan memuat semua halaman hasil.
        </p>
        <form onSubmit={handleSearch} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-[220px] flex-1 text-[13px] font-medium text-charcoal">
            Cari anggota
            <input
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="email, nama, atau afiliasi"
              className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-charcoal"
            />
          </label>
          <label className="text-[13px] font-medium text-charcoal">
            Status
            <select
              value={statusFilter}
              onChange={(event) => applyFilter({ status: event.target.value })}
              className="mt-1.5 block rounded-md border border-line bg-white px-3 py-2 text-sm text-charcoal"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[13px] font-medium text-charcoal">
            Periode daftar
            <select
              value={periodFilter}
              onChange={(event) => applyFilter({ period: event.target.value })}
              className="mt-1.5 block rounded-md border border-line bg-white px-3 py-2 text-sm text-charcoal"
            >
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-outline btn-md" disabled={loading}>
            <Search className="h-4 w-4" aria-hidden="true" />
            Cari
          </button>
        </form>

        <p className="mt-3 text-[12px] text-muted">
          {total.toLocaleString("id-ID")} akun cocok dengan filter saat ini. Halaman {page}.
        </p>

        {loading && rows.length === 0 ? (
          <p className="mt-4 text-[13px] text-muted">Memuat daftar anggota...</p>
        ) : null}
        {!loading && rows.length === 0 && !listError ? (
          <p className="mt-4 text-[13px] text-muted">Tidak ada akun yang cocok dengan filter ini.</p>
        ) : null}

        {rows.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-3 font-semibold">Nama / email</th>
                  <th className="py-2 pr-3 font-semibold">Afiliasi</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Terdaftar</th>
                  <th className="py-2 pr-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`border-b border-line/60 align-top ${
                      selectedId === row.id ? "bg-orange/5" : ""
                    }`}
                  >
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-ink">{row.name || "tanpa nama"}</p>
                      <p className="text-[11px] text-muted">{row.email}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-charcoal">{row.affiliation ?? "—"}</td>
                    <td className="py-2.5 pr-3">
                      <StatusPill status={row.status} />
                    </td>
                    <td className="py-2.5 pr-3 text-charcoal">{formatTime(row.createdAt)}</td>
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => openDetail(row.id)}
                        className="text-link text-[12px] font-semibold"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const next = Math.max(1, page - 1);
              setPage(next);
              void loadList({ q: q.trim(), status: statusFilter, period: periodFilter, page: next });
            }}
            disabled={page <= 1 || loading}
            className="btn btn-outline btn-sm disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => {
              const next = page + 1;
              setPage(next);
              void loadList({ q: q.trim(), status: statusFilter, period: periodFilter, page: next });
            }}
            disabled={!hasMore || loading}
            className="btn btn-outline btn-sm disabled:opacity-50"
          >
            Berikutnya
          </button>
        </div>
      </div>

      {selectedId ? (
        <div className="rounded-lg border border-line bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <UserRound className="h-5 w-5 text-orange" aria-hidden="true" />
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink font-heading">
                Detail profil anggota
              </h2>
            </div>
            <button type="button" onClick={closeDetail} className="btn btn-outline btn-sm">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Tutup
            </button>
          </div>

          {detailLoading ? <p className="mt-4 text-[13px] text-muted">Memuat detail...</p> : null}
          {detailError ? (
            <p className="mt-4 rounded-md border border-line bg-soft px-4 py-3 text-[13px] text-red-700">
              {detailError}
            </p>
          ) : null}

          {detail && !detailLoading ? (
            <div className="mt-4 space-y-5">
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="meta-label">Nama</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{detail.name || "—"}</dd>
                </div>
                <div>
                  <dt className="meta-label">Email</dt>
                  <dd className="mt-1 break-all text-[13px] text-charcoal">{detail.email}</dd>
                </div>
                <div>
                  <dt className="meta-label">Status akun</dt>
                  <dd className="mt-1">
                    <StatusPill status={detail.status} />
                  </dd>
                </div>
                <div>
                  <dt className="meta-label">Afiliasi</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{detail.affiliation ?? "—"}</dd>
                </div>
                <div>
                  <dt className="meta-label">Jabatan/status</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{detail.position ?? "—"}</dd>
                </div>
                <div>
                  <dt className="meta-label">Kota, provinsi</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{[detail.city, detail.province].filter(Boolean).join(", ") || "—"}</dd>
                </div>
                <div>
                  <dt className="meta-label">ORCID</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{detail.orcid ?? "—"}</dd>
                </div>
                <div>
                  <dt className="meta-label">Profil publik</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">
                    {detail.publicProfile ? "Ya" : "Tidak"}
                  </dd>
                </div>
                <div>
                  <dt className="meta-label">Terdaftar</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{formatTime(detail.createdAt)}</dd>
                </div>
                <div>
                  <dt className="meta-label">Diperbarui</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">{formatTime(detail.updatedAt)}</dd>
                </div>
                <div>
                  <dt className="meta-label">Penangguhan</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">
                    {detail.status === "suspended"
                      ? `${formatTime(detail.suspendedAt)}${detail.suspendedReason ? ` · ${detail.suspendedReason}` : ""}`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="meta-label">Minat</dt>
                  <dd className="mt-1 text-[13px] text-charcoal">
                    {detail.interests.length > 0 ? detail.interests.join(", ") : "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="meta-label">Bio</dt>
                  <dd className="mt-1 text-[13px] leading-6 text-charcoal">{detail.bio ?? "—"}</dd>
                </div>
              </dl>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-line bg-soft/40 p-3">
                  <p className="meta-label">Referensi tersimpan</p>
                  <p className="mt-1 text-[18px] font-bold text-ink tabular-nums">
                    {detail.savedWorksCount}
                  </p>
                </div>
                <div className="rounded-md border border-line bg-soft/40 p-3">
                  <p className="meta-label">Koleksi</p>
                  <p className="mt-1 text-[18px] font-bold text-ink tabular-nums">
                    {detail.collectionsCount}
                  </p>
                </div>
                <div className="rounded-md border border-line bg-soft/40 p-3">
                  <p className="meta-label">Riwayat pencarian</p>
                  <p className="mt-1 text-[18px] font-bold text-ink tabular-nums">
                    {detail.searchHistoryCount}
                  </p>
                </div>
                <div className="rounded-md border border-line bg-soft/40 p-3">
                  <p className="meta-label">Sesi aktif</p>
                  <p className="mt-1 text-[18px] font-bold text-ink tabular-nums">
                    {detail.activeSessionsCount}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-line bg-soft/40 p-4">
                <h3 className="text-[14px] font-bold text-ink font-heading">Status akun</h3>
                {detail.status === "active" ? (
                  <>
                    <label className="mt-3 block text-[13px] font-medium text-charcoal">
                      Alasan penangguhan (opsional)
                      <textarea
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        maxLength={300}
                        rows={2}
                        placeholder="misalnya: pelanggaran ketentuan penggunaan"
                        className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-charcoal"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void runAction("suspend")}
                      disabled={actionBusy !== null}
                      className="btn btn-outline btn-md mt-3 border-red-200 text-red-700 disabled:opacity-60"
                    >
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      {actionBusy === "suspend" ? "Menangguhkan..." : "Tangguhkan akun"}
                    </button>
                    <p className="mt-2 text-[12px] leading-5 text-muted">
                      Menangguhkan akun akan mencabut semua sesi aktif anggota. Tindakan ini tercatat
                      di audit log admin.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-[13px] leading-6 text-charcoal">
                      Akun ini sedang ditangguhkan. Anggota tidak dapat masuk atau memakai API
                      anggota sampai diaktifkan kembali.
                    </p>
                    <button
                      type="button"
                      onClick={() => void runAction("reactivate")}
                      disabled={actionBusy !== null}
                      className="btn btn-primary btn-md mt-3 disabled:opacity-60"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      {actionBusy === "reactivate" ? "Mengaktifkan..." : "Aktifkan kembali"}
                    </button>
                    <p className="mt-2 text-[12px] leading-5 text-muted">
                      Tindakan ini tercatat di audit log admin.
                    </p>
                  </>
                )}
                {actionError ? (
                  <p className="mt-3 text-[13px] text-red-700">Gagal: {actionError}</p>
                ) : null}
                {actionMessage ? (
                  <p className="mt-3 text-[13px] text-emerald-700">{actionMessage}</p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
