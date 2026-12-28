'use strict';
// Halaman penerima tautan lokasi (tracking.html) dan dashboard pos keamanan (security.html).
const $ = id => document.getElementById(id);
const tracking = document.body.dataset.view === 'tracking';
const jam = t => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const map = L.map('map', { zoomControl: true }).setView(LOKASI.pusat, 17);
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 20, subdomains: 'abcd', attribution: '© OpenStreetMap contributors © CARTO' }).addTo(map);
const dot = L.divIcon({ className: '', html: '<div class="mk-user"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
let marker = null, first = true;
const layer = L.layerGroup().addTo(map);

async function refreshTracking() {
  const id = new URLSearchParams(location.search).get('id');
  if (!/^[a-f0-9]{48}$/.test(id || '')) { $('status').textContent = 'Tautan tidak valid.'; return false; }
  const r = await fetch('/api/share/' + id, { cache: 'no-store' }); const d = await r.json();
  if (!r.ok) { $('status').className = 'err'; $('status').textContent = d.error; $('info').textContent = ''; if (marker) { map.removeLayer(marker); marker = null; } return r.status !== 404; }
  $('status').textContent = 'Berbagi lokasi aktif';
  $('info').textContent = `Diperbarui ${jam(d.updated)} · tautan berlaku ${Math.max(0, Math.ceil((d.expires - Date.now()) / 60000))} menit lagi`;
  if (!marker) marker = L.marker(d.position, { icon: dot }).addTo(map); else marker.setLatLng(d.position);
  if (first) { map.setView(d.position, 18); first = false; } else map.panTo(d.position);
  return true;
}
async function refreshSecurity() {
  const [alerts, outbox] = await Promise.all([fetch('/api/alerts', { cache: 'no-store' }).then(r => r.json()), fetch('/api/outbox', { cache: 'no-store' }).then(r => r.json())]);
  $('status').textContent = alerts.length ? `${alerts.length} sinyal diterima` : 'Belum ada sinyal SOS.';
  layer.clearLayers();
  $('alerts').replaceChildren(...alerts.map(a => {
    const box = el('div', 'alert ' + a.status);
    box.append(el('b', '', `${a.status === 'AMAN' ? '🟢 Sudah aman' : '🔴 DARURAT'} · ${a.userName}`), el('div', '', `Diterima ${jam(a.at)}${a.safeAt ? ' · aman ' + jam(a.safeAt) : ''} · ${a.recipients} kontak`));
    const link = el('a', 'link', 'Lihat di peta'); link.href = '#'; link.onclick = e => { e.preventDefault(); map.setView(a.position, 19); }; box.append(link);
    L.circleMarker(a.position, { radius: 9, color: '#fff', weight: 2, fillColor: a.status === 'AMAN' ? '#188038' : '#d93025', fillOpacity: 1 }).bindPopup(`${a.userName} · ${jam(a.at)}`).addTo(layer);
    return box;
  }));
  if (alerts.length && first) { map.setView(alerts[0].position, 18); first = false; }
  $('outbox').replaceChildren(...outbox.map(m => { const box = el('div', 'msg'); box.append(el('b', '', `${m.kind} → ${m.toName} (${m.toPhone})`), el('div', '', m.text), el('small', '', jam(m.at))); return box; }));
  return true;
}
async function loop() {
  let again = true;
  try { again = await (tracking ? refreshTracking() : refreshSecurity()); } catch { $('status').textContent = 'Koneksi gagal. Mencoba lagi…'; }
  if (again) setTimeout(loop, tracking ? 1000 : 2000);
}
loop();
