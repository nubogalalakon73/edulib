"use client";

import { useState } from "react";
import {
  ArrowUpRight, BookOpen, ChevronDown, Cog, FlaskConical, Handshake, Microscope, Package, Palette, Sprout, UsersRound,
  type LucideIcon,
} from "lucide-react";

/**
 * Cumlaude's "new project" chooser, shown under a scheme infographic. Each
 * choice links to cumlaude.cc/workspace/projects/new with the query that page
 * reads (solusi, skema, fokus; see cumlaude src/components/desk/new-project.tsx),
 * so the pick is already made when it opens. Scheme ids, paths and TKT ranges
 * copy cumlaude src/lib/grant.ts; fields copy src/lib/rumusan-masalah.ts.
 */
const START = "https://cumlaude.cc/workspace/projects/new";
const UTM = { utm_source: "edulib", utm_medium: "panel", utm_campaign: "skema-2027" };
const startUrl = (query: Record<string, string>) => `${START}?${new URLSearchParams({ ...query, ...UTM })}`;

type Path = "hulu" | "hilir" | "pengabdian";
type Program = { id: string; name: string; path: Path; group?: string; short?: string; tkt: [number, number] };

export const CUMLAUDE_PROGRAMS: Program[] = [
  { id: "pdp", name: "Penelitian Dosen Pemula", path: "hulu", short: "PDP", tkt: [1, 4] },
  { id: "fundamental", name: "Penelitian Fundamental", path: "hulu", tkt: [1, 4] },
  { id: "ptm", name: "Penelitian Tesis Magister", path: "hulu", short: "PTM", tkt: [1, 4] },
  { id: "pdd", name: "Penelitian Disertasi Doktor", path: "hulu", short: "PDD", tkt: [1, 4] },
  { id: "pmdsu", name: "Pendidikan Magister menuju Doktor untuk Sarjana Unggul", path: "hulu", short: "PMDSU", tkt: [1, 4] },
  { id: "beasiswa-doktor", name: "Penelitian untuk Program Bantuan Beasiswa bagi Mahasiswa Program Doktor", path: "hulu", tkt: [1, 4] },
  { id: "pkpt", name: "Penelitian Kerja Sama antar Perguruan Tinggi", path: "hulu", short: "PKPT", tkt: [1, 4] },
  { id: "terapan", name: "Riset Terapan, Pengujian Model dan Prototipe", path: "hilir", group: "Hiliriset", tkt: [4, 6] },
  { id: "ajakan-industri", name: "Ajakan Industri", path: "hilir", group: "Hiliriset", tkt: [4, 9] },
  { id: "sinergi", name: "Sinergi", path: "hilir", group: "Hiliriset", tkt: [4, 9] },
  { id: "pengujian-produk", name: "Pengujian Produk", path: "hilir", group: "Hiliriset", tkt: [5, 8] },
  { id: "dorongan-teknologi", name: "Dorongan Teknologi", path: "hilir", group: "Hiliriset", tkt: [4, 9] },
  { id: "inkubasi", name: "Inkubasi Transfer Teknologi dan Startup", path: "hilir", group: "Hiliriset", tkt: [4, 9] },
  { id: "kemitraan-a", name: "Riset Kemitraan Internasional A: Publikasi Ilmiah", path: "hilir", group: "Riset Kemitraan", tkt: [1, 4] },
  { id: "kemitraan-b", name: "Riset Kemitraan Internasional B: Inovasi Terapan dan Purwarupa", path: "hilir", group: "Riset Kemitraan", tkt: [3, 6] },
  { id: "rikub", name: "Riset Konsorsium Unggulan Berdampak", path: "hilir", group: "Riset Kemitraan", short: "RIKUB", tkt: [3, 9] },
  { id: "deeptech", name: "Deeptech Hackathon dengan Mitra Industri", path: "hilir", group: "Riset Kemitraan", tkt: [3, 6] },
  { id: "kirrana", name: "KIRRANA", path: "hilir", group: "Riset Kemitraan", tkt: [6, 9] },
  { id: "pmp", name: "Pemberdayaan Masyarakat Pemula", path: "pengabdian", short: "PMP", tkt: [4, 9] },
  { id: "pkm", name: "Pemberdayaan Kemitraan Masyarakat", path: "pengabdian", short: "PKM", tkt: [4, 9] },
  { id: "pmm", name: "Pemberdayaan Masyarakat oleh Mahasiswa", path: "pengabdian", short: "PMM", tkt: [4, 9] },
  { id: "pm-upud", name: "Pemberdayaan Mitra Usaha Produk Unggulan Daerah", path: "pengabdian", short: "PM-UPUD", tkt: [4, 9] },
  { id: "pemberdayaan-wilayah", name: "Pemberdayaan Wilayah", path: "pengabdian", tkt: [4, 9] },
  { id: "pdb", name: "Pemberdayaan Desa Binaan", path: "pengabdian", short: "PDB", tkt: [4, 9] },
  { id: "pisn", name: "Program Inovasi Seni Nusantara", path: "pengabdian", short: "PISN", tkt: [3, 9] },
  { id: "aksara-peduli", name: "AKSARA Mahasiswa: Aksara Peduli", path: "pengabdian", tkt: [4, 9] },
  { id: "aksara-sirkular", name: "AKSARA Mahasiswa: Aksara Sirkular", path: "pengabdian", tkt: [4, 9] },
  { id: "kosabangsa", name: "Kosabangsa", path: "pengabdian", tkt: [4, 9] },
];

const FIELDS = [
  "Pangan", "Kesehatan", "Energi", "Maritim", "Pertahanan", "Digitalisasi: AI dan Semikonduktor", "Manufaktur dan Material Maju",
  "Hilirisasi dan Industrialisasi", "Pendidikan", "Ekonomi dan Bisnis", "Hukum dan Sosial", "Ketahanan Kebencanaan", "Lingkungan", "Infrastruktur",
];

const WRITE: { solusi: string; title: string; note: string; icon: LucideIcon }[] = [
  { solusi: "karya", title: "Tugas Akhir Karya", note: "DKV, desain, seni", icon: Palette },
  { solusi: "tesis", title: "Tesis", note: "Magister", icon: BookOpen },
  { solusi: "jurnal", title: "Jurnal Ilmiah", note: "SINTA, Scopus", icon: Microscope },
];

const PATHS: { id: Path; title: string; note: string }[] = [
  { id: "hulu", title: "Riset Hulu", note: "Penelitian dasar dan pengembangan ilmu." },
  { id: "hilir", title: "Riset Hilir dan Kemitraan", note: "Prototipe, produk, dan kerja sama dengan industri." },
  { id: "pengabdian", title: "Pengabdian kepada Masyarakat", note: "Hasil riset yang diterapkan bersama warga." },
];

const LOOK: Record<Path, { band: string; blob: string; ink: string; chip: string; on: string; button: string; icons: [LucideIcon, LucideIcon] }> = {
  hulu: { band: "bg-[#E4EFFB]", blob: "bg-[#C9DFF6]", ink: "text-[#1E4493]", chip: "bg-[#E4EFFB] text-[#1E4493]", on: "border-[#1E4493] ring-2 ring-[#1E4493]/15", button: "bg-[#1E4493] hover:bg-[#17357A]", icons: [Microscope, FlaskConical] },
  hilir: { band: "bg-[#FDEFE6]", blob: "bg-[#FBDCC9]", ink: "text-[#A8330F]", chip: "bg-[#FDEDE8] text-[#A8330F]", on: "border-[#D9481F] ring-2 ring-[#F04F24]/15", button: "bg-[#C43F19] hover:bg-[#A8330F]", icons: [Package, Cog] },
  pengabdian: { band: "bg-[#E6F4EB]", blob: "bg-[#CBE8D6]", ink: "text-[#17633F]", chip: "bg-[#E6F4EB] text-[#17633F]", on: "border-[#1E8E5A] ring-2 ring-[#1E8E5A]/15", button: "bg-[#1E8E5A] hover:bg-[#17633F]", icons: [UsersRound, Sprout] },
};

function groupsOf(path: Path): [string, Program[]][] {
  const groups = new Map<string, Program[]>();
  for (const item of CUMLAUDE_PROGRAMS) if (item.path === path) groups.set(item.group ?? "", [...(groups.get(item.group ?? "") ?? []), item]);
  return [...groups];
}

const selectClass = "w-full appearance-none truncate rounded-xl border bg-white py-2.5 pl-3 pr-9 text-[16px] outline-none focus-visible:ring-2 md:text-[14px]";

/** program: the scheme this page is about, chosen before the reader picks. */
export function CumlaudeProjectPanel({ program: initial }: { program: string }) {
  const [program, setProgram] = useState(initial);
  const [focus, setFocus] = useState(0);
  const chosen = CUMLAUDE_PROGRAMS.find(item => item.id === program);

  return (
    <section aria-labelledby="panel-proyek-judul" className="rounded-3xl border border-line bg-white p-4 shadow-sm sm:p-6">
      <h2 id="panel-proyek-judul" className="text-[15px] font-bold text-[#172B3F] font-heading">Mau menulis apa?</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {WRITE.map(({ solusi, title, note, icon: Icon }) => (
          <a key={solusi} href={startUrl({ solusi })} target="_blank" rel="noopener"
            className="rounded-2xl border border-[#DCE6F0] bg-white p-4 transition hover:border-[#B7CADD] hover:shadow-sm">
            <Icon aria-hidden strokeWidth={1.6} className="h-5 w-5 text-[#1E4493]" />
            <span className="mt-3 block text-[15px] font-bold text-[#172B3F]">{title}</span>
            <span className="mt-0.5 block text-[13px] text-[#5B7086]">{note}</span>
          </a>
        ))}
      </div>

      <hr className="my-5 border-[#E6EDF4]" />

      <h3 className="text-[15px] font-bold text-[#172B3F] font-heading">Hibah riset dan pengabdian 2027</h3>
      <p className="mt-0.5 text-[13px] leading-5 text-[#5B7086]">Pilih jalurnya, lalu skemanya. Daftar skema dan TKT mengikuti paparan Ditjen Risbang, 18 Desember 2026.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {PATHS.map(path => {
          const look = LOOK[path.id];
          const [Main, Side] = look.icons;
          const on = chosen?.path === path.id;
          const count = CUMLAUDE_PROGRAMS.filter(item => item.path === path.id).length;
          return (
            <div key={path.id} className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition ${on ? look.on : "border-[#DCE6F0]"}`}>
              <div aria-hidden className={`relative h-[72px] shrink-0 overflow-hidden md:h-[92px] ${look.band} ${look.ink}`}>
                <span className={`absolute -bottom-12 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full ${look.blob}`} />
                <span className={`absolute left-[16%] top-4 h-5 w-5 rounded-full ${look.blob}`} />
                <Main strokeWidth={1.4} className="absolute bottom-3 left-1/2 h-12 w-12 -translate-x-1/2" />
                <Side strokeWidth={1.4} className="absolute right-[14%] top-5 h-6 w-6 opacity-60" />
                {path.id === "hilir" && <Handshake strokeWidth={1.4} className="absolute bottom-4 left-[13%] h-6 w-6 opacity-60" />}
              </div>
              <div className="flex flex-1 flex-col p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-[15px] font-bold leading-5 text-[#172B3F] font-heading">{path.title}</h4>
                  <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${look.chip}`}>{count} skema</span>
                </div>
                <p className="mb-3 mt-1 text-[13px] leading-5 text-[#5B7086]">{path.note}</p>
                <label htmlFor={`skema-${path.id}`} className="mt-auto text-xs font-semibold text-[#3E5670]">Pilih skema<span className="sr-only">: {path.title}</span></label>
                <span className="relative mt-1 block">
                  <select id={`skema-${path.id}`} value={on ? program : ""} onChange={event => { if (event.target.value) setProgram(event.target.value); }}
                    className={`${selectClass} ${on ? "border-current font-semibold " + look.ink : "border-[#B9C8D8] text-[#3E5670]"}`}>
                    <option value="" disabled>Pilih skema...</option>
                    {groupsOf(path.id).map(([name, items]) => {
                      const options = items.map(item => <option key={item.id} value={item.id}>{item.name}{item.short ? ` (${item.short})` : ""}</option>);
                      return name ? <optgroup key={name} label={name}>{options}</optgroup> : options;
                    })}
                  </select>
                  <ChevronDown aria-hidden size={16} className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${look.ink}`} />
                </span>
                {on && chosen && (
                  <>
                    <label htmlFor={`fokus-${path.id}`} className="mt-3 text-xs font-semibold text-[#3E5670]">Fokus riset</label>
                    <span className="relative mt-1 block">
                      <select id={`fokus-${path.id}`} value={focus} onChange={event => setFocus(Number(event.target.value))}
                        className={`${selectClass} border-[#B9C8D8] text-[#203A55]`}>
                        <option value={0}>Semua bidang</option>
                        {FIELDS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
                      </select>
                      <ChevronDown aria-hidden size={16} className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${look.ink}`} />
                    </span>
                    <p className="mt-2.5 text-[13px] leading-5 text-[#3E5670]"><b className="text-[#172B3F]">{chosen.name}</b>, TKT {chosen.tkt[0]}–{chosen.tkt[1]}.</p>
                    <a href={startUrl({ solusi: "hibah", skema: chosen.id, ...(focus ? { fokus: String(focus) } : {}) })} target="_blank" rel="noopener"
                      className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold text-white transition ${look.button}`}>
                      Buka proyek {chosen.short || chosen.name}
                      <ArrowUpRight aria-hidden size={16} />
                    </a>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <a href={startUrl({ solusi: "hibah", skema: "lain" })} target="_blank" rel="noopener"
        className="mt-3 block rounded-xl border border-[#DCE6F0] px-3.5 py-2.5 text-[13px] leading-5 hover:border-[#B7CADD]">
        <b className="text-[#172B3F]">Hibah lain</b> <span className="text-[#5B7086]">BRIN, hibah kampus, atau luar negeri. Unggah juknisnya, kerangkanya mengikuti.</span>
      </a>
    </section>
  );
}
