"use client";

import { useState } from "react";

const inputClass =
  "mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none";

const forgotErrors: Record<string, string> = {
  invalid_email: "Format email belum benar.",
  email_not_configured: "Pengiriman email sedang belum aktif. Hubungi kami lewat halaman Kontak.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
};

const resetErrors: Record<string, string> = {
  invalid_token: "Tautan sudah kedaluwarsa atau sudah dipakai. Minta tautan baru.",
  weak_password: "Password minimal 8 karakter.",
  mismatch: "Kedua password belum sama.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
};

const fallbackError = "Terjadi kendala. Coba lagi sebentar lagi.";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/member/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setError(forgotErrors[data.error as string] ?? fallbackError);
        return;
      }
      setSent(true);
    } catch {
      setError(fallbackError);
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="mt-5 space-y-3 text-sm text-charcoal" role="status">
        <p>
          Jika <strong>{email}</strong> terdaftar di EDULIB, tautan untuk membuat password baru sudah dikirim. Tautan berlaku 60 menit.
        </p>
        <p className="text-muted">Belum masuk? Periksa folder spam, atau minta lagi setelah dua menit.</p>
        <a href="/member/login" className="btn btn-outline btn-md w-full">Kembali ke halaman masuk</a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4">
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="forgot-email">Email akun</label>
        <input id="forgot-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button type="submit" disabled={loading} className="btn btn-primary btn-md w-full">
        {loading ? "Mengirim..." : "Kirim tautan atur ulang"}
      </button>
      <p className="text-center text-sm text-muted">
        Ingat password?{" "}
        <a href="/member/login" className="font-medium text-orange-hover underline">Masuk</a>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!token) {
    return (
      <div className="mt-5 space-y-3 text-sm text-charcoal">
        <p>Tautan tidak lengkap. Buka tautan langsung dari email, atau minta tautan baru.</p>
        <a href="/member/forgot-password" className="btn btn-primary btn-md w-full">Minta tautan baru</a>
      </div>
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(resetErrors.mismatch);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/member/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setError(resetErrors[data.error as string] ?? fallbackError);
        return;
      }
      setDone(true);
    } catch {
      setError(fallbackError);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="mt-5 space-y-3 text-sm text-charcoal" role="status">
        <p>Password baru sudah disimpan. Semua sesi lama sudah keluar, jadi silakan masuk lagi.</p>
        <a href="/member/login" className="btn btn-primary btn-md w-full">Masuk</a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4">
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="reset-password">Password baru</label>
        <input id="reset-password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="reset-confirm">Ulangi password baru</label>
        <input id="reset-confirm" type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
      </div>
      <p className="text-xs text-muted">Minimal 8 karakter.</p>
      {error ? (
        <p className="text-sm text-red-600">
          {error}
          {error === resetErrors.invalid_token ? (
            <> <a href="/member/forgot-password" className="font-medium underline">Minta tautan baru</a></>
          ) : null}
        </p>
      ) : null}
      <button type="submit" disabled={loading} className="btn btn-primary btn-md w-full">
        {loading ? "Menyimpan..." : "Simpan password baru"}
      </button>
    </form>
  );
}
