# Rute Aman v2 — Functional Prototype / Studio Demo

**Khusus demonstrasi akademik. Tidak untuk keselamatan, navigasi, atau keadaan darurat nyata.**

## Menjalankan di Visual Studio Code
1. Ekstrak ZIP dan buka folder `rute-aman-v2` melalui File > Open Folder di VS Code.
2. Pastikan Node.js 18 atau lebih baru sudah terpasang (`node -v`). Bila belum, instal dari https://nodejs.org/.
3. Buka Terminal > New Terminal pada VS Code, lalu jalankan `npm start` (atau tekan F5 dan pilih Rute Aman: Server Demo).
4. Buka **http://localhost:3000** melalui browser. Jangan gunakan Live Server, karena versi ini memakai backend Node.js.
5. Buka dashboard petugas melalui tautan di halaman utama. Server hanya mendengarkan localhost; semua pengujian antartab dilakukan di komputer yang sama.
6. Untuk berhenti tekan Ctrl+C pada terminal. Bila port 3000 telah dipakai, tutup proses tersebut atau ubah port melalui variabel lingkungan PORT.

Tidak memerlukan npm install, API key, basis data, atau koneksi internet setelah Node.js terpasang. Peta SVG skematik menggunakan jaringan jalan sintetis yang dibuat untuk demonstrasi (bukan peta geografis kampus).

## Demo presentasi (3–5 menit)
1. Tampilkan halaman utama: peta model, Rute Terang hijau, Jalur Redup merah putus-putus, Safe Havens kuning, posisi pengguna biru.
2. Pilih Ke Halte, Ke Kosan, dan Ke SPBU. Perlihatkan perubahan jalur, jarak, estimasi, dan persentase jalur terang. Jelaskan algoritma Dijkstra dengan penalti 5 kali pada segmen redup.
3. Klik Mulai navigasi, lalu Maju satu langkah. Posisi model bergerak dan petunjuk simpul diperbarui.
4. Klik Simulasi Titik Buta. Peringatan jarak 20 m muncul. Klik Alihkan ke Jalur Utama; algoritma membatasi pencarian ke segmen terang.
5. Klik Detail pada Safe Haven, lalu Arahkan ke titik ini (demo). Informasi lokasi yang belum diverifikasi diberi label.
6. Buka dashboard petugas dalam tab kedua. Kembali ke halaman utama, tekan SOS sebentar (tidak mengirim), kemudian tahan 2 detik. Setelah server menerima, dialog menampilkan ID sinyal. Dashboard memperbarui daftar dalam sekitar satu detik.
7. Klik Bagikan lokasi lalu Buka penerima. Kembali ke halaman utama dan klik Maju satu langkah atau klik lokasi model pada peta. Tab penerima memperbarui posisi. Klik Hentikan berbagi; penerima menampilkan sesi berakhir. Ulangi lalu klik Akhiri perjalanan untuk mencoba pencabutan otomatis.
8. Opsional: klik Uji izin GPS perangkat. Browser meminta izin; akurasi dan waktu pembaruan ditampilkan. Posisi perangkat tidak digunakan untuk routing atau dikirim ke backend. Bila izin ditolak, mode demo tetap berjalan.

## Pemetaan sementara kebutuhan
Dokumen SRS asli tidak dapat diakses kembali saat revisi. ID berikut mengikuti pemetaan sebelumnya, bukan hasil audit dokumen asli; cocokkan lagi dengan SRS setelah presentasi.

| ID | Implementasi v2 | Batasan |
|---|---|---|
| FR-01 | Peta skematik, klasifikasi segmen | Bukan peta geografis / survei |
| FR-02 | Menu tiga tujuan | Nama/posisi sesuai data demo |
| FR-03 | Dijkstra berbobot, jarak dan estimasi | Jaringan sintetis; kecepatan asumsi 75 m/menit |
| FR-04 | Uji watchPosition dan penanganan izin | GPS nyata terpisah dari navigasi model |
| FR-05 | Radius 30 m, visual dan getaran jika tersedia | Berdasarkan posisi model |
| FR-06 | Hitung ulang hanya jalur terang | Berdasarkan simpul model terdekat |
| FR-07 | 3 Safe Havens pada peta dan daftar | Data tempat belum diverifikasi |
| FR-08 | Detail, jarak dan navigasi ke Safe Haven | Alamat/jam nyata belum diketahui |
| FR-09 | Tekan-tahan 2 detik; POST SOS ke server | Hanya penerima lokal simulasi |
| FR-10 | Konfirmasi setelah respons server dan dashboard | Bukan bukti petugas manusia menerima |
| FR-11 | Tautan acak, pembaruan posisi antartab, TTL 15 menit, penghentian | Hanya localhost dan posisi sintetis |

## Pengujian
Jalankan `npm test`. Empat tes otomatis mencakup rute berbobot, tiga tujuan, ambang radius, dan API SOS/pelacakan (validasi, autentikasi pemilik, pembaruan, pencabutan). Sintaks JavaScript juga diperiksa dengan `node --check`. Pengujian UI di browser, izin GPS perangkat, perilaku getaran, kedaluwarsa aktual 15 menit, dan kriteria penerimaan SRS asli masih perlu dilakukan secara manual. Lihat TESTING.md.

## Sebelum penerapan nyata
Perlu verifikasi ulang SRS lengkap, survei dan validasi kampus, data geografis dan routing pejalan kaki, integrasi GPS dengan peta nyata, prosedur petugas resmi, keamanan produksi (HTTPS, autentikasi petugas, pembatasan permintaan, log aman), pengujian privasi dan perangkat, serta persetujuan pihak kampus. Server demo menyimpan data sintetis sementara di memori, tanpa basis data permanen; data hilang saat server dimatikan. Dashboard lokal sengaja tidak memiliki login; tidak boleh dipublikasikan. Jangan gunakan aplikasi ini dalam keadaan darurat.
