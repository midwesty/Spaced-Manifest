/* SPACED: Manifest — the battle screen (v0.125). The 3D Sphere, every move animated, camera cuts on big hits,
   and the controls: the turn list, Orders, the Helm bar, ship cards, the battle log. Everything on screen is
   also a list or a button (keyboard and screen readers), shapes back up every colour, and Reduce motion swaps
   camera moves and particles for still frames and captions. The fight itself is run by js/battle.js. */
(function (root) {
'use strict';
const T = root.THREE, BT = root.BATTLE;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const SIDE = { us: { col: '#7fd3ff', shape: '▲', word: 'ours' }, them: { col: '#ff6a5a', shape: '✖', word: 'enemy' }, neutral: { col: '#e0b04a', shape: '◆', word: 'neutral' } };
const INTENT = { attack: ['⌖', 'Will fire'], ram: ['⬢', 'Will ram'], heal: ['✚', 'Will mend an ally'], jam: ['≋', 'Will jam'], close: ['➤', 'Will close in'], flank: ['↻', 'Will flank'], brace: ['⛨', 'Will brace'], missile: ['✦', 'Will fire missiles'], launch: ['▣', 'Will launch a fighter'] };

/* ---------- 3D: the Sphere ---------- */
function scene3d(host, B, D, SIMS, hooks) { const ME = hooks.me || 'gale';
  if (!T || !root.V3D || !root.V3D.ok) return null;
  const cv = document.createElement('canvas'); cv.className = 'bcanvas'; cv.setAttribute('aria-hidden', 'true'); host.appendChild(cv);
  let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false }); } catch (e) { cv.remove(); return null; }
  r.setPixelRatio(root.GFXPR ? root.GFXPR() : Math.min(2, root.devicePixelRatio || 1)); r.setClearColor(0x05060a);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.1, 2000); scene.add(new T.AmbientLight(0xffffff, 0.55)); const sun = new T.DirectionalLight(0xfff0d8, 1.1); sun.position.set(-60, 40, 30); scene.add(sun); root.LOOK.env(r, scene);
  // v0.257: the Scrap Pit: a dome in the bar's back room, a cheering ring all round
  if (hooks.pit) { scene.background = new T.Color(0x120d0b); const dome = new T.Mesh(new T.SphereGeometry(30, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff8a3a, wireframe: true, transparent: true, opacity: 0.08 })); dome.position.y = -6; scene.add(dome);
    const floor = new T.Mesh(new T.CircleGeometry(30, 48), new T.MeshLambertMaterial({ color: 0x2e2a26 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -6; scene.add(floor); const ring = new T.Mesh(new T.RingGeometry(26, 27, 48), new T.MeshBasicMaterial({ color: 0xf0a63a, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = -5.9; scene.add(ring);
    const crowd = [0xb5562b, 0x4fc2b2, 0xd9a85a, 0x7a5a9a, 0x6fb04a, 0xc0392b]; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, rr = 31 + (i % 3) * 1.6, m = new T.Mesh(new T.CapsuleGeometry ? new T.CapsuleGeometry(0.45, 0.9, 3, 6) : new T.CylinderGeometry(0.45, 0.45, 1.6, 6), new T.MeshLambertMaterial({ color: crowd[i % crowd.length] })); m.position.set(Math.cos(a) * rr, -5 + (i % 3) * 1.1, Math.sin(a) * rr); m.userData.cheer = i; scene.add(m); }
    const sign = new T.Mesh(new T.PlaneGeometry(10, 1.6), new T.MeshBasicMaterial({ color: 0xff3b6b })); sign.position.set(0, 16, -28); scene.add(sign); }
  else { const g = new T.BufferGeometry(), n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = 600 + Math.random() * 300, s = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(th) * s * rr; p[i * 3 + 1] = u * rr; p[i * 3 + 2] = Math.sin(th) * s * rr; }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false })));
    const star = new T.Mesh(new T.SphereGeometry(28, 24, 16), new T.MeshBasicMaterial({ color: 0xffd28a })); star.position.set(-420, 160, -260); scene.add(star);
    const halo = new T.Mesh(new T.SphereGeometry(46, 24, 16), new T.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.18 })); halo.position.copy(star.position); scene.add(halo); }
  // the shells and berths
  const shellGrp = new T.Group(); scene.add(shellGrp);
  for (const sh of B.R.shells) { const m = new T.Mesh(new T.SphereGeometry(sh.r, 28, 18), new T.MeshBasicMaterial({ color: 0x3a5a7a, wireframe: true, transparent: true, opacity: sh.id === 'inner' ? 0.10 : 0.06 })); m.scale.y = 0.8; shellGrp.add(m); }
  const berthMeshes = B.berths.map(b => { const m = new T.Mesh(new T.TorusGeometry(0.55, 0.05, 6, 20), new T.MeshBasicMaterial({ color: 0x5f86a8, transparent: true, opacity: 0.16 })); m.position.set(b.x, b.y, b.z); m.lookAt(0, 0, 0); scene.add(m); return m; });
  // ships
  const ships = new Map(), fx = [];
  function shipModel(s) {
    let ally = null; if (s.id !== ME && s.cls === 'gale' && s.owner && hooks.shipOf && root.V3D.hullModel) { try { const XS = hooks.shipOf(s.owner); if (XS) ally = root.V3D.hullModel(XS, D); } catch (e) { console.warn('fleet mate ship model:', e); } }   // v0.136: fleet mates' Gales as themselves
    const outer = new T.Group(), inner = (hooks.pit && hooks.robotOf && root.V3D.robot) ? root.V3D.robot(hooks.robotOf(s)) : ally || ((s.id === ME && SIMS && root.V3D.hullModel) ? root.V3D.hullModel(SIMS, D) : root.V3D.npcShipModel({ cls: s.craftCls || (s.cls === 'gale' ? 'freighter' : 'gunship'), colors: s.colors }, D));
    const m = inner || new T.Mesh(new T.ConeGeometry(0.6, 1.6, 6), new T.MeshLambertMaterial({ color: SIDE[s.side].col })); if (!hooks.pit) m.rotation.y = -Math.PI / 2;
    const len = s.cls === 'gale' ? 5 : s.wingOf ? 1.6 : 2.2 * (s.size || 1),   /* v0.133: sized so neighbours (5.8 apart at the closest) never overlap */ hold = new T.Group(); hold.add(m); const box = new T.Box3().setFromObject(hold), sz = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3()), k = len / Math.max(sz.x, sz.y, sz.z, 0.01);
    m.position.sub(ctr); hold.scale.setScalar(k); outer.add(hold);
    const shield = new T.Mesh(new T.SphereGeometry(len * 0.62, 20, 14), new T.MeshBasicMaterial({ color: s.side === 'us' ? 0x7fd3ff : 0xff8a6a, transparent: true, opacity: 0, depthWrite: false })); outer.add(shield);
    const ring = new T.Mesh(new T.RingGeometry(len * 0.62, len * 0.62 + 0.14, 40), new T.MeshBasicMaterial({ color: SIDE[s.side].col, transparent: true, opacity: 0.5, side: T.DoubleSide })); ring.rotation.x = Math.PI / 2; outer.add(ring);
    scene.add(outer); const b = B.berths[s.berth]; outer.position.set(b.x, b.y, b.z);
    return { g: outer, model: hold, shield, ring, spin: 0, lunge: null, move: null, dim: 0 };
  }
  function sync() { for (const s of B.ships) { let o = ships.get(s.id); if (!o) { o = shipModel(s); ships.set(s.id, o); } o.ring.visible = !s.down && !s.gone; if (s.gone && o.g.visible && !o.move) o.g.visible = false; } }
  sync();
  const clouds = new Map();
  const fields = new Map();   // each field looks like what it does: fire flickers, drag ripples, static crackles
  function syncFields() { const live = new Set(), F = D.battle.fields || {}; for (const f of B.fields || []) { if (f.turns <= 0) continue; live.add(f.id); if (fields.has(f.id)) continue; const K = F[f.kind] || {}, col = new T.Color(K.color || '#ffffff'), b = B.berths[f.berth], grp = new T.Group(); grp.position.set(b.x, b.y, b.z);
      const n = K.look === 'fire' ? 90 : 70, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r0 = Math.random() * 2.6, s2 = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(th) * s2 * r0; p[i * 3 + 1] = u * r0; p[i * 3 + 2] = Math.sin(th) * s2 * r0; }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); grp.add(new T.Points(g, new T.PointsMaterial({ color: col, size: K.look === 'fire' ? 0.5 : 0.3, transparent: true, opacity: 0.8, depthWrite: false })));
      if (K.look === 'ripple') for (let i = 0; i < 3; i++) { const r0 = new T.Mesh(new T.TorusGeometry(1.4 + i * 0.9, 0.08, 6, 36), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 - i * 0.12 })); r0.rotation.x = Math.PI / 2; grp.add(r0); }
      grp.add(new T.Mesh(new T.SphereGeometry(2.8, 16, 12), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, depthWrite: false }))); grp.userData = { look: K.look }; scene.add(grp); fields.set(f.id, grp); }
    for (const [id, m] of fields) if (!live.has(id)) { scene.remove(m); fields.delete(id); } }
  function animFields(dt, now) { if (calm()) return; for (const g of fields.values()) { const L = g.userData.look, pts = g.children[0].material;
      if (L === 'ripple') g.children.forEach((c, i) => { if (c.geometry && c.geometry.type === 'TorusGeometry') c.scale.setScalar(1 + 0.15 * Math.sin(now / 400 + i)); });
      else if (L === 'fire') { g.rotation.y += dt * 1.2; pts.opacity = 0.6 + 0.35 * Math.sin(now / 90); } else { g.rotation.x += dt * 2; g.rotation.z += dt * 1.3; pts.size = 0.2 + Math.random() * 0.25; } } }
  function syncClouds() { const live = new Set(); for (const c of B.clouds || []) { if (c.hp <= 0 || c.turns <= 0) continue; live.add(c.id); if (!clouds.has(c.id)) { const g = new T.BufferGeometry(), n = 60, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r0 = 1.2 + Math.random() * 1.6, s2 = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(th) * s2 * r0; p[i * 3 + 1] = u * r0; p[i * 3 + 2] = Math.sin(th) * s2 * r0; }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({ color: 0xdfe6ee, size: 0.35, transparent: true, opacity: 0.7, depthWrite: false })); const b = B.berths[c.berth]; m.position.set(b.x, b.y, b.z); scene.add(m); clouds.set(c.id, m); } }
    for (const [id, m] of clouds) if (!live.has(id)) { scene.remove(m); clouds.delete(id); } }
  // particles: a small pool of points
  const PN = 900, pg = new T.BufferGeometry(), pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), pv = new Float32Array(PN * 3), pl = new Float32Array(PN);
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); const pts = new T.Points(pg, new T.PointsMaterial({ size: 0.45, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })); scene.add(pts); let pi = 0;
  for (let i = 0; i < PN; i++) pp[i * 3 + 1] = 99999;
  function burst(at, col, n, speed, life) { if (calm()) n = Math.min(n, 6); const c = new T.Color(col); for (let k = 0; k < n; k++) { const i = pi++ % PN, u = Math.random() * 2 - 1, th = Math.random() * 6.283, s2 = Math.sqrt(1 - u * u), v = speed * (0.4 + Math.random() * 0.8);
    pp[i * 3] = at.x; pp[i * 3 + 1] = at.y; pp[i * 3 + 2] = at.z; pv[i * 3] = Math.cos(th) * s2 * v; pv[i * 3 + 1] = u * v; pv[i * 3 + 2] = Math.sin(th) * s2 * v; pl[i] = life * (0.6 + Math.random() * 0.6); pc[i * 3] = c.r; pc[i * 3 + 1] = c.g; pc[i * 3 + 2] = c.b; } }
  // beams and bolts
  function beam(a, b, col, ms, width) { const d = new T.Vector3().subVectors(b, a), L = d.length(), m = new T.Mesh(new T.CylinderGeometry(width || 0.12, width || 0.12, L, 6, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 }));
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); scene.add(m); fx.push({ m, t: 0, life: ms / 1000, fade: true }); }
  function bolt(a, b, col, ms, delay, onHit, arc) { const m = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), new T.MeshBasicMaterial({ color: col })); m.position.copy(a); m.visible = false; scene.add(m); const mid = arc ? a.clone().lerp(b, 0.5).add(new T.Vector3((Math.random() - 0.5) * arc, arc * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * arc)) : null; fx.push({ m, t: -(delay || 0) / 1000, life: ms / 1000, from: a.clone(), to: b.clone(), mid, onHit, trail: col }); }
  const P = id => { const o = ships.get(id); return o ? o.g.position.clone() : new T.Vector3(); };
  const sCol = s => s && s.side === 'us' ? 0x9fe6ff : 0xff7a5a;
  // the camera: presets, drag to orbit, pinch or wheel to zoom; cuts for the big moments
  const C = { yaw: -0.6, pitch: 0.42, dist: 62, tx: 0, ty: 0, tz: 0, goal: null, cut: null }; let drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: C.yaw, pitch: C.pitch, moved: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; C.yaw = drag.yaw - dx * 0.006; C.pitch = Math.max(-1.2, Math.min(1.35, drag.pitch + dy * 0.005)); C.goal = null; });
  cv.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && !d.moved) pickAt(e); });
  cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = Math.max(14, Math.min(140, C.dist * (e.deltaY > 0 ? 1.1 : 0.9))); C.goal = null; }, { passive: false });
  let pinch = null; cv.addEventListener('touchmove', e => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) C.dist = Math.max(14, Math.min(140, C.dist * pinch / d)); pinch = d; } }, { passive: true }); cv.addEventListener('touchend', () => { pinch = null; });
  const ray = new T.Raycaster();
  let HL = null, pathLine = null;   // v0.133: the berths you can pick right now, and a line to the one you chose
  function pickAt(e) { const rc = cv.getBoundingClientRect(), v = new T.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); ray.setFromCamera(v, cam); let best = null, bd = 1e9;
    if (HL && HL.length && hooks.pickBerth) { let bb = null, bdd = 1e9; for (const i of HL) { const d = ray.ray.distanceToPoint(berthMeshes[i].position); if (d < 2.4 && d < bdd) { bdd = d; bb = i; } } if (bb != null) { hooks.pickBerth(bb); return; } }
    for (const [id, o] of ships) { if (!o.g.visible) continue; const d = ray.ray.distanceToPoint(o.g.position); if (d < 3 && d < bd) { bd = d; best = id; } } if (best && hooks.pick) hooks.pick(best); }
  function preset(k) { const g = P(ME); C.cut = null; if (k === 'overview') C.goal = { yaw: -0.6, pitch: 0.42, dist: 62, t: [0, 0, 0] }; else if (k === 'mine') { const f = BT.foes(B, BT.shipById(B, ME)), c = f.length ? f.reduce((a, s) => a.add(P(s.id)), new T.Vector3()).multiplyScalar(1 / f.length) : new T.Vector3(); const d = new T.Vector3().subVectors(g, c).normalize();
      C.goal = { yaw: Math.atan2(d.x, d.z), pitch: 0.3, dist: 26, t: [g.x, g.y, g.z] }; } else if (k === 'target' && hooks.sel && hooks.sel()) { const t = P(hooks.sel()); C.goal = { yaw: C.yaw, pitch: 0.25, dist: 18, t: [t.x, t.y, t.z] }; } }
  function cut(aId, bId, ms) {   // a short dramatic shot: close behind the attacker, looking at the target
    if (calm()) return; const a = P(aId), b = P(bId), d = new T.Vector3().subVectors(a, b).normalize(), pos = a.clone().addScaledVector(d, 7).add(new T.Vector3(0, 2.2, 0)); C.cut = { pos, look: b, until: performance.now() + ms };
  }
  let raf = 0, last = performance.now(), W = 0, H = 0;
  function size() { const rc = host.getBoundingClientRect(); W = Math.max(50, rc.width); H = Math.max(50, rc.height); r.setSize(W, H, false); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cam.aspect = W / H; cam.updateProjectionMatrix(); }
  size(); const ro = root.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host);
  const tmp = new T.Vector3();
  function frame() {
    raf = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; const still = calm();
    if (hooks.tick) hooks.tick(dt); syncClouds(); syncFields(); animFields(dt, now); for (const m of clouds.values()) if (!calm()) m.rotation.y += dt * 0.3;
    // ships: glide to berths, turn toward their facing, drift when disabled
    for (const s of B.ships) { const o = ships.get(s.id); if (!o) continue; const b = B.berths[s.berth];
      if (o.move) { o.move.t += dt / o.move.dur; const k = Math.min(1, o.move.t), e2 = k * k * (3 - 2 * k); o.g.position.lerpVectors(o.move.a, o.move.b, e2); o.g.position.y += Math.sin(k * Math.PI) * 2.5; if (!still && Math.random() < 0.6) burst(o.g.position, 0xffb06a, 1, 0.6, 0.5); if (k >= 1) o.move = null; }
      else if (!o.lunge) { tmp.set(b.x, b.y, b.z); if (s.withdrawing != null && !s.gone) { const out = (B.R.withdrawTurns - s.withdrawing + 1) * 2.2, L = Math.hypot(b.x, b.y, b.z) || 1; tmp.set(b.x + b.x / L * out, b.y + b.y / L * out, b.z + b.z / L * out); if (!still && Math.random() < 0.4) burst(o.g.position, 0xffb06a, 1, 0.5, 0.6); } o.g.position.lerp(tmp, still ? 1 : 0.08); }   // v0.135: pulling out drifts toward the edge
      if (o.lunge) { o.lunge.t += dt / o.lunge.dur; const k = Math.min(1, o.lunge.t), q = k < 0.5 ? k * 2 : (1 - k) * 2; o.g.position.lerpVectors(o.lunge.a, o.lunge.b, q * 0.75); if (k >= 1) o.lunge = null; }
      const f = s.facing && ships.get(s.facing); if (!s.down && f) { const m = new T.Matrix4().lookAt(f.g.position, o.g.position, new T.Vector3(0, 1, 0)), q = new T.Quaternion().setFromRotationMatrix(m); o.g.quaternion.slerp(q, still ? 1 : 0.06); }
      if (s.down) { o.dim = Math.min(1, o.dim + dt * 0.5); if (!still) { o.g.rotation.z += dt * 0.25; o.g.rotation.x += dt * 0.12; if (Math.random() < 0.15) burst(o.g.position, 0x666666, 1, 0.3, 1.6); } }
      if (o.shield.material.opacity > 0) o.shield.material.opacity = Math.max(0, o.shield.material.opacity - dt * 0.9);
      o.ring.material.opacity = hooks.sel && hooks.sel() === s.id ? 0.95 : s.down ? 0.12 : 0.45; }
    // effects
    for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; if (e.t < 0) continue; const k = e.t / e.life;
      if (e.from) { e.m.visible = true; const kk = Math.min(1, k); if (e.mid) { const a1 = e.from.clone().lerp(e.mid, kk), a2 = e.mid.clone().lerp(e.to, kk); e.m.position.copy(a1.lerp(a2, kk)); } else e.m.position.lerpVectors(e.from, e.to, kk); if (!still && e.trail != null && Math.random() < 0.8) burst(e.m.position, e.trail, 1, 0.2, 0.25); if (k >= 1) { if (e.onHit) e.onHit(); scene.remove(e.m); fx.splice(i, 1); } }
      else { if (e.fade) e.m.material.opacity = Math.max(0, 1 - k); if (e.grow) e.m.scale.setScalar(1 + k * e.grow); if (k >= 1) { scene.remove(e.m); fx.splice(i, 1); } } }
    for (let i = 0; i < PN; i++) { if (pl[i] <= 0) continue; pl[i] -= dt; pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt; if (pl[i] <= 0) pp[i * 3 + 1] = 99999; }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    // camera
    if (C.cut && now < C.cut.until) { cam.position.lerp(C.cut.pos, 0.2); cam.lookAt(C.cut.look); }
    else { C.cut = null; if (C.goal) { const g = C.goal, a = still ? 1 : 0.07; C.yaw += (g.yaw - C.yaw) * a; C.pitch += (g.pitch - C.pitch) * a; C.dist += (g.dist - C.dist) * a; C.tx += (g.t[0] - C.tx) * a; C.ty += (g.t[1] - C.ty) * a; C.tz += (g.t[2] - C.tz) * a; }
      else if (!drag && !still) C.yaw += dt * 0.02;
      cam.position.set(C.tx + Math.sin(C.yaw) * Math.cos(C.pitch) * C.dist, C.ty + Math.sin(C.pitch) * C.dist, C.tz + Math.cos(C.yaw) * Math.cos(C.pitch) * C.dist); cam.lookAt(C.tx, C.ty, C.tz); }
    r.render(scene, cam);
    if (hooks.labels) hooks.labels(id => { const o = ships.get(id); if (!o || !o.g.visible) return null; const v = o.g.position.clone().project(cam); if (v.z > 1) return null; return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; });
  }
  frame();
  // one event, animated; resolves when it's done (speed 0 = skip)
  function play(e, spd) {
    return new Promise(done => { sync(); const s = e.who && BT.shipById(B, e.who), t = e.target && BT.shipById(B, e.target), ms = spd ? 900 / spd : 0, still = calm();
      if (!ms) { if (e.fx === 'burn' && s) { const o = ships.get(s.id), b = B.berths[s.berth]; if (o) o.g.position.set(b.x, b.y, b.z); } return done(); }
      const hitFx = (h, at) => { if (!h || h.miss) { burst(at, 0x8899aa, 4, 2, 0.4); return; } const tg = ships.get(h.target); if (h.sh > 0 && tg) tg.shield.material.opacity = 0.55; burst(at, h.crit ? 0xffe066 : 0xff9a3a, h.crit ? 60 : 22, h.crit ? 9 : 5, 0.8); if (h.dmg > 0 && tg && !still) { tg.g.position.x += (Math.random() - 0.5) * 0.6; } };
      const A = s ? P(s.id) : null, Tp = t ? P(t.id) : null, big = e.crit || (e.hits || []).some(h => h.dmg > 0 && t && h.dmg >= t.hullMax * 0.22);
      if (big && s && t && hooks.cut !== false) { cut(s.id, t.id, ms * 1.6); if (hooks.flash) hooks.flash(e); }
      switch (e.fx) {
        case 'laser': case 'enemyfire': { const col = sCol(s); (e.hits || [{ target: e.target }]).forEach((h, k) => { const at = P(h.target || e.target); setTimeout(() => { beam(A, at, col, 260, e.crit ? 0.22 : 0.12); hitFx(h, at); }, k * 120); }); if (hooks.sound) hooks.sound(s.side === 'us' ? 'laser' : 'laser'); break; }
        case 'volley': { (e.hits || []).forEach((h, k) => { const at = P(h.target); bolt(A, at, 0xffd23a, ms * 0.45, k * 90, () => hitFx(h, at)); }); if (hooks.sound) hooks.sound('ion'); break; }
        case 'ram': { const o = ships.get(s.id); if (o && !still) o.lunge = { a: A, b: Tp, t: 0, dur: ms / 1000 }; setTimeout(() => { hitFx((e.hits || [])[0], Tp); if (hooks.sound) hooks.sound('impact'); }, ms * 0.4); break; }
        case 'missiles': { (e.hits || []).forEach((h, k) => { const at = P(h.target); const cl = h.flak && (B.clouds || []).find(c => c.id === h.cloud), cp = cl ? new T.Vector3(B.berths[cl.berth].x, B.berths[cl.berth].y, B.berths[cl.berth].z) : null;
            bolt(A, cp || at, s && s.side === 'us' ? 0xffe066 : 0xff8a3a, ms * 0.8, k * 110, () => { if (cp) { burst(cp, 0xdfe6ee, 30, 4, 0.6); if (hooks.sound) hooks.sound('impact'); } else hitFx(h, at); }, 6); }); if (hooks.sound) hooks.sound('launch'); break; }
        case 'charge': { for (let k = 0; k < 5; k++) setTimeout(() => burst(A, 0x9fe6ff, 18, 1.2, 0.5), still ? 0 : k * 120); if (hooks.sound) hooks.sound('rumble'); break; }
        case 'lance': { const end = Tp.clone().sub(A).multiplyScalar(1.8).add(A); beam(A, end, 0xbff4ff, ms * 0.8, 0.6); beam(A, end, 0xffffff, ms * 0.6, 0.25); (e.hits || []).forEach(h => hitFx(Object.assign({}, h, { crit: !h.miss }), P(h.target))); if (hooks.sound) hooks.sound('explosion'); break; }
        case 'tractor': { beam(A, Tp, 0x7fb0ff, ms * 0.9, 0.35); burst(Tp, 0x7fb0ff, 16, 1.5, 0.6); (e.hits || []).forEach(h => hitFx(h, P(h.target))); if (hooks.sound) hooks.sound('shield'); break; }
        case 'harpoon': { bolt(A, Tp, 0xd0d6dc, ms * 0.4, 0, () => { burst(Tp, e.miss ? 0x8899aa : 0xffd23a, 26, 3, 0.6); bolt(Tp, A, 0xd0d6dc, ms * 0.4, 0); }); if (hooks.sound) hooks.sound('launch'); break; }
        case 'field': { const b = B.berths[e.to]; if (b) { const at = new T.Vector3(b.x, b.y, b.z); bolt(A, at, 0xffffff, ms * 0.5, 0, () => burst(at, 0xffffff, 40, 4, 0.6), 4); } if (hooks.sound) hooks.sound('ion'); break; }
        case 'chaff': { burst(A, 0xdfe6ee, 50, 3, 1.2); if (hooks.sound) hooks.sound('vent'); break; }
        case 'drones': { for (let k = 0; k < (still ? 3 : 14); k++) bolt(A, Tp || A, 0x9fffb0, ms * 0.6, k * 25, k === 0 && e.hits ? () => hitFx(e.hits[0], Tp) : null); if (hooks.sound) hooks.sound('ion'); break; }
        case 'heal': { for (let k = 0; k < 4; k++) setTimeout(() => burst(Tp || A, 0x7dffa0, 14, 2, 1.1), k * 120); if (hooks.sound) hooks.sound('revived'); break; }
        case 'jam': { const m = new T.Mesh(new T.TorusGeometry(2, 0.12, 6, 30), new T.MeshBasicMaterial({ color: 0xc9a2ff, transparent: true })); m.position.copy(Tp); scene.add(m); fx.push({ m, t: 0, life: ms / 1000, fade: true, grow: 1.2 }); burst(Tp, 0xc9a2ff, 20, 3, 0.7); if (hooks.sound) hooks.sound('ion'); break; }
        case 'scan': { const m = new T.Mesh(new T.SphereGeometry(2.4, 18, 12), new T.MeshBasicMaterial({ color: 0x7fd3ff, wireframe: true, transparent: true })); m.position.copy(Tp); scene.add(m); fx.push({ m, t: 0, life: ms / 1000, fade: true, grow: 0.8 }); beam(A, Tp, 0x7fd3ff, 400, 0.05); if (hooks.sound) hooks.sound('cam'); break; }
        case 'withdraw': { const o = ships.get(s.id); if (o) o.shield.material.opacity = 0.4; for (let k = 0; k < 4; k++) setTimeout(() => burst(P(s.id), 0xffb06a, 14, 1.4, 0.6), still ? 0 : k * 120); if (hooks.sound) hooks.sound('launch'); break; }
        case 'burn': { const o = ships.get(s.id), b = B.berths[s.berth]; if (o) { if (still) o.g.position.set(b.x, b.y, b.z); else o.move = { a: o.g.position.clone(), b: new T.Vector3(b.x, b.y, b.z), t: 0, dur: ms / 1000 * 1.2 }; } if (hooks.sound) hooks.sound('launch'); break; }
        case 'brace': case 'shield': { const o = ships.get((t || s).id); if (o) o.shield.material.opacity = 0.7; if (hooks.sound) hooks.sound('shield'); break; }
        case 'vent': { burst(Tp || A, 0xffffff, 40, 3, 1.4); if (hooks.sound) hooks.sound('vent'); break; }
        case 'turn': case 'power': { burst(Tp || A, 0x7fd3ff, 8, 1, 0.5); break; }
        case 'launch': { const w = t && ships.get(t.id); if (w) { const b = B.berths[t.berth]; w.g.position.copy(A); w.move = { a: A, b: new T.Vector3(b.x, b.y, b.z), t: 0, dur: ms / 1000 }; } if (hooks.sound) hooks.sound('launch'); break; }
        case 'down': { burst(Tp, 0xff7a2a, still ? 6 : 140, 10, 1.6); burst(Tp, 0x333333, still ? 2 : 60, 4, 2.4); if (hooks.sound) hooks.sound('explosion'); break; }
        case 'breach': case 'stall': { burst(Tp, 0xff5a3a, 16, 2, 0.6); break; }
        case 'win': case 'lose': { preset('overview'); break; }
      }
      setTimeout(done, (e.helm ? 0.5 : 1) * ms + (big && !still ? ms * 0.6 : 0));
    });
  }
  return { play, preset, size, sync, berthPos: i => { const v = berthMeshes[i].position.clone().project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; }, highlight(list, chosen) { HL = list || null; berthMeshes.forEach((m, i) => { const on = list && list.includes(i), ch = chosen === i; m.material.color.set(ch ? 0xffd23a : on ? 0x9fffb0 : 0x5f86a8); m.material.opacity = ch ? 1 : on ? 0.95 : 0.16; m.scale.setScalar(ch ? 3.2 : on ? 2.2 : 1); });
      if (pathLine) { scene.remove(pathLine); pathLine = null; } if (chosen != null && berthMeshes[chosen]) { const a = P(ME), b = berthMeshes[chosen].position, g2 = new T.BufferGeometry().setFromPoints([a, b.clone()]); pathLine = new T.Line(g2, new T.LineDashedMaterial({ color: 0xffd23a, dashSize: 0.8, gapSize: 0.5, transparent: true, opacity: 0.9 })); pathLine.computeLineDistances(); scene.add(pathLine); } },
    dispose() { cancelAnimationFrame(raf); if (ro) ro.disconnect(); r.dispose(); cv.remove(); } };
}

/* ---------- the screen ---------- */
function open(o) {   // o: { B, D, S (our ship, for its model), settings, done(result), sound(id), music(id), announce(t), toast(t), save(B) }
  const B = o.B, D = o.D, el = document.createElement('div'); el.id = 'battle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Battle');
  el.innerHTML = `<div class="bwrap"><div class="bstage" id="bstage"><div class="blabels" id="blabels"></div><div class="bcap" id="bcap" aria-hidden="true"></div><div class="bbanner" id="bbanner" hidden></div>
      <div class="bcams" role="group" aria-label="Camera">${[['overview', '🌐 Overview'], ['mine', '⛵ My ship'], ['target', '⌖ Target']].map(([k, l]) => `<button class="btn small" data-bcam="${k}">${l}</button>`).join('')}</div></div>
    <div class="bpanel" id="bpanel"></div></div>`;
  document.body.appendChild(el); document.body.classList.add('inbattle');
  const st = { sel: null, mode: null, move: null, speed: (o.settings && o.settings.battleSpeed) || 1, filter: 'all', busy: false, seen: B.log.length, logOpen: true, closing: false, pend: null, replay: !!o.replay, tut: o.tutorial && !o.replay && D.battle.tutorial ? 0 : -1 };
  const TUT = (D.battle.tutorial || {}).steps || [];
  function tutNext(why) { if (st.tut < 0) return; const s0 = TUT[st.tut]; if (!s0 || (why !== 'next' && s0.until !== why)) return; st.tut++; if (st.tut >= TUT.length) { st.tut = -1; if (o.tutorialDone) o.tutorialDone(); } else o.announce('CAM: ' + TUT[st.tut].text); draw(); }
  const ME = o.me || 'gale', MP = o.mp || null, $ = s => el.querySelector(s), g = () => BT.shipById(B, ME);
  const V = scene3d($('#bstage'), B, D, o.S, { me: ME, pit: !!o.pit, robotOf: o.robotOf || null, shipOf: o.shipOf || null, pick: id => onPick(id), sel: () => st.sel, tick: dt => { if (!B.over && !st.paused) BT.helmTick(B, dt * (o.settings && o.settings.helmSpeed ? o.settings.helmSpeed : 1)); }, labels: placeLabels, sound: o.sound, flash: e => flash(e), pickBerth: i => onPickBerth(i) });
  if (!V) { $('#bstage').insertAdjacentHTML('afterbegin', '<p class="muted" style="padding:12px">3D isn’t available on this device, so the battle runs from the lists alone.</p>'); }
  el.querySelectorAll('[data-bcam]').forEach(b => b.onclick = () => { if (V) V.preset(b.dataset.bcam); });
  // labels over the ships: shape and colour by side, hull and shield bars, effects, and what enemies mean to do
  function labelHTML(s) { const c = BT.card(B, ME, s.id), sd = SIDE[s.side], it = s.side === 'them' && !s.down ? B.intent[s.id] : null, tier = c ? c.tier : 1, shows = it && tier >= 2;
    const bars = c && c.hullMax ? `<span class="bbar"><i style="width:${Math.max(0, c.hull / c.hullMax * 100)}%"></i></span>${c.shMax ? `<span class="bbar sh"><i style="width:${Math.max(0, c.sh / c.shMax * 100)}%"></i></span>` : ''}` : '';
    const eff = (c ? c.effects : []).map(k => (D.battle.effects[k] || {}).icon || '').join('');
    const res = s.boss ? ' <span title="Resolve: it rallies this many more times">♛' + '◆'.repeat(s.resolve || 0) + '◇'.repeat((s.resolveMax || 0) - (s.resolve || 0)) + '</span>' : '';
    const intent = shows ? `<span class="bintent" title="${esc(INTENT[it.move] ? INTENT[it.move][1] : '')}">${INTENT[it.move] ? INTENT[it.move][0] : '?'}${tier >= 3 && it.target ? ' ' + esc(BT.shipById(B, it.target) ? BT.shipById(B, it.target).name.replace(/^the /, '') : '') : ''}</span>` : '';
    return `<button class="blab${s.down ? ' down' : ''}${st.sel === s.id ? ' sel' : ''}" data-bl="${esc(s.id)}" style="--sc:${sd.col}" aria-label="${esc(cap(s.name) + ', ' + sd.word + (s.boss ? ', boss, resolve ' + (s.resolve || 0) : '') + (s.down ? ', disabled' : ''))}"><span class="bshape">${sd.shape}</span>${esc(s.icon || '')} ${esc(s.name.replace(/^the /, ''))}${res}${eff ? ' <span class="beff">' + eff + '</span>' : ''}${intent}${bars}</button>`; }
  function placeLabels(proj) { const box = $('#blabels'); if (!box) return; for (const s of B.ships) { if (s.gone) continue; let n = box.querySelector(`[data-bl="${s.id}"]`); const p = proj(s.id); if (!p) { if (n) n.style.display = 'none'; continue; }
      if (!n) { box.insertAdjacentHTML('beforeend', labelHTML(s)); n = box.querySelector(`[data-bl="${s.id}"]`); n.onclick = () => onPick(s.id); } n.style.display = ''; n.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y + 18)}px) translate(-50%,0)`; } }
  function refreshLabels() { const box = $('#blabels'); if (!box) return; for (const s of B.ships) { const n = box.querySelector(`[data-bl="${s.id}"]`); if (!n) continue; const tf = n.style.transform, disp = n.style.display; n.outerHTML = labelHTML(s); const m = box.querySelector(`[data-bl="${s.id}"]`); m.style.transform = tf; m.style.display = disp; m.onclick = () => onPick(s.id); } }
  // captions: crew callouts and big moments
  let capT = 0; function caption(text) { const c = $('#bcap'); c.textContent = text; c.classList.add('on'); clearTimeout(capT); capT = setTimeout(() => c.classList.remove('on'), 2600); }
  function flash(e) { const b = $('#bbanner'); b.textContent = e.crit ? 'CRITICAL HIT' : 'Heavy hit'; b.hidden = false; b.className = 'bbanner on' + (e.side === 'them' ? ' them' : ''); setTimeout(() => { b.hidden = true; b.className = 'bbanner'; }, calm() ? 1200 : 900); }
  function berthList() { const m = D.battle.orders.find(x => x.id === st.move) || {}; return m.kind === 'field' ? BT.fieldBerths(B, g()) : BT.reach(B, g(), BT.hopsOf(B, g())); }
  function onPickBerth(i) { if (st.mode !== 'berth' || st.replay) return; if (!berthList().some(r => r.berth === i)) return; if (st.pend === i) { confirmPend(); return; } st.pend = i; o.sound('click'); if (V) V.highlight(berthList().map(r => r.berth), i); o.announce('Selected ' + B.berths[i].name + '. Confirm to go ahead.'); draw(); }
  function confirmPend() { if (st.pend == null) return; const p = st.pend; st.pend = null; if (st.mode === 'berth') give({ move: st.move, berth: p }); else if (st.mode === 'target') give({ move: st.move, target: p }); }
  function onPick(id) { const s = BT.shipById(B, id); if (!s) return; if (st.mode === 'target' && st.move) { const ok = BT.targetsFor(B, g(), st.move, D).includes(s); if (ok) { if (st.pend === id) { confirmPend(); return; } st.pend = id; st.sel = id; o.sound('click'); o.announce('Target: ' + s.name + '. Confirm to go ahead.'); draw(); return; } }
    if (st.mode === 'helmTarget' && s.side === 'them') { doHelm({ kind: st.helmKind, target: id }); return; } st.sel = id; draw(); }
  function give(order) { if (st.replay) return; st.pend = null; if (MP && MP.role === 'client') { const w = BT.canOrder(B, ME, order); if (w) { o.sound('alert'); o.toast(w); return; } MP.send({ k: 'o', o: order }); st.sent = (D.battle.orders.find(m => m.id === order.move) || {}).label || 'Order'; tutNext('ordered'); o.sound('click'); st.mode = null; st.move = null; if (V) V.highlight(null); draw(); return; }
    const e = BT.order(B, ME, order); if (e) { o.sound('alert'); o.toast(e); return; } tutNext('ordered'); o.sound('click'); st.mode = null; st.move = null; if (V) V.highlight(null); draw(); run(); }
  function doHelm(h) { if (st.replay) return; if (MP && MP.role === 'client') { const w = BT.helmWhy(B, ME, h); if (w) { o.sound('alert'); o.toast(w); return; } MP.send({ k: 'h', o: h }); tutNext('helm'); st.mode = null; st.helmKind = null; o.sound('click'); o.toast('Helm move sent.'); draw(); return; }
    const e = BT.helm(B, ME, h); if (e) { o.sound('alert'); o.toast(e); return; } if (MP && MP.role === 'host') MP.publish(); tutNext('helm'); st.mode = null; st.helmKind = null; draw(); animateNew(); }
  // the panel
  function draw() { if (st.ended) return;   // the summary stays put (fleet check-ins ask for redraws)
    if (B.waiting !== st.waitFor) { st.waitFor = B.waiting; st.waitSince = Date.now(); }
    const s = g(), P = $('#bpanel'), mv = BT.movesOf(B, s, D), waiting = B.waiting === ME, q = B.queued[ME], ord = BT.turnOrder(B, B.R.orderAhead), R = B.R;
    const who = id => { const x = BT.shipById(B, id); return x ? `<span class="bchip" style="--sc:${SIDE[x.side].col}" title="${esc(cap(x.name))}"><span class="bshape">${SIDE[x.side].shape}</span>${esc(x.icon || '')} ${esc(x.name.replace(/^the /, '').split(' ')[0])}</span>` : ''; };
    const pct = (a, b) => Math.max(0, Math.min(100, a / Math.max(1, b) * 100));
    const foes = BT.foes(B, s), sel = st.sel && BT.shipById(B, st.sel), card = sel ? BT.card(B, ME, sel.id) : null;
    const mpHTML = !MP ? '' : (() => { const W = B.waiting && B.waiting !== ME ? BT.shipById(B, B.waiting) : null, wt = W ? Math.round((Date.now() - (st.waitSince || Date.now())) / 1000) : 0;
      return `<section class="bmp" role="status"><strong>⚔ Fleet battle</strong> <span class="muted">${MP.role === 'host' ? 'you are the host' : 'hosted by ' + esc(MP.hostName || 'the host')}</span>
        <div style="font-size:.85rem">${BT.players(B).map(x => `${x.down ? '✖' : x.gone ? '⇱' : '▲'} ${esc(x.ownerName || (x.id === ME ? 'You' : x.name))}${MP.isAuto(x.id) ? ' (autopilot)' : ''}`).join(' · ')}</div>
        ${MP.held() ? '<p class="warn" style="margin:2px 0">⏸ On hold: the host paused the fight.</p>' : ''}${MP.role === 'client' && MP.stale() ? '<p class="warn" style="margin:2px 0">Lost touch with the host for a moment: waiting for them…</p>' : ''}
        ${MP.role === 'host' ? `<div class="row bbtns"><button class="btn small" id="bmphold">${MP.held() ? '▶ Resume' : '⏸ Hold'}</button>${W ? `<span class="muted" style="font-size:.85rem">Waiting for ${esc(W.ownerName || W.name)} (${wt}s)</span>${wt >= 30 ? `<button class="btn small" id="bmptake">Take their turn (Brace)</button>` : ''}<button class="btn small" id="bmpauto" aria-pressed="${MP.isAuto(W.id)}">Autopilot for them</button>` : ''}</div>` : ''}</section>`; })();
    const html = `${mpHTML}${st.tut >= 0 && TUT[st.tut] ? `<div class="btut" role="status"><strong>CAM:</strong> ${esc(TUT[st.tut].text)} <span class="row" style="gap:4px;margin-top:4px">${TUT[st.tut].until === 'next' ? `<button class="btn small primary" id="btutnext">${st.tut === TUT.length - 1 ? 'Got it' : 'Next'}</button>` : ''}<button class="btn small" id="btutskip">Skip the walkthrough</button></span></div>` : ''}${st.replay ? `<div class="breplay" role="status"><strong>▶ Replay</strong> <span class="muted">${esc(o.replayLabel || '')}</span> <button class="btn small" id="bstop">■ Stop</button></div>` : ''}<div class="bhead"><strong>${esc(B.opening.label)}</strong> · round ${B.round + 1} of ${R.turnCap} <span class="muted">· ${esc((D.battle.factions.find(f => f.id === B.faction) || {}).label || '')}${B.sys ? ' · ' + esc(B.sys.name) : ''}</span>
        <span class="bspeed" role="group" aria-label="Animation speed">${[[1, '1×'], [2, '2×'], [0, 'Skip']].map(([v, l]) => `<button class="btn small${st.speed === v ? ' primary' : ''}" data-bspd="${v}" aria-pressed="${st.speed === v}">${l}</button>`).join('')}</span></div>
      <div class="border" aria-label="Turn order"><span class="muted" style="font-size:.8rem">Next:</span> ${ord.map(who).join('<span aria-hidden="true">›</span>')}</div>
      <section class="bme"><div class="row" style="justify-content:space-between"><strong>⛵ ${esc(cap(s.name))}</strong><span class="muted" style="font-size:.82rem">${esc(B.berths[s.berth].name)}</span></div>
        <div class="bstat"><span>${o.pit ? 'Plating' : 'Hull'}</span><span class="bbar big"><i style="width:${pct(s.hull, s.hullMax)}%"></i></span><span>${Math.max(0, Math.round(s.hull))}/${s.hullMax}</span></div>
        <div class="bstat"><span>${o.pit ? 'Guard' : 'Shields'}</span><span class="bbar big sh"><i style="width:${pct(s.sh, s.shMax)}%"></i></span><span>${Math.round(s.sh)}/${s.shMax}</span></div>
        <div class="bstat"><span>Heat</span><span class="bbar big heat${s.heat > R.heat.max * 0.8 ? ' hot' : ''}"><i style="width:${pct(s.heat, R.heat.max)}%"></i></span><span>${Math.round(s.heat)}${s.heat > R.heat.max ? ' ♨ overheating' : ''}</span></div>
        <p class="muted" style="font-size:.82rem;margin:2px 0">${o.pit ? 'Power: Strikes ' + s.pips.w + ' · Guard ' + s.pips.s + ' · Legs ' + s.pips.e + ' · Senses ' + s.pips.n + '. Facing' : 'Power: Weapons ' + s.pips.w + ' · Shields ' + s.pips.s + ' · Engines ' + s.pips.e + ' · Sensors ' + s.pips.n + '. Bow toward'} ${esc(s.facing && BT.shipById(B, s.facing) ? BT.shipById(B, s.facing).name : 'nobody')}; shields toward ${esc(s.shieldTo && BT.shipById(B, s.shieldTo) ? BT.shipById(B, s.shieldTo).name : 'all round')}.${Object.keys(s.effects).filter(k => s.effects[k] > 0).map(k => ' ' + (D.battle.effects[k] || {}).icon + ' ' + (D.battle.effects[k] || {}).label).join('')}${s.picket ? ' · picket drone out' : ''}${Object.keys(s.ammo || {}).length ? ' Stock: ' + Object.entries(s.ammo).map(([k, n]) => ((D.battle.items[k] || {}).icon || '') + ' ' + n).join(' · ') + '.' : ''}${(B.clouds || []).some(c => c.side === 'us' && c.hp > 0 && c.turns > 0) ? ' ❋ Flak cloud out.' : ''}${s.lance ? ' ⚡ Keel Lance charged: fires on your next turn.' : ''}${s.withdrawing != null && !s.gone ? ' ⇱ Pulling out of the fight: ' + s.withdrawing + ' more turn' + (s.withdrawing === 1 ? '' : 's') + '.' : ''}${(B.fields || []).filter(f => f.turns > 0).map(f => ' ' + ((D.battle.fields || {})[f.kind] || {}).icon + ' ' + ((D.battle.fields || {})[f.kind] || {}).label + ' in ' + B.berths[f.berth].name + ' (' + f.turns + ')').join('')}</p></section>
      <section class="bhelm"><div class="row" style="justify-content:space-between;align-items:center"><strong>${o.pit ? 'Footwork' : 'Helm'}</strong><span class="bcharges" aria-label="${s.helm.charges} of ${R.helm.charges} helm charges ready">${Array.from({ length: R.helm.charges }, (_, i) => `<span class="${i < s.helm.charges ? 'on' : ''}">◆</span>`).join('')}</span></div>
        <span class="bbar big helm" id="bhelmwrap" role="progressbar" aria-label="Helm bar" aria-valuemin="0" aria-valuemax="100"><i id="bhelmbar"></i></span>
        <div class="row bbtns">${D.battle.helm.map(h => { const why = BT.helmWhy(B, ME, { kind: h.id, target: (foes[0] || {}).id, preset: 'balanced' }); const hide = h.needs && /Needs/.test(why); return hide || (h.ammo && s.ammo[h.ammo] == null) ? '' : `<button class="btn small${st.helmKind === h.id ? ' primary' : ''}" data-bh="${h.id}" title="${esc(h.about)}"${s.helm.charges < 1 ? ' aria-disabled="true"' : ''}>${esc(h.label)}${h.ammo ? ' <span class="muted">×' + (s.ammo[h.ammo] || 0) + '</span>' : ''}</button>`; }).join('')}</div>
        ${st.mode === 'helmTarget' ? `<p class="bprompt">${esc(st.helmKind === 'angle' ? 'Angle shields toward which ship?' : 'Turn the bow toward which ship?')} Tap one, or pick below.</p><div class="row bbtns">${foes.map(f => `<button class="btn small" data-bht="${f.id}">${SIDE.them.shape} ${esc(f.name.replace(/^the /, ''))}</button>`).join('')}<button class="btn small" data-bcancel="1">Cancel</button></div>` : ''}
        ${st.mode === 'reroute' ? `<p class="bprompt">Route power:</p><div class="row bbtns">${R.pipPresets.map(p => `<button class="btn small${s.pipPreset === p.id ? ' primary' : ''}" data-bpp="${p.id}">${esc(p.label)} <span class="muted">W${p.w} S${p.s} E${p.e} N${p.n}</span></button>`).join('')}<button class="btn small" data-bcancel="1">Cancel</button></div>` : ''}</section>
      <section class="borders"><div class="row" style="justify-content:space-between"><strong>${o.pit ? 'Moves' : 'Orders'}</strong><span class="muted" style="font-size:.82rem">${B.over ? '' : waiting && st.sent ? 'Sent: ' + esc(st.sent) + '. Waiting for the host…' : waiting ? '<span class="bnow">Your turn: pick an order.</span>' : B.waiting && BT.shipById(B, B.waiting) ? 'Waiting for ' + esc(BT.shipById(B, B.waiting).ownerName || BT.shipById(B, B.waiting).name) + '…' : q ? 'Queued: ' + esc((D.battle.orders.find(m => m.id === q.move) || {}).label || '') + (q.target ? ' → ' + esc(BT.shipById(B, q.target).name) : '') + ' <button class="linkish" data-bunq="1">change</button>' : 'You can queue your next order now.'}</span></div>
        <div class="row bbtns">${mv.map(m => `<button class="btn small${st.move === m.id ? ' primary' : ''}" data-bo="${m.id}"${m.why || B.over ? ' aria-disabled="true"' : ''} title="${esc(m.why || m.about)}">${esc(m.label)}${m.ammo != null ? ' <span class="muted">×' + m.ammo + '</span>' : ''}${m.why ? ' <span class="muted">(' + esc(m.why) + ')</span>' : ''}</button>`).join('')}</div>
        ${st.mode === 'target' ? `<p class="bprompt">${esc((D.battle.orders.find(m => m.id === st.move) || {}).label)}: pick a target (tap a ship, or below).</p><div class="row bbtns">${BT.targetsFor(B, s, st.move, D).map(t => `<button class="btn small${st.pend === t.id ? ' primary' : ''}" data-bt="${t.id}" aria-pressed="${st.pend === t.id}">${SIDE[t.side].shape} ${esc(t.name.replace(/^the /, ''))}</button>`).join('')}<button class="btn small" data-bcancel="1">Cancel</button></div>${st.pend && BT.shipById(B, st.pend) ? `<div class="bconfirm row" role="status"><span>${esc((D.battle.orders.find(m => m.id === st.move) || {}).label)} → <strong>${esc(BT.shipById(B, st.pend).name.replace(/^the /, ''))}</strong></span><button class="btn small primary" id="bconfirm">Confirm</button><button class="btn small" data-bcancel="1">Cancel</button></div>` : ''}` : ''}
        ${st.mode === 'berth' ? (() => { const isField = (D.battle.orders.find(m => m.id === st.move) || {}).kind === 'field', L = isField ? BT.fieldBerths(B, s) : BT.reach(B, s, BT.hopsOf(B, s)), FK = D.battle.fields || {}, fx = b => (B.fields || []).filter(f => f.turns > 0 && f.berth === b).map(f => (FK[f.kind] || {}).icon + ' ' + (FK[f.kind] || {}).label).join(', ');
          const near = b => { const bp = B.berths[b], f = BT.foes(B, s).map(x => ({ x, d: Math.hypot(B.berths[x.berth].x - bp.x, B.berths[x.berth].y - bp.y, B.berths[x.berth].z - bp.z) })).sort((a, c) => a.d - c.d)[0]; return f ? 'nearest enemy ' + f.x.name.replace(/^the /, '') + ' (' + (f.d < 13 ? 'close' : f.d < 24 ? 'mid range' : 'far') + ')' : ''; }, pr = st.pend != null ? L.find(r => r.berth === st.pend) : null;
          return `<p class="bprompt">${isField ? 'Lay it in which berth? Tap a glowing spot or pick below (within 4 hops).' : 'Burn to which berth? Tap a glowing spot or pick below.'}</p><div class="row bbtns">${L.map(r => `<button class="btn small${st.pend === r.berth ? ' primary' : ''}" data-bb="${r.berth}" aria-pressed="${st.pend === r.berth}">${esc(r.name)} · ${r.hops} hop${r.hops > 1 ? 's' : ''}${r.who ? ' · ' + esc(r.who) : ''} · ${esc(near(r.berth))}${fx(r.berth) ? ' · ⚠ ' + esc(fx(r.berth)) : ''}</button>`).join('')}<button class="btn small" data-bcancel="1">Cancel</button></div>${pr ? `<div class="bconfirm row" role="status"><span>${isField ? 'Lay it in' : 'Burn to'} <strong>${esc(pr.name)}</strong> (${pr.hops} hop${pr.hops > 1 ? 's' : ''})</span><button class="btn small primary" id="bconfirm">Confirm</button><button class="btn small" data-bcancel="1">Cancel</button></div>` : ''}`; })() : ''}</section>
      <section class="bships"><strong>${o.pit ? 'Fighters' : 'Ships'}</strong> <span class="muted" style="font-size:.8rem">(tap for the card)</span><ul class="plain">${B.ships.filter(x => !x.gone).map(x => { const c = BT.card(B, ME, x.id); return `<li><button class="linkish bsrow${st.sel === x.id ? ' sel' : ''}" data-bsel="${x.id}"><span style="color:${SIDE[x.side].col}">${SIDE[x.side].shape}</span> ${esc(x.icon || '')} ${esc(cap(x.name))}${x.down ? ' (disabled)' : ''}${c && c.hullMax ? ' · hull ' + Math.max(0, Math.round(c.hull / c.hullMax * 100)) + '%' : ''}</button></li>`; }).join('')}</ul>
        ${card ? `<div class="bcard" role="region" aria-label="Ship card"><strong>${SIDE[sel.side].shape} ${esc(cap(sel.name))}</strong> <span class="muted">· ${esc(sel.id === ME ? 'our ship' : sel.cls === 'gale' ? 'a fleet mate' + (sel.ownerName ? ' (' + sel.ownerName + ')' : '') : ((D.battle.classes.find(c2 => c2.id === sel.cls) || {}).label || sel.cls))}${card.personality ? ' · ' + esc((D.battle.personalities[card.personality] || {}).label || '') : ''} · sensors tier ${card.tier}</span>
          <p style="margin:2px 0;font-size:.86rem">${card.hullMax ? 'Hull ' + card.hull + '/' + card.hullMax + ', shields ' + card.sh + '/' + card.shMax + '.' : 'Better sensors (or a Scan) would show its hull and shields.'}${card.guns != null ? ' Guns ' + card.guns + ', heat ' + card.heat + '.' : ''}${card.effects.length ? ' ' + card.effects.map(k => (D.battle.effects[k] || {}).icon + ' ' + (D.battle.effects[k] || {}).label).join(', ') + '.' : ''} ${esc(card.berth)}.</p>
          ${sel.side === 'them' && B.intent[sel.id] && card.tier >= 2 ? `<p style="margin:2px 0;font-size:.86rem">Next: ${INTENT[B.intent[sel.id].move] ? INTENT[B.intent[sel.id].move][0] + ' ' + INTENT[B.intent[sel.id].move][1] : ''}${card.tier >= 3 && B.intent[sel.id].target ? ' → ' + esc(BT.shipById(B, B.intent[sel.id].target).name) : ''}.</p>` : ''}
          ${sel.side === 'them' && !sel.down && !B.over ? `<div class="row bbtns">${mv.filter(m => m.needsTarget && !m.why && m.kind !== 'heal').map(m => `<button class="btn small" data-bquick="${m.id}">${esc(m.label)}</button>`).join('')}</div>` : ''}</div>` : ''}</section>
      ${o.pit ? `<div class="row" style="gap:6px;margin:4px 0"><button class="btn small${st.auto ? ' primary' : ''}" id="bpitauto" aria-pressed="${!!st.auto}">🤖 ${st.auto ? 'Auto-fight on' : 'Let it fight on its own'}</button></div>` : ''}
      <section class="blog"><div class="row" style="justify-content:space-between"><strong>${o.pit ? 'Fight log' : 'Battle log'}</strong><span role="group" aria-label="Filter the log">${[['all', 'All'], ['us', 'Ours'], ['them', 'Theirs']].map(([k, l]) => `<button class="btn small${st.filter === k ? ' primary' : ''}" data-blf="${k}">${l}</button>`).join('')}</span></div>
        ${(() => { const hit = B.log.slice().reverse().find(l => l.side === 'them' && l.kind === 'bad'); return hit ? `<p class="bwhat">What just hit us: ${esc(hit.text)}</p>` : ''; })()}
        <ul class="log" id="blogl">${B.log.filter(l => st.filter === 'all' || l.side === st.filter).slice(-40).reverse().map(l => `<li class="${l.kind}">${l.callout ? '<em>' + esc(l.callout.who + ': “' + l.callout.line + '”') + '</em> ' : ''}${esc(l.text)}</li>`).join('')}</ul></section>`;
    patch(P, html); refreshLabels(); { const ab = P.querySelector('#bpitauto'); if (ab) ab.onclick = () => { st.auto = !st.auto; draw(); if (st.auto) run(); }; }
  }
  function patch(P, html) {   // replace only the parts that changed (so a button under your finger isn't swapped mid-tap)
    const tmp = document.createElement('div'); tmp.innerHTML = html; const now = [...tmp.children];
    now.forEach(n => { n.__h = n.outerHTML; });   // compare against what we drew, not the live node (small live tweaks don't count)
    if (P.children.length !== now.length || P.querySelector('.bsum')) { P.innerHTML = ''; now.forEach(n => P.appendChild(n)); wire(P); return; }
    now.forEach((n, i) => { const old = P.children[i]; if (old.__h !== n.__h) { P.replaceChild(n, old); wire(n); } });
  }
  function wire(P) {
    { const tn = P.querySelector('#btutnext'); if (tn) tn.onclick = () => tutNext('next'); const tk = P.querySelector('#btutskip'); if (tk) tk.onclick = () => { st.tut = -1; if (o.tutorialDone) o.tutorialDone(); draw(); }; }
    if (MP) { const hb = P.querySelector('#bmphold'); if (hb) hb.onclick = () => { MP.hold(!MP.held()); draw(); if (!MP.held()) run(); }; const tb = P.querySelector('#bmptake'); if (tb) tb.onclick = () => { if (B.waiting) { BT.order(B, B.waiting, { move: 'brace' }); run(); } }; const ab = P.querySelector('#bmpauto'); if (ab) ab.onclick = () => { if (B.waiting) { MP.autoSet(B.waiting, !MP.isAuto(B.waiting)); run(); } }; }
    { const sb = P.querySelector('#bstop'); if (sb) sb.onclick = () => { st.closing = true; close(); }; }
    P.querySelectorAll('[data-bspd]').forEach(b => b.onclick = () => { st.speed = +b.dataset.bspd; if (o.settings) o.settings.battleSpeed = st.speed; draw(); });
    P.querySelectorAll('[data-bh]').forEach(b => b.onclick = () => { const k = b.dataset.bh; if (g().helm.charges < 1) { o.toast('The helm bar isn’t ready yet.'); return; } if (k === 'come_about' || k === 'angle') { st.mode = 'helmTarget'; st.helmKind = k; draw(); return; } if (k === 'reroute') { st.mode = 'reroute'; draw(); return; } doHelm({ kind: k }); });
    P.querySelectorAll('[data-bht]').forEach(b => b.onclick = () => doHelm({ kind: st.helmKind, target: b.dataset.bht }));
    P.querySelectorAll('[data-bpp]').forEach(b => b.onclick = () => doHelm({ kind: 'reroute', preset: b.dataset.bpp }));
    P.querySelectorAll('[data-bcancel]').forEach(b => b.onclick = () => { st.pend = null; st.mode = null; st.move = null; st.helmKind = null; if (V) V.highlight(null); draw(); });
    P.querySelectorAll('[data-bo]').forEach(b => b.onclick = () => { const m = BT.movesOf(B, g(), D).find(x => x.id === b.dataset.bo); if (!m || m.why || B.over) { if (m && m.why) o.toast(m.why); return; }
      if (m.needsTarget) { st.mode = 'target'; st.move = m.id; st.pend = null; draw(); return; } if (m.needsBerth) { st.mode = 'berth'; st.move = m.id; st.pend = null; if (V) V.highlight((m.kind === 'field' ? BT.fieldBerths(B, g()) : BT.reach(B, g(), BT.hopsOf(B, g()))).map(r => r.berth)); draw(); return; } give({ move: m.id }); });
    P.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => onPick(b.dataset.bt));
    { const c = P.querySelector('#bconfirm'); if (c) c.onclick = () => confirmPend(); }
    P.querySelectorAll('[data-bb]').forEach(b => b.onclick = () => onPickBerth(+b.dataset.bb));
    P.querySelectorAll('[data-bsel]').forEach(b => b.onclick = () => onPick(b.dataset.bsel));
    P.querySelectorAll('[data-bquick]').forEach(b => b.onclick = () => give({ move: b.dataset.bquick, target: st.sel }));
    P.querySelectorAll('[data-blf]').forEach(b => b.onclick = () => { st.filter = b.dataset.blf; draw(); });
    P.querySelectorAll('[data-bunq]').forEach(b => b.onclick = () => { delete B.queued.gale; draw(); });
  }
  // the loop: run the clock, animate each new log line, stop when it's our turn (or the fight ends)
  async function animateNew() { const fresh = B.log.slice(st.seen); st.seen = B.log.length; for (const l of fresh) { if (l.who === ME) st.sent = null; if (l.callout) caption(l.callout.who + ': “' + l.callout.line + '”'); else if (l.crit) caption(l.text);
      if (l.kind !== 'info' || l.crit) o.announce(l.text); if (V && l.fx) await V.play(l, st.speed); } draw(); }
  async function run() { if (st.busy) { st.again = true; return; } st.busy = true; try { do { st.again = false; let guard = 0;
      while (!B.over && guard++ < (st.replay ? 100000 : 400)) {
        if (st.replay && !BT.feed(B)) break;
        if (MP && MP.role === 'client') { BT.feed(B); if (B.waiting && !B.queued[B.waiting]) break; if ((B.acts || 0) >= MP.limit()) { const cu = BT.current(B); if (!(cu && cu.you && !cu.lance && !B.queued[cu.id])) break; } }   // v0.135: never run ahead of the host (reaching a player's turn is fine: that isn't a move)
        if (MP && MP.role === 'host') { if (MP.held()) break; MP.auto(B); }
        if (o.pit && st.auto && B.waiting === ME && !B.queued[ME]) pitAuto();
        const n0 = B.log.length; BT.step(B, 1); if (B.log.length > n0) await animateNew();
        if (!st.replay && B.waiting && !B.queued[B.waiting]) break; if (st.closing) return; }
      if (MP && MP.role === 'host') MP.publish(); } while (st.again && !B.over && !st.closing);
      if (st.replay) { await replayEnd(); return; } if (o.save && !MP) o.save(B); if (B.over) await end(); else { draw(); if (B.waiting === ME) o.sound('cam'); } } finally { st.busy = false; } }
  async function replayEnd() { st.ended = true; const R = BT.result(B), title = R.result === 'won' ? 'Victory' : R.result === 'lost' ? 'Beaten back' : R.result === 'withdrew' ? 'Withdrawn' : 'They pulled back'; if (V) V.preset('overview');
    $('#bpanel').innerHTML = `<section class="bsum" role="region" aria-label="Replay over"><h2>▶ Replay over: ${title}</h2><p>${R.rounds} rounds · ${R.disabled.length} enemy ship${R.disabled.length === 1 ? '' : 's'} disabled.</p><div class="row"><button class="btn primary" id="bback">Close</button></div></section>`;
    o.announce('Replay over. ' + title + '.'); $('#bback').onclick = () => close(); $('#bback').focus(); }
  function pitAuto() { const me = BT.shipById(B, ME), f = me && BT.foes(B, me)[0]; if (!me) return; for (const mv of ['lance', 'hammerhead', 'spike', 'rapid', 'pod_volley', 'harpoon', 'point_guns']) { if (f && !BT.order(B, ME, { move: mv, target: f.id })) return; } BT.order(B, ME, { move: 'brace' }); }
  async function end() {
    st.ended = true; const R = BT.result(B, ME), won = R.result === 'won', res = o.done ? o.done(R) : {};
    if (o.pit && res && res.pit) { o.music(won ? 'victory' : 'battle'); if (V) V.preset('overview'); const nx = !res.over;
      $('#bpanel').innerHTML = `<section class="bsum" role="region" aria-label="Fight summary"><h2>${won ? '🏆 ' + (res.mode === 'duel' ? 'Duel won' : 'Wave ' + res.wave + ' cleared') : '✖ Knocked out'}</h2>
        <p>${res.credits ? '+' + res.credits + ' credits to the captain. ' : ''}${res.parts ? '+' + res.parts + ' parts. ' : ''}${res.betWon ? 'The bet paid ' + res.betWon + '. ' : ''}${res.betLost ? 'The bet is lost (' + res.betLost + '). ' : ''}Rank: <strong>${esc(res.rank || '')}</strong>${res.best ? ' · best wave ' + res.best : ''}.</p>
        ${res.ach && res.ach.length ? `<p>🏅 ${res.ach.map(esc).join(', ')}</p>` : ''}<p>Plating ${R.galeHull}/${R.galeHullMax}${nx ? ': damage carries into the next wave.' : '.'}</p>
        <div class="row" style="gap:6px">${nx ? '<button class="btn primary" id="bpitnext">Next wave</button><button class="btn" id="bpitret">Retire and repair</button>' : '<button class="btn primary" id="bback">Back to the Pit</button>'}</div></section>`;
      o.announce(won ? 'Won.' : 'Knocked out.'); const nb = $('#bpitnext'); if (nb) { nb.onclick = () => { st.pitNext = true; close(); }; nb.focus(); } const rb = $('#bpitret'); if (rb) rb.onclick = () => { st.pitRetire = true; close(); }; const bb = $('#bback'); if (bb) { bb.onclick = () => close(); bb.focus(); } return; } o.music(won ? 'victory' : R.result === 'lost' ? 'defeat' : 'battle'); if (V) V.preset('overview');
    const stats = B.stats.gale, title = won ? 'Victory' : R.result === 'lost' ? 'Beaten back' : R.result === 'withdrew' ? 'Withdrawn' : 'They pulled back';
    $('#bpanel').innerHTML = `<section class="bsum" role="region" aria-label="Battle summary"><h2>${won ? '🏆' : R.result === 'lost' ? '✖' : '⚑'} ${title}</h2><p>${R.rounds} rounds · ${R.disabled.length} enemy ship${R.disabled.length === 1 ? '' : 's'} disabled.</p>
      <h4>Salvage</h4><p>${res && res.got && Object.keys(res.got).length ? Object.entries(res.got).map(([k, v]) => v + ' ' + k).join(', ') : 'None.'}</p>
      <h4>Our ship</h4><p>Hull ${R.galeHull}/${R.galeHullMax}. ${res && res.wear ? 'The hull took a beating: some rooms need repair (the crew fix them the usual way).' : 'No lasting damage.'}${(res && res.craft || []).map(c => ' The ' + esc(c.name) + ' is at ' + c.cond + '%.').join('')}</p>
      <h4>How we fought</h4><p>Damage dealt ${Math.round(stats.dealt)} · damage taken ${Math.round(stats.taken)} · hull mended ${Math.round(stats.healed)} · effects landed ${stats.effects} · longest streak of different systems ${stats.best}.</p>
      ${res && res.mission && res.mission.label !== 'Skirmish' ? `<h4>${esc(res.mission.icon + ' ' + res.mission.label)}</h4><p>${res.mission.convoy ? res.mission.saved + ' of ' + res.mission.convoy + ' freighters made it.' : B.over && B.over.broke ? 'We broke through.' : B.ships.some(x => x.flag && x.down) ? 'Their flagship is down.' : 'Mission done.'}</p>` : ''}
      ${res && res.medals && res.medals.length ? `<h4>Medals</h4><p>${res.medals.map(m => esc(m.icon + ' ' + m.label) + ' <span class="muted">(' + esc(m.about) + ')</span>').join('<br>')}</p>` : ''}
      ${res && res.rankPts != null ? `<p>Battle Rank: +${res.rankPts} points${res.rank ? ' · ' + esc(res.rank) : ''}${res.rankUp ? ' <strong>(promoted!)</strong>' : ''}</p>` : ''}
      ${res && res.rescued ? `<h4>Rescue</h4><p>We pulled the crews off ${res.rescued.freighters} crippled freighter${res.rescued.freighters > 1 ? 's' : ''}: ${res.rescued.credits} credits in thanks.</p>` : ''}${res && res.towed ? `<h4>Fleet mates</h4><p>We helped get ${esc(res.towed.join(' and '))} clear of the fight.</p>` : ''}
      ${res && res.prize ? (res.prizeAt ? `<h4>Prize</h4><p>${esc(res.prize)} is being taken to the ${esc(res.prizeAt)} station. It waits there for whoever has the helm: board it, strip it, keep it (needs a free berth) or let it go.</p>` : `<h4>Prize</h4><p>${esc(res.prize)} is dead in space. Board it, scrap it or let it go: Space → Missions → Prizes.</p>`) : ''}${res && res.banked ? `<h4>Salvage</h4><p>Your share is on its way to your account at the ${esc(res.banked)} station.</p>` : ''}${res && res.rescued && res.rescued.toStation ? `<p>Some of the rescued crew are settling at the ${esc(res.rescued.toStation)} station.</p>` : ''}
      ${res && res.hurt && res.hurt.length ? `<h4>Hurt</h4><p>${res.hurt.map(esc).join(', ')} came back from the harpoon pod hurt. They'll mend the usual way.</p>` : ''}
      ${res && res.used && Object.keys(res.used).length ? `<h4>Stock used</h4><p>${Object.entries(res.used).map(([k, n]) => n + ' ' + esc((D.battle.items[k] || {}).label || k)).join(', ')}; the magazine still holds ${Object.entries(res.left || {}).map(([k, n]) => n + ' ' + esc((D.battle.items[k] || {}).label || k)).join(', ')}.</p>` : ''}
      ${res && res.xp && res.xp.length ? `<h4>Crew experience</h4><p>${esc(res.xp.join(', '))}</p>` : ''}
      <p class="muted" style="font-size:.85rem">An hour passes aboard while you were in the fight.</p><div class="row"><button class="btn primary" id="bback">Back to the ship</button></div></section>`;
    o.announce(title + '. ' + R.rounds + ' rounds.'); $('#bback').onclick = () => close(); $('#bback').focus();
  }
  function close() { st.closing = true; if (V) V.dispose(); el.remove(); document.body.classList.remove('inbattle'); if (o.closed) o.closed({ pitNext: !!st.pitNext, pitRetire: !!st.pitRetire }); }
  draw(); if (V) V.preset('mine'); o.music('battle'); setTimeout(run, 400);
  const helmT = setInterval(() => { if (!document.body.contains(el)) { clearInterval(helmT); return; } const b = el.querySelector('#bhelmbar'), s = g(), w = s.helm.charges >= B.R.helm.charges ? 100 : Math.round(s.helm.bar * 100); if (b) { b.style.width = w + '%'; b.parentNode.setAttribute('aria-valuenow', w); } const ch = el.querySelector('.bcharges'); if (ch && ch.dataset.n !== String(s.helm.charges)) { ch.dataset.n = s.helm.charges; draw(); } }, 250);
  return { close, B, pump: () => run(), redraw: () => draw() };
}
root.BVIEW = { open };
})(window);
