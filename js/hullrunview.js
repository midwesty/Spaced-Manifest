/* SPACED: Manifest — Hull Running race screen (v0.259 prototype, v0.262 prototype 2, v0.269 prototype 3: the show).
   The course is laid on the real hull model (or the practice loop), every route of the stretch drawn on the plating, the
   ship's parts working as hazards, breakable pieces that wreck into rubble, runner machines built from their parts, a camera
   director with instant replays, a free drag camera that eases back, a big HUD, a countdown and a podium with the captains.
   The race itself is js/hullrun.js. Everything here is also in the side panels as text. */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (root.document && document.body.classList.contains('calm'));
const SHAPE = { skimmer: '▲', crawler: '●', grinder: '■', bounder: '◆' };
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const lam = c => new T.MeshLambertMaterial({ color: c }), glow = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null });
const SC = 3, DHT = 1.4, OFF = 0.2;   // OFF: the start line sits a fifth of the way into the first stretch, so the grid starts on the plating   // world units per hull cell; deck height in cells (as the hull model)
function label(text, col) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'rgba(8,10,16,.78)'; x.beginPath(); x.roundRect ? x.roundRect(2, 8, 252, 48, 14) : x.rect(2, 8, 252, 48); x.fill();
  x.strokeStyle = col || '#e8eef6'; x.lineWidth = 3; x.stroke(); x.font = 'bold 28px sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33, 240);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(2.4, 0.6, 1); s.renderOrder = 5; return s; }
// ---- runner machines, built from their parts (core, movement, drive, tool, shell, canopy) ----
function runnerModel(C, you) { const L = C.looks || {}, col = C.colors || ['#8a929a', '#22252a'], g = new T.Group(), body = new T.Group(); g.add(body);
  const m1 = lam(col[0]), m2 = lam(col[1]), dark = lam(0x1a1c20), metal = lam(0x9aa4ad), P = { legs: [], wheels: [], vanes: [], hover: [], blades: null, saw: null, glow: null, spring: null, arms: [], mats: [m1, m2, metal, dark], body };
  const add = (geo, m, x, y, z, par) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); (par || body).add(o); return o; };
  const lift = { hover: 0.5, legs6: 0.62, treads: 0.52, springs: 0.82, wheels: 0.48 }[L.move] || 0.5;
  // movement
  if (L.move === 'hover') for (const [x, z] of [[0.42, 0.34], [0.42, -0.34], [-0.42, 0.34], [-0.42, -0.34]]) { add(new T.CylinderGeometry(0.2, 0.25, 0.1, 14), dark, x, lift - 0.28, z); P.hover.push(add(new T.CylinderGeometry(0.17, 0.17, 0.02, 14), glow(0x7fe8ff, 0.85), x, lift - 0.34, z)); }
  else if (L.move === 'legs6') for (let i = 0; i < 6; i++) { const side = i < 3 ? 1 : -1, hip = new T.Group(); hip.position.set((i % 3 - 1) * 0.32, lift, side * 0.25); body.add(hip); const up = add(new T.CylinderGeometry(0.05, 0.045, 0.55, 6), m2, 0, 0.18, side * 0.22, hip); up.rotation.x = side * 1.1;
    const lo = add(new T.CylinderGeometry(0.04, 0.02, 0.6, 6), dark, 0, -0.08, side * 0.52, hip); lo.rotation.x = -side * 0.35; P.legs.push({ hip, ph: i * 1.05 + (side > 0 ? 0 : Math.PI) }); }
  else if (L.move === 'treads') for (const z of [0.46, -0.46]) { add(new T.BoxGeometry(1.3, 0.4, 0.22), dark, 0, 0.24, z); for (let k = 0; k < 4; k++) { const w = add(new T.CylinderGeometry(0.15, 0.15, 0.24, 10), m2, -0.46 + k * 0.31, 0.24, z); w.rotation.x = Math.PI / 2; P.wheels.push(w); } }
  else if (L.move === 'springs') { const sp = new T.Group(); body.add(sp); for (let k = 0; k < 4; k++) { const t = add(new T.TorusGeometry(0.16, 0.035, 6, 14), metal, 0, 0.12 + k * 0.1, 0, sp); t.rotation.x = Math.PI / 2; } add(new T.CylinderGeometry(0.3, 0.34, 0.08, 16), dark, 0, 0.04, 0, sp); P.spring = sp; }
  else for (const [x, z] of [[0.42, 0.4], [0.42, -0.4], [-0.42, 0.4], [-0.42, -0.4]]) { const w = add(new T.CylinderGeometry(0.2, 0.2, 0.14, 14), dark, x, 0.2, z); w.rotation.x = Math.PI / 2; P.wheels.push(w); }
  // core
  let topY = lift + 0.3;
  if (L.core === 'dart') { const b = add(new T.ConeGeometry(0.55, 1.8, 3), m1, 0, lift, 0); b.rotation.z = -Math.PI / 2; b.rotation.x = Math.PI / 2; b.scale.set(1, 1, 0.45); topY = lift + 0.2; }
  else if (L.core === 'pod') { add(new T.SphereGeometry(0.42, 14, 10), m1, -0.1, lift, 0).scale.set(1.4, 0.8, 1); add(new T.SphereGeometry(0.22, 12, 8), m2, 0.5, lift - 0.02, 0); for (const z of [0.1, -0.1]) add(new T.SphereGeometry(0.06, 8, 6), glow(0xff5a3a), 0.7, lift + 0.04, z); }
  else if (L.core === 'brick') { add(new T.BoxGeometry(1.15, 0.52, 0.8), m1, 0, lift + 0.08, 0); topY = lift + 0.34; }
  else { add(new T.CylinderGeometry(0.4, 0.4, 0.7, 16), m1, 0, lift + 0.1, 0).rotation.x = Math.PI / 2; add(new T.SphereGeometry(0.15, 10, 8), glow(0xf0d040, 0.9), 0.38, lift + 0.12, 0); topY = lift + 0.45; }
  // shell
  if (L.shell === 'plated') for (const z of [0.42, -0.42]) { const pl = add(new T.BoxGeometry(0.9, 0.3, 0.05), m2, -0.05, lift + 0.05, z); for (const x of [-0.35, 0.3]) add(new T.SphereGeometry(0.035, 6, 4), metal, x, 0.05, z > 0 ? 0.03 : -0.03, pl); }
  else add(new T.BoxGeometry(0.3, 0.32, 0.04), m2, -0.62, topY + 0.1, 0);
  // canopy
  if (L.canopy === 'bubble') add(new T.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow(0x9fe8ff, 0.6), 0.12, topY - 0.04, 0);
  else if (L.canopy === 'visor') add(new T.BoxGeometry(0.1, 0.14, 0.55), glow(0x1a2a3a), 0.5, topY - 0.08, 0);
  else if (L.canopy === 'cage') for (const x of [-0.2, 0.2]) { const t = add(new T.TorusGeometry(0.3, 0.03, 6, 14, Math.PI), metal, x, topY - 0.1, 0); t.rotation.y = Math.PI / 2; }
  // drive
  if (L.drive === 'thruster') { const nz = add(new T.CylinderGeometry(0.14, 0.2, 0.3, 10), dark, -0.85, lift + 0.05, 0); nz.rotation.z = Math.PI / 2; P.glow = add(new T.SphereGeometry(0.17, 10, 8), glow(0x7fd3ff, 0.85), -1.02, lift + 0.05, 0); }
  else if (L.drive === 'turbine') { const tb = add(new T.CylinderGeometry(0.22, 0.22, 0.3, 14), metal, -0.62, topY + 0.05, 0); tb.rotation.z = Math.PI / 2; const bl = new T.Group(); bl.position.set(-0.78, topY + 0.05, 0); body.add(bl); for (let k = 0; k < 4; k++) { const b = add(new T.BoxGeometry(0.03, 0.38, 0.07), dark, 0, 0, 0, bl); b.rotation.x = k * Math.PI / 4; } P.blades = bl; P.glow = add(new T.SphereGeometry(0.1, 8, 6), glow(0xff8a3a, 0.8), -0.82, topY + 0.05, 0); }
  else for (const z of [0.45, -0.45]) { const v = new T.Group(); v.position.set(-0.1, topY, z * 0.9); body.add(v); add(new T.BoxGeometry(0.55, 0.04, 0.42), m2, 0, 0, z * 0.4, v); P.vanes.push({ v, z }); }
  // tool
  if (L.tool === 'plow') { const pw = add(new T.BoxGeometry(0.16, 0.42, 1.0), m2, 0.72, lift - 0.12, 0); pw.rotation.z = 0.35; }
  else if (L.tool === 'cutter') { P.saw = add(new T.CylinderGeometry(0.28, 0.28, 0.04, 16), metal, 0.72, lift, 0); P.saw.rotation.x = Math.PI / 2; for (let k = 0; k < 8; k++) { const tt = add(new T.BoxGeometry(0.06, 0.04, 0.06), dark, Math.cos(k * 0.785) * 0.3, 0, Math.sin(k * 0.785) * 0.3, P.saw); void tt; } }
  else if (L.tool === 'grabber') for (const z of [0.25, -0.25]) { const a = new T.Group(); a.position.set(0.45, lift, z); body.add(a); add(new T.BoxGeometry(0.45, 0.06, 0.06), dark, 0.22, 0, 0, a); add(new T.BoxGeometry(0.08, 0.16, 0.12), m2, 0.46, 0, 0, a); P.arms.push(a); }
  else if (L.tool === 'launcher') { const tu = add(new T.CylinderGeometry(0.09, 0.09, 0.6, 10), dark, 0.1, topY + 0.1, 0.22); tu.rotation.z = Math.PI / 2 - 0.2; }
  if (you) { const r = new T.Mesh(new T.RingGeometry(0.7, 0.8, 28), new T.MeshBasicMaterial({ color: 0xf0a63a, side: T.DoubleSide, transparent: true, opacity: 0.9 })); r.rotation.x = -Math.PI / 2; r.position.y = 0.04; g.add(r); P.ring = r; }
  g.userData.parts = P; return g; }
function animRunner(m, t, moving, air) { const P = m.userData.parts; if (!P) return;
  for (const L of P.legs) L.hip.rotation.y = moving ? Math.sin(t * 14 + L.ph) * 0.45 : 0;
  for (const w of P.wheels) w.rotation.y = moving ? -t * 12 : 0;
  for (const V of P.vanes) V.v.rotation.x = (V.z > 0 ? -1 : 1) * (air ? 0.9 : 0.15);
  for (const h of P.hover) h.material.opacity = 0.55 + Math.sin(t * 9) * 0.3;
  for (const a of P.arms) a.rotation.y = moving ? Math.sin(t * 6) * 0.2 : 0;
  if (P.spring) P.spring.scale.y = moving && !air ? 0.75 + Math.abs(Math.sin(t * 9)) * 0.45 : 1;
  if (P.blades) P.blades.rotation.x = t * (moving ? 30 : 4); if (P.saw) P.saw.rotation.y = t * (moving ? 25 : 3);
  if (P.glow) P.glow.material.opacity = moving ? 0.6 + Math.random() * 0.4 : 0.5; }
function scuff(m, amount) { const P = m.userData.parts; if (!P) return; const k = Math.min(1, amount);   // race wear: darker paint, scorch marks, a tilt (cosmetic)
  for (const mt of P.mats) mt.color.multiplyScalar(1 - 0.35 * k); for (let i = 0; i < Math.round(2 + k * 5); i++) { const s = new T.Mesh(new T.BoxGeometry(0.18 + Math.random() * 0.2, 0.02, 0.14), glow(0x0c0c0c, 0.8)); s.position.set((Math.random() - 0.5) * 1, 0.55 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8); s.rotation.set(Math.random(), Math.random() * 3, Math.random()); P.body.add(s); }
  P.body.rotation.z = 0.06 * k; P.body.rotation.x = -0.05 * k; }
// ---- the course as curves in hull-grid space (the hull model's own frame: 1 a cell, a deck 1.4 high) ----
function curveOf(pts) { const P = [], N = [], cum = [0]; for (const q of pts) { P.push(new T.Vector3(q[0], q[1] * DHT, q[2])); N.push(new T.Vector3(q[3], q[4], q[5]).normalize()); }
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1])); return { P, N, cum, len: cum[cum.length - 1] || 1 }; }
function pointAt(c, f) { f = Math.max(0, Math.min(1, f)); const d = f * c.len; let i = 1; while (i < c.cum.length - 1 && c.cum[i] < d) i++; const a = c.P[i - 1], b = c.P[i] || a, seg = (c.cum[i] - c.cum[i - 1]) || 1, k = Math.max(0, Math.min(1, (d - c.cum[i - 1]) / seg));
  const p = a.clone().lerp(b, k), n = c.N[i - 1].clone().lerp(c.N[i] || c.N[i - 1], k).normalize(), t = b.clone().sub(a); if (t.lengthSq() < 1e-6) t.set(1, 0, 0); t.normalize(); return { p, n, t }; }
function practicePaths(TR) {   // the old practice loop as curves: an oval over a schematic hull
  const N = TR.stretches.length, out = {}, cx = 16, cz = 10, rx = 10, rz = 3.2;
  TR.stretches.forEach((s, i) => { const n = s.ways.length; s.ways.forEach((w, j) => { const off = (j - (n - 1) / 2) * 0.87, pts = [];
    for (let k = 0; k <= 8; k++) { const a = -(i + k / 8) / N * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), tx = -Math.sin(a) * rx, tz = Math.cos(a) * rz, tl = Math.hypot(tx, tz) || 1; pts.push([cx + dx * rx + (-tz / tl) * off * -1, 0, cz + dz * rz + (tx / tl) * off * -1, 0, 1, 0]); }
    out[s.id + '|' + w.id] = pts; }); }); return out; }
function open(o) {   // o: { R, H, HR (engine), me, announce, sound, music, done(result) -> prize info, closed(), wide, shipModel(), figureOf(racer), tip }
  const R = o.R, H = o.H, HR = o.HR, ME = o.me, TR = HR.track ? HR.track(R) : H.tracks.find(t => t.id === R.track), N = TR.stretches.length, WK = H.wayKinds || {};
  const chOf = r => H.chassis.find(c => c.id === r.chassis) || Object.assign({}, H.chassis[0], { id: r.chassis, label: 'Custom runner' }), nameOf = id => (R.racers.find(r => r.id === id) || {}).name || '?';
  const statsOf = r => r.C || (HR.runnerStats ? HR.runnerStats(H, HR.buildOf(H, r)) : chOf(r));
  const el = document.createElement('div'); el.id = 'battle'; el.className = 'hrun' + (o.wide ? ' hrwide' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Hull Running');
  el.innerHTML = `<div class="bwrap">${o.wide ? '<div class="bpanel hrleft" id="hrleft"></div>' : ''}<div class="bstage" id="hrstage"><div class="hrstrip" id="hrstrip" aria-hidden="true"></div><div class="hrhud" id="hrhud" aria-hidden="true"></div><div class="hrcount" id="hrcount" aria-hidden="true"></div><div class="hrreplay" id="hrreplay" aria-hidden="true">REPLAY</div>
    <div class="hrcams" role="group" aria-label="Camera"><button class="btn small" data-hrcam="auto" aria-pressed="true">🎬 Director</button><button class="btn small" data-hrcam="me" aria-pressed="false">🎥 Follow me</button><button class="btn small" data-hrcam="lead" aria-pressed="false">🏁 Leader</button><button class="btn small" data-hrcam="top" aria-pressed="false">🗺 Whole ship</button><button class="btn small" id="hrrepl" aria-pressed="true" title="Instant replays of big moments">📺 Replays on</button></div><div class="bcap" id="hrcap" aria-live="polite"></div></div><div class="bpanel" id="hrpanel"></div></div>`;
  document.body.appendChild(el); document.body.classList.add('inbattle');
  const st = { anim: null, skip: false, plan: { throttle: 'push', way: null, move: '' }, closing: false, seen: 0, ahead: -1, cam: 'auto', what: [], err: '', replays: !reduced(), last: null, wayOf: {}, focus: null };
  // ---- 3D ----
  let V = null;
  if (T && root.V3D && root.V3D.ok) try {
    const host = el.querySelector('#hrstage'), cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'; host.prepend(cv);
    const r3 = new T.WebGLRenderer({ canvas: cv, antialias: true }); r3.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); r3.setClearColor(0x04050a);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, 0.1, 3000); scene.add(new T.AmbientLight(0xb8c4ff, 0.6)); const sun = new T.DirectionalLight(0xfff0d8, 1.05); sun.position.set(-40, 60, 25); scene.add(sun); const sun2 = new T.DirectionalLight(0x8fb8ff, 0.45); sun2.position.set(30, -50, -20); scene.add(sun2); scene.add(new T.HemisphereLight(0x8fb8ff, 0x302418, 0.35));
    { const g = new T.BufferGeometry(), n = 1100, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 3.14, rr = 900; p[i * 3] = Math.cos(a) * Math.sin(b) * rr; p[i * 3 + 1] = Math.cos(b) * rr; p[i * 3 + 2] = Math.sin(a) * Math.sin(b) * rr; } g.setAttribute('position', new T.BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.5, sizeAttenuation: false }))); }
    const planet = new T.Mesh(new T.SphereGeometry(160, 32, 20), lam(0x3a5a8a)); planet.position.set(-260, -220, -420); scene.add(planet);
    const world = new T.Group(); world.scale.setScalar(SC); scene.add(world);
    const W2 = v => world.localToWorld(v.clone());   // grid space → world
    // the hull: the real ship's model, or the practice loop's schematic hull
    let shipObj = null; try { shipObj = o.shipModel ? o.shipModel() : null; } catch (e) { console.warn('hull running ship model:', e); }
    const blinkers = [], nozzles = [];
    if (shipObj) { shipObj.position.set(0, 0, 0); world.add(shipObj); }
    else { const hm = lam(0x5e6266), hd = lam(0x3c4044), hb = new T.Mesh(new T.BoxGeometry(28, 1.6, 10), hm); hb.position.set(16, -0.82, 10); world.add(hb);
      for (let i = 3; i <= 29; i += 1.33) { const l = new T.Mesh(new T.BoxGeometry(0.04, 0.02, 10), hd); l.position.set(i, -0.01, 10); world.add(l); }
      for (const z of [7.3, 10, 12.7]) { const nz = new T.Mesh(new T.CylinderGeometry(0.73, 1, 1.33, 16, 1, true), lam(0x2a2c30)); nz.rotation.z = Math.PI / 2; nz.position.set(1.4, -0.5, z); world.add(nz); const fl = new T.Mesh(new T.ConeGeometry(0.66, 2.3, 16, 1, true), glow(0x7fb8ff, 0.45)); fl.rotation.z = Math.PI / 2; fl.position.set(-0.3, -0.5, z); world.add(fl); nozzles.push(fl); }
      for (let i = 0; i < 14; i++) { const b = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), glow(i % 2 ? 0xff4a4a : 0x5aff8a)); b.position.set(3.3 + i * 1.93, 0.05, i % 2 ? 14.9 : 5.1); world.add(b); blinkers.push({ b, ph: i * 0.7 }); } }
    // the course: every route as a curve on the hull
    const PP = TR.stretches[0].ways[0].path ? null : practicePaths(TR);
    const curves = {}; for (const s of TR.stretches) for (const w of s.ways) curves[s.id + '|' + w.id] = curveOf(PP ? PP[s.id + '|' + w.id] : w.path);
    const box = new T.Box3(); for (const k in curves) for (const p of curves[k].P) box.expandByPoint(p); const centre = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
    // a route drawn as a flat ribbon on the plating, with chevrons when it's yours
    const ribbon = (c, wdt, col, lift) => { const pos = [], idx = []; const n = Math.max(2, Math.ceil(c.len * 3)); for (let i = 0; i <= n; i++) { const q = pointAt(c, i / n), side = q.t.clone().cross(q.n).normalize().multiplyScalar(wdt / 2), up = q.n.clone().multiplyScalar(lift);
        const a = q.p.clone().add(up).add(side), b = q.p.clone().add(up).sub(side); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); };
    const ways = {}; TR.stretches.forEach((s, si) => s.ways.forEach(w => { const key = s.id + '|' + w.id, c = curves[key], K = WK[w.kind] || {}, col = new T.Color(K.color || '#8a929a');
      const rib = ribbon(c, 0.62, col, 0.04), edge = ribbon(c, 0.08, col.clone().lerp(new T.Color(0xffffff), 0.4), 0.06); world.add(rib); world.add(edge);
      const chev = []; for (let k = 0; k < 5; k++) { const cm = new T.Mesh(new T.ConeGeometry(0.16, 0.3, 3), glow(col.getHex(), 0)); world.add(cm); chev.push(cm); }
      ways[key] = { s, si, w, c, rib, edge, chev, col, flags: null, tag: null }; }));
    const course = ribbon(curveOf(TR.stretches.flatMap(s => (PP ? PP[s.id + '|' + s.ways[0].id] : s.ways[0].path))), 0.12, 0xffffff, 0.02); course.material.opacity = 0.16; world.add(course);
    { const c0 = curves[TR.stretches[0].id + '|' + TR.stretches[0].ways[0].id], q = pointAt(c0, OFF), side = q.t.clone().cross(q.n).normalize(); for (let k = -4; k <= 4; k++) { const sq = new T.Mesh(new T.BoxGeometry(0.16, 0.02, 0.16), glow((k + 4) % 2 ? 0x111111 : 0xffffff)); sq.position.copy(q.p).add(side.clone().multiplyScalar(k * 0.16)).add(q.n.clone().multiplyScalar(0.05)); sq.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.n); world.add(sq); } }
    // ship parts working as hazards
    const hazards = []; TR.stretches.forEach(s => s.ways.forEach(w => (w.hazards || []).forEach(h => { const q = pointAt(curves[s.id + '|' + w.id], h.at || 0.5), side = q.t.clone().cross(q.n).normalize(), at = q.p.clone().add(side.clone().multiplyScalar(0.55)), g = new T.Group(); g.position.copy(at); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.n); world.add(g);
      const add = (geo, m, x, y, z) => { const ob = new T.Mesh(geo, m); ob.position.set(x, y, z); g.add(ob); return ob; }; const H0 = { s, w, h, g, q, at, side, warn: null, drones: [] };
      if (h.anim === 'steam') { add(new T.CylinderGeometry(0.16, 0.2, 0.08, 10), lam(0x4a3a30), 0, 0.04, 0); add(new T.BoxGeometry(0.28, 0.01, 0.04), glow(0xff6a3a, 0.6), 0, 0.09, 0); }
      else if (h.anim === 'turret' || h.anim === 'blast') { add(new T.CylinderGeometry(0.14, 0.18, 0.14, 10), lam(0x3a3e44), 0, 0.07, 0); const b = add(new T.BoxGeometry(0.34, 0.05, 0.05), lam(0x22252a), 0.15, 0.18, 0); H0.barrel = b; }
      else if (h.anim === 'zap') { add(new T.CylinderGeometry(0.05, 0.1, 0.5, 8), lam(0x6a7a8a), 0, 0.25, 0); H0.orb = add(new T.SphereGeometry(0.1, 10, 8), glow(0x7fd3ff, 0.9), 0, 0.52, 0); }
      else if (h.anim === 'drones') for (let k = 0; k < 3; k++) H0.drones.push(add(new T.SphereGeometry(0.07, 8, 6), glow(0xd0ffe0, 0.95), 0, 0.6, 0));
      else if (h.anim === 'tractor') { H0.beam = add(new T.ConeGeometry(0.5, 1.6, 16, 1, true), glow(0x5aff8a, 0.12), 0, 0.8, 0); H0.beam.rotation.x = Math.PI; }
      else if (h.anim === 'glare') H0.lamp = add(new T.SphereGeometry(0.12, 10, 8), glow(0xfffbe0, 0.9), 0, 0.35, 0);
      hazards.push(H0); })));
    // breakable pieces: intact, damaged (tilted, sparking), rubble (debris on the route)
    const pieces = {}; TR.stretches.forEach(s => s.ways.forEach(w => (w.pieces || []).forEach(pc => { const q = pointAt(curves[s.id + '|' + w.id], pc.at || 0.5), side = q.t.clone().cross(q.n).normalize(), g = new T.Group(); g.position.copy(q.p).add(side.clone().multiplyScalar(0.42)); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.n); world.add(g);
      const add = (geo, m, x, y, z) => { const ob = new T.Mesh(geo, m); ob.position.set(x, y, z); g.add(ob); return ob; }, body = new T.Group(); g.add(body);
      const addB = (geo, m, x, y, z) => { const ob = new T.Mesh(geo, m); ob.position.set(x, y, z); body.add(ob); return ob; };
      if (pc.id === 'mast') { addB(new T.CylinderGeometry(0.04, 0.07, 1.3, 8), lam(0x8a9aa8), 0, 0.65, 0); addB(new T.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, 1.2), lam(0xc8d0d8), 0, 1.3, 0); }
      else if (pc.id === 'solar') { addB(new T.BoxGeometry(0.06, 0.5, 0.06), lam(0x8a9aa8), 0, 0.25, 0); const p2 = addB(new T.BoxGeometry(0.7, 0.03, 0.45), lam(0x1c3a6a), 0, 0.52, 0); p2.rotation.z = 0.3; }
      else if (pc.id === 'cargo') { for (let k = 0; k < 3; k++) addB(new T.BoxGeometry(0.3, 0.26, 0.3), lam([0xb5562b, 0x4f7fa8, 0xe3b23c][k]), (k - 1) * 0.12, 0.13 + (k === 1 ? 0.26 : 0), k === 1 ? 0 : 0.05); }
      else if (pc.id === 'hatch') { addB(new T.BoxGeometry(0.5, 0.12, 0.5), lam(0x6a6e72), 0, 0.06, 0); addB(new T.BoxGeometry(0.06, 0.06, 0.4), lam(0xe3b23c), 0, 0.14, 0); }
      else { for (const x of [-0.3, 0.3]) addB(new T.BoxGeometry(0.06, 0.8, 0.06), lam(0x8a9aa8), x, 0.4, 0); addB(new T.BoxGeometry(0.66, 0.06, 0.08), lam(0xe3b23c), 0, 0.8, 0); }
      const debris = new T.Group(); debris.visible = false; g.add(debris); for (let k = 0; k < 6; k++) { const d = add(new T.BoxGeometry(0.1 + Math.random() * 0.12, 0.05 + Math.random() * 0.06, 0.1 + Math.random() * 0.1), lam(0x4a4e52), 0, 0, 0); debris.add(d); d.position.set((Math.random() - 0.5) * 0.9 - 0.42 + Math.random() * 0.2, 0.04, (Math.random() - 0.5) * 0.5); d.rotation.set(Math.random(), Math.random() * 3, Math.random()); }
      pieces[pc.uid] = { pc, g, body, debris, state: 'intact', q }; })));
    const setPiece = (uid, state, burst) => { const P = pieces[uid]; if (!P) return; P.state = state; P.body.visible = state !== 'rubble'; P.debris.visible = state === 'rubble'; P.body.rotation.z = state === 'damaged' ? 0.45 : 0;
      P.body.traverse(x => { if (x.material && x.material.color) x.material.color.multiplyScalar(state === 'intact' ? 1 : 0.8); });
      if (burst) { const wp = W2(P.g.position.clone()); fx.spark(wp, 0xffd060, 22); fx.puff(wp, 0x6a6a6a, 8, 2, 0.5); if (state === 'rubble') fx.ring(wp, 0xff8a3a); } };
    for (const uid in pieces) if (R.pieces[uid] && R.pieces[uid].state !== 'intact') setPiece(uid, R.pieces[uid].state);
    // particles: puffs, sparks, projectiles, rings, beams, floating icons (world space)
    const FX = []; const puffM = col => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false });
    const fx = {
      puff(pos, col, n, up, size) { if (reduced()) return; for (let k = 0; k < (n || 6); k++) { const m = new T.Mesh(new T.SphereGeometry((size || 0.3) * (0.6 + Math.random() * 0.6), 8, 6), puffM(col)); m.position.copy(pos); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5) * 2, (up || 1.5) * (0.5 + Math.random()), (Math.random() - 0.5) * 2), life: 1 + Math.random() * 0.6, age: 0, grow: 1.1 }); } },
      jet(pos, dir, col, n, speed, size) { if (reduced()) return; for (let k = 0; k < (n || 6); k++) { const m = new T.Mesh(new T.SphereGeometry((size || 0.25) * (0.6 + Math.random() * 0.6), 8, 6), puffM(col)); m.position.copy(pos); scene.add(m); FX.push({ m, v: dir.clone().multiplyScalar((speed || 6) * (0.6 + Math.random() * 0.6)).add(new T.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5))), life: 0.8 + Math.random() * 0.4, age: 0, grow: 1.4 }); } },
      spark(pos, col, n) { if (reduced()) return; for (let k = 0; k < (n || 10); k++) { const m = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.08), glow(col || 0xffd060, 1)); m.position.copy(pos); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8), life: 0.5 + Math.random() * 0.4, age: 0, g: 9 }); } },
      ring(pos, col, big) { const m = new T.Mesh(new T.RingGeometry(0.3, 0.55, 28), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })); m.position.copy(pos); m.lookAt(cam.position); scene.add(m); FX.push({ m, life: reduced() ? 0.6 : 0.8, age: 0, ring: big || 6 }); },
      proj(from, toObj, col, shape, n) { for (let k = 0; k < (n || 1); k++) { const m = new T.Mesh(shape === 'net' ? new T.TorusGeometry(0.4, 0.05, 6, 12) : shape === 'bomb' ? new T.SphereGeometry(0.2, 8, 6) : shape === 'rock' ? new T.DodecahedronGeometry(0.9) : new T.BoxGeometry(0.3, 0.1, 0.1), shape === 'rock' ? lam(0x6a5a4a) : glow(col)); m.position.copy(from); scene.add(m); FX.push({ m, from: from.clone(), to: toObj, life: shape === 'rock' ? 0.9 : 0.55 + k * 0.08, age: -k * 0.06, arc: shape === 'bomb' ? 1.5 : shape === 'rock' ? 0 : 0.4, trail: shape === 'rock' }); } },
      beam(a, bObj, col, life, jag) { const pts = []; const b = bObj.isVector3 ? bObj : bObj.position; const n = jag ? 8 : 2; for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); if (jag && i && i < n) p.add(new T.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9)); pts.push(p); }
        const m = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: col, transparent: true, opacity: 1 })); scene.add(m); FX.push({ m, life: life || 0.5, age: 0, fade: 1 }); },
      icon(obj, text, col) { const s = label(text, col); s.scale.set(2.6, 0.65, 1); scene.add(s); const stack = FX.filter(F => F.follow === obj).length; FX.push({ m: s, follow: obj, life: 2.2, age: 0, rise: 1, dy: stack * 0.95 }); },
      sphere(pos, col, r, life, grow) { const m = new T.Mesh(new T.SphereGeometry(r, 18, 12), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false })); m.position.copy(pos); scene.add(m); FX.push({ m, life, age: 0, ring: grow || 0, sph: 1 }); return m; },
      follow(obj, mesh, life) { scene.add(mesh); FX.push({ m: mesh, stick: obj, life, age: 0, fade: 1 }); } };
    const tickFx = dt => { for (let i = FX.length - 1; i >= 0; i--) { const F = FX[i]; F.age += dt; if (F.age < 0) continue; const k = F.age / F.life;
        if (k >= 1) { scene.remove(F.m); if (F.m.geometry) F.m.geometry.dispose(); FX.splice(i, 1); continue; }
        if (F.to) { const tp = (F.to.isVector3 ? F.to : F.to.position).clone(); tp.y += 0.5; F.m.position.lerpVectors(F.from, tp, k); F.m.position.y += Math.sin(k * Math.PI) * F.arc; F.m.rotation.y += dt * 10; if (F.trail && Math.random() < 0.6) fx.puff(F.m.position.clone(), 0xff9a3a, 1, 0.3, 0.4); continue; }
        if (F.follow) { F.m.position.copy(F.follow.position); F.m.position.add(cam.up.clone().multiplyScalar(2.6 + (F.dy || 0) + k * 1.2)); F.m.material.opacity = 1 - Math.max(0, k - 0.7) / 0.3; continue; }
        if (F.stick) { F.m.position.copy(F.stick.position); if (F.m.material) F.m.material.opacity = 0.5 * Math.min(1, (1 - k) * 4); continue; }
        if (F.ring) { F.m.scale.setScalar(1 + k * F.ring); F.m.material.opacity = (F.sph ? 0.45 : 0.9) * (1 - k); continue; }
        if (F.fade) { if (F.m.material) F.m.material.opacity = Math.min(1, (1 - k) * 3); continue; }
        if (F.v) { if (F.g) F.v.y -= F.g * dt; F.m.position.addScaledVector(F.v, dt); if (F.grow) F.m.scale.setScalar(1 + k * F.grow); F.m.material.opacity = 0.7 * (1 - k); } } };
    // runners and their name tags
    const meshes = {}, tags = {}; R.racers.forEach(r => { const C = chOf(r), X = statsOf(r), m = runnerModel(Object.assign({}, X, { colors: C.colors || X.colors }), r.id === ME); m.scale.setScalar(0.95); scene.add(m); meshes[r.id] = m;
      const tg = label((r.id === ME ? '★ ' : '') + (SHAPE[C.id] || '◇') + ' ' + r.name.split(' ')[0], (C.colors || ['#ccc'])[0]); tg.scale.set(1.5, 0.38, 1); scene.add(tg); tags[r.id] = tg; });
    const pos = {}; R.racers.forEach((r, i) => { pos[r.id] = { u: r.u, side0: ((i % 3) - 1) * 0.26, side: ((i % 3) - 1) * 0.26, hop: 0, spin: 0, moving: false, air: false, roll: 0, wall: 0 }; });
    const wayAt = (id, si) => { const s = TR.stretches[si], mine = st.wayOf[id] || {}; let k = mine[s.id]; if (!s.ways.some(w => w.id === k)) { const pk = mine[TR.stretches[(si - 1 + N) % N].id]; k = s.ways.some(w => w.id === pk) && !s.ways.find(w => w.id === pk).needs ? pk : s.ways[0].id; } return s.id + '|' + k; };
    const frameOf = (id, u) => { const uu = (((u + OFF) % N) + N) % N, si = Math.floor(uu), f = uu - si, c = curves[wayAt(id, si)]; let q = pointAt(c, f);
      if (f < 0.15) { const pc = curves[wayAt(id, (si - 1 + N) % N)], e = pointAt(pc, 1), k = f / 0.15, s2 = k * k * (3 - 2 * k); q = { p: e.p.clone().lerp(q.p, s2), n: e.n.clone().lerp(q.n, s2).normalize(), t: e.t.clone().lerp(q.t, s2).normalize() }; }
      return q; };
    const tmpM = new T.Matrix4(), world3 = {};
    const place = id => { const P = pos[id], m = meshes[id], q = frameOf(id, P.u), side = q.t.clone().cross(q.n).normalize(); const gp = q.p.clone().add(side.clone().multiplyScalar(P.side)).add(q.n.clone().multiplyScalar(0.05 + P.hop / SC));
      const wp = W2(gp); m.position.copy(wp); tmpM.makeBasis(q.t, q.n, q.t.clone().cross(q.n).normalize()); m.quaternion.setFromRotationMatrix(tmpM); if (P.spin) m.rotateY(P.spin); if (P.roll) m.rotateX(P.roll);
      tags[id].position.copy(wp).add(q.n.clone().multiplyScalar(1.9)); world3[id] = { p: wp, n: q.n, t: q.t, side }; };
    // the camera: director, follow, leader, whole ship; drag to look around (it eases back)
    const C = { p: new T.Vector3(centre.x * SC, centre.y * SC + 40, centre.z * SC + 60), l: W2(centre), up: new T.Vector3(0, 1, 0) }, free = { yaw: 0, pitch: 0, zoom: 1, t: 0, drag: null };
    const shot = (id, kind) => { const F = world3[id]; if (!F) return null; const p = F.p, t = F.t, n = F.n, sd = F.side;
      if (kind === 'side') return { p: p.clone().add(sd.clone().multiplyScalar(10)).add(n.clone().multiplyScalar(5)).add(t.clone().multiplyScalar(-3)), l: p.clone(), up: n };
      if (kind === 'front') return { p: p.clone().add(t.clone().multiplyScalar(11)).add(n.clone().multiplyScalar(4.5)).add(sd.clone().multiplyScalar(3)), l: p.clone(), up: n };
      return { p: p.clone().add(t.clone().multiplyScalar(-12)).add(n.clone().multiplyScalar(6.5)).add(sd.clone().multiplyScalar(2)), l: p.clone().add(t.clone().multiplyScalar(5)).add(n.clone().multiplyScalar(0.6)), up: n }; };
    const camGoal = () => { const calm = reduced();
      if (st.podium) return st.podium.cam();
      if (st.cam === 'top' && !st.focus) return { p: W2(centre).add(new T.Vector3(size * SC * 0.25, size * SC * 0.75, size * SC * 0.7)), l: W2(centre), up: new T.Vector3(0, 1, 0) };
      let id = ME, kind = 'chase'; if (st.focus && (st.cam === 'auto' || st.focus.replay)) { id = st.focus.id; kind = st.focus.kind || 'side'; } else if (st.cam === 'lead') id = HR.standings(R)[0].id; else if (st.cam === 'auto' && st.intro) { id = st.intro.id; kind = st.intro.kind; }
      const G = shot(id, kind) || { p: C.p, l: C.l, up: C.up }; if (calm) G.up = new T.Vector3(0, 1, 0); return G; };
    const applyFree = G => { if (!free.yaw && !free.pitch && free.zoom === 1) return G; const off = G.p.clone().sub(G.l); off.applyAxisAngle(G.up.clone().normalize(), free.yaw); const right = off.clone().cross(G.up).normalize(); off.applyAxisAngle(right, free.pitch); off.multiplyScalar(free.zoom); return { p: G.l.clone().add(off), l: G.l, up: G.up }; };
    cv.addEventListener('pointerdown', e => { free.drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
    cv.addEventListener('pointermove', e => { if (!free.drag) return; free.yaw -= (e.clientX - free.drag.x) * 0.008; free.pitch = Math.max(-1.2, Math.min(1.2, free.pitch - (e.clientY - free.drag.y) * 0.006)); free.drag = { x: e.clientX, y: e.clientY }; free.t = performance.now(); });
    const endDrag = () => { free.drag = null; free.t = performance.now(); }; cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('wheel', e => { e.preventDefault(); free.zoom = Math.max(0.4, Math.min(3, free.zoom * (e.deltaY > 0 ? 1.1 : 0.9))); free.t = performance.now(); }, { passive: false });
    const sizeF = () => { const w = host.clientWidth, h = host.clientHeight; r3.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
    sizeF(); root.addEventListener('resize', sizeF);
    let raf = 0, last = performance.now(), clock = 0, ambT = 0;
    const frame = () => { raf = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; const calm = reduced();
      if (!st.podium) for (const id in pos) { place(id); animRunner(meshes[id], clock, pos[id].moving && !calm, pos[id].air); }
      else st.podium.tick(dt, clock);
      if (!free.drag && now - free.t > 2500 && (free.yaw || free.pitch || free.zoom !== 1)) { const e = calm ? 1 : Math.min(1, dt * 2); free.yaw -= free.yaw * e; free.pitch -= free.pitch * e; free.zoom += (1 - free.zoom) * e; if (Math.abs(free.yaw) < 0.002 && Math.abs(free.pitch) < 0.002) { free.yaw = 0; free.pitch = 0; free.zoom = 1; } }
      const G = applyFree(camGoal()), k = calm || st.cut ? 1 : Math.min(1, dt * 3.2); st.cut = false; C.p.lerp(G.p, k); C.l.lerp(G.l, k); C.up.lerp(G.up, Math.min(1, k * 0.8)).normalize(); cam.up.copy(C.up); cam.position.copy(C.p); cam.lookAt(C.l);
      if (!calm) { for (const B of blinkers) B.b.visible = Math.sin(clock * 3 + B.ph) > -0.2; for (const n of nozzles) n.scale.set(1, 1 + Math.sin(clock * 20) * 0.08, 1);
        for (const H0 of hazards) { if (H0.drones.length) H0.drones.forEach((d, i) => { const a = clock * 1.6 + i * 2.1; d.position.set(Math.cos(a) * 0.7, 0.6 + Math.sin(a * 2) * 0.1, Math.sin(a) * 0.7); }); if (H0.beam) H0.beam.material.opacity = 0.08 + Math.abs(Math.sin(clock * 2)) * 0.1; if (H0.barrel) H0.barrel.parent.rotation.y = Math.sin(clock * 0.8 + H0.at.x) * 0.9; if (H0.orb) H0.orb.material.opacity = 0.5 + Math.random() * 0.5;
          if (H0.warn) { H0.warn.material.opacity = 0.45 + Math.sin(clock * 8) * 0.35; H0.warn.scale.setScalar(1 + Math.sin(clock * 4) * 0.12); } }
        ambT -= dt; if (ambT < 0) { ambT = 0.3; const H0 = hazards[Math.floor(Math.random() * hazards.length)]; if (H0 && (H0.h.anim === 'steam' || H0.h.anim === 'wash')) { const wp = W2(H0.at.clone().add(H0.q.n.clone().multiplyScalar(0.1))); if (H0.h.anim === 'steam') fx.puff(wp, 0xe8f0ff, 2, 1.2, 0.25); else fx.jet(wp, new T.Vector3(-1, 0, 0), 0x9fb8ff, 2, 5, 0.25); } }
        for (const key in ways) { const Wy = ways[key]; if (!Wy.chev[0].material.opacity) continue; Wy.chev.forEach((c, i) => { const q = pointAt(Wy.c, ((clock * 0.35 + i / Wy.chev.length) % 1)); c.position.copy(q.p).add(q.n.clone().multiplyScalar(0.12)); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.t); }); } }
      tickFx(dt); r3.render(scene, cam); };
    frame();
    // the stretch you're planning: its routes lit up, yours brightest, claims flagged, crates, hazard warnings
    const highlight = (si, mine) => { const s = TR.stretches[((si % N) + N) % N], cl = HR.claims(R), cr = R.crates[s.id] || {}, pv = HR.preview(R, ME), pw = {}; for (const w of pv.ways) pw[w.id] = w;
      for (const key in ways) { const Wy = ways[key], on = Wy.s === s, sel = on && mine === Wy.w.id, lk = on && pw[Wy.w.id] && pw[Wy.w.id].locked; Wy.rib.material.color.set(sel ? 0xf0a63a : Wy.col); Wy.rib.material.opacity = sel ? 0.8 : on ? (lk ? 0.14 : 0.4) : 0; Wy.edge.material.opacity = on ? (lk ? 0.25 : 0.9) : 0; Wy.chev.forEach(c => { c.material.opacity = sel ? 0.95 : 0; c.material.color.set(sel ? 0xfff0c0 : Wy.col); });
        if (Wy.flags) { world.remove(Wy.flags); Wy.flags = null; } if (!on) continue; const fl = new T.Group(); world.add(fl); Wy.flags = fl; const who = (cl[Wy.w.id] || []).filter(x => x !== ME);
        const q0 = pointAt(Wy.c, 0.08), sd = q0.t.clone().cross(q0.n).normalize();
        who.forEach((rid, k) => { const r = R.racers.find(x => x.id === rid), pole = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.6, 6), lam(0xdddddd)), flag = new T.Mesh(new T.BoxGeometry(0.22, 0.14, 0.01), lam((chOf(r).colors || ['#ccc'])[0])); const base = q0.p.clone().add(sd.clone().multiplyScalar(0.36)).add(q0.t.clone().multiplyScalar(k * 0.3));
          pole.position.copy(base).add(q0.n.clone().multiplyScalar(0.3)); pole.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q0.n); fl.add(pole); flag.position.copy(base).add(q0.n.clone().multiplyScalar(0.55)).add(q0.t.clone().multiplyScalar(0.1)); flag.quaternion.copy(pole.quaternion); fl.add(flag); });
        const qm = pointAt(Wy.c, 0.5), tg = label(((WK[Wy.w.kind] || {}).icon || '') + ' ' + Wy.w.label + (lk ? ' 🔒' : who.length >= (Wy.w.room || 2) ? ' FULL' : ''), sel ? '#f0a63a' : lk ? '#777' : '#' + Wy.col.getHexString()); tg.scale.set(0.62, 0.155, 1); tg.position.copy(qm.p).add(qm.n.clone().multiplyScalar(0.9)); fl.add(tg);
        if (cr[Wy.w.id]) { const crate = new T.Mesh(new T.BoxGeometry(0.24, 0.24, 0.24), lam(0x3a8a5a)), q = pointAt(Wy.c, 0.62); crate.position.copy(q.p).add(q.n.clone().multiplyScalar(0.2)); crate.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.n); fl.add(crate); Wy.crate = crate; } else Wy.crate = null; }
      for (const H0 of hazards) { if (H0.warn) { H0.g.remove(H0.warn); H0.warn = null; } if (H0.s !== s || !HR.hazardNow || !HR.hazardNow(R, H0.h)) continue; const ring = new T.Mesh(new T.RingGeometry(0.45, 0.6, 24), new T.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; H0.g.add(ring); H0.warn = ring; } };
    // a hazard going off, at its part and (if it caught someone) at the runner
    const fireHazard = (H0, victim) => { const wp = W2(H0.at.clone()), n = H0.q.n.clone(), up = wp.clone().add(n.clone().multiplyScalar(0.8)), a = H0.h.anim, tgt = victim ? victim.position : wp.clone().add(H0.q.t.clone().multiplyScalar(1.5));
      if (a === 'steam') { fx.jet(wp, n, 0xffe8d8, 14, 7, 0.35); } else if (a === 'turret') { fx.proj(up, victim || { position: tgt }, 0xff5a3a, 'bolt', 4); } else if (a === 'blast') { fx.proj(up, victim || { position: tgt }, 0xffd060, 'bomb', 1); setTimeout(() => { fx.puff(tgt.clone(), 0xff8a3a, 8, 2, 0.5); fx.spark(tgt.clone(), 0xffd060, 14); }, 500); }
      else if (a === 'zap') { for (let k = 0; k < 3; k++) fx.beam(up.clone(), victim || tgt, 0x9fe8ff, 0.35, true); } else if (a === 'drones') { fx.spark(tgt.clone(), 0xd0ffe0, 10); } else if (a === 'tractor') { fx.beam(up.clone(), victim || tgt, 0x5aff8a, 0.9, false); fx.ring(tgt.clone(), 0x5aff8a); }
      else if (a === 'glare') { fx.sphere(up.clone(), 0xfffbe0, 0.8, 0.5, 5); } else if (a === 'wash') { fx.jet(wp, new T.Vector3(-1, 0, 0), 0xff9ad0, 14, 9, 0.4); } };
    V = { pos, meshes, fx, world3, highlight, setPiece, pieces, hazards, fireHazard, ways, curves, W2, scene, cam, shot, world, centre: W2(centre), sizeW: size * SC, cut: () => { st.cut = true; },
      dispose: () => { cancelAnimationFrame(raf); root.removeEventListener('resize', sizeF); r3.dispose(); try { r3.forceContextLoss(); } catch (e) {} } };
  } catch (e) { console.warn('hull running 3D:', e); V = null; }
  const cap = t => { const c = el.querySelector('#hrcap'); if (c) c.textContent = t; };
  el.querySelectorAll('[data-hrcam]').forEach(b => b.onclick = () => { st.cam = b.dataset.hrcam; el.querySelectorAll('[data-hrcam]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (V) V.cut(); });
  { const rb = el.querySelector('#hrrepl'); const setR = () => { rb.setAttribute('aria-pressed', String(st.replays)); rb.textContent = st.replays ? '📺 Replays on' : '📺 Replays off'; }; setR(); rb.onclick = () => { st.replays = !st.replays; setR(); }; }
  // ---- the race strip and the big display: places, lap, items (also in the side panels as text) ----
  function strip() { const s = el.querySelector('#hrstrip'); if (!s) return; s.innerHTML = TR.stretches.map((x, i) => `<span class="hrtick" style="left:${i / N * 100}%"><b>${esc((WK[x.ways[0].kind] || {}).icon || '')}</b></span>`).join('') +
    R.racers.map(r => { const C = chOf(r), u = (V ? V.pos[r.id].u : r.u) + OFF, f = ((u % N) + N) % N / N; return `<span class="hrdot${r.id === ME ? ' me' : ''}" style="left:${f * 100}%;color:${(C.colors || ['#ccc'])[0]}">${SHAPE[C.id] || '◇'}</span>`; }).join(''); }
  function hud() { const h = el.querySelector('#hrhud'); if (!h) return; const me = R.racers.find(r => r.id === ME), live = HR.standings(R), pos = live.indexOf(me) + 1, W = id => id && (H.weapons || []).find(w => w.id === id);
    const slot = id => { const w = W(id); return `<span class="hrslot${w ? '' : ' empty'}">${w ? esc(w.icon) : ''}</span>`; };
    h.innerHTML = R.done ? '' : `<div class="hrbig"><b>${pos}</b><small>${esc(ord(pos).replace(/\d+/, ''))}</small><span>/${R.racers.length}</span></div><div class="hrlap">LAP ${Math.min(R.lap, R.laps)}<small>/${R.laps}</small></div><div class="hrslots">${slot(me.item)}${slot(me.item2)}</div>`; }
  const stripIv = setInterval(() => { if (!st.closing) { strip(); hud(); } }, 250);
  // ---- the stretch plays out (and replays) ----
  const notable = ev => { let best = null; const sc = (e, k, text, kind, at) => { const v = k + (e.id === ME ? 2 : 0); if (!best || v > best.v) best = { id: e.id, v, text, kind, at }; };
    for (const e of ev) { if (e.wreck) sc(e, 5, nameOf(e.id) + ' wrecks the track', 'side', 0.35); if (e.mishap || e.spin) sc(e, 4, nameOf(e.id) + ': ' + e.cause, 'side', 0.5); if (e.hitBy.some(h => !h.blocked)) sc(e, 3.5, nameOf(e.id) + ' is hit', 'front', 0.42); if (e.hazHits.length) sc(e, 3, nameOf(e.id) + ': ' + e.hazHits[0].label.toLowerCase(), 'side', e.hazHits[0].at || 0.4); if (e.warp || (e.fire === 'tow_hook' && e.target)) sc(e, 4, nameOf(e.id) + (e.warp ? ' warp-jumps' : ' slingshots past'), 'chase', 0.35); }
    if (ev.event) for (const e of ev) if (e.hazHits.some(h => h.id === 'meteors' || h.id === 'raiders')) sc(e, 4.5, ev.event.kind === 'meteors' ? 'Meteor strike!' : 'Raiders!', 'side', 0.4);
    return best && best.v >= 3 ? best : null; };
  function play(ev, opt) { opt = opt || {}; return new Promise(res => { const si = ev.si != null ? ev.si : (R.stretchNo - 1) % N, s = TR.stretches[si], replay = !!opt.replay;
    if (!replay) for (const e of ev) (st.wayOf[e.id] = st.wayOf[e.id] || {})[s.id] = e.way;
    if (!V || reduced() || st.skip) { if (V) { for (const e of ev) { const P = V.pos[e.id]; P.u = e.u1; P.hop = 0; P.spin = 0; P.roll = 0; P.moving = false; } for (const x of ev.pieces || []) V.setPiece(x.uid, x.state); V.highlight(R.si, st.plan.way); } return res(); }
    const from = opt.from || 0, to = opt.to || 1, dur = opt.dur || 6500, t0 = performance.now(), did = {}, M = id => V.meshes[id], posOf = id => M(id).position.clone(), top = notable(ev);
    for (const e of ev) did[e.id] = {}; let didEv = false, didPc = false, didHz = false;
    if (replay) { for (const x of ev.pieces || []) if (x.prev) V.setPiece(x.uid, x.prev); st.focus = { id: opt.focus, kind: opt.kind || 'side', replay: true }; V.cut(); el.querySelector('#hrreplay').classList.add('on'); }
    const step = () => { const kr = Math.min(1, (performance.now() - t0) / dur), k = from + (to - from) * kr;
      if (!replay && st.cam === 'auto') { if (top && k > top.at - 0.12 && k < top.at + 0.22) { if (!st.focus || st.focus.id !== top.id) { st.focus = { id: top.id, kind: top.kind }; cap('🎬 ' + top.text); } } else if (st.focus && !st.focus.replay) st.focus = null; }
      for (const e of ev) { const P = V.pos[e.id], D0 = did[e.id], ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; P.moving = kr < 1; P.u = e.u0 + (e.u1 - e.u0) * ease;
        const lf = (((P.u + OFF) % 1) + 1) % 1; P.air = e.air && lf > 0.25 && lf < 0.8; P.hop = P.air ? Math.sin((lf - 0.25) / 0.55 * Math.PI) * (e.glide ? 2.2 : 1.4) : 0;
        P.side = P.side0 + (e.crowd && k > 0.4 && k < 0.6 ? Math.sin(k * 60) * 0.12 : 0); P.spin = (e.mishap || e.spin) && k > 0.45 && k < 0.7 ? (k - 0.45) * 28 : 0; P.roll = e.anim === 'wall' && k > 0.2 && k < 0.8 ? 0.5 : 0;
        if (!D0.minor && k > 0.02) { D0.minor = 1; for (const mn of e.minors) { const p = posOf(e.id); if (mn.id === 'vent') V.fx.puff(p, 0xe8eef6, 8, 2.5); if (mn.id === 'charge') V.fx.spark(p, 0x7fd3ff, 12); if (mn.id === 'grip') V.fx.ring(p, 0xf0a63a); if (mn.id === 'trim') V.fx.ring(p, 0xc9a2ff);
            if (mn.id === 'use') { const a = mn.anim; if (a === 'cool') V.fx.puff(p, 0x9fe8ff, 12, 1.2); else if (a === 'shield') V.fx.follow(M(e.id), new T.Mesh(new T.SphereGeometry(1.3, 16, 10), new T.MeshBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.4, depthWrite: false })), 3); else if (a === 'turbo') { for (let q = 0; q < 3; q++) setTimeout(() => V.fx.jet(posOf(e.id), V.world3[e.id].t.clone().negate(), 0xff7a2a, 8, 6, 0.3), q * 400); } else if (a === 'warp') { V.fx.ring(p, 0xb48fd6, 10); V.fx.sphere(p, 0xb48fd6, 1, 0.5, 4); } else if (a === 'overdrive') V.fx.follow(M(e.id), new T.Mesh(new T.SphereGeometry(1.1, 16, 10), new T.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.4, depthWrite: false })), 4); else V.fx.spark(p, 0x7fffd0, 18); } } }
        if (e.boost && k < 0.6 && Math.random() < 0.5) V.fx.puff(posOf(e.id), 0xff9a3a, 1, 0.3, 0.3);
        if (e.warp && !D0.warp && k > 0.3) { D0.warp = 1; V.fx.ring(posOf(e.id), 0xb48fd6, 10); }
        if (e.anim && !D0.act && k > 0.3) { D0.act = 1; const tg = e.target && M(e.target), p = posOf(e.id), F = V.world3[e.id] || {}, back = p.clone().add((F.t || new T.Vector3(1, 0, 0)).clone().multiplyScalar(-1.5));
          if (e.misfire || e.missed) { V.fx.puff(p, 0x7a7a7a, 5, 0.6, 0.3); V.fx.icon(M(e.id), e.misfire ? '⚡ fizzled' : '🌫 missed', '#aaaaaa'); }
          else if (e.anim === 'volley' && tg) V.fx.proj(p, tg, 0xd0d8e0, 'bolt', 6); else if (e.anim === 'net' && tg) V.fx.proj(p, tg, 0x7fd3ff, 'net', 1);
          else if (e.anim === 'slick' || e.anim === 'bombs') { V.fx.sphere(back, e.anim === 'slick' ? 0x101010 : 0x3a2a1a, 0.8, 3, 1); if (e.anim === 'bombs') for (let q = 0; q < 3; q++) setTimeout(() => { V.fx.puff(back.clone(), 0xff8a3a, 6, 2, 0.4); V.fx.spark(back, 0xffd060, 10); }, 200 + q * 180); }
          else if (e.anim === 'smoke') V.fx.puff(p, 0x8a8a8a, 16, 0.8, 0.6); else if (e.anim === 'mine' && tg) V.fx.proj(p, tg, 0xff3a3a, 'bomb', 1);
          else if (e.anim === 'decoy') { const cr = new T.Mesh(new T.BoxGeometry(0.7, 0.7, 0.7), lam(0x3a8a5a)); cr.position.copy(back); V.fx.follow({ position: back }, cr, 3); if (tg) setTimeout(() => { V.fx.puff(back.clone(), 0xff8a3a, 8, 2, 0.5); }, 600); }
          else if (e.anim === 'magnet' && tg) { V.fx.beam(p, tg, 0xff5ad0, 0.8); V.fx.icon(tg, '🧲 item stolen', '#ff5ad0'); }
          else if (e.anim === 'audit' && tg) { V.fx.beam(tg.position.clone().add(new T.Vector3(0, 25, 0)), tg, 0xff3a3a, 0.8); V.fx.icon(tg, '📋 AUDITED', '#ff3a3a'); }
          else if (e.anim === 'hook' && tg) { V.fx.beam(p, tg, 0xd0d0d0, 1.0); V.fx.icon(M(e.id), '🪝 slingshot!', '#e3b23c'); }
          else if (e.anim === 'well') { V.fx.sphere(p, 0x7a3ab4, 1.2, 1.4, 6); for (const x of e.targets || []) V.fx.icon(M(x), '🌀 pulled in', '#b48fd6'); }
          else if (e.anim === 'lightning') { for (const x of e.targets || []) { const tp = M(x).position.clone(); V.fx.beam(tp.clone().add(new T.Vector3((Math.random() - 0.5) * 6, 30, 0)), M(x), 0xc8e8ff, 0.5, true); V.fx.spark(tp, 0xc8e8ff, 10); } }
          else if (e.anim === 'grab' && tg) { V.fx.proj(p, tg, 0x2e2a26, 'net', 2); V.fx.icon(tg, '🕷 grabbed!', '#b5562b'); } else if (e.anim === 'shove' && tg) { V.fx.spark(tg.position.clone(), 0xffd060, 18); V.fx.icon(tg, '💥 shoved', '#e3b23c'); }
          else if (e.anim === 'stomp') { V.fx.ring(p, 0xc9a2ff); V.fx.ring(p, 0xffffff, 9); } else if (e.anim === 'leap') V.fx.ring(p, 0xc9a2ff); else if (e.anim === 'brace') V.fx.ring(p, 0xe3b23c);
          else if (e.anim === 'draft') for (let q = 0; q < 6; q++) V.fx.puff(p, 0xcfe8ff, 1, 0.2, 0.14);
          else if (e.anim === 'wreck') { V.fx.spark(p, 0xffd060, 16); V.fx.icon(M(e.id), '🔨 wrecking!', '#ff8a3a'); } }
        if (!D0.hz && e.hazHits.length && k > (e.hazHits[0].at || 0.4)) { D0.hz = 1; for (const h of e.hazHits) { const H0 = V.hazards.find(x => x.s === s && x.w.id === e.way && x.h.id === h.id); if (H0) V.fireHazard(H0, M(e.id)); else if (h.id === 'fire') V.fx.puff(posOf(e.id), 0xff7a2a, 8, 2, 0.4); } V.fx.icon(M(e.id), e.hazHits.map(h => h.icon).join('') + ' ' + e.hazHits[0].label, '#ff9a3a'); }
        if (!D0.hit && e.hitBy.length && k > 0.42) { D0.hit = 1; const bl = e.hitBy.find(h => h.blocked); V.fx.icon(M(e.id), bl ? '🛡 blocked' : e.hitBy.map(h => h.icon).join('') + ' hit', bl ? '#7fd3ff' : '#ff5a3a'); V.fx.spark(posOf(e.id), bl ? 0x7fd3ff : 0xff5a3a, 10); }
        if (!D0.pk && e.pickup && k > 0.6) { D0.pk = 1; const Wy = V.ways[s.id + '|' + e.way]; if (Wy && Wy.crate) { Wy.crate.visible = false; V.fx.spark(posOf(e.id), 0x5aff8a, 14); } V.fx.icon(M(e.id), '📦 ' + (H.weapons.find(w => w.id === e.pickup) || {}).label, '#5aff8a'); }
        if (!D0.mis && (e.mishap || e.spin) && k > 0.48) { D0.mis = 1; const p = posOf(e.id); V.fx.spark(p, 0xffd060, 20); V.fx.puff(p, 0x6a6a6a, 6, 1); V.fx.icon(M(e.id), (e.spin ? '🔥 ' : '💥 ') + e.cause, '#ffd060'); } }
      if (!didHz && k > 0.38) { didHz = true; for (const H0 of V.hazards) if (H0.s === s && H0.warn && !ev.some(e => e.way === H0.w.id && e.hazHits.some(h => h.id === H0.h.id))) V.fireHazard(H0, null); }
      if (ev.event && !didEv && k > 0.25) { didEv = true; const c0 = V.curves[s.id + '|' + s.ways[0].id], mid = V.W2(pointAt(c0, 0.5).p), up = pointAt(c0, 0.5).n;
        if (ev.event.kind === 'meteors') for (let q = 0; q < 5; q++) { const tgt = mid.clone().add(new T.Vector3((Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 8)), from = tgt.clone().add(up.clone().multiplyScalar(40)).add(new T.Vector3(-20, 0, 8)); setTimeout(() => { V.fx.proj(from, { position: tgt }, 0, 'rock', 1); setTimeout(() => { V.fx.puff(tgt.clone(), 0xff8a3a, 10, 3, 0.7); V.fx.spark(tgt, 0xffd060, 18); }, 900); }, q * 260); }
        else { const sh = new T.Group(), hb = new T.Mesh(new T.ConeGeometry(1.2, 4, 4), lam(0x5a2a2a)); hb.rotation.z = -Math.PI / 2; sh.add(hb); for (const z of [1.4, -1.4]) { const wg = new T.Mesh(new T.BoxGeometry(1.6, 0.15, 1.4), lam(0x3a1a1a)); wg.position.set(-0.6, 0, z); sh.add(wg); }
          const a = mid.clone().add(up.clone().multiplyScalar(12)).add(new T.Vector3(-30, 0, 0)), b = mid.clone().add(up.clone().multiplyScalar(12)).add(new T.Vector3(30, 0, 0)); sh.position.copy(a); V.scene.add(sh); const t1 = performance.now();
          const fly = () => { const kk = (performance.now() - t1) / 2200; if (kk >= 1 || st.closing) { V.scene.remove(sh); return; } sh.position.lerpVectors(a, b, kk); if (Math.random() < 0.35) V.fx.proj(sh.position.clone(), { position: mid.clone().add(new T.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 6)) }, 0xff3a3a, 'bolt', 1); requestAnimationFrame(fly); }; fly(); } }
      if (!didPc && k > 0.36) { didPc = true; for (const x of ev.pieces || []) { if (!replay) x.prev = (V.pieces[x.uid] || {}).state || 'intact'; V.setPiece(x.uid, x.state, true); } }
      if (kr >= 1 || st.skip) { for (const e of ev) { const P = V.pos[e.id]; P.u = e.u1; P.hop = 0; P.spin = 0; P.roll = 0; P.moving = false; P.air = false; } for (const x of ev.pieces || []) V.setPiece(x.uid, x.state); if (replay) { el.querySelector('#hrreplay').classList.remove('on'); } st.focus = null; return res(top); } requestAnimationFrame(step); };
    step(); }); }
  async function countdown() { const c = el.querySelector('#hrcount'); o.announce('Three, two, one, go!'); o.music && o.music('race'); if (!V || reduced()) { c.textContent = ''; return; }
    const ids = HR.standings(R).map(r => r.id); st.anim = true; const sh = ['front', 'side', 'chase'];
    for (let i = 3; i >= 0; i--) { if (st.closing) return; c.textContent = i ? String(i) : 'GO!'; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); o.sound && o.sound(i ? 'click' : 'klaxon'); st.intro = i ? { id: ids[(3 - i) % ids.length], kind: sh[3 - i] } : null; if (V) V.cut(); await new Promise(r => setTimeout(r, i ? 900 : 600)); }
    c.textContent = ''; st.intro = null; st.anim = null; }
  function newCam() { const L = R.log.slice(st.seen); st.seen = R.log.length; const c = L.filter(l => l.cam).map(l => l.text); if (c.length) { cap('CAM: ' + c[c.length - 1]); o.announce('CAM: ' + c.join(' ')); } }
  const bar = (k, v, lab, col) => `<div class="hrbar" title="${esc(lab)} ${v}"><span>${esc(lab)}</span><span class="bbar big"><i style="width:${Math.min(100, v)}%;background:${col}"></i></span><b>${v}</b></div>`;
  function barsHTML(r) { return bar('heat', Math.round(r.heat), '🔥 Heat', r.heat >= 70 ? '#ff5a3a' : '#e0a03a') + bar('power', Math.round(r.power), '🔋 Power', '#7dffa0') + bar('boost', Math.round(r.boost), '⚡ Boost', '#7fd3ff') + bar('glide', Math.round(r.glide), '🪽 Glide', '#c9a2ff'); }
  function standingsHTML(full) { return `<ol class="hrpos">${HR.standings(R).map((r, i, a) => { const C = chOf(r), W = r.item && (H.weapons || []).find(w => w.id === r.item);
    return `<li${r.id === ME ? ' class="me"' : ''}><span style="color:${C.colors[0]}" aria-hidden="true">${SHAPE[C.id]}</span> ${esc(r.name)} <span class="muted">· ${esc(C.label)}${i ? ' · +' + (r.t - a[0].t).toFixed(1) + 's' : ''}${r.heat >= 70 ? ' · 🔥 hot' : ''}${W ? ' · ' + W.icon + (r.armed ? ' ready' : '') : ''}</span>${full ? `<div class="hrminibars">${barsHTML(r)}</div>` : ''}</li>`; }).join('')}</ol>`; }
  function legendHTML() { const used = [...new Set(TR.stretches.flatMap(s => s.ways.map(w => w.kind)))]; return `<ul class="plain hrlegend">${used.map(k => { const K = WK[k] || {}; return `<li><span class="hrkind" style="--kc:${K.color}">${esc(K.icon || '')}</span> ${esc(K.label || k)}</li>`; }).join('')}</ul>`; }
  function leftDraw() { const L = el.querySelector('#hrleft'); if (!L) return; L.innerHTML = `<h2 style="margin:0 0 4px">Positions</h2>${standingsHTML(true)}<section><h3 style="margin:0 0 4px">What happened</h3>${whatHTML()}</section><section><h3 style="margin:0 0 4px">Route types</h3>${legendHTML()}</section>`; }
  function hazLine(w) { const a = (w.hazards || []).map(h => `${h.icon} ${h.label}: ${h.now ? `<strong>fires this turn</strong> (${h.chance}% to catch you${h.floats ? ', less for floaters' : ''})` : 'quiet, fires in ' + h.inTurns + (h.inTurns === 1 ? ' turn' : ' turns')}`).concat((w.pieces || []).map(x => `${x.icon} ${x.label} (${x.state})`)); return a.length ? `<br><span class="small">${a.join(' · ')}</span>` : ''; }
  function condLine(pv) { const c = pv.cond || {}; return (c.id && c.id !== 'clear' ? `<p class="small" style="margin:0 0 6px">${esc(c.icon + ' ' + c.label)}: ${esc(c.about)}</p>` : '') + (pv.warn ? `<p class="small hrwarn" role="alert" style="margin:0 0 6px"><strong>⚠ ${pv.warn.kind === 'meteors' ? 'A meteor front' : 'A raider strafing run'} hits this stretch!</strong> Safe throttle lowers the chance it catches you.</p>` : ''); }
  function whatHTML() { return st.what.length ? `<ol class="hrwhat" reversed>${st.what.slice(-24).reverse().map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '<p class="muted small">Nothing yet.</p>'; }
  function record(ev) { const s = TR.stretches[ev.si != null ? ev.si : (R.stretchNo - 1) % N], lines = [];
    for (const e of ev) { const nm = nameOf(e.id), W = (H.weapons || []).find(w => w.id === e.fire);
      if (e.fire) lines.push(`${nm} fired ${W ? W.label : 'a weapon'}${e.target ? ' at ' + nameOf(e.target) : ', but nobody was in range'}.`);
      else if (e.moveLabel) lines.push(`${nm} used ${e.moveLabel}${e.target ? ' on ' + nameOf(e.target) : ''}.`);
      if (e.pickup) lines.push(`${nm} picked up a ${(H.weapons.find(w => w.id === e.pickup) || {}).label}.`);
      for (const h of e.hazHits || []) lines.push(`${nm} was caught by ${h.label.toLowerCase()}.`);
      for (const h of e.hitBy || []) if (h.blocked) lines.push(`${nm}’s ${h.blocked === 'patch' ? 'hull patch' : 'overdrive'} shrugged off ${h.name}’s ${h.what}.`);
      if (e.warp) lines.push(`${nm} warp-jumped ahead.`); if (e.misfire) lines.push(`${nm}’s item fizzled in the ion storm.`); if (e.missed) lines.push(`${nm}’s shot was lost in the nebula.`); if (e.stole) lines.push(`${nm} stole a ${(H.weapons.find(w => w.id === e.stole) || {}).label}.`);
      if (e.mishap || e.spin) lines.push(`${nm}: ${e.cause} (${s.label}).`); }
    if (ev.event) lines.push(ev.event.kind === 'meteors' ? 'The meteor front hit ' + s.label + '.' : 'Raiders strafed ' + s.label + (ev.event.fire ? ', leaving fires burning' : '') + '.');
    for (const x of ev.pieces || []) lines.push(`The ${x.label.toLowerCase()} ${x.state === 'rubble' ? 'is wrecked: rubble' : 'is damaged'}${x.by ? ' (' + nameOf(x.by) + ')' : ''}.`);
    st.what.push('— ' + s.label + ' —'); st.what.push(...lines); return lines; }
  // ---- planning ----
  function draw() { const P = el.querySelector('#hrpanel'); leftDraw(); strip();
    if (R.done) { if (!st.resDone) { st.resDone = o.done ? o.done(HR.result(R)) || {} : {}; podium(); } const res = st.resDone, out = HR.result(R).order;
      P.innerHTML = `<section class="bsum" role="region" aria-label="Race result"><h2>🏁 ${esc(TR.label)}: results</h2><ol>${out.map(r => `<li${r.you ? ' style="font-weight:bold"' : ''}>${r.place === 1 ? '🥇' : r.place === 2 ? '🥈' : r.place === 3 ? '🥉' : ''} ${esc(r.name)} <span class="muted">· ${r.time}s${r.mishaps ? ' · ' + r.mishaps + ' mishap' + (r.mishaps === 1 ? '' : 's') : ''}${r.hits ? ' · hit ' + r.hits + '×' : ''}</span></li>`).join('')}</ol>
        ${res && res.text ? `<p>${esc(res.text)}</p>` : ''}<p class="small muted">On the podium: the top three captains${'' /* companions ride along */} with their Companions, and the runners they raced behind them, scuffs and all.</p><button class="btn primary" id="hrclose">Back to the Game Room</button></section>${o.wide ? '' : `<section><h3 style="margin:0 0 4px">What happened</h3>${whatHTML()}</section>`}`; P.querySelector('#hrclose').onclick = close; P.querySelector('#hrclose').focus(); o.music && o.music('victory'); return; }
    if (o.tip) { o.tip('panel:hrclock'); if (R.crates && Object.keys(R.crates).length) o.tip('panel:hrweapons'); }
    if (st.ahead !== R.stretchNo) { st.ahead = R.stretchNo; const who = HR.planAhead(R, ME); st.aheadNames = who.map(nameOf); }
    const pv = HR.preview(R, ME), p = st.plan, allFull = pv.ways.every(w => w.full); if (allFull) for (const w of pv.ways) { w.full = false; w.crowd = true; } if (!pv.ways.some(w => w.id === p.way) || (pv.ways.find(w => w.id === p.way) || {}).full) p.way = (pv.ways.find(w => !w.full) || pv.ways[0]).id; if (!pv.throttles.includes(p.throttle)) p.throttle = 'push'; if (p.move && !pv.moves.some(m => m.id === p.move) && !(pv.wrecks || []).some(m => m.id === p.move)) p.move = ''; if (!pv.ways.some(w => w.id === p.way && !w.locked)) p.way = (pv.ways.find(w => !w.full && !w.locked) || pv.ways.find(w => !w.locked) || pv.ways[0]).id;
    if (V) V.highlight(R.si, p.way); const me = R.racers.find(r => r.id === ME);
    P.innerHTML = `<h2 style="margin:0 0 2px">🏁 ${esc(TR.label)}</h2><p class="muted" style="margin:0 0 6px">Lap ${pv.lap} of ${pv.laps} · stretch ${pv.n} of ${pv.of} · you’re <strong>${ord(pv.pos)}</strong></p>
      ${st.aheadNames && st.aheadNames.length ? `<p class="small" style="margin:0 0 6px">Ahead of you, ${esc(st.aheadNames.join(', '))} picked first.</p>` : pv.pos === 1 ? '<p class="small" style="margin:0 0 6px">You lead: you pick first.</p>' : ''}
      ${condLine(pv)}<section class="card"><h3 style="margin:0 0 2px">${esc(pv.stretch.label)}</h3><p class="small" style="margin:0 0 6px">${esc(pv.stretch.about)}</p>
        <fieldset style="border:0;padding:0;margin:0"><legend class="small"><strong>Your route</strong> (the leader claims first; each route has room for so many)</legend>${pv.ways.map(w => { const K = WK[w.kind] || {}; return `<label class="row hrway${w.full || w.locked ? ' full' : ''}" style="gap:6px;min-height:44px;align-items:center"><input type="radio" name="hrway" value="${w.id}"${p.way === w.id ? ' checked' : ''}${w.full || w.locked ? ' disabled' : ''} style="width:22px;height:22px"> <span class="hrkind" style="--kc:${K.color}" aria-hidden="true">${esc(K.icon || '')}</span><span style="flex:1">${esc(w.label)} <span class="muted small">(${esc(K.label || w.kind)})</span>${w.good ? ' <strong title="Your runner can take this route">✓ your runner can</strong>' : ''}${w.air ? ' ✈ airtime' : ''}${w.crate ? ' 📦 crate' : ''}${w.fire ? ' 🔥 burning' : ''}${w.rubble ? ' <strong>▦ rubble</strong>' : ''}${w.locked ? `<br><span class="small"><strong>🔒 ${esc(w.locked)}</strong></span>` : ''}${w.about ? `<br><span class="muted small">${esc(w.about)}</span>` : ''}${hazLine(w)}<br><span class="muted small">about ${w.time[p.throttle]}s · ${w.risk[p.throttle]}% risk · ${w.full ? '<strong>full</strong>' : w.crowd ? '<strong>packed: you can squeeze on, with extra bump risk</strong>' : 'room ' + (w.room - w.taken.length) + ' of ' + w.room}${w.taken.length ? ' · ' + esc(w.taken.join(', ')) : ''}</span></span></label>`; }).join('')}</fieldset>
        <div class="row" role="radiogroup" aria-label="Throttle" style="gap:6px;margin:6px 0;flex-wrap:wrap">${Object.entries(H.rules.throttle).map(([k, t]) => { const ok = pv.throttles.includes(k); return `<button class="btn small${p.throttle === k ? ' primary' : ''}" role="radio" aria-checked="${p.throttle === k}" data-hrthr="${k}"${ok ? '' : ' aria-disabled="true"'} title="${esc(t.about || '')}${ok ? '' : ' (needs ' + t.needBoost + ' boost)'}">${esc(t.label)}</button>`; }).join('')}</div>
        <label class="field"><span>Major move (moves: once a lap each)</span><select id="hrmove"><option value="">None</option>${pv.moves.map(m => `<option value="${m.id}"${p.move === m.id ? ' selected' : ''}>${esc(m.label)}: ${esc(m.about)}</option>`).join('')}${(pv.wrecks || []).map(m => `<option value="${m.id}"${p.move === m.id ? ' selected' : ''}>🔨 ${esc(m.label)}: leave it in pieces for the runners behind you</option>`).join('')}</select></label></section>
      <section class="card"><h3 style="margin:0 0 4px">⏱ Your clock: ${pv.ticks} minor move${pv.ticks === 1 ? '' : 's'} left</h3><p class="muted small" style="margin:0 0 4px">Take your time: these happen now, before the stretch.</p><div class="hrminors">${pv.minors.map(m => `<button class="btn small" data-hrmin="${m.id}"${m.why ? ' aria-disabled="true"' : ''} title="${esc(m.about + (m.why ? ' — ' + m.why : ''))}">${esc(m.icon)} ${esc(m.label)}</button>`).join('')}</div>
        <p id="hrmsg" role="status" class="small" style="margin:4px 0 0">${esc(st.err || '')}</p>${barsHTML(me)}<p class="small" style="margin:4px 0 0">Carrying: ${pv.item ? esc(pv.item.icon + ' ' + pv.item.label) + (pv.item.kind === 'self' ? ' (use it on yourself)' : pv.item.armed ? ' · <strong>ready to fire</strong>' : ' · prep it to fire') : 'nothing (grab a 📦 crate on a route)'}${pv.item2 ? ' · then ' + esc(pv.item2.icon + ' ' + pv.item2.label) : ''}${pv.shield ? ' · 🛡 patched' : ''}${pv.od ? ' · ☢ overdrive' : ''}${pv.turbo ? ' · 🚀 turbo' : ''}</p></section>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn primary" id="hrgo">Go</button><button class="btn" id="hrsame"${R.last[ME] ? '' : ' aria-disabled="true"'}>Same as last time</button><button class="btn" id="hrauto">Plan it for me</button>${st.last && st.last.top && V ? `<button class="btn" id="hrrep">📺 Replay: ${esc(st.last.top.text)}</button>` : ''}</div>
      ${o.wide ? '' : `<section class="card"><h3 style="margin:0 0 4px">Positions</h3>${standingsHTML(false)}</section><details class="card"><summary>What happened</summary>${whatHTML()}</details><details class="card"><summary>Route types</summary>${legendHTML()}</details>`}<button class="btn small" id="hrquit">Retire from the race</button>`;
    st.err = '';
    P.querySelectorAll('[name="hrway"]').forEach(x => x.onchange = () => { p.way = x.value; draw(); const f = P.querySelector(`[name="hrway"][value="${p.way}"]`); if (f) f.focus(); });
    P.querySelectorAll('[data-hrthr]').forEach(x => x.onclick = () => { if (x.getAttribute('aria-disabled') === 'true') return; p.throttle = x.dataset.hrthr; draw(); P.querySelector(`[data-hrthr="${p.throttle}"]`).focus(); });
    P.querySelectorAll('[data-hrmin]').forEach(x => x.onclick = () => { const e = HR.minor(R, ME, x.dataset.hrmin); if (e) { st.err = e; o.sound && o.sound('error'); } else { o.sound && o.sound('click'); const M = H.minor.find(m => m.id === x.dataset.hrmin); o.announce(M.label + ' done.'); if (V) { const pp = V.meshes[ME].position.clone(); if (M.id === 'vent') V.fx.puff(pp.setY(1), 0xe8eef6, 8, 2.5); else if (M.id === 'charge') V.fx.spark(pp.setY(0.8), 0x7fd3ff, 12); else V.fx.ring(pp, 0xf0a63a); } }
      const id = x.dataset.hrmin; draw(); const f = P.querySelector(`[data-hrmin="${id}"]`); if (f) f.focus(); });
    P.querySelector('#hrmove').onchange = e => { p.move = e.target.value; };
    P.querySelector('#hrgo').onclick = () => go({ throttle: p.throttle, way: p.way, move: p.move || null, strict: true });
    P.querySelector('#hrsame').onclick = () => { if (R.last[ME]) go('same'); };
    P.querySelector('#hrauto').onclick = () => go('auto'); const rp = P.querySelector('#hrrep'); if (rp) rp.onclick = () => replayLast();
    P.querySelector('#hrquit').onclick = () => { if (confirm('Retire from the race?')) close(); }; }
  async function replayLast() { const L = st.last; if (!L || !L.top || st.anim || !V) return; st.anim = true; const P = el.querySelector('#hrpanel'), keep = P.innerHTML;
    P.innerHTML = `<p><strong>📺 Replay:</strong> ${esc(L.top.text)}</p><button class="btn" id="hrskip">Skip ▶▶</button>`; st.skip = false; const sk = P.querySelector('#hrskip'); sk.onclick = () => { st.skip = true; }; sk.focus(); cap('📺 Replay: ' + L.top.text);
    const save = {}; for (const e of L.ev) save[e.id] = V.pos[e.id].u; await play(L.ev, { replay: true, from: Math.max(0, L.top.at - 0.18), to: Math.min(1, L.top.at + 0.3), dur: 3400, focus: L.top.id, kind: L.top.kind === 'chase' ? 'side' : L.top.kind });
    for (const id in save) V.pos[id].u = R.racers.find(r => r.id === id).u; void keep; st.anim = null; draw(); const b = el.querySelector('#hrrep'); if (b) b.focus(); }
  async function go(plan) { if (st.anim) return; const er = HR.plan(R, ME, plan); if (er) { st.err = er; draw(); return; } o.sound && o.sound('click'); const ev = HR.resolve(R); newCam(); const lines = record(ev);
    const s = TR.stretches[(R.stretchNo - 1) % N], P = el.querySelector('#hrpanel'); if (V) V.highlight(R.stretchNo - 1, (ev.find(e => e.id === ME) || {}).way);
    P.innerHTML = `<p><strong>${esc(s.label)}</strong>…</p><button class="btn" id="hrskip">Skip ▶▶</button><section class="card"><h3 style="margin:0 0 4px">This stretch</h3>${lines.length ? `<ul style="margin:0;padding-left:18px;font-size:.88rem">${lines.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted small">A clean run for everyone.</p>'}</section><section class="card"><h3 style="margin:0 0 4px">Positions</h3>${standingsHTML(false)}</section>`; leftDraw();
    const sk = P.querySelector('#hrskip'); st.skip = false; sk.onclick = () => { st.skip = true; }; sk.focus();
    st.anim = true; const me = ev.find(e => e.id === ME); if (me) o.announce((me.mishap || me.spin ? 'You had a mishap: ' + me.cause + '. ' : '') + (me.hitBy.length ? 'Hit by ' + me.hitBy.map(h => h.name + '’s ' + h.what).join(', ') + '. ' : '') + (me.moveLabel ? 'You used ' + me.moveLabel + '. ' : '') + (me.fireLabel ? 'You fired the ' + me.fireLabel + '. ' : '') + (me.pickup ? 'You picked up a ' + (H.weapons.find(w => w.id === me.pickup) || {}).label + '. ' : '') + 'You are ' + ord(me.place) + '.');
    const top = await play(ev); st.last = { ev, top }; if (top && st.replays && V && !reduced() && !st.skip && !st.closing) { st.anim = null; await replayLast(); return; } st.anim = null; draw(); }
  function close() { if (st.closing) return; st.closing = true; clearInterval(stripIv); if (V) V.dispose(); el.remove(); document.body.classList.remove('inbattle'); if (o.closed) o.closed(); }
  function podium() { if (!V || st.podium) return; const res = HR.result(R).order, base = V.centre.clone().add(new T.Vector3(0, V.sizeW * 0.5 + 40, 0)), g = new T.Group(); g.position.copy(base); V.scene.add(g);
    for (const id in V.meshes) V.meshes[id].visible = false; for (const s of V.scene.children) if (s.isSprite) s.visible = false;
    const fl = new T.Mesh(new T.CylinderGeometry(10, 10.5, 0.4, 48), lam(0x262a32)); fl.position.y = -0.2; g.add(fl); const rim = new T.Mesh(new T.TorusGeometry(10.2, 0.08, 6, 64), glow(0xf0a63a)); rim.rotation.x = Math.PI / 2; g.add(rim);
    const spot = [{ x: 0, h: 1.6, c: 0xe3b23c }, { x: -3.2, h: 1.1, c: 0xc0c6cc }, { x: 3.2, h: 0.7, c: 0xb87333 }, { x: -6.4, h: 0, c: 0, z: -3 }, { x: 6.4, h: 0, c: 0, z: -3 }, { x: -8.4, h: 0, c: 0, z: -5.5 }, { x: 8.4, h: 0, c: 0, z: -5.5 }], smokers = [], orbits = [];
    res.forEach((r, i) => { const S0 = spot[i] || { x: (i % 2 ? -1 : 1) * (9 + i * 0.5), h: 0, c: 0, z: 3 }, z = S0.z || 0, racer = R.racers.find(x => x.id === r.id);
      if (S0.h) { const blk = new T.Mesh(new T.BoxGeometry(2.6, S0.h, 5.4), lam(S0.c)); blk.position.set(S0.x, S0.h / 2, z - 1.4); g.add(blk); const n = label(ord(i + 1), '#' + new T.Color(S0.c).getHexString()); n.scale.set(2, 0.5, 1); n.position.set(S0.x, S0.h / 2, z + 1.4); g.add(n); }
      let f = null; try { f = o.figureOf ? o.figureOf(racer) : null; } catch (e) { console.warn('podium figure:', e); }
      if (!f) { f = new T.Group(); const bd = new T.Mesh(new T.CapsuleGeometry ? new T.CapsuleGeometry(0.3, 1, 4, 10) : new T.CylinderGeometry(0.3, 0.3, 1.6, 10), lam((chOf(racer).colors || ['#888'])[0])); bd.position.y = 0.9; f.add(bd); }
      const bb = new T.Box3().setFromObject(f), hgt = Math.max(0.5, bb.max.y - bb.min.y); f.scale.multiplyScalar(1.9 / hgt); f.position.set(S0.x, S0.h, z + 0.2); g.add(f); f.traverse(x => { if (x.userData && x.userData.comp) orbits.push(x); });
      const rm = runnerModel(Object.assign({}, statsOf(racer), { colors: chOf(racer).colors || statsOf(racer).colors }), false); rm.scale.setScalar(1.3); rm.position.set(S0.x, S0.h, z - 2.6); rm.rotation.y = i === 0 ? 0.35 : i % 2 ? 0.6 : -0.3; g.add(rm); scuff(rm, 0.25 + (r.mishaps + r.hits) / 6); smokers.push(rm);
      const nm = label((r.you ? '★ ' : '') + r.name, r.you ? '#f0a63a' : '#e8eef6'); nm.scale.set(2.6, 0.65, 1); nm.position.set(S0.x, S0.h + 2.5, z + 0.2); g.add(nm); });
    const conf = []; if (!reduced()) for (let k = 0; k < 140; k++) { const c = new T.Mesh(new T.PlaneGeometry(0.12, 0.2), new T.MeshBasicMaterial({ color: [0xf0a63a, 0x4fc2b2, 0xe3b23c, 0x9b59b6, 0xff5a3a][k % 5], side: T.DoubleSide })); c.position.set((Math.random() - 0.5) * 12, 6 + Math.random() * 10, (Math.random() - 0.5) * 8); g.add(c); conf.push({ c, v: 0.8 + Math.random() * 1.2, s: Math.random() * 6 }); }
    const lookAt = base.clone().add(new T.Vector3(0, 2.2, 0)); let smokeT = 0;
    st.podium = { cam: () => { const a = reduced() ? 0 : Math.sin(performance.now() / 6000) * 0.45; return { p: base.clone().add(new T.Vector3(Math.sin(a) * 14, 6.5, Math.cos(a) * 14)), l: lookAt, up: new T.Vector3(0, 1, 0) }; },
      tick(dt, clock) { for (const q of conf) { q.c.position.y -= q.v * dt; q.c.rotation.x += dt * q.s; q.c.rotation.y += dt * 2; if (q.c.position.y < 0) q.c.position.y = 12; } orbits.forEach((m, i) => { const a = clock * 1.8 + i; m.position.x = Math.cos(a) * 0.5; m.position.z = Math.sin(a) * 0.5; });
        smokeT -= dt; if (smokeT < 0 && smokers.length) { smokeT = 0.5; const m = smokers[Math.floor(Math.random() * smokers.length)]; V.fx.puff(m.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 1, 0)), 0x5a5a5a, 2, 0.8, 0.3); } } };
    V.cut(); }
  if (o.tip) o.tip('panel:hrshow');
  newCam(); draw(); countdown().then(() => { if (!st.closing) { draw(); const f0 = el.querySelector('#hrpanel input:not([disabled])'); if (f0) f0.focus(); } });
  return { close, R, debug: () => ({ pos: V ? JSON.parse(JSON.stringify(V.pos)) : null, podium: !!st.podium, cam: st.cam, focus: st.focus, last: st.last && st.last.top ? st.last.top.text : null }), replayLast };
}
root.HRVIEW = { open };
})(typeof window !== 'undefined' ? window : globalThis);
