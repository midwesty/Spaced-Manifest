/* SPACED: Manifest — photos (v0.320): portraits and full-body pictures taken of the same 3D people who walk the deck. FACES.html(kind, look, muts, o)
   gives the HTML for one: the photo if it's been taken, or the drawn picture (o.svg) until it has, which it always is with no 3D on the device.
   Photos are taken a couple at a time between frames, kept for the session, and dropped into every spot on screen that asked for them. */
(function (root) {
'use strict';
const T = root.THREE, KEEP = 420, READY = new Map(), LAST = new Map(), JOBS = new Map(); let R = null, busy = false, idle = 0, off = !T, taken = 0;
const BACK = { beast: ['#45525a', '#151b20'], ship: ['#2c4258', '#0a0f16'], face: ['#3b4a58', '#141a22'], body: ['#33404c', '#11161d'] }, SIZE = { beast: [240, 180], ship: [240, 180], face: [176, 176], body: [240, 400] };
function studio() {
  if (R) return R; const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(); r.setPixelRatio(1); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  const back = {}; for (const k in BACK) { const b = document.createElement('canvas'); b.width = 4; b.height = 128; const x = b.getContext('2d'), g = x.createRadialGradient(2, 40, 4, 2, 60, 90); g.addColorStop(0, BACK[k][0]); g.addColorStop(1, BACK[k][1]); x.fillStyle = g; x.fillRect(0, 0, 4, 128); back[k] = new T.CanvasTexture(b); }
  s.add(new T.HemisphereLight(0xffeeda, 0x4a5468, 0.62)); for (const [x, y, z, col, p] of [[2.2, 3.2, 4, 0xffe6c8, 1.05], [-3, 1.5, 2, 0x9fc4e8, 0.28], [-2.4, 3, -3.4, 0x8fd8ff, 1.0]]) { const l = new T.DirectionalLight(col, p); l.position.set(x, y, z); s.add(l); }
  return R = { r, s, c, back, cam: new T.PerspectiveCamera(20, 1, 0.1, 30) }; }
function closeStudio() { if (!R) return; try { R.r.dispose(); R.r.forceContextLoss(); } catch (e) {} R = null; }
const send = S => new Promise(ok => S.c.toBlob(b => ok(b ? URL.createObjectURL(b) : ''), 'image/webp', 0.86));
function shootBeast(j) {   // v0.326: an animal, three-quarter view, framed to fit whatever shape it is
  const S = studio(), [w, h] = SIZE.beast, f = root.CREATURES.make(j.look, j.muts, 5, j.ML), k = f.scale.x, C = S.cam, bx = new T.Box3(), v = new T.Vector3(), yaw = -0.62; S.r.setSize(w, h, false); S.s.background = S.back.beast;
  f.traverse(o => { if (!o.isSkinnedMesh || (o.material.transparent && !o.material.depthWrite)) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) bx.expandByPoint(v.fromBufferAttribute(p, i)); });
  f.rotation.y = yaw; f.updateMatrixWorld(true); S.s.add(f); const wd = ((bx.max.x - bx.min.x) * 0.82 + (bx.max.z - bx.min.z) * 0.5) * k, ht = (bx.max.y - bx.min.y) * k + 0.1, d = Math.max(ht, wd * h / w, 0.42) * 0.5 / Math.tan(9 * Math.PI / 180) + 0.4, cx = bx.getCenter(v); cx.multiplyScalar(k).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
  C.aspect = w / h; C.fov = 18; C.position.set(cx.x, cx.y + d * 0.16, cx.z + d); C.lookAt(cx); C.updateProjectionMatrix(); S.r.render(S.s, C); S.s.remove(f); taken++; return send(S); }
function shootShip(j) {   // v0.352: a craft, three-quarter view from above, nose to the right: always the real one, paint, parts and all
  const S = studio(), [w, h] = SIZE.ship, m = root.SHIPS.make(j.look), g = new T.Group(), C = S.cam; S.r.setSize(w, h, false); S.s.background = S.back.ship; g.add(m); m.rotation.y = 0.62; g.updateMatrixWorld(true);
  C.aspect = w / h; C.fov = 20; const a = 0.42, dir = new T.Vector3(0, Math.sin(a), Math.cos(a)), up = new T.Vector3(0, Math.cos(a), -Math.sin(a)), v = new T.Vector3(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  m.traverse(q => { if (!q.isMesh || !q.material.visible || q.material.transparent) return; const p = q.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 500)); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld); const y = v.dot(up); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  const d = Math.max(y1 - y0, (x1 - x0) * h / w) * 0.5 / Math.tan(10 * Math.PI / 180) * 1.08 + 0.35, c = new T.Vector3((x0 + x1) / 2, 0, 0).addScaledVector(up, (y0 + y1) / 2); C.position.copy(c).addScaledVector(dir, d); C.lookAt(c); C.updateProjectionMatrix(); C.updateMatrixWorld(true); let far = 0.2; m.traverse(q => { if (!q.isMesh || !q.material.visible || q.material.transparent) return; const p = q.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 500)); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld).project(C); far = Math.max(far, Math.abs(v.x), Math.abs(v.y)); } }); C.position.copy(c).addScaledVector(dir, d * Math.min(1.6, Math.max(0.8, far / 0.93))); C.updateMatrixWorld(true); if (!S.env) { S.env = 1; try { root.LOOK.env(S.r, S.s, [[3, 2.6, 2, 5, 3, 0xffe2b8], [-4.6, 0.5, 0, 3, 3, 0x3f7fc0], [0, -2.8, 0, 6, 6, 0x2a2238]]); } catch (e) {} S.shipEnv = S.s.environment; S.s.environment = null; }
  S.s.environment = S.shipEnv; S.s.add(g); S.r.render(S.s, C); S.s.remove(g); S.s.environment = null; taken++; return send(S); }
const TOUCH = root.TOUCH, rest = () => new Promise(ok => TOUCH.idle(ok, 250));   // v0.329: a photo is taken in three short steps, and waits while the screen is being touched
async function shoot(j) {
  if (j.kind === 'beast') return shootBeast(j); if (j.kind === 'ship') return shootShip(j);
  const f = root.PEOPLE.person(j.look, j.muts, j.ML, { q: 1 }), Rg = f.userData.rig; await rest(); const S = studio(), [w, h] = SIZE[j.kind]; S.r.setSize(w, h, false); S.s.background = S.back[j.kind];
  root.V3D.pose(f, 'stand', 0, { mood: j.mood }, {}); f.rotation.y = j.kind === 'face' ? 0.3 : 0.42; S.s.add(f); f.updateMatrixWorld(true);
  const H = new T.Vector3().setFromMatrixPosition(Rg.head.matrixWorld), k = f.scale.y * Rg.inn.scale.y, C = S.cam; C.aspect = w / h;
  if (Rg.alien) { const bx = new T.Box3().setFromObject(f), wd = Math.max(bx.max.y, j.kind === 'face' ? 0 : (bx.max.x - bx.min.x) * 1.5), low = Rg.alien.torso === 'cindrak'; if (j.kind === 'face') { C.fov = 19; const y = H.y + (low ? 0.05 : 0.13); f.rotation.y = 0.35; C.position.set(0, y + 0.1, low ? 2.6 : 2.3); C.lookAt(H.x * 0.8, y, 0); } else { C.fov = 20; C.position.set(0, wd * 0.62, wd * 3.3); C.lookAt(0, wd * (low ? 0.3 : 0.47), 0); } }
  else if (j.kind === 'face') { C.fov = 19; const y = H.y + 0.165 * k; C.position.set(0, y + 0.05, 1.68 * k); C.lookAt(H.x * 0.6, y, 0); } else { const top = H.y + 0.48 * k; C.fov = 20; C.position.set(0, top * 0.56, top * 3.05); C.lookAt(0, top * 0.485, 0); }
  C.updateProjectionMatrix(); S.r.render(S.s, C); S.s.remove(f); taken++;
  return send(S); }
const img = u => `<img src="${u}" alt="" draggable="false">`;
function put(j, u) { READY.set(j.key, u); LAST.set(j.base, u); if (READY.size > KEEP) { const k = READY.keys().next().value, old = READY.get(k); READY.delete(k); if (![...LAST.values()].includes(old)) setTimeout(() => URL.revokeObjectURL(old), 4000); }
  TOUCH.free('photo' + j.key, () => document.querySelectorAll('[data-pk="' + j.key + '"]').forEach(e => { e.innerHTML = img(u); })); }
function next() { if (busy || off) return; const j = JOBS.values().next().value; if (!j) { clearTimeout(idle); idle = setTimeout(closeStudio, 8000); return; } busy = true; clearTimeout(idle);
  TOUCH.idle(async () => { JOBS.delete(j.key); try { if (document.querySelector('[data-pk="' + j.key + '"]')) { const u = await shoot(j); if (u) put(j, u); } } catch (e) { console.warn('photo:', e); off = true; JOBS.clear(); } busy = false; next(); }); }
const hash = s => { let a = 7, b = 131; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b + c, 2654435761) >>> 0; } return a.toString(36) + b.toString(36); };
/* o: { size, mood, svg: () => the drawn picture, dead, label } */
function html(kind, look, muts, o) {
  if (off || !root.PEOPLE || !root.V3D || !root.V3D.ok || root.FACES_OFF) return o.svg(); look = look || {}; if (!look.style && !look.alien) look = Object.assign({}, look, { style: 'street' });
  const m = {}; for (const z in muts || {}) if (muts[z]) m[z] = { type: muts[z].type, tier: muts[z].tier }; const base = kind[0] + hash(JSON.stringify([look, m])), mood = o.dead ? 'asleep' : o.mood || 'content', key = base + mood; let u = READY.get(key);
  if (u) { READY.delete(key); READY.set(key, u); } else { u = LAST.get(base); if (!JOBS.has(key)) JOBS.set(key, { key, base, kind, look, muts: m, ML: o.ML, mood }); setTimeout(next, 0); }
  const w = o.size || 64; return `<span class="${kind === 'face' ? 'portrait' : 'bodyfig'} ph${o.dead ? ' gone' : ''}" data-pk="${key}" style="--pw:${kind === 'face' ? w : Math.round(w * 0.6)}px;--ph:${w}px"${o.label ? ` role="img" aria-label="${o.label}"` : ' aria-hidden="true"'}>${u ? img(u) : o.svg()}</span>`; }
/* an animal's picture: sp = { look, hues, cls }, o = { size (width), svg, label } */
function beast(sp, o) {
  if (off || !root.CREATURES || !root.V3D || !root.V3D.ok || root.FACES_OFF) return o.svg(); const key = 'b' + hash(JSON.stringify([sp.look, sp.hues, sp.cls])); let u = READY.get(key);
  if (u) { READY.delete(key); READY.set(key, u); } else { if (!JOBS.has(key)) JOBS.set(key, { key, base: key, kind: 'beast', look: sp.look, muts: sp.hues, ML: sp.cls }); setTimeout(next, 0); }
  return `<span class="beastpic ph" data-pk="${key}" style="--pw:${o.size}px;--ph:${Math.round(o.size * 0.75)}px"${o.label ? ` role="img" aria-label="${o.label}"` : ' aria-hidden="true"'}>${u ? img(u) : o.svg()}</span>`; }
/* a ship's picture: spec as SHIPS.make takes it; o as for an animal */
function ship(spec, o) {
  if (off || !root.SHIPS || root.SHIPS.off || !root.V3D || !root.V3D.ok || root.FACES_OFF) return o.svg(); const key = 's' + hash(JSON.stringify(spec)); let u = READY.get(key);
  if (u) { READY.delete(key); READY.set(key, u); } else { if (!JOBS.has(key)) JOBS.set(key, { key, base: key, kind: 'ship', look: spec }); setTimeout(next, 0); }
  return `<span class="beastpic shippic ph" data-pk="${key}" style="--pw:${o.size}px;--ph:${Math.round(o.size * 0.75)}px"${o.label ? ` role="img" aria-label="${o.label}"` : ' aria-hidden="true"'}>${u ? img(u) : o.svg()}</span>`; }
root.FACES = { html, beast, ship, stats: () => ({ taken, kept: READY.size, waiting: JOBS.size, off }), idle: () => !busy && !JOBS.size };
})(typeof window !== 'undefined' ? window : globalThis);
