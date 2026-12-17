"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";

export function AdminSigninForm({
  labels,
  disabled,
}: {
  labels: Dictionary["signIn"];
  disabled?: boolean;
}) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token.trim()) {
      setError(labels.invalidToken);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        if (data.error === "admin_disabled") setError(labels.notConfigured);
        else if (data.error === "unauthorized") setError(labels.invalidToken);
        else setError(labels.failed);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
    }
  }

  if (disabled) {
    return (
      <p className="mt-6 rounded-md border border-line bg-soft px-4 py-3.5 text-[13px] leading-6 text-charcoal">
        {labels.disabledNotice}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6">
      <label className="block text-[13px] font-medium text-charcoal">
        {labels.tokenLabel}
        <input
          type="password"
          autoComplete="off"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder={labels.tokenPlaceholder}
          className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-orange"
        />
      </label>
      {error ? <p className="mt-3 text-[13px] text-red-700">{error}</p> : null}
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary btn-md disabled:opacity-60">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          {busy ? labels.submitting : labels.submit}
        </button>
        <Link href="/search?type=works" className="btn btn-outline btn-md">
          {labels.cta}
        </Link>
        <Link href="/" className="btn btn-outline btn-md">
          {labels.home}
        </Link>
      </div>
    </form>
  );
}
