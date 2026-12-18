"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MemberSignupForm() {
  const router = useRouter();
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
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.error ?? "signup_failed");
        return;
      }
      router.push("/member");
      router.refresh();
    } catch {
      setError("network_error");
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
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary btn-md w-full"
      >
        {loading ? "Memproses..." : "Daftar"}
      </button>
      <p className="text-center text-sm text-muted">
        Sudah punya akun?{" "}
        <a href="/member/login" className="font-medium text-orange-hover underline">Masuk</a>
      </p>
    </form>
  );
}