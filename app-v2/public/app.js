'use strict';
// Rute Aman v2 — logika halaman utama.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- status aplikasi ----------
let position = [0, 0];
let dest = 'halte', target = G.destinations.halte.node;
let active = false, onlyBright = false, notified = false;
let share = null;                       // sesi berbagi lokasi aktif
let me = null;                          // akun yang sedang masuk (null = Mode Tamu)
let authToken = null;
let road = { reports: [], dim: [], blocked: [] };   // dari server
let reportMode = null;                  // {type, pickOnMap}
let toastTimer;

try { authToken = localStorage.getItem('ra-token'); } catch { /* tanpa penyimpanan */ }

// ---------- util ----------
function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200); }
function openModal(title, html) { $('modalTitle').textContent = title; $('modalBody').innerHTML = html; if (!$('modal').open) $('modal').showModal(); }
$('close').onclick = () => { $('modal').close(); if (reportMode && !reportMode.pickOnMap) { reportMode = null; draw(); } };

async function api(url, data, method) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = 'Bearer ' + authToken;
  const opt = { headers, method: method || (data === undefined ? 'GET' : 'POST') };
  if (data !== undefined) opt.body = JSON.stringify(data);
  const r = await fetch(url, opt);
  const d = await r.json();
  if (!r.ok) { const e = new Error(d.error || 'Server gagal'); e.status = r.status; throw e; }
  return d;
}

// FR-16: fitur SOS, Bagikan Lokasi, dan Laporkan meminta pengguna masuk dulu.
function requireLogin() {
  if (me) return true;
  showAuth('login', 'Masuk dulu untuk memakai fitur ini');
  return false;
}

// ---------- peta ----------
const xy = p => [65 + p[0], 185 - p[1]];
const dimSet = () => new Set(road.dim);
const blockedSet = () => new Set(road.blocked);
function calc() { return G.route(G.nearest(position), target, { brightOnly: onlyBright, dim: dimSet(), blocked: blockedSet() }); }

function draw() {
  const r = calc(), dim = dimSet(), blocked = blockedSet();
  let s = `<rect width="510" height="365" fill="#e5eee6"/>`;
  for (let x = 15; x < 510; x += 25) s += `<path d="M${x} 0V365" stroke="#d5e2d7" stroke-width=".6"/>`;
  for (let y = 15; y < 365; y += 25) s += `<path d="M0 ${y}H510" stroke="#d5e2d7" stroke-width=".6"/>`;
  for (const [x, y, w, h] of [[18, 18, 105, 48], [89, 103, 70, 60], [207, 105, 90, 56], [89, 203, 70, 60], [207, 203, 90, 60], [341, 103, 64, 56], [341, 203, 64, 60]])
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#cdded0" stroke="#bdcfc0"/>`;
  for (const [a, b] of G.edges) {
    const [x1, y1] = xy(G.nodes[a]), [x2, y2] = xy(G.nodes[b]);
    const lit = G.isLit(a, b, dim), isBlocked = blocked.has(G.edgeKey(a, b));
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="15" stroke-linecap="round"/>`;
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${isBlocked ? '#555' : lit ? '#7eae91' : '#cb5960'}" stroke-width="4" ${lit && !isBlocked ? '' : 'stroke-dasharray="7 5"'} stroke-linecap="round"/>`;
  }
  if (r) for (let i = 1; i < r.path.length; i++) {
    const a = r.path[i - 1], b = r.path[i], lit = G.isLit(a, b, dim);
    const [x1, y1] = xy(G.nodes[a]), [x2, y2] = xy(G.nodes[b]);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${lit ? '#176c50' : '#b72d36'}" stroke-width="8" stroke-linecap="round" ${lit ? '' : 'stroke-dasharray="9 6"'}/>`;
  }
  const [bx, by] = xy(G.blind);
  s += `<circle cx="${bx}" cy="${by}" r="30" fill="#e45757" fill-opacity=".16" stroke="#ce555a" stroke-dasharray="4 3"/><circle cx="${bx}" cy="${by}" r="5" fill="#c63440"/><text x="${bx + 8}" y="${by + 20}" fill="#8d2a31" font-size="10" font-weight="700">Titik Buta</text>`;
  for (const h of G.havens) { const [x, y] = xy(G.nodes[h.node]); s += `<circle cx="${x}" cy="${y}" r="8" fill="#e2a32c" stroke="white" stroke-width="2"/>`; }
  const label = (n, t, dx, dy) => { const [x, y] = xy(G.nodes[n]); return `<text x="${x + dx}" y="${y + dy}" fill="#355a49" font-size="10" font-weight="600">${t}</text>`; };
  s += label('B', 'Pos Satpam', -20, -15) + label('I', 'Warung', -20, 20) + label('D', 'Halte', -12, -14) + label('K', 'SPBU', -8, 20) + label('L', 'Kosan', -12, 20) + label('A', 'Kampus', -25, -14);
  const [tx, ty] = xy(G.nodes[target]);
  s += `<circle cx="${tx}" cy="${ty}" r="12" fill="none" stroke="#0d6a4b" stroke-width="3"/>`;
  // Penanda Laporan Kondisi Jalur (FR-25)
  for (const rep of road.reports) {
    const [x, y] = xy(rep.point);
    s += `<g class="rep" data-id="${esc(rep.id)}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="13" fill="#10382f"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13">${rep.icon}</text>${rep.count > 1 ? `<text x="${x + 12}" y="${y - 9}" font-size="10" font-weight="800" fill="#10382f">${rep.count}</text>` : ''}</g>`;
  }
  // FR-33: Posisi Anda, bentuknya berbeda dari penanda laporan
  const [px, py] = xy(position);
  s += `<circle cx="${px}" cy="${py}" r="9" fill="#2678d5" stroke="white" stroke-width="3"/><text x="${px + 12}" y="${py + 22}" font-size="10" font-weight="800" fill="#1d5fb0">Posisi Anda</text>`;
  if (reportMode && reportMode.point) { const [rx, ry] = xy(reportMode.point); s += `<circle cx="${rx}" cy="${ry}" r="10" fill="none" stroke="#e2a32c" stroke-width="3" stroke-dasharray="3 2"/>`; }
  $('map').innerHTML = s;
  $('map').querySelectorAll('.rep').forEach(g => g.addEventListener('click', e => { e.stopPropagation(); showReport(g.dataset.id); }));

  // panel rute
  const toStart = r ? G.dist(position, G.nodes[r.path[0]]) : 0;
  $('routeTitle').textContent = G.destinations[dest]?.node === target ? G.destinations[dest].name : G.havens.find(h => h.node === target)?.name || 'Titik tujuan';
  $('distance').textContent = r ? Math.round(r.meters + toStart) + ' m' : '–';
  $('duration').textContent = r ? Math.ceil((r.meters + toStart) / 75) + ' mnt' : '–';
  $('light').textContent = r ? (r.meters ? Math.round(100 * (r.meters - r.dim) / r.meters) : 100) + '%' : '–';
  const avoid = road.blocked.length ? ` Menghindari ${road.blocked.length} ruas yang dilaporkan bermasalah.` : '';
  $('direction').textContent = !r ? 'Tidak ada jalur yang aman dalam jaringan model.' : r.path.length === 1 ? 'Dekati titik tujuan.' : 'Langkah berikutnya: simpul ' + r.path[1] + '. ' + (onlyBright ? 'Mode hanya jalur terang.' : 'Bobot jalur redup ×5.') + avoid;
  drawHavens();
}

function drawHavens() {
  $('havens').innerHTML = G.havens.map((h, i) => `<div class="haven"><div><b>${esc(h.name)}</b><small>${Math.round(G.dist(position, G.nodes[h.node]))} m garis lurus (model) · ${esc(h.hours)}</small></div><button data-haven="${i}">Detail</button></div>`).join('');
  $('havens').querySelectorAll('[data-haven]').forEach(b => b.onclick = () => {
    const h = G.havens[b.dataset.haven];
    openModal(h.name, `<p>Jarak model: ${Math.round(G.dist(position, G.nodes[h.node]))} m. Alamat dan jam operasional belum disurvei.</p><button id="goHaven" class="primary">Menuju Lokasi Ini</button>`);
    $('goHaven').onclick = () => { target = h.node; onlyBright = false; document.querySelectorAll('[data-dest]').forEach(x => x.classList.remove('selected')); $('modal').close(); draw(); };
  });
}

// ---------- navigasi ----------
function warning() {
  const d = G.dist(position, G.blind);
  if (d <= G.BLIND_RADIUS && active) {
    $('warning').hidden = false;
    $('warnText').textContent = `Titik Buta (minim CCTV dan penerangan) berjarak ${Math.round(d)} m.`;
    if (!notified) { notified = true; try { navigator.vibrate?.([180, 80, 180]); } catch { } toast('Anda mendekati area Titik Buta'); }
  } else { $('warning').hidden = true; if (d > 45) notified = false; }
}

// FR-32: sesi berakhir otomatis saat masuk Radius Kedatangan.
function checkArrival() {
  if (active && G.dist(position, G.nodes[target]) <= G.ARRIVAL_RADIUS) {
    endTrip(true);
    openModal('Anda telah tiba', `<p>Sesi navigasi berakhir otomatis tanpa menekan Akhiri Perjalanan. Tautan berbagi lokasi (jika ada) sudah tidak berlaku dan data koordinat sesi dihapus.</p>`);
  }
}

async function move(p) {
  position = p; draw(); warning(); await updateShare(); checkArrival();
}

function start() {
  active = true; $('session').textContent = 'Navigasi aktif';
  $('start').disabled = true; $('end').disabled = false; $('share').disabled = false;
  warning(); toast('Navigasi dimulai');
}

async function endTrip(arrived) {
  if (share) await stopShare();
  active = false; onlyBright = false; notified = false;
  $('session').textContent = arrived ? 'Anda telah tiba' : 'Perjalanan selesai';
  $('start').disabled = false; $('end').disabled = true; $('share').disabled = true; $('warning').hidden = true;
  draw();
}

document.querySelectorAll('[data-dest]').forEach(b => b.onclick = () => {
  dest = b.dataset.dest; target = G.destinations[dest].node; onlyBright = false;
  document.querySelectorAll('[data-dest]').forEach(x => x.classList.toggle('selected', x === b)); draw();
});
$('start').onclick = start;
$('end').onclick = () => { endTrip(false); toast('Perjalanan diakhiri'); };
$('reset').onclick = () => move([0, 0]);
$('blind').onclick = () => { if (!active) start(); move([120, 20]); };
$('step').onclick = () => {
  if (!active) start();
  const r = calc();
  if (r && r.path.length > 1) move([...G.nodes[r.path[1]]]); else if (r) move([...G.nodes[target]]); else toast('Jalur tidak ditemukan');
};
$('reroute').onclick = () => { onlyBright = true; draw(); if (calc()) { toast('Rute dialihkan ke jalur utama yang terang'); $('warning').hidden = true; } else toast('Tidak ada jalur terang yang tersedia'); };
$('map').addEventListener('click', e => {
  const pt = $('map').createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform($('map').getScreenCTM().inverse());
  const p = [Math.round(q.x - 65), Math.round(185 - q.y)];
  if (reportMode && reportMode.pickOnMap) { reportMode.point = p; reportMode.pickOnMap = false; $('pickHint').hidden = true; draw(); showReportForm(); return; }
  move(p);
});
$('advance').onclick = async () => { const d = await api('/api/studio/advance', { hours: 6 }); toast(`Waktu server dimajukan (+${d.offsetHours} jam total)`); await loadReports(); };

// FR-04 (sebagian): uji izin GPS perangkat. Navigasi tetap memakai posisi simulasi.
let gpsWatch = null;
$('gps').onclick = () => {
  if (gpsWatch !== null) { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; $('gps').textContent = 'Uji izin GPS perangkat'; $('gpsInfo').textContent = 'GPS dihentikan.'; return; }
  if (!navigator.geolocation || !window.isSecureContext) { $('gpsInfo').textContent = 'Aktifkan akses GPS perangkat untuk memulai navigasi Rute Aman (butuh localhost/HTTPS).'; return; }
  $('gps').textContent = 'Hentikan uji GPS'; $('gpsInfo').textContent = 'Menunggu izin GPS…';
  gpsWatch = navigator.geolocation.watchPosition(
    p => { $('gpsInfo').textContent = `GPS aktif: akurasi ±${Math.round(p.coords.accuracy)} m. Koordinat nyata tidak dipakai di simulasi.`; },
    e => { $('gpsInfo').textContent = 'Aktifkan akses GPS perangkat untuk memulai navigasi Rute Aman (' + (e.code === 1 ? 'izin ditolak' : 'posisi tidak tersedia') + ').'; if (e.code === 1 && gpsWatch !== null) { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; $('gps').textContent = 'Uji izin GPS perangkat'; } },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
};

// ---------- akun (FR-12 s.d. FR-16) ----------
function renderAccount() {
  $('account').innerHTML = me ? `<span>👤 ${esc(me.name)}</span><button id="logout">Keluar</button>` : `<button id="loginBtn">Masuk / Daftar</button>`;
  if (me) $('logout').onclick = async () => { try { await api('/api/logout', {}); } catch { } me = null; authToken = null; try { localStorage.removeItem('ra-token'); } catch { } renderAll(); toast('Anda keluar. Mode Tamu aktif.'); };
  else $('loginBtn').onclick = () => showAuth('login');
}

function showAuth(mode, note) {
  const reg = mode === 'register';
  openModal(reg ? 'Buat Akun' : 'Masuk', `${note ? `<p class="err">${esc(note)}</p>` : ''}
    <form id="authForm">
      ${reg ? '<label>Nama<input id="fName" required></label><label>Nomor ponsel<input id="fPhone" required inputmode="tel"></label>' : ''}
      <label>Email<input id="fEmail" type="email" required></label>
      <label>Kata sandi${reg ? ' (min. 8 karakter)' : ''}<input id="fPass" type="password" required></label>
      <p id="authErr" class="err"></p>
      <button class="primary">${reg ? 'Daftar' : 'Masuk'}</button>
    </form>
    <button id="switchAuth" class="full">${reg ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Buat Akun'}</button>`);
  $('switchAuth').onclick = () => showAuth(reg ? 'login' : 'register');
  $('authForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const body = { email: $('fEmail').value, password: $('fPass').value };
      if (reg) Object.assign(body, { name: $('fName').value, phone: $('fPhone').value });
      const d = await api(reg ? '/api/register' : '/api/login', body);
      authToken = d.token; me = d.user; try { localStorage.setItem('ra-token', authToken); } catch { }
      $('modal').close(); renderAll(); toast(reg ? 'Akun dibuat. Tambahkan Kontak Darurat.' : 'Berhasil masuk');
    } catch (err) { $('authErr').textContent = err.message; }
  };
}

// ---------- Kontak Darurat (FR-17 s.d. FR-19) ----------
function renderContacts() {
  if (!me) { $('contacts').innerHTML = '<p class="muted">Masuk untuk mengelola Kontak Darurat.</p>'; $('shareContacts').innerHTML = '<p class="muted">Masuk untuk membagikan lokasi ke kontak.</p>'; return; }
  const list = me.contacts;
  $('contacts').innerHTML = list.map(c => `<div class="contact"><div><b>${esc(c.name)}</b><small>${esc(c.phone)}</small></div><button data-del="${esc(c.id)}">Hapus</button></div>`).join('') +
    `<p class="muted">${list.length} dari 5 kontak</p>
     <form id="contactForm"><input id="cName" placeholder="Nama kontak" required><input id="cPhone" placeholder="Nomor ponsel, mis. 081234567890" required inputmode="tel"><p id="cErr" class="err"></p><button class="full">Simpan Kontak</button></form>`;
  $('contacts').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const c = me.contacts.find(x => x.id === b.dataset.del);
    openModal('Hapus kontak?', `<p>Hapus <b>${esc(c.name)}</b> dari Kontak Darurat?</p><button id="yesDel" class="primary">Ya, hapus</button>`);
    $('yesDel').onclick = async () => { const d = await api('/api/contacts/' + c.id, undefined, 'DELETE'); me.contacts = d.contacts; $('modal').close(); renderContacts(); toast('Kontak dihapus'); };
  });
  $('contactForm').onsubmit = async e => {
    e.preventDefault();
    try { const d = await api('/api/contacts', { name: $('cName').value, phone: $('cPhone').value }); me.contacts = d.contacts; renderContacts(); toast('Kontak disimpan'); }
    catch (err) { $('cErr').textContent = err.message; }
  };
  $('shareContacts').innerHTML = list.length ? list.map(c => `<label class="check"><input type="checkbox" value="${esc(c.id)}"> ${esc(c.name)}</label>`).join('') : '<p class="muted">Belum ada Kontak Darurat. Tambahkan di panel Kontak Darurat.</p>';
}

// ---------- Berbagi lokasi ke banyak kontak (FR-11, FR-20) ----------
async function updateShare() {
  const s = share; if (!s) return;
  try { await api('/api/share/' + s.id, { owner: s.owner, position }); } catch (e) { if (share === s) { clearShare(); toast('Berbagi lokasi terputus'); } }
}
function clearShare() { share = null; $('shareBox').hidden = true; $('share').disabled = !active; }
async function stopShare() { const s = share; if (!s) return; try { await api('/api/share/' + s.id, { owner: s.owner, stop: true }); } catch { } clearShare(); }
$('share').onclick = async () => {
  if (!requireLogin()) return;
  const ids = [...$('shareContacts').querySelectorAll('input:checked')].map(i => i.value);
  try {
    const s = await api('/api/share', { position, contactIds: ids, origin: location.origin });
    share = s;
    const url = new URL('tracking.html', location.href); url.searchParams.set('id', s.id);
    $('link').value = url.href; $('openShare').href = url.href;
    $('shareStatus').textContent = `Lokasi dibagikan ke ${s.sentTo} kontak`;
    $('shareBox').hidden = false; $('share').disabled = true;
  } catch (e) { toast(e.message); }
};
$('stop').onclick = async () => { await stopShare(); toast('Berbagi dihentikan'); };

// ---------- SOS dengan Jeda Pembatalan (FR-09, FR-10, FR-21 s.d. FR-23) ----------
const sos = $('sos');
let hold = null, countdown = null, lastAlert = null;
function cancelHold() { clearTimeout(hold); hold = null; sos.classList.remove('holding'); }
function beginHold(e) {
  e.preventDefault();
  if (hold || countdown) return;
  if (!requireLogin()) return;
  sos.classList.add('holding');
  hold = setTimeout(() => { cancelHold(); startCountdown(); }, 2000);
}
function showSosPanel(state, text) {
  $('sosPanel').hidden = false; $('sosText').textContent = text;
  $('sosCancel').hidden = state !== 'count'; $('sosSafe').hidden = state !== 'sent'; $('sosClose').hidden = state === 'count' || state === 'sent';
}
function startCountdown() {
  let n = 5;
  $('sosCount').textContent = n;
  showSosPanel('count', 'Sinyal darurat akan dikirim diam-diam. Tekan Batalkan bila tidak sengaja.');
  countdown = setInterval(async () => {
    n -= 1;
    if (n > 0) { $('sosCount').textContent = n; return; }
    clearInterval(countdown); countdown = null;
    $('sosCount').textContent = '…';
    try {
      const a = await api('/api/sos', { position });
      lastAlert = a;
      $('sosCount').textContent = '✓';
      showSosPanel('sent', `Sinyal Darurat Terkirim ke ${a.sentTo} kontak dan Pos Keamanan. Tanpa suara alarm.`);
    } catch (err) { $('sosCount').textContent = '!'; showSosPanel('error', 'Sinyal gagal dikirim: ' + err.message); }
  }, 1000);
}
$('sosCancel').onclick = () => { clearInterval(countdown); countdown = null; $('sosCount').textContent = '✕'; showSosPanel('cancelled', 'SOS dibatalkan. Tidak ada sinyal yang dikirim.'); };
$('sosSafe').onclick = async () => {
  try { const d = await api(`/api/sos/${lastAlert.id}/safe`, {}); $('sosCount').textContent = '🙂'; showSosPanel('safe', `Status Aman terkirim ke ${d.sentTo} kontak dan Pos Keamanan.`); lastAlert = null; }
  catch (err) { toast(err.message); }
};
$('sosClose').onclick = () => { $('sosPanel').hidden = true; };
sos.addEventListener('pointerdown', beginHold);
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) sos.addEventListener(ev, () => { if (hold) { cancelHold(); toast('Tahan tombol SOS selama 2 detik untuk mengirim sinyal darurat'); } });
sos.addEventListener('keydown', e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) beginHold(e); });
sos.addEventListener('keyup', cancelHold);
sos.addEventListener('contextmenu', e => e.preventDefault());

// ---------- Laporan Kondisi Jalur (FR-24 s.d. FR-31) ----------
async function loadReports() {
  try { road = await api('/api/reports'); draw(); } catch { /* coba lagi nanti */ }
}
setInterval(loadReports, 3000);   // NFR-07: tampil di pengguna lain ≤ 30 detik

function showReportForm() {
  const t = reportMode.type;
  openModal('Laporkan kondisi jalur', `<div class="types">${Object.entries(G.REPORT_TYPES).map(([k, v]) => `<button data-type="${k}" class="${k === t ? 'selected' : ''}">${v.icon} ${v.label}</button>`).join('')}</div>
    <p class="muted">Lokasi: ${reportMode.point ? 'titik yang dipilih di peta' : 'Posisi Anda saat ini'}</p>
    <button id="pickMap" class="full">Pilih titik di peta</button>
    <p id="repErr" class="err"></p>
    <button id="sendReport" class="primary" ${t ? '' : 'disabled'}>Kirim Laporan</button>`);
  $('modalBody').querySelectorAll('[data-type]').forEach(b => b.onclick = () => { reportMode.type = b.dataset.type; showReportForm(); });
  $('pickMap').onclick = () => { reportMode.pickOnMap = true; $('modal').close(); $('pickHint').hidden = false; };
  $('sendReport').onclick = async () => {
    try {
      await api('/api/reports', { type: reportMode.type, position: reportMode.point || position });
      reportMode = null; $('modal').close(); toast('Laporan terkirim'); await loadReports();
    } catch (err) { $('repErr').textContent = err.message; }
  };
}
$('reportBtn').onclick = () => { if (!requireLogin()) return; reportMode = { type: null, point: null, pickOnMap: false }; showReportForm(); };
// Menutup formulir dengan tombol Tutup membatalkan laporan (kecuali sedang memilih titik di peta).

function showReport(id) {
  const r = road.reports.find(x => x.id === id); if (!r) return;
  const left = Math.max(0, Math.round((r.expiresAt - road.serverTime) / 60000));
  openModal(`${r.icon} ${r.label}`, `<p>Dilaporkan ${new Date(r.createdAt).toLocaleTimeString('id-ID')} · ${r.count} laporan · ${r.normalCount} konfirmasi "Sudah Normal".<br>Berlaku sekitar ${Math.floor(left / 60)} jam ${left % 60} menit lagi.</p>
    <p class="muted">Identitas pelapor tidak ditampilkan.</p>
    <p id="cfErr" class="err"></p>
    <div class="actions"><button id="still" class="primary">Masih Ada</button><button id="normal" class="full">Sudah Normal</button></div>`);
  const confirm = async body => { if (!requireLogin()) return; try { const d = await api(`/api/reports/${id}/confirm`, body); $('modal').close(); toast(d.removed ? 'Laporan dihapus: kondisi sudah normal' : body.still ? 'Masa berlaku laporan diperpanjang 6 jam' : 'Konfirmasi "Sudah Normal" dicatat'); await loadReports(); } catch (err) { $('cfErr').textContent = err.message; } };
  $('still').onclick = () => confirm({ still: true });
  $('normal').onclick = () => confirm({ normal: true });
}

// ---------- mulai ----------
function renderAll() { renderAccount(); renderContacts(); draw(); }
(async () => {
  if (authToken) { try { me = await api('/api/me'); } catch { authToken = null; } }
  renderAll(); loadReports();
})();
