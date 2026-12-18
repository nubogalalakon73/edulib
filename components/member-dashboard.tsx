"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bookmark, FolderKanban, History, LogOut, Plus } from "lucide-react";

interface SavedWorkMetadata {
  abstract?: string;
  doi?: string;
  sourceId?: string;
  sourceName?: string;
  sourceUrl?: string;
  journalUrl?: string;
  publisher?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  workUrl?: string;
}

interface SavedWork {
  id: string;
  workKey: string;
  title: string;
  authors: string;
  year: number | null;
  url: string | null;
  metadata?: SavedWorkMetadata | null;
  notes: string | null;
}

interface Collection {
  id: string;
  name: string;
  description: string | null;
  itemCount: number;
}

interface HistoryItem {
  id: string;
  query: string;
  searchedAt: string;
}

export function MemberDashboard({ memberName }: { memberName: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState<SavedWork[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [moveTarget, setMoveTarget] = useState<Record<string, string>>({});
  const [expandedAbstract, setExpandedAbstract] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCollection, setNewCollection] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    try {
      const [s, c, h] = await Promise.all([
        fetch("/api/member/saved").then((r) => r.json()),
        fetch("/api/member/collections").then((r) => r.json()),
        fetch("/api/member/history").then((r) => r.json()),
      ]);
      setSaved(s.ok ? s.items : []);
      setCollections(c.ok ? c.items : []);
      setHistory(h.ok ? h.items : []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, []);

  async function moveToCollection(work: SavedWork, collectionId: string) {
    if (!collectionId) return;
    await fetch("/api/member/collections/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        collectionId,
        workKey: work.workKey,
        title: work.title,
        authors: work.authors,
        year: work.year,
        url: work.url,
        metadata: work.metadata ?? {},
      }),
    });
    setLoading(true);
    void load().finally(() => setLoading(false));
  }

  async function deleteCollection(id: string) {
    if (!confirm("Hapus koleksi ini?")) return;
    await fetch("/api/member/collections", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setLoading(true);
    void load().finally(() => setLoading(false));
  }

  async function deleteHistory(id: string) {
    await fetch("/api/member/history", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setLoading(true);
    void load().finally(() => setLoading(false));
  }

  async function unsave(id: string) {
    await fetch("/api/member/saved", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setLoading(true);
    void load().finally(() => setLoading(false));
  }

  async function createCollection() {
    if (!newCollection.trim()) return;
    setCreating(true);
    await fetch("/api/member/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCollection.trim() }),
    });
    setNewCollection("");
    setCreating(false);
    setLoading(true);
    void load().finally(() => setLoading(false));
  }

  function exportBibtex() {
    const lines = saved.map((w, i) => {
      const key = `edulib${i + 1}`;
      const authors = w.authors.split(/,\s*/).map((a) => a.trim()).filter(Boolean).join(" and ");
      return `@article{${key},
  title = {${w.title}},
  author = {${authors}},
  year = {${w.year ?? ""}},
  url = {${w.url ?? ""}}
}`;
    });
    download("edulib-saved.bib", lines.join("\n\n"));
  }

  function exportRis() {
    const blocks = saved.map((w) => {
      const authors = w.authors.split(/,\s*/).map((a) => a.trim()).filter(Boolean);
      const au = authors.map((a) => `AU  - ${a}`).join("\n");
      return `TY  - JOUR\nTI  - ${w.title}\n${au}\nPY  - ${w.year ?? ""}\nUR  - ${w.url ?? ""}\nER  - `;
    });
    download("edulib-saved.ris", blocks.join("\n\n"));
  }

  function download(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function logout() {
    await fetch("/api/member/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="container-edu py-10 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Research Workspace</p>
          <h1 className="mt-2 text-[28px] font-bold tracking-[-0.03em] text-ink font-heading">Ruang Riset Anda</h1>
          <p className="mt-1 text-sm text-muted">Halo, {memberName}. Kelola simpanan, koleksi, dan riwayat riset Anda di sini.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/member/profile" className="btn btn-outline btn-sm">Profil</Link>
          <button onClick={logout} className="btn btn-outline btn-sm inline-flex items-center gap-2">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Keluar
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2 text-muted"><Bookmark className="h-4 w-4" /> <span className="text-xs font-semibold uppercase tracking-[0.12em]">Saved works</span></div>
          <p className="mt-2 text-3xl font-bold text-ink">{saved.length}</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2 text-muted"><FolderKanban className="h-4 w-4" /> <span className="text-xs font-semibold uppercase tracking-[0.12em]">Collections</span></div>
          <p className="mt-2 text-3xl font-bold text-ink">{collections.length}</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2 text-muted"><History className="h-4 w-4" /> <span className="text-xs font-semibold uppercase tracking-[0.12em]">Recent searches</span></div>
          <p className="mt-2 text-3xl font-bold text-ink">{history.length}</p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[20px] font-bold text-ink font-heading">Saved Publications</h2>
            {saved.length > 0 ? (
              <div className="flex gap-2">
                <button onClick={exportBibtex} className="btn btn-outline btn-sm">Ekspor BibTeX</button>
                <button onClick={exportRis} className="btn btn-outline btn-sm">Ekspor RIS</button>
              </div>
            ) : null}
          </div>
          {loading ? (
            <p className="mt-3 text-sm text-muted">Memuat...</p>
          ) : saved.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Belum ada publikasi tersimpan. Simpan dari halaman detail publikasi.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {saved.map((w) => {
                const meta = w.metadata ?? {};
                const abstract = typeof meta.abstract === "string" ? meta.abstract : "";
                const sourceHref = meta.sourceUrl || (meta.sourceId ? `/sources/${meta.sourceId}` : null);
                const workHref = meta.workUrl || `/works/${w.workKey}`;
                const externalUrl = w.url || (meta.journalUrl ?? null);
                const volumeIssue = [meta.volume ? `Vol. ${meta.volume}` : "", meta.issue ? `No. ${meta.issue}` : "", meta.pages].filter(Boolean).join(", ");
                return (
                  <li key={w.id} className="rounded-lg border border-line bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={workHref} className="text-[15px] font-semibold text-ink line-clamp-2 hover:text-orange-hover">
                          {w.title}
                        </Link>
                        <p className="mt-1 text-xs text-muted">{w.authors}{w.year ? ` · ${w.year}` : ""}</p>
                        {meta.sourceName || meta.publisher || meta.doi || volumeIssue ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                            {meta.sourceName ? (
                              sourceHref ? (
                                <Link href={sourceHref} className="font-medium text-charcoal hover:text-orange-hover">{meta.sourceName}</Link>
                              ) : (
                                <span className="font-medium text-charcoal">{meta.sourceName}</span>
                              )
                            ) : null}
                            {meta.publisher ? <span>{meta.publisher}</span> : null}
                            {volumeIssue ? <span>{volumeIssue}</span> : null}
                            {meta.doi ? (
                              <a href={`https://doi.org/${meta.doi}`} target="_blank" rel="noopener noreferrer" className="font-mono text-[11px] text-orange-hover hover:underline">DOI: {meta.doi}</a>
                            ) : null}
                          </div>
                        ) : null}
                        {abstract ? (
                          <div className="mt-2 rounded-md bg-soft/70 p-2.5">
                            <p className={`text-xs leading-5 text-charcoal ${expandedAbstract[w.id] ? "" : "line-clamp-3"}`}>{abstract}</p>
                            {abstract.length > 220 ? (
                              <button
                                type="button"
                                onClick={() => setExpandedAbstract((prev) => ({ ...prev, [w.id]: !prev[w.id] }))}
                                className="mt-1 text-xs font-medium text-orange-hover hover:underline"
                              >
                                {expandedAbstract[w.id] ? "Tampilkan lebih sedikit" : "Baca abstrak lengkap"}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                          <Link href={workHref} className="text-orange-hover hover:underline">Detail publikasi</Link>
                          {sourceHref ? <Link href={sourceHref} className="text-orange-hover hover:underline">Halaman jurnal</Link> : null}
                          {externalUrl ? (
                            <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="text-orange-hover hover:underline">Buka sumber</a>
                          ) : null}
                          {meta.journalUrl && meta.journalUrl !== externalUrl ? (
                            <a href={meta.journalUrl} target="_blank" rel="noopener noreferrer" className="text-orange-hover hover:underline">Situs jurnal</a>
                          ) : null}
                        </div>
                        {w.notes ? <p className="mt-2 text-xs text-charcoal italic">{w.notes}</p> : null}
                        {collections.length > 0 ? (
                          <div className="mt-2 flex items-center gap-2">
                            <select
                              value={moveTarget[w.id] ?? ""}
                              onChange={(e) => { const v = e.target.value; setMoveTarget((prev) => { const n = Object.assign({}, prev); n[w.id] = v; return n; }); }}
                              className="rounded-md border border-line bg-white px-2 py-1 text-xs"
                            >
                              <option value="">Pindah ke koleksi...</option>
                              {collections.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                const cid = moveTarget[w.id];
                                if (cid) moveToCollection(w, cid);
                              }}
                              className="text-xs text-orange-hover hover:underline"
                            >
                              Pindah
                            </button>
                          </div>
                        ) : null}
                      </div>
                      <button onClick={() => unsave(w.id)} className="shrink-0 text-xs text-muted hover:text-red-600">
                        Hapus
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="lg:col-span-5 space-y-6">
          <section>
            <h2 className="text-[20px] font-bold text-ink font-heading">My Research Library</h2>
            <div className="mt-3 flex gap-2">
              <input
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                placeholder="Nama koleksi baru"
                className="flex-1 rounded-md border border-line bg-white px-3 py-2 text-sm"
              />
              <button onClick={createCollection} disabled={creating} className="btn btn-primary btn-sm inline-flex items-center gap-1">
                <Plus className="h-4 w-4" /> Buat
              </button>
            </div>
            {collections.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada koleksi.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {collections.map((c) => (
                  <li key={c.id} className="rounded-md border border-line bg-white px-4 py-3">
                    <p className="text-sm font-semibold text-ink">{c.name}</p>
                    <p className="text-xs text-muted">{c.itemCount} publikasi</p>
                    <button onClick={() => deleteCollection(c.id)} className="mt-1 text-xs text-muted hover:text-red-600">Hapus</button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="text-[20px] font-bold text-ink font-heading">Research Alerts</h2>
            <p className="mt-2 text-sm text-muted">Pemberitahuan publikasi baru berdasarkan kata kunci (tahap 2).</p>
          </section>

          <section>
            <h2 className="text-[20px] font-bold text-ink font-heading">Riwayat Pencarian</h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Belum ada riwayat.</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {history.slice(0, 10).map((h) => (
                  <li key={h.id} className="text-sm text-charcoal">
                    <Link href={`/search?q=${encodeURIComponent(h.query)}`} className="hover:text-orange-hover">
                      {h.query}
                    </Link>
                    <span className="ml-2 text-xs text-muted">{new Date(h.searchedAt.replace(" ", "T") + "Z").toLocaleDateString("id-ID")}</span>
                    <button onClick={() => deleteHistory(h.id)} className="ml-2 text-xs text-muted hover:text-red-600">Hapus</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}