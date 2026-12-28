# Rute Aman — Aplikasi v2 (dari SRS v2.0)

Prototipe hasil generate AI dari [SRS Rute Aman v2.0](../docs/srs/SRS_Rute_Aman_v2.0.pdf). Aplikasi v1 (dari SRS v1.0) tetap ada di folder [`src/`](../src/) untuk perbandingan.

**Khusus demonstrasi akademik. Tidak untuk navigasi atau keadaan darurat nyata.** Peta berupa jaringan jalan skematik, semua data disimpan di memori server, dan pesan ke kontak hanya disimulasikan.

## Menjalankan
1. Pastikan Node.js 18 atau lebih baru terpasang (`node -v`).
2. Buka terminal di folder `app-v2`, lalu jalankan `npm start`.
3. Buka **http://localhost:3000**. Dashboard petugas dan pesan keluar ada di **http://localhost:3000/security.html**.
4. Jalankan tes otomatis dengan `npm test` (12 tes).

Tidak perlu `npm install`, API key, atau basis data.

## Yang baru dibanding aplikasi v1

| Kebutuhan SRS v2.0 | Implementasi |
|---|---|
| FR-12–FR-16 Akun | Daftar, masuk, keluar. Kata sandi minimal 8 karakter dan disimpan sebagai hash scrypt. Tanpa masuk (Mode Tamu), peta tetap bisa dipakai, tetapi SOS, Bagikan Lokasi, dan Laporkan meminta masuk. |
| FR-17–FR-19 Kontak Darurat | Tambah, hapus, maksimal 5 kontak. |
| FR-10, FR-21–FR-23 SOS | Tahan 2 detik → hitung mundur 5 detik dengan tombol **Batalkan** → sinyal ke semua Kontak Darurat dan Pos Keamanan → tombol **Saya Sudah Aman**. |
| FR-11, FR-20 Berbagi lokasi | Pilih satu atau lebih kontak, tautan yang sama dikirim ke semuanya; dicabut saat perjalanan selesai. |
| FR-24–FR-31 Laporan Kondisi Jalur | Lampu Mati, Jalan Putus, Demo/Kerumunan, Bencana. 2 laporan Lampu Mati dari akun berbeda mengubah ruas jadi Jalur Redup; Jalan Putus/Demo/Bencana dihindari rute; Masih Ada / Sudah Normal; kedaluwarsa 6 jam; laporan ganda dari akun yang sama ditolak; identitas pelapor tidak ditampilkan. |
| FR-32 Tiba otomatis | Sesi berakhir saat Posisi Anda masuk radius 20 m dari tujuan. |
| FR-33 Label posisi | Penanda biru berlabel **Posisi Anda**. |

## Alur demo singkat
1. **Masuk / Daftar** → buat akun → tambahkan 2–3 Kontak Darurat.
2. Pilih **Ke Halte** → **Mulai navigasi** → centang kontak → **Bagikan Lokasi** → buka tautan penerima.
3. Tahan **SOS** 2 detik → tekan **Batalkan** (tidak ada sinyal). Ulangi dan biarkan hitung mundur habis → buka dashboard → tekan **Saya Sudah Aman**.
4. **Laporkan kondisi jalur** → pilih **Jalan Putus** → **Pilih titik di peta** → ketuk ruas Pos Satpam–Halte → **Kirim Laporan**. Rute memutar.
5. Untuk syarat 2 akun: buka jendela privat, buat akun kedua, kirim **Lampu Mati** di ruas yang sama → garis berubah merah putus-putus.
6. **Majukan waktu 6 jam** (kontrol studio) → laporan kedaluwarsa hilang.
7. **Maju satu langkah** sampai tujuan → muncul **Anda telah tiba**.

## Struktur
```
app-v2/
├── server.js          API: akun, kontak, SOS, berbagi lokasi, laporan (data di memori)
├── public/
│   ├── graph.js       jaringan jalan + rute Dijkstra (bobot redup ×5, ruas diblokir)
│   ├── app.js         halaman utama
│   ├── viewer.js      halaman penerima tautan + dashboard petugas
│   └── *.html, styles.css
└── tests/v2.test.js   tes otomatis per acceptance criteria
```

## Keterbatasan
- Peta skematik, bukan peta geografis kampus. Posisi digerakkan lewat kontrol studio, bukan GPS.
- FR-04 (menahan navigasi saat GPS mati) belum diterapkan pada navigasi, karena navigasi memakai posisi simulasi.
- Pesan SOS, Status Aman, dan tautan lokasi tidak benar-benar dikirim (tidak ada SMS/WA); isinya terlihat di dashboard.
- Akun dan laporan hilang saat server dimatikan. Kontrol "Majukan waktu" hanya untuk pengujian.
