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
  | { type: "closing"; text: string }
  /** A self-contained infographic page under /infografis, shown in full. */
  | { type: "infographic"; src: string; title: string };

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
    slug: "ptm-2027-penelitian-tesis-magister-mahasiswa-bukan-pelengkap",
    title: "PTM 2027: Kenapa Proposal Penelitian Tesis Magister Gugur Kalau Mahasiswanya Cuma Numpang Nama?",
    description:
      "PTM mendanai penelitian dosen yang menempel pada tesis mahasiswa magister. Syarat SINTA dihapus, kuota pengusul tidak dibatasi, tapi jurnal SINTA 5 dan 6 sudah tidak dihitung. Ini bedahnya.",
    publishedAt: "2027-01-02",
    author: "Didi Subandi",
    tags: ["PTM", "Risbang 2027", "BIMA", "Proposal hibah", "Pascasarjana"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 36, 55, 59 dan 106; pagu dan rincian peran mahasiswa dari panduan penelitian BIMA TA 2026 sebagai acuan sementara.",
    body: [
      { type: "p", text: "Di ruang dosen pascasarjana, ada kalimat yang sering terdengar menjelang tenggat BIMA: \"Masukkan saja nama mahasiswa bimbingan, biar syaratnya lengkap.\" Nama masuk. Proposal terkirim. Lalu reviewer membaca metode dan tidak menemukan mahasiswa itu di mana pun." },
      { type: "p", text: "Itulah jebakan utama PTM. Penelitian Tesis Magister bukan penelitian dosen yang kebetulan punya mahasiswa. Ia penelitian yang menempel pada tesis. Kalau hubungan itu tidak terlihat di setiap bagian proposal, skemanya sendiri kehilangan alasan untuk ada." },
      { type: "infographic", src: "/infografis/ptm-2027.html", title: "Infografis PTM: Penelitian Tesis Magister 2027" },
      { type: "h2", text: "Coba lihat aturannya" },
      { type: "ul", items: [
        "Ketua berpendidikan S3 dengan jabatan minimal Lektor. Batas skor SINTA yang dulu berlaku, 300 untuk saintek dan 100 untuk soshum dan seni, tidak lagi tercantum untuk 2027 (materi sosialisasi halaman 36).",
        "Kuota pengusul PTM dan PDD tidak dibatasi. Yang dibatasi penerimanya: paling banyak dua judul sebagai ketua (halaman 55).",
        "Luaran wajib: satu artikel di jurnal SINTA 1 sampai 4 atau jurnal internasional bereputasi, berstatus accepted paling lambat tahun berikutnya, ditambah poster (halaman 59).",
        "Penerimaan proposal penelitian reguler dijadwalkan Desember 2026 sampai Januari 2027 (halaman 106).",
      ] },
      { type: "p", text: "Pagu 2027 belum disebut di materi sosialisasi. Sebagai acuan, panduan 2026 memberi paling banyak Rp40 juta untuk satu tahun. Cek ulang begitu juknis terbit." },
      { type: "h2", text: "Tiga hal yang berubah diam-diam" },
      { type: "h3", text: "Pintunya makin lebar" },
      { type: "p", text: "Tanpa batas skor SINTA, lebih banyak doktor berjabatan Lektor yang memenuhi syarat. Kuota pengusul yang tidak dibatasi membuat satu dosen bisa mengajukan beberapa judul untuk beberapa mahasiswa. Tafsiran kami: antrean PTM 2027 bisa lebih panjang. Pola antrean semacam ini kami bedah di [kenapa 84 dari 100 proposal penelitian 2026 gugur](/blog/proposal-hibah-2026-banyak-gugur-salah-pilih-kolam)." },
      { type: "h3", text: "Jurnalnya makin tinggi" },
      { type: "p", text: "Materi sosialisasi mencatat bahwa artikel di jurnal SINTA 5 dan 6 sudah ditiadakan berdasarkan Permendiktisaintek Nomor 9 Tahun 2026 (halaman 59). Jurnal yang dulu jadi jalan pintas untuk menutup luaran kini tidak dihitung. Tesis yang metodenya tipis akan kesulitan menembus SINTA 1 sampai 4." },
      { type: "h3", text: "Waktunya tetap satu tahun" },
      { type: "p", text: "Kontrak berjalan sekitar April sampai Desember 2027. Kalau mahasiswa Anda baru lulus seminar proposal pada pertengahan tahun, datanya baru ada menjelang akhir kontrak. Padahal artikelnya harus accepted paling lambat tahun berikutnya. Jadwal proposal dan jadwal tesis harus berjalan di rel yang sama." },
      { type: "h2", text: "Dapur PTM: siapa memasak apa" },
      { type: "p", text: "Bayangkan dapur. Dosen pembimbing adalah Sang Maestro yang memegang resep. Mahasiswa adalah juru masak yang benar-benar mengaduk panci. Proposal PTM yang kuat menunjukkan pembagian itu dengan jelas: bagian mana dari tesis yang didanai, siapa mengerjakan apa, dan artikel apa yang keluar di ujungnya." },
      { type: "p", text: "Kerangka substansi dari infografis PTM yang kami susun memuat 12 bagian, dari judul sampai daftar pustaka, dengan satu bagian khusus: keterkaitan dengan tesis. Bagian itu bukan hiasan. Di sanalah reviewer mencari bukti bahwa mahasiswa bukan penumpang. Kerangka ini bukan templat resmi, jadi urutan dan batas katanya tetap dicocokkan dengan templat BIMA 2027." },
      { type: "h3", text: "Sisi lainnya" },
      { type: "p", text: "Supaya adil: tidak semua tesis cocok untuk PTM. Tesis yang topiknya sempit, datanya sudah lengkap, atau tinggal menulis, tidak butuh dana penelitian. Memaksakannya ke PTM hanya menghabiskan satu kuota penerima. Untuk riset dosen yang lebih mendasar, lihat [Penelitian Fundamental 2027](/blog/penelitian-fundamental-2027-asisten-ahli-boleh-jadi-ketua)." },
      { type: "h2", text: "Langkah sebelum Januari habis" },
      { type: "ol", items: [
        "Pilih mahasiswa yang tesisnya masih butuh data dan jadwalnya bisa selesai dalam satu tahun anggaran.",
        "Tulis satu paragraf keterkaitan: pertanyaan tesis, bagian yang didanai, dan artikel yang ditargetkan.",
        "Cek rujukan tesis mahasiswa di [pencarian publikasi EDULIB](/search?type=works) dan cari penelitian terdahulu di [skripsi dan tesis kampus Indonesia](/tesis).",
        "Susun proposal PTM bab demi bab, lengkap dengan jadwal dan RAB, di [halaman proyek Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=ptm-2027), lalu cocokkan dengan templat BIMA 2027.",
        "Baca aturan yang sudah pasti dan yang masih menunggu juknis di [juknis 2027 belum terbit: aturan mana yang bisa dipegang](/blog/juknis-hibah-2027-belum-terbit-aturan-yang-bisa-dipegang).",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Apa syarat ketua PTM 2027?" },
      { type: "p", text: "Menurut materi sosialisasi halaman 36, ketua berpendidikan S3 dengan jabatan minimal Lektor. Batas skor SINTA tidak lagi tercantum untuk 2027." },
      { type: "h3", text: "Berapa judul PTM yang boleh saya ajukan?" },
      { type: "p", text: "Pengusul PTM dan PDD tidak dibatasi, tetapi penerimanya paling banyak dua judul sebagai ketua (halaman 55)." },
      { type: "h3", text: "Apakah jurnal SINTA 5 masih dihitung sebagai luaran?" },
      { type: "p", text: "Tidak. Materi sosialisasi mencatat artikel SINTA 5 dan 6 sudah ditiadakan berdasarkan Permendiktisaintek Nomor 9 Tahun 2026. Luaran PTM adalah jurnal SINTA 1 sampai 4 atau internasional bereputasi." },
      { type: "h3", text: "Berapa dana PTM 2027?" },
      { type: "p", text: "Belum diumumkan di materi sosialisasi. Acuan 2026 paling banyak Rp40 juta untuk satu tahun. Tunggu juknis 2027 untuk angka pastinya." },
      { type: "closing", text: "Satu pertanyaan sebelum Anda menekan kirim: kalau nama mahasiswa dihapus dari proposal Anda, apakah ada bagian yang ikut runtuh? Kalau tidak ada, itu belum PTM." },
    ],
  },
  {
    slug: "pdd-2027-penelitian-disertasi-doktor-dana-kecil-target-internasional",
    title: "PDD 2027: Dana Kecil, Target Jurnal Internasional. Kapan Disertasi Mahasiswa Anda Siap Diajukan?",
    description:
      "Penelitian Disertasi Doktor menuntut artikel internasional bereputasi di tahun pertama. Itu artinya disertasinya harus sudah matang sebelum proposal ditulis. Ini cara membaca skemanya.",
    publishedAt: "2027-01-02",
    author: "Didi Subandi",
    tags: ["PDD", "Risbang 2027", "BIMA", "Proposal hibah", "Disertasi"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 36, 55, 59 dan 106; pagu dan rincian peran mahasiswa dari panduan penelitian BIMA TA 2026 sebagai acuan sementara.",
    body: [
      { type: "p", text: "Seorang promotor pernah bercanda ke saya: \"Mahasiswa doktor itu seperti adonan roti. Kalau belum mengembang, jangan dimasukkan oven.\" Lucu. Tapi untuk PDD, candaan itu jadi aturan main." },
      { type: "p", text: "PDD mendanai penelitian dosen bersama mahasiswa doktor yang terkait langsung dengan disertasinya. Targetnya tinggi: artikel jurnal internasional bereputasi di tahun pertama. Jadi pertanyaan utamanya bukan \"apakah saya memenuhi syarat\", melainkan \"apakah disertasi mahasiswa saya sudah cukup matang untuk menghasilkan artikel itu tahun ini\"." },
      { type: "infographic", src: "/infografis/pdd-2027.html", title: "Infografis PDD: Penelitian Disertasi Doktor 2027" },
      { type: "h2", text: "Coba lihat aturannya" },
      { type: "ul", items: [
        "Ketua berpendidikan S3 dengan jabatan minimal Lektor. Anggota dosen S3. Batas skor SINTA yang dulu berlaku tidak lagi tercantum untuk 2027 (materi sosialisasi halaman 36).",
        "Pengusul PTM dan PDD tidak dibatasi, tetapi penerimanya paling banyak dua judul sebagai ketua (halaman 55).",
        "Luaran: tahun pertama satu artikel internasional bereputasi. Tahun kedua satu artikel SINTA 1 sampai 2 atau internasional bereputasi, berstatus accepted paling lambat tahun berikutnya, ditambah poster (halaman 59).",
        "Penerimaan proposal Desember 2026 sampai Januari 2027, pengumuman Maret 2027 (halaman 106).",
      ] },
      { type: "p", text: "Pagu 2027 belum disebut di materi sosialisasi. Acuan 2026: paling banyak Rp60 juta per tahun untuk satu sampai dua tahun." },
      { type: "h2", text: "Coba hitung: Rp60 juta untuk satu artikel internasional" },
      { type: "p", text: "Angka ini yang membuat PDD unik. Dananya kecil untuk ukuran riset doktoral, tapi luarannya setara skema yang dananya jauh lebih besar. Tafsiran kami: PDD tidak membiayai disertasi dari nol. Ia mempercepat disertasi yang sudah berjalan sampai ke meja redaksi jurnal." },
      { type: "h3", text: "Kapan waktu yang tepat" },
      { type: "p", text: "Mahasiswa yang baru lulus ujian kualifikasi biasanya belum punya data. Mahasiswa yang sudah mengumpulkan data dan sedang menganalisis justru paling siap: artikel tahun pertama bisa keluar dari bab hasil awal, artikel tahun kedua dari bab berikutnya. Pilih mahasiswa berdasarkan fase disertasinya, bukan berdasarkan siapa yang paling dekat." },
      { type: "h3", text: "Dua tahun, satu cerita" },
      { type: "p", text: "Skema dua tahun menuntut kesinambungan. Tahun pertama menjawab pertanyaan apa, tahun kedua memperluas apa. Proposal yang tahun keduanya hanya \"melanjutkan\" tanpa pertanyaan baru mudah terbaca sebagai perpanjangan waktu, bukan perkembangan ilmu." },
      { type: "h3", text: "Sisi lainnya" },
      { type: "p", text: "PDD bukan satu-satunya pintu. Kalau ketua belum membimbing mahasiswa doktor, atau risetnya lebih luas dari satu disertasi, [Penelitian Fundamental 2027](/blog/penelitian-fundamental-2027-asisten-ahli-boleh-jadi-ketua) dengan dana yang lebih besar bisa lebih masuk akal. Untuk pembimbing magister, skemanya [PTM](/blog/ptm-2027-penelitian-tesis-magister-mahasiswa-bukan-pelengkap)." },
      { type: "h2", text: "Kerangka proposalnya" },
      { type: "p", text: "Infografis PDD yang kami susun memetakan 12 bagian substansi, dari judul sampai daftar pustaka. Tiga bagian paling menentukan: state of the art yang menunjukkan posisi disertasi, kebaruan yang dibandingkan dengan literatur, dan keterkaitan proposal dengan tahapan disertasi. Kerangka ini bukan templat resmi. Rincian seperti mahasiswa sebagai penulis pertama dan surat keterangan pembimbingan berasal dari panduan 2026, jadi cek lagi di juknis 2027." },
      { type: "h2", text: "Langkah minggu ini" },
      { type: "ol", items: [
        "Petakan fase disertasi mahasiswa: data apa yang sudah ada, bab mana yang bisa menjadi artikel tahun pertama.",
        "Bandingkan kebaruan disertasi dengan literatur terbaru lewat [pencarian publikasi EDULIB](/search?type=works) dan [disertasi kampus Indonesia](/disertasi).",
        "Pilih jurnal sasaran sejak awal dan jadikan jadwal redaksinya bagian dari jadwal proposal.",
        "Susun proposal, jadwal dua tahun, dan RAB-nya di [halaman proyek Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=pdd-2027), dengan setiap klaim tertaut ke sumbernya.",
        "Pastikan setiap rujukan bisa dilacak, karena seleksi 2027 dibantu mesin. Alasannya ada di [pakai AI untuk proposal Risbang 2027](/blog/pakai-ai-untuk-proposal-hibah-risbang-2027).",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Apa syarat ketua PDD 2027?" },
      { type: "p", text: "Menurut materi sosialisasi halaman 36, ketua berpendidikan S3 dengan jabatan minimal Lektor, dan anggota dosen S3. Batas skor SINTA tidak lagi tercantum untuk 2027." },
      { type: "h3", text: "Apa luaran wajib PDD?" },
      { type: "p", text: "Tahun pertama satu artikel internasional bereputasi. Tahun kedua satu artikel SINTA 1 sampai 2 atau internasional bereputasi, ditambah poster (halaman 59)." },
      { type: "h3", text: "Berapa dana PDD 2027?" },
      { type: "p", text: "Belum diumumkan di materi sosialisasi. Acuan 2026 paling banyak Rp60 juta per tahun." },
      { type: "h3", text: "Kapan batas pengajuan PDD 2027?" },
      { type: "p", text: "Penerimaan proposal penelitian reguler dijadwalkan Desember 2026 sampai Januari 2027. Tanggal pastinya mengikuti pengumuman di risbang.kemdiktisaintek.go.id." },
      { type: "closing", text: "Jadi, adonan disertasi mahasiswa Anda sudah mengembang atau belum? Kalau belum, jangan paksa masuk oven tahun ini. Kalau sudah, Januari ini waktunya." },
    ],
  },
  {
    slug: "penelitian-fundamental-2027-asisten-ahli-boleh-jadi-ketua",
    title: "Penelitian Fundamental 2027 Kini Terbuka untuk Asisten Ahli. Kenapa Justru Harus Lebih Hati-hati?",
    description:
      "Syarat ketua Penelitian Fundamental dilonggarkan: S2 cukup Asisten Ahli, S3 tanpa syarat jabatan. Tapi kuota penerimanya digabung dengan PDP dan PKPT, dan luarannya satu artikel internasional per tahun.",
    publishedAt: "2027-01-02",
    author: "Didi Subandi",
    tags: ["Penelitian Fundamental", "Risbang 2027", "BIMA", "Proposal hibah"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 27, 35, 55, 59 dan 106; pagu dari panduan penelitian BIMA TA 2026 sebagai acuan sementara.",
    body: [
      { type: "p", text: "Tahun lalu, dosen muda ber-S2 yang risetnya bagus sering terjebak di tengah. Terlalu senior untuk hibah dosen pemula, belum Lektor untuk Penelitian Fundamental. Tahun ini pintunya dibuka. Kabar baik? Ya. Tapi pintu yang dibuka lebar biasanya juga dilewati banyak orang." },
      { type: "p", text: "Jawaban singkatnya: Penelitian Fundamental 2027 kini bisa diketuai dosen S2 berjabatan Asisten Ahli, dan doktor tanpa syarat jabatan. Tapi luarannya tetap berat, dan kuota penerimanya digabung dengan dua skema lain. Salah pilih skema bisa menghabiskan satu-satunya kesempatan Anda tahun ini." },
      { type: "infographic", src: "/infografis/pf-2027.html", title: "Infografis PF: Penelitian Fundamental 2027" },
      { type: "h2", text: "Coba lihat aturannya" },
      { type: "ul", items: [
        "Ketua: S2 minimal Asisten Ahli, atau S3 tanpa syarat jabatan fungsional. Tahun 2026 syaratnya S2 minimal Lektor dan skor SINTA 300 untuk saintek atau 100 untuk soshum dan seni (materi sosialisasi halaman 35).",
        "Kuota: PDP, Penelitian Fundamental, dan PKPT dihitung bersama. Pengusul boleh 1 ketua dan 1 anggota atau 2 anggota, penerima hanya 1 judul sebagai ketua (halaman 55).",
        "Luaran: satu artikel internasional bereputasi per tahun, berstatus accepted paling lambat tahun berikutnya, ditambah poster (halaman 59).",
        "Karakter riset: riset fundamental berfokus pada prinsip dasar, formulasi konsep, sampai pembuktian konsep (halaman 27).",
      ] },
      { type: "p", text: "Pagu 2027 belum disebut di materi sosialisasi. Acuan 2026: paling banyak Rp150 juta per tahun untuk satu sampai dua tahun." },
      { type: "h2", text: "Tiga jebakan setelah pintunya dibuka" },
      { type: "h3", text: "Satu kursi untuk tiga skema" },
      { type: "p", text: "Karena PDP, Penelitian Fundamental, dan PKPT berbagi kuota penerima, Anda harus memilih satu pintu sebagai ketua. Dosen S2 Asisten Ahli kini boleh ke Penelitian Fundamental, tapi mungkin masih lebih kuat di PDP yang luarannya SINTA 1 sampai 4. Dosen di kampus klaster madya ke bawah mungkin lebih untung lewat [PKPT](/blog/pkpt-2027-kerja-sama-antar-pt-mitra-bukan-nama) bersama mitra yang sudah biasa menembus jurnal internasional." },
      { type: "h3", text: "Satu artikel internasional setiap tahun" },
      { type: "p", text: "Ini luaran yang tidak bisa diakali. Tafsiran kami: pelonggaran syarat ketua tidak menurunkan standar hasilnya. Reviewer tetap akan bertanya apakah tim ini sanggup menembus jurnal internasional bereputasi, dan jawabannya ada di rekam jejak tim, bukan di jabatan ketua." },
      { type: "h3", text: "Kebaruan yang cuma pindah lokasi" },
      { type: "p", text: "Kesalahan paling umum di riset dasar: mengulang studi lama di kota lain lalu menyebutnya kebaruan. Itu replikasi, bukan kontribusi fundamental. Kebaruan yang kuat menjawab celah pengetahuan yang spesifik, dan celah itu harus bisa ditunjuk di literatur." },
      { type: "h3", text: "Sisi lainnya" },
      { type: "p", text: "Pelonggaran ini tetap kabar baik untuk kampus kecil. Doktor baru yang belum sempat mengurus jabatan Lektor kini bisa langsung jadi ketua. Bagi banyak kampus swasta, itu artinya lebih banyak dosen yang bisa membawa pulang dana riset." },
      { type: "h2", text: "Bengkel riset dasar" },
      { type: "p", text: "Riset fundamental itu seperti bengkel: yang dinilai bukan mesin yang paling mengilap, tapi apakah Anda bisa menjelaskan kenapa mesinnya bekerja. Infografis Penelitian Fundamental kami memetakan 11 bagian substansi, dengan dua bagian yang membedakannya dari skema lain: landasan teoretis dan roadmap riset. Kerangka ini bukan templat resmi, jadi cocokkan urutan dan batas katanya dengan templat BIMA 2027." },
      { type: "h2", text: "Langkah minggu ini" },
      { type: "ol", items: [
        "Putuskan dulu pintunya: PDP, Penelitian Fundamental, atau PKPT. Hanya satu yang bisa Anda menangkan sebagai ketua.",
        "Tulis celah pengetahuannya dalam dua kalimat, lalu buktikan dengan literatur dari [pencarian publikasi EDULIB](/search?type=works).",
        "Cek rekam jejak tim di [profil penulis EDULIB](/search?type=authors). Publikasi yang mendukung klaim kesiapan riset ikut menentukan, seperti kami bahas di [TKT di proposal Risbang 2027](/blog/tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu).",
        "Susun proposal, roadmap, dan RAB-nya di [halaman proyek Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=pf-2027).",
        "Kaitkan rumusan masalah ke [14 bidang strategis Risbang 2027](/blog/risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu).",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Apakah Asisten Ahli boleh menjadi ketua Penelitian Fundamental 2027?" },
      { type: "p", text: "Boleh, asal berpendidikan S2. Doktor boleh menjadi ketua tanpa syarat jabatan fungsional (materi sosialisasi halaman 35)." },
      { type: "h3", text: "Bisakah saya mengajukan PDP dan Penelitian Fundamental sekaligus?" },
      { type: "p", text: "Pengusul boleh terlibat sebagai 1 ketua dan 1 anggota atau 2 anggota di PDP, Penelitian Fundamental, dan PKPT, tetapi hanya bisa diterima sebagai ketua di satu judul (halaman 55)." },
      { type: "h3", text: "Apa luaran wajib Penelitian Fundamental?" },
      { type: "p", text: "Satu artikel internasional bereputasi per tahun, ditambah poster (halaman 59)." },
      { type: "h3", text: "Berapa dana Penelitian Fundamental 2027?" },
      { type: "p", text: "Belum diumumkan di materi sosialisasi. Acuan 2026 paling banyak Rp150 juta per tahun." },
      { type: "closing", text: "Pintunya sudah terbuka. Pertanyaannya sekarang: apakah celah pengetahuan Anda cukup tajam untuk satu artikel internasional setiap tahun, atau Anda sebenarnya lebih siap menang di pintu sebelah?" },
    ],
  },
  {
    slug: "pkpt-2027-kerja-sama-antar-pt-mitra-bukan-nama",
    title: "PKPT 2027: Kenapa Kerja Sama Antarkampus Gagal Kalau Tim Mitra Cuma Nama di Sampul?",
    description:
      "PKPT memasangkan tim dari kampus klaster madya ke bawah dengan tim mitra dari kampus mandiri atau utama. Syarat SINTA dihapus, tapi luarannya artikel bersama di jurnal internasional Q1 sampai Q2.",
    publishedAt: "2027-01-02",
    author: "Didi Subandi",
    tags: ["PKPT", "Risbang 2027", "BIMA", "Proposal hibah", "Kolaborasi"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 44, 51, 55, 68 dan 106; pagu dari panduan penelitian BIMA TA 2026 sebagai acuan sementara.",
    body: [
      { type: "p", text: "Kerja sama antarkampus sering dimulai dari grup WhatsApp: \"Pak, boleh nama Bapak kami masukkan sebagai mitra?\" Dijawab jempol. Proposal jadi. Lalu tiga bulan kemudian, tim pengusul sadar mitranya tidak pernah membuka draf artikel." },
      { type: "p", text: "PKPT tidak membiayai nama besar di sampul proposal. Ia membiayai kerja bersama yang menghasilkan artikel bersama. Materi sosialisasi 2027 menulis luarannya dengan jelas: artikel kolaborasi di jurnal internasional Q1 sampai Q2. Tanpa mitra yang benar-benar bekerja, target itu hampir mustahil." },
      { type: "infographic", src: "/infografis/pkpt-2027.html", title: "Infografis PKPT: Penelitian Kerja Sama Antarperguruan Tinggi 2027" },
      { type: "h2", text: "Coba lihat aturannya" },
      { type: "ul", items: [
        "Klaster: Tim Peneliti Pengusul (TPP) dari kampus klaster madya, pratama, atau binaan. Tim Peneliti Mitra (TPM) dari kampus klaster mandiri atau utama (materi sosialisasi halaman 51).",
        "Syarat 2027: TPP berpendidikan S2 dengan jabatan paling tinggi Lektor. TPM berpendidikan S3, dengan mitra memiliki paling sedikit dua artikel internasional bereputasi sebagai penulis pertama atau korespondensi. Batas skor SINTA yang dulu berlaku tidak lagi tercantum (halaman 44).",
        "Kuota: PKPT dihitung bersama PDP dan Penelitian Fundamental. Penerima hanya 1 judul sebagai ketua (halaman 55).",
        "Luaran: satu artikel kolaborasi di jurnal internasional Q1 sampai Q2, berstatus accepted (halaman 68).",
      ] },
      { type: "p", text: "Pagu 2027 belum disebut di materi sosialisasi. Acuan 2026: paling banyak Rp150 juta per tahun untuk satu sampai dua tahun." },
      { type: "h2", text: "Kenapa PKPT menarik untuk kampus kecil" },
      { type: "p", text: "Coba lihat ini. Dosen di kampus klaster madya ke bawah yang mengajukan Penelitian Fundamental sendirian harus menembus jurnal internasional dengan rekam jejak seadanya. Lewat PKPT, targetnya lebih tinggi, tapi Anda tidak berjalan sendiri. Ada tim mitra yang sudah terbiasa menulis untuk jurnal bereputasi. Tafsiran kami: bagi banyak kampus swasta, PKPT adalah jalan tercepat untuk belajar menembus Q1 sambil didanai." },
      { type: "h3", text: "Tapi mitra harus bekerja" },
      { type: "p", text: "Proposal PKPT yang lemah menjadikan TPM sekadar logo kampus. Proposal yang kuat menunjukkan pembagian tugas sampai ke aktivitas: siapa mengambil data, siapa menganalisis, siapa mendampingi penulisan, kapan kedua tim bertemu. Reviewer akan mencari itu di metode dan jadwal." },
      { type: "h3", text: "Sisi lainnya" },
      { type: "p", text: "PKPT bukan untuk semua orang. Karena kuota penerimanya digabung dengan PDP dan Penelitian Fundamental, memilih PKPT berarti melepas dua pintu lain sebagai ketua tahun ini. Kalau mitra belum pasti, lebih aman masuk ke [Penelitian Fundamental](/blog/penelitian-fundamental-2027-asisten-ahli-boleh-jadi-ketua) atau PDP dulu, sambil membangun hubungan untuk tahun depan." },
      { type: "h2", text: "Satu dapur, dua tim juru masak" },
      { type: "p", text: "Bayangkan dua dapur yang memasak satu hidangan. Kalau tidak ada yang mengatur siapa memotong dan siapa menggoreng, hasilnya berantakan. Infografis PKPT kami memetakan 11 bagian substansi dengan satu bagian kunci: rencana kolaborasi, berisi tugas TPP dan TPM, pendampingan, koordinasi, dan transfer kapasitas. Rincian tambahan di infografis, seperti batas satu dosen menjadi TPM di tiga judul, berasal dari panduan 2026, jadi cek lagi di juknis 2027." },
      { type: "h2", text: "Langkah minggu ini" },
      { type: "ol", items: [
        "Pastikan klaster kedua kampus sesuai: pengusul madya, pratama, atau binaan; mitra mandiri atau utama.",
        "Cek rekam jejak calon ketua TPM di [profil penulis EDULIB](/search?type=authors): dua artikel internasional bereputasi sebagai penulis pertama atau korespondensi.",
        "Buat matriks pembagian tugas per tahap, lalu minta mitra membaca dan menyetujuinya sebelum proposal dikirim.",
        "Susun proposal bersama, jadwal dua tim, dan RAB-nya di [halaman proyek Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=pkpt-2027), supaya kedua tim bekerja di naskah yang sama.",
        "Cari jurnal Q1 sampai Q2 yang pernah memuat topik serupa lewat [pencarian publikasi EDULIB](/search?type=works).",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Kampus klaster apa yang bisa mengajukan PKPT 2027?" },
      { type: "p", text: "Tim pengusul dari klaster madya, pratama, atau binaan, bermitra dengan tim dari klaster mandiri atau utama (materi sosialisasi halaman 51)." },
      { type: "h3", text: "Apa syarat tim mitra PKPT?" },
      { type: "p", text: "TPM berpendidikan S3, dan mitra memiliki paling sedikit dua artikel internasional bereputasi sebagai penulis pertama atau korespondensi (halaman 44)." },
      { type: "h3", text: "Apa luaran wajib PKPT?" },
      { type: "p", text: "Satu artikel kolaborasi di jurnal internasional Q1 sampai Q2 berstatus accepted (halaman 68)." },
      { type: "h3", text: "Berapa dana PKPT 2027?" },
      { type: "p", text: "Belum diumumkan di materi sosialisasi. Acuan 2026 paling banyak Rp150 juta per tahun." },
      { type: "closing", text: "Sebelum mengirim proposal, telepon mitra Anda dan tanya satu hal: bagian mana dari artikel nanti yang akan Bapak atau Ibu tulis? Kalau jawabannya ragu, PKPT Anda belum siap." },
    ],
  },
  {
    slug: "phrp-rtpmp-2027-hiliriset-model-atau-prototipe",
    title: "PHRP-RTPMP 2027: Model atau Prototipe? Cara Memilih Luaran Hiliriset yang Bisa Anda Buktikan",
    description:
      "Hiliriset PHRP-RTPMP membawa hasil riset TKT 3 ke TKT 4 sampai 6. Luaran model Rp250 juta, prototipe Rp500 juta. Pilihan luaran menentukan bukti uji yang harus Anda bawa.",
    publishedAt: "2027-01-02",
    author: "Didi Subandi",
    tags: ["PHRP-RTPMP", "Hiliriset", "Risbang 2027", "TKT", "Proposal hibah"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 27, 42, 57, 63 dan 119.",
    body: [
      { type: "p", text: "Di bengkel, ada bedanya maket mobil dan mobil yang bisa dinyalakan. Maket bisa dipajang. Mobil harus bisa jalan, dan orang akan menguji remnya. Hiliriset PHRP-RTPMP 2027 memaksa Anda memilih sejak awal: mau membawa maket yang teruji, atau mobil yang teruji." },
      { type: "p", text: "Jawaban singkatnya: pilih luaran yang bisa Anda buktikan dengan dokumen uji, bukan yang paling besar dananya. Model dibiayai sampai Rp250 juta, prototipe sampai Rp500 juta. Tapi prototipe menuntut bukti uji yang jauh lebih berat, dan klaim TKT tanpa bukti uji adalah cara tercepat untuk gugur." },
      { type: "infographic", src: "/infografis/phrp-rtpmp-2027.html", title: "Infografis PHRP-RTPMP: Hiliriset Riset Terapan, Pengujian Model dan Prototipe 2027" },
      { type: "h2", text: "Coba lihat aturannya" },
      { type: "ul", items: [
        "Sasaran: hasil riset yang sudah mencapai TKT 3, untuk ditingkatkan ke rentang TKT 4 sampai 6 (materi sosialisasi halaman 119).",
        "Pagu: luaran model Rp250 juta untuk satu tahun, luaran prototipe Rp500 juta untuk satu atau dua tahun (halaman 119).",
        "Luaran wajib: model teruji dengan dokumen uji, atau prototipe teruji dengan dokumen uji. Prototipe dua tahun juga menargetkan KI terdaftar di tahun pertama dan kenaikan TKT di tahun kedua (halaman 63).",
        "Jadwal lewat aplikasi HILIRISET: penerimaan Desember 2026 sampai Januari 2027, seleksi Januari sampai Februari, kontrak Maret sampai April, pelaksanaan April sampai Desember 2027 (halaman 119).",
        "Kuota kelompok riset terapan: paling banyak 4 usulan, dengan paling banyak 2 sebagai ketua (halaman 57).",
        "Tabel persyaratan ketua 2027 tidak lagi mencantumkan batas skor SINTA, rekam jejak, dan jabatan yang berlaku pada 2026 (halaman 42). Rinciannya tunggu juknis.",
      ] },
      { type: "h2", text: "Model, prototipe satu tahun, atau prototipe dua tahun" },
      { type: "h3", text: "Model: membuktikan cara kerja" },
      { type: "p", text: "Model cocok kalau Anda baru bisa membuktikan prinsip kerja atau kelayakan gagasan, belum produk utuh. Dananya lebih kecil, tapi risikonya juga lebih kecil. Jebakannya: menyebut model konseptual sebagai produk fungsional." },
      { type: "h3", text: "Prototipe satu tahun: sistem utuh yang diuji" },
      { type: "p", text: "Prototipe berarti fungsinya sudah utuh dan diuji terhadap spesifikasi. Kalau spesifikasi dan parameter kinerjanya belum bisa Anda tulis dalam angka, Anda belum siap di kelas ini." },
      { type: "h3", text: "Prototipe dua tahun: dua lompatan" },
      { type: "p", text: "Tahun pertama menghasilkan prototipe teruji dan KI terdaftar. Tahun kedua harus menunjukkan kenaikan TKT dari hasil tahun pertama. Tafsiran kami: ini bukan satu proyek panjang, melainkan dua proyek yang saling menopang. Kalau tahun pertama gagal, tahun kedua kehilangan pijakan." },
      { type: "h2", text: "TKT harus cocok dengan tempat ujinya" },
      { type: "p", text: "Materi sosialisasi menjelaskan jenjang TKT riset terapan: validasi di laboratorium, validasi di lingkungan yang relevan, sampai demonstrasi prototipe di lingkungan relevan (halaman 27). Artinya, klaim TKT 5 atau 6 membutuhkan lingkungan uji yang sesuai, bukan sekadar deskripsi produk yang meyakinkan. Cara membuktikan TKT awal dengan jejak riset terdahulu kami bahas di [TKT di proposal Risbang 2027](/blog/tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu)." },
      { type: "h3", text: "Sisi lainnya" },
      { type: "p", text: "Peluang lolos skema hilirisasi pada 2026 jauh lebih tinggi daripada penelitian reguler, seperti kami bedah di [kenapa 84 dari 100 proposal penelitian 2026 gugur](/blog/proposal-hibah-2026-banyak-gugur-salah-pilih-kolam). Tapi itu karena pesertanya sedikit, bukan karena syaratnya ringan. Tanpa hasil riset TKT 3 yang terdokumentasi, jangan memaksa masuk." },
      { type: "h2", text: "Kerangka proposalnya" },
      { type: "p", text: "Infografis PHRP-RTPMP di atas memetakan 15 bagian substansi, lebih banyak dari skema BIMA, karena ada bagian spesifikasi, metode pengujian, validasi dan target TKT, mitra, serta potensi hilirisasi. Kerangka ini bukan templat resmi. Bobot penilaian dan aturan administrasi yang beredar untuk skema ini belum bisa kami cocokkan dengan materi resmi 2027, jadi tidak kami cantumkan. Ikuti templat HILIRISET 2027 begitu terbit." },
      { type: "h2", text: "Langkah minggu ini" },
      { type: "ol", items: [
        "Kumpulkan bukti TKT 3: publikasi, laporan uji, atau KI dari riset sebelumnya. Cek yang sudah tercatat di [pencarian publikasi EDULIB](/search?type=works).",
        "Tulis spesifikasi dan indikator kinerja dalam angka. Kalau belum bisa, pilih luaran model.",
        "Tentukan lingkungan uji untuk target TKT Anda, lalu rencanakan dokumen uji yang akan dihasilkan.",
        "Susun proposal 15 bagian, jadwal pengujian, dan RAB-nya di [halaman proyek Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=phrp-rtpmp-2027).",
        "Unduh [materi sosialisasi Risbang 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027) dan baca halaman 119 untuk jadwal lengkapnya.",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Berapa dana PHRP-RTPMP 2027?" },
      { type: "p", text: "Luaran model Rp250 juta untuk satu tahun, luaran prototipe Rp500 juta untuk satu atau dua tahun (materi sosialisasi halaman 119)." },
      { type: "h3", text: "TKT berapa yang dibutuhkan untuk PHRP-RTPMP?" },
      { type: "p", text: "Hasil riset harus sudah mencapai TKT 3, lalu ditingkatkan ke rentang TKT 4 sampai 6." },
      { type: "h3", text: "Apa beda luaran model dan prototipe?" },
      { type: "p", text: "Model membuktikan prinsip kerja atau kelayakan gagasan. Prototipe adalah sistem yang fungsinya utuh dan diuji terhadap spesifikasi. Keduanya wajib disertai dokumen uji (halaman 63)." },
      { type: "h3", text: "Lewat mana proposal PHRP-RTPMP diajukan?" },
      { type: "p", text: "Lewat aplikasi HILIRISET. Penerimaan proposal dijadwalkan Desember 2026 sampai Januari 2027." },
      { type: "closing", text: "Jadi, yang ada di bengkel Anda sekarang maket atau mobil yang bisa dinyalakan? Jawab jujur, karena reviewer akan meminta Anda menyalakannya." },
    ],
  },
  {
    slug: "juknis-hibah-2027-belum-terbit-aturan-yang-bisa-dipegang",
    title: "Juknis Hibah 2027 Belum Terbit, Penerimaan Proposal Sudah Dibuka. Aturan Mana yang Bisa Dipegang?",
    description:
      "Jangan tunggu juknis. Materi sosialisasi Risbang 18 Desember 2026 sudah cukup untuk mengunci keputusan besar. Ini cara memilah aturan 2027 jadi tiga keranjang: pasti, pegangan sementara, dan tunggu juknis.",
    publishedAt: "2026-12-31",
    author: "Didi Subandi",
    tags: ["Risbang 2027", "Juknis", "Proposal hibah", "BIMA", "PkM"],
    promo: "hibah",
    source:
      "Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 18, 19, 20, 23, 77 sampai 79, 88, 106 dan 113; templat dan panduan BIMA penelitian serta PkM TA 2025 sampai 2026 untuk batas kata, format, dan persentase RAB yang ditandai sebagai pegangan sementara.",
    download: "sosialisasi-risbang-2027",
    body: [
      { type: "p", text: "Di ruang dosen, kalimat ini selalu muncul tiap akhir tahun: \"Tunggu juknis keluar dulu, baru saya mulai nulis.\" Juknis keluar. Tenggat tinggal hitungan hari. Proposalnya jadi juga, tapi rasanya seperti memasak rendang dengan api paling besar. Matang di luar, mentah di dalam." },
      { type: "p", text: "Jawabannya: jangan tunggu. [Materi Sosialisasi Program Risbang TA 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027) yang terbit 18 Desember 2026 sudah cukup untuk mengunci keputusan besar. Yang belum pasti tinggal urusan teknis, dan itu bisa dikerjakan dengan aturan 2025 sampai 2026 sebagai pegangan sementara." },
      { type: "h2", text: "Kalendernya sudah jalan" },
      { type: "p", text: "Coba lihat ini. Menurut materi sosialisasi, penerimaan proposal PkM reguler dijadwalkan November sampai Desember 2026 (halaman 113). Penelitian reguler menyusul: Desember 2026 sampai Januari 2027 (halaman 106). Seleksi keduanya Januari sampai Februari, pengumuman Maret 2027." },
      { type: "p", text: "Artinya, saat juknis lengkap terbit, sebagian dari Anda sudah di ujung tenggat. Tanggal pastinya tetap mengikuti pengumuman di [risbang.kemdiktisaintek.go.id](https://risbang.kemdiktisaintek.go.id/). Jadwal seluruh skema, dari Kosabangsa sampai Hiliriset, sudah kami rangkum dalam tabel di [panduan hibah riset dan PkM TA 2027 di Ruang Baca Cumlaude](https://cumlaude.cc/ruang-baca/panduan-hibah-riset-pkm-ta-2027?utm_source=edulib&utm_medium=article&utm_campaign=juknis-hibah-2027). Di sini kita tidak mengulang tabelnya. Kita bahas cara memakainya." },
      { type: "h2", text: "Pilah aturannya jadi tiga keranjang" },
      { type: "p", text: "Bayangkan dapur. Ada bahan pokok yang sudah pasti dibeli. Ada bumbu andalan yang biasanya sama tiap tahun. Ada hiasan yang baru ditentukan menjelang saji. Sang Maestro tidak menunggu hiasan untuk mulai memasak." },
      { type: "h3", text: "Keranjang 1: sudah pasti, dari materi sosialisasi" },
      { type: "ul", items: [
        "Satu pintu. Program disatukan dalam platform risbang.kemdiktisaintek.go.id dan dikelompokkan ulang, antara lain Riset Fundamental, Riset Terapan, Pengembangan Produk, Riset Kemitraan, dan Talenta Riset (halaman 20).",
        "Skor SINTA tidak lagi jadi acuan eligibilitas. Syarat jabatan fungsional disesuaikan per skema (halaman 18).",
        "Pembelian alat sudah bisa dilakukan, tapi hanya pada skema yang dananya bersumber dari LPDP (halaman 23).",
        "Rumusan masalah mengacu ke 14 bidang strategis (halaman 77 sampai 79). Cara memanfaatkannya kami bahas di [14 bidang strategis Risbang 2027](/blog/risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu).",
        "Seleksi dibantu AI. PDF proposal diurai menjadi data terstruktur, lalu model yang dilatih dari proposal historis memprediksi lolos atau tidak (halaman 88).",
      ] },
      { type: "h3", text: "Keranjang 2: pegangan sementara, aturan 2025 sampai 2026" },
      { type: "p", text: "Bagian ini tidak ada di materi sosialisasi 2027. Semuanya dari templat dan panduan BIMA dua tahun terakhir. Pakai sebagai pegangan, lalu cocokkan ulang begitu templat 2027 terbit." },
      { type: "ul", items: [
        "Batas kata penelitian: ringkasan paling banyak 300 kata, pendahuluan dan metode masing-masing paling banyak 1.000 kata.",
        "Kata kunci lima, dipisah titik koma, bukan koma.",
        "Sitasi bernomor sesuai urutan muncul, dan setiap nomor cocok satu lawan satu dengan daftar pustaka.",
        "RAB PkM reguler: teknologi dan inovasi paling sedikit 50%, pelatihan paling banyak 20%, perjalanan paling banyak 15%, upah dan jasa paling banyak 10%, biaya lain paling banyak 5%.",
        "Indeks kemiripan bagian inti proposal PkM paling tinggi 25%.",
      ] },
      { type: "h3", text: "Keranjang 3: tunggu juknis" },
      { type: "ul", items: [
        "Pagu dana tiap skema. Banyak skema belum mengumumkan angka 2027.",
        "Batas jarak lokasi PkM. Materi sosialisasi menyebut batas lama 100 sampai 200 km sebagai hal yang dikaji ulang (halaman 19), tapi belum memberi angka baru.",
        "Templat resmi 2027 dan rincian luaran wajib per skema.",
      ] },
      { type: "p", text: "Ini tafsiran EDULIB atas materi resmi, bukan nasihat hukum. Kalau juknis berkata lain, juknis yang menang." },
      { type: "h2", text: "Kenapa keranjang 2 jangan disepelekan" },
      { type: "p", text: "Di sinilah tahun 2027 berbeda. Dulu, kata kunci empat buah atau dipisah koma mungkin lolos dari mata reviewer yang lelah. Sekarang proposal diurai jadi data dulu. Tafsiran kami: kesalahan format yang dulu dimaafkan manusia kini tercatat sebagai data yang tidak cocok." },
      { type: "p", text: "Tapi jangan berlebihan juga. Materi sosialisasi menyebut, untuk substansi, AI hanya membantu ringkasan bagi reviewer dan keputusan tetap di tangan manusia (halaman 23). Jadi format yang rapi tidak membuat Anda lolos. Format yang berantakan bisa membuat Anda gugur. Bedanya besar. Kami urai lebih jauh di [Pakai AI untuk proposal Risbang 2027](/blog/pakai-ai-untuk-proposal-hibah-risbang-2027)." },
      { type: "h2", text: "Langkah minggu ini" },
      { type: "ol", items: [
        "Unduh [materi sosialisasi Risbang 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027), gratis, tanpa daftar. Baca halaman skema yang Anda incar, bukan semuanya.",
        "Pilih kolamnya dulu. Peluang lolos tiap skema sangat berbeda, dan alasannya kami bedah di [kenapa 84 dari 100 proposal penelitian 2026 gugur](/blog/proposal-hibah-2026-banyak-gugur-salah-pilih-kolam).",
        "Tulis draf memakai batas kata keranjang 2. Sisakan ruang sekitar 10% untuk berjaga kalau templat 2027 lebih ketat.",
        "Cek setiap rujukan di [pencarian publikasi EDULIB](/search?type=works) sebelum masuk daftar pustaka.",
        "Susun kerangka bab, jadwal, dan RAB per skema di [ruang kerja proposal Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=juknis-hibah-2027), lalu sesuaikan angka RAB begitu juknis memberi pagu.",
        "Begitu juknis terbit, cocokkan keranjang 2 dan isi keranjang 3. Kerja satu sore, bukan dua minggu.",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Apakah juknis hibah Risbang TA 2027 sudah terbit?" },
      { type: "p", text: "Sampai artikel ini ditulis, dokumen 2027 yang kami pegang adalah materi sosialisasi tanggal 18 Desember 2026. Juknis dan templat per skema perlu dicek langsung di risbang.kemdiktisaintek.go.id." },
      { type: "h3", text: "Kapan penerimaan proposal penelitian dan PkM reguler 2027?" },
      { type: "p", text: "Menurut materi sosialisasi, PkM reguler November sampai Desember 2026 dan penelitian reguler Desember 2026 sampai Januari 2027. Tanggal pastinya mengikuti pengumuman resmi." },
      { type: "h3", text: "Apakah skor SINTA masih menjadi syarat pengusul?" },
      { type: "p", text: "Tidak sebagai syarat eligibilitas. Materi sosialisasi halaman 18 menyebut skor tidak menjadi acuan eligibilitas, dan syarat disesuaikan per program dan skema." },
      { type: "h3", text: "Bolehkah dana hibah 2027 dipakai membeli alat?" },
      { type: "p", text: "Menurut halaman 23, pembelian alat sudah bisa dilakukan pada skema yang dananya bersumber dari LPDP. Untuk skema lain, tunggu juknisnya." },
      { type: "h3", text: "Amankah menulis dengan batas kata templat 2026?" },
      { type: "p", text: "Aman sebagai pegangan sementara. Begitu templat 2027 terbit, cocokkan lagi batas kata, format kata kunci, dan format sitasinya." },
      { type: "closing", text: "Juknis boleh datang terlambat. Proposal Anda jangan. Kalau templat 2027 terbit besok pagi, berapa bagian draf Anda yang tinggal dirapikan, dan berapa yang masih kosong?" },
    ],
  },
  {
    slug: "proposal-hibah-2026-banyak-gugur-salah-pilih-kolam",
    title: "Kenapa 84 dari 100 Proposal Penelitian 2026 Gugur? Banyak Dosen Antre di Kolam yang Salah",
    description:
      "Dari 83.284 proposal penelitian 2026, yang didanai 13.028. Di skema hilirisasi, peluangnya lebih dari dua kali lipat. Ini bedah angka pengumuman 2026 dan artinya untuk strategi hibah 2027.",
    publishedAt: "2026-12-31",
    author: "Didi Subandi",
    tags: ["Hibah 2026", "Risbang 2027", "Proposal hibah", "Hilirisasi", "PkM"],
    promo: "hibah",
    source:
      "Pengumuman penerima pendanaan Kemdiktisaintek 2026 seperti diberitakan ANTARA, 10 April 2026; Materi Sosialisasi Program Risbang TA 2027 (Ditjen Riset dan Pengembangan, Kemdiktisaintek, 18 Desember 2026), halaman 18; persentase kelolosan dihitung EDULIB dari angka pengumuman.",
    body: [
      { type: "p", text: "Dekat kampus selalu ada dua gerobak bakso. Satu antreannya mengular, satu lagi sepi. Orang ikut antre di yang ramai karena dikira paling enak. Padahal yang sepi porsinya lebih besar. Hanya saja, untuk beli di sana, Anda harus bawa mangkuk sendiri." },
      { type: "p", text: "Hibah riset 2026 persis begitu. Dari 83.284 proposal penelitian, hanya 13.028 yang didanai, sekitar 16 dari 100. Di Hilirisasi Riset Prioritas, peluangnya 37 dari 100. Banyak proposal gugur bukan karena idenya jelek, tapi karena antre di kolam yang paling ramai." },
      { type: "h2", text: "Coba lihat angkanya" },
      { type: "p", text: "Menurut [pengumuman Kemdiktisaintek yang diberitakan ANTARA pada 10 April 2026](https://www.antaranews.com/berita/5520811/sebanyak-18215-riset-kampus-raih-pendanaan-total-rp17-triliun), dana 2026 mencapai Rp1,7 triliun untuk 18.215 kegiatan. Persentase di bawah ini hitungan kami dari angka pengumuman itu." },
      { type: "ul", items: [
        "Penelitian: 13.028 dari 83.284 usulan, sekitar 15,6%.",
        "Pengabdian kepada Masyarakat: 3.328 dari 15.728 usulan, sekitar 21,2%.",
        "RIKUB: 102 dari 565 usulan, sekitar 18,1%.",
        "Pengujian Model dan Prototipe: 354 dari 985 usulan, sekitar 35,9%.",
        "Hilirisasi Riset Prioritas: 925 dari 2.488 usulan, sekitar 37,2%.",
      ] },
      { type: "p", text: "Ringkasan visual lengkapnya, termasuk bobot penilaian dan aturan anggaran, sudah ada di infografis [pola proposal hibah yang lolos 2026 di Ruang Baca Cumlaude](https://cumlaude.cc/ruang-baca/pola-proposal-hibah-lolos-2026?utm_source=edulib&utm_medium=article&utm_campaign=kolam-hibah-2026). Di sini kita bahas satu hal saja: kenapa angkanya timpang, dan apa artinya untuk 2027." },
      { type: "h2", text: "Kolam ramai, kolam sepi" },
      { type: "h3", text: "Penelitian reguler: pintu paling lebar, antrean paling panjang" },
      { type: "p", text: "Delapan dari sepuluh usulan 2026 masuk ke program penelitian. Wajar. Syarat masuknya paling ringan: ide, tim, dan proposal. Tapi pintu yang mudah dimasuki semua orang berarti saingannya juga semua orang. Ringan masuknya, berat lolosnya." },
      { type: "h3", text: "Hilirisasi: sepi karena tiketnya mahal" },
      { type: "p", text: "Peluang 37% itu bukan hadiah. Skema hilirisasi menuntut hasil riset yang sudah berjalan, purwarupa, dan mitra yang mau menyerap hasilnya. Hanya 2.488 usulan yang masuk karena sedikit dosen yang punya bekal itu. Ini sisi lainnya: kalau Anda belum punya purwarupa dan mitra, memaksa masuk ke sana justru membuang satu kesempatan. Bekal itu dibuktikan lewat [jejak penelitian terdahulu untuk klaim TKT](/blog/tkt-risbang-2027-buktikan-dengan-penelitian-terdahulu)." },
      { type: "h3", text: "PkM: kolam yang dikira dangkal" },
      { type: "p", text: "15.728 usulan PkM berebut 3.328 kursi. Rekap kampus yang beredar menyebut tahun 2025 peluangnya jauh lebih besar, dengan 9.832 usulan dan 5.672 penerima. Angka 2025 ini belum kami cocokkan dengan pengumuman resmi. Kalau benar, tafsiran kami sederhana: banyak yang pindah ke PkM karena dikira lebih mudah, sementara kuotanya justru turun." },
      { type: "h2", text: "Uangnya mengalir ke empat sektor" },
      { type: "p", text: "Masih dari pengumuman yang sama: kesehatan 27%, ketahanan pangan 25%, hilirisasi dan industrialisasi 16%, digitalisasi termasuk AI dan semikonduktor 15%. Empat sektor itu menyerap 83% dana." },
      { type: "p", text: "Pelajarannya bukan \"semua harus jadi riset kesehatan\". Pelajarannya: bingkai masalah Anda secara jujur ke kebutuhan nasional. Dosen desain yang meneliti kemasan UMKM pangan sedang bicara ketahanan pangan, asal kaitannya nyata dan bukan tempelan. Daftar rumusan masalahnya ada di [14 bidang strategis Risbang 2027](/blog/risbang-2027-14-bidang-strategis-cari-penelitian-terdahulu)." },
      { type: "p", text: "Dan supaya adil: bidang kecil tetap hidup. Program Inovasi Seni Nusantara mendanai 244 judul pada 2026. Penerima juga tidak didominasi kampus besar: 60% berasal dari PTS." },
      { type: "h2", text: "Apa artinya untuk 2027" },
      { type: "p", text: "Materi Sosialisasi Program Risbang TA 2027 halaman 18 menyebut skor SINTA tidak lagi jadi acuan eligibilitas, dan syarat jabatan fungsional disesuaikan. Pintu makin lebar. Tafsiran kami, bukan prediksi resmi: makin banyak dosen yang boleh masuk, antrean penelitian reguler bisa makin panjang. Kuota 2027 belum diumumkan." },
      { type: "p", text: "Jadi strateginya bukan menulis lebih keras di kolam yang sama. Strateginya memilih kolam dengan sadar." },
      { type: "ol", items: [
        "Audit bekal Anda dulu. Cari publikasi Anda dan tim di [profil penulis EDULIB](/search?type=authors). Riset terdahulu yang tercatat adalah tiket masuk skema yang lebih tinggi.",
        "Punya purwarupa dan mitra? Lirik skema hilirisasi dan pengujian. Peluangnya lebih besar karena saingannya lebih sedikit.",
        "Belum punya? Tidak apa-apa tetap di penelitian reguler. Tapi menangkan dengan rumusan masalah yang tajam, bukan dengan kalimat yang lebih panjang.",
        "Baca halaman skema yang Anda pilih di [materi sosialisasi Risbang 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027), lalu pilah aturannya seperti di [juknis 2027 belum terbit: aturan mana yang bisa dipegang](/blog/juknis-hibah-2027-belum-terbit-aturan-yang-bisa-dipegang).",
        "Setelah kolamnya dipilih, susun kerangka proposal dan RAB sesuai skema itu di [ruang kerja proposal Cumlaude](https://cumlaude.cc/workspace/projects/new?solusi=hibah&utm_source=edulib&utm_medium=article&utm_campaign=kolam-hibah-2026).",
      ] },
      { type: "h2", text: "FAQ" },
      { type: "h3", text: "Berapa peluang lolos hibah penelitian 2026?" },
      { type: "p", text: "Sekitar 15,6%. Menurut pengumuman yang diberitakan ANTARA pada 10 April 2026, 13.028 dari 83.284 usulan penelitian didanai." },
      { type: "h3", text: "Skema apa yang peluang lolosnya paling besar pada 2026?" },
      { type: "p", text: "Hilirisasi Riset Prioritas sekitar 37,2% dan Pengujian Model dan Prototipe sekitar 35,9%. Syaratnya lebih berat: perlu hasil riset terdahulu, purwarupa, dan mitra." },
      { type: "h3", text: "Apakah dosen PTS punya peluang?" },
      { type: "p", text: "Ya. Menurut pengumuman yang sama, 60% penerima pendanaan 2026 berasal dari PTS dan 40% dari PTN." },
      { type: "h3", text: "Apakah angka 2026 berlaku untuk 2027?" },
      { type: "p", text: "Tidak. Angka di artikel ini hasil seleksi 2026. Kuota dan pagu 2027 belum diumumkan, jadi pakai angka ini untuk membaca pola, bukan untuk menebak kursi." },
      { type: "h3", text: "Di mana saya bisa membaca aturan Risbang 2027?" },
      { type: "p", text: "Unduh gratis, tanpa daftar, di [halaman unduhan materi Sosialisasi Risbang TA 2027](/blog/unduh-materi-sosialisasi-program-risbang-ta-2027)." },
      { type: "closing", text: "Sebelum menulis satu kata pun, jawab dulu ini: Anda antre di gerobak yang ramai karena memang cocok, atau hanya karena semua orang antre di sana?" },
    ],
  },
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
