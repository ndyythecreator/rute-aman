'use strict';
// Rute Aman v2 — aplikasi peta pulang aman. Koordinat ditulis [lintang, bujur].
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROUTER = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/';   // layanan rute jalan kaki OSM
const GEOCODER = 'https://nominatim.openstreetmap.org/search';
const BUTA_R = 30, REDUP_R = 40, TIBA_R = 20, KELUAR_RUTE = 40;
const REPORT_TYPES = { lampu: ['💡', 'Lampu Mati'], putus: ['🚧', 'Jalan Putus'], demo: ['📢', 'Demo/Kerumunan'], bencana: ['🌊', 'Bencana'] };

// ---------------- status ----------------
let pos = null, posSource = null, gpsWatch = null;       // posisi pengguna
let dest = null, routes = [], sel = 0;                    // tujuan & pilihan rute
let nav = null;                                            // {route, step, lastReroute, warned:Set}
let share = null, me = null, token = null;
let serverZones = [], reports = [], serverTime = Date.now();
let simTimer = null, pickMode = null, showHazards = true, toastT;
try { token = localStorage.getItem('ra-token'); } catch { }

// ---------------- util ----------------
function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 3200); }
function modal(title, html) { $('modalTitle').textContent = title; $('modalBody').innerHTML = html; if (!$('modal').open) $('modal').showModal(); }
const closeModal = () => $('modal').open && $('modal').close();
$('modalX').onclick = closeModal;
async function api(url, data, method) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(url, { method: method || (data === undefined ? 'GET' : 'POST'), headers, body: data === undefined ? undefined : JSON.stringify(data) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Server gagal');
  return d;
}
function requireLogin() { if (me) return true; showAuth('login', 'Masuk dulu untuk memakai fitur ini'); return false; }   // FR-16
function show(view) { for (const v of ['viewHome', 'viewRoutes', 'viewNav']) $(v).hidden = v !== view; $('searchBox').hidden = view === 'viewNav'; $('results').hidden = true; }

// ---------------- peta ----------------
const map = L.map('map', { zoomControl: false }).setView(LOKASI.pusat, LOKASI.zoom);
L.control.zoom({ position: 'bottomright' }).addTo(map);
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
let tiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 20, subdomains: 'abcd', attribution: '© OpenStreetMap contributors © CARTO' }).addTo(map);
let tileErrors = 0;
tiles.on('tileerror', () => { if (++tileErrors === 6) { map.removeLayer(tiles); tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map); } });

const hazardLayer = L.layerGroup().addTo(map), havenLayer = L.layerGroup().addTo(map), reportLayer = L.layerGroup().addTo(map), routeLayer = L.layerGroup().addTo(map);
let userMarker = null, destMarker = null;
const pin = (ikon, cls = '') => L.divIcon({ className: '', html: `<div class="mk-pin ${cls}"><span>${ikon}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });

function drawStatic() {
  hazardLayer.clearLayers(); havenLayer.clearLayers();
  if (showHazards) {
    for (const t of LOKASI.titikButa) L.circle(t.posisi, { radius: BUTA_R, color: '#d93025', weight: 1.5, dashArray: '4 4', fillOpacity: .12 }).bindTooltip('Titik Buta: ' + t.nama).addTo(hazardLayer);
    for (const t of LOKASI.titikRedup) L.circle(t.posisi, { radius: REDUP_R, color: '#e37400', weight: 1, fillOpacity: .12 }).bindTooltip('Jalur redup: ' + t.nama).addTo(hazardLayer);
    for (const z of serverZones.filter(z => z.jenis === 'redup')) L.circle(z.posisi, { radius: z.radius, color: '#e37400', weight: 1, fillOpacity: .16 }).bindTooltip('Lampu mati (laporan pengguna)').addTo(hazardLayer);
  }
  for (const h of LOKASI.singgah) L.marker(h.posisi, { icon: pin('🛡️') }).bindPopup(`<b>${esc(h.nama)}</b><br>Titik Singgah Aman · ${esc(h.jam)}<br><button class="btn primary small" data-go="${h.posisi}">Rute ke sini</button>`).addTo(havenLayer);
}
map.on('popupopen', e => {
  const el = e.popup.getElement();
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const p = b.dataset.go.split(',').map(Number); const h = LOKASI.singgah.find(x => x.posisi[0] === p[0]) || { nama: 'Lokasi dipilih' }; map.closePopup(); chooseDest({ nama: h.nama, posisi: p }); });
  el.querySelectorAll('[data-still],[data-normal]').forEach(b => b.onclick = () => confirmReport(b.dataset.still || b.dataset.normal, !!b.dataset.still));
  const ctx = el.querySelector('[data-ctx]');
  if (ctx) {
    const p = ctx.dataset.ctx.split(',').map(Number);
    el.querySelector('[data-act=dest]').onclick = () => { map.closePopup(); chooseDest({ nama: 'Titik yang dipilih', posisi: p }); };
    el.querySelector('[data-act=report]').onclick = () => { map.closePopup(); openReport(p); };
    el.querySelector('[data-act=sim]').onclick = () => { map.closePopup(); setSimPos(p); };
    el.querySelector('[data-act=copy]').onclick = async () => { try { await navigator.clipboard.writeText(`[${p[0]}, ${p[1]}]`); toast('Koordinat disalin'); } catch { toast(`[${p[0]}, ${p[1]}]`); } };
  }
});

// Klik kanan / tekan lama: koordinat + aksi (membantu tim mengoreksi data lokasi)
map.on('contextmenu', e => {
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  L.popup().setLatLng(e.latlng).setContent(`<div data-ctx="${p}"><span class="coord">${p[0]}, ${p[1]}</span><br><button class="btn small" data-act="copy">Salin koordinat</button><button class="btn small" data-act="dest">Jadikan tujuan</button><button class="btn small" data-act="report">Laporkan di sini</button><button class="btn small" data-act="sim">Posisi simulasi di sini</button></div>`).openOn(map);
});
map.on('click', e => {
  if (!pickMode) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  const m = pickMode; pickMode = null; $('pickHint').hidden = true;
  if (m === 'sim') setSimPos(p); else if (m === 'report') openReport(p);
});
$('pickCancel').onclick = () => { pickMode = null; $('pickHint').hidden = true; };

// ---------------- posisi pengguna (GPS asli atau simulasi) ----------------
function renderPosCard() {
  const c = $('posCard');
  if (!pos) c.innerHTML = `<span>📍</span><div><b>Lokasi belum aktif</b><small>Aktifkan GPS agar rute dihitung dari posisimu.</small></div><button id="gpsBtn" class="btn small primary">Aktifkan</button>`;
  else c.innerHTML = `<span>${posSource === 'gps' ? '📍' : '🧪'}</span><div><b>${posSource === 'gps' ? 'GPS aktif' : 'Mode simulasi'}</b><small>${posSource === 'gps' ? 'Posisi mengikuti perangkatmu.' : 'Klik kanan peta untuk memindahkan posisi.'}</small></div><button id="gpsBtn" class="btn small">${posSource === 'gps' ? 'Simulasi' : 'Pakai GPS'}</button>`;
  $('gpsBtn').onclick = () => (pos && posSource === 'gps') ? askSim() : startGPS();
}
function updateUser(p, accuracy) {
  pos = p;
  if (!userMarker) userMarker = L.marker(p, { icon: L.divIcon({ className: '', html: '<div class="mk-user"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000, keyboard: false }).bindTooltip('Posisi Anda', { permanent: false }).addTo(map);   // FR-33
  userMarker.setLatLng(p);
  userMarker.getElement()?.firstChild?.classList.toggle('sim', posSource === 'sim');
  renderPosCard(); renderHavens();
  if (nav) onNavMove();
}
function startGPS(thenRoute) {
  if (!navigator.geolocation || !window.isSecureContext) { gpsFailed('Peramban tidak mendukung GPS atau halaman tidak dibuka lewat localhost/HTTPS.'); return; }
  toast('Meminta izin lokasi…');
  if (gpsWatch !== null) navigator.geolocation.clearWatch(gpsWatch);
  let first = true;
  gpsWatch = navigator.geolocation.watchPosition(g => {
    if (posSource !== 'gps' && !first) return;
    posSource = 'gps'; stopSim();
    updateUser([g.coords.latitude, g.coords.longitude], g.coords.accuracy);
    if (first) { first = false; map.setView(pos, 17); if (thenRoute) chooseDest(thenRoute); }
  }, e => { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; gpsFailed(e.code === 1 ? 'Izin lokasi ditolak.' : 'Posisi tidak tersedia.', thenRoute); },
  { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 });
}
// FR-04: tanpa GPS, navigasi ditahan dan pengguna diberi tahu.
function gpsFailed(why, thenRoute) {
  modal('Aktifkan akses GPS', `<p>Aktifkan akses GPS perangkat untuk memulai navigasi Rute Aman.</p><p class="err">${esc(why)}</p><p class="note">Untuk demo di kelas, kamu bisa memakai posisi simulasi.</p><button id="useSim" class="btn primary block">Pakai mode simulasi</button>`);
  $('useSim').onclick = () => { closeModal(); askSim(thenRoute); };
}
function askSim(thenRoute) {
  if (gpsWatch !== null) { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; }
  setSimPos(pos || LOKASI.pusat);
  toast('Mode simulasi: klik kanan peta → "Posisi simulasi di sini" untuk memindahkan.');
  if (thenRoute) chooseDest(thenRoute);
}
function setSimPos(p) { posSource = 'sim'; updateUser(p); }
$('locateFab').onclick = () => { if (pos) map.setView(pos, Math.max(map.getZoom(), 17)); else startGPS(); };
$('layerFab').onclick = () => { showHazards = !showHazards; $('layerFab').classList.toggle('on', showHazards); drawStatic(); toast(showHazards ? 'Titik rawan ditampilkan' : 'Titik rawan disembunyikan'); };
$('layerFab').classList.add('on');

// ---------------- beranda ----------------
function renderChips() {
  const items = Object.values(LOKASI.tujuan).map(t => ({ ...t })).concat([{ nama: 'Titik aman terdekat', ikon: '🛡️', nearest: true }]);
  $('chips').innerHTML = items.map((t, i) => `<button class="chip" data-i="${i}">${t.ikon} ${esc(t.nama.replace('Halte Gedung Pertamina', 'Ke Halte').replace('Area Kosan Simprug', 'Ke Kosan').replace('SPBU bp Teuku Nyak Arief', 'Ke SPBU'))}</button>`).join('');
  $('chips').querySelectorAll('.chip').forEach(b => b.onclick = () => {   // FR-02: satu ketukan
    const t = items[b.dataset.i];
    if (t.nearest) { if (!pos) return startGPS(); const h = nearestHaven(); chooseDest({ nama: h.nama, posisi: h.posisi }); }
    else chooseDest({ nama: t.nama, posisi: t.posisi });
  });
}
const nearestHaven = () => LOKASI.singgah.slice().sort((a, b) => MU.jarak(pos, a.posisi) - MU.jarak(pos, b.posisi))[0];
function renderHavens() {
  const list = LOKASI.singgah.map(h => ({ ...h, d: pos ? MU.jarak(pos, h.posisi) : null })).sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  $('havens').innerHTML = list.map((h, i) => `<div class="haven"><span class="hi">🛡️</span><div><b>${esc(h.nama)}</b><small>${h.d !== null ? MU.fmtJarak(h.d) + ' · ' : ''}${esc(h.jam)}</small></div><button class="btn small" data-h="${i}">Rute</button></div>`).join('');
  $('havens').querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const h = list[b.dataset.h]; chooseDest({ nama: h.nama, posisi: h.posisi }); });   // FR-08
}

// ---------------- pencarian ----------------
let qTimer;
$('q').addEventListener('input', () => {
  const q = $('q').value.trim(); $('clearQ').hidden = !q; clearTimeout(qTimer);
  if (q.length < 2) { $('results').hidden = true; return; }
  qTimer = setTimeout(() => search(q), 450);
});
$('clearQ').onclick = () => { $('q').value = ''; $('clearQ').hidden = true; $('results').hidden = true; };
async function search(q) {
  const lokal = [...Object.values(LOKASI.tujuan), ...LOKASI.singgah].filter(t => t.nama.toLowerCase().includes(q.toLowerCase())).map(t => ({ nama: t.nama, info: 'Lokasi Rute Aman', posisi: t.posisi }));
  let luar = [];
  try {
    const [la, lo] = LOKASI.pusat, url = `${GEOCODER}?format=jsonv2&limit=5&countrycodes=id&accept-language=id&viewbox=${lo - .05},${la + .05},${lo + .05},${la - .05}&q=${encodeURIComponent(q)}`;
    const r = await fetch(url); luar = (await r.json()).map(x => ({ nama: x.name || x.display_name.split(',')[0], info: x.display_name, posisi: [+x.lat, +x.lon] }));
  } catch { }
  const all = lokal.concat(luar).slice(0, 7);
  $('results').innerHTML = all.length ? all.map((x, i) => `<button data-r="${i}"><b>${esc(x.nama)}</b><small>${esc(x.info)}</small></button>`).join('') : '<button disabled>Tidak ditemukan</button>';
  $('results').hidden = false;
  $('results').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const x = all[b.dataset.r]; $('q').value = x.nama; chooseDest({ nama: x.nama, posisi: x.posisi }); });
}

// ---------------- rute ----------------
function zones() {
  return [
    ...LOKASI.titikButa.map(t => ({ posisi: t.posisi, radius: BUTA_R, jenis: 'buta', nama: t.nama })),
    ...LOKASI.titikRedup.map(t => ({ posisi: t.posisi, radius: REDUP_R, jenis: 'redup', nama: t.nama })),
    ...serverZones,
  ];
}
async function osrm(points, alternatives) {
  const url = ROUTER + points.map(p => `${p[1]},${p[0]}`).join(';') + `?overview=full&geometries=geojson&steps=true${alternatives ? '&alternatives=3' : ''}`;
  const r = await fetch(url);
  const d = await r.json();
  if (d.code !== 'Ok') throw new Error('Rute tidak ditemukan');
  return d.routes.map(rt => ({
    garis: rt.geometry.coordinates.map(c => [c[1], c[0]]), jarak: rt.distance, durasi: rt.distance / 1.25,   // 1,25 m/detik ≈ jalan kaki santai
    langkah: rt.legs.flatMap(l => l.steps).map(s => ({ teks: MU.petunjuk(s), jarak: s.distance, titik: [s.maneuver.location[1], s.maneuver.location[0]], tipe: s.maneuver.type, arah: s.maneuver.modifier })),
  }));
}
function score(rt) { Object.assign(rt, MU.nilaiRute(rt.garis, rt.durasi, zones())); return rt; }

// FR-03: cari beberapa rute, lalu pilih yang paling aman (menghindari redup/titik buta/blokir).
async function findRoutes(from, to, avoid) {
  let cands = (await osrm([from, to], true)).map(score);
  cands.sort((a, b) => a.skor - b.skor);
  // Bila rute terbaik masih melewati zona rawan, coba rute memutar lewat titik bantu.
  const bad = avoid ? [avoid] : zones().filter(z => MU.jarakKeGaris(z.posisi, cands[0].garis) <= z.radius).slice(0, 2);
  for (const z of bad) for (const via of MU.titikMemutar(from, to, z.posisi, z.radius + 110)) {
    try { cands.push(...(await osrm([from, via, to], false)).map(score)); } catch { }
  }
  // buang rute yang hampir sama
  const uniq = [];
  for (const c of cands.sort((a, b) => a.skor - b.skor)) if (!uniq.some(u => Math.abs(u.jarak - c.jarak) < 15 && Math.abs(u.meterRedup - c.meterRedup) < 15)) uniq.push(c);
  const out = uniq.slice(0, 3);
  const fastest = out.reduce((a, b) => (a.durasi <= b.durasi ? a : b));
  out.forEach((r, i) => { r.label = i === 0 ? 'Rute paling aman' : r === fastest ? 'Tercepat' : 'Alternatif'; });
  return out;
}
async function chooseDest(d) {
  dest = d; $('results').hidden = true; $('q').value = d.nama; $('clearQ').hidden = false;
  if (destMarker) map.removeLayer(destMarker);
  destMarker = L.marker(d.posisi, { icon: pin('📍', 'mk-dest') }).addTo(map);
  if (!pos) { startGPS(d); return; }                       // FR-04: butuh posisi awal
  $('destName').textContent = d.nama; show('viewRoutes');
  $('routeList').innerHTML = '<p class="note">Mencari rute jalan kaki…</p>'; $('startNav').disabled = true;
  try { routes = await findRoutes(pos, d.posisi); sel = 0; renderRoutes(); $('startNav').disabled = false; }
  catch (e) { $('routeList').innerHTML = `<p class="err">Gagal memuat rute: ${esc(e.message)}. Periksa koneksi internet.</p>`; }
}
// FR-01/FR-03: rute diwarnai per ruas — hijau = terang, merah putus-putus = melewati jalur redup.
function drawColoredRoute(garis, layer) {
  const z = zones().filter(x => x.jenis === 'redup');
  const pts = MU.sampel(garis, 8);
  const runs = []; let cur = null;
  for (const p of pts) {
    const dim = z.some(x => MU.jarak(p, x.posisi) <= x.radius);
    if (!cur || cur.dim !== dim) { if (cur) cur.pts.push(p); cur = { dim, pts: cur ? [cur.pts[cur.pts.length - 1]] : [] }; runs.push(cur); }
    cur.pts.push(p);
  }
  L.polyline(garis, { color: '#fff', weight: 11 }).addTo(layer);
  for (const r of runs) L.polyline(r.pts, r.dim ? { color: '#d93025', weight: 6, dashArray: '10 8' } : { color: '#188038', weight: 6 }).addTo(layer);
}
function badges(r) {
  const b = [];
  if (r.terblokir) b.push('<span class="badge bad">Melewati jalan yang dilaporkan bermasalah</span>');
  if (!r.meterRedup && !r.jumlahTitikButa && !r.terblokir) b.push('<span class="badge safe">Semua jalur terang</span>');
  if (r.meterRedup) b.push(`<span class="badge warn">${MU.fmtJarak(r.meterRedup)} jalur redup</span>`);
  if (r.jumlahTitikButa) b.push(`<span class="badge warn">Lewat ${r.jumlahTitikButa} titik buta</span>`);
  return b.join('');
}
function renderRoutes() {
  routeLayer.clearLayers();
  routes.forEach((r, i) => { if (i !== sel) L.polyline(r.garis, { color: '#9aa0a6', weight: 6, opacity: .9 }).on('click', () => { sel = i; renderRoutes(); }).addTo(routeLayer); });
  const r = routes[sel];
  drawColoredRoute(r.garis, routeLayer);
  map.fitBounds(L.latLngBounds(r.garis).pad(.25), { paddingTopLeft: [window.innerWidth > 760 ? 400 : 0, 0] });
  $('routeList').innerHTML = routes.map((r, i) => `<button class="route ${i === sel ? 'sel' : ''}" data-i="${i}"><span class="t">${MU.fmtWaktu(r.durasi)}</span><span class="d">${MU.fmtJarak(r.jarak)} · ${r.label}</span><div class="badges">${badges(r)}</div></button>`).join('');
  $('routeList').querySelectorAll('.route').forEach(b => b.onclick = () => { sel = +b.dataset.i; renderRoutes(); });
}
$('backHome').onclick = () => { routeLayer.clearLayers(); if (destMarker) map.removeLayer(destMarker); dest = null; show('viewHome'); };

// ---------------- navigasi ----------------
$('startNav').onclick = () => {
  nav = { route: routes[sel], step: 0, lastReroute: 0, warned: new Set() };
  $('session').hidden = false; $('session').textContent = 'Navigasi aktif';
  show('viewNav'); renderNav(); renderShareContacts(); map.setView(pos, 18);
  $('navBanner').hidden = false; onNavMove();
};
function renderNav() {
  const r = nav.route;
  routeLayer.clearLayers();
  drawColoredRoute(r.garis, routeLayer);
  $('stepList').innerHTML = r.langkah.map((s, i) => `<div class="step ${i === nav.step ? 'now' : ''}"><span>${esc(s.teks)}</span><small>${s.jarak ? MU.fmtJarak(s.jarak) : ''}</small></div>`).join('');
}
const ICON = { left: '↰', right: '↱', 'slight left': '↖', 'slight right': '↗', 'sharp left': '↰', 'sharp right': '↱', uturn: '⤺' };
function onNavMove() {
  const r = nav.route;
  // langkah berikutnya = titik manuver pertama di depan yang belum dilewati
  while (nav.step < r.langkah.length - 1 && MU.jarak(pos, r.langkah[nav.step + 1].titik) < 15) nav.step++;
  const next = r.langkah[Math.min(nav.step + 1, r.langkah.length - 1)];
  const sisa = MU.jarak(pos, dest.posisi);
  $('navText').textContent = next.teks; $('navSub').textContent = `${MU.fmtJarak(MU.jarak(pos, next.titik))} lagi`;
  $('navIcon').textContent = next.tipe === 'arrive' ? '🏁' : ICON[next.arah] || '⬆';
  const remain = remainingOnRoute();
  $('etaTime').textContent = MU.fmtWaktu(remain / 1.25); $('etaDist').textContent = MU.fmtJarak(remain);
  renderNavSteps();
  updateShare();
  // FR-05: peringatan Titik Buta 30 m
  const near = LOKASI.titikButa.find(t => MU.jarak(pos, t.posisi) <= BUTA_R);
  if (near) {
    $('warnBar').hidden = false; $('warnText').textContent = `${near.nama} (minim CCTV dan penerangan) · ${Math.round(MU.jarak(pos, near.posisi))} m`;
    if (!nav.warned.has(near.nama)) { nav.warned.add(near.nama); try { navigator.vibrate?.([200, 100, 200]); } catch { } }
    $('rerouteBtn').onclick = () => reroute({ posisi: near.posisi, radius: BUTA_R + 20, jenis: 'buta' });   // FR-06
  } else $('warnBar').hidden = true;
  // FR-32: tiba otomatis
  if (sisa <= TIBA_R) return endNav(true);
  // keluar rute > 40 m → hitung ulang
  if (MU.jarakKeGaris(pos, r.garis) > KELUAR_RUTE && Date.now() - nav.lastReroute > 8000) reroute();
}
function remainingOnRoute() {
  const g = nav.route.garis; let best = 0, bd = Infinity;
  g.forEach((p, i) => { const d = MU.jarak(pos, p); if (d < bd) { bd = d; best = i; } });
  let m = bd; for (let i = best + 1; i < g.length; i++) m += MU.jarak(g[i - 1], g[i]);
  return m;
}
function renderNavSteps() { $('stepList').querySelectorAll('.step').forEach((el, i) => el.classList.toggle('now', i === nav.step + 1)); }
async function reroute(avoid) {
  nav.lastReroute = Date.now();
  try { const rs = await findRoutes(pos, dest.posisi, avoid); nav.route = rs[0]; nav.step = 0; renderNav(); $('warnBar').hidden = true; toast(avoid ? 'Rute dialihkan ke jalur utama' : 'Rute dihitung ulang'); }
  catch { toast('Gagal menghitung ulang rute'); }
}
async function endNav(arrived) {
  stopSim();
  if (share) await stopShare();                                    // FR-20
  nav = null; routeLayer.clearLayers();
  $('navBanner').hidden = true; $('warnBar').hidden = true; $('session').hidden = true;
  if (destMarker) map.removeLayer(destMarker);
  show('viewHome');
  if (arrived) modal('Anda telah tiba 🎉', `<p>Kamu sudah sampai di <b>${esc(dest.nama)}</b>. Navigasi selesai otomatis, tautan berbagi lokasi dihentikan, dan data lokasi perjalanan dihapus.</p>`);
  else toast('Perjalanan diakhiri');
}
$('endNav').onclick = () => endNav(false);

// Simulasi berjalan di sepanjang rute (untuk demo di dalam ruangan)
function stopSim() { if (simTimer) { clearInterval(simTimer); simTimer = null; $('simBtn').textContent = '▶ Simulasikan perjalanan'; } }
$('simBtn').onclick = () => {
  if (simTimer) return stopSim();
  if (posSource === 'gps') { if (gpsWatch !== null) navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; }
  posSource = 'sim'; $('simBtn').textContent = '⏸ Hentikan simulasi';
  simTimer = setInterval(() => {
    if (!nav) return stopSim();
    const pts = MU.sampel(nav.route.garis, 2);
    let i = 0, bd = Infinity; pts.forEach((p, k) => { const d = MU.jarak(pos, p); if (d < bd) { bd = d; i = k; } });
    updateUser(pts[Math.min(pts.length - 1, i + 6)]);      // ±12 m per langkah
    if (nav) map.panTo(pos, { animate: true });
  }, 400);
};

// ---------------- berbagi lokasi (FR-11, FR-20) ----------------
function renderShareContacts() {
  if (!me) { $('shareContacts').innerHTML = '<p class="note">Masuk untuk membagikan lokasi ke kontak.</p>'; return; }
  $('shareContacts').innerHTML = me.contacts.length ? me.contacts.map(c => `<label class="check"><input type="checkbox" value="${esc(c.id)}"> ${esc(c.name)}</label>`).join('') : '<p class="note">Belum ada Kontak Darurat. Tambahkan lewat menu akun.</p>';
}
$('shareBtn').onclick = async () => {
  if (!requireLogin()) return;
  const ids = [...$('shareContacts').querySelectorAll('input:checked')].map(i => i.value);
  try {
    const s = await api('/api/share', { position: pos, contactIds: ids, origin: location.origin });
    share = s; const url = new URL('tracking.html', location.href); url.searchParams.set('id', s.id);
    $('openShare').href = url.href; $('shareStatus').textContent = `Lokasi dibagikan ke ${s.sentTo} kontak`;
    $('shareBox').hidden = false; $('shareBtn').hidden = true; $('shareContacts').hidden = true;
  } catch (e) { toast(e.message); }
};
async function updateShare() { const s = share; if (!s) return; try { await api('/api/share/' + s.id, { owner: s.owner, position: pos }); } catch { if (share === s) clearShare(); } }
function clearShare() { share = null; $('shareBox').hidden = true; $('shareBtn').hidden = false; $('shareContacts').hidden = false; }
async function stopShare() { const s = share; if (!s) return; try { await api('/api/share/' + s.id, { owner: s.owner, stop: true }); } catch { } clearShare(); }
$('stopShare').onclick = async () => { await stopShare(); toast('Berbagi lokasi dihentikan'); };

// ---------------- SOS (FR-09, FR-10, FR-21 s.d. FR-23) ----------------
const sos = $('sos'); let hold = null, holdStart = 0, countdown = null, lastAlert = null, ringRAF;
function ring() { const p = Math.min(1, (Date.now() - holdStart) / 2000); sos.style.setProperty('--p', p * 100 + '%'); if (hold) ringRAF = requestAnimationFrame(ring); }
function cancelHold(short) { if (!hold) return; clearTimeout(hold); hold = null; cancelAnimationFrame(ringRAF); sos.style.setProperty('--p', '0%'); if (short) toast('Tahan tombol SOS selama 2 detik untuk mengirim sinyal darurat'); }
function beginHold(e) {
  e.preventDefault(); if (hold || countdown) return; if (!requireLogin()) return;
  holdStart = Date.now(); hold = setTimeout(() => { hold = null; sos.style.setProperty('--p', '0%'); startCountdown(); }, 2000); ring();
}
function sosView(state, text) { $('sosPanel').hidden = false; $('sosText').textContent = text; $('sosCancel').hidden = state !== 'count'; $('sosSafe').hidden = state !== 'sent'; $('sosClose').hidden = state === 'count' || state === 'sent'; }
function startCountdown() {
  let n = 5; $('sosCount').textContent = n;
  sosView('count', 'Sinyal darurat akan dikirim diam-diam ke Kontak Darurat dan Pos Keamanan.');
  countdown = setInterval(async () => {
    if (--n > 0) { $('sosCount').textContent = n; return; }
    clearInterval(countdown); countdown = null; $('sosCount').textContent = '…';
    try {
      const a = await api('/api/sos', { position: pos || LOKASI.pusat }); lastAlert = a; $('sosCount').textContent = '✓';
      sosView('sent', `Sinyal Darurat Terkirim ke ${a.sentTo} kontak dan Pos Keamanan. Tanpa suara alarm.`);
    } catch (err) { $('sosCount').textContent = '!'; sosView('error', 'Sinyal gagal dikirim: ' + err.message); }
  }, 1000);
}
$('sosCancel').onclick = () => { clearInterval(countdown); countdown = null; $('sosCount').textContent = '✕'; sosView('cancel', 'SOS dibatalkan. Tidak ada sinyal yang dikirim.'); };
$('sosSafe').onclick = async () => { try { const d = await api(`/api/sos/${lastAlert.id}/safe`, {}); $('sosCount').textContent = '🙂'; sosView('safe', `Status Aman terkirim ke ${d.sentTo} kontak dan Pos Keamanan.`); lastAlert = null; } catch (e) { toast(e.message); } };
$('sosClose').onclick = () => { $('sosPanel').hidden = true; };
sos.addEventListener('pointerdown', beginHold);
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) sos.addEventListener(ev, () => cancelHold(true));
sos.addEventListener('keydown', e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) beginHold(e); });
sos.addEventListener('keyup', () => cancelHold(false));
sos.addEventListener('contextmenu', e => e.preventDefault());

// ---------------- laporan kondisi jalur (FR-24 s.d. FR-31) ----------------
async function loadReports() {
  try {
    const d = await api('/api/reports'); const changed = JSON.stringify(d.zones) !== JSON.stringify(serverZones);
    reports = d.reports; serverZones = d.zones; serverTime = d.serverTime; drawReports();
    if (changed) { drawStatic(); if (routes.length && !nav && dest) { routes.forEach(score); routes.sort((a, b) => a.skor - b.skor); renderRoutes(); } }
  } catch { }
}
setInterval(loadReports, 4000);   // NFR-07
function drawReports() {
  reportLayer.clearLayers();
  for (const r of reports) {
    const left = Math.max(0, Math.round((r.expiresAt - serverTime) / 60000));
    L.marker(r.point, { icon: L.divIcon({ className: '', html: `<div class="mk-rep">${r.icon}${r.count > 1 ? `<b>${r.count}</b>` : ''}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }) })
      .bindPopup(`<b>${r.icon} ${esc(r.label)}</b><br>Dilaporkan ${new Date(r.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · ${r.count} laporan<br>Berlaku ±${Math.floor(left / 60)} j ${left % 60} mnt lagi<br><small>Identitas pelapor tidak ditampilkan.</small><br><button class="btn small" data-still="${r.id}">Masih ada</button><button class="btn small" data-normal="${r.id}">Sudah normal</button>`)
      .addTo(reportLayer);
  }
}
async function confirmReport(id, still) {
  if (!requireLogin()) return;
  try { const d = await api(`/api/reports/${id}/confirm`, still ? { still: true } : { normal: true }); map.closePopup(); toast(d.removed ? 'Laporan dihapus: kondisi sudah normal' : still ? 'Masa berlaku laporan diperpanjang 6 jam' : 'Konfirmasi "Sudah normal" dicatat'); loadReports(); }
  catch (e) { toast(e.message); }
}
function openReport(p) {
  if (!requireLogin()) return;
  const at = p || pos;
  let type = null;
  modal('Laporkan kondisi jalan', `<div class="types">${Object.entries(REPORT_TYPES).map(([k, [i, l]]) => `<button data-t="${k}">${i}<br>${l}</button>`).join('')}</div>
    <p class="note">Lokasi: ${at ? (p ? 'titik yang dipilih di peta' : 'Posisi Anda saat ini') : 'belum ada, pilih di peta'}</p>
    <button id="pickBtn" class="btn block subtle">Pilih titik di peta</button><p id="repErr" class="err"></p>
    <button id="sendRep" class="btn block primary" disabled>Kirim Laporan</button>`);
  $('modalBody').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { type = b.dataset.t; $('modalBody').querySelectorAll('[data-t]').forEach(x => x.classList.toggle('sel', x === b)); $('sendRep').disabled = !at; });
  $('pickBtn').onclick = () => { closeModal(); pickMode = 'report'; $('pickHint').hidden = false; };
  $('sendRep').onclick = async () => {
    try { await api('/api/reports', { type, position: at }); closeModal(); toast('Laporan terkirim. Terima kasih!'); loadReports(); }
    catch (e) { $('repErr').textContent = e.message; }
  };
}
$('reportFab').onclick = () => openReport(null);

// ---------------- akun & kontak (FR-12 s.d. FR-19) ----------------
function renderAvatar() {
  $('avatar').classList.toggle('in', !!me);
  $('avatar').textContent = me ? me.name.trim()[0].toUpperCase() : 'Masuk';
  $('avatar').title = me ? me.name : 'Masuk';
}
$('avatar').onclick = () => me ? showAccount() : showAuth('login');
function showAuth(mode, note) {
  const reg = mode === 'register';
  modal(reg ? 'Buat akun' : 'Masuk', `${note ? `<p class="err">${esc(note)}</p>` : ''}<form id="authForm">
    ${reg ? '<label>Nama<input id="fName" required></label><label>Nomor ponsel<input id="fPhone" required inputmode="tel"></label>' : ''}
    <label>Email<input id="fEmail" type="email" required></label><label>Kata sandi${reg ? ' (min. 8 karakter)' : ''}<input id="fPass" type="password" required></label>
    <p id="authErr" class="err"></p><button class="btn primary block">${reg ? 'Daftar' : 'Masuk'}</button></form>
    <button id="switchAuth" class="btn block subtle">${reg ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Buat akun'}</button>`);
  $('switchAuth').onclick = () => showAuth(reg ? 'login' : 'register');
  $('authForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const body = { email: $('fEmail').value, password: $('fPass').value };
      if (reg) Object.assign(body, { name: $('fName').value, phone: $('fPhone').value });
      const d = await api(reg ? '/api/register' : '/api/login', body);
      token = d.token; me = d.user; try { localStorage.setItem('ra-token', token); } catch { }
      renderAvatar(); renderShareContacts();
      if (reg) showAccount('Akun dibuat. Tambahkan Kontak Darurat agar SOS dan berbagi lokasi bisa dipakai.'); else { closeModal(); toast('Berhasil masuk'); }
    } catch (err) { $('authErr').textContent = err.message; }
  };
}
function showAccount(note) {
  const c = me.contacts;
  modal(me.name, `${note ? `<p class="ok">${esc(note)}</p>` : ''}<p class="note">${esc(me.email)} · ${esc(me.phone)}</p>
    <h3 class="sub">Kontak Darurat (${c.length} dari 5)</h3>
    ${c.map(x => `<div class="contact"><div><b>${esc(x.name)}</b><small>${esc(x.phone)}</small></div><button class="btn small" data-del="${esc(x.id)}">Hapus</button></div>`).join('') || '<p class="note">Belum ada kontak.</p>'}
    <form id="cForm"><label>Nama kontak<input id="cName" required></label><label>Nomor ponsel<input id="cPhone" required inputmode="tel" placeholder="08xxxxxxxxxx"></label><p id="cErr" class="err"></p><button class="btn block">Simpan Kontak</button></form>
    <button id="logout" class="btn block danger-outline">Keluar</button>`);
  $('cForm').onsubmit = async e => { e.preventDefault(); try { me.contacts = (await api('/api/contacts', { name: $('cName').value, phone: $('cPhone').value })).contacts; renderShareContacts(); showAccount('Kontak disimpan'); } catch (err) { $('cErr').textContent = err.message; } };
  $('modalBody').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const x = me.contacts.find(k => k.id === b.dataset.del);
    modal('Hapus kontak?', `<p>Hapus <b>${esc(x.name)}</b> dari Kontak Darurat?</p><button id="yesDel" class="btn primary block">Ya, hapus</button><button id="noDel" class="btn block subtle">Batal</button>`);
    $('yesDel').onclick = async () => { me.contacts = (await api('/api/contacts/' + x.id, undefined, 'DELETE')).contacts; renderShareContacts(); showAccount('Kontak dihapus'); };
    $('noDel').onclick = () => showAccount();
  });
  $('logout').onclick = async () => { try { await api('/api/logout', {}); } catch { } me = null; token = null; try { localStorage.removeItem('ra-token'); } catch { } closeModal(); renderAvatar(); renderShareContacts(); toast('Kamu keluar dari akun'); };
}

// ---------------- mode demo ----------------
$('demoBtn').onclick = () => {
  modal('Mode demo', `<p class="note">Alat bantu untuk presentasi di dalam ruangan.</p>
    <button id="dSim" class="btn block">Pakai posisi simulasi di kampus</button>
    <button id="dPick" class="btn block">Pilih posisi simulasi di peta</button>
    <button id="dTime" class="btn block">Majukan waktu server 6 jam (uji kedaluwarsa laporan)</button>
    <p class="note">Untuk menguji laporan dari 2 akun berbeda, buka jendela privat dan masuk dengan akun kedua.</p>`);
  $('dSim').onclick = () => { closeModal(); askSim(); map.setView(LOKASI.pusat, 17); };
  $('dPick').onclick = () => { closeModal(); pickMode = 'sim'; $('pickHint').hidden = false; };
  $('dTime').onclick = async () => { const d = await api('/api/studio/advance', { hours: 6 }); closeModal(); toast(`Waktu server dimajukan (total +${d.offsetHours} jam)`); loadReports(); };
};

// ---------------- mulai ----------------
(async () => {
  if (token) { try { me = await api('/api/me'); } catch { token = null; } }
  renderAvatar(); renderChips(); renderPosCard(); renderHavens(); drawStatic(); loadReports(); renderShareContacts();
})();
