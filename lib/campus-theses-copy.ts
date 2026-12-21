/** Bilingual copy for the campus thesis landing pages. */

export interface CampusThesisCopy {
  campusTitle: string;
  campusDescription: string;
  campusHeading: string;
  campusIntro: string;
  campusScopeNote: string;
  campusRepositoryLink: string;
}

const en: CampusThesisCopy = {
  campusTitle: "Skripsi and theses from {campus} ({window})",
  campusDescription:
    "{total} theses and dissertations from the {campus} repository indexed for {window}. Metadata from OpenAlex (CC0); the full text stays in the campus repository.",
  campusHeading: "Skripsi, tesis dan disertasi {campus}",
  campusIntro:
    "Theses and dissertations whose source repository is {repository} ({campus}) for publication years {window}. EDULIB shows the title and summary; the full text stays in the campus repository.",
  campusScopeNote:
    "Only records whose source repository in OpenAlex is this repository are listed. Titles whose repository is not recorded there are not included.",
  campusRepositoryLink: "Repository profile in the directory",
};

const id: CampusThesisCopy = {
  campusTitle: "Skripsi dan tesis {campus} ({window})",
  campusDescription:
    "{total} judul skripsi, tesis, dan disertasi dari repositori {campus} untuk tahun terbit {window}. Metadata dari OpenAlex (CC0); naskah lengkap tetap di repositori kampus.",
  campusHeading: "Skripsi, tesis dan disertasi {campus}",
  campusIntro:
    "Skripsi, tesis, dan disertasi yang repositori sumbernya adalah {repository} ({campus}) untuk tahun terbit {window}. EDULIB menampilkan judul dan ringkasan; naskah lengkap tetap di repositori kampus.",
  campusScopeNote:
    "Hanya rekaman yang repositori sumbernya di OpenAlex adalah repositori ini yang ditampilkan. Judul yang repositorinya tidak tercatat di sana tidak ikut ditampilkan.",
  campusRepositoryLink: "Profil repositori di direktori",
};

export function campusThesisCopy(locale: "id" | "en"): CampusThesisCopy {
  return locale === "en" ? en : id;
}