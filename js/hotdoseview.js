/* SPACED: Manifest — Hot Dose at the table (v0.219). Toy figures of everyone playing stand on a round lab table; doses make them
   bubble, swell and change (the same mutation looks as the crew), and a Volatile player becomes a Monster. Canisters sit in the
   middle, numbered; each player's tools lie in front of them, every one its own shape. Everything also runs from the panel's
   lists (keyboard and screen reader, no timing). Rules are js/hotdose.js. */
(function (root) {
'use strict';
const T = root.THREE;
const logOpen = () => { try { return localStorage.getItem('sm-logopen') !== '0'; } catch (e) { return true; } }, setLogOpen = v => { try { localStorage.setItem('sm-logopen', v ? '1' : '0'); } catch (e) {} };   // v0.260: the What happened log stays as you left it
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const hx = c => parseInt(String(c || '#888888').slice(1), 16);
function labelSprite(text, opts) { opts = opts || {}; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = opts.bg || '#000000b0'; x.beginPath(); x.roundRect ? x.roundRect(2, 2, 252, 60, 14) : x.rect(2, 2, 252, 60); x.fill(); x.fillStyle = opts.fg || '#ffffff'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33, 244);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(opts.w || 0.32, (opts.w || 0.32) / 4, 1); s.renderOrder = 5; return s; }
const toon = c => new T.MeshToonMaterial({ color: c }), glowM = c => new T.MeshBasicMaterial({ color: c });
function mesh(geo, mat, pos, rot) { const m = new T.Mesh(geo, mat); if (pos) m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); return m; }
/* the lab tools: each its own shape (so they read without colour) */
const TOOLS3D = {
  wand: g => { g.add(mesh(new T.CylinderGeometry(0.008, 0.01, 0.12, 6), toon(0x3a3f4a), [0, 0.01, 0], [0, 0, Math.PI / 2])); g.add(mesh(new T.SphereGeometry(0.018, 8, 6), glowM(0x7fd3ff), [0.065, 0.01, 0])); },
  syringe: g => { g.add(mesh(new T.CylinderGeometry(0.012, 0.012, 0.08, 8), toon(0xe8f0ff), [0, 0.012, 0], [0, 0, Math.PI / 2])); g.add(mesh(new T.CylinderGeometry(0.002, 0.002, 0.04, 4), toon(0x999999), [0.06, 0.012, 0], [0, 0, Math.PI / 2])); g.add(mesh(new T.BoxGeometry(0.01, 0.03, 0.03), toon(0x4caf50), [-0.045, 0.012, 0])); },
  tongs: g => { for (const s of [-1, 1]) g.add(mesh(new T.BoxGeometry(0.11, 0.006, 0.008), toon(0xb0b8c0), [0, 0.006, s * 0.008], [0, s * 0.12, 0])); },
  gun: g => { g.add(mesh(new T.BoxGeometry(0.09, 0.035, 0.03), toon(0xd8602a), [0, 0.03, 0])); g.add(mesh(new T.BoxGeometry(0.025, 0.05, 0.025), toon(0x3a3f4a), [-0.025, 0.0, 0])); g.add(mesh(new T.CylinderGeometry(0.006, 0.006, 0.04, 6), toon(0x999999), [0.06, 0.03, 0], [0, 0, Math.PI / 2])); },
  apron: g => { const m = mesh(new T.BoxGeometry(0.09, 0.008, 0.07), toon(0x5a6070), [0, 0.004, 0]); g.add(m); g.add(mesh(new T.TorusGeometry(0.02, 0.004, 4, 8, Math.PI), toon(0x5a6070), [0, 0.006, -0.04], [Math.PI / 2, 0, 0])); },
  siphon: g => { g.add(mesh(new T.TorusGeometry(0.03, 0.006, 6, 12, Math.PI * 1.3), toon(0x7a4ad8), [0, 0.03, 0])); g.add(mesh(new T.CylinderGeometry(0.012, 0.012, 0.02, 8), toon(0x3a3f4a), [0.03, 0.01, 0])); },
  shaker: g => { g.add(mesh(new T.CylinderGeometry(0.02, 0.025, 0.06, 8), toon(0xd8c040), [0, 0.03, 0])); g.add(mesh(new T.ConeGeometry(0.02, 0.02, 8), toon(0xb0b8c0), [0, 0.07, 0])); },
  kit: g => { g.add(mesh(new T.BoxGeometry(0.07, 0.03, 0.05), toon(0xf0f0f0), [0, 0.015, 0])); g.add(mesh(new T.BoxGeometry(0.02, 0.031, 0.006), toon(0xd02020), [0, 0.016, 0])); g.add(mesh(new T.BoxGeometry(0.006, 0.031, 0.02), toon(0xd02020), [0, 0.016, 0])); } };

function open(o) {   // o: { host, G (HD.newGame), me (player id or null to watch), looks: { id: look }, ML, ui: { announce, sound, toast }, onEnd(G), onLeave(G), send (fleet: actions), npcDelay }
  const HD = root.HD, G = o.G, H = G.H, ML = o.ML;
  const el = document.createElement('div'); el.className = 'plview hdview' + (o.inRoom ? ' plroom' : ''); el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Hot Dose'); o.host.appendChild(el);
  el.innerHTML = `<div class="plhost"></div><div class="plhud"><div class="plbar" id="hdbar"></div><div class="hdpanel" id="hdpanel"></div><div class="hdcards" id="hdcards" aria-label="Players"></div></div><div class="plcap" role="status" aria-live="polite"></div><div class="hdfx" aria-hidden="true"></div><div class="hdtip" role="tooltip" hidden></div>`;
  const host = el.querySelector('.plhost'), bar = el.querySelector('#hdbar'), panel = el.querySelector('#hdpanel'), capEl = el.querySelector('.plcap');
  const cv = document.createElement('canvas'); cv.className = 'plcanvas'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'The Hot Dose table. Drag to look around. Everything you can do is in the panel.'); host.appendChild(cv);
  let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: !!o.inRoom }); } catch (e) { el.remove(); o.ui.toast('This device can’t show the table.'); return null; }
  r.setPixelRatio(root.GFXPR ? root.GFXPR() : Math.min(2, root.devicePixelRatio || 1)); r.setClearColor(0x0a0d14, o.inRoom ? 0 : 1);
  const fxEl = el.querySelector('.hdfx'), tipEl = el.querySelector('.hdtip'), cardsEl = el.querySelector('#hdcards');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 0.01, 30); scene.add(new T.HemisphereLight(0xffffff, 0x203040, 0.9)); const L1 = new T.DirectionalLight(0xffffff, 0.7); L1.position.set(0.6, 3, 1); scene.add(L1);
  // the lab table
  const RAD = 0.75; if (!o.inRoom) { scene.add(mesh(new T.CylinderGeometry(RAD, RAD * 0.95, 0.06, 40), toon(0x2a3340), [0, -0.03, 0])); scene.add(mesh(new T.TorusGeometry(RAD, 0.02, 6, 48), toon(0x8fa0b0), [0, 0, 0], [Math.PI / 2, 0, 0])); }   // v0.240: in the Game Room the room's own card table is the lab table
  scene.add(mesh(new T.CylinderGeometry(0.24, 0.24, 0.012, 32), toon(0x1a2028), [0, 0.006, 0])); { const ring = mesh(new T.TorusGeometry(0.24, 0.006, 4, 40), glowM(0x3ac0ff), [0, 0.013, 0], [Math.PI / 2, 0, 0]); scene.add(ring); }
  const FIG = 0.26, seats = new Map(), N = G.players.length, meIdx = Math.max(0, G.players.findIndex(p => p.id === o.me));
  G.players.forEach((p, i) => { const a = Math.PI / 2 + (i - meIdx) * (Math.PI * 2 / N), x = Math.cos(a) * (RAD - 0.14), z = Math.sin(a) * (RAD - 0.14); const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -a - Math.PI / 2; scene.add(g);
    const tag = labelSprite(p.name, { w: 0.24 }); tag.position.set(0, 0.5, 0); g.add(tag); const tools = new T.Group(); tools.position.set(0, 0, 0.12); g.add(tools);
    const vial = vialSprite(p); vial.position.set(0.11, 0.24, 0); g.add(vial);
    seats.set(p.id, { g, a, tag, tools, vial, vs: -1, fig: null, fx: [], wob: 0, monster: false, lift: 0 }); build(p); toolsFor(p); });
  function vialSprite(p) { const c = document.createElement('canvas'); c.width = 32; c.height = 96; const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(0.045, 0.135, 1); sp.renderOrder = 6; sp.userData.c = c; return sp; }
  function vialDraw(p) { const S = seats.get(p.id); if (!S || S.vs === p.strain + (p.out ? 100 : 0)) return; S.vs = p.strain + (p.out ? 100 : 0); const c = S.vial.userData.c, x = c.getContext('2d'), n = H.rules.volatileAt, k = Math.min(1, p.strain / n);
    x.clearRect(0, 0, 32, 96); x.fillStyle = '#000000b0'; x.beginPath(); x.roundRect ? x.roundRect(6, 4, 20, 88, 8) : x.rect(6, 4, 20, 88); x.fill(); x.strokeStyle = '#ffffffc0'; x.lineWidth = 2; x.stroke();
    x.fillStyle = p.out ? '#d0302a' : k >= 0.8 ? '#e0402a' : k >= 0.5 ? '#e0a03a' : '#4caf50'; const hgt = 80 * k; x.fillRect(9, 88 - hgt, 14, hgt); for (let i = 1; i < n; i++) { x.fillStyle = '#ffffff40'; x.fillRect(9, 88 - 80 * i / n, 14, 1); }
    S.vial.material.map.needsUpdate = true; }
  function mutsOf(p) { const m = {}; for (const z in p.zones) m[z] = { type: p.zones[z].type, tier: p.zones[z].tier }; if (p.out) for (const z of ['head', 'torso', 'arms', 'legs']) { if (!m[z]) { const t = Object.keys(p.muts)[0] || 'parasitic'; m[z] = { type: t, tier: 3 }; } else m[z].tier = 3; } return m; }
  function build(p) { const S = seats.get(p.id); if (S.fig) S.g.remove(S.fig); const f = root.V3D.person((o.looks || {})[p.id] || {}, mutsOf(p), ML); f.scale.setScalar(FIG * (p.out ? 1.35 : 1)); S.g.add(f); S.fig = f; S.monster = p.out; if (o.onBody) try { o.onBody(p.id, mutsOf(p)); } catch (e) {}
    if (p.out) { const aura = mesh(new T.SphereGeometry(0.16, 12, 8), new T.MeshBasicMaterial({ color: 0xd0302a, transparent: true, opacity: 0.18 }), [0, 0.22, 0]); f.add(aura); } }
  function toolsFor(p) { const S = seats.get(p.id); S.tools.clear(); p.tools.forEach((id, i) => { const D0 = H.tools.find(t => t.id === id); const g = new T.Group(); (TOOLS3D[D0 && D0.shape] || TOOLS3D.kit)(g); g.position.set((i - (p.tools.length - 1) / 2) * 0.1, 0, 0); g.userData.tool = id; g.userData.owner = p.id; g.traverse(m => { m.userData.tool = id; m.userData.owner = p.id; }); S.tools.add(g); }); }
  function tagFor(p) { const S = seats.get(p.id); S.g.remove(S.tag); const gl = Object.keys(p.muts).map(t => HD.glyph(G, t)).join(''); S.tag = labelSprite((p.out ? '👹 ' : '') + p.name + ' · ' + p.strain + '/' + H.rules.volatileAt + (gl ? ' ' + gl : '') + (G.mode === 'research' ? ' · ' + p.pts + ' pts' : ''), { w: 0.24, bg: G.players[G.turn] === p && !G.over ? '#e0a03ae0' : '#000000b0', fg: G.players[G.turn] === p && !G.over ? '#000' : '#fff' }); S.tag.position.set(0, p.out ? 0.6 : 0.5, 0); S.g.add(S.tag); }
  // canisters
  const cans = new T.Group(); scene.add(cans);
  function drawTray() { cans.clear(); const me = G.players.find(p => p.id === o.me); const n = G.tray.length;
    G.tray.forEach((c, i) => { const a = (i / n) * Math.PI * 2, rr = n > 1 ? 0.15 : 0; const g = new T.Group(); g.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); cans.add(g);
      const known = me && me.seen[c.uid]; const LT = c.kind === 'dose' && known ? ML.types[c.type] || {} : null;
      g.add(mesh(new T.CylinderGeometry(0.03, 0.03, 0.09, 12), toon(0x8a96a6), [0, 0.045, 0])); g.add(mesh(new T.CylinderGeometry(0.031, 0.031, 0.012, 12), toon(0x3a3f4a), [0, 0.095, 0]));
      g.add(mesh(new T.CylinderGeometry(0.032, 0.032, 0.03, 12), known ? (LT ? glowM(hx(LT.glow)) : glowM(c.kind === 'stab' ? 0x4caf50 : 0x999999)) : toon(0x5a6474), [0, 0.045, 0]));
      const lab = labelSprite((i + 1) + (known ? ' ' + (c.kind === 'dose' ? (LT.glyph || '') + ' T' + c.tier : c.kind === 'stab' ? '✚ Stab' : '○ Dud') : ''), { w: 0.2 }); lab.position.set(0, 0.16, 0); g.add(lab); }); }
  drawTray(); G.players.forEach(tagFor); G.players.forEach(vialDraw);
  // a burst of glowing bubbles from a figure (shared look: the same colours as the crew's mutations)
  function burst(pid, col, n, big) { const S = seats.get(pid); if (!S) return; if (calm()) { S.flash = 0.6; return; } S.wob = big ? 1.6 : 1;
    for (let i = 0; i < n; i++) { const m = mesh(new T.SphereGeometry(0.012 + Math.random() * 0.012, 6, 5), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }), [(Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.12]); S.g.add(m); S.fx.push({ m, v: 0.15 + Math.random() * 0.25, t: 0, life: 0.8 + Math.random() * 0.7 }); } }
  // camera
  /* v0.240: the camera. Free look stays yours (drag or arrow keys). Cutaways only for big moments (a mutation, going Volatile, a dose
     fired at you, the winner), at most one every few seconds, eased, never during your own move; any input hands control straight
     back. Left alone for a few seconds it drifts gently toward whoever's up. Settings → Cutaways; with reduce motion, cuts are instant. */
  const CAM = { yaw: 0, pitch: 0.95, dist: 2.2, base: 2.2, tx: 0, ty: 0.12, tz: 0 }, CUT = { goal: null, from: null, t0: 0, dur: 0.8, hold: 0, back: null, last: -1e9, user: performance.now() };
  const cutMode = () => o.cutaways || 'big';
  function userCam() { CUT.user = performance.now(); if (CUT.goal || CUT.back) { CUT.goal = null; CUT.back = null; } }
  const angTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  function myMove() { const c = G.players[G.turn]; return !G.over && c && c.id === o.me; }
  function cutTo(pid, big, hold) { const m = cutMode(); if (m === 'off' || (!big && m !== 'every') || o.fast) return; const S = seats.get(pid); if (!S) return; const now = performance.now();
    if (myMove() && !(big === 'atme')) return; if (now - CUT.last < 3500) return; CUT.last = now;
    const save = CUT.back || { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, tx: CAM.tx, ty: CAM.ty, tz: CAM.tz }; const gp = S.g.position;
    const goal = { yaw: CAM.yaw + angTo(CAM.yaw, S.a + Math.PI / 2), pitch: 0.42, dist: 0.78, tx: gp.x * 0.9, ty: 0.18 + S.lift, tz: gp.z * 0.9 };
    CUT.from = { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, tx: CAM.tx, ty: CAM.ty, tz: CAM.tz }; CUT.goal = goal; CUT.t0 = now; CUT.dur = calm() ? 0 : 800; CUT.hold = now + (hold || 2200); CUT.back = save; }
  function camStep(dt) { const now = performance.now();
    if (CUT.goal) { const k = CUT.dur ? Math.min(1, (now - CUT.t0) / CUT.dur) : 1, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; for (const f in CUT.goal) CAM[f] = CUT.from[f] + (CUT.goal[f] - CUT.from[f]) * e;
      if (now > CUT.hold) { CUT.from = { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, tx: CAM.tx, ty: CAM.ty, tz: CAM.tz }; CUT.goal = CUT.back; CUT.back = null; CUT.t0 = now; CUT.dur = calm() ? 0 : 900; CUT.hold = Infinity; CUT.ret = true; return; }
      if (k >= 1 && CUT.ret) { CUT.goal = null; CUT.ret = false; } return; }
    if (cutMode() !== 'off' && !calm() && now - CUT.user > 5000 && !G.over) { const c = G.players[G.turn], S = c && seats.get(c.id); if (S) { const want = c.id === o.me ? 0 : S.a + Math.PI / 2, d = angTo(CAM.yaw, want); CAM.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 0.25); } } }
  function camUpdate() { const a = Math.PI / 2 + CAM.yaw, d = IR ? Math.min(CAM.dist, 2.1 / Math.max(0.2, Math.sin(CAM.pitch))) : CAM.dist;   /* in the room, stay under the ceiling */ cam.position.set(CAM.tx + Math.cos(a) * d * Math.cos(CAM.pitch), CAM.ty + 0.13 + Math.sin(CAM.pitch) * d, CAM.tz + Math.sin(a) * d * Math.cos(CAM.pitch)); cam.lookAt(CAM.tx, CAM.ty, CAM.tz); }
  let offX = 0; function size() { const w = host.clientWidth || 800, h = host.clientHeight || 600; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < 640 && o.inRoom ? 58 : 40; const pw = w > 640 ? Math.min(360, w * 0.46) + 16 : 0; offX = pw / 2; const oy = w > 640 ? 40 : Math.round(h * 0.25); if (pw || oy) cam.setViewOffset(w, h, offX, oy, w, h); else { cam.clearViewOffset(); } cam.updateProjectionMatrix(); CAM.base = w < 640 ? (o.inRoom ? 2.5 : 3.7) : 2.2; if (!CUT.goal) CAM.dist = CAM.base; offY0 = oy; }   // keep the table clear of the side panel and the player cards
  let offY0 = 0;
  // v0.240: in the Game Room the game is drawn over the room, and the room's camera follows ours
  const IR = o.inRoom, RM4 = IR ? new T.Matrix4().compose(new T.Vector3(IR.x, IR.y, IR.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), IR.rot || 0), new T.Vector3(IR.s, IR.s, IR.s)) : null, RQ0 = IR ? new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), IR.rot || 0) : null;
  function roomCam() { if (!RM4 || !IR.cam) return; const p0 = cam.position.clone().applyMatrix4(RM4), q0 = RQ0.clone().multiply(cam.quaternion); IR.cam({ pos: [p0.x, p0.y, p0.z], quat: [q0.x, q0.y, q0.z, q0.w], fov: cam.fov, offY: offY0, offX, near: true }); }
  size(); const ro = new ResizeObserver(size); ro.observe(host);
  let drag = null; cv.addEventListener('pointerdown', e => { cv.focus(); userCam(); drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) { if (e.pointerType === 'mouse') hoverTool(e); return; } userCam(); CAM.yaw += (e.clientX - drag.x) * 0.008; CAM.pitch = Math.max(0.2, Math.min(1.45, CAM.pitch + (e.clientY - drag.y) * 0.006)); drag.x = e.clientX; drag.y = e.clientY; });
  cv.addEventListener('pointerup', e => { if (drag && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) hoverTool(e, true); drag = null; });
  cv.addEventListener('pointerleave', () => { if (!tipEl.dataset.pin) tipEl.hidden = true; });
  cv.addEventListener('wheel', e => { userCam(); CAM.dist = Math.max(0.6, Math.min(4, CAM.dist * (e.deltaY > 0 ? 1.08 : 0.92))); e.preventDefault(); }, { passive: false });
  // v0.240: hover (or tap) a tool on the table: what it is and what it does
  const RC = new T.Raycaster(), MP = new T.Vector2(); let tipT = 0;
  function hoverTool(e, tap) { const rc = cv.getBoundingClientRect(); MP.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); RC.setFromCamera(MP, cam);
    const objs = []; for (const S of seats.values()) objs.push(S.tools); const hit = RC.intersectObjects(objs, true).find(h => h.object.userData.tool);
    if (!hit) { if (!tap) { if (!tipEl.dataset.pin) tipEl.hidden = true; } else { tipEl.hidden = true; delete tipEl.dataset.pin; } cv.style.cursor = ''; return; }
    const id = hit.object.userData.tool, T0 = H.tools.find(t => t.id === id) || {}, who = G.players.find(p => p.id === hit.object.userData.owner);
    tipEl.innerHTML = `<strong>${esc(T0.icon || '')} ${esc(HD.toolName(G, id))}</strong>${who ? ' <span class="muted">· ' + esc(who.id === o.me ? 'yours' : who.name + '’s') + '</span>' : ''}<br>${esc(T0.about || '')}`; tipEl.hidden = false; cv.style.cursor = 'help';
    const x = Math.min(rc.width - 240, Math.max(8, e.clientX - rc.left + 12)), y = Math.max(8, e.clientY - rc.top - 60); tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
    if (tap) { tipEl.dataset.pin = 1; clearTimeout(tipT); tipT = setTimeout(() => { tipEl.hidden = true; delete tipEl.dataset.pin; }, 4000); o.ui.announce(HD.toolName(G, id) + ': ' + (T0.about || '')); } }
  cv.addEventListener('keydown', e => { userCam(); if (e.key === 'ArrowLeft') CAM.yaw -= 0.15; else if (e.key === 'ArrowRight') CAM.yaw += 0.15; else if (e.key === 'ArrowUp') CAM.pitch = Math.min(1.45, CAM.pitch + 0.1); else if (e.key === 'ArrowDown') CAM.pitch = Math.max(0.2, CAM.pitch - 0.1); else return; e.preventDefault(); });
  // events: play them out one at a time
  const Q = []; let qBusy = false, qT = 0; const log = [];
  function caption(t) { capEl.textContent = t; capEl.classList.add('on'); clearTimeout(qT); qT = setTimeout(() => capEl.classList.remove('on'), 5000); }
  const SOUND = { dose: 'gulp', dud: 'thunk', stab: 'chime', gun: 'dart', volatile: 'klaxon', win: 'cheer', block: 'shield', sab: 'impact', tool: 'click', tray: 'click', power: 'ion', round: 'cam', hot: 'alert' };
  /* v0.240: every move plays as a short scene with a steady rhythm: who's up → the action → the result → a beat → next.
     Results pop up over the figure (+3 strain in red, Blocked, −2 in green), each kind of result has its own sound, canisters fly
     to whoever takes them, the dose gun's dart crosses the table, a siphon pulls the tool across. */
  const YOU = { takes: 'take', uses: 'use', swaps: 'swap', scans: 'scan', loads: 'load', puts: 'put', siphons: 'siphon', shakes: 'shake', freezes: 'freeze', gives: 'give', leeches: 'leech', is: 'are', has: 'have', walks: 'walk', copies: 'copy', goes: 'go', swipes: 'swipe' };
  const youFix = t => String(t).replace(/\bYou (\w+)\b/g, (m, v) => YOU[v] ? 'You ' + YOU[v] : m).replace(/\bYou’s\b/g, 'Your').replace(/\bYou the Monster\b/g, 'You, the Monster,');   // the rules text names everyone in the third person
  const PACES = [['relaxed', 'Relaxed', 1.4], ['normal', 'Normal', 1], ['quick', 'Quick', 0.65]], paceOf = () => { let v = 'relaxed'; try { v = localStorage.getItem('sm-hdpace') || 'relaxed'; } catch (e) {} return PACES.find(x => x[0] === v) || PACES[0]; };   // v0.260: a notch slower by default
  const BEAT = k => o.fast ? 0 : calm() ? Math.round(k * 0.4) : Math.round(k * paceOf()[2]);
  const flies = [], pops = []; let lastTurn = -1;
  function seatPos(pid, y) { const S = seats.get(pid); if (!S) return new T.Vector3(0, y || 0.15, 0); return new T.Vector3(S.g.position.x, (y || 0.15) + S.lift, S.g.position.z); }
  function fly(from, to, kind, col, ms) { if (calm() || o.fast) return; const g = new T.Group(); if (kind === 'can') { g.add(mesh(new T.CylinderGeometry(0.03, 0.03, 0.09, 10), toon(0x8a96a6))); g.add(mesh(new T.CylinderGeometry(0.032, 0.032, 0.03, 10), glowM(col || 0x7fd3ff))); }
    else if (kind === 'dart') { g.add(mesh(new T.ConeGeometry(0.012, 0.06, 6), glowM(0xff7a3a), [0, 0, 0], [Math.PI / 2, 0, 0])); }
    else { const fn = TOOLS3D[kind] || TOOLS3D.kit; fn(g); }
    g.position.copy(from); scene.add(g); flies.push({ g, from, to, t0: performance.now(), dur: ms || 600, arc: kind === 'dart' ? 0.04 : 0.22 }); }
  function pop(pid, text, col, big) { if (o.fast) return; const sp = labelSprite(text, { w: big ? 0.36 : 0.26, bg: '#000000c8', fg: col || '#ffffff' }); const P0 = seatPos(pid, 0.42); sp.position.copy(P0); scene.add(sp); pops.push({ sp, y0: P0.y, t0: performance.now(), life: calm() ? 1200 : 1600 }); }
  function overlay(cls, html, ms) { if (o.fast) return; const d = document.createElement('div'); d.className = 'hdov ' + cls; d.innerHTML = html; fxEl.appendChild(d); setTimeout(() => d.remove(), ms || 2000); return d; }
  function pump() { if (qBusy) return; const e = Q.shift(); if (!e) { refresh(); turnBeat(); return maybeNpc(); } qBusy = true; const me = o.me; let d = 100;
    if (e.t === 'text') { e.s = youFix(e.s); log.push(e.s); if (log.length > 60) log.shift(); caption(e.s); o.ui.announce(e.s); const k = e.k, who = e.who;
      if (k === 'dose' || k === 'stab' || k === 'dud' || (k === 'block' && !e.tool)) { if (e.fromTray !== false && who) fly(new T.Vector3(0, 0.12, 0), seatPos(who, 0.18), 'can', k === 'dose' ? hx((ML.types[e.type] || {}).glow) : k === 'stab' ? 0x4caf50 : 0x999999, 550); }
      const res = () => { if (k === 'dose') { pop(who, '+' + (e.gain != null ? e.gain : e.tier) + ' strain' + (e.clash ? ' · clash!' : ''), '#ff6a5a', e.gain >= 3); o.ui.sound('gulp'); if (e.gain >= 3) setTimeout(() => o.ui.sound('fizz'), 180);
          if (!e.stack && H.powers[e.type]) { const W = H.powers[e.type]; overlay('hdnewpow', `<div class="hdpowcard"><div class="hdpowg">${esc(HD.glyph(G, e.type))}</div><div><small>${esc((G.players.find(p => p.id === who) || {}).name || '')} · new power</small><strong>${esc(W.label)}</strong><span>${esc(W.about || '')}</span></div></div>`, 2600); } }
        else if (k === 'stab') pop(who, '−' + (e.n != null ? e.n : H.rules.stabRemoves) + ' strain', '#6be07a'), o.ui.sound('chime');
        else if (k === 'dud') pop(who, 'Dud', '#c0c8d0'), o.ui.sound('thunk');
        else if (k === 'block') pop(who, '🛡 Blocked', '#7fd3ff'), o.ui.sound('shield');
        else if (k === 'tool' && e.tool === 'stab') pop(who, '−' + (e.n || H.rules.stabRemoves) + ' strain', '#6be07a'), o.ui.sound('chime');
        else if (k === 'tool' && e.tool === 'gun' && e.at) { fly(seatPos(who, 0.2), seatPos(e.at, 0.2), 'dart', 0, 450); o.ui.sound('dart'); if (e.at === o.me) cutTo(e.at, 'atme', 1800); else if (cutMode() === 'every') cutTo(e.at, false); }
        else if ((k === 'tool' && e.tool === 'siphon' || k === 'sab' && e.tool === 'siphon' || k === 'power' && e.type === 'magnetic') && e.at) { fly(seatPos(e.at, 0.06), seatPos(who, 0.06), 'siphon', 0, 700); o.ui.sound('pull'); }
        else if (k === 'volatile') { o.ui.sound('klaxon'); setTimeout(() => o.ui.sound('roar'), 700); pop(who, '👹 VOLATILE', '#ff4a3a', true); overlay('hdpulse' + (calm() ? ' still' : ''), '', 2400); cutTo(who, true, 3000); }
        else if (k === 'win') { o.ui.sound('cheer'); podium(who); }
        else if (k === 'round') { o.ui.sound('cam'); overlay('hdround', `<span>Round ${G.round}</span>`, 1500); }
        else if (k && SOUND[k]) o.ui.sound(SOUND[k]);
        if (who && cutMode() === 'every' && k !== 'volatile' && k !== 'win' && !(k === 'tool' && e.tool === 'gun')) cutTo(who, false); };
      const flying = (k === 'dose' || k === 'stab' || k === 'dud' || k === 'block') && !calm() && !o.fast; if (flying) setTimeout(res, 520); else res();
      d = BEAT(k === 'volatile' ? 2600 : k === 'win' ? 2400 : k === 'round' ? 1400 : k === 'dose' ? 1700 : k === 'tray' ? 700 : 1200); }
    else if (e.t === 'peek') { if (e.who === me) { const s = 'Canister ' + (e.can + 1) + ': ' + e.see + '.'; log.push('🔎 (only you) ' + s); caption('🔎 ' + s); o.ui.announce('Only you see: ' + s); } }
    else if (e.t === 'mutate') { const p = G.players.find(x => x.id === e.who); if (p) { build(p); burst(e.who, hx((ML.types[e.type] || {}).glow), 16, false); cutTo(e.who, true, 2200); } d = BEAT(700); }
    else if (e.t === 'volatile') { const p = G.players.find(x => x.id === e.who); if (p) { build(p); burst(e.who, 0xff3030, 30, true); } d = BEAT(500); }
    else if (e.t === 'win') { burst(e.who, 0xffe060, 24, false); cutTo(e.who, true, 3200); }
    G.players.forEach(p => { tagFor(p); toolsFor(p); vialDraw(p); }); drawTray(); refresh();
    setTimeout(() => { qBusy = false; pump(); }, d); }
  function turnBeat() { if (G.over || G.turn === lastTurn) return; lastTurn = G.turn; const c = G.players[G.turn]; if (!c || o.fast) return; o.ui.sound(c.id === o.me ? 'turn' : 'click');
    overlay('hdturn', c.id === o.me ? '<span>Your turn</span>' : `<span>${esc(c.name)}${c.out ? ' (Monster)' : ''} is up</span>`, 1300); }
  function podium(pid) { const S = seats.get(pid); if (!S) return; const pd = mesh(new T.CylinderGeometry(0.07, 0.08, 0.06, 20), glowM(0xe0b040), [0, 0.03, 0]); S.g.add(pd); S.lift = 0.06; if (S.fig) S.fig.position.y = 0.06; S.tag.position.y += 0.06;
    if (!calm() && !o.fast) for (let i = 0; i < 40; i++) { const m = mesh(new T.BoxGeometry(0.012, 0.012, 0.002), new T.MeshBasicMaterial({ color: [0xffd84a, 0xff6a5a, 0x7fd3ff, 0x6be07a][i % 4], transparent: true }), [(Math.random() - 0.5) * 0.2, 0.5 + Math.random() * 0.2, (Math.random() - 0.5) * 0.2]); S.g.add(m); S.fx.push({ m, v: -0.12 - Math.random() * 0.15, t: 0, life: 2.4, spin: Math.random() * 6 }); }
    const w = G.players.find(p => p.id === pid), perks = w ? Object.keys(w.muts) : [];
    overlay('hdwin', `<div class="hdwincard"><div class="hdwint">🏆 ${esc(w ? (w.id === o.me ? 'You win!' : w.name + ' wins') : 'Winner')}</div>${perks.length ? `<div class="hdperks">${perks.map((t, i) => `<span style="animation-delay:${0.4 + i * 0.35}s">${esc(HD.glyph(G, t))} ${esc(H.powers[t].label)}</span>`).join('')}</div><small>${w && w.id === o.me ? 'Pick the one that lingers in the panel.' : 'One of these lingers when they walk out.'}</small>` : ''}</div>`, 4200); }
  function cardsDraw() { const cur = G.players[G.turn]; cardsEl.innerHTML = G.players.map(p => `<div class="hdpc${p === cur && !G.over ? ' on' : ''}${p.out ? ' out' : ''}${G.over && G.over.winner === p.id ? ' won' : ''}"><div class="hdpcn">${p.out ? '👹 ' : ''}${esc(p.id === o.me ? 'You' : p.name)}</div>
      <div class="hdpcs" aria-label="strain ${p.strain} of ${H.rules.volatileAt}"><span style="width:${Math.min(100, p.strain / H.rules.volatileAt * 100)}%"></span></div><div class="hdpcv">${p.strain}/${H.rules.volatileAt}${G.mode === 'research' ? ' · ' + p.pts + ' pts' : ''}${p.apron ? ' · 🦺' : ''}</div>
      <div class="hdpcp">${Object.keys(p.muts).map(t => `<span title="${esc(H.powers[t].label)}">${esc(HD.glyph(G, t))}</span>`).join('') || '<span class="muted">—</span>'}</div>
      <div class="hdpct">${p.tools.map(t => `<span title="${esc((H.tools.find(x => x.id === t) || {}).about || '')}">${esc(HD.toolName(G, t))}</span>`).join(', ') || '<span class="muted">no tools</span>'}</div></div>`).join(''); }
  function flush() { for (const e of HD.drain(G)) Q.push(e); pump(); }
  let npcT = 0; function maybeNpc() { clearTimeout(npcT); if (G.over) { if (!ended) { ended = true; if (o.onEnd) o.onEnd(G); refresh(); } return; } const p = G.players[G.turn]; if (!p.npc || p.remote) return;
    npcT = setTimeout(() => { if (!alive || G.over || G.players[G.turn] !== p || qBusy || Q.length) return; const a = HD.npcMove(G); if (a) doAct(a, true); }, o.fast ? 0 : (calm() ? 350 : Math.round((o.npcDelay || 900) * paceOf()[2]))); }
  let ended = false;
  function doAct(a, npc) { const er = HD.act(G, a); if (er) { if (!npc) o.ui.toast(er); return er; } if (o.send) o.send(a, G.log.length - 1); flush(); return ''; }
  function remoteAct(a) { const er = HD.act(G, a); if (!er) { if (o.onRemote) o.onRemote(a); flush(); } return er; }
  // the panel: everyone's state, and your moves as lists
  const PK = { mode: null, tool: null, power: null, first: null };
  function strainBar(p) { const n = H.rules.volatileAt; return '■'.repeat(Math.min(n, p.strain)) + '□'.repeat(Math.max(0, n - p.strain)); }
  function refresh() { if (!alive) return; const me = G.players.find(p => p.id === o.me), cur = G.players[G.turn], O = HD.options(G), mine = me && cur === me && !G.over && !qBusy && !Q.length;
    bar.innerHTML = `<strong>🧪 Hot Dose</strong><span class="muted"> · ${esc(H.modes[G.mode].label)} · round ${G.round}${G.mode === 'research' ? ' of ' + H.rules.roundLimit : ''}</span><span class="muted small" style="flex-basis:100%;order:9">Tray: ${esc(G.mix)}</span><span class="plturn">${G.over ? '🏆 ' + esc((G.players.find(p => p.id === G.over.winner) || {}).name) + ' wins' : cur === me ? 'Your turn' : esc(cur.name) + (cur.out ? ' (Monster)' : '') + '’s turn'}</span><button class="btn small" id="hdx">${PK.sure ? 'Leave? It counts as going Volatile' : '✕ Leave'}</button>`;
    bar.querySelector('#hdx').onclick = e => { if (!G.over && me && !me.out && !PK.sure) { PK.sure = true; e.target.textContent = 'Leave? It counts as going Volatile'; o.ui.announce('Leaving now counts as going Volatile. Press again to leave.'); return; } close(); };
    const who = G.players.map(p => `<li class="${p === cur && !G.over ? 'hdcur' : ''}"><strong>${p.out ? '👹 ' : ''}${esc(p.name)}</strong> <span aria-label="strain ${p.strain} of ${H.rules.volatileAt}" title="strain">${strainBar(p)} ${p.strain}/${H.rules.volatileAt}</span>${G.mode === 'research' ? ` · ${p.pts} pts` : ''}${p.apron ? ' · 🦺' : ''}${p.acid ? ' · acid +' + p.acid : ''}
      <br><span class="small muted">${Object.keys(p.muts).map(t => `${HD.glyph(G, t)} ${esc(H.powers[t].label)}${p.muts[t] > 1 ? ' ×' + p.muts[t] : ''}${p.uses[t] > 0 && H.powers[t].when !== 'turn' ? ' (' + p.uses[t] + ' left)' : ''}`).join(' · ') || 'No mutations yet'}${p.tools.length ? ' · tools: ' + (p === me ? p.tools.map(t => HD.toolName(G, t)).join(', ') : p.tools.length) : ''}</span></li>`).join('');
    let ctl = '';
    if (G.over) ctl = `<p><strong>🏆 ${esc(G.over.why)}.</strong></p>${o.pick && o.pick.list.length && !o.pick.done ? `<p>You won: pick the mutation that lingers when you walk out.</p><ul class="plain hdlist">${o.pick.list.map(t => `<li><button class="btn small" data-hdpick="${t}">${HD.glyph(G, t)} ${esc(H.powers[t].label)}</button></li>`).join('')}</ul>` : ''}${o.result ? `<p class="small">${esc(o.result)}</p>` : ''}${o.again ? '<button class="btn primary" id="hdagain">Another trial</button> ' : ''}<button class="btn" id="hdx2">Leave the table</button>`;
    else if (!me) ctl = '<p class="muted">You’re watching.</p>';
    else if (!mine) ctl = `<p class="muted">${qBusy || Q.length ? '…' : 'Waiting for ' + esc(cur.name) + '.'}</p>`;
    else if (PK.mode) { const back = '<button class="btn small" id="hdback">Back</button>';
      if (PK.mode === 'can' || PK.mode === 'can2' || PK.mode === 'dose' || PK.mode === 'extra') ctl = `<p>${PK.mode === 'can2' ? 'Swap it with which canister?' : PK.mode === 'dose' ? (G.gunAt ? 'Which canister goes in the dose gun (at ' + esc(G.players.find(p => p.id === G.gunAt).name) + ')?' : 'Which canister do you take?') : PK.mode === 'extra' ? 'Which canister for your extra dose?' : 'Which canister?'}</p><ul class="plain hdlist">${G.tray.map((c, i) => `<li><button class="btn small" data-hdcan="${i}"${PK.mode === 'can2' && i === PK.first ? ' disabled' : ''}>Canister ${i + 1}${me.seen[c.uid] ? ' — ' + esc(HD.canDesc(G, c)) : ''}</button></li>`).join('')}</ul>${back}`;
      else if (PK.mode === 'rival') ctl = `<p>Which rival?</p><ul class="plain hdlist">${O.rivals.map(id => { const q = G.players.find(p => p.id === id); return `<li><button class="btn small" data-hdriv="${esc(id)}">${esc(q.name)} (${q.strain}/${H.rules.volatileAt}, ${q.tools.length} tools)</button></li>`; }).join('')}</ul>${back}`;
      else if (PK.mode === 'type') { const q = G.players.find(p => p.id === PK.at); ctl = `<p>Copy which of ${esc(q.name)}’s powers?</p><ul class="plain hdlist">${Object.keys(q.muts).map(t => `<li><button class="btn small" data-hdtype="${t}">${HD.glyph(G, t)} ${esc(H.powers[t].label)}: ${esc(H.powers[t].about)}</button></li>`).join('')}</ul>${back}`; }
      else if (PK.mode === 'sab') ctl = `<p>Steal from whom?</p><ul class="plain hdlist">${O.rivals.map(id => `<li><button class="btn small" data-hdsab="${esc(id)}">${esc(G.players.find(p => p.id === id).name)}</button></li>`).join('')}</ul>${back}`; }
    else if (O.stage === 'monster') ctl = `<p>👹 You’re a Monster. ${O.canSab ? 'Sabotage once this round:' : 'You’ve done your sabotage this round.'}</p><div class="row" style="gap:6px;flex-wrap:wrap">${O.canSab && O.rivals.length ? '<button class="btn" id="hdsteal">Steal and smash a tool</button>' : ''}${O.canSab ? '<button class="btn" id="hdshake">Shake the tray</button>' : ''}<button class="btn" id="hdpass">Pass</button></div>`;
    else if (O.stage === 'after') ctl = `<p>You can push your luck: an extra dose is worth +${H.rules.points.extraDose} point on top.</p><div class="row" style="gap:6px"><button class="btn" id="hdextra"${O.extra ? '' : ' disabled'}>Take an extra dose</button><button class="btn primary" id="hdend">End my turn</button></div>`;
    else ctl = `<p class="small" style="margin:0 0 4px">Use up to ${O.toolsLeft} more tool${O.toolsLeft === 1 ? '' : 's'}, then take a dose${G.gunAt ? ' (the dose gun is aimed at ' + esc(G.players.find(p => p.id === G.gunAt).name) + ')' : ''}.</p>
      ${O.tools.length ? `<ul class="plain hdlist">${O.tools.map(t => `<li><button class="btn small" data-hdtool="${t.i}"${O.toolsLeft > 0 ? '' : ' disabled'} title="${esc(t.about)}">${t.icon} ${esc(t.label)}</button> <span class="small muted">${esc(t.about)}</span></li>`).join('')}</ul>` : '<p class="small muted">No tools in hand.</p>'}
      ${O.powers.length ? `<ul class="plain hdlist">${O.powers.map(w => `<li><button class="btn small" data-hdpow="${w.type}">${HD.glyph(G, w.type)} ${esc(w.label)}</button> <span class="small muted">${esc(w.about)}</span></li>`).join('')}</ul>` : ''}
      <button class="btn primary" id="hddose">${G.gunAt ? '🔫 Fire a dose' : '🧪 Take a dose'}</button>`;
    cardsDraw(); panel.innerHTML = `<details class="hdwho"><summary>At the table (details)</summary><ul class="plain">${who}</ul></details><div class="hdctl">${ctl}</div><p style="margin:4px 0"><button class="btn small" id="hdpace" title="How fast moves play out">⏱ Pace: ${paceOf()[1]}</button></p><details class="hdlog"${logOpen() ? ' open' : ''}><summary>What happened</summary><ol class="small" reversed>${log.slice(-20).reverse().map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`; { const lg = panel.querySelector('.hdlog'); if (lg) lg.ontoggle = () => setLogOpen(lg.open); const pb = panel.querySelector('#hdpace'); if (pb) pb.onclick = () => { const i = PACES.indexOf(paceOf()), nx = PACES[(i + 1) % PACES.length]; try { localStorage.setItem('sm-hdpace', nx[0]); } catch (e) {} pb.textContent = '⏱ Pace: ' + nx[1]; }; }
    wire(me, O); }
  function wire(me, O) { const q = s => panel.querySelector(s), all = (s, f) => panel.querySelectorAll(s).forEach(f);
    const go = a => { PK.mode = null; PK.tool = null; PK.power = null; PK.first = null; doAct(a); refresh(); };
    if (q('#hdagain')) q('#hdagain').onclick = () => o.again();
    all('[data-hdpick]', b => b.onclick = () => { o.pick.done = true; o.pick.on(b.dataset.hdpick); refresh(); });
    if (q('#hdx2')) q('#hdx2').onclick = () => close();
    if (q('#hdback')) q('#hdback').onclick = () => { PK.mode = null; refresh(); };
    if (q('#hddose')) q('#hddose').onclick = () => { PK.mode = 'dose'; refresh(); focusFirst(); };
    if (q('#hdextra')) q('#hdextra').onclick = () => { PK.mode = 'extra'; refresh(); focusFirst(); };
    if (q('#hdend')) q('#hdend').onclick = () => go({ k: 'end' });
    if (q('#hdpass')) q('#hdpass').onclick = () => go({ k: 'pass' });
    if (q('#hdshake')) q('#hdshake').onclick = () => go({ k: 'sab', what: 'shake' });
    if (q('#hdsteal')) q('#hdsteal').onclick = () => { PK.mode = 'sab'; refresh(); focusFirst(); };
    all('[data-hdsab]', b => b.onclick = () => go({ k: 'sab', what: 'steal', at: b.dataset.hdsab }));
    all('[data-hdtool]', b => b.onclick = () => { const i = +b.dataset.hdtool, T0 = H.tools.find(t => t.id === me.tools[i]); PK.tool = i; PK.power = null;
      if (T0.target === 'none') return go({ k: 'tool', i }); PK.mode = T0.target === 'rival' ? 'rival' : 'can'; refresh(); focusFirst(); });
    all('[data-hdpow]', b => b.onclick = () => { const W = H.powers[b.dataset.hdpow]; PK.power = b.dataset.hdpow; PK.tool = null; PK.mode = W.target === 'can' ? 'can' : 'rival'; refresh(); focusFirst(); });
    all('[data-hdcan]', b => b.onclick = () => { const i = +b.dataset.hdcan;
      if (PK.mode === 'dose') return go({ k: 'dose', can: i }); if (PK.mode === 'extra') return go({ k: 'extra', can: i });
      if (PK.power) return go({ k: 'power', type: PK.power, can: i });
      const id = me.tools[PK.tool]; if (id === 'tongs' && PK.mode === 'can') { PK.first = i; PK.mode = 'can2'; refresh(); return focusFirst(); } if (id === 'tongs') return go({ k: 'tool', i: PK.tool, can: PK.first, can2: i }); go({ k: 'tool', i: PK.tool, can: i }); });
    all('[data-hdriv]', b => b.onclick = () => { const at = b.dataset.hdriv; if (PK.power) return go({ k: 'power', type: PK.power, at }); const id = me.tools[PK.tool]; if (id === 'sample') { PK.at = at; PK.mode = 'type'; refresh(); return focusFirst(); } go({ k: 'tool', i: PK.tool, at }); });
    all('[data-hdtype]', b => b.onclick = () => go({ k: 'tool', i: PK.tool, at: PK.at, type: b.dataset.hdtype })); }
  function focusFirst() { const b = panel.querySelector('.hdctl button:not([disabled])'); if (b) b.focus(); }
  // loop
  let alive = true, last = performance.now();
  function frame(now) { if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now, t = now / 1000;
    for (const [id, S] of seats) { if (S.fig) { root.V3D.mutAnim(S.fig, t, id.length); const p = G.players.find(x => x.id === id); const base = FIG * (p && p.out ? 1.35 : 1);
        if (S.wob > 0) { S.wob = Math.max(0, S.wob - dt * 1.2); const k = 1 + Math.sin(t * 24) * 0.08 * S.wob + 0.1 * S.wob; S.fig.scale.set(base * (2 - k), base * k, base * (2 - k)); } else S.fig.scale.setScalar(base);
        if (S.monster && !calm()) S.fig.rotation.y = Math.sin(t * 2 + id.length) * 0.15; }
      for (let i = S.fx.length - 1; i >= 0; i--) { const F = S.fx[i]; F.t += dt; F.m.position.y += F.v * dt; if (F.spin) F.m.rotation.z += F.spin * dt; F.m.material.opacity = Math.max(0, 0.9 * (1 - F.t / F.life)); if (F.t >= F.life) { S.g.remove(F.m); S.fx.splice(i, 1); } } }
    if (!calm()) cans.children.forEach((g, i) => { g.position.y = Math.sin(t * 1.5 + i) * 0.004; });
    const nowp = performance.now();
    for (let i = flies.length - 1; i >= 0; i--) { const F = flies[i], k = Math.min(1, (nowp - F.t0) / F.dur); F.g.position.lerpVectors(F.from, F.to, k); F.g.position.y += Math.sin(k * Math.PI) * F.arc; if (F.to.x !== F.from.x || F.to.z !== F.from.z) F.g.lookAt(F.to.x, F.g.position.y, F.to.z); if (k >= 1) { scene.remove(F.g); flies.splice(i, 1); } }
    for (let i = pops.length - 1; i >= 0; i--) { const P0 = pops[i], k = (nowp - P0.t0) / P0.life; P0.sp.position.y = P0.y0 + (calm() ? 0 : k * 0.16); P0.sp.material.opacity = k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3); if (k >= 1) { scene.remove(P0.sp); pops.splice(i, 1); } }
    for (const p of G.players) { const S = seats.get(p.id); if (!S) continue; const hot = !p.out && p.strain >= H.rules.volatileAt - 2; S.vial.position.x = 0.11 + (hot && !calm() ? Math.sin(t * 40 + p.id.length) * 0.004 : 0); S.vial.position.y = 0.24 + S.lift; }
    { const meP = G.players.find(p => p.id === o.me); if (meP && !meP.out && !G.over && meP.strain >= H.rules.volatileAt - 2 && nowp - (frame.hb || 0) > (meP.strain >= H.rules.volatileAt - 1 ? 900 : 1300)) { frame.hb = nowp; o.ui.sound('heartbeat'); } }
    camStep(dt); camUpdate(); r.render(scene, cam); roomCam(); }
  let t = 0; requestAnimationFrame(frame); cv.focus(); flush(); refresh();
  function close() { if (!alive) return; if (G.over && !ended) { ended = true; if (o.onEnd) o.onEnd(G); }   /* left while the last scenes were still playing: the trial still counts as finished */ alive = false; clearTimeout(npcT); if (IR && IR.cam) IR.cam(null); ro.disconnect(); try { r.dispose(); r.forceContextLoss(); } catch (e) {} el.remove(); if (o.onLeave) o.onLeave(G, ended); }
  return { close, G, refresh, remoteAct, camDebug: () => ({ CAM: Object.assign({}, CAM), cut: !!CUT.goal, seats: [...seats].map(([id, S]) => ({ id, a: S.a, x: S.g.position.x, z: S.g.position.z })), cam: cam.position.toArray() }), cutTo, act: a => doAct(a), state: () => ({ busy: qBusy || Q.length > 0, turn: G.players[G.turn].id, over: !!G.over, stage: G.stage }) };
}
root.HDUI = { open, TOOLS3D };
})(typeof window !== 'undefined' ? window : globalThis);
