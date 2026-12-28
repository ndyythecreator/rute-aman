// Fungsi bantu peta Rute Aman: jarak, penilaian keamanan rute, dan teks petunjuk.
// Dipakai di browser (window.MU) dan di tes Node.js.
(function (root) {
  const R = 6371000;
  const toRad = d => d * Math.PI / 180;

  // Jarak dua titik [lat, lng] dalam meter (rumus haversine).
  function jarak(a, b) {
    const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // Titik sampel setiap ~langkah meter di sepanjang garis.
  function sampel(garis, langkah = 10) {
    const out = [];
    for (let i = 1; i < garis.length; i++) {
      const a = garis[i - 1], b = garis[i], d = jarak(a, b), n = Math.max(1, Math.ceil(d / langkah));
      for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    if (garis.length) out.push(garis[garis.length - 1]);
    return out;
  }

  // Jarak terdekat dari titik p ke garis (meter, perkiraan lewat sampel 5 m).
  function jarakKeGaris(p, garis) {
    let best = Infinity;
    for (const s of sampel(garis, 5)) best = Math.min(best, jarak(p, s));
    return best;
  }

  // Menilai keamanan rute.
  // zona: [{posisi, radius, jenis: 'redup'|'buta'|'blokir'}]
  // Hasil: meterRedup, jumlahTitikButa, terblokir, skor (lebih kecil = lebih aman).
  function nilaiRute(garis, durasiDetik, zona) {
    const titik = sampel(garis, 10);
    let meterRedup = 0, terblokir = false;
    const butaDilewati = new Set();
    for (const p of titik) {
      for (let z = 0; z < zona.length; z++) {
        const zn = zona[z];
        if (jarak(p, zn.posisi) > zn.radius) continue;
        if (zn.jenis === 'blokir') terblokir = true;
        else if (zn.jenis === 'buta') butaDilewati.add(z);
        else meterRedup += 10;
      }
    }
    // Jalur redup berbobot 5x (FR-03): 1 m redup ≈ 5 m jalan biasa (kecepatan 1,25 m/detik).
    const skor = durasiDetik + (meterRedup / 1.25) * 4 + butaDilewati.size * 120 + (terblokir ? 1e6 : 0);
    return { meterRedup, jumlahTitikButa: butaDilewati.size, terblokir, skor };
  }

  // Titik bantu untuk memutar menghindari zona: 2 titik di kiri/kanan zona, tegak lurus arah perjalanan.
  function titikMemutar(asal, tujuan, pusat, jarakGeser = 150) {
    const dy = tujuan[0] - asal[0], dx = (tujuan[1] - asal[1]) * Math.cos(toRad(asal[0]));
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;                       // vektor tegak lurus (dalam derajat lintang)
    const derajat = jarakGeser / 111320;
    return [1, -1].map(s => [pusat[0] + s * ny * derajat, pusat[1] + s * nx * derajat / Math.cos(toRad(pusat[0]))]);
  }

  // Teks petunjuk bahasa Indonesia dari langkah OSRM.
  const ARAH = { left: 'kiri', right: 'kanan', 'slight left': 'sedikit ke kiri', 'slight right': 'sedikit ke kanan', 'sharp left': 'tajam ke kiri', 'sharp right': 'tajam ke kanan', straight: 'lurus', uturn: 'putar balik' };
  function petunjuk(step) {
    const m = step.maneuver || {}, jalan = step.name ? ` ke ${step.name}` : '';
    const arah = ARAH[m.modifier] || '';
    switch (m.type) {
      case 'depart': return `Mulai berjalan${step.name ? ' di ' + step.name : ''}`;
      case 'arrive': return 'Tiba di tujuan';
      case 'turn': case 'end of road': case 'fork':
        return m.modifier === 'straight' ? `Jalan lurus${jalan}` : m.modifier === 'uturn' ? 'Putar balik' : `Belok ${arah}${jalan}`;
      case 'continue': case 'new name': return `Lanjut ${arah && arah !== 'lurus' ? arah : 'lurus'}${jalan}`;
      case 'roundabout': case 'rotary': return `Masuk bundaran${jalan}`;
      default: return arah ? `Ambil arah ${arah}${jalan}` : `Lanjutkan${jalan}`;
    }
  }

  const fmtJarak = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  const fmtWaktu = s => { const mnt = Math.max(1, Math.round(s / 60)); return mnt < 60 ? `${mnt} mnt` : `${Math.floor(mnt / 60)} j ${mnt % 60} mnt`; };

  const api = { jarak, sampel, jarakKeGaris, nilaiRute, titikMemutar, petunjuk, fmtJarak, fmtWaktu };
  if (typeof module !== 'undefined') module.exports = api; else root.MU = api;
})(globalThis);
