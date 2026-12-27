"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bookmark, Download, FolderKanban, History, LogOut, Plus } from "lucide-react";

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

interface CollectionItem {
  id: string;
  workKey: string;
  title: string;
  authors: string;
  year: number | null;
  url: string | null;
  metadata?: SavedWorkMetadata | null;
  addedAt: string;
}

interface HistoryItem {
  id: string;
  query: string;
  resultCount: number;
  searchedAt: string;
}

const actionErrorMessages: Record<string, string> = {
  unauthorized: "Sesi Anda sudah berakhir. Silakan masuk lagi.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  invalid_json: "Permintaan belum valid. Muat ulang halaman lalu coba lagi.",
  missing_fields: "Data belum lengkap.",
  missing_name: "Nama koleksi wajib diisi.",
  invalid_name: "Nama koleksi terlalu panjang (maksimal 120 karakter).",
  invalid_description: "Deskripsi koleksi terlalu panjang (maksimal 1000 karakter).",
  collection_not_found: "Koleksi tidak ditemukan atau sudah dihapus.",
  invalid_notes: "Catatan pribadi maksimal 2000 karakter.",
  load_failed: "Gagal memuat data. Coba lagi.",
  save_failed: "Gagal menyimpan perubahan. Coba lagi.",
  create_failed: "Koleksi gagal dibuat. Coba lagi.",
  update_failed: "Perubahan gagal disimpan. Coba lagi.",
  delete_failed: "Gagal menghapus. Coba lagi.",
  item_add_failed: "Publikasi gagal ditambahkan ke koleksi. Coba lagi.",
  item_delete_failed: "Publikasi gagal dikeluarkan dari koleksi. Coba lagi.",
  request_failed: "Terjadi kendala. Coba lagi sebentar lagi.",
};

function friendlyError(code: string): string {
  return actionErrorMessages[code] ?? actionErrorMessages.request_failed;
}

async function requestJson(input: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(input, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "request_failed");
  }
  return data;
}

function formatDateTime(value: string): string {
  const iso = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(date);
  } catch {
    return value;
  }
}

export interface DashboardDownload {
  slug: string;
  title: string;
  sizeLabel: string;
  href: string;
}

interface MemberDashboardProps {
  memberName: string;
  /** Version stamp of the member's avatar, or null without one. */
  avatarVersion?: string | null;
  downloads?: DashboardDownload[];
  /** Name and institution filled in: downloads are open. */
  biodataComplete?: boolean;
  biodataHref?: string;
  /** The download a member came for from an article, marked in the list. */
  highlightDownload?: string;
  /** Started once on arrival from an article's download button. */
  autoDownloadHref?: string;
}

export function MemberDashboard({
  memberName,
  avatarVersion = null,
  downloads = [],
  biodataComplete = true,
  biodataHref = "/member/profile",
  highlightDownload,
  autoDownloadHref,
}: MemberDashboardProps) {
  const [autoDownloadStarted, setAutoDownloadStarted] = useState(false);
  useEffect(() => {
    if (!autoDownloadHref) return;
    // Drop ?unduh= so a reload or back button does not start the file again.
    window.history.replaceState(null, "", "/member#unduhan");
    window.location.assign(autoDownloadHref);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time note after starting the file
    setAutoDownloadStarted(true);
  }, [autoDownloadHref]);
  const router = useRouter();
  const [saved, setSaved] = useState<SavedWork[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [expandedAbstract, setExpandedAbstract] = useState<Record<string, boolean>>({});
  const [moveTarget, setMoveTarget] = useState<Record<string, string>>({});
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const [newCollection, setNewCollection] = useState("");
  const [newCollectionDescription, setNewCollectionDescription] = useState("");
  const [editingCollection, setEditingCollection] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null);
  const [collectionItems, setCollectionItems] = useState<CollectionItem[]>([]);
  const [collectionItemsLoading, setCollectionItemsLoading] = useState(false);
  const [collectionItemsError, setCollectionItemsError] = useState<string | null>(null);

  async function load(showSpinner = true) {
    if (showSpinner) setLoading(true);
    setLoadError(null);
    try {
      const [s, c, h] = await Promise.all([
        requestJson("/api/member/saved"),
        requestJson("/api/member/collections"),
        requestJson("/api/member/history"),
      ]);
      setSaved(Array.isArray(s.items) ? (s.items as SavedWork[]) : []);
      setCollections(Array.isArray(c.items) ? (c.items as Collection[]) : []);
      setHistory(Array.isArray(h.items) ? (h.items as HistoryItem[]) : []);
    } catch (error) {
      setLoadError(friendlyError(error instanceof Error ? error.message : "load_failed"));
    } finally {
      if (showSpinner) setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function initialLoad() {
      try {
        const [s, c, h] = await Promise.all([
          requestJson("/api/member/saved"),
          requestJson("/api/member/collections"),
          requestJson("/api/member/history"),
        ]);
        if (cancelled) return;
        setSaved(Array.isArray(s.items) ? (s.items as SavedWork[]) : []);
        setCollections(Array.isArray(c.items) ? (c.items as Collection[]) : []);
        setHistory(Array.isArray(h.items) ? (h.items as HistoryItem[]) : []);
      } catch (error) {
        if (cancelled) return;
        setLoadError(friendlyError(error instanceof Error ? error.message : "load_failed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void initialLoad();
    return () => {
      cancelled = true;
    };
  }, []);

  async function runAction(key: string, action: () => Promise<void>, successMessage?: string) {
    setBusyKey(key);
    setActionError(null);
    setActionMessage(null);
    try {
      await action();
      if (successMessage) setActionMessage(successMessage);
      await load(false);
    } catch (error) {
      setActionError(friendlyError(error instanceof Error ? error.message : "request_failed"));
    } finally {
      setBusyKey(null);
    }
  }

  async function refreshCollectionItems(collectionId: string) {
    const data = await requestJson(`/api/member/collections/items?collectionId=${encodeURIComponent(collectionId)}`);
    setCollectionItems(Array.isArray(data.items) ? (data.items as CollectionItem[]) : []);
  }

  async function toggleCollection(id: string) {
    if (openCollectionId === id) {
      setOpenCollectionId(null);
      setCollectionItems([]);
      setCollectionItemsError(null);
      return;
    }
    setOpenCollectionId(id);
    setCollectionItems([]);
    setCollectionItemsError(null);
    setCollectionItemsLoading(true);
    try {
      await refreshCollectionItems(id);
    } catch (error) {
      setCollectionItemsError(friendlyError(error instanceof Error ? error.message : "load_failed"));
    } finally {
      setCollectionItemsLoading(false);
    }
  }

  async function moveToCollection(work: SavedWork, collectionId: string) {
    if (!collectionId) return;
    await runAction(
      `move-${work.id}`,
      async () => {
        await requestJson("/api/member/collections/items", {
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
        setMoveTarget((prev) => ({ ...prev, [work.id]: "" }));
        if (openCollectionId === collectionId) {
          await refreshCollectionItems(collectionId).catch(() => {});
        }
      },
      "Publikasi ditambahkan ke koleksi.",
    );
  }

  async function removeFromCollection(collectionId: string, workKey: string) {
    if (!confirm("Keluarkan publikasi ini dari koleksi? Publikasi tetap ada di data global dan simpanan Anda.")) return;
    const key = `rm-${collectionId}-${workKey}`;
    setBusyKey(key);
    setActionError(null);
    setActionMessage(null);
    try {
      await requestJson("/api/member/collections/items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collectionId, workKey }),
      });
      setActionMessage("Publikasi dikeluarkan dari koleksi. Data publikasi global tidak berubah.");
      await load(false);
      if (openCollectionId === collectionId) {
        await refreshCollectionItems(collectionId);
      }
    } catch (error) {
      setActionError(friendlyError(error instanceof Error ? error.message : "item_delete_failed"));
    } finally {
      setBusyKey(null);
    }
  }

  async function unsave(id: string) {
    if (!confirm("Hapus publikasi ini dari simpanan Anda?")) return;
    await runAction(
      `unsave-${id}`,
      async () => {
        await requestJson("/api/member/saved", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (editingNotes === id) {
          setEditingNotes(null);
          setNoteDraft("");
        }
      },
      "Publikasi dihapus dari simpanan.",
    );
  }

  function startEditNotes(work: SavedWork) {
    setEditingNotes(work.id);
    setNoteDraft(work.notes ?? "");
  }

  async function saveNotes(work: SavedWork) {
    await runAction(
      `notes-${work.id}`,
      async () => {
        await requestJson("/api/member/saved", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: work.id, notes: noteDraft.trim() || null }),
        });
        setEditingNotes(null);
        setNoteDraft("");
      },
      "Catatan pribadi disimpan.",
    );
  }

  async function createCollection() {
    const name = newCollection.trim();
    if (!name) {
      setActionError("Nama koleksi wajib diisi.");
      setActionMessage(null);
      return;
    }
    await runAction(
      "create-collection",
      async () => {
        await requestJson("/api/member/collections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, description: newCollectionDescription.trim() || null }),
        });
        setNewCollection("");
        setNewCollectionDescription("");
      },
      "Koleksi dibuat.",
    );
  }

  function startEditCollection(collection: Collection) {
    setEditingCollection(collection.id);
    setEditName(collection.name);
    setEditDescription(collection.description ?? "");
  }

  async function saveCollection(id: string) {
    const name = editName.trim();
    if (!name) {
      setActionError("Nama koleksi wajib diisi.");
      setActionMessage(null);
      return;
    }
    await runAction(
      `edit-${id}`,
      async () => {
        await requestJson("/api/member/collections", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, name, description: editDescription.trim() || null }),
        });
        setEditingCollection(null);
      },
      "Koleksi diperbarui.",
    );
  }

  async function deleteCollection(id: string) {
    if (!confirm("Hapus koleksi ini? Publikasi di data global dan simpanan Anda tidak ikut terhapus.")) return;
    await runAction(
      `delete-collection-${id}`,
      async () => {
        await requestJson("/api/member/collections", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (openCollectionId === id) {
          setOpenCollectionId(null);
          setCollectionItems([]);
          setCollectionItemsError(null);
        }
        if (editingCollection === id) setEditingCollection(null);
      },
      "Koleksi dihapus.",
    );
  }

  async function deleteHistory(id: string) {
    await runAction(
      `hist-${id}`,
      async () => {
        await requestJson("/api/member/history", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
      },
      "Riwayat pencarian dihapus.",
    );
  }

  async function clearHistory() {
    if (!confirm("Hapus semua riwayat pencarian?")) return;
    await runAction(
      "clear-history",
      async () => {
        await requestJson("/api/member/history", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ all: true }),
        });
      },
      "Semua riwayat pencarian dihapus.",
    );
  }

  function oneLine(value: string): string {
    return value.replace(/\s+/g, " ").trim();
  }

  function exportBibtex() {
    const lines = saved.map((w, i) => {
      const key = `edulib${i + 1}`;
      const meta = w.metadata ?? {};
      const authors = w.authors.split(/,\s*/).map((a) => a.trim()).filter(Boolean).join(" and ");
      const doi = meta.doi?.trim();
      const fields: Array<[string, string | null | undefined]> = [
        ["title", w.title],
        ["author", authors],
        ["journal", meta.sourceName],
        ["year", w.year != null ? String(w.year) : undefined],
        ["volume", meta.volume],
        ["number", meta.issue],
        ["pages", meta.pages],
        ["doi", doi],
        ["url", w.url || (doi ? `https://doi.org/${doi}` : undefined)],
        ["abstract", meta.abstract],
      ];
      const body = fields
        .filter((entry): entry is [string, string] => Boolean(entry[1] && entry[1].trim()))
        .map(([name, value]) => `  ${name} = {${oneLine(value)}},`)
        .join("\n");
      return `@article{${key},\n${body}\n}`;
    });
    download("edulib-saved.bib", lines.join("\n\n"));
  }

  function exportRis() {
    const risLine = (tag: string, value: string | null | undefined): string | null =>
      value && value.trim() ? `${tag}  - ${oneLine(value)}` : null;
    const blocks = saved.map((w) => {
      const meta = w.metadata ?? {};
      const authors = w.authors.split(/,\s*/).map((a) => a.trim()).filter(Boolean);
      const doi = meta.doi?.trim();
      const lines = [
        "TY  - JOUR",
        risLine("TI", w.title),
        ...authors.map((a) => `AU  - ${oneLine(a)}`),
        risLine("JO", meta.sourceName),
        risLine("PY", w.year != null ? String(w.year) : undefined),
        risLine("VL", meta.volume),
        risLine("IS", meta.issue),
        risLine("SP", meta.pages),
        risLine("DO", doi),
        risLine("AB", meta.abstract),
        risLine("UR", w.url || (doi ? `https://doi.org/${doi}` : undefined)),
        "ER  - ",
      ].filter((line): line is string => Boolean(line));
      return lines.join("\n");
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

  const latestSearch = history[0] ?? null;

  return (
    <div className="container-edu py-10 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          {avatarVersion ? (
            // eslint-disable-next-line @next/next/no-img-element -- private, per-member image served by our own API
            <img src={`/api/member/avatar?v=${encodeURIComponent(avatarVersion)}`} alt="" className="h-14 w-14 rounded-full border border-line object-cover" />
          ) : (
            <Link href="/member/profile" className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-line bg-soft text-xl font-bold text-muted" title="Pasang foto profil">
              {memberName.charAt(0).toUpperCase()}
            </Link>
          )}
        <div>
          <p className="eyebrow">Research Workspace</p>
          <h1 className="mt-2 text-[28px] font-bold tracking-[-0.03em] text-ink font-heading">Ruang Riset Anda</h1>
          <p className="mt-1 text-sm text-muted">Halo, {memberName}. Kelola simpanan, koleksi, dan riwayat riset Anda di sini.</p>
        </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/member/profile" className="btn btn-outline btn-sm">Profil & Pengaturan</Link>
          <button onClick={logout} className="btn btn-outline btn-sm inline-flex items-center gap-2">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Keluar
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2 text-muted"><Bookmark className="h-4 w-4" /> <span className="text-xs font-semibold uppercase tracking-[0.12em]">Publikasi tersimpan</span></div>
          <p className="mt-2 text-3xl font-bold text-ink">{loading ? "..." : saved.length}</p>
          <p className="mt-1 text-xs text-muted">Koleksi pribadi di perpustakaan Anda</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2 text-muted"><FolderKanban className="h-4 w-4" /> <span className="text-xs font-semibold uppercase tracking-[0.12em]">Jumlah koleksi</span></div>
          <p className="mt-2 text-3xl font-bold text-ink">{loading ? "..." : collections.length}</p>
          <p className="mt-1 text-xs text-muted">Kelompok publikasi untuk tiap topik</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center gap-2 text-muted"><History className="h-4 w-4" /> <span className="text-xs font-semibold uppercase tracking-[0.12em]">Pencarian terakhir</span></div>
          <p className="mt-2 text-base font-bold text-ink line-clamp-2">{loading ? "..." : latestSearch ? latestSearch.query : "Belum ada"}</p>
          <p className="mt-1 text-xs text-muted">
            {latestSearch ? `${formatDateTime(latestSearch.searchedAt)} · ${history.length} riwayat` : "Belum ada riwayat pencarian"}
          </p>
        </div>
      </div>

      {downloads.length > 0 ? (
        <section id="unduhan" className="mt-8 scroll-mt-24 rounded-lg border border-line bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Download className="h-5 w-5 text-muted" aria-hidden="true" />
            <h2 className="text-[20px] font-bold text-ink font-heading">Unduhan anggota</h2>
          </div>
          {autoDownloadStarted ? (
            <p role="status" className="mt-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
              Unduhan dimulai. Kalau belum muncul, tekan tombol Unduh di bawah.
            </p>
          ) : null}
          {!biodataComplete ? (
            <p className="mt-3 rounded-md border border-orange/30 bg-orange-tint px-3 py-2 text-sm text-charcoal">
              Bantu kami mengenal Anda: lengkapi instansi, jabatan/status, provinsi, dan kota.{" "}
              <Link href={biodataHref} className="font-semibold text-orange-hover underline">Lengkapi biodata</Link>
            </p>
          ) : null}
          <ul className="mt-4 divide-y divide-line">
            {downloads.map(item => (
              <li
                key={item.slug}
                className={`flex flex-wrap items-center justify-between gap-3 py-3 ${item.slug === highlightDownload ? "-mx-3 rounded-md bg-orange-tint/60 px-3" : ""}`}
              >
                <div>
                  <p className="text-[15px] font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-muted">{item.sizeLabel}</p>
                </div>
                <a href={item.href} rel="nofollow" className="btn btn-primary btn-sm inline-flex items-center gap-2">
                  <Download className="h-4 w-4" aria-hidden="true" /> Unduh
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {loadError ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => void load()} className="btn btn-outline btn-sm">Coba lagi</button>
        </div>
      ) : null}
      {actionError ? (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>
      ) : null}
      {actionMessage ? (
        <p role="status" className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{actionMessage}</p>
      ) : null}

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[20px] font-bold text-ink font-heading">Publikasi Tersimpan</h2>
            {saved.length > 0 ? (
              <div className="flex gap-2">
                <button onClick={exportBibtex} className="btn btn-outline btn-sm">Ekspor BibTeX</button>
                <button onClick={exportRis} className="btn btn-outline btn-sm">Ekspor RIS</button>
              </div>
            ) : null}
          </div>
          {loading ? (
            <p className="mt-3 text-sm text-muted" role="status">Memuat publikasi tersimpan...</p>
          ) : loadError ? (
            <p className="mt-3 text-sm text-muted">Data publikasi belum dapat dimuat.</p>
          ) : saved.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Belum ada publikasi tersimpan. Simpan dari halaman detail publikasi atau daftar pencarian.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {saved.map((w) => {
                const meta = w.metadata ?? {};
                const abstract = typeof meta.abstract === "string" ? meta.abstract : "";
                const sourceHref = meta.sourceUrl || (meta.sourceId ? `/sources/${meta.sourceId}` : null);
                const workHref = meta.workUrl || `/works/${w.workKey}`;
                const externalUrl = w.url || (meta.journalUrl ?? null);
                const volumeIssue = [meta.volume ? `Vol. ${meta.volume}` : "", meta.issue ? `No. ${meta.issue}` : "", meta.pages].filter(Boolean).join(", ");
                const isBusy = busyKey === `unsave-${w.id}` || busyKey === `notes-${w.id}` || busyKey === `move-${w.id}`;
                return (
                  <li key={w.id} className="rounded-lg border border-line bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <Link href={workHref} className="text-[15px] font-semibold text-ink line-clamp-2 hover:text-orange-hover">
                          {w.title}
                        </Link>
                        <p className="mt-1 text-xs text-muted">
                          {w.authors || "Penulis belum tersedia"}{w.year ? ` · ${w.year}` : ""}
                        </p>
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
                            <p className="text-xs font-medium text-charcoal">Abstrak</p>
                            <p className={`mt-1 text-xs leading-5 text-charcoal ${expandedAbstract[w.id] ? "" : "line-clamp-3"}`}>{abstract}</p>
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
                          <Link href={workHref} className="text-orange-hover hover:underline">Buka detail</Link>
                          {sourceHref ? <Link href={sourceHref} className="text-orange-hover hover:underline">Halaman jurnal</Link> : null}
                          {externalUrl ? (
                            <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="text-orange-hover hover:underline">Buka sumber</a>
                          ) : null}
                          {meta.journalUrl && meta.journalUrl !== externalUrl ? (
                            <a href={meta.journalUrl} target="_blank" rel="noopener noreferrer" className="text-orange-hover hover:underline">Situs jurnal</a>
                          ) : null}
                        </div>

                        <div className="mt-2 rounded-md border border-line/70 bg-soft/40 p-2.5">
                          {editingNotes === w.id ? (
                            <div>
                              <label htmlFor={`note-${w.id}`} className="block text-xs font-medium text-charcoal">
                                Catatan pribadi (hanya terlihat oleh Anda)
                              </label>
                              <textarea
                                id={`note-${w.id}`}
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                rows={2}
                                maxLength={2000}
                                placeholder="Tulis catatan untuk publikasi ini..."
                                className="mt-1 w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-xs"
                              />
                              <div className="mt-1.5 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void saveNotes(w)}
                                  disabled={busyKey === `notes-${w.id}`}
                                  className="btn btn-primary btn-sm"
                                >
                                  {busyKey === `notes-${w.id}` ? "Menyimpan..." : "Simpan catatan"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setEditingNotes(null); setNoteDraft(""); }}
                                  className="text-xs text-muted hover:text-charcoal"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="text-xs text-charcoal">
                                <span className="font-medium">Catatan pribadi: </span>
                                {w.notes ? <span className="italic">{w.notes}</span> : <span className="text-muted">Belum ada catatan.</span>}
                              </p>
                              <button
                                type="button"
                                onClick={() => startEditNotes(w)}
                                className="text-xs font-medium text-orange-hover hover:underline"
                              >
                                {w.notes ? "Ubah catatan" : "Tambah catatan"}
                              </button>
                            </div>
                          )}
                        </div>

                        {collections.length > 0 ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Pilih koleksi untuk ${w.title}`}
                              value={moveTarget[w.id] ?? ""}
                              onChange={(e) => { const v = e.target.value; setMoveTarget((prev) => ({ ...prev, [w.id]: v })); }}
                              className="rounded-md border border-line bg-white px-2 py-1 text-xs"
                            >
                              <option value="">Tambah ke koleksi...</option>
                              {collections.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!moveTarget[w.id] || busyKey === `move-${w.id}`}
                              onClick={() => {
                                const cid = moveTarget[w.id];
                                if (cid) void moveToCollection(w, cid);
                              }}
                              className="text-xs font-medium text-orange-hover hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyKey === `move-${w.id}` ? "Menambahkan..." : "Tambah"}
                            </button>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-muted">Buat koleksi di samping untuk menambahkan publikasi ini ke koleksi.</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void unsave(w.id)}
                        disabled={isBusy}
                        className="shrink-0 text-xs text-muted hover:text-red-600 disabled:opacity-50"
                      >
                        {busyKey === `unsave-${w.id}` ? "Menghapus..." : "Hapus dari simpanan"}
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
            <h2 className="text-[20px] font-bold text-ink font-heading">Koleksi Saya</h2>
            <div className="mt-3 space-y-2">
              <input
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                placeholder="Nama koleksi baru"
                maxLength={120}
                aria-label="Nama koleksi baru"
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
              />
              <textarea
                value={newCollectionDescription}
                onChange={(e) => setNewCollectionDescription(e.target.value)}
                placeholder="Deskripsi koleksi (opsional)"
                rows={2}
                maxLength={1000}
                aria-label="Deskripsi koleksi baru"
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => void createCollection()}
                disabled={busyKey === "create-collection"}
                className="btn btn-primary btn-sm inline-flex items-center gap-1"
              >
                <Plus className="h-4 w-4" /> {busyKey === "create-collection" ? "Membuat..." : "Buat koleksi"}
              </button>
            </div>
            {loading ? (
              <p className="mt-3 text-sm text-muted" role="status">Memuat koleksi...</p>
            ) : loadError ? (
              <p className="mt-3 text-sm text-muted">Data koleksi belum dapat dimuat.</p>
            ) : collections.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada koleksi. Buat koleksi pertama untuk mengelompokkan publikasi.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {collections.map((c) => (
                  <li key={c.id} className="rounded-md border border-line bg-white px-4 py-3">
                    {editingCollection === c.id ? (
                      <div className="space-y-2">
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={120}
                          aria-label="Nama koleksi"
                          className="w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-sm"
                        />
                        <textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          maxLength={1000}
                          rows={2}
                          placeholder="Deskripsi koleksi (opsional)"
                          aria-label="Deskripsi koleksi"
                          className="w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-sm"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void saveCollection(c.id)}
                            disabled={busyKey === `edit-${c.id}`}
                            className="btn btn-primary btn-sm"
                          >
                            {busyKey === `edit-${c.id}` ? "Menyimpan..." : "Simpan"}
                          </button>
                          <button type="button" onClick={() => setEditingCollection(null)} className="text-xs text-muted hover:text-charcoal">
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-semibold text-ink">{c.name}</p>
                        {c.description ? <p className="mt-0.5 text-xs text-muted">{c.description}</p> : null}
                        <p className="mt-1 text-xs text-muted">{c.itemCount} publikasi</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => void toggleCollection(c.id)}
                            className="font-medium text-orange-hover hover:underline"
                          >
                            {openCollectionId === c.id ? "Tutup isi" : "Lihat isi"}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditCollection(c)}
                            className="text-muted hover:text-charcoal"
                          >
                            Ubah nama/deskripsi
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteCollection(c.id)}
                            disabled={busyKey === `delete-collection-${c.id}`}
                            className="text-muted hover:text-red-600 disabled:opacity-50"
                          >
                            {busyKey === `delete-collection-${c.id}` ? "Menghapus..." : "Hapus koleksi"}
                          </button>
                        </div>

                        {openCollectionId === c.id ? (
                          <div className="mt-3 border-t border-line pt-2">
                            {collectionItemsLoading ? (
                              <p className="text-xs text-muted" role="status">Memuat isi koleksi...</p>
                            ) : collectionItemsError ? (
                              <p role="alert" className="text-xs text-red-700">{collectionItemsError}</p>
                            ) : collectionItems.length === 0 ? (
                              <p className="text-xs text-muted">Koleksi ini belum berisi publikasi. Tambahkan dari daftar publikasi tersimpan.</p>
                            ) : (
                              <ul className="space-y-2">
                                {collectionItems.map((item) => {
                                  const detailHref = item.metadata?.workUrl || `/works/${item.workKey}`;
                                  const rmKey = `rm-${c.id}-${item.workKey}`;
                                  return (
                                    <li key={item.id} className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <Link href={detailHref} className="text-xs font-medium text-ink line-clamp-2 hover:text-orange-hover">
                                          {item.title}
                                        </Link>
                                        <p className="text-[11px] text-muted">
                                          {item.authors || "Penulis belum tersedia"}{item.year ? ` · ${item.year}` : ""}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => void removeFromCollection(c.id, item.workKey)}
                                        disabled={busyKey === rmKey}
                                        className="shrink-0 text-[11px] text-muted hover:text-red-600 disabled:opacity-50"
                                      >
                                        {busyKey === rmKey ? "Mengeluarkan..." : "Keluarkan"}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        ) : null}
                      </>
                    )}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-bold text-ink font-heading">Riwayat Pencarian</h2>
              {history.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void clearHistory()}
                  disabled={busyKey === "clear-history"}
                  className="text-xs text-muted hover:text-red-600 disabled:opacity-50"
                >
                  {busyKey === "clear-history" ? "Menghapus..." : "Hapus semua"}
                </button>
              ) : null}
            </div>
            {loading ? (
              <p className="mt-2 text-sm text-muted" role="status">Memuat riwayat pencarian...</p>
            ) : loadError ? (
              <p className="mt-2 text-sm text-muted">Data riwayat belum dapat dimuat.</p>
            ) : history.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Belum ada riwayat pencarian. Kata kunci dari pencarian Anda akan tampil di sini.</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {history.slice(0, 10).map((h) => (
                  <li key={h.id} className="flex items-start justify-between gap-2 rounded-md border border-line bg-white px-3 py-2">
                    <div className="min-w-0">
                      <Link href={`/search?q=${encodeURIComponent(h.query)}`} className="text-sm text-charcoal line-clamp-2 hover:text-orange-hover" title="Ulangi pencarian">
                        {h.query}
                      </Link>
                      <p className="text-xs text-muted">
                        {formatDateTime(h.searchedAt)}{h.resultCount > 0 ? ` · ${h.resultCount} hasil` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs">
                      <Link href={`/search?q=${encodeURIComponent(h.query)}`} className="font-medium text-orange-hover hover:underline">
                        Ulangi
                      </Link>
                      <button
                        type="button"
                        onClick={() => void deleteHistory(h.id)}
                        disabled={busyKey === `hist-${h.id}`}
                        className="text-muted hover:text-red-600 disabled:opacity-50"
                      >
                        {busyKey === `hist-${h.id}` ? "..." : "Hapus"}
                      </button>
                    </div>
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
