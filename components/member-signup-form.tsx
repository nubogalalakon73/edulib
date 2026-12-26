"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const signupErrors: Record<string, string> = {
  email_taken: "Email sudah terdaftar. Silakan masuk.",
  invalid_email: "Format email belum benar.",
  weak_password: "Password minimal 8 karakter.",
  invalid_name: "Nama maksimal 100 karakter.",
  missing_fields: "Email dan password wajib diisi.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  session_failed: "Sesi masuk gagal dibuat. Coba lagi.",
  create_failed: "Akun gagal dibuat. Coba lagi.",
  invalid_json: "Permintaan belum valid. Muat ulang halaman lalu coba lagi.",
  signup_failed: "Pendaftaran gagal. Coba lagi sebentar lagi.",
};

const fallbackError = "Pendaftaran gagal. Coba lagi sebentar lagi.";

export function MemberSignupForm({ next }: { next?: string } = {}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/member/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setError(signupErrors[data.error as string] ?? fallbackError);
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
        <label className="block text-sm font-medium text-charcoal" htmlFor="signup-name">Nama</label>
        <input
          id="signup-name"
          type="text"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="signup-email">Email</label>
        <input
          id="signup-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-charcoal" htmlFor="signup-password">Password (min. 8 karakter)</label>
        <input
          id="signup-password"
          type="password"
          required
          minLength={8}
          maxLength={200}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary btn-md w-full"
      >
        {loading ? "Memproses..." : "Daftar"}
      </button>
      {done && next && (
        <p className="rounded-md border border-line bg-soft px-3 py-2 text-sm text-charcoal" role="status">
          Berhasil. Unduhan dimulai. Kalau belum mulai, <a href={next} className="font-medium text-orange-hover underline">klik di sini</a>, lalu lanjut ke <a href="/member" className="font-medium text-orange-hover underline">akun Anda</a>.
        </p>
      )}
      <p className="text-center text-sm text-muted">
        Sudah punya akun?{" "}
        <a href={next ? `/member/login?next=${encodeURIComponent(next)}` : "/member/login"} className="font-medium text-orange-hover underline">Masuk</a>
      </p>
    </form>
  );
}
