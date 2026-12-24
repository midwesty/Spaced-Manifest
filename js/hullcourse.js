/* SPACED: Manifest — Hull Running's course as a road (v0.292). Pure geometry: no page code, no three.js, so the tests can drive it.
   Every stretch opens with a short shared approach to a stop line (STOP of the way in). Racers always stop on or before a line,
   never on a route nobody has picked yet, and steer from the line onto the route they chose. Roads go around the hull's corners
   and climb its deck steps from the outside, so nobody drives through the ship. Grid space: 1 a cell, a deck DHT high. */
(function (root) {
'use strict';
const DHT = 1.4, STOP = 0.2, MERGE = 0.24, SLOPE = 2.2, CORNER = 0.55;
const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
function curve(P, N, F) { const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + len(sub(P[i], P[i - 1]))); return { P, N, F: F || null, cum, len: cum[cum.length - 1] || 1e-6 }; }
function at(c, f) { f = Math.max(0, Math.min(1, f)); const d = f * c.len; let i = 1; while (i < c.cum.length - 1 && c.cum[i] < d) i++; const a = c.P[i - 1], b = c.P[i] || a, sg = (c.cum[i] - c.cum[i - 1]) || 1, k = Math.max(0, Math.min(1, (d - c.cum[i - 1]) / sg));
  let t = sub(c.P[Math.min(c.P.length - 1, i + 1)], c.P[Math.max(0, i - 2)]); if (len(t) < 1e-5) t = [1, 0, 0]; const n = norm(mix(c.N[i - 1], c.N[i] || c.N[i - 1], k)); t = norm(add(t, n, -dot(t, n))); return { p: mix(a, b, k), n, t }; }
// from A (standing on a surface facing nA) to B: straight if they share a side of the hull, around the corner if they don't
function across(A, nA, B, nB, s) { if (dot(nA, nB) > 0.5) return { p: mix(A, B, s), n: norm(mix(nA, nB, s)) };
  const K = add(A, nB, dot(sub(B, A), nB)), a = len(sub(K, A)), b = len(sub(B, K)), d = s * (a + b), off = d - a, p = d < a ? mix(A, K, a ? d / a : 1) : mix(K, B, b ? (d - a) / b : 1);
  const turn = Math.max(0, Math.min(1, (off + CORNER) / (2 * CORNER))), lift = Math.max(0, 1 - Math.abs(off) / CORNER) * 0.34; return { p: add(p, norm(add(nA, nB, 1)), lift), n: norm(mix(nA, nB, smooth(turn))) }; }
// how far out the hull reaches at a point, along the way you're facing (null: no hull there)
function surface(G, p, n) { if (!G) return null; const top = (x, z) => x < 0 || z < 0 || x >= G.W || z >= G.H ? -1 : G.top[z * G.W + x], bot = (x, z) => x < 0 || z < 0 || x >= G.W || z >= G.H ? 99 : G.bot[z * G.W + x];
  const ax = Math.abs(n[1]) > 0.9 ? 1 : Math.abs(n[2]) > 0.9 ? 2 : Math.abs(n[0]) > 0.9 ? 0 : -1; if (ax < 0) return null; const sg = n[ax] > 0 ? 1 : -1; let best = null; const R = 0.34;
  if (ax === 1) { for (const dx of [-R, 0, R]) for (const dz of [-R, 0, R]) { const x = Math.floor(p[0] + dx), z = Math.floor(p[2] + dz), v = sg > 0 ? top(x, z) : bot(x, z); if (sg > 0 ? v > 0 : v < 90) { const c = v * DHT * sg; if (best == null || c > best) best = c; } } }
  else { const W = ax === 2 ? G.H : G.W; for (const du of [-R, 0, R]) for (const dy of [-0.3, 0.3]) { const u = Math.floor(p[ax === 2 ? 0 : 2] + du), lv = (p[1] + dy) / DHT; for (let i = 0; i < W; i++) { const j = sg > 0 ? W - 1 - i : i, x = ax === 2 ? u : j, z = ax === 2 ? j : u; if (top(x, z) > lv && bot(x, z) < lv) { const c = (sg > 0 ? j + 1 : j) * sg; if (best == null || c > best) best = c; break; } } } }
  return best == null ? null : { ax, sg, c: best }; }
// lift a road clear of the plating, climbing each step from the outside
function clear(G, P, N) { if (!G) return; const req = P.map((p, i) => surface(G, p, N[i])), D = [0, 1, 2].map(ax => { const d = [0]; for (let i = 1; i < P.length; i++) { const v = sub(P[i], P[i - 1]); v[ax] = 0; d.push(d[i - 1] + len(v)); } return d; });
  P.forEach((p, i) => { const r = req[i]; if (!r) return; const d = D[r.ax]; let c = p[r.ax] * r.sg; for (let j = 0; j < P.length; j++) { const q = req[j]; if (q && q.ax === r.ax && q.sg === r.sg) c = Math.max(c, q.c - SLOPE * Math.abs(d[i] - d[j])); } p[r.ax] = c * r.sg; }); }
function soften(P, N, n) { for (let r = 0; r < n; r++) { const Q = P.map(p => p.slice()); for (let i = 1; i < P.length - 1; i++) { if (dot(N[i - 1], N[i + 1]) < 0.9) continue; P[i] = [0, 1, 2].map(k => (Q[i - 1][k] + 2 * Q[i][k] + Q[i + 1][k]) / 4); } } }
function fixTo(c, pin, end) { const d = sub(pin, end ? c.P[c.P.length - 1] : c.P[0]); if (len(d) < 1e-6) return c; const m = 10; for (let i = 0; i < m && i < c.P.length; i++) { const j = end ? c.P.length - 1 - i : i; c.P[j] = add(c.P[j], d, 1 - smooth(i / m)); } return curve(c.P, c.N, c.F); }
/* build(TR, paths): paths[key] = [[x, deck, z, nx, ny, nz]…]; key = stretch|way.
   → { STOP, N, line(si), road[key] (the stop line to the end), entry[key] (from the end of that route to the next line), spot(key, f) } */
function build(TR, paths) { const N = TR.stretches.length, G = TR.hull || null, raw = {}, road = {}, entry = {}, key = (s, w) => s.id + '|' + w.id;
  for (const s of TR.stretches) for (const w of s.ways) { const q = paths ? paths[key(s, w)] : w.path; raw[key(s, w)] = curve(q.map(p => [p[0], p[1] * DHT, p[2]]), q.map(p => norm([p[3], p[4], p[5]]))); }
  const main = s => raw[key(s, s.ways[0])];
  TR.stretches.forEach((s, si) => { const M = main(s), M2 = main(TR.stretches[(si + 1) % N]), l0 = at(M, STOP);
    for (const w of s.ways) { const c = raw[key(s, w)], n = 72, P = [], Nn = [], F = [];
      for (let i = 0; i <= n; i++) { const f = STOP + (1 - STOP) * i / n, a = at(M, f), b = at(c, f), q = w === s.ways[0] ? a : across(a.p, a.n, b.p, b.n, smooth((f - STOP) / MERGE)); P.push(q.p.slice()); Nn.push(q.n); F.push(f); }
      if (!w.air) soften(P, Nn, 2); P[0] = l0.p.slice(); clear(G, P, Nn); road[key(s, w)] = curve(P, Nn, F); }
    for (const w of s.ways) { const r = road[key(s, w)], e = { p: r.P[r.P.length - 1], n: r.N[r.N.length - 1] }, n = 30, P = [], Nn = [];
      for (let i = 0; i <= n; i++) { const f = STOP * i / n, b = at(M2, f), q = across(e.p, e.n, b.p, b.n, smooth(f / (STOP * 0.85))); P.push(q.p.slice()); Nn.push(q.n); }
      clear(G, P, Nn); entry[key(s, w)] = curve(P, Nn); } });
  // the lines themselves: every road into or out of one meets it exactly
  TR.stretches.forEach((s, si) => { const L = road[key(s, s.ways[0])], p0 = L.P[0], y = [p0]; for (const w of s.ways) y.push(road[key(s, w)].P[0]); const pr = TR.stretches[(si - 1 + N) % N]; for (const w of pr.ways) { const e = entry[key(pr, w)]; y.push(e.P[e.P.length - 1]); }
    const nn = L.N[0], best = y.reduce((a, b) => dot(b, nn) > dot(a, nn) ? b : a), pin = add(p0, nn, dot(sub(best, p0), nn)); const fix = (c, end) => fixTo(c, pin, end);
    for (const w of s.ways) road[key(s, w)] = fix(road[key(s, w)], false); for (const w of pr.ways) entry[key(pr, w)] = fix(entry[key(pr, w)], true); });
  // …and every way in starts exactly where its route ended, on whichever of the two sits further out from the hull
  for (const k in road) { const r = road[k], e = entry[k], a0 = r.P[r.P.length - 1], b0 = e.P[0]; if (len(sub(a0, b0)) < 1e-6) continue; const n = r.N[r.N.length - 1], pin2 = dot(b0, n) > dot(a0, n) ? b0 : a0; road[k] = fixTo(r, pin2, true); entry[k] = fixTo(e, pin2, false); }
  const spot = (k, f) => { const c = road[k]; let i = 0; while (i < c.F.length - 1 && c.F[i] < f) i++; return at(c, c.cum[i] / c.len); };
  const frac = (k, f) => { const c = road[k]; let i = 0; while (i < c.F.length - 1 && c.F[i] < f) i++; return c.cum[i] / c.len; };
  /* where a racer is: u counts stretches from the start line; routeOf(si) = the route they ran on that stretch (null if none yet) */
  const pos = (u, routeOf) => { const uu = (((u + STOP) % N) + N) % N, si = Math.floor(uu + 1e-9), f = uu - si, s = TR.stretches[si];
    if (f >= STOP - 1e-7) { const id = routeOf(si), w = s.ways.find(x => x.id === id) || s.ways[0]; return at(road[key(s, w)], (f - STOP) / (1 - STOP)); }
    const p = TR.stretches[(si - 1 + N) % N], id = routeOf((si - 1 + N) % N), w = p.ways.find(x => x.id === id) || p.ways[0]; return at(entry[key(p, w)], f / STOP); };
  return { STOP, DHT, N, road, entry, raw, spot, frac, pos, line: si => at(road[key(TR.stretches[si], TR.stretches[si].ways[0])], 0) }; }
const API = { build, at, STOP, DHT };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HULLCOURSE = API;
})(typeof window !== 'undefined' ? window : globalThis);
