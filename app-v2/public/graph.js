// Jaringan jalan skematik (satuan: meter model) + perhitungan rute.
// Dipakai di browser (window.G) dan di server/tes (require).
(function (root) {
  const nodes = {
    A: [0, 0], B: [0, 100], C: [120, 100], D: [250, 100], E: [250, 0], F: [120, 0],
    G: [120, -100], H: [250, -100], I: [0, -100], J: [370, 100], K: [370, 0], L: [370, -100],
  };
  // [simpul1, simpul2, terang?]  (1 = Rute Terang, 0 = Jalur Redup)
  const edges = [
    ['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'E', 1], ['A', 'F', 0], ['F', 'E', 0],
    ['F', 'G', 0], ['A', 'I', 1], ['I', 'G', 1], ['G', 'H', 1], ['H', 'E', 1], ['D', 'J', 1],
    ['J', 'K', 1], ['K', 'L', 1], ['L', 'H', 1], ['E', 'K', 0], ['C', 'F', 1],
  ];
  const destinations = {
    halte: { node: 'D', name: 'Halte Gedung Pertamina' },
    kosan: { node: 'L', name: 'Area kosan sekitar kampus' },
    spbu: { node: 'K', name: 'SPBU bp Teuku Nyak Arief' },
  };
  const havens = [
    { node: 'B', name: 'Pos Satpam Universitas Pertamina', hours: 'Belum diverifikasi' },
    { node: 'K', name: 'SPBU bp Teuku Nyak Arief', hours: 'Belum diverifikasi' },
    { node: 'I', name: 'Warung Sinabung', hours: 'Belum diverifikasi' },
  ];
  const blind = [120, 0];               // Titik Buta (FR-05)
  const BLIND_RADIUS = 30;              // radius peringatan 25–30 m
  const ARRIVAL_RADIUS = 20;            // Radius Kedatangan (FR-32)
  const REPORT_TYPES = {
    lampu: { label: 'Lampu Mati', icon: '💡', blocks: false },
    putus: { label: 'Jalan Putus', icon: '🚧', blocks: true },
    demo: { label: 'Demo/Kerumunan', icon: '📢', blocks: true },
    bencana: { label: 'Bencana', icon: '🌊', blocks: true },
  };

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const edgeKey = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

  function nearest(p) {
    return Object.keys(nodes).sort((a, b) => dist(p, nodes[a]) - dist(p, nodes[b]))[0];
  }

  // Ruas jalur terdekat dari sebuah titik (untuk Laporan Kondisi Jalur).
  function nearestEdge(p) {
    let best = null;
    for (const [a, b] of edges) {
      const [x1, y1] = nodes[a], [x2, y2] = nodes[b];
      const len2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const t = Math.max(0, Math.min(1, ((p[0] - x1) * (x2 - x1) + (p[1] - y1) * (y2 - y1)) / len2));
      const proj = [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
      const d = dist(p, proj);
      if (!best || d < best.d) best = { key: edgeKey(a, b), d, point: proj.map(Math.round) };
    }
    return best;
  }

  // Status efektif sebuah ruas: terang/redup, setelah memperhitungkan laporan (FR-26).
  function isLit(a, b, dimSet) {
    const e = edges.find(x => edgeKey(x[0], x[1]) === edgeKey(a, b));
    if (!e) return false;
    if (dimSet && dimSet.has(edgeKey(a, b))) return false;
    return !!e[2];
  }

  // Dijkstra. Ruas redup berbobot 5x (FR-03). brightOnly = hanya ruas terang (FR-06).
  // blocked = ruas yang dikecualikan karena Jalan Putus/Demo/Bencana (FR-27).
  function route(start, end, opts = {}) {
    const { brightOnly = false, dim = null, blocked = null } = opts;
    const queue = new Set(Object.keys(nodes)), cost = {}, prev = {};
    for (const n of queue) cost[n] = Infinity;
    cost[start] = 0;
    while (queue.size) {
      const u = [...queue].sort((a, b) => cost[a] - cost[b])[0];
      queue.delete(u);
      if (!Number.isFinite(cost[u]) || u === end) break;
      for (const [a, b] of edges) {
        const v = a === u ? b : b === u ? a : null;
        if (!v || !queue.has(v)) continue;
        if (blocked && blocked.has(edgeKey(a, b))) continue;
        const lit = isLit(a, b, dim);
        if (brightOnly && !lit) continue;
        const alt = cost[u] + dist(nodes[u], nodes[v]) * (lit ? 1 : 5);
        if (alt < cost[v]) { cost[v] = alt; prev[v] = u; }
      }
    }
    if (!Number.isFinite(cost[end])) return null;
    const path = [end];
    while (path[0] !== start) path.unshift(prev[path[0]]);
    let meters = 0, dimMeters = 0;
    for (let i = 1; i < path.length; i++) {
      const d = dist(nodes[path[i - 1]], nodes[path[i]]);
      meters += d;
      if (!isLit(path[i - 1], path[i], dim)) dimMeters += d;
    }
    return { path, meters, dim: dimMeters };
  }

  const api = { nodes, edges, destinations, havens, blind, BLIND_RADIUS, ARRIVAL_RADIUS, REPORT_TYPES,
    dist, edgeKey, nearest, nearestEdge, isLit, route };
  if (typeof module !== 'undefined') module.exports = api; else root.G = api;
})(globalThis);
