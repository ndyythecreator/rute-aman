'use strict';
// Halaman penerima tautan (tracking.html) dan dashboard petugas (security.html).
const $ = id => document.getElementById(id);
const tracking = document.body.dataset.view === 'tracking';
const time = t => new Date(t).toLocaleTimeString('id-ID');

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

async function refreshTracking() {
  const id = new URLSearchParams(location.search).get('id');
  if (!/^[a-f0-9]{48}$/.test(id || '')) { $('status').textContent = 'Tautan tidak valid.'; return false; }
  const r = await fetch('/api/share/' + id, { cache: 'no-store' });
  const d = await r.json();
  if (!r.ok) { $('status').textContent = d.error; $('trackMap').replaceChildren(); $('coords').textContent = ''; return r.status !== 404; }
  $('status').textContent = 'Berbagi aktif · tersisa ' + Math.max(0, Math.ceil((d.expires - Date.now()) / 1000)) + ' detik';
  const [x, y] = d.position;
  $('coords').textContent = `Posisi model: ${x}, ${y} m · diperbarui ${time(d.updated)}`;
  const xy = p => [65 + p[0], 185 - p[1]];
  let s = '';
  for (const [a, b, lit] of G.edges) {
    const [x1, y1] = xy(G.nodes[a]), [x2, y2] = xy(G.nodes[b]);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${lit ? '#7eae91' : '#cb5960'}" stroke-width="5" ${lit ? '' : 'stroke-dasharray="7 5"'}/>`;
  }
  s += `<circle cx="${65 + x}" cy="${185 - y}" r="10" fill="#2678d5" stroke="white" stroke-width="3"/>`;
  $('trackMap').innerHTML = s;
  return true;
}

async function refreshSecurity() {
  const [alerts, outbox] = await Promise.all([
    fetch('/api/alerts', { cache: 'no-store' }).then(r => r.json()),
    fetch('/api/outbox', { cache: 'no-store' }).then(r => r.json()),
  ]);
  $('status').textContent = alerts.length ? `${alerts.length} sinyal diterima` : 'Belum ada sinyal SOS.';
  $('alerts').replaceChildren(...alerts.map(a => {
    const box = el('article', 'alert ' + a.status);
    for (const t of [`${a.status === 'AMAN' ? '🟢 AMAN' : '🔴 DARURAT'} · ${a.userName} · #${a.id}`, `Diterima ${time(a.at)}${a.safeAt ? ' · aman ' + time(a.safeAt) : ''}`, `Posisi model: ${a.position.join(', ')} m · dikirim ke ${a.recipients} kontak`]) box.append(el('p', '', t));
    return box;
  }));
  $('outbox').replaceChildren(...outbox.map(m => {
    const box = el('div', 'msg ' + m.kind);
    box.append(el('b', '', `${m.kind} → ${m.toName} (${m.toPhone})`), el('div', '', m.text), el('small', '', time(m.at)));
    return box;
  }));
  return true;
}

async function loop() {
  let again = true;
  try { again = await (tracking ? refreshTracking() : refreshSecurity()); }
  catch { $('status').textContent = 'Koneksi gagal. Mencoba lagi…'; }
  if (again) setTimeout(loop, 1000);
}
loop();
