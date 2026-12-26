# EDULIB — panduan kesinambungan kerja AI

Baca file ini dan README.md sebelum mengubah proyek. Ini pegangan bersama untuk sesi/assistant berikutnya, bukan jaminan memori permanen atau pengunci model platform. Instruksi pengguna terbaru dan bukti pada kode tetap menjadi acuan.

## Satu proyek dan satu sumber kebenaran

- Proyek ini adalah EDULIB: https://github.com/nubogalalakon73/edulib.
- Situs operasional yang telah diuji: https://edulib-eight.vercel.app. Domain kanonik/tujuan peluncuran: https://edulib.cc. Jangan mengaku DNS/domain sudah aktif sebelum diuji.
- Root workspace adalah aplikasi asli (`app/`, `components/`, `lib/`, `db/`), BUKAN starter terpisah. Jangan membuat aplikasi pengganti atau memvalidasi starter lain sebagai bukti EDULIB selesai.
- Sebelum bekerja, periksa `git status`, `git log -1`, README.md, dan file yang benar-benar dipakai halaman terkait. Jangan mengandalkan ringkasan percakapan bila bertentangan dengan kode/respons live.
- Jika memakai checkout sementara, jangan meninggalkan implementasi hanya di direktori sementara sementara workspace/preview menampilkan aplikasi berbeda.

## Keputusan yang sudah disepakati

- Website berjalan di Next.js App Router dan Vercel. Pertahankan desain serta fitur yang sudah ada kecuali diminta mengubahnya.
- Satu database persisten: PostgreSQL/Supabase. Akses database melalui Drizzle dan client `@/db`. Jangan memperkenalkan D1 atau database kedua tanpa arahan pengguna.
- Bedakan pencarian API langsung, cache/snapshot metadata nyata, dan ingestion ke database. Jangan menyebut snapshot sebagai data yang sudah tersimpan di Supabase.
- Referensi dibatasi pada lima tahun publikasi termasuk tahun UTC berjalan, melalui `lib/reference-policy.ts`. Pada 2026: 2022–2026. Jangan memakai tahun deposit/fetch sebagai pengganti tahun publikasi atau menghapus arsip historis untuk menerapkan filter tampilan.
- Angka repositori memakai cakupan tahun dan sumber yang eksplisit. Bedakan hitungan lima tahun dari total historis; bedakan situs sumber dari profil OpenAlex.
- Jangan menebak software repositori, lokasi, endpoint OAI-PMH, lisensi, akreditasi Sinta, ketersediaan full text, atau status koneksi. Nilai yang belum diketahui tetap ditandai belum tersedia/belum diverifikasi.
- Nilai jumlah record, status database, dan hasil deployment bisa berubah. Verifikasi lewat kode, respons situs, dan `/api/data-status`; jangan mengulang angka lama sebagai fakta terbaru.

## Cara kerja dan komunikasi

- Gunakan Bahasa Indonesia yang ringkas, tenang, langsung, dan konsisten. Jangan menyalahkan pengguna atau berspekulasi tentang assistant lain.
- Tangani satu permintaan yang sedang dibahas. Jangan menambah fitur, mengganti platform/database, membuat proyek baru, atau berpindah tahap sendiri.
- Untuk perubahan, jelaskan singkat scope-nya sebelum mengedit. Utamakan patch terkecil yang menyelesaikan masalah nyata.
- Jangan mengulang panduan setup panjang jika masalahnya bisa diperiksa langsung. Bila akses memang tidak tersedia, sebutkan keterbatasannya dengan spesifik dan jangan berpura-pura sudah melakukan tindakan eksternal.
- Hormati perintah menunggu/tidak mengubah file dan penahanan Production. Jangan merge draft PR atau branch besar tanpa otorisasi yang sesuai.
- Push/deploy hanya bila diminta atau jelas termasuk alur kerja yang telah disepakati; jangan menyatakan perubahan lokal sudah live.
- Jika ditemukan kekeliruan sebelumnya, akui, koreksi, dan tunjukkan bukti yang relevan. Jangan menutupinya dengan penjelasan panjang atau pekerjaan lain.

## Definisi selesai

- Jalankan pengujian yang relevan, type generation, TypeScript, production build, serta pemeriksaan startup/health yang disediakan lingkungan.
- Perubahan tampilan harus dicek pada HTML/browser, bukan hanya status build. Uji desktop/mobile bila memengaruhi layout atau interaksi.
- Klaim deployment berhasil hanya setelah commit yang benar terpasang dan perilaku yang diminta terlihat pada URL publik.
- Laporan akhir singkat: apa yang berubah, apa yang diuji, dan apa yang masih belum terverifikasi. Pisahkan hasil lokal dari hasil Production.
- Jangan pernah mencetak atau meng-commit token, kunci, password, `.env`, atau secret. Gunakan environment server-side.

## Melanjutkan sesi

Mulai dari permintaan terakhir pengguna dan status kode saat ini. Jika konteks percakapan hilang, baca panduan ini serta README.md dan periksa Git sebelum bertindak. File ini membantu mempertahankan arah kerja; pengguna tetap menentukan tujuan dan urutan pengerjaan.

## Arah bisnis terbaru

- EDULIB adalah kanal discovery untuk menarik pengunjung ke https://cumlaude.cc/.
- Iklan Cumlaude tampil pada setiap halaman dan disisipkan dalam pencarian, tetap diberi label iklan/promosi dan tidak mengubah jumlah, urutan, maupun peringkat referensi organik.
- Tautan promosi memakai tautan tetap dari pemilik (26 Des 2026): semua banner ke `CUMLAUDE_BANNER_URL`, pop-up pojok ke `CUMLAUDE_POPUP_URL` di `lib/marketing.ts`. Jangan kirim kata kunci pencarian, judul makalah, PDF, atau identitas pengunjung ke Cumlaude lewat URL.
- Angka besar homepage adalah cakupan indeks OpenAlex yang terverifikasi dan diberi cakupan/tanggal, BUKAN angka database EDULIB yang dibesarkan. Publikasi tetap dibatasi lima tahun; angka direktori global harus diberi label global. API status katalog lokal tetap terpisah.
- Canonical, sitemap dan robots disiapkan untuk edulib.cc; aktivasi Vercel Domains/DNS adalah tindakan eksternal terpisah. Jangan memaksa redirect domain yang belum bisa diakses.

## Tipografi yang disepakati

- Judul dan subjudul menggunakan **Manrope Bold (700)**, self-hosted melalui `@fontsource-variable/manrope`; token Tailwind `font-heading`.
- Heading semantik h1–h6 dan judul kartu/referensi mengikuti token heading. Hindari Semibold/600 pada judul yang dimaksudkan Bold.
- Body copy, input/tombol, metadata, dan angka cakupan sumber tetap Inter kecuali pengguna meminta perubahan tersendiri. Jangan mengganti isi judul atau memperbesar seluruh layout hanya karena mengganti font.
- Logo/wordmark memakai berkas logo resmi (`public/brand/edulib-logo.svg`, varian latar gelap `edulib-logo-white.svg`) lewat `components/logo.tsx`, bukan teks. Favicon (`app/icon.svg`, `app/apple-icon.png`) memakai huruf "e" dari logo; thumbnail berbagi media sosial (1200×630) di `public/brand/edulib-share.png` lewat konstanta `DEFAULT_OG_IMAGE` di `lib/seo.ts`; saat gambarnya diganti, pakai nama file baru agar Facebook/LinkedIn tidak memakai cache lama.
