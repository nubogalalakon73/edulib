import type { SponsorCreative } from "@/lib/marketing";

/**
 * EDULIB blog articles. Content is plain data: paragraphs may hold links
 * written as [label](/path) for EDULIB pages or [label](https://...) for an
 * outside source; nothing else becomes a link.
 */
export type BlogBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "closing"; text: string };

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  /** ISO date, YYYY-MM-DD. */
  publishedAt: string;
  /** Last real content change, when it differs from publishedAt (YYYY-MM-DD). */
  updatedAt?: string;
  author: string;
  tags: string[];
  /** Cumlaude creative shown in the labelled promotion after the article. */
  promo: SponsorCreative;
  source: string;
  /** Member-only download offered with the article (slug from lib/downloads). */
  download?: string;
  body: BlogBlock[];
}

const RISBANG_2027_SOURCE =
  "Materi Sosialisasi Program Risbang TA 2027, Direktorat Jenderal Riset dan Pengembangan, Kementerian Pendidikan Tinggi, Sains, dan Teknologi, 18 Desember 2026.";

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "pakai-ai-untuk-proposal-hibah-risbang-2027",
    title: "Kementerian Pakai AI untuk Menyeleksi Proposal Risbang 2027. Pengusul Boleh Pakai AI Juga?",
    description:
      "Boleh, karena tidak ada aturan yang melarang. Tapi mesin kementerian yang membaca proposal Anda lebih dulu. Ini yang perlu Anda kerjakan sendiri, dan yang aman diserahkan ke AI.",
    publishedAt: "2026-12-28",
    author: "Didi Subandi",
    tags: ["Risbang 2027", "AI", "Proposal hibah", "BIMA"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 20, 23, 88 dan 101; Walters & Wilder, Scientific Reports, 2023; COPE position statement on authorship and AI tools, 13 Februari 2023; berita Kemdiktisaintek tentang SKB 7 Menteri, 12 Maret 2026.",
    download: "sosialisasi-risbang-2027",
    body: [
      { type: "p", text: "Malam tenggat BIMA. Draf proposal sudah delapan puluh persen. Kopi ketiga. Lalu muncul godaan: \"Minta AI saja yang menulis latar belakangnya.\" Lalu muncul ketakutan: \"Nanti ketahuan, nanti didiskualifikasi.\"" },
      { type: "p", text: "Jawabannya singkat. Boleh, karena materi resmi Risbang 2027 tidak melarangnya. Tapi yang membaca proposal Anda pertama kali juga mesin. Jadi pertanyaannya bukan lagi boleh atau tidak, melainkan bagian mana yang tetap harus Anda kerjakan sendiri." },
      { type: "h2", text: "Apa kata aturannya" },
      { type: "p", text: "[Materi Sosialisasi Program Risbang TA 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027) tebalnya 129 halaman. Di seluruh halaman itu, tidak ada satu kalimat pun yang mengatur pengusul memakai AI. Tidak ada larangan. Tidak ada izin tertulis juga." },
      { type: "p", text: "Yang diatur justru sebaliknya: AI di pihak kementerian." },
      { type: "ul", items: [
        "Halaman 20: review administrasi dan substansi dibantu AI, disebut Augmented Analytics.",
        "Halaman 23: untuk substansi, AI terbatas pada ringkasan bagi reviewer. Keputusan tetap di tangan manusia.",
        "Halaman 88: PDF proposal diurai menjadi data, dinilai dengan LLM dan RAG, memakai model yang dilatih dari proposal historis, lalu keluar prediksi lolos atau tidak lolos. Alurnya kami urai di [Seleksi Risbang 2027 dibantu AI](/blog/seleksi-ai-risbang-2027-rujukan-proposal-bisa-dilacak).",
      ] },
      { type: "p", text: "Aturan umumnya pun longgar. Lewat [SKB 7 Menteri yang diteken 12 Maret 2026](https://www.kemdiktisaintek.go.id/en/news/article/skb-7-menteri-resmi-diteken-perkuat-pemanfaatan-ai-di-dunia-pendidikan), kampus didorong memakai AI secara bertanggung jawab. Tapi belum ada aturan khusus untuk proposal riset." },
      { type: "h2", text: "Coba lihat ini: mesin menilai, pengusul dibiarkan" },
      { type: "p", text: "Ini asimetri yang menarik. Kementerian menulis rinci cara mesinnya membaca proposal. Tapi tidak menulis satu baris pun tentang cara Anda boleh menulisnya." },
      { type: "p", text: "Artinya bola ada di tangan Anda. Tidak dilarang bukan berarti tanpa risiko. Dan risikonya tidak ada di soal ketahuan pakai AI. Risikonya ada di isi." },
      { type: "h3", text: "Model yang belajar dari proposal lama" },
      { type: "p", text: "Halaman 88 menyebut modelnya dilatih dari proposal historis. Ini tafsiran, bukan pernyataan kementerian: mesin seperti ini belajar pola dari proposal yang pernah dinilai. Kalau proposal Anda ditulis dengan kalimat rata-rata yang bisa dipakai siapa saja, ya hasilnya rata-rata. Tidak salah. Tapi juga tidak menonjol. Yang membuat beda justru hal yang tidak bisa dikarang mesin: rumusan masalah yang Anda pilih dari [14 bidang strategis](/blog/risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu), dan [jejak penelitian Anda sendiri](/blog/tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu)." },
      { type: "h3", text: "Rujukan palsu jadi data yang bisa dicek" },
      { type: "p", text: "Ini titik paling rawan. Studi [Walters dan Wilder di Scientific Reports (2023)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10484980/) menguji rujukan buatan ChatGPT. Hasilnya: 55% rujukan dari GPT-3.5 dan 18% dari GPT-4 ternyata fiktif. Judulnya meyakinkan. Jurnalnya terdengar benar. Tapi artikelnya tidak pernah ada." },
      { type: "p", text: "Sekarang bayangkan rujukan fiktif itu masuk proposal yang diurai menjadi data. Satu rujukan bodong cukup untuk membuat reviewer meragukan rujukan lain yang asli. Penangkalnya sederhana: cek dulu judulnya di [pencarian publikasi EDULIB](/search?type=works) sebelum masuk daftar pustaka." },
      { type: "h3", text: "Yang menandatangani tetap Anda" },
      { type: "p", text: "Dunia jurnal sudah lebih dulu tegas. [Pernyataan COPE tahun 2023](https://publicationethics.org/node/56046) menyebut AI tidak bisa dicantumkan sebagai penulis karena tidak bisa bertanggung jawab. Penulis bertanggung jawab penuh atas isi naskah, termasuk bagian yang dibuat AI. Ini aturan publikasi, bukan aturan hibah. Tapi logikanya sama: nama Anda yang ada di proposal." },
      { type: "h3", text: "Sisi lainnya" },
      { type: "p", text: "Supaya adil: AI juga menolong. Dosen di kampus kecil yang tidak punya tim penulis bisa merapikan bahasa, mengecek konsistensi, atau menyusun kerangka lebih cepat. Itu bukan curang. Itu sama dengan memakai pengecek ejaan, hanya lebih pintar." },
      { type: "h2", text: "Bagaimana memakainya dengan aman" },
      { type: "p", text: "Bagian ini saran EDULIB, bukan aturan resmi. Bayangkan dapur restoran. AI itu asisten dapur: mencuci, memotong, menyiapkan. Anda Sang Maestro di depan kompor. Resep dan rasa tetap tanggung jawab Anda. Asisten dapur yang baik juga tahu resepnya dari mana: itu sebabnya di [Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=ai-proposal-risbang-2027), setiap klaim di naskah tertaut ke halaman PDF sumbernya." },
      { type: "h3", text: "Kerjakan sendiri" },
      { type: "ul", items: [
        "Rumusan masalah. Pilih dari [14 bidang strategis Risbang 2027](/blog/risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu), lalu tunjukkan kenapa masalah itu milik Anda.",
        "Kebaruan dan posisi riset. Klaim TKT perlu bukti, dan bukti itu [jejak penelitian Anda sendiri](/blog/tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu).",
        "Metode, data, dan alasan di balik setiap angka RAB. Kerangka jadwal dan RAB-nya boleh [disusun dari juknis di Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=ai-proposal-risbang-2027), tapi angka dan alasannya tetap Anda yang pertanggungjawabkan.",
      ] },
      { type: "h3", text: "Boleh dibantu AI" },
      { type: "ul", items: [
        "Merapikan kalimat yang berbelit.",
        "Mengecek apakah tujuan, metode, dan luaran saling nyambung.",
        "Membuat ringkasan untuk Anda baca ulang, seperti reviewer akan membacanya.",
      ] },
      { type: "h3", text: "Jangan pernah diserahkan ke AI" },
      { type: "p", text: "Daftar pustaka. Cari setiap judul di [pencarian publikasi EDULIB](/search?type=works), cocokkan penulis, tahun, dan jurnalnya. Rujukan yang tidak bisa ditemukan, buang. Alasannya ada di tulisan kami tentang [seleksi Risbang yang dibantu AI](/blog/seleksi-ai-risbang-2027-rujukan-proposal-bisa-dilacak)." },
      { type: "p", text: "Terakhir, simpan draf dan catatan kerja Anda. Lalu cek juknis skema yang Anda incar di BIMA begitu terbit, karena juknis bisa saja memuat aturan sendiri." },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Apakah memakai AI untuk menulis proposal Risbang 2027 dilarang?" },
      { type: "p", text: "Tidak. Materi Sosialisasi Program Risbang TA 2027 tidak mengatur pengusul memakai AI. Cek lagi juknis skema Anda di BIMA begitu terbit." },
      { type: "h3", text: "Apakah proposal saya akan dibaca AI?" },
      { type: "p", text: "Ya. Menurut materi sosialisasi halaman 20, 23, dan 88, seleksi administrasi dan substansi dibantu AI. Untuk substansi, AI membuat ringkasan bagi reviewer, dan keputusan tetap di tangan reviewer." },
      { type: "h3", text: "Berapa batas plagiasi untuk proposal hibah?" },
      { type: "p", text: "Materi sosialisasi tidak menyebut batas plagiasi untuk proposal. Angka maksimal 20% di halaman 101 adalah syarat Workshop Penulisan Artikel Reviu, bukan syarat proposal." },
      { type: "h3", text: "Perlukah saya menyebut bahwa saya memakai AI?" },
      { type: "p", text: "Materi Risbang tidak mengaturnya. Di dunia jurnal, COPE meminta penulis terbuka soal alat AI yang dipakai. Kalau juknis skema Anda meminta, ikuti juknis." },
      { type: "h3", text: "Di mana saya bisa membaca materi aslinya?" },
      { type: "p", text: "Unduh gratis, tanpa daftar, lewat tombol Unduh PDF di atas atau di [halaman unduhan materi Sosialisasi Risbang TA 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027)." },
      { type: "closing", text: "Mesin kementerian sudah siap membaca. Pertanyaannya tinggal satu: kalau reviewer menelepon besok dan bertanya soal satu rujukan di proposal Anda, bisakah Anda menjawabnya tanpa membuka ChatGPT?" },
    ],
  },
  {
    slug: "unduh-materi-sosialisasi-program-risbang-ta-2027",
    title: "Unduh materi Sosialisasi Program Risbang TA 2027",
    description:
      "Materi sosialisasi Ditjen Risbang Kemdiktisaintek tanggal 18 Desember 2026, 129 halaman, dalam satu PDF. Gratis, langsung unduh tanpa daftar.",
    publishedAt: "2026-12-26",
    author: "Tim EDULIB",
    tags: ["Risbang 2027", "Unduhan", "Proposal hibah"],
    promo: "hibah",
    source: RISBANG_2027_SOURCE,
    download: "sosialisasi-risbang-2027",
    body: [
      { type: "p", text: "Mau membaca sendiri bahan aslinya? Materi Sosialisasi Program Risbang TA 2027 dari Direktorat Jenderal Riset dan Pengembangan, Kementerian Pendidikan Tinggi, Sains, dan Teknologi, bisa Anda unduh di halaman ini. Materinya bertanggal 18 Desember 2026 dan terdiri dari 129 halaman." },
      { type: "p", text: "Unduhannya gratis dan tidak perlu daftar. Tekan tombol Unduh PDF di atas, dan file 34 MB-nya langsung tersimpan." },
      { type: "h2", text: "Isi materinya" },
      { type: "p", text: "Materi ini terbagi dua sesi:" },
      { type: "ul", items: [
        "Sesi 1, Pembaruan Arah Kebijakan: landasan kebijakan Risbang, hasil survei masukan program, rangkuman pembaruan, pemetaan TKT, persyaratan dan kuota pengusul, luaran riset, bidang strategis dan rumusan masalah, serta seleksi berbantuan AI.",
        "Sesi 2, Program Riset dan Pengembangan 2027: rincian program dari Direktorat Bina Talenta Penelitian dan Pengembangan, Direktorat Penelitian dan Pengabdian kepada Masyarakat, serta Direktorat Hilirisasi dan Kemitraan.",
      ] },
      { type: "p", text: "Beberapa halaman di dalamnya berupa gambar, jadi teksnya tidak bisa disalin atau dicari." },
      { type: "h2", text: "Sebelum dan sesudah membaca" },
      { type: "p", text: "Kami sudah merangkum tiga hal dari materi ini, dengan sudut pandang orang yang sedang mencari referensi untuk proposal:" },
      { type: "ul", items: [
        "[Risbang 2027 berbasis masalah: cari dulu penelitian terdahulu di 14 bidang strategis](/blog/risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu)",
        "[TKT di proposal Risbang 2027: klaim posisi riset Anda dengan bukti yang bisa dicari](/blog/tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu)",
        "[Seleksi Risbang 2027 dibantu AI: pastikan setiap rujukan proposal bisa dilacak](/blog/seleksi-ai-risbang-2027-rujukan-proposal-bisa-dilacak)",
      ] },
      { type: "p", text: "Materi ini milik Ditjen Risbang Kemdiktisaintek. Untuk ketentuan final, panduan, dan juknis program, tetap rujuk laman resmi Risbang Kemdiktisaintek." },
      { type: "closing", text: "Materinya sudah di tangan. Penelitian terdahulu untuk proposal Anda sudah dicari?" },
    ],
  },
  {
    slug: "risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu",
    title: "Risbang 2027 berbasis masalah: cari dulu penelitian terdahulu di 14 bidang strategis",
    description:
      "Materi sosialisasi Risbang TA 2027 memuat 14 bidang strategis, masing-masing dengan sepuluh rumusan masalah. Begini cara memakai daftar itu untuk menelusuri penelitian terdahulu sebelum menulis proposal.",
    publishedAt: "2026-12-26",
    author: "Tim EDULIB",
    tags: ["Risbang 2027", "Proposal hibah", "Penelitian terdahulu"],
    promo: "hibah",
    source: RISBANG_2027_SOURCE,
    body: [
      { type: "p", text: "Materi Sosialisasi Program Risbang TA 2027 punya satu bagian yang gampang terlewat: Riset Berbasis Masalah. Isinya rumusan masalah untuk 14 bidang strategis, mengacu pada Peta Jalan dan Agenda Riset Strategis Nasional Edisi 2026." },
      { type: "p", text: "Pesannya sederhana. Proposal tidak cukup berangkat dari minat pribadi. Ia perlu menjawab masalah yang sudah dirumuskan. Dan sebelum menjawab, Anda perlu tahu siapa yang sudah mencoba menjawabnya." },
      { type: "h2", text: "14 bidang, sepuluh rumusan masalah per bidang" },
      { type: "p", text: "Materi sosialisasi mencantumkan 14 bidang berikut. Setiap bidang memuat sepuluh rumusan masalah bernomor." },
      { type: "ul", items: [
        "Pangan",
        "Kesehatan",
        "Energi",
        "Maritim",
        "Pertahanan",
        "Digitalisasi: AI dan Semikonduktor",
        "Manufaktur dan Material Maju",
        "Hilirisasi dan Industrialisasi",
        "Pendidikan",
        "Ekonomi dan Bisnis",
        "Hukum dan Sosial",
        "Ketahanan Kebencanaan",
        "Lingkungan",
        "Infrastruktur",
      ] },
      { type: "p", text: "Rangkuman pembaruan kebijakan di materi yang sama juga menyebut sinergi bidang strategis dan rumusan masalah dengan Buku Peta Jalan dan Agenda Riset Strategis Nasional serta PKPN. Jadi daftar ini bukan sekadar lampiran." },
      { type: "h2", text: "Coba lihat contohnya" },
      { type: "p", text: "Ambil tiga rumusan masalah dari daftar itu:" },
      { type: "ul", items: [
        "Pangan 1.6: Kerentanan Sistem Distribusi dan Logistik Pangan serta Tingginya Food Loss dan Food Waste.",
        "Pendidikan 9.5: Belum Optimalnya Pemanfaatan Teknologi Digital dan AI dalam Pendidikan.",
        "Hukum dan Sosial 11.1: Belum Optimalnya Pengembangan Seni, Pemajuan Kebudayaan, dan Perlindungan Pengetahuan Lokal Indonesia.",
      ] },
      { type: "p", text: "Setiap kalimat itu terlalu besar untuk satu proposal. Tugas pertama Anda adalah mengecilkannya menjadi pertanyaan yang bisa diteliti. Caranya: lihat dulu apa yang sudah dikerjakan orang lain." },
      { type: "h2", text: "Empat langkah menelusuri penelitian terdahulu" },
      { type: "ol", items: [
        "Pecah rumusan masalah menjadi kata kunci. Untuk 1.6, misalnya \"food loss\", \"food waste\" dan \"rantai pasok pangan\". Untuk 9.5, \"kecerdasan buatan\" dan \"pembelajaran\". Coba juga padanan bahasa Inggrisnya.",
        "Cari publikasi ilmiah di [pencarian EDULIB](/search?type=works). Indeks publikasi EDULIB dibatasi pada lima tahun publikasi terakhir, jadi yang muncul adalah penelitian yang masih segar.",
        "Telusuri [skripsi](/skripsi), [tesis](/tesis) dan [disertasi](/disertasi) dari repositori kampus. Di sini sering ada data lapangan dan konteks lokal yang belum terbit di jurnal.",
        "Catat celahnya: apa yang belum diteliti, di wilayah mana, dengan metode apa. Celah inilah yang menjadi kebaruan proposal Anda.",
      ] },
      { type: "h2", text: "Kenapa langkah ini makin penting tahun ini" },
      { type: "p", text: "Menurut materi sosialisasi, skor SINTA tidak lagi menjadi batas syarat pengusul, tetapi tetap dapat dipakai sebagai instrumen penilaian saat seleksi. Rekam jejak juga disesuaikan pada fase pengusulan. Pintunya dibuka lebih lebar. Persaingannya pindah ke substansi usulan." },
      { type: "p", text: "Substansi yang kuat dimulai dari peta penelitian terdahulu yang jujur dan lengkap." },
      { type: "p", text: "Materi yang sama menyebut panduan dan juknis program masih menyusul. Pantau laman resmi Risbang Kemdiktisaintek untuk ketentuan finalnya." },
      { type: "closing", text: "Rumusan masalahnya sudah disediakan. Tinggal satu pertanyaan: sudah berapa penelitian terdahulu yang Anda baca untuk masalah itu?" },
    ],
  },
  {
    slug: "tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu",
    title: "TKT di proposal Risbang 2027: klaim posisi riset Anda dengan bukti yang bisa dicari",
    description:
      "Risbang 2027 menyesuaikan TKT awal dan TKT target di setiap program dan skema. Begini cara memakai penelitian terdahulu untuk menunjukkan posisi TKT riset Anda.",
    publishedAt: "2026-12-26",
    author: "Tim EDULIB",
    tags: ["Risbang 2027", "TKT", "State of the art"],
    promo: "hibah",
    source: RISBANG_2027_SOURCE,
    body: [
      { type: "p", text: "Banyak proposal tersandung di satu angka: TKT, Tingkat Kesiapterapan Teknologi. Materi Sosialisasi Program Risbang TA 2027 menaruh angka ini di urutan pertama." },
      { type: "p", text: "Pembaruan nomor satu dalam rangkuman kebijakannya adalah penyesuaian TKT awal dan TKT target pada setiap program dan skema, untuk menjaga kesinambungan program." },
      { type: "h2", text: "Sembilan tingkat, tiga kelompok" },
      { type: "p", text: "Acuannya Permenristekdikti Nomor 42 Tahun 2016 tentang Pengukuran dan Penetapan Tingkat Kesiapterapan Teknologi. Materi sosialisasi membaginya ke tiga kelompok:" },
      { type: "ul", items: [
        "Riset Fundamental: pengkajian prinsip dasar, formulasi konsep aplikasi, sampai pembuktian konsep secara analitis atau eksperimental.",
        "Riset Terapan: validasi komponen di laboratorium, validasi di lingkungan relevan, sampai demonstrasi prototipe di lingkungan relevan.",
        "Pengembangan Produk: demonstrasi prototipe di lingkungan sebenarnya, pengujian sistem lengkap, sampai sistem terbukti beroperasi penuh di lapangan.",
      ] },
      { type: "h2", text: "Lembah yang ingin dijembatani" },
      { type: "p", text: "Materi ini mencatat temuan \"valley of death\" pada fase terapan, TKT 4 sampai 6. Penelitian dasar sulit naik ke fase terapan dan pengembangan produk. Jawabannya: persyaratan TKT input dan output disesuaikan di setiap program dan skema." },
      { type: "p", text: "Dua contoh dari bagian Direktorat Hilirisasi dan Kemitraan:" },
      { type: "ul", items: [
        "Hiliriset: Riset Terapan, Pengujian Model dan Prototipe ditujukan untuk hasil penelitian yang sudah mencapai TKT 3, dengan rentang TKT 4 sampai 6. Pendanaannya Rp250 juta untuk luaran model (satu tahun) dan Rp500 juta untuk luaran prototipe (satu atau dua tahun).",
        "Hiliriset: Pengujian Produk berada di rentang TKT 5 sampai 8. Pendanaan LPDP maksimal Rp2 miliar per proposal, durasi dua tahun, dengan target TKT 7 di tahun pertama dan TKT 8 di tahun kedua.",
      ] },
      { type: "h2", text: "TKT itu klaim. Klaim butuh bukti." },
      { type: "p", text: "Menulis \"riset ini sudah TKT 3\" itu gampang. Membuktikannya yang butuh kerja. Bukti paling dasar adalah jejak: publikasi, laporan, prototipe, atau kekayaan intelektual dari penelitian sebelumnya." },
      { type: "p", text: "Di sinilah pencarian membantu, dari dua arah:" },
      { type: "ul", items: [
        "Ke dalam. Cari nama Anda dan anggota tim di [profil penulis EDULIB](/search?type=authors). Pastikan publikasi yang mendukung klaim TKT memang tercatat dan bisa ditunjukkan.",
        "Ke luar. Cari topik riset Anda di [publikasi ilmiah](/search?type=works) dan [repositori kampus](/repositories). Kalau kelompok lain sudah sampai prototipe di topik yang sama, reviewer akan bertanya apa bedanya usulan Anda.",
      ] },
      { type: "p", text: "Hasil dua arah ini menjadi bahan bagian state of the art dan peta jalan penelitian. Tanpa itu, angka TKT hanya tebakan yang dibungkus rapi." },
      { type: "p", text: "Ketentuan TKT final untuk setiap skema ada di panduan dan juknis, yang menurut materi sosialisasi masih menyusul." },
      { type: "closing", text: "Jadi, TKT riset Anda hari ini berapa? Dan kalau reviewer minta buktinya, apa yang akan Anda tunjukkan?" },
    ],
  },
  {
    slug: "seleksi-ai-risbang-2027-rujukan-proposal-bisa-dilacak",
    title: "Seleksi Risbang 2027 dibantu AI: pastikan setiap rujukan proposal bisa dilacak",
    description:
      "Materi sosialisasi Risbang TA 2027 memperkenalkan seleksi berbantuan AI. Ini yang disebut di materinya, dan kenapa daftar pustaka yang bisa dilacak jadi makin penting.",
    publishedAt: "2026-12-26",
    author: "Tim EDULIB",
    tags: ["Risbang 2027", "Seleksi AI", "Daftar pustaka"],
    promo: "tinjauan",
    source: RISBANG_2027_SOURCE,
    body: [
      { type: "p", text: "Selama ini seleksi administratif dan substantif proposal dilakukan sepenuhnya oleh manusia. Begitu Materi Sosialisasi Program Risbang TA 2027 menggambarkan kondisi sebelumnya. Perubahannya: review administrasi dan substansi dibantu AI, dengan istilah Augmented Analytics." },
      { type: "h2", text: "Apa yang disebut di materi sosialisasi" },
      { type: "p", text: "Halaman Seleksi AI-Assisted menggambarkan alurnya seperti ini:" },
      { type: "ul", items: [
        "Otomatisasi: PDF proposal diurai menjadi data terstruktur.",
        "Generative AI: LLM dan RAG menilai administrasi dan substansi.",
        "Deep Learning: model dilatih dari proposal historis.",
        "Machine Learning: memprediksi lolos atau tidak lolos.",
        "Rekomendasi: skor dan prediksi digabung otomatis.",
      ] },
      { type: "p", text: "Materi itu juga menyebut semuanya berjalan di server kementerian. Di bagian rangkuman pembaruan, peran AI pada aspek substantif disebut terbatas pada ringkasan untuk pertimbangan reviewer. Jadi reviewer tetap ada di dalam proses." },
      { type: "h2", text: "Apa artinya bagi daftar pustaka Anda" },
      { type: "p", text: "Materi sosialisasi tidak merinci cara mesin membaca rujukan. Jadi bagian ini saran kami, bukan aturan resmi." },
      { type: "p", text: "Proposal yang diurai menjadi data akan dibaca apa adanya. Rujukan yang judulnya salah ketik, tahunnya keliru, atau jurnalnya tidak jelas akan tampil sebagai data yang lemah. Bagi reviewer manusia pun sama. Satu rujukan yang tidak bisa ditemukan cukup untuk membuat pembaca meragukan sisanya." },
      { type: "h2", text: "Cek rujukan sebelum mengirim" },
      { type: "ol", items: [
        "Cari setiap judul rujukan di [pencarian publikasi EDULIB](/search?type=works). Cocokkan judul, penulis, tahun, dan nama jurnal.",
        "Untuk jurnal nasional, buka profil jurnalnya di [direktori jurnal](/search?type=sources) dan lihat status akreditasi SINTA-nya bila tersedia.",
        "Untuk skripsi, tesis, atau disertasi yang Anda kutip, pastikan ada tautan ke repositori kampusnya. Mulai dari [direktori repositori](/repositories).",
        "Buang rujukan yang tidak bisa Anda temukan dan tidak pernah Anda baca sendiri.",
      ] },
      { type: "p", text: "Satu catatan lagi dari materi yang sama: skor SINTA tidak lagi membatasi siapa yang boleh mengusul, tetapi tetap dapat dipakai sebagai instrumen penilaian saat seleksi. Jadi rekam jejak Anda tetap bisa ikut dinilai." },
      { type: "closing", text: "Mesin membaca proposal Anda lebih dulu. Kalau satu rujukan saja tidak bisa dilacak, siapa yang mau percaya pada sisanya?" },
    ],
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find(post => post.slug === slug);
}

/** Newest first. */
export function sortedBlogPosts(): BlogPost[] {
  return [...BLOG_POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export type InlineSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string; external?: boolean };

/** Splits "[label](/path)" and "[label](https://...)" into link segments; anything else stays text. */
export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /\[([^\]]+)\]\(((?:\/|https:\/\/)[^)\s]*)\)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ kind: "text", text: text.slice(last, index) });
    const external = match[2].startsWith("https://");
    segments.push(external ? { kind: "link", text: match[1], href: match[2], external } : { kind: "link", text: match[1], href: match[2] });
    last = index + match[0].length;
  }
  if (last < text.length) segments.push({ kind: "text", text: text.slice(last) });
  return segments;
}

export function formatBlogDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));
}
