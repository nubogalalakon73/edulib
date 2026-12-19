/**
 * Indonesian names for the OpenAlex subfields that occur most often among
 * Indonesian campus theses. OpenAlex assigns subfields automatically from the
 * title and abstract; they approximate a study programme but are not the
 * campus's own programme data. Unmapped subfields keep OpenAlex's English name.
 */
const SUBFIELD_ID: Record<string, string> = {
  "1100": "Pertanian dan biologi umum",
  "1102": "Agronomi",
  "1103": "Peternakan dan zoologi",
  "1104": "Ilmu perairan",
  "1106": "Ilmu pangan",
  "1110": "Ilmu tanaman",
  "1111": "Ilmu tanah",
  "1202": "Sejarah",
  "1203": "Bahasa dan linguistik",
  "1208": "Sastra",
  "1211": "Filsafat",
  "1212": "Studi agama",
  "1213": "Seni rupa dan seni pertunjukan",
  "1402": "Akuntansi",
  "1403": "Bisnis dan manajemen internasional",
  "1404": "Sistem informasi manajemen",
  "1405": "Manajemen teknologi dan inovasi",
  "1406": "Pemasaran",
  "1407": "Perilaku organisasi dan manajemen SDM",
  "1408": "Manajemen strategi",
  "1409": "Pariwisata dan perhotelan",
  "1702": "Kecerdasan buatan",
  "1705": "Jaringan komputer",
  "1707": "Visi komputer",
  "1710": "Sistem informasi",
  "1712": "Perangkat lunak",
  "2002": "Ilmu ekonomi",
  "2003": "Keuangan",
  "2205": "Teknik sipil",
  "2208": "Teknik elektro",
  "2210": "Teknik mesin",
  "2216": "Arsitektur",
  "2303": "Ekologi",
  "2700": "Kedokteran umum",
  "2739": "Kesehatan masyarakat",
  "3003": "Farmasi",
  "3202": "Psikologi terapan",
  "3203": "Psikologi klinis",
  "3204": "Psikologi perkembangan dan pendidikan",
  "3207": "Psikologi sosial",
  "3304": "Pendidikan",
  "3305": "Geografi dan perencanaan",
  "3308": "Hukum",
  "3310": "Linguistik",
  "3312": "Sosiologi dan ilmu politik",
  "3315": "Ilmu komunikasi",
  "3316": "Kajian budaya",
  "3320": "Ilmu politik dan hubungan internasional",
  "3321": "Administrasi publik",
  "3322": "Studi perkotaan",
};

export function subfieldLabel(id: string, fallback: string, locale: "id" | "en"): string {
  if (locale === "id") return SUBFIELD_ID[id] ?? fallback;
  return fallback;
}
