/* SPACED: Manifest — 3D views (v0.3 art proof).
   Cel-shaded look: three-tone toon lighting + ink outlines, '70s paperback palette.
   Reads the simulation state; never changes it. Everything here also exists as readable lists in the UI. */
(function (root) {
'use strict';
const T = root.THREE;
const ok = (() => { try { const c = document.createElement('canvas'); return !!(T && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } })();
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
  r.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
  r.setClearColor(0x0b1120);
  const cv = r.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.display = 'block'; cv.style.width = '100%'; cv.style.borderRadius = '12px'; cv.style.touchAction = 'pan-y';
  container.appendChild(cv);
  const size = () => { const host = cv.parentElement || container; const w = Math.max(200, host.clientWidth || 360); const h = Math.round(Math.min(w * aspect, maxH || 520)); r.setSize(w, h, false); cv.style.height = h + 'px'; return [w, h]; };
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
  function loop() { if (!alive) return; raf = requestAnimationFrame(loop); if (!cv.isConnected || document.hidden) return; frame(); }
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
    dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); cv.remove(); },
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
  let alive = true, raf = 0, t0 = performance.now(), yaw = 0, down = null, lastW = 0;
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
    r.render(scene, cam);
  }
  function loop() { if (!alive) return; raf = requestAnimationFrame(loop); if (!cv.isConnected || document.hidden) return; frame(); }
  loop();
  return { canvas: cv, dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); cv.remove(); } };
}

root.V3D = { ok, shipView, exterior };
})(window);
