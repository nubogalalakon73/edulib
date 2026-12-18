"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MemberSigninForm() {
  const router = useRouter();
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
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.error ?? "login_failed");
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
        <label className="block text-sm font-medium text-charcoal" htmlFor="member-email">Email</label>
        <input
          id="member-email"
          type="email"
          required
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
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-orange focus:outline-none"
        />
      </div>
      <p className="-mt-2 text-right text-sm">
        <a href="/member/forgot-password" className="font-medium text-orange-hover underline">Lupa password?</a>
      </p>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary btn-md w-full"
      >
        {loading ? "Memproses..." : "Masuk"}
      </button>
      <p className="text-center text-sm text-muted">
        Belum punya akun?{" "}
        <a href="/member/signup" className="font-medium text-orange-hover underline">Daftar</a>
      </p>
    </form>
  );
}