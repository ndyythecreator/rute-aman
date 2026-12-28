// Tes otomatis Rute Aman v2. Nama tes menyebut AC dari SRS v2.0.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../public/graph');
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

// ---- fitur v1 tetap berjalan ----
test('AC-03.1 rute memprioritaskan jalur terang', () => { const r = G.route('A', 'E'); assert.equal(r.dim, 0); });
test('AC-05.1 ambang Titik Buta 30 m', () => { assert.equal(G.dist([120, 30], G.blind), 30); });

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
  for (const [p, b] of [['/api/sos', { position: [0, 0] }], ['/api/share', { position: [0, 0], contactIds: [] }], ['/api/reports', { type: 'lampu', position: [0, 0] }]])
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
  const s = await call('/api/sos', { position: [10, 0] }, t);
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
  assert.equal((await call('/api/share', { position: [0, 0], contactIds: [] }, t)).data.error, 'Pilih minimal 1 kontak');
  const s = await call('/api/share', { position: [0, 0], contactIds: ids }, t);
  assert.equal(s.data.sentTo, 3);
  assert.equal((await call('/api/outbox')).data.filter(m => m.kind === 'LOKASI').length, 3);
  assert.equal((await call('/api/share/' + s.data.id, { owner: s.data.owner, stop: true })).status, 200);
  assert.equal((await call('/api/share/' + s.data.id)).status, 404);
}));

// ---- laporan kondisi jalur ----
test('AC-24.1, AC-26.1, AC-26.2, AC-31.1, AC-N08.1 laporan lampu mati: 1 belum redup, 2 akun jadi redup, ganda ditolak, tanpa identitas', () => withServer(async call => {
  const a = (await register(call, 1)).data.token, b = (await register(call, 2)).data.token;
  const pt = [180, 100];                    // ruas C-D (depan halte)
  const r1 = await call('/api/reports', { type: 'lampu', position: pt }, a);
  assert.equal(r1.status, 201);
  assert.deepEqual((await call('/api/reports')).data.dim, []);
  assert.equal((await call('/api/reports', { type: 'lampu', position: pt }, a)).data.error, 'Anda sudah melaporkan kondisi ini');
  await call('/api/reports', { type: 'lampu', position: pt }, b);
  const state = (await call('/api/reports')).data;
  assert.deepEqual(state.dim, ['C-D']);
  assert.equal(state.reports[0].count, 2);
  assert.ok(!JSON.stringify(state).includes('user1@'));   // identitas pelapor tidak ikut
}));
test('AC-27.1 ruas Jalan Putus dikecualikan dari rute', () => withServer(async call => {
  const a = (await register(call, 1)).data.token;
  await call('/api/reports', { type: 'putus', position: [60, 100] }, a);      // ruas B-C
  const state = (await call('/api/reports')).data;
  assert.deepEqual(state.blocked, ['B-C']);
  const r = G.route('A', 'D', { blocked: new Set(state.blocked) });
  assert.ok(!r.path.join('').includes('BC'));
}));
test('AC-28.1, AC-29.1, AC-30.1 Masih Ada, Sudah Normal, kedaluwarsa 6 jam', () => withServer(async call => {
  const a = (await register(call, 1)).data.token, b = (await register(call, 2)).data.token, c = (await register(call, 3)).data.token;
  const rep = (await call('/api/reports', { type: 'demo', position: [300, 100] }, a)).data;
  await call('/api/studio/advance', { hours: 3 });
  const still = (await call(`/api/reports/${rep.id}/confirm`, { still: true }, b)).data;
  assert.ok(still.expiresAt > rep.expiresAt);
  await call('/api/studio/advance', { hours: 5 });                             // 8 jam sejak kirim, 5 jam sejak konfirmasi
  assert.equal((await call('/api/reports')).data.reports.length, 1);
  await call('/api/studio/advance', { hours: 2 });                             // > 6 jam sejak konfirmasi
  assert.equal((await call('/api/reports')).data.reports.length, 0);
  const rep2 = (await call('/api/reports', { type: 'lampu', position: [300, 100] }, a)).data;
  await call(`/api/reports/${rep2.id}/confirm`, { normal: true }, b);
  assert.equal((await call(`/api/reports/${rep2.id}/confirm`, { normal: true }, c)).data.removed, true);
}));
test('AC-32.1 Radius Kedatangan 20 m', () => { assert.equal(G.ARRIVAL_RADIUS, 20); assert.ok(G.dist([250, 81], G.nodes.D) <= 20); });
