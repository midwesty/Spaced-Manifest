/* SPACED: Manifest — the new-game opening in 3D (v0.266).
   wake(container): your pod in a dark cryo bay; frost clears, the lid lifts, a CAM drone floats in. cue() moves it on.
   play(o): the Fleet's orientation reel, shown on the drone's projector as old government film: a fully built
   showcase ship (data/showcase.json) inside and out, crew and robots at work, farms, odd animals, the Game Room,
   cloning, the Council, a battle and a fleet station going up. Text on screen, no voice. Always skippable. */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (root.document && document.body.classList.contains('calm'));
const lam = (c, e) => new T.MeshLambertMaterial({ color: c, emissive: e || 0 }), glow = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null });
function starfield(n, r) { const g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1); p[i * 3] = Math.sin(b) * Math.cos(a) * r; p[i * 3 + 1] = Math.cos(b) * r; p[i * 3 + 2] = Math.sin(b) * Math.sin(a) * r; }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); return new T.Points(g, new T.PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false })); }
function planet(rad, cols) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); for (let y = 0; y < 128; y += 4) { x.fillStyle = cols[Math.floor((Math.sin(y * 0.11) + 1) * 1.5 + (y % 12 === 0 ? 1 : 0)) % cols.length]; x.fillRect(0, y, 256, 4); }
  const m = new T.Mesh(new T.SphereGeometry(rad, 48, 32), new T.MeshLambertMaterial({ map: new T.CanvasTexture(c) })); const ring = new T.Mesh(new T.RingGeometry(rad * 1.35, rad * 1.9, 64), new T.MeshBasicMaterial({ color: 0xd8c4a0, transparent: true, opacity: 0.35, side: T.DoubleSide })); ring.rotation.x = 1.25; m.add(ring); return m; }
function drone() { const g = new T.Group(), body = new T.Mesh(new T.SphereGeometry(0.42, 24, 16), lam(0x2e2a26)); g.add(body);
  const lens = new T.Mesh(new T.CircleGeometry(0.24, 24), glow(0x4fc2b2)); lens.position.z = 0.41; g.add(lens); const iris = new T.Mesh(new T.CircleGeometry(0.1, 20), glow(0xe6f4f2)); iris.position.z = 0.42; g.add(iris);
  const ring = new T.Mesh(new T.TorusGeometry(0.3, 0.03, 8, 32), glow(0xf0a63a)); ring.position.z = 0.4; g.add(ring);
  for (const s of [-1, 1]) { const fin = new T.Mesh(new T.BoxGeometry(0.5, 0.05, 0.22), lam(0x4a4540)); fin.position.set(s * 0.52, 0, -0.05); fin.rotation.z = s * 0.25; g.add(fin); const lt = new T.Mesh(new T.SphereGeometry(0.04, 8, 6), glow(s < 0 ? 0xff4a4a : 0x5aff8a)); lt.position.set(s * 0.76, -0.04, -0.05); g.add(lt); }
  const beam = new T.Mesh(new T.ConeGeometry(1.6, 4, 24, 1, true), new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); beam.rotation.x = -Math.PI / 2; beam.position.z = 2.4; g.add(beam);
  g.userData = { lens, ring, beam, iris }; return g; }
function renderer(host) { const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; host.appendChild(cv);
  const r = new T.WebGLRenderer({ canvas: cv, antialias: true }); r.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); const size = cam => { const w = host.clientWidth || 800, h = host.clientHeight || 450; r.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }; return { r, cv, size }; }
// ---- the wake-up: your pod, the bay, the drone ----
function wake(container) {
  if (!T || !root.V3D || !root.V3D.ok) return null;
  const host = document.createElement('div'); host.className = 'rlwake'; host.style.cssText = 'position:relative;width:100%;height:100%;min-height:240px;overflow:hidden'; container.appendChild(host);
  const { r, cv, size } = renderer(host), scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1.6, 0.05, 200); scene.background = new T.Color(0x050808); scene.fog = new T.Fog(0x050808, 6, 30);
  scene.add(new T.AmbientLight(0x6f8f8f, 0.35)); const warm = new T.PointLight(0xffb06a, 0, 12); warm.position.set(0, 2.2, 1); scene.add(warm); const red = new T.PointLight(0xff3a2a, 0.6, 14); red.position.set(0, 3.6, -4); scene.add(red);
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), lam(0x1a2020)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const pods = []; for (let row = 0; row < 2; row++) for (let i = -5; i <= 5; i++) { if (row === 0 && i === 0) continue; const g = new T.Group(); g.position.set(i * 1.5, 0, row ? 3.2 : -3.2); g.rotation.y = row ? Math.PI : 0;
      const shell = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 2.1, 16), lam(0x2a3434)); shell.position.y = 1.1; g.add(shell); const glass = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 1.7, 16, 1, true, -0.9, 1.8), new T.MeshLambertMaterial({ color: 0x4fc2b2, emissive: 0x16403c, transparent: true, opacity: 0.55 })); glass.position.y = 1.15; g.add(glass);
      const lt = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), glow(i % 3 === 0 ? 0xff4a4a : 0x5aff8a)); lt.position.set(0, 2.25, 0.5); g.add(lt); scene.add(g); pods.push({ g, lt, ph: Math.random() * 6 }); }
  for (let i = -6; i <= 6; i++) { const strip = new T.Mesh(new T.BoxGeometry(1.2, 0.05, 0.08), glow(0x4fc2b2, 0.5)); strip.position.set(i * 1.5, 3.4, 0); scene.add(strip); }
  const lid = new T.Group(); const lidG = new T.Mesh(new T.PlaneGeometry(1.6, 2.4), new T.MeshLambertMaterial({ color: 0x8fd8d0, emissive: 0x204a46, transparent: true, opacity: 0.55, side: T.DoubleSide })); lid.add(lidG); lid.position.set(0, 1.25, -0.7); scene.add(lid);
  const frost = []; for (let i = 0; i < 70; i++) { const f = new T.Mesh(new T.CircleGeometry(0.03 + Math.random() * 0.08, 6), glow(0xe6f4f2, 0.55)); f.position.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.2, 0.01); lid.add(f); frost.push(f); }
  const dr = drone(); dr.position.set(2.5, 3.2, -5); dr.visible = false; scene.add(dr); const fog = [];
  for (let i = 0; i < 22; i++) { const m = new T.Mesh(new T.SphereGeometry(0.25 + Math.random() * 0.35, 10, 8), glow(0xdfeeee, 0.1)); m.position.set((Math.random() - 0.5) * 6, Math.random() * 0.35, -2.5 - Math.random() * 4); scene.add(m); fog.push({ m, v: 0.1 + Math.random() * 0.25 }); }
  const st = { cue: 'dark', t: 0, k0: 0, look: 0 }; size(cam); const onR = () => size(cam); root.addEventListener('resize', onR);
  let raf = 0, last = performance.now(), alive = true;
  const frame = () => { if (!alive) return; raf = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; st.t += dt; const calm = reduced(), c = st.cue, kt = st.t - st.k0;
    for (const P of pods) P.lt.visible = calm || Math.sin(st.t * 3 + P.ph) > -0.3; red.intensity = calm ? 0.5 : 0.4 + Math.max(0, Math.sin(st.t * 2.4)) * 0.9;
    for (const F of fog) { if (!calm) { F.m.position.x += F.v * dt * 0.6; if (F.m.position.x > 3) F.m.position.x = -3; } F.m.material.opacity = c === 'dark' ? 0.16 : 0.08; }
    const opened = c !== 'dark', lk = Math.min(1, (opened ? kt : 0) / (calm ? 0.01 : 2.2));
    if (c === 'dark' || c === 'open') { lid.position.y = 1.25 + (c === 'open' ? lk * 2.6 : 0); lid.rotation.x = c === 'open' ? -lk * 1.1 : 0; for (const f of frost) f.material.opacity = c === 'dark' ? 0.55 * (0.7 + 0.3 * Math.sin(st.t + f.position.x * 9)) : 0.55 * (1 - lk); warm.intensity = c === 'open' ? lk * 1.4 : 0.1; }
    if (c === 'drone' || c === 'reel' || c === 'after') { lid.visible = false; warm.intensity = 1.2; dr.visible = true; const dk = Math.min(1, kt / (calm ? 0.01 : 2.5)); const goal = new T.Vector3(0.2, 1.65, -2.1);
      if (c === 'drone') dr.position.lerpVectors(new T.Vector3(2.5, 3.2, -5), goal, dk * dk * (3 - 2 * dk)); dr.position.y += calm ? 0 : Math.sin(st.t * 1.8) * 0.04; dr.lookAt(cam.position);
      dr.userData.ring.scale.setScalar(1 + (calm ? 0 : Math.sin(st.t * 2) * 0.08)); dr.userData.beam.material.opacity = c === 'reel' ? Math.min(0.35, kt * 0.3) : 0; }
    const lookY = c === 'after' ? Math.sin(Math.min(1, kt / 4) * Math.PI) * 0.6 : 0; cam.position.set(0, 1.25 + (opened ? Math.min(1, lk) * 0.35 : 0), 0.15 + (opened ? lk * 0.2 : 0));
    cam.lookAt(Math.sin(lookY) * 4, 1.45 + (c === 'after' ? 0.1 : 0), -4 + (c === 'after' ? Math.abs(Math.sin(lookY)) * 2 : 0)); if (c === 'dark' && !calm) cam.position.x += Math.sin(st.t * 0.7) * 0.01;
    r.render(scene, cam); };
  frame();
  return { cue(k) { if (k && k !== st.cue) { st.cue = k; st.k0 = st.t; } }, dispose() { alive = false; cancelAnimationFrame(raf); root.removeEventListener('resize', onR); r.dispose(); try { r.forceContextLoss(); } catch (e) {} host.remove(); } }; }
// ---- the reel ----
async function play(o) {   // o: { D, X (a sandbox engine with the showcase ship loaded), music, sound, announce }
  const D = o.D, X = o.X, S0 = X.S, calm = reduced(), TX = Object.assign({}, (D.story && D.story.reel) || {}), tx = k => TX[k] || '';
  const el = document.createElement('div'); el.id = 'reel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'The Fleet orientation reel');
  el.innerHTML = `<div class="rlstage"><div class="rlext"></div><div class="rldeck roomcam"></div></div><div class="rlfilm" aria-hidden="true"></div><canvas class="rlgrain" width="160" height="90" aria-hidden="true"></canvas><div class="rlbar top"></div><div class="rlbar bot"></div><div class="rlblack" aria-hidden="true"></div>
    <div class="rlcard" aria-hidden="true"></div><p class="rlcap" aria-live="polite"></p><button class="btn rlskip" id="rlskip">Skip the reel ▶▶</button>`;
  document.body.appendChild(el);
  const ext = el.querySelector('.rlext'), dk = el.querySelector('.rldeck'), cap = el.querySelector('.rlcap'), card = el.querySelector('.rlcard'), black = el.querySelector('.rlblack'), grain = el.querySelector('.rlgrain'), gx = grain.getContext('2d');
  let skip = false; const sk = el.querySelector('#rlskip'); sk.onclick = () => { skip = true; }; sk.focus(); const onKey = e => { if (e.key === 'Escape') skip = true; }; root.addEventListener('keydown', onKey);
  // the exterior set: stars, a ringed planet, the showcase ship, later a station, raiders and sister ships
  const E = renderer(ext), scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1.6, 0.1, 4000); scene.background = new T.Color(0x05070c); scene.add(starfield(2400, 1500));
  scene.add(new T.AmbientLight(0x9fb0d0, 0.55)); const sun = new T.DirectionalLight(0xfff0d8, 1.2); sun.position.set(-60, 40, 50); scene.add(sun);
  const pl = planet(70, ['#c98a4a', '#e0b070', '#a86a3a', '#f0d8a8', '#8a5a3a']); pl.position.set(-120, -30, -260); scene.add(pl);
  const neb = new T.Mesh(new T.SphereGeometry(900, 16, 12), new T.MeshBasicMaterial({ color: 0x1a1030, transparent: true, opacity: 0.25, side: T.BackSide })); scene.add(neb);
  let ship = root.V3D.hullModel(S0, D) || new T.Mesh(new T.BoxGeometry(30, 4, 10), lam(0x6a6e72)); const shipG = new T.Group(); shipG.add(ship); scene.add(shipG);
  const bb = new T.Box3().setFromObject(ship), sz = bb.getSize(new T.Vector3()), ctr = bb.getCenter(new T.Vector3()); ship.position.sub(ctr); const LEN = Math.max(sz.x, sz.z), sternX = -sz.x / 2;
  const flames = []; for (const z of [-sz.z * 0.2, sz.z * 0.2]) { const f = new T.Mesh(new T.ConeGeometry(Math.max(0.5, sz.y * 0.18), LEN * 0.08, 16, 1, true), new T.MeshBasicMaterial({ color: 0x4f8fff, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })); f.rotation.z = Math.PI / 2; f.position.set(sternX - LEN * 0.04, 0, z); shipG.add(f); flames.push(f); }
  // the station (going up) and the sister ships
  const station = new T.Group(); station.visible = false; scene.add(station); const sR = LEN * 0.9;
  { const hub = new T.Mesh(new T.CylinderGeometry(sR * 0.16, sR * 0.16, sR * 0.5, 24), lam(0x8a8e92)); hub.rotation.x = Math.PI / 2; station.add(hub);
    for (let i = 0; i < 12; i++) { if (i === 9 || i === 10) continue; const seg = new T.Mesh(new T.TorusGeometry(sR, sR * 0.07, 10, 8, Math.PI * 2 / 12 * 0.94), lam(i % 3 ? 0x9aa0a6 : 0x6a7078)); seg.rotation.z = i / 12 * Math.PI * 2; station.add(seg); }
    for (let i = 0; i < 4; i++) { const sp = new T.Mesh(new T.BoxGeometry(sR * 0.04, sR, sR * 0.04), lam(0x7a7e82)); sp.rotation.z = i * Math.PI / 2 + 0.3; station.add(sp); }
    for (const s of [-1, 1]) { const pnl = new T.Mesh(new T.BoxGeometry(sR * 0.9, sR * 0.02, sR * 0.35), lam(0x1a2a5a, 0x0a1430)); pnl.position.set(0, 0, s * sR * 0.45); station.add(pnl); }
    for (let i = 0; i < 6; i++) { const lt = new T.Mesh(new T.SphereGeometry(sR * 0.025, 8, 6), glow(i % 2 ? 0xff4a4a : 0x5aff8a)); const a = i / 6 * Math.PI * 2; lt.position.set(Math.cos(a) * sR, Math.sin(a) * sR, sR * 0.08); station.add(lt); } }
  const welders = []; for (let i = 0; i < 4; i++) { const w = new T.Group(); const b = new T.Mesh(new T.SphereGeometry(sR * 0.03, 8, 6), lam(0xd0d4d8)); w.add(b); const sp = new T.PointLight(0x9fe8ff, 2, sR * 0.5); w.add(sp); station.add(w); welders.push({ w, sp, a: (9 + i * 0.4) / 12 * Math.PI * 2 }); }
  const sisters = []; for (let i = 0; i < 2; i++) { const m = root.V3D.npcShipModel({ cls: 'freighter', colors: [i ? '#4fc2b2' : '#c9a2ff', '#f0a63a'] }, D); m.scale.setScalar(LEN * 0.06); m.visible = false; scene.add(m); sisters.push(m); }
  const raiders = []; for (let i = 0; i < 3; i++) { const m = root.V3D.npcShipModel({ cls: 'gunship', colors: ['#3a2a2a', '#c0392b'] }, D); m.scale.setScalar(LEN * 0.05); m.visible = false; scene.add(m); raiders.push(m); }
  const FX = []; const boom = (p, n, col) => { if (calm) return; for (let i = 0; i < (n || 14); i++) { const m = new T.Mesh(new T.SphereGeometry(LEN * 0.012 * (0.6 + Math.random()), 8, 6), glow(col || (i % 2 ? 0xffd060 : 0xff6a2a), 0.9)); m.position.copy(p); scene.add(m); FX.push({ m, v: new T.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(LEN * 0.25), life: 0.9 + Math.random() * 0.5, age: 0 }); } };
  const bolt = (a, b, col) => { const m = new T.Mesh(new T.CylinderGeometry(LEN * 0.004, LEN * 0.004, a.distanceTo(b), 6), glow(col, 0.9)); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.rotateX(Math.PI / 2); scene.add(m); FX.push({ m, life: 0.18, age: 0, fade: 1 }); };
  E.size(cam); const onR = () => E.size(cam); root.addEventListener('resize', onR);
  // the interior set: the showcase ship's decks, with its people going about their day
  let dv = null; try { dv = root.DECKVIEW.create(dk, { noKeys: true, noLabels: true, lowCam: true, fps: 30, follow: () => st.follow, paused: () => false, overlay: () => null, onTap: () => {}, onSound: () => {} }); } catch (e) { console.warn('reel deck:', e); }
  const st = { follow: null, deck: 0 };
  const roomOf = (...types) => { for (const ty of types) { const r = S0.rooms.find(q => q.built && q.type === ty); if (r) return r; } return null; };
  const someoneIn = r => { if (!r) return null; const L = S0.order.map(id => S0.people[id]).filter(p => p && p.state === 'active' && !p.robot); const awake = p => { const f = X.lifeOf(p); return f && !(f.act && /sleep|bed|rest/i.test((f.act.id || '') + ' ' + (f.act.label || ''))); }, inR = L.filter(p => { const f = X.lifeOf ? X.lifeOf(p) : null; return f && f.room === r.uid && awake(p); }); return (inR[0] || L.find(p => { const f = X.lifeOf(p); return f && f.deck === r.deck && awake(p); }) || L[0] || {}).id || null; };
  const center = r => r ? [r.cells.reduce((a, c) => a + c[0], 0) / r.cells.length, r.cells.reduce((a, c) => a + c[1], 0) / r.cells.length] : [8, 8];
  // the shots
  const extShot = (d, capT, fn) => ({ d, ext: true, cap: capT, fn });
  const deckShot = (d, capT, types, o2) => ({ d, deck: true, cap: capT, types, o2: o2 || {} });
  const shots = [
    { d: 4.5, card: '<div class="rlseal">✦</div><h1>' + esc(tx('title')) + '</h1><p>' + esc(tx('subtitle')) + '</p><p class="rlsmall">' + esc(tx('small')) + '</p>' },
    extShot(7, tx('welcome'), k => { shipG.position.set(-LEN * 0.6 + k * LEN * 0.9, 0, 0); cam.position.set(LEN * 0.5, LEN * 0.18, LEN * 1.25); cam.lookAt(shipG.position.x * 0.6, 0, 0); }),
    extShot(6, tx('nation'), k => { shipG.position.set(0, 0, 0); const a = -0.5 + k * 0.9; cam.position.set(Math.cos(a) * LEN * 0.55, LEN * 0.08 + k * LEN * 0.05, Math.sin(a) * LEN * 0.55 + LEN * 0.12); cam.lookAt(sternX * 0.3, 0, 0); }),
    deckShot(7, tx('crew'), ['galley', 'lounge', 'habitat'], { ride: true }),
    deckShot(5.5, tx('food'), ['hydroponics', 'arboretum', 'aquaculture'], { dist0: 26, dist1: 15, turn: 0.1 }),
    deckShot(6, tx('animals'), ['husbandry'], { dist0: 30, dist1: 17, turn: -0.12 }),
    deckShot(5.5, tx('clone'), ['cloning_lab', 'mutation_lab', 'xeno_lab'], { dist0: 22, dist1: 14, turn: 0.1 }),
    deckShot(5.5, tx('robots'), ['robotics_bay', 'workshop', 'fabricator'], { dist0: 22, dist1: 14, turn: -0.1 }),
    deckShot(5.5, tx('offduty'), ['lounge', 'habitat'], { dist0: 22, dist1: 13, turn: 0.12 }),
    deckShot(6, tx('council'), ['council', 'swap_meet', 'lease_shop'], { dist0: 30, dist1: 18, turn: -0.08 }),
    extShot(7.5, tx('battle'), (k, dt) => { shipG.position.set(0, 0, 0); cam.position.set(LEN * 0.9, LEN * 0.35, LEN * 0.9); cam.lookAt(0, 0, 0);
      raiders.forEach((m, i) => { m.visible = true; const a = k * 1.6 + i * 2.1; m.position.set(Math.cos(a) * LEN * 0.75, LEN * 0.15 * Math.sin(a * 2), Math.sin(a) * LEN * 0.75); m.lookAt(0, 0, 0);
        if (!calm && Math.random() < dt * 3) { bolt(m.position.clone(), new T.Vector3((Math.random() - 0.5) * LEN * 0.5, 0, (Math.random() - 0.5) * LEN * 0.2), 0xff5a3a); boom(new T.Vector3((Math.random() - 0.5) * LEN * 0.4, sz.y * 0.4, (Math.random() - 0.5) * sz.z * 0.5), 6, 0x7fd3ff); }
        if (!calm && Math.random() < dt * 2.5) { bolt(new T.Vector3((Math.random() - 0.5) * LEN * 0.4, sz.y * 0.5, 0), m.position.clone(), 0xf0a63a); if (Math.random() < 0.4) boom(m.position.clone(), 18); } });
      if (k > 0.78) raiders.forEach((m, i) => { if (i < 2 && m.visible && Math.random() < 0.05) { boom(m.position.clone(), 30); m.visible = false; } }); }),
    extShot(7.5, tx('station'), k => { raiders.forEach(m => { m.visible = false; }); station.visible = true; station.position.set(0, 0, -LEN * 1.6); station.rotation.set(0.35, 0, k * 0.4);
      shipG.position.set(LEN * 0.9 - k * LEN * 0.35, -LEN * 0.08, -LEN * 0.6); sisters.forEach((m, i) => { m.visible = true; m.position.set(-LEN * 1.6 + k * LEN * (0.6 + i * 0.2), LEN * (0.25 - i * 0.4), -LEN * (1.0 + i * 0.3)); m.lookAt(station.position); });
      for (const W of welders) { const a = W.a + Math.sin(k * 6 + W.a) * 0.05; W.w.position.set(Math.cos(a) * sR, Math.sin(a) * sR, sR * 0.1); W.sp.intensity = calm ? 1 : Math.random() < 0.5 ? 3 : 0.3; }
      cam.position.set(LEN * 1.4, LEN * 0.4, LEN * 0.9); cam.lookAt(0, 0, -LEN * 1.1); }),
    extShot(6, tx('thanks'), k => { station.visible = false; sisters.forEach(m => { m.visible = false; }); shipG.position.set(k * LEN * 0.6, 0, -k * LEN * 0.4); shipG.rotation.y = 0.5; cam.position.set(-LEN * 1.0, LEN * 0.12, LEN * 0.6); cam.lookAt(shipG.position.x + LEN * 0.6, 0, -LEN * 0.6); }),
    { d: 4, card: '<div class="rlseal">✦</div><h1>' + esc(tx('end')) + '</h1><p class="rlsmall">' + esc(tx('endSmall')) + '</p>' }];
  const total = shots.reduce((a, s) => a + s.d, 0); let shotI = -1, shotT = 0, t = 0, raf = 0, last = performance.now(), simAcc = 0, done = false;
  o.music && o.music('opening');
  const setShot = i => { shotI = i; shotT = 0; const s = shots[i]; for (const F of FX.splice(0)) { scene.remove(F.m); F.m.geometry.dispose(); } black.style.opacity = '1'; setTimeout(() => { black.style.opacity = '0'; }, calm ? 0 : 160);
    ext.style.visibility = s.ext ? 'visible' : 'hidden'; dk.style.visibility = s.deck ? 'visible' : 'hidden'; card.innerHTML = s.card || ''; card.style.opacity = s.card ? '1' : '0'; cap.textContent = s.cap || ''; cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); if (s.cap) o.announce && o.announce(s.cap);
    if (s.deck && dv) { const r = roomOf(...s.types); st.deck = r ? r.deck || 0 : 0; try { dv.fpExit(); } catch (e) {} const c = center(r); dv.focusCells([c], s.o2.dist0 || 22); if (s.o2.ride) { const pid = someoneIn(r); st.follow = pid; try { dv.update(S0, D, X, null, st.deck); dv.fpEnter('ride', pid); } catch (e) {} } s.c = c; }
    if (!s.deck && dv) { try { dv.fpExit(); } catch (e) {} } };
  const frame = () => { if (done) return; raf = requestAnimationFrame(frame); const now = performance.now(), rdt = Math.min(0.3, (now - last) / 1000), dt = Math.min(0.05, rdt); last = now; t += rdt; shotT += rdt;   // the clock runs in real time even on a slow device
    if (shotI < 0 || shotT >= shots[shotI].d) { if (shotI + 1 >= shots.length) return finish(); setShot(shotI + 1); }
    const s = shots[shotI], k = Math.min(1, shotT / s.d);
    simAcc += dt; if (simAcc > 0.25) { simAcc = 0; try { X.advance(1); } catch (e) {} }
    if (s.ext) { s.fn(calm ? 0.5 : k, dt); for (const f of flames) f.scale.set(1, 1 + (calm ? 0 : Math.sin(t * 30) * 0.06), 1); pl.rotation.y += dt * 0.01;
      for (let i = FX.length - 1; i >= 0; i--) { const F = FX[i]; F.age += dt; const q = F.age / F.life; if (q >= 1) { scene.remove(F.m); F.m.geometry.dispose(); FX.splice(i, 1); continue; } if (F.v) { F.m.position.addScaledVector(F.v, dt); F.m.material.opacity = 0.9 * (1 - q); F.m.scale.setScalar(1 + q * 2); } else F.m.material.opacity = 0.9 * (1 - q); }
      E.r.render(scene, cam); }
    if (s.deck && dv) { if (!s.o2.ride && s.c) dv.focusCells([s.c], (s.o2.dist0 || 22) + ((s.o2.dist1 || 14) - (s.o2.dist0 || 22)) * (calm ? 1 : k)); if (s.o2.turn && !calm) dv.turn(s.o2.turn * dt); try { dv.update(S0, D, X, null, st.deck); } catch (e) {} }
    if (!calm) { const id = gx.createImageData(160, 90); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 26; } gx.putImageData(id, 0, 0); } };
  let finish; const out = new Promise(res => { finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); root.removeEventListener('keydown', onKey); root.removeEventListener('resize', onR); try { dv && dv.dispose && dv.dispose(); } catch (e) {} E.r.dispose(); try { E.r.forceContextLoss(); } catch (e) {} el.remove(); res(); }; });
  const skipWatch = setInterval(() => { if (skip) { clearInterval(skipWatch); finish(); } }, 100); out.then(() => clearInterval(skipWatch));
  frame(); return out; }
root.REEL = { wake, play };
})(typeof window !== 'undefined' ? window : globalThis);
