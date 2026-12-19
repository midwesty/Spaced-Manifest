/* SPACED: Manifest — Hull Running race screen (v0.259 prototype, v0.262 prototype 2).
   A living hull track (steam, engine wash, sparks, lights), every route drawn in its own look, the racers spread out
   where their times put them, moves and weapons animated, and the cause of every incident shown and said.
   The race itself is js/hullrun.js. Everything here is also in the side panels as text. */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (root.document && document.body.classList.contains('calm'));
const SHAPE = { skimmer: '▲', crawler: '●', grinder: '■', bounder: '◆' };
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const lam = c => new T.MeshLambertMaterial({ color: c }), glow = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o });
function label(text, col) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'rgba(8,10,16,.78)'; x.beginPath(); x.roundRect ? x.roundRect(2, 8, 252, 48, 14) : x.rect(2, 8, 252, 48); x.fill();
  x.strokeStyle = col || '#e8eef6'; x.lineWidth = 3; x.stroke(); x.font = 'bold 28px sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33, 240);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(2.4, 0.6, 1); s.renderOrder = 5; return s; }
// ---- the runners ----
function runnerMesh(ch, you) { const g = new T.Group(), m1 = lam(ch.colors[0]), m2 = lam(ch.colors[1]), dark = lam(0x1a1c20), parts = { legs: [], wheels: [], vanes: [], glow: null };
  const add = (geo, m, x, y, z, par) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); (par || g).add(o); return o; };
  if (ch.id === 'skimmer') { const body = add(new T.ConeGeometry(0.55, 1.9, 3), m1, 0, 0.42, 0); body.rotation.z = -Math.PI / 2; body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.45);
    add(new T.SphereGeometry(0.22, 12, 8), glow(0x9fe8ff, 0.8), 0.15, 0.62, 0); for (const z of [0.42, -0.42]) { const f = add(new T.BoxGeometry(0.6, 0.05, 0.32), m2, -0.55, 0.45, z); f.rotation.x = z > 0 ? -0.35 : 0.35; }
    add(new T.BoxGeometry(0.12, 0.38, 0.05), m2, -0.8, 0.68, 0); parts.glow = add(new T.SphereGeometry(0.2, 10, 8), glow(0x7fd3ff, 0.85), -0.98, 0.42, 0); }
  else if (ch.id === 'crawler') { add(new T.SphereGeometry(0.42, 14, 10), m1, -0.2, 0.62, 0).scale.set(1.35, 0.8, 1); const hd = add(new T.SphereGeometry(0.24, 12, 8), m2, 0.45, 0.58, 0);
    for (const z of [0.1, -0.1]) add(new T.SphereGeometry(0.06, 8, 6), glow(0xff5a3a), 0.66, 0.64, z);
    for (let i = 0; i < 6; i++) { const side = i < 3 ? 1 : -1, hip = new T.Group(); hip.position.set((i % 3 - 1) * 0.32, 0.6, side * 0.25); g.add(hip); const up = add(new T.CylinderGeometry(0.05, 0.045, 0.55, 6), m2, 0, 0.18, side * 0.22, hip); up.rotation.x = side * 1.1;
      const lo = add(new T.CylinderGeometry(0.04, 0.02, 0.6, 6), dark, 0, -0.08, side * 0.52, hip); lo.rotation.x = -side * 0.35; parts.legs.push({ hip, ph: i * 1.05 + (side > 0 ? 0 : Math.PI) }); } void hd; }
  else if (ch.id === 'grinder') { add(new T.BoxGeometry(1.2, 0.55, 0.8), m1, 0, 0.62, 0); const plow = add(new T.BoxGeometry(0.18, 0.45, 1.05), m2, 0.7, 0.4, 0); plow.rotation.z = 0.35;
    for (const z of [0.5, -0.5]) { add(new T.BoxGeometry(1.35, 0.42, 0.22), dark, 0, 0.26, z); for (let k = 0; k < 4; k++) { const w = add(new T.CylinderGeometry(0.15, 0.15, 0.24, 10), m2, -0.48 + k * 0.32, 0.26, z); w.rotation.x = Math.PI / 2; parts.wheels.push(w); } }
    add(new T.CylinderGeometry(0.08, 0.1, 0.45, 8), dark, -0.35, 1.05, 0.2); parts.glow = add(new T.SphereGeometry(0.09, 8, 6), glow(0xff8a3a, 0.8), -0.35, 1.3, 0.2); }
  else { const sp = new T.Group(); g.add(sp); for (let k = 0; k < 4; k++) { const t = add(new T.TorusGeometry(0.16, 0.035, 6, 14), m2, 0, 0.12 + k * 0.1, 0, sp); t.rotation.x = Math.PI / 2; }
    add(new T.CylinderGeometry(0.3, 0.34, 0.08, 16), dark, 0, 0.04, 0, sp); const b = add(new T.SphereGeometry(0.42, 14, 10), m1, 0, 0.92, 0); b.scale.set(1.1, 0.9, 1); add(new T.SphereGeometry(0.15, 10, 8), glow(0xf0d040, 0.9), 0.36, 0.98, 0);
    for (const z of [0.45, -0.45]) { const v = new T.Group(); v.position.set(-0.05, 0.95, z * 0.9); g.add(v); add(new T.BoxGeometry(0.55, 0.04, 0.4), m2, 0, 0, z * 0.4, v); parts.vanes.push({ v, z }); } parts.spring = sp; }
  if (you) { const r = new T.Mesh(new T.RingGeometry(0.95, 1.12, 28), new T.MeshBasicMaterial({ color: 0xf0a63a, side: T.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = 0.04; g.add(r); }
  g.userData.parts = parts; return g; }
function animRunner(m, ch, t, moving, air) { const P = m.userData.parts; if (!P) return;
  for (const L of P.legs) L.hip.rotation.y = moving ? Math.sin(t * 14 + L.ph) * 0.45 : 0;
  for (const w of P.wheels) w.rotation.y = moving ? -t * 12 : 0;
  for (const V of P.vanes) V.v.rotation.x = (V.z > 0 ? -1 : 1) * (air ? 0.9 : 0.15);
  if (P.spring) P.spring.scale.y = moving && !air ? 0.75 + Math.abs(Math.sin(t * 9)) * 0.45 : 1;
  if (P.glow) P.glow.material.opacity = moving ? 0.6 + Math.random() * 0.4 : 0.5; }
function open(o) {   // o: { R, H, HR (engine), me, announce, sound, music, done(result) -> prize info, closed(), wide }
  const R = o.R, H = o.H, HR = o.HR, ME = o.me, TR = HR.track ? HR.track(R) : H.tracks.find(t => t.id === R.track), N = TR.stretches.length, WK = H.wayKinds || {};
  const chOf = r => H.chassis.find(c => c.id === r.chassis) || Object.assign({}, H.chassis[0], { id: r.chassis, label: 'Custom runner' }), nameOf = id => (R.racers.find(r => r.id === id) || {}).name || '?';
  const el = document.createElement('div'); el.id = 'battle'; el.className = 'hrun' + (o.wide ? ' hrwide' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Hull Running');
  el.innerHTML = `<div class="bwrap">${o.wide ? '<div class="bpanel hrleft" id="hrleft"></div>' : ''}<div class="bstage" id="hrstage"><div class="hrstrip" id="hrstrip" aria-hidden="true"></div><div class="hrcams" role="group" aria-label="Camera"><button class="btn small" data-hrcam="me" aria-pressed="true">🎥 Follow me</button><button class="btn small" data-hrcam="lead" aria-pressed="false">🏁 Leader</button><button class="btn small" data-hrcam="top" aria-pressed="false">🗺 Overview</button></div><div class="bcap" id="hrcap" aria-live="polite"></div></div><div class="bpanel" id="hrpanel"></div></div>`;
  document.body.appendChild(el); document.body.classList.add('inbattle');
  const st = { anim: null, skip: false, plan: { throttle: 'push', way: null, move: '' }, closing: false, seen: 0, ahead: -1, cam: 'me', what: [], err: '' };
  // ---- 3D ----
  let V = null;
  if (T && root.V3D && root.V3D.ok) try {
    const host = el.querySelector('#hrstage'), cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'width:100%;height:100%;display:block'; host.prepend(cv);
    const r3 = new T.WebGLRenderer({ canvas: cv, antialias: true }); r3.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); r3.setClearColor(0x04050a);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, 0.1, 1200); scene.add(new T.AmbientLight(0xb8c4ff, 0.55)); const sun = new T.DirectionalLight(0xfff0d8, 1.05); sun.position.set(-40, 60, 25); scene.add(sun); scene.add(new T.HemisphereLight(0x8fb8ff, 0x302418, 0.35));
    { const g = new T.BufferGeometry(), n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 3.14, rr = 400; p[i * 3] = Math.cos(a) * Math.sin(b) * rr; p[i * 3 + 1] = Math.cos(b) * rr; p[i * 3 + 2] = Math.sin(a) * Math.sin(b) * rr; } g.setAttribute('position', new T.BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.5, sizeAttenuation: false }))); }
    const planet = new T.Mesh(new T.SphereGeometry(120, 32, 20), lam(0x3a5a8a)); planet.position.set(-160, -150, -260); scene.add(planet);
    // the hull: a long ship under the course, panel lines, lights, the engine block astern
    const hull = new T.Group(); scene.add(hull); const hm = lam(0x5e6266), hd = lam(0x3c4044);
    const at3 = (m, x, y, z) => { m.position.set(x, y, z); hull.add(m); return m; }; at3(new T.Mesh(new T.BoxGeometry(84, 5, 30), hm), 0, -2.6, 0);
    for (let i = -40; i <= 40; i += 4) at3(new T.Mesh(new T.BoxGeometry(0.12, 0.05, 30), hd), i, -0.08, 0);
    const eng = new T.Group(); eng.position.set(-44, -1.5, 0); hull.add(eng); const nozzles = [];
    for (const z of [-8, 0, 8]) { const nz = new T.Mesh(new T.CylinderGeometry(2.2, 3, 4, 16, 1, true), lam(0x2a2c30)); nz.rotation.z = Math.PI / 2; nz.position.set(-1, 0, z); eng.add(nz); const fl = new T.Mesh(new T.ConeGeometry(2, 7, 16, 1, true), glow(0x7fb8ff, 0.45)); fl.rotation.z = Math.PI / 2; fl.position.set(-6, 0, z); eng.add(fl); nozzles.push(fl); }
    const blinkers = []; for (let i = 0; i < 14; i++) { const b = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), glow(i % 2 ? 0xff4a4a : 0x5aff8a)); b.position.set(-38 + i * 5.8, 0.15, i % 2 ? 14.6 : -14.6); hull.add(b); blinkers.push({ b, ph: i * 0.7 }); }
    // the course: a loop over the hull; each stretch's routes side by side, each drawn in its own look
    const pts = []; for (let i = 0; i <= N; i++) { const a = -i / N * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * 30, 0, Math.sin(a) * 9.5)); }
    const lanes = {}, ways = {}, vents = [], washes = [], crates = {};
    const frameAt = (u, off) => { const tot = ((u % N) + N) % N, i = Math.floor(tot), f = tot - i, a = pts[i], b = pts[i + 1], p = a.clone().lerp(b, f), dir = b.clone().sub(a).normalize(), side = new T.Vector3(-dir.z, 0, dir.x); p.add(side.clone().multiplyScalar(off || 0)); return { p, dir, side, i, f }; };
    TR.stretches.forEach((s, i) => { const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), n = s.ways.length; lanes[s.id] = {};
      s.ways.forEach((w, j) => { const off = (j - (n - 1) / 2) * 2.6, k = w.kind || 'middle', K = WK[k] || {}, col = new T.Color(K.color || '#8a929a'); lanes[s.id][w.id] = off; const g = new T.Group(); scene.add(g);
        const mid = frameAt(i + 0.5, off), ang = Math.atan2(-mid.dir.z, mid.dir.x); g.position.copy(mid.p); g.rotation.y = ang;
        const base = new T.Mesh(new T.BoxGeometry(len * 0.98, 0.14, 2.2), new T.MeshLambertMaterial({ color: col.clone().multiplyScalar(0.45), emissive: col.clone(), emissiveIntensity: 0 })); g.add(base);
        const edge = new T.Mesh(new T.BoxGeometry(len * 0.98, 0.16, 0.12), glow(col.getHex(), 0.9)); edge.position.z = 1.1; g.add(edge); const edge2 = edge.clone(); edge2.position.z = -1.1; g.add(edge2);
        const chev = []; for (let c = 0; c < 4; c++) { const cm = new T.Mesh(new T.ConeGeometry(0.4, 0.7, 3), glow(col.getHex(), 0)); cm.rotation.z = -Math.PI / 2; cm.position.set(-len * 0.3 + c * len * 0.2, 0.25, 0); g.add(cm); chev.push(cm); }
        if (k === 'rail') { const rl = new T.Mesh(new T.BoxGeometry(len * 0.98, 0.35, 0.18), lam(0xe3c23c)); rl.position.set(0, 0.25, 0.95); g.add(rl); }
        if (k === 'ramp') { const rp = new T.Mesh(new T.BoxGeometry(3, 0.25, 2.1), lam(0xf0a63a)); rp.position.set(-0.6, 0.55, 0); rp.rotation.z = 0.35; g.add(rp); }
        if (k === 'mast') { const ms = new T.Mesh(new T.CylinderGeometry(0.15, 0.25, 6, 8), lam(0x8a9aa8)); ms.position.set(0, 3, -1.9); g.add(ms); const dish = new T.Mesh(new T.SphereGeometry(0.9, 12, 8, 0, Math.PI * 2, 0, 1.2), lam(0xc8d0d8)); dish.position.set(0, 5.6, -1.9); g.add(dish); const lt = new T.Mesh(new T.SphereGeometry(0.2, 8, 6), glow(0x5affea)); lt.position.set(0, 6.2, -1.9); g.add(lt); blinkers.push({ b: lt, ph: i }); }
        if (k === 'duct') { const tu = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, len * 0.75, 14, 1, true, 0, Math.PI), new T.MeshLambertMaterial({ color: 0x5a4a3a, side: T.DoubleSide })); tu.rotation.z = Math.PI / 2; tu.position.y = 0.1; g.add(tu); }
        if (k === 'roof') { const rf = new T.Mesh(new T.BoxGeometry(len * 0.8, 1.3, 2.3), lam(0x3a5a58)); rf.position.y = 0.65; g.add(rf); }
        if (k === 'leap') { const hole = new T.Mesh(new T.BoxGeometry(len * 0.32, 0.2, 2.25), glow(0x020204)); hole.position.y = 0.02; g.add(hole); for (const zz of [1.6, -1.6]) { const dr = new T.Mesh(new T.BoxGeometry(len * 0.3, 0.1, 1.2), lam(0x6a6e72)); dr.position.set(0, 0.6, zz); dr.rotation.x = zz > 0 ? -1.1 : 1.1; g.add(dr); } }
        if (k === 'rim') { const rm = new T.Mesh(new T.TorusGeometry(len * 0.45, 0.12, 6, 20, Math.PI), lam(0x9ad07a)); rm.rotation.x = Math.PI / 2; rm.position.z = 0.4; g.add(rm); }
        if (k === 'steam' || k === 'timing') for (let c = 0; c < (k === 'steam' ? 4 : 2); c++) { const vp = new T.Mesh(new T.CylinderGeometry(0.28, 0.36, 0.4, 10), lam(0x4a3a30)); vp.position.set(-len * 0.35 + c * len * (k === 'steam' ? 0.23 : 0.5) + (k === 'timing' ? len * 0.1 : 0), 0.2, k === 'steam' ? 0 : -0.6); g.add(vp); vents.push({ g, x: vp.position.x, z: vp.position.z, t: Math.random() * 2, hot: k === 'steam' }); }
        if (k === 'wash' || k === 'low') { washes.push({ g, len, hot: k === 'wash' }); }
        ways[s.id + '|' + w.id] = { g, base, chev, edge, edge2, col, flags: null, off, s, w }; }); });
    const startLine = new T.Mesh(new T.BoxGeometry(0.5, 0.2, 7), glow(0xffffff)); startLine.position.copy(pts[0]); startLine.position.y = 0.1; scene.add(startLine);
    const checks = []; for (let c = 0; c < 7; c++) { const q = new T.Mesh(new T.BoxGeometry(0.5, 0.21, 0.5), glow(0x111111)); q.position.set(pts[0].x + (c % 2 ? 0.25 : -0.25), 0.11, pts[0].z - 3 + c); scene.add(q); checks.push(q); }
    // particles: puffs, sparks, projectiles, rings, floating icons
    const FX = []; const puffM = col => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false });
    const fx = {
      puff(pos, col, n, up, size) { if (reduced()) return; if (cam.position.distanceTo(pos) < 4) return; for (let k = 0; k < (n || 6); k++) { const m = new T.Mesh(new T.SphereGeometry((size || 0.3) * (0.6 + Math.random() * 0.6), 8, 6), puffM(col)); m.position.copy(pos); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5) * 2, (up || 1.5) * (0.5 + Math.random()), (Math.random() - 0.5) * 2), life: 1 + Math.random() * 0.6, age: 0, grow: 1.1 }); } },
      spark(pos, col, n) { if (reduced()) return; for (let k = 0; k < (n || 10); k++) { const m = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.06), glow(col || 0xffd060, 1)); m.position.copy(pos); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7), life: 0.5 + Math.random() * 0.4, age: 0, g: 9 }); } },
      ring(pos, col) { const m = new T.Mesh(new T.RingGeometry(0.3, 0.55, 28), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y += 0.1; scene.add(m); FX.push({ m, life: reduced() ? 0.6 : 0.8, age: 0, ring: 1 }); },
      proj(from, toObj, col, shape, n) { for (let k = 0; k < (n || 1); k++) { const m = new T.Mesh(shape === 'net' ? new T.TorusGeometry(0.4, 0.05, 6, 12) : shape === 'bomb' ? new T.SphereGeometry(0.18, 8, 6) : new T.BoxGeometry(0.22, 0.08, 0.08), glow(col)); m.position.copy(from); m.position.y += 0.8; scene.add(m); FX.push({ m, from: m.position.clone(), to: toObj, life: 0.55 + k * 0.08, age: -k * 0.06, arc: shape === 'bomb' ? 1.5 : 0.4 }); } },
      icon(obj, text, col) { const s = label(text, col); s.scale.set(2.6, 0.65, 1); scene.add(s); const stack = FX.filter(F => F.follow === obj).length; FX.push({ m: s, follow: obj, life: 2.2, age: 0, rise: 1, dy: stack * 0.75 }); },
      decal(pos, col, r) { const m = new T.Mesh(new T.CircleGeometry(r || 1, 20), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y = 0.09; scene.add(m); FX.push({ m, life: 4, age: 0, fade: 1 }); },
      mesh(m, life) { scene.add(m); FX.push({ m, life, age: 0, fade: 1 }); } };
    const tickFx = dt => { for (let i = FX.length - 1; i >= 0; i--) { const F = FX[i]; F.age += dt; if (F.age < 0) continue; const k = F.age / F.life;
        if (k >= 1) { scene.remove(F.m); if (F.m.geometry) F.m.geometry.dispose(); FX.splice(i, 1); continue; }
        if (F.to) { const tp = F.to.position.clone(); tp.y += 0.7; F.m.position.lerpVectors(F.from, tp, k); F.m.position.y += Math.sin(k * Math.PI) * F.arc; F.m.rotation.y += dt * 10; continue; }
        if (F.follow) { F.m.position.copy(F.follow.position); F.m.position.y += 2.4 + (F.dy || 0) + k * 1.2; F.m.material.opacity = 1 - Math.max(0, k - 0.7) / 0.3; continue; }
        if (F.ring) { F.m.scale.setScalar(1 + k * 6); F.m.material.opacity = 0.9 * (1 - k); continue; }
        if (F.fade) { if (F.m.material) F.m.material.opacity = 0.85 * Math.min(1, (1 - k) * 3); continue; }
        if (F.v) { if (F.g) F.v.y -= F.g * dt; F.m.position.addScaledVector(F.v, dt); if (F.grow) F.m.scale.setScalar(1 + k * F.grow); F.m.material.opacity = 0.7 * (1 - k); } } };
    // runners, with a name tag each
    const meshes = {}, tags = {}; R.racers.forEach(r => { const C = chOf(r), m = runnerMesh(C, r.id === ME); m.scale.setScalar(0.72); scene.add(m); meshes[r.id] = m; const tg = label((r.id === ME ? '★ ' : '') + SHAPE[C.id] + ' ' + r.name.split(' ')[0], C.colors[0]); tg.scale.set(1.7, 0.42, 1); scene.add(tg); tags[r.id] = tg; });
    const pos = {}; R.racers.forEach((r, i) => { pos[r.id] = { u: r.u, lane: (i - (R.racers.length - 1) / 2) * 0.5, y: 0, spin: 0, moving: false, air: false, roll: 0 }; });
    const place = id => { const P = pos[id], m = meshes[id], F = frameAt(P.u, P.lane); m.position.set(F.p.x, P.y, F.p.z); m.rotation.set(P.roll, Math.atan2(-F.dir.z, F.dir.x) + P.spin, 0); tags[id].position.set(F.p.x, P.y + 2, F.p.z); };
    const C = { x: 0, y: 30, z: 40, lx: 0, ly: 0, lz: 0 };
    const camGoal = () => { if (st.cam === 'top') return { p: [0, 58, 34], l: [0, 0, 0] }; const lead = HR.standings(R)[0], id = st.cam === 'lead' ? lead.id : ME, F = frameAt(pos[id] ? pos[id].u : 0, 0);
      return { p: [F.p.x - F.dir.x * 8.5 - F.side.x * 3, 6.4, F.p.z - F.dir.z * 8.5 - F.side.z * 3], l: [F.p.x + F.dir.x * 5, 0.6, F.p.z + F.dir.z * 5] }; };
    const size = () => { const w = host.clientWidth, h = host.clientHeight; r3.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
    size(); root.addEventListener('resize', size);
    let raf = 0, last = performance.now(), clock = 0, ventT = 0;
    const frame = () => { raf = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; const calm = reduced();
      for (const id in pos) { place(id); animRunner(meshes[id], null, clock, pos[id].moving && !calm, pos[id].air); }
      const G = camGoal(), k = calm ? 1 : Math.min(1, dt * 3); C.x += (G.p[0] - C.x) * k; C.y += (G.p[1] - C.y) * k; C.z += (G.p[2] - C.z) * k; C.lx += (G.l[0] - C.lx) * k; C.ly += (G.l[1] - C.ly) * k; C.lz += (G.l[2] - C.lz) * k; cam.position.set(C.x, C.y, C.z); cam.lookAt(C.lx, C.ly, C.lz);
      if (!calm) { for (const B of blinkers) B.b.visible = Math.sin(clock * 3 + B.ph) > -0.2; for (const n of nozzles) n.scale.set(1, 1 + Math.sin(clock * 20) * 0.08, 1);
        ventT -= dt; if (ventT < 0) { ventT = 0.35; const v = vents[Math.floor(Math.random() * vents.length)]; if (v) { const wp = v.g.localToWorld(new T.Vector3(v.x, 0.4, v.z)); fx.puff(wp, v.hot ? 0xffd0b0 : 0xe8f0ff, v.hot ? 7 : 4, v.hot ? 3 : 2, 0.35); } }
        if (Math.random() < dt * 3 && washes.length) { const W = washes[Math.floor(Math.random() * washes.length)], wp = W.g.localToWorld(new T.Vector3((Math.random() - 0.5) * W.len * 0.8, 0.3, -2.2)); for (let q = 0; q < (W.hot ? 4 : 1); q++) { const m = new T.Mesh(new T.SphereGeometry(0.12, 6, 4), glow(W.hot ? 0xff7ab0 : 0x9fb8ff, 0.7)); m.position.copy(wp); scene.add(m); const dir = W.g.localToWorld(new T.Vector3(0, 0, 1)).sub(W.g.position).normalize(); FX.push({ m, v: dir.multiplyScalar(6 + Math.random() * 3), life: 0.8, age: 0 }); } }
        if (Math.random() < dt * 0.8) { const F = frameAt(Math.random() * N, (Math.random() - 0.5) * 5); fx.spark(new T.Vector3(F.p.x, 0.2, F.p.z), 0xffe08a, 5); }
        for (const id in ways) { const W = ways[id]; for (let c = 0; c < W.chev.length; c++) if (W.chev[c].material.opacity > 0) W.chev[c].position.y = 0.25 + Math.max(0, Math.sin(clock * 6 - c)) * 0.2; } }
      tickFx(dt); r3.render(scene, cam); };
    frame();
    const highlight = (si, mine) => { const s = TR.stretches[si % N], cl = HR.claims(R), cr = R.crates[s.id] || {};
      for (const id in ways) { const W = ways[id], on = W.s === s, sel = on && mine === W.w.id; W.base.material.emissiveIntensity = sel ? 0.55 : on ? 0.18 : 0; W.chev.forEach(c => { c.material.opacity = sel ? 0.95 : 0; }); W.edge.material.opacity = W.edge2.material.opacity = on ? 1 : 0.45;
        if (W.flags) { W.g.remove(W.flags); W.flags = null; } if (!on) continue; const fl = new T.Group(); W.g.add(fl); W.flags = fl; const who = (cl[W.w.id] || []).filter(x => x !== ME);
        who.forEach((rid, q) => { const r = R.racers.find(x => x.id === rid), pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.6, 6), lam(0xdddddd)); pole.position.set(-1.2 - q * 0.7, 0.8, 1.3); fl.add(pole); const flag = new T.Mesh(new T.BoxGeometry(0.5, 0.32, 0.02), lam(chOf(r).colors[0])); flag.position.set(-0.95 - q * 0.7, 1.45, 1.3); fl.add(flag); });
        if (who.length >= (W.w.room || 2)) { const x = label('FULL', '#ff5a3a'); x.position.set(0, 2, 0); fl.add(x); }
        if (cr[W.w.id]) { const crate = new T.Mesh(new T.BoxGeometry(0.6, 0.6, 0.6), lam(0x3a8a5a)); crate.position.set(0.8, 0.45, 0); fl.add(crate); const qm = label('📦', '#5aff8a'); qm.scale.set(1, 0.5, 1); qm.position.set(0.8, 1.3, 0); fl.add(qm); crates[s.id + '|' + W.w.id] = crate; } } };
    V = { pos, meshes, fx, frameAt, lanes, ways, highlight, crates, dispose: () => { cancelAnimationFrame(raf); root.removeEventListener('resize', size); r3.dispose(); try { r3.forceContextLoss(); } catch (e) {} } };
  } catch (e) { console.warn('hull running 3D:', e); V = null; }
  const cap = t => { const c = el.querySelector('#hrcap'); if (c) c.textContent = t; };
  el.querySelectorAll('[data-hrcam]').forEach(b => b.onclick = () => { st.cam = b.dataset.hrcam; el.querySelectorAll('[data-hrcam]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  // ---- the race strip: everyone's place on the lap, shape + colour ----
  function strip() { const s = el.querySelector('#hrstrip'); if (!s) return; s.innerHTML = TR.stretches.map((x, i) => `<span class="hrtick" style="left:${i / N * 100}%"><b>${esc((WK[x.ways[0].kind] || {}).icon || '')}</b></span>`).join('') +
    R.racers.map(r => { const C = chOf(r), u = V ? V.pos[r.id].u : r.u, f = ((u % N) + N) % N / N; return `<span class="hrdot${r.id === ME ? ' me' : ''}" style="left:${f * 100}%;color:${C.colors[0]}">${SHAPE[C.id]}</span>`; }).join(''); }
  const stripIv = setInterval(() => { if (!st.closing) strip(); }, 250);
  // ---- the stretch plays out ----
  function play(ev) { return new Promise(res => { const si = (R.stretchNo - 1) % N, s = TR.stretches[si];
    if (!V || reduced() || st.skip) { for (const e of ev) if (V) { const P = V.pos[e.id]; P.u = e.u1; P.lane = (V.lanes[s.id] || {})[e.way] || 0; P.y = 0; P.spin = 0; P.moving = false; } return res(); }
    const dur = 6500, t0 = performance.now(), lane0 = {}, did = {}; for (const e of ev) { lane0[e.id] = V.pos[e.id].lane; did[e.id] = {}; }
    const M = id => V.meshes[id], posOf = id => M(id).position.clone();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur);
      for (const e of ev) { const P = V.pos[e.id], D0 = did[e.id], ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; P.moving = k < 1; P.u = e.u0 + (e.u1 - e.u0) * ease;
        const tl = (V.lanes[s.id] || {})[e.way] || 0; P.lane = lane0[e.id] + (tl - lane0[e.id]) * Math.min(1, k * 4) + (e.crowd && k > 0.4 && k < 0.6 ? Math.sin(k * 60) * 0.15 : 0);
        const lf = ((P.u % 1) + 1) % 1, rough = e.kind === 'roof' ? 1.3 * Math.max(0, Math.min(1, Math.min(lf, 1 - lf) * 8)) : 0;
        P.air = e.air && lf > 0.3 && lf < 0.75; P.y = (P.air ? Math.sin((lf - 0.3) / 0.45 * Math.PI) * (e.glide ? 3.6 : 2.4) : 0) + rough; if (e.anim === 'wall' && k > 0.2 && k < 0.8) { P.y += 0.8; P.roll = 0.9; } else P.roll = 0;
        P.spin = (e.mishap || e.spin) && k > 0.45 && k < 0.7 ? (k - 0.45) * 28 : 0;
        if (!D0.minor && k > 0.02) { D0.minor = 1; for (const mn of e.minors) { const p = posOf(e.id); if (mn.id === 'vent') V.fx.puff(p.clone().setY(1), 0xe8eef6, 8, 2.5); if (mn.id === 'charge') V.fx.spark(p.clone().setY(0.8), 0x7fd3ff, 12); if (mn.id === 'grip') V.fx.ring(p, 0xf0a63a); if (mn.id === 'trim') V.fx.ring(p.clone().setY(1), 0xc9a2ff); if (mn.id === 'use') { if (mn.anim === 'cool') V.fx.puff(p.clone().setY(0.8), 0x9fe8ff, 12, 1.2); else V.fx.spark(p.clone().setY(0.8), 0x7fffd0, 18); } } }
        if (e.boost && k < 0.6 && Math.random() < 0.5) V.fx.puff(posOf(e.id).setY(0.5), 0xff9a3a, 1, 0.3, 0.25);
        if (e.anim && !D0.act && k > 0.3) { D0.act = 1; const tg = e.target && M(e.target), p = posOf(e.id);
          if (e.anim === 'volley' && tg) V.fx.proj(p, tg, 0xd0d8e0, 'bolt', 6); if (e.anim === 'net' && tg) V.fx.proj(p, tg, 0x7fd3ff, 'net', 1);
          if (e.anim === 'slick' || e.anim === 'bombs') { const back = p.clone(); V.fx.decal(back, e.anim === 'slick' ? 0x101010 : 0x3a2a1a, 1.2); if (e.anim === 'bombs') for (let q = 0; q < 3; q++) setTimeout(() => { V.fx.puff(back.clone().setY(0.4), 0xff8a3a, 6, 2, 0.4); V.fx.spark(back, 0xffd060, 10); }, 200 + q * 180); }
          if (e.anim === 'smoke') V.fx.puff(p.clone().setY(0.6), 0x8a8a8a, 16, 0.8, 0.6); if (e.anim === 'mine' && tg) V.fx.proj(p, tg, 0xff3a3a, 'bomb', 1);
          if (e.anim === 'grab' && tg) { V.fx.proj(p, tg, 0x2e2a26, 'net', 2); V.fx.icon(tg, '🕷 grabbed!', '#b5562b'); } if (e.anim === 'shove' && tg) { V.fx.spark(tg.position.clone().setY(0.6), 0xffd060, 18); V.fx.icon(tg, '💥 shoved', '#e3b23c'); }
          if (e.anim === 'stomp') { V.fx.ring(p, 0xc9a2ff); V.fx.ring(p, 0xffffff); } if (e.anim === 'leap') V.fx.ring(p, 0xc9a2ff); if (e.anim === 'brace') V.fx.ring(p, 0xe3b23c);
          if (e.anim === 'draft') for (let q = 0; q < 6; q++) V.fx.puff(p.clone().setY(0.6), 0xcfe8ff, 1, 0.2, 0.12); }
        if (!D0.hit && e.hitBy.length && k > 0.42) { D0.hit = 1; V.fx.icon(M(e.id), e.hitBy.map(h => h.icon).join('') + ' hit', '#ff5a3a'); V.fx.spark(posOf(e.id).setY(0.6), 0xff5a3a, 10); }
        if (!D0.pk && e.pickup && k > 0.5) { D0.pk = 1; const c = V.crates[s.id + '|' + e.way]; if (c) { c.visible = false; V.fx.spark(c.getWorldPosition(new T.Vector3()), 0x5aff8a, 14); } V.fx.icon(M(e.id), '📦 ' + (H.weapons.find(w => w.id === e.pickup) || {}).label, '#5aff8a'); }
        if (!D0.mis && (e.mishap || e.spin) && k > 0.48) { D0.mis = 1; const p = posOf(e.id); V.fx.spark(p.clone().setY(0.5), 0xffd060, 20); V.fx.puff(p.clone().setY(0.5), 0x6a6a6a, 6, 1); V.fx.icon(M(e.id), (e.spin ? '🔥 ' : '💥 ') + e.cause, '#ffd060'); } }
      if (k >= 1 || st.skip) { for (const e of ev) { const P = V.pos[e.id]; P.u = e.u1; P.y = 0; P.spin = 0; P.roll = 0; P.moving = false; P.air = false; } return res(); } requestAnimationFrame(step); };
    step(); }); }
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
    if (R.done) { const res = o.done ? o.done(HR.result(R)) : {}; const out = HR.result(R).order;
      P.innerHTML = `<section class="bsum" role="region" aria-label="Race result"><h2>🏁 ${esc(TR.label)}: results</h2><ol>${out.map(r => `<li${r.you ? ' style="font-weight:bold"' : ''}>${r.place === 1 ? '🥇' : r.place === 2 ? '🥈' : r.place === 3 ? '🥉' : ''} ${esc(r.name)} <span class="muted">· ${r.time}s${r.mishaps ? ' · ' + r.mishaps + ' mishap' + (r.mishaps === 1 ? '' : 's') : ''}${r.hits ? ' · hit ' + r.hits + '×' : ''}</span></li>`).join('')}</ol>
        ${res && res.text ? `<p>${esc(res.text)}</p>` : ''}<button class="btn primary" id="hrclose">Back to the Game Room</button></section>${o.wide ? '' : `<section><h3 style="margin:0 0 4px">What happened</h3>${whatHTML()}</section>`}`; P.querySelector('#hrclose').onclick = close; P.querySelector('#hrclose').focus(); o.music && o.music('victory'); return; }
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
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn primary" id="hrgo">Go</button><button class="btn" id="hrsame"${R.last[ME] ? '' : ' aria-disabled="true"'}>Same as last time</button><button class="btn" id="hrauto">Plan it for me</button></div>
      ${o.wide ? '' : `<section class="card"><h3 style="margin:0 0 4px">Positions</h3>${standingsHTML(false)}</section><details class="card"><summary>What happened</summary>${whatHTML()}</details><details class="card"><summary>Route types</summary>${legendHTML()}</details>`}<button class="btn small" id="hrquit">Retire from the race</button>`;
    st.err = '';
    P.querySelectorAll('[name="hrway"]').forEach(x => x.onchange = () => { p.way = x.value; draw(); const f = P.querySelector(`[name="hrway"][value="${p.way}"]`); if (f) f.focus(); });
    P.querySelectorAll('[data-hrthr]').forEach(x => x.onclick = () => { if (x.getAttribute('aria-disabled') === 'true') return; p.throttle = x.dataset.hrthr; draw(); P.querySelector(`[data-hrthr="${p.throttle}"]`).focus(); });
    P.querySelectorAll('[data-hrmin]').forEach(x => x.onclick = () => { const e = HR.minor(R, ME, x.dataset.hrmin); if (e) { st.err = e; o.sound && o.sound('error'); } else { o.sound && o.sound('click'); const M = H.minor.find(m => m.id === x.dataset.hrmin); o.announce(M.label + ' done.'); if (V) { const pp = V.meshes[ME].position.clone(); if (M.id === 'vent') V.fx.puff(pp.setY(1), 0xe8eef6, 8, 2.5); else if (M.id === 'charge') V.fx.spark(pp.setY(0.8), 0x7fd3ff, 12); else V.fx.ring(pp, 0xf0a63a); } }
      const id = x.dataset.hrmin; draw(); const f = P.querySelector(`[data-hrmin="${id}"]`); if (f) f.focus(); });
    P.querySelector('#hrmove').onchange = e => { p.move = e.target.value; };
    P.querySelector('#hrgo').onclick = () => go({ throttle: p.throttle, way: p.way, move: p.move || null, strict: true });
    P.querySelector('#hrsame').onclick = () => { if (R.last[ME]) go('same'); };
    P.querySelector('#hrauto').onclick = () => go('auto');
    P.querySelector('#hrquit').onclick = () => { if (confirm('Retire from the race?')) close(); }; }
  async function go(plan) { if (st.anim) return; const er = HR.plan(R, ME, plan); if (er) { st.err = er; draw(); return; } o.sound && o.sound('click'); const ev = HR.resolve(R); newCam(); const lines = record(ev);
    const s = TR.stretches[(R.stretchNo - 1) % N], P = el.querySelector('#hrpanel'); if (V) V.highlight(R.stretchNo - 1, (ev.find(e => e.id === ME) || {}).way);
    P.innerHTML = `<p><strong>${esc(s.label)}</strong>…</p><button class="btn" id="hrskip">Skip ▶▶</button><section class="card"><h3 style="margin:0 0 4px">This stretch</h3>${lines.length ? `<ul style="margin:0;padding-left:18px;font-size:.88rem">${lines.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted small">A clean run for everyone.</p>'}</section><section class="card"><h3 style="margin:0 0 4px">Positions</h3>${standingsHTML(false)}</section>`; leftDraw();
    const sk = P.querySelector('#hrskip'); st.skip = false; sk.onclick = () => { st.skip = true; }; sk.focus();
    st.anim = true; const me = ev.find(e => e.id === ME); if (me) o.announce((me.mishap || me.spin ? 'You had a mishap: ' + me.cause + '. ' : '') + (me.hitBy.length ? 'Hit by ' + me.hitBy.map(h => h.name + '’s ' + h.what).join(', ') + '. ' : '') + (me.moveLabel ? 'You used ' + me.moveLabel + '. ' : '') + (me.fireLabel ? 'You fired the ' + me.fireLabel + '. ' : '') + (me.pickup ? 'You picked up a ' + (H.weapons.find(w => w.id === me.pickup) || {}).label + '. ' : '') + 'You are ' + ord(me.place) + '.');
    await play(ev); st.anim = null; draw(); }
  function close() { if (st.closing) return; st.closing = true; clearInterval(stripIv); if (V) V.dispose(); el.remove(); document.body.classList.remove('inbattle'); if (o.closed) o.closed(); }
  newCam(); draw(); const f0 = el.querySelector('#hrpanel input:not([disabled])'); if (f0) f0.focus();
  return { close, R, debug: () => ({ pos: V ? JSON.parse(JSON.stringify(V.pos)) : null }) };
}
root.HRVIEW = { open };
})(typeof window !== 'undefined' ? window : globalThis);
