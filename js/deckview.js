/* SPACED: Manifest — the deck diorama (v0.4). Angled, cel-shaded city-builder view of a deck.
   Reads the simulation; all building goes through SIM actions in ui.js. Crew walk to their duty rooms. */
(function (root) {
'use strict';
const T = root.THREE;
const ok = !!(root.V3D && root.V3D.ok);
const calm = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const CELL = 2, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DEPT = { command: 0xc98a2e, helm: 0xd9a85a, flight: 0xb5562b, engineering: 0x8a7550, life_support: 0x4f8a84, agriculture: 0x6e8a4a, husbandry: 0x8a6e4a,
  medical: 0xa8504a, science: 0x6a5a8a, fabrication: 0x7a7a6a, logistics: 0x5a6a7a, galley: 0xa8783a, security: 0x5a4a4a, education: 0x4a6a8a, comms: 0x3a7a8a, eva: 0x6a6a6a, culture: 0x8a5a7a };
let gm = null; const MATS = {};
const toon = c => MATS[c] || (MATS[c] = new T.MeshToonMaterial({ color: c, gradientMap: gm || (gm = (() => { const t = new T.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })()) }));
const glow = c => MATS['g' + c] || (MATS['g' + c] = new T.MeshBasicMaterial({ color: c }));
let INK = null; const ink = () => INK || (INK = new T.MeshBasicMaterial({ color: 0x06070a, side: T.BackSide }));
const BOX = ok ? new T.BoxGeometry(1, 1, 1) : null;
function add(p, geo, m, x, y, z, ol) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); p.add(o); if (ol) { const k = new T.Mesh(geo, ink()); k.scale.setScalar(ol); o.add(k); } return o; }
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex();
function sprite(text, warn) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  let fs = 60; x.font = '700 ' + fs + 'px system-ui,sans-serif'; while (x.measureText(text).width > 460 && fs > 26) { fs -= 4; x.font = '700 ' + fs + 'px system-ui,sans-serif'; }
  const tw = x.measureText(text).width; x.fillStyle = warn ? 'rgba(90,20,10,.85)' : 'rgba(11,10,9,.8)'; x.beginPath(); (x.roundRect ? x.roundRect(256 - tw / 2 - 18, 22, tw + 36, 84, 16) : x.rect(256 - tw / 2 - 18, 22, tw + 36, 84)); x.fill();
  x.fillStyle = warn ? '#ffd0c4' : '#f1e6d0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(5.6, 1.4, 1); s.renderOrder = 10; return s;
}
function tiles(cells, h, m, y, wx, wz, scale) {
  const im = new T.InstancedMesh(BOX, m, Math.max(1, cells.length)); im.count = cells.length; const d = new T.Object3D();
  cells.forEach(([x, z], i) => { d.position.set(wx(x), y, wz(z)); d.scale.set(CELL * (scale || 0.98), h, CELL * (scale || 0.98)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.instanceMatrix.needsUpdate = true; return im;
}
/* v0.97: a tenant's storefront. The company's two colours, a style (neon, corporate, industrial, ramshackle, exotic), props for
   what it sells, and a sign of abstract glyphs (no words). The Handbook and the tenant list say the style in words. */
function storefront(g, r, wx, wz, SIM) {
  const l = SIM.leaseActive().find(q => q.room === r.uid), c = l && SIM.leaseCo(l.co); if (!c || !r.cells.length) return;
  const open = !SIM.roomOpen || SIM.roomOpen(r), c0 = open ? new T.Color(c.colors[0]).getHex() : new T.Color(c.colors[0]).multiplyScalar(0.25).getHex(), c1 = new T.Color(c.colors[1]).getHex(), cells = r.cells, h = hstrDV(c.id);   // v0.100: signs go dark when the shop is closed
  const cx = cells.reduce((a, q) => a + wx(q[0]), 0) / cells.length, cz = cells.reduce((a, q) => a + wz(q[1]), 0) / cells.length, minz = Math.min(...cells.map(q => wz(q[1]))) - CELL / 2 + 0.3;
  const lit = x => open ? glow(x) : toon(x), front = c.style === 'neon' ? lit(c0) : toon(c0), body = toon(c1);
  add(g, new T.BoxGeometry(Math.min(3.2, cells.length * 1.2), 1.2, 0.15), body, cx, 1.7, minz, 1.04);   // sign board
  for (let i = 0; i < 4; i++) { const k = (h >> (i * 3)) & 7, x = cx - 1.05 + i * 0.7;   // glyphs: shapes, never letters
    const geo = k % 4 === 0 ? new T.CircleGeometry(0.2, 12) : k % 4 === 1 ? new T.CircleGeometry(0.22, 3) : k % 4 === 2 ? new T.PlaneGeometry(0.34, 0.34) : new T.RingGeometry(0.1, 0.22, 10);
    const m = new T.Mesh(geo, lit(c0)); m.position.set(x, 1.7 + ((k & 4) ? 0.15 : -0.1), minz + 0.09); m.rotation.z = (k & 1) ? 0.4 : 0; g.add(m); }
  if (c.style === 'neon') { add(g, new T.BoxGeometry(Math.min(3.3, cells.length * 1.2 + 0.1), 0.05, 0.05), lit(c0), cx, 2.33, minz); add(g, new T.BoxGeometry(Math.min(3.3, cells.length * 1.2 + 0.1), 0.05, 0.05), lit(c0), cx, 1.07, minz); }
  else if (c.style === 'corporate') add(g, new T.BoxGeometry(Math.min(3.4, cells.length * 1.25), 0.1, 0.4), toon(0xeeeeee), cx, 2.35, minz);
  else if (c.style === 'industrial') for (const s of [-1, 1]) add(g, new T.BoxGeometry(0.12, 2.3, 0.12), toon(0x5a5a5a), cx + s * Math.min(1.6, cells.length * 0.6), 1.15, minz, 1.04);
  else if (c.style === 'ramshackle') { const b = add(g, new T.BoxGeometry(1.6, 0.12, 0.08), toon(0x7a5a3a), cx - .3, 2.35, minz); b.rotation.z = 0.12; }
  else if (c.style === 'exotic') for (const s of [-1, 1]) add(g, new T.SphereGeometry(0.28, 10, 8), front, cx + s * Math.min(1.5, cells.length * 0.55), 2.3, minz);
  add(g, new T.BoxGeometry(Math.min(2.8, cells.length * 1.0), 0.8, 0.5), front, cx, 0.5, minz + 0.6, 1.04);   // counter
  const each = f => cells.forEach(([x, y], i) => f(wx(x), wz(y), i)), b = c.biz;
  each((x, z, i) => { if (i === 0) return; const y0 = 0.2;
    if (b === 'bar' || b === 'diner' || b === 'spa') { add(g, new T.CylinderGeometry(0.35, 0.35, 0.5, 10), body, x, y0 + .25, z, 1.05); add(g, new T.CylinderGeometry(0.12, 0.12, 0.45, 8), toon(c0), x + .5, y0 + .22, z); }
    else if (b === 'retail' || b === 'pawn') { for (const s of [-0.3, 0.3]) add(g, new T.BoxGeometry(1.2, 0.12, 0.35), body, x, y0 + 0.4 + (s + .3) * 1.2, z + .2, 1.05); add(g, new T.BoxGeometry(0.2, 0.2, 0.2), glow(c0), x, y0 + .6, z + .2); }
    else if (b === 'clinic' || b === 'clone_parts') { add(g, new T.BoxGeometry(1.1, 0.35, 0.55), toon(0xd9d2c4), x, y0 + .2, z); add(g, new T.CylinderGeometry(0.25, 0.25, 1.0, 10), glow(c0), x + .5, y0 + .5, z - .3); }
    else if (b === 'vending' || b === 'arcade') { add(g, new T.BoxGeometry(0.6, 1.4, 0.5), body, x, y0 + .7, z, 1.05); add(g, new T.BoxGeometry(0.45, 0.5, 0.02), glow(c0), x, y0 + 1.0, z + .26); }
    else if (b === 'creatures') { add(g, new T.BoxGeometry(0.9, 0.7, 0.9), new T.MeshBasicMaterial({ color: c0, wireframe: true }), x, y0 + .35, z); add(g, new T.SphereGeometry(0.18, 8, 6), toon(0x7be36a), x, y0 + .2, z); }
    else if (b === 'fertilizer') for (let k = 0; k < 3; k++) add(g, new T.SphereGeometry(0.28, 8, 6), toon(0x8a6a3a), x - .3 + k * .3, y0 + .2 + (k === 1 ? .3 : 0), z, 1.05);
    else if (b === 'school') add(g, new T.BoxGeometry(0.8, 0.5, 0.5), body, x, y0 + .25, z, 1.05);
    else add(g, new T.BoxGeometry(1.0, 0.6, 0.5), body, x, y0 + .3, z, 1.05); });
}
function hstrDV(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function props(g, type, cells, col, wx, wz) {
  const cx = cells.reduce((a, c) => a + wx(c[0]), 0) / cells.length, cz = cells.reduce((a, c) => a + wz(c[1]), 0) / cells.length;
  const each = f => cells.forEach(([x, y], i) => f(wx(x), wz(y), i));
  const dark = toon(0x2e2a26), metal = toon(0x8a8f86);
  switch (type) {
    case 'arboretum': each((x, z, i) => { add(g, new T.CylinderGeometry(0.12, 0.15, 0.6, 6), toon(0x6a4a2a), x + (i % 2 ? .4 : -.3), 0.5, z + .2); add(g, new T.ConeGeometry(0.55, 1.2, 8), toon(i % 3 ? 0x5f9a48 : 0x7fb055), x + (i % 2 ? .4 : -.3), 1.3, z + .2, 1.06); }); break;
    case 'hydroponics': case 'aquaculture': each((x, z) => { for (let r = -1; r <= 1; r++) add(g, new T.BoxGeometry(1.6, 0.35, 0.3), toon(type === 'aquaculture' ? 0x3a8aa8 : 0x6fb04a), x, 0.35, z + r * 0.55); }); break;
    case 'quarters': each((x, z, i) => { add(g, new T.BoxGeometry(1.5, 1.0 + (i % 2) * 0.4, 1.5), toon(col), x, 0.65, z, 1.04); add(g, new T.BoxGeometry(1.52, 0.12, 1.52), glow(0xf0a63a), x, 0.85, z); }); break;
    case 'residence': each((x, z, i) => { add(g, new T.BoxGeometry(1.55, 0.95 + (i % 3) * 0.25, 1.4), toon([0x8a6a52, 0x6a7a8a, 0x7a8a5a][i % 3]), x, 0.62, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.62, 0.06), toon(0x3a2a20), x - .35, 0.45, z + .72); add(g, new T.BoxGeometry(0.4, 0.3, 0.05), glow(0xffd48a), x + .35, 0.75, z + .72); if (i % 2) add(g, new T.SphereGeometry(0.16, 7, 5), toon(0x5f9a48), x + .35, 0.42, z + .85); }); break;   // v0.304: front doors, lit windows, a plant or two
    case 'wardroom': each((x, z, i) => { const c = [0xc87a4a, 0x4a8a9a, 0x7fb055, 0x9a5a7a][i % 4]; for (const y of [0.3, 0.85]) add(g, new T.BoxGeometry(1.3, 0.22, 0.6), toon(c), x, y, z - .5, 1.04); add(g, new T.CylinderGeometry(0.5, 0.5, 0.04, 14), toon(0xe0c070), x, 0.16, z + .35); add(g, new T.BoxGeometry(0.2, 0.2, 0.2), toon(0xe0564a), x - .15, 0.28, z + .35); add(g, new T.SphereGeometry(0.13, 8, 6), toon(0x4a8ae0), x + .2, 0.3, z + .45); }); break;   // v0.305: bright bunks, a rug and toys
    case 'guest_cabin': each((x, z, i) => { for (const k of [-.42, .42]) { add(g, new T.BoxGeometry(0.62, 0.35, 1.3), toon(0xe8e0d0), x + k, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.62, 0.1, 0.8), toon(i % 2 ? 0x3a7a8a : 0xa8504a), x + k, 0.62, z + .22); } add(g, new T.BoxGeometry(0.16, 0.5, 0.3), toon(0x6a4a2a), x, 0.45, z - .5); add(g, new T.SphereGeometry(0.1, 7, 5), glow(0xffe08a), x, 0.82, z - .5); }); break;
    case 'lounge': case 'mess_hall': case 'commons': each((x, z) => { add(g, new T.CylinderGeometry(0.4, 0.4, 0.5, 10), toon(0x3a2a20), x, 0.4, z, 1.06); add(g, new T.SphereGeometry(0.12, 8, 6), glow(0xff8a3a), x, 0.8, z); }); break;
    case 'lease_shop': each((x, z, i) => { if (i === 0) add(g, new T.BoxGeometry(1.6, 0.9, 0.5), dark, x, 0.5, z - .5, 1.04); }); break;
    case 'visitor_terminal': each((x, z, i) => { add(g, new T.BoxGeometry(1.4, 0.06, 1.4), toon(0x3e4a52), x, 0.24, z); add(g, new T.BoxGeometry(0.3, 0.06, 1.2), glow(i % 2 ? 0xf0a63a : 0x4fc2b2), x + .55, 0.28, z); if (i === 0) { add(g, new T.BoxGeometry(1.2, 0.8, 0.4), metal, x, 0.6, z - .5, 1.04); add(g, new T.BoxGeometry(0.9, 0.3, 0.05), glow(0x9fe6ff), x, 1.15, z - .3); } }); break;
    case 'contractor_quarters': each((x, z, i) => { add(g, new T.BoxGeometry(1.4, 0.9, 0.6), toon(0x4a4f3a), x, 0.55, z - .35, 1.04); add(g, new T.BoxGeometry(0.5, 1.4, 0.4), metal, x + .45, 0.8, z + .4, 1.04); add(g, new T.BoxGeometry(0.08, 0.08, 0.3), glow(0xff6b4a), x + .45, 1.3, z + .62); }); break;
    case 'galley': each((x, z) => { add(g, new T.BoxGeometry(1.5, 0.6, 0.6), metal, x, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.05, 0.3), glow(0xff8a3a), x, 0.72, z); }); break;
    case 'robotics_bay': each((x, z, i) => { if (i % 3 === 0) { add(g, new T.BoxGeometry(0.7, 1.3, 0.25), metal, x, 0.65, z - .6, 1.04); add(g, new T.BoxGeometry(0.5, 0.06, 0.04), glow(0x4fc2b2), x, 1.1, z - .47); } else if (i % 3 === 1) { add(g, new T.BoxGeometry(1.3, 0.55, 0.6), dark, x, 0.35, z - .3, 1.04); add(g, new T.CylinderGeometry(0.05, 0.05, 0.6, 6), toon(0xf0a63a), x + .4, 0.9, z - .3); } else add(g, new T.CylinderGeometry(0.5, 0.5, 0.06, 16), glow(0x2c5f5a), x, 0.06, z); }); break;
    case 'medbay': each((x, z) => { add(g, new T.BoxGeometry(1.2, 0.35, 0.6), toon(0xd9d2c4), x, 0.35, z); add(g, new T.BoxGeometry(0.25, 0.25, 0.05), glow(0xff6b4a), x, 0.9, z - .6); }); break;
    case 'cryo_bay': each((x, z) => { add(g, new T.CylinderGeometry(0.35, 0.35, 1.5, 10), toon(0x1d3a3a), x - .4, 0.8, z, 1.05); add(g, new T.CylinderGeometry(0.35, 0.35, 1.5, 10), toon(0x1d3a3a), x + .4, 0.8, z, 1.05); add(g, new T.BoxGeometry(1.4, 0.06, 0.2), glow(0x4fc2b2), x, 1.6, z); }); break;
    case 'reactor': add(g, new T.CylinderGeometry(1.2, 1.5, 2.4, 16), metal, cx, 1.3, cz, 1.04); add(g, new T.CylinderGeometry(0.6, 0.6, 2.6, 14), glow(0x7af0ff), cx, 1.4, cz); break;
    case 'bridge': add(g, new T.BoxGeometry(cells.length > 3 ? 3.6 : 2, 0.6, 0.8), dark, cx, 0.4, cz, 1.04); add(g, new T.BoxGeometry(2.2, 0.06, 0.5), glow(0xf0a63a), cx, 0.74, cz); add(g, new T.CylinderGeometry(0.3, 0.35, 0.8, 10), metal, cx, 0.5, cz + 1.2, 1.05); break;
    case 'ai_core': add(g, new T.SphereGeometry(0.9, 16, 12), glow(0x4fc2b2), cx, 1.4, cz); add(g, new T.TorusGeometry(1.2, 0.1, 8, 24), glow(0xf0a63a), cx, 1.4, cz).rotation.x = Math.PI / 2; break;
    case 'water_reclaimer': case 'water_reservoir': each((x, z) => add(g, new T.CylinderGeometry(0.6, 0.6, 1.6, 14), toon(0x3a6a8a), x, 0.9, z, 1.04)); break;
    case 'air_scrubber': each((x, z) => { add(g, new T.CylinderGeometry(0.6, 0.6, 0.3, 16), metal, x, 1.0, z, 1.05); add(g, new T.CylinderGeometry(0.45, 0.45, 0.32, 16), glow(0x4fc2b2), x, 1.0, z); }); break;
    case 'quartermaster': case 'commissary': case 'swap_meet': each((x, z, i) => add(g, new T.BoxGeometry(0.8, 0.8, 0.8), toon(i % 2 ? 0xb5562b : 0x6e7a6a), x + (i % 2 ? .3 : -.3), 0.5, z, 1.05)); break;
    case 'workshop': case 'fabricator': case 'mining_bay': each((x, z) => { add(g, new T.BoxGeometry(1.5, 0.6, 0.7), dark, x, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.4, 0.4), metal, x - .3, 0.9, z); }); break;
    case 'lab': case 'xeno_lab': case 'mutation_lab': each((x, z, i) => { add(g, new T.BoxGeometry(1.4, 0.6, 0.6), toon(0xd9d2c4), x, 0.4, z); add(g, new T.CylinderGeometry(0.15, 0.15, 0.5, 8), glow(i % 2 ? 0xb48ad8 : 0x8fd18a), x, 1.0, z); }); break;
    case 'hangar': add(g, new T.BoxGeometry(2.6, 0.8, 1.2), toon(0xb5562b), cx, 0.6, cz, 1.04); add(g, new T.ConeGeometry(0.6, 1.1, 8), toon(0xb5562b), cx + 1.8, 0.6, cz, 1.04).rotation.z = -Math.PI / 2; break;
    case 'power_storage': each((x, z) => { add(g, new T.BoxGeometry(0.7, 1.4, 0.7), dark, x, 0.8, z, 1.05); add(g, new T.BoxGeometry(0.5, 0.1, 0.05), glow(0xffd24a), x, 1.2, z + .36); }); break;
    case 'lift': add(g, new T.CylinderGeometry(0.7, 0.7, 3.2, 12), toon(0x4f534e), cx, 1.6, cz, 1.05); add(g, new T.TorusGeometry(0.75, 0.08, 6, 20), glow(0xf0a63a), cx, 2.6, cz).rotation.x = Math.PI / 2; break;
    default: each((x, z, i) => { if (i % 2 === 0) add(g, new T.BoxGeometry(1.0, 0.6, 0.8), dark, x, 0.4, z, 1.04); });
  }
}

/* v0.190: room life. Working rooms get their own little motion (data/room_fx.json); rooms in trouble get one look everywhere:
   greyed out, cracks, a pulsing ⚠ and erratic orange sparks. Everything moves from the clock, so nothing piles up. */
const FXG = { p: null, c: null };
const UI_FX = () => !(root.UI_DEBUG && root.UI_DEBUG.settings && root.UI_DEBUG.settings.roomFx === false);
function fxRoom(list, g, r, state, RF, wx, wz, cx, cz) {
  const cells = r.cells.slice(0, 4), H = c => parseInt(String(c || '#ffffff').slice(1), 16), P = FXG.p || (FXG.p = new T.BoxGeometry(0.1, 0.1, 0.1));
  const part = (c, op) => { const m = new T.Mesh(P, new T.MeshBasicMaterial({ color: H(c), transparent: true, opacity: op == null ? 0.8 : op, depthWrite: false })); g.add(m); return m; };
  if (state === 'ok') for (const e of (RF.rooms[r.type] || [])) { const spots = e.each ? cells.map(([x, y]) => [wx(x), wz(y)]) : [[cx, cz]];
    for (const [x, z] of spots) {
      if (['bubbles', 'steam', 'smoke', 'dust', 'weld'].includes(e.k)) { const n = e.k === 'dust' ? 5 : 4, ps = []; for (let i = 0; i < n; i++) { const m = part(e.c, e.k === 'smoke' || e.k === 'steam' ? 0.5 : 0.8); if (e.k === 'steam' || e.k === 'smoke') m.scale.setScalar(1.8); ps.push(m); } list.push({ k: e.k, ps, x, z, y: e.y || 0.5, h: e.h || 1, ph: (x * 7 + z * 3) % 5 }); }
      else if (e.k === 'fan' || e.k === 'spin') { const q = new T.Group(); q.position.set(x, e.y || 1, z); g.add(q); const rr = e.r || 0.5;
        if (e.k === 'fan') for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.BoxGeometry(rr * 1.9, 0.03, 0.12), new T.MeshBasicMaterial({ color: H(e.c) })); b.rotation.y = i * Math.PI / 3; q.add(b); }
        else { const tr = new T.Mesh(new T.TorusGeometry(rr, 0.05, 5, 24, Math.PI * 1.4), new T.MeshBasicMaterial({ color: H(e.c) })); tr.rotation.x = Math.PI / 2; q.add(tr); }
        list.push({ k: e.k, q, sp: e.k === 'fan' ? 6 : 0.8 }); }
      else if (e.k === 'screen') { const m = new T.Mesh(new T.BoxGeometry(0.5, 0.02, 0.3), new T.MeshBasicMaterial({ color: H(e.c), transparent: true, opacity: 0.9 })); m.position.set(x, e.y || 0.8, z); g.add(m); list.push({ k: 'screen', m, ph: x }); }
      else if (e.k === 'arcs') { const pts = []; for (let i = 0; i <= 5; i++) pts.push(new T.Vector3((i - 2.5) * 0.12, (i % 2 ? 0.1 : -0.1), 0)); const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: H(e.c) })); l.position.set(x, e.y || 1.2, z + 0.4); g.add(l); list.push({ k: 'arcs', m: l, ph: x + z }); } } }
  if (state === 'damaged' || state === 'broken') { const TR = RF.trouble || {};
    for (const [x, y] of r.cells) { const gr = new T.Mesh(new T.BoxGeometry(CELL * 0.96, 0.02, CELL * 0.96), new T.MeshBasicMaterial({ color: 0x55585c, transparent: true, opacity: TR.greyOpacity || 0.45, depthWrite: false })); gr.position.set(wx(x), 0.24, wz(y)); g.add(gr); }
    for (const [x, y] of cells) { const pts = [], ox = wx(x), oz = wz(y); for (let i = 0; i < 6; i++) pts.push(new T.Vector3(ox - 0.8 + i * 0.32, 0.27, oz + (i % 2 ? 0.25 : -0.2) + ((x + y + i) % 3) * 0.08)); g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x0a0a0a }))); }
    const ps = []; for (let i = 0; i < (state === 'broken' ? 6 : 3); i++) ps.push(part(TR.sparkC || '#ff9a2a', 1)); list.push({ k: 'trouble', ps, x: cx, z: cz, ph: cx * 3 + cz });
    const wn = sprite('⚠', true); wn.scale.set(1.5, 1.5, 1); wn.position.set(cx, 2.2, cz); g.add(wn); list.push({ k: 'warn', m: wn }); }
  if (state === 'nopower') for (const [x, y] of r.cells) { const gr = new T.Mesh(new T.BoxGeometry(CELL * 0.96, 0.02, CELL * 0.96), new T.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.55, depthWrite: false })); gr.position.set(wx(x), 0.24, wz(y)); g.add(gr); }
  if (state === 'sealed') for (const [x, y] of r.cells) for (let i = -1; i <= 1; i++) { const st = new T.Mesh(new T.BoxGeometry(CELL * 0.9, 0.03, 0.16), new T.MeshBasicMaterial({ color: i ? 0xf0c020 : 0x111111 })); st.rotation.y = Math.PI / 4; st.position.set(wx(x) + i * 0.35, 0.26, wz(y) + i * 0.35); g.add(st); }
}
function fxTick(list, t, still) {
  for (const f of list) {
    if (f.ps && f.k !== 'trouble') f.ps.forEach((m, i) => { if (still) { m.visible = i === 0; m.position.set(f.x, f.y + f.h * 0.4, f.z); return; } m.visible = true; const sp = f.k === 'dust' ? 0.08 : f.k === 'weld' ? 0.9 : 0.25, u = (t * sp + i / f.ps.length + f.ph) % 1;
      const wob = f.k === 'dust' ? Math.sin(t * 0.7 + i * 2 + f.ph) * 0.5 : f.k === 'weld' ? (i - 1.5) * 0.15 * u * 3 : Math.sin(t * 2 + i) * 0.08;
      m.position.set(f.x + wob + (i - f.ps.length / 2) * 0.12, f.y + (f.k === 'weld' ? Math.sin(u * Math.PI) * 0.4 : u * f.h), f.z + (f.k === 'dust' ? Math.cos(t * 0.5 + i) * 0.4 : 0)); m.material.opacity = (f.k === 'steam' || f.k === 'smoke' ? 0.5 : 0.85) * (1 - u); if (f.k === 'weld') m.visible = Math.sin(t * 9 + f.ph) > 0.2; });
    else if (f.k === 'fan' || f.k === 'spin') f.q.rotation.y = still ? 0 : t * f.sp;
    else if (f.k === 'screen') f.m.material.opacity = still ? 0.9 : 0.65 + 0.3 * Math.abs(Math.sin(t * 2.3 + f.ph) * Math.sin(t * 0.7));
    else if (f.k === 'arcs') f.m.visible = still || (t * 1.2 + f.ph) % 2 < 0.35;   // a steady, tidy beat
    else if (f.k === 'trouble') f.ps.forEach((m, i) => { const burst = Math.sin(t * 3.1 + f.ph + i) * Math.sin(t * 7.3 + i * 2) > 0.55; m.visible = !still && burst; if (m.visible) m.position.set(f.x + Math.sin(t * 13 + i * 5) * 0.7, 0.4 + Math.abs(Math.sin(t * 11 + i)) * 0.9, f.z + Math.cos(t * 17 + i * 3) * 0.7); });
    else if (f.k === 'warn') { const k = still ? 1 : 0.9 + Math.abs(Math.sin(t * 3)) * 0.3; f.m.scale.set(1.5 * k, 1.5 * k, 1); } } }

/* Overlays: one value per room, shown as a color plus words (never color alone). Shared with the flat plan and the lists. */
function lerpHex(a, b, t) { t = Math.max(0, Math.min(1, t)); const c = (s) => [(a >> s) & 255, (b >> s) & 255]; let o = 0; for (const sh of [16, 8, 0]) { const [x, y] = c(sh); o |= Math.round(x + (y - x) * t) << sh; } return o; }
function cbHex(c) {   // v0.199: colour-blind friendly overlays: greens become blue, reds become orange
  const m = typeof document !== 'undefined' && document.body && (document.body.classList.contains('cb-rg') ? 'rg' : document.body.classList.contains('cb-by') ? 'by' : ''); if (!m) return c;
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  if (m === 'rg') { if (g > r && g > b) return (Math.round(r * 0.3) << 16) | (Math.round(g * 0.65) << 8) | Math.max(b, g); if (r > g * 1.5 && r > b) return (r << 16) | (Math.round(r * 0.62) << 8) | 0x20; return c; }
  if (b > r && b > g) return (Math.round(b * 0.25) << 16) | (Math.round(b * 0.8) << 8) | Math.round(b * 0.75); if (g > r && g > b) return (Math.round(g * 0.2) << 16) | (Math.round(g * 0.75) << 8) | Math.round(g * 0.7); return c;
}
function overlayInfo(kind, r, S, D, SIM) { const o = overlayInfo0(kind, r, S, D, SIM); if (o && o.col != null) o.col = cbHex(o.col); return o; }
function overlayInfo0(kind, r, S, D, SIM) {
  const tier = (D.upgrades.tiers[(r.mk || 1) - 1]) || D.upgrades.tiers[0];
  if (kind === 'access') { const ok = SIM.isLinked(r) && !r.sealedIn; return { col: ok ? 0x5ad17a : 0xd9472b, text: ok ? 'reachable' : r.sealedIn ? 'sealed in' : 'cut off' }; }
  if (kind === 'condition') { const c = r.cond; return { col: c < 30 ? 0xd9472b : lerpHex(0xe0a03a, 0x5ad17a, (c - 30) / 70), text: Math.round(c) + '%' }; }
  if (kind === 'staffing') { const ds = D.duties.filter(d => d.room === r.type).map(d => d.id); if (!ds.length) return { col: 0x6a6e6a, text: 'no staff needed' };
    const n = SIM.working().filter(p => ds.includes(p.duty)).length, sl = SIM.slots(r.type); return { col: !n ? 0x6a6e6a : lerpHex(0xe0a03a, 0x5ad17a, n / Math.max(1, sl)), text: n + ' of ' + sl + ' places' }; }
  if (kind === 'power') { const pw = D.room[r.type].power * (D.room[r.type].power < 0 ? r.size * tier.power : 1); return { col: pw > 0 ? 0x4fc2b2 : pw === 0 ? 0x6a6e6a : lerpHex(0xc9b07a, 0xd9762a, -pw / 6), text: (pw > 0 ? '+' : '') + Math.round(pw * 10) / 10 + ' power' }; }
  if (kind === 'heat') { const h = D.shipStats.rooms[r.type] || {}; const v = (h.heat || 0) * r.size * tier.power - (h.cool || 0) * r.size; return { col: v > 0 ? lerpHex(0xd9a05a, 0xd9472b, v / 12) : v < 0 ? 0x4f8ac2 : 0x6a6e6a, text: v > 0 ? '+' + Math.round(v * 10) / 10 + ' heat' : v < 0 ? Math.round(-v * 10) / 10 + ' cooling' : 'no heat' }; }
  if (kind === 'upgrades') { const nt = r.up ? D.upgrades.tiers[r.up - 1] : null; return { col: r.up ? 0xf0a63a : [0x8a8f86, 0x4fc2b2, 0xd9a85a][(r.mk || 1) - 1], text: tier.label + (nt ? ' → ' + nt.label + ' ' + Math.round((r.upProg || 0) / SIM.upgradeNeed(r) * 100) + '%' : '') }; }
  if (kind === 'exposure') { const fs = SIM.exposureOf(r), L = { e: 'nose', w: 'stern', n: 'port', s: 'starboard', top: 'top', bottom: 'underside' }; return { col: !fs.length ? 0x5ad17a : fs.length === 1 ? 0xe0a03a : 0xd9472b, text: fs.length ? 'outer: ' + fs.map(f => L[f]).join(', ') : 'inner (sheltered)' }; }
  return null;
}
function create(container, opts) {
  opts = opts || {};
  if (!ok) return null;
  const R = new T.WebGLRenderer({ antialias: true }); R.setPixelRatio(window.GFXPR ? window.GFXPR() : Math.min(devicePixelRatio || 1, 2)); R.setClearColor(0x0b1120);
  const cv = R.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.display = 'block'; cv.style.width = '100%'; cv.style.touchAction = 'none';
  const wrap = document.createElement('div'); wrap.className = 'dvwrap'; wrap.appendChild(cv); container.appendChild(wrap); cv.addEventListener('webglcontextlost', () => { cv.dataset.lost = '1'; }); cv.addEventListener('webglcontextrestored', () => { delete cv.dataset.lost; });
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xffe2b8, 1.2); sun.position.set(-20, 40, 18); scene.add(sun); scene.add(new T.AmbientLight(0x56648a, 0.65));
  { const p = []; for (let i = 0; i < 700; i++) p.push((Math.random() - .5) * 400, -30 - Math.random() * 60, (Math.random() - .5) * 400);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xf4ead2, size: 1.4, sizeAttenuation: false }))); }
  const cam = new T.PerspectiveCamera(38, 1, 0.5, 1500);
  const C = { tx: 4, tz: 0, yaw: Math.PI * 0.12, yawGoal: Math.PI * 0.12, dist: 46 };
  const FXL = root.FX ? root.FX.layer(scene, { scale: 2 }) : null, alertLight = new T.AmbientLight(0xff2a1a, 0); scene.add(alertLight);   // v0.51: events inside
  let fpsL = 0, FXL2 = [], alarmUntil = -1, lastSnd = {}, lastFp = null, ringW = null, rt = 0, S = null, D = null, SIM = null, DI = 0, deck = new T.Group(), ghost = new T.Group(), sig = '', walkers = [], crit = [], ctime = 0, alive = true, raf = 0;
  scene.add(deck); scene.add(ghost);
  let W = 32, H = 20; const wx = x => (x + 0.5) * CELL - W * CELL / 2, wz = y => (y + 0.5) * CELL - H * CELL / 2;
  function size() { const host = cv.parentElement || container, par = wrap.parentElement || container, fill = par.classList && (par.classList.contains('minihost') || par.classList.contains('roomcam') || (par.id === 'deckhost' && document.body.classList.contains('photomode'))); const w = host.clientWidth || 360, h = fill ? Math.max(100, par.clientHeight || 200) : Math.round(Math.min(Math.max(innerHeight * 0.5, 300), 600)); R.setSize(w, h, false); cv.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function rebuild() {
    const fc = FP.on && FP.mode !== 'ride' && W ? fpCell() : null;
    const dk = S.decks[DI]; W = dk.w; H = dk.h; computeDoors(dk);
    scene.remove(deck); deck = new T.Group(); scene.add(deck); FXL2 = [];
    const open = [], sealed = [], corr = [], dead = [], edges = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = dk.hull[y * W + x]; if (!v) continue;
      if (dk.corr[y * W + x]) (SIM.corridorLive(x, y, DI) ? corr : dead).push([x, y]); else (v === 2 ? sealed : open).push([x, y]);
      for (const [a, b, ex, ez, sw, sd] of [[1, 0, .5, 0, .2, 1], [-1, 0, -.5, 0, .2, 1], [0, 1, 0, .5, 1, .2], [0, -1, 0, -.5, 1, .2]]) {
        const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H || !dk.hull[ny * W + nx]) edges.push([wx(x) + ex * CELL, wz(y) + ez * CELL, sw, sd]);
      }
    }
    deck.add(tiles(open, 0.3, toon(0x3a3632), -0.15, wx, wz)); deck.add(tiles(sealed, 0.3, toon(0x1a1816), -0.15, wx, wz));
    deck.add(tiles(corr, 0.32, toon(0x5d625c), -0.13, wx, wz)); deck.add(tiles(corr, 0.02, glow(0xf0a63a), 0.04, wx, wz, 0.18));
    deck.add(tiles(dead, 0.32, toon(0x4a3a34), -0.13, wx, wz)); deck.add(tiles(dead, 0.02, glow(0x8a3a2a), 0.04, wx, wz, 0.18));
    const wm = new T.InstancedMesh(BOX, toon(0x8a8f86), Math.max(1, edges.length)); wm.count = edges.length; const d = new T.Object3D();
    edges.forEach(([x, z, sw, sd], i) => { d.position.set(x, 0.55, z); d.scale.set(sw * CELL + (sw < 1 ? 0 : 0.2), 1.4, sd * CELL + (sd < 1 ? 0 : 0.2)); d.updateMatrix(); wm.setMatrixAt(i, d.matrix); });
    wm.instanceMatrix.needsUpdate = true; deck.add(wm); wm.userData.hullWall = 1;
    { const hc = []; for (let i = 0; i < dk.hull.length; i++) if (dk.hull[i]) hc.push([i % W, (i / W) | 0]); const ceil = tiles(hc, 0.1, toon(0x2b2e33), 3.05, wx, wz, 1.02); ceil.userData.ceil = 1; ceil.visible = false; deck.add(ceil); }
    sealed.forEach(([x, y]) => { if ((x + y) % 2 === 0) add(deck, new T.BoxGeometry(CELL * 0.9, 0.04, 0.12), glow(0x6d4a1c), wx(x), 0.02, wz(y)).rotation.y = Math.PI / 4; });
    // the deck below, as a faint layer
    const below = S.decks[SIM.deckBelow(DI)];
    if (below) { const bc = []; for (let i = 0; i < below.hull.length; i++) if (below.hull[i]) bc.push([i % W, (i / W) | 0]);
      deck.add(tiles(bc, 0.2, new T.MeshBasicMaterial({ color: 0x4fc2b2, transparent: true, opacity: 0.08, depthWrite: false }), -7, wx, wz)); }
    // windows: glass panes in room walls; ones facing space glow brighter
    for (const w of (S.windows || [])) if (w.deck === DI) {
      const [a, b] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[w.side], out = SIM.windowFacing(w.x, w.y, w.side, DI) === 'outside';
      const p = add(deck, BOX, new T.MeshBasicMaterial({ color: out ? 0x9fe6ff : 0x6fb8c8, transparent: true, opacity: out ? 0.95 : 0.7 }), wx(w.x) + a * CELL * 0.5, 0.62, wz(w.y) + b * CELL * 0.5);
      p.scale.set(a ? 0.2 : CELL * 0.62, 0.5, b ? 0.2 : CELL * 0.62);
    }
    // through-hull rooms: their outside piece shows on the wall (hazard-striped) or as a hatch ring on the floor/ceiling
    for (const p of (S.parts || [])) if (p.room && p.deck === DI) {
      const sd = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[p.face];
      if (sd) { for (let k = -1; k <= 1; k++) { const seg = add(deck, BOX, glow(k === 0 ? 0x1e1f1e : 0xe0c03a), wx(p.x) + sd[0] * CELL * 0.5 + (sd[1] ? k * CELL * 0.28 : 0), 0.5, wz(p.y) + sd[1] * CELL * 0.5 + (sd[0] ? k * CELL * 0.28 : 0)); seg.scale.set(sd[0] ? 0.26 : CELL * 0.28, 0.7, sd[1] ? 0.26 : CELL * 0.28); } }
      else { const ring = add(deck, new T.TorusGeometry(0.55, 0.1, 6, 20), glow(0xe0c03a), wx(p.x), 0.4, wz(p.y)); ring.rotation.x = Math.PI / 2; }
    }
    // lift shafts waiting for a stop on this deck
    for (const sh of (S.shafts || [])) if (!S.rooms.some(r => r.shaft === sh.id && (r.deck || 0) === DI)) {
      const ring = add(deck, new T.TorusGeometry(0.7, 0.07, 6, 20), new T.MeshBasicMaterial({ color: 0xf0a63a, transparent: true, opacity: 0.6 }), wx(sh.x), 0.25, wz(sh.y)); ring.rotation.x = Math.PI / 2;
      const lab = sprite('Lift stop waiting'); lab.scale.set(4.4, 1.1, 1); lab.position.set(wx(sh.x), 1.6, wz(sh.y)); deck.add(lab);
    }
    for (const r of S.rooms) {
      if ((r.deck || 0) !== DI) continue;
      const def = D.room[r.type], mod = D.ship.modules[r.type]; if (!def || !mod) continue;
      const v = mod.variants.find(x => x.id === r.variant) || mod.variants[0], fin = D.ship.finishes.find(f => f.id === r.finish) || D.ship.finishes[0];
      const OV = opts.overlay && opts.overlay(), ov = OV && r.built ? overlayInfo(OV, r, S, D, SIM) : null;
      const base = DEPT[def.dept] || 0x777777, shut = !ov && r.built && SIM.roomOpen && SIM.roomHours && SIM.roomHours(r) && SIM.roomHours(r) !== 'always' && !SIM.roomOpen(r), col0 = ov ? ov.col : fin.tint ? mix(base, fin.tint, 0.55) : base, col = shut ? new T.Color(col0).multiplyScalar(0.45).getHex() : col0, linked = SIM.isLinked(r);   // v0.157: closed places go dim
      const g = new T.Group(); deck.add(g);
      const cx = r.cells.reduce((a, c) => a + wx(c[0]), 0) / r.cells.length, cz = r.cells.reduce((a, c) => a + wz(c[1]), 0) / r.cells.length;
      if (!r.built) {
        g.add(tiles(r.cells, 0.2, new T.MeshBasicMaterial({ color: 0xf0a63a, transparent: true, opacity: 0.18 }), 0.05, wx, wz));
        for (const [x, y] of r.cells) { const e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(CELL * 0.9, 1.4, CELL * 0.9)), new T.LineBasicMaterial({ color: 0xf0a63a })); e.position.set(wx(x), 0.7, wz(y)); g.add(e); }
        const pct = Math.min(1, r.progress / (r.cells.length * 3));
        const lab = sprite(def.label + ' ' + Math.round(pct * 100) + '%'); lab.position.set(cx, 2.6, cz); g.add(lab); continue;
      }
      if (v.round) {
        const n = Math.sqrt(r.cells.length);
        add(g, new T.CylinderGeometry(n * CELL / 2 - 0.1, n * CELL / 2 - 0.1, 0.3, 32), toon(col), cx, 0.05, cz, 1.03);
        add(g, new T.TorusGeometry(n * CELL / 2 - 0.15, 0.14, 6, 40), toon(mix(col, 0xffffff, 0.3)), cx, 0.35, cz).rotation.x = Math.PI / 2;
      } else {
        g.add(tiles(r.cells, 0.3, toon(col), 0.05, wx, wz));
        for (const [x, y] of r.cells) for (const [a, b, ex, ez, sw, sd] of [[1, 0, .5, 0, .12, 1], [-1, 0, -.5, 0, .12, 1], [0, 1, 0, .5, 1, .12], [0, -1, 0, -.5, 1, .12]])
          if (!r.cells.some(c => c[0] === x + a && c[1] === y + b) && !DOORS.has((y * W + x) + '>' + ((y + b) * W + x + a))) { const wm2 = add(g, BOX, toon(mix(col, 0xffffff, 0.25)), wx(x) + ex * CELL * 0.96, 0.45, wz(y) + ez * CELL * 0.96); wm2.scale.set(sw * CELL, 0.5, sd * CELL); wm2.userData.wall = 1; }
      }
      props(g, r.type, r.cells, col, wx, wz); if (SIM.leaseActive) storefront(g, r, wx, wz, SIM);
      if (D.roomFx && UI_FX()) { const TRB = D.roomFx.trouble || {}, nopow = S.power && S.power.short && (def.power || 0) < 0, st = r.sealedIn ? 'sealed' : r.cond < (TRB.brokenBelow || 30) ? 'broken' : r.cond < (TRB.damagedBelow || 60) ? 'damaged' : nopow ? 'nopower' : !linked || shut ? 'off' : 'ok'; r._fx = st; fxRoom(FXL2, g, r, st, D.roomFx, wx, wz, cx, cz); }
      const ci = SIM.connInfo(r.uid);
      if (ci && ci.door) { const [x, y, a, b] = ci.door; add(g, BOX, glow(0xf0a63a), wx(x) + a * CELL * 0.48, 0.55, wz(y) + b * CELL * 0.48).scale.set(a ? 0.12 : CELL * 0.45, 0.7, b ? 0.12 : CELL * 0.45); }
      const broken = r.cond < 30;
      if (!linked || broken || r.sealedIn) { const w = add(g, new T.SphereGeometry(0.3, 10, 8), glow(0xff3b2a), cx, 2.4, cz); w.userData.blink = true; }
      const lab = sprite(def.label + (ov ? ' · ' + ov.text : (r.mk || 1) > 1 ? ' ' + D.upgrades.tiers[r.mk - 1].label : '') + (!ov && !linked ? ' · no access' : !ov && r.sealedIn ? ' · sealed in' : !ov && broken ? ' · broken' : !ov && r._fx === 'damaged' ? ' · damaged' : !ov && r._fx === 'nopower' ? ' · no power' : ''), !linked || broken || r.sealedIn); lab.position.set(cx, 3.2, cz); if (!opts.noLabels) g.add(lab);
    }
    buildWalkers(); drawDocked();
    if (FP.on) { fpDress(true); if (fc) fpPlace(fc[0], fc[1]); }
  }
  /* crew: each active person walks to their duty room; idle people go to quarters; reviving people lie in the cryo bay */
  function gaitOf(p) {   // v0.186: how someone walks: kids bounce, elders stoop, the hurt limp, the low drag their feet, the happy swing their arms
    const g = { stride: 0.55, swing: 0.6, lean: 0, speed: 1, seed: (hstrDV(String(p && p.id)) % 100) / 10 }; if (!p) return g; g.mood = SIM.faceOf ? SIM.faceOf(p) : '';
    const ag = SIM.ageOf ? SIM.ageOf(p) : 30, mo = p.morale == null ? 60 : p.morale;
    if (ag < 13) Object.assign(g, { stride: 0.75, swing: 0.9, speed: 1.3 }); else if (ag >= 65) Object.assign(g, { stride: 0.32, swing: 0.3, lean: 0.18, speed: 0.7 });
    if (p.injured || (p.health != null && p.health < 40)) Object.assign(g, { limp: true, speed: g.speed * 0.7 });
    { const ML = D.mutationLooks; if (ML && SIM.mutations) for (const x of SIM.mutations(p)) { const mt = (ML.types[x.m.type] || {}).motion; if (!mt) continue; if (mt.bounce) g.bounce = Math.max(g.bounce || 1, 1 + (mt.bounce - 1) * x.m.tier / 3); if (mt.slow) g.speed *= 1 - (1 - mt.slow) * x.m.tier / 3; } }   // v0.189
    if (p.ill && p.ill.stage === 'sick') Object.assign(g, { speed: g.speed * 0.8, headDown: Math.max(g.headDown || 0, 0.22), swing: g.swing * 0.6, sick: true });   // v0.200
    if ((p.moodlets || []).some(m => /^(Withdrawal|Coming down|Itching to play)$/.test(m.text) && m.until > S.t)) g.jit = true;   // v0.210: withdrawal shakes
    if (mo < 30) { g.lean += 0.14; g.headDown = 0.28; g.swing *= 0.4; g.speed *= 0.85; } else if (mo > 75) { g.swing *= 1.35; g.bounce = 1.6; }
    return g; }
  let puffs = [], puffClock = -1; const PUFFG = new T.SphereGeometry(0.09, 8, 6);
  function puffTick(w) {   // v0.210: a vape gives off a little cloud now and then (none with reduced motion or room effects off)
    if (puffClock !== ctime) { puffClock = ctime; puffs = puffs.filter(q => { const u = (ctime - q.t0) / 2.2; if (u >= 1 || !q.m.parent) { scene.remove(q.m); q.m.material.dispose(); return false; } q.m.position.y = q.y + u * 0.7; q.m.position.x += 0.002; q.m.scale.setScalar(1 + u * 3); q.m.material.opacity = 0.45 * (1 - u); return true; }); }
    const ph = (ctime + (w.gait ? w.gait.seed : 0)) % 4; if (ph < 3.2 || (w.puffAt && ctime - w.puffAt < 3)) return; w.puffAt = ctime;
    const m = new T.Mesh(PUFFG, new T.MeshBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0.45, depthWrite: false })), ry = w.f.rotation.y, sc = w.f.scale.y || 1;
    m.position.set(w.f.position.x + Math.sin(ry) * 0.25 * sc, w.f.position.y + 1.55 * sc, w.f.position.z + Math.cos(ry) * 0.25 * sc); scene.add(m); puffs.push({ m, t0: ctime, y: m.position.y });
  }
  function actSpec(p, room) {   // v0.187: what someone's doing, as a pose, a movement and a thing in their hands
    const PZ = D.poses; if (!PZ || !p || !p.act) return { pose: 'stand' }; const a = p.act;
    if (a.id === 'work') { const wk = (room && PZ.work[room.type]) || PZ.workDefault; return { pose: wk.pose, anim: wk.anim, prop: wk.prop }; }
    const ps = a.pose === 'walk' || a.pose === 'run' ? 'stand' : a.pose; return { pose: ps || 'stand', anim: PZ.anims[a.id] || '', prop: PZ.props[a.id] || '' }; }
  function buildWalkers() {
    HIDE = new Set((opts.hide && opts.hide()) || []);
    walkers.forEach(w => { scene.remove(w.f); if (w.pet) scene.remove(w.pet.m); }); walkers = []; crit.forEach(c => scene.remove(c.m)); crit = [];
    const dk = S.decks[DI], owner = new Map();
    for (const r of S.rooms) if ((r.deck || 0) === DI) for (const [x, y] of r.cells) owner.set(y * W + x, r);
    const passable = i => { if (dk.corr[i]) return true; const r = owner.get(i); return r && r.built && D.ship.modules[r.type].walkthrough; };
    const home = S.rooms.find(r => r.type === 'quarters' && r.built && SIM.isLinked(r)) || S.rooms.find(r => r.type === 'cryo_bay');
    const cryo = S.rooms.find(r => r.type === 'cryo_bay');
    let k = 0;
    // animals: herds wander their pens, held specimens sit in the xeno lab, fish swim in aquariums
    const critters = [];
    const placeIn = (rooms, list, max) => { let k2 = 0; for (const it of list) for (let n = 0; n < Math.min(it.n, max); n++) { const r = rooms[k2++ % rooms.length]; if (!r) return; const c = r.cells[(k2 * 7 + n) % r.cells.length]; const m = root.V3D.creature(it.look, it.hues, it.size); m.scale.multiplyScalar(1.6); m.position.set(wx(c[0]) + ((n % 3) - 1) * 0.35, 0.02, wz(c[1]) + (n % 2 ? 0.3 : -0.3)); m.rotation.y = (k2 * 1.7 + n) % 6.28; scene.add(m); critters.push({ m, c, ph: k2 + n, r }); } };
    if (root.V3D && root.V3D.creature) {
      const pens = S.rooms.filter(r => r.type === 'husbandry' && r.built && (r.deck || 0) === DI);
      if (pens.length && S.herds) placeIn(pens, S.herds.filter(h => h.count).map(h => { const d = SIM.herdDef(h); return { look: d.look, hues: d.hues, size: d.size, n: h.count }; }), 4);
      const labs = S.rooms.filter(r => r.type === 'xeno_lab' && r.built && (r.deck || 0) === DI);
      for (const lab of labs) { const items = Object.entries(lab.held || {}).filter(([, n]) => n > 0).map(([id, n]) => { const x = SIM.speciesById(id); return x ? { look: x.look, hues: x.hues, size: x.size, n } : null; }).filter(Boolean); if (items.length) placeIn([lab], items, 3); }
      for (const r of S.rooms) if ((r.deck || 0) === DI && (r.decor || []).some(e => e.fish)) {
        const c = r.cells[r.cells.length - 1], tank = add(deck, BOX, new T.MeshBasicMaterial({ color: 0x4fa8d8, transparent: true, opacity: 0.55 }), wx(c[0]) + 0.3, 0.55, wz(c[1]) + 0.3); tank.scale.set(0.9, 0.6, 0.5);
        const fish = r.decor.find(e => e.fish).fish, d = SIM.herdDef(fish), f2 = root.V3D.creature(d.look, d.hues, 1); f2.scale.multiplyScalar(0.5); f2.position.set(wx(c[0]) + 0.3, 0.42, wz(c[1]) + 0.3); scene.add(f2); critters.push({ m: f2, c, ph: 3, swim: true, x0: wx(c[0]) + 0.3 });
      }
    }
    crit = critters;
    const life = SIM.LIFEON && SIM.LIFEON();
    const VIS = new Set(SIM.visitorsOnBoard ? SIM.visitorsOnBoard() : []);   // v0.97: real visitors walk the decks too
    for (const id of S.order.concat([...VIS].filter(x => !S.order.includes(x)))) {
      const p = S.people[id]; if (!p || (!['active', 'reviving'].includes(p.state) && !(p.state === 'monster' && p.act) && !VIS.has(id))) continue; if (HIDE.has(id)) continue;   // v0.84: away visiting a docked ship
      const du = p.duty && D.duty[p.duty];
      let room = life && p.act && p.act.room != null ? S.rooms.find(r => r.uid === p.act.room) : p.state === 'reviving' ? cryo : du && du.room !== 'anywhere' ? S.rooms.find(r => r.type === du.room && r.built) : home;
      if (p.robot && (!du || !room || room === home)) room = S.rooms.find(r => r.type === 'robotics_bay' && r.built) || room;   // v0.250: idle AutoMachs wait in their bay
      if (!room) room = home; if (!room) continue;
      const here = (room.deck || 0) === DI; if (!here && !life) continue;
      const mz = {}; for (const x of SIM.mutations(p)) mz[x.zone] = { type: x.m.type, tier: x.m.tier };
      let f; if (p.robot && root.V3D.robot) { const F = SIM.amFrame(p.robot.frame) || {}, pt = sl => { const x = SIM.amPart((p.robot.parts || {})[sl]); return x ? x.look : null; }, X = SIM.amStats({ frame: p.robot.frame, parts: p.robot.parts }) || {}, pm = D.hullParts.paint, hex = (k, i) => { const c = (pm[k] || []).find(q => q.id === (S.paint || {})[k]) || (pm[k] || [])[i || 0]; return c ? c.hex : '#8e938a'; };
        f = root.V3D.robot({ shape: F.shape, height: (F.height || 1) * 1.15, legs: pt('legs'), arms: pt('arms'), head: pt('head'), extra: pt('extra'), colors: X.colors || [hex('main'), hex('trim')] }); }
      else if (SIM.isAlien(p) && !SIM.humanBody(p)) { const P0 = D.peoples.peoples.find(x => x.id === p.species), ms = SIM.mutations(p), ML = ms.length && D.mutationLooks.types[ms[0].m.type]; const CL = SIM.creatureLook ? SIM.creatureLook(p) : P0; f = root.V3D.creature(CL.look, [CL.hues[0], ML ? ML.glow : CL.hues[1]], 2); f.scale.multiplyScalar(1.6); }
      else f = root.V3D.person(SIM.outfitOf ? SIM.outfitOf(p).look : p.look, mz, D.mutationLooks, { q: 0 });
      if (SIM.ageOf) { const ag = SIM.ageOf(p); if (ag < 18) f.scale.multiplyScalar(ag < 3 ? 0.4 : ag < 13 ? 0.6 : 0.85); }
      scene.add(f); f.visible = here;
      const cells = room.cells, at = cells[k++ % cells.length];
      f.position.set(wx(at[0]) + ((k % 3) - 1) * 0.45, 0, wz(at[1]) + ((k % 2) ? 0.4 : -0.4));
      if (p.state === 'reviving' && !life) { f.rotation.z = Math.PI / 2.2; f.position.y = 0.35; walkers.push({ f, still: true }); continue; }
      const w = { f, gait: gaitOf(p), pid: id, room, roomUid: room.uid, cells: cells.map(([x, y]) => y * W + x), at: at[1] * W + at[0], path: [], t: 0, wait: Math.random() * 4, passable, owner, life, off: [(k % 2 ? 1 : -1) * 0.78, ((k >> 1) % 2 ? 1 : -1) * 0.78] };
      if (life && p.act) { w.emo = p.act.emo; w.bub = bubble(p.act.emo); if (!opts.noLabels) f.add(w.bub); w.lying = false; }
      if (p.pet && root.V3D.creature) { try { const g0 = S.genes['hybrid:' + p.pet.sp], d = SIM.herdDef({ id: -1, src: p.pet.src, sp: p.pet.sp, count: 1, tame: 1, health: 100, hybrid: g0 && g0.hybrid }), pm = root.V3D.creature(d.look, d.hues, Math.min(2, d.size)); pm.scale.multiplyScalar(0.9); pm.position.copy(f.position); pm.position.x += 0.6; scene.add(pm); pm.visible = f.visible; w.pet = { m: pm }; } catch (e) {} }   // v0.192: pets follow their owners
      if (SIM.compHolder && root.V3D.creature) for (const cm of (S.companions || []).filter(x => SIM.compHolder(x) === p)) { try { const L = SIM.compLook(cm.c); if (!L) continue; const cmm = root.V3D.creature(L.look, L.hues, 1); cmm.scale.multiplyScalar(0.55);   // v0.256: Companions ride along
          const at = { shoulder: [0.22, 1.42, 0], neck: [0, 1.38, -0.12], orbit: [0.5, 1.95, 0], heel: [0.5, 0.05, 0.3] }[cm.ride] || [0.22, 1.42, 0]; cmm.position.set(at[0], at[1], at[2]); if (cm.ride === 'heel') cmm.scale.multiplyScalar(1.6); f.add(cmm); if (cm.ride === 'orbit') w.orbit = cmm; } catch (e) {} }
      walkers.push(w);
    }
    // v0.78: guests from a docked ship stroll the social rooms (look only; tap says who they are)
    const gs = (opts.guests && opts.guests()) || [];
    if (gs.length) {
      const SOC = ['commons', 'lounge', 'mess_hall', 'galley', 'rec_deck', 'docking_bay'];
      let gr = S.rooms.filter(r => r.built && (r.deck || 0) === DI && SOC.includes(r.type)).map(r => r.cells);
      if (!gr.length) { const c = []; dk.corr.forEach((v, i) => { if (v) c.push([i % W, (i / W) | 0]); }); if (c.length) gr = [c]; }
      gs.slice(0, 4).forEach((g, n) => { const cells = gr[n % gr.length]; if (!cells || !cells.length) return;
        const f = root.V3D.person(g.look, {}, D.mutationLooks, { q: 0 }); scene.add(f);
        const at = cells[(n * 5 + 2) % cells.length]; k++;
        f.position.set(wx(at[0]) + ((k % 3) - 1) * 0.45, 0, wz(at[1]) + ((k % 2) ? 0.4 : -0.4));
        walkers.push({ f, gait: gaitOf(null), pid: 'g:' + g.id, guest: g, cells: cells.map(([x, y]) => y * W + x), at: at[1] * W + at[0], path: [], t: 0, wait: 1 + n * 1.5, passable, owner, life: false, off: [(k % 2 ? 1 : -1) * 0.78, ((k >> 1) % 2 ? 1 : -1) * 0.78] }); });
    }
  }
  let HIDE = new Set(), dockedObjs = [], slowT = 0, slowN = 0, slowSaid = false;
  /* v0.84: ships docked at a station sit outside its airlocks on the hub deck: their real main deck, in miniature, with some of their crew */
  function drawDocked() {
    for (const o of dockedObjs) scene.remove(o); dockedObjs = [];
    const L = (opts.docked && opts.docked()) || []; if (!L.length) return;
    const locks = S.rooms.filter(r => r.built !== false && (S.station ? r.type === 'eva_airlock' : ['visitor_terminal', 'docking_bay'].includes(r.type)) && (r.deck || 0) === DI); if (!locks.length) return;   // v0.109: our own ship docks NPC ships at its terminal and bays
    const cx0 = (W - 1) / 2, cy0 = (H - 1) / 2, mid = r => [r.cells.reduce((a, c) => a + c[0], 0) / r.cells.length, r.cells.reduce((a, c) => a + c[1], 0) / r.cells.length];
    locks.sort((a, b) => Math.atan2(mid(a)[1] - cy0, mid(a)[0] - cx0) - Math.atan2(mid(b)[1] - cy0, mid(b)[0] - cx0));
    const DH = 2.4;   // one deck's height, outside
    L.forEach((d, i) => { const GS = d.S; if (!d.npc && (!GS || !GS.decks || !GS.decks[0])) return; const lk = locks[(d.port != null ? d.port : i) % locks.length], [mx, my] = mid(lk);
      let ux = mx - cx0, uy = my - cy0; const len = Math.hypot(ux, uy) || 1; ux /= len; uy /= len;
      const g = new T.Group(); g.userData.dockedId = d.id; g.userData.name = d.name;
      // v0.109: the ship as it really looks from outside (the exterior view's own model), full size: one of their squares is one of ours
      const mdl = d.npc ? (root.V3D.npcShipModel ? root.V3D.npcShipModel(d.npc, D) : null) : (root.V3D.hullModel ? root.V3D.hullModel(GS, D) : null);
      if (mdl) { mdl.scale.set(d.npc ? CELL * 2.2 : CELL, d.npc ? CELL * 2.2 : DH / 1.4, d.npc ? CELL * 2.2 : CELL); mdl.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(mdl), ctr = bb.getCenter(new T.Vector3());
        mdl.position.set(-bb.min.x + 0.6, -bb.min.y - 0.15, -ctr.z); g.add(mdl);
        const tube = add(g, new T.CylinderGeometry(0.45, 0.45, CELL * 1.2, 10), toon(0xd8c9a8), [0, 1, 0]); tube.rotation.z = Math.PI / 2; tube.position.set(-CELL * 0.3, 1, 0);
        const lb = sprite((d.npc ? '' : '🔗 ') + 'The ' + d.name); lb.position.set((bb.max.x - bb.min.x) / 2, bb.max.y - bb.min.y + 2.2, 0); g.add(lb); }
      else if (GS && GS.decks) {   // fallback: their decks in their paint
      const pal = (D.hullParts && D.hullParts.paint) || { main: [], trim: [] }, hex = (list, id, dflt) => parseInt(((list.find(x => x.id === id) || {}).hex || dflt).slice(1), 16);
      const mainC = hex(pal.main || [], (GS.paint || {}).main, '#8e938a'), trimC = hex(pal.trim || [], (GS.paint || {}).trim, '#f0a63a');
      const d0 = GS.decks[0]; let minx = 1e9, miny = 1e9, maxy = -1e9;
      for (let y = 0; y < d0.h; y++) for (let x = 0; x < d0.w; x++) if (d0.hull[y * d0.w + x]) { minx = Math.min(minx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
      const lx = x => (x - minx + 0.5) * CELL, lz = y => (y - (miny + maxy) / 2) * CELL;   // full size: one of their squares is one of ours
      const m4 = new T.Matrix4(), body = toon(mainC), roof = toon(trimC);
      GS.decks.forEach((dk, di) => { const cells = []; for (let y = 0; y < dk.h; y++) for (let x = 0; x < dk.w; x++) if (dk.hull[y * dk.w + x]) cells.push([x, y]); if (!cells.length) return;
        const lv = dk.level != null ? dk.level : di === 0 ? 0 : di, top = !GS.decks.some(o => (o.level != null ? o.level : 0) === lv + 1);
        const im = new T.InstancedMesh(new T.BoxGeometry(CELL, DH, CELL), body, cells.length); cells.forEach(([x, y], k) => { m4.makeTranslation(lx(x), lv * DH + DH / 2 - 0.15, lz(y)); im.setMatrixAt(k, m4); }); g.add(im);
        if (top) { const rf = new T.InstancedMesh(new T.BoxGeometry(CELL * 0.8, 0.12, CELL * 0.8), roof, cells.length); cells.forEach(([x, y], k) => { m4.makeTranslation(lx(x), lv * DH + DH - 0.09, lz(y)); rf.setMatrixAt(k, m4); }); g.add(rf); } });
      const tube = add(g, new T.CylinderGeometry(0.45, 0.45, CELL * 2.4, 10), toon(0xd8c9a8), [0, 1, 0]); tube.rotation.z = Math.PI / 2; tube.position.set(-CELL * 1.2, 1, 0);
      const lb = sprite('🔗 The ' + d.name); lb.position.set(lx(minx) + CELL * 4, (Math.max(...GS.decks.map(o => o.level || 0)) + 1) * DH + 2.5, 0); g.add(lb);
      }
      const ox = wx(mx) + ux * CELL * 2.4, oz = wz(my) + uy * CELL * 2.4, ang = Math.atan2(uy, ux);
      g.rotation.y = -ang; g.position.set(ox, 0, oz); scene.add(g); dockedObjs.push(g); });
  }
  function dockedAt(cxp, cyp) { if (!dockedObjs.length) return null; const r = cv.getBoundingClientRect(); v2.set((cxp - r.left) / r.width * 2 - 1, -((cyp - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const h = ray.intersectObjects(dockedObjs, true); if (!h.length) return null; let o = h[0].object, crew = null; while (o && !o.userData.dockedId) { if (o.userData.crewName) crew = o.userData.crewName; o = o.parent; } return o ? { id: o.userData.dockedId, name: o.userData.name, crew } : null; }
  const EMO = new Map();
  function bubble(emo) {   // a small activity icon floating over someone's head
    let tex = EMO.get(emo);
    if (!tex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(11,17,32,.78)'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#f0b44c'; g.lineWidth = 3; g.stroke(); g.font = '34px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emo || '•', 32, 35); tex = new T.CanvasTexture(c); EMO.set(emo, tex); }
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.scale.set(0.62, 0.62, 1); sp.position.set(0, 2.05, 0); sp.renderOrder = 5; return sp;
  }
  function bfs(from, goals, extra) {
    const G = new Set(goals), prev = new Map([[from, -1]]), q = [from]; let end = -1;
    const allowed = i => G.has(i) || extra.has(i) || walkersPass(i);
    while (q.length) { const c = q.shift(); if (G.has(c)) { end = c; break; } const x = c % W, y = (c / W) | 0;
      for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (!prev.has(ni) && allowed(ni) && canStep(c, ni)) { prev.set(ni, c); q.push(ni); } } }
    if (end < 0) return null; const p = []; for (let c = end; c !== from && c !== -1; c = prev.get(c)) p.unshift(c); return p;
  }
  let walkersPass = () => false;
  // doors (v0.44.1): people cross between a room and what's outside it only at a door; walls get a gap there
  let DOORS = new Set(), OWN = new Map();
  function computeDoors(dk) {
    DOORS = new Set(); OWN = new Map();
    const rooms = S.rooms.filter(r => (r.deck || 0) === DI); for (const r of rooms) for (const [x, y] of r.cells) OWN.set(y * W + x, r);
    const open = i => { if (dk.corr[i]) return true; const o = OWN.get(i); return o && D.ship.modules[o.type] && D.ship.modules[o.type].walkthrough; };
    for (const r of rooms) {
      const walk = D.ship.modules[r.type] && D.ship.modules[r.type].walkthrough, cand = [];
      for (const [x, y] of r.cells) for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (r.cells.some(c => c[0] === nx && c[1] === ny)) continue; if (open(ni) && OWN.get(ni) !== r) cand.push([y * W + x, ni, x, y, a, b]); }
      if (!cand.length) continue;
      let use = cand;
      if (!walk) { const ci = SIM.connInfo(r.uid), d = ci && ci.door; const m = d && cand.find(c => c[2] === d[0] && c[3] === d[1] && c[4] === d[2] && c[5] === d[3]); use = [m || cand.find(c => dk.corr[c[1]]) || cand[0]]; }
      for (const c of use) { DOORS.add(c[0] + '>' + c[1]); DOORS.add(c[1] + '>' + c[0]); }
    }
  }
  const canStep = (a, b) => OWN.get(a) === OWN.get(b) || DOORS.has(a + '>' + b);   // same room (or both corridor), or through a door
  function liftCells() { const out = []; for (const r of S.rooms) if (r.type === 'lift' && (r.deck || 0) === DI) for (const [x, y] of r.cells) out.push(y * W + x); return out; }
  function retarget() {   // follow each person's daily life: walk to the room of what they're doing now
    const BT = SIM.beats ? SIM.beats() : [], last = {}; for (const b of BT) if (!last[b.a] || b.t >= last[b.a].t) last[b.a] = b;   // v0.192: chats, arguments, fights, cheering
    for (const w of walkers) { const b = w.pid && last[w.pid]; if (b && b.t > (w.beatT == null ? -1 : w.beatT)) { const fresh = w.beatT != null; w.beatT = b.t; if (fresh || ctime < 2) {
      w.beat = { k: b.k, other: b.b, until: ctime + (b.k === 'cheer' ? 4 : 6), spin: b.k === 'cheer' && ((w.gait && w.gait.seed) || 0) % 2 > 1 };
      if (b.k === 'give' || b.k === 'take') { const P2 = S.people[b.k === 'give' ? w.pid : b.b], Q2 = S.people[b.k === 'give' ? b.b : w.pid]; w.beat.prop = Q2 && Q2.moodlets && Q2.moodlets.some(m => /^Gift from/.test(m.text) && m.until > S.t) ? 'gift' : P2 && P2.rel && Q2 && P2.rel[Q2.id] && P2.rel[Q2.id].loan ? 'chit' : 'parcel'; if (b.k === 'give' && w.f.userData.rig && !calm()) root.V3D.hold(w.f, w.beat.prop); }   // v0.208: hand something over
      if (['cheer', 'argue', 'fight'].includes(b.k) && w.f.visible && opts.onSound && !(lastSnd[b.k] > ctime - 2)) { const n = Math.max(0, 1 - Math.hypot(w.f.position.x - (FP.on ? FP.x : C.tx), w.f.position.z - (FP.on ? FP.z : C.tz)) / 16) * (FP.on ? 1 : Math.max(0, Math.min(1, (62 - C.dist) / 44))); if (n > 0.1) { lastSnd[b.k] = ctime; opts.onSound(b.k, n); } } } } }
    for (const w of walkers) {
      if (!w.life || w.still) continue; walkersPass = w.passable;
      const p = S.people[w.pid]; if (!p || !p.act) continue;
      if (SIM.outfitOf && !SIM.isAlien(p)) { const o = SIM.outfitOf(p); if (w.outfit !== o.kind) { if (w.outfit != null) {   // v0.50: change clothes in place
          const mz = {}; for (const x of SIM.mutations(p)) mz[x.zone] = { type: x.m.type, tier: x.m.tier }; const nf = root.V3D.person(o.look, mz, D.mutationLooks, { q: 0 }); nf.position.copy(w.f.position); nf.rotation.copy(w.f.rotation); nf.scale.copy(w.f.scale); nf.visible = w.f.visible;
          if (w.bub && !opts.noLabels) { w.f.remove(w.bub); nf.add(w.bub); } if (w.ring) { w.f.remove(w.ring); nf.add(w.ring); } scene.remove(w.f); scene.add(nf); w.f = nf; } w.outfit = o.kind; } }
      if (Math.random() < 0.05) w.gait = gaitOf(p);
      if (w.emo !== p.act.emo) { w.emo = p.act.emo; if (w.bub) w.f.remove(w.bub); w.bub = bubble(p.act.emo); if (!opts.noLabels) w.f.add(w.bub); }
      const lie = (p.act.id === 'sleep' || p.act.id === 'reviving' || p.act.pose === 'lie' || p.act.pose === 'tub') && !w.path.length;
      if (w.f.userData.rig) { const rm = S.rooms.find(r => r.uid === (p.act.room != null ? p.act.room : w.roomUid)); w.spec = actSpec(p, rm); root.V3D.hold(w.f, calm() || lie || w.outfit === 'bare' ? '' : (w.beat && ctime < w.beat.until && w.beat.prop) || w.spec.prop); }
      if (lie && w.f.userData.rig && !w.lying) { root.V3D.hold(w.f, ''); root.V3D.pose(w.f, 'lie', 0, { mood: p.act.id === 'sleep' ? 'asleep' : 'content' }); }
      if (lie !== w.lying) { w.lying = lie; w.f.rotation.z = lie ? Math.PI / 2.2 : 0; w.f.position.y = lie ? 0.35 : 0; }
      if (p.act.room == null || p.act.room === w.roomUid) continue;
      const tr = S.rooms.find(r => r.uid === p.act.room); if (!tr) continue;
      w.roomUid = tr.uid; w.lying = false; w.f.rotation.z = 0;
      const tcells = tr.cells.map(([x, y]) => y * W + x);
      if ((tr.deck || 0) === DI) {
        if (!w.f.visible) { const lc = liftCells(); w.at = lc.length ? lc[0] : tcells[0]; w.f.position.set(wx(w.at % W), 0, wz((w.at / W) | 0)); w.f.visible = true; }
        const path = calm() ? null : bfs(w.at, tcells, new Set(w.cells));
        w.room = tr; w.cells = tcells; w.leaving = false;
        if (path && path.length) { w.path = path.slice(0, 60); w.t = 0; w.wait = 1; }
        else { w.at = tcells[(tcells.length / 2) | 0]; w.path = []; w.f.position.set(wx(w.at % W), 0, wz((w.at / W) | 0)); }
      } else if (w.f.visible) {
        const lc = liftCells(), path = calm() || !lc.length ? null : bfs(w.at, lc, new Set(w.cells));
        if (path && path.length) { w.path = path.slice(0, 60); w.t = 0; w.leaving = true; } else w.f.visible = false;
      }
    }
  }
  function route(w) {
    // wander: out to the corridor and back, or across the room
    const goal = w.life || Math.random() < 0.5 ? w.cells[Math.floor(Math.random() * w.cells.length)] : (() => { const c = []; S.decks[DI].corr.forEach((v, i) => { if (v) c.push(i); }); return c.length ? c[Math.floor(Math.random() * c.length)] : w.at; })();
    const prev = new Map([[w.at, -1]]), q = [w.at];
    const allowed = i => w.passable(i) || w.cells.includes(i);
    while (q.length) { const c = q.shift(); if (c === goal) break; const x = c % W, y = (c / W) | 0;
      for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (!prev.has(ni) && allowed(ni) && canStep(c, ni)) { prev.set(ni, c); q.push(ni); } } }
    if (!prev.has(goal)) return [];
    const p = []; for (let c = goal; c !== w.at && c !== -1; c = prev.get(c)) p.unshift(c);
    // come home afterwards
    if (!w.cells.includes(goal)) w.returning = true;
    return p.slice(0, 24);
  }
  function step(dt) {
    ctime += dt; try { fxTick(FXL2, ctime, calm()); } catch (e) {}
    for (const g of dockedObjs) for (const f of g.children) if (f.userData.crewName) { f.rotation.y = Math.sin(ctime * 0.4 + f.userData.bob) * 1.2; f.position.y = Math.abs(Math.sin(ctime * 2 + f.userData.bob)) * 0.04; }
    for (const c of crit) { if (c.swim) { c.m.position.x = c.x0 + Math.sin(ctime * 0.8 + c.ph) * 0.25; c.m.rotation.y = Math.cos(ctime * 0.8 + c.ph) > 0 ? 0 : Math.PI; } else { c.m.rotation.y += Math.sin(ctime * 0.3 + c.ph) * dt * 0.6; c.m.position.y = 0.02 + Math.abs(Math.sin(ctime * 2 + c.ph)) * 0.02; } }
    for (const w of walkers) {
      if (w.still) continue;
      if (w.orbit && !(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) { const t0 = performance.now() / 1600; w.orbit.position.x = Math.cos(t0) * 0.5; w.orbit.position.z = Math.sin(t0) * 0.5; }
      if (w.pet) { const pm = w.pet.m, f = w.f, ry = f.rotation.y, tx = f.position.x - Math.sin(ry) * 0.7 + Math.cos(ry) * 0.45, tz = f.position.z - Math.cos(ry) * 0.7 - Math.sin(ry) * 0.45, dx = tx - pm.position.x, dz = tz - pm.position.z, dd = Math.hypot(dx, dz);
        pm.visible = f.visible; if (dd > 0.05) { const k = Math.min(1, dt * 3); pm.position.x += dx * k; pm.position.z += dz * k; pm.rotation.y = Math.atan2(dx, dz); } pm.position.y = calm() ? 0 : Math.abs(Math.sin(ctime * 9)) * 0.06 * Math.min(1, dd * 2); }
      const ox = i => { const o = OWN.get(i); return o && !(D.ship.modules[o.type] || {}).walkthrough ? 1 : o ? 0.6 : 0.3; };   // stand beside fixtures, not in them
      const ka = ox(w.at), ax = wx(w.at % W) + w.off[0] * ka, az = wz((w.at / W) | 0) + w.off[1] * ka;
      if (!w.f.visible) continue; if (w.f.userData.P && !calm()) root.ROBOTS.anim(w.f, ctime + (w.gait && w.gait.seed || 0), -1, w.path.length > 0);
      if (!w.path.length) {
        if (w.leaving) { w.leaving = false; w.f.visible = false; continue; }
        if (w.lying) continue;
        if (!w.settled) { w.f.position.x = ax; w.f.position.z = az; w.settled = true; if (w.spec && w.spec.pose !== 'stand' && (w.off[0] || w.off[1]) && OWN.get(w.at)) w.f.rotation.y = Math.atan2(-w.off[0], -w.off[1]); }
        if (w.f.userData.rig) { let sp = w.spec;
          if (!calm()) { const BK = { chat: 'talk', joke: 'talk', deep: 'talk', help: 'talk', brag: 'talk', teach: 'talk', gossip: 'talk', flirt: 'talk', argue: 'argue', insult: 'argue', fight: 'fight', cheer: 'cheer', give: 'give', take: 'take', shove: 'shove', cower: 'cower', snicker: 'snicker' };
            if (w.beat && ctime < w.beat.until) { sp = Object.assign({}, w.spec, { pose: ['cheer', 'fight', 'argue', 'shove', 'cower'].includes(w.beat.k) ? 'stand' : (w.spec || {}).pose, anim: BK[w.beat.k] || 'talk' });
              const o = w.beat.other && walkers.find(x => x.pid === w.beat.other && x.f.visible); if (o && o.f.position.distanceTo(w.f.position) < 5) w.f.rotation.y = Math.atan2(o.f.position.x - w.f.position.x, o.f.position.z - w.f.position.z); if (w.beat.spin) w.f.rotation.y += dt * 7; }
            else if (!(w.spec && w.spec.anim)) { if (!w.fid || ctime > w.fid.until) { w.fid = null; if (Math.random() < dt * (w.gait && (w.gait.sick || w.gait.jit) ? 0.3 : 0.07)) w.fid = { k: w.gait && w.gait.jit && Math.random() < 0.7 ? 'jitter' : w.gait && w.gait.sick && Math.random() < 0.8 ? 'cough' : ['scratch', 'yawn', 'wrist', 'stretch'][Math.floor(Math.random() * 4)], until: ctime + (w.gait && w.gait.sick ? 1.6 : 2.5) }; } if (w.fid) sp = Object.assign({}, w.spec, { anim: w.fid.k }); } }
          root.V3D.pose(w.f, 'stand', calm() ? 0 : ctime, w.gait, calm() ? { pose: (w.spec || {}).pose } : sp); if (!calm()) root.V3D.mutAnim(w.f, ctime, w.gait && w.gait.seed); }
        if (w.spec && w.spec.anim === 'vape' && !calm() && UI_FX()) puffTick(w);
        w.wait -= dt;
        if (w.wait <= 0) {
          if (w.returning) { w.returning = false; const goal = w.cells[0]; const save = w.cells; w.path = (() => { const prev = new Map([[w.at, -1]]), q = [w.at]; while (q.length) { const c = q.shift(); if (c === goal) break; const x = c % W, y = (c / W) | 0; for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (!prev.has(ni) && (w.passable(ni) || save.includes(ni)) && canStep(c, ni)) { prev.set(ni, c); q.push(ni); } } } if (!prev.has(goal)) return []; const p = []; for (let c = goal; c !== w.at && c !== -1; c = prev.get(c)) p.unshift(c); return p; })(); }
          else w.path = route(w);
          w.wait = 2 + Math.random() * 6; w.t = 0;
        }
        continue;
      }
      const nx = w.path[0], kb = ox(nx), bx = wx(nx % W) + w.off[0] * kb, bz = wz((nx / W) | 0) + w.off[1] * kb;
      const alarm = ctime < alarmUntil && !calm(); w.t += dt * 1.5 * ((w.gait && w.gait.speed) || 1) * (alarm ? 1.8 : 1);
      w.settled = false; if (w.t >= 1) { w.at = w.path.shift(); w.t = 0; continue; }
      w.f.position.set(ax + (bx - ax) * w.t, Math.abs(Math.sin(w.t * Math.PI)) * 0.06 * ((w.gait && w.gait.bounce) || 1), az + (bz - az) * w.t);
      if (w.f.userData.rig) { root.V3D.pose(w.f, calm() ? 'stand' : alarm ? 'run' : 'walk', ctime, w.gait); if (!calm()) root.V3D.mutAnim(w.f, ctime, w.gait && w.gait.seed); }
      w.f.rotation.y = Math.atan2(bx - ax, bz - az);
    }
  }
  function drawGhost(g) {
    scene.remove(ghost); ghost = new T.Group(); scene.add(ghost);
    if (!g || !g.cells) return;
    const m = new T.MeshBasicMaterial({ color: g.bad ? 0xff5a3a : 0x8fd18a, transparent: true, opacity: 0.45, depthWrite: false });
    for (const [x, y] of g.cells) { const b = new T.Mesh(BOX, m); b.position.set(wx(x), 0.6, wz(y)); b.scale.set(CELL * 0.92, 1.0, CELL * 0.92); ghost.add(b); }
  }
  // camera + input
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), v2 = new T.Vector2(), hit = new T.Vector3();
  /* ---------- first person (v0.52): walk as the captain, ride along behind someone's eyes, or fly a free camera ---------- */
  const FP = { on: false, mode: null, pid: null, x: 0, z: 0, y: 1.1, yaw: 0, pitch: -0.05, look: 0, mv: [0, 0], turn: 0, rise: 0, path: [], bob: 0 };
  const cellIdx = (x, z) => { const cx = Math.floor((x + W * CELL / 2) / CELL), cy = Math.floor((z + H * CELL / 2) / CELL); return cx < 0 || cy < 0 || cx >= W || cy >= H ? -1 : cy * W + cx; };
  const fpCell = () => { const i = cellIdx(FP.x, FP.z); return i < 0 ? [0, 0] : [i % W, (i / W) | 0]; };
  function walkable(i) { if (i < 0 || !S) return false; const dk = S.decks[DI]; return !!(dk.hull[i] && (dk.corr[i] || OWN.get(i))); }
  function fpPlace(cx, cy) {   // stand on this cell, or the nearest one you can stand on
    let best = -1; const start = Math.max(0, Math.min(H - 1, cy)) * W + Math.max(0, Math.min(W - 1, cx));
    if (walkable(start)) best = start; else { let bd = 1e9; for (let i = 0; i < W * H; i++) if (walkable(i)) { const d = Math.abs(i % W - cx) + Math.abs(((i / W) | 0) - cy); if (d < bd) { bd = d; best = i; } } }
    if (best < 0) best = start; FP.x = wx(best % W); FP.z = wz((best / W) | 0); FP.path = [];
  }
  function fpTry(nx, nz) {   // move with walls: slide along them, pass only through doors
    const probe = (px, pz) => { const a = cellIdx(FP.x, FP.z), b = cellIdx(px, pz); if (b === a) return true; if (!walkable(a)) return walkable(b); return walkable(b) && canStep(a, b); };
    const r = 0.3, dx = nx - FP.x, dz = nz - FP.z;
    if (dx && probe(nx + Math.sign(dx) * r, FP.z)) FP.x = nx;
    if (dz && probe(FP.x, nz + Math.sign(dz) * r)) FP.z = nz;
  }
  function fpRoute(goal) {
    const from = cellIdx(FP.x, FP.z), prev = new Map([[from, -1]]), q = [from];
    while (q.length) { const c = q.shift(); if (c === goal) break; const x = c % W, y = (c / W) | 0;
      for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (!prev.has(ni) && walkable(ni) && (!walkable(c) || canStep(c, ni))) { prev.set(ni, c); q.push(ni); } } }
    if (!prev.has(goal)) return null; const p = []; for (let c = goal; c !== from && c !== -1; c = prev.get(c)) p.unshift(c); return p;
  }
  function fpDress(on) {   // tall walls and a ceiling when you're down among the crew; labels become small signs
    deck.traverse(o => {
      if (o.userData.wall) { o.scale.y = on ? 2.9 : 0.5; o.position.y = on ? 1.55 : 0.45; }
      if (o.userData.hullWall) o.scale.y = on ? 2.45 : 1;
      if (o.userData.ceil) o.visible = on && FP.mode !== 'free';
    });
    scene.traverse(o => { if (o.isSprite) { if (o.userData.dt0 == null) { o.userData.dt0 = o.material.depthTest; o.userData.s0 = o.scale.clone(); }
      o.material.depthTest = on ? true : o.userData.dt0; if (o.renderOrder === 10) o.scale.copy(o.userData.s0).multiplyScalar(on && FP.mode !== 'free' ? 0.4 : 1); } });
    cam.fov = on ? 72 : 38; cam.near = on ? 0.05 : 0.5; cam.updateProjectionMatrix();
  }
  function fpWalker() { return walkers.find(w => w.pid === FP.pid && !w.still); }
  function fpEyesShow(w, on) { if (w) for (const c of w.f.children) if (c !== w.bub && c !== w.ring) c.visible = on; }
  function fpFrame(dt, now) {
    const cm = calm();
    if (FP.mode === 'ride') {
      const w = fpWalker();
      if (w && w.f.visible) { FP.x = w.f.position.x; FP.z = w.f.position.z; if (w.bub) w.bub.visible = false; if (w.ring) w.ring.visible = false;
        let d = w.f.rotation.y - FP.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); FP.yaw += d * (cm ? 1 : Math.min(1, dt * 3)); FP.y = 1.75 * w.f.scale.y; }
      FP.look += FP.turn * dt * 2;
    } else {
      FP.yaw += FP.turn * dt * 2;
      const sp = FP.mode === 'free' ? 7 : 3.4, f = FP.mv[0], st = FP.mv[1];
      if (f || st) FP.path = [];
      let nx = FP.x, nz = FP.z;
      if (FP.path.length) { const c = FP.path[0], tx = wx(c % W), tz = wz((c / W) | 0), dx = tx - FP.x, dz = tz - FP.z, d = Math.hypot(dx, dz);
        if (d < 0.15) FP.path.shift(); else { nx += dx / d * Math.min(d, sp * dt); nz += dz / d * Math.min(d, sp * dt); let dy = Math.atan2(dx, dz) - FP.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); FP.yaw += dy * (cm ? 1 : Math.min(1, dt * 5)); } }
      else { const sy = Math.sin(FP.yaw), cy = Math.cos(FP.yaw); nx += (sy * f - cy * st) * sp * dt; nz += (cy * f + sy * st) * sp * dt;
        if (FP.mode === 'free') FP.y = Math.max(0.3, Math.min(40, FP.y + (FP.rise + (f ? Math.sin(FP.pitch) * f : 0)) * sp * dt)); }
      const moving = nx !== FP.x || nz !== FP.z;
      if (FP.mode === 'free') { FP.x = nx; FP.z = nz; } else if (moving) fpTry(nx, nz);
      if (FP.mode === 'captain') { FP.bob = moving && !cm ? FP.bob + dt * 9 : 0; FP.y = 1.12 + Math.sin(FP.bob) * 0.03; }
      if (FP.mode === 'captain') for (const w of walkers) if (w.pid === S.captain) w.f.visible = false;
    }
    if (FP.mode === 'ride') { const w = fpWalker(); if (w && FP.eyes) { fpEyesShow(w, false); FP.y = 1.05 * w.f.scale.y; } else if (w && FP.wasEyes) fpEyesShow(w, true); FP.wasEyes = !!FP.eyes; }
    const yaw = FP.yaw + FP.look, cp = Math.cos(FP.pitch), ahead = FP.mode === 'ride' ? (FP.eyes ? 0.22 : -1.1) : 0;   // ride along: just behind their shoulder; first person: their eyes
    const ex = FP.x + Math.sin(yaw) * ahead, ez = FP.z + Math.cos(yaw) * ahead;
    cam.position.set(ex, FP.y, ez); cam.lookAt(ex + Math.sin(yaw) * cp, FP.y + Math.sin(FP.pitch), ez + Math.cos(yaw) * cp);
  }
  function fpEnter(mode, pid) {
    FP.on = true; FP.mode = mode; FP.pid = pid || null; FP.look = 0; FP.pitch = mode === 'ride' ? -0.25 : -0.05; FP.mv = [0, 0]; FP.turn = 0; FP.rise = 0; FP.path = [];
    const w = mode === 'ride' ? fpWalker() : mode === 'captain' ? walkers.find(x => x.pid === S.captain && x.f.visible) : null;
    if (w) { FP.x = w.f.position.x; FP.z = w.f.position.z; FP.yaw = w.f.rotation.y; }
    else if (mode === 'free') { FP.x = C.tx; FP.z = C.tz + 12; FP.yaw = Math.PI; }
    else { const pick = t => S.rooms.find(r => r.type === t && (r.deck || 0) === DI); const r0 = mode === 'visit' ? (pick('docking_bay') || pick('eva_airlock') || pick('lift') || pick('bridge') || S.rooms.find(r => (r.deck || 0) === DI)) : (pick('captains_quarters') || pick('bridge') || pick('lift')); const c = r0 ? r0.cells[0] : [C.tx / CELL + W / 2 | 0, C.tz / CELL + H / 2 | 0]; fpPlace(c[0], c[1]); FP.yaw = 0; }
    FP.y = mode === 'free' ? 9 : 1.12; if (mode === 'free') FP.pitch = -0.6; fpDress(true); stickEl.hidden = mode === 'ride'; ovl.hidden = false; const hn = ovl.querySelector('.fphint'); hn.hidden = false; clearTimeout(FP.hintT); FP.hintT = setTimeout(() => { hn.hidden = true; }, 7000);
  }
  function fpExit() { if (!FP.on) return; if (FP.eyes) fpEyesShow(fpWalker(), true); FP.eyes = false; FP.on = false; fpDress(false); ovl.hidden = true; buildWalkers(); C.tx = FP.x; C.tz = FP.z; }
  // on-screen thumbstick (left), drag anywhere else to look; keys: W A S D or arrows, Q/E turn, R/F rise and fall in the free camera
  const ovl = document.createElement('div'); ovl.className = 'fpui'; ovl.hidden = true; ovl.setAttribute('aria-hidden', 'true');
  ovl.innerHTML = '<div class="fpstick"><div class="fpknob"></div></div><div class="fphint">Drag to look · tap the floor to walk there · tap someone to see their file</div><div class="fpcross">+</div>';
  wrap.appendChild(ovl); const stickEl = ovl.querySelector('.fpstick'), knob = ovl.querySelector('.fpknob');
  { let sid = null, c0 = null; const R0 = 44;
    stickEl.addEventListener('pointerdown', e => { e.stopPropagation(); sid = e.pointerId; stickEl.setPointerCapture(sid); const r = stickEl.getBoundingClientRect(); c0 = [r.left + r.width / 2, r.top + r.height / 2]; move(e); });
    const move = e => { if (e.pointerId !== sid) return; let dx = e.clientX - c0[0], dy = e.clientY - c0[1]; const d = Math.hypot(dx, dy); if (d > R0) { dx *= R0 / d; dy *= R0 / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; FP.mv = [-dy / R0, dx / R0]; };
    stickEl.addEventListener('pointermove', move);
    const end = e => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; FP.mv = [0, 0]; };
    stickEl.addEventListener('pointerup', end); stickEl.addEventListener('pointercancel', end); }
  const keys = new Set(), ARROWS = { arrowup: 'fwd', arrowdown: 'back', arrowleft: 'turnL', arrowright: 'turnR' };   // v0.199: the letter keys can be changed in Settings → Keys
  const FPK = () => Object.assign({ fwd: 'w', back: 's', left: 'a', right: 'd', turnL: 'q', turnR: 'e', up: 'r', down: 'f' }, (root.KEYMAP && root.KEYMAP()) || {});
  const actOf = k => { if (ARROWS[k]) return ARROWS[k]; const M = FPK(); for (const a of ['fwd', 'back', 'left', 'right', 'turnL', 'turnR', 'up', 'down']) if (M[a] === k) return a; return null; };
  function keyMix() { const k = x => keys.has(x) ? 1 : 0;
    FP.mv = [k('fwd') - k('back'), k('right') - k('left')].map(v => Math.max(-1, Math.min(1, v)));
    FP.turn = Math.max(-1, Math.min(1, k('turnL') - k('turnR'))); FP.rise = k('up') - k('down'); }
  const kd = e => { if (!FP.on || !cv.isConnected || /input|select|textarea/i.test((e.target && e.target.tagName) || '')) return; const a = actOf(e.key.toLowerCase()); if (!a) return; e.preventDefault(); keys.add(a); keyMix(); };
  const ku = e => { const a = actOf(e.key.toLowerCase()); if (!a || !keys.delete(a)) return; if (FP.on) keyMix(); };
  if (!opts.noKeys) { root.addEventListener('keydown', kd); root.addEventListener('keyup', ku); }
  function pickPerson(cxp, cyp) {
    const r = cv.getBoundingClientRect(); v2.set((cxp - r.left) / r.width * 2 - 1, -((cyp - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const vis = walkers.filter(w => w.pid && w.f.visible); const hits = ray.intersectObjects(vis.map(w => w.f), true); if (!hits.length || hits[0].distance > 14) return null;
    let o = hits[0].object; while (o && !vis.some(w => w.f === o)) o = o.parent; const w = vis.find(x => x.f === o); return w ? w.pid : null;
  }
  function cellAt(cxp, cyp) {
    const r = cv.getBoundingClientRect(); v2.set((cxp - r.left) / r.width * 2 - 1, -((cyp - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam); if (!ray.ray.intersectPlane(plane, hit)) return null;
    const x = Math.floor((hit.x + W * CELL / 2) / CELL), y = Math.floor((hit.z + H * CELL / 2) / CELL); return x >= 0 && y >= 0 && x < W && y < H ? [x, y] : null;
  }
  const ptrs = new Map(); let drag = null, pinch = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && !FP.on) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: C.dist }; drag = null; }
    else { drag = { x: e.clientX, y: e.clientY, tx: C.tx, tz: C.tz, moved: 0, paint: opts.isPainting && opts.isPainting() }; if (drag.paint) { const c = cellAt(e.clientX, e.clientY); if (c) opts.onPaint(c[0], c[1]); } } });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; C.dist = Math.max(16, Math.min(110, pinch.dist * pinch.d / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])))); return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
    if (FP.on) { const lx = drag.lx == null ? drag.x : drag.lx, ly = drag.ly == null ? drag.y : drag.ly; drag.lx = e.clientX; drag.ly = e.clientY; const k = calm() ? 0.004 : 0.006; if (FP.mode === 'ride') FP.look -= (e.clientX - lx) * k; else FP.yaw -= (e.clientX - lx) * k; FP.pitch = Math.max(-1.2, Math.min(1.1, FP.pitch - (e.clientY - ly) * k)); return; }
    if (drag.paint) { const c = cellAt(e.clientX, e.clientY); if (c) opts.onPaint(c[0], c[1]); return; }
    const k = C.dist / 600, s = Math.sin(C.yaw), c = Math.cos(C.yaw);
    C.tx = drag.tx - (dx * c + dy * s) * k * 1.6; C.tz = drag.tz - (-dx * s + dy * c) * k * 1.6;
  });
  cv.addEventListener('pointerup', e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (drag && drag.moved < 8 && FP.on) { const pid = pickPerson(e.clientX, e.clientY); if (pid && opts.onPerson) opts.onPerson(pid); else if (FP.mode !== 'ride') { const c = cellAt(e.clientX, e.clientY); if (c) { const pth = FP.mode === 'free' ? [c[1] * W + c[0]] : fpRoute(c[1] * W + c[0]); if (pth) FP.path = pth; } } drag = null; return; }
    if (drag && drag.moved < 8 && !drag.paint) { const dd = dockedAt(e.clientX, e.clientY); if (dd && opts.onDocked) { opts.onDocked(dd); drag = null; return; } const c = cellAt(e.clientX, e.clientY); if (c && opts.onTap) opts.onTap(c[0], c[1]); }
    if (drag && drag.paint && opts.onPaintEnd) opts.onPaintEnd(); drag = null; });
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); if (FP.on) { FP.pitch = Math.max(-1.2, Math.min(1.1, FP.pitch - e.deltaY * 0.001)); return; } C.dist = Math.max(16, Math.min(110, C.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  let last = performance.now();
  (function loop(now) {
    if (!alive) return; raf = requestAnimationFrame(loop);
    if (!cv.isConnected || document.hidden || !S) { last = now; return; }
    if (opts.fps) { if (now - fpsL < 1000 / opts.fps) return; fpsL = now; }   // v0.193: the corner view runs slower
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    C.yaw += (C.yawGoal - C.yaw) * (calm() ? 1 : 0.15);
    if (!slowSaid && root.LOOK && root.LOOK.full() && walkers.length > 8) { slowT += dt; slowN++; if (slowT > 8) { if (slowT / slowN > 1 / 16 && opts.onSlow) { slowSaid = true; opts.onSlow(); } slowT = 0; slowN = 0; } }   // v0.186: suggest the lighter look once if the deck struggles
    { const rk = opts.lowCam ? 0.9 : 0.62, hk = opts.lowCam ? 0.38 : 0.78; cam.position.set(C.tx + Math.sin(C.yaw) * C.dist * rk, C.dist * hk, C.tz + Math.cos(C.yaw) * C.dist * rk); cam.lookAt(C.tx, opts.lowCam ? 1 : 0, C.tz); }   // (lowCam: the reel's cinematic angle)
    rt += dt; if (rt > 0.3) { rt = 0; retarget(); }
    if (!calm() && !(opts.paused && opts.paused())) step(dt);
    if (FP.on) fpFrame(dt, now);
    if (FXL) { FXL.tick(dt); const sk = FXL.shake; if (sk > 0) cam.position.add(new T.Vector3((Math.random() - 0.5) * sk * 2, (Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk * 2)); const tn = FXL.tint; alertLight.intensity = tn ? tn.a * 2.2 : ctime < alarmUntil && !calm() ? 0.25 + 0.2 * Math.abs(Math.sin(ctime * 4)) : 0; R.setClearColor(tn ? new T.Color(0x0b1120).lerp(new T.Color(tn.color), tn.a * 0.6) : 0x0b1120); }
    const fp = opts.follow && opts.follow();
    if (fp !== lastFp) { lastFp = fp; if (ringW) { ringW.f.remove(ringW.ring); ringW = null; } if (fp) C.dist = Math.min(C.dist, 26); }
    if (fp && (!ringW || ringW.pid !== fp || !walkers.includes(ringW))) { const w0 = walkers.find(x => x.pid === fp); if (w0) { if (!w0.ring) { w0.ring = new T.Mesh(new T.RingGeometry(0.42, 0.56, 28), new T.MeshBasicMaterial({ color: 0xf0b44c, side: T.DoubleSide, depthTest: false, transparent: true })); w0.ring.rotation.x = -Math.PI / 2; w0.ring.position.y = 0.04; w0.ring.renderOrder = 4; } w0.f.add(w0.ring); ringW = w0; } }
    if (fp) { const w = walkers.find(x => x.pid === fp); const p = S.people[fp];
      if (w && w.f.visible) { C.tx += (w.f.position.x - C.tx) * (calm() ? 1 : 0.08); C.tz += (w.f.position.z - C.tz) * (calm() ? 1 : 0.08); }
      else if (p && p.act && p.act.room != null && opts.onFollowDeck) { const r = S.rooms.find(q => q.uid === p.act.room); if (r && (r.deck || 0) !== DI && !(w && w.leaving)) opts.onFollowDeck(r.deck || 0); } }
    const blink = Math.sin(now / 160) > 0; deck.traverse(o => { if (o.userData.blink) o.visible = blink || calm(); });
    R.render(scene, cam);
  })(last);
  return {
    canvas: wrap,
    attach(el) { el.appendChild(wrap); size(); },
    snap(type, q) { size(); R.render(scene, cam); return R.domElement.toDataURL(type || 'image/jpeg', q || 0.92); },   // v0.199: photo mode
    resize() { size(); },
    update(state, data, sim, g, di) {
      S = state; D = data; SIM = sim; DI = Math.min(di || 0, S.decks.length - 1);
      const OVk = opts.overlay && opts.overlay(), s = JSON.stringify([DI, OVk, (UI_FX() ? 1 : 0) + S.rooms.map(r => r.cond < 60 ? 1 : 0).join('') + (S.power && S.power.short ? 'P' : ''), SIM.roomOpen && SIM.roomHours ? S.rooms.filter(r => (r.deck || 0) === DI && r.built && SIM.roomHours(r) && SIM.roomHours(r) !== 'always').map(r => SIM.roomOpen(r) ? 1 : 0).join('') : '', (S.herds || []).map(h => h.sp + h.count).join(''), S.rooms.map(r => (r.decor || []).length).join(''), SIM.leaseActive ? SIM.leaseActive().map(l => l.id + ':' + (l.room || '') + ':' + (SIM.roomOpen && l.room != null ? (SIM.roomOpen(S.rooms.find(r => r.uid === l.room)) ? 1 : 0) : '')).join(',') : '', S.fauna ? S.rooms.filter(r => r.type === 'xeno_lab').map(r => JSON.stringify(r.held || {})).join('') : 0, OVk ? S.rooms.filter(r => (r.deck || 0) === DI).map(r => (overlayInfo(OVk, r, S, D, SIM) || {}).text).join('|') : '', S.rooms.map(r => (r.mk || 1) + (r.up ? 'u' : '')).join(''), (S.parts || []).filter(p => p.room).map(p => p.id + p.face + p.x + ',' + p.y).join(''), S.rooms.map(r => r.sealedIn ? 1 : 0).join(''), S.decks.length, (S.shafts || []).length, (S.windows || []).map(w => w.id + w.deck + w.x + w.y + w.side).join(''), S.rooms.map(r => r.finish + r.x + ',' + r.y).join(''), S.decks[DI].hull.join(''), S.decks[DI].corr.join(''), S.rooms.map(r => [r.uid, r.built, r.cond < 30, r.built ? 0 : Math.floor(r.progress), r.cells.length]), S.order.map(id => S.people[id].state + (S.people[id].duty || '') + SIM.mutations(S.people[id]).map(x => x.zone + x.m.type + x.m.tier).join('')), ((opts.guests && opts.guests()) || []).map(g => g.id).join(','), (SIM.visitorsOnBoard ? SIM.visitorsOnBoard() : []).join(','), ((opts.hide && opts.hide()) || []).join(','), ((opts.docked && opts.docked()) || []).map(d => d.id + ':' + (d.S ? 1 : 0)).join(',')]);
      const s2 = s + '|' + (S.companions || []).map(m => m.id + m.ride + m.follow + m.name).join(',');   // v0.263: a new or changed Companion shows up at once
      if (s2 !== sig) { sig = s2; rebuild(); }
      drawGhost(g); size();
    },
    turn(d) { C.yawGoal += d * Math.PI / 2; },
    zoom(f) { C.dist = Math.max(16, Math.min(110, C.dist * f)); },
    home() { C.tx = 4; C.tz = 0; C.dist = 46; },
    get lost() { return cv.dataset.lost === '1'; },
    redock() { try { drawDocked(); } catch (e) {} },
    fxCount() { return FXL2.length; },
    focusCells(cells, dist) { if (!cells || !cells.length) return; C.tx = cells.reduce((a, c) => a + wx(c[0]), 0) / cells.length; C.tz = cells.reduce((a, c) => a + wz(c[1]), 0) / cells.length; if (dist) C.dist = dist; },
    fpEyes(on) { FP.eyes = !!on; if (!on) fpEyesShow(fpWalker(), true); },
    fpEyesOn() { return !!FP.eyes; },
    followDist(d) { if (d) C.dist = d; return C.dist; },
    soundNear() {   // v0.191: how close the camera is to each room on this deck (1 = right up close), for room sound
      if (!S || !cv.isConnected || document.hidden) return []; const fp = FP.on, tx = fp ? FP.x : C.tx, tz = fp ? FP.z : C.tz, zf = fp ? 1 : Math.max(0, Math.min(1, (62 - C.dist) / 44)); if (!zf) return [];
      const out = []; for (const r of S.rooms) { if ((r.deck || 0) !== DI || !r.built || r._fx === 'off' || r._fx === 'nopower' || r._fx === 'sealed') continue; const cx = r.cells.reduce((a, c) => a + wx(c[0]), 0) / r.cells.length, cz = r.cells.reduce((a, c) => a + wz(c[1]), 0) / r.cells.length;
        const n = Math.max(0, 1 - Math.hypot(cx - tx, cz - tz) / (fp ? 10 : 16)) * zf; if (n > 0.02) out.push({ type: r._fx === 'damaged' || r._fx === 'broken' ? 'trouble' : r.type, near: n }); } return out; },
    refresh() { sig = ''; },
    relook() { try { if (S) buildWalkers(); } catch (e) { console.warn('relook:', e); } },
    fpEnter(mode, pid) { if (S) fpEnter(mode, pid); },
    fpExit() { fpExit(); },
    fpWalkTo(x, y) { if (!FP.on || FP.mode === 'ride') return false; const p = FP.mode === 'free' ? [y * W + x] : fpRoute(y * W + x); if (p) FP.path = p; return !!p; },
    fpTurn(d) { if (FP.on) { if (FP.mode === 'ride') FP.look += d * Math.PI / 4; else FP.yaw += d * Math.PI / 4; } },
    fpStep(d) { if (FP.on && FP.mode !== 'ride') { const c = fpCell(), sy = Math.sin(FP.yaw), cy = Math.cos(FP.yaw), ax = Math.abs(sy) > Math.abs(cy) ? [Math.sign(sy), 0] : [0, Math.sign(cy)], tx = c[0] + ax[0] * d, ty = c[1] + ax[1] * d; if (tx >= 0 && ty >= 0 && tx < W && ty < H) { const p = FP.mode === 'free' ? [ty * W + tx] : fpRoute(ty * W + tx); if (p) FP.path = p; } } },
    fpRise(d) { if (FP.on && FP.mode === 'free') FP.y = Math.max(0.3, Math.min(40, FP.y + d * 2)); },
    fpInfo() { if (!FP.on || !S) return null; const c = fpCell(), i = c[1] * W + c[0], r = OWN.get(i), near = walkers.filter(w => w.pid && w.f.visible && w.pid !== FP.pid && !(FP.mode === 'captain' && w.pid === S.captain)).map(w => [w.pid, Math.hypot(w.f.position.x - FP.x, w.f.position.z - FP.z)]).filter(a => a[1] < 5).sort((a, b) => a[1] - b[1]).map(a => a[0]);
      return { mode: FP.mode, pid: FP.pid, cell: c, room: r ? r.uid : null, corridor: !!S.decks[DI].corr[i], near, lift: !!(r && r.type === 'lift'), moving: !!FP.path.length, x: FP.x, z: FP.z, yaw: FP.yaw }; },
    playEvent(spec) { alarmUntil = ctime + 20; if (!FXL || !S) return; FXL.setShip({ center: new T.Vector3(0, 0, 0), size: new T.Vector3(W * CELL, 3, H * CELL), point: h => new T.Vector3(wx(h.cell[0]), 1.0, wz(h.cell[1])) }); FXL.play(Object.assign({}, spec, { inside: true, onDeck: h => (h.deck || 0) === DI })); },
    dockedList() { return dockedObjs.map(g => ({ id: g.userData.dockedId, crew: g.children.filter(c => c.userData.crewName).length })); },
    guestList() { return walkers.filter(w => w.guest && w.f.visible).map(w => ({ id: w.guest.id, name: w.guest.name, ship: w.guest.ship })); },
    debugWalkers() { return walkers.filter(w => !w.still).map(w => ({ id: w.id, orbit: !!w.orbit, rig: !!w.f.userData.rig, held: (w.f.userData.rig && w.f.userData.rig.held && w.f.userData.rig.held.userData.id) || '', pose: (w.spec || {}).pose || '', x: w.f.position.x, z: w.f.position.z, ok: [w.at, ...w.path].every((c, i, a) => !i || canStep(a[i - 1], c)) })); },
    dispose() { alive = false; cancelAnimationFrame(raf); root.removeEventListener('keydown', kd); root.removeEventListener('keyup', ku); R.dispose(); try { R.forceContextLoss(); } catch (_) {} wrap.remove(); },
  };
}
/* v0.94: room pictures for the build catalog, drawn with the same models as the deck (so a visual pass updates them too) */
const THUMBS = {}; let TR = null;
function thumb(D, type, px) {
  if (!ok) return null; px = px || 96; const key = type + ':' + px; if (THUMBS[key]) return THUMBS[key];
  const def = D.room[type], mod = D.ship.modules[type]; if (!def || !mod) return null;
  try {
    if (!TR) { TR = { R: new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }), scene: new T.Scene(), cam: new T.PerspectiveCamera(30, 1, 0.5, 500) }; TR.R.setPixelRatio(1); TR.R.setClearColor(0x000000, 0);
      const sun = new T.DirectionalLight(0xffe2b8, 1.2); sun.position.set(-20, 40, 18); TR.scene.add(sun); TR.scene.add(new T.AmbientLight(0x56648a, 0.75)); }
    TR.R.setSize(px, px, false);
    const v = mod.variants[0], cells = []; (v.mask || ['#']).forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') cells.push([x, y]); }));
    const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1, wx = x => (x + 0.5 - w / 2) * CELL, wz = y => (y + 0.5 - h / 2) * CELL;
    const g = new T.Group(), col = DEPT[def.dept] || 0x777777;
    if (v.round) { const n = Math.sqrt(cells.length); add(g, new T.CylinderGeometry(n * CELL / 2 - 0.1, n * CELL / 2 - 0.1, 0.3, 32), toon(col), 0, 0.05, 0, 1.03); }
    else { g.add(tiles(cells, 0.3, toon(col), 0.05, wx, wz));
      for (const [x, y] of cells) for (const [a, b, ex, ez, sw, sd] of [[1, 0, .5, 0, .12, 1], [-1, 0, -.5, 0, .12, 1], [0, 1, 0, .5, 1, .12], [0, -1, 0, -.5, 1, .12]])
        if (!cells.some(c => c[0] === x + a && c[1] === y + b)) { const wm = add(g, BOX, toon(mix(col, 0xffffff, 0.25)), wx(x) + ex * CELL * 0.96, 0.45, wz(y) + ez * CELL * 0.96); wm.scale.set(sw * CELL, 0.9, sd * CELL); } }
    props(g, type, cells, col, wx, wz); TR.scene.add(g);
    const span = Math.max(w, h) * CELL, d = span * 1.55 + 3; TR.cam.position.set(d * 0.55, d * 0.8, d * 0.75); TR.cam.lookAt(0, 0.5, 0); TR.cam.aspect = 1; TR.cam.updateProjectionMatrix();
    TR.R.render(TR.scene, TR.cam); const url = TR.R.domElement.toDataURL('image/png'); TR.scene.remove(g);
    g.traverse(o => { if (o.geometry && o.geometry !== BOX) o.geometry.dispose(); });
    return (THUMBS[key] = url);
  } catch (e) { return null; }
}
root.DECKVIEW = { ok, create, overlayInfo, thumb };
})(window);
