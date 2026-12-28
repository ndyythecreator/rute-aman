# Pernyataan penggunaan AI — M5

Sesuai materi pekan 14 (Etika dan Profesionalisme), kelompok mencatat bagian mana yang dibuat dengan bantuan AI dan bagaimana bagian itu diperiksa.

| Bagian | Alat AI | Yang dikerjakan AI | Cara pemeriksaan |
|---|---|---|---|
| SRS v2.0 | Claude (Anthropic) | Merangkum masukan dosen, menyusun draf FR-12–FR-33, NFR-06–NFR-10, AC, dan skenario UC-06–UC-11 | Draf dibaca dan disunting kelompok menjadi [SRS v2.0 final](../srs/SRS_Rute_Aman_v2.0.pdf). Angka usulan (5 detik, 5 kontak, 2 laporan, 6 jam, 20 m) ditandai sebagai angka usulan tim. |
| Aplikasi v1 (`src/`) | Generate AI dari SRS v1.0 | Kode prototipe FR-01–FR-11 | 4 tes otomatis dan uji demo M4. |
| Aplikasi v2 (`app-v2/`) | Claude (Anthropic) | Kode aplikasi peta dari SRS v2.0 (Leaflet + OpenStreetMap, rute jalan kaki OSRM dengan pemilihan rute teraman) dan 14 tes otomatis berdasarkan acceptance criteria | Tes otomatis, uji alur di browser, uji tampilan HP. Kode diberi komentar nomor FR agar bisa dijelaskan anggota tim. Rute OpenStreetMap asli dan koordinat lokasi perlu dicek tim di lapangan. |
| Perbandingan hasil | Claude (Anthropic) | Menyusun tabel status dari hasil tes | Status ditulis apa adanya: sesuai, sebagian, atau belum diuji. |
| Video demo M4 | Claude (Anthropic) + ElevenLabs | Animasi dan musik oleh Claude; suara narasi oleh ElevenLabs (suara "Jessica") | Isi video dibatasi pada fitur SRS v1.0 sesuai instruksi tugas. |

**Data pribadi:** data uji aplikasi memakai nama dan nomor contoh, bukan data narasumber. Identitas responden kuesioner tidak dimasukkan ke alat AI.

**Log prompt:** percakapan dengan AI disimpan oleh kelompok dan dapat ditunjukkan bila diminta.
