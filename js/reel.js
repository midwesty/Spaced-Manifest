/* SPACED: Manifest — the new-game opening in 3D (v0.266).
   wake(container): your pod in a dark cryo bay; frost clears, the lid lifts, a CAM drone floats in. cue() moves it on.
   play(o): the Fleet's orientation reel, shown on the drone's projector as old government film: a fully built
   showcase ship (data/showcase.json) inside and out, crew and robots at work, farms, odd animals, the Game Room,
   cloning, the Council, a battle and a fleet station going up. Text on screen, no voice. Always skippable. */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (root.document && document.body.classList.contains('calm'));
const LK = root.LOOK, lam = (c, e) => LK.std(c, 0.55, 0.3, { emissive: e || 0 }), glow = (c, o) => new T.MeshBasicMaterial({ toneMapped: false, color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null });
function drone() { const g = new T.Group(), body = new T.Mesh(new T.SphereGeometry(0.42, 24, 16), lam(0x2e2a26)); g.add(body);
  const lens = new T.Mesh(new T.CircleGeometry(0.24, 24), glow(0x4fc2b2)); lens.position.z = 0.41; g.add(lens); const iris = new T.Mesh(new T.CircleGeometry(0.1, 20), glow(0xe6f4f2)); iris.position.z = 0.42; g.add(iris);
  const ring = new T.Mesh(new T.TorusGeometry(0.3, 0.03, 8, 32), glow(0xf0a63a)); ring.position.z = 0.4; g.add(ring);
  for (const s of [-1, 1]) { const fin = new T.Mesh(new T.BoxGeometry(0.5, 0.05, 0.22), lam(0x4a4540)); fin.position.set(s * 0.52, 0, -0.05); fin.rotation.z = s * 0.25; g.add(fin); const lt = new T.Mesh(new T.SphereGeometry(0.04, 8, 6), glow(s < 0 ? 0xff4a4a : 0x5aff8a)); lt.position.set(s * 0.76, -0.04, -0.05); g.add(lt); }
  for (const a of [0.9, 2.2, 4.1, 5.4]) { const p = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 0.03), lam(0x5a544c)); p.position.set(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.24); p.lookAt(p.position.x * 9, p.position.y * 9, 2.2); g.add(p); } const mast = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.3, 6), lam(0xb8bec4)); mast.position.set(0.12, 0.52, -0.1); g.add(mast); const mt = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), glow(0xf0a63a)); mt.position.set(0.12, 0.68, -0.1); g.add(mt); const hz = LK.halo(0x4fc2b2, 1.3, 0.5); hz.position.z = 0.5; g.add(hz);
  const beam = new T.Mesh(new T.ConeGeometry(1.6, 4, 24, 1, true), new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); beam.rotation.x = -Math.PI / 2; beam.position.z = 2.4; g.add(beam);
  g.userData = { lens, ring, beam, iris }; return g; }
function renderer(host) { const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; host.appendChild(cv);
  const r = new T.WebGLRenderer({ canvas: cv, antialias: true }); r.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); const size = cam => { const w = host.clientWidth || 800, h = host.clientHeight || 450; r.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }; return { r, cv, size }; }
// ---- the wake-up: your pod, the bay, the drone ----
function wake(container) {
  if (!T || !root.V3D || !root.V3D.ok) return null;
  const host = document.createElement('div'); host.className = 'rlwake'; host.style.cssText = 'position:relative;width:100%;height:100%;min-height:240px;overflow:hidden'; container.appendChild(host);
  const { r, cv, size } = renderer(host), scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1.6, 0.05, 200); scene.background = new T.Color(0x050808); scene.fog = new T.Fog(0x050808, 6, 30);
  LK.stage(r, 1.25); LK.env(r, scene, [[0, 2.9, 0, 6, 1, 0x4fc2b2], [-4.9, 0, 0, 3, 2, 0x2a4a5a], [4.9, 0, 0, 3, 2, 0x5a2a20]]); scene.add(new T.HemisphereLight(0x8fc8c4, 0x1a1410, 0.4)); LK.key(scene, { color: 0x9fe0da, power: 0.55, from: [3, 8, 4], size: 9 }); const warm = new T.PointLight(0xffb06a, 0, 12); warm.position.set(0, 2.2, 1); scene.add(warm); const red = new T.PointLight(0xff3a2a, 0.6, 14); red.position.set(0, 3.6, -4); scene.add(red);
  const ft = LK.tex('plate').clone(); ft.needsUpdate = true; ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(13, 13); const floor = new T.Mesh(new T.PlaneGeometry(40, 40), LK.std(0x4a5a58, 0.32, 0.5, { map: ft })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // v0.327: rows of pods with someone frozen in each, a panelled bay, pipes overhead
  const pods = [], CY = (r1, r2, h, y, m, g, a0, a1, open) => { const q = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 22, 1, !!open, a0 || 0, a1 || Math.PI * 2), m); q.position.y = y; g.add(q); return q; }, steel = lam(0x3a4848), dark = lam(0x1c2424), trim = LK.std(0x8a969a, 0.3, 0.85), ice = LK.std(0x9fe8e0, 0.12, 0.1, { transparent: true, opacity: 0.3, emissive: 0x0e3a36, depthWrite: false }), back = LK.std(0x2a3a3a, 0.6, 0.3, { side: T.DoubleSide });
  const SK = ['#c98d63', '#8a5a3a', '#e8b890', '#5a3a28', '#b87a50'], HR = ['short', 'long', 'bun', 'bald', 'curly', 'mohawk'], HC = ['#1c1a17', '#6a4424', '#a87a3a', '#8a8a8a', '#7a2a1a'];
  for (let row = 0; row < 2; row++) for (let i = -5; i <= 5; i++) { if (row === 0 && i === 0) continue; const g = new T.Group(), n = (i + 5) * 2 + row; g.position.set(i * 1.5, 0, row ? 3.2 : -3.2); g.rotation.y = row ? Math.PI : 0;
      CY(0.62, 0.7, 0.28, 0.14, steel, g); CY(0.6, 0.6, 0.05, 0.3, trim, g); CY(0.62, 0.58, 0.3, 2.22, steel, g); CY(0.6, 0.6, 0.04, 2.06, trim, g); CY(0.36, 0.5, 0.14, 2.44, dark, g); CY(0.58, 0.58, 1.76, 1.18, back, g, Math.PI * 0.45, Math.PI * 1.1, true); const glass = CY(0.55, 0.55, 1.74, 1.18, ice, g, -Math.PI * 0.55, Math.PI * 1.1, true); glass.userData.noshade = true;
      for (const s of [-1, 1]) { const rl = new T.Mesh(new T.BoxGeometry(0.07, 1.78, 0.09), trim); rl.position.set(s * 0.57, 1.18, 0.02); g.add(rl); } const plq = new T.Mesh(new T.BoxGeometry(0.36, 0.14, 0.04), dark); plq.position.set(0, 0.18, 0.67); g.add(plq); for (let b = 0; b < 3; b++) { const q = new T.Mesh(new T.BoxGeometry(0.06, 0.04, 0.02), glow([0x4fc2b2, 0xf0a63a, 0x5aff8a][(b + n) % 3])); q.position.set(-0.1 + b * 0.1, 0.18, 0.695); g.add(q); }
      const cb = LK.halo(0x4fc2b2, 1.5, 0.16); cb.position.set(0, 1.3, 0.2); g.add(cb); if (Math.abs(i) < 5) try { const p = root.V3D.person({ skin: SK[n % 5], hair: HC[(n * 3) % 5], hairStyle: HR[(n * 5) % 6], suit: '#8fa8a4', style: 'jumpsuit', build: ['slim', 'average', 'broad', 'heavy'][n % 4] }, {}, null, { q: 0 }); p.scale.setScalar(1.18); p.position.set(0, 0.32, -0.06); root.V3D.pose(p, 'stand', 0, { mood: 'asleep' }, { anim: 'still' }); g.add(p); } catch (e) {}
      const lt = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), glow(i % 3 === 0 ? 0xff4a4a : 0x5aff8a)); lt.position.set(0, 2.25, 0.6); g.add(lt); scene.add(g); pods.push({ g, lt, ph: Math.random() * 6 }); }
  for (const s of [-1, 1]) { const w = lam(0x222c2c), w2 = lam(0x32403e); for (let i = -7; i <= 7; i++) { const a = new T.Mesh(new T.BoxGeometry(1.42, 3.7, 0.2), i % 2 ? w : w2); a.position.set(i * 1.5, 1.85, s * 4.4); scene.add(a); const p = new T.Mesh(new T.BoxGeometry(1.1, 0.7, 0.1), w); p.position.set(i * 1.5, 3.0, s * 4.28); scene.add(p); } for (let k = 0; k < 3; k++) { const pp = new T.Mesh(new T.CylinderGeometry(0.07 + k * 0.02, 0.07 + k * 0.02, 24, 10), k === 1 ? LK.std(0x9a6a42, 0.4, 0.8) : trim); pp.rotation.z = Math.PI / 2; pp.position.set(0, 3.5 + k * 0.05, s * (2.2 + k * 0.32)); scene.add(pp); } }
  LK.cast(scene);
  for (let i = -6; i <= 6; i++) { const strip = new T.Mesh(new T.BoxGeometry(1.2, 0.05, 0.08), glow(0x4fc2b2, 0.5)); strip.position.set(i * 1.5, 3.4, 0); scene.add(strip); }
  const lid = new T.Group(); const lidG = new T.Mesh(new T.PlaneGeometry(1.6, 2.4), new T.MeshLambertMaterial({ color: 0x8fd8d0, emissive: 0x204a46, transparent: true, opacity: 0.55, side: T.DoubleSide })); lid.add(lidG); lid.position.set(0, 1.25, -0.7); scene.add(lid);
  const frost = []; for (let i = 0; i < 110; i++) { const f = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: LK.tex('spot'), color: 0xe6f4f2, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })); f.scale.set(0.12 + Math.random() * 0.34, 0.1 + Math.random() * 0.26, 1); f.rotation.z = Math.random() * 3; f.position.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.2, 0.01); lid.add(f); frost.push(f); }
  const dr = drone(); dr.position.set(2.5, 3.2, -5); dr.visible = false; scene.add(dr); const fog = [];
  for (let i = 0; i < 22; i++) { const m = LK.halo(0x9fc8c4, 1.6 + Math.random() * 1.6, 0.1); m.position.set((Math.random() - 0.5) * 6, Math.random() * 0.35, -2.5 - Math.random() * 4); scene.add(m); fog.push({ m, v: 0.1 + Math.random() * 0.25 }); }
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
  const E = renderer(ext), scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1.6, 0.1, 4000); scene.background = new T.Color(0x05070c); const SL = root.SHIPLOOK; SL.light(scene, E.r, 60, { from: [-60, 40, 50] }); scene.add(LK.sky(1700, 2600));
  const pl = LK.giant(80, new T.Vector3(-6000, 4000, 5000)); pl.position.set(-120, -30, -260); scene.add(pl);
  let ship = root.V3D.hullModel(S0, D) || new T.Mesh(new T.BoxGeometry(30, 4, 10), lam(0x6a6e72)); const shipG = new T.Group(); shipG.add(ship); scene.add(shipG);
  const bb = new T.Box3().setFromObject(ship), sz = bb.getSize(new T.Vector3()), ctr = bb.getCenter(new T.Vector3()); ship.position.sub(ctr); const LEN = Math.max(sz.x, sz.z), sternX = -sz.x / 2;
  const flames = [], SPK = ship.userData.spark || [];
  // the station (going up) and the sister ships
  const station = new T.Group(); station.visible = false; scene.add(station); const sR = LEN * 0.9; SL.reach(scene.children.find(q => q.isDirectionalLight && q.castShadow) || new T.DirectionalLight(), LEN * 0.75); const fwd = m => { const g = new T.Group(); m.rotation.y = -Math.PI / 2; g.add(m); return g; };
  { const g = new T.Group(), sp = new T.Group(); g.add(sp); SL.station(g, sp, 20, 6, -6, 0xaab2ba, 0xd9a85a, []); const hub = new T.Mesh(new T.CylinderGeometry(4, 4, 11, 28), LK.std(0x9aa2aa, 0.4, 0.6)); g.add(hub); for (const y of [-3, 0, 3]) { const b = new T.Mesh(new T.CylinderGeometry(4.2, 4.2, 0.6, 28), LK.std(0xd9a85a, 0.4, 0.5)); b.position.y = y; g.add(b); } g.rotation.x = Math.PI / 2; g.scale.setScalar(sR / 25); station.add(g); }
  const welders = []; for (let i = 0; i < 4; i++) { const w = new T.Group(); const b = new T.Mesh(new T.SphereGeometry(sR * 0.03, 8, 6), lam(0xd0d4d8)); w.add(b); const sp = new T.PointLight(0x9fe8ff, 2, sR * 0.5); w.add(sp); station.add(w); welders.push({ w, sp, a: (9 + i * 0.4) / 12 * Math.PI * 2 }); }
  const sisters = []; for (let i = 0; i < 2; i++) { const m = root.V3D.npcShipModel({ cls: 'freighter', colors: [i ? '#4fc2b2' : '#c9a2ff', '#f0a63a'] }, D), g = fwd(m); g.scale.setScalar(LEN * 0.06); g.visible = false; scene.add(g); sisters.push(g); }
  const raiders = []; for (let i = 0; i < 3; i++) { const m = root.V3D.npcShipModel({ cls: 'gunship', kind: 'raider', colors: ['#3a2a2a', '#c0392b'] }, D), g = fwd(m); g.scale.setScalar(LEN * 0.05); g.visible = false; scene.add(g); raiders.push(g); }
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
    if (s.ext) { s.fn(calm ? 0.5 : k, dt); root.SHIPLOOK.tick(SPK, t, calm); for (const f of flames) f.scale.set(1, 1 + (calm ? 0 : Math.sin(t * 30) * 0.06), 1); pl.rotation.y += dt * 0.01;
      for (let i = FX.length - 1; i >= 0; i--) { const F = FX[i]; F.age += dt; const q = F.age / F.life; if (q >= 1) { scene.remove(F.m); F.m.geometry.dispose(); FX.splice(i, 1); continue; } if (F.v) { F.m.position.addScaledVector(F.v, dt); F.m.material.opacity = 0.9 * (1 - q); F.m.scale.setScalar(1 + q * 2); } else F.m.material.opacity = 0.9 * (1 - q); }
      E.r.render(scene, cam); }
    if (s.deck && dv) { if (!s.o2.ride && s.c) dv.focusCells([s.c], (s.o2.dist0 || 22) + ((s.o2.dist1 || 14) - (s.o2.dist0 || 22)) * (calm ? 1 : k)); if (s.o2.turn && !calm) dv.turn(s.o2.turn * dt); try { dv.update(S0, D, X, null, st.deck); } catch (e) {} }
    if (!calm) { const id = gx.createImageData(160, 90); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 26; } gx.putImageData(id, 0, 0); } };
  let finish; const out = new Promise(res => { finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); root.removeEventListener('keydown', onKey); root.removeEventListener('resize', onR); try { dv && dv.dispose && dv.dispose(); } catch (e) {} E.r.dispose(); try { E.r.forceContextLoss(); } catch (e) {} el.remove(); res(); }; });
  const skipWatch = setInterval(() => { if (skip) { clearInterval(skipWatch); finish(); } }, 100); out.then(() => clearInterval(skipWatch));
  frame(); return out; }
root.REEL = { wake, play };
})(typeof window !== 'undefined' ? window : globalThis);
