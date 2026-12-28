# Perbandingan hasil aplikasi v1 dan v2 terhadap SRS

Tugas M5 · Rute Aman · Kelompok 3 · 28 Desember 2026

| | Aplikasi v1 | Aplikasi v2 |
|---|---|---|
| Dibuat dari | [SRS v1.0](../srs/SRS_Rute_Aman_v1.0.pdf) (FR-01–FR-11, NFR-01–NFR-05) | [SRS v2.0](../srs/SRS_Rute_Aman_v2.0.pdf) (FR-01–FR-33, NFR-01–NFR-10) |
| Lokasi kode | [`src/`](../../src/) | [`app-v2/`](../../app-v2/) |
| Tes otomatis | 4 tes, semua lolos | 14 tes, semua lolos |
| Peta | Jaringan jalan skematik | Peta asli OpenStreetMap + rute jalan kaki nyata (OSRM) |
| Uji browser | Uji tampilan 360 px dan 430 px | Uji alur lengkap di browser (akun → kontak → rute → berbagi → SOS → laporan → simulasi perjalanan → tiba), tampilan HP 390 px |

**Status:** ✅ sesuai · 🟡 sebagian · ❌ tidak sesuai · ⚪ belum diuji. Status ditulis apa adanya; "sebagian" berarti ada bagian AC yang belum terpenuhi, dan alasannya dicatat.

**Cara uji:** tes otomatis `npm test` di tiap folder, uji alur di browser Chromium (Playwright), dan pengukuran lebar layar ponsel. Pada uji alur v2, respons layanan rute diganti respons tiruan berformat sama agar hasilnya bisa diulang; rute OpenStreetMap asli perlu dicoba tim di laptop yang terhubung internet. Belum ada uji di lapangan.

## 1. Kebutuhan fungsional yang ada di kedua versi (FR-01–FR-11)

| ID | Kebutuhan | v1 | v2 | Catatan dan bukti |
|---|---|---|---|---|
| FR-01 | Peta dengan Rute Terang hijau dan Jalur Redup merah putus-putus | 🟡 | ✅ | v1: warna sesuai AC-01.1 tetapi peta berupa jaringan skematik. v2: peta asli OpenStreetMap di sekitar kampus; rute diwarnai hijau (terang) dan merah putus-putus (redup). |
| FR-02 | One Tap Quick Menu (Halte, Kosan, SPBU) | ✅ | ✅ | Tiga tombol tampil di atas peta, tanpa kolom alamat. |
| FR-03 | Rute memprioritaskan Rute Terang + petunjuk teks | ✅ | ✅ | v1: Dijkstra di peta skematik, petunjuk "simpul B". v2: rute jalan kaki nyata dari layanan OSRM OpenStreetMap, beberapa alternatif dinilai dan dipilih yang paling aman (bobot redup ×5); petunjuk belokan berbahasa Indonesia dengan nama jalan. Tes penilaian rute lolos. |
| FR-04 | Navigasi ditahan bila GPS nonaktif | 🟡 | ✅ | v1: tombol "Uji izin GPS" memberi pesan, tetapi navigasi tetap jalan memakai posisi simulasi. v2: tanpa izin GPS navigasi ditahan dan muncul "Aktifkan akses GPS perangkat…"; mode simulasi hanya aktif bila dipilih pengguna. |
| FR-05 | Peringatan Titik Buta radius 25–30 m | ✅ | 🟡 | Peringatan muncul ≤ 30 m dan memicu getaran bila perangkat mendukung (tes ambang 30 m lolos, juga diuji saat simulasi perjalanan). Di v2, koordinat dua titik buta masih perkiraan dan perlu dicek tim di lapangan. |
| FR-06 | Alihkan ke Jalur Utama | ✅ | ✅ | Rute dihitung ulang hanya lewat ruas terang. |
| FR-07 | Penanda tiga Titik Singgah Aman | ✅ | 🟡 | Tiga Titik Singgah Aman tampil sebagai penanda dan daftar. Di v2 koordinatnya masih perkiraan (kecuali kampus) dan perlu dicek tim. |
| FR-08 | Detail dan rute ke Titik Singgah Aman | 🟡 | ✅ | v1: jam operasional "Belum diverifikasi". v2: detail, jarak, jam "24 jam" untuk Pos Satpam dan SPBU (sesuai SRS), dan rute ke lokasi. Koordinat titik singgah masih perkiraan dan perlu dicek tim. |
| FR-09 | Tombol SOS di bawah layar, terjangkau satu ibu jari | 🟡 | ✅ | v1: tombol SOS di kanan bawah (AC-09.1 meminta bawah tengah). v2: tombol bulat merah di bawah tengah layar. |
| FR-10 | Silent Panic Signal tanpa alarm | 🟡 | ✅ | v1 hanya mengirim ke dashboard pos keamanan simulasi, belum ke kontak darurat (v1 belum punya data kontak). v2 mengirim ke seluruh Kontak Darurat + Pos Keamanan setelah jeda 5 detik (tes AC-10.1 lolos). Pengiriman tetap simulasi. |
| FR-11 | Bagikan lokasi lewat tautan | ✅ | ✅ | v1: satu tautan untuk disalin (sesuai SRS v1.0). v2: tautan sama dikirim ke beberapa kontak terpilih, minimal 1 (tes AC-11.1, AC-11.2 lolos). |

## 2. Kebutuhan fungsional baru di SRS v2.0 (hanya v2)

| ID | Kebutuhan | v2 | Catatan dan bukti |
|---|---|---|---|
| FR-12 | Daftar akun | ✅ | Tes AC-12.1 dan AC-12.2 (email ganda ditolak) lolos. |
| FR-13 | Masuk | ✅ | Tes AC-13.1 lolos. |
| FR-14 | Tolak kata sandi salah | ✅ | Pesan "Email atau kata sandi salah" (tes AC-14.1). |
| FR-15 | Keluar ke Mode Tamu | ✅ | Tes AC-15.1 lolos. |
| FR-16 | Mode Tamu harus masuk untuk SOS, Bagikan, Laporkan | ✅ | Tes AC-16.1 lolos; di browser muncul "Masuk dulu untuk memakai fitur ini". |
| FR-17 | Tambah Kontak Darurat | ✅ | Tes AC-17.1 lolos. |
| FR-18 | Maksimal 5 kontak | ✅ | Kontak keenam ditolak (tes AC-18.1). |
| FR-19 | Hapus kontak | ✅ | Dengan konfirmasi "Ya, hapus" (tes AC-19.1). |
| FR-20 | Tautan dicabut dan koordinat dihapus saat sesi berakhir | ✅ | Tes AC-20.1: tautan mengembalikan 404 setelah dihentikan. |
| FR-21 | Jeda Pembatalan SOS 5 detik | ✅ | Diuji di browser: hitung mundur 5…1 dengan tombol Batalkan, tanpa suara. |
| FR-22 | Batalkan selama jeda | ✅ | Diuji di browser: "SOS dibatalkan. Tidak ada sinyal yang dikirim." |
| FR-23 | Saya Sudah Aman | ✅ | Status Aman ke semua penerima (tes AC-23.1). |
| FR-24 | Kirim Laporan Kondisi Jalur | ✅ | Empat jenis laporan; lokasi dari Posisi Anda atau titik di peta. |
| FR-25 | Penanda laporan di peta semua pengguna | ✅ | Peta mengambil laporan dari server tiap 3 detik. |
| FR-26 | 2 laporan Lampu Mati dari akun berbeda → Jalur Redup | ✅ | Tes AC-26.1 dan AC-26.2 lolos (1 laporan belum mengubah ruas). |
| FR-27 | Ruas Jalan Putus/Demo/Bencana dihindari rute | ✅ | Tes AC-27.1 lolos; di browser rute memutar dan muncul "Menghindari 1 ruas…". |
| FR-28 | "Masih Ada" memperpanjang 6 jam | ✅ | Tes AC-28.1 lolos (waktu dimajukan lewat kontrol studio). |
| FR-29 | 2 "Sudah Normal" menghapus laporan | ✅ | Tes AC-29.1 lolos. |
| FR-30 | Laporan kedaluwarsa setelah 6 jam | ✅ | Tes AC-30.1 lolos. Diuji dengan memajukan jam server, bukan menunggu 6 jam. |
| FR-31 | Tolak laporan ganda dari akun yang sama | ✅ | Tes AC-31.1 lolos. |
| FR-32 | Navigasi selesai otomatis dalam radius 20 m | ✅ | Diuji di browser: muncul "Anda telah tiba" dan tautan berbagi dicabut. |
| FR-33 | Label "Posisi Anda" berbeda dari penanda laporan | ✅ | Titik biru berlabel "Posisi Anda"; laporan berupa ikon dalam lingkaran gelap. |

## 3. Kebutuhan non-fungsional

| ID | Kebutuhan | v1 | v2 | Catatan dan bukti |
|---|---|---|---|---|
| NFR-01 | Peta tampil ≤ 3 detik di 4G | ⚪ | ⚪ | Di localhost halaman tampil sekitar 0,1 detik; v2 juga memuat ubin peta dari internet. Belum diukur di jaringan 4G. |
| NFR-02 | Pengguna baru memilih tujuan ≤ 15 detik | ⚪ | ⚪ | Belum diuji dengan mahasiswi sungguhan. |
| NFR-03 | Koordinat dihapus ≤ 5 detik setelah sesi berakhir | ✅ | ✅ | Data sesi langsung dihapus dari memori saat dihentikan (tes pencabutan tautan). |
| NFR-04 | SOS < 2 detik tidak mengirim | ✅ | ✅ | Diuji di browser: ketukan singkat hanya menampilkan petunjuk. |
| NFR-05 | Tidak terpotong di layar 360–430 px | ✅ | ✅ | v1 diukur di 360 dan 430 px: tidak ada scroll horizontal. v2: tampilan HP berupa panel bawah seperti aplikasi peta, tidak ada scroll horizontal di 390 px. Belum diuji di HP fisik. |
| NFR-06 | Kata sandi ≥ 8 karakter dan tidak disimpan teks asli | — | ✅ | Tes AC-N06.1 lolos; kata sandi disimpan sebagai hash scrypt dengan salt. |
| NFR-07 | Laporan tampil di pengguna lain ≤ 30 detik | — | 🟡 | Peta memperbarui laporan dari server tiap 4 detik, tetapi belum diukur antar-perangkat di 4G. |
| NFR-08 | Identitas pelapor tidak ditampilkan | — | ✅ | Tes memastikan respons laporan tidak memuat email pelapor. |
| NFR-09 | SOS terkirim ≤ 10 detik setelah jeda | — | 🟡 | Server mencatat pesan seketika, tetapi pengiriman SMS/WA nyata belum ada (hanya simulasi). |
| NFR-10 | Laporan selesai ≤ 3 ketukan | — | ✅ | Laporkan → pilih jenis → Kirim Laporan (memakai Posisi Anda). |

## 4. Ringkasan

| | v1 terhadap SRS v1.0 | v2 terhadap SRS v2.0 |
|---|---|---|
| Kebutuhan fungsional | 11 FR: 6 ✅, 5 🟡 | 33 FR: 31 ✅, 2 🟡 |
| Kebutuhan non-fungsional | 5 NFR: 3 ✅, 2 ⚪ | 10 NFR: 6 ✅, 2 🟡, 2 ⚪ |

**Temuan utama**
1. Semua masukan dosen (akun, banyak teman, batal SOS, laporan pengguna, selesai otomatis, label posisi) sudah berjalan di v2 dan lolos tes.
2. v2 memperbaiki kekurangan v1: peta asli (FR-01), rute jalan kaki nyata dengan pemilihan rute teraman (FR-03), GPS wajib atau mode simulasi yang dipilih sendiri (FR-04), jam Titik Singgah (FR-08), dan posisi tombol SOS (FR-09).
3. Masih sebagian di v2: FR-05 (titik buta) dan FR-07 (titik singgah) karena koordinatnya masih perkiraan.
4. Belum diuji: kecepatan di 4G (NFR-01, NFR-07), uji pengguna baru (NFR-02), HP fisik, dan uji di lapangan. Pengiriman pesan ke kontak masih simulasi (NFR-09). Koordinat halte, SPBU, kosan, titik buta, dan titik redup perlu dicek ulang tim.
