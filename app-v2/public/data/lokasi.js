// Data lokasi Rute Aman. Koordinat ditulis [lintang, bujur].
// PERHATIAN: koordinat selain kampus masih PERKIRAAN dan perlu dicek tim di lapangan.
// Cara mengecek: buka aplikasi, klik kanan (atau tekan lama di HP) pada titik yang benar di peta,
// lalu salin koordinat yang muncul ke file ini.
(function (root) {
  const LOKASI = {
    pusat: [-6.2311, 106.7905],            // Universitas Pertamina (sumber: uniRank)
    zoom: 17,

    // One Tap Quick Menu (FR-02)
    tujuan: {
      halte: { nama: 'Halte Gedung Pertamina', ikon: '🚏', posisi: [-6.2326, 106.7898] },
      kosan: { nama: 'Area Kosan Simprug', ikon: '🏠', posisi: [-6.2287, 106.7878] },
      spbu: { nama: 'SPBU bp Teuku Nyak Arief', ikon: '⛽', posisi: [-6.2330, 106.7861] },
    },

    // Titik Singgah Aman (FR-07)
    singgah: [
      { nama: 'Pos Satpam Universitas Pertamina', jam: '24 jam', posisi: [-6.2318, 106.7907] },
      { nama: 'SPBU bp Teuku Nyak Arief', jam: '24 jam', posisi: [-6.2330, 106.7861] },
      { nama: 'Warung Sinabung', jam: 'Belum diverifikasi', posisi: [-6.2300, 106.7889] },
    ],

    // Titik Buta: area minim CCTV dan patroli (FR-05). Radius peringatan 30 m.
    titikButa: [
      { nama: 'Taman belakang pintu kampus', posisi: [-6.2302, 106.7915] },
      { nama: 'Parkiran Gedung Modular', posisi: [-6.2296, 106.7900] },
    ],

    // Jalur Redup hasil elisitasi & observasi (dipakai untuk menilai rute, radius 40 m)
    titikRedup: [
      { nama: 'Depan halte Gedung Pertamina (lampu tertutup ranting)', posisi: [-6.2325, 106.7900] },
      { nama: 'Arah Gedung Modular', posisi: [-6.2299, 106.7905] },
      { nama: 'Selasar dekat bengkel mesin', posisi: [-6.2306, 106.7896] },
      { nama: 'Gerbang belakang kampus', posisi: [-6.2297, 106.7918] },
    ],
  };
  if (typeof module !== 'undefined') module.exports = LOKASI; else root.LOKASI = LOKASI;
})(globalThis);
