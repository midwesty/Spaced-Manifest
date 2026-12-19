/* SPACED: Manifest — Scrap Pit 2 screen (v0.264). A sealed dome over a solid pit floor: walls with ledges, catwalks,
   ramps and a hanging cage; the Grinder, flame vents and a shock plate; stands packed with a crowd that cheers each
   fighter's hype. Robots climb, fly, jump and drop between spots; every move, vent, throw and gift is animated.
   The fight itself is js/pitfight.js. Everything here is also in the side panels as text. */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (root.document && document.body.classList.contains('calm'));
const lam = c => new T.MeshLambertMaterial({ color: c }), glow = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o });
const TEAMC = ['#f0a63a', '#4fc2b2', '#ff5a8a', '#9ad07a', '#c9a2ff', '#7fd3ff'], SHP = ['●', '▲', '■', '◆', '★', '⬟'];
const KINDI = { hazard: '⚠', floor: '▭', ramp: '⟋', ledge: '▔', catwalk: '═', cage: '▦' }, HOWW = { stay: 'stay here', walk: 'walk', ramp: 'up the ramp', jump: 'jump', climb: 'climb', fly: 'fly' };
function label(text, col) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'rgba(8,10,16,.8)'; x.beginPath(); x.roundRect ? x.roundRect(2, 8, 252, 48, 14) : x.rect(2, 8, 252, 48); x.fill();
  x.strokeStyle = col || '#e8eef6'; x.lineWidth = 3; x.stroke(); x.font = 'bold 26px sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33, 240);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(2.2, 0.55, 1); s.renderOrder = 5; return s; }
function open(o) {   // o: { F, P, PF (engine), me, robotOpts(f), announce, sound, music, done(result) -> { text, next }, closed({ pitNext, pitRetire }), wide, tip }
  const F = o.F, P = o.P, PF = o.PF, ME = o.me, SP = P.arena.spots, sp = id => SP.find(s => s.id === id), fname = id => (F.fighters.find(f => f.id === id) || {}).name || '?';
  const teams = [...new Set(F.fighters.map(f => String(f.team)))], tc = f => TEAMC[teams.indexOf(String(f.team)) % TEAMC.length], ts = f => SHP[teams.indexOf(String(f.team)) % SHP.length];
  const el = document.createElement('div'); el.id = 'battle'; el.className = 'hrun pit2' + (o.wide ? ' hrwide' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'The Scrap Pit');
  el.innerHTML = `<div class="bwrap">${o.wide ? '<div class="bpanel hrleft" id="pfleft"></div>' : ''}<div class="bstage" id="pfstage"><div class="hrcams" role="group" aria-label="Camera"><button class="btn small" data-pfcam="action" aria-pressed="true">🎥 Follow the action</button><button class="btn small" data-pfcam="free" aria-pressed="false">✋ Free look</button><button class="btn small" data-pfcam="top" aria-pressed="false">🗺 Overhead</button></div><div class="bcap" id="pfcap" aria-live="polite"></div></div><div class="bpanel" id="pfpanel"></div></div>`;
  document.body.appendChild(el); document.body.classList.add('inbattle');
  const st = { busy: false, skip: false, plan: { to: null, move: '', target: '' }, ahead: -1, aheadNames: [], err: '', what: [], cam: 'action', closing: false, focus: null, flags: {} };
  let V = null;
  if (T && root.V3D && root.V3D.ok) try {
    const host = el.querySelector('#pfstage'), cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'; host.prepend(cv);
    const r3 = new T.WebGLRenderer({ canvas: cv, antialias: true }); r3.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); r3.setClearColor(0x06070c);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.1, 400); scene.fog = new T.Fog(0x06070c, 40, 90);
    scene.add(new T.AmbientLight(0xc8d0ff, 0.5)); scene.add(new T.HemisphereLight(0xffe8c8, 0x202028, 0.5)); const key = new T.DirectionalLight(0xfff0dc, 0.8); key.position.set(6, 20, 8); scene.add(key);
    const RAD = P.arena.radius, WALL = P.arena.wall, add = (m, x, y, z) => { m.position.set(x || 0, y || 0, z || 0); scene.add(m); return m; };
    // the pit floor (solid: there is no "under" in this arena) and its markings
    add(new T.Mesh(new T.CircleGeometry(RAD, 64), lam(0x4a4440)), 0, 0, 0).rotation.x = -Math.PI / 2;
    for (let k = 1; k <= 3; k++) { const rg = new T.Mesh(new T.RingGeometry(k * 3.4 - 0.05, k * 3.4 + 0.05, 64), glow(0x2a2420)); rg.rotation.x = -Math.PI / 2; add(rg, 0, 0.01, 0); }
    add(new T.Mesh(new T.CircleGeometry(60, 32), lam(0x16151a)), 0, -0.05, 0).rotation.x = -Math.PI / 2;
    // the wall, light strips and banners
    const wallM = new T.MeshLambertMaterial({ color: 0x3a3d44, side: T.BackSide }); add(new T.Mesh(new T.CylinderGeometry(RAD, RAD, WALL, 64, 1, true), wallM), 0, WALL / 2, 0);
    for (const y of [1.2, 4.2, 7.6]) { const strip = new T.Mesh(new T.TorusGeometry(RAD - 0.05, 0.05, 6, 80), glow(y > 7 ? 0xf0a63a : 0x4fc2b2)); strip.rotation.x = Math.PI / 2; add(strip, 0, y, 0); }
    const banners = []; for (let i = 0; i < 8; i++) { const a = (i * 45 + 22) * Math.PI / 180, b = new T.Mesh(new T.PlaneGeometry(1.4, 2.4), new T.MeshLambertMaterial({ color: TEAMC[i % TEAMC.length], side: T.DoubleSide })); b.position.set(Math.cos(a) * (RAD - 0.08), 6.1, Math.sin(a) * (RAD - 0.08)); b.lookAt(0, 6.1, 0); scene.add(b); banners.push(b); }
    // the stands and the crowd, up above the wall, looking down into the pit
    const rows = [[RAD + 1.6, WALL + 0.6, 64], [RAD + 3.0, WALL + 1.7, 76], [RAD + 4.4, WALL + 2.8, 88]], seats = [];
    rows.forEach(([r, y]) => { const tier = new T.Mesh(new T.CylinderGeometry(r + 0.7, r + 0.7, 0.5, 64, 1, true), new T.MeshLambertMaterial({ color: 0x2a2c33, side: T.DoubleSide })); add(tier, 0, y - 0.6, 0); const top = new T.Mesh(new T.RingGeometry(r - 0.7, r + 0.7, 64), lam(0x24262c)); top.rotation.x = -Math.PI / 2; add(top, 0, y - 0.35, 0); });
    rows.forEach(([r, y, n]) => { for (let i = 0; i < n; i++) seats.push({ a: i / n * Math.PI * 2 + (r * 7) % 1, r, y, ph: Math.random() * 6.28, fan: i % teams.length }); });
    const body = new T.InstancedMesh(new T.CylinderGeometry(0.2, 0.25, 0.7, 6), new T.MeshLambertMaterial({ color: 0xffffff }), seats.length), head = new T.InstancedMesh(new T.SphereGeometry(0.17, 8, 6), new T.MeshLambertMaterial({ color: 0xffffff }), seats.length);
    const shirts = [0xc0392b, 0x2e86c1, 0xf0a63a, 0x9ad07a, 0xe8e2d8, 0x6c3483, 0x4fc2b2, 0x5a5f58], skins = [0xf1c27d, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0x6e4a2e]; const mm = new T.Matrix4(), cc = new T.Color();
    seats.forEach((s, i) => { body.setColorAt(i, cc.setHex(shirts[i % shirts.length])); head.setColorAt(i, cc.setHex(skins[(i * 7) % skins.length])); }); scene.add(body); scene.add(head);
    const glass = new T.Mesh(new T.SphereGeometry(RAD + 6, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.05, side: T.DoubleSide, depthWrite: false })); add(glass, 0, WALL - 0.5, 0);
    const ribs = new T.Mesh(new T.SphereGeometry(RAD + 6, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0x4fc2b2, wireframe: true, transparent: true, opacity: 0.12 })); add(ribs, 0, WALL - 0.5, 0);
    const spots3 = [], spotPos = id => { const s = sp(id), a = s.ang * Math.PI / 180; return new T.Vector3(Math.cos(a) * s.r, s.y, Math.sin(a) * s.r); };
    // the spots: platforms on the wall, the catwalk bridge, ramps, the cage, the hazards
    for (const s of SP) { const p = spotPos(s.id), a = s.ang * Math.PI / 180;
      if (s.kind === 'ledge' || s.kind === 'catwalk') { const plat = new T.Mesh(new T.BoxGeometry(2.8, 0.3, 2.6), lam(s.kind === 'catwalk' ? 0x4a5a64 : 0x5a5248)); plat.position.set(Math.cos(a) * (RAD - 1.4), s.y - 0.15, Math.sin(a) * (RAD - 1.4)); plat.lookAt(0, s.y - 0.15, 0); scene.add(plat);
        const rail = new T.Mesh(new T.BoxGeometry(2.8, 0.5, 0.06), glow(0xf0a63a, 0.85)); rail.position.set(Math.cos(a) * (RAD - 2.7), s.y + 0.25, Math.sin(a) * (RAD - 2.7)); rail.lookAt(0, s.y + 0.25, 0); scene.add(rail); }
      if (s.kind === 'ramp') { const link = P.arena.links.find(l => (l[0] === s.id || l[1] === s.id) && l[2] === 'ramp'), up = sp(link[0] === s.id ? link[1] : link[0]); const q0 = new T.Vector3(Math.cos(a) * 7.2, 0, Math.sin(a) * 7.2), q1 = spotPos(up.id).clone(); q1.y = up.y - 0.15; const mid = q0.clone().lerp(q1, 0.5), len = q0.distanceTo(q1);
        const rp = new T.Mesh(new T.BoxGeometry(2.2, 0.25, len), lam(0x6a5a40)); rp.position.copy(mid); rp.lookAt(q1); scene.add(rp); }
      if (s.kind === 'cage') { const cg = new T.Group(); cg.position.copy(p); scene.add(cg); for (let k = 0; k < 12; k++) { const b = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2.6, 4), lam(0x8a9aa8)), aa = k / 12 * Math.PI * 2; b.position.set(Math.cos(aa) * 1.3, 1.1, Math.sin(aa) * 1.3); cg.add(b); }
        const fl = new T.Mesh(new T.CylinderGeometry(1.35, 1.35, 0.15, 24), lam(0x4a4e54)); fl.position.y = -0.1; cg.add(fl); const tp = new T.Mesh(new T.TorusGeometry(1.3, 0.06, 6, 24), lam(0x8a9aa8)); tp.rotation.x = Math.PI / 2; tp.position.y = 2.4; cg.add(tp);
        const ch = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 6, 4), lam(0x6a6e72)); ch.position.y = 5.4; cg.add(ch); }
      if (s.hazard === 'grinder') { const pitm = new T.Mesh(new T.CylinderGeometry(1.8, 1.6, 0.4, 32, 1, true), new T.MeshLambertMaterial({ color: 0x1a1a1a, side: T.DoubleSide })); add(pitm, 0, -0.1, 0); const holeM = new T.Mesh(new T.CircleGeometry(1.8, 32), glow(0x0a0806)); holeM.rotation.x = -Math.PI / 2; add(holeM, 0, 0.02, 0); }
      if (s.hazard === 'flame') { const gr = new T.Mesh(new T.CircleGeometry(1.2, 20), lam(0x3a2a1a)); gr.rotation.x = -Math.PI / 2; gr.position.set(p.x, 0.02, p.z); scene.add(gr); for (let k = -2; k <= 2; k++) { const bar = new T.Mesh(new T.BoxGeometry(2, 0.03, 0.08), lam(0x1a1a1a)); bar.position.set(p.x, 0.04, p.z + k * 0.35); scene.add(bar); } }
      if (s.hazard === 'shock') { const pl = new T.Mesh(new T.CircleGeometry(1.3, 24), glow(0x2a5a9a, 0.85)); pl.rotation.x = -Math.PI / 2; pl.position.set(p.x, 0.03, p.z); scene.add(pl); spots3.push({ shock: pl }); }
      const mk = new T.Mesh(new T.RingGeometry(0.9, 1.08, 32), glow(0xffffff, 0)); mk.rotation.x = -Math.PI / 2; mk.position.set(p.x, s.y + 0.04, p.z); scene.add(mk); const lb = label(s.label, '#4fc2b2'); lb.scale.set(1.9, 0.48, 1); lb.position.set(p.x, s.y + 0.6, p.z); lb.visible = false; scene.add(lb);
      spots3.push({ id: s.id, mk, lb }); }
    { const a = spotPos('H1'), b = spotPos('H2'), mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b); const br = new T.Mesh(new T.BoxGeometry(0.9, 0.12, len - 4), lam(0x4a5a64)); br.position.copy(mid); br.position.y -= 0.15; br.lookAt(b.x, mid.y - 0.15, b.z); scene.add(br); }
    const teeth = new T.Group(); add(teeth, 0, 0.15, 0); for (let k = 0; k < 10; k++) { const tt = new T.Mesh(new T.ConeGeometry(0.18, 0.6, 4), lam(0xb0b6bc)), aa = k / 10 * Math.PI * 2; tt.position.set(Math.cos(aa) * 1.1, 0.05, Math.sin(aa) * 1.1); tt.rotation.z = Math.PI / 2; tt.rotation.y = -aa; teeth.add(tt); }
    const spinner = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.2, 10), lam(0x6a6e72)); teeth.add(spinner);
    const lamps = []; for (let i = 0; i < 4; i++) { const sl = new T.SpotLight(0xfff0c8, 0.9, 50, 0.35, 0.5); sl.position.set(Math.cos(i * 1.57) * 10, 18, Math.sin(i * 1.57) * 10); scene.add(sl); scene.add(sl.target); lamps.push(sl); }
    // particles
    const FX = [], puffM = col => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false });
    const fx = {
      puff(p, col, n, up, size) { if (reduced()) return; for (let k = 0; k < (n || 6); k++) { const m = new T.Mesh(new T.SphereGeometry((size || 0.3) * (0.6 + Math.random() * 0.6), 8, 6), puffM(col)); m.position.copy(p); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5) * 2.2, (up || 1.5) * (0.5 + Math.random()), (Math.random() - 0.5) * 2.2), life: 1 + Math.random() * 0.7, age: 0, grow: 1.3 }); } },
      spark(p, col, n) { if (reduced()) return; for (let k = 0; k < (n || 10); k++) { const m = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.07), glow(col || 0xffd060, 1)); m.position.copy(p); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8), life: 0.5 + Math.random() * 0.4, age: 0, g: 10 }); } },
      ring(p, col) { const m = new T.Mesh(new T.RingGeometry(0.3, 0.55, 28), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.copy(p); m.position.y += 0.08; scene.add(m); FX.push({ m, life: 0.8, age: 0, ring: 1 }); },
      proj(from, to, col, shape) { const m = new T.Mesh(shape === 'gift' ? new T.BoxGeometry(0.4, 0.4, 0.4) : new T.SphereGeometry(0.14, 8, 6), glow(col)); m.position.copy(from); scene.add(m); FX.push({ m, from: from.clone(), to: to.clone(), life: shape === 'gift' ? 1 : 0.4, age: 0, arc: shape === 'gift' ? 5 : 0.3 }); },
      arc(a, b, col) { const pts = []; for (let k = 0; k <= 8; k++) { const q = a.clone().lerp(b, k / 8); if (k && k < 8) q.add(new T.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5)); pts.push(q); } const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: col, transparent: true })); scene.add(ln); FX.push({ m: ln, life: 0.35, age: 0, fade: 1 }); },
      icon(obj, text, col) { const s = label(text, col); scene.add(s); const stack = FX.filter(x => x.follow === obj).length; FX.push({ m: s, follow: obj, life: 2.2, age: 0, dy: stack * 0.7 }); },
      flame(p) { if (reduced()) { fx.ring(p, 0xff8a3a); return; } for (let k = 0; k < 14; k++) { const m = new T.Mesh(new T.ConeGeometry(0.25, 0.9, 6), glow(k % 2 ? 0xff8a3a : 0xffd060, 0.85)); m.position.set(p.x + (Math.random() - 0.5) * 1.6, 0.3, p.z + (Math.random() - 0.5) * 1.6); scene.add(m); FX.push({ m, v: new T.Vector3(0, 4 + Math.random() * 3, 0), life: 0.7, age: 0, grow: 0.5 }); } } };
    const tickFx = dt => { for (let i = FX.length - 1; i >= 0; i--) { const X = FX[i]; X.age += dt; const k = X.age / X.life; if (k >= 1) { scene.remove(X.m); if (X.m.geometry) X.m.geometry.dispose(); FX.splice(i, 1); continue; }
        if (X.to) { X.m.position.lerpVectors(X.from, X.to, k); X.m.position.y += Math.sin(k * Math.PI) * X.arc; X.m.rotation.y += dt * 8; continue; }
        if (X.follow) { X.m.position.copy(X.follow.position); X.m.position.y += 3 + (X.dy || 0) + k; X.m.material.opacity = 1 - Math.max(0, k - 0.7) / 0.3; continue; }
        if (X.ring) { X.m.scale.setScalar(1 + k * 6); X.m.material.opacity = 0.9 * (1 - k); continue; }
        if (X.fade) { X.m.material.opacity = 1 - k; continue; }
        if (X.v) { if (X.g) X.v.y -= X.g * dt; X.m.position.addScaledVector(X.v, dt); if (X.grow) X.m.scale.setScalar(1 + k * X.grow); X.m.material.opacity = 0.75 * (1 - k); } } };
    // the robots
    const bots = {}; for (const f of F.fighters) { let m; try { m = root.V3D.robot(o.robotOpts(f)); } catch (e) { m = new T.Mesh(new T.BoxGeometry(0.8, 1.6, 0.8), lam(0x8a8a8a)); }
      const g = new T.Group(); g.add(m); m.scale.multiplyScalar(1.6); const ring = new T.Mesh(new T.RingGeometry(0.7, 0.85, 24), glow(parseInt(tc(f).slice(1), 16), 0.9)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
      const tg = label((f.id === ME ? '★ ' : '') + ts(f) + ' ' + f.name, tc(f)); tg.scale.set(3, 0.75, 1); tg.position.y = 3.6; g.add(tg); scene.add(g); bots[f.id] = { g, m, home: f.at, off: new T.Vector3(), down: false }; }
    const seatOf = (fid, sid) => { const here = F.fighters.filter(x => x.at === sid && !x.out || x.id === fid && x.at === sid), i = Math.max(0, here.findIndex(x => x.id === fid)), n = Math.max(1, here.length), base = spotPos(sid); if (n > 1) { const a = (i / n) * Math.PI * 2; base.x += Math.cos(a) * 0.75; base.z += Math.sin(a) * 0.75; } return base; };
    const place = (fid, p) => { const b = bots[fid]; b.g.position.copy(p); b.g.lookAt(0, p.y, 0); };
    for (const f of F.fighters) place(f.id, seatOf(f.id, f.at));
    // the camera: orbit above the floor only
    const CAM = { yaw: 0.6, pitch: 0.95, dist: 22, tx: 0, ty: 2, tz: 0, drag: null };
    cv.addEventListener('pointerdown', e => { CAM.drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!CAM.drag) return; const dx = e.clientX - CAM.drag.x, dy = e.clientY - CAM.drag.y; CAM.drag = { x: e.clientX, y: e.clientY }; CAM.yaw -= dx * 0.006; CAM.pitch = Math.max(0.12, Math.min(1.35, CAM.pitch + dy * 0.005)); if (st.cam === 'action') setCam('free'); });
    cv.addEventListener('pointerup', () => { CAM.drag = null; }); cv.addEventListener('wheel', e => { e.preventDefault(); CAM.dist = Math.max(10, Math.min(40, CAM.dist * (e.deltaY > 0 ? 1.08 : 0.92))); }, { passive: false });
    const size = () => { const w = host.clientWidth, h = host.clientHeight; r3.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }; size(); root.addEventListener('resize', size);
    let raf = 0, last = performance.now(), clock = 0;
    const frame = () => { raf = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; const calm = reduced();
      if (!calm) { teeth.rotation.y += dt * 4; for (const l of lamps) { l.target.position.set(Math.sin(clock * 0.4 + l.position.x) * 6, 0, Math.cos(clock * 0.3 + l.position.z) * 6); } for (const b of banners) b.rotation.z = Math.sin(clock * 1.5 + b.position.x) * 0.04;
        for (const S3 of spots3) if (S3.shock) S3.shock.material.opacity = 0.6 + Math.random() * 0.35; }
      const fans = F.fighters.map(f => f.out ? 0 : f.hype / 100); seats.forEach((s, i) => { const ex = calm ? 0 : 0.15 + (fans[s.fan] || 0) * 0.85 + (st.flags.roar ? 0.8 : 0), bob = Math.max(0, Math.sin(clock * (4 + ex * 6) + s.ph)) * 0.25 * ex;
        mm.makeTranslation(Math.cos(s.a) * s.r, s.y + bob, Math.sin(s.a) * s.r); body.setMatrixAt(i, mm); mm.makeTranslation(Math.cos(s.a) * s.r, s.y + 0.55 + bob, Math.sin(s.a) * s.r); head.setMatrixAt(i, mm); });
      body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
      if (st.cam === 'action' && st.focus) { const p = st.focus; CAM.tx += (p.x - CAM.tx) * Math.min(1, dt * 2.5); CAM.ty += (p.y + 1 - CAM.ty) * Math.min(1, dt * 2.5); CAM.tz += (p.z - CAM.tz) * Math.min(1, dt * 2.5); if (CAM.dist > 20) CAM.dist -= dt * 6; }
      if (st.cam === 'top') { CAM.pitch += (1.3 - CAM.pitch) * Math.min(1, dt * 3); CAM.tx *= 0.9; CAM.tz *= 0.9; CAM.dist += (30 - CAM.dist) * Math.min(1, dt * 3); }
      const cp = Math.cos(CAM.pitch); cam.position.set(CAM.tx + Math.cos(CAM.yaw) * cp * CAM.dist, Math.max(1.2, CAM.ty + Math.sin(CAM.pitch) * CAM.dist), CAM.tz + Math.sin(CAM.yaw) * cp * CAM.dist); { const hr = Math.hypot(cam.position.x, cam.position.z); if (hr > 11) { cam.position.x *= 11 / hr; cam.position.z *= 11 / hr; } } cam.lookAt(CAM.tx, CAM.ty, CAM.tz);   // (the camera stays inside the dome)
      for (const id in bots) { const b = bots[id]; if (b.down) continue; if (!calm && !b.anim) b.m.position.y = Math.sin(clock * 2 + id.length) * 0.03; }
      tickFx(dt); r3.render(scene, cam); };
    frame();
    const mark = (reach, dest, tgts) => { for (const S3 of spots3) { if (!S3.mk) continue; const r = reach && reach[S3.id], sel = S3.id === dest; S3.mk.material.opacity = sel ? 1 : r ? 0.55 : 0; S3.mk.material.color.setHex(sel ? 0xf0a63a : 0x4fc2b2); S3.lb.visible = !!r || sel; }
      for (const f of F.fighters) { const b = bots[f.id]; b.g.children[1].material.color.set((tgts || []).includes(f.id) ? '#ff3a3a' : tc(f)); } };
    root.PITVIEW_DEBUG = () => ({ CAM: Object.assign({}, CAM, { drag: null }), pos: cam.position.toArray().map(v => +v.toFixed(2)) });   // (for tests)
    V = { bots, fx, spotPos, seatOf, place, mark, scene, setFocus: p => { st.focus = p; }, dispose: () => { cancelAnimationFrame(raf); root.removeEventListener('resize', size); r3.dispose(); try { r3.forceContextLoss(); } catch (e) {} } };
  } catch (e) { console.warn('pit 3D:', e); V = null; }
  const cap = t => { const c = el.querySelector('#pfcap'); if (c) c.textContent = t; };
  function setCam(k) { st.cam = k; el.querySelectorAll('[data-pfcam]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.pfcam === k))); }
  el.querySelectorAll('[data-pfcam]').forEach(b => b.onclick = () => setCam(b.dataset.pfcam));
  // ---- animating one event at a time ----
  const wait = ms => new Promise(r => setTimeout(r, st.skip ? 0 : ms));
  const tween = (ms, fn) => new Promise(res => { if (st.skip || reduced()) { fn(1); return res(); } const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k < 1 && !st.skip) requestAnimationFrame(step); else { fn(1); res(); } }; step(); });
  async function playEv(e) { if (!V) return; const B = id => V.bots[id], P3 = id => B(id).g.position.clone();
    if (e.id && B(e.id)) V.setFocus(P3(e.id));
    if (e.k === 'minor') { const p = P3(e.id).setY(P3(e.id).y + 1.6); if (e.minor === 'vent') { V.fx.puff(p, 0xeef2f6, 18, 3, 0.45); V.fx.puff(p, 0xdfe6ee, 10, 1.5, 0.35); V.fx.icon(B(e.id).g, '♨ venting', '#e8eef6'); o.sound && o.sound('vent'); await wait(500); }
      else if (e.minor === 'brace') V.fx.ring(P3(e.id), 0xe3b23c); else if (e.minor === 'aim') V.fx.icon(B(e.id).g, '🎯', '#ff6a5a'); else if (e.minor === 'taunt') { V.fx.icon(B(e.id).g, '📣 to the crowd!', '#f0a63a'); st.flags.roar = true; setTimeout(() => { st.flags.roar = false; }, 700); await tween(500, k => { B(e.id).m.rotation.y = k * Math.PI * 2; }); }
      else if (e.minor === 'overclock') V.fx.spark(p, 0xff5a3a, 14); await wait(120); return; }
    if (e.k === 'move') { const b = B(e.id), a = P3(e.id), z = V.seatOf(e.id, e.to), how = e.how, top = Math.max(a.y, z.y);
      await tween(how === 'walk' || how === 'ramp' ? 700 : 900, k => { const p = a.clone().lerp(z, k);
        if (how === 'jump') p.y += Math.sin(k * Math.PI) * 2.2; if (how === 'fly') p.y = a.y + (z.y - a.y) * k + Math.sin(k * Math.PI) * 3.5; if (how === 'drop') { p.y = k < 0.3 ? a.y + k * 4 : top + 1.2 - (top + 1.2 - z.y) * ((k - 0.3) / 0.7) ** 2; }
        if (how === 'climb') { const wallR = 11.3, ang = Math.atan2(a.z, a.x), ang2 = Math.atan2(z.z, z.x); if (k < 0.3) { const kk = k / 0.3; p.set(Math.cos(ang) * (Math.hypot(a.x, a.z) + (wallR - Math.hypot(a.x, a.z)) * kk), a.y, Math.sin(ang) * (Math.hypot(a.x, a.z) + (wallR - Math.hypot(a.x, a.z)) * kk)); } else if (k < 0.8) { const kk = (k - 0.3) / 0.5, an = ang + (ang2 - ang) * kk; p.set(Math.cos(an) * wallR, a.y + (z.y - a.y) * kk, Math.sin(an) * wallR); b.m.rotation.x = -0.6; } else { const kk = (k - 0.8) / 0.2, w = new T.Vector3(Math.cos(ang2) * wallR, z.y, Math.sin(ang2) * wallR); p.copy(w.lerp(z, kk)); b.m.rotation.x = 0; } }
        b.g.position.copy(p); V.setFocus(p); });
      if (how === 'drop' || how === 'jump' || how === 'fly') { V.fx.ring(z, 0xc9a2ff); V.fx.puff(z.clone().setY(z.y + 0.2), 0x8a8a8a, 6, 0.8); } b.m.rotation.x = 0; return; }
    if (e.k === 'hit' || e.k === 'miss') { const a = P3(e.id), tB = e.target && B(e.target), z = tB ? P3(e.target) : a, b = B(e.id), dir = z.clone().sub(a); const lunge = Math.min(1.2, dir.length() * 0.4);
      if (dir.length() > 0.01) dir.normalize();
      const an = e.anim;
      if (an === 'shot') { V.fx.proj(a.clone().setY(a.y + 1.4), z.clone().setY(z.y + 1.2), 0xffe08a); await wait(380); }
      else if (an === 'zap') { for (let q = 0; q < 4; q++) { V.fx.arc(a.clone().setY(a.y + 1.4), z.clone().setY(z.y + 1.2), 0x7fd3ff); await wait(80); } }
      else if (an === 'slam' && tB && e.k === 'hit') { await tween(700, k => { tB.g.position.y = z.y + Math.sin(Math.min(1, k * 1.4) * Math.PI) * 2.2; }); tB.g.position.y = z.y; V.fx.ring(z, 0xff8a3a); V.fx.puff(z.clone().setY(z.y + 0.2), 0x8a7a6a, 10, 1); }
      else if (an === 'saw' && e.k === 'hit') { for (let q = 0; q < 5; q++) { V.fx.spark(z.clone().setY(z.y + 1.1), 0xffd060, 8); await wait(90); } }
      else if (an === 'strafe') { await tween(500, k => { b.g.position.copy(a.clone().add(dir.clone().multiplyScalar(Math.sin(k * Math.PI) * lunge * 1.5))).add(new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(Math.sin(k * Math.PI) * 1.2)); }); }
      else if (an === 'pounce' || an === 'drop' || an === 'dive') { V.fx.ring(z, 0xff5a3a); V.fx.ring(z, 0xffffff); }
      else await tween(420, k => { b.g.position.copy(a.clone().add(dir.clone().multiplyScalar(Math.sin(k * Math.PI) * lunge))); if (an === 'kick') b.g.position.y = a.y + Math.sin(k * Math.PI) * 0.8; if (an === 'ram') b.g.position.copy(a.clone().add(dir.clone().multiplyScalar(Math.sin(k * Math.PI) * lunge * 1.6))); });
      b.g.position.copy(a);
      if (e.k === 'hit' && tB) { V.fx.spark(z.clone().setY(z.y + 1.1), 0xffd060, 12); V.fx.icon(tB.g, '−' + e.dmg, '#ff5a3a'); await tween(200, k => { tB.m.position.x = Math.sin(k * 30) * 0.1 * (1 - k); }); }
      else if (e.k === 'miss') V.fx.icon(b.g, e.why === 'range' ? 'can’t reach' : 'miss', '#8a929a'); await wait(150); return; }
    if (e.k === 'throw' || e.k === 'shove') { const tB = B(e.target), a = P3(e.target), z = V.seatOf(e.target, e.to); await tween(650, k => { const p = a.clone().lerp(z, k); if (e.k === 'throw') p.y = a.y + (z.y - a.y) * k + Math.sin(k * Math.PI) * 2.5; tB.g.position.copy(p); if (e.k === 'throw') tB.m.rotation.z = k * Math.PI * 2; V.setFocus(p); }); tB.m.rotation.z = 0; V.fx.ring(z, 0xffd060); V.fx.puff(z.clone().setY(z.y + 0.3), 0x8a8a8a, 8, 1); return; }
    if (e.k === 'fall') { V.fx.icon(B(e.id).g, '−' + e.dmg + ' fall', '#ffd060'); return; }
    if (e.k === 'self') { const g = B(e.id).g, p = P3(e.id); if (e.anim === 'heal') V.fx.spark(p.clone().setY(p.y + 1.2), 0x7dffa0, 16); if (e.anim === 'smoke') V.fx.puff(p.clone().setY(p.y + 0.6), 0x9a9a9a, 20, 0.6, 0.5); if (e.anim === 'shield') V.fx.ring(p, 0x7fd3ff); if (e.anim === 'anchor') V.fx.ring(p, 0xe3b23c); if (e.anim === 'evade') await tween(400, k => { g.children[0].visible = Math.floor(k * 8) % 2 === 0; }); g.children[0].visible = true; await wait(250); return; }
    if (e.k === 'block') { V.fx.ring(P3(e.id), 0x7fd3ff); V.fx.icon(B(e.id).g, '🛡 blocked', '#7fd3ff'); await wait(300); return; }
    if (e.k === 'hazard') { const p = P3(e.id); if (e.hazard === 'grinder') { for (let q = 0; q < 4; q++) { V.fx.spark(p.clone().setY(0.6), 0xffd060, 10); await wait(70); } } if (e.hazard === 'shock') for (let q = 0; q < 3; q++) V.fx.arc(p.clone().setY(0.1), p.clone().setY(1.8), 0x7fd3ff); V.fx.icon(B(e.id).g, '−' + e.dmg, '#ff8a3a'); await wait(250); return; }
    if (e.k === 'flames') { for (const s of SP.filter(x => x.hazard === 'flame')) V.fx.flame(V.spotPos(s.id)); o.sound && o.sound('explosion'); await wait(500); return; }
    if (e.k === 'overheat') { const p = P3(e.id); V.fx.puff(p.clone().setY(p.y + 1.4), 0x3a3a3a, 14, 2); V.fx.icon(B(e.id).g, '🔥 overheated', '#ff5a3a'); await wait(350); return; }
    if (e.k === 'gift') { const p = P3(e.id), from = p.clone().setLength(15).setY(10); V.fx.proj(from, p.clone().setY(p.y + 1.6), 0x7dffa0, 'gift'); st.flags.roar = true; await wait(900); st.flags.roar = false; V.fx.spark(p.clone().setY(p.y + 1.4), 0x7dffa0, 14); V.fx.icon(B(e.id).g, (P.gifts.find(g => g.id === e.gift) || {}).icon + ' gift!', '#7dffa0'); return; }
    if (e.k === 'ko') { const b = B(e.id); b.down = true; await tween(600, k => { b.m.rotation.z = k * Math.PI / 2; }); V.fx.puff(P3(e.id).setY(0.8), 0x3a3a3a, 12, 1.5); st.flags.roar = true; setTimeout(() => { st.flags.roar = false; }, 1200); return; }
    if (e.k === 'loose') { V.fx.spark(P3(e.id).setY(P3(e.id).y + 1.2), 0xb0b6bc, 10); V.fx.icon(B(e.id).g, '⚙ part loose', '#b0b6bc'); return; }
    if (e.k === 'win') { st.flags.roar = true; for (const f of F.fighters.filter(x => !x.out && String(x.team) === String(F.winner))) V.fx.spark(P3(f.id).setY(3), 0xf0a63a, 30); await wait(600); } }
  // ---- panels ----
  const bar = (v, max, lab, col) => `<div class="hrbar" title="${esc(lab)} ${Math.round(v)}"><span>${esc(lab)}</span><span class="bbar big"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%;background:${col}"></i></span><b>${Math.round(v)}</b></div>`;
  const barsOf = f => bar(f.hp, f.hpMax, '🔩 Plating', f.hp / f.hpMax < 0.35 ? '#ff5a3a' : '#7dffa0') + bar(f.heat, 100, '🔥 Heat', f.heat >= 70 ? '#ff5a3a' : '#e0a03a') + bar(f.hype, 100, '📣 Hype', '#f0a63a');
  const fightersHTML = full => `<ul class="plain pffighters">${F.fighters.map(f => `<li class="${f.id === ME ? 'me' : ''}${f.out ? ' out' : ''}"><span style="color:${tc(f)}" aria-hidden="true">${ts(f)}</span> <strong>${esc(f.name)}</strong> <span class="muted small">· ${f.out ? 'down' : esc((sp(f.at) || {}).label)}${f.boost ? ' · 💥 boosted' : ''}${String(f.team) === String((F.fighters.find(x => x.id === ME) || {}).team) && f.id !== ME ? ' · your partner' : ''}</span>${full || f.id === ME ? `<div class="hrminibars">${barsOf(f)}</div>` : ` <span class="muted small">${f.hp}/${f.hpMax}</span>`}</li>`).join('')}</ul>`;
  const whatHTML = () => st.what.length ? `<ol class="hrwhat" reversed>${st.what.slice(-40).reverse().map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '<p class="muted small">Nothing yet.</p>';
  const legendHTML = () => `<ul class="plain hrlegend">${Object.entries(P.legs).map(([k, L]) => `<li><span class="hrkind" style="--kc:#4fc2b2">${esc({ legs: '🦵', treads: '⛓', spider: '🕷', hover: '◎', magboots: '🧲', wings: '🪽' }[k] || '')}</span> <span><strong>${esc(L.label)}</strong>: ${esc(L.about)}</span></li>`).join('')}</ul>`;
  function leftDraw() { const L = el.querySelector('#pfleft'); if (!L) return; L.innerHTML = `<h2 style="margin:0 0 4px">In the Pit</h2>${fightersHTML(true)}<section><h3 style="margin:0 0 4px">What happened</h3>${whatHTML()}</section><section><h3 style="margin:0 0 4px">Who can go where</h3>${legendHTML()}</section>`; }
  function draw() { const PN = el.querySelector('#pfpanel'); leftDraw(); const me = F.fighters.find(f => f.id === ME);
    if (F.done || me.out && !F.fighters.some(f => !f.out && String(f.team) === String(me.team))) { finish(); return; }
    if (me.out) { PN.innerHTML = `<p>${esc(me.name)} is down. Your partner fights on.</p><button class="btn primary" id="pfwatch">Watch the next round</button>${o.wide ? '' : `<section class="card">${fightersHTML(false)}</section>`}`; PN.querySelector('#pfwatch').onclick = () => go(null); return; }
    if (o.tip) o.tip('panel:pitfight');
    if (st.ahead !== F.round) { st.ahead = F.round; st.aheadNames = PF.planAhead(F, ME).map(fname); st.plan = { to: me.at, move: '', target: '' }; }
    const p = st.plan, pv = PF.preview(F, ME, p.to); if (!pv.spots.find(s => s.id === p.to && s.how)) p.to = me.at;
    const mvs = pv.moves, M = mvs.find(m => m.id === p.move); if (!M) p.move = ''; if (M && M.kind !== 'self' && !M.targets.some(t => t.id === p.target)) p.target = (M.targets[0] || {}).id || '';
    const tg = M && M.kind !== 'self' ? M.targets.map(t => t.id) : []; if (V) V.mark(Object.fromEntries(pv.spots.filter(s => s.how && !s.full).map(s => [s.id, s.how])), p.to, tg);
    const reach = pv.spots.filter(s => s.how);
    PN.innerHTML = `<h2 style="margin:0 0 2px">🥊 Round ${F.round}</h2><p class="muted" style="margin:0 0 6px">You move ${pv.turn === 1 ? '<strong>first</strong>' : ord(pv.turn) + ' of ' + pv.of}${st.aheadNames.length ? '. ' + esc(st.aheadNames.join(', ')) + ' already picked where they’re going.' : '.'}</p>
      <section class="card"><h3 style="margin:0 0 4px">${esc(me.name)}</h3>${barsOf(me)}${me.boost ? '<p class="small" style="margin:2px 0">💥 Boosted: your next hit does more.</p>' : ''}${Object.keys(me.loose).length ? `<p class="small warn" style="margin:2px 0">Knocked loose: ${Object.keys(me.loose).map(id => esc(P.moves.find(m => m.id === id).label)).join(', ')}</p>` : ''}</section>
      <section class="card"><fieldset style="border:0;padding:0;margin:0"><legend class="small"><strong>Where to</strong> (your ${esc((P.legs[me.legs] || {}).label || 'legs')} decide what you can reach)</legend>${reach.map(s => `<label class="row hrway${s.full && s.id !== me.at ? ' full' : ''}" style="gap:6px;min-height:40px;align-items:center"><input type="radio" name="pfto" value="${s.id}"${p.to === s.id ? ' checked' : ''}${s.full && s.id !== me.at ? ' disabled' : ''} style="width:22px;height:22px"><span class="hrkind" style="--kc:${s.hazard ? '#ff8a3a' : '#4fc2b2'}" aria-hidden="true">${KINDI[s.kind] || '▭'}</span><span style="flex:1">${esc(s.label)}${s.tier ? ' <span class="muted small">(height ' + s.tier + ')</span>' : ''} <span class="muted small">· ${esc(HOWW[s.how] || s.how)}${s.hazard ? ' · ⚠ ' + esc(s.hazard) : ''}${s.full && s.id !== me.at ? ' · full' : ''}${s.here.filter(n => n !== me.name).length ? ' · ' + esc(s.here.filter(n => n !== me.name).join(', ')) + ' here' : ''}${s.claimedBy.length ? ' · ' + esc(s.claimedBy.join(', ')) + ' heading here' : ''}</span></span></label>`).join('')}</fieldset></section>
      <section class="card"><h3 style="margin:0 0 4px">⏱ Your clock: ${pv.ticks} minor move${pv.ticks === 1 ? '' : 's'} left</h3><p class="muted small" style="margin:0 0 4px">No rush: these happen now, before the round.</p><div class="hrminors">${pv.minors.map(m => `<button class="btn small" data-pfmin="${m.id}"${m.why ? ' aria-disabled="true"' : ''} title="${esc(m.about + (m.why ? ' — ' + m.why : ''))}">${esc(m.icon)} ${esc(m.label)}</button>`).join('')}</div><p id="pfmsg" role="status" class="small" style="margin:4px 0 0">${esc(st.err)}</p></section>
      <section class="card"><label class="field"><span>Major move (from the ${esc((pv.spots.find(s => s.id === p.to) || {}).label)})</span><select id="pfmove"><option value="">Just move</option>${mvs.map(m => `<option value="${m.id}"${p.move === m.id ? ' selected' : ''}${m.kind !== 'self' && !m.targets.length ? ' disabled' : ''}>${esc(m.label)}${m.once ? ' (once a fight)' : ''}${m.kind !== 'self' && !m.targets.length ? ' (nobody in reach)' : ''}</option>`).join('')}</select></label>${M ? `<p class="muted small" style="margin:2px 0 4px">${esc(M.about)}</p>` : ''}
        ${M && M.kind !== 'self' ? `<label class="field"><span>Who</span><select id="pftarget">${M.targets.map(t => `<option value="${t.id}"${p.target === t.id ? ' selected' : ''}>${esc(t.name)}: ${t.hit}% to hit, about ${t.dmg}</option>`).join('')}</select></label>` : ''}</section>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn primary" id="pfgo">Go</button><button class="btn" id="pfauto">Plan it for me</button></div>
      ${o.wide ? '' : `<section class="card"><h3 style="margin:0 0 4px">In the Pit</h3>${fightersHTML(false)}</section><details class="card"><summary>What happened</summary>${whatHTML()}</details><details class="card"><summary>Who can go where</summary>${legendHTML()}</details>`}<button class="btn small" id="pfquit">Throw in the towel</button>`;
    st.err = '';
    PN.querySelectorAll('[name="pfto"]').forEach(x => x.onchange = () => { p.to = x.value; draw(); const f = PN.querySelector(`[name="pfto"][value="${p.to}"]`); if (f) f.focus(); });
    PN.querySelectorAll('[data-pfmin]').forEach(x => x.onclick = () => { const id = x.dataset.pfmin, e = PF.minor(F, ME, id); if (e) { st.err = e; o.sound && o.sound('error'); } else { o.sound && o.sound('click'); o.announce((P.minor.find(m => m.id === id) || {}).label + ' done.'); if (V) { const b = V.bots[ME], pp = b.g.position.clone(); if (id === 'vent') V.fx.puff(pp.setY(pp.y + 1.6), 0xeef2f6, 16, 3, 0.45); else if (id === 'overclock') V.fx.spark(pp.setY(pp.y + 1.4), 0xff5a3a, 12); else V.fx.ring(pp, 0xf0a63a); } }
      draw(); const f = PN.querySelector(`[data-pfmin="${id}"]`); if (f) f.focus(); });
    PN.querySelector('#pfmove').onchange = e => { p.move = e.target.value; draw(); const f = PN.querySelector('#pfmove'); if (f) f.focus(); };
    const tsel = PN.querySelector('#pftarget'); if (tsel) tsel.onchange = e => { p.target = e.target.value; if (V) V.mark(null, p.to, [p.target]); };
    PN.querySelector('#pfgo').onclick = () => go({ to: p.to, move: p.move || null, target: p.target || null, strict: true });
    PN.querySelector('#pfauto').onclick = () => go('auto');
    PN.querySelector('#pfquit').onclick = () => { if (confirm('Throw in the towel? It counts as a loss.')) { for (const f of F.fighters) if (String(f.team) === String(me.team)) { f.out = true; f.hp = 0; } F.done = true; F.winner = (F.fighters.find(f => String(f.team) !== String(me.team)) || {}).team; finish(); } }; }
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  async function go(plan) { if (st.busy) return; if (plan) { const er = PF.plan(F, ME, plan); if (er) { st.err = er; draw(); return; } } st.busy = true; o.sound && o.sound('click'); if (V) V.mark(null, null, []);
    const n0 = F.log.length, ev = PF.resolve(F), lines = ev.filter(e => e.text && e.k !== 'minor').map(e => e.text); st.what.push('— Round ' + (F.done ? F.round : F.round - 1) + ' —', ...lines);
    const PN = el.querySelector('#pfpanel'); PN.innerHTML = `<p><strong>Round ${F.done ? F.round : F.round - 1}</strong>…</p><button class="btn" id="pfskip">Skip ▶▶</button><section class="card"><h3 style="margin:0 0 4px">This round</h3><ul style="margin:0;padding-left:18px;font-size:.88rem">${lines.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`; leftDraw();
    st.skip = false; const sk = PN.querySelector('#pfskip'); sk.onclick = () => { st.skip = true; }; sk.focus();
    const calls = F.log.slice(n0).map(l => l.text); if (calls.length) { cap('CAM: ' + calls[calls.length - 1]); } const mine = ev.filter(e => e.id === ME || e.target === ME).map(e => e.text); o.announce((calls.length ? 'CAM: ' + calls.slice(-2).join(' ') + ' ' : '') + mine.join(' '));
    for (const e of ev) { await playEv(e); if (e.k !== 'minor' && e.text) cap(e.text); }
    if (V) for (const f of F.fighters) if (!f.out) V.place(f.id, V.seatOf(f.id, f.at)); st.busy = false; draw(); }
  function finish() { const PN = el.querySelector('#pfpanel'), res = PF.result(F, ME), out = o.done ? o.done(res) || {} : {}; leftDraw(); o.music && o.music(res.result === 'won' ? 'victory' : 'defeat');
    PN.innerHTML = `<section class="bsum" role="region" aria-label="Fight result"><h2>${res.result === 'won' ? '🏆 You won!' : '💥 You lost.'}</h2><p>${res.rounds} round${res.rounds === 1 ? '' : 's'}.</p>${out.text ? `<p>${esc(out.text)}</p>` : ''}${(out.lines || []).map(t => `<p class="small">${esc(t)}</p>`).join('')}
      <div class="row" style="gap:6px;flex-wrap:wrap">${out.next ? '<button class="btn primary" id="pfnext">Next wave</button><button class="btn" id="pfret">Retire and collect</button>' : ''}<button class="btn${out.next ? '' : ' primary'}" id="pfclose">Back to the bar</button></div></section>${o.wide ? '' : `<section><h3 style="margin:0 0 4px">What happened</h3>${whatHTML()}</section>`}`;
    const n = PN.querySelector('#pfnext'); if (n) n.onclick = () => close({ pitNext: true }); const r = PN.querySelector('#pfret'); if (r) r.onclick = () => close({ pitRetire: true }); PN.querySelector('#pfclose').onclick = () => close({}); (n || PN.querySelector('#pfclose')).focus(); }
  function close(f) { if (st.closing) return; st.closing = true; if (V) V.dispose(); el.remove(); document.body.classList.remove('inbattle'); if (o.closed) o.closed(f || {}); }
  const c0 = F.log.map(l => l.text); if (c0.length) { cap('CAM: ' + c0[c0.length - 1]); o.announce('CAM: ' + c0.join(' ')); }
  draw(); const f0 = el.querySelector('#pfpanel input:not([disabled])'); if (f0) f0.focus();
  return { close, F }; }
root.PITVIEW = { open };
})(typeof window !== 'undefined' ? window : globalThis);
