// Tes otomatis Rute Aman v2. Nama tes menyebut AC dari SRS v2.0.
const test = require('node:test');
const assert = require('node:assert/strict');
const MU = require('../public/map-utils');
const LOKASI = require('../public/data/lokasi');
const { createServer } = require('../server');

async function withServer(fn) {
  const server = createServer();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (path, body, token, method) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(base + path, { method: method || (body === undefined ? 'GET' : 'POST'), headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: await r.json() };
  };
  try { await fn(call, base); } finally { await new Promise(r => server.close(r)); }
}
const register = (call, n) => call('/api/register', { name: 'User' + n, email: `user${n}@contoh.ac.id`, phone: '0812345678' + n, password: 'rahasia123' });

// ---- penilaian rute (FR-03, FR-05, FR-27) ----
const P = LOKASI.pusat, H = LOKASI.tujuan.halte.posisi;
const lurus = [P, H];
const memutar = [P, [P[0], P[1] - 0.002], [H[0], H[1] - 0.002], H];
test('AC-03.1 rute yang melewati jalur redup dinilai kurang aman daripada rute memutar yang terang', () => {
  const zona = [{ posisi: [(P[0] + H[0]) / 2, (P[1] + H[1]) / 2], radius: 40, jenis: 'redup' }];
  const a = MU.nilaiRute(lurus, 150, zona), b = MU.nilaiRute(memutar, 400, zona);
  assert.ok(a.meterRedup > 0); assert.equal(b.meterRedup, 0); assert.ok(b.skor < a.skor);
});
test('AC-27.1 rute yang melewati laporan Jalan Putus ditandai terblokir', () => {
  const zona = [{ posisi: [(P[0] + H[0]) / 2, (P[1] + H[1]) / 2], radius: 40, jenis: 'blokir' }];
  assert.equal(MU.nilaiRute(lurus, 150, zona).terblokir, true);
  assert.equal(MU.nilaiRute(memutar, 400, zona).terblokir, false);
});
test('AC-05.1 jarak ke Titik Buta dihitung dalam meter', () => {
  const t = LOKASI.titikButa[0].posisi, dekat = [t[0] + 0.00025, t[1]];   // ±28 m ke utara
  const d = MU.jarak(dekat, t); assert.ok(d > 25 && d <= 30, String(d));
});
test('Petunjuk arah berbahasa Indonesia', () => {
  assert.equal(MU.petunjuk({ maneuver: { type: 'turn', modifier: 'right' }, name: 'Jalan Teuku Nyak Arief' }), 'Belok kanan ke Jalan Teuku Nyak Arief');
  assert.equal(MU.petunjuk({ maneuver: { type: 'arrive' } }), 'Tiba di tujuan');
});

// ---- akun ----
test('AC-12.1, AC-12.2, AC-N06.1 daftar akun, email ganda, kata sandi pendek', () => withServer(async call => {
  assert.equal((await register(call, 1)).status, 201);
  assert.equal((await register(call, 1)).data.error, 'Email sudah terdaftar');
  const short = await call('/api/register', { name: 'X', email: 'x@contoh.ac.id', phone: '081200000000', password: 'abc123' });
  assert.equal(short.data.error, 'Kata sandi minimal 8 karakter');
}));
test('AC-13.1, AC-14.1, AC-15.1 masuk, kata sandi salah, keluar', () => withServer(async call => {
  await register(call, 1);
  assert.equal((await call('/api/login', { email: 'user1@contoh.ac.id', password: 'salah12345' })).data.error, 'Email atau kata sandi salah');
  const ok = await call('/api/login', { email: 'user1@contoh.ac.id', password: 'rahasia123' });
  assert.equal(ok.status, 200);
  assert.equal((await call('/api/me', undefined, ok.data.token)).status, 200);
  await call('/api/logout', {}, ok.data.token);
  assert.equal((await call('/api/me', undefined, ok.data.token)).status, 401);
}));
test('AC-16.1 Mode Tamu tidak bisa SOS, bagikan lokasi, atau melapor', () => withServer(async call => {
  for (const [p, b] of [['/api/sos', { position: P }], ['/api/share', { position: P, contactIds: [] }], ['/api/reports', { type: 'lampu', position: [0, 0] }]])
    assert.equal((await call(p, b)).data.error, 'Masuk dulu untuk memakai fitur ini');
}));

// ---- kontak darurat ----
test('AC-17.1, AC-18.1, AC-19.1 tambah, batas 5, hapus kontak', () => withServer(async call => {
  const t = (await register(call, 1)).data.token;
  let last;
  for (let i = 0; i < 5; i++) last = await call('/api/contacts', { name: 'K' + i, phone: '08120000000' + i }, t);
  assert.equal(last.data.contacts.length, 5);
  assert.equal((await call('/api/contacts', { name: 'K6', phone: '081200000006' }, t)).data.error, 'Maksimal 5 Kontak Darurat');
  const del = await call('/api/contacts/' + last.data.contacts[0].id, undefined, t, 'DELETE');
  assert.equal(del.data.contacts.length, 4);
}));

// ---- SOS ----
test('AC-10.1, AC-23.1 SOS ke semua kontak + pos keamanan, lalu Status Aman', () => withServer(async call => {
  const t = (await register(call, 1)).data.token;
  for (const n of ['A', 'B', 'C']) await call('/api/contacts', { name: n, phone: '081211112222' }, t);
  const s = await call('/api/sos', { position: P }, t);
  assert.equal(s.data.sentTo, 3);
  let out = (await call('/api/outbox')).data;
  assert.equal(out.filter(m => m.kind === 'SOS').length, 4);   // 3 kontak + pos keamanan
  const safe = await call(`/api/sos/${s.data.id}/safe`, {}, t);
  assert.equal(safe.data.sentTo, 3);
  out = (await call('/api/outbox')).data;
  assert.equal(out.filter(m => m.kind === 'AMAN').length, 4);
}));

// ---- berbagi lokasi ----
test('AC-11.1, AC-11.2, AC-20.1 berbagi ke banyak kontak, minimal 1, dicabut saat selesai', () => withServer(async call => {
  const t = (await register(call, 1)).data.token;
  let c;
  for (const n of ['A', 'B', 'C', 'D']) c = await call('/api/contacts', { name: n, phone: '081211112222' }, t);
  const ids = c.data.contacts.slice(0, 3).map(x => x.id);
  assert.equal((await call('/api/share', { position: P, contactIds: [] }, t)).data.error, 'Pilih minimal 1 kontak');
  const s = await call('/api/share', { position: P, contactIds: ids }, t);
  assert.equal(s.data.sentTo, 3);
  assert.equal((await call('/api/outbox')).data.filter(m => m.kind === 'LOKASI').length, 3);
  assert.equal((await call('/api/share/' + s.data.id, { owner: s.data.owner, stop: true })).status, 200);
  assert.equal((await call('/api/share/' + s.data.id)).status, 404);
}));

// ---- laporan kondisi jalur ----
test('AC-24.1, AC-26.1, AC-26.2, AC-31.1, AC-N08.1 laporan lampu mati: 1 belum redup, 2 akun jadi redup, ganda ditolak, tanpa identitas', () => withServer(async call => {
  const a = (await register(call, 1)).data.token, b = (await register(call, 2)).data.token;
  const pt = LOKASI.titikRedup[0].posisi;
  const dekat = [pt[0] + 0.0001, pt[1]];      // ±11 m dari laporan pertama = titik yang sama
  const r1 = await call('/api/reports', { type: 'lampu', position: pt }, a);
  assert.equal(r1.status, 201);
  assert.equal((await call('/api/reports', { type: 'lampu', position: pt }, a)).data.error, 'Anda sudah melaporkan kondisi ini');
  assert.equal((await call('/api/reports')).data.zones.length, 0);
  await call('/api/reports', { type: 'lampu', position: dekat }, b);
  const state = (await call('/api/reports')).data;
  assert.equal(state.zones.length, 1); assert.equal(state.zones[0].jenis, 'redup');
  assert.equal(state.reports[0].count, 2);
  assert.ok(!JSON.stringify(state).includes('user1@'));   // identitas pelapor tidak ikut
}));
test('AC-27.1 ruas Jalan Putus dikecualikan dari rute', () => withServer(async call => {
  const a = (await register(call, 1)).data.token;
  const titik = [(P[0] + H[0]) / 2, (P[1] + H[1]) / 2];
  await call('/api/reports', { type: 'putus', position: titik }, a);
  const zones = (await call('/api/reports')).data.zones;
  assert.equal(zones[0].jenis, 'blokir');
  assert.equal(MU.nilaiRute(lurus, 150, zones).terblokir, true);
}));
test('AC-28.1, AC-29.1, AC-30.1 Masih Ada, Sudah Normal, kedaluwarsa 6 jam', () => withServer(async call => {
  const a = (await register(call, 1)).data.token, b = (await register(call, 2)).data.token, c = (await register(call, 3)).data.token;
  const rep = (await call('/api/reports', { type: 'demo', position: H }, a)).data;
  await call('/api/studio/advance', { hours: 3 });
  const still = (await call(`/api/reports/${rep.id}/confirm`, { still: true }, b)).data;
  assert.ok(still.expiresAt > rep.expiresAt);
  await call('/api/studio/advance', { hours: 5 });                             // 8 jam sejak kirim, 5 jam sejak konfirmasi
  assert.equal((await call('/api/reports')).data.reports.length, 1);
  await call('/api/studio/advance', { hours: 2 });                             // > 6 jam sejak konfirmasi
  assert.equal((await call('/api/reports')).data.reports.length, 0);
  const rep2 = (await call('/api/reports', { type: 'lampu', position: H }, a)).data;
  await call(`/api/reports/${rep2.id}/confirm`, { normal: true }, b);
  assert.equal((await call(`/api/reports/${rep2.id}/confirm`, { normal: true }, c)).data.removed, true);
}));
test('AC-32.1 posisi 15 m dari tujuan masuk Radius Kedatangan 20 m', () => { assert.ok(MU.jarak([H[0] + 0.000135, H[1]], H) <= 20); });
