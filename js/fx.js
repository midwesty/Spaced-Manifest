/* SPACED: Manifest — event effects (v0.51).
   One shared effects layer for every 3D view: meteors with glowing trails, impact flashes, sparks, debris and smoke,
   breaches venting air, shield ripples, laser fire, raider ships, explosions, ion clouds with lightning, flare light, drifting wrecks.
   Reads an event description handed over by the UI; never changes the simulation. With reduced motion the UI shows a caption instead. */
(function (root) {
'use strict';
const T = root.THREE; if (!T) { root.FX = null; return; }
const TEX = {};
function canvasTex(key, draw, n) { if (TEX[key]) return TEX[key]; const c = document.createElement('canvas'); c.width = c.height = n || 64; draw(c.getContext('2d'), c.width); const t = new T.CanvasTexture(c); TEX[key] = t; return t; }
const glowTex = () => canvasTex('glow', (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
const smokeTex = () => canvasTex('smoke', (g, n) => { for (let i = 0; i < 14; i++) { const x = n * (0.3 + Math.random() * 0.4), y = n * (0.3 + Math.random() * 0.4), rr = n * (0.12 + Math.random() * 0.2), r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); } }, 96);
const hexTex = () => canvasTex('hex', (g, n) => { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; const s = n / 8; for (let row = -1; row < 10; row++) for (let col = -1; col < 10; col++) { const cx = col * s * 1.5, cy = row * s * 1.732 + (col % 2 ? s * 0.866 : 0); g.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * s * 0.95, cy + Math.sin(a) * s * 0.95); } g.stroke(); } const m = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, n, n); }, 128);
const ADD = c => new T.SpriteMaterial({ map: glowTex(), color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
const rnd = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z) => new T.Vector3(x, y, z);
const FACE = { e: V(1, 0, 0), w: V(-1, 0, 0), n: V(0, 0, -1), s: V(0, 0, 1), top: V(0, 1, 0), bottom: V(0, -1, 0) };

function layer(scene, opts) {
  opts = opts || {}; const k = opts.scale || 1;   // 1 = the exterior's units; the deck view's cells are twice as big
  const grp = new T.Group(); scene.add(grp);
  let fx = [], timers = [], shake = 0, tint = null, bubble = null;
  const add = o => { fx.push(o); return o; };
  const at = (delay, fn) => timers.push({ t: delay, fn });
  function sprite(mat, pos, s) { const sp = new T.Sprite(mat); sp.position.copy(pos); sp.scale.set(s, s, s); grp.add(sp); return sp; }
  function kill(o) { if (o.obj) { grp.remove(o.obj); o.obj.traverse && o.obj.traverse(x => { if (x.geometry) x.geometry.dispose(); }); } }
  // ---- primitives ----
  function flash(pos, size, color, life) { const sp = sprite(ADD(color || 0xffe2a0), pos, 0.1); let t = 0; life = life || 0.45; add({ obj: sp, step(dt) { t += dt; const f = t / life; sp.scale.setScalar(size * k * Math.min(1, f * 4)); sp.material.opacity = Math.max(0, 1 - f); return f < 1; } }); }
  function sparks(pos, normal, n, color, speed) { for (let i = 0; i < n; i++) { const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().add(normal.clone().multiplyScalar(1.3)).normalize().multiplyScalar(rnd(2, 6) * (speed || 1) * k);
      const sp = sprite(ADD(color || (Math.random() < 0.5 ? 0xffb347 : 0xfff0c0)), pos, 0.18 * k); let t = 0, life = rnd(0.4, 1); add({ obj: sp, step(dt) { t += dt; sp.position.addScaledVector(d, dt); d.multiplyScalar(0.94); sp.material.opacity = Math.max(0, 1 - t / life); return t < life; } }); } }
  function smoke(pos, normal, n, dark) { for (let i = 0; i < n; i++) { const m = new T.SpriteMaterial({ map: smokeTex(), color: dark ? 0x2a2622 : 0x9a948a, transparent: true, opacity: 0, depthWrite: false });
      const sp = sprite(m, pos.clone().add(V(rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3)).multiplyScalar(k)), 0.4 * k), d = normal.clone().multiplyScalar(rnd(0.3, 0.9) * k).add(V(rnd(-.2, .2), rnd(0, .3), rnd(-.2, .2)).multiplyScalar(k)); let t = 0, life = rnd(2, 3.5), delay = i * 0.08;
      add({ obj: sp, step(dt) { t += dt; if (t < delay) return true; const f = (t - delay) / life; sp.position.addScaledVector(d, dt); sp.scale.setScalar((0.5 + f * 2.2) * k); sp.material.opacity = 0.55 * Math.sin(Math.min(1, f) * Math.PI); sp.material.rotation += dt * 0.3; return f < 1; } }); } }
  function debris(pos, normal, n) { for (let i = 0; i < n; i++) { const m = new T.Mesh(new T.BoxGeometry(rnd(.06, .18) * k, rnd(.04, .1) * k, rnd(.06, .2) * k), new T.MeshLambertMaterial({ color: Math.random() < .5 ? 0x6a6e68 : 0x3e403c, transparent: true }));
      m.position.copy(pos); grp.add(m); const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).add(normal.clone().multiplyScalar(1.5)).normalize().multiplyScalar(rnd(1, 3.5) * k), sp = V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); let t = 0, life = rnd(2.5, 4);
      add({ obj: m, step(dt) { t += dt; m.position.addScaledVector(d, dt); m.rotation.x += sp.x * dt; m.rotation.y += sp.y * dt; m.material.opacity = Math.max(0, 1 - t / life); return t < life; } }); } }
  function impact(pos, normal, big) { flash(pos, big ? 3.2 : 1.8, 0xffd27a, big ? 0.6 : 0.4); flash(pos, big ? 1.6 : 0.9, 0xffffff, 0.2); sparks(pos, normal, big ? 34 : 18); debris(pos, normal, big ? 10 : 5); smoke(pos, normal, big ? 8 : 4, true); shake = Math.max(shake, big ? 0.5 : 0.25); }
  function vent(pos, normal, dur) { let t = 0; add({ step(dt) { t += dt; if (Math.random() < 0.8) { const d = normal.clone().multiplyScalar(rnd(3, 6) * k).add(V(rnd(-.6, .6), rnd(-.6, .6), rnd(-.6, .6)).multiplyScalar(k)), sp = sprite(ADD(Math.random() < .7 ? 0xcfe8ff : 0xffffff), pos, 0.22 * k); let u = 0, life = rnd(0.5, 1.1);
        add({ obj: sp, step(dt2) { u += dt2; sp.position.addScaledVector(d, dt2); sp.scale.setScalar((0.22 + u * 0.8) * k); sp.material.opacity = Math.max(0, 0.7 * (1 - u / life)); return u < life; } }); } return t < dur; } }); }
  function beam(a, b, color, life) { const len = a.distanceTo(b), g = new T.CylinderGeometry(0.04 * k, 0.04 * k, len, 6, 1, true), m = new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), mesh = new T.Mesh(g, m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); grp.add(mesh); const halo = sprite(ADD(color), a, 0.6 * k); let t = 0; life = life || 0.22;
    add({ obj: mesh, step(dt) { t += dt; m.opacity = Math.max(0, 1 - t / life); mesh.scale.x = mesh.scale.z = 1 + t * 4; halo.material.opacity = m.opacity; if (t >= life) grp.remove(halo); return t < life; } }); }
  function rippleAt(pos, normal, color) { if (!bubble) return; const m = new T.MeshBasicMaterial({ map: hexTex(), color: color || 0x6fd8ff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), pl = new T.Mesh(new T.PlaneGeometry(1, 1), m);
    pl.position.copy(pos); pl.lookAt(pos.clone().add(normal)); grp.add(pl); let t = 0; add({ obj: pl, step(dt) { t += dt; const f = t / 0.9; pl.scale.setScalar((1 + f * 4) * k); m.opacity = Math.max(0, 1 - f); return f < 1; } });
    bubble.material.opacity = Math.min(0.5, bubble.material.opacity + 0.18); }
  function rock(from, to, dur, onHit) { const m = new T.Mesh(new T.DodecahedronGeometry(rnd(.15, .32) * k, 0), new T.MeshLambertMaterial({ color: 0x6b5f55 })); m.position.copy(from); grp.add(m); const head = sprite(ADD(0xffa860), from, 0.6 * k); let t = 0;
    add({ obj: m, step(dt) { t += dt; const f = Math.min(1, t / dur), p = from.clone().lerp(to, f); m.position.copy(p); head.position.copy(p); m.rotation.x += dt * 5; m.rotation.y += dt * 3;
      if (Math.random() < 0.9) { const tr = sprite(ADD(Math.random() < .5 ? 0xff8a3a : 0xffd27a), p, 0.45 * k); let u = 0; add({ obj: tr, step(d2) { u += d2; tr.scale.setScalar((0.45 - u * 0.5) * k); tr.material.opacity = Math.max(0, 0.8 - u * 1.6); return u < 0.5; } }); }
      if (f >= 1) { grp.remove(head); onHit && onHit(); return false; } return true; } }); }
  function shipMesh(color) { const g = new T.Group(), dark = new T.MeshLambertMaterial({ color: color || 0x5a1f1a }); const hull = new T.Mesh(new T.ConeGeometry(0.5 * k, 1.8 * k, 4), dark); hull.rotation.x = Math.PI / 2; g.add(hull);
    for (const s of [-1, 1]) { const w = new T.Mesh(new T.BoxGeometry(1.4 * k, 0.06 * k, 0.6 * k), dark); w.position.set(s * 0.6 * k, 0, 0.3 * k); w.rotation.z = s * 0.25; g.add(w); }
    const eng = new T.Sprite(ADD(0xff5a3a)); eng.position.set(0, 0, 0.95 * k); eng.scale.setScalar(0.8 * k); g.add(eng); grp.add(g); return g; }
  function explode(pos) { impact(pos, V(0, 1, 0), true); flash(pos, 6, 0xff7a2a, 0.9); const ring = new T.Mesh(new T.RingGeometry(0.2, 0.35, 48), new T.MeshBasicMaterial({ color: 0xffc070, transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
    ring.position.copy(pos); ring.rotation.x = Math.PI / 2 * Math.random(); grp.add(ring); let t = 0; add({ obj: ring, step(dt) { t += dt; ring.scale.setScalar((1 + t * 14) * k); ring.material.opacity = Math.max(0, 1 - t / 1.1); return t < 1.1; } }); shake = 0.8; }
  function lightning(a, b, color) { const pts = [], n = 9; for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); if (i && i < n) p.add(V(rnd(-.7, .7), rnd(-.7, .7), rnd(-.7, .7)).multiplyScalar(k)); pts.push(p); }
    const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: color || 0xc8b4ff, transparent: true, blending: T.AdditiveBlending })); grp.add(l); let t = 0; add({ obj: l, step(dt) { t += dt; l.material.opacity = Math.random() < 0.5 ? 1 : 0.3; return t < 0.18; } }); }
  // ---- the ship as this view sees it ----
  let ship = { center: V(0, 0, 0), size: V(20, 4, 10), point: () => V(0, 0, 0) };
  function setShip(s) { ship = s; if (bubble) { grp.remove(bubble); bubble = null; } }
  function ensureBubble(spec) { if (bubble || !spec.shields) return; const m = new T.MeshBasicMaterial({ map: hexTex(), color: 0x5fc8ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    bubble = new T.Mesh(new T.SphereGeometry(1, 40, 24), m); bubble.scale.set(ship.size.x * 0.62 + 1.5 * k, ship.size.y * 0.9 + 1.5 * k, ship.size.z * 0.75 + 1.5 * k); bubble.position.copy(ship.center); grp.add(bubble); }
  function hitPoint(h) { return ship.point(h); }
  function onBubble(dir) { return ship.center.clone().add(V(dir.x * (ship.size.x * 0.62 + 1.5 * k), dir.y * (ship.size.y * 0.9 + 1.5 * k), dir.z * (ship.size.z * 0.75 + 1.5 * k))); }
  // ---- whole events, timed ----
  function play(spec) {
    const dir = spec.dirVec || FACE[spec.face] || FACE.e, hits = spec.hits || [], sh = spec.shieldCut || 0;
    if (spec.inside) {   // the deck view: the hull takes it, the rooms shake, the lights go red
      alertFor(spec.kind === 'derelict' || spec.kind === 'distress_call' || spec.anim ? 0 : 11);
      const up = V(0, 1, 0), mine = hits.filter(h => spec.onDeck(h)), zs = (spec.zaps || []).filter(z => spec.onDeck(z)), t0 = spec.kind === 'meteor_shower' ? 1.5 : spec.kind === 'raiders' || spec.kind === 'attack_witnessed' ? 4.5 : 3;
      hits.forEach((h, i) => at(t0 + i * 0.8, () => { shake = Math.max(shake, h.dmg > 18 ? 0.5 : 0.3); if (!spec.onDeck(h)) return; const p = hitPoint(h); impact(p, up, h.dmg > 18); if (h.breach) vent(p, up, 5); }));
      zs.forEach((z, i) => at(t0 + 0.5 + i * 0.7, () => { const p = hitPoint(z); sparks(p, up, 24, 0x9fe6ff); flash(p, 1.2, 0x9fe6ff, 0.3); smoke(p, up, 3, true); }));
      if (!mine.length && !zs.length && hits.length) at(t0, () => { shake = 0.3; });
      return; }
    ensureBubble(spec);
    if (spec.kind === 'meteor_shower') {
      const n = Math.max(6, hits.length * 3);
      for (let i = 0; i < n; i++) { const real = hits[i % Math.max(1, hits.length)] && i < hits.length, tgt = real ? hitPoint(hits[i]) : ship.center.clone().add(V(rnd(-1, 1) * ship.size.x * 0.8, rnd(-1, 1) * ship.size.y, rnd(-1, 1) * ship.size.z).add(dir.clone().multiplyScalar(rnd(-3, 3) * k)));
        const from = tgt.clone().add(dir.clone().multiplyScalar(45 * k)).add(V(rnd(-8, 8), rnd(-3, 6), rnd(-8, 8)).multiplyScalar(k)), d = rnd(0.9, 1.5);
        at(0.3 + i * rnd(0.25, 0.45), () => rock(from, real ? tgt : tgt.clone().add(dir.clone().multiplyScalar(-30 * k)), real ? d : d * 1.6, real ? () => { if (sh > 0.05) rippleAt(onBubble(tgt.clone().sub(ship.center).normalize()), tgt.clone().sub(ship.center).normalize()); impact(tgt, dir, hits[i].dmg > 18); if (hits[i].breach) vent(tgt, dir, 5); } : null)); }
    } else if (spec.kind === 'raiders' || spec.kind === 'attack_witnessed') {
      const nR = 2 + (spec.kind === 'raiders' ? 1 : 0), raiders = [], start = ship.center.clone().add(dir.clone().multiplyScalar(60 * k));
      const victim = spec.kind === 'attack_witnessed' ? shipMesh(0x6a7a8a) : null; if (victim) victim.position.copy(ship.center.clone().add(dir.clone().multiplyScalar(22 * k)).add(V(0, 3 * k, 8 * k)));
      for (let i = 0; i < nR; i++) { const r = shipMesh(); r.position.copy(start).add(V(rnd(-6, 6), rnd(-2, 4), rnd(-6, 6)).multiplyScalar(k)); raiders.push(r); let t = 0; const ph = i * 2.1, orbit = (victim ? 6 : 14) * k;
        add({ obj: r, step(dt) { t += dt; const c = victim ? victim.position : ship.center, goal = c.clone().add(V(Math.cos(t * 0.6 + ph) * orbit, 3 * k + Math.sin(t * 0.9 + ph) * 2 * k, Math.sin(t * 0.6 + ph) * orbit));
          r.position.lerp(goal, Math.min(1, dt * (t < 3 ? 0.6 : 1.5))); r.lookAt(goal.clone().add(V(Math.cos(t * 0.6 + ph + 0.4), 0, Math.sin(t * 0.6 + ph + 0.4)).multiplyScalar(orbit))); return !r.userData.gone; } }); }
      for (let s = 0; s < 10; s++) at(3 + s * 0.55, () => { const r = raiders[s % raiders.length]; if (!r || r.userData.gone) return; const tgt = victim ? victim.position.clone() : hits.length ? hitPoint(hits[s % hits.length]) : ship.center.clone().add(dir.clone().multiplyScalar(ship.size.x * 0.4));
        beam(r.position.clone(), tgt, 0xff3a2a); if (!victim && sh > 0.05 && Math.random() < sh + 0.2) rippleAt(onBubble(tgt.clone().sub(ship.center).normalize()), tgt.clone().sub(ship.center).normalize()); else sparks(tgt, dir, 8, 0xff8a5a); });
      if (spec.weFired !== false) for (let s = 0; s < 8; s++) at(4 + s * 0.6, () => { const r = raiders[(s + 1) % raiders.length]; if (!r || r.userData.gone) return; beam(ship.center.clone().add(dir.clone().multiplyScalar(ship.size.x * 0.3)), r.position.clone(), 0xffc04a); sparks(r.position.clone(), V(0, 1, 0), 6, 0xffd27a); });
      (spec.craftOut || []).slice(0, 4).forEach((cls, i) => {   // v0.273: our armed craft launch, join the fight and come home
        const m = shipMesh(0x4fc2b2); m.scale.multiplyScalar(0.55); const home = ship.center.clone().add(V(0, ship.size.y * 0.3, 0)); m.position.copy(home); m.visible = false; let t = 0; const ph = i * 1.6 + 0.5, orbit = 9 * k;
        add({ obj: m, step(dt) { t += dt; m.visible = t > 2 + i * 0.3; const out = t < 11.5, goal = out ? ship.center.clone().add(dir.clone().multiplyScalar(8 * k)).add(V(Math.cos(t * 0.8 + ph) * orbit, 4 * k + Math.sin(t + ph) * 2 * k, Math.sin(t * 0.8 + ph) * orbit)) : home;
          m.position.lerp(goal, Math.min(1, dt * (out ? 1.2 : 1.6))); m.lookAt(goal); return t < 14.5; } });
        for (let s2 = 0; s2 < 4; s2++) at(4.3 + i * 0.25 + s2 * 1.1, () => { const r = raiders[(i + s2) % raiders.length]; if (!r || r.userData.gone || !m.visible) return; beam(m.position.clone(), r.position.clone(), 0x7fffd0); sparks(r.position.clone(), V(0, 1, 0), 5, 0x7fffd0); }); });
      hits.forEach((h, i) => at(4.5 + i * 0.9, () => { const p = hitPoint(h); impact(p, dir, h.dmg > 18); if (h.breach) vent(p, dir, 5); }));
      at(9.5, () => { if (spec.won) { for (const r of raiders.slice(0, 1)) { explode(r.position.clone()); r.userData.gone = true; grp.remove(r); } for (const r of raiders.slice(1)) { const d = dir.clone().multiplyScalar(30 * k); let u = 0; add({ obj: null, step(dt) { u += dt; r.position.addScaledVector(d, dt); return u < 3; } }); } }
        else if (!spec.won && spec.kind === 'raiders') { for (const r of raiders) { const goal = ship.center.clone().add(dir.clone().multiplyScalar(ship.size.x * 0.35)); let u = 0; add({ obj: null, step(dt) { u += dt; r.position.lerp(goal, dt * 0.8); return u < 3; } }); } } });
      at(14, () => { for (const r of raiders) { r.userData.gone = true; grp.remove(r); } if (victim) grp.remove(victim); });
    } else if (spec.kind === 'solar_flare') {
      const sun = ship.center.clone().add(dir.clone().multiplyScalar(80 * k)).add(V(0, 30 * k, 0)), s = sprite(ADD(0xffe8b0), sun, 4 * k); let t = 0;
      add({ obj: s, step(dt) { t += dt; const f = t / 8; s.scale.setScalar((4 + Math.sin(Math.min(1, f) * Math.PI) * 60) * k); s.material.opacity = Math.sin(Math.min(1, f) * Math.PI); tint = { color: 0xffb060, a: Math.sin(Math.min(1, f) * Math.PI) * 0.55 }; if (f >= 1) tint = null; return f < 1; } });
      (spec.zaps || []).forEach((z, i) => at(3 + i * 0.7, () => { const p = hitPoint(z); sparks(p, V(0, 1, 0), 22, 0x9fe6ff); flash(p, 1.4, 0x9fe6ff, 0.3); smoke(p, V(0, 1, 0), 3, true); }));
    } else if (spec.kind === 'ion_cloud') {
      const cloud = [], c0 = ship.center.clone().add(dir.clone().multiplyScalar(-26 * k)); for (let i = 0; i < 46; i++) { const sp = sprite(ADD(Math.random() < .5 ? 0x7a5aff : 0x3ad8ff), c0.clone().add(V(rnd(-14, 14), rnd(-6, 6), rnd(-14, 14)).multiplyScalar(k)), rnd(4, 9) * k); sp.material.opacity = 0.12; cloud.push(sp); }
      let t = 0; add({ step(dt) { t += dt; for (const sp of cloud) { sp.position.addScaledVector(dir, dt * 4.2 * k); sp.material.opacity = 0.14 * Math.sin(Math.min(1, t / 11) * Math.PI); }
        if (Math.random() < 0.08) { const a = cloud[Math.floor(Math.random() * cloud.length)].position, b = cloud[Math.floor(Math.random() * cloud.length)].position; lightning(a.clone(), b.clone()); }
        if (t >= 11) { for (const sp of cloud) grp.remove(sp); return false; } return true; } });
      (spec.zaps || []).forEach((z, i) => at(4 + i * 1.1, () => { const p = hitPoint(z); lightning(p.clone().add(dir.clone().multiplyScalar(-8 * k)), p, 0xc8e0ff); sparks(p, V(0, 1, 0), 20, 0xaee8ff); flash(p, 1.2, 0xbfe8ff, 0.3); }));
    } else if (spec.kind === 'derelict' || spec.kind === 'distress_call') {
      const hulk = new T.Group(), mat = new T.MeshLambertMaterial({ color: 0x5a5e58 }); for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.BoxGeometry(rnd(1, 3) * k, rnd(.6, 1.4) * k, rnd(1, 2.5) * k), mat); b.position.set(rnd(-1.5, 1.5) * k, rnd(-.6, .6) * k, rnd(-1.5, 1.5) * k); b.rotation.set(rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3)); hulk.add(b); }
      const beacon = new T.Sprite(ADD(0xff3a2a)); beacon.scale.setScalar(1.2 * k); beacon.position.y = 1.4 * k; hulk.add(beacon); hulk.position.copy(ship.center.clone().add(dir.clone().multiplyScalar(18 * k)).add(V(0, 2 * k, 6 * k))); grp.add(hulk); let t = 0;
      add({ obj: hulk, step(dt) { t += dt; hulk.rotation.y += dt * 0.15; hulk.rotation.x += dt * 0.05; beacon.material.opacity = (Math.floor(t * 2) % 2) ? 1 : 0.1; if (Math.random() < 0.05) smoke(hulk.position.clone(), V(0, 1, 0), 1, true); return t < 14; } });
      if (spec.trap) at(7, () => play({ kind: 'raiders', face: spec.face, hits: [], won: true, shields: spec.shields, shieldCut: spec.shieldCut }));
    } else if (spec.anim) {   // v0.88: shared styles for the many smaller happenings (data/events.json "anim")
      const col = parseInt(String(spec.tint || '#9fe6ff').slice(1), 16), c0 = ship.center.clone(), side = V(-dir.z, 0, dir.x);
      if (spec.anim === 'pulse') { const src = c0.clone().add(dir.clone().multiplyScalar(30 * k)).add(V(0, 6 * k, 0)); const core = sprite(ADD(col), src, 2 * k); let t = 0;
        add({ obj: core, step(dt) { t += dt; core.material.opacity = 0.6 + 0.4 * Math.sin(t * 6); return t < 10; } });
        for (let i = 0; i < 6; i++) at(i * 1.4, () => { const rg = new T.Mesh(new T.RingGeometry(0.9, 1, 40), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false })); rg.position.copy(src); rg.lookAt(c0); grp.add(rg); let u = 0;
          add({ obj: rg, step(dt) { u += dt; const s = 1 + u * 12 * k; rg.scale.setScalar(s); rg.material.opacity = Math.max(0, 0.7 - u / 3); return u < 3; } }); });
      } else if (spec.anim === 'swarm') { const n = 40, rocks = []; for (let i = 0; i < n; i++) { const m = new T.Mesh(new T.DodecahedronGeometry(rnd(0.15, 0.6) * k), new T.MeshLambertMaterial({ color: col })); m.position.copy(c0.clone().add(side.clone().multiplyScalar(rnd(-40, -25) * k)).add(V(rnd(-12, 12), rnd(-6, 8), rnd(-12, 12)).multiplyScalar(k))); m.userData.v = rnd(5, 9) * k; m.userData.r = V(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)); grp.add(m); rocks.push(m); }
        let t = 0; add({ step(dt) { t += dt; for (const m of rocks) { m.position.addScaledVector(side, dt * m.userData.v); m.rotation.x += dt * m.userData.r.x; m.rotation.y += dt * m.userData.r.y; } if (t >= 12) { for (const m of rocks) { grp.remove(m); m.geometry.dispose(); } return false; } return true; } });
      } else if (spec.anim === 'comet') { const a = c0.clone().add(side.clone().multiplyScalar(-70 * k)).add(V(0, 18 * k, -20 * k)), b = c0.clone().add(side.clone().multiplyScalar(70 * k)).add(V(0, 8 * k, -10 * k)), head = sprite(ADD(0xffffff), a, 3 * k); let t = 0;
        add({ obj: head, step(dt) { t += dt; const f = Math.min(1, t / 10); head.position.lerpVectors(a, b, f); if (Math.random() < 0.9) { const tl = sprite(ADD(col), head.position.clone(), rnd(1.2, 2.4) * k); let u = 0; add({ obj: tl, step(d2) { u += d2; tl.material.opacity = Math.max(0, 0.6 - u / 2.5); tl.position.y += d2 * 0.3 * k; return u < 2.5; } }); } return f < 1; } });
      } else if (spec.anim === 'glow') { const blobs = []; for (let i = 0; i < 14; i++) blobs.push(sprite(ADD(col), c0.clone().add(V(rnd(-40, 40), rnd(-10, 20), rnd(-40, 40)).multiplyScalar(k)), rnd(14, 30) * k)); let t = 0;
        add({ step(dt) { t += dt; const f = Math.sin(Math.min(1, t / 12) * Math.PI); for (const b of blobs) { b.material.opacity = 0.16 * f; b.position.addScaledVector(dir, dt * k); } tint = { color: col, a: 0.25 * f }; if (t >= 12) { tint = null; for (const b of blobs) grp.remove(b); return false; } return true; } });
      } else if (spec.anim === 'object') { const g = new T.Group(), big = /rogue/.test(spec.kind); const body = new T.Mesh(big ? new T.SphereGeometry(9 * k, 24, 16) : new T.BoxGeometry(1.2 * k, 0.8 * k, 1.6 * k), new T.MeshLambertMaterial({ color: col })); g.add(body);
        const light = new T.Sprite(ADD(big ? 0x4fc2b2 : col)); light.scale.setScalar((big ? 6 : 1.4) * k); light.position.y = (big ? 9 : 1) * k; g.add(light);
        const a = c0.clone().add(side.clone().multiplyScalar(-(big ? 90 : 30) * k)).add(dir.clone().multiplyScalar((big ? 45 : 14) * k)), b = a.clone().add(side.clone().multiplyScalar((big ? 180 : 60) * k)); g.position.copy(a); grp.add(g); let t = 0;
        add({ obj: g, step(dt) { t += dt; g.position.lerpVectors(a, b, Math.min(1, t / 14)); g.rotation.y += dt * 0.3; light.material.opacity = (Math.floor(t * 2) % 2) ? 1 : 0.2; return t < 14; } });
      } else if (spec.anim === 'creature') { const pod = []; for (let i = 0; i < 5; i++) { const g = new T.Group(), m = new T.MeshLambertMaterial({ color: col }); for (let j = 0; j < 4; j++) { const seg = new T.Mesh(new T.SphereGeometry((1.6 - j * 0.3) * k, 12, 8), m); seg.position.x = -j * 1.8 * k; g.add(seg); }
          const fin = new T.Sprite(ADD(0xbff7ff)); fin.scale.setScalar(2 * k); g.add(fin); g.position.copy(c0.clone().add(side.clone().multiplyScalar(-55 * k)).add(V(rnd(-10, 10), rnd(4, 14), rnd(-14, 14)).multiplyScalar(k))); g.lookAt(g.position.clone().add(side)); g.rotateY(-Math.PI / 2); g.userData.ph = i; grp.add(g); pod.push(g); }
        let t = 0; add({ step(dt) { t += dt; for (const g of pod) { g.position.addScaledVector(side, dt * 7 * k); g.position.y += Math.sin(t * 1.5 + g.userData.ph) * dt * 1.2 * k; g.children.forEach((c, j) => { if (c.isMesh) c.position.y = Math.sin(t * 3 - j * 0.8) * 0.4 * k; }); } if (t >= 15) { for (const g of pod) grp.remove(g); return false; } return true; } });
      }
      if (spec.hits && spec.hits.length) spec.hits.forEach((h, i) => at(5 + i * 0.6, () => { const p = hitPoint(h); flash(p, 1.4, 0xffc070, 0.35); sparks(p, V(0, 1, 0), 18); }));
    }
  }
  let alertT = 0, alertLeft = 0; function alertFor(sec) { alertLeft = Math.max(alertLeft, sec); }
  function tick(dt) {
    if (alertLeft > 0) { alertLeft -= dt; alertT += dt; tint = { color: 0xff2a1a, a: 0.18 + 0.16 * Math.sin(alertT * 5) }; if (alertLeft <= 0) tint = null; }
    for (const tm of timers) tm.t -= dt; const due = timers.filter(tm => tm.t <= 0); timers = timers.filter(tm => tm.t > 0); for (const tm of due) tm.fn();
    fx = fx.filter(o => { const alive = o.step(dt); if (!alive) kill(o); return alive; });
    if (bubble) bubble.material.opacity = Math.max(0.04, bubble.material.opacity - dt * 0.25);
    shake = Math.max(0, shake - dt * 1.6);
  }
  return { play, tick, setShip, get busy() { return fx.length > 0 || timers.length > 0; }, get shake() { return shake; }, get tint() { return tint; }, clear() { fx.forEach(kill); fx = []; timers = []; if (bubble) { grp.remove(bubble); bubble = null; } tint = null; }, group: grp };
}
root.FX = { layer, FACE };
})(window);
