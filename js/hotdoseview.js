/* SPACED: Manifest — Hot Dose at the table (v0.219). Toy figures of everyone playing stand on a round lab table; doses make them
   bubble, swell and change (the same mutation looks as the crew), and a Volatile player becomes a Monster. Canisters sit in the
   middle, numbered; each player's tools lie in front of them, every one its own shape. Everything also runs from the panel's
   lists (keyboard and screen reader, no timing). Rules are js/hotdose.js. */
(function (root) {
'use strict';
const T = root.THREE;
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
  const el = document.createElement('div'); el.className = 'plview hdview'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Hot Dose'); o.host.appendChild(el);
  el.innerHTML = `<div class="plhost"></div><div class="plhud"><div class="plbar" id="hdbar"></div><div class="hdpanel" id="hdpanel"></div></div><div class="plcap" role="status" aria-live="polite"></div>`;
  const host = el.querySelector('.plhost'), bar = el.querySelector('#hdbar'), panel = el.querySelector('#hdpanel'), capEl = el.querySelector('.plcap');
  const cv = document.createElement('canvas'); cv.className = 'plcanvas'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'The Hot Dose table. Drag to look around. Everything you can do is in the panel.'); host.appendChild(cv);
  let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el.remove(); o.ui.toast('This device can’t show the table.'); return null; }
  r.setPixelRatio(root.GFXPR ? root.GFXPR() : Math.min(2, root.devicePixelRatio || 1)); r.setClearColor(0x0a0d14);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 0.01, 30); scene.add(new T.HemisphereLight(0xffffff, 0x203040, 0.9)); const L1 = new T.DirectionalLight(0xffffff, 0.7); L1.position.set(0.6, 3, 1); scene.add(L1);
  // the lab table
  const RAD = 0.75; scene.add(mesh(new T.CylinderGeometry(RAD, RAD * 0.95, 0.06, 40), toon(0x2a3340), [0, -0.03, 0])); scene.add(mesh(new T.TorusGeometry(RAD, 0.02, 6, 48), toon(0x8fa0b0), [0, 0, 0], [Math.PI / 2, 0, 0]));
  scene.add(mesh(new T.CylinderGeometry(0.24, 0.24, 0.012, 32), toon(0x1a2028), [0, 0.006, 0])); { const ring = mesh(new T.TorusGeometry(0.24, 0.006, 4, 40), glowM(0x3ac0ff), [0, 0.013, 0], [Math.PI / 2, 0, 0]); scene.add(ring); }
  const FIG = 0.26, seats = new Map(), N = G.players.length, meIdx = Math.max(0, G.players.findIndex(p => p.id === o.me));
  G.players.forEach((p, i) => { const a = Math.PI / 2 + (i - meIdx) * (Math.PI * 2 / N), x = Math.cos(a) * (RAD - 0.14), z = Math.sin(a) * (RAD - 0.14); const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -a - Math.PI / 2; scene.add(g);
    const tag = labelSprite(p.name, { w: 0.24 }); tag.position.set(0, 0.5, 0); g.add(tag); const tools = new T.Group(); tools.position.set(0, 0, 0.12); g.add(tools);
    seats.set(p.id, { g, a, tag, tools, fig: null, fx: [], wob: 0, monster: false }); build(p); toolsFor(p); });
  function mutsOf(p) { const m = {}; for (const z in p.zones) m[z] = { type: p.zones[z].type, tier: p.zones[z].tier }; if (p.out) for (const z of ['head', 'torso', 'arms', 'legs']) { if (!m[z]) { const t = Object.keys(p.muts)[0] || 'parasitic'; m[z] = { type: t, tier: 3 }; } else m[z].tier = 3; } return m; }
  function build(p) { const S = seats.get(p.id); if (S.fig) S.g.remove(S.fig); const f = root.V3D.person((o.looks || {})[p.id] || {}, mutsOf(p), ML); f.scale.setScalar(FIG * (p.out ? 1.35 : 1)); S.g.add(f); S.fig = f; S.monster = p.out;
    if (p.out) { const aura = mesh(new T.SphereGeometry(0.16, 12, 8), new T.MeshBasicMaterial({ color: 0xd0302a, transparent: true, opacity: 0.18 }), [0, 0.22, 0]); f.add(aura); } }
  function toolsFor(p) { const S = seats.get(p.id); S.tools.clear(); p.tools.forEach((id, i) => { const D0 = H.tools.find(t => t.id === id); const g = new T.Group(); (TOOLS3D[D0 && D0.shape] || TOOLS3D.kit)(g); g.position.set((i - (p.tools.length - 1) / 2) * 0.1, 0, 0); S.tools.add(g); }); }
  function tagFor(p) { const S = seats.get(p.id); S.g.remove(S.tag); S.tag = labelSprite((p.out ? '👹 ' : '') + p.name + ' · ' + p.strain + '/' + H.rules.volatileAt + (G.mode === 'research' ? ' · ' + p.pts + ' pts' : ''), { w: 0.24, bg: G.players[G.turn] === p && !G.over ? '#e0a03ae0' : '#000000b0', fg: G.players[G.turn] === p && !G.over ? '#000' : '#fff' }); S.tag.position.set(0, p.out ? 0.6 : 0.5, 0); S.g.add(S.tag); }
  // canisters
  const cans = new T.Group(); scene.add(cans);
  function drawTray() { cans.clear(); const me = G.players.find(p => p.id === o.me); const n = G.tray.length;
    G.tray.forEach((c, i) => { const a = (i / n) * Math.PI * 2, rr = n > 1 ? 0.15 : 0; const g = new T.Group(); g.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); cans.add(g);
      const known = me && me.seen[c.uid]; const LT = c.kind === 'dose' && known ? ML.types[c.type] || {} : null;
      g.add(mesh(new T.CylinderGeometry(0.03, 0.03, 0.09, 12), toon(0x8a96a6), [0, 0.045, 0])); g.add(mesh(new T.CylinderGeometry(0.031, 0.031, 0.012, 12), toon(0x3a3f4a), [0, 0.095, 0]));
      g.add(mesh(new T.CylinderGeometry(0.032, 0.032, 0.03, 12), known ? (LT ? glowM(hx(LT.glow)) : glowM(c.kind === 'stab' ? 0x4caf50 : 0x999999)) : toon(0x5a6474), [0, 0.045, 0]));
      const lab = labelSprite((i + 1) + (known ? ' ' + (c.kind === 'dose' ? (LT.glyph || '') + ' T' + c.tier : c.kind === 'stab' ? '✚ Stab' : '○ Dud') : ''), { w: 0.2 }); lab.position.set(0, 0.16, 0); g.add(lab); }); }
  drawTray(); G.players.forEach(tagFor);
  // a burst of glowing bubbles from a figure (shared look: the same colours as the crew's mutations)
  function burst(pid, col, n, big) { const S = seats.get(pid); if (!S) return; if (calm()) { S.flash = 0.6; return; } S.wob = big ? 1.6 : 1;
    for (let i = 0; i < n; i++) { const m = mesh(new T.SphereGeometry(0.012 + Math.random() * 0.012, 6, 5), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }), [(Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.12]); S.g.add(m); S.fx.push({ m, v: 0.15 + Math.random() * 0.25, t: 0, life: 0.8 + Math.random() * 0.7 }); } }
  // camera
  const CAM = { yaw: 0, pitch: 0.95, dist: 2.2 }; function camUpdate() { const a = Math.PI / 2 + CAM.yaw; cam.position.set(Math.cos(a) * CAM.dist * Math.cos(CAM.pitch), 0.25 + Math.sin(CAM.pitch) * CAM.dist, Math.sin(a) * CAM.dist * Math.cos(CAM.pitch)); cam.lookAt(0, 0.12, 0); }
  function size() { const w = host.clientWidth || 800, h = host.clientHeight || 600; r.setSize(w, h, false); cam.aspect = w / h; const pw = w > 640 ? Math.min(360, w * 0.46) + 16 : 0; if (pw) cam.setViewOffset(w, h, pw / 2, 0, w, h); else { cam.clearViewOffset(); } cam.updateProjectionMatrix(); CAM.dist = w < 640 ? 2.9 : 2.2; }   // keep the table clear of the side panel
  size(); const ro = new ResizeObserver(size); ro.observe(host);
  let drag = null; cv.addEventListener('pointerdown', e => { cv.focus(); drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; CAM.yaw += (e.clientX - drag.x) * 0.008; CAM.pitch = Math.max(0.2, Math.min(1.45, CAM.pitch + (e.clientY - drag.y) * 0.006)); drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', () => { drag = null; });
  cv.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') CAM.yaw -= 0.15; else if (e.key === 'ArrowRight') CAM.yaw += 0.15; else if (e.key === 'ArrowUp') CAM.pitch = Math.min(1.45, CAM.pitch + 0.1); else if (e.key === 'ArrowDown') CAM.pitch = Math.max(0.2, CAM.pitch - 0.1); else return; e.preventDefault(); });
  // events: play them out one at a time
  const Q = []; let qBusy = false, qT = 0; const log = [];
  function caption(t) { capEl.textContent = t; capEl.classList.add('on'); clearTimeout(qT); qT = setTimeout(() => capEl.classList.remove('on'), 5000); }
  const SOUND = { dose: 'vent', dud: 'click', stab: 'confirm', gun: 'laser', volatile: 'klaxon', win: 'cheer', block: 'shield', sab: 'impact', tool: 'click', tray: 'click', power: 'ion', round: 'cam', hot: 'alert' };
  function pump() { if (qBusy) return; const e = Q.shift(); if (!e) { refresh(); return maybeNpc(); } qBusy = true; const me = o.me;
    if (e.t === 'text') { log.push(e.s); if (log.length > 60) log.shift(); caption(e.s); o.ui.announce(e.s); if (e.k && SOUND[e.k]) o.ui.sound(SOUND[e.k]); }
    else if (e.t === 'peek') { if (e.who === me) { const s = 'Canister ' + (e.can + 1) + ': ' + e.see + '.'; log.push('🔎 (only you) ' + s); caption('🔎 ' + s); o.ui.announce('Only you see: ' + s); } }
    else if (e.t === 'mutate') { const p = G.players.find(x => x.id === e.who); if (p) { build(p); burst(e.who, hx((ML.types[e.type] || {}).glow), 16, false); } }
    else if (e.t === 'volatile') { const p = G.players.find(x => x.id === e.who); if (p) { build(p); burst(e.who, 0xff3030, 30, true); } }
    else if (e.t === 'win') { burst(e.who, 0xffe060, 24, false); }
    G.players.forEach(p => { tagFor(p); toolsFor(p); }); drawTray(); refresh();
    const d = e.t === 'text' ? (calm() ? 450 : 900) : e.t === 'mutate' || e.t === 'volatile' ? (calm() ? 200 : 900) : 100; setTimeout(() => { qBusy = false; pump(); }, o.fast ? 0 : d); }
  function flush() { for (const e of HD.drain(G)) Q.push(e); pump(); }
  let npcT = 0; function maybeNpc() { clearTimeout(npcT); if (G.over) { if (!ended) { ended = true; if (o.onEnd) o.onEnd(G); refresh(); } return; } const p = G.players[G.turn]; if (!p.npc || p.remote) return;
    npcT = setTimeout(() => { if (!alive || G.over || G.players[G.turn] !== p || qBusy || Q.length) return; const a = HD.npcMove(G); if (a) doAct(a, true); }, o.fast ? 0 : (calm() ? 350 : o.npcDelay || 900)); }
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
    panel.innerHTML = `<details class="hdwho" open><summary>At the table</summary><ul class="plain">${who}</ul></details><div class="hdctl">${ctl}</div><details class="hdlog"><summary>What happened</summary><ol class="small">${log.slice(-20).map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`;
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
      for (let i = S.fx.length - 1; i >= 0; i--) { const F = S.fx[i]; F.t += dt; F.m.position.y += F.v * dt; F.m.material.opacity = Math.max(0, 0.9 * (1 - F.t / F.life)); if (F.t >= F.life) { S.g.remove(F.m); S.fx.splice(i, 1); } } }
    if (!calm()) cans.children.forEach((g, i) => { g.position.y = Math.sin(t * 1.5 + i) * 0.004; });
    camUpdate(); r.render(scene, cam); }
  let t = 0; requestAnimationFrame(frame); cv.focus(); flush(); refresh();
  function close() { if (!alive) return; alive = false; clearTimeout(npcT); ro.disconnect(); try { r.dispose(); r.forceContextLoss(); } catch (e) {} el.remove(); if (o.onLeave) o.onLeave(G, ended); }
  return { close, G, refresh, remoteAct, act: a => doAct(a), state: () => ({ busy: qBusy || Q.length > 0, turn: G.players[G.turn].id, over: !!G.over, stage: G.stage }) };
}
root.HDUI = { open, TOOLS3D };
})(typeof window !== 'undefined' ? window : globalThis);
