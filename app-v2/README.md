# Rute Aman — Aplikasi v2 (dari SRS v2.0)

Aplikasi web peta untuk pulang aman dari kampus, dibuat dari [SRS Rute Aman v2.0](../docs/srs/SRS_Rute_Aman_v2.0.pdf). Tampilannya seperti aplikasi peta biasa, tetapi rutenya dipilih berdasarkan **keamanan**, bukan hanya jarak. Aplikasi v1 (dari SRS v1.0, peta skematik) tetap ada di [`src/`](../src/) untuk perbandingan.

**Khusus demonstrasi akademik. Bukan pengganti layanan darurat.**

## Menjalankan
1. Pastikan Node.js 18+ terpasang (`node -v`) dan laptop terhubung internet (untuk peta dan rute).
2. Di folder `app-v2`, jalankan `npm start`.
3. Buka **http://127.0.0.1:3000** (pakai `127.0.0.1`, bukan `localhost`, agar tidak bentrok dengan aplikasi lain). Dashboard pos keamanan: **http://127.0.0.1:3000/security.html**.
4. Tes otomatis: `npm test` (14 tes).

Port lain: `PORT=4000 npm start`, lalu buka `http://127.0.0.1:4000`.

## Cara kerja
- **Peta asli** OpenStreetMap (ubin peta standar `tile.openstreetmap.org`, tanpa API key), digambar dengan Leaflet (disertakan di `public/vendor/`).
- **Rute jalan kaki nyata** dari layanan rute OpenStreetMap (OSRM, profil pejalan kaki, `routing.openstreetmap.de`). Aplikasi meminta beberapa alternatif rute, lalu menilai masing-masing:
  - meter yang melewati **jalur redup** (hasil elisitasi + laporan lampu mati dari 2 akun) dihitung 5× lebih "mahal" (FR-03),
  - melewati **titik buta** menambah penalti,
  - melewati laporan **jalan putus / demo / bencana** membuat rute dihindari (FR-27).
  Bila rute terbaik masih melewati zona rawan, aplikasi mencoba rute memutar lewat titik bantu di kiri/kanan zona.
- **Warna rute**: hijau = ruas terang, merah putus-putus = ruas redup (FR-01).
- **Posisi**: GPS asli perangkat. Tanpa izin GPS, navigasi ditahan dengan pesan "Aktifkan akses GPS…" (FR-04). Untuk demo di dalam ruangan tersedia **mode simulasi** dan tombol **Simulasikan perjalanan**.
- **Pencarian tujuan** lewat Nominatim (OpenStreetMap), ditambah lokasi Rute Aman.

## Fitur per kebutuhan SRS v2.0
| Kebutuhan | Di aplikasi |
|---|---|
| FR-01–FR-04 | Peta asli, One Tap Quick Menu (Ke Halte/Kosan/SPBU/Titik aman terdekat), rute teraman + petunjuk belokan berbahasa Indonesia, GPS wajib atau mode simulasi |
| FR-05, FR-06 | Peringatan + getaran saat ≤ 30 m dari titik buta, tombol **Alihkan rute** |
| FR-07, FR-08 | Penanda dan daftar Titik Singgah Aman terdekat dengan tombol **Rute** |
| FR-09, FR-10, FR-21–FR-23 | Tombol SOS bawah tengah; tahan 2 detik → hitung mundur 5 detik + **Batalkan** → sinyal ke semua Kontak Darurat dan Pos Keamanan → **Saya Sudah Aman** |
| FR-11, FR-20 | Bagikan lokasi ke kontak terpilih; tautan mati saat perjalanan selesai |
| FR-12–FR-19 | Akun (daftar/masuk/keluar), Kontak Darurat maks. 5 (menu bulatan akun kanan atas) |
| FR-24–FR-31 | Tombol ⚠ untuk melapor (posisi sekarang atau titik di peta), penanda laporan, **Masih ada / Sudah normal**, kedaluwarsa 6 jam, laporan ganda ditolak |
| FR-32 | Tiba otomatis dalam 20 m dari tujuan |
| FR-33 | Titik biru "Posisi Anda" (ungu saat simulasi) |
| Lainnya | Hitung ulang rute bila keluar > 40 m dari rute |

## Alur demo
1. Klik **Masuk** → **Buat akun** → tambahkan 2–3 Kontak Darurat.
2. Klik **Aktifkan** (GPS) atau **⚙ Mode demo → Pakai posisi simulasi di kampus**.
3. Klik **Ke Halte** → lihat pilihan rute (paling aman / tercepat) → **Mulai navigasi**.
4. Centang kontak → **Bagikan Lokasi** → buka halaman penerima.
5. Klik **▶ Simulasikan perjalanan**: posisi bergerak di sepanjang rute, peringatan titik buta muncul bila lewat, dan **Anda telah tiba** muncul di tujuan.
6. Tahan **SOS** 2 detik → **Batalkan**; ulangi tanpa membatalkan → buka dashboard → **Saya Sudah Aman**.
7. Tombol **⚠** → **Jalan Putus** → kirim → buka rute lagi: rute menghindari titik itu.

## Data lokasi
Semua lokasi ada di [`public/data/lokasi.js`](public/data/lokasi.js). **Koordinat selain kampus masih perkiraan.** Untuk mengoreksi: klik kanan (atau tekan lama di HP) pada titik yang benar di peta → **Salin koordinat** → tempel ke file tersebut.

## Keterbatasan
- Peta, rute, dan pencarian membutuhkan internet dan memakai layanan gratis OpenStreetMap (ada batas pemakaian wajar).
- Data penerangan berasal dari hasil elisitasi dan laporan pengguna, bukan sensor lampu.
- Pesan SOS, Status Aman, dan tautan lokasi hanya disimulasikan (tidak ada SMS/WA nyata); isinya terlihat di dashboard.
- Akun dan laporan disimpan di memori server dan hilang saat server dimatikan.
