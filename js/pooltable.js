/* SPACED: Manifest — the pool table screen (v0.217). A 3D table you can look at from anywhere: behind the cue, straight down,
   or orbiting. A full guide line (where the cue ball meets the first ball, where each goes after). Three ways to set power:
   pull back and let go (the default), a swinging meter (a real timing challenge, with a speed setting), or an exact slider
   with a Shoot button (no timing at all). Spin from a cue-ball face; lift the cue for a jump shot. Suggested shots as a list
   with Aim buttons. The physics and rules are js/pool.js. Reduce motion jumps to where the balls stop. */
(function (root) {
'use strict';
const T = root.THREE;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const BALLC = { 1: '#f2c40c', 2: '#1f4fd8', 3: '#d8261f', 4: '#6a2aa8', 5: '#f2781a', 6: '#1f8a3a', 7: '#7a1f1f', 8: '#111111', 9: '#f2c40c', 10: '#1f4fd8', 11: '#d8261f', 12: '#6a2aa8', 13: '#f2781a', 14: '#1f8a3a', 15: '#7a1f1f' };
function ballTex(n, neon) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); const col = BALLC[n] || '#ffffff';
  if (n === 0) { x.fillStyle = neon ? '#e8fffa' : '#f8f6ee'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#d02020'; x.beginPath(); x.arc(32, 32, 4, 0, 7); x.fill(); x.beginPath(); x.arc(96, 32, 4, 0, 7); x.fill(); }
  else if (n > 8) { x.fillStyle = '#f8f6ee'; x.fillRect(0, 0, 128, 64); x.fillStyle = col; x.fillRect(0, 16, 128, 32); }
  else { x.fillStyle = col; x.fillRect(0, 0, 128, 64); }
  if (n > 0) for (const cx of [32, 96]) { x.fillStyle = '#f8f6ee'; x.beginPath(); x.arc(cx, 32, 11, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 14px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), cx, 33); }
  const t = new T.CanvasTexture(c); return t; }
function open(o) {   // o: { host, G (from POOL.newGame), me (player id), names, npcSkill(id), settings: { power: 'pull'|'meter'|'exact', meterSpeed }, ui: { announce, sound, toast }, onShot(G, res), onEnd(G), onLeave(G), sendShot (fleet) }
  const P = root.POOL, TB = P.TB, HL = TB.L / 2, HW = TB.W / 2, G = o.G, space = G.game === 'space';
  const el = document.createElement('div'); el.className = 'plview'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', P.GAMES[G.game].label); o.host.appendChild(el);
  el.innerHTML = `<div class="plhost"></div><div class="plhud"></div><div class="plcap" role="status" aria-live="polite"></div>`;
  const host = el.querySelector('.plhost'), hudEl = el.querySelector('.plhud');
  const cv = document.createElement('canvas'); cv.className = 'plcanvas'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'The pool table. Arrow keys aim; Shift with arrows for fine aim.'); host.appendChild(cv);
  let offY = -1;
  if (o.inRoom) el.classList.add('plroom');
  let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: !!o.inRoom }); } catch (e) { el.remove(); o.ui.toast('This device can’t show the table.'); return null; }
  r.setPixelRatio(root.GFXPR ? root.GFXPR() : Math.min(2, root.devicePixelRatio || 1)); r.setClearColor(space ? 0x0a0418 : 0x0b0d12, o.inRoom ? 0 : 1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.01, 50); scene.add(new T.HemisphereLight(0xffffff, 0x303030, space ? 0.6 : 1.0)); const L1 = new T.DirectionalLight(0xffffff, space ? 0.5 : 0.8); L1.position.set(0.5, 3, 1); scene.add(L1);
  const toon = c => root.LOOK.lam(c), basic = (c, op) => new T.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op });
  // the table
  { const felt = new T.Mesh(new T.BoxGeometry(TB.L + 0.02, 0.04, TB.W + 0.02), toon(space ? 0x14062e : 0x1f6a3a)); felt.position.y = -0.02; scene.add(felt);
    const rail = toon(space ? 0x2a0a4a : 0x4a2a16), cush = toon(space ? 0x3a1a7a : 0x1a5a30);
    for (const [w, d, x, z] of [[TB.L + 0.24, 0.12, 0, HW + 0.06], [TB.L + 0.24, 0.12, 0, -HW - 0.06], [0.12, TB.W, HL + 0.06, 0], [0.12, TB.W, -HL - 0.06, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, 0.06, d), rail); m.position.set(x, 0.03, z); scene.add(m); }
    for (const [w, d, x, z] of [[TB.L, 0.025, 0, HW + 0.012], [TB.L, 0.025, 0, -HW - 0.012], [0.025, TB.W, HL + 0.012, 0], [0.025, TB.W, -HL - 0.012, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, 0.04, d), cush); m.position.set(x, 0.02, z); scene.add(m); }
    for (const Pk of P.POCKETS) { const m = new T.Mesh(new T.CylinderGeometry(Pk.r, Pk.r, 0.05, 20), basic(0x000000)); m.position.set(Pk.x, 0.005, Pk.y); scene.add(m); }
    if (space) for (let i = 0; i < 4; i++) { const ln = new T.Mesh(new T.BoxGeometry(TB.L, 0.002, 0.006), basic([0xff2aa0, 0x2affd0, 0xffe02a, 0x7a2aff][i], 0.6)); ln.position.set(0, 0.001, -HW + (i + 1) * TB.W / 5); scene.add(ln); }
    if (!o.inRoom) { const floor = new T.Mesh(new T.PlaneGeometry(12, 12), toon(space ? 0x0a0418 : 0x14161c)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.8; scene.add(floor); }
    const body = new T.Mesh(new T.BoxGeometry(TB.L + 0.24, 0.16, TB.W + 0.24), rail); body.position.y = -0.1; scene.add(body);   // the table's body and legs (in the room, it stands on the room's floor)
    for (const [lx, lz] of [[-HL, -HW], [HL, -HW], [-HL, HW], [HL, HW]]) { const lg = new T.Mesh(new T.BoxGeometry(0.09, 0.62, 0.09), rail); lg.position.set(lx, -0.49, lz); scene.add(lg); } }
  const BG = new T.SphereGeometry(TB.R, 20, 14), meshes = new Map();
  function ballMesh(b) { let m; if (b.kind === 'bottle') { m = new T.Group(); const body = new T.Mesh(new T.CylinderGeometry(TB.R * 0.7, TB.R * 0.85, TB.R * 3.2, 12), basic(0x7affea, 0.75)); body.position.y = TB.R * 0.6; m.add(body); const glowM = new T.Mesh(new T.SphereGeometry(TB.R * 1.4, 10, 8), basic(0x7affea, 0.18)); glowM.position.y = TB.R * 0.6; m.add(glowM); }
    else m = new T.Mesh(BG, new T.MeshStandardMaterial({ roughness: 0.18, metalness: 0.02, map: ballTex(b.n, space), emissive: space ? new T.Color(BALLC[b.n] || '#ffffff').multiplyScalar(0.35) : 0x000000 })); scene.add(m); meshes.set(b.n, m); return m; }
  function place(balls) { for (const b of balls) { const m = meshes.get(b.n) || ballMesh(b); m.visible = !b.pocketed; m.position.set(b.x, TB.R + (b.z || 0), b.y); } }
  // the cue and the guide
  const cue = new T.Group(); { const stick = new T.Mesh(new T.CylinderGeometry(0.006, 0.012, 1.45, 10), toon(0xc8a060)); stick.rotation.z = Math.PI / 2; stick.position.x = -0.75; cue.add(stick); const tip = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.02, 8), toon(0x3a6ad0)); tip.rotation.z = Math.PI / 2; tip.position.x = -0.03; cue.add(tip); } scene.add(cue);
  const lineM = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), lineO = new T.LineBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.8 }), lineC = new T.LineBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.6 });
  const gl1 = new T.Line(new T.BufferGeometry(), lineM), gl2 = new T.Line(new T.BufferGeometry(), lineO), gl3 = new T.Line(new T.BufferGeometry(), lineC); scene.add(gl1, gl2, gl3);
  const ghostM = new T.Mesh(new T.RingGeometry(TB.R * 0.9, TB.R, 24), basic(0xffffff, 0.8)); ghostM.rotation.x = -Math.PI / 2; scene.add(ghostM);
  const setLine = (ln, pts) => { ln.geometry.dispose(); ln.geometry = new T.BufferGeometry().setFromPoints(pts.map(p => new T.Vector3(p[0], TB.R, p[1]))); };
  // state
  const RAX = new T.Vector3(), RQ = new T.Quaternion();
  const ST = { q: [], ang: 0, power: 0.5, tipX: 0, tipY: 0, elev: 0, cam: 'aim', yaw: 0, pitch: 0.35, dist: 1.2, anim: null, busy: false, placing: false, meter: null, pull: null, style: (o.settings && o.settings.power) || 'pull', meterSpeed: (o.settings && o.settings.meterSpeed) || 1 };
  const meP = () => G.players[G.turn], myTurn = () => !G.over && meP().id === o.me && !ST.busy;
  function suggest() { const L = P.shots(G.balls, b => P.legalFor(G, b)); return L; }
  function aimDefault() { const c = G.balls.find(b => b.n === 0); const L = suggest(); if (L.length) { ST.ang = Math.atan2(L[0].dy, L[0].dx); ST.power = Math.round(L[0].power * 100) / 100; } else { const t = G.balls.filter(b => !b.pocketed && P.legalFor(G, b))[0]; if (t && c) ST.ang = Math.atan2(t.y - c.y, t.x - c.x); } ST.yaw = ST.ang; }
  function shotObj() { return { dx: Math.cos(ST.ang), dy: Math.sin(ST.ang), power: ST.power, tipX: ST.tipX, tipY: ST.tipY, elev: ST.elev }; }
  function drawGuide() { const c = G.balls.find(b => b.n === 0); const show = myTurn() && !ST.anim && c && !c.pocketed && !ST.placing; for (const x of [gl1, gl2, gl3, ghostM, cue]) x.visible = show || x === cue;
    if (!c || c.pocketed) { cue.visible = false; return; } const ux = Math.cos(ST.ang), uy = Math.sin(ST.ang); cue.position.set(c.x, TB.R + 0.01 + ST.elev * 0.04, c.y); cue.rotation.set(0, -ST.ang, ST.elev * 0.5); cue.visible = !ST.anim && !G.over;
    if (ST.pull) cue.position.x -= ux * ST.power * 0.12, cue.position.z -= uy * ST.power * 0.12;
    if (!show) return; const g = P.guide(G.balls, ux, uy); if (!g) return; setLine(gl1, [[c.x, c.y], [g.x, g.y]]); ghostM.position.set(g.x, 0.002, g.y); ghostM.visible = !!g.hit;
    if (g.hit != null) { const ob = G.balls.find(b => b.n === g.hit); setLine(gl2, [[ob.x, ob.y], [ob.x + g.ox * 0.6, ob.y + g.oy * 0.6]]); setLine(gl3, [[g.x, g.y], [g.x + g.cx * 0.35, g.y + g.cy * 0.35]]); gl2.visible = true; gl3.visible = true; } else { gl2.visible = gl3.visible = false; } }
  // camera
  function size() { const rc = host.getBoundingClientRect(); const w = Math.max(50, rc.width), h = Math.max(50, rc.height); r.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); offY = -1; }
  size(); const ro = new ResizeObserver(size); ro.observe(host);
  function camUpdate() { const c = G.balls.find(b => b.n === 0) || { x: 0, y: 0 };
    if (ST.cam === 'top') { const fit = Math.max(TB.L / cam.aspect, TB.W) * 1.15 / (2 * Math.tan(21 * Math.PI / 180)); cam.position.set(0, fit, 0.0001); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.up.set(0, 1, 0); return; }
    if (ST.cam === 'aim' && !ST.anim) ST.yaw = ST.ang; const tx = ST.cam === 'aim' && !ST.anim ? c.x : 0, tz = ST.cam === 'aim' && !ST.anim ? c.y : 0, dist = ST.cam === 'aim' ? ST.dist : ST.dist * 2.2, pitch = ST.cam === 'aim' ? ST.pitch : Math.max(0.3, ST.pitch + 0.25);
    cam.position.set(tx - Math.cos(ST.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist + 0.05, tz - Math.sin(ST.yaw) * Math.cos(pitch) * dist); cam.lookAt(tx + Math.cos(ST.yaw) * 0.3, 0, tz + Math.sin(ST.yaw) * 0.3); }
  // input: drag aims (or orbits), pull back for power, place the cue ball when it's in hand
  let drag = null; const ray = new T.Raycaster();
  function tableAt(e) { const rc = cv.getBoundingClientRect(), v2 = new T.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); ray.setFromCamera(v2, cam); const pt = new T.Vector3(); return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -TB.R), pt) ? pt : null; }
  cv.addEventListener('pointerdown', e => { cv.focus(); cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, moved: 0, pullMode: ST.style === 'pull' && myTurn() && !ST.placing && e.button === 0 && (e.shiftKey || e.pointerType !== 'mouse' ? false : true) };
    if (ST.placing && myTurn()) { const pt = tableAt(e); if (pt) { const c = G.balls.find(b => b.n === 0); c.x = Math.max(-HL + TB.R, Math.min(HL - TB.R, pt.x)); c.y = Math.max(-HW + TB.R, Math.min(HW - TB.R, pt.z)); c.pocketed = false; place(G.balls); } } });
  cv.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (ST.placing && myTurn()) { const pt = tableAt(e); if (pt) { const c = G.balls.find(b => b.n === 0); c.x = Math.max(-HL + TB.R, Math.min(HL - TB.R, pt.x)); c.y = Math.max(-HW + TB.R, Math.min(HW - TB.R, pt.z)); place(G.balls); } return; }
    if (ST.cam === 'orbit' || !myTurn()) { ST.yaw += dx * 0.008; ST.pitch = Math.max(0.08, Math.min(1.4, ST.pitch + dy * 0.004)); return; }
    if (drag.pullMode && drag.y - drag.y0 > 12 && Math.abs(dy) >= Math.abs(dx) * 0.5) { ST.pull = true; ST.power = Math.max(0.03, Math.min(1, (drag.y - drag.y0) / 240)); hudPower(); return; }
    ST.ang += dx * (e.shiftKey ? 0.0006 : 0.004); hudPower(); });
  cv.addEventListener('pointerup', () => { if (ST.pull && myTurn()) { ST.pull = false; shoot(); } ST.pull = false; drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); ST.dist = Math.max(0.35, Math.min(3, ST.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  function onKey(e) { if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && document.activeElement.type !== 'range') return; if (!el.isConnected) return; const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { if (!myTurn()) return; e.preventDefault(); e.stopPropagation(); ST.ang += (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.002 : 0.02); hudPower(); return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { if (!myTurn()) return; e.preventDefault(); e.stopPropagation(); ST.power = Math.max(0.03, Math.min(1, ST.power + (k === 'ArrowUp' ? 0.02 : -0.02))); hudPower(); return; }
    if ((k === ' ' || k === 'Enter') && e.target === cv && myTurn()) { e.preventDefault(); e.stopPropagation(); if (ST.style === 'meter') meterTap(); else shoot(); } }
  root.addEventListener('keydown', onKey, true);
  // power styles
  function meterTap() { if (!myTurn()) return; if (!ST.meter) { ST.meter = { t0: performance.now() }; hud(); return; } const p = meterVal(); ST.meter = null; ST.power = p; shoot(); }
  function meterVal() { if (!ST.meter) return ST.power; const t = (performance.now() - ST.meter.t0) / 1000 * 0.9 * ST.meterSpeed; return Math.max(0.03, Math.abs(((t % 2) + 2) % 2 - 1) * -1 + 1); }
  // shots
  function shoot(sh) { if (!sh && !myTurn()) return; const hand = G.inHand || ST.placing; if (ST.placing) { const c = G.balls.find(b => b.n === 0); const er = P.placeCue(G, c.x, c.y); if (er) return o.ui.toast(er); ST.placing = false; }
    sh = sh || shotObj(); ST.busy = true; o.ui.sound('click'); const who = meP(); { const q6 = x => x == null ? x : Math.round(x * 1e6) / 1e6, c0 = G.balls.find(b => b.n === 0); sh = { dx: q6(sh.dx), dy: q6(sh.dy), power: q6(sh.power), tipX: q6(sh.tipX || 0), tipY: q6(sh.tipY || 0), elev: q6(sh.elev || 0) };   // short numbers every device reads the same
      if (hand) { c0.x = q6(c0.x); c0.y = q6(c0.y); sh.cx = c0.x; sh.cy = c0.y; } }   // ball in hand: where it went, so fleet copies place it exactly
    const res = P.play(G, sh); if (o.sendShot && who.id === o.me) o.sendShot(sh); if (o.logShot) o.logShot(sh, who.id);
    ST.anim = { frames: res.frames, i: 0, res, who }; if (calm()) ST.anim.i = res.frames.length - 1; hud(); }
  const STATS = {}; const stat = id => STATS[id] || (STATS[id] = { shots: 0, sunk: 0, fouls: 0, run: 0, best: 0 });
  function afterShot(res, who) { ST.anim = null; ST.busy = false; place(G.balls);
    { const s0 = stat(who.id), n = (res.sunk || []).length; s0.shots++; s0.sunk += n; if (res.foul) s0.fouls++; if (n && !res.foul) { s0.run += n; s0.best = Math.max(s0.best, s0.run); } else s0.run = 0; }   // v0.228: for the finish card const lines = res.lines.length ? res.lines.join(' ') : who.name + (res.ev.some(e => e.k === 'hit' && e.a === 0) ? (who.name === 'You' ? ' leave it there.' : ' leaves it there.') : (who.name === 'You' ? ' miss everything.' : ' misses everything.')); caption(lines); o.ui.announce(lines); if (o.onShot) o.onShot(G, res);
    if (G.over) { caption('🏆 ' + (G.players.find(p => p.id === G.over.winner) || {}).name + ' wins: ' + G.over.why + '.'); o.ui.announce('Game over. ' + G.over.why + '.'); if (o.onEnd) o.onEnd(G); hud(); finishCard(); return; }
    if (G.inHand && meP().id === o.me) { ST.placing = true; caption('Ball in hand: drag the cue ball where you want it, then shoot.'); }
    else if (G.inHand && !meP().remote) { const c = G.balls.find(b => b.n === 0); for (const [x, y] of [[-HL / 2, 0], [-HL / 2, 0.2], [-HL / 2, -0.2], [0, 0], [-HL / 3, 0.35]]) if (!P.placeCue(G, x, y)) break; place(G.balls); }
    aimDefault(); hud(); if (ST.q.length) { const nx = ST.q.shift(); setTimeout(() => remoteShot(nx), 250); } else npcTurn(); }
  function finishCard() {   // v0.228: who won and how, everyone's numbers, and the next move
    const w = G.players.find(p => p.id === G.over.winner) || {}, mine = w.id === o.me, box = document.createElement('div'); box.className = 'plend'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'plendh');
    box.innerHTML = `<div class="plendin${mine ? ' win' : ''}"><div class="plendbig" aria-hidden="true">${mine ? '🏆' : '🎱'}</div><h2 id="plendh" tabindex="-1">${mine ? 'You win!' : esc(w.name || 'Someone') + ' wins'}</h2><p>${esc(G.over.why)}.</p>
      <table class="plendt"><thead><tr><th scope="col">Player</th><th scope="col">Shots</th><th scope="col">Sunk</th><th scope="col">Fouls</th><th scope="col">Best run</th></tr></thead><tbody>${G.players.map(p => { const x = stat(p.id); return `<tr${p.id === w.id ? ' class="w"' : ''}><th scope="row">${p.id === w.id ? '🏆 ' : ''}${esc(p.name)}</th><td>${x.shots}</td><td>${x.sunk}</td><td>${x.fouls}</td><td>${x.best}</td></tr>`; }).join('')}</tbody></table>
      <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px">${o.again ? '<button class="btn primary" id="plre">🔁 Rematch</button>' : ''}<button class="btn" id="plview">Look at the table</button><button class="btn" id="plout">Leave the table</button></div></div>`;
    el.appendChild(box); o.ui.sound(mine ? 'cheer' : 'click');
    if (!calm() && mine) for (let i = 0; i < 24; i++) { const c = document.createElement('i'); c.className = 'plconf'; c.style.left = (Math.random() * 100) + '%'; c.style.animationDelay = (Math.random() * 0.6) + 's'; c.style.background = ['#ffd84a', '#7fd3ff', '#ff6b6b', '#7ed9a0'][i % 4]; box.appendChild(c); }
    const re = box.querySelector('#plre'); if (re) re.onclick = () => o.again(); box.querySelector('#plview').onclick = () => box.remove(); box.querySelector('#plout').onclick = () => close(); box.querySelector('#plendh').focus(); }
  function npcTurn() { const p = meP(); if (G.over || p.id === o.me || p.remote) return; ST.busy = true; hud(); setTimeout(() => { ST.busy = false; const sh = P.npcShot(G, o.npcSkill ? o.npcSkill(p.id) : 0.6); ST.ang = Math.atan2(sh.dy, sh.dx); ST.busy = false; shoot(sh); }, calm() ? 300 : 1100); }
  function remoteShot(sh) { if (G.over) return; if (ST.busy || ST.anim) { ST.q.push(sh); return; } if (!meP().remote) return;   // v0.218: fleet shots arrive in order; one at a time
    if (G.inHand && sh.cx != null) { P.placeCue(G, sh.cx, sh.cy); place(G.balls); } ST.ang = Math.atan2(sh.dy, sh.dx); shoot(sh); }
  // HUD
  const cap = el.querySelector('.plcap'); let capT = 0; function caption(t) { cap.textContent = t; cap.classList.add('on'); clearTimeout(capT); capT = setTimeout(() => cap.classList.remove('on'), 5000); }
  function scoreLine() { if (G.game === 'eight') return G.players.map(p => esc(p.name) + (p.group ? ' (' + p.group + ')' : '')).join(' vs '); if (G.game === 'cutthroat') return G.players.map(p => esc(p.name) + ' ' + p.group.join('–') + (p.out ? ' ✖' : '')).join(' · '); if (G.game === 'blitz' || G.game === 'space') return G.players.map(p => esc(p.name) + ' ' + p.score).join(' · ') + (space ? ` · 💣 fuse ${G.fuse} shot${G.fuse === 1 ? '' : 's'} · chaos in ${G.chaosIn}` : ''); return G.players.map(p => esc(p.name)).join(' vs ') + ' · lowest ball: ' + (P.lowest(G) || '—'); }
  function hudPower() { const pw = hudEl.querySelector('#plpow'); if (pw && pw.type === 'range') pw.value = Math.round(ST.power * 100); const pv = hudEl.querySelector('#plpowv'); if (pv) pv.textContent = Math.round(ST.power * 100) + '%'; }
  function hud() { const turn = meP(), mine = myTurn(), L = mine ? suggest().slice(0, 5) : [];
    hudEl.innerHTML = `<div class="plbar"><strong>${esc(P.GAMES[G.game].label)}</strong><span class="muted"> · ${scoreLine()}</span><span class="plturn">${G.over ? '🏆 ' + esc((G.players.find(p => p.id === G.over.winner) || {}).name) + ' wins' : turn.id === o.me ? 'Your shot' + (ST.placing ? ' (ball in hand)' : '') : esc(turn.name) + (turn.remote ? ' (aiming…)' : ' is shooting')}</span>
      <span class="plcams" role="group" aria-label="Camera">${[['aim', '🎯 Behind the cue'], ['top', '⬇ Top'], ['orbit', '🔄 Orbit']].map(([k, l]) => `<button class="btn small" aria-pressed="${ST.cam === k}" data-plcam="${k}">${l}</button>`).join('')}</span><button class="btn small" id="plx">✕ Leave the table</button></div>
      ${mine ? `<div class="plctl"><div class="plspin" title="Where the cue hits the cue ball: top for follow, bottom for draw, sides for spin"><svg viewBox="-50 -50 100 100" width="54" height="54" id="plspin" role="slider" tabindex="0" aria-label="Spin: ${ST.tipY > 0.2 ? 'follow' : ST.tipY < -0.2 ? 'draw' : 'centre'}${ST.tipX > 0.2 ? ', right' : ST.tipX < -0.2 ? ', left' : ''}" aria-valuetext="${Math.round(ST.tipX * 100)} side, ${Math.round(ST.tipY * 100)} up"><circle r="46" fill="#f8f6ee" stroke="#333" stroke-width="3"/><line x1="-46" x2="46" y1="0" y2="0" stroke="#bbb"/><line y1="-46" y2="46" x1="0" x2="0" stroke="#bbb"/><circle cx="${ST.tipX * 36}" cy="${-ST.tipY * 36}" r="8" fill="#d02020"/></svg></div>
        <div class="plpowbox">${ST.style === 'exact' ? `<label>Power <input type="range" id="plpow" min="3" max="100" value="${Math.round(ST.power * 100)}" aria-label="Power"></label> <span id="plpowv">${Math.round(ST.power * 100)}%</span> <button class="btn primary" id="plshoot">Shoot</button>`
          : ST.style === 'meter' ? `<div class="plmeter" aria-hidden="true"><div class="plmeterfill" id="plmf"></div></div><button class="btn primary" id="plshoot">${ST.meter ? 'Stop the meter' : 'Start the swing'}</button> <span class="muted small">Space works too.</span>`
          : `<span class="muted small plpullhint">Drag down on the table and let go (further = harder), or:</span> <input type="range" id="plpow" min="3" max="100" value="${Math.round(ST.power * 100)}" aria-label="Power"> <span id="plpowv">${Math.round(ST.power * 100)}%</span> <button class="btn primary" id="plshoot">Shoot</button>`}
</div>
        <button class="btn small" id="plmoreb" aria-expanded="${!!ST.more}" aria-controls="plmore">⚙ More</button>${L.length ? `<button class="btn small" id="plbest" title="Aim at the best shot">🎯 Best shot</button>` : ''}
        <div class="plmore" id="plmore"${ST.more ? '' : ' hidden'}><label class="small">Lift <input type="range" id="plelev" min="0" max="100" value="${Math.round(ST.elev * 100)}" aria-label="Cue lift (for jump shots)"></label>
<div class="plstyle small"><label>Power: <select id="plstyle"><option value="pull"${ST.style === 'pull' ? ' selected' : ''}>Pull back and let go</option><option value="meter"${ST.style === 'meter' ? ' selected' : ''}>Swing meter (timing)</option><option value="exact"${ST.style === 'exact' ? ' selected' : ''}>Exact (no timing)</option></select></label>${ST.style === 'meter' ? ` <label>Speed <select id="plms"><option value="0.5"${ST.meterSpeed === 0.5 ? ' selected' : ''}>Slow</option><option value="1"${ST.meterSpeed === 1 ? ' selected' : ''}>Normal</option><option value="1.6"${ST.meterSpeed === 1.6 ? ' selected' : ''}>Fast</option></select></label>` : ''}</div>
<div class="plsug"><strong class="small">Shots</strong>${L.length ? `<ul class="plain">${L.map((s, i) => `<li><button class="btn small" data-plsug="${i}">Aim: ${s.kind === 'bottle' ? 'bottle' : 'the ' + s.n} → ${esc(P.PNAME[s.pocket])} (${s.word})</button></li>`).join('')}</ul>` : '<p class="muted small" style="margin:2px 0">No clean pot. Play safe, or bank it.</p>'}</div></div></div>` : ''}
      ${G.over ? `<div class="plctl"><button class="btn primary" id="plagain">Play again</button></div>` : ''}`;
    const q = s => hudEl.querySelector(s);
    hudEl.querySelectorAll('[data-plcam]').forEach(b => b.onclick = () => { ST.cam = b.dataset.plcam; if (ST.cam !== 'aim') ST.yaw = ST.ang; hud(); cv.focus(); });
    q('#plx').onclick = () => close();
    const ag = q('#plagain'); if (ag) ag.onclick = () => { if (o.again) o.again(); };
    if (!mine) return;
    const sp = q('#plspin'); const setSpin = e => { const rc = sp.getBoundingClientRect(); let x = ((e.clientX - rc.left) / rc.width - 0.5) * 2 / 0.78, y = -((e.clientY - rc.top) / rc.height - 0.5) * 2 / 0.78; const L2 = Math.hypot(x, y); if (L2 > 1) { x /= L2; y /= L2; } ST.tipX = Math.round(x * 20) / 20; ST.tipY = Math.round(y * 20) / 20; hud(); }; sp.onpointerdown = setSpin;
    sp.onkeydown = e => { const d = 0.25; if (e.key === 'ArrowUp') ST.tipY = Math.min(1, ST.tipY + d); else if (e.key === 'ArrowDown') ST.tipY = Math.max(-1, ST.tipY - d); else if (e.key === 'ArrowLeft') ST.tipX = Math.max(-1, ST.tipX - d); else if (e.key === 'ArrowRight') ST.tipX = Math.min(1, ST.tipX + d); else return; e.preventDefault(); e.stopPropagation(); hud(); q('#plspin').focus(); };
    q('#plelev').oninput = e => { ST.elev = +e.target.value / 100; };
    q('#plmoreb').onclick = () => { ST.more = !ST.more; hud(); const f = hudEl.querySelector(ST.more ? '#plmore input, #plmore button' : '#plmoreb'); if (f) f.focus(); };   // v0.230: the extras fold away
    const bs = q('#plbest'); if (bs) bs.onclick = () => { const b0 = hudEl.querySelector('[data-plsug="0"]'); if (b0) b0.click(); cv.focus(); };
    const pw = q('#plpow'); if (pw) pw.oninput = e => { ST.power = +e.target.value / 100; const pv = q('#plpowv'); if (pv) pv.textContent = e.target.value + '%'; };
    q('#plshoot').onclick = () => { if (ST.style === 'meter') meterTap(); else shoot(); };
    q('#plstyle').onchange = e => { ST.style = e.target.value; ST.meter = null; if (o.saveStyle) o.saveStyle(ST.style, ST.meterSpeed); hud(); };
    const ms = q('#plms'); if (ms) ms.onchange = e => { ST.meterSpeed = +e.target.value; if (o.saveStyle) o.saveStyle(ST.style, ST.meterSpeed); };
    hudEl.querySelectorAll('[data-plsug]').forEach(b => b.onclick = () => { const s = L[+b.dataset.plsug]; ST.ang = Math.atan2(s.dy, s.dx); ST.power = Math.round(s.power * 100) / 100; hudPower(); o.ui.announce('Aimed at the ' + s.n + ' into ' + P.PNAME[s.pocket] + '. Power ' + Math.round(s.power * 100) + '%.'); cv.focus(); }); }
  // loop
  let alive = true, last = performance.now();
  function frame(now) { if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (ST.anim) { const A = ST.anim; A.i = Math.min(A.frames.length - 1, A.i + Math.max(1, Math.round(dt * 50))); const F = A.frames[A.i]; G.balls.forEach((b, k) => { const m = meshes.get(b.n); if (m && F[k]) { const dx = F[k][0] - m.position.x, dz = F[k][1] - m.position.z, dd = Math.hypot(dx, dz); m.position.set(F[k][0], TB.R + F[k][2], F[k][1]); m.visible = !F[k][3]; if (dd > 1e-6 && dd < 0.5) { RAX.set(dz / dd, 0, -dx / dd); RQ.setFromAxisAngle(RAX, dd / TB.R); m.quaternion.premultiply(RQ); } } }); if (A.i >= A.frames.length - 1) afterShot(A.res, A.who); }   // v0.228: each ball rolls by how far it went, and stops when it stops
    if (ST.meter) { const mf = hudEl.querySelector('#plmf'); if (mf) mf.style.width = Math.round(meterVal() * 100) + '%'; }
    for (const b of G.balls) if (b.kind === 'bottle') { const m = meshes.get(b.n); if (m && !calm()) m.children[1].material.opacity = 0.12 + Math.abs(Math.sin(now / 400 + b.n)) * 0.15; }
    drawGuide(); camUpdate(); fitView(); r.render(scene, cam); roomCam(); }
  // v0.230: keep the table clear of the controls: the view shifts up by half their height
  function fitView() { const c = hudEl.querySelector('.plctl'), y = c && ST.cam !== 'top' ? Math.round(c.offsetHeight / 2) : 0; if (y === offY) return; offY = y; const rc = host.getBoundingClientRect(), w = Math.max(50, rc.width), h = Math.max(50, rc.height); if (y) cam.setViewOffset(w, h, 0, y, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  // v0.230: in the Game Room, the room is drawn behind the table with a camera that matches ours
  const RM4 = o.inRoom ? new T.Matrix4().compose(new T.Vector3(o.inRoom.x, o.inRoom.y, o.inRoom.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), o.inRoom.rot || 0), new T.Vector3(o.inRoom.s, o.inRoom.s, o.inRoom.s)) : null, RQ0 = o.inRoom ? new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), o.inRoom.rot || 0) : null;
  function roomCam() { if (!RM4 || !o.inRoom.cam) return; const p0 = cam.position.clone().applyMatrix4(RM4), q0 = RQ0.clone().multiply(cam.quaternion); o.inRoom.cam({ pos: [p0.x, p0.y, p0.z], quat: [q0.x, q0.y, q0.z, q0.w], fov: cam.fov, offY, hide: o.inRoom.hide }); }
  place(G.balls); aimDefault(); hud(); requestAnimationFrame(frame); cv.focus(); caption(P.GAMES[G.game].about); npcTurn();
  function close() { if (!alive) return; alive = false; if (o.inRoom && o.inRoom.cam) o.inRoom.cam(null); ro.disconnect(); root.removeEventListener('keydown', onKey, true); try { r.dispose(); r.forceContextLoss(); } catch (e) {} el.remove(); if (o.onLeave) o.onLeave(G); }
  return { close, G, shoot: sh => shoot(sh), remoteShot, finishCard, state: () => ({ ang: ST.ang, power: ST.power, busy: ST.busy, anim: !!ST.anim, placing: ST.placing, cam: ST.cam, turn: meP().id }), aim: (a, p) => { ST.ang = a; if (p != null) ST.power = p; } };
}
root.POOLUI = { open };
})(typeof window !== 'undefined' ? window : globalThis);
