# Rute Aman

Aplikasi web navigasi pejalan kaki berbasis keselamatan untuk mahasiswi di sekitar kampus Universitas Pertamina. Rute Aman menampilkan jalur yang terang dan ramai, memberi peringatan saat mendekati titik buta, menunjukkan titik singgah aman 24 jam, dan menyediakan tombol darurat diam-diam (SOS).

Proyek mata kuliah **Rekayasa Perangkat Lunak (RPL 52338)** — Kelompok 3, Universitas Pertamina.

## Video demo (M4)

▶️ **[Tonton video demo Rute Aman](https://drive.google.com/file/d/1kgOGIHCkk8yxQRJIKdsvxrW9Q345SZQ4/view?usp=sharing)** — demo aplikasi hasil generate AI dari SRS v1.0 (FR-01 s.d. FR-11), 68 detik.

## Anggota

| Nama | NIM | Peran |
|---|---|---|
| Siti Sundusyah Royhany Ridwan | 105225015 | Requirements Lead |
| Ayra Amara Putri Samma | 105225020 | Analis dan Penulis SRS |
| Chaisey Ahmat Sutra | 105225029 | Validator dan AI Engineer |

## Dokumen

| Dokumen | Keterangan |
|---|---|
| [Video demo M4](https://drive.google.com/file/d/1kgOGIHCkk8yxQRJIKdsvxrW9Q345SZQ4/view?usp=sharing) | Video demo prototipe sesuai SRS v1.0 |
| [SRS v2.0 (PDF)](docs/srs/SRS_Rute_Aman_v2.0.pdf) | Versi terbaru, hasil revisi masukan dosen 20 Desember 2026 |
| [SRS v1.0 (PDF)](docs/srs/SRS_Rute_Aman_v1.0.pdf) | Versi pertama untuk M3 (27 November 2026) |
| [Diagram use case v2.0](docs/diagram/use-case-v2.0.png) | 11 use case, 6 aktor |
| [Wireframe](docs/wireframe/) | Wireframe layar utama (versi 1.0) |
| [Masukan dosen](docs/umpan-balik/masukan-dosen-2026-12-20.md) | Ringkasan dan pemetaan revisi ke SRS |
| [Bukti elisitasi](docs/elisitasi/) | Kuesioner, wawancara, observasi (M2) |
| [Perbandingan hasil v1 vs v2](docs/m5/perbandingan-hasil.md) | Status tiap FR/NFR dengan bukti uji (M5) |
| [Pernyataan penggunaan AI](docs/m5/penggunaan-ai.md) | Bagian yang dibuat dengan AI dan cara pemeriksaannya |
| [CHANGELOG](CHANGELOG.md) | Riwayat perubahan |

## Aplikasi

| Versi | Dibuat dari | Folder | Cara menjalankan |
|---|---|---|---|
| Aplikasi v1 | SRS v1.0 | [`src/`](src/) | `cd src && npm start` |
| Aplikasi v2 | SRS v2.0 | [`app-v2/`](app-v2/) | `cd app-v2 && npm start`, lalu buka http://127.0.0.1:3000 |

Perbandingan keduanya terhadap SRS: [docs/m5/perbandingan-hasil.md](docs/m5/perbandingan-hasil.md).

## Fitur prototipe (SRS v1.0)

Prototipe yang didemokan pada M4 mengimplementasikan seluruh kebutuhan fungsional SRS v1.0.

| Use case | Fitur | Kebutuhan | Status |
|---|---|---|---|
| UC-01 | Memilih Rute Terang menuju tujuan lewat One Tap Quick Menu | FR-01–FR-04 | ✅ |
| UC-02 | Menerima peringatan dini area Titik Buta | FR-05, FR-06 | ✅ |
| UC-03 | Mencari dan menuju Titik Singgah Aman | FR-07, FR-08 | ✅ |
| UC-04 | Mengirim sinyal darurat diam-diam (tahan SOS 2 detik) | FR-09, FR-10 | ✅ |
| UC-05 | Membagikan lokasi terkini selama perjalanan | FR-11 | ✅ |

Catatan: prototipe memakai peta skematik dan data simulasi (lihat [src/README.md](src/README.md)).

## Fitur aplikasi v2 (SRS v2.0)

Aplikasi v2 dibangun ulang sebagai aplikasi peta sungguhan: **peta asli OpenStreetMap**, **rute jalan kaki nyata** yang dipilih berdasarkan keamanan, dan **GPS asli** (dengan mode simulasi untuk demo). Semua fitur revisi ada di [`app-v2/`](app-v2/) (14 tes otomatis lolos):

- Akun dan Kontak Darurat, maksimal 5 (UC-06, UC-07)
- Berbagi lokasi dan SOS ke banyak teman sekaligus (UC-04, UC-05)
- Laporan kondisi jalur oleh pengguna: lampu mati, jalan putus, demo, bencana (UC-08, UC-09, UC-11)
- Pembatalan SOS dalam 5 detik dan pesan "Saya Sudah Aman" (UC-10)
- Navigasi selesai otomatis saat tiba, label "Posisi Anda" (UC-01)

Status rinci per FR/NFR, termasuk yang masih sebagian: [perbandingan hasil](docs/m5/perbandingan-hasil.md).

## Status

Aplikasi masih dalam tahap prototipe. Kami memprioritaskan implementasi fitur utama berdasarkan kebutuhan yang telah disusun dalam SRS. Namun, masih terdapat keterbatasan dalam pengembangan dan pengujian pada perangkat mobile, sehingga aplikasi belum dapat digunakan secara optimal melalui HP (terkait NFR-05).

## Struktur repositori

```
rute-aman/
├── README.md
├── CHANGELOG.md
├── docs/
│   ├── srs/          SRS v1.0 dan v2.0
│   ├── diagram/      diagram use case
│   ├── wireframe/    sketsa layar
│   ├── elisitasi/    bukti elisitasi M1 dan M2
│   ├── m5/           perbandingan hasil, penggunaan AI
│   └── umpan-balik/  masukan dosen
├── src/              aplikasi v1 (SRS v1.0)
└── app-v2/           aplikasi v2 (SRS v2.0)
```

## Cara menjalankan

Lihat [src/README.md](src/README.md) untuk v1 dan [app-v2/README.md](app-v2/README.md) untuk v2.
