"use client";

import { useState } from "react";

export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, email, password }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error ?? "Permintaan gagal.");
      setMessage(result.message);
      if (!result.needsEmailConfirmation) window.location.assign("/library");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div className="flex gap-2 rounded-md bg-soft p-1">
        <button type="button" onClick={() => setMode("signin")} className={`flex-1 rounded px-3 py-2 text-sm font-semibold ${mode === "signin" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Masuk</button>
        <button type="button" onClick={() => setMode("signup")} className={`flex-1 rounded px-3 py-2 text-sm font-semibold ${mode === "signup" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>Buat akun</button>
      </div>
      <label className="block text-sm font-medium text-ink">Email
        <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2.5" />
      </label>
      <label className="block text-sm font-medium text-ink">Password
        <input type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2.5" />
      </label>
      {message ? <p role="status" className="rounded-md bg-soft px-3 py-2 text-sm text-charcoal">{message}</p> : null}
      <button disabled={busy} type="submit" className="btn btn-primary btn-md w-full disabled:opacity-60">{busy ? "Memproses..." : mode === "signup" ? "Daftar EDULIB" : "Masuk ke EDULIB"}</button>
      <p className="text-xs leading-5 text-muted">Dengan membuat akun, Anda menyetujui kebijakan privasi dan ketentuan penggunaan EDULIB.</p>
    </form>
  );
}
