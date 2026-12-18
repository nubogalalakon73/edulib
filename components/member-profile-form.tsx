"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Member } from "@/lib/member-auth";

interface Props {
  initial: Member;
}

export function MemberProfileForm({ initial }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [affiliation, setAffiliation] = useState(initial.affiliation ?? "");
  const [interests, setInterests] = useState(initial.interests.join(", "));
  const [bio, setBio] = useState(initial.bio ?? "");
  const [orcid, setOrcid] = useState(initial.orcid ?? "");
  const [publicProfile, setPublicProfile] = useState(initial.publicProfile);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMessage, setPwMessage] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/member/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          affiliation: affiliation.trim() || null,
          interests: interests.split(",").map((s) => s.trim()).filter(Boolean),
          bio: bio.trim() || null,
          orcid: orcid.trim() || null,
          publicProfile,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMessage(data.error ?? "Gagal menyimpan.");
      } else {
        setMessage("Profil tersimpan.");
      }
    } catch {
      setMessage("Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMessage(null);
    const res = await fetch("/api/member/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setPwMessage(data.error ?? "Gagal mengubah password.");
    } else {
      setPwMessage("Password berhasil diubah.");
      setCurrentPassword("");
      setNewPassword("");
    }
  }

  async function deleteAccount() {
    if (!confirm("Hapus akun dan semua data pribadi? Tindakan ini tidak bisa dibatalkan.")) return;
    await fetch("/api/member/account", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="container-edu py-10 lg:py-14 max-w-3xl">
      <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink font-heading">Profil & Pengaturan</h1>
      <p className="mt-1 text-sm text-muted">Email: {initial.email} · Bergabung {new Date(initial.createdAt.replace(" ", "T") + "Z").toLocaleDateString("id-ID")}</p>

      <form onSubmit={saveProfile} className="mt-8 space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-[18px] font-bold text-ink font-heading">Profil</h2>
        <label className="block text-sm font-medium text-charcoal">
          Nama tampilan
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Afiliasi
          <input value={affiliation} onChange={(e) => setAffiliation(e.target.value)} placeholder="Universitas / lembaga" className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Bidang minat (pisahkan dengan koma)
          <input value={interests} onChange={(e) => setInterests(e.target.value)} className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Bio singkat
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          ORCID (tautan)
          <input value={orcid} onChange={(e) => setOrcid(e.target.value)} placeholder="https://orcid.org/0000-..." className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm text-charcoal">
          <input type="checkbox" checked={publicProfile} onChange={(e) => setPublicProfile(e.target.checked)} />
          Profil publik (nama, afiliasi, bio, ORCID terlihat publik)
        </label>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className="btn btn-primary btn-md">{saving ? "Menyimpan..." : "Simpan profil"}</button>
          {message ? <span className="text-sm text-muted">{message}</span> : null}
        </div>
      </form>

      <form onSubmit={changePassword} className="mt-6 space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-[18px] font-bold text-ink font-heading">Ubah password</h2>
        <label className="block text-sm font-medium text-charcoal">
          Password saat ini
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Password baru
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <div className="flex items-center gap-3">
          <button type="submit" className="btn btn-outline btn-md">Ubah password</button>
          {pwMessage ? <span className="text-sm text-muted">{pwMessage}</span> : null}
        </div>
      </form>

      <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-5">
        <h2 className="text-[18px] font-bold text-red-800 font-heading">Hapus akun</h2>
        <p className="mt-1 text-sm text-red-700">Menghapus akun dan semua data pribadi (simpanan, koleksi, riwayat). Tidak bisa dibatalkan.</p>
        <button onClick={deleteAccount} className="mt-3 btn btn-outline btn-md text-red-700 border-red-300">Hapus akun</button>
      </div>
    </div>
  );
}