/* SPACED: Manifest — Fleet Films (v0.289): short government public-service films that play on the TV.
   Built in 3D like the orientation reel, styled as old film stock: grain, a seal, title cards and captions (always on).
   Scripts live in data/films.json: shots, captions, how long each shot runs, and a music and a voiceover slot per film.
   Until a film has its own music it uses one shared placeholder tune; the old-radio crackle can be switched off.
   FILMS.play(host, film, o) → { stop() }.  o: { D, ML, looks(n), ship(), volume(), crackle, onEnd, announce } */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (root.document && document.body.classList.contains('calm'));
const LK = root.LOOK, lam = (c, e) => LK.std(c, 0.6, 0.18, { emissive: e || 0 }), glow = (c, o) => new T.MeshBasicMaterial({ toneMapped: false, color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null });
const SETS = {};   // set name → (C, v) => ({ update(k, dt, t) })

// ---------- helpers every set can use ----------
function helpers(scene, cam, o) {
  const looks = (o.looks && o.looks(12)) || []; let li = 0;
  const C = { scene, cam, o, calm: reduced(),
    add: (m, x, y, z) => { if (x != null) m.position.set(x, y || 0, z || 0); scene.add(m); return m; },
    box: (w, h, d, col, x, y, z, e) => C.add(new T.Mesh(new T.BoxGeometry(w, h, d), Math.max(w, h, d) >= 0.9 ? LK.std(new T.Color(col).multiplyScalar(1.15), 0.5, 0.35, { emissive: e || 0, map: LK.tex('plate') }) : lam(col, e)), x, y, z),
    ball: (r, col, x, y, z, e) => C.add(new T.Mesh(new T.SphereGeometry(r, 18, 12), lam(col, e)), x, y, z),
    // v0.327: warm key light with shadows, cool rim, and rooms with real plating, panels and strip lights
    light: (amb, col) => { const a = amb == null ? 0.6 : amb; scene.add(new T.HemisphereLight(0xfff0dc, 0x3a4258, a * 0.85)); const d = LK.key(scene, { color: col || 0xfff0d8, power: 1.1, from: [5, 9, 7], size: 11, map: 2048 }), k = new T.DirectionalLight(0x7fc0ff, 0.5); k.position.set(-6, 4, -7); scene.add(k); return d; },
    room: (w, d, h, floor, wall) => { const ft = LK.tex('plate').clone(); ft.needsUpdate = true; ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(w / 3, d / 3); const f = new T.Mesh(new T.PlaneGeometry(w, d), LK.std(new T.Color(floor).multiplyScalar(1.9), 0.42, 0.35, { map: ft })); f.rotation.x = -Math.PI / 2; scene.add(f);
      const c = new T.Color(wall), base = lam(c.clone().multiplyScalar(0.8)), pan = lam(c.clone().multiplyScalar(1.25)), low = lam(c.clone().multiplyScalar(0.62)), rail = LK.std(0x9aa3ab, 0.35, 0.8), lamp = glow(0xffe6c0), side = (len, x, z, ry) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); const B = (bw, bh, bd, m, bx, by, bz) => { const q = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); q.position.set(bx, by, bz); g.add(q); }; B(len, h, 0.1, base, 0, h / 2, -0.05); const n = Math.max(2, Math.round(len / 1.7)), pw = len / n;
          for (let i = 0; i < n; i++) { const px = -len / 2 + pw * (i + 0.5); B(pw * 0.9, h * 0.5, 0.05, pan, px, h * 0.62, 0.02); B(pw * 0.9, h * 0.26, 0.08, low, px, h * 0.17, 0.03); if (i) B(0.09, h, 0.12, low, px - pw / 2, h / 2, 0.03); } B(len, 0.06, 0.12, rail, 0, h * 0.335, 0.05); B(len, 0.12, 0.14, low, 0, 0.06, 0.05); B(len * 0.96, 0.05, 0.07, lamp, 0, h * 0.93, 0.06); };
      const n0 = scene.children.length; side(w, 0, -d / 2 - 0.14, 0); side(d, -w / 2 - 0.14, 0, Math.PI / 2); side(d, w / 2 + 0.14, 0, -Math.PI / 2); for (let z = -d / 2 + 0.8; z < d / 2; z += 1.9) { const b = new T.Mesh(new T.BoxGeometry(w, 0.16, 0.2), low); b.position.set(0, h + 0.05, z); scene.add(b); } for (const g of scene.children.slice(n0)) g.traverse(q => { if (q.isMesh) { q.userData.noshade = true; q.receiveShadow = LK.full(); } }); },   // the set's own walls don't block its light
    person: (opt) => { opt = opt || {}; const look = opt.look || looks[li++ % Math.max(1, looks.length)] || {}; let f; try { f = root.V3D.person(look, opt.muts || {}, o.ML); } catch (e) { f = new T.Mesh(new T.CapsuleGeometry ? new T.CapsuleGeometry(0.25, 1, 4, 8) : new T.BoxGeometry(0.5, 1.6, 0.4), lam(0xc0a080)); }
      f.scale.setScalar(1.5); f.userData.gait = { seed: Math.random() * 9 }; scene.add(f); return f; },   // same size as people in the 3D rooms
    pose: (f, mode, t, anim, sit) => { try { root.V3D.pose(f, mode || 'stand', C.calm ? 0 : t, f.userData.gait, { pose: sit ? 'sit' : 'stand', anim: C.calm ? '' : anim || '' }); } catch (e) {} },
    robot: opt => { let m; try { m = root.V3D.robot(opt || {}); } catch (e) { m = new T.Mesh(new T.BoxGeometry(0.8, 1.4, 0.7), lam(0x8a8a8a)); } scene.add(m); return m; },
    creature: (look, hues, size) => { let m; try { m = root.V3D.creature(look, hues, size || 1); } catch (e) { m = new T.Mesh(new T.SphereGeometry(0.5, 16, 12), lam(0x6a9a5a)); } scene.add(m); return m; },
    sign: (text, w, h, bg, fg, sub) => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'); x.fillStyle = bg || '#c0392b'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold ' + Math.round(c.height * (sub ? 0.34 : 0.5)) + 'px sans-serif'; x.fillText(text, c.width / 2, c.height * (sub ? 0.38 : 0.52)); if (sub) { x.font = Math.round(c.height * 0.2) + 'px sans-serif'; x.fillText(sub, c.width / 2, c.height * 0.76); }
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); scene.add(m); return m; },
    stars: (n, r) => { const s = LK.sky(Math.max(500, r), 1800); scene.add(s); return s; },
    world: (biome, r, x, y, z) => { const g = root.SPACE.world({ id: 'film_' + biome, biome, size: 'large', scan: 3 }, { r, self: true, sun: new T.Vector3(4000, 5000, 6000) }); g.position.set(x, y, z); scene.add(g); return g; },
    germ: (col) => { const g = new T.Group(), b = new T.Mesh(new T.IcosahedronGeometry(0.12, 1), lam(col || 0x6ad04a, 0x1a3a10)); g.add(b); for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), glow(0xffffff)); e.position.set(s * 0.045, 0.04, 0.1); g.add(e); const p = new T.Mesh(new T.SphereGeometry(0.016, 6, 4), glow(0x111111)); p.position.set(s * 0.045, 0.04, 0.13); g.add(p); }
      const brow = new T.Mesh(new T.BoxGeometry(0.14, 0.02, 0.02), glow(0x112208)); brow.position.set(0, 0.1, 0.11); brow.rotation.z = 0.25; g.add(brow); scene.add(g); return g; },
    helmet: f => { const h = new T.Mesh(new T.SphereGeometry(0.24, 20, 14), LK.std(0xffffff, 0.5, 0.1, { color: 0xbfe8ff, transparent: true, opacity: 0.35 })); h.position.y = 1.02; f.add(h); return h; },
    tube: (x, z, fluid) => { const g = new T.Group(); const base = new T.Mesh(new T.CylinderGeometry(0.62, 0.7, 0.3, 20), lam(0x5a6068)); base.position.y = 0.15; g.add(base); const top = base.clone(); top.position.y = 2.55; g.add(top);
      const fl = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 2.1, 20), LK.std(0xffffff, 0.5, 0.1, { color: fluid || 0x5aff9a, emissive: 0x0a3a20, transparent: true, opacity: 0.45 })); fl.position.y = 1.35; g.add(fl);
      const gl = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 2.2, 20, 1, true), LK.std(0xffffff, 0.5, 0.1, { color: 0xcff8ff, transparent: true, opacity: 0.22, side: T.DoubleSide })); gl.position.y = 1.35; g.add(gl); g.position.set(x, 0, z); g.userData.fl = fl; scene.add(g); return g; },
    ship: () => { let m = null; try { m = o.ship && o.ship(); } catch (e) {} if (!m) m = new T.Mesh(new T.BoxGeometry(30, 4, 10), lam(0x6a6e72)); const g = new T.Group(); const bb = new T.Box3().setFromObject(m), sz = bb.getSize(new T.Vector3()), ctr = bb.getCenter(new T.Vector3()); m.position.sub(ctr); g.add(m); g.userData.spark = m.userData.spark; g.userData.len = Math.max(sz.x, sz.z) || 30; scene.add(g); return g; },
    npcShip: (cls, cols) => { let m; try { m = root.V3D.npcShipModel({ cls, colors: cols }, o.D); } catch (e) { m = new T.Mesh(new T.ConeGeometry(1, 3, 8), lam(0x8a8a8a)); } scene.add(m); return m; },
    look: (x, y, z, tx, ty, tz) => { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); },
    ease: k => k * k * (3 - 2 * k) };
  return C; }

// ---------- the sets ----------
SETS.corridor = (C, v) => { C.light(0.55, 0xdfeaff); C.room(6, 16, 3.2, 0x2a3038, 0x3a4450);
  for (let z = -6; z <= 6; z += 3) C.box(6, 0.06, 0.3, 0x4fc2b2, 0, 3.15, z, 0x1a4a44);
  const door = C.box(2.2, 2.6, 0.2, 0x8a9098, 0, 1.3, -7.9); const stripe = C.box(2.3, 0.25, 0.22, 0xf0c030, 0, 2.7, -7.85); C.sign('AIRLOCK', 2, 0.5, '#c0392b', '#fff').position.set(0, 3.05, -7.7);
  const p = C.person(); p.position.set(0, 0, 4); const suit = C.box(0.5, 1.4, 0.3, 0xe8e8e8, -2.6, 0.9, -4); C.sign('SUIT ↓', 0.9, 0.3, '#f0c030', '#111').position.set(-2.6, 2.1, -4.15); suit.rotation.y = 0.3;
  return { update(k, dt, t) { const kk = C.ease(k); p.position.z = 4 - kk * 9.5; p.rotation.y = Math.PI; C.pose(p, k < 0.98 ? 'walk' : 'stand', t * 1.2);
    if (v === 'whistle') { C.pose(p, 'walk', t * 1.2, k > 0.5 ? 'wave' : ''); } C.look(1.6, 1.9, p.position.z + 4.2, 0, 1.3, p.position.z - 3); } }; };
SETS.airlock = (C, v) => { C.stars(1500, 300); C.light(0.7); const hull = C.box(14, 0.4, 14, 0x6a6e72, 0, -0.2, 0); hull.rotation.x = 0; C.box(2.6, 3, 0.3, 0x5a6068, 0, 1.5, 2.2); const op = C.box(2, 2.4, 0.32, 0x05070c, 0, 1.3, 2.2);
  const p = C.person(); if (v === 'helmet') { C.helmet(p); const tether = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 4, 6), glow(0xf0c030)); tether.rotation.x = Math.PI / 2; tether.position.set(0, 0.6, -1.4); p.add(tether); }
  C.world('temperate', 42, -60, -30, -120);
  return { update(k, dt, t) { if (v === 'helmet') { p.position.set(0, 0.05 + Math.sin(t) * 0.05, 1.6 - k * 2.4); p.rotation.y = Math.PI; C.pose(p, 'stand', t, k > 0.4 ? 'wave' : ''); C.look(3.5, 2.2, -2.8, 0, 1.2, 0.6); }
    else { const kk = C.ease(k); p.position.set(Math.sin(t * 0.7) * 0.3 * k, 0.1 + kk * 4.5, 1.6 - kk * 7); p.rotation.set(kk * 1.6, Math.PI + t * 0.8 * k, kk * 0.8); C.pose(p, 'stand', t, k > 0.15 ? 'cower' : 'shrug'); C.look(4, 2.5 + kk * 2, 4.5, p.position.x * 0.5, 1.2 + kk * 3, p.position.z * 0.6); } } }; };
SETS.washroom = (C, v) => { C.light(0.65, 0xeaf6ff); C.room(7, 7, 3.2, 0xdfe6ea, 0x9fd0d8); const sink = C.box(1.4, 0.9, 0.6, 0xf4f4f4, 0, 0.45, -2.8); C.box(1.1, 0.1, 0.45, 0xbfe8ff, 0, 0.92, -2.75); C.box(0.08, 0.4, 0.08, 0xb0b8c0, 0, 1.15, -3.0);
  C.sign('WASH 20 SECONDS', 2.4, 0.5, '#2a7acc', '#fff', 'or as long as it takes').position.set(0, 2.3, -3.45); const mir = C.box(1.2, 0.8, 0.04, 0x9fd8ff, 0, 1.6, -3.47, 0x1a3a4a);
  const p = C.person(); p.position.set(0, 0, -1.9); p.rotation.y = Math.PI; const germs = []; for (let i = 0; i < 14; i++) { const g = C.germ(i % 3 ? 0x6ad04a : 0xa0e040); germs.push({ g, a: Math.random() * 6.28, r: 0.3 + Math.random() * 0.5, y: 0.9 + Math.random() * 0.8, s: 0.6 + Math.random() }); }
  const bubbles = []; if (v === 'wash') for (let i = 0; i < 18; i++) { const b = new T.Mesh(new T.SphereGeometry(0.05 + Math.random() * 0.06, 10, 8), LK.std(0xffffff, 0.5, 0.1, { color: 0xffffff, transparent: true, opacity: 0.7 })); C.scene.add(b); bubbles.push({ b, x: (Math.random() - 0.5) * 0.9, v: 0.3 + Math.random() * 0.4, ph: Math.random() }); }
  return { update(k, dt, t) { C.pose(p, 'stand', t, v === 'wash' ? 'wipe' : 'shrug');
    germs.forEach((G, i) => { const flee = v === 'wash' ? C.ease(k) * 0.9 : 0, a = G.a + t * G.s; G.g.position.set(Math.cos(a) * (G.r + flee * 3), G.y + Math.sin(t * 2 + i) * 0.08 + flee * 1.5, -1.6 + Math.sin(a) * (G.r + flee * 2)); G.g.rotation.y = -a; G.g.visible = true; });
    for (const B of bubbles) { const q = (t * B.v + B.ph) % 1; B.b.position.set(B.x, 1.0 + q * 0.9, -2.6); B.b.material.opacity = 0.7 * (1 - q); }
    C.look(1.8, 1.8, 0.8, 0, 1.2, -2.2); } }; };
SETS.clonelab = (C, v) => { C.light(0.5, 0xc8ffe0); C.room(10, 8, 3.4, 0x1e2a2a, 0x2a3a3a); const tubes = [-3, -1, 1, 3].map((x, i) => C.tube(x, -2.4, v === 'dirty' && i === 1 ? 0x6a7a2a : 0x5aff9a));
  if (v === 'dirty') { tubes[1].userData.fl.material.opacity = 0.85; for (let i = 0; i < 8; i++) C.ball(0.08 + Math.random() * 0.06, 0x3a4a1a, -1 + (Math.random() - 0.5) * 0.7, 0.6 + Math.random() * 1.6, -2.4 + 0.5); }
  C.sign('CLONING · KEEP CLEAN', 3.2, 0.45, '#1a8a5a', '#fff').position.set(0, 3.0, -3.95);
  const p = C.person(); let brows = null; if (v === 'dirty') { p.position.set(-1, 0, -1.2); p.rotation.y = 0; brows = []; for (const s of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(0.15, 0.05, 0.04), lam(0x3a2414)); const R = p.userData.rig, L = R && (s < 0 ? R.liL : R.liR); if (L) { b.position.set(0, 0.055, 0.03); L.parent.add(b); b.position.add(L.position); } else { b.position.set(s * 0.07, 1.12, 0.15); p.add(b); } b.rotation.z = s * -0.3; b.userData.y = b.position.y; brows.push(b); } }
  else { p.position.set(0, 0, -0.8); const mop = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.5, 6), lam(0x8a6a3a)); mop.position.set(0.25, 0.55, 0.15); mop.rotation.z = 0.4; mop.scale.setScalar(0.7); p.add(mop); }
  const sparks = []; if (v === 'clean') for (let i = 0; i < 10; i++) { const s = new T.Mesh(new T.OctahedronGeometry(0.06), glow(0xffffff, 0.9)); C.scene.add(s); sparks.push({ s, x: -3 + (i % 4) * 2, y: 0.6 + Math.random() * 2, ph: Math.random() * 6 }); }
  return { update(k, dt, t) { if (v === 'dirty') { const kk = C.ease(Math.min(1, k * 1.4)); p.position.z = -2.0 + kk * 1.3; C.pose(p, k < 0.7 ? 'walk' : 'stand', t, k > 0.7 ? 'shrug' : ''); if (brows) brows.forEach((b, i) => { b.position.y = b.userData.y + (C.calm ? 0 : Math.abs(Math.sin(t * 3)) * 0.03); }); C.look(1.2, 1.7, 2.6, -0.6, 1.5, -1); }
    else { p.position.x = Math.sin(t * 0.8) * 2.2; p.rotation.y = Math.cos(t * 0.8) > 0 ? Math.PI / 2 : -Math.PI / 2; C.pose(p, 'walk', t); for (const S of sparks) { S.s.position.set(S.x, S.y, -1.85); S.s.scale.setScalar(C.calm ? 1 : Math.max(0, Math.sin(t * 3 + S.ph))); }
      C.look(0, 2.4, 5, 0, 1.3, -2); } } }; };
function runner(C, col) { const g = new T.Group(), m = root.SHIPLOOK.craft({ id: 'gunship', w: 5, h: 3 }, col, 0xe8e0cc); m.rotation.y = Math.PI / 2; g.add(m); C.scene.add(g); return g; }   // nose toward -z
SETS.racetrack = (C, v) => { C.stars(1500, 300); C.light(0.7); const rings = []; for (let i = 0; i < 8; i++) { const r = new T.Mesh(new T.TorusGeometry(3, 0.12, 8, 32), glow(i % 2 ? 0xf0a63a : 0x4fc2b2)); r.position.set(Math.sin(i * 0.7) * 3, Math.cos(i * 0.5) * 1.2, -i * 14); C.scene.add(r); rings.push(r); }
  const R = [0xc0392b, 0x2a7acc, 0xf0c030, 0x8a4ad0].map(c => runner(C, c)); const ast = []; for (let i = 0; i < 14; i++) ast.push(C.ball(0.5 + Math.random() * 1.2, 0x6a5a4a, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 12, -Math.random() * 110));
  return { update(k, dt, t) { R.forEach((m, i) => { const z = -((t * (16 + i * 1.5) + i * 8) % 110); m.position.set(Math.sin(-z / 14 * 0.7) * 3 + (i - 1.5) * 0.9, Math.cos(-z / 14 * 0.5) * 1.2, z); m.rotation.z = Math.sin(t * 2 + i) * 0.2; });
    C.look(6, 3, 6 - k * 30, 0, 0, -20 - k * 30); } }; };
SETS.stands = (C, v) => { C.stars(1200, 300); C.light(0.75); C.box(16, 0.4, 7, 0x4a4e56, 0, -0.2, 2.5); const rail = C.box(16, 0.05, 0.25, 0xf0c030, 0, 0.03, 0.2); C.sign('STAY BEHIND THE LINE', 4.2, 0.5, '#f0c030', '#111').position.set(-4, 2.4, 5.9);
  const crowd = []; for (let i = 0; i < 9; i++) { const p = C.person(); p.position.set(-6 + i * 1.5, 0, 1.2 + (i % 2) * 0.9); crowd.push(p); }
  const rr = runner(C, 0xc0392b), r2 = runner(C, 0x2a7acc); rr.rotation.y = -Math.PI / 2; r2.rotation.y = -Math.PI / 2;
  return { update(k, dt, t) { const stepBack = v === 'line' ? Math.min(3, Math.floor(k * 4)) : 0; rail.position.z = 0.2 + stepBack * 1.0;
    crowd.forEach((p, i) => { const want = 1.2 + (i % 2) * 0.9 + stepBack * 1.0; p.position.z += (want - p.position.z) * Math.min(1, dt * 3); p.rotation.y = Math.PI; C.pose(p, 'stand', t + i, stepBack > (i % 3) ? 'cower' : (i % 3 ? 'cheer' : 'clap')); });
    const q = ((t * 0.55) % 1), q2 = ((t * 0.55 + 0.4) % 1); rr.position.set(30 - q * 60, 1.2, -2.2); r2.position.set(30 - q2 * 60, 0.9, -3.6); C.look(0, 3.2, 10, 0, 0.8, -1); } }; };
SETS.pit = (C, v) => { C.light(0.5, 0xffd8b0); const fl = new T.Mesh(new T.CircleGeometry(7, 40), lam(0x4a3e32)); fl.rotation.x = -Math.PI / 2; C.scene.add(fl); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, post = C.box(0.15, 1.4, 0.15, 0x8a8a8a, Math.cos(a) * 7, 0.7, Math.sin(a) * 7); } const fence = new T.Mesh(new T.CylinderGeometry(7, 7, 1.3, 40, 1, true), LK.std(0xffffff, 0.5, 0.1, { color: 0x9aa0a6, wireframe: true })); fence.position.y = 0.7; C.scene.add(fence);
  const spot = new T.PointLight(0xffe0b0, 1.6, 30); spot.position.set(0, 9, 0); C.scene.add(spot); const A = C.robot({ colors: ['#c0392b', '#3a2a2a'], shape: 'bulk', legs: 'treads' }), B = C.robot({ colors: ['#2a7acc', '#1a2a3a'], shape: 'broad', legs: 'legs' }); A.scale.setScalar(1.6); B.scale.setScalar(1.6);
  const crowd = []; for (let i = 0; i < 10; i++) { const p = C.person(); const a = 0.6 + i * 0.22; p.position.set(Math.cos(a) * 8.4, 0, Math.sin(a) * 8.4); p.lookAt(0, 0, 0); crowd.push(p); }
  let fan = null; if (v === 'feed') { fan = C.person(); fan.position.set(0, 0, 3.2); const snack = new T.Mesh(new T.BoxGeometry(0.18, 0.1, 0.12), lam(0xf0c030)); snack.position.set(0.2, 0.7, 0.2); fan.add(snack); }
  const sparks = []; return { update(k, dt, t) { crowd.forEach((p, i) => C.pose(p, 'stand', t + i, v === 'cry' && i % 2 ? 'cower' : i % 3 ? 'cheer' : 'clap'));
    if (v === 'feed') { A.position.set(0, 0, 0.6); A.rotation.y = 0; B.position.set(4, 0, -3); fan.rotation.y = Math.PI; fan.position.z = 3.2 - C.ease(Math.min(1, k * 1.5)) * 1.4; C.pose(fan, k < 0.66 ? 'walk' : 'stand', t, k > 0.66 ? (k > 0.85 ? 'cower' : 'give') : ''); A.rotation.y = k > 0.85 ? Math.sin(t * 20) * 0.1 : 0; C.look(3.5, 2.4, 6, 0, 1, 1); return; }
    const fall = v === 'cry' ? C.ease(Math.min(1, k * 1.3)) : 0; A.position.set(-1.2 + Math.sin(t * 3) * 0.3, 0, 0); A.rotation.y = Math.PI / 2; B.position.set(1.2 - Math.sin(t * 3) * 0.3, 0, 0); B.rotation.set(0, -Math.PI / 2, fall * 1.4); if (v === 'cry') B.position.y = -fall * 0.3;
    if (!C.calm && v !== 'cry' && Math.random() < dt * 6) { const s = new T.Mesh(new T.SphereGeometry(0.06, 6, 4), glow(0xffd060, 0.95)); s.position.set(0, 1.2 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4); C.scene.add(s); sparks.push({ s, v: new T.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), life: 0.6 }); }
    for (let i = sparks.length - 1; i >= 0; i--) { const S = sparks[i]; S.life -= dt; S.s.position.addScaledVector(S.v, dt); if (S.life <= 0) { C.scene.remove(S.s); sparks.splice(i, 1); } }
    const a = 0.4 + k * 0.6; C.look(Math.cos(a) * 9, 3.2, Math.sin(a) * 9, 0, 1, 0); } }; };
SETS.cryo = (C, v) => { C.light(0.75, 0xbfe8ff); C.room(14, 9, 3.4, 0x1a2020, 0x22302e); const red = new T.PointLight(0x4fc2b2, 0.8, 14); red.position.set(0, 3, 0); C.scene.add(red);
  const pods = []; for (let i = -3; i <= 3; i++) { const g = new T.Group(); const shell = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 2.2, 18, 1, true, Math.PI * 0.6, Math.PI * 0.8), LK.std(0xffffff, 0.5, 0.1, { color: 0x3a4a4a, side: T.DoubleSide })); shell.position.y = 1.1; g.add(shell); const cap0 = new T.Mesh(new T.CylinderGeometry(0.64, 0.64, 0.2, 18), lam(0x2a3434)); cap0.position.y = 2.25; g.add(cap0); const ft = cap0.clone(); ft.position.y = 0.1; g.add(ft); const gl = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 1.8, 18, 1, true, -0.9, 1.8), LK.std(0xffffff, 0.5, 0.1, { color: 0xbfeee8, emissive: 0x0a2a26, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false })); gl.position.y = 1.15; g.add(gl); g.position.set(i * 1.7, 0, -3); C.scene.add(g); pods.push(g); }
  const sleeper = C.person(); sleeper.position.set(0, 0.2, -3.1); sleeper.rotation.y = 0; C.sign('SWEET DREAMS, CITIZEN', 4, 0.5, '#4fc2b2', '#08201c').position.set(0, 2.9, -4.45);
  return { update(k, dt, t) { C.pose(sleeper, 'stand', t, v === 'knock' ? (Math.floor(t * 2) % 3 === 0 ? 'point' : 'wave') : 'still'); pods[3].position.x = v === 'knock' && !C.calm ? Math.sin(t * 30) * 0.02 : 0;
    C.look(v === 'knock' ? 0.6 : 5 - k * 6, 1.6, v === 'knock' ? -0.6 : 2.5, 0, 1.3, -3); } }; };
SETS.hotdose = (C, v) => { C.light(0.45, 0xffd0f0); C.room(9, 8, 3.2, 0x2a1e2e, 0x3a2a44); const tb = C.box(2.4, 0.9, 1.2, 0x3a2a24, 0, 0.45, -1.6); const vials = [];
  for (let i = 0; i < 6; i++) { const vl = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.3, 10), LK.std(0xffffff, 0.5, 0.1, { color: [0xff4a8a, 0x4affd0, 0xffd04a, 0x9a4aff, 0x4a8aff, 0xff8a4a][i], emissive: 0x302030, transparent: true, opacity: 0.85 })); vl.position.set(-0.9 + i * 0.36, 1.05, -1.6); C.scene.add(vl); vials.push(vl); }
  C.sign('HOT DOSE · PLAY NICE', 3, 0.45, '#9a4aff', '#fff').position.set(0, 2.7, -3.95); const ML = C.o.ML, types = ML && ML.types ? Object.keys(ML.types) : [];
  const p0 = C.person(), muts = types.length ? { arms: { type: types[1 % types.length], tier: 3 }, head: { type: types[0], tier: 2 } } : {}; let p1 = null;
  p0.position.set(0, 0, -0.5); p0.rotation.y = Math.PI;
  return { update(k, dt, t) { vials.forEach((vl, i) => { vl.position.y = 1.05 + (C.calm ? 0 : Math.sin(t * 2 + i) * 0.01); });
    if (v === 'drink') { C.pose(p0, 'stand', t, k < 0.45 ? 'drink' : 'jitter'); if (k > 0.55 && !p1) { p1 = C.person({ look: (C.o.looks && C.o.looks(1)[0]) || {}, muts }); p1.position.copy(p0.position); p1.rotation.copy(p0.rotation); p0.visible = false; } if (p1) C.pose(p1, 'stand', t, 'cheer'); }
    else C.pose(p0, 'stand', t, 'shrug'); C.look(1.3, 1.8, 2.4, 0, 1.2, -1.2); } }; };
SETS.trade = (C, v) => { C.light(0.6); C.room(10, 8, 3.4, 0x2a2a34, 0x343448); const win = C.box(6, 2, 0.05, 0x05070c, 0, 2, -3.95, 0x020306); const tb = C.box(2.6, 0.9, 1.1, 0x5a4a3a, 0, 0.45, -1);
  const cap = C.person(); cap.position.set(1.9, 0, -1); cap.rotation.y = -Math.PI / 2; const al = C.creature({ body: 'blob', limbs: 'tentacles', n: 6, extras: [], eyes: 3 }, ['#8ad04a', '#4a2a6a'], 1.4); al.scale.multiplyScalar(3); al.position.set(-1.9, 0, -0.9);
  const rock = C.ball(0.18, 0x8a8478, -0.5, 1.0, -1); const shine = new T.Mesh(new T.OctahedronGeometry(0.07), glow(0xffffff, 0.9)); rock.add(shine); shine.position.set(0.12, 0.14, 0.1);
  const shipM = C.npcShip('freighter', ['#c9a2ff', '#f0a63a']); shipM.scale.setScalar(0.12); shipM.position.set(1.5, 2.2, -6);
  return { update(k, dt, t) { al.rotation.y = -0.35 + Math.sin(t) * 0.1; rock.position.x = -0.5 + (v === 'offer' ? Math.sin(Math.min(1, k * 2) * Math.PI / 2) * 0.5 : 0); shine.rotation.y = t * 3;
    C.pose(cap, 'stand', t, v === 'offer' ? (k > 0.5 ? 'facepalm' : 'scratch') : 'shrug'); shipM.position.x = 1.5 - k * 3; C.look(0, 2.2, 4.2, 0, 1.1, -1); } }; };
SETS.recycling = (C, v) => { C.light(0.55, 0xd8ffe8); C.room(12, 8, 3.6, 0x2a2e2a, 0x34403a); const pipes = []; for (let i = 0; i < 4; i++) { const pp = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 12, 10), lam([0x6a8a5a, 0x8a6a3a, 0x5a6a8a, 0x8a5a6a][i])); pp.rotation.z = Math.PI / 2; pp.position.set(0, 2.2 + i * 0.35, -3.6 + i * 0.1); C.scene.add(pp); pipes.push(pp); }
  const tanks = [-3.5, 0, 3.5].map((x, i) => { const tk = C.tube(x, -2.4, [0x6a5a3a, 0x8aa04a, 0x9fd8ff][i]); return tk; }); C.sign('IT ALL COMES BACK', 3.4, 0.5, '#5aa04a', '#fff').position.set(0, 3.3, -3.9);
  const glass = new T.Mesh(new T.CylinderGeometry(0.08, 0.07, 0.22, 12), LK.std(0xffffff, 0.5, 0.1, { color: 0xbfe8ff, transparent: true, opacity: 0.6 })); C.scene.add(glass); const p = C.person(); p.position.set(2.0, 0, -0.6); p.rotation.y = -Math.PI / 5;
  const bub = []; for (let i = 0; i < 12; i++) { const b = C.ball(0.05, 0xffffff, 0, 0, 0); b.material.transparent = true; b.material.opacity = 0.6; bub.push({ b, x: [-3.5, 0, 3.5][i % 3], ph: Math.random() }); }
  return { update(k, dt, t) { for (const B of bub) { const q = (t * 0.4 + B.ph) % 1; B.b.position.set(B.x + Math.sin(q * 9) * 0.1, 0.4 + q * 2, -2.0); }
    if (v === 'drink') { glass.position.set(2.45, 1.25, -0.35); C.pose(p, 'stand', t, 'drink'); C.look(1.0, 1.9, 2.4, 2.0, 1.4, -0.6); }
    else { glass.position.set(-4 + k * 6.2, 1.0, -1.6); C.pose(p, 'stand', t, 'point'); C.look(0, 2.4, 4.6, 0, 1.6, -2); } } }; };
SETS.bridge = (C, v) => { C.light(0.35); C.room(12, 9, 3.8, 0x223042, 0x26344a); const red = new T.PointLight(0xff2a2a, 2.4, 24); red.position.set(0, 3.2, 1); C.scene.add(red); const win = C.box(8, 2.2, 0.05, 0x05070c, 0, 2.2, -4.45, 0x020306);
  const cons = [-3, -1, 1, 3].map(x => C.box(1.2, 0.9, 0.6, 0x3a4a5a, x, 0.45, -2.5, 0x0a1a2a)); const crew = []; for (let i = 0; i < 5; i++) { const p = C.person(); p.position.set(-3 + i * 1.5, 0, v === 'disco' ? -0.2 + (i % 2) * 0.8 : -1.8); p.rotation.y = v === 'disco' ? (i % 2 ? 0.5 : -0.5) : Math.PI; crew.push(p); }
  let ball = null, beams = []; if (v === 'disco') { ball = new T.Mesh(new T.IcosahedronGeometry(0.35, 1), LK.std(0xffffff, 0.5, 0.1, { color: 0xdfe6f0, emissive: 0x303040, flatShading: true })); ball.position.set(0, 3.2, 0); C.scene.add(ball);
    for (let i = 0; i < 4; i++) { const L = new T.PointLight([0xff4a8a, 0x4affd0, 0xffd04a, 0x9a4aff][i], 1.3, 10); C.scene.add(L); beams.push(L); } }
  return { update(k, dt, t) { red.intensity = C.calm ? 1.1 : 0.5 + Math.max(0, Math.sin(t * 5)) * 1.5; crew.forEach((p, i) => C.pose(p, 'stand', t + i * 0.3, v === 'disco' ? (i % 3 === 2 ? 'chairdance' : 'dance') : 'type'));
    if (ball) { ball.rotation.y = t; beams.forEach((L, i) => { const a = t * 1.5 + i * 1.57; L.position.set(Math.cos(a) * 3, 1.2, Math.sin(a) * 2); }); }
    C.look(0, 2.4, 5.5 - k * 1.5, 0, 1.3, -1); } }; };
SETS.podium = (C, v) => { C.light(0.6, 0xfff0d0); C.room(14, 10, 4, 0x3a2e24, 0x2a3a5a); C.sign('YOUR CAPTAIN', 4.5, 0.8, '#f0c030', '#2a1a10', 'loves you').position.set(0, 3.2, -4.95); const pd = C.box(1.0, 1.0, 0.6, 0x5a3a24, 0, 0.5, -2.6);
  const cap = C.person(); cap.position.set(0, 0, -3.3); const pdLow = 0; const crowd = []; for (let i = 0; i < 12; i++) { const p = C.person(); p.position.set(-4.5 + (i % 6) * 1.8, 0, 0.8 + Math.floor(i / 6) * 1.3); p.rotation.y = Math.PI; crowd.push(p); }
  return { update(k, dt, t) { C.pose(cap, 'stand', t, v === 'smile' ? 'wave' : 'talk'); crowd.forEach((p, i) => C.pose(p, 'stand', t + i * 0.4, v === 'smile' ? (k > 0.5 ? (i % 2 ? 'shrug' : 'clap') : 'clap') : (i % 4 ? 'clap' : 'cheer')));
    if (v === 'smile') { const kk = C.ease(k); C.look(0, 1.75, 3 - kk * 4.6, 0, 1.62, -3.3); } else C.look(3, 2.6, 6, 0, 1.4, -1.5); } }; };
SETS.exterior = (C, v) => { C.stars(2000, 900); C.light(0.55); const sp = C.ship(), L = sp.userData.len; C.world('gas_giant', L * 2, -L * 3, -L * 1.2, -L * 8);
  const sisters = [0, 1, 2].map(i => { const m = C.npcShip(i === 2 ? 'gunship' : 'freighter', [['#4fc2b2', '#f0a63a'], ['#c9a2ff', '#f0a63a'], ['#8a929a', '#2a7acc']][i]); m.scale.setScalar(L * 0.06); return m; });
  return { update(k, dt, t) { sp.position.set(-L * 0.6 + k * L * 0.9, 0, 0); sisters.forEach((m, i) => { m.position.set(sp.position.x - L * (0.5 + i * 0.45), L * (0.2 - i * 0.22), -L * (0.6 + i * 0.3)); m.rotation.y = 0; }); if (sp.userData.spark) root.SHIPLOOK.tick(sp.userData.spark, t, C.calm); C.look(L * 0.5, L * 0.18, L * 1.3, sp.position.x * 0.6, 0, 0); } }; };
SETS.seal = (C, v) => { C.light(0.8); const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#1a2a4a'; x.beginPath(); x.arc(256, 256, 250, 0, 6.283); x.fill(); x.strokeStyle = '#f0c030'; x.lineWidth = 14; x.beginPath(); x.arc(256, 256, 232, 0, 6.283); x.stroke();
  x.fillStyle = '#f0c030'; x.font = 'bold 190px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✦', 256, 250); x.font = 'bold 30px serif'; for (const [w, a] of [['THE FLEET', -Math.PI / 2], ['SERVICE · SURVIVAL', Math.PI / 2]]) { x.save(); x.translate(256, 256); x.rotate(a); x.fillText(w, 0, a < 0 ? -190 : 190); x.restore(); }
  const disc = new T.Mesh(new T.CircleGeometry(2, 64), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); C.scene.add(disc); C.scene.background = new T.Color(0x0a0e18);
  return { update(k, dt, t) { const kk = v === 'long' ? k : C.ease(k); disc.rotation.z = C.calm ? 0 : Math.sin(t * 0.3) * 0.03; C.look(0, 0, v === 'long' ? 6 - kk * 5.2 : 8 - kk * 2, 0, 0, 0); } }; };
SETS.card = null;   // a title card, drawn in HTML
const SET_NAMES = () => Object.keys(SETS);

// ---------- sound: music (a file, or the placeholder tune), a voiceover file, old-radio crackle ----------
function sound(film, F, o) {
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return { stop() {}, pause() {}, mute() {} };
  const ctx = new AC(), vol = (o.volume && o.volume()) || { music: 0.6, sfx: 0.8 }, out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
  const crackle = !!o.crackle, radio = crackle ? (() => { const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 320; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; hp.connect(lp); lp.connect(out); return hp; })() : out;
  const nodes = [], els = []; let timer = null;
  const fileAudio = (src, g) => { const a = new Audio(src); a.crossOrigin = 'anonymous'; const s = ctx.createMediaElementSource(a), gn = ctx.createGain(); gn.gain.value = g; s.connect(gn); gn.connect(radio); els.push(a); return a; };
  const musicSrc = film.music || (F.music && F.music.file) || '';
  if (musicSrc) { const a = fileAudio(musicSrc, vol.music); a.loop = true; a.play().catch(() => {}); }
  else {   // the placeholder: a cheerful little newsreel march
    const g = ctx.createGain(); g.gain.value = 0.11 * vol.music; g.connect(radio); const mel = [392, 392, 440, 392, 523, 494, 0, 392, 392, 440, 392, 587, 523, 0, 392, 784, 659, 523, 494, 440, 0, 698, 698, 659, 523, 587, 523, 0], bass = [131, 196, 131, 196, 147, 196, 131, 196];
    let step = 0, next = ctx.currentTime + 0.1; const beat = 0.22;
    const note = (f, t, d, type, gv) => { if (!f) return; const os = ctx.createOscillator(), e = ctx.createGain(); os.type = type; os.frequency.value = f; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(gv, t + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + d); os.connect(e); e.connect(g); os.start(t); os.stop(t + d + 0.05); };
    timer = setInterval(() => { while (next < ctx.currentTime + 0.4) { note(mel[step % mel.length], next, beat * 0.9, 'square', 0.5); if (step % 2 === 0) note(bass[(step / 2) % bass.length], next, beat * 1.6, 'triangle', 0.9); if (step % 4 === 2) note(2000, next, 0.03, 'square', 0.08); step++; next += beat; } }, 100); }
  if (film.voice) { const a = fileAudio(film.voice, vol.sfx || 0.8); a.play().catch(() => {}); }
  if (crackle) {   // hiss and the odd pop
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.12 + (Math.random() < 0.0006 ? (Math.random() * 2 - 1) * 0.9 : 0);
    const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; const ng = ctx.createGain(); ng.gain.value = 0.08 * vol.music; n.connect(ng); ng.connect(out); n.start(); nodes.push(n); }
  return { mute(on) { try { out.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.05); } catch (e) {} }, stop() { clearInterval(timer); for (const n of nodes) { try { n.stop(); } catch (e) {} } for (const a of els) { try { a.pause(); } catch (e) {} } try { ctx.close(); } catch (e) {} },
    pause(on) { try { on ? ctx.suspend() : ctx.resume(); } catch (e) {} for (const a of els) { try { on ? a.pause() : a.play(); } catch (e) {} } } }; }

// ---------- the player ----------
function play(host, film, o) {
  o = o || {}; const F = (o.D && o.D.films) || {}; if (!T || !root.V3D || !root.V3D.ok) return null;
  const el = document.createElement('div'); el.className = 'flm'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Fleet film: ' + (film.title || ''));
  el.innerHTML = `<canvas class="flmcv" aria-hidden="true"></canvas><div class="flmfilm" aria-hidden="true"></div><canvas class="flmgrain" width="120" height="68" aria-hidden="true"></canvas><div class="flmblack" aria-hidden="true"></div><div class="flmcard"></div><p class="flmcap" aria-live="polite"></p>`;
  host.appendChild(el); const cv = el.querySelector('.flmcv'), card = el.querySelector('.flmcard'), cap = el.querySelector('.flmcap'), black = el.querySelector('.flmblack'), grain = el.querySelector('.flmgrain'), gx = grain.getContext('2d');
  const r = new T.WebGLRenderer({ canvas: cv, antialias: true }); r.setPixelRatio(Math.min(1.5, root.devicePixelRatio || 1)); LK.stage(r, 1.12); const ENV = LK.env(r, {}), cam = new T.PerspectiveCamera(45, 16 / 9, 0.05, 6000);
  const size = () => { const w = el.clientWidth || 320, h = el.clientHeight || 180; r.setSize(w, h, false); cv.style.width = '100%'; cv.style.height = '100%'; cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); el.classList.toggle('small', w < 420); };
  let ro = null; try { ro = new ResizeObserver(size); ro.observe(el); } catch (e) {} size();
  const shots = (film.shots || []).filter(s => s && (s.set === 'card' || SETS[s.set])); let scene = null, cur = null, si = -1, st = 0, t = 0, raf = 0, last = performance.now(), done = false, paused = false;
  const snd = sound(film, F, o); const calm = reduced();
  const clear = () => { if (!scene) return; scene.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { const ms = Array.isArray(m.material) ? m.material : [m.material]; for (const x of ms) { if (x.map) x.map.dispose(); x.dispose(); } } }); scene = null; cur = null; };
  const setShot = i => { si = i; st = 0; clear(); const s = shots[i]; black.style.opacity = '1'; setTimeout(() => { black.style.opacity = '0'; }, calm ? 0 : 140);
    if (s.set === 'card') { card.innerHTML = `<div class="flmseal">✦</div>${s.title ? `<h3>${esc(s.title)}</h3>` : ''}${s.sub ? `<p>${esc(s.sub)}</p>` : ''}`; card.style.opacity = '1'; cap.textContent = ''; if (o.announce) o.announce([s.title, s.sub].filter(Boolean).join('. ')); return; }
    card.style.opacity = '0'; card.innerHTML = ''; scene = new T.Scene(); scene.background = new T.Color(0x0a0c10); scene.environment = ENV; const C = helpers(scene, cam, o); try { cur = SETS[s.set](C, s.v || ''); LK.cast(scene); } catch (e) { console.warn('film set', s.set, e); cur = null; }
    cap.textContent = s.cap || ''; cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); if (s.cap && o.announce) o.announce(s.cap); };
  const frame = () => { if (done) return; raf = requestAnimationFrame(frame); const now = performance.now(), rdt = Math.min(0.3, (now - last) / 1000), dt = Math.min(0.05, rdt); last = now; if (paused) return; t += rdt; st += rdt;   // the clock runs in real time even on a slow device
    if (si < 0 || st >= (shots[si].d || 5)) { if (si + 1 >= shots.length) { stop(true); return; } setShot(si + 1); }
    const s = shots[si]; if (cur && scene) { try { cur.update(calm ? 0.5 : Math.min(1, st / (s.d || 5)), dt, t); } catch (e) {} r.render(scene, cam); }
    if (!calm && (Math.floor(t * 24) % 2 === 0)) { const id = gx.createImageData(120, 68); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 30; } gx.putImageData(id, 0, 0); } };
  function stop(ended) { if (done) return; done = true; cancelAnimationFrame(raf); snd.stop(); clear(); try { ro && ro.disconnect(); } catch (e) {} r.dispose(); try { r.forceContextLoss(); } catch (e) {} el.remove(); if (o.onEnd) o.onEnd(!!ended); }
  if (!shots.length) { stop(true); return null; } frame();
  return { goto: i => { if (i >= 0 && i < shots.length) { setShot(i); st = (shots[i].d || 5) * 0.6; } }, shots: () => shots.length, stop: () => stop(false), pause(on) { paused = !!on; snd.pause(paused); }, mute(on) { snd.mute(on); }, el, length: shots.reduce((a, s) => a + (s.d || 5), 0) }; }
function length(film) { return (film.shots || []).reduce((a, s) => a + (s.d || 5), 0); }
root.FILMS = { play, length, sets: SET_NAMES };
})(typeof window !== 'undefined' ? window : globalThis);
