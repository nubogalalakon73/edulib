"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Member } from "@/lib/member-auth";
import { POSITION_SUGGESTIONS, PROVINCES } from "@/lib/member-profile";

interface Props {
  initial: Member;
  /** Set when the member came to fill in biodata before a download. */
  completeBiodata?: boolean;
  /** Same-site page to go on to after saving, already checked by the server. */
  next?: string;
}

const profileErrors: Record<string, string> = {
  unauthorized: "Sesi Anda sudah berakhir. Silakan masuk lagi.",
  invalid_name: "Nama tidak boleh kosong dan maksimal 100 karakter.",
  invalid_affiliation: "Afiliasi maksimal 200 karakter.",
  invalid_interests: "Bidang minat maksimal 20 item, masing-masing maksimal 60 karakter.",
  invalid_bio: "Bio maksimal 1000 karakter.",
  invalid_city: "Kota maksimal 100 karakter.",
  invalid_province: "Pilih provinsi dari daftar.",
  invalid_position: "Jabatan/status maksimal 100 karakter.",
  invalid_social_links: "Tautan media sosial maksimal 5, masing-masing berupa alamat web yang valid.",
  invalid_fields: "Data profil belum valid.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  update_failed: "Profil gagal disimpan. Coba lagi.",
};

const passwordErrors: Record<string, string> = {
  unauthorized: "Sesi Anda sudah berakhir. Silakan masuk lagi.",
  missing_fields: "Password saat ini dan password baru wajib diisi.",
  too_long: "Password terlalu panjang (maksimal 200 karakter).",
  weak_password: "Password baru minimal 8 karakter.",
  same_password: "Password baru harus berbeda dari password saat ini.",
  invalid_current_password: "Password saat ini belum benar.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  update_failed: "Password gagal diubah. Coba lagi.",
};

const accountErrors: Record<string, string> = {
  unauthorized: "Sesi Anda sudah berakhir. Silakan masuk lagi.",
  missing_password: "Masukkan password akun untuk menghapus akun.",
  invalid_password: "Password belum benar. Akun tidak dihapus.",
  invalid_json: "Permintaan belum valid. Muat ulang halaman lalu coba lagi.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  delete_failed: "Akun gagal dihapus. Coba lagi.",
};

const avatarErrors: Record<string, string> = {
  unauthorized: "Sesi Anda sudah berakhir. Silakan masuk lagi.",
  too_large: "Ukuran foto maksimal 1 MB.",
  invalid_type: "Foto harus berformat PNG, JPG, atau WebP.",
  invalid_upload: "Pilih file foto dulu.",
  database_unavailable: "Layanan akun sedang tidak tersedia. Coba lagi nanti.",
  upload_failed: "Foto gagal diunggah. Coba lagi.",
  delete_failed: "Foto gagal dihapus. Coba lagi.",
};

const fallbackError = "Terjadi kendala. Coba lagi sebentar lagi.";

export function MemberProfileForm({ initial, completeBiodata = false, next }: Props) {
  const router = useRouter();

  const [name, setName] = useState(initial.name);
  const [affiliation, setAffiliation] = useState(initial.affiliation ?? "");
  const [interests, setInterests] = useState(initial.interests.join(", "));
  const [bio, setBio] = useState(initial.bio ?? "");
  const [city, setCity] = useState(initial.city ?? "");
  const [province, setProvince] = useState(initial.province ?? "");
  const [position, setPosition] = useState(initial.position ?? "");
  const [socialLinks, setSocialLinks] = useState(initial.socialLinks.join("\n"));
  const [avatarVersion, setAvatarVersion] = useState(initial.avatarFile);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [publicProfile, setPublicProfile] = useState(initial.publicProfile);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setProfileError(null);
    if (completeBiodata && [name, affiliation, position, province, city].some((value) => !value.trim())) {
      setProfileError("Nama, instansi, jabatan/status, provinsi, dan kota wajib diisi untuk membuka unduhan.");
      setSaving(false);
      return;
    }
    try {
      const res = await fetch("/api/member/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          affiliation: affiliation.trim() || null,
          interests: interests.split(",").map((s) => s.trim()).filter(Boolean),
          bio: bio.trim() || null,
          city: city.trim() || null,
          province: province || null,
          position: position.trim() || null,
          socialLinks: socialLinks.split(/\n|,/).map((s) => s.trim()).filter(Boolean),
          publicProfile,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setProfileError(profileErrors[data.error as string] ?? profileErrors.update_failed);
      } else {
        setMessage("Profil tersimpan.");
        if (completeBiodata && next) {
          window.location.assign(next);
          return;
        }
        router.refresh();
      }
    } catch {
      setProfileError(fallbackError);
    } finally {
      setSaving(false);
    }
  }

  async function uploadAvatar(file: File | undefined) {
    setAvatarError(null);
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setAvatarError(avatarErrors.too_large);
      return;
    }
    setAvatarBusy(true);
    try {
      const form = new FormData();
      form.append("avatar", file);
      const res = await fetch("/api/member/avatar", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) setAvatarError(avatarErrors[data.error as string] ?? avatarErrors.upload_failed);
      else setAvatarVersion(String(data.avatar));
    } catch {
      setAvatarError(fallbackError);
    } finally {
      setAvatarBusy(false);
    }
  }

  async function removeAvatar() {
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      const res = await fetch("/api/member/avatar", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) setAvatarError(avatarErrors[data.error as string] ?? avatarErrors.delete_failed);
      else setAvatarVersion(null);
    } catch {
      setAvatarError(fallbackError);
    } finally {
      setAvatarBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMessage(null);
    setPwError(null);
    if (!currentPassword) {
      setPwError("Password saat ini wajib diisi.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Ulangi password baru dengan benar.");
      return;
    }
    if (newPassword === currentPassword) {
      setPwError("Password baru harus berbeda dari password saat ini.");
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch("/api/member/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setPwError(passwordErrors[data.error as string] ?? passwordErrors.update_failed);
      } else {
        setPwMessage("Password berhasil diubah.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPwError(fallbackError);
    } finally {
      setChangingPassword(false);
    }
  }

  async function deleteAccount() {
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError("Masukkan password akun untuk menghapus akun.");
      return;
    }
    if (!confirm("Hapus akun dan semua data pribadi (simpanan, koleksi, catatan, riwayat)? Tindakan ini tidak bisa dibatalkan.")) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/member/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setDeleteError(accountErrors[data.error as string] ?? accountErrors.delete_failed);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setDeleteError(fallbackError);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="container-edu py-10 lg:py-14 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink font-heading">Profil & Pengaturan</h1>
          <p className="mt-1 text-sm text-muted">Bergabung {new Date(initial.createdAt.replace(" ", "T") + "Z").toLocaleDateString("id-ID")}</p>
        </div>
        <a href="/member" className="btn btn-outline btn-sm">Kembali ke dashboard</a>
      </div>

      <form onSubmit={saveProfile} className="mt-8 space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-[18px] font-bold text-ink font-heading">Profil</h2>
        {completeBiodata ? (
          <p className="rounded-md border border-orange/30 bg-orange-tint px-3 py-2 text-sm text-charcoal">
            Satu langkah lagi: isi nama, instansi, jabatan/status, provinsi, dan kota Anda, lalu simpan. Setelah itu Anda dibawa ke dashboard untuk mengunduh.
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-4">
          {avatarVersion ? (
            // eslint-disable-next-line @next/next/no-img-element -- private, per-member image served by our own API
            <img
              src={`/api/member/avatar?v=${encodeURIComponent(avatarVersion)}`}
              alt="Foto profil Anda"
              className="h-20 w-20 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full border border-line bg-soft text-2xl font-bold text-muted" aria-hidden="true">
              {(name.trim() || initial.email).charAt(0).toUpperCase()}
            </span>
          )}
          <div className="space-y-2">
            <label className="btn btn-outline btn-sm cursor-pointer">
              {avatarBusy ? "Memproses..." : avatarVersion ? "Ganti foto" : "Unggah foto"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={avatarBusy}
                onChange={(e) => {
                  void uploadAvatar(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {avatarVersion ? (
              <button type="button" onClick={() => void removeAvatar()} disabled={avatarBusy} className="ml-2 text-sm text-muted underline">
                Hapus foto
              </button>
            ) : null}
            <p className="text-xs text-muted">PNG, JPG, atau WebP, maksimal 1 MB. Foto hanya terlihat oleh Anda.</p>
            {avatarError ? <p role="alert" className="text-sm text-red-600">{avatarError}</p> : null}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-charcoal">Email</p>
          <p className="mt-1 text-sm text-charcoal">{initial.email}</p>
          <p className="text-xs text-muted">Email tidak dapat diubah di halaman ini dan tidak ditampilkan di profil publik.</p>
        </div>

        <label className="block text-sm font-medium text-charcoal">
          Nama tampilan
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
            autoComplete="name"
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          {completeBiodata ? "Instansi (wajib)" : "Afiliasi"}
          <input
            value={affiliation}
            onChange={(e) => setAffiliation(e.target.value)}
            required={completeBiodata}
            autoFocus={completeBiodata && Boolean(name.trim())}
            placeholder="Universitas / lembaga"
            maxLength={200}
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Jabatan/status {completeBiodata ? "(wajib)" : null}
          <input
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            required={completeBiodata}
            maxLength={100}
            list="edulib-position-options"
            placeholder="Mahasiswa S1, Dosen, Peneliti, ..."
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
          <datalist id="edulib-position-options">
            {POSITION_SUGGESTIONS.map((option) => <option key={option} value={option} />)}
          </datalist>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-charcoal">
            Provinsi {completeBiodata ? "(wajib)" : null}
            <select
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              required={completeBiodata}
              className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
            >
              <option value="">Pilih provinsi</option>
              {PROVINCES.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-charcoal">
            Kota/kabupaten {completeBiodata ? "(wajib)" : null}
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required={completeBiodata}
              maxLength={100}
              autoComplete="address-level2"
              placeholder="Bandung"
              className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
            />
          </label>
        </div>
        <label className="block text-sm font-medium text-charcoal">
          Bidang minat (pisahkan dengan koma, maks. 20)
          <input
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            placeholder="kecerdasan buatan, pendidikan tinggi"
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Bio singkat
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            maxLength={1000}
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Tautan media sosial (opsional, satu per baris, maks. 5)
          <textarea
            value={socialLinks}
            onChange={(e) => setSocialLinks(e.target.value)}
            rows={3}
            placeholder={"https://www.linkedin.com/in/nama\nhttps://scholar.google.com/citations?user=..."}
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="flex items-start gap-2 text-sm text-charcoal">
          <input
            type="checkbox"
            className="mt-1"
            checked={publicProfile}
            onChange={(e) => setPublicProfile(e.target.checked)}
          />
          <span>
            Tampilkan profil publik
            <span className="mt-1 block text-xs text-muted">
              Jika dicentang, nama, afiliasi, bidang minat, dan bio dapat dilihat publik. Jika tidak dicentang, profil bersifat nonpublik.
              Email, koleksi, catatan pribadi, dan riwayat pencarian selalu privat.
            </span>
          </span>
        </label>
        {profileError ? <p role="alert" className="text-sm text-red-600">{profileError}</p> : null}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className="btn btn-primary btn-md">{saving ? "Menyimpan..." : "Simpan profil"}</button>
          {message ? <span role="status" className="text-sm text-muted">{message}</span> : null}
        </div>
      </form>

      <form onSubmit={changePassword} className="mt-6 space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="text-[18px] font-bold text-ink font-heading">Ubah password</h2>
        <p className="text-xs text-muted">Masukkan password saat ini untuk verifikasi. Password baru minimal 8 karakter.</p>
        <label className="block text-sm font-medium text-charcoal">
          Password saat ini
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            maxLength={200}
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Password baru
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            maxLength={200}
            autoComplete="new-password"
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm font-medium text-charcoal">
          Ulangi password baru
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={8}
            maxLength={200}
            autoComplete="new-password"
            className="mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
          />
        </label>
        {pwError ? <p role="alert" className="text-sm text-red-600">{pwError}</p> : null}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={changingPassword} className="btn btn-outline btn-md">
            {changingPassword ? "Menyimpan..." : "Ubah password"}
          </button>
          {pwMessage ? <span role="status" className="text-sm text-muted">{pwMessage}</span> : null}
        </div>
      </form>

      <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-5">
        <h2 className="text-[18px] font-bold text-red-800 font-heading">Hapus akun</h2>
        <p className="mt-1 text-sm text-red-700">
          Menghapus akun dan semua data pribadi (simpanan, koleksi, catatan pribadi, dan riwayat pencarian). Publikasi global tidak ikut terhapus. Tindakan ini tidak bisa dibatalkan.
        </p>
        <label className="mt-3 block text-sm font-medium text-red-800">
          Konfirmasi password akun
          <input
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            autoComplete="current-password"
            maxLength={200}
            className="mt-1.5 w-full rounded-md border border-red-200 bg-white px-3 py-2 text-sm"
          />
        </label>
        {deleteError ? <p role="alert" className="mt-2 text-sm text-red-700">{deleteError}</p> : null}
        <button
          type="button"
          onClick={() => void deleteAccount()}
          disabled={deleting || !deletePassword}
          className="mt-3 btn btn-outline btn-md text-red-700 border-red-300 disabled:opacity-50"
        >
          {deleting ? "Menghapus akun..." : "Hapus akun"}
        </button>
      </div>
    </div>
  );
}
