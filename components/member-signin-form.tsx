"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const loginErrors: Record<string, string> = {
  invalid_credentials: "Email atau password belum benar.",
  invalid_email: "Format email belum benar.",
  missing_fields: "Email dan password wajib diisi.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  session_failed: "Sesi masuk gagal dibuat. Coba lagi.",
  invalid_json: "Permintaan belum valid. Muat ulang halaman lalu coba lagi.",
  login_failed: "Gagal masuk. Coba lagi sebentar lagi.",
};

const fallbackError = "Gagal masuk. Coba lagi sebentar lagi.";

export function MemberSigninForm({ next }: { next?: string } = {}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/member/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setError(loginErrors[data.error as string] ?? fallbackError);
        return;
      }
      if (next) {
        // A download or other server route: a full navigation, not a client push.
        setDone(true);
        window.location.assign(next);
        return;
      }
      router.push("/member");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4">
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="member-email">Email</label>
        <input
          id="member-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="member-password">Password</label>
        <input
          id="member-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      <p className="-mt-2 text-right text-sm">
        <a href="/member/forgot-password" className="font-medium text-orange-hover underline">Lupa password?</a>
      </p>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary btn-md w-full"
      >
        {loading ? "Memproses..." : "Masuk"}
      </button>
      {done && next && (
        <p className="rounded-md border border-line bg-soft px-3 py-2 text-sm text-charcoal" role="status">
          Berhasil. Unduhan dimulai. Kalau belum mulai, <a href={next} className="font-medium text-orange-hover underline">klik di sini</a>, lalu lanjut ke <a href="/member" className="font-medium text-orange-hover underline">akun Anda</a>.
        </p>
      )}
      <p className="text-center text-sm text-muted">
        Belum punya akun?{" "}
        <a href={next ? `/member/signup?next=${encodeURIComponent(next)}` : "/member/signup"} className="font-medium text-orange-hover underline">Daftar</a>
      </p>
    </form>
  );
}
