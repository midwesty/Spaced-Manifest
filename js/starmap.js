/* SPACED: Manifest — the star map in 3D (its own file since v0.325; before that part of js/view3d.js). Two modes: this system (worlds, stations, ships) and the
   galaxy (every star we've charted). Reads the state, changes nothing; everything on it is also in the lists beside the map. The look comes from js/spacelook.js. */
(function (root) {
'use strict';
const T = root.THREE, LK = root.LOOK, SP = root.SPACE, SL = root.SHIPLOOK; if (!T || !SP || !SL) { root.STARMAP = { view: () => null }; return; }
const glow = c => new T.MeshBasicMaterial({ color: c, toneMapped: false }), box = (w, h, d) => new T.BoxGeometry(w, h, d);
const add = (parent, geo, mat, pos, rot) => { const m = new T.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); parent.add(m); return m; };
const find = (M, id) => M.systems.find(x => x.id === id) || (M.outer || []).find(x => x.id === id), all = M => (M.outer || []).length ? M.systems.concat(M.outer) : M.systems;   // v0.377: the stars past the barrier are kept apart
const FACE = a => -a - Math.PI / 2;   // ships' noses point along +x: this faces them along an orbit
function systemView(container, SIM, opts) {
  const { renderer, covered } = root.V3D.kit, { r, cv, size } = renderer(container, 0.62, 420); cv.style.touchAction = 'none';
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1.6, 0.1, 1800); r.setClearColor(0x05070d);
  LK.stage(r, 1.1); r.shadowMap.enabled = false; LK.env(r, scene, [[3, 2.6, 2, 5, 3, 0xffe2b8], [-4.6, 0.5, 0, 3, 3, 0x3f7fc0], [0, -2.8, 0, 6, 6, 0x2a2238]]);
  const heaven = LK.sky(900, 2600), KEY = new T.DirectionalLight(0xffe6c4, 1.6), FILL = new T.HemisphereLight(0x9fb4e0, 0x3a2c30, 0.5), SUNL = new T.PointLight(0xfff0d8, 2.5, 0, 0); KEY.position.set(-30, 40, 30); scene.add(heaven, KEY, FILL, SUNL);
  const tags = []; const tag = (o, dy, a, b, c) => { const s = SP.tag(a, b, c); s.position.set(0, dy, 0); o.add(s); tags.push(s); return s; };
  let sys = null, key = '', star = null, worlds = {}, orbits = {}, ship = null, ring = null, yaw = 0.6, pitch = 0.75, dist = 60, focus = new T.Vector3(), alive = true, raf = 0, drag = null, t0 = performance.now();
  const calm = () => !!(opts.calm && opts.calm());
  const mode = () => (opts.mode ? opts.mode() : 'system');
  const orbitR = i => 9 + i * 7;
  const posOf = (i, t) => { const a = i * 2.1 + (calm() ? 0 : t * 0.02 / (1 + i * 0.6)); return new T.Vector3(Math.cos(a) * orbitR(i), 0, Math.sin(a) * orbitR(i)); };
  function makeShip(cols) {   // a stand-in shuttle for a ship whose real shape we don't have
    const g = new T.Group(), m = SL.craft({ id: 'shuttle', w: 6, h: 2.4 }, (cols || [])[0] || '#c8ccc4', (cols || [])[1] || '#d9a85a'); m.userData.gen = true; g.add(m); return g; }
  /* v0.150: a Gale on the map as itself: its real hull (the same model the battle shows), nose along +x, the engine glow kept; the slim marker stays if there's no model */
  const hullSig = X => X ? [X.shipName, (X.decks || []).length, (X.rooms || []).length, (X.parts || []).length, (X.windows || []).length, JSON.stringify(X.paint || {})].join('|') : '';
  function dressShip(o, X, D) { if (!o) return; const sig = X && !X.station ? hullSig(X) : ''; if (o.userData.sig === sig) return; o.userData.sig = sig;
    if (o.userData.gale) { o.remove(o.userData.gale); o.userData.gale = null; } let m = null; if (sig) { try { m = root.V3D.hullModel(X, D); } catch (e) { m = null; } }
    o.children.forEach(c => { if (c.userData.gen) c.visible = !m; }); if (!m) return;
    const hold = new T.Group(); hold.add(m); const bx = new T.Box3().setFromObject(hold), sz = bx.getSize(new T.Vector3()), ctr = bx.getCenter(new T.Vector3()); m.position.sub(ctr);
    hold.scale.setScalar(3 / Math.max(0.5, sz.x, sz.z)); o.add(hold); o.userData.gale = hold; o.userData.spark = m.userData.spark; }
  /* v0.110: the galaxy alive in 3D: ships on their routes (shape and colour by kind), places we've found, relays, our craft in flight */
  const KSHAPE = { trader: () => new T.OctahedronGeometry(0.9), poignant: () => new T.SphereGeometry(0.75, 10, 8), shuttle: () => new T.BoxGeometry(1.2, 1.2, 1.2), raider: () => new T.TetrahedronGeometry(1.0), tenant: () => new T.ConeGeometry(0.8, 1.4, 4), craft: () => new T.ConeGeometry(0.6, 1.6, 6) };
  const KCLS = { trader: 'freighter', poignant: 'shuttle', shuttle: 'shuttle', raider: 'gunship', tenant: 'shuttle', craft: 'shuttle' }; let models = 0;
  function tMarker(kind, color, sc, f) {   // a small ship in its kind's colour, with its kind's shape floating over it (shape and colour both say what it is)
    const g = new T.Group(), c = new T.Color(color || '#e0b04a'), D = opts.data ? opts.data() : null, cl = D && D.craft && D.craft.classes.find(q => q.id === (KCLS[kind] || 'freighter')), m = new T.Mesh((KSHAPE[kind] || KSHAPE.trader)(), LK.std(c.clone(), 0.4, 0.2, { emissive: c.clone().multiplyScalar(0.35) })); g.add(m);
    if (cl && LK.full() && models < 26) { models++; const s = kind !== 'craft' && root.SHIPS && !root.SHIPS.off ? root.V3D.npcShipModel(Object.assign({}, f, { kind, colors: [color] }), D) : SL.craft(cl, c.clone().lerp(new T.Color(0xc8ccc4), 0.55).getHex(), c.getHex()); s.scale.setScalar(sc || 1.5); g.add(s); m.scale.setScalar(0.34); m.position.y = 1.15; g.userData.model = s; }
    g.userData.mark = m; const hit = new T.Mesh(new T.SphereGeometry(1.5, 8, 6), new T.MeshBasicMaterial({ visible: false })); g.add(hit); return g; }
  function vMarker(kind, color) { const g = new T.Group(), k = new T.Color(color || '#9fd36a'), c = LK.std(k, 0.5, 0.2, { emissive: k.clone().multiplyScalar(0.4) });
    if (kind === 'village') { add(g, box(0.9, 0.7, 0.9), c, [0, 0.35, 0]); add(g, new T.ConeGeometry(0.8, 0.7, 4), c, [0, 1.05, 0], [0, Math.PI / 4, 0]); }
    else if (kind === 'outpost') add(g, new T.ConeGeometry(0.6, 1.4, 3), c, [0, 0.7, 0]); else add(g, new T.OctahedronGeometry(0.75), c, [0, 0.75, 0]); return g; }
  const tObjs = new Map(), sObjs = new Map(); let tList = [], tAt = -1;
  const clGroup = new T.Group(); scene.add(clGroup); let sweep = null, clKey = '', clStars = {}, shipC = null, selRing = null, hereRing = null, rangeRing = null, tripLine = null;
  { const gx = SP.galaxy(); clGroup.add(gx); clGroup.userData.gx = gx; }
  const signs = (S, D) => !!(root.RIFTMAP && D && D.rift && (((S.cfg || {}).switches || {}).riftSigns !== false)); let rim = null;   // v0.347
  function buildCluster(S, D) {
    const M = S.map, W = D.cluster.size[0], H = D.cluster.size[1], BR = opts.branch ? opts.branch() : '', G = SIM.galeOn ? SIM.galeOn(BR) : null, SHOW = x => (!SIM.inBranch || SIM.inBranch(x, BR)) && (!x.outer || SIM.chartLevel(x) > 0), k = BR + (G ? (G.a ? 'g' + G.a.x + G.b.x : 'h') : 'away') + all(M).map(x => SIM.chartLevel(x)).join('') + M.here + (M.trip ? M.trip.to + (M.trip.via ? 'v' : '') : '') + SIM.sensorRange() + '|' + (SIM.knownVillages ? SIM.knownVillages().length : 0) + '|' + Object.keys(SIM.relayPoints ? SIM.relayPoints() : {}).join() + (signs(S, D) ? 'e' : ''); if (k === clKey) return; clKey = k;
    for (const o of [...clGroup.children]) if (o.userData.cl) { clGroup.remove(o); if (o.userData.dispose) o.userData.dispose(); } clStars = {}; rim = null;
    const at = (x, y) => new T.Vector3((x - W / 2) * 1.6, 0, (y - H / 2) * 1.6);
    for (const sy of all(M)) { if (!SHOW(sy)) continue; const lv = SIM.chartLevel(sy), st = D.cluster.starTypes.find(t => t.id === sy.star), p = at(sy.x, sy.y), m = new T.Group(); m.position.copy(p); m.userData.cl = true; clGroup.add(m);
      if (lv) { const rr = sy.star === 'blue' ? 2.6 : sy.star === 'red' || sy.star === 'remnant' ? 1.6 : 2, b = SP.star(st, rr); m.add(b); m.userData.body = b;
        const stem = add(m, new T.CylinderGeometry(0.04, 0.04, 14, 5), new T.MeshBasicMaterial({ color: st.hex, transparent: true, opacity: 0.28, toneMapped: false }), [0, -8.5, 0]), ft = add(m, new T.RingGeometry(1.3, 1.55, 28), new T.MeshBasicMaterial({ color: st.hex, transparent: true, opacity: 0.35, side: T.DoubleSide, toneMapped: false }), [0, -15.5, 0], [-Math.PI / 2, 0, 0]); void stem; void ft;
        m.userData.lb = tag(m, 3, sy.name, sy.outer && lv === 2 && D.shallows.places[sy.place].look ? D.shallows.places[sy.place].name : null, { size: 0.155 }); }
      else m.add(SP.spr(0x9aa0a8, 4, 0.6));
      const hit = add(m, new T.SphereGeometry(3.2, 10, 8), new T.MeshBasicMaterial({ visible: false })); hit.userData.sys = sy.id; clStars[sy.id] = hit; }
    const mk = (r1, r2, c, op) => { const g = new T.Mesh(new T.RingGeometry(r1, r2, 64), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true, opacity: op, toneMapped: false })); g.rotation.x = -Math.PI / 2; g.userData.cl = true; clGroup.add(g); return g; };
    const hs = find(M, M.here); rangeRing = mk(SIM.sensorRange() * 1.6 - 0.25, SIM.sensorRange() * 1.6, 0x4fc2b2, 0.6); rangeRing.position.copy(at(hs.x, hs.y));
    { const fl = new T.Mesh(new T.CircleGeometry(SIM.sensorRange() * 1.6, 72), new T.MeshBasicMaterial({ color: 0x4fc2b2, transparent: true, opacity: 0.07, depthWrite: false, side: T.DoubleSide, toneMapped: false })); fl.rotation.x = -Math.PI / 2; fl.position.copy(at(hs.x, hs.y)); fl.userData.cl = true; clGroup.add(fl); sweep = mk(0.985, 1, 0x4fc2b2, 0.5); sweep.position.copy(fl.position); if (!G) { fl.visible = rangeRing.visible = false; sweep.scale.setScalar(0.01); } }
    if (signs(S, D)) { rim = root.RIFTMAP.barrier({ pts: M.systems.filter(SHOW).map(q => at(q.x, q.y)), seed: [...BR].reduce((a, c) => a + c.charCodeAt(0), 1), here: at(hs.x, hs.y), range: G ? SIM.sensorRange() * 1.6 : -400, cfg: D.rift.barrier }); rim.userData.cl = true; clGroup.add(rim); }
    hereRing = mk(3.8, 4.4, 0xf0a63a, 1); hereRing.position.copy(at(hs.x, hs.y)); selRing = mk(4.8, 5.2, 0xf1e6d0, 0.8);
    if (G && G.a) { const a = G.a, b = G.b; tripLine = new T.Line(new T.BufferGeometry().setFromPoints([at(a.x, a.y), at(b.x, b.y)]), new T.LineDashedMaterial({ color: 0xf0a63a, dashSize: 1.5, gapSize: 1 })); tripLine.computeLineDistances(); tripLine.userData.cl = true; clGroup.add(tripLine); }
    if (!shipC) { shipC = makeShip(); shipC.scale.setScalar(1.9); } dressShip(shipC, S, D); shipC.userData.cl = true; clGroup.add(shipC); clGroup.userData.at = at;
    const VK = D.villages && D.villages.kinds, RP = SIM.relayPoints ? SIM.relayPoints() : {};
    for (const sy of all(M)) { if (!SHOW(sy) || !SIM.chartLevel(sy)) continue; const c = at(sy.x, sy.y);
      if (VK && SIM.knownVillages) SIM.knownVillages(sy.id).slice(0, 4).forEach((vv, i) => { const mk2 = vMarker(vv.kind, (VK[vv.kind] || {}).color); mk2.position.copy(c).add(new T.Vector3(3.4 + i * 1.6, 0, -2.4)); mk2.userData.cl = true; clGroup.add(mk2); });
      if (RP[sy.id]) { const rl = new T.Mesh(new T.TorusGeometry(1.0, 0.18, 8, 24), LK.std(0xb58cff, 0.3, 0.6, { emissive: new T.Color(0x3a2060) })); rl.position.copy(c).add(new T.Vector3(-3.4, 1.2, -2.0)); rl.rotation.x = Math.PI / 2.6; rl.userData.cl = true; clGroup.add(rl); } }
  }
  function build(S, D) {
    buildCluster(S, D);
    sys = find(S.map, S.map.here); const W = sys ? (SIM.worldsIn ? SIM.worldsIn(sys) : sys.planets) : [], k = sys ? sys.id + W.map(p => p.scan + (p.rift ? 'r' + (p.awake ? 'w' : '') : '')).join('') : ''; if (k === key) return; key = k;
    for (const o of [...scene.children]) if (o.userData.sys) scene.remove(o); worlds = {}; orbits = {}; tags.length = 0; clKey = ''; buildCluster(S, D); for (const id in sstations) { scene.remove(sstations[id]); scene.remove(sorbits[id]); delete sstations[id]; delete sorbits[id]; }
    if (!sys) return; const st = D.cluster.starTypes.find(t => t.id === sys.star), sc = new T.Color(st ? st.hex : '#ffd27a');
    star = SP.star(st, 3.2); star.userData.sys = true; scene.add(star); { const du = SP.dust(900, 5, 49); du.userData.sys = true; scene.add(du); } void sc;
    SUNL.color.copy(new T.Color(0xfff4e4).lerp(sc, 0.25));
    W.forEach((p, i0) => { const i = p.rift ? i0 + 1 : i0;
      const ln = SP.orbit(orbitR(i), 0x7f97c0, 0.75); ln.userData.sys = true; scene.add(ln); orbits[p.id] = ln;
      const rad = { small: 0.9, medium: 1.3, large: 1.8 }[p.size] * (p.biome === 'gas_giant' ? 1.6 : 1), known = p.scan >= 1;
      const m = SP.world(p, { r: rad }); m.userData.sys = true; m.userData.pid = p.id; m.userData.i = i; scene.add(m);
      const hit = add(m, new T.SphereGeometry(Math.max(1.5, rad * 1.2), 12, 8), new T.MeshBasicMaterial({ visible: false })); hit.userData.pid = p.id; m.userData.hit = hit;
      m.userData.lb = tag(m, rad + 0.7, p.name, p.rift || p.look ? '' : known ? String(p.biome).replace(/_/g, ' ') : 'not scanned', { size: 0.17 });
      worlds[p.id] = m;
    });
    if (!ship) ship = makeShip(); dressShip(ship, opts.state ? opts.state() : null, D); ship.userData.sys = true; scene.add(ship);
    if (!ring) { ring = new T.Mesh(new T.RingGeometry(1, 1.07, 72), new T.MeshBasicMaterial({ color: 0xf0b44c, side: T.DoubleSide, transparent: true, opacity: 0.9, toneMapped: false })); ring.rotation.x = -Math.PI / 2; } ring.userData.sys = true; scene.add(ring);
  }
  const ptrs = new Map(); let pinch = null, tapAt = null;
  const ray = new T.Raycaster(), v2 = new T.Vector2();
  function pick(e) { const b = cv.getBoundingClientRect(); v2.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(v2, cam); { const pool = [...(mode() === 'cluster' ? tObjs : sObjs).values()].filter(o => o.visible), hs = ray.intersectObjects(pool, true); if (hs.length && opts.onTapShip && hs[0].object.userData.ship) { opts.onTapShip(hs[0].object.userData.ship); return; } } if (mode() === 'cluster') { const hits = ray.intersectObjects(Object.values(clStars), false); if (hits.length && opts.onTapSys) opts.onTapSys(hits[0].object.userData.sys); return; } const sh = ray.intersectObjects(Object.values(sstations).filter(o => o.visible), true); if (sh.length && opts.onTapStation) { let o = sh[0].object; while (o && !o.userData.stid) o = o.parent; if (o) return opts.onTapStation(o.userData.stid); } const hits = ray.intersectObjects(Object.values(worlds).map(w => w.userData.hit), false); if (hits.length && opts.onTap) opts.onTap(hits[0].object.userData.pid); }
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
    if (!alive) return; raf = requestAnimationFrame(frame); if (!cv.isConnected || document.hidden || covered(cv) || cv.dataset.lost) return;
    if (![dist, yaw, pitch, pan.x, pan.y, pan.z, focus.x, focus.y, focus.z].every(Number.isFinite)) { pan.set(0, 0, 0); focus.set(0, 0, 0); dist = 60; yaw = 0.6; pitch = 0.75; }
    try { frame1(); } catch (e) { if (!broke) { broke = e; console.error('star map:', e); if (opts.onBroke) opts.onBroke(e); } }
  }
  const sstations = {}, sorbits = {};   // v0.83: fleet stations circle the sun on their own ring
  function stationMini() { const g = new T.Group(), sp = new T.Group(), hub = new T.Group(); g.add(sp, hub); sp.userData.spin = true; SL.station(hub, sp, 6, 2, -2, 0xb9bcb4, 0xc98a2e, []);
    const core = LK.std(0xb9bcb4, 0.45, 0.6), tr = LK.std(0xc98a2e, 0.45, 0.4); add(hub, new T.CylinderGeometry(2, 2, 3.4, 20), core); add(hub, new T.CylinderGeometry(2.1, 2.1, 0.5, 20), tr); add(hub, new T.CylinderGeometry(1.2, 2, 1, 20), core, [0, 2.1, 0]);
    sp.scale.setScalar(0.17); hub.scale.setScalar(0.17); add(g, new T.SphereGeometry(2.3, 10, 8), new T.MeshBasicMaterial({ visible: false })); return g; }
  function stationsHere(t) {
    const list = (opts.stations ? opts.stations() : []).filter(x => sys && x.sys === sys.id), seen = {}, n = sys ? sys.planets.length : 0;
    list.forEach((x, i) => { seen[x.id] = true; let o = sstations[x.id];
      let h = 7; for (const c of String(x.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const slot = n ? h % n : 0, R = n ? (slot < n - 1 ? (orbitR(slot) + orbitR(slot + 1)) / 2 : orbitR(n - 1) + 4) : 12;
      if (!o) { o = stationMini(); o.userData.stid = x.id; o.userData.lb = tag(o, 1.6, '🛰 ' + x.name, null, { size: 0.155, color: '#f0c882' }); scene.add(o); sstations[x.id] = o;
        const pts = []; for (let a = 0; a <= 72; a++) pts.push(new T.Vector3(Math.cos(a / 72 * 6.283) * R, 0, Math.sin(a / 72 * 6.283) * R));
        const ln = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: 0xc98a2e, dashSize: 1.2, gapSize: 1 })); ln.computeLineDistances(); scene.add(ln); sorbits[x.id] = ln; }
      const a = (h % 628) / 100 + (calm() ? 0 : t * 0.012); o.position.set(Math.cos(a) * R, 0.4, Math.sin(a) * R); o.visible = true; sorbits[x.id].visible = true;
      if (!calm()) o.children.forEach(c => { if (c.userData.spin) c.rotation.y += 0.004; }); });
    for (const id in sstations) if (!seen[id]) { sstations[id].visible = false; sorbits[id].visible = false; }
  }
  const fships = {};   // v0.68: ships of the fleet in this system, as of their last check-in
  function friendShips(t, mine) {
    const list = (opts.friends ? opts.friends() : []).filter(k => sys && k.sys === sys.id), seen = {};
    list.forEach((k, i) => { seen[k.fid] = true; let o = fships[k.fid];
      if (!o) { o = makeShip(); o.userData.fr = true; o.userData.lb = tag(o, 1.2, 'The ' + k.ship, null, { size: 0.155, color: '#9fe6d8' }); scene.add(o); fships[k.fid] = o; }
      if (opts.shipOf && (!o.userData.asked || t - o.userData.asked > 5)) { o.userData.asked = t || 0.001; try { dressShip(o, opts.shipOf(k.fid), opts.data ? opts.data() : null); } catch (e) {} }
      const w = k.planet && worlds[k.planet], a = (calm() ? 0.8 : t * 0.6) + 2.2 + i * 1.3;
      if (w) o.position.copy(w.position).add(new T.Vector3(Math.cos(a) * (w.userData.rad + 2.6), 1.0, Math.sin(a) * (w.userData.rad + 2.6)));
      else o.position.set(Math.cos(a) * (orbitR(sys.planets.length) + 6), 1.2, Math.sin(a) * (orbitR(sys.planets.length) + 6));
      if (mine && o.position.distanceTo(mine) < 1.6) o.position.y += 1.8;
      o.rotation.set(0, FACE(a), 0); o.visible = true; if (o.userData.spark) SL.tick(o.userData.spark, t, calm()); });
    for (const id in fships) if (!seen[id]) fships[id].visible = false;
  }
  function refreshTraffic() { const n = performance.now(); if (n - tAt < 900) return; tAt = n; try { tList = opts.traffic ? opts.traffic() : []; } catch (e) { tList = []; } }
  function clusterTraffic(S, at, t) {   // ships between the stars (docked ones wait by their star), and our craft in flight
    refreshTraffic(); const D = opts.data ? opts.data() : null, KC = (D && D.traffic && D.traffic.kinds) || {}, seen = new Set(), M = S.map;
    tList.forEach((f, i) => { const a = find(M, f.from), b = find(M, f.to); if (!a || !b) return; if (opts.branch && SIM.inBranch && (!SIM.inBranch(a, opts.branch()) || !SIM.inBranch(b, opts.branch()))) return;
      seen.add(f.id); let o = tObjs.get(f.id); if (!o) { o = tMarker(f.craft ? 'craft' : f.kind, f.craft ? '#7fd3ff' : (KC[f.kind] || {}).color, 0.9, f); o.userData.cl = true; o.traverse(q => { q.userData.ship = f.id; }); clGroup.add(o); tObjs.set(f.id, o); }
      const k = f.docked ? 1 : Math.max(0, Math.min(1, f.k)), p = at(a.x, a.y).lerp(at(b.x, b.y), k); let h = 0; for (const c of String(f.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      if (f.docked) { const ang = (h % 628) / 100; p.add(new T.Vector3(Math.cos(ang) * 4.6, 0.6, Math.sin(ang) * 4.6)); } else p.y = 1.5;
      o.position.copy(p); o.visible = true; if (o.userData.model && !f.docked) { o.lookAt(at(b.x, b.y)); o.rotateY(-Math.PI / 2); } else if (!calm()) o.rotation.y = t * 0.15 + i; if (!calm()) o.userData.mark.rotation.y = t * 0.8 + i; o.scale.setScalar(f.docked ? 1.3 : 1.7); });
    for (const [id, o] of tObjs) if (!seen.has(id)) { if (o.userData.model) models--; clGroup.remove(o); tObjs.delete(id); }
  }
  function systemTraffic(S, t, mine) {   // ships in this system: at a village's world, arriving from the edge, leaving for it
    refreshTraffic(); const D = opts.data ? opts.data() : null, KC = (D && D.traffic && D.traffic.kinds) || {}, here = S.map.here, inS = (D && D.traffic && D.traffic.rules.inSystem) || 0.25, seen = new Set(), n = sys.planets.length;
    const vil = SIM.knownVillages ? SIM.knownVillages(here) : [], dockedUs = new Set((S.npcDock || []).map(x => x.id));
    tList.forEach((f, i) => { if (f.craft || (f.kind === 'raider' && f.docked)) return; const arr = f.to === here, dep = f.from === here; if (!arr && !dep) return; const kk = f.docked ? 1 : f.k; if (!f.docked && !(dep && kk < inS) && !(arr && kk > 1 - inS)) return;
      seen.add(f.id); let o = sObjs.get(f.id); if (!o) { o = tMarker(f.kind, (KC[f.kind] || {}).color, null, f); o.scale.setScalar(0.55); o.userData.sys = true; o.traverse(q => { q.userData.ship = f.id; }); scene.add(o); sObjs.set(f.id, o); }
      let h = 0; for (const c of String(f.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const ang = (h % 628) / 100;
      if (f.docked) { if (dockedUs.has(f.id) && mine) o.position.copy(mine).add(new T.Vector3(Math.cos(ang + t * 0.2) * 2.4, 1.2, Math.sin(ang + t * 0.2) * 2.4));
        else { const vv = vil[h % Math.max(1, vil.length)], pl = n ? sys.planets[h % n] : null, w = vv ? worlds[vv.planet] : pl ? worlds[pl.id] : null, a2 = ang + (calm() ? 0 : t * 0.3);
          if (w) o.position.copy(w.position).add(new T.Vector3(Math.cos(a2) * (w.userData.rad + 2.2), 0.9, Math.sin(a2) * (w.userData.rad + 2.2))); else o.position.set(Math.cos(a2) * 8, 1, Math.sin(a2) * 8); } }
      else { const edge = orbitR(n) + 34, d0 = dep ? 6 + (kk / inS) * edge : 6 + ((1 - kk) / inS) * edge; o.position.set(Math.cos(ang) * d0, 1.2, Math.sin(ang) * d0); }
      o.visible = true; if (o.userData.model) { const V0 = o.userData.was || (o.userData.was = o.position.clone()); if (V0.distanceTo(o.position) > 0.02) { o.lookAt(o.position.clone().multiplyScalar(2).sub(V0)); o.rotateY(-Math.PI / 2); V0.copy(o.position); } } if (!calm()) o.userData.mark.rotation.y = t + i; });
    for (const [id, o] of sObjs) if (!seen.has(id)) { if (o.userData.model) models--; scene.remove(o); sObjs.delete(id); }
  }
  function frame1() {
    const [w, h] = size(); if (w !== lastW) { lastW = w; cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (mode() === 'cluster' || !sys) { for (const id in fships) fships[id].visible = false; for (const id in sstations) { sstations[id].visible = false; sorbits[id].visible = false; } }
    const S = opts.state(), t = (performance.now() - t0) / 1000; if (!S.map) { r.render(scene, cam); return; }
    const md = mode(), inCl = md === 'cluster'; clGroup.visible = inCl; SUNL.visible = !inCl; KEY.intensity = inCl ? 1.6 : 0.3; FILL.intensity = inCl ? 0.6 : 0.3; for (const o of scene.children) if (o.userData.sys) o.visible = !inCl; if (ship) ship.visible = !inCl && !!sys;
    if (inCl && rim) rim.userData.tick(t, calm());
    if (inCl && clGroup.userData.at) { const M = S.map, at = clGroup.userData.at, hs = find(M, M.here), sel = find(M, (opts.selected ? opts.selected() : M.here)) || hs, BR = opts.branch ? opts.branch() : '', G = SIM.galeOn ? SIM.galeOn(BR) : null;
      if (!calm()) { clGroup.userData.gx.rotation.y = t * 0.002; const k = (t * 0.22) % 1; if (sweep) sweep.visible = !!G; if (sweep && G) { sweep.scale.setScalar(Math.max(0.01, SIM.sensorRange() * 1.6 * k)); sweep.material.opacity = 0.5 * (1 - k); } } else if (sweep) sweep.visible = false;
      let sp; shipC.visible = !!G; if (!G) { sp = at(0, 0); hereRing.visible = false; } else if (G.a) { const a = G.a, b = G.b, k = G.k; sp = at(a.x, a.y).lerp(at(b.x, b.y), k); shipC.lookAt(at(b.x, b.y)); shipC.rotateY(-Math.PI / 2); hereRing.visible = false; }
      else { const c = at(hs.x, hs.y), a = calm() ? 0.5 : t * 0.3; sp = c.clone().add(new T.Vector3(Math.cos(a) * 5.2, 1, Math.sin(a) * 5.2)); shipC.rotation.set(0, FACE(a), 0); hereRing.visible = true; }
      shipC.position.copy(sp); if (shipC.userData.spark) SL.tick(shipC.userData.spark, t, calm());
      selRing.position.copy(at(sel.x, sel.y)); selRing.visible = (sel !== hs || !G) && (!SIM.inBranch || SIM.inBranch(sel, BR));
      clusterTraffic(S, at, t);
      focus.lerp(G && hs.outer ? pan.clone().addScaledVector(at(hs.x, hs.y), 0.6) : pan.clone(), calm() ? 1 : 0.2); const R = dist * 2.6, P = Math.max(pitch, 0.9);
      cam.position.set(focus.x + Math.sin(yaw) * Math.cos(P) * R, focus.y + Math.sin(P) * R, focus.z + Math.cos(yaw) * Math.cos(P) * R); cam.lookAt(focus); paint(); return; }
    if (!sys) { r.render(scene, cam); return; }
    for (const id in worlds) { const m = worlds[id]; m.position.copy(posOf(m.userData.i, t)); if (!calm()) { if (m.userData.tick) m.userData.tick(t); else SP.turn(m, t); } const ob = orbits[id], q = m.position; if (ob) ob.rotation.y = -Math.atan2(q.z, q.x); }
    if (star && !calm()) star.userData.body.rotation.y = t * 0.03;
    const M = S.map, at = M.at && worlds[M.at];
    let sp;
    if (M.hop && worlds[M.hop.from] && worlds[M.hop.to]) { const k = Math.min(1, Math.max(0, (S.t - M.hop.start) / Math.max(1, M.hop.end - M.hop.start))); const a = worlds[M.hop.from].position, b = worlds[M.hop.to].position; sp = a.clone().lerp(b, k); sp.y = Math.sin(k * Math.PI) * 3; ship.lookAt(b); ship.rotateY(-Math.PI / 2); }
    else if (at) { const a = calm() ? 0.8 : t * 0.35; sp = at.position.clone().add(new T.Vector3(Math.cos(a) * (at.userData.rad + 1.9), 0.6, Math.sin(a) * (at.userData.rad + 1.9))); ship.rotation.set(0, FACE(a), 0); }
    else sp = new T.Vector3(orbitR(sys.planets.length) + 4, 0, 0);
    ship.position.copy(sp); if (ship.userData.spark) SL.tick(ship.userData.spark, t, calm());
    friendShips(t, sp); stationsHere(t); systemTraffic(S, t, sp);
    if (at && !M.hop) { ring.visible = true; ring.position.set(at.position.x, -at.userData.rad - 0.4, at.position.z); ring.scale.setScalar(at.userData.rad + 0.8); } else ring.visible = false;
    const fol = md === 'follow', goal = fol && (at || M.hop) ? ship.position.clone().add(pan) : pan.clone(); focus.lerp(goal, calm() ? 1 : fol ? 0.06 : 0.2);
    const R = fol ? Math.min(dist, 30) : dist;
    cam.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * R, focus.y + Math.sin(pitch) * R, focus.z + Math.cos(yaw) * Math.cos(pitch) * R); cam.lookAt(focus); paint();
  }
  function paint() { heaven.position.copy(cam.position); cam.updateMatrixWorld(); for (const s of tags) if (s.parent) SP.fit(s, cam); r.render(scene, cam); }
  frame();
  let lastMode = null;
  return { shipsShown() { return { cluster: [...tObjs.values()].filter(o => o.visible).length, system: [...sObjs.values()].filter(o => o.visible).length, places: clGroup.children.filter(o => o.userData.cl && o.type === 'Group' && o !== shipC).length, gale: !!((ship && ship.userData.gale) || (shipC && shipC.userData.gale)) }; }, home() { pan.set(0, 0, 0); dist = 60; yaw = 0.6; pitch = 0.75; }, zoom(f) { dist = Math.max(10, Math.min(140, dist * f)); }, update(S, D) { build(S, D); try { dressShip(ship, S, D); dressShip(shipC, S, D); } catch (e) {} size(); if (mode() !== lastMode) { lastMode = mode(); pan.set(0, 0, 0); } }, attach(el) { el.appendChild(cv); size(); }, get lost() { return cv.dataset.lost === '1' || !!broke; }, dispose() { alive = false; cancelAnimationFrame(raf); r.dispose(); try { r.forceContextLoss(); } catch (_) {} cv.remove(); }, get canvas() { return cv; } };
}

root.STARMAP = { view: (c, SIM, o) => root.V3D && root.V3D.ok ? systemView(c, SIM, o) : null };
})(typeof window !== 'undefined' ? window : globalThis);
