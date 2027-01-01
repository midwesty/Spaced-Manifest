/* SPACED: Manifest — how the Rift's pockets look (v0.385, prototypes): what each one adds to the away team's 3D board (js/awayscene.js). Looks only; the rules are in js/pockets.js. */
(function (root) {
'use strict';
const V3 = (x, y, z) => new root.THREE.Vector3(x, y, z), E = Math.PI / 2;
const rand = s => () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
/* ---------- the Fold: violet half-dark, red emergency lamps, and everything loose hanging in the air until the gravity's back ---------- */
function fold(X) {
  const { T, LK, s, G, B, W, M, F, at, std, flat, add, flash } = X, R = rand(B.seed || 7), done = k => B.x.S.some(q => q.k === k && q.done), cells = [...B.main], junk = [], lamps = [];
  s.background = new T.Color(0x0a0716); s.fog = new T.Fog(0x0a0716, 50, 120); X.HEMI.color.set(0x8f7cd0); X.HEMI.groundColor.set(0x2a1c3c);
  const kc = X.KEY && X.KEY.color && X.KEY.color.clone(); if (X.KEY && X.KEY.color) X.KEY.color.set(0x7f74d8);
  for (let i = 0; i < 44; i++) { const m = new T.Mesh(i % 3 ? new T.BoxGeometry(0.12 + R() * 0.28, 0.08 + R() * 0.2, 0.1 + R() * 0.2) : new T.CylinderGeometry(0.07, 0.07, 0.2, 12), std([0xd8c9a2, 0x5a6a7a, 0xb5562b, 0x7fa8b8][i % 4], 0.6, 0.2)), c = at(cells[Math.floor(R() * cells.length)]); m.position.copy(c).add(V3((R() - 0.5) * 1.7, 0.9 + R() * 1.9, (R() - 0.5) * 1.7)); m.rotation.set(R() * 6, R() * 6, 0); m.castShadow = true; m.userData = { y: m.position.y, p: R() * 6, r: R() * 0.5 - 0.25 }; G.add(m); junk.push(m); }
  for (const q of B.x.S) { const l = new T.PointLight(0xff4a5a, 1.5, 11, 1.4); l.position.copy(at(q.at)).setY(2.2); G.add(l); lamps.push([l, q]); } const bl = new T.PointLight(0xb08aff, 1.7, 13, 1.4); bl.position.copy(at(B.goal.at)).setY(2.2); G.add(bl);
  const ICON = { power: 0xffc04a, grav: 0xb08aff, dark: 0xfff0b0 };
  /* each thing to put back has its own shape, so it's never only a colour: a coil for power, a hanging weight for gravity, a lamp for the lights */
  function term(t, props) {
    const g = new T.Group(), on = t.own === 'us', c = on ? 0x4ff0dc : ICON[t.x] || 0xffb347, dk = std(0x2c353e, 0.5, 0.5), put = (geo, m, x, y, z) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; }; put(new T.CylinderGeometry(0.42, 0.5, 0.34, 8), dk, 0, 0.17, 0);
    if (t.x === 'power') for (let k = 0; k < 4; k++) put(new T.TorusGeometry(0.26 - k * 0.02, 0.055, 8, 20), flat(c, 1), 0, 0.46 + k * 0.17, 0).rotation.x = E; else if (t.x === 'grav') { put(new T.CylinderGeometry(0.03, 0.03, 0.9, 6), dk, 0, 0.75, 0); put(new T.OctahedronGeometry(0.27), flat(c, 1), 0, on ? 0.55 : 1.15, 0); } else { put(new T.CylinderGeometry(0.05, 0.05, 0.8, 8), dk, 0, 0.7, 0); put(new T.SphereGeometry(0.24, 16, 12), flat(c, on ? 1 : 0.55), 0, 1.2, 0); }
    g.position.copy(at(t.at)).add(V3(0.5, 0, -0.5)); props.add(g); const r2 = new T.Mesh(new T.RingGeometry(0.9, 1.0, 40), flat(c, 0.85)); r2.rotation.x = -E; r2.position.copy(at(t.at)).setY(0.055); r2.userData.throb = 1; props.add(r2); if (!on) { const b = new T.Mesh(new T.CylinderGeometry(0.34, 0.5, 2.5, 20, 1, true), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, side: T.DoubleSide, blending: T.AdditiveBlending })); b.position.copy(g.position).setY(1.3); b.userData.beam = 0.16; props.add(b); } return true; }
  const wisp = (p, n, up) => { for (let k = 0; k < n; k++) { const m = new T.Sprite(new T.SpriteMaterial({ map: LK.tex('spot'), color: k % 2 ? 0xb08aff : 0x8f9ab8, transparent: true, opacity: 0.7, depthWrite: false })), a = k * 2.4, h = 0.3 + (k % 5) * 0.32; add(m, 1.1, (q, t) => { const w = up ? 0.2 + t * 1.3 : 1.5 - t * 1.3; q.position.copy(p).add(V3(Math.cos(a + t * 2) * w, h + (up ? t * 0.8 : 0), Math.sin(a + t * 2) * w)); q.scale.setScalar(0.5 + t * 0.6); q.material.opacity = 0.7 * (1 - t); }); } };
  async function play(e, sp, land) {
    const k = X.calm() ? 0.75 : 1 / sp, u = W.byId(B, e.to || e.who), f = u && F[u.id];
    if (e.t === 'down' && u.of && !B.over) { X.focus(u.at); f.lie = 0; f.act = { pose: 'reach' }; await X.wait(300 * k); wisp(f.g.position, 16, true); flash(f.g.position.clone().setY(1), 0xb08aff, 2.4); f.g.visible = false; land(); await X.wait(850 * k); return true; }
    if (e.t === 'reform') { X.focus(e.at); f.g.position.copy(at(e.at)); f.lie = 0; f.lk = 0; f.act = {}; wisp(f.g.position, 16, false); await X.wait(650 * k); f.g.visible = true; flash(f.g.position.clone().setY(1), 0xb08aff, 2); land(); await X.wait(750 * k); return true; }
    if (e.t === 'mime') { X.focus(u.at); f.act = { pose: 'reach' }; land(); await X.wait(1000 * k); f.act = {}; return true; }
    if (e.t === 'hack') { X.focus(e.at, 15); const f2 = F[e.who]; if (f2) { X.face(f2, at(e.at)); f2.act = { anim: 'type' }; } await X.wait(700 * k); X.redraw(); flash(at(e.at).setY(1.2), 0xfff0c0, 5); if (!X.calm()) X.shake(0.16); land(); await X.wait(900 * k); return true; }
    if (e.t === 'weak' || e.t === 'open' || e.t === 'fray') { if (e.at != null) X.focus(e.at); for (const v of B.units) if (v.of && !v.out && F[v.id]) flash(F[v.id].g.position.clone().setY(1), 0xb08aff, 1.8); land(); await X.wait(1500 * k); return true; }
    return false; }
  let lt = null, pw = null; function tick(dt, t) {
    const g = done('grav'), p = done('power'), lit = done('dark'); if (lit !== lt) { lt = lit; if (kc) X.KEY.color.copy(lit ? kc : new T.Color(0x7f74d8)); X.HEMI.color.set(lit ? 0xa8bce4 : 0x8f7cd0); } for (const m of junk) { const q = m.userData; if (g) { if (m.position.y > 0.12) { q.v = (q.v || 0) + dt * 9; m.position.y = X.calm() ? 0.1 : Math.max(0.1, m.position.y - q.v * dt); } } else if (!X.calm()) { m.position.y = q.y + Math.sin(t * 0.6 + q.p) * 0.14; m.rotation.y += q.r * dt; } }
    for (const [l, q] of lamps) l.intensity = q.done ? 0.5 : X.calm() ? 1.3 : 1.1 + 0.5 * Math.sin(t * 2.2 + q.at); if (p !== pw) { pw = p; for (const [l, q] of lamps) l.color.set(p ? 0xffe6c0 : q.done ? 0x9fe8ff : 0xff4a5a); } for (const [l, q] of lamps) if (q.done && !p) l.color.set(0x9fe8ff); bl.intensity = B.goal.lock ? 1.1 : 2.4; }
  return { term, play, tick }; }
/* a double: the same person gone pale, with lit eyes and one thing wrong with them. u.like = { pid, name, look }, u.powers[0] the mutation; make() gives { look, m } for who they're copying */
function double(u, like, ML) {
  const T = root.THREE, z = ['arms', 'head', 'legs', 'torso'][[...u.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4], m = Object.assign({}, like.m); if (u.powers && u.powers[0]) m[z] = { type: u.powers[0], tier: 3 };
  const f = like.fig || root.V3D.person(Object.assign({}, like.look, { skin: '#9fa6ae', eyes: '#ffb45a' }), m, ML); f.traverse(q => { if (q.isMesh && q.material && q.material.color && !Array.isArray(q.material)) { q.material = q.material.clone(); const c = q.material.color, l = c.r * 0.3 + c.g * 0.5 + c.b * 0.2; c.lerp(new T.Color(l * 0.7, l * 0.8, l), 0.45); } }); return f; }
root.POCKETVIEW = { fold, double };
})(window);
