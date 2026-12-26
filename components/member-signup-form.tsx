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

export function MemberSignupForm({ next, googleHref }: { next?: string; googleHref?: string } = {}) {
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
      {googleHref && (
        <>
          <a href={googleHref} className="btn btn-outline btn-md flex w-full items-center justify-center gap-2">
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-4 w-4">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Daftar dengan Google
          </a>
          <p className="text-center text-xs text-muted">atau dengan email</p>
        </>
      )}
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
