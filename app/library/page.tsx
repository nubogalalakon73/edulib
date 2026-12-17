"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Saved = { work_id: string; created_at: string; works?: { id: string; title: string; year: number; original_url?: string | null; doi?: string | null } | null };

export default function LibraryPage() {
  const [items, setItems] = useState<Saved[]>([]);
  const [message, setMessage] = useState("Memuat perpustakaan...");
  useEffect(() => {
    fetch("/api/library", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (response.status === 401) { setMessage("Masuk untuk melihat perpustakaan pribadi."); return; }
      if (!response.ok) throw new Error(data.error ?? "Gagal memuat perpustakaan.");
      setItems(data.items ?? []);
      setMessage(data.items?.length ? "" : "Belum ada publikasi tersimpan. Simpan publikasi dari halaman pencarian.");
    }).catch(() => setMessage("Perpustakaan belum dapat dimuat."));
  }, []);
  async function remove(workId: string) {
    const response = await fetch(`/api/library?workId=${encodeURIComponent(workId)}`, { method: "DELETE" });
    if (response.ok) setItems(current => current.filter(item => item.work_id !== workId));
  }
  return <main className="container-edu py-12 lg:py-16">
    <p className="eyebrow">EDULIB · AKUN</p>
    <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Perpustakaan Saya</h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Publikasi yang Anda simpan tersinkron dengan akun dan dapat diakses dari perangkat lain.</p>
    {message ? <div className="mt-8 rounded-lg border border-line bg-white p-5 text-sm text-muted">{message}{message.startsWith("Masuk") ? <Link className="ml-2 font-semibold text-orange-hover underline" href="/signin">Masuk atau daftar</Link> : null}</div> : null}
    <ul className="mt-8 divide-y divide-line border-y border-line">
      {items.map(item => <li key={item.work_id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="font-semibold text-ink">{item.works?.title ?? item.work_id}</h2><p className="mt-1 text-xs text-muted">{item.works?.year ?? "Tahun tidak tersedia"} · {item.works?.doi ?? "DOI tidak tersedia"}</p>{item.works?.original_url ? <a className="mt-1 inline-block text-xs text-orange-hover underline" href={item.works.original_url} target="_blank" rel="noreferrer">Buka sumber</a> : null}</div>
        <button onClick={() => remove(item.work_id)} className="btn btn-outline btn-sm">Hapus</button>
      </li>)}
    </ul>
  </main>;
}
