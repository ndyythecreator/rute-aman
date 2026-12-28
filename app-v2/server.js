// Rute Aman v2 — server demo lokal (Node.js tanpa dependensi).
// Semua data disimpan di memori dan hilang saat server dimatikan.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const MU = require('./public/map-utils.js');

const REPORT_TYPES = {
  lampu: { label: 'Lampu Mati', icon: '💡', blocks: false },
  putus: { label: 'Jalan Putus', icon: '🚧', blocks: true },
  demo: { label: 'Demo/Kerumunan', icon: '📢', blocks: true },
  bencana: { label: 'Bencana', icon: '🌊', blocks: true },
};
const SAME_PLACE = 30;               // laporan dalam 30 m dianggap titik yang sama (FR-31)

const HOUR = 60 * 60 * 1000;
const SHARE_TTL = 15 * 60 * 1000;   // tautan berbagi lokasi maks. 15 menit
const REPORT_TTL = 6 * HOUR;        // masa berlaku Laporan Kondisi Jalur (FR-28, FR-30)
const MAX_CONTACTS = 5;             // FR-18
const LAMP_THRESHOLD = 2;           // FR-26: 2 akun berbeda
const NORMAL_THRESHOLD = 2;         // FR-29: 2 akun berbeda
const MIN_PASSWORD = 8;             // NFR-06

function createServer() {
  // ---------- penyimpanan memori ----------
  let clockOffset = 0;                      // hanya untuk kontrol studio "majukan waktu"
  const now = () => Date.now() + clockOffset;
  const users = new Map();                  // id -> {id,name,email,phone,salt,hash,contacts:[]}
  const sessions = new Map();               // token -> userId
  const shares = new Map();                 // id -> {owner,userId,position,expires,updated,recipients}
  const alerts = [];                        // sinyal SOS yang diterima pos keamanan
  const outbox = [];                        // simulasi Layanan Pengiriman Pesan
  const reports = new Map();                // id -> laporan teragregasi per (ruas, jenis)

  const token = (n = 24) => crypto.randomBytes(n).toString('hex');
  const hashPassword = (password, salt) => crypto.scryptSync(password, salt, 32).toString('hex');
  // Posisi = [lintang, bujur]
  const validPos = p => Array.isArray(p) && p.length === 2 && p.every(n => typeof n === 'number' && Number.isFinite(n)) &&
    Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;

  function send(kind, to, text) {           // pesan keluar ke kontak / pos keamanan
    outbox.push({ id: token(6), kind, toName: to.name, toPhone: to.phone || '-', text, at: now() });
    if (outbox.length > 300) outbox.shift();
  }

  function cleanup() {
    const t = now();
    for (const [id, s] of shares) if (s.expires <= t) shares.delete(id);
    for (const [id, r] of reports) if (r.expiresAt <= t) reports.delete(id);   // FR-30
  }

  // Zona dari laporan aktif: zona redup (FR-26) dan zona yang dihindari rute (FR-27).
  function roadState() {
    const zones = [];
    for (const r of reports.values()) {
      if (r.type === 'lampu' && r.reporters.size >= LAMP_THRESHOLD) zones.push({ reportId: r.id, posisi: r.point, radius: 40, jenis: 'redup' });
      if (REPORT_TYPES[r.type].blocks) zones.push({ reportId: r.id, posisi: r.point, radius: 40, jenis: 'blokir' });
    }
    return { zones };
  }

  // Data laporan untuk publik: tanpa identitas pelapor (NFR-08).
  const publicReport = r => ({
    id: r.id, type: r.type, label: REPORT_TYPES[r.type].label, icon: REPORT_TYPES[r.type].icon,
    point: r.point, createdAt: r.createdAt, expiresAt: r.expiresAt,
    count: r.reporters.size, normalCount: r.normal.size,
  });

  // ---------- util HTTP ----------
  function json(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  }
  async function readBody(req) {
    let s = '';
    for await (const chunk of req) { s += chunk; if (s.length > 8192) throw new Error('Payload terlalu besar'); }
    return JSON.parse(s || '{}');
  }
  function currentUser(req) {
    const m = (req.headers.authorization || '').match(/^Bearer ([a-f0-9]{48})$/);
    const id = m && sessions.get(m[1]);
    return id ? users.get(id) : null;
  }
  const profile = u => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, contacts: u.contacts });
  const NEED_LOGIN = { error: 'Masuk dulu untuk memakai fitur ini' };   // FR-16

  const FILES = ['index.html', 'tracking.html', 'security.html', 'app.js', 'map-utils.js', 'viewer.js', 'styles.css', 'data/lokasi.js',
    'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/images/marker-icon.png', 'vendor/leaflet/images/marker-icon-2x.png', 'vendor/leaflet/images/marker-shadow.png', 'vendor/leaflet/images/layers.png', 'vendor/leaflet/images/layers-2x.png'];
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };

  return http.createServer(async (req, res) => {
    try {
      cleanup();
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname, m = req.method;
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (m === 'POST' && req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)
        return json(res, 403, { error: 'Origin tidak diizinkan' });
      const user = currentUser(req);

      // ===== Akun (FR-12 s.d. FR-15, NFR-06) =====
      if (p === '/api/register' && m === 'POST') {
        const b = await readBody(req);
        const name = String(b.name || '').trim(), email = String(b.email || '').trim().toLowerCase();
        const phone = String(b.phone || '').trim(), password = String(b.password || '');
        if (!name || !/^\S+@\S+\.\S+$/.test(email) || !phone) return json(res, 400, { error: 'Lengkapi nama, email, dan nomor ponsel' });
        if (password.length < MIN_PASSWORD) return json(res, 400, { error: 'Kata sandi minimal 8 karakter' });
        if ([...users.values()].some(u => u.email === email)) return json(res, 409, { error: 'Email sudah terdaftar' });
        const salt = token(8);
        const u = { id: token(8), name, email, phone, salt, hash: hashPassword(password, salt), contacts: [] };
        users.set(u.id, u);
        const t = token(); sessions.set(t, u.id);
        return json(res, 201, { token: t, user: profile(u) });
      }
      if (p === '/api/login' && m === 'POST') {
        const b = await readBody(req);
        const email = String(b.email || '').trim().toLowerCase();
        const u = [...users.values()].find(x => x.email === email);
        const ok = u && crypto.timingSafeEqual(Buffer.from(hashPassword(String(b.password || ''), u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
        if (!ok) return json(res, 401, { error: 'Email atau kata sandi salah' });   // FR-14
        const t = token(); sessions.set(t, u.id);
        return json(res, 200, { token: t, user: profile(u) });
      }
      if (p === '/api/logout' && m === 'POST') {
        const tk = (req.headers.authorization || '').replace('Bearer ', '');
        sessions.delete(tk);
        return json(res, 200, { ok: true });
      }
      if (p === '/api/me' && m === 'GET') return user ? json(res, 200, profile(user)) : json(res, 401, NEED_LOGIN);

      // ===== Kontak Darurat (FR-17 s.d. FR-19) =====
      if (p === '/api/contacts' && m === 'POST') {
        if (!user) return json(res, 401, NEED_LOGIN);
        const b = await readBody(req);
        const name = String(b.name || '').trim(), phone = String(b.phone || '').trim();
        if (!name || !/^[0-9+\- ]{8,16}$/.test(phone)) return json(res, 400, { error: 'Isi nama dan nomor ponsel yang valid' });
        if (user.contacts.length >= MAX_CONTACTS) return json(res, 409, { error: 'Maksimal 5 Kontak Darurat' });
        const c = { id: token(6), name, phone };
        user.contacts.push(c);
        return json(res, 201, { contacts: user.contacts });
      }
      const cm = p.match(/^\/api\/contacts\/([a-f0-9]{12})$/);
      if (cm && m === 'DELETE') {
        if (!user) return json(res, 401, NEED_LOGIN);
        user.contacts = user.contacts.filter(c => c.id !== cm[1]);
        return json(res, 200, { contacts: user.contacts });
      }

      // ===== SOS (FR-10, FR-23) — jeda pembatalan 5 detik ada di sisi klien (FR-21, FR-22) =====
      if (p === '/api/sos' && m === 'POST') {
        if (!user) return json(res, 401, NEED_LOGIN);
        const b = await readBody(req);
        if (!validPos(b.position)) return json(res, 400, { error: 'Posisi demo tidak valid' });
        const a = { id: token(6), userName: user.name, position: b.position, at: now(), status: 'DARURAT', safeAt: null,
          recipients: user.contacts.map(c => ({ name: c.name, phone: c.phone })) };
        alerts.push(a); if (alerts.length > 100) alerts.shift();
        const text = `[SOS] ${user.name} membutuhkan bantuan. Lokasi https://www.openstreetmap.org/?mlat=${b.position[0]}&mlon=${b.position[1]}#map=19/${b.position[0]}/${b.position[1]}, ${new Date(a.at).toLocaleTimeString('id-ID')}.`;
        for (const c of a.recipients) send('SOS', c, text);
        send('SOS', { name: 'Pos Keamanan Kampus' }, text);
        return json(res, 201, { id: a.id, at: a.at, sentTo: a.recipients.length });
      }
      const sm = p.match(/^\/api\/sos\/([a-f0-9]{12})\/safe$/);
      if (sm && m === 'POST') {
        if (!user) return json(res, 401, NEED_LOGIN);
        const a = alerts.find(x => x.id === sm[1]);
        if (!a) return json(res, 404, { error: 'Sinyal tidak ditemukan' });
        a.status = 'AMAN'; a.safeAt = now();
        const text = `[AMAN] ${user.name} menyatakan sudah aman (${new Date(a.safeAt).toLocaleTimeString('id-ID')}).`;
        for (const c of a.recipients) send('AMAN', c, text);
        send('AMAN', { name: 'Pos Keamanan Kampus' }, text);
        return json(res, 200, { ok: true, sentTo: a.recipients.length });
      }
      if (p === '/api/alerts' && m === 'GET') return json(res, 200, alerts.slice().reverse().map(a => ({ id: a.id, userName: a.userName, position: a.position, at: a.at, status: a.status, safeAt: a.safeAt, recipients: a.recipients.length })));
      if (p === '/api/outbox' && m === 'GET') return json(res, 200, outbox.slice().reverse());

      // ===== Berbagi lokasi ke banyak kontak (FR-11, FR-20) =====
      if (p === '/api/share' && m === 'POST') {
        if (!user) return json(res, 401, NEED_LOGIN);
        const b = await readBody(req);
        if (!validPos(b.position)) return json(res, 400, { error: 'Posisi demo tidak valid' });
        const chosen = user.contacts.filter(c => Array.isArray(b.contactIds) && b.contactIds.includes(c.id));
        if (!chosen.length) return json(res, 400, { error: 'Pilih minimal 1 kontak' });
        const id = token(), owner = token(), expires = now() + SHARE_TTL;
        shares.set(id, { owner, userId: user.id, position: b.position, expires, updated: now(), recipients: chosen.length });
        const link = `${b.origin || ''}/tracking.html?id=${id}`;
        for (const c of chosen) send('LOKASI', c, `${user.name} membagikan lokasi perjalanannya: ${link}`);
        return json(res, 201, { id, owner, expires, sentTo: chosen.length });
      }
      const shm = p.match(/^\/api\/share\/([a-f0-9]{48})$/);
      if (shm) {
        const s = shares.get(shm[1]);
        if (!s) return json(res, 404, { error: 'Sesi perjalanan telah berakhir dan data lokasi telah dihapus' });
        if (m === 'GET') return json(res, 200, { position: s.position, expires: s.expires, updated: s.updated });
        if (m === 'POST') {
          const b = await readBody(req);
          if (b.owner !== s.owner) return json(res, 403, { error: 'Tidak diizinkan' });
          if (b.stop) { shares.delete(shm[1]); return json(res, 200, { stopped: true }); }   // FR-20
          if (!validPos(b.position)) return json(res, 400, { error: 'Posisi tidak valid' });
          s.position = b.position; s.updated = now();
          return json(res, 200, { ok: true });
        }
      }

      // ===== Laporan Kondisi Jalur (FR-24 s.d. FR-31, NFR-08) =====
      if (p === '/api/reports' && m === 'GET') return json(res, 200, { reports: [...reports.values()].map(publicReport), ...roadState(), serverTime: now() });
      if (p === '/api/reports' && m === 'POST') {
        if (!user) return json(res, 401, NEED_LOGIN);
        const b = await readBody(req);
        if (!REPORT_TYPES[b.type]) return json(res, 400, { error: 'Jenis laporan tidak dikenal' });
        if (!validPos(b.position)) return json(res, 400, { error: 'Lokasi laporan tidak valid' });
        let r = [...reports.values()].find(x => x.type === b.type && MU.jarak(x.point, b.position) <= SAME_PLACE);
        if (r && r.reporters.has(user.id)) return json(res, 409, { error: 'Anda sudah melaporkan kondisi ini' });   // FR-31
        if (!r) {
          r = { id: token(6), type: b.type, point: b.position.map(n => Math.round(n * 1e6) / 1e6), createdAt: now(), expiresAt: 0, reporters: new Set(), normal: new Set() };
          reports.set(r.id, r);
        }
        r.reporters.add(user.id);
        r.expiresAt = now() + REPORT_TTL;
        return json(res, 201, publicReport(r));
      }
      const rm = p.match(/^\/api\/reports\/([a-f0-9]{12})\/confirm$/);
      if (rm && m === 'POST') {
        if (!user) return json(res, 401, NEED_LOGIN);
        const r = reports.get(rm[1]);
        if (!r) return json(res, 404, { error: 'Laporan sudah tidak aktif' });
        const b = await readBody(req);
        if (b.still) { r.expiresAt = now() + REPORT_TTL; return json(res, 200, publicReport(r)); }   // FR-28
        if (b.normal) {                                                                              // FR-29
          r.normal.add(user.id);
          if (r.normal.size >= NORMAL_THRESHOLD) { reports.delete(r.id); return json(res, 200, { removed: true }); }
          return json(res, 200, publicReport(r));
        }
        return json(res, 400, { error: 'Pilih Masih Ada atau Sudah Normal' });
      }

      // ===== Kontrol studio: majukan waktu untuk menguji kedaluwarsa 6 jam (FR-30) =====
      if (p === '/api/studio/advance' && m === 'POST') {
        const b = await readBody(req);
        const hours = Math.min(24, Math.max(0, Number(b.hours) || 0));
        clockOffset += hours * HOUR; cleanup();
        return json(res, 200, { serverTime: now(), offsetHours: clockOffset / HOUR });
      }

      // ===== File statis =====
      if (m !== 'GET') return json(res, 404, { error: 'Tidak ditemukan' });
      const name = p === '/' ? 'index.html' : p.slice(1);
      if (!FILES.includes(name)) return json(res, 404, { error: 'Tidak ditemukan' });
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)], 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(path.join(__dirname, 'public', name)));
    } catch (e) {
      json(res, 400, { error: 'Permintaan gagal' });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '127.0.0.1', () => console.log(`Rute Aman v2: http://127.0.0.1:${port} — Ctrl+C untuk berhenti`));
}
module.exports = { createServer };
