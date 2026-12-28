# Changelog

## Aplikasi v2 dibangun ulang — 2026-12-28
- Aplikasi v2 sekarang memakai peta asli OpenStreetMap (Leaflet), rute jalan kaki nyata dari OSRM dengan pemilihan rute teraman, GPS asli dengan mode simulasi, pencarian tujuan, hitung ulang rute, dan tampilan seperti aplikasi peta.
- Rute diwarnai hijau (terang) dan merah putus-putus (redup); tombol SOS di bawah tengah.
- Perbandingan hasil diperbarui: v2 memenuhi 31 dari 33 FR, 2 sebagian karena koordinat lokasi masih perkiraan.

## Aplikasi v2 dan M5 — 2026-12-28
- Aplikasi v2 dari SRS v2.0 di folder `app-v2/`: akun, Kontak Darurat, berbagi ke banyak kontak, jeda dan pembatalan SOS, Status Aman, Laporan Kondisi Jalur, tiba otomatis, label Posisi Anda. 12 tes otomatis.
- Dokumen perbandingan hasil v1 vs v2 dan pernyataan penggunaan AI di `docs/m5/`.

## Prototipe dan video demo M4 — 2026-12-26
- Kode prototipe Rute Aman (FR-01 s.d. FR-11 SRS v1.0) di folder `src/`.
- Video demo aplikasi: https://drive.google.com/file/d/1kgOGIHCkk8yxQRJIKdsvxrW9Q345SZQ4/view?usp=sharing

## [2.0] — 2026-12-20
Revisi SRS berdasarkan masukan dosen pada sesi umpan balik prototipe M4.

### Ditambahkan
- Akun Pengguna dan Kontak Darurat (UR-06, FR-12–FR-19, UC-06, UC-07).
- Berbagi lokasi dan SOS ke banyak kontak sekaligus (UR-07).
- Jeda pembatalan SOS 5 detik dan tombol "Saya Sudah Aman" (UR-08, FR-21–FR-23, UC-10).
- Laporan Kondisi Jalur oleh pengguna: lampu mati, jalan putus, demo/kerumunan, bencana (UR-09, FR-24–FR-31, UC-08, UC-09, UC-11).
- Navigasi berakhir otomatis dalam radius 20 m dari tujuan (UR-10, FR-32).
- Label "Posisi Anda" pada peta (FR-33).
- NFR-06–NFR-10; aktor Kontak Darurat, Layanan Pengiriman Pesan, dan Waktu.

### Diubah
- FR-10: Silent Panic Signal dikirim ke seluruh Kontak Darurat setelah jeda pembatalan.
- FR-11: berbagi lokasi ke beberapa kontak; penghapusan data dipindah ke FR-20.
- NFR-03 dan glosarium "Sesi Navigasi Aktif" mencakup akhir sesi otomatis.
- Diagram use case diperbarui (11 use case).

### Diperbaiki
- Skenario normal UC-01: langkah sistem menampilkan rute dan kondisi akhir yang salah salin dari UC-02.

## [1.0] — 2026-11-27
- Versi pertama SRS Rute Aman untuk M3 berdasarkan hasil elisitasi M2.
