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
| [CHANGELOG](CHANGELOG.md) | Riwayat perubahan |

## Fitur utama

| Use case | Fitur | Status prototipe |
|---|---|---|
| UC-01 | Memilih Rute Terang lewat One Tap Quick Menu, selesai otomatis saat tiba | 🟡 |
| UC-02 | Peringatan dini area Titik Buta (radius 25–30 m) | ✅ |
| UC-03 | Mencari dan menuju Titik Singgah Aman | ✅ |
| UC-04 | Mengirim Silent Panic Signal (tahan SOS 2 detik) | 🟡 |
| UC-05 | Membagikan lokasi terkini ke banyak kontak | 🟡 |
| UC-06 | Mengelola akun (daftar, masuk, keluar) | ❌ |
| UC-07 | Mengelola Kontak Darurat (maks. 5) | ❌ |
| UC-08 | Melaporkan kondisi jalur (lampu mati, jalan putus, demo, bencana) | ❌ |
| UC-09 | Mengonfirmasi laporan kondisi | ❌ |
| UC-10 | Membatalkan sinyal darurat / "Saya Sudah Aman" | ❌ |
| UC-11 | Menghapus laporan kedaluwarsa (6 jam) | ❌ |

Keterangan: ✅ sudah berjalan · 🟡 sebagian (versi SRS v1.0 sudah, tambahan v2.0 belum) · ❌ belum diimplementasikan.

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
│   ├── elisitasi/    bukti elisitasi M2
│   └── umpan-balik/  masukan dosen
└── src/              kode prototipe aplikasi
```

## Cara menjalankan

Lihat [src/README.md](src/README.md).
