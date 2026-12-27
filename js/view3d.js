/* SPACED: Manifest — 3D views (v0.3 art proof).
   Cel-shaded look: three-tone toon lighting + ink outlines, '70s paperback palette.
   Reads the simulation state; never changes it. Everything here also exists as readable lists in the UI. */
(function (root) {
'use strict';
const T = root.THREE;
const ok = (() => { try { const c = document.createElement('canvas'); return !!(T && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } })();
function leaseShips(S) {   // v0.97: which company ships are parked right now. Shuttles keep a timetable: in for two hours, out for one, 08:00–22:00.
  if (!S.lease || !S.cfg || !S.cfg.switches || S.cfg.switches.leases === false) return [];
  const hr = Math.floor((S.t % 1440) / 60), out = [];
  for (const l of S.lease.list) { if (l.ended || !l.ship || l.away != null) continue;
    if (l.ship.at != null) { if (hr < 8 || hr >= 22 || (hr + l.id) % 3 === 2) continue; out.push({ id: 'L' + l.id, cls: l.ship.cls, at: l.ship.at, colors: l.ship.colors, arrive: true }); }
    else if (l.ship.berth != null) out.push({ id: 'L' + l.id, cls: l.ship.cls, at: l.ship.berth, colors: l.ship.colors }); }
  return out;
}
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- shared look ---------- */
let GM = null, OLM = null;
function gradient() { if (GM) return GM; const d = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]); GM = new T.DataTexture(d, 3, 1, T.RGBAFormat); GM.minFilter = GM.magFilter = T.NearestFilter; GM.needsUpdate = true; return GM; }
const toon = (c, o) => new T.MeshToonMaterial(Object.assign({ color: c, gradientMap: gradient() }, o || {}));
const ink = () => OLM || (OLM = new T.MeshBasicMaterial({ color: 0x06070a, side: T.BackSide }));
const glow = c => new T.MeshBasicMaterial({ color: c });
function add(parent, geo, mat, pos, rot, ol) {
  const m = new T.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  if (ol !== 0) { const o = new T.Mesh(geo, ink()); o.scale.setScalar(ol || 1.05); m.add(o); }
  return m;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
function labelPlane(text, w, h, color, size) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  let fs = size || 80; x.font = '700 ' + fs + 'px system-ui, sans-serif';
  while (x.measureText(text).width > 470 && fs > 30) { fs -= 4; x.font = '700 ' + fs + 'px system-ui, sans-serif'; }
  const tw = x.measureText(text).width;
  x.fillStyle = 'rgba(11,10,9,.78)'; x.beginPath(); if (x.roundRect) x.roundRect(2, 14, tw + 36, 100, 18); else x.rect(2, 14, tw + 36, 100); x.fill();
  x.fillStyle = color || '#f1e6d0'; x.textBaseline = 'middle'; x.fillText(text, 20, 66);
  const t = new T.CanvasTexture(c); t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
function renderer(container, aspect, maxH) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: false });
  r.setPixelRatio(root.GFXPR ? root.GFXPR() : Math.min(root.devicePixelRatio || 1, 2));
  r.setClearColor(0x0b1120);
  const cv = r.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.display = 'block'; cv.style.width = '100%'; cv.style.borderRadius = '12px'; cv.style.touchAction = 'pan-y';
  container.appendChild(cv); cv.addEventListener('webglcontextlost', () => { cv.dataset.lost = '1'; }); cv.addEventListener('webglcontextrestored', () => { delete cv.dataset.lost; });
  const size = () => { const host = cv.parentElement || container, fill = host.classList && (host.classList.contains('minihost') || host.classList.contains('mmbg') || host.classList.contains('le3d') || (host.id === 'deckhost' && document.body.classList.contains('photomode'))); const w = Math.max(fill ? 120 : 200, host.clientWidth || 360); const h = fill ? Math.max(100, host.clientHeight || 200) :  Math.round(Math.min(w * aspect, maxH || 520));   /* v0.193: the live view fills its box */ r.setSize(w, h, false); cv.style.height = h + 'px'; return [w, h]; };
  return { r, cv, size };
}
function stars(n, radius) {
  const p = [];
  for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u); p.push(s * Math.cos(t) * radius, u * radius, s * Math.sin(t) * radius); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  return new T.Points(g, new T.PointsMaterial({ color: 0xf4ead2, size: 1.6, sizeAttenuation: false }));
}
function lights(scene) {
  const sun = new T.DirectionalLight(0xffe2b8, 1.25); sun.position.set(-30, 18, 26); scene.add(sun);
  scene.add(new T.AmbientLight(0x4a5a7a, 0.6));
}

/* ---------- the dollhouse cutaway ---------- */
const CELL = 2, H = 2.5, DEP = 3.2;
const DEPT = { command: 0xc98a2e, helm: 0xd9a85a, flight: 0xb5562b, engineering: 0x8a7550, life_support: 0x4f8a84, agriculture: 0x6e8a4a, husbandry: 0x8a6e4a,
  medical: 0xa8504a, science: 0x6a5a8a, fabrication: 0x7a7a6a, logistics: 0x5a6a7a, galley: 0xa8783a, security: 0x5a4a4a, education: 0x4a6a8a, comms: 0x3a7a8a, eva: 0x6a6a6a, culture: 0x8a5a7a };
const M = {}; const mat = (k, c, o) => M[k] || (M[k] = toon(c, o));
function props(g, type, w) {
  const W = w * CELL - 0.3, y0 = 0.1;
  const dark = mat('dark', 0x2e2a26), metal = mat('metal', 0x8a8f86), teal = glow(0x4fc2b2), amber = glow(0xf0a63a);
  switch (type) {
    case 'hydroponics': case 'arboretum': case 'aquaculture':
      for (let i = 0; i < Math.floor(W / 1.1); i++) for (let r = 0; r < 2; r++) {
        add(g, box(0.8, 0.35, 0.9), dark, [-W / 2 + 0.6 + i * 1.1, y0 + 0.2, -0.7 + r * 1.2]);
        add(g, new T.SphereGeometry(0.32, 8, 6), mat(type === 'aquaculture' ? 'water' : 'leaf', type === 'aquaculture' ? 0x3a8aa8 : 0x6fb04a), [-W / 2 + 0.6 + i * 1.1, y0 + 0.55, -0.7 + r * 1.2]);
      }
      add(g, box(W - 0.2, 0.06, 0.2), glow(0xff9ad8), [0, H - 0.4, -0.4], null, 0); break;
    case 'reactor':
      add(g, new T.CylinderGeometry(0.75, 0.9, H - 0.6, 14), metal, [0, H / 2 - 0.15, -0.5]);
      add(g, new T.CylinderGeometry(0.4, 0.4, H - 0.5, 12), glow(0x7af0ff), [0, H / 2 - 0.15, 0.05], null, 0);
      add(g, box(1.2, 0.8, 0.6), dark, [-W / 2 + 0.8, 0.5, -0.9]); add(g, box(1.2, 0.8, 0.6), dark, [W / 2 - 0.8, 0.5, -0.9]); break;
    case 'cryo_bay':
      for (let i = 0; i < Math.floor(W / 0.9); i++) {
        add(g, new T.CylinderGeometry(0.32, 0.32, 1.7, 10), mat('pod', 0x1d3a3a), [-W / 2 + 0.55 + i * 0.9, 0.95, -0.8]);
        add(g, box(0.35, 1.2, 0.05), teal, [-W / 2 + 0.55 + i * 0.9, 0.95, -0.47], null, 0);
      } break;
    case 'bridge':
      add(g, box(W - 0.6, 1.0, 0.1), glow(0x1a3a5a), [0, 1.5, -1.45], null, 0);
      add(g, box(W - 1.2, 0.55, 0.6), dark, [0, 0.4, -0.3]); add(g, box(W - 1.4, 0.05, 0.4), amber, [0, 0.7, -0.3], null, 0);
      add(g, new T.CylinderGeometry(0.25, 0.3, 0.6, 10), metal, [0, 0.35, 0.7]); break;
    case 'ai_core':
      add(g, new T.SphereGeometry(0.6, 16, 12), glow(0x4fc2b2), [0, 1.2, -0.5], null, 0);
      add(g, new T.TorusGeometry(0.85, 0.08, 8, 24), amber, [0, 1.2, -0.5], [0, 0, 0], 0);
      add(g, box(1.4, 0.3, 1.2), dark, [0, 0.15, -0.5]); break;
    case 'quarters':
      for (let i = 0; i < 2; i++) { add(g, box(1.4, 0.3, 0.8), mat('bunk', 0x5b4a6e), [-W / 2 + 0.9 + i * 1.6, 0.35, -0.8]); add(g, box(1.4, 0.3, 0.8), mat('bunk', 0x5b4a6e), [-W / 2 + 0.9 + i * 1.6, 1.35, -0.8]); } break;
    case 'residence':
      for (let i = 0; i < 2; i++) { add(g, box(1.3, 0.35, 0.8), mat('resbunk', 0x7a5a4a), [-W / 2 + 0.9 + i * 1.7, 0.3, -0.8]); add(g, box(0.5, 0.7, 0.4), dark, [-W / 2 + 1.8 + i * 1.7, 0.35, -0.9]); add(g, new T.SphereGeometry(0.09, 7, 5), glow(0xffd48a), [-W / 2 + 1.8 + i * 1.7, 0.8, -0.9], null, 0); } break;
    case 'wardroom':   // v0.305: two bright bunks, a rug, toys, and drawings on the wall
      for (let i = 0; i < 2; i++) { add(g, box(1.2, 0.3, 0.7), mat(i ? 'wrb2' : 'wrb1', i ? 0x4a8a9a : 0xc87a4a), [-W / 2 + 0.85 + i * 1.5, 0.3, -0.85]); add(g, box(1.2, 0.3, 0.7), mat(i ? 'wrb2' : 'wrb1', i ? 0x4a8a9a : 0xc87a4a), [-W / 2 + 0.85 + i * 1.5, 1.15, -0.85]); }
      for (let i = 0; i < 4; i++) add(g, box(0.3, 0.24, 0.03), mat('art' + i, [0xf0d060, 0x8ad0a0, 0xe08a9a, 0x9ab8f0][i]), [-0.9 + i * 0.55, 1.75 + (i % 2) * 0.16, -1.24], [0, 0, (i % 2 ? 1 : -1) * 0.08], 0);
      add(g, new T.CylinderGeometry(0.7, 0.7, 0.03, 18), mat('rug', 0x9a5a7a), [0.5, 0.03, 0.35], null, 0); add(g, box(0.18, 0.18, 0.18), mat('toy1', 0xe0564a), [0.3, 0.13, 0.4]); add(g, box(0.18, 0.18, 0.18), mat('toy2', 0x4a8ae0), [0.52, 0.13, 0.32]); add(g, box(0.18, 0.18, 0.18), mat('toy3', 0xf0c040), [0.4, 0.31, 0.37]); add(g, new T.SphereGeometry(0.14, 10, 8), mat('ball', 0x6ab04a), [0.95, 0.15, 0.5]); break;
    case 'guest_cabin':
      for (let i = 0; i < 2; i++) { add(g, box(1.3, 0.35, 0.8), mat('gcbunk', 0xe8e0d0), [-W / 2 + 0.9 + i * 1.6, 0.35, -0.8]); add(g, new T.SphereGeometry(0.08, 7, 5), glow(0xffe08a), [-W / 2 + 0.3 + i * 1.6, 0.7, -0.9], null, 0); } break;
    case 'galley': case 'mess_hall':
      add(g, box(W - 0.6, 0.8, 0.7), metal, [0, 0.4, -0.9]); add(g, box(0.5, 0.06, 0.4), glow(0xff8a3a), [-0.5, 0.82, -0.9], null, 0);
      if (type === 'mess_hall') add(g, box(W - 1.4, 0.5, 0.9), dark, [0, 0.4, 0.4]); break;
    case 'workshop': case 'fabricator':
      add(g, box(W - 0.6, 0.8, 0.8), dark, [0, 0.4, -0.8]); add(g, box(0.6, 0.5, 0.5), metal, [-0.5, 1.05, -0.8]); add(g, box(0.4, 0.04, 0.3), amber, [0.6, 0.82, -0.8], null, 0); break;
    case 'air_scrubber':
      for (let i = 0; i < 2; i++) { add(g, new T.CylinderGeometry(0.5, 0.5, 0.25, 16), metal, [-0.6 + i * 1.2, 1.3, -1.2], [Math.PI / 2, 0, 0]); add(g, box(0.6, 0.6, 0.05), teal, [-0.6 + i * 1.2, 1.3, -1.05], null, 0); } break;
    case 'water_reclaimer': case 'water_reservoir':
      for (let i = 0; i < 2; i++) add(g, new T.CylinderGeometry(0.55, 0.55, 1.7, 14), mat('tank', 0x3a6a8a), [-0.6 + i * 1.3, 0.95, -0.8]); break;
    case 'quartermaster': case 'commissary': case 'swap_meet':
      for (let i = 0; i < 4; i++) add(g, box(0.7, 0.7, 0.7), mat('crate' + (i % 2), i % 2 ? 0xb5562b : 0x6e7a6a), [-W / 2 + 0.6 + (i % 3) * 0.9, 0.36 + (i > 2 ? 0.72 : 0), -0.8]); break;
    case 'medbay':
      for (let i = 0; i < 2; i++) { add(g, box(1.5, 0.4, 0.8), mat('bed', 0xd9d2c4), [-W / 2 + 1.1 + i * 2, 0.45, -0.6]); add(g, box(0.3, 0.3, 0.05), glow(0xff6b4a), [-W / 2 + 1.1 + i * 2, 1.4, -1.45], null, 0); } break;
    case 'hangar':
      add(g, box(2.2, 0.6, 1.0), mat('shuttle', 0xb5562b), [0, 0.5, -0.3]); add(g, new T.ConeGeometry(0.5, 0.9, 8), mat('shuttle', 0xb5562b), [1.5, 0.5, -0.3], [0, 0, -Math.PI / 2]);
      add(g, box(3.2, 0.06, 0.1), amber, [0, 0.04, 0.6], null, 0); break;
    case 'lab': case 'xeno_lab': case 'mutation_lab':
      add(g, box(W - 0.6, 0.8, 0.7), mat('labbench', 0xd9d2c4), [0, 0.4, -0.9]);
      for (let i = 0; i < 3; i++) add(g, new T.CylinderGeometry(0.15, 0.15, 0.5, 8), glow(i === 1 ? 0xb48ad8 : 0x8fd18a), [-0.8 + i * 0.8, 1.05, -0.9], null, 0); break;
    case 'power_storage':
      for (let i = 0; i < 3; i++) { add(g, box(0.6, 1.4, 0.6), dark, [-W / 2 + 0.6 + i * 0.75, 0.75, -0.9]); add(g, box(0.4, 0.1, 0.05), glow(0xffd24a), [-W / 2 + 0.6 + i * 0.75, 1.2, -0.58], null, 0); } break;
    default:
      add(g, box(Math.min(1.2, W - 0.4), 0.8, 0.7), dark, [0, 0.4, -0.9]);
  }
}
function figure(look) {
  const g = new T.Group();
  const suit = parseInt(String((look && look.suit) || '#6e7a6a').slice(1), 16), skin = parseInt(String((look && look.skin) || '#c98d63').slice(1), 16), hair = parseInt(String((look && look.hair) || '#1c1a17').slice(1), 16);
  add(g, new T.CylinderGeometry(0.2, 0.24, 0.75, 10), mat('suit' + suit, suit), [0, 0.45, 0], null, 1.08);
  add(g, new T.SphereGeometry(0.19, 12, 10), mat('skin' + skin, skin), [0, 1.0, 0], null, 1.08);
  add(g, new T.SphereGeometry(0.195, 12, 6, 0, 6.283, 0, 1.4), mat('hair' + hair, hair), [0, 1.03, 0], null, 0);
  return g;
}

function shipView(container, opts) {
  if (!ok) return null;
  const { r, cv, size } = renderer(container, 0.62, 460);
  const scene = new T.Scene(); scene.background = new T.Color(0x0b1120); lights(scene); scene.add(stars(600, 400));
  const cam = new T.PerspectiveCamera(32, 1.6, 0.1, 2000);
  let ship = new T.Group(); scene.add(ship);
  let sig = '', S = null, D = null, pan = 0, zoom = 1, figures = [], blinkers = [], raf = 0, alive = true, lastW = 0;
  const pickables = [];
  function build() {
    scene.remove(ship); ship = new T.Group(); scene.add(ship); figures = []; blinkers = []; pickables.length = 0;
    const W = S.cols * CELL, decks = 3, Ht = decks * H;
    // hull: back plate, roof, keel, end caps, nose, engines
    const hull = mat('hull', 0x5d625c), hullL = mat('hullL', 0x8a8f86);
    add(ship, box(W + 1.2, Ht + 0.8, 0.4), hull, [W / 2, Ht / 2, -DEP / 2 - 0.2]);
    add(ship, box(W + 1.2, 0.5, DEP + 0.8), hullL, [W / 2, Ht + 0.25, 0]);
    add(ship, box(W + 1.2, 0.5, DEP + 0.8), hullL, [W / 2, -0.25, 0]);
    add(ship, new T.CylinderGeometry(Ht / 2 + 0.5, Ht / 2 + 0.5, DEP + 0.8, 24, 1, false, 0, Math.PI), hullL, [W + 0.6, Ht / 2, 0], [Math.PI / 2, 0, 0]);
    add(ship, new T.ConeGeometry(Ht / 2 + 0.3, 3.2, 20), mat('nose', 0x8a8f86), [W + 0.6 + Ht / 2 + 1.3, Ht / 2, 0], [0, 0, -Math.PI / 2]);
    add(ship, box(2.2, Ht + 0.6, DEP + 0.6), hull, [-1.7, Ht / 2, 0]);
    for (const dy of [-1.3, 0, 1.3]) {
      add(ship, new T.CylinderGeometry(0.7, 1.0, 1.6, 14), mat('dark', 0x2e2a26), [-3.6, Ht / 2 + dy * (Ht / 3), 0], [0, 0, Math.PI / 2]);
      const f = add(ship, new T.CircleGeometry(0.85, 16), glow(0xff8a3a), [-4.42, Ht / 2 + dy * (Ht / 3), 0], [0, -Math.PI / 2, 0], 0); blinkers.push({ m: f, kind: 'engine' });
    }
    add(ship, box(W + 1.2, 0.08, 0.08), glow(0xf0a63a), [W / 2, Ht + 0.52, DEP / 2 + 0.4], null, 0);
    for (let d = 0; d < decks; d++) {
      const y = (decks - 1 - d) * H;
      add(ship, box(W, 0.14, DEP), mat('floor', 0x2a2420), [W / 2, y + 0.07, 0], null, 0);
      // empty spans
      const occ = new Array(S.cols).fill(false);
      for (const rm of S.rooms) if (rm.deck === d) for (let i = rm.x; i < rm.x + rm.w; i++) occ[i] = true;
      let s0 = -1;
      for (let i = 0; i <= S.cols; i++) {
        if (i < S.cols && !occ[i]) { if (s0 < 0) s0 = i; }
        else if (s0 >= 0) {
          const w = i - s0, g = new T.Group(); g.position.set((s0 + w / 2) * CELL, y, 0); ship.add(g);
          const b = new T.Mesh(box(w * CELL - 0.2, H - 0.2, DEP - 0.2), new T.MeshBasicMaterial({ color: 0x3a332d, transparent: true, opacity: 0.25, depthWrite: false }));
          b.position.y = H / 2; g.add(b);
          const e = new T.LineSegments(new T.EdgesGeometry(b.geometry), new T.LineDashedMaterial({ color: 0x8f8270, dashSize: 0.3, gapSize: 0.2 })); e.computeLineDistances(); e.position.y = H / 2; g.add(e);
          const l = labelPlane('+ build', 2.4, 0.6, '#d9c9a8', 80); l.position.set(-w * CELL / 2 + 1.3, H / 2, DEP / 2 - 0.05); g.add(l);
          b.userData.free = [d, s0, w]; pickables.push(b); s0 = -1;
        }
      }
      for (const rm of S.rooms.filter(q => q.deck === d)) {
        const def = D.room[rm.type], w = rm.w * CELL, g = new T.Group(); g.position.set(rm.x * CELL + w / 2, y + 0.14, 0); ship.add(g);
        const col = DEPT[def.dept] || 0x666666;
        const back = add(g, box(w - 0.12, H - 0.2, 0.12), mat('wall' + col, col), [0, H / 2 - 0.1, -DEP / 2 + 0.1], null, 0);
        add(g, box(0.08, H - 0.2, DEP - 0.2), mat('wallS', 0x8a8478), [-w / 2 + 0.04, H / 2 - 0.1, 0], null, 0);
        add(g, box(w - 0.6, 0.06, 0.06), glow(0xf0a63a), [0, H - 0.4, -DEP / 2 + 0.2], null, 0);
        const label = labelPlane(def.label, 3.0, 0.75); label.position.set(-w / 2 + 1.6, H - 0.82, -DEP / 2 + 0.2); g.add(label);
        back.userData.uid = rm.uid; pickables.push(back);
        const hit = new T.Mesh(box(w - 0.1, H - 0.1, DEP - 0.1), new T.MeshBasicMaterial({ visible: false })); hit.position.y = H / 2; hit.userData.uid = rm.uid; g.add(hit); pickables.push(hit);
        if (!rm.built) {
          const sc = new T.LineSegments(new T.EdgesGeometry(box(w - 0.3, H - 0.4, DEP - 0.4)), new T.LineBasicMaterial({ color: 0xf0a63a })); sc.position.y = H / 2 - 0.1; g.add(sc);
          const pct = Math.min(1, rm.progress / (rm.w * 6));
          add(g, box((w - 0.8) * pct + 0.01, 0.12, 0.05), glow(0xf0a63a), [-(w - 0.8) / 2 + (w - 0.8) * pct / 2, 0.4, DEP / 2 - 0.2], null, 0);
        } else {
          props(g, rm.type, rm.w);
          if (rm.cond < 30) { const wl = add(g, new T.SphereGeometry(0.18, 10, 8), glow(0xff3b2a), [w / 2 - 0.5, H - 0.6, -DEP / 2 + 0.3], null, 0); blinkers.push({ m: wl, kind: 'alarm' }); }
        }
      }
    }
    // crew on duty, standing in the room their duty belongs to
    const count = {};
    for (const id of S.order) {
      const p = S.people[id]; if (p.state !== 'active' || !p.duty) continue;
      const du = D.duty[p.duty]; if (!du) continue;
      const rm = S.rooms.find(q => q.type === du.room && q.built) || S.rooms.find(q => q.type === 'quarters');
      if (!rm) continue;
      const k = count[rm.uid] = (count[rm.uid] || 0) + 1;
      const f = figure(p.look); const y = (2 - rm.deck) * H + 0.14;
      f.position.set(rm.x * CELL + 0.6 + ((k - 1) * 0.75) % (rm.w * CELL - 0.8), y, 0.8);
      ship.add(f); figures.push({ f, ph: Math.random() * 6 });
    }
    // idle and reviving people wait in quarters
    let q = 0;
    for (const id of S.order) {
      const p = S.people[id]; if (!((p.state === 'active' && !p.duty) || p.state === 'reviving')) continue;
      const rm = S.rooms.find(x => x.type === (p.state === 'reviving' ? 'cryo_bay' : 'quarters')); if (!rm) continue;
      const f = figure(p.look); f.position.set(rm.x * CELL + 0.7 + (q++ % 4) * 0.7, (2 - rm.deck) * H + 0.14, 0.9);
      if (p.state === 'reviving') f.rotation.z = Math.PI / 2.2, f.position.y += 0.35;
      ship.add(f); figures.push({ f, ph: Math.random() * 6, still: p.state === 'reviving' });
    }
  }
  function frame() {
    if (!S) return;
    const [w, h] = size(); if (w !== lastW) { lastW = w; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const W = S.cols * CELL, Ht = 3 * H;
    // fit the ship's height; pan along its length on narrow screens
    const vfov = cam.fov * Math.PI / 180, distH = (Ht + 3) / 2 / Math.tan(vfov / 2), distW = (W + 10) / 2 / Math.tan(vfov / 2) / cam.aspect;
    const dist = Math.min(distW, Math.max(distH, 14)) / zoom;
    const visW = 2 * dist * Math.tan(vfov / 2) * cam.aspect;
    const maxPan = Math.max(0, (W + 10 - visW) / 2);
    pan = Math.max(-maxPan, Math.min(maxPan, pan));
    const cx = W / 2 - 1 + pan, cy = Ht / 2;
    const t = performance.now() / 1000, sway = calm() ? 0 : Math.sin(t * 0.25) * 0.6;
    cam.position.set(cx + 2 + sway, cy + 2.2, dist); cam.lookAt(cx, cy - 0.2, 0);
    if (!calm()) {
      for (const o of figures) if (!o.still) o.f.position.y += Math.sin(t * 3 + o.ph) * 0.0015;
      for (const b of blinkers) b.m.visible = b.kind === 'alarm' ? Math.sin(t * 6) > 0 : true;
    }
    r.render(scene, cam);
  }
  function loop() { if (!alive) return; raf = requestAnimationFrame(loop); if (!cv.isConnected || document.hidden || covered()) return; frame(); }
  // picking + drag to pan
  const ray = new T.Raycaster(), v = new T.Vector2(); let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, pan }; });
  cv.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 6) { cv.style.touchAction = 'none'; pan = down.pan - dx * 0.04 / zoom; } });
  cv.addEventListener('pointerup', e => {
    if (!down) return; const moved = Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y); down = null; cv.style.touchAction = 'pan-y';
    if (moved > 8) return;
    const rc = cv.getBoundingClientRect(); v.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(v, cam);
    const hit = ray.intersectObjects(pickables, false)[0]; if (!hit) return;
    const u = hit.object.userData;
    if (u.uid != null && opts.onRoom) opts.onRoom(u.uid); else if (u.free && opts.onFree) opts.onFree(u.free[0], u.free[1], u.free[2]);
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.7, Math.min(2.5, zoom * (e.deltaY > 0 ? 0.9 : 1.1))); }, { passive: false });
  loop();
  return {
    canvas: cv,
    update(state, data) {
      S = state; D = data;
      const s = S.cols + '|' + S.rooms.map(q => [q.uid, q.type, q.deck, q.x, q.built ? 1 : 0, q.cond < 30 ? 1 : 0, q.built ? 0 : Math.floor(q.progress)].join(',')).join(';') + '|' +
        S.order.map(id => { const p = S.people[id]; return p.state + (p.duty || ''); }).join(',');
      if (s !== sig) { sig = s; build(); }
    },
    attach(el) { el.appendChild(cv); container = el; lastW = 0; },
    zoomBy(f) { zoom = Math.max(0.7, Math.min(2.5, zoom * f)); },
    panBy(d) { pan += d; },
    dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); try { r.forceContextLoss(); } catch (_) {} cv.remove(); },
  };
}

/* ---------- exterior: drifting ship, cluster approach, helm viewport ---------- */
function shipModel() {
  const s = new T.Group();
  const hull = toon(0x8a8f86), dark = toon(0x4f534e), rust = toon(0xb5562b), moss = toon(0x6e7a6a);
  add(s, box(2, 2, 34), dark, [0, 0, -1]);
  add(s, new T.CylinderGeometry(2.3, 2.3, 5, 16), hull, [0, 0, 17.5], [Math.PI / 2, 0, 0]);
  add(s, new T.ConeGeometry(2.3, 3.2, 16), hull, [0, 0, 21.6], [Math.PI / 2, 0, 0]);
  add(s, box(2.25, 2.25, 0.5), toon(0xd4a028), [0, 0, 14.6]);
  const ring = new T.Group(); ring.position.z = 4; s.add(ring);
  add(ring, new T.TorusGeometry(7.5, 1, 12, 56), hull, null, null, 1.06);
  for (let i = 0; i < 2; i++) add(ring, box(0.35, 14.6, 0.35), dark, null, [0, 0, i * Math.PI / 2]);
  const lm = glow(0xf0a63a);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, b = new T.Mesh(box(0.5, 0.5, 0.3), lm); b.position.set(Math.cos(a) * 8.45, Math.sin(a) * 8.45, 0); b.rotation.z = a; ring.add(b); }
  for (let i = 0; i < 4; i++) { const z = -4 - i * 2.6; add(s, box(2.4, 2.4, 2.3), i % 2 ? moss : rust, [2.4, 0, z]); add(s, box(2.4, 2.4, 2.3), i % 2 ? rust : moss, [-2.4, 0, z]); }
  add(s, box(15, 0.14, 4), toon(0x3d4a52), [0, 0, -15]);
  add(s, new T.CylinderGeometry(3.2, 3.2, 4, 16), dark, [0, 0, -19.5], [Math.PI / 2, 0, 0]);
  [[0, 1.5], [1.3, -0.75], [-1.3, -0.75]].forEach(p => {
    add(s, new T.CylinderGeometry(0.9, 1.4, 2, 12), dark, [p[0], p[1], -22.4], [Math.PI / 2, 0, 0]);
    const g = new T.Mesh(new T.CircleGeometry(1.25, 16), glow(0xff8a3a)); g.position.set(p[0], p[1], -23.45); g.rotation.y = Math.PI; s.add(g);
  });
  s.userData.ring = ring;
  return s;
}
function gasGiant(radius) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const pal = ['#c8612f', '#e08a48', '#9e4524', '#e9a55f', '#8a3a1f', '#d97a3e', '#f0c07c', '#b0532a'];
  let y = 0, seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (y < 256) { const hh = 5 + rnd() * 22; x.fillStyle = pal[Math.floor(rnd() * pal.length)]; x.fillRect(0, y, 512, hh + 1); y += hh; }
  x.fillStyle = '#f2c27a'; x.beginPath(); x.ellipse(330, 150, 36, 14, 0, 0, 7); x.fill();
  const g = new T.Group();
  const p = new T.Mesh(new T.SphereGeometry(radius, 64, 48), toon(0xffffff, { map: new T.CanvasTexture(c) })); g.add(p);
  const rg = new T.Group(); rg.rotation.set(-Math.PI / 2 + 0.32, 0, 0.22); g.add(rg);
  rg.add(new T.Mesh(new T.RingGeometry(radius * 1.27, radius * 1.73, 128), new T.MeshBasicMaterial({ color: 0xc9a46a, transparent: true, opacity: 0.5, side: T.DoubleSide })));
  rg.add(new T.Mesh(new T.RingGeometry(radius * 1.8, radius * 2.03, 128), new T.MeshBasicMaterial({ color: 0xe8cf98, transparent: true, opacity: 0.75, side: T.DoubleSide })));
  g.userData.planet = p;
  return g;
}
function cluster(scene) {
  const cols = [0xf0a63a, 0x4fc2b2, 0xf4ead2, 0xff8a6a, 0xf4ead2, 0xffd24a];
  [[-60, 40, -260, 5], [-30, 55, -280, 3.5], [-80, 20, -240, 3], [-45, 70, -300, 2.5], [-15, 35, -250, 2], [-95, 50, -270, 2.2]].forEach((s, i) => {
    add(scene, new T.SphereGeometry(s[3], 16, 12), glow(cols[i]), [s[0], s[1], s[2]], null, 0);
    add(scene, new T.SphereGeometry(s[3] * 2.6, 16, 12), new T.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0.12, depthWrite: false }), [s[0], s[1], s[2]], null, 0);
  });
}
function exterior(container, mode, opts) {
  if (!ok) return null;
  const { r, cv, size } = renderer(container, mode === 'helm' ? 0.62 : 0.6, mode === 'helm' ? 520 : 420);
  const scene = new T.Scene(); scene.background = new T.Color(0x0b1120); lights(scene); scene.add(stars(1500, 900));
  const cam = new T.PerspectiveCamera(45, 1.6, 0.05, 3000); scene.add(cam);
  const ship = shipModel(); scene.add(ship);
  const gg = gasGiant(60); gg.position.set(-70, 10, -160); scene.add(gg);
  if (mode !== 'space') cluster(scene);
  let bridge = null;
  if (mode === 'helm') {
    ship.visible = false;
    bridge = new T.Group(); cam.add(bridge);
    const bk = toon(0x1d1b19), bk2 = toon(0x2e2a26), lm = glow(0xf0a63a);
    add(bridge, box(3, 0.22, 0.15), bk, [0, 0.78, -2], null, 0);
    add(bridge, box(0.28, 2.2, 0.15), bk, [-1.15, 0, -2], [0, 0, -0.1], 0); add(bridge, box(0.28, 2.2, 0.15), bk, [1.15, 0, -2], [0, 0, 0.1], 0);
    add(bridge, box(0.05, 1.6, 0.05), bk, [0, 0.05, -2.02], null, 0);
    add(bridge, box(2.8, 0.36, 0.7), bk2, [0, -0.86, -1.6], null, 0);
    for (let i = 0; i < 9; i++) { const b = new T.Mesh(box(0.05, 0.02, 0.05), i === 6 ? glow(0xd9472b) : lm); b.position.set(-0.55 + i * 0.12, -0.67, -1.48); bridge.add(b); }
    [-0.78, 0.78].forEach(x => { const s = new T.Mesh(new T.PlaneGeometry(0.34, 0.18), glow(0x4fc2b2)); s.position.set(x, -0.56, -1.72); s.rotation.x = -0.3; bridge.add(s); });
    if (opts && opts.figure) { const f = figure(opts.figure); f.scale.setScalar(0.42); f.position.set(-0.42, -0.98, -1.35); bridge.add(f); }
  }
  let alive = true, raf = 0, t0 = performance.now(), yaw = 0, down = null, lastW = 0, tl = performance.now();
  const FXL = mode === 'helm' && root.FX ? root.FX.layer(scene, { scale: 1.4 }) : null, BG0 = new T.Color(0x0b1120);   // v0.51: the port view: events seen through the glass
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, yaw }; });
  cv.addEventListener('pointermove', e => { if (down) { cv.style.touchAction = 'none'; yaw = down.yaw + (e.clientX - down.x) * 0.005; } });
  const up = () => { down = null; cv.style.touchAction = 'pan-y'; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function frame() {
    const [w, h] = size(); if (w !== lastW) { lastW = w; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const t = (performance.now() - t0) / 1000, still = calm();
    if (!still) { ship.userData.ring.rotation.z += 0.004; gg.userData.planet.rotation.y += 0.0006; }
    if (mode === 'space') { const a = 0.9 + (still ? 0 : t * 0.02) + yaw; cam.position.set(Math.sin(a) * 46, 10, Math.cos(a) * 46); cam.lookAt(0, 0, -2); ship.position.x = still ? 0 : Math.min(8, t * 0.25); }
    else if (mode === 'approach') { const k = still ? 1 : Math.min(1, t / 14); cam.position.set(34 - k * 6 + yaw * 10, 9, 30 - k * 6); cam.lookAt(-24 + yaw * 10, 6, -90); ship.position.set(-k * 10, 0, -k * 16); ship.rotation.y = Math.PI + 0.45; }
    else { cam.position.set(60, 6, -10); cam.lookAt(-70 + Math.sin(yaw) * 40, 8, -160); }
    if (FXL) { const nw = performance.now(), dt = Math.min(0.1, (nw - tl) / 1000); tl = nw; FXL.tick(dt); const sk = FXL.shake; if (sk > 0) cam.position.add(new T.Vector3((Math.random() - 0.5) * sk * 0.4, (Math.random() - 0.5) * sk * 0.4, 0)); const tn = FXL.tint; scene.background.copy(BG0); if (tn) scene.background.lerp(new T.Color(tn.color), tn.a); }
    r.render(scene, cam);
  }
  function loop() { if (!alive) return; raf = requestAnimationFrame(loop); if (!cv.isConnected || document.hidden || covered()) return; frame(); }
  loop();
  return { canvas: cv, playEvent(spec) { if (!FXL) return; const fwd = new T.Vector3(); cam.getWorldDirection(fwd); const c = cam.position.clone().add(fwd.clone().multiplyScalar(14)).add(new T.Vector3(0, -2, 0));
      FXL.setShip({ center: c, size: new T.Vector3(10, 3, 10), point: h => c.clone().add(new T.Vector3(((h.cell || [0, 0])[0] % 7) - 3, ((h.cell || [0, 0])[1] % 3) - 1, 0)) }); FXL.play(Object.assign({}, spec, { dirVec: fwd.clone(), shields: 0 })); },
    dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); try { r.forceContextLoss(); } catch (_) {} cv.remove(); } };
}

/* ---------- the hull, seen from outside: generated from the decks ---------- */
function hullView(container, SIM, opts) {
  opts = opts || {};
  if (!ok) return null;
  const { r, cv, size } = opts.modelOnly ? { r: null, cv: null, size: () => [1, 1] } : renderer(container, 0.62, 460);   // v0.109: modelOnly just builds a ship model for other views
  const scene = new T.Scene(); scene.background = new T.Color(0x0b1120); let starsX = null; if (!opts.modelOnly) { lights(scene); starsX = stars(1200, 700); scene.add(starsX); }
  const cam = new T.PerspectiveCamera(40, 1.6, 0.1, 2000); scene.add(cam);
  const FXL = root.FX && !opts.modelOnly ? root.FX.layer(scene, { scale: 1 }) : null, BG = new T.Color(0x0b1120);   // v0.51: events play around the ship
  let along = null, guest = null, link = null, guests = [], ship = null, key = '', engines = [], blinkers = [], anims = [], hullMesh = null, ghostObj = null, levels = {}, PD = null, yaw = 0.7, pitch = 0.45, dist = 1, base = 40, drag = null, touched = 0, alive = true, raf = 0, lastW = 0;
  const C = 1, DH = 1.4, SIDES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
  function build(S, D) {
    PD = D;
    if (ship) { scene.remove(ship); ship.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    ship = new T.Group(); engines = []; blinkers = []; anims = []; const onGround = !!(S.hqShip && S.hqShip.ground);   // v0.173: a building on the ground: sky, earth, no drive
    if (!opts.modelOnly && key !== 'guest') { BG.set(onGround ? 0x7f9bbd : 0x0b1120); scene.background = BG.clone(); if (starsX) starsX.visible = !onGround; }
    const pos = [], nor = [], col = [], c3 = new T.Color();
    const pm = D.hullParts.paint, MAIN = new T.Color((pm.main.find(c => c.id === S.paint.main) || pm.main[0]).hex), TRIM = new T.Color((pm.trim.find(c => c.id === S.paint.trim) || pm.trim[0]).hex);
    const W = S.decks[0].w, Hh = S.decks[0].h, at = (d, x, y) => x >= 0 && y >= 0 && x < W && y < Hh ? S.decks[d].hull[y * W + x] : 0;
    const byLevel = {}; S.decks.forEach((k, i) => { byLevel[k.level || 0] = i; }); levels = byLevel;
    const quad = (p, n, c) => { const [a, b, e, f] = p; for (const v of [a, b, e, a, e, f]) pos.push(...v); for (let i = 0; i < 6; i++) { nor.push(...n); col.push(c.r, c.g, c.b); } };
    const tops = [], bots = [];
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minL = 1e9, maxL = -1e9;
    S.decks.forEach((dk, d) => {
      const L = dk.level || 0, y0 = L * DH, y1 = y0 + DH, up = byLevel[L + 1], dn = byLevel[L - 1];
      for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
        const v = at(d, x, y); if (!v) continue;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); minL = Math.min(minL, L); maxL = Math.max(maxL, L);
        const hsh = ((x * 73856093) ^ (y * 19349663) ^ ((L + 9) * 83492791)) >>> 0, jit = 0.9 + (hsh % 7) * 0.035;
        if (v === 2) c3.setHex(hsh % 5 === 0 ? 0x6a4a32 : 0x4a4e4c).multiplyScalar(jit); else c3.copy(MAIN).multiplyScalar(jit * (L % 2 ? 0.92 : 1));
        const t3 = v === 2 ? c3 : TRIM, ym = y0 + DH * 0.82;
        const x0 = x * C, x1 = x0 + C, z0 = y * C, z1 = z0 + C;
        const side = (pts, n) => { const lo = pts.map(p => [p[0], p[1] === y1 ? ym : p[1], p[2]]), hi = pts.map(p => [p[0], p[1] === y0 ? ym : p[1], p[2]]); quad(lo, n, c3); quad(hi, n, t3); };
        if (!at(d, x + 1, y)) side([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]);
        if (!at(d, x - 1, y)) side([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
        if (!at(d, x, y + 1)) side([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
        if (!at(d, x, y - 1)) side([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]);
        if (up === undefined || !at(up, x, y)) { if (v === 2) c3.setHex(hsh % 5 === 0 ? 0x6a4a32 : (x + y) % 2 ? 0x45484a : 0x3c3f40).multiplyScalar(jit); else c3.copy(MAIN).multiplyScalar(jit * 1.12); if (v === 1 && hsh % 13 === 0) c3.copy(MAIN).multiplyScalar(0.7);
          if (v === 1 && hsh % 9 === 0) tops.push([x, y1, y, hsh]); quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], c3); }
        if (dn === undefined || !at(dn, x, y)) {   // v0.243: the underside wears the same plating as the top, in the ship's own paint, with its own vents and hatches
          if (v === 2) c3.setHex(hsh % 5 === 0 ? 0x6a4a32 : (x + y) % 2 ? 0x45484a : 0x3c3f40).multiplyScalar(jit); else c3.copy(MAIN).multiplyScalar(jit * 0.96); if (v === 1 && hsh % 11 === 0) c3.copy(MAIN).multiplyScalar(0.68);
          if (v === 1 && hsh % 8 === 0) bots.push([x, y0, y, hsh]); quad([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [0, -1, 0], c3); }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    hullMesh = new T.Mesh(g, toon(0xffffff, { vertexColors: true })); ship.add(hullMesh);
    ship.add(new T.LineSegments(new T.EdgesGeometry(g, 20), new T.LineBasicMaterial({ color: 0x06070a })));
    // small details on the top plating: vents, hatches, antennae
    const dk1 = toon(0x5e625c), dk2 = toon(0x7a7f76);
    for (const [x, yy, z, hsh] of tops) {
      const k = hsh % 3;
      if (k === 0) add(ship, box(0.55, 0.16, 0.55), dk1, [(x + 0.5) * C, yy + 0.08, (z + 0.5) * C], null, 1.08);
      else if (k === 1) add(ship, box(0.3, 0.1, 0.8), dk2, [(x + 0.5) * C, yy + 0.05, (z + 0.5) * C], null, 1.08);
      else { add(ship, new T.CylinderGeometry(0.03, 0.03, 0.9, 5), dk1, [(x + 0.5) * C, yy + 0.45, (z + 0.5) * C], null, 0); const tip = new T.Mesh(new T.SphereGeometry(0.07, 6, 5), glow(0xd9472b)); tip.position.set((x + 0.5) * C, yy + 0.92, (z + 0.5) * C); ship.add(tip); blinkers.push(tip); }
    }
    for (const [x, yy, z, hsh] of bots) {   // underneath: hatches, vents and a landing pad or two (nothing that would snag on landing)
      const k = hsh % 4, px = (x + 0.5) * C, pz = (z + 0.5) * C;
      if (k === 0) add(ship, box(0.55, 0.14, 0.55), dk1, [px, yy - 0.07, pz], null, 1.08);
      else if (k === 1) add(ship, box(0.3, 0.08, 0.8), dk2, [px, yy - 0.04, pz], null, 1.08);
      else if (k === 2) add(ship, new T.CylinderGeometry(0.28, 0.32, 0.1, 10), dk2, [px, yy - 0.05, pz], null, 1.08);
      else { add(ship, box(0.7, 0.06, 0.12), TRIM.getHex ? toon(TRIM.getHex()) : dk1, [px, yy - 0.03, pz], null, 1.06); } }
    // windows facing space: lit panes on the hull
    const wm = glow(0x9fe6ff);
    for (const w of (S.windows || [])) {
      if (winFacing(S, w) !== 'outside') continue;   // v0.133: works without a game link (battle and fleet ship models)
      const [a, b] = SIDES[w.side], L = S.decks[w.deck].level || 0, p = new T.Mesh(new T.PlaneGeometry(0.62, 0.5), wm);
      p.position.set((w.x + 0.5 + a * 0.52) * C, L * DH + DH * 0.55, (w.y + 0.5 + b * 0.52) * C);
      p.rotation.y = a ? (a > 0 ? Math.PI / 2 : -Math.PI / 2) : (b > 0 ? 0 : Math.PI); ship.add(p);
    }
    if (onGround) { const gw = W * C + 40, gd = Hh * C + 40, lowest = Math.min(...S.decks.map(d => d.level || 0)), gy = lowest * DH - 0.02;   // the lot it stands on
      const earth = new T.Mesh(new T.BoxGeometry(gw, 0.4, gd), toon(0x6a5a44)); earth.position.set(W * C / 2, gy - 0.2, Hh * C / 2); ship.add(earth);
      const lot = new T.Mesh(new T.BoxGeometry(W * C + 2, 0.06, Hh * C + 2), toon(0x8a8676)); lot.position.set(W * C / 2, gy + 0.03, Hh * C / 2); ship.add(lot); }
    // the main drive at the stern (lowest x of the main deck)
    if (minX < 1e9 && !onGround) {
      const main = S.decks[0], rows = []; let sx = W;
      for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (main.hull[y * W + x]) { if (x < sx) { sx = x; rows.length = 0; } if (x === sx) rows.push(y); }
      const zc = (rows.reduce((a, b) => a + b, 0) / rows.length + 0.5) * C, yc = DH * 0.5, dark = toon(0x3e4240);
      [-1.4, 0, 1.4].forEach(dz => {
        add(ship, new T.CylinderGeometry(0.45, 0.7, 1.2, 14), dark, [sx * C - 0.6, yc, zc + dz], [0, 0, Math.PI / 2], 1.06);
        const f = new T.Mesh(new T.CircleGeometry(0.6, 16), glow(0xffb06a)); f.position.set(sx * C - 1.22, yc, zc + dz); f.rotation.y = -Math.PI / 2; ship.add(f); engines.push(f);
        const halo = new T.Mesh(new T.ConeGeometry(0.62, 2.6, 16, 1, true), new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
        halo.position.set(sx * C - 2.5, yc, zc + dz); halo.rotation.z = -Math.PI / 2; ship.add(halo); engines.push(halo);
      });
      // the ship's name along the side of the main deck
      let ny = -1; for (let y = Hh - 1; y >= 0 && ny < 0; y--) for (let x = 0; x < W; x++) if (main.hull[y * W + x]) { ny = y; break; }
      if (!(S.parts || []).some(p => p.part === 'name_plate')) { const nm = labelPlane((S.shipName || 'The Virgin Gale').toUpperCase(), 7, 1.75, '#' + TRIM.getHexString(), 70); nm.position.set(((minX + maxX) / 2 + 0.5) * C, DH * 0.5, (ny + 1) * C + 0.05); ship.add(nm); }
    }
    for (const p of (S.parts || [])) { const g2 = partMesh(p, S, D, MAIN, TRIM); if (g2) { g2.traverse(o => { o.userData.partId = p.id; }); ship.add(g2); } }
    // the fleet: docked craft hold station off their berth; craft being built show as a frame
    const perBerth = {};
    for (const c of (S.fleet || [])) {
      if (c.status === 'away' || !c.berth) continue;
      const bp = (S.parts || []).find(p => p.room === c.berth); if (!bp) continue;
      const k = perBerth[c.berth] = (perBerth[c.berth] || 0) + 1, cl = D.craft.classes.find(q => q.id === c.cls), n = new T.Vector3(...NRM[bp.face]);
      const g3 = new T.Group(), L = cl.w * 0.45, Wd = cl.h * 0.32;
      if (c.built) {
        add(g3, box(L, 0.32, Wd), toon(MAIN.clone().multiplyScalar(1.1).getHex()), [0, 0, 0], null, 1.06);
        add(g3, box(L * 0.9, 0.05, Wd + 0.02), toon(TRIM.getHex()), [0, 0.12, 0], null, 0);
        add(g3, box(0.12, 0.06, Wd * 2.2), toon(0x3e4240), [-L * 0.15, -0.05, 0], null, 1.06);
        const ck = new T.Mesh(box(0.12, 0.14, Wd * 0.6), glow(0x9fe6ff)); ck.position.set(L / 2 + 0.02, 0.05, 0); g3.add(ck);
        const eg = new T.Mesh(new T.CircleGeometry(0.1, 10), glow(0xffb06a)); eg.position.set(-L / 2 - 0.01, 0, 0); eg.rotation.y = -Math.PI / 2; g3.add(eg); engines.push(eg);
      } else g3.add(new T.LineSegments(new T.EdgesGeometry(box(L, 0.32, Wd)), new T.LineBasicMaterial({ color: 0xf0a63a })));
      g3.traverse(o => { o.userData.vessel = { kind: 'craft', id: c.id }; });   // v0.159: tap for its card
      g3.position.copy(anchor(S, bp.deck, bp.x, bp.y, bp.face)).add(n.clone().multiplyScalar(0.9 + k * 0.9));
      if (bp.face === 'top' || bp.face === 'bottom') g3.position.x += (k - 1) * 0.4;
      g3.traverse(o => { o.userData.craftId = c.id; });
      ship.add(g3); anims.push({ kind: 'bob', obj: g3, base: g3.position.y, phase: c.id });
    }
    // v0.152: a seed ship being built takes shape off the docking bay: a frame first, then plates, decks and lights as the work goes on
    if (S.seedYard && !S.seedYard.alongside) { const Y = S.seedYard, f = Y.ready ? 1 : Math.max(0, Math.min(1, (S.t - Y.start) / Math.max(1, Y.until - Y.start))), st = Y.ready ? 4 : Math.min(3, Math.floor(f * 4));
      const db = (S.rooms || []).find(r => r.type === 'docking_bay'), bp = db && (S.parts || []).find(p => p.room === db.uid);
      if (bp) { const n = new T.Vector3(...NRM[bp.face]), g4 = new T.Group(), L = 2.6, H = 0.7, W = 1.0, k = (perBerth[db.uid] || 0) + 1;
        g4.add(new T.LineSegments(new T.EdgesGeometry(box(L, H, W)), new T.LineBasicMaterial({ color: 0x8fdc7a })));
        if (st >= 1) { const fl = st >= 4 ? 1 : Math.max(0.25, f); add(g4, box(L * fl, H * 0.5, W * 0.98), toon(MAIN.clone().multiplyScalar(0.95).getHex()), [-L * (1 - fl) / 2, -H * 0.24, 0], null, 1.04); }
        if (st >= 2) { const fl = st >= 4 ? 1 : Math.max(0.3, (f - 0.5) * 2 + 0.3); add(g4, box(L * Math.min(1, fl), H * 0.45, W * 0.94), toon(MAIN.clone().multiplyScalar(1.08).getHex()), [-L * (1 - Math.min(1, fl)) / 2, H * 0.24, 0], null, 1.04); }
        if (st >= 3) { add(g4, box(L * 0.92, 0.05, W + 0.02), toon(0x6fbf5a), [0, 0.02, 0], null, 0); const ck = new T.Mesh(box(0.14, 0.18, W * 0.5), glow(0x9fe6ff)); ck.position.set(L / 2 + 0.02, 0.12, 0); g4.add(ck); }
        if (st >= 4) { const eg = new T.Mesh(new T.CircleGeometry(0.16, 12), glow(0xffb06a)); eg.position.set(-L / 2 - 0.01, 0, 0); eg.rotation.y = -Math.PI / 2; g4.add(eg); engines.push(eg); }
        g4.position.copy(anchor(S, bp.deck, bp.x, bp.y, bp.face)).add(n.clone().multiplyScalar(1.2 + k * 1.1)); g4.userData.seedYard = st; g4.traverse(o => { o.userData.vessel = { kind: 'seed' }; }); ship.add(g4); ship.userData.seedYard = st; } }
    // v0.97: company ships in their own colours: hired teams' craft in a berth, shuttle lines at the visitor terminal (they come and go)
    for (const ls of leaseShips(S)) {
      const bp = (S.parts || []).find(p => p.room === ls.at); if (!bp) continue;
      const k = perBerth[ls.at] = (perBerth[ls.at] || 0) + 1, cl = D.craft.classes.find(q => q.id === ls.cls) || D.craft.classes[0], n = new T.Vector3(...NRM[bp.face]);
      const g3 = new T.Group(), L = cl.w * 0.45, Wd = cl.h * 0.32, c0 = new T.Color(ls.colors[0]), c1 = new T.Color(ls.colors[1]);
      add(g3, box(L, 0.32, Wd), toon(c1.getHex()), [0, 0, 0], null, 1.06);
      add(g3, box(L * 0.9, 0.06, Wd + 0.02), toon(c0.getHex()), [0, 0.12, 0], null, 0);
      add(g3, box(L * 0.3, 0.2, 0.02), toon(c0.getHex()), [0, 0, Wd / 2 + 0.01], null, 0);
      const ck = new T.Mesh(box(0.12, 0.14, Wd * 0.6), glow(0x9fe6ff)); ck.position.set(L / 2 + 0.02, 0.05, 0); g3.add(ck);
      const eg = new T.Mesh(new T.CircleGeometry(0.1, 10), glow(0xffb06a)); eg.position.set(-L / 2 - 0.01, 0, 0); eg.rotation.y = -Math.PI / 2; g3.add(eg); engines.push(eg);
      const to = anchor(S, bp.deck, bp.x, bp.y, bp.face).add(n.clone().multiplyScalar(0.9 + k * 0.9)); if (bp.face === 'top' || bp.face === 'bottom') to.x += (k - 1) * 0.4;
      g3.traverse(o => { o.userData.vessel = { kind: 'lease', id: ls.id }; }); g3.position.copy(to); ship.add(g3);
      if (ls.arrive && !calm()) anims.push({ kind: 'arrive', obj: g3, from: to.clone().add(n.clone().multiplyScalar(8)), to: to.clone(), t0: performance.now() / 1000 });
      else anims.push({ kind: 'bob', obj: g3, base: g3.position.y, phase: k * 3 });
    }
    // v0.109: NPC ships docked with us: at a docking bay or visitor terminal berth, or holding off our side when every berth is full
    (S.npcDock || []).forEach((n, k) => { const bp = n.at && (S.parts || []).find(p => p.room === n.at), g3 = npcShipModel(n, D); g3.scale.setScalar(2.2); g3.traverse(o => { o.userData.npcDock = n.id; });
      if (bp) { const kk = perBerth[n.at] = (perBerth[n.at] || 0) + 1, nn = new T.Vector3(...NRM[bp.face]); g3.position.copy(anchor(S, bp.deck, bp.x, bp.y, bp.face)).add(nn.clone().multiplyScalar(1.4 + kk * 1.6)); }
      else { g3.scale.setScalar(3); g3.position.set((maxX + 1) * C + 5 + (k % 3) * 5, (maxL + 1) * DH + 1.5 + Math.floor(k / 3) * 2.5, ((minY + maxY + 1) / 2) * C + (k % 2 ? 4 : -4)); }   // holding off our side, up where the camera sees them
      ship.add(g3); anims.push({ kind: 'bob', obj: g3, base: g3.position.y, phase: k * 2 + 1 }); });
    const cx = ((minX + maxX + 1) / 2) * C, cz = ((minY + maxY + 1) / 2) * C, cy = ((minL + maxL + 1) / 2) * DH;
    ship.position.set(-cx, -cy, -cz); scene.add(ship);
    if (S.station) {   // v0.72: a station gets its spinning habitat ring, spokes, solar wings and a slow-travel engine cluster
      const R = Math.max(maxX - minX + 1, maxY - minY + 1) * C / 2, top = (maxL + 1) * DH, bot = minL * DH, g = new T.Group(), spin = new T.Group(); g.position.set(cx, cy, cz); ship.add(g); g.add(spin);
      const ring = new T.Mesh(new T.TorusGeometry(R + 5, 1.1, 12, 64), toon(0xc98a2e)); ring.rotation.x = Math.PI / 2; spin.add(ring);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, sp = new T.Mesh(new T.BoxGeometry(5.4, 0.35, 0.35), toon(0x9aa3ad)); sp.position.set(Math.cos(a) * (R + 2.4), 0, Math.sin(a) * (R + 2.4)); sp.rotation.y = -a; spin.add(sp);
        const lt = new T.Mesh(new T.SphereGeometry(0.22, 6, 5), glow(k % 2 ? 0x5ad17a : 0xf0b44c)); lt.position.set(Math.cos(a) * (R + 5), 1.2, Math.sin(a) * (R + 5)); spin.add(lt); }
      for (const sgn of [1, -1]) { const mast = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 4, 8), toon(0x8a93a0)); mast.position.set(0, sgn > 0 ? top - cy + 2 : bot - cy - 2, 0); g.add(mast);
        for (const side of [1, -1]) { const w = new T.Mesh(new T.BoxGeometry(R * 1.1, 0.12, 3), toon(0x1e3a5f)); w.position.set(side * (R * 0.55 + 0.6), sgn > 0 ? top - cy + 3.6 : bot - cy - 3.6, 0); g.add(w); } }
      for (let k = 0; k < 3; k++) { const e = new T.Mesh(new T.CylinderGeometry(0.7, 1, 1.6, 12), toon(0x3a3f46)); e.position.set((k - 1) * 2.2, bot - cy - 6.2, 0); g.add(e);
        const eg = new T.Mesh(new T.CircleGeometry(0.6, 12), glow(0xffb06a)); eg.rotation.x = Math.PI / 2; eg.position.set((k - 1) * 2.2, bot - cy - 7.05, 0); g.add(eg); engines.push(eg); }
      anims.push({ kind: 'spin', obj: spin });
    }
    if (S.station) base = Math.max(base, (Math.max(maxX - minX + 1, maxY - minY + 1) * C / 2 + 7) * 2.4);
    if (FXL) FXL.setShip({ center: new T.Vector3(0, 0, 0), size: new T.Vector3((maxX - minX + 1) * C, (maxL - minL + 1) * DH, (maxY - minY + 1) * C), point: h => new T.Vector3((h.cell[0] + 0.5) * C - cx, (h.level || 0) * DH + DH * 0.55 - cy, (h.cell[1] + 0.5) * C - cz) });
    // running lights on the outer corners of each deck
    S.decks.forEach((dk, d) => { const L = dk.level || 0;
      for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { if (!at(d, x, y)) continue; const ex = !at(d, x + 1, y) ? 1 : !at(d, x - 1, y) ? -1 : 0, ez = !at(d, x, y + 1) ? 1 : !at(d, x, y - 1) ? -1 : 0;
        if (ex && ez) { const l = new T.Mesh(new T.SphereGeometry(0.09, 6, 5), glow(ez > 0 ? 0x5ad17a : 0xd9472b)); l.position.set((x + 0.5 + ex * 0.52) * C, L * DH + DH - 0.15, (y + 0.5 + ez * 0.52) * C); ship.add(l); blinkers.push(l); } } });
    base = Math.max(16, (maxX - minX + 1) * C * 1.05);
  }
  const NRM = { n: [0, 0, -1], s: [0, 0, 1], e: [1, 0, 0], w: [-1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0] };
  function anchor(S, d, x, y, face) {
    const L = S.decks[d].level || 0, n = NRM[face];
    if (face === 'top' || face === 'bottom') return new T.Vector3((x + 0.5) * C, L * DH + (face === 'top' ? DH : 0), (y + 0.5) * C);
    return new T.Vector3((x + 0.5 + n[0] * 0.5) * C, L * DH + DH * 0.5, (y + 0.5 + n[2] * 0.5) * C);
  }
  function orient(o, face) { o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...NRM[face])); }
  function partMesh(p, S, D, MAIN, TRIM) {
    const c = D.part[p.part]; if (!c) return null;
    const g = new T.Group(), main = toon(MAIN.clone().multiplyScalar(0.85).getHex()), trim = toon(TRIM.getHex()), dark = toon(0x3e4240);
    switch (c.shape) {
      case 'bell': add(g, new T.CylinderGeometry(0.42, 0.24, 0.8, 14, 1, true), dark, [0, 0.4, 0], null, 1.06); { const f = new T.Mesh(new T.CircleGeometry(0.4, 14), glow(0xffb06a)); f.position.y = 0.78; f.rotation.x = -Math.PI / 2; g.add(f); engines.push(f);
        const h = new T.Mesh(new T.ConeGeometry(0.4, 1.8, 14, 1, true), new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); h.position.y = 1.7; h.rotation.x = Math.PI; g.add(h); engines.push(h); } break;
      case 'fin': add(g, box(0.08, 0.9, 0.85), trim, [0, 0.45, 0], null, 1.08); break;
      case 'lance': { add(g, box(0.7, 0.4, 0.7), dark, [0, 0.2, 0], null, 1.06); add(g, new T.CylinderGeometry(0.2, 0.26, 3.0, 12), main, [0, 1.9, 0], null, 1.06);   // v0.134: Keel Lance muzzle and barrel
        for (const y of [0.9, 1.6, 2.3]) { const ring = new T.Mesh(new T.TorusGeometry(0.3, 0.06, 6, 16), trim); ring.position.y = y; ring.rotation.x = Math.PI / 2; g.add(ring); }
        const tip = new T.Mesh(new T.CircleGeometry(0.18, 12), glow(0x9fe6ff)); tip.position.y = 3.41; tip.rotation.x = -Math.PI / 2; g.add(tip); break; }
      case 'spike': add(g, new T.CylinderGeometry(0.45, 0.5, 0.3, 10), dark, [0, 0.15, 0], null, 1.06); add(g, new T.ConeGeometry(0.42, 1.9, 10), main, [0, 1.25, 0], null, 1.06); add(g, new T.ConeGeometry(0.12, 0.4, 8), trim, [0, 2.3, 0], null, 1.06); break;
      case 'hammer': add(g, box(0.4, 0.5, 0.4), dark, [0, 0.25, 0], null, 1.06); add(g, box(1.5, 0.5, 1.1), main, [0, 0.75, 0], null, 1.06); add(g, box(1.55, 0.08, 1.15), trim, [0, 1.02, 0], null, 1.06); break;
      case 'cone': add(g, new T.ConeGeometry(0.55, 1, 14), main, [0, 0.5, 0], null, 1.05); break;
      case 'plate': add(g, box(0.95, 0.14, 0.95), dark, [0, 0.07, 0], null, 1.04); add(g, box(0.6, 0.02, 0.1), trim, [0, 0.15, 0], null, 0); break;
      case 'emitter': add(g, new T.CylinderGeometry(0.12, 0.16, 0.45, 8), dark, [0, 0.22, 0], null, 1.08); add(g, new T.SphereGeometry(0.18, 10, 8), glow(0x4fc2b2), [0, 0.5, 0], null, 0); break;
      case 'radiator': add(g, box(0.9, 0.7, 0.06), toon(0xb8bcb4), [0, 0.38, 0], null, 1.06); add(g, box(0.9, 0.05, 0.08), trim, [0, 0.74, 0], null, 0); break;
      case 'dish': add(g, new T.CylinderGeometry(0.04, 0.04, 0.4, 6), dark, [0, 0.2, 0], null, 0); add(g, new T.ConeGeometry(0.42, 0.22, 16, 1, true), toon(0xd8d2c4, { side: T.DoubleSide }), [0, 0.5, 0], [Math.PI, 0, 0], 1.04); add(g, new T.SphereGeometry(0.05, 6, 5), glow(0x4fc2b2), [0, 0.45, 0], null, 0); break;
      case 'turret': add(g, new T.CylinderGeometry(0.28, 0.32, 0.25, 10), dark, [0, 0.12, 0], null, 1.06); add(g, box(0.36, 0.2, 0.36), trim, [0, 0.33, 0], null, 1.06); add(g, new T.CylinderGeometry(0.035, 0.035, 0.6, 6), dark, [0.3, 0.36, 0], [0, 0, Math.PI / 2], 0); break;
      case 'wing': add(g, new T.CylinderGeometry(0.04, 0.04, 0.4, 6), dark, [0, 0.2, 0], null, 0); add(g, box(1.8, 0.04, 0.7), toon(0x2a3a6a), [0, 0.42, 0], null, 1.04); break;
      case 'pod': add(g, box(0.8, 0.6, 0.8), main, [0, 0.3, 0], null, 1.05); add(g, box(0.82, 0.1, 0.82), trim, [0, 0.42, 0], null, 0); break;
      case 'relay': { add(g, new T.CylinderGeometry(0.06, 0.1, 1.1, 8), dark, [0, 0.55, 0], null, 1.04); add(g, new T.CylinderGeometry(0.3, 0.34, 0.12, 12), trim, [0, 0.06, 0], null, 1.04);   // v0.272: the relay array: mast, turning ring, beacon
        const rg = new T.Group(); rg.position.y = 0.85; g.add(rg); const tor = new T.Mesh(new T.TorusGeometry(0.4, 0.04, 6, 24), glow(0x7fd3ff)); tor.rotation.x = Math.PI / 2; rg.add(tor); for (let k = 0; k < 3; k++) { const sp = new T.Mesh(box(0.8, 0.03, 0.03), dark); sp.rotation.y = k * Math.PI / 3; rg.add(sp); }
        const bc = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), glow(0xffe08a)); bc.position.y = 1.18; g.add(bc); blinkers.push(bc); anims.push({ kind: 'spin', obj: rg }); } break;
      case 'light': add(g, new T.CylinderGeometry(0.08, 0.12, 0.2, 8), dark, [0, 0.1, 0], null, 0); add(g, new T.SphereGeometry(0.1, 8, 6), glow(0xfff0c8), [0, 0.24, 0], null, 0); break;
      case 'bay_doors': {
        add(g, box(1.0, 0.12, 0.96), dark, [0, 0.06, 0], null, 1.04);
        const inner = new T.Mesh(new T.PlaneGeometry(0.8, 0.76), glow(0xffd8a0)); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.125; g.add(inner);
        const l = add(g, box(0.42, 0.06, 0.8), trim, [-0.21, 0.15, 0], null, 1.04), r2 = add(g, box(0.42, 0.06, 0.8), trim, [0.21, 0.15, 0], null, 1.04);
        let shuttle = null;
        if (false) { shuttle = new T.Group(); add(shuttle, box(0.34, 0.16, 0.5), toon(0xd8d2c4), [0, 0, 0], null, 1.08); add(shuttle, box(0.7, 0.04, 0.2), dark, [0, 0, -0.05], null, 0); const e2 = new T.Mesh(new T.CircleGeometry(0.06, 8), glow(0xffb06a)); e2.position.set(0, 0, -0.26); e2.rotation.y = Math.PI; shuttle.add(e2); shuttle.visible = false; g.add(shuttle); }
        anims.push({ kind: 'doors', l, r: r2, shuttle, phase: (p.id % 7) * 3 }); } break;
      case 'dock_collar': {
        add(g, new T.CylinderGeometry(0.4, 0.46, 0.3, 16), dark, [0, 0.15, 0], null, 1.05);
        add(g, new T.TorusGeometry(0.4, 0.06, 6, 20), trim, [0, 0.31, 0], [Math.PI / 2, 0, 0], 0);
        const ring = new T.Mesh(new T.TorusGeometry(0.28, 0.03, 6, 20), glow(0x8fd18a)); ring.position.y = 0.32; ring.rotation.x = Math.PI / 2; g.add(ring); blinkers.push(ring);
        } break;
      case 'hatch': add(g, new T.CylinderGeometry(0.3, 0.3, 0.08, 14), dark, [0, 0.04, 0], null, 1.06); add(g, box(0.5, 0.03, 0.08), trim, [0, 0.09, 0], null, 0); add(g, box(0.08, 0.03, 0.5), trim, [0, 0.09, 0], null, 0); break;
      case 'gun_turret': {
        add(g, new T.CylinderGeometry(0.42, 0.48, 0.22, 12), dark, [0, 0.11, 0], null, 1.06);
        const head = new T.Group(); head.position.y = 0.3; g.add(head);
        add(head, new T.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), trim, [0, 0, 0], null, 1.06);
        [-0.1, 0.1].forEach(z => add(head, new T.CylinderGeometry(0.04, 0.04, 0.8, 6), dark, [0.45, 0.1, z], [0, 0, Math.PI / 2], 0));
        anims.push({ kind: 'sweep', head, phase: p.id }); } break;
      case 'drone_rack': {
        add(g, box(0.9, 0.1, 0.9), dark, [0, 0.05, 0], null, 1.04);
        for (let i = 0; i < 3; i++) add(g, box(0.18, 0.12, 0.7), trim, [-0.3 + i * 0.3, 0.16, 0], null, 0);
        for (let i = 0; i < 3; i++) { const dr = new T.Mesh(new T.OctahedronGeometry(0.12), glow(0x4fc2b2)); g.add(dr); anims.push({ kind: 'drone', dr, i, phase: p.id + i * 2.1 }); } } break;
      case 'plate_name': { const nm = labelPlane((S.shipName || 'The Virgin Gale').toUpperCase(), 3.2, 0.8, '#' + TRIM.getHexString(), 70); nm.position.y = 0.03; nm.rotation.x = -Math.PI / 2; g.add(nm); } break;
    }
    g.position.copy(anchor(S, p.deck, p.x, p.y, p.face)); orient(g, p.face);
    if (p.face === 'n' || p.face === 's') g.rotateY(p.face === 'n' ? Math.PI : 0);
    return g;
  }
  function setGhost(S, gh) {
    if (ghostObj) { ship.remove(ghostObj); ghostObj = null; }
    if (!gh || !S.decks[gh.deck]) return;
    ghostObj = new T.Group();
    const q = new T.Mesh(new T.PlaneGeometry(0.96, 0.96), new T.MeshBasicMaterial({ color: gh.bad ? 0xff5a3a : 0x8fd18a, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }));
    q.rotation.x = -Math.PI / 2; q.position.y = 0.03; ghostObj.add(q);
    const ring = new T.Mesh(new T.TorusGeometry(0.62, 0.05, 6, 24), glow(gh.bad ? 0xff5a3a : 0x8fd18a)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.06; ghostObj.add(ring);
    ghostObj.position.copy(anchor(S, gh.deck, gh.x, gh.y, gh.face)); orient(ghostObj, gh.face); ship.add(ghostObj);
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function pick(e) {
    if (!ship || !opts.onTap) return;
    const rc = cv.getBoundingClientRect(); ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(along ? ship.children.concat([along]) : ship.children, true).filter(h => h.object === hullMesh || h.object.userData.partId || h.object.userData.vessel);
    if (!hits.length) return;
    const h = hits[0]; if (h.object.userData.vessel) return opts.onTap({ vessel: h.object.userData.vessel }); if (h.object.userData.partId) return opts.onTap({ part: h.object.userData.partId });
    const n = h.face.normal, p = h.point.clone().sub(ship.position);
    const face = n.y > 0.5 ? 'top' : n.y < -0.5 ? 'bottom' : n.x > 0.5 ? 'e' : n.x < -0.5 ? 'w' : n.z > 0.5 ? 's' : 'n';
    const x = Math.floor(p.x / C - n.x * 0.01), y = Math.floor(p.z / C - n.z * 0.01), L = Math.floor(p.y / DH - n.y * 0.01), d = levels[L];
    if (d === undefined) return; opts.onTap({ deck: d, x, y, face });
  }
  // touch and mouse: one finger turns, two fingers pinch to zoom and drag to pan, a tap picks; the page never scrolls under the ship
  if (opts.modelOnly) return { model(S, D) { key = ''; build(S, D); const g = ship; scene.remove(g); ship = null; return g; } };
  cv.style.touchAction = 'none';
  const ptrs = new Map(); let pinch = null, tapAt = null, panX = 0, panY = 0;
  const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} ptrs.set(e.pointerId, [e.clientX, e.clientY]); touched = performance.now();
    if (ptrs.size === 2) { const g = two(); pinch = { d: g.d, mx: g.mx, my: g.my, dist, panX, panY }; drag = null; tapAt = null; }
    else if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; tapAt = [e.clientX, e.clientY]; } });
  cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); touched = performance.now();
    if (pinch && ptrs.size === 2) { const g = two(), k = base * dist / 500; dist = Math.max(0.4, Math.min(2.2, pinch.dist * pinch.d / Math.max(20, g.d)));
      panX = pinch.panX - (g.mx - pinch.mx) * k; panY = pinch.panY + (g.my - pinch.my) * k; return; }
    if (!drag) return; yaw = drag.yaw - (e.clientX - drag.x) * 0.008; pitch = Math.max(-1.2, Math.min(1.3, drag.pitch + (e.clientY - drag.y) * 0.006)); });
  const up = e => { const was = ptrs.size; ptrs.delete(e.pointerId);
    if (e.type === 'pointerup' && was === 1 && tapAt && Math.abs(e.clientX - tapAt[0]) + Math.abs(e.clientY - tapAt[1]) < 8) pick(e);
    if (ptrs.size < 2) pinch = null; if (ptrs.size === 1) { const [q] = [...ptrs.values()]; drag = { x: q[0], y: q[1], yaw, pitch }; } else drag = null; tapAt = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(0.4, Math.min(2.2, dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  function frame() {
    const [w, h] = size(); if (w !== lastW) { lastW = w; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const t = performance.now() / 1000;
    if (!calm() && !drag && performance.now() - touched > 4000) yaw += 0.0015;
    engines.forEach((f, i) => f.scale.setScalar(calm() ? 1 : 0.9 + 0.12 * Math.sin(t * 9 + i * 2)));
    blinkers.forEach((b, i) => { b.visible = calm() || Math.sin(t * 2.2 + i * 1.7) > -0.3; });
    const still = calm();
    for (const a of anims) {
      if (a.kind === 'doors') { const cyc = still ? 0 : ((t + a.phase) % 20) / 20, open = cyc < 0.05 ? cyc / 0.05 : cyc < 0.45 ? 1 : cyc < 0.5 ? (0.5 - cyc) / 0.05 : 0;
        a.l.position.x = -0.21 - open * 0.3; a.r.position.x = 0.21 + open * 0.3;
        if (a.shuttle) { const f = cyc > 0.06 && cyc < 0.44 ? (cyc - 0.06) / 0.38 : -1; a.shuttle.visible = f >= 0; if (f >= 0) { const k = Math.sin(f * Math.PI); a.shuttle.position.set(0, 0.2 + k * 7, k * 3); a.shuttle.rotation.x = -Math.PI / 2 * (f < 0.5 ? 1 : -1); } } }
      else if (a.kind === 'dock') { const cyc = still ? 0.5 : ((t + a.phase) % 26) / 26; a.shuttle.visible = cyc > 0.2; const k = cyc < 0.45 ? 1 - (cyc - 0.2) / 0.25 : cyc < 0.8 ? 0 : (cyc - 0.8) / 0.2; a.shuttle.position.set(0, 0.45 + Math.max(0, k) * 6, 0); a.shuttle.rotation.x = -Math.PI / 2; }
      else if (a.kind === 'spin') { if (!still) a.obj.rotation.y = t * 0.12; }
      else if (a.kind === 'arrive') { const k = still ? 1 : Math.min(1, (t - a.t0) / 3); a.obj.position.lerpVectors(a.from, a.to, 1 - Math.pow(1 - k, 3)); if (k >= 1) { a.kind = 'bob'; a.base = a.to.y; a.phase = 0; } }
      else if (a.kind === 'bob') { a.obj.position.y = a.base + (still ? 0 : Math.sin(t * 0.8 + a.phase) * 0.06); }
      else if (a.kind === 'sweep') { a.head.rotation.y = still ? 0 : Math.sin(t * 0.4 + a.phase) * 1.2; }
      else if (a.kind === 'drone') { if (still) { a.dr.position.set(-0.3 + a.i * 0.3, 0.3, 0); } else { const w = t * 0.5 + a.phase; a.dr.position.set(Math.cos(w) * (2 + a.i), 1.2 + Math.sin(w * 1.7) * 0.6, Math.sin(w) * (2 + a.i)); a.dr.rotation.y = w; } }
    }
    const R = base * dist, px = Math.cos(yaw) * panX, pz = -Math.sin(yaw) * panX; cam.position.set(px + Math.sin(yaw) * Math.cos(pitch) * R, panY + Math.sin(pitch) * R, pz + Math.cos(yaw) * Math.cos(pitch) * R); cam.lookAt(px, panY, pz);
    if (FXL) { const nowF = performance.now(), dtF = Math.min(0.1, (nowF - (FXL._t || nowF)) / 1000); FXL._t = nowF; FXL.tick(dtF); const sk = FXL.shake; if (sk > 0) cam.position.add(new T.Vector3((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk)); const tn = FXL.tint; scene.background.copy(BG); if (tn) scene.background.lerp(new T.Color(tn.color), tn.a); }
    r.render(scene, cam);
  }
  function loop() { if (!alive) return; raf = requestAnimationFrame(loop); if (!cv.isConnected || document.hidden || covered()) return; frame(); }
  loop();
  return {
    canvas: cv,
    snap(type, q) { r.render(scene, cam); return cv.toDataURL(type || 'image/jpeg', q || 0.92); },   // v0.199: photo mode outside too
    attach(host) { host.insertBefore(cv, host.firstChild); },
    update(S, D, ghost) { const k = JSON.stringify([(S.npcDock || []).map(n => n.id + n.at), S.decks.map(d => [d.level, d.hull.join('')]), (S.windows || []).map(w => [w.x, w.y, w.side, w.deck]), (S.parts || []).map(p => [p.id, p.part, p.deck, p.x, p.y, p.face]), S.paint, S.shipName, (S.fleet || []).map(c => [c.id, c.built, c.status, c.berth]), S.seedYard ? [S.seedYard.name, S.seedYard.alongside || '', S.seedYard.ready ? 4 : Math.min(3, Math.floor(Math.max(0, (S.t - S.seedYard.start) / Math.max(1, S.seedYard.until - S.seedYard.start)) * 4))] : 0, leaseShips(S).map(l => [l.id, l.at])]); if (k !== key) { key = k; build(S, D); } setGhost(S, ghost); },
    setGuest(GS, D, MS, o) {   // v0.70: a docked friend's ship alongside ours, joined by a tube (airlocks) or a collar (docking bays)
      if (guest) { scene.remove(guest); guest.traverse(q => { if (q.geometry) q.geometry.dispose(); }); guest = null; }
      if (link) { scene.remove(link); link.traverse(q => { if (q.geometry) q.geometry.dispose(); }); link = null; }
      for (const g of guests) { scene.remove(g); g.traverse(q => { if (q.geometry) q.geometry.dispose(); }); } guests = [];
      if (!GS) { key = ''; return; }
      try {
        const own = ship; ship = null; build(GS, D); guest = ship; ship = own; key = ''; build(MS, D); key = 'guest';
        const b1 = new T.Box3().setFromObject(ship), b2 = new T.Box3().setFromObject(guest), gap = o && o.collar ? 1.2 : 3.2;
        guest.position.z += b1.max.z - b2.min.z + gap; guest.position.x += ((b1.min.x + b1.max.x) - (b2.min.x + b2.max.x)) / 2;
        const z0 = b1.max.z, z1 = b1.max.z + gap, y = (b1.min.y + b1.max.y) / 2, x = (b1.min.x + b1.max.x) / 2;
        link = new T.Group(); const m = new T.MeshToonMaterial({ color: o && o.collar ? 0x9aa3ad : 0xd8c9a8 });
        const tube = new T.Mesh(o && o.collar ? new T.BoxGeometry(1.4, 1.0, gap) : new T.CylinderGeometry(0.32, 0.32, gap, 14, 4), m);
        if (!(o && o.collar)) tube.rotation.x = Math.PI / 2; tube.position.set(x, y, (z0 + z1) / 2); link.add(tube);
        for (const z of [z0, z1]) { const ring = new T.Mesh(new T.TorusGeometry(o && o.collar ? 0.8 : 0.42, 0.08, 6, 18), new T.MeshBasicMaterial({ color: 0xf0b44c })); ring.position.set(x, y, z); link.add(ring); }
        scene.add(link); base = Math.max(base, (b2.max.z - b2.min.z + b1.max.z - b1.min.z + gap) * 1.1);
        if (o && o.others && o.others.length) {   // v0.98.3: other ships docked at the same station, at its other ports (ours faces the station from one side)
          guest.updateMatrixWorld(true); const bs = new T.Box3().setFromObject(guest), c = bs.getCenter(new T.Vector3()), R = Math.min(bs.max.x - bs.min.x, bs.max.z - bs.min.z) / 2 * 0.92, a0 = -Math.PI / 2;
          o.others.slice(0, 5).forEach((x, i) => { const own = ship; ship = null; key = ''; build(x.S, D); const g = ship; ship = own; const a = a0 + (i + 1) * Math.PI / 3;
            g.rotation.y = -a + Math.PI / 2; g.updateMatrixWorld(true); const b3 = new T.Box3().setFromObject(g), half = ((b3.max.x - b3.min.x) * Math.abs(Math.cos(a)) + (b3.max.z - b3.min.z) * Math.abs(Math.sin(a))) / 2, gp = 1.6;
            const at = new T.Vector3(c.x + Math.cos(a) * (R + gp + half), c.y, c.z + Math.sin(a) * (R + gp + half)); g.position.add(at.sub(b3.getCenter(new T.Vector3()))); g.userData.guestId = x.id;
            const tg = new T.Group(), tube = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, gp + 0.6, 12), new T.MeshToonMaterial({ color: 0xd8c9a8 })); tube.rotation.z = Math.PI / 2; tube.position.set(R + gp / 2, 0, 0); tg.add(tube);
            tg.position.copy(c); tg.rotation.y = -a; scene.add(tg); guests.push(tg); scene.add(g); guests.push(g); });
          key = ''; build(MS, D); key = 'guest'; base = Math.max(base, R * 3.2);
        }
      } catch (e) { console.warn('docked ship:', e); guest = null; }
    },
    setAlong(XS, D, MS) {   // v0.162: our seed ship riding alongside, as it's really built, holding off our side (no tube: it isn't docked)
      if (along) { scene.remove(along); along.traverse(q => { if (q.geometry) q.geometry.dispose(); }); along = null; }
      if (!XS) return;
      try { const own = ship; ship = null; key = ''; build(XS, D); along = ship; ship = own; key = ''; build(MS, D);
        const b1 = new T.Box3().setFromObject(ship), b2 = new T.Box3().setFromObject(along), gap = 5;
        along.position.z += b1.min.z - b2.max.z - gap; along.position.x += ((b1.min.x + b1.max.x) - (b2.min.x + b2.max.x)) / 2; along.position.y += ((b1.min.y + b1.max.y) - (b2.min.y + b2.max.y)) / 2;
        along.traverse(o => { o.userData.vessel = { kind: 'seed' }; delete o.userData.partId; delete o.userData.craftId; delete o.userData.npcDock; });
        base = Math.max(base, (b1.max.z - b1.min.z + b2.max.z - b2.min.z + gap) * 1.1);
      } catch (e) { console.warn('seed ship alongside:', e); along = null; }
    },
    hasAlong() { return !!along; },
    setGuests(list, D, MS) {   // v0.83: ships docked around a station, one per port, as they're really built
      for (const g of guests) { scene.remove(g); g.traverse(q => { if (q.geometry) q.geometry.dispose(); }); } guests = [];
      if (!list || !list.length) { key = ''; build(MS, D); return; }
      try { key = ''; build(MS, D); const b1 = new T.Box3().setFromObject(ship), c = b1.getCenter(new T.Vector3()), R = Math.min(b1.max.x - b1.min.x, b1.max.z - b1.min.z) / 2 * 0.92;   // the ring, not the solar wings
        list.slice(0, 6).forEach((o, i) => { const own = ship; ship = null; key = ''; build(o.S, D); const g = ship; ship = own; const a = ((o.port != null ? o.port : i) % 6) * Math.PI / 3;
          g.rotation.y = -a + Math.PI / 2; g.updateMatrixWorld(true); const b2 = new T.Box3().setFromObject(g), half = ((b2.max.x - b2.min.x) * Math.abs(Math.cos(a)) + (b2.max.z - b2.min.z) * Math.abs(Math.sin(a))) / 2, gap = 1.6;   // its depth facing the station
          const at = new T.Vector3(c.x + Math.cos(a) * (R + gap + half), c.y, c.z + Math.sin(a) * (R + gap + half)); g.position.add(at.sub(b2.getCenter(new T.Vector3()))); g.userData.guestId = o.id;
          const tg = new T.Group(), tube = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, gap + 0.6, 12), new T.MeshToonMaterial({ color: 0xd8c9a8 })); tube.rotation.z = Math.PI / 2; tube.position.set(R + gap / 2, 0, 0); tg.add(tube);
          tg.position.copy(c); tg.rotation.y = -a; scene.add(tg); guests.push(tg);
          scene.add(g); guests.push(g); });
        key = 'guests'; base = Math.max(base, R * 2.6);
      } catch (e) { console.warn('docked ships:', e); }
    },
    npcAt(cx, cy) { if (!ship) return null; const b = cv.getBoundingClientRect(), v = new T.Vector2((cx - b.left) / b.width * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(v, cam);
      const h = rc.intersectObject(ship, true).find(x => x.object.userData.npcDock); return h ? h.object.userData.npcDock : null; },
    guestAt(cx, cy) { if (!guests.length) return null; const b = cv.getBoundingClientRect(), v = new T.Vector2((cx - b.left) / b.width * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(v, cam);
      const h = rc.intersectObjects(guests, true); if (!h.length) return null; let o = h[0].object; while (o && !o.userData.guestId) o = o.parent; return o ? o.userData.guestId : null; },
    playEvent(spec) { if (FXL) FXL.play(spec); }, get fxBusy() { return !!(FXL && FXL.busy); },
    get lost() { return cv.dataset.lost === '1'; }, get camera() { return { yaw, pitch, dist, panX, panY }; }, turn(dir) { yaw += dir * 0.5; touched = performance.now(); }, zoom(f) { dist = Math.max(0.4, Math.min(2.2, dist * f)); }, home() { yaw = 0.7; pitch = 0.45; dist = 1; panX = 0; panY = 0; }, under(on) { pitch = on ? -0.95 : 0.45; touched = performance.now(); },   // v0.243: look underneath
    dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); try { r.forceContextLoss(); } catch (_) {} cv.remove(); }
  };
}

/* ---------- crew figures with their body changes (data/mutation_looks.json) ---------- */
/* v0.250: AutoMachs. o = { shape, height, legs, arms, head, extra, colors: [main, trim] } — a frame-shaped body with its parts, about person-sized */
function robot(o) {
  o = o || {}; const g = new T.Group(), hx = c => parseInt(String(c || '#8e938a').slice(1), 16), c1 = hx((o.colors || [])[0]), c2 = hx((o.colors || [])[1] || '#5a5f58'), dark = toon(0x2e2a26);
  const W = { box: 0.42, slim: 0.3, bulk: 0.56, tall: 0.32, broad: 0.54 }[o.shape] || 0.42, Hb = { box: 0.45, slim: 0.4, bulk: 0.55, tall: 0.62, broad: 0.5 }[o.shape] || 0.45, legH = o.legs === 'treads' || o.legs === 'hover' ? 0.22 : o.legs === 'spider' ? 0.3 : 0.42;
  const body = add(g, new T.BoxGeometry(W, Hb, W * 0.75), toon(c1), [0, legH + Hb / 2, 0], null, 1.06); body.userData.part = 'body';
  add(g, new T.SphereGeometry(0.06, 8, 6), glow(0x4fc2b2), [0, legH + Hb / 2, W * 0.38], null, 0);
  if (o.legs === 'treads') { for (const x of [-1, 1]) add(g, new T.BoxGeometry(0.14, 0.2, W * 0.9), dark, [x * (W / 2 + 0.02), 0.1, 0], null, 1.04); }
  else if (o.legs === 'hover') { add(g, new T.CylinderGeometry(W * 0.62, W * 0.5, 0.12, 14), toon(c2), [0, 0.16, 0], null, 1.04); add(g, new T.CylinderGeometry(W * 0.45, W * 0.45, 0.02, 14), glow(0x4fc2b2), [0, 0.07, 0], null, 0); }
  else if (o.legs === 'spider') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const l = add(g, new T.CylinderGeometry(0.025, 0.02, 0.42, 5), toon(c2), [Math.cos(a) * W * 0.55, 0.16, Math.sin(a) * W * 0.45], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], 0); l.userData.leg = i; } }
  else if (o.legs === 'wings') { for (const x of [-1, 1]) add(g, new T.BoxGeometry(0.4, 0.03, 0.22), toon(c2), [x * (W / 2 + 0.2), legH + Hb * 0.7, -0.05], [0, 0, x * 0.35], 1.04); add(g, new T.ConeGeometry(0.06, 0.16, 8), glow(0xff8a3a), [0, legH - 0.08, 0], [Math.PI, 0, 0], 0); }
  else { for (const x of [-1, 1]) { const l = add(g, new T.BoxGeometry(0.09, legH, 0.1), toon(c2), [x * 0.1, legH / 2, 0], null, 1.06); l.userData.leg = x; } }
  if (o.arms) { const aw = o.arms === 'big' ? 0.12 : 0.07; for (const x of [-1, 1]) { const a = add(g, new T.BoxGeometry(aw, Hb * 0.9, aw), toon(c2), [x * (W / 2 + aw / 2 + 0.02), legH + Hb * 0.48, 0], null, 1.06); a.userData.arm = x; if (o.arms === 'batons') add(a, new T.CylinderGeometry(0.02, 0.02, 0.2, 5), glow(0xf0d040), [0, -Hb * 0.5, 0.04], [0.6, 0, 0], 0); } }
  const hy = legH + Hb + 0.08;
  if (o.head === 'array') { add(g, new T.BoxGeometry(0.26, 0.1, 0.12), toon(c2), [0, hy, 0], null, 1.06); for (const x of [-0.07, 0, 0.07]) add(g, new T.SphereGeometry(0.025, 6, 5), glow(0xff6b4a), [x, hy, 0.065], null, 0); }
  else if (o.head === 'screen') { add(g, new T.BoxGeometry(0.24, 0.17, 0.06), dark, [0, hy + 0.03, 0.02], null, 1.06); add(g, new T.PlaneGeometry(0.2, 0.13), glow(0x16312e), [0, hy + 0.03, 0.055], null, 0); for (const x of [-0.05, 0.05]) add(g, new T.SphereGeometry(0.016, 6, 5), glow(0x4fc2b2), [x, hy + 0.05, 0.06], null, 0); }
  else if (o.head) { add(g, new T.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(c2), [0, hy - 0.06, 0], null, 1.06); for (const x of [-0.04, 0.04]) add(g, new T.SphereGeometry(0.018, 6, 5), glow(0xffe08a), [x, hy - 0.02, 0.095], null, 0); }
  if (o.extra === 'lamp') add(g, new T.SphereGeometry(0.035, 6, 5), glow(0xffe08a), [-W / 2 + 0.05, legH + Hb + 0.02, W * 0.3], null, 0);
  if (o.extra === 'rack') add(g, new T.BoxGeometry(0.2, 0.16, 0.16), toon(0x6e7a6a), [0, legH + Hb * 0.6, -W * 0.5], null, 1.06);
  if (o.extra === 'lock') add(g, new T.BoxGeometry(0.08, 0.07, 0.02), glow(0xc0392b), [0, legH + 0.08, W * 0.38], null, 0);
  // v0.294: the Pit's new parts, and plating and cores you can see
  const top = legH + Hb, mid = legH + Hb / 2, steel = toon(0xb0b6bc), hand = x => [x * (W / 2 + 0.07), legH + 0.02, 0.06];
  if (o.arms === 'claws') for (const x of [-1, 1]) for (const z of [0.03, 0.1]) add(g, new T.BoxGeometry(0.03, 0.09, 0.025), steel, [x * (W / 2 + 0.05), legH - 0.03, z - 0.05], null, 0);
  if (o.arms === 'hook') { add(g, new T.CylinderGeometry(0.075, 0.075, 0.1, 12), dark, [W / 2 + 0.07, mid, 0.08], [0, 0, Math.PI / 2], 1.05); add(g, new T.TorusGeometry(0.07, 0.022, 6, 12, 4.4), steel, [W / 2 + 0.07, legH - 0.02, 0.16], [0, Math.PI / 2, 0], 0); add(g, new T.CylinderGeometry(0.01, 0.01, 0.24, 4), steel, [W / 2 + 0.07, legH + 0.14, 0.14], null, 0); }
  if (o.arms === 'ball') { add(g, new T.CylinderGeometry(0.012, 0.012, 0.26, 4), steel, [W / 2 + 0.1, legH + 0.06, 0.14], null, 0); add(g, new T.SphereGeometry(0.13, 12, 9), toon(0x4a4e54), [W / 2 + 0.1, legH - 0.1, 0.14], null, 1.05); }
  if (o.arms === 'hose') { add(g, new T.CylinderGeometry(0.035, 0.05, 0.3, 8), toon(0xc0392b), [W / 2 + 0.07, legH + 0.08, 0.16], [1.2, 0, 0], 1.05); add(g, new T.CylinderGeometry(0.09, 0.09, 0.26, 12), toon(0x2e86c1), [0, mid, -W * 0.46], null, 1.05); }
  if (o.arms === 'tools') add(g, new T.CylinderGeometry(0.08, 0.08, 0.015, 14), steel, hand(1), [0, 0, Math.PI / 2], 0);
  if (o.head === 'ram') { add(g, new T.BoxGeometry(0.26, 0.2, 0.26), steel, [0, hy + 0.02, 0.05], null, 1.06); add(g, new T.BoxGeometry(0.2, 0.05, 0.02), glow(0xff5a3a), [0, hy + 0.05, 0.185], null, 0); }
  if (o.plating === 'spikes') for (const x of [-1, 1]) for (let i = 0; i < 3; i++) add(g, new T.ConeGeometry(0.035, 0.12, 6), steel, [x * (W / 2 - 0.02), top - 0.02 - i * 0.02, -W * 0.25 + i * W * 0.25], [0, 0, -x * 0.7], 0);
  if (o.plating === 'bumper') for (const y of [legH + 0.08, top - 0.08]) { const t = add(g, new T.TorusGeometry(W * 0.56, 0.05, 8, 20), dark, [0, y, 0], [Math.PI / 2, 0, 0], 0); t.scale.y = 0.82; }
  if (o.plating === 'plated') for (const x of [-1, 1]) add(g, new T.BoxGeometry(0.05, Hb * 0.8, W * 0.7), toon(c2), [x * (W / 2 + 0.01), mid + 0.03, 0], null, 1.05);
  if (o.plating === 'shielded') add(g, new T.BoxGeometry(W * 0.7, Hb * 0.5, 0.03), toon(0x4fc2b2), [0, mid - 0.04, W * 0.39], null, 0);
  if (o.core === 'wave') for (const s of [0.09, 0.13]) add(g, new T.TorusGeometry(s, 0.012, 6, 18), glow(0x7fb8ff), [0, mid, W * 0.4], null, 0);
  if (o.extra === 'cross') { add(g, new T.BoxGeometry(0.12, 0.04, 0.02), glow(0xffffff), [0, top - 0.09, -W * 0.39], null, 0); add(g, new T.BoxGeometry(0.04, 0.12, 0.02), glow(0xffffff), [0, top - 0.09, -W * 0.39], null, 0); }
  if (o.extra === 'magnet') { add(g, new T.TorusGeometry(0.1, 0.035, 6, 14, Math.PI), toon(0xc0392b), [0, top + 0.02, -W * 0.3], null, 1.05); for (const x of [-0.1, 0.1]) add(g, new T.BoxGeometry(0.07, 0.05, 0.07), steel, [x, top, -W * 0.3], null, 0); }
  if (o.extra === 'net') add(g, new T.CylinderGeometry(0.06, 0.05, 0.22, 10), toon(0x3a5a44), [-W / 2 + 0.06, top + 0.05, 0.02], [1.2, 0, 0], 1.05);
  if (o.extra === 'jets') for (const x of [-1, 1]) { add(g, new T.CylinderGeometry(0.05, 0.065, 0.24, 10), steel, [x * 0.1, mid, -W * 0.48], null, 1.05); add(g, new T.ConeGeometry(0.045, 0.1, 8), glow(0xff8a3a), [x * 0.1, mid - 0.17, -W * 0.48], [Math.PI, 0, 0], 0); }
  g.scale.setScalar(o.height || 1); g.userData.robot = true; return g; }
function person(look, muts, ML) {
  look = look || {}; muts = muts || {}; const RIG = V3DX.look !== 'classic', MK = [];   // v0.186: jointed figures (Classic keeps the old one-piece figure)
  const hx = c => parseInt(String(c || '#6e7a6a').slice(1), 16);
  const g = new T.Group(), Z = z => muts[z] && ML && ML.types[muts[z].type] ? Object.assign({ t: muts[z].tier }, ML.types[muts[z].type]) : null;
  const X = look.mix || null, xs = z => X && X[z] !== 'human' && !muts[z] ? X[z] : '', xc = (s, i) => hx(((X.hue || {})[s] || ['#8a8a82', '#c8c0a8'])[i]);   // v0.302: whose head, whose hands (js/bodies.js)
  const XM = { h: xs('head'), t: xs('torso'), a: xs('arms'), l: xs('legs') };
  const H = Z('head'), Tq = Z('torso'), A = Z('arms'), L = Z('legs'), I = Z('internal');
  const col = (z, base) => z && z.t >= 2 ? hx(z.color) : hx(base);
  const stilt = L && L.t >= 3 && L.legs === 'stilts' ? 1.5 : 1, lift = (stilt - 1) * 0.36;
  // legs
  MK.push(['legs', g.children.length]);
  if (XM.l && XM.l !== 'poignant') mixLegs(g, XM.l, xc(XM.l, 0), xc(XM.l, 1));
  else if (L && L.t >= 3 && L.legs === 'tentacles') [-0.09, 0.09].forEach(x => { for (let i = 0; i < 4; i++) add(g, new T.SphereGeometry(0.07 - i * 0.01, 6, 5), toon(hx(L.color)), [x * (1 + i * 0.4), 0.3 - i * 0.08, 0.02 * i], null, 1.1); });
  else if (!(L && L.t >= 3 && L.legs === 'tail')) [-0.09, 0.09].forEach(x => { if (RIG) { add(g, new T.CylinderGeometry(0.075, 0.068, 0.19 * stilt, 6), toon(col(L, look.pants || look.suit)), [x, 0.27 * stilt, 0], null, 1.1); add(g, new T.CylinderGeometry(0.066, 0.058, 0.19 * stilt, 6), toon(col(L, look.pants || look.suit)), [x, 0.095 * stilt, 0], null, 1.1); add(g, box(0.1, 0.05, 0.16), toon(0x2a2622), [x, 0.025, 0.03], null, 0); } else add(g, new T.CylinderGeometry(0.07, 0.06, 0.36 * stilt, 6), toon(col(L, look.suit)), [x, 0.18 * stilt, 0], null, 1.1); });
  else add(g, new T.CylinderGeometry(0.13, 0.03, 0.75, 8), toon(hx(L.color)), [0, 0.22, -0.18], [0.9, 0, 0], 1.1);
  if (L && L.t === 1) [-0.09, 0.09].forEach(x => add(g, new T.SphereGeometry(0.07, 6, 5), toon(hx(L.color)), [x, 0.03, 0.03], null, 0));
  if (L && L.t === 1) [-0.09, 0.09].forEach(x => add(g, new T.CylinderGeometry(0.076, 0.076, 0.045, 8), glow(hx(L.glow)), [x, 0.22, 0], null, 0));   // v0.309: level 1 is easier to see
  if (L && L.t >= 4) [-0.09, 0.09].forEach(x => { for (let i = 0; i < L.t - 2; i++) add(g, new T.TorusGeometry(0.095, 0.012, 4, 12), glow(hx(L.glow)), [x, 0.1 + i * 0.1, 0], [Math.PI / 2, 0, 0], 0); });
  if (L && L.t >= 3 && L.legs === 'roots') [-0.12, 0, 0.12].forEach(x => add(g, new T.ConeGeometry(0.04, 0.2, 5), toon(hx(L.color)), [x, 0.05, 0.05], [Math.PI, 0, 0], 0));
  if (L && L.t >= 3 && L.legs === 'veins') [-0.09, 0.09].forEach(x => add(g, new T.CylinderGeometry(0.075, 0.065, 0.3, 6, 1, true), new T.MeshBasicMaterial({ color: hx(L.glow), wireframe: true }), [x, 0.18, 0], null, 0));
  if (L && L.t >= 3 && L.legs === 'webbing') add(g, box(0.3, 0.2, 0.02), toon(hx(L.color)), [0, 0.2, -0.06], null, 0);
  if (XM.l === 'poignant') [-0.09, 0.09].forEach(x => add(g, box(0.1, 0.12, 0.03), toon(xc('poignant', 0)), [x, 0.2, 0.075], null, 1.05));
  // torso
  MK.push(['torso', g.children.length]);
  const bw = { slim: 0.85, broad: 1.15, heavy: 1.27 }[look.build] || 1;   // v0.82: build
  const tm = add(g, new T.CylinderGeometry(0.2, 0.23, 0.5, 10), toon(col(Tq, look.suit)), [0, 0.6 + lift, 0], null, 1.08); tm.scale.set(bw, 1, look.build === 'heavy' ? 1.2 : bw > 1 ? 1.05 : bw);
  if (Tq && Tq.t === 1) add(g, new T.SphereGeometry(0.08, 6, 5), toon(hx(Tq.color)), [0.08, 0.62 + lift, 0.17], null, 0);
  if (Tq && Tq.t >= 3) { const sh = Tq.torso;
    if (sh === 'shell') { const m = add(g, new T.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(hx(Tq.color)), [0, 0.66 + lift, -0.08], [-0.4, 0, 0], 1.06); m.scale.set(1, 1.1, 0.8); }
    if (sh === 'core') add(g, new T.SphereGeometry(0.08, 8, 6), glow(hx(Tq.glow)), [0, 0.64 + lift, 0.2], null, 0);
    if (sh === 'growths') [[0.14, 0.7], [-0.12, 0.55], [0.05, 0.48]].forEach(([x, y]) => add(g, new T.SphereGeometry(0.07, 6, 5), toon(hx(Tq.color)), [x, y + lift, 0.16], null, 1.1));
    if (sh === 'fins') add(g, new T.ConeGeometry(0.12, 0.4, 3), toon(hx(Tq.color)), [0, 0.7 + lift, -0.22], [-0.3, 0, 0], 1.1);
    if (sh === 'frost') [-0.2, 0.2].forEach(x => add(g, new T.ConeGeometry(0.05, 0.22, 5), toon(hx(Tq.glow)), [x, 0.9 + lift, 0], [0, 0, x > 0 ? -0.5 : 0.5], 0)); }
  if (Tq && Tq.t === 1) add(g, box(0.05, 0.3, 0.02), glow(hx(Tq.glow)), [-0.09, 0.62 + lift, 0.192], [-0.05, 0, 0.25], 0);
  if (Tq && Tq.t >= 4) for (let i = 0; i < Tq.t; i++) add(g, new T.OctahedronGeometry(0.045), glow(hx(Tq.glow)), [Math.sin(i * 6.283 / Tq.t) * 0.33 * bw, 0.78 + lift, Math.cos(i * 6.283 / Tq.t) * 0.33], null, 0);
  if (I && I.t === 1) add(g, new T.SphereGeometry(0.035, 6, 5), glow(hx(I.glow)), [0, 0.52 + lift, 0.225], null, 0);
  if (I && I.t >= 4) add(g, new T.TorusGeometry(0.3, 0.02, 4, 20), glow(hx(I.glow)), [0, 0.5 + lift, 0], [Math.PI / 2, 0, 0], 0);
  if (I && I.t >= 2) add(g, new T.TorusGeometry(0.24, 0.015, 4, 20), glow(hx(I.glow)), [0, 0.6 + lift, 0], [Math.PI / 2, 0, 0], 0);
  if (XM.t) mixTorso(g, XM.t, xc(XM.t, 0), xc(XM.t, 1), lift, bw);
  // arms
  MK.push(['arms', g.children.length]);
  [-1, 1].forEach(sd => {
    if (XM.a && XM.a !== 'poignant') { mixArm(g, XM.a, xc(XM.a, 0), xc(XM.a, 1), sd, sd * (0.27 + (bw - 1) * 0.2), lift); return; }
    if (XM.a === 'poignant') [0.7, 0.56].forEach(y => add(g, box(0.12, 0.05, 0.12), toon(xc('poignant', 0)), [sd * (0.27 + (bw - 1) * 0.2), y + lift, 0], null, 1.05));
    if (A && A.t >= 3 && A.arms === 'tentacles') { for (let i = 0; i < 4; i++) add(g, new T.SphereGeometry(0.06 - i * 0.008, 6, 5), toon(hx(A.color)), [sd * (0.27 + i * 0.03), 0.75 - i * 0.12 + lift, 0.03 * i], null, 1.1); return; }
    if (RIG) { const ax = sd * (0.27 + (bw - 1) * 0.2); add(g, new T.CylinderGeometry(0.055, 0.05, 0.22, 6), toon(col(A, look.suit)), [ax, 0.71 + lift, 0], null, 1.1); add(g, new T.CylinderGeometry(0.05, 0.045, 0.22, 6), toon(col(A, look.suit)), [ax, 0.5 + lift, 0], null, 1.1); }
    else add(g, new T.CylinderGeometry(0.05, 0.05, 0.42, 6), toon(col(A, look.suit)), [sd * (0.27 + (bw - 1) * 0.2), 0.6 + lift, 0], [0, 0, sd * 0.12], 1.1);
    add(g, new T.SphereGeometry(0.055, 6, 5), toon(A && A.t >= 1 ? hx(A.color) : hx(look.skin || '#c98d63')), [sd * ((RIG ? 0.27 : 0.3) + (bw - 1) * 0.2), 0.37 + lift, 0], null, 0);
    if (A && A.t === 1) add(g, new T.CylinderGeometry(0.062, 0.062, 0.05, 8), glow(hx(A.glow)), [sd * (0.27 + (bw - 1) * 0.2), 0.45 + lift, 0], null, 0);
    if (A && A.t >= 4) for (let i = 0; i < A.t - 2; i++) add(g, new T.TorusGeometry(0.075, 0.012, 4, 12), glow(hx(A.glow)), [sd * (0.27 + (bw - 1) * 0.2), 0.48 + i * 0.1 + lift, 0], [Math.PI / 2, 0, 0], 0);
    if (A && A.t >= 3) { const sh = A.arms;
      if (sh === 'claws') add(g, new T.ConeGeometry(0.04, 0.16, 5), toon(hx(A.glow)), [sd * 0.31, 0.27 + lift, 0.03], [Math.PI, 0, 0], 0);
      if (sh === 'blades') add(g, box(0.02, 0.35, 0.08), toon(hx(A.glow)), [sd * 0.34, 0.5 + lift, 0], [0, 0, sd * 0.3], 0);
      if (sh === 'veins') add(g, new T.CylinderGeometry(0.058, 0.058, 0.4, 6, 1, true), new T.MeshBasicMaterial({ color: hx(A.glow), wireframe: true }), [sd * 0.27, 0.6 + lift, 0], [0, 0, sd * 0.12], 0);
      if (sh === 'sparks') add(g, new T.SphereGeometry(0.04, 5, 4), glow(hx(A.glow)), [sd * 0.31, 0.42 + lift, 0.05], null, 0);
      if (sh === 'vines') add(g, new T.TorusGeometry(0.07, 0.015, 4, 12), toon(hx(A.color)), [sd * 0.27, 0.6 + lift, 0], [Math.PI / 2, 0, 0], 0); }
  });
  // head
  MK.push(['head', g.children.length]);
  const hd = add(g, new T.SphereGeometry(0.19, 12, 10), toon(H && H.t >= 2 ? hx(H.color) : XM.h && XM.h !== 'poignant' ? xc(XM.h, 0) : hx(look.skin || '#c98d63')), [0, 1.03 + lift, 0], null, 1.08);
  if (XM.h) mixHead(g, hd, XM.h, xc(XM.h, 0), xc(XM.h, 1), lift);
  if (H && H.t >= 3 && H.head === 'elongate') hd.scale.set(0.9, 1.4, 0.9);
  else if (look.faceShape) hd.scale.set(...({ round: [1.06, 0.96, 1.04], square: [1.04, 1, 1.02], long: [0.92, 1.12, 0.95] }[look.faceShape] || [1, 1, 1]));   // v0.195: face shape
  { const hm = toon(hx(look.hair || '#1c1a17')), hy = 1.06 + lift, st = look.hairStyle;   // v0.82: hairstyles, facial hair, accessories
    if (st === 'afro') add(g, new T.SphereGeometry(0.27, 12, 9), hm, [0, hy + 0.04, -0.03], null, 0);
    else if (st !== 'bald' && st !== 'shaved_sides') add(g, new T.SphereGeometry(0.195, 12, 6, 0, 6.283, 0, st === 'buzz' ? 1.2 : 1.4), hm, [0, hy, 0], null, 0);
    if (st === 'bob' || st === 'wavy') add(g, new T.CylinderGeometry(0.2, 0.215, st === 'wavy' ? 0.3 : 0.22, 10, 1, true, Math.PI * 0.55, Math.PI * 0.9), hm, [0, hy - (st === 'wavy' ? 0.14 : 0.1), -0.01], null, 0);   // v0.195: more hair
    if (st === 'long_curly') [[-0.15, -0.1], [-0.16, -0.25], [0.15, -0.1], [0.16, -0.25], [0, -0.2]].forEach(([x, y]) => add(g, new T.SphereGeometry(0.075, 7, 5), hm, [x, hy + y, x ? -0.04 : -0.16], null, 0));
    if (st === 'spiky') [-0.1, -0.03, 0.04, 0.11].forEach((x, i) => add(g, new T.ConeGeometry(0.04, 0.14, 4), hm, [x, hy + 0.16 - Math.abs(x) * 0.3, (i % 2) * 0.04 - 0.02], [0, 0, -x * 2.5], 0));
    if (st === 'topknot') add(g, new T.SphereGeometry(0.075, 8, 6), hm, [0, hy + 0.21, -0.02], null, 0);
    if (st === 'twin_buns') [-1, 1].forEach(sd => add(g, new T.SphereGeometry(0.075, 8, 6), hm, [sd * 0.14, hy + 0.15, -0.02], null, 0));
    if (st === 'side_part') add(g, box(0.16, 0.05, 0.2), hm, [0.06, hy + 0.15, 0.03], [0, 0, -0.35], 0);
    if (st === 'shaved_sides') add(g, box(0.12, 0.09, 0.34), hm, [0, hy + 0.15, -0.02], null, 0);
    if (st === 'long' || st === 'locs' || st === 'braids') add(g, new T.CylinderGeometry(0.17, 0.15, 0.34, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8), hm, [0, hy - 0.2, -0.02], null, 0);
    if (st === 'bun') add(g, new T.SphereGeometry(0.08, 8, 6), hm, [0, hy + 0.16, -0.1], null, 0);
    if (st === 'ponytail') add(g, new T.ConeGeometry(0.06, 0.3, 6), hm, [0, hy - 0.08, -0.22], [0.35, 0, Math.PI], 0);
    if (st === 'mohawk' || st === 'crest') add(g, box(0.05, 0.12, 0.3), hm, [0, hy + 0.17, -0.02], null, 0);
    if (st === 'curly') [-0.12, 0, 0.12].forEach(x => add(g, new T.SphereGeometry(0.07, 7, 5), hm, [x, hy + 0.13, 0.02], null, 0));
    const fy = 1.03 + lift;
    if (look.face === 'beard') { const b = add(g, new T.SphereGeometry(0.16, 10, 7, 0, 6.283, Math.PI * 0.5, Math.PI * 0.4), hm, [0, fy - 0.02, 0.05], null, 0); b.scale.set(1, 1.1, 1); }
    if (look.face === 'goatee') add(g, new T.SphereGeometry(0.05, 6, 5), hm, [0, fy - 0.15, 0.13], null, 0);
    if (look.face === 'mustache') add(g, box(0.1, 0.025, 0.03), hm, [0, fy - 0.06, 0.18], null, 0);
    if (look.face === 'sideburns') [-1, 1].forEach(sd => add(g, box(0.03, 0.1, 0.05), hm, [sd * 0.18, fy - 0.02, 0.04], null, 0));
    if (look.face === 'handlebar') { add(g, box(0.12, 0.025, 0.03), hm, [0, fy - 0.06, 0.18], null, 0); [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.015, 0.06, 4), hm, [sd * 0.07, fy - 0.03, 0.17], [0, 0, sd * 0.5], 0)); }
    if (look.face === 'chin_strap') add(g, new T.TorusGeometry(0.16, 0.02, 4, 16, Math.PI), hm, [0, fy - 0.03, 0.02], [0, 0, Math.PI], 0);
    if (look.acc === 'eyepatch') { add(g, new T.CylinderGeometry(0.04, 0.04, 0.02, 8), toon(0x111111), [0.07, fy + 0.02, 0.18], [Math.PI / 2, 0, 0], 0); add(g, new T.TorusGeometry(0.195, 0.008, 4, 20), toon(0x111111), [0, fy + 0.05, 0], [Math.PI / 2, 0, 0.2], 0); }
    if (look.acc === 'beanie') { add(g, new T.SphereGeometry(0.205, 12, 6, 0, 6.283, 0, 1.3), toon(0x3a5a8a), [0, hy + 0.02, 0], null, 0); add(g, new T.SphereGeometry(0.05, 6, 5), toon(0xe8e0d0), [0, hy + 0.22, 0], null, 0); }
    if (look.acc === 'cap') { add(g, new T.SphereGeometry(0.205, 12, 6, 0, 6.283, 0, 1.2), toon(0xb23a2e), [0, hy + 0.02, 0], null, 0); add(g, box(0.2, 0.02, 0.14), toon(0x8a2a20), [0, hy + 0.07, 0.2], null, 0); }
    if (look.acc === 'headphones') { add(g, new T.TorusGeometry(0.21, 0.018, 5, 18, Math.PI), toon(0x2a2e34), [0, fy, 0], null, 0); [-1, 1].forEach(sd => add(g, new T.CylinderGeometry(0.06, 0.06, 0.04, 10), toon(0x2a2e34), [sd * 0.2, fy, 0], [0, 0, Math.PI / 2], 0)); }
    if (look.acc === 'goggles') [-1, 1].forEach(sd => add(g, new T.CylinderGeometry(0.045, 0.045, 0.03, 10), glow(0x7fc8ff), [sd * 0.07, fy + 0.1, 0.17], [Math.PI / 2, 0, 0], 0));
    if (look.acc === 'nose_ring') add(g, new T.TorusGeometry(0.015, 0.004, 4, 8), toon(0xf0c040), [0.02, fy - 0.04, 0.19], null, 0);
    if (look.acc === 'bandana') add(g, new T.TorusGeometry(0.195, 0.025, 5, 18), toon(0xc04a3a), [0, fy + 0.1, 0], [Math.PI / 2, 0, 0], 0);
    if (look.acc === 'glasses' || look.acc === 'round_glasses') add(g, box(0.26, 0.05, 0.02), toon(0x16181b), [0, fy + 0.02, 0.185], null, 0);
    if (look.acc === 'headband') add(g, new T.TorusGeometry(0.19, 0.022, 5, 18), toon(0xc9534a), [0, fy + 0.09, 0], [Math.PI / 2, 0, 0], 0);
    if (look.acc === 'scarf') add(g, new T.TorusGeometry(0.13, 0.045, 6, 16), toon(0xc9534a), [0, 0.87 + lift, 0], [Math.PI / 2, 0, 0], 0);
    if (look.acc === 'earring') [-1, 1].forEach(sd => add(g, new T.SphereGeometry(0.02, 5, 4), toon(0xf0c040), [sd * 0.19, fy - 0.04, 0], null, 0)); }
  if (H) [-0.07, 0.07].forEach(x => add(g, new T.SphereGeometry(0.03, 5, 4), glow(hx(H.glow)), [x, 1.05 + lift, 0.17], null, 0));
  if (H && H.t === 1) [-0.09, 0.09].forEach(x => add(g, box(0.05, 0.02, 0.02), glow(hx(H.glow)), [x, 0.97 + lift, 0.17], [0, x * 4, 0], 0));
  if (H && H.t >= 4) add(g, new T.TorusGeometry(H.t >= 5 ? 0.27 : 0.23, 0.014, 4, 22), glow(hx(H.glow)), [0, 1.34 + lift, 0], [Math.PI / 2, 0, 0], 0);
  if (H && H.t >= 3) { const sh = H.head, y = 1.2 + lift, hc = toon(hx(H.color));
    if (sh === 'crest') add(g, new T.ConeGeometry(0.06, 0.25, 4), hc, [0, y + 0.08, 0], null, 1.1);
    if (sh === 'caps') [-0.1, 0.1].forEach(x => add(g, new T.SphereGeometry(0.08, 8, 5, 0, 6.283, 0, 1.6), hc, [x, y, 0], null, 1.1));
    if (sh === 'spikes') [-0.1, 0, 0.1].forEach(x => add(g, new T.ConeGeometry(0.035, 0.16, 4), hc, [x, y + 0.02, 0], [0, 0, -x * 2], 0));
    if (sh === 'frills') [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.08, 0.2, 3), hc, [sd * 0.2, y - 0.15, 0], [0, 0, sd * 1.3], 0));
    if (sh === 'horns') [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.035, 0.22, 5), toon(hx(H.glow)), [sd * 0.1, y + 0.02, 0], [0, 0, -sd * 0.5], 0));
    if (sh === 'antennae') [-1, 1].forEach(sd => { add(g, new T.CylinderGeometry(0.01, 0.01, 0.25, 4), hc, [sd * 0.08, y + 0.05, 0], [0, 0, -sd * 0.3], 0); add(g, new T.SphereGeometry(0.03, 5, 4), glow(hx(H.glow)), [sd * 0.12, y + 0.17, 0], null, 0); });
    if (sh === 'facets') add(g, new T.OctahedronGeometry(0.1), toon(hx(H.glow)), [0, y + 0.02, 0], null, 1.1);
    if (sh === 'tendrils') [-0.08, 0.08].forEach(x => add(g, new T.CylinderGeometry(0.015, 0.008, 0.22, 4), hc, [x, 0.86 + lift, 0.12], null, 0)); }
  if (look.monster) {   // v0.310: someone who turned: spines down the back, a heavy brow, glowing eyes
    const c1 = toon(hx((Tq || A || H || L || I || {}).color || '#5a4a6a')), c2 = hx((H || Tq || A || L || I || {}).glow || '#ff5a3a'); for (let i = 0; i < 5; i++) add(g, new T.ConeGeometry(0.05, 0.2 - Math.abs(i - 2) * 0.03, 5), c1, [0, 0.45 + i * 0.11 + lift, -0.2], [-1.1, 0, 0], 1.08);
    [-1, 1].forEach(sd => { add(g, new T.SphereGeometry(0.12, 8, 6), c1, [sd * 0.25 * bw, 0.84 + lift, 0], null, 1.08); add(g, new T.ConeGeometry(0.04, 0.17, 5), c1, [sd * 0.31 * bw, 0.95 + lift, 0], [0, 0, -sd * 0.6], 0); add(g, new T.SphereGeometry(0.034, 6, 5), glow(c2), [sd * 0.07, 1.05 + lift, 0.18], null, 0); }); add(g, box(0.26, 0.045, 0.06), c1, [0, 1.105 + lift, 0.16], null, 1.05); }
  if (RIG && look.style) dress(g, look, { lift, bw, hx, H, Tq, A, L });
  if (RIG) { rigUp(g, MK, { lift, stilt, bw }); const R = g.userData.rig, mo = {}; for (const z of [H, Tq, A, L, I]) if (z && z.motion && z.t >= 1) for (const k in z.motion) mo[k] = Math.max(mo[k] || 0, z.motion[k] * (z.t / 3));
    R.motion = mo; R.glows = []; g.traverse(o => { if (o.isMesh && o.material && o.material.type === 'MeshBasicMaterial' && !o.userData.zone && !o.material.transparent && o.material.color) R.glows.push(o); });
    R.tent = { legs: !!(L && L.t >= 3 && L.legs === 'tentacles') || XM.l === 'lumari', arms: !!(A && A.t >= 3 && A.arms === 'tentacles') || XM.a === 'lumari' };
    if (mo.spark) { const sp = new T.Mesh(new T.OctahedronGeometry(0.035), glow(hx((A || H || Tq || I || L || {}).glow || '#ffd83a'))); sp.position.set(0, -0.04, 0.05); R.haR.add(sp); R.spark = sp; } }
  if (look.height && look.height !== 1) g.scale.multiplyScalar(Math.max(0.88, Math.min(1.12, look.height)));
  if (look.monster) { const k = Math.max(1, Math.min(1.7, look.monster)); g.scale.set(g.scale.x * k * 1.12, g.scale.y * k, g.scale.z * k * 1.12); }
  return g;
}


/* v0.188: clothes on the jointed figures. Each piece says which body zone it belongs to, so it moves with that part. */
/* v0.302: body parts from other peoples, on a human frame. Thallin: bark, leaves and roots. Cindrak: shell, plates and claws. Lumari: mantle, fins and tentacles. Poignant: grey skin, plating and spines. */
function mixLegs(g, s, c, c2) {
  [-0.09, 0.09].forEach(x => { const sd = x < 0 ? -1 : 1;
    if (s === 'lumari') { for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) add(g, new T.SphereGeometry(0.066 - i * 0.009, 6, 5), toon(i % 2 ? c2 : c), [x * (1 + i * (k ? 0.35 : 0.12)), 0.32 - i * 0.068, (k ? -0.03 : 0.03) * (1 + i * 0.5)], null, 1.08); }
    else if (s === 'cindrak') { add(g, new T.CylinderGeometry(0.1, 0.085, 0.2, 6), toon(c), [x, 0.27, 0], null, 1.08); add(g, new T.CylinderGeometry(0.085, 0.11, 0.2, 6), toon(c), [x, 0.1, 0], null, 1.08); add(g, new T.SphereGeometry(0.07, 7, 5, 0, 6.283, 0, 1.5), toon(c2), [x, 0.19, 0.06], [1.2, 0, 0], 0); [-0.05, 0, 0.05].forEach(z => add(g, new T.ConeGeometry(0.022, 0.07, 4), toon(c2), [x + z, 0.03, 0.11], [1.4, 0, 0], 0)); }
    else { add(g, new T.CylinderGeometry(0.055, 0.05, 0.2, 5), toon(c), [x, 0.27, 0], [0, 0, -sd * 0.08], 1.08); add(g, new T.CylinderGeometry(0.05, 0.06, 0.18, 5), toon(c), [x, 0.1, 0], [0, 0, sd * 0.1], 1.08); [[0.07, 0.02], [-0.03, 0.09], [-0.03, -0.08]].forEach(([rx, rz]) => add(g, new T.ConeGeometry(0.024, 0.16, 4), toon(c), [x + sd * rx, 0.035, rz], [rz * 14, 0, -sd * rx * 16], 0)); add(g, new T.SphereGeometry(0.03, 5, 4), glow(c2), [x, 0.2, 0.05], null, 0); } });
}
function mixTorso(g, s, c, c2, lift, bw) { const y = 0.6 + lift;
  if (s === 'cindrak') { const m = add(g, new T.SphereGeometry(0.29 * bw, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(c), [0, y + 0.06, -0.09], [-0.45, 0, 0], 1.06); m.scale.set(1, 1.15, 0.85); [0.14, 0.02, -0.1].forEach((d, i) => add(g, box((0.34 - i * 0.03) * bw, 0.09, 0.04), toon(i % 2 ? c2 : c), [0, y + d, 0.21], null, 1.04)); }
  else if (s === 'lumari') { [0.1, -0.02, -0.14].forEach((d, i) => add(g, new T.TorusGeometry((0.21 + i * 0.012) * bw, 0.022, 5, 18), toon(c), [0, y + d, 0], [Math.PI / 2, 0, 0], 0)); [[-0.07, 0.1], [0.08, 0.03], [-0.02, -0.07], [0.06, -0.15]].forEach(([x, d]) => add(g, new T.SphereGeometry(0.026, 6, 5), glow(c2), [x, y + d, 0.215], null, 0)); [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.1, 0.3, 3), toon(c2), [sd * 0.1, y + 0.04, -0.24], [-0.4, 0, -sd * 0.4], 1.05)); }
  else if (s === 'thallin') { [-0.14, -0.05, 0.05, 0.14].forEach((x, i) => add(g, box(0.06, 0.42 - (i % 2) * 0.08, 0.03), toon(c), [x, y, 0.2 - Math.abs(x) * 0.25], null, 1.04)); [[-0.16, 0.24], [0.17, 0.2], [0.02, 0.27]].forEach(([x, d], i) => add(g, new T.ConeGeometry(0.055, 0.2, 3), toon(i % 2 ? c2 : 0x6f9a44), [x, y + d - 0.02, -0.12], [-0.7, 0, -x * 4], 1.05)); add(g, new T.SphereGeometry(0.04, 6, 5), glow(c2), [0.05, y + 0.08, 0.215], null, 0); }
  else { [0.12, -0.02].forEach(d => [-1, 1].forEach(sd => add(g, box(0.15 * bw, 0.11, 0.03), toon(c), [sd * 0.085, y + d, 0.205], [0, sd * 0.25, 0], 1.04))); [0.2, 0.08, -0.04].forEach(d => add(g, new T.ConeGeometry(0.028, 0.11, 4), toon(c2), [0, y + d, -0.24], [-1.3, 0, 0], 0)); }
}
function mixArm(g, s, c, c2, sd, ax, lift) {
  if (s === 'lumari') { for (let i = 0; i < 6; i++) add(g, new T.SphereGeometry(0.06 - i * 0.007, 6, 5), toon(i % 2 ? c2 : c), [ax + sd * i * 0.018, 0.79 - i * 0.088 + lift, 0.012 * i * i * 0.35], null, 1.08); return; }
  const w = s === 'cindrak' ? 0.078 : 0.042; add(g, new T.CylinderGeometry(w, w * 0.9, 0.22, 6), toon(c), [ax, 0.71 + lift, 0], null, 1.08); add(g, new T.CylinderGeometry(w * 0.9, w * 0.95, 0.22, 6), toon(c), [ax, 0.5 + lift, 0], null, 1.08);
  if (s === 'cindrak') { add(g, new T.SphereGeometry(0.1, 8, 5, 0, 6.283, 0, 1.5), toon(c2), [ax, 0.79 + lift, 0], [0, 0, -sd * 0.5], 1.05); [-0.035, 0.035].forEach(z => add(g, new T.ConeGeometry(0.036, 0.15, 5), toon(c2), [ax + z * 0.4, 0.33 + lift, z + 0.02], [Math.PI, 0, 0], 1.05)); }
  else { [[0.76, 0.05], [0.6, -0.05], [0.5, 0.05]].forEach(([y, z], i) => add(g, new T.ConeGeometry(0.035, 0.13, 3), toon(i % 2 ? c2 : 0x6f9a44), [ax + sd * 0.05, y + lift, z], [0, 0, -sd * 1.1], 0)); [-0.03, 0, 0.03].forEach(z => add(g, new T.CylinderGeometry(0.009, 0.005, 0.11, 4), toon(c), [ax + z * 0.5, 0.34 + lift, z], null, 0)); }
}
function mixHead(g, hd, s, c, c2, lift) { const y = 1.03 + lift, eye = (x, dy, r, m) => add(g, new T.SphereGeometry(r, 7, 5), m, [x, y + dy, 0.165], null, 0);
  if (s === 'lumari') { hd.scale.set(1, 1.12, 1.08); const m = add(g, new T.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, 1.45), toon(c), [0, y + 0.05, -0.03], [-0.25, 0, 0], 1.05); m.scale.set(1, 1.35, 1.05); [-1, 1].forEach(sd => { add(g, new T.ConeGeometry(0.08, 0.24, 3), toon(c2), [sd * 0.21, y + 0.02, -0.03], [0, 0, sd * 1.35], 1.05); eye(sd * 0.085, 0.01, 0.045, glow(c2)); add(g, new T.CylinderGeometry(0.018, 0.008, 0.16, 5), toon(c), [sd * 0.05, y - 0.19, 0.13], null, 0); }); }
  else if (s === 'cindrak') { hd.scale.set(1.08, 0.94, 1.04); add(g, box(0.34, 0.07, 0.12), toon(c2), [0, y + 0.08, 0.14], [0.25, 0, 0], 1.05); add(g, new T.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, 1.25), toon(c), [0, y + 0.03, -0.02], null, 1.06); [-1, 1].forEach(sd => { add(g, new T.ConeGeometry(0.045, 0.24, 6), toon(c2), [sd * 0.15, y + 0.2, 0], [0, 0, -sd * 0.6], 1.05); eye(sd * 0.07, 0.01, 0.026, glow(0xffb04a)); }); add(g, box(0.16, 0.07, 0.06), toon(c), [0, y - 0.11, 0.15], null, 1.04); }
  else if (s === 'thallin') { hd.scale.set(0.9, 1.16, 0.92); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(g, new T.ConeGeometry(0.055, 0.24, 3), toon(i % 3 ? 0x6f9a44 : c2), [Math.sin(a) * 0.12, y + 0.22, Math.cos(a) * 0.12 - 0.02], [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7], 1.04); } add(g, new T.SphereGeometry(0.05, 7, 5), glow(c2), [0, y + 0.26, -0.01], null, 0); [-1, 0, 1].forEach(k => eye(k * 0.065, k ? 0.02 : 0.075, 0.02, glow(c2))); }
  else { [-0.06, 0.06].forEach(x => add(g, box(0.07, 0.035, 0.05), toon(c), [x, y + 0.07, 0.165], [0, 0, x > 0 ? -0.2 : 0.2], 0)); [0.19, 0.13, 0.04].forEach((d, i) => add(g, new T.ConeGeometry(0.024, 0.1, 4), toon(c2), [0, y + d, -0.08 - i * 0.055], [-0.5 - i * 0.4, 0, 0], 0)); }
}
function dress(g, look, o) {
  const lift = o.lift, bw = o.bw, hx = o.hx, Z = (zone, geo, m, pos, rot, ol) => { const q = add(g, geo, m, pos, rot, ol == null ? 0 : ol); q.userData.zone = zone; return q; };
  const dark = c => { const v = hx(c); return (((v >> 16 & 255) * 0.55) << 16) | (((v >> 8 & 255) * 0.55) << 8) | ((v & 255) * 0.55); }, st = look.style, suit = look.suit, hy = 1.03 + lift, ty = 0.6 + lift;
  const legs = (fn) => [-0.09, 0.09].forEach(fn), arms = (fn) => [-1, 1].forEach(sd => fn(sd, sd * (0.27 + (bw - 1) * 0.2)));
  const boots = c => legs(x => Z('legs', box(0.11, 0.07, 0.18), toon(c), [x, 0.035, 0.03], null, 1.05));
  if (st === 'tactical') { Z('torso', box(0.42 * bw, 0.3, 0.34), toon(0x2e3326), [0, ty + 0.05, 0], null, 1.04); [-0.1, 0.1].forEach(x => Z('torso', box(0.08, 0.08, 0.04), toon(0x3a4030), [x, ty - 0.02, 0.18], null, 0));
    Z('torso', new T.TorusGeometry(0.22 * bw, 0.025, 4, 16), toon(0x1e2018), [0, 0.38 + lift, 0], [Math.PI / 2, 0, 0], 0); legs(x => Z('legs', box(0.09, 0.07, 0.05), toon(0x2e3326), [x, 0.19, 0.07], null, 0)); boots(0x1a1a18);
    Z('head', new T.CylinderGeometry(0.17, 0.19, 0.06, 12), toon(dark(suit)), [0.02, hy + 0.15, 0], [0, 0, -0.15], 0); }
  if (st === 'coveralls') { [-0.08, 0.08].forEach(x => Z('torso', box(0.04, 0.32, 0.02), toon(dark(suit)), [x, ty + 0.08, 0.21], null, 0)); Z('torso', box(0.2, 0.14, 0.03), toon(dark(suit)), [0, ty - 0.08, 0.21], null, 0);
    Z('torso', new T.TorusGeometry(0.22 * bw, 0.022, 4, 16), toon(0x5a4632), [0, 0.39 + lift, 0], [Math.PI / 2, 0, 0], 0); Z('torso', box(0.08, 0.09, 0.05), toon(0x5a4632), [0.17, 0.36 + lift, 0.12], null, 0); boots(0x3a2e22);
    Z('head', new T.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.2), toon(suit && hx(suit)), [0, hy + 0.03, 0], null, 0); Z('head', box(0.2, 0.02, 0.12), toon(hx(suit)), [0, hy + 0.08, 0.18], null, 0); }
  if (st === 'coat') { Z('torso', new T.CylinderGeometry(0.22 * bw, 0.27 * bw, 0.62, 10, 1, true), toon(0xf4f4f0, { side: T.DoubleSide }), [0, ty - 0.08, 0], null, 0); Z('torso', box(0.14, 0.1, 0.03), toon(hx(suit)), [0, ty + 0.18, 0.2], null, 0);
    arms((sd, x) => { Z('arms', new T.CylinderGeometry(0.062, 0.058, 0.22, 6), toon(0xf4f4f0), [x, 0.71 + lift, 0], null, 0); Z('arms', new T.CylinderGeometry(0.058, 0.055, 0.2, 6), toon(0xf4f4f0), [x, 0.51 + lift, 0], null, 0); }); }
  if (st === 'scrubs') { Z('torso', box(0.12, 0.1, 0.02), toon(dark(suit)), [0, ty + 0.16, 0.21], [0, 0, Math.PI / 4], 0); Z('head', new T.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.25), toon(hx(suit)), [0, hy + 0.02, 0], null, 0); }
  if (st === 'apron') { Z('torso', box(0.32 * bw, 0.5, 0.02), toon(0xf4f4f0), [0, ty - 0.08, 0.22], null, 0); Z('head', new T.CylinderGeometry(0.15, 0.13, 0.2, 10), toon(0xf4f4f0), [0, hy + 0.22, 0], null, 0); Z('head', new T.SphereGeometry(0.17, 10, 6), toon(0xf4f4f0), [0, hy + 0.33, 0], null, 0); }
  if (st === 'street') { Z('torso', new T.TorusGeometry(0.12, 0.03, 5, 14), toon(dark(suit)), [0, 0.85 + lift, 0], [Math.PI / 2, 0, 0], 0); boots(0x2a2622); }
  if (st === 'pjs') { [0.45, 0.6, 0.75].forEach(y => Z('torso', new T.TorusGeometry(0.215 * bw, 0.012, 4, 16), toon(0xf4f4f0), [0, y + lift, 0], [Math.PI / 2, 0, 0], 0)); legs(x => Z('legs', new T.CylinderGeometry(0.07, 0.07, 0.02, 6), toon(0xf4f4f0), [x, 0.12, 0], null, 0)); }
  if (st === 'spacesuit') { Z('torso', new T.CylinderGeometry(0.26 * bw, 0.27 * bw, 0.52, 10), toon(0xe8e8e4), [0, ty, 0], null, 1.03); Z('torso', box(0.16, 0.1, 0.03), toon(hx(suit)), [0, ty + 0.06, 0.26], null, 0); Z('torso', box(0.3, 0.38, 0.16), toon(0xd0d0cc), [0, ty + 0.04, -0.25], null, 1.04);
    Z('head', new T.SphereGeometry(0.27, 14, 10), new T.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.32, depthWrite: false }), [0, hy, 0], null, 0); Z('torso', new T.TorusGeometry(0.2, 0.04, 6, 16), toon(0xb0b0ac), [0, 0.86 + lift, 0], [Math.PI / 2, 0, 0], 0); boots(0xd0d0cc);
    arms((sd, x) => Z('arms', new T.SphereGeometry(0.07, 6, 5), toon(0xd0d0cc), [x, 0.38 + lift, 0], null, 0)); }
  if (st === 'kids') { Z('torso', new T.CircleGeometry(0.05, 5), toon(0xfff0a0), [0.08, ty + 0.08, 0.215], null, 0); boots(0x3a6ab2); }
  if (st === 'formal') { Z('torso', box(0.05, 0.26, 0.02), toon(0xa02030), [0, ty + 0.05, 0.215], null, 0); Z('torso', box(0.12, 0.05, 0.022), toon(0xf4f4f0), [0, ty + 0.2, 0.21], null, 0); }
  if (st === 'blur') { const cs = [0xd8b090, 0xc09070, 0xe8c8a8, 0xb08060]; let k = 0;   // a pixel square for decency (the figures have nothing to hide; it's a joke)
    for (const zz of [0.245, -0.245]) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) Z('torso', box(0.095, 0.095, 0.03), new T.MeshBasicMaterial({ color: cs[k++ % cs.length] }), [-0.095 + c * 0.095, 0.38 + lift + r * 0.095, zz * bw], null, 0); }   // v0.290: sits clear of the widest part of the body, so nothing pokes through
}
/* v0.186: joints for the figures: the same parts, hung on hips, knees, shoulders, elbows, hands and a neck so they can walk, sit, reach and hold things */
function rigUp(g, MK, o) {
  const lift = o.lift, hipY = 0.36 + lift, kneeY = 0.18 * o.stilt, sx = 0.27 + (o.bw - 1) * 0.2, shY = 0.82 + lift, elY = 0.6 + lift, haY = 0.37 + lift, nkY = 0.86 + lift;
  const kids = g.children.slice(), at = (k, i) => { let z = 'legs'; for (const [n, s] of MK) if (i >= s) z = n; return z; };
  const G = (parent, x, y, z) => { const q = new T.Group(); q.position.set(x, y, z); parent.add(q); return q; };
  const torso = G(g, 0, hipY, 0), head = G(torso, 0, nkY - hipY, 0), hipL = G(g, -0.09, hipY, 0), hipR = G(g, 0.09, hipY, 0), knL = G(hipL, 0, kneeY - hipY, 0), knR = G(hipR, 0, kneeY - hipY, 0);
  const shL = G(torso, -sx, shY - hipY, 0), shR = G(torso, sx, shY - hipY, 0), elL = G(shL, 0, elY - shY, 0), elR = G(shR, 0, elY - shY, 0), haL = G(elL, 0, haY - elY, 0.02), haR = G(elR, 0, haY - elY, 0.02);
  const abs = new Map([[g, [0, 0, 0]], [torso, [0, hipY, 0]], [head, [0, nkY, 0]], [hipL, [-0.09, hipY, 0]], [hipR, [0.09, hipY, 0]], [knL, [-0.09, kneeY, 0]], [knR, [0.09, kneeY, 0]], [shL, [-sx, shY, 0]], [shR, [sx, shY, 0]], [elL, [-sx, elY, 0]], [elR, [sx, elY, 0]]]);
  kids.forEach((m, i) => { if (!m.isMesh) return; const z = m.userData.zone || at(0, i), P = m.position; let to = g;
    if (z === 'legs') { if (Math.abs(P.x) < 0.04 && P.y > 0.15) to = torso; else if (Math.abs(P.x) < 0.04) to = g; else { const L = P.x < 0; to = P.y >= kneeY ? (L ? hipL : hipR) : (L ? knL : knR); } }
    else if (z === 'torso') to = torso;
    else if (z === 'arms') { const L = P.x < 0; to = P.y >= elY - 0.01 ? (L ? shL : shR) : (L ? elL : elR); }
    else if (z === 'head') to = P.y < nkY + 0.02 && !(P.z > 0.08 && P.y > 0.8 + lift) ? torso : head;
    const A = abs.get(to); m.position.set(P.x - A[0], P.y - A[1], P.z - A[2]); to.add(m); });
  g.userData.rig = { torso, head, hipL, hipR, knL, knR, shL, shR, elL, elR, haL, haR, hipY }; return g; }
const covered = () => !!document.querySelector('.benchback');   // v0.316: a full-screen builder is in front of the ship: don't draw what nobody can see
const V3DX = { look: 'new' };
/* Poses. t is time in seconds; gait carries how this person moves (stride, lean, limp, swing, speed); act is what they're doing: { pose, anim }. */
function pose(f, mode, t, gait, act) {
  const R = f && f.userData && f.userData.rig; if (!R) return; const G = gait || {}, st = G.stride == null ? 0.55 : G.stride, sw = G.swing == null ? 0.6 : G.swing, lean = G.lean || 0, A = act || {};
  const Z = (o, x, y, z) => o.rotation.set(x || 0, y || 0, z || 0); Z(R.torso, lean); Z(R.head, G.headDown || 0); for (const k of ['hipL', 'hipR', 'knL', 'knR', 'shL', 'shR', 'elL', 'elR']) Z(R[k]);
  const drop = d => { R.torso.position.y = R.hipY - d; R.hipL.position.y = R.hipY - d; R.hipR.position.y = R.hipY - d; }; drop(0); if (R.seat) R.seat.visible = false;
  if (mode === 'walk' || mode === 'run') { const run = mode === 'run', ph = t * (run ? 13 : 8.5) * (G.speed || 1), s = Math.sin(ph), sR = G.limp ? 0.45 : 1, S2 = run ? st * 1.4 : st;
    Z(R.hipL, -s * S2); Z(R.hipR, s * S2 * sR); Z(R.knL, Math.max(0, Math.cos(ph)) * S2 * 1.3); Z(R.knR, Math.max(0, -Math.cos(ph)) * S2 * 1.3 * sR);
    if (R.held && R.held.two) { Z(R.shL, -0.9); Z(R.shR, -0.9); Z(R.elL, -0.5); Z(R.elR, -0.5); } else { Z(R.shL, s * sw * (run ? 1.3 : 1), 0, -0.08); Z(R.shR, -s * sw * (run ? 1.3 : 1), 0, 0.08); Z(R.elL, -0.25 - (run ? 0.9 : 0)); Z(R.elR, -0.25 - (run ? 0.9 : 0)); }
    R.torso.rotation.x = lean + (run ? 0.18 : 0.04); if (G.limp) R.torso.rotation.z = Math.max(0, -s) * 0.1; return; }
  if (mode === 'lie') { Z(R.shL, 0, 0, -0.15); Z(R.shR, 0, 0, 0.15); return; }
  const P = A.pose || 'stand', b = Math.sin(t * 1.6 + (G.seed || 0));
  if (P === 'sit') { drop(0.16); Z(R.hipL, -1.5); Z(R.hipR, -1.5); Z(R.knL, 1.5); Z(R.knR, 1.5); seat(R).visible = true; }
  else if (P === 'kneel') { drop(0.19); Z(R.hipL, -1.45); Z(R.knL, 1.45); Z(R.hipR, 0.15); Z(R.knR, 1.6); R.torso.rotation.x = lean + 0.2; }
  else if (P === 'bend') { R.torso.rotation.x = lean + 0.75; Z(R.hipL, -0.1); Z(R.hipR, -0.1); Z(R.shL, -0.5); Z(R.shR, -0.5); }
  else if (P === 'reach') { Z(R.shL, -2.6, 0, -0.2); Z(R.shR, -2.6, 0, 0.2); Z(R.elL, -0.2); Z(R.elR, -0.2); }
  else { R.torso.rotation.x = lean + b * 0.015; Z(R.shL, b * 0.03, 0, -0.06); Z(R.shR, -b * 0.03, 0, 0.06); Z(R.elL, -0.12); Z(R.elR, -0.12);
    const shift = Math.sin(t * 0.37 + (G.seed || 0)) > 0.85 ? 0.08 : 0; R.torso.rotation.z = shift * 0.5; Z(R.knL, shift * 1.5); }
  if (P === 'phone') { Z(R.shR, -2.2, 0, 0.5); Z(R.elR, -2.0); }
  // hands: two-handed things are held in front; tools move with the job
  const an = A.anim || (R.held ? 'still' : ''), k = t * 4 + (G.seed || 0);
  if (R.held && R.held.two && an !== 'dance') { Z(R.shL, -0.95, 0, 0.15); Z(R.shR, -0.95, 0, -0.15); Z(R.elL, -0.55); Z(R.elR, -0.55); }
  if (an === 'hammer') { Z(R.shR, -1.3 - Math.max(0, Math.sin(k * 1.5)) * 0.9, 0, 0.1); Z(R.elR, -0.7); }
  else if (an === 'wipe') { Z(R.shL, -0.9, 0, 0.2); Z(R.shR, -0.7, 0, -0.1); R.torso.rotation.y = Math.sin(k * 0.8) * 0.35; }
  else if (an === 'type') { Z(R.shL, -1.0, 0, 0.1); Z(R.shR, -1.0, 0, -0.1); Z(R.elL, -0.9 - Math.max(0, Math.sin(k * 3)) * 0.12); Z(R.elR, -0.9 - Math.max(0, Math.sin(k * 3 + 1.7)) * 0.12); R.head.rotation.x = 0.2; }
  else if (an === 'stir') { Z(R.shR, -0.9 + Math.sin(k) * 0.12, Math.cos(k) * 0.2, 0); Z(R.elR, -0.9); Z(R.shL, -0.7); Z(R.elL, -0.6); R.head.rotation.x = 0.3; }
  else if (an === 'read') { Z(R.shL, -0.9, 0, 0.2); Z(R.shR, -0.9, 0, -0.2); Z(R.elL, -0.9); Z(R.elR, -0.9); R.head.rotation.x = 0.35 + Math.sin(k * 0.2) * 0.05; }
  else if (an === 'drink') { const up = Math.sin(k * 0.4) > 0.7; Z(R.shR, up ? -1.4 : -0.5, 0, 0.1); Z(R.elR, up ? -1.9 : -0.9); R.head.rotation.x = up ? -0.25 : 0; }
  else if (an === 'curl') { Z(R.elR, -0.3 - Math.max(0, Math.sin(k)) * 1.9); Z(R.elL, -0.3 - Math.max(0, Math.sin(k + Math.PI)) * 1.9); }
  else if (an === 'strum') { Z(R.shR, -0.6, 0, -0.3); Z(R.elR, -1.0 + Math.sin(k * 3) * 0.2); Z(R.shL, -1.1, 0, 0.5); Z(R.elL, -0.8); }
  else if (an === 'water') { Z(R.shR, -1.1, 0, 0.1); Z(R.elR, -0.3); if (R.held) R.held.rotation.x = 0.5 + Math.sin(k * 0.5) * 0.15; }
  else if (an === 'dance') { const s = Math.sin(k * 1.5); Z(R.shL, -2.4 + s * 0.5, 0, -0.3); Z(R.shR, -2.4 - s * 0.5, 0, 0.3); R.torso.rotation.z = s * 0.15; drop(Math.abs(s) * 0.05); }
  else if (an === 'talk') { Z(R.shR, -0.7 + Math.sin(k * 1.3) * 0.35, 0, -0.2); Z(R.elR, -1.1 + Math.sin(k * 2.1) * 0.3); Z(R.shL, -0.3 + Math.max(0, Math.sin(k * 0.9 + 2)) * 0.5); Z(R.elL, -0.6); R.head.rotation.x = Math.sin(k * 1.7) * 0.08; R.head.rotation.z = Math.sin(k * 0.6) * 0.08; }
  else if (an === 'argue') { const s = Math.sin(k * 2.2); Z(R.shL, -1.6 - s * 0.6, 0, -0.3); Z(R.shR, -1.6 + s * 0.6, 0, 0.3); Z(R.elL, -0.5); Z(R.elR, -0.5); R.torso.rotation.x = (G.lean || 0) + 0.18; R.head.rotation.x = -0.1; }
  else if (an === 'fight') { const j = Math.max(0, Math.sin(k * 3)); Z(R.shR, -1.5, 0, 0.1); Z(R.elR, -1.6 + j * 1.5); Z(R.shL, -1.3, 0, -0.1); Z(R.elL, -1.9); R.torso.rotation.x = (G.lean || 0) + 0.2; R.torso.rotation.y = Math.sin(k * 3) * 0.25; Z(R.hipL, -0.3); Z(R.knL, 0.3); }
  else if (an === 'give') { const s = Math.min(1, k % 6 / 1.2); Z(R.shR, -1.1 - s * 0.3, 0, 0.05); Z(R.elR, -0.4 + s * 0.3); R.torso.rotation.x = (G.lean || 0) + 0.1; R.head.rotation.x = 0.1; }   // v0.208: holding something out
  else if (an === 'take') { Z(R.shR, -1.0, 0, 0.05); Z(R.elR, -0.6); Z(R.shL, -0.9, 0, -0.05); Z(R.elL, -0.6); R.head.rotation.x = 0.15; }
  else if (an === 'shove') { const j = Math.max(0, Math.sin(k * 2)); Z(R.shL, -1.4 - j * 0.2, 0, -0.1); Z(R.shR, -1.4 - j * 0.2, 0, 0.1); Z(R.elL, -0.2 - (1 - j) * 0.8); Z(R.elR, -0.2 - (1 - j) * 0.8); R.torso.rotation.x = (G.lean || 0) + 0.15 + j * 0.15; }
  else if (an === 'cower') { Z(R.shL, -2.3, 0, -0.5); Z(R.shR, -2.3, 0, 0.5); Z(R.elL, -2.0); Z(R.elR, -2.0); R.head.rotation.x = 0.45; R.torso.rotation.x = (G.lean || 0) + 0.25; drop(0.05); }
  else if (an === 'snicker') { const s = Math.abs(Math.sin(k * 5)); Z(R.shR, -1.9, 0, 0.35); Z(R.elR, -2.2); R.torso.rotation.x = (G.lean || 0) + 0.12 + s * 0.06; R.head.rotation.x = 0.1 + s * 0.08; Z(R.shL, -0.3 - s * 0.1); }   // v0.209: laughing behind a hand
  else if (an === 'vape') { const ph = (k / 4) % 4, up = ph > 2.6 && ph < 3.4; Z(R.shR, up ? -1.5 : -0.5, 0, up ? 0.35 : 0.1); Z(R.elR, up ? -2.1 : -0.9); R.head.rotation.x = up ? -0.08 : 0.05; }   // v0.210: hand to mouth now and then
  else if (an === 'cards') { const s = Math.sin(k * 0.5); Z(R.shL, -0.8, 0, -0.15); Z(R.elL, -1.2); Z(R.shR, -0.9 + (s > 0.85 ? -0.3 : 0), 0, 0.2); Z(R.elR, -0.9); R.head.rotation.x = 0.3; }
  else if (an === 'stim') { const ph = (k / 3) % 3, up = ph > 2 && ph < 2.6; Z(R.shR, up ? -1.7 : -0.6, 0, up ? 0.6 : 0.1); Z(R.elR, up ? -2.2 : -0.8); R.head.rotation.z = up ? -0.25 : 0; }
  else if (an === 'jitter') { const j = Math.sin(t * 40) * 0.04; Z(R.shL, -0.4 + j, 0, -0.2); Z(R.shR, -0.4 - j, 0, 0.2); Z(R.elL, -1.6); Z(R.elR, -1.6); R.torso.rotation.z = j; R.head.rotation.x = 0.2; }   // v0.210: withdrawal shakes
  else if (an === 'wave') { const s = Math.sin(k * 2.4); Z(R.shR, -2.6, 0, 0.5 + s * 0.35); Z(R.elR, -0.5); }   // v0.212: emotes
  else if (an === 'point') { Z(R.shR, -1.55, 0, 0.05); Z(R.elR, -0.05); R.head.rotation.x = -0.05; }
  else if (an === 'laugh') { const s = Math.abs(Math.sin(k * 3)); R.torso.rotation.x = (G.lean || 0) - 0.12 + s * 0.12; R.head.rotation.x = -0.3 + s * 0.15; Z(R.shL, -0.6, 0, -0.3); Z(R.shR, -0.6, 0, 0.3); Z(R.elL, -1.4); Z(R.elR, -1.4); }
  else if (an === 'shrug') { const s = Math.min(1, (k % 5) / 1.2); Z(R.shL, -0.4, 0, -0.6 * s); Z(R.shR, -0.4, 0, 0.6 * s); Z(R.elL, -1.3 * s); Z(R.elR, -1.3 * s); R.head.rotation.z = 0.12 * s; }
  else if (an === 'facepalm') { Z(R.shR, -1.9, 0, 0.55); Z(R.elR, -2.3); R.head.rotation.x = 0.35; R.torso.rotation.x = (G.lean || 0) + 0.12; }
  else if (an === 'toast') { const up = Math.sin(k * 0.8) > 0; Z(R.shR, up ? -2.7 : -1.5, 0, 0.25); Z(R.elR, up ? -0.3 : -1.0); }
  else if (an === 'clap') { const s = Math.abs(Math.sin(k * 5)); Z(R.shL, -1.2, 0, -0.35 + s * 0.25); Z(R.shR, -1.2, 0, 0.35 - s * 0.25); Z(R.elL, -0.9); Z(R.elR, -0.9); }
  else if (an === 'chairdance') { const s = Math.sin(k * 1.6); R.torso.rotation.z = s * 0.18; Z(R.shL, -1.8 + s * 0.6, 0, -0.4); Z(R.shR, -1.8 - s * 0.6, 0, 0.4); Z(R.elL, -0.8); Z(R.elR, -0.8); R.head.rotation.z = -s * 0.1; }
  else if (an === 'cheer') { const s = Math.abs(Math.sin(k * 1.6)); drop(-s * 0.22); Z(R.shL, -2.8 + s * 0.4, 0, -0.35); Z(R.shR, -2.8 + s * 0.4, 0, 0.35); Z(R.elL, -0.3); Z(R.elR, -0.3); Z(R.knL, s * 0.6); Z(R.knR, s * 0.6); }
  else if (an === 'scratch') { Z(R.shR, -2.4, 0, 0.6); Z(R.elR, -1.6 + Math.sin(k * 6) * 0.15); R.head.rotation.z = 0.15; }
  else if (an === 'cough') { const k = Math.abs(Math.sin(t * 9)); Z(R.shR, -1.7, 0, 0.45); Z(R.elR, -2.2); R.head.rotation.x = 0.15 + k * 0.25; R.torso && (R.torso.rotation.x = k * 0.12); }   // v0.200: a sick cough
  else if (an === 'yawn') { Z(R.shR, -1.9, 0, 0.5); Z(R.elR, -2.1); R.head.rotation.x = -0.35; Z(R.shL, -2.6, 0, -0.3); }
  else if (an === 'wrist') { Z(R.shL, -1.0, 0, 0.4); Z(R.elL, -1.5); R.head.rotation.x = 0.35; }
  else if (an === 'stretch') { const s = Math.sin(k * 0.3); Z(R.shL, -2.9, 0, -0.2 - s * 0.3); Z(R.shR, -2.9, 0, 0.2 + s * 0.3); R.torso.rotation.z = s * 0.2; }
}
/* v0.189: mutations move: glowing parts throb, sparks flicker at the hands, tentacles sway, parasitic bodies twitch now and then */
function mutAnim(f, t, seed) {
  const R = f && f.userData && f.userData.rig; if (!R || !R.motion) return; const M = R.motion, sd = seed || 0;
  if (M.pulse && R.glows.length) { const k = 1 + Math.sin(t * 3 + sd) * M.pulse * 0.6; for (const o of R.glows) o.scale.setScalar(k); }
  if (R.spark) R.spark.visible = Math.sin(t * 23 + sd * 7) * Math.sin(t * 5.3 + sd) > 1 - M.spark * 0.35;
  if (M.sway) { const w = Math.sin(t * 2 + sd) * M.sway; if (R.tent.legs) { R.hipL.rotation.z += w * 0.5; R.hipR.rotation.z -= w * 0.5; } if (R.tent.arms) { R.shL.rotation.z += w; R.shR.rotation.z -= w; } }
  if (M.twitch && Math.sin(t * 0.9 + sd * 3) > 0.985) { R.head.rotation.z += 0.35 * M.twitch; R.shR.rotation.x -= 0.4 * M.twitch; }
}
function seat(R) { if (!R.seat) { const g = new T.Group(); add(g, box(0.36, 0.2, 0.32), toon(0x5a5048), [0, 0.1, -0.06], null, 1.06); R.torso.parent.add(g); R.seat = g; } return R.seat; }
/* Things people hold. Small, made of the same toy blocks. two = held in both hands in front. */
const PROPS = {
  snack: g => { add(g, new T.SphereGeometry(0.05, 8, 6), toon(0xd8a050), [0, 0.03, 0.03], null, 0); },   // v0.212
  bottle: g => { add(g, new T.CylinderGeometry(0.025, 0.03, 0.16, 8), toon(0x3a6a3a), [0, 0.06, 0.02], null, 0); },
  vape: g => { add(g, new T.CylinderGeometry(0.012, 0.012, 0.11, 6), toon(0x3a3f4a), [0, 0.03, 0.02], null, 0); add(g, new T.CylinderGeometry(0.013, 0.013, 0.02, 6), glow(0x7fd3ff), [0, 0.09, 0.02], null, 0); },   // v0.210
  cards: g => { for (let i = 0; i < 4; i++) { const c = add(g, box(0.05, 0.075, 0.003), toon(i % 2 ? 0xf0ece0 : 0xe8e0d0), [-0.03 + i * 0.02, 0.03, 0.02], null, 0); if (c) c.rotation.z = -0.4 + i * 0.25; } },
  injector: g => { add(g, new T.CylinderGeometry(0.015, 0.015, 0.1, 6), toon(0xd8dde4), [0, 0.03, 0.02], null, 0); add(g, new T.CylinderGeometry(0.008, 0.008, 0.03, 6), glow(0x9aff7a), [0, 0.09, 0.02], null, 0); },
  gift: g => { add(g, box(0.12, 0.1, 0.12), toon(0xc84a5a), [0, 0.02, 0.03], null, 0); add(g, box(0.13, 0.02, 0.03), toon(0xf2d27a), [0, 0.075, 0.03], null, 0); add(g, box(0.03, 0.105, 0.125), toon(0xf2d27a), [0, 0.02, 0.03], null, 0); },   // v0.208: a wrapped present
  chit: g => { add(g, box(0.08, 0.05, 0.006), glow(0xf2d27a), [0, 0.02, 0.02], null, 0); },   // v0.208: a credit chit
  parcel: g => { add(g, box(0.14, 0.06, 0.1), toon(0x8a7a5a), [0, 0.01, 0.03], null, 0); },   // v0.208: something borrowed
  clipboard: g => { add(g, box(0.15, 0.2, 0.02), toon(0x8a6a3a), [0, 0, 0], null, 0); add(g, box(0.12, 0.15, 0.022), toon(0xf0ece0), [0, -0.01, 0.002], null, 0); },
  tablet: g => { add(g, box(0.18, 0.13, 0.02), toon(0x22262e), [0, 0, 0], null, 0); add(g, box(0.15, 0.1, 0.022), glow(0x7fc8ff), [0, 0, 0.002], null, 0); },
  phone: g => { add(g, box(0.05, 0.09, 0.015), toon(0x22262e), [0, 0.02, 0], null, 0); },
  book: g => { add(g, box(0.18, 0.04, 0.13), toon(0xa23a2e), [0, 0, 0], null, 0); },
  mug: g => { add(g, new T.CylinderGeometry(0.04, 0.035, 0.08, 8), toon(0xe8e0d0), [0, 0.03, 0.03], null, 0); },
  tray: g => { add(g, box(0.32, 0.02, 0.2), toon(0x9aa0a8), [0, 0, 0], null, 0); add(g, new T.CylinderGeometry(0.05, 0.05, 0.02, 8), toon(0xe8e0d0), [-0.06, 0.02, 0], null, 0); add(g, new T.CylinderGeometry(0.03, 0.03, 0.06, 6), toon(0xc04030), [0.08, 0.04, 0], null, 0); },
  crate: g => { add(g, box(0.3, 0.22, 0.22), toon(0xa8823a), [0, 0, 0], null, 1.04); },
  pan: g => { add(g, new T.CylinderGeometry(0.09, 0.08, 0.03, 10), toon(0x30343a), [0, 0, 0.1], null, 0); add(g, box(0.02, 0.02, 0.14), toon(0x30343a), [0, 0, -0.02], null, 0); },
  wrench: g => { add(g, box(0.025, 0.2, 0.015), toon(0x9aa0a8), [0, -0.04, 0.03], null, 0); add(g, new T.TorusGeometry(0.03, 0.012, 4, 8, 4.5), toon(0x9aa0a8), [0, -0.15, 0.03], null, 0); },
  hammer: g => { add(g, box(0.025, 0.22, 0.025), toon(0x8a6a3a), [0, -0.05, 0.03], null, 0); add(g, box(0.1, 0.04, 0.04), toon(0x60646a), [0, -0.16, 0.03], null, 0); },
  mop: g => { add(g, new T.CylinderGeometry(0.012, 0.012, 0.9, 5), toon(0x8a6a3a), [0, -0.1, 0.12], [-0.35, 0, 0], 0); add(g, box(0.18, 0.05, 0.08), toon(0xd8d0b0), [0, -0.53, 0.27], null, 0); },
  medkit: g => { add(g, box(0.16, 0.12, 0.07), toon(0xf0f0f0), [0, -0.06, 0.03], null, 0); add(g, box(0.06, 0.02, 0.072), toon(0xd03030), [0, -0.06, 0.03], null, 0); add(g, box(0.02, 0.06, 0.072), toon(0xd03030), [0, -0.06, 0.03], null, 0); },
  rifle: g => { add(g, box(0.05, 0.06, 0.5), toon(0x2a2e34), [0, 0, 0], [0.3, 0.4, 0], 0); },
  can: g => { add(g, new T.CylinderGeometry(0.06, 0.07, 0.1, 8), toon(0x5a8a3a), [0, -0.05, 0.05], null, 0); add(g, new T.CylinderGeometry(0.008, 0.012, 0.12, 4), toon(0x5a8a3a), [0, -0.03, 0.14], [1.1, 0, 0], 0); },
  beaker: g => { add(g, new T.CylinderGeometry(0.035, 0.035, 0.09, 8), new T.MeshBasicMaterial({ color: 0x7fe8c0, transparent: true, opacity: 0.8 }), [0, 0, 0.03], null, 0); },
  guitar: g => { add(g, new T.SphereGeometry(0.1, 8, 6), toon(0xa86a2a), [0, 0, 0], null, 0); add(g, box(0.04, 0.03, 0.32), toon(0x5a3a1a), [0.05, 0.08, 0.18], [0.5, 0.6, 0], 0); },
  dumbbell: g => { add(g, box(0.02, 0.02, 0.14), toon(0x60646a), [0, -0.02, 0.03], null, 0); [-1, 1].forEach(sd => add(g, new T.SphereGeometry(0.035, 6, 5), toon(0x30343a), [0, -0.02, 0.03 + sd * 0.07], null, 0)); },
  rod: g => { add(g, new T.CylinderGeometry(0.008, 0.012, 1.0, 4), toon(0x8a6a3a), [0, 0.3, 0.25], [0.9, 0, 0], 0); },
  brush: g => { add(g, box(0.015, 0.14, 0.015), toon(0x8a6a3a), [0, -0.03, 0.04], null, 0); add(g, box(0.025, 0.03, 0.025), toon(0xd03050), [0, -0.1, 0.04], null, 0); },
};
const TWO = new Set(['book', 'tray', 'crate', 'rifle', 'guitar', 'tablet']);
function hold(f, id) {   // put a thing in someone's hands (or take it away with '')
  const R = f && f.userData && f.userData.rig; if (!R) return; if ((R.held && R.held.userData.id) === (id || '')) return;
  if (R.held) { R.held.parent.remove(R.held); R.held = null; } if (!id || !PROPS[id]) return;
  const g = new T.Group(); g.userData.id = id; PROPS[id](g); g.two = TWO.has(id);
  if (g.two) { g.position.set(0, 0.26, 0.24); R.torso.add(g); } else { g.position.set(0, -0.02, 0.04); R.haR.add(g); } R.held = g; }
/* v0.195: a turntable for the character editor: one figure, slowly turning (still with reduced motion) */
function figureView(container, opts) {
  if (!ok) return null; opts = opts || {}; const { r, cv, size } = renderer(container, 1.05, 340); cv.style.borderRadius = '10px';
  const scene = new T.Scene(); scene.background = new T.Color(0x0b1120); lights(scene);
  const fl = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 0.04, 28), toon(0x2a2e36)); fl.position.y = -0.02; scene.add(fl);
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 50); let fig = null, alive = true, t = 0, last = performance.now(), act = null, raf = 0;
  const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function set(look, muts, ML, a) { if (fig) scene.remove(fig); fig = person(look || {}, muts || {}, ML); fig.userData.big = (look && look.monster) || 1; fig.rotation.y = 0.5; scene.add(fig); act = a || null; if (act && act.prop) hold(fig, act.prop); }
  let gone = 0; const kill = () => { alive = false; cancelAnimationFrame(raf); try { r.dispose(); r.forceContextLoss(); } catch (e) {} cv.remove(); };
  (function loop(now) { if (!alive) return; raf = requestAnimationFrame(loop); if (!cv.isConnected) { if (!gone) gone = now; else if (now - gone > 2000) kill(); last = now; return; } gone = 0; if (document.hidden) { last = now; return; } const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
    const [w, h] = size(); cam.aspect = w / h; { const k = fig && fig.userData.big || 1; cam.position.set(0, 1.05 * k, 3.3 * k); cam.lookAt(0, 0.62 * k, 0); } cam.updateProjectionMatrix();
    if (fig) { if (!calm()) { fig.rotation.y += dt * 0.6; pose(fig, 'stand', t, {}, act || {}); mutAnim(fig, t, 0); } else pose(fig, 'stand', 0, {}, { pose: (act || {}).pose }); }
    r.render(scene, cam); })(last);
  return { canvas: cv, set, turn(d) { if (fig) fig.rotation.y += d; }, dispose: kill };
}
/* ---------- creatures in 3D, from the same body plan as the Codex pictures ---------- */
function creature(look, hues, size) {
  look = look || {}; const g = new T.Group(), hx = c => parseInt(String(c || '#888888').slice(1), 16);
  const c1 = toon(hx(hues && hues[0])), c2 = toon(hx(hues && hues[1])), sc = 0.35 + (size || 2) * 0.12, ex = look.extras || [];
  const dims = { round: [0.5, 0.4, 0.45], long: [0.75, 0.32, 0.36], flat: [0.6, 0.2, 0.5], tall: [0.35, 0.6, 0.35], blob: [0.5, 0.42, 0.5], serpent: [0.9, 0.18, 0.2] }[look.body] || [0.5, 0.4, 0.45];
  const [bx, by, bz] = dims, legH = look.limbs === 'legs' ? 0.28 : look.limbs === 'wings' || look.limbs === 'fins' ? 0.4 : 0.05, cy = legH + by / 2;
  const body = add(g, new T.SphereGeometry(0.5, 12, 9), c1, [0, cy, 0], null, 1.08); body.scale.set(bx * 2, by * 2, bz * 2);
  if (look.limbs === 'legs' && look.n) { const per = Math.ceil(look.n / 2); for (let i = 0; i < look.n; i++) { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = per > 1 ? -bx * 0.7 + k * (bx * 1.4 / (per - 1)) : 0; add(g, new T.CylinderGeometry(0.04, 0.035, legH + 0.05, 5), c1, [x, legH / 2, side * bz * 0.6], null, 1.15); } }
  if (look.limbs === 'tentacles') for (let i = 0; i < Math.max(3, look.n); i++) { const a = i / Math.max(3, look.n) * Math.PI * 2; for (let j = 0; j < 3; j++) add(g, new T.SphereGeometry(0.05 - j * 0.01, 5, 4), c1, [Math.cos(a) * (bx * 0.6 + j * 0.06), Math.max(0.03, cy - by / 2 - j * 0.08), Math.sin(a) * (bz * 0.6 + j * 0.06)], null, 0); }
  if (look.limbs === 'fins') { add(g, new T.ConeGeometry(0.16, 0.3, 3), c2, [-bx - 0.1, cy, 0], [0, 0, Math.PI / 2], 1.1); [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.08, 0.22, 3), c2, [0, cy - 0.05, sd * (bz + 0.05)], [sd * 1.3, 0, 0], 0)); }
  if (look.limbs === 'wings') [-1, 1].forEach(sd => { const w = add(g, box(0.5, 0.03, 0.5), c2, [-0.05, cy + by * 0.4, sd * (bz + 0.22)], [sd * 0.4, 0, 0], 1.1); });
  if (ex.includes('shell')) { const sh = add(g, new T.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), c2, [0, cy + by * 0.1, 0], null, 1.06); sh.scale.set(bx * 2.1, by * 2, bz * 2.1); }
  if (ex.includes('spikes')) for (let i = 0; i < 4; i++) add(g, new T.ConeGeometry(0.04, 0.16, 4), c2, [-bx * 0.5 + i * bx * 0.33, cy + by, 0], null, 0);
  if (ex.includes('sail')) add(g, new T.ConeGeometry(0.25, 0.35, 3), c2, [0, cy + by + 0.12, 0], [Math.PI / 2, 0, 0], 1.1).scale.set(1, 0.15, 1);
  if (ex.includes('crystals')) [-0.12, 0, 0.12].forEach((x, i) => add(g, new T.OctahedronGeometry(0.07 + i * 0.02), c2, [x, cy + by + 0.05, 0], null, 1.1));
  if (ex.includes('glow')) [[-0.1, 0.1], [0.12, -0.05]].forEach(([x, z]) => add(g, new T.SphereGeometry(0.04, 5, 4), glow(hx(hues && hues[1])), [x, cy + by * 0.7, z + bz * 0.6], null, 0));
  // head
  const hasHead = !['blob', 'flat', 'serpent'].includes(look.body), hp = [bx + (hasHead ? 0.12 : 0), cy + (hasHead ? by * 0.35 : 0), 0];
  if (hasHead) add(g, new T.SphereGeometry(Math.max(0.12, by * 0.45), 10, 8), c1, hp, null, 1.1);
  for (let i = 0; i < Math.min(look.eyes || 0, 6); i++) add(g, new T.SphereGeometry(0.025, 5, 4), ex.includes('glow') ? glow(hx(hues && hues[1])) : toon(0x06070a), [hp[0] + 0.1, hp[1] + 0.04 + Math.floor(i / 2) * 0.05, (i % 2 ? 1 : -1) * 0.06], null, 0);
  if (ex.includes('horns')) [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.03, 0.18, 5), c2, [hp[0], hp[1] + 0.15, sd * 0.07], [0, 0, -0.4], 0));
  if (ex.includes('antennae')) [-1, 1].forEach(sd => add(g, new T.CylinderGeometry(0.01, 0.01, 0.22, 4), c2, [hp[0] + 0.03, hp[1] + 0.16, sd * 0.05], [sd * 0.3, 0, -0.3], 0));
  if (ex.includes('frills')) [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.07, 0.16, 3), c2, [hp[0] - 0.08, hp[1], sd * 0.12], [sd * 1.2, 0, 0], 0));
  if (ex.includes('claws_front')) [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.04, 0.16, 4), c2, [bx + 0.15, cy - by * 0.4, sd * 0.15], [0, 0, -1.4], 0));
  g.scale.setScalar(sc);
  return g;
}

/* the system view (v0.33): the star, its worlds on their orbits, and the Gale beside the world it orbits */
const BIOMECOL = { lava: 0xc9442a, ice: 0xbfe3f0, ocean: 0x2f6fb0, iron_desert: 0xb5652e, spore_jungle: 0x5f9a3a, gas_giant: 0xd9a35a, airless: 0x8d8a84, acid: 0xa9c43a, crystal: 0x9fd6e8, infested: 0x6b4a6e, storm: 0x5a6a8a, temperate: 0x4f9a6a };
function systemView(container, SIM, opts) {
  const { r, cv, size } = renderer(container, 0.62, 420); cv.style.touchAction = 'none';
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1.6, 0.1, 900); lights(scene); scene.add(stars(500, 400));
  let sys = null, key = '', star = null, worlds = {}, ship = null, ring = null, yaw = 0.6, pitch = 0.75, dist = 60, focus = new T.Vector3(), alive = true, raf = 0, drag = null, t0 = performance.now();
  const calm = () => !!(opts.calm && opts.calm());
  const mode = () => (opts.mode ? opts.mode() : 'system');
  const orbitR = i => 9 + i * 7;
  const posOf = (i, t) => { const a = i * 2.1 + (calm() ? 0 : t * 0.02 / (1 + i * 0.6)); return new T.Vector3(Math.cos(a) * orbitR(i), 0, Math.sin(a) * orbitR(i)); };
  function makeShip() {   // a slim long hull: nose cone, spine, two swept fins, engine glow
    const g = new T.Group(), hull = toon(0x9aa098);
    add(g, new T.CylinderGeometry(0.16, 0.24, 2.2, 10), hull, [0, 0, 0], [0, 0, Math.PI / 2], 1.08);
    add(g, new T.ConeGeometry(0.16, 0.6, 10), hull, [1.4, 0, 0], [0, 0, -Math.PI / 2], 1.08);
    add(g, box(0.7, 0.05, 0.9), toon(0xd9a85a), [-0.6, 0, 0], [0, 0.35, 0], 1.1); add(g, box(0.5, 0.4, 0.05), toon(0xd9a85a), [-0.75, 0.2, 0]);
    g.children.forEach(c => { c.userData.gen = true; }); const e = add(g, new T.SphereGeometry(0.2, 10, 8), glow(0x7fd8ff), [-1.2, 0, 0], null, 0); g.userData.eng = e; g.scale.setScalar(1.3); return g; }
  /* v0.150: a Gale on the map as itself: its real hull (the same model the battle shows), nose along +x, the engine glow kept; the slim marker stays if there's no model */
  const hullSig = X => X ? [X.shipName, (X.decks || []).length, (X.rooms || []).length, (X.parts || []).length, (X.windows || []).length, JSON.stringify(X.paint || {})].join('|') : '';
  function dressShip(o, X, D) { if (!o) return; const sig = X && !X.station ? hullSig(X) : ''; if (o.userData.sig === sig) return; o.userData.sig = sig;
    if (o.userData.gale) { o.remove(o.userData.gale); o.userData.gale = null; } let m = null; if (sig) { try { m = hullModel(X, D); } catch (e) { m = null; } }
    o.children.forEach(c => { if (c.userData.gen) c.visible = !m; }); if (!m) return;
    const hold = new T.Group(); m.rotation.y = -Math.PI / 2; hold.add(m); const bx = new T.Box3().setFromObject(hold), sz = bx.getSize(new T.Vector3()), ctr = bx.getCenter(new T.Vector3()); m.position.sub(ctr);
    hold.scale.setScalar(2.6 / Math.max(0.5, sz.x, sz.z)); o.add(hold); o.userData.gale = hold; if (o.userData.eng) o.userData.eng.position.set(-1.45, 0, 0); }
  /* v0.110: the galaxy alive in 3D: ships on their routes (shape and colour by kind), places we've found, relays, our craft in flight */
  const KSHAPE = { trader: () => new T.OctahedronGeometry(0.9), poignant: () => new T.SphereGeometry(0.75, 10, 8), shuttle: () => new T.BoxGeometry(1.2, 1.2, 1.2), raider: () => new T.TetrahedronGeometry(1.0), tenant: () => new T.ConeGeometry(0.8, 1.4, 4), craft: () => new T.ConeGeometry(0.6, 1.6, 6) };
  function tMarker(kind, color) { const g = new T.Group(), m = new T.Mesh((KSHAPE[kind] || KSHAPE.trader)(), toon(new T.Color(color || '#e0b04a').getHex())); g.add(m); const o = new T.Mesh(m.geometry, new T.MeshBasicMaterial({ color: 0x0e1a1e, side: T.BackSide })); o.scale.setScalar(1.18); g.add(o); return g; }
  function vMarker(kind, color) { const g = new T.Group(), c = toon(new T.Color(color || '#9fd36a').getHex());
    if (kind === 'village') { add(g, box(0.9, 0.7, 0.9), c, [0, 0.35, 0], null, 1.12); add(g, new T.ConeGeometry(0.8, 0.7, 4), c, [0, 1.05, 0], [0, Math.PI / 4, 0], 1.12); }
    else if (kind === 'outpost') add(g, new T.ConeGeometry(0.6, 1.4, 3), c, [0, 0.7, 0], null, 1.12); else add(g, new T.OctahedronGeometry(0.75), c, [0, 0.75, 0], null, 1.12); return g; }
  const tObjs = new Map(), sObjs = new Map(); let tList = [], tAt = -1;
  const clGroup = new T.Group(); scene.add(clGroup); let clKey = '', clStars = {}, shipC = null, selRing = null, hereRing = null, rangeRing = null, tripLine = null;
  (function galaxy() { const p = [], c = []; for (let i = 0; i < 2400; i++) { const arm = i % 2, rr = Math.pow(Math.random(), 0.6) * 260, a = rr * 0.03 + arm * Math.PI + (Math.random() - 0.5) * 0.6; p.push(Math.cos(a) * rr * 1.6, -320 + (Math.random() - 0.5) * 10, Math.sin(a) * rr * 1.6 - 200); const k = 1 - rr / 260; c.push(0.9 * k + 0.3, 0.75 * k + 0.25, 0.6 + 0.3 * (1 - k)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const pts = new T.Points(g, new T.PointsMaterial({ size: 1.1, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.35 })); clGroup.add(pts); })();
  function buildCluster(S, D) {
    const M = S.map, W = D.cluster.size[0], H = D.cluster.size[1], BR = opts.branch ? opts.branch() : '', SHOW = x => !SIM.inBranch || SIM.inBranch(x, BR), k = BR + M.systems.map(x => SIM.chartLevel(x)).join('') + M.here + (M.trip ? M.trip.to + (M.trip.via ? 'v' : '') : '') + SIM.sensorRange() + '|' + (SIM.knownVillages ? SIM.knownVillages().length : 0) + '|' + Object.keys(SIM.relayPoints ? SIM.relayPoints() : {}).join(); if (k === clKey) return; clKey = k;
    for (const o of [...clGroup.children]) if (o.userData.cl) clGroup.remove(o); clStars = {};
    const at = (x, y) => new T.Vector3((x - W / 2) * 1.6, 0, (y - H / 2) * 1.6);
    for (const sy of M.systems) { if (!SHOW(sy)) continue; const lv = SIM.chartLevel(sy), st = D.cluster.starTypes.find(t => t.id === sy.star), col = lv ? new T.Color(st.hex) : new T.Color('#55595a');
      const m = add(clGroup, new T.SphereGeometry(lv ? 2.0 : 1.0, 16, 12), glow(col), at(sy.x, sy.y).toArray(), null, 0); m.userData.cl = true; m.userData.sys = sy.id; clStars[sy.id] = m;
      if (lv) { const h = add(m, new T.SphereGeometry(3.1, 16, 12), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18 }), [0, 0, 0], null, 0); const lb = labelPlane(sy.name, 16, 4); lb.position.set(0, 5, 0); m.add(lb); m.userData.lb = lb; } }
    const mk = (r1, r2, c, op) => { const g = new T.Mesh(new T.RingGeometry(r1, r2, 64), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true, opacity: op })); g.rotation.x = -Math.PI / 2; g.userData.cl = true; clGroup.add(g); return g; };
    const hs = M.systems.find(x => x.id === M.here); rangeRing = mk(SIM.sensorRange() * 1.6 - 0.25, SIM.sensorRange() * 1.6, 0x4fc2b2, 0.6); rangeRing.position.copy(at(hs.x, hs.y));
    hereRing = mk(3.8, 4.4, 0xf0a63a, 1); hereRing.position.copy(at(hs.x, hs.y)); selRing = mk(4.8, 5.2, 0xf1e6d0, 0.8);
    if (M.trip) { const a = M.trip.via || M.systems.find(x => x.id === M.trip.from), b = M.systems.find(x => x.id === M.trip.to); tripLine = new T.Line(new T.BufferGeometry().setFromPoints([at(a.x, a.y), at(b.x, b.y)]), new T.LineDashedMaterial({ color: 0xf0a63a, dashSize: 1.5, gapSize: 1 })); tripLine.computeLineDistances(); tripLine.userData.cl = true; clGroup.add(tripLine); }
    if (!shipC) { shipC = makeShip(); shipC.scale.setScalar(2.2); } dressShip(shipC, S, D); shipC.userData.cl = true; clGroup.add(shipC); clGroup.userData.at = at;
    const VK = D.villages && D.villages.kinds, RP = SIM.relayPoints ? SIM.relayPoints() : {};
    for (const sy of M.systems) { if (!SHOW(sy) || !SIM.chartLevel(sy)) continue; const c = at(sy.x, sy.y);
      if (VK && SIM.knownVillages) SIM.knownVillages(sy.id).slice(0, 4).forEach((vv, i) => { const mk2 = vMarker(vv.kind, (VK[vv.kind] || {}).color); mk2.position.copy(c).add(new T.Vector3(3.4 + i * 1.6, 0, -2.4)); mk2.userData.cl = true; clGroup.add(mk2); });
      if (RP[sy.id]) { const rl = new T.Mesh(new T.TorusGeometry(1.0, 0.18, 6, 16), toon(0xb58cff)); rl.position.copy(c).add(new T.Vector3(-3.4, 1.2, -2.0)); rl.rotation.x = Math.PI / 2.6; rl.userData.cl = true; clGroup.add(rl); } }
  }
  function build(S, D) {
    buildCluster(S, D);
    sys = S.map.systems.find(x => x.id === S.map.here); const k = sys ? sys.id + sys.planets.map(p => p.scan).join('') : ''; if (k === key) return; key = k;
    for (const o of [...scene.children]) if (o.userData.sys) scene.remove(o); worlds = {}; for (const id in sstations) { scene.remove(sstations[id]); scene.remove(sorbits[id]); delete sstations[id]; delete sorbits[id]; }
    if (!sys) return; const st = D.cluster.starTypes.find(t => t.id === sys.star), sc = new T.Color(st ? st.hex : '#ffd27a');
    star = add(scene, new T.SphereGeometry(3.2, 24, 16), glow(sc), [0, 0, 0], null, 0); star.userData.sys = true;
    const halo = add(scene, new T.SphereGeometry(4.4, 24, 16), new T.MeshBasicMaterial({ color: sc, transparent: true, opacity: 0.18 }), [0, 0, 0], null, 0); halo.userData.sys = true;
    sys.planets.forEach((p, i) => {
      const pts = []; for (let a = 0; a <= 64; a++) pts.push(new T.Vector3(Math.cos(a / 64 * 6.283) * orbitR(i), 0, Math.sin(a / 64 * 6.283) * orbitR(i)));
      const ln = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x3a4a63 })); ln.userData.sys = true; scene.add(ln);
      const rad = { small: 0.9, medium: 1.3, large: 1.8 }[p.size] * (p.biome === 'gas_giant' ? 1.6 : 1), col = p.scan >= 1 ? (BIOMECOL[p.biome] || 0x888888) : 0x5a5a5a;
      const m = add(scene, new T.SphereGeometry(rad, 20, 14), toon(col)); m.userData.sys = true; m.userData.pid = p.id; m.userData.i = i; m.userData.rad = rad;
      if (p.biome === 'gas_giant' && p.scan >= 1) { const rg = add(m, new T.RingGeometry(rad * 1.4, rad * 2, 32), new T.MeshBasicMaterial({ color: 0xe8c88a, side: T.DoubleSide, transparent: true, opacity: 0.6 }), [0, 0, 0], [-1.2, 0, 0], 0); }
      const lb = labelPlane(p.name, 7, 1.75); lb.position.set(0, rad + 1.5, 0); m.add(lb); m.userData.lb = lb;
      worlds[p.id] = m;
    });
    if (!ship) ship = makeShip(); dressShip(ship, opts.state ? opts.state() : null, D); ship.userData.sys = true; scene.add(ship);
    if (!ring) { ring = new T.Mesh(new T.RingGeometry(1, 1.15, 32), new T.MeshBasicMaterial({ color: 0xf0b44c, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; } ring.userData.sys = true; scene.add(ring);
  }
  const ptrs = new Map(); let pinch = null, tapAt = null;
  const ray = new T.Raycaster(), v2 = new T.Vector2();
  function pick(e) { const b = cv.getBoundingClientRect(); v2.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(v2, cam); { const pool = [...(mode() === 'cluster' ? tObjs : sObjs).values()].filter(o => o.visible), hs = ray.intersectObjects(pool, true); if (hs.length && opts.onTapShip && hs[0].object.userData.ship) { opts.onTapShip(hs[0].object.userData.ship); return; } } if (mode() === 'cluster') { const hits = ray.intersectObjects(Object.values(clStars), false); if (hits.length && opts.onTapSys) opts.onTapSys(hits[0].object.userData.sys); return; } const sh = ray.intersectObjects(Object.values(sstations).filter(o => o.visible), true); if (sh.length && opts.onTapStation) { let o = sh[0].object; while (o && !o.userData.stid) o = o.parent; if (o) return opts.onTapStation(o.userData.stid); } const hits = ray.intersectObjects(Object.values(worlds), false); if (hits.length && opts.onTap) opts.onTap(hits[0].object.userData.pid); }
  const pan = new T.Vector3();   // two fingers (or right-drag / shift-drag) slide the view around
  const panBy = (dx, dy) => { const k = dist / 260, s = Math.sin(yaw), c = Math.cos(yaw); pan.x -= (dx * c - dy * s) * k * (mode() === 'cluster' ? 2.6 : 1); pan.z -= (-dx * s - dy * c) * k * (mode() === 'cluster' ? 2.6 : 1); };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; drag = null; tapAt = null; } else { drag = { x: e.clientX, y: e.clientY, yaw, pitch, pan: e.button === 2 || e.shiftKey, lx: e.clientX, ly: e.clientY }; tapAt = [e.clientX, e.clientY]; } });
  cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; dist = Math.max(10, Math.min(140, pinch.dist * pinch.d / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])))); panBy(mx - pinch.mx, my - pinch.my); pinch.mx = mx; pinch.my = my; return; }
    if (!drag) return; if (drag.pan) { panBy(e.clientX - drag.lx, e.clientY - drag.ly); drag.lx = e.clientX; drag.ly = e.clientY; return; }
    yaw = drag.yaw - (e.clientX - drag.x) * 0.008; pitch = Math.max(0.15, Math.min(1.4, drag.pitch + (e.clientY - drag.y) * 0.006)); });
  const up = e => { const was = ptrs.size; ptrs.delete(e.pointerId); if (e.type === 'pointerup' && was === 1 && tapAt && Math.abs(e.clientX - tapAt[0]) + Math.abs(e.clientY - tapAt[1]) < 8) pick(e); if (ptrs.size < 2) pinch = null; drag = null; tapAt = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(14, Math.min(140, dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  let lastW = 0, broke = null;
  function frame() {
    if (!alive) return; raf = requestAnimationFrame(frame); if (!cv.isConnected || document.hidden || covered() || cv.dataset.lost) return;
    if (![dist, yaw, pitch, pan.x, pan.y, pan.z, focus.x, focus.y, focus.z].every(Number.isFinite)) { pan.set(0, 0, 0); focus.set(0, 0, 0); dist = 60; yaw = 0.6; pitch = 0.75; }
    try { frame1(); } catch (e) { if (!broke) { broke = e; console.error('star map:', e); if (opts.onBroke) opts.onBroke(e); } }
  }
  const sstations = {}, sorbits = {};   // v0.83: fleet stations circle the sun on their own ring
  function stationMini() { const g = new T.Group(), hull = toon(0xb9bcb4), trim = toon(0xc98a2e);
    const rg = add(g, new T.TorusGeometry(1.7, 0.28, 8, 28), hull, [0, 0, 0], [Math.PI / 2, 0, 0], 1.06); rg.userData.spin = true;
    add(g, new T.SphereGeometry(0.6, 14, 10), trim, [0, 0, 0], null, 1.08);
    [0, 1, 2, 3].forEach(k => add(rg, new T.CylinderGeometry(0.07, 0.07, 1.7, 5), hull, [Math.cos(k * Math.PI / 2) * 0.85, Math.sin(k * Math.PI / 2) * 0.85, 0], [0, 0, k * Math.PI / 2 + Math.PI / 2], 0));
    [-1, 1].forEach(sd => add(g, box(1.6, 0.05, 0.7), toon(0x2f4f8a), [sd * 3.0, 0, 0], null, 1.1));
    add(g, new T.CylinderGeometry(0.08, 0.08, 4.4, 5), hull, [0, 0, 0], [0, 0, Math.PI / 2], 0);
    g.scale.setScalar(0.9); return g; }
  function stationsHere(t) {
    const list = (opts.stations ? opts.stations() : []).filter(x => sys && x.sys === sys.id), seen = {}, n = sys ? sys.planets.length : 0;
    list.forEach((x, i) => { seen[x.id] = true; let o = sstations[x.id];
      let h = 7; for (const c of String(x.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const slot = n ? h % n : 0, R = n ? (slot < n - 1 ? (orbitR(slot) + orbitR(slot + 1)) / 2 : orbitR(n - 1) + 4) : 12;
      if (!o) { o = stationMini(); o.userData.stid = x.id; const lb = labelPlane('🛰 ' + x.name, 8, 2); lb.position.set(0, 3.4, 0); o.add(lb); o.userData.lb = lb; scene.add(o); sstations[x.id] = o;
        const pts = []; for (let a = 0; a <= 72; a++) pts.push(new T.Vector3(Math.cos(a / 72 * 6.283) * R, 0, Math.sin(a / 72 * 6.283) * R));
        const ln = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: 0xc98a2e, dashSize: 1.2, gapSize: 1 })); ln.computeLineDistances(); scene.add(ln); sorbits[x.id] = ln; }
      const a = (h % 628) / 100 + (calm() ? 0 : t * 0.012); o.position.set(Math.cos(a) * R, 0.4, Math.sin(a) * R); o.visible = true; sorbits[x.id].visible = true; o.userData.lb.lookAt(cam.position);
      if (!calm()) o.children.forEach(c => { if (c.userData.spin) c.rotation.z += 0.004; }); });
    for (const id in sstations) if (!seen[id]) { sstations[id].visible = false; sorbits[id].visible = false; }
  }
  const fships = {};   // v0.68: ships of the fleet in this system, as of their last check-in
  function friendShips(t, mine) {
    const list = (opts.friends ? opts.friends() : []).filter(k => sys && k.sys === sys.id), seen = {};
    list.forEach((k, i) => { seen[k.fid] = true; let o = fships[k.fid];
      if (!o) { o = makeShip(); o.userData.fr = true; const lb = labelPlane('The ' + k.ship, 7.5, 1.9); lb.position.set(0, 3.8, 0); o.add(lb); o.userData.lb = lb; scene.add(o); fships[k.fid] = o; }
      if (opts.shipOf && (!o.userData.asked || t - o.userData.asked > 5)) { o.userData.asked = t || 0.001; try { dressShip(o, opts.shipOf(k.fid), opts.data ? opts.data() : null); } catch (e) {} }
      const w = k.planet && worlds[k.planet], a = (calm() ? 0.8 : t * 0.6) + 2.2 + i * 1.3;
      if (w) o.position.copy(w.position).add(new T.Vector3(Math.cos(a) * (w.userData.rad + 2.6), 1.0, Math.sin(a) * (w.userData.rad + 2.6)));
      else o.position.set(Math.cos(a) * (orbitR(sys.planets.length) + 6), 1.2, Math.sin(a) * (orbitR(sys.planets.length) + 6));
      if (mine && o.position.distanceTo(mine) < 1.6) o.position.y += 1.8;
      o.rotation.set(0, -a, 0); o.visible = true; o.userData.lb.lookAt(cam.position); if (o.userData.eng) o.userData.eng.scale.setScalar(calm() ? 1 : 0.85 + 0.3 * Math.sin(t * 9 + i)); });
    for (const id in fships) if (!seen[id]) fships[id].visible = false;
  }
  function refreshTraffic() { const n = performance.now(); if (n - tAt < 900) return; tAt = n; try { tList = opts.traffic ? opts.traffic() : []; } catch (e) { tList = []; } }
  function clusterTraffic(S, at, t) {   // ships between the stars (docked ones wait by their star), and our craft in flight
    refreshTraffic(); const D = opts.data ? opts.data() : null, KC = (D && D.traffic && D.traffic.kinds) || {}, seen = new Set(), M = S.map;
    tList.forEach((f, i) => { const a = M.systems.find(x => x.id === f.from), b = M.systems.find(x => x.id === f.to); if (!a || !b) return; if (opts.branch && SIM.inBranch && (!SIM.inBranch(a, opts.branch()) || !SIM.inBranch(b, opts.branch()))) return;
      seen.add(f.id); let o = tObjs.get(f.id); if (!o) { o = tMarker(f.craft ? 'craft' : f.kind, f.craft ? '#7fd3ff' : (KC[f.kind] || {}).color); o.userData.cl = true; o.traverse(q => { q.userData.ship = f.id; }); clGroup.add(o); tObjs.set(f.id, o); }
      const k = f.docked ? 1 : Math.max(0, Math.min(1, f.k)), p = at(a.x, a.y).lerp(at(b.x, b.y), k); let h = 0; for (const c of String(f.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      if (f.docked) { const ang = (h % 628) / 100; p.add(new T.Vector3(Math.cos(ang) * 4.6, 0.6, Math.sin(ang) * 4.6)); } else p.y = 1.5;
      o.position.copy(p); o.visible = true; if (!calm()) o.rotation.y = t * 0.8 + i; o.scale.setScalar(f.docked ? 1.3 : 2.0); });
    for (const [id, o] of tObjs) if (!seen.has(id)) { clGroup.remove(o); tObjs.delete(id); }
  }
  function systemTraffic(S, t, mine) {   // ships in this system: at a village's world, arriving from the edge, leaving for it
    refreshTraffic(); const D = opts.data ? opts.data() : null, KC = (D && D.traffic && D.traffic.kinds) || {}, here = S.map.here, inS = (D && D.traffic && D.traffic.rules.inSystem) || 0.25, seen = new Set(), n = sys.planets.length;
    const vil = SIM.knownVillages ? SIM.knownVillages(here) : [], dockedUs = new Set((S.npcDock || []).map(x => x.id));
    tList.forEach((f, i) => { if (f.craft || (f.kind === 'raider' && f.docked)) return; const arr = f.to === here, dep = f.from === here; if (!arr && !dep) return; const kk = f.docked ? 1 : f.k; if (!f.docked && !(dep && kk < inS) && !(arr && kk > 1 - inS)) return;
      seen.add(f.id); let o = sObjs.get(f.id); if (!o) { o = tMarker(f.kind, (KC[f.kind] || {}).color); o.scale.setScalar(0.55); o.userData.sys = true; o.traverse(q => { q.userData.ship = f.id; }); scene.add(o); sObjs.set(f.id, o); }
      let h = 0; for (const c of String(f.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const ang = (h % 628) / 100;
      if (f.docked) { if (dockedUs.has(f.id) && mine) o.position.copy(mine).add(new T.Vector3(Math.cos(ang + t * 0.2) * 2.4, 1.2, Math.sin(ang + t * 0.2) * 2.4));
        else { const vv = vil[h % Math.max(1, vil.length)], pl = n ? sys.planets[h % n] : null, w = vv ? worlds[vv.planet] : pl ? worlds[pl.id] : null, a2 = ang + (calm() ? 0 : t * 0.3);
          if (w) o.position.copy(w.position).add(new T.Vector3(Math.cos(a2) * (w.userData.rad + 2.2), 0.9, Math.sin(a2) * (w.userData.rad + 2.2))); else o.position.set(Math.cos(a2) * 8, 1, Math.sin(a2) * 8); } }
      else { const edge = orbitR(n) + 34, d0 = dep ? 6 + (kk / inS) * edge : 6 + ((1 - kk) / inS) * edge; o.position.set(Math.cos(ang) * d0, 1.2, Math.sin(ang) * d0); }
      o.visible = true; if (!calm()) o.rotation.y = t + i; });
    for (const [id, o] of sObjs) if (!seen.has(id)) { scene.remove(o); sObjs.delete(id); }
  }
  function frame1() {
    const [w, h] = size(); if (w !== lastW) { lastW = w; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (mode() === 'cluster' || !sys) { for (const id in fships) fships[id].visible = false; for (const id in sstations) { sstations[id].visible = false; sorbits[id].visible = false; } }
    const S = opts.state(), t = (performance.now() - t0) / 1000; if (!S.map) { r.render(scene, cam); return; }
    const md = mode(), inCl = md === 'cluster'; clGroup.visible = inCl; for (const o of scene.children) if (o.userData.sys) o.visible = !inCl; if (ship) ship.visible = !inCl && !!sys;
    if (inCl && clGroup.userData.at) { const M = S.map, at = clGroup.userData.at, hs = M.systems.find(x => x.id === M.here), sel = M.systems.find(x => x.id === (opts.selected ? opts.selected() : M.here)) || hs;
      for (const id in clStars) { const lb = clStars[id].userData.lb; if (lb) lb.lookAt(cam.position); }
      let sp; if (M.trip) { const a = M.trip.via || M.systems.find(x => x.id === M.trip.from), b = M.systems.find(x => x.id === M.trip.to), k = Math.min(1, Math.max(0, (S.t - M.trip.start) / Math.max(1, M.trip.end - M.trip.start))); sp = at(a.x, a.y).lerp(at(b.x, b.y), k); shipC.lookAt(at(b.x, b.y)); shipC.rotateY(-Math.PI / 2); hereRing.visible = false; }
      else { const c = at(hs.x, hs.y), a = calm() ? 0.5 : t * 0.5; sp = c.clone().add(new T.Vector3(Math.cos(a) * 3.6, 0.8, Math.sin(a) * 3.6)); shipC.rotation.set(0, -a, 0); hereRing.visible = true; }
      shipC.position.copy(sp); shipC.userData.eng.scale.setScalar(calm() ? 1 : 0.85 + 0.3 * Math.sin(t * 9));
      selRing.position.copy(at(sel.x, sel.y)); selRing.visible = sel !== hs;
      clusterTraffic(S, at, t);
      focus.lerp(pan.clone(), calm() ? 1 : 0.2); const R = dist * 2.6, P = Math.max(pitch, 0.9);
      cam.position.set(focus.x + Math.sin(yaw) * Math.cos(P) * R, focus.y + Math.sin(P) * R, focus.z + Math.cos(yaw) * Math.cos(P) * R); cam.lookAt(focus); r.render(scene, cam); return; }
    if (!sys) { r.render(scene, cam); return; }
    for (const id in worlds) { const m = worlds[id]; m.position.copy(posOf(m.userData.i, t)); m.userData.lb.lookAt(cam.position); if (!calm()) m.rotation.y += 0.003; }
    const M = S.map, at = M.at && worlds[M.at];
    let sp;
    if (M.hop && worlds[M.hop.from] && worlds[M.hop.to]) { const k = Math.min(1, Math.max(0, (S.t - M.hop.start) / Math.max(1, M.hop.end - M.hop.start))); const a = worlds[M.hop.from].position, b = worlds[M.hop.to].position; sp = a.clone().lerp(b, k); sp.y = Math.sin(k * Math.PI) * 3; ship.lookAt(b); ship.rotateY(-Math.PI / 2); }
    else if (at) { const a = calm() ? 0.8 : t * 0.6; sp = at.position.clone().add(new T.Vector3(Math.cos(a) * (at.userData.rad + 1.6), 0.6, Math.sin(a) * (at.userData.rad + 1.6))); ship.rotation.set(0, -a, 0); }
    else sp = new T.Vector3(orbitR(sys.planets.length) + 4, 0, 0);
    ship.position.copy(sp); ship.userData.eng.scale.setScalar(calm() ? 1 : 0.85 + 0.3 * Math.sin(t * 9));
    friendShips(t, sp); stationsHere(t); systemTraffic(S, t, sp);
    if (at && !M.hop) { ring.visible = true; ring.position.set(at.position.x, -at.userData.rad - 0.4, at.position.z); ring.scale.setScalar(at.userData.rad + 0.8); } else ring.visible = false;
    const fol = md === 'follow', goal = fol && (at || M.hop) ? ship.position.clone().add(pan) : pan.clone(); focus.lerp(goal, calm() ? 1 : fol ? 0.06 : 0.2);
    const R = fol ? Math.min(dist, 30) : dist;
    cam.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * R, focus.y + Math.sin(pitch) * R, focus.z + Math.cos(yaw) * Math.cos(pitch) * R); cam.lookAt(focus);
    r.render(scene, cam);
  }
  frame();
  let lastMode = null;
  return { shipsShown() { return { cluster: [...tObjs.values()].filter(o => o.visible).length, system: [...sObjs.values()].filter(o => o.visible).length, places: clGroup.children.filter(o => o.userData.cl && o.type === 'Group' && o !== shipC).length, gale: !!((ship && ship.userData.gale) || (shipC && shipC.userData.gale)) }; }, home() { pan.set(0, 0, 0); dist = 60; yaw = 0.6; pitch = 0.75; }, zoom(f) { dist = Math.max(10, Math.min(140, dist * f)); }, update(S, D) { build(S, D); try { dressShip(ship, S, D); dressShip(shipC, S, D); } catch (e) {} size(); if (mode() !== lastMode) { lastMode = mode(); pan.set(0, 0, 0); } }, attach(el) { el.appendChild(cv); size(); }, get lost() { return cv.dataset.lost === '1' || !!broke; }, dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); try { r.forceContextLoss(); } catch (_) {} cv.remove(); }, get canvas() { return cv; } };
}
/* ---------- a colony town (v0.43): ground, buildings, paths, people walking. Reads the state; the map and lists below hold everything ---------- */
function townView(container, SIM, opts) {
  if (!ok) return null; opts = opts || {};
  const { r, cv, size } = renderer(container, 0.62, 440); cv.style.touchAction = 'none';
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1.6, 0.1, 600); lights(scene);
  let key = '', grp = new T.Group(), walkers = [], alive = true, raf = 0, sky = null, ghost = new T.Group(), N0 = 20; scene.add(grp); scene.add(ghost);
  const C = { tx: 0, tz: 0, dist: 22, yaw: 0.8, yawGoal: 0.8 };   // v0.47: the same camera as the decks: drag slides, ⟲ ⟳ turn, pinch zooms
  function roof(g, w, d, h, y, col, kind) {
    if (kind === 'gable') { const sh = new T.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(0, h); sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0); const geo = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2); add(g, geo, toon(col), [0, y, 0], null, 1.03); }
    else add(g, box(w + 0.1, 0.15, d + 0.1), toon(col), [0, y + 0.07, 0], null, 1.03);
  }
  function building(b, d, c) {
    const [bw, bh] = SIM.bdims(b.type, b.rot), g = new T.Group(), W = bw - 0.25, D2 = bh - 0.25, col = new T.Color(d.color).getHex(), dark = new T.Color(d.color).multiplyScalar(0.6).getHex(), built = b.built;
    const mat = built ? toon(col) : new T.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.6 });
    const t = b.type;
    if (t === 'farm_field') { add(g, box(W, 0.08, D2), toon(0x5a4a32), [0, 0.04, 0], null, 0); if (built) for (let i = 0; i < 5; i++) add(g, box(W - 0.2, 0.22, 0.18), toon(0x6e8a4a), [0, 0.15, -D2 / 2 + 0.3 + i * (D2 - 0.6) / 4], null, 0); }
    else if (t === 'dome') { add(g, new T.CylinderGeometry(W / 2, W / 2, 0.3, 24), toon(0x8a8f86), [0, 0.15, 0], null, 1.03); add(g, new T.SphereGeometry(W / 2 - 0.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), built ? new T.MeshToonMaterial({ color: 0x9fd8d0, transparent: true, opacity: 0.55, gradientMap: gradient() }) : mat, [0, 0.3, 0], null, 0); }
    else if (t === 'solar_array') { for (let i = 0; i < 2; i++) { add(g, box(0.08, 0.5, 0.08), toon(0x5a5a5a), [-0.5 + i, 0.25, 0], null, 0); add(g, box(0.9, 0.05, D2 * 0.9), built ? toon(0x2a3f6a) : mat, [-0.5 + i, 0.55, 0], [0.5, 0, 0], 1.05); } }
    else if (t === 'watchtower') { add(g, new T.CylinderGeometry(0.18, 0.26, 2.2, 8), mat, [0, 1.1, 0], null, 1.05); add(g, box(0.8, 0.5, 0.8), mat, [0, 2.4, 0], null, 1.05); if (built) roof(g, 0.9, 0.9, 0.4, 2.65, dark, 'gable'); }
    else if (t === 'well') { add(g, new T.CylinderGeometry(0.35, 0.38, 0.45, 12), mat, [0, 0.22, 0], null, 1.05); if (built) add(g, new T.CylinderGeometry(0.28, 0.28, 0.05, 12), glow(0x3a7a9a), [0, 0.46, 0], null, 0); }
    else if (t === 'mine') { add(g, box(W, 0.9, D2), mat, [0, 0.45, 0], null, 1.03); add(g, new T.ConeGeometry(0.5, 1.2, 4), mat, [W / 2 - 0.4, 1.4, -D2 / 2 + 0.4], null, 1.05); if (built) add(g, box(0.6, 0.5, 0.05), glow(0x1a1410), [0, 0.3, D2 / 2 + 0.03], null, 0); }
    else { const H = t === 'landing_hub' ? 1.6 : t === 'condenser' ? 0.7 : 1.1; add(g, box(W, H, D2), mat, [0, H / 2, 0], null, 1.03);
      if (built) { roof(g, W, D2, t === 'landing_hub' ? 0.2 : 0.7, H, dark, t === 'landing_hub' || t === 'condenser' || t === 'greenhouse' ? 'flat' : 'gable');
        add(g, box(0.4, 0.6, 0.05), glow(0xffd88a), [0, 0.4, D2 / 2 + 0.03], null, 0);
        if (t === 'landing_hub') { add(g, new T.CylinderGeometry(0.05, 0.05, 1.2, 6), toon(0x9aa098), [W / 2 - 0.3, H + 0.8, -D2 / 2 + 0.3], null, 0); add(g, new T.SphereGeometry(0.18, 10, 8), glow(0xff6a3a), [W / 2 - 0.3, H + 1.45, -D2 / 2 + 0.3], null, 0); }
        if (t === 'greenhouse') add(g, box(W * 0.9, 0.05, D2 * 0.9), glow(0x9fe08a), [0, H + 0.12, 0], null, 0); } }
    g.position.set(b.x + bw / 2 - c.size / 2, 0, b.y + bh / 2 - c.size / 2); return g;
  }
  function build(c, D) {
    const k = JSON.stringify([c.claim, c.buildings.map(b => [b.uid, b.built]), c.path.join(''), SIM.colonistsOf(c).length, c.tents || 0]); if (k === key) return; key = k;
    scene.remove(grp); grp = new T.Group(); scene.add(grp); walkers = [];
    const pl = SIM.planetById(c.planet), gcol = new T.Color(D.colonies.sites.ground[pl.biome] || '#55604a');
    r.setClearColor(new T.Color(pl.atmosphere === 'breathable' ? '#7a9ab8' : pl.atmosphere === 'none' ? '#0b1120' : pl.atmosphere === 'toxic' ? '#8a8a4a' : '#9a7a6a').multiplyScalar(0.55));
    add(grp, new T.CircleGeometry(c.size * 1.6, 48), toon(gcol.clone().multiplyScalar(0.8).getHex()), [0, -0.02, 0], [-Math.PI / 2, 0, 0], 0);
    const a = (c.size - c.claim) / 2; add(grp, new T.PlaneGeometry(c.claim, c.claim), toon(gcol.getHex()), [0, 0, 0], [-Math.PI / 2, 0, 0], 0);
    for (let i = 0; i < 30; i++) { const ang = i * 2.39, rr = c.size * 0.7 + (i % 7) * 1.3; add(grp, new T.DodecahedronGeometry(0.3 + (i % 4) * 0.25, 0), toon(gcol.clone().multiplyScalar(0.6).getHex()), [Math.cos(ang) * rr, 0.1, Math.sin(ang) * rr], [i, i * 2, 0], 1.04); }
    const pm = toon(0x8a7a58); for (let y = 0; y < c.size; y++) for (let x = 0; x < c.size; x++) if (c.path[y * c.size + x]) add(grp, box(1, 0.04, 1), pm, [x + 0.5 - c.size / 2, 0.02, y + 0.5 - c.size / 2], null, 0);
    for (const b of c.buildings) grp.add(building(b, D.colonies.buildings.find(x => x.id === b.type), c));
    { const hub = c.buildings.find(b => b.type === 'landing_hub'), nT = Math.min(12, Math.ceil((c.tents || 0) / 2)); if (hub) for (let i = 0; i < nT; i++) { const sh = new T.Shape(); sh.moveTo(-0.45, 0); sh.lineTo(0, 0.6); sh.lineTo(0.45, 0); sh.lineTo(-0.45, 0); const geo = new T.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); geo.translate(0, 0, -0.4);
      const ang = i / Math.max(1, nT) * Math.PI * 2, rr = 3.2; add(grp, geo, toon(i % 2 ? 0xd8c8a0 : 0xc8b890), [hub.x + 1.5 - c.size / 2 + Math.cos(ang) * rr, 0, hub.y + 1.5 - c.size / 2 + Math.sin(ang) * rr], [0, -ang, 0], 1.04); } }   // pressure tents around the hub
    const paths = []; for (let y = 0; y < c.size; y++) for (let x = 0; x < c.size; x++) if (c.path[y * c.size + x]) paths.push([x, y]);
    const ps = SIM.colonistsOf(c).filter(p => p.state === 'colony').slice(0, 24);
    ps.forEach((p, i) => { if (!paths.length) return; let f; try { f = person(p.look || {}, null, D.mutationLooks); } catch (e) { f = new T.Mesh(new T.CapsuleGeometry ? new T.CapsuleGeometry(0.15, 0.4, 4, 8) : box(0.3, 0.7, 0.3), toon(0xd9a85a)); } f.scale.multiplyScalar(0.55); grp.add(f); const st = paths[(i * 37) % paths.length]; walkers.push({ f, at: st.slice(), to: st.slice(), t: 0, sp: 0.6 + (i % 5) * 0.15 }); f.position.set(st[0] + 0.5 - c.size / 2, 0.05, st[1] + 0.5 - c.size / 2); });
    grp.userData.paths = paths; grp.userData.size = c.size;
  }
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), v2 = new T.Vector2(), hit = new T.Vector3();
  function cellAt(cx, cy) { const rc = cv.getBoundingClientRect(); v2.set((cx - rc.left) / rc.width * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1); ray.setFromCamera(v2, cam); if (!ray.ray.intersectPlane(plane, hit)) return null; const x = Math.floor(hit.x + N0 / 2), y = Math.floor(hit.z + N0 / 2); return x >= 0 && y >= 0 && x < N0 && y < N0 ? [x, y] : null; }
  const ptrs = new Map(); let drag = null, pinch = null;
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: C.dist }; drag = null; }
    else { drag = { x: e.clientX, y: e.clientY, tx: C.tx, tz: C.tz, moved: 0, paint: opts.isPainting && opts.isPainting() }; if (drag.paint) { const c = cellAt(e.clientX, e.clientY); if (c) opts.onPaint(c[0], c[1]); } } });
  cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; C.dist = Math.max(8, Math.min(60, pinch.dist * pinch.d / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])))); return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
    if (drag.paint) { const c = cellAt(e.clientX, e.clientY); if (c) opts.onPaint(c[0], c[1]); return; }
    const k = C.dist / 600, sn = Math.sin(C.yaw), cs = Math.cos(C.yaw); C.tx = drag.tx - (dx * cs + dy * sn) * k * 1.6; C.tz = drag.tz - (-dx * sn + dy * cs) * k * 1.6; });
  cv.addEventListener('pointerup', e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (drag && drag.moved < 8 && !drag.paint) { const c = cellAt(e.clientX, e.clientY); if (c && opts.onTap) opts.onTap(c[0], c[1]); }
    if (drag && drag.paint && opts.onPaintEnd) opts.onPaintEnd(); drag = null; });
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = Math.max(8, Math.min(60, C.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  function drawGhost(g, n) { scene.remove(ghost); ghost = new T.Group(); scene.add(ghost); if (!g || !g.cells) return; const m = new T.MeshBasicMaterial({ color: g.bad ? 0xff5a3a : 0x8fd18a, transparent: true, opacity: 0.45, depthWrite: false });
    for (const [x, y] of g.cells) { const b = new T.Mesh(new T.BoxGeometry(0.94, 0.8, 0.94), m); b.position.set(x + 0.5 - n / 2, 0.4, y + 0.5 - n / 2); ghost.add(b); } }
  let lastW = 0, last = performance.now();
  function frame() {
    if (!alive) return; raf = requestAnimationFrame(frame); if (!cv.isConnected || document.hidden || covered() || cv.dataset.lost) return;
    const [w, h] = size(); if (w !== lastW) { lastW = w; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; const P = grp.userData.paths || [], N = grp.userData.size || 20;
    if (!calm()) for (const wk of walkers) { const tx = wk.to[0] + 0.5 - N / 2, tz = wk.to[1] + 0.5 - N / 2, dx = tx - wk.f.position.x, dz = tz - wk.f.position.z, dd = Math.hypot(dx, dz);
      if (dd < 0.05) { const opts2 = P.filter(q => Math.abs(q[0] - wk.to[0]) + Math.abs(q[1] - wk.to[1]) === 1); if (opts2.length) wk.to = opts2[Math.floor(Math.random() * opts2.length)].slice(); }
      else { const s = Math.min(dd, wk.sp * dt); wk.f.position.x += dx / dd * s; wk.f.position.z += dz / dd * s; wk.f.rotation.y = Math.atan2(dx, dz); } }
    C.yaw += (C.yawGoal - C.yaw) * (calm() ? 1 : 0.15); cam.position.set(C.tx + Math.sin(C.yaw) * C.dist * 0.62, C.dist * 0.78, C.tz + Math.cos(C.yaw) * C.dist * 0.62); cam.lookAt(C.tx, 0, C.tz); r.render(scene, cam);
  }
  frame();
  return { update(c, D, g) { N0 = c.size; build(c, D); drawGhost(g, c.size); size(); }, attach(el) { el.insertBefore(cv, el.firstChild); size(); }, zoom(f) { C.dist = Math.max(8, Math.min(60, C.dist * f)); }, turn(d) { C.yawGoal += d * Math.PI / 2; }, home() { C.tx = 0; C.tz = 0; C.dist = 22; C.yawGoal = 0.8; }, get lost() { return cv.dataset.lost === '1'; }, get canvas() { return cv; }, dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); try { r.forceContextLoss(); } catch (_) {} cv.remove(); } };
}
function npcShipModel(n, D) {   // v0.109: an NPC ship, built from the small-craft shapes, in its people's colours (1 unit = one of our squares)
  const cl = D.craft.classes.find(q => q.id === n.cls) || D.craft.classes[0], g = new T.Group(), c0 = new T.Color((n.colors || [])[0] || '#6a6e6a'), c1 = new T.Color((n.colors || [])[1] || '#c8402a'), L = cl.w * 0.45, Wd = cl.h * 0.32;
  add(g, box(L, 0.32, Wd), toon(c0.getHex()), [0, 0, 0], null, 1.06); add(g, box(L * 0.9, 0.06, Wd + 0.02), toon(c1.getHex()), [0, 0.12, 0], null, 0);
  add(g, box(L * 0.3, 0.2, 0.02), toon(c1.getHex()), [0, 0, Wd / 2 + 0.01], null, 0); add(g, box(L * 0.3, 0.2, 0.02), toon(c1.getHex()), [0, 0, -Wd / 2 - 0.01], null, 0);
  if (cl.id === 'freighter') for (const z of [-1, 1]) add(g, box(L * 0.55, 0.24, Wd * 0.34), toon(c1.clone().multiplyScalar(0.75).getHex()), [-L * 0.08, -0.04, z * Wd * 0.64], null, 1.06);
  if (cl.id === 'gunship') add(g, box(0.12, 0.06, Wd * 2.2), toon(0x3e4240), [-L * 0.15, -0.05, 0], null, 1.06);
  const ck = new T.Mesh(box(0.12, 0.14, Wd * 0.6), glow(0x9fe6ff)); ck.position.set(L / 2 + 0.02, 0.05, 0); g.add(ck);
  const eg = new T.Mesh(new T.CircleGeometry(0.1, 10), glow(0xffb06a)); eg.position.set(-L / 2 - 0.01, 0, 0); eg.rotation.y = -Math.PI / 2; g.add(eg);
  return g;
}
let MB = null;
function winFacing(S, w) {   // v0.133: which way a window looks, from the ship's own decks (same rule as the game's windowFacing)
  const dk = S.decks && S.decks[w.deck || 0]; if (!dk) return 'outside'; const d = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[w.side] || [0, 0], nx = w.x + d[0], ny = w.y + d[1], W0 = S.decks[0].w, H0 = S.decks[0].h;
  if (nx < 0 || ny < 0 || nx >= W0 || ny >= H0 || !dk.hull[ny * W0 + nx]) return 'outside'; return 'inside'; }
function hullModel(S, D) { if (!ok) return null; try { MB = MB || hullView(null, null, { modelOnly: true }); return MB.model(S, D); } catch (e) { console.warn('hull model:', e); return null; } }   // v0.109: any ship's real exterior, centred, 1 unit a square
root.V3D = { ok, shipView, exterior, hullView, person, robot, figureView, pose, hold, mutAnim, setLook: v => { V3DX.look = v === 'classic' ? 'classic' : 'new'; }, getLook: () => V3DX.look, creature, systemView, townView, hullModel, npcShipModel };
})(window);
