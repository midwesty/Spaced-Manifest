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
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.01, 50);
  const LKP = root.POOLLOOK, LT = LKP.light(scene, r, space);
  const toon = c => root.LOOK.lam(c), basic = (c, op) => new T.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op });
  // the table, the balls and the lamp are js/poollook.js (v0.365)
  scene.add(LKP.table(P, space, !!o.inRoom)); const meshes = new Map();
  function ballMesh(b) { const m = LKP.ball(b, TB, space); scene.add(m, m.userData.blob); meshes.set(b.n, m); return m; }
  const blob = m => { const s2 = m.userData.blob, h = Math.max(0, m.position.y - TB.R); s2.visible = m.visible && m.position.y > 0; s2.position.set(m.position.x, 0.0016, m.position.z); s2.scale.setScalar(1 + h * 6); s2.material.opacity = 1 / (1 + h * 14); };
  function place(balls) { for (const b of balls) { const m = meshes.get(b.n) || ballMesh(b); if (m.userData.drop && b.pocketed) continue; m.userData.drop = null; m.visible = !b.pocketed; m.position.set(b.x, TB.R + (b.z || 0), b.y); blob(m); } }
  // the cue and the guide
  const cue = LKP.cue(); scene.add(cue);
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
  function drawGuide() { const c = (ST.anim ? G0 : G.balls).find(b => b.n === 0); const show = myTurn() && !ST.anim && c && !c.pocketed && !ST.placing; for (const x of [gl1, gl2, gl3, ghostM, cue]) x.visible = show || x === cue;
    if (!c || c.pocketed) { cue.visible = false; return; } const ux = Math.cos(ST.ang), uy = Math.sin(ST.ang); cue.position.set(c.x, TB.R + 0.01 + ST.elev * 0.04, c.y); cue.rotation.set(0, -ST.ang, ST.elev * 0.5); cue.visible = (!ST.anim || ST.anim.pre > 0) && !G.over; if (ST.anim && ST.anim.pre > 0) { const k = 1 - ST.anim.pre / 0.34, b = k < 0.7 ? Math.sin(k / 0.7 * Math.PI / 2) * (0.05 + ST.anim.sh.power * 0.13) : (1 - (k - 0.7) / 0.3) * (0.05 + ST.anim.sh.power * 0.13); cue.position.x -= ux * b; cue.position.z -= uy * b; }
    if (ST.pull) cue.position.x -= ux * ST.power * 0.12, cue.position.z -= uy * ST.power * 0.12;
    if (!show) return; const g = P.guide(G.balls, ux, uy); if (!g) return; setLine(gl1, [[c.x, c.y], [g.x, g.y]]); ghostM.position.set(g.x, 0.002, g.y); ghostM.visible = !!g.hit;
    if (g.hit != null) { const ob = G.balls.find(b => b.n === g.hit); setLine(gl2, [[ob.x, ob.y], [ob.x + g.ox * 0.6, ob.y + g.oy * 0.6]]); setLine(gl3, [[g.x, g.y], [g.x + g.cx * 0.35, g.y + g.cy * 0.35]]); gl2.visible = true; gl3.visible = true; } else { gl2.visible = gl3.visible = false; } }
  // camera
  function size() { const rc = host.getBoundingClientRect(); const w = Math.max(50, rc.width), h = Math.max(50, rc.height); r.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); offY = -1; }
  size(); const ro = new ResizeObserver(size); ro.observe(host);
  /* v0.365: action shots. While the balls are rolling (never while you're lining one up) the camera can follow the shot; then it glides back */
  const CP = new T.Vector3(), CL = new T.Vector3(), cuts = () => !calm() && (!o.ui.cuts || o.ui.cuts()); let camSet = false, glide = 0, filmF = 42;
  function filmNow() { const A = ST.anim; return A && A.plan && ST.cam === 'aim' && cuts() && !(A.pre > 0) ? LKP.film(P, A, G0, A.sh, A.brk) : null; }
  function camTo(px, py, pz, lx, ly, lz, f, dt, rate) { if (camSet && rate) { const a = Math.atan2(CP.z - CL.z, CP.x - CL.x) - Math.atan2(pz - lz, px - lx); if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 1) camSet = false; }   /* the far side of the table is a cut, not a swoop over the top */ const k = !camSet || calm() ? 1 : rate ? 1 - Math.exp(-dt * rate) : 1; camSet = true; CP.lerp(V3.set(px, py, pz), k); CL.lerp(V3.set(lx, ly, lz), k); cam.up.set(0, 1, 0); cam.position.copy(CP); cam.lookAt(CL); const nf = cam.fov + (f - cam.fov) * k; if (Math.abs(nf - cam.fov) > 0.01) { cam.fov = nf; cam.updateProjectionMatrix(); } }
  const V3 = new T.Vector3(); let G0 = G.balls;
  function camUpdate(dt) { const c = G.balls.find(b => b.n === 0) || { x: 0, y: 0 };
    if (ST.cam === 'top') { const fit = Math.max(TB.L / cam.aspect, TB.W) * 1.15 / (2 * Math.tan(21 * Math.PI / 180)); cam.position.set(0, fit, 0.0001); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.up.set(0, 1, 0); camSet = false; if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } return; }
    const fm = filmNow(); if (fm) { glide = 1; const nar = cam.aspect < 0.8 ? 1.35 : 1; camTo(fm.l.x + (fm.p.x - fm.l.x) * nar, fm.p.y * nar, fm.l.z + (fm.p.z - fm.l.z) * nar, fm.l.x, fm.l.y, fm.l.z, fm.f, dt, fm.rate); return; } glide = Math.max(0, glide - dt * 0.9);
    if (ST.cam === 'aim' && !ST.anim) ST.yaw = ST.ang; const tx = ST.cam === 'aim' && !ST.anim ? c.x : 0, tz = ST.cam === 'aim' && !ST.anim ? c.y : 0, dist = ST.cam === 'aim' ? ST.dist : ST.dist * 2.2, pitch = ST.cam === 'aim' ? ST.pitch : Math.max(0.3, ST.pitch + 0.25);
    camTo(tx - Math.cos(ST.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist + 0.05, tz - Math.sin(ST.yaw) * Math.cos(pitch) * dist, tx + Math.cos(ST.yaw) * 0.3, 0, tz + Math.sin(ST.yaw) * 0.3, 42, dt, glide > 0 ? 5 : 0); }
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
    sh = sh || shotObj(); ST.busy = true; const who = meP(), G1 = G.balls.map(b => Object.assign({}, b)), brk = !G.shots; { const q6 = x => x == null ? x : Math.round(x * 1e6) / 1e6, c0 = G.balls.find(b => b.n === 0); sh = { dx: q6(sh.dx), dy: q6(sh.dy), power: q6(sh.power), tipX: q6(sh.tipX || 0), tipY: q6(sh.tipY || 0), elev: q6(sh.elev || 0) };   // short numbers every device reads the same
      if (hand) { c0.x = q6(c0.x); c0.y = q6(c0.y); sh.cx = c0.x; sh.cy = c0.y; } }   // ball in hand: where it went, so fleet copies place it exactly
    const res = P.play(G, sh); if (o.sendShot && who.id === o.me) o.sendShot(sh); if (o.logShot) o.logShot(sh, who.id);
    G0 = G1; ST.anim = { frames: res.frames, i: 0, res, who, sh, brk, plan: LKP.plan(P, G1, res.frames), pre: 0.34, sent: 0 }; if (calm()) { ST.anim.i = res.frames.length - 1; ST.anim.pre = 0; } hud(); }
  function skipShot() { if (ST.anim) { ST.anim.pre = 0; ST.anim.i = ST.anim.frames.length - 1; ST.anim.quick = true; } }
  const STATS = {}; const stat = id => STATS[id] || (STATS[id] = { shots: 0, sunk: 0, fouls: 0, run: 0, best: 0 });
  function afterShot(res, who) { ST.anim = null; ST.busy = false; place(G.balls);
    { const s0 = stat(who.id), n = (res.sunk || []).length; s0.shots++; s0.sunk += n; if (res.foul) s0.fouls++; if (n && !res.foul) { s0.run += n; s0.best = Math.max(s0.best, s0.run); } else s0.run = 0; }   // v0.228: for the finish card
    const lines = res.lines.length ? res.lines.join(' ') : who.name + (res.ev.some(e => e.k === 'hit' && e.a === 0) ? (who.name === 'You' ? ' leave it there.' : ' leaves it there.') : (who.name === 'You' ? ' miss everything.' : ' misses everything.')); caption(lines); o.ui.announce(lines); if (o.onShot) o.onShot(G, res);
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
      <span class="plcams" role="group" aria-label="Camera">${[['aim', '🎯 Behind the cue'], ['top', '⬇ Top'], ['orbit', '🔄 Orbit']].map(([k, l]) => `<button class="btn small" aria-pressed="${ST.cam === k}" data-plcam="${k}">${l}</button>`).join('')}</span>${ST.anim && !calm() ? '<button class="btn small" id="plskip">Show me now</button>' : ''}${o.ui.cuts ? `<button class="btn small" id="cdcuts" aria-pressed="${o.ui.cuts()}">Action shots: ${o.ui.cuts() ? 'on' : 'off'}</button>` : ''}<button class="btn small" id="plx">✕ Leave the table</button></div>
      ${mine ? `<div class="plctl"><div class="plspin" title="Where the cue hits the cue ball: top for follow, bottom for draw, sides for spin"><svg viewBox="-50 -50 100 100" width="54" height="54" id="plspin" role="slider" tabindex="0" aria-label="Spin: ${ST.tipY > 0.2 ? 'follow' : ST.tipY < -0.2 ? 'draw' : 'centre'}${ST.tipX > 0.2 ? ', right' : ST.tipX < -0.2 ? ', left' : ''}" aria-valuetext="${Math.round(ST.tipX * 100)} side, ${Math.round(ST.tipY * 100)} up"><circle r="46" fill="#f8f6ee" stroke="#333" stroke-width="3"/><line x1="-46" x2="46" y1="0" y2="0" stroke="#bbb"/><line y1="-46" y2="46" x1="0" x2="0" stroke="#bbb"/><circle cx="${ST.tipX * 36}" cy="${-ST.tipY * 36}" r="8" fill="#d02020"/></svg></div>
        <div class="plpowbox">${ST.style === 'exact' ? `<label>Power <input type="range" id="plpow" min="3" max="100" value="${Math.round(ST.power * 100)}" aria-label="Power"></label> <span id="plpowv">${Math.round(ST.power * 100)}%</span> <button class="btn primary" id="plshoot">Shoot</button>`
          : ST.style === 'meter' ? `<div class="plmeter" aria-hidden="true"><div class="plmeterfill" id="plmf"></div></div><button class="btn primary" id="plshoot">${ST.meter ? 'Stop the meter' : 'Start the swing'}</button> <span class="muted small">Space works too.</span>`
          : `<span class="muted small plpullhint">Drag down on the table and let go (further = harder), or:</span> <input type="range" id="plpow" min="3" max="100" value="${Math.round(ST.power * 100)}" aria-label="Power"> <span id="plpowv">${Math.round(ST.power * 100)}%</span> <button class="btn primary" id="plshoot">Shoot</button>`}
</div>
        <button class="btn small" id="plmoreb" aria-expanded="${!!ST.more}" aria-controls="plmore">⚙ More</button>${L.length ? `<button class="btn small" id="plbest" title="Aim at the best shot">🎯 Best shot</button>` : ''}
        <div class="plmore" id="plmore"${ST.more ? '' : ' hidden'}><label class="small">Lift <input type="range" id="plelev" min="0" max="100" value="${Math.round(ST.elev * 100)}" aria-label="Cue lift (for jump shots)"></label>${o.ui.cuts ? `<button class="btn small plcuts2" aria-pressed="${o.ui.cuts()}">Action shots: ${o.ui.cuts() ? 'on' : 'off'}</button>` : ''}
<div class="plstyle small"><div>How to set power</div><span class="pal rlseg" role="group" aria-label="How to set power">${[['pull', 'Pull back and let go'], ['meter', 'Swing meter (timing)'], ['exact', 'Exact (no timing)']].map(([k, l]) => `<button data-plstyle="${k}" aria-pressed="${ST.style === k}">${l}</button>`).join('')}</span>${ST.style === 'meter' ? `<div>Meter speed</div><span class="pal rlseg" role="group" aria-label="Meter speed">${[[0.5, 'Slow'], [1, 'Normal'], [1.6, 'Fast']].map(([k, l]) => `<button data-plms="${k}" aria-pressed="${ST.meterSpeed === k}">${l}</button>`).join('')}</span>` : ''}</div>
<div class="plsug"><strong class="small">Shots</strong>${L.length ? `<ul class="plain">${L.map((s, i) => `<li><button class="btn small" data-plsug="${i}">Aim: ${s.kind === 'bottle' ? 'bottle' : 'the ' + s.n} → ${esc(P.PNAME[s.pocket])} (${s.word})</button></li>`).join('')}</ul>` : '<p class="muted small" style="margin:2px 0">No clean pot. Play safe, or bank it.</p>'}</div></div></div>` : ''}
      ${G.over ? `<div class="plctl"><button class="btn primary" id="plagain">Play again</button></div>` : ''}`;
    const q = s => hudEl.querySelector(s);
    hudEl.querySelectorAll('[data-plcam]').forEach(b => b.onclick = () => { ST.cam = b.dataset.plcam; if (ST.cam !== 'aim') ST.yaw = ST.ang; hud(); cv.focus(); });
    q('#plx').onclick = () => close(); { const sk = q('#plskip'), cc = q('#cdcuts'); if (sk) sk.onclick = skipShot; if (cc) cc.onclick = () => { o.ui.cuts(!o.ui.cuts()); hud(); }; }
    const ag = q('#plagain'); if (ag) ag.onclick = () => { if (o.again) o.again(); };
    if (!mine) return;
    const sp = q('#plspin'); const setSpin = e => { const rc = sp.getBoundingClientRect(); let x = ((e.clientX - rc.left) / rc.width - 0.5) * 2 / 0.78, y = -((e.clientY - rc.top) / rc.height - 0.5) * 2 / 0.78; const L2 = Math.hypot(x, y); if (L2 > 1) { x /= L2; y /= L2; } ST.tipX = Math.round(x * 20) / 20; ST.tipY = Math.round(y * 20) / 20; hud(); }; sp.onpointerdown = setSpin;
    sp.onkeydown = e => { const d = 0.25; if (e.key === 'ArrowUp') ST.tipY = Math.min(1, ST.tipY + d); else if (e.key === 'ArrowDown') ST.tipY = Math.max(-1, ST.tipY - d); else if (e.key === 'ArrowLeft') ST.tipX = Math.max(-1, ST.tipX - d); else if (e.key === 'ArrowRight') ST.tipX = Math.min(1, ST.tipX + d); else return; e.preventDefault(); e.stopPropagation(); hud(); q('#plspin').focus(); };
    { const c2 = q('.plcuts2'); if (c2) c2.onclick = () => { o.ui.cuts(!o.ui.cuts()); hud(); }; }
    q('#plelev').oninput = e => { ST.elev = +e.target.value / 100; };
    q('#plmoreb').onclick = () => { ST.more = !ST.more; hud(); const f = hudEl.querySelector(ST.more ? '#plmore input, #plmore button' : '#plmoreb'); if (f) f.focus(); };   // v0.230: the extras fold away
    const bs = q('#plbest'); if (bs) bs.onclick = () => { const b0 = hudEl.querySelector('[data-plsug="0"]'); if (b0) b0.click(); cv.focus(); };
    const pw = q('#plpow'); if (pw) pw.oninput = e => { ST.power = +e.target.value / 100; const pv = q('#plpowv'); if (pv) pv.textContent = e.target.value + '%'; };
    q('#plshoot').onclick = () => { if (ST.style === 'meter') meterTap(); else shoot(); };
    hudEl.querySelectorAll('[data-plstyle]').forEach(b => b.onclick = () => { ST.style = b.dataset.plstyle; ST.meter = null; if (o.saveStyle) o.saveStyle(ST.style, ST.meterSpeed); hud(); });
    hudEl.querySelectorAll('[data-plms]').forEach(b => b.onclick = () => { ST.meterSpeed = +b.dataset.plms; if (o.saveStyle) o.saveStyle(ST.style, ST.meterSpeed); hud(); });
    hudEl.querySelectorAll('[data-plsug]').forEach(b => b.onclick = () => { const s = L[+b.dataset.plsug]; ST.ang = Math.atan2(s.dy, s.dx); ST.power = Math.round(s.power * 100) / 100; hudPower(); o.ui.announce('Aimed at the ' + s.n + ' into ' + P.PNAME[s.pocket] + '. Power ' + Math.round(s.power * 100) + '%.'); cv.focus(); }); }
  // what you hear and see as a shot plays out: clicks, cushions, balls dropping
  const FX = []; function fx(x, y, z, c, s0, s1, life, o2) { if (calm()) return; const m = root.LOOK.halo(c, s0, o2); m.position.set(x, y, z); scene.add(m); FX.push({ m, t: 0, s0, s1, life, o: o2 }); }
  function puff() { const c = G0.find(b => b.n === 0); if (c) fx(c.x - Math.cos(ST.ang) * TB.R, TB.R, c.y - Math.sin(ST.ang) * TB.R, 0x9fc4ff, 0.03, 0.14, 0.4, 0.35); }
  function happen(A, i0) { const pl = A.plan, on = q => q.i > i0 && q.i <= A.i; if (!A.quick) { const h = pl.hits.filter(on); if (h.length) o.ui.sound(A.brk && !A.sent ? 'poolbreak' : Math.max(...h.map(q => q.v)) > 0.02 ? 'poolclack' : 'poolclick'); if (h.length) A.sent = 1; if (pl.rails.some(q => on(q) && q.v > 0.006)) o.ui.sound('poolrail'); }
    for (const q of pl.pots) if (on(q)) { const m = meshes.get(q.n), w = P.POCKETS[q.p]; if (m) { m.userData.drop = { t: 0, x: m.position.x, z: m.position.z, px: w.x, pz: w.y }; if (calm() || A.quick) { m.userData.drop = null; m.visible = false; blob(m); } } if (!A.quick) o.ui.sound('poolpot'); if (q.n !== 0) fx(w.x, 0.06, w.y, q.bottle ? 0x7affea : 0xffd070, 0.08, 0.42, 0.7, 0.5); } }
  // loop
  let alive = true, last = performance.now();
  function frame(now) { if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (ST.anim && ST.anim.pre > 0) { ST.anim.pre -= dt; if (ST.anim.pre <= 0) { o.ui.sound('cuehit'); puff(); } }
    else if (ST.anim) { const A = ST.anim, pl = A.plan, np = cuts() && ST.cam === 'aim' && !A.brk ? pl.pots.find(q => q.i > A.i - 4 && q.i - A.i < 24) : null; A.f = (A.f == null ? A.i : A.f) + Math.max(calm() ? 1 : 0.2, dt * 50 * (np ? 0.5 : 1)); if (A.quick) A.f = A.frames.length; const i0 = A.i; A.i = Math.min(A.frames.length - 1, Math.floor(A.f)); const F = A.frames[A.i]; happen(A, i0);
      G.balls.forEach((b, k) => { const m = meshes.get(b.n); if (m && F[k]) { if (F[k][3]) { if (!m.userData.drop) m.visible = false; return; } const dx = F[k][0] - m.position.x, dz = F[k][1] - m.position.z, dd = Math.hypot(dx, dz); m.position.set(F[k][0], TB.R + F[k][2], F[k][1]); m.visible = true; if (dd > 1e-6 && dd < 0.5) { RAX.set(dz / dd, 0, -dx / dd); RQ.setFromAxisAngle(RAX, dd / TB.R); m.quaternion.premultiply(RQ); } blob(m); } }); if (A.i >= A.frames.length - 1) { if (!A.end) A.end = now; if (A.quick || calm() || !A.plan.pots.length || now - A.end > 700) afterShot(A.res, A.who); } }   // v0.228: each ball rolls by how far it went, and stops when it stops
    for (const m of meshes.values()) { const q = m.userData.drop; if (!q) continue; q.t += dt; const k = Math.min(1, q.t / 0.32); m.position.set(q.x + (q.px - q.x) * Math.min(1, k * 1.6), TB.R - k * k * 0.13, q.z + (q.pz - q.z) * Math.min(1, k * 1.6)); m.visible = k < 1; blob(m); if (k >= 1) m.userData.drop = null; }
    for (let i = FX.length - 1; i >= 0; i--) { const q = FX[i]; q.t += dt / q.life; if (q.t >= 1) { scene.remove(q.m); FX.splice(i, 1); } else { q.m.material.opacity = q.o * (1 - q.t); q.m.scale.setScalar(q.s0 + (q.s1 - q.s0) * (1 - Math.pow(1 - q.t, 2))); } }
    LT.lamp.visible = cam.position.y < 0.95 && ST.cam !== 'top';
    if (ST.meter) { const mf = hudEl.querySelector('#plmf'); if (mf) mf.style.width = Math.round(meterVal() * 100) + '%'; }
    for (const b of G.balls) if (b.kind === 'bottle') { const m = meshes.get(b.n); if (m && !calm()) m.children[1].material.opacity = 0.12 + Math.abs(Math.sin(now / 400 + b.n)) * 0.15; }
    drawGuide(); camUpdate(dt); fitView(); r.render(scene, cam); roomCam(); }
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
