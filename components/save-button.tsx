"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";

interface SaveButtonProps {
  workId: string;
  labels: Pick<Dictionary["workCard"], "save" | "saved" | "remove">;
  size?: "sm" | "md";
}

export function SaveButton({ workId, labels, size = "sm" }: SaveButtonProps) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/library?workId=${encodeURIComponent(workId)}`, { cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (active && data) setSaved(Array.isArray(data.items) && data.items.length > 0); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [workId]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const response = saved
        ? await fetch(`/api/library?workId=${encodeURIComponent(workId)}`, { method: "DELETE" })
        : await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workId }) });
      if (response.status === 401) {
        window.location.assign(`/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      if (!response.ok) throw new Error("Library update failed");
      setSaved(!saved);
    } catch {
      window.alert("Publikasi belum dapat disimpan. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved}
      title={saved ? labels.remove : labels.save}
      className={`btn btn-sm ${size === "md" ? "btn-md" : ""} ${saved
        ? "border border-orange bg-orange-tint text-ink hover:border-orange-hover"
        : "btn-outline"} disabled:opacity-60`}>
      {saved ? <BookmarkCheck className="h-3.5 w-3.5 text-orange-hover" aria-hidden="true" />
        : <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
      <span>{saved ? labels.saved : labels.save}</span>
    </button>
  );
}
