/* SPACED: Manifest — deck prototype.
   One deck of the ship as a city-builder diorama: snap-in modules with shape variants and finishes,
   corridors, hull pieces, sealed sections to repair, crew walking, mass and fuel per jump. */
(async function () {
'use strict';
const T = THREE, $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const live = m => { const p = document.createElement('p'); p.textContent = m; $('#live').appendChild(p); while ($('#live').childNodes.length > 4) $('#live').firstChild.remove(); };
const DATA = await (await fetch('../data/modules.json')).json();
const MOD = Object.fromEntries(DATA.modules.map(m => [m.id, m]));
const CELL = 2, KEY = 'spaced-manifest-deckproto';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- state ---------- */
let G;
function fresh() {
  const [w, h] = DATA.start.grid;
  G = { w, h, hull: new Array(w * h).fill(0), corr: new Array(w * h).fill(0), mods: [], uid: 1, metals: DATA.start.metals };
  const fillR = (r, arr, v) => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) arr[y * w + x] = v; };
  DATA.start.open.forEach(r => fillR(r, G.hull, 1)); DATA.start.sealed.forEach(r => fillR(r, G.hull, 2)); DATA.start.corridor.forEach(r => fillR(r, G.corr, 1));
}
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.hull) { G = s; return; } } catch (e) {} fresh(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
load();
const I = (x, y) => y * G.w + x;
const inB = (x, y) => x >= 0 && y >= 0 && x < G.w && y < G.h;
const COLS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', cellName = (x, y) => (x < 26 ? COLS[x] : 'A' + COLS[x - 26]) + (y + 1);
function occAt(x, y) { return G.mods.find(m => m.cells.some(c => c[0] === x && c[1] === y)); }
function maskCells(mask, rot) {
  let c = []; mask.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.push([x, y]); }));
  for (let r = 0; r < (rot % 4); r++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
  return c.map(([x, y]) => [x - mx, y - my]);
}
const canAfford = cost => Object.entries(cost).every(([k, v]) => (G[k] || 0) >= v);
const pay = cost => { for (const [k, v] of Object.entries(cost)) G[k] -= v; };
function checkModule(cells, x, y) {
  for (const [dx, dy] of cells) {
    const cx = x + dx, cy = y + dy;
    if (!inB(cx, cy)) return 'Off the edge of the deck.';
    if (G.hull[I(cx, cy)] === 0) return 'Outside the hull. Add a hull section first.';
    if (G.hull[I(cx, cy)] === 2) return 'That area is sealed. Repair it first.';
    if (occAt(cx, cy)) return 'Another module is in the way.';
  }
  return '';
}
function checkHull(cells, x, y) {
  let touches = false;
  for (const [dx, dy] of cells) {
    const cx = x + dx, cy = y + dy;
    if (!inB(cx, cy)) return 'Past the edge of the build area.';
    if (G.hull[I(cx, cy)]) return 'Overlaps the existing hull.';
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inB(cx + ax, cy + ay) && G.hull[I(cx + ax, cy + ay)]) touches = true;
  }
  return touches ? '' : 'Hull sections must attach to the existing hull.';
}
/* Connection: a module touching a corridor is connected (door on that wall).
   Walk-through rooms (parks, bars, galleys, lifts) pass the connection on to any room beside them.
   Private rooms (quarters, reactor, med bay...) only connect to a corridor or a walk-through room. */
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function connInfo() {
  const info = new Map(), byCell = new Map();
  for (const m of G.mods) for (const [x, y] of m.cells) byCell.set(I(x, y), m);
  const q = [];
  for (const m of G.mods) {
    if (m.type === 'lift') { info.set(m.uid, { via: 'lift', door: null }); q.push(m); continue; }
    for (const [x, y] of m.cells) { const e = N4.find(([a, b]) => inB(x + a, y + b) && G.corr[I(x + a, y + b)]);
      if (e) { info.set(m.uid, { via: 'corridor', door: [x, y, e[0], e[1]] }); q.push(m); break; } }
  }
  while (q.length) {
    const m = q.shift(); if (!MOD[m.type].walkthrough) continue;
    for (const [x, y] of m.cells) for (const [a, b] of N4) {
      const o = byCell.get(I(x + a, y + b)); if (!o || o === m || info.has(o.uid)) continue;
      info.set(o.uid, { via: m.uid, door: [x, y, a, b] }); q.push(o);
    }
  }
  return info;
}
let CONN = new Map();
function refreshConn() { CONN = connInfo(); }
function connected(m) { return CONN.has(m.uid); }
function viaText(m) { const c = CONN.get(m.uid); if (!c) return 'not connected'; if (c.via === 'corridor') return 'door onto a corridor'; if (c.via === 'lift') return 'lift shaft'; const o = G.mods.find(x => x.uid === c.via); return 'door through the ' + (o ? MOD[o.type].label.toLowerCase() : 'next room'); }
function stats() {
  let hull = 0, sealed = 0; for (const v of G.hull) { if (v) hull++; if (v === 2) sealed++; }
  const modCells = G.mods.reduce((a, m) => a + m.cells.length, 0);
  const mass = hull + modCells * 0.6 + G.corr.reduce((a, v) => a + v, 0) * 0.1;
  const beds = G.mods.filter(m => m.type === 'quarters').reduce((a, m) => a + m.cells.length * 4, 0);
  return { hull, sealed, mass: Math.round(mass), fuel: Math.round(mass * DATA.fuelPerMass * 10) / 10, beds, unconnected: G.mods.filter(m => !connected(m)).length,
    km: (hull * DATA.cellMeters * DATA.cellMeters / 1e6).toFixed(3) };
}

/* ---------- 3D look ---------- */
const view = $('#view');
const R = new T.WebGLRenderer({ antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setClearColor(0x0b1120);
view.insertBefore(R.domElement, view.firstChild); R.domElement.setAttribute('aria-hidden', 'true');
const scene = new T.Scene();
const sun = new T.DirectionalLight(0xffe2b8, 1.2); sun.position.set(-20, 40, 18); scene.add(sun); scene.add(new T.AmbientLight(0x56648a, 0.65));
const gm = (() => { const t = new T.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })();
const MATS = {}; const toon = c => MATS[c] || (MATS[c] = new T.MeshToonMaterial({ color: c, gradientMap: gm }));
const glow = c => MATS['g' + c] || (MATS['g' + c] = new T.MeshBasicMaterial({ color: c }));
const INK = new T.MeshBasicMaterial({ color: 0x06070a, side: T.BackSide });
function add(p, geo, m, x, y, z, ol) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); p.add(o); if (ol) { const k = new T.Mesh(geo, INK); k.scale.setScalar(ol); o.add(k); } return o; }
const BOX = new T.BoxGeometry(1, 1, 1);
const wx = x => (x + 0.5) * CELL - G.w * CELL / 2, wz = y => (y + 0.5) * CELL - G.h * CELL / 2;
// starfield under the deck
{ const p = []; for (let i = 0; i < 700; i++) p.push((Math.random() - .5) * 400, -30 - Math.random() * 60, (Math.random() - .5) * 400);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xf4ead2, size: 1.4, sizeAttenuation: false }))); }
const mix = (a, b, t) => { const A = new T.Color(a), B = new T.Color(b); return A.lerp(B, t).getHex(); };
function sprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  let fs = 64; x.font = '700 ' + fs + 'px system-ui,sans-serif'; while (x.measureText(text).width > 460 && fs > 28) { fs -= 4; x.font = '700 ' + fs + 'px system-ui,sans-serif'; }
  const tw = x.measureText(text).width; x.fillStyle = 'rgba(11,10,9,.8)'; x.beginPath(); (x.roundRect ? x.roundRect(256 - tw / 2 - 18, 20, tw + 36, 88, 16) : x.rect(256 - tw / 2 - 18, 20, tw + 36, 88)); x.fill();
  x.fillStyle = '#f1e6d0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(6, 1.5, 1); s.renderOrder = 10; return s;
}
let deck = new T.Group(); scene.add(deck);
let ghost = new T.Group(); scene.add(ghost);
function tileMesh(cells, h, m, y) {
  const im = new T.InstancedMesh(BOX, m, Math.max(1, cells.length)); const d = new T.Object3D(); im.count = cells.length;
  cells.forEach(([x, z], i) => { d.position.set(wx(x), y, wz(z)); d.scale.set(CELL * 0.98, h, CELL * 0.98); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); return im;
}
function props(g, m, def, cells, col) {
  const cx = cells.reduce((a, c) => a + wx(c[0]), 0) / cells.length, cz = cells.reduce((a, c) => a + wz(c[1]), 0) / cells.length;
  const each = f => cells.forEach(([x, y], i) => f(wx(x), wz(y), i));
  switch (m.type) {
    case 'park': each((x, z, i) => { add(g, new T.CylinderGeometry(0.12, 0.15, 0.6, 6), toon(0x6a4a2a), x + (i % 2 ? .4 : -.3), 0.5, z + .2); add(g, new T.ConeGeometry(0.55, 1.2, 8), toon(i % 3 ? 0x5f9a48 : 0x7fb055), x + (i % 2 ? .4 : -.3), 1.3, z + .2, 1.06); }); break;
    case 'farms': each((x, z) => { for (let r = -1; r <= 1; r++) add(g, new T.BoxGeometry(1.6, 0.35, 0.3), toon(0x6fb04a), x, 0.35, z + r * 0.55); }); break;
    case 'quarters': each((x, z, i) => { add(g, new T.BoxGeometry(1.5, 1.1 + (i % 2) * 0.5, 1.5), toon(col), x, 0.7, z, 1.04); add(g, new T.BoxGeometry(1.52, 0.12, 1.52), glow(0xf0a63a), x, 0.9, z); }); break;
    case 'bar': each((x, z) => { add(g, new T.CylinderGeometry(0.4, 0.4, 0.5, 10), toon(0x3a2a20), x, 0.4, z, 1.06); add(g, new T.SphereGeometry(0.12, 8, 6), glow(0xff8a3a), x, 0.8, z); }); break;
    case 'school': each((x, z) => { for (let r = 0; r < 2; r++) add(g, new T.BoxGeometry(0.5, 0.35, 0.4), toon(0xd9d2c4), x - .4 + r * .8, 0.35, z); }); add(g, new T.BoxGeometry(1.4, 0.8, 0.1), toon(0x2e4a3a), cx, 0.7, cz - .8); break;
    case 'medbay': each((x, z) => { add(g, new T.BoxGeometry(1.2, 0.35, 0.6), toon(0xd9d2c4), x, 0.35, z); add(g, new T.BoxGeometry(0.25, 0.25, 0.05), glow(0xff6b4a), x, 0.9, z - .6); }); break;
    case 'galley': each((x, z) => { add(g, new T.BoxGeometry(1.5, 0.6, 0.6), toon(0x8a8f86), x, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.05, 0.3), glow(0xff8a3a), x, 0.72, z); }); break;
    case 'workshop': each((x, z) => { add(g, new T.BoxGeometry(1.5, 0.6, 0.7), toon(0x2e2a26), x, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.4, 0.4), toon(0x8a8f86), x - .3, 0.9, z); }); break;
    case 'reactor': add(g, new T.CylinderGeometry(1.2, 1.5, 2.4, 16), toon(0x8a8f86), cx, 1.3, cz, 1.04); add(g, new T.CylinderGeometry(0.6, 0.6, 2.6, 14), glow(0x7af0ff), cx, 1.4, cz); break;
    case 'lift': add(g, new T.CylinderGeometry(0.7, 0.7, 3.2, 12), toon(0x4f534e), cx, 1.6, cz, 1.05); add(g, new T.TorusGeometry(0.75, 0.08, 6, 20), glow(0xf0a63a), cx, 2.6, cz).rotation.x = Math.PI / 2; break;
  }
}
function buildDeck() {
  refreshConn();
  scene.remove(deck); deck = new T.Group(); scene.add(deck);
  const open = [], sealed = [], corr = [], edges = [];
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const v = G.hull[I(x, y)]; if (!v) continue;
    (G.corr[I(x, y)] ? corr : v === 2 ? sealed : open).push([x, y]);
    for (const [a, b, ex, ez, sw, sd] of [[1, 0, .5, 0, .2, 1], [-1, 0, -.5, 0, .2, 1], [0, 1, 0, .5, 1, .2], [0, -1, 0, -.5, 1, .2]])
      if (!inB(x + a, y + b) || !G.hull[I(x + a, y + b)]) edges.push([wx(x) + ex * CELL, wz(y) + ez * CELL, sw, sd]);
  }
  deck.add(tileMesh(open, 0.3, toon(0x3a3632), -0.15));
  deck.add(tileMesh(sealed, 0.3, toon(0x1a1816), -0.15));
  const cm = tileMesh(corr, 0.32, toon(0x5d625c), -0.13); deck.add(cm);
  { const im = tileMesh(corr, 0.02, glow(0xf0a63a), 0.04); const d = new T.Object3D();
    corr.forEach(([x, z], i) => { d.position.set(wx(x), 0.04, wz(z)); d.scale.set(CELL * 0.18, 0.02, CELL * 0.18); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.instanceMatrix.needsUpdate = true; deck.add(im); }
  // hull walls
  const wm = new T.InstancedMesh(BOX, toon(0x8a8f86), Math.max(1, edges.length)); wm.count = edges.length; const d = new T.Object3D();
  edges.forEach(([x, z, sw, sd], i) => { d.position.set(x, 0.55, z); d.scale.set(sw * CELL + (sw < 1 ? 0 : 0.2), 1.4, sd * CELL + (sd < 1 ? 0 : 0.2)); d.updateMatrix(); wm.setMatrixAt(i, d.matrix); });
  deck.add(wm);
  // sealed hatching marks
  sealed.forEach(([x, y], i) => { if ((x + y) % 2 === 0) add(deck, new T.BoxGeometry(CELL * 0.9, 0.04, 0.12), glow(0x6d4a1c), wx(x), 0.02, wz(y)).rotation.y = Math.PI / 4; });
  // modules
  for (const m of G.mods) {
    const def = MOD[m.type], v = def.variants.find(x => x.id === m.variant) || def.variants[0], fin = DATA.finishes.find(f => f.id === m.finish) || DATA.finishes[0];
    const col = fin.tint ? mix(def.color, fin.tint, 0.55) : parseInt(def.color.slice(1), 16);
    const g = new T.Group(); deck.add(g); g.userData.mod = m.uid;
    if (v.round) {
      const n = Math.sqrt(m.cells.length), cx = m.cells.reduce((a, c) => a + wx(c[0]), 0) / m.cells.length, cz = m.cells.reduce((a, c) => a + wz(c[1]), 0) / m.cells.length;
      add(g, new T.CylinderGeometry(n * CELL / 2 - 0.1, n * CELL / 2 - 0.1, 0.3, 32), toon(col), cx, 0.05, cz, 1.03);
      const ring = add(g, new T.TorusGeometry(n * CELL / 2 - 0.15, 0.14, 6, 40), toon(mix(col, 0xffffff, 0.3)), cx, 0.35, cz); ring.rotation.x = Math.PI / 2;
    } else {
      g.add(tileMesh(m.cells, 0.3, toon(col), 0.05));
      for (const [x, y] of m.cells) for (const [a, b, ex, ez, sw, sd] of [[1, 0, .5, 0, .12, 1], [-1, 0, -.5, 0, .12, 1], [0, 1, 0, .5, 1, .12], [0, -1, 0, -.5, 1, .12]])
        if (!m.cells.some(c => c[0] === x + a && c[1] === y + b)) add(g, BOX, toon(mix(col, 0xffffff, 0.25)), wx(x) + ex * CELL * 0.96, 0.45, wz(y) + ez * CELL * 0.96).scale.set(sw * CELL, 0.5, sd * CELL);
    }
    props(g, m, def, m.cells, col);
    const ci = CONN.get(m.uid);
    if (ci && ci.door) { const [x, y, a, b] = ci.door; const dr = add(g, BOX, glow(0xf0a63a), wx(x) + a * CELL * 0.48, 0.55, wz(y) + b * CELL * 0.48); dr.scale.set(a ? 0.12 : CELL * 0.45, 0.7, b ? 0.12 : CELL * 0.45); }
    if (!connected(m)) { const w = add(g, new T.SphereGeometry(0.3, 10, 8), glow(0xff3b2a), wx(m.cells[0][0]), 2.2, wz(m.cells[0][1])); w.userData.blink = true; }
    const lab = sprite(v.label === def.label ? def.label : def.label + ' · ' + v.label);
    lab.position.set(m.cells.reduce((a, c) => a + wx(c[0]), 0) / m.cells.length, 3.2, m.cells.reduce((a, c) => a + wz(c[1]), 0) / m.cells.length); g.add(lab);
  }
  buildWalkers();
}

/* ---------- crew walking the corridors ---------- */
let walkers = [];
function buildWalkers() {
  walkers.forEach(w => scene.remove(w.f)); walkers = [];
  const walk = new Set(); G.corr.forEach((v, i) => { if (v && G.hull[i] === 1) walk.add(i); });
  const targets = [];
  for (const m of G.mods) if (connected(m)) for (const [x, y] of m.cells) { if (MOD[m.type].walkthrough) walk.add(I(x, y)); targets.push(I(x, y)); }
  const owner = new Map(); for (const m of G.mods) for (const [x, y] of m.cells) owner.set(I(x, y), m.uid);
  for (const t of targets) walk.add(t);
  const nodes = [...walk]; if (nodes.length < 2) return;
  const n = Math.min(18, 4 + Math.floor(stats().beds / 3));
  const suits = [0x6e7a6a, 0xb5562b, 0x3d4a52, 0xc98a2e, 0x5b4a6e, 0x8a8f86], skins = [0xf3d3b8, 0xc98d63, 0x7c4a2d, 0xa56a43];
  for (let k = 0; k < n; k++) {
    const f = new T.Group();
    add(f, new T.CylinderGeometry(0.22, 0.26, 0.8, 8), toon(suits[k % suits.length]), 0, 0.45, 0, 1.1);
    add(f, new T.SphereGeometry(0.2, 10, 8), toon(skins[k % skins.length]), 0, 1.05, 0, 1.1);
    scene.add(f);
    const start = nodes[Math.floor(Math.random() * nodes.length)];
    f.position.set(wx(start % G.w), 0, wz((start / G.w) | 0));
    walkers.push({ f, at: start, path: [], t: 0, wait: Math.random() * 3, walk, owner, targets: targets.length ? targets : nodes });
  }
}
function route(w) {
  const goal = w.targets[Math.floor(Math.random() * w.targets.length)];
  const gOwner = w.owner.get(goal), here = w.owner.get(w.at);
  const pass = i => { const o = w.owner.get(i); if (o == null) return true; const m = G.mods.find(x => x.uid === o); return (m && MOD[m.type].walkthrough) || o === gOwner || o === here; };
  const prev = new Map([[w.at, -1]]), q = [w.at];
  while (q.length) { const c = q.shift(); if (c === goal) break; const x = c % G.w, y = (c / G.w) | 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b; if (!inB(nx, ny)) continue; const ni = I(nx, ny); if (w.walk.has(ni) && !prev.has(ni) && pass(ni)) { prev.set(ni, c); q.push(ni); } } }
  if (!prev.has(goal)) return [];
  const p = []; for (let c = goal; c !== w.at && c !== -1; c = prev.get(c)) p.unshift(c); return p;
}
function stepWalkers(dt) {
  for (const w of walkers) {
    const ax = wx(w.at % G.w), az = wz((w.at / G.w) | 0);
    if (!w.path.length) { w.f.position.set(ax, 0, az); w.wait -= dt; if (w.wait <= 0) { w.path = route(w); w.wait = 1 + Math.random() * 4; w.t = 0; } continue; }
    const nx = w.path[0], bx = wx(nx % G.w), bz = wz((nx / G.w) | 0);
    w.t += dt * 1.6;
    if (w.t >= 1) { w.at = w.path.shift(); w.t = 0; continue; }
    w.f.position.set(ax + (bx - ax) * w.t, Math.abs(Math.sin(w.t * Math.PI)) * 0.06, az + (bz - az) * w.t);
    w.f.rotation.y = Math.atan2(bx - ax, bz - az);
  }
}

/* ---------- camera: angled diorama, pan, pinch, turn ---------- */
const cam = new T.PerspectiveCamera(38, 1, 0.5, 1500);
const C = { tx: 0, tz: 0, yaw: Math.PI * 0.12, yawGoal: Math.PI * 0.12, dist: 52 };
function sizeView() { const w = view.clientWidth, h = Math.round(Math.min(Math.max(innerHeight * 0.58, 320), 640)); R.setSize(w, h, false); R.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); }
function placeCam() {
  C.yaw += (C.yawGoal - C.yaw) * (calm() ? 1 : 0.15);
  const d = C.dist; cam.position.set(C.tx + Math.sin(C.yaw) * d * 0.62, d * 0.78, C.tz + Math.cos(C.yaw) * d * 0.62); cam.lookAt(C.tx, 0, C.tz);
}
const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), v2 = new T.Vector2(), hit = new T.Vector3();
function cellAt(clientX, clientY) {
  const r = R.domElement.getBoundingClientRect(); v2.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(v2, cam); if (!ray.ray.intersectPlane(plane, hit)) return null;
  const x = Math.floor((hit.x + G.w * CELL / 2) / CELL), y = Math.floor((hit.z + G.h * CELL / 2) / CELL); return inB(x, y) ? [x, y] : null;
}
const ptrs = new Map(); let drag = null, pinch = null, painting = false;
const cv = R.domElement;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: C.dist }; drag = null; }
  else { drag = { x: e.clientX, y: e.clientY, tx: C.tx, tz: C.tz, moved: 0 }; painting = UI.mode === 'corridor'; if (painting) paintAt(e.clientX, e.clientY, true); } });
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; C.dist = Math.max(18, Math.min(110, pinch.dist * pinch.d / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])))); return; }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
  if (painting) { paintAt(e.clientX, e.clientY, false); return; }
  const k = C.dist / 600, s = Math.sin(C.yaw), c = Math.cos(C.yaw);
  C.tx = drag.tx - (dx * c + dy * s) * k * 1.6; C.tz = drag.tz - (-dx * s + dy * c) * k * 1.6;
});
cv.addEventListener('pointerup', e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (drag && drag.moved < 8 && !painting) tap(e.clientX, e.clientY);
  if (painting) { painting = false; buildDeck(); save(); renderUI(); }
  drag = null;
});
cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; painting = false; });
cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = Math.max(18, Math.min(110, C.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
$('#rotL').onclick = () => { C.yawGoal -= Math.PI / 2; }; $('#rotR').onclick = () => { C.yawGoal += Math.PI / 2; };
$('#zin').onclick = () => { C.dist = Math.max(18, C.dist * 0.8); }; $('#zout').onclick = () => { C.dist = Math.min(110, C.dist * 1.25); };
$('#home').onclick = () => { C.tx = 0; C.tz = 0; C.dist = 52; };

/* ---------- tools ---------- */
const UI = { corrErase: false, mode: 'look', mod: 'quarters', variant: 'block', finish: 'standard', rot: 0, gx: 12, gy: 7, piece: 'straight', sel: null, paintAdd: true };
function curCells() { if (UI.mode === 'hull') { const p = DATA.hullPieces.find(h => h.id === UI.piece); return maskCells(p.mask, UI.rot); }
  const v = MOD[UI.mod].variants.find(x => x.id === UI.variant) || MOD[UI.mod].variants[0]; return maskCells(v.mask, v.round ? 0 : UI.rot); }
function curCheck() {
  const cells = curCells();
  if (UI.mode === 'hull') { const p = DATA.hullPieces.find(h => h.id === UI.piece); return checkHull(cells, UI.gx, UI.gy) || (canAfford(p.cost) ? '' : 'Not enough metals.'); }
  return checkModule(cells, UI.gx, UI.gy) || (canAfford(MOD[UI.mod].cost) ? '' : 'Not enough metals.');
}
function drawGhost() {
  scene.remove(ghost); ghost = new T.Group(); scene.add(ghost);
  if (UI.mode !== 'build' && UI.mode !== 'hull') return;
  const bad = curCheck(), m = new T.MeshBasicMaterial({ color: bad ? 0xff5a3a : 0x8fd18a, transparent: true, opacity: 0.45, depthWrite: false });
  for (const [dx, dy] of curCells()) { const b = new T.Mesh(BOX, m); b.position.set(wx(UI.gx + dx), 0.6, wz(UI.gy + dy)); b.scale.set(CELL * 0.92, 1.0, CELL * 0.92); ghost.add(b); }
}
function tap(cx, cy) {
  const c = cellAt(cx, cy); if (!c) return;
  const [x, y] = c;
  if (UI.mode === 'look') { const m = occAt(x, y); UI.sel = m ? m.uid : null; renderUI(); if (m) live(MOD[m.type].label + ' selected.'); else if (G.corr[I(x, y)]) toast('Corridor. To remove it, use Corridor → Erase, or build a room over it.'); return; }
  if (UI.mode === 'build' || UI.mode === 'hull') {
    const cells = curCells(), w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
    UI.gx = Math.max(0, Math.min(G.w - w, x - Math.floor(w / 2))); UI.gy = Math.max(0, Math.min(G.h - h, y - Math.floor(h / 2)));
    drawGhost(); renderUI(); return;
  }
  if (UI.mode === 'repair') repairAt(x, y);
}
function paintAt(cx, cy, first) {
  const c = cellAt(cx, cy); if (!c) return; const i = I(c[0], c[1]);
  UI.paintAdd = !UI.corrErase;
  if (UI.paintAdd) { if (G.hull[i] !== 1 || G.corr[i] || occAt(c[0], c[1]) || G.metals < DATA.corridorCost.metals) return; G.corr[i] = 1; G.metals -= DATA.corridorCost.metals; }
  else if (G.corr[i]) { G.corr[i] = 0; G.metals += DATA.corridorCost.metals; }
  buildDeck();
}
function repairAt(x, y) {
  if (G.hull[I(x, y)] !== 2) { live('That spot is not sealed.'); return toast('Tap a dark, sealed area to repair it.'); }
  if (!canAfford(DATA.repairCost)) return toast('Not enough metals.');
  pay(DATA.repairCost);
  const q = [[x, y]]; let n = 0;
  while (q.length) { const [a, b] = q.pop(); if (!inB(a, b) || G.hull[I(a, b)] !== 2) continue; G.hull[I(a, b)] = 1; n++; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
  buildDeck(); save(); renderUI(); toast('Section repaired: ' + n + ' cells opened.');
}
function place() {
  const why = curCheck(); if (why) { toast(why); return; }
  const cells = curCells().map(([dx, dy]) => [UI.gx + dx, UI.gy + dy]);
  if (UI.mode === 'hull') { const p = DATA.hullPieces.find(h => h.id === UI.piece); pay(p.cost); cells.forEach(([x, y]) => G.hull[I(x, y)] = 1); toast(p.label + ' added to the hull.'); }
  else { pay(MOD[UI.mod].cost);
    let removed = 0; for (const [x, y] of cells) if (G.corr[I(x, y)]) { G.corr[I(x, y)] = 0; G.metals += DATA.corridorCost.metals; removed++; }
    if (removed) live(removed + ' corridor cells cleared under the new room.');
    const m = { uid: G.uid++, type: UI.mod, variant: UI.variant, finish: UI.finish, rot: UI.rot, cells }; G.mods.push(m); refreshConn();
    toast(MOD[UI.mod].label + ' built' + (connected(m) ? '.' : '. It needs a corridor next to it.')); }
  save(); buildDeck(); drawGhost(); renderUI();
}
function demolish(uid) {
  const m = G.mods.find(x => x.uid === uid); if (!m) return;
  for (const [k, v] of Object.entries(MOD[m.type].cost)) G[k] += Math.floor(v / 2);
  G.mods = G.mods.filter(x => x !== m); UI.sel = null; save(); buildDeck(); renderUI(); toast(MOD[m.type].label + ' removed (half the metals back).');
}
let toastT; function toast(t) { live(t); let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => el.remove(), 3000); }

/* ---------- panel UI (everything is doable from here, without the 3D view) ---------- */
function maskHTML(mask, round) { const w = Math.max(...mask.map(r => r.length)); return `<span class="mask${round ? ' round' : ''}" aria-hidden="true" style="grid-template-columns:repeat(${w},8px)">${mask.map(r => [...r.padEnd(w, '.')].map(ch => `<i class="${ch === '#' ? 'on' : ''}"></i>`).join('')).join('')}</span>`; }
const sel = (id, label, opts, val) => `<label class="field" style="flex:1;min-width:90px"><span>${label}</span><select id="${id}">${opts.map(([v, l]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
function posControls() {
  return `<div class="row" style="flex-wrap:nowrap;gap:6px">${sel('px', 'Column', Array.from({ length: G.w }, (_, i) => [i, cellName(i, 0).replace(/\d+$/, '')]), UI.gx)}${sel('py', 'Row', Array.from({ length: G.h }, (_, i) => [i, String(i + 1)]), UI.gy)}</div>
   <div class="row"><button class="btn small" id="nl" aria-label="Move left">◀</button><button class="btn small" id="nu" aria-label="Move up">▲</button><button class="btn small" id="nd" aria-label="Move down">▼</button><button class="btn small" id="nr" aria-label="Move right">▶</button>
   <button class="btn small" id="rot">Rotate</button><button class="btn primary" id="place">Place</button></div>
   <p class="muted" style="font-size:.85rem;margin:4px 0 0">Tap the deck to move the green outline, or use the controls. Position ${cellName(UI.gx, UI.gy)}. ${esc(curCheck() || 'Fits here.')}</p>`;
}
function renderUI() {
  refreshConn();
  const st = stats();
  $('#stats').innerHTML = `<span class="chip">Metals <strong>${G.metals}</strong></span><span class="chip">Hull <strong>${st.hull}</strong> cells (${st.km} km²)</span><span class="chip">Mass <strong>${st.mass}</strong></span><span class="chip">Fuel per jump <strong>${st.fuel}</strong></span><span class="chip">Beds <strong>${st.beds}</strong></span>${st.unconnected ? `<span class="chip low">${st.unconnected} not connected</span>` : ''}${st.sealed ? `<span class="chip">${st.sealed} sealed cells</span>` : ''}`;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === UI.mode)));
  const P = $('#panel'); let h = '';
  if (UI.mode === 'look') {
    const m = UI.sel && G.mods.find(x => x.uid === UI.sel);
    h = `<h2>Look around</h2><p class="muted" style="margin:0">Drag to move, pinch or use ＋/－ to zoom, ⟲ ⟳ to turn. Tap a module to inspect it.</p>`;
    if (m) { const def = MOD[m.type], v = def.variants.find(x => x.id === m.variant); h += `<div class="card" style="margin-top:8px;background:var(--panel2)"><h3 style="margin:0">${esc(def.label)} · ${esc(v.label)}</h3><p class="muted" style="margin:4px 0">${m.cells.length} cells · ${esc(def.holds)} · ${def.walkthrough ? 'walk-through room' : 'private room'} · ${connected(m) ? esc(viaText(m)) : '<span class="bad">not connected: needs a corridor or a walk-through room beside it</span>'}</p><button class="btn small danger" id="demo">Remove</button></div>`; }
  } else if (UI.mode === 'build') {
    const def = MOD[UI.mod];
    h = `<h2>Build a module</h2><div class="pal" role="radiogroup" aria-label="Module">${DATA.modules.map(m => `<button role="radio" aria-pressed="${m.id === UI.mod}" aria-checked="${m.id === UI.mod}" data-mod="${m.id}"><strong>${esc(m.label)}</strong><br><span class="muted" style="font-size:.8rem">${m.cost.metals} metals · ${m.walkthrough ? 'walk-through' : 'private'}</span></button>`).join('')}</div>
     <p class="muted" style="font-size:.85rem;margin:6px 0 0">Walk-through rooms pass the connection to rooms beside them. Private rooms need a corridor or a walk-through room next door. Doors appear by themselves (amber).</p>
     <h3 style="margin-top:8px">Shape</h3><div class="pal" role="radiogroup" aria-label="Shape">${def.variants.map(v => `<button role="radio" aria-pressed="${v.id === UI.variant}" aria-checked="${v.id === UI.variant}" data-var="${v.id}">${maskHTML(v.mask, v.round)}${esc(v.label)}</button>`).join('')}</div>
     <h3 style="margin-top:8px">Finish</h3><div class="pal" role="radiogroup" aria-label="Finish">${DATA.finishes.map(f => `<button role="radio" aria-pressed="${f.id === UI.finish}" aria-checked="${f.id === UI.finish}" data-fin="${f.id}"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:-2px;margin-right:6px;background:${f.tint || def.color};border:1px solid #000"></span>${esc(f.label)}</button>`).join('')}</div>
     ${posControls()}`;
  } else if (UI.mode === 'corridor') {
    h = `<h2>Corridors</h2><div class="row" role="radiogroup" aria-label="Corridor tool" style="margin-bottom:8px"><button class="btn" role="radio" data-ce="0" aria-checked="${!UI.corrErase}" aria-pressed="${!UI.corrErase}">Lay corridor</button><button class="btn" role="radio" data-ce="1" aria-checked="${UI.corrErase}" aria-pressed="${UI.corrErase}">Erase corridor</button></div>
     <p style="margin:0">${UI.corrErase ? 'Tap or drag over corridor to remove it (you get the metal back).' : 'Tap or drag across the deck to lay corridor (1 metal per cell).'} Rooms can also be built right over corridor; it's cleared automatically. Every room needs a way in: a corridor beside it, or a walk-through room (park, bar, galley, lift) that is itself connected. Crew walk corridors and cut through walk-through rooms, never through private ones.</p>
     <div class="row" style="margin-top:8px"><button class="btn small" id="clearDead">Remove corridor that leads nowhere</button><button class="btn small danger" id="clearAll">Remove all corridor</button></div>`;
  } else if (UI.mode === 'hull') {
    h = `<h2>Grow the hull</h2><p class="muted" style="margin:0 0 6px">Pieces must attach to the existing hull. A bigger ship holds more, but costs more fuel every jump.</p>
     <div class="pal" role="radiogroup" aria-label="Hull piece">${DATA.hullPieces.map(p => `<button role="radio" aria-pressed="${p.id === UI.piece}" aria-checked="${p.id === UI.piece}" data-piece="${p.id}">${maskHTML(p.mask)}${esc(p.label)}<br><span class="muted" style="font-size:.8rem">${p.cost.metals} metals</span></button>`).join('')}</div>${posControls()}`;
  } else if (UI.mode === 'repair') {
    const regions = []; const seen = new Set();
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { const i = I(x, y); if (G.hull[i] !== 2 || seen.has(i)) continue; const q = [[x, y]]; let n = 0; while (q.length) { const [a, b] = q.pop(); if (!inB(a, b) || G.hull[I(a, b)] !== 2 || seen.has(I(a, b))) continue; seen.add(I(a, b)); n++; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } regions.push({ x, y, n }); }
    h = `<h2>Repair sealed sections</h2><p class="muted" style="margin:0 0 6px">Dark, striped areas were sealed off during the long voyage. Repairing one opens it for building (${DATA.repairCost.metals} metals). Tap one on the deck, or pick it here.</p>
     <div class="optlist">${regions.map(r => `<button data-rep="${r.x},${r.y}">Sealed section at ${cellName(r.x, r.y)} · ${r.n} cells</button>`).join('') || '<p class="muted">Nothing left to repair.</p>'}</div>`;
  }
  P.innerHTML = h;
  P.querySelectorAll('[data-mod]').forEach(b => b.onclick = () => { UI.mod = b.dataset.mod; UI.variant = MOD[UI.mod].variants[0].id; drawGhost(); renderUI(); P.querySelector(`[data-mod="${UI.mod}"]`).focus(); });
  P.querySelectorAll('[data-var]').forEach(b => b.onclick = () => { UI.variant = b.dataset.var; drawGhost(); renderUI(); P.querySelector(`[data-var="${UI.variant}"]`).focus(); });
  P.querySelectorAll('[data-fin]').forEach(b => b.onclick = () => { UI.finish = b.dataset.fin; renderUI(); P.querySelector(`[data-fin="${UI.finish}"]`).focus(); });
  P.querySelectorAll('[data-piece]').forEach(b => b.onclick = () => { UI.piece = b.dataset.piece; drawGhost(); renderUI(); P.querySelector(`[data-piece="${UI.piece}"]`).focus(); });
  P.querySelectorAll('[data-ce]').forEach(b => b.onclick = () => { UI.corrErase = b.dataset.ce === '1'; renderUI(); P.querySelector(`[data-ce="${b.dataset.ce}"]`).focus(); });
  P.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.rep.split(',').map(Number); repairAt(x, y); });
  const nudge = (dx, dy, id) => { UI.gx = Math.max(0, Math.min(G.w - 1, UI.gx + dx)); UI.gy = Math.max(0, Math.min(G.h - 1, UI.gy + dy)); drawGhost(); renderUI(); $(id).focus(); };
  if ($('#nl')) { $('#nl').onclick = () => nudge(-1, 0, '#nl'); $('#nr').onclick = () => nudge(1, 0, '#nr'); $('#nu').onclick = () => nudge(0, -1, '#nu'); $('#nd').onclick = () => nudge(0, 1, '#nd');
    $('#rot').onclick = () => { UI.rot = (UI.rot + 1) % 4; drawGhost(); renderUI(); $('#rot').focus(); }; $('#place').onclick = () => { place(); $('#place') && $('#place').focus(); };
    $('#px').onchange = e => { UI.gx = +e.target.value; drawGhost(); renderUI(); $('#px').focus(); }; $('#py').onchange = e => { UI.gy = +e.target.value; drawGhost(); renderUI(); $('#py').focus(); }; }
  if ($('#demo')) $('#demo').onclick = () => demolish(UI.sel);
  if ($('#clearAll')) $('#clearAll').onclick = () => { let n = 0; G.corr.forEach((v, i) => { if (v) { G.corr[i] = 0; n++; } }); G.metals += n * DATA.corridorCost.metals; save(); buildDeck(); renderUI(); toast(n + ' corridor cells removed.'); };
  if ($('#clearDead')) $('#clearDead').onclick = () => {
    const near = new Set(); for (const m of G.mods) for (const [x, y] of m.cells) for (const [a, b] of N4) if (inB(x + a, y + b)) near.add(I(x + a, y + b));
    const keep = new Set(), q = [...near].filter(i => G.corr[i]); q.forEach(i => keep.add(i));
    while (q.length) { const c = q.pop(), x = c % G.w, y = (c / G.w) | 0; for (const [a, b] of N4) { const n = I(x + a, y + b); if (inB(x + a, y + b) && G.corr[n] && !keep.has(n)) { keep.add(n); q.push(n); } } }
    let n = 0; G.corr.forEach((v, i) => { if (v && !keep.has(i)) { G.corr[i] = 0; n++; } }); G.metals += n * DATA.corridorCost.metals; save(); buildDeck(); renderUI(); toast(n ? n + ' unused corridor cells removed.' : 'Every corridor leads to a room.'); };
  $('#list').innerHTML = G.mods.length ? `<ul style="padding-left:18px;margin:0">${G.mods.map(m => { const d = MOD[m.type], v = d.variants.find(x => x.id === m.variant); return `<li style="margin:4px 0">${esc(d.label)} · ${esc(v.label)} at ${cellName(m.cells[0][0], m.cells[0][1])}${connected(m) ? ' <span class="muted">(' + esc(viaText(m)) + ')</span>' : ' <span class="bad">(not connected)</span>'} <button class="btn small" data-rm="${m.uid}" aria-label="Remove ${esc(d.label)}">Remove</button></li>`; }).join('')}</ul>` : '<p class="muted" style="margin:0">Nothing built yet. Try Build.</p>';
  document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => demolish(+b.dataset.rm));
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { UI.mode = b.dataset.mode; UI.rot = 0; drawGhost(); renderUI(); });
$('#reset').onclick = () => { if (confirm('Reset the deck prototype?')) { localStorage.removeItem(KEY); fresh(); buildDeck(); drawGhost(); renderUI(); } };

/* ---------- go ---------- */
sizeView(); addEventListener('resize', sizeView);
buildDeck(); renderUI();
let last = performance.now();
(function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  placeCam(); if (!calm()) stepWalkers(dt);
  const blink = Math.sin(now / 160) > 0; deck.traverse(o => { if (o.userData.blink) o.visible = blink; });
  R.render(scene, cam);
})(last);
window.DECK = { G: () => G, stats, place, UI, buildDeck, renderUI, viaText: uid => viaText(G.mods.find(m => m.uid === uid)) };
})();
