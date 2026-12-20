/* SPACED: Manifest — the Game Room (v0.212). A bar, game room or lounge you can walk around in 3D: the crew who are there at
   this hour (and a few regulars), the bar, a pool table, a card table, the jukebox, arcade cabinets, a TV and a big viewport.
   One HUD across the room and every game: credits always showing, music, chat, voice notes, emotes, the camera and leave.
   Everything in 3D is also a list ("In the room") with buttons, the keyboard works throughout, shapes back up colours,
   and Reduce motion keeps the camera still and the dancing calm. The world pauses while you're inside. */
(function (root) {
'use strict';
const T = root.THREE;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const hx = c => parseInt(String(c || '#ffffff').slice(1), 16);
const FS = 1.5;   // figures are about 1.25 units tall; the room is in metres, so people are drawn half as big again
let OPEN = null;

function open(o) {   // o: { venue, D, SIM, S, ui: { toast, announce, sound, music(), voice(), chat(text), credits(), fmt(n), emoteKey, wide }, done(info) }
  const coarse = root.matchMedia && matchMedia('(pointer:coarse)').matches, app = root.matchMedia && matchMedia('(display-mode: standalone)').matches;   // v0.229: how you look around
  const LOOK = o.ui.lookMode && o.ui.lookMode !== 'auto' ? o.ui.lookMode : coarse ? 'stick' : app ? 'mouse' : 'drag';
  if (OPEN) OPEN.close(); if (!T || !root.V3D || !root.V3D.ok) { o.ui.toast('This device can’t show the 3D room.'); return null; }
  const TPL = o.template && o.D.venue.templates && o.D.venue.templates[o.template], V = TPL ? Object.assign({}, o.D.venue, TPL) : o.D.venue, v = o.venue, K = TPL ? TPL.kind : (V.kinds[v.kind] || V.kinds.bar), RM = V.room, SIM = o.SIM, S = o.S, R = V.rules;   // v0.280: other rooms (the Bridge) from templates
  const el = document.createElement('div'); el.className = 'groom'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', v.name);
  el.innerHTML = `<div class="grhost" id="grhost"></div>
    <div class="grtop"><div class="grname"><strong>${esc(v.name)}</strong><span class="muted"> · ${esc(K.label)}${TPL ? '' : ' · run by ' + esc(v.owner)}</span></div>
      <div class="grhud" role="toolbar" aria-label="Game Room controls"><span class="grcred" id="grcred" aria-live="polite"></span>
        <button class="btn small" id="gremote" aria-haspopup="true" title="Emotes (hold ${esc(String(o.ui.emoteKey || 't').toUpperCase())})">😀<span class="sr-only"> Emotes</span></button>
        <button class="btn small" id="grmusic" title="Music">♪<span class="sr-only"> Music</span></button>
        <button class="btn small" id="grchat" title="Fleet chat">💬<span class="sr-only"> Chat</span></button>
        <button class="btn small" id="grvoice" title="Voice note">🎙<span class="sr-only"> Voice note</span></button>${o.ui.live ? `<button class="btn small" id="grlive" aria-pressed="false" title="Live voice with fleetmates in the room (hold ${esc(String(o.ui.pttKey || 'v').toUpperCase())} to talk)">🔊<span class="sr-only"> Live voice</span></button>` : ''}
        <button class="btn small" id="grcam" title="Camera">🎥<span class="sr-only"> Camera</span></button>
        <button class="btn small" id="grlist" aria-expanded="false" title="In the room">👥<span class="sr-only"> In the room</span></button>${o.ui.rooms ? '<button class="btn small" id="grgoto" aria-expanded="false" title="Go to another room">🚪<span class="sr-only"> Go to another room</span></button>' : ''}
        <button class="btn small" id="grleave">✕ Leave</button></div></div>
    <div class="grprompt" id="grprompt" hidden><button class="btn primary" id="gruse"></button></div>
    <div class="grcap" id="grcap" role="status" aria-live="polite"></div>
    <aside class="grside" id="grside" hidden></aside>
    <div class="grwheel" id="grwheel" hidden></div>
    <div class="grhelp muted" id="grhelp"></div><section class="grgames" id="grgames" hidden aria-label="Active games"></section>${LOOK === 'stick' ? '<div class="grstick" id="grstick" role="application" aria-label="Thumb stick: drag to walk"><div class="grknob"></div></div>' : ''}`;
  document.body.appendChild(el); document.body.classList.add('inroom');
  const host = el.querySelector('#grhost');
  // ---------- 3D ----------
  const cv = document.createElement('canvas'); cv.className = 'grcanvas'; cv.setAttribute('aria-hidden', 'true'); host.appendChild(cv);
  let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { el.remove(); document.body.classList.remove('inroom'); o.ui.toast('This device can’t show the 3D room.'); return null; }
  r.setPixelRatio(root.GFXPR ? root.GFXPR() : Math.min(2, root.devicePixelRatio || 1)); r.setClearColor(0x05060a);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.05, 200);
  scene.add(new T.HemisphereLight(0xcfd8ff, 0x2a2018, 1.0)); const key = new T.DirectionalLight(0xfff0dc, 0.8); key.position.set(4, 10, 6); scene.add(key);
  for (const [x, z, c] of [[-5, 4, 0xffc070], [2, 1, 0xfff0e0], [-4.5, -1.2, 0xffe0b0], [6, 3, hx(TPL ? (K.light || K.neon) : V.kinds[o.venue.kind] ? V.kinds[o.venue.kind].neon : '#ffffff')]]) { const L = new T.PointLight(c, 0.9, 9); L.position.set(x, 3.4, z); scene.add(L); }
  const toon = c => new T.MeshToonMaterial({ color: c }), basic = (c, op) => new T.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op });
  const box = (w, h, d, m, x, y, z, ry) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; return b; };
  const W2 = RM.w / 2, D2 = RM.d / 2, H = RM.h, neon = hx(K.neon);
  // floor, walls, neon trim
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = K.floor; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    const tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(RM.w / 3, RM.d / 3); const fl = new T.Mesh(new T.PlaneGeometry(RM.w, RM.d), new T.MeshToonMaterial({ map: tx })); fl.rotation.x = -Math.PI / 2; fl.name = 'floor'; scene.add(fl); }
  const wallM = toon(hx(K.wall));
  scene.add(box(RM.w, H, 0.2, wallM, 0, H / 2, D2 + 0.1)); scene.add(box(0.2, H, RM.d, wallM, -W2 - 0.1, H / 2, 0)); scene.add(box(0.2, H, RM.d, wallM, W2 + 0.1, H / 2, 0));
  const ceil = box(RM.w, 0.2, RM.d, toon(0x0d0d12), 0, H + 0.1, 0); scene.add(ceil);
  for (const [w, d, x, z] of [[RM.w, 0.05, 0, D2 - 0.02], [0.05, RM.d, -W2 + 0.02, 0], [0.05, RM.d, W2 - 0.02, 0]]) scene.add(box(w, 0.06, d, basic(neon), x, H - 0.25, z));
  // the viewport wall: a big window onto space, with a nebula and the odd passing ship
  const view = (() => { const g = new T.Group(); const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 1024, 320); gr.addColorStop(0, '#05030c'); gr.addColorStop(1, '#0a0618'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 320);
    const seed = (S.seed || 7) % 997; let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 7; i++) { const cx = rnd() * 1024, cy = rnd() * 320, rr = 80 + rnd() * 180, col = ['#7a3aff', '#ff4aa0', '#3ad0ff', '#ffb34a', '#4aff9a'][i % 5]; const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rr); rg.addColorStop(0, col + '66'); rg.addColorStop(1, col + '00'); x.fillStyle = rg; x.fillRect(0, 0, 1024, 320); }
    for (let i = 0; i < 420; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.3 + rnd() * 0.7) + ')'; const s0 = rnd() < 0.05 ? 2 : 1; x.fillRect(rnd() * 1024, rnd() * 320, s0, s0); }
    const tx = new T.CanvasTexture(c); const pane = new T.Mesh(new T.PlaneGeometry((RM.w - 2) * 3.2, (H - 0.8) * 3.2), new T.MeshBasicMaterial({ map: tx })); pane.position.set(0, H / 2 + 0.1, -D2 - 9); g.add(pane);   // v0.233: pushed far back, so space has depth for things to pass by
    const frameM = toon(0x2a2e36); g.add(box(RM.w, 0.4, 0.3, frameM, 0, 0.2, -D2)); g.add(box(RM.w, 0.4, 0.3, frameM, 0, H - 0.2, -D2)); for (let i = -4; i <= 4; i++) g.add(box(0.14, H, 0.3, frameM, i * (RM.w - 2) / 8, H / 2, -D2));
    g.add(box(1, H, 0.3, frameM, -W2 + 0.5, H / 2, -D2)); g.add(box(1, H, 0.3, frameM, W2 - 0.5, H / 2, -D2));
    const glass = new T.Mesh(new T.PlaneGeometry(RM.w - 2, H - 0.8), basic(0x88aaff, 0.06)); glass.position.set(0, H / 2 + 0.1, -D2 + 0.02); g.add(glass);
    const ship = new T.Group(); ship.add(box(0.9, 0.18, 0.3, toon(0x8a8f99), 0, 0, 0)); ship.add(box(0.3, 0.1, 0.6, toon(0x6a6f79), -0.2, 0, 0)); const eng = new T.Mesh(new T.SphereGeometry(0.08, 8, 6), basic(0x7fd3ff)); eng.position.set(-0.5, 0, 0); ship.add(eng); ship.position.set(-20, 2.6, -D2 - 0.5); ship.visible = false; g.add(ship);
    scene.add(g); return { tx, pane, ship }; })();
  // things in the room
  const colliders = [], usable = [], objs = {}, screens = [];
  const addCol = (x, z, w, d) => colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  function build(it) { const g = new T.Group(); g.position.set(it.x, 0, it.z); g.rotation.y = it.rot || 0; let w = 1, d = 1;
    if (it.type === 'bar') { w = 6; d = 1; g.add(box(6, 1.1, 0.9, toon(0x4a2e1e), 0, 0.55, 0)); g.add(box(6.2, 0.08, 1.1, toon(0x8a5a3a), 0, 1.12, 0)); g.add(box(6.4, 2.4, 0.3, toon(0x2a1c14), 0, 1.4, 1.0));
      for (let i = 0; i < 18; i++) { const b = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 0.32, 8), basic([0xffb347, 0x7fd3ff, 0xff6a9a, 0x9aff7a][i % 4], 0.85)); b.position.set(-2.8 + i * 0.33, 1.95 + (i % 3 === 0 ? 0.6 : 0), 0.9); g.add(b); }
      g.add(box(6.2, 0.04, 0.05, basic(neon), 0, 0.98, -0.47)); }
    else if (it.type === 'pool') { w = 3; d = 1.7; g.add(box(2.9, 0.18, 1.6, toon(0x3a2416), 0, 0.82, 0)); g.add(box(2.6, 0.04, 1.3, toon(0x1f6a3a), 0, 0.92, 0)); for (const [lx, lz] of [[-1.3, -0.65], [1.3, -0.65], [-1.3, 0.65], [1.3, 0.65]]) g.add(box(0.14, 0.75, 0.14, toon(0x2a1a10), lx, 0.38, lz));
      const cols = [0xf2f2f2, 0xffd23a, 0x2a5aff, 0xff3a3a, 0x7a2aff, 0xff8a2a, 0x2aa04a, 0x8a1a1a, 0x111111]; let k = 0; for (let row = 0; row < 4; row++) for (let j = 0; j <= row; j++) { const bm = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), toon(cols[(k++ % 8) + 1])); bm.position.set(0.5 + row * 0.08, 0.98, (j - row / 2) * 0.095); g.add(bm); }
      const cue = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), toon(0xf8f8f0)); cue.position.set(-0.7, 0.98, 0); g.add(cue); g.add(box(2.7, 0.03, 0.03, basic(neon, 0.6), 0, 2.9, 0)); }
    else if (it.type === 'cards') { w = 2.2; d = 2.2; const top = new T.Mesh(new T.CylinderGeometry(1, 1, 0.08, 28), toon(0x1f5a3a)); top.position.y = 0.8; g.add(top); const rim = new T.Mesh(new T.TorusGeometry(1, 0.06, 6, 28), toon(0x3a2416)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.84; g.add(rim); const leg = new T.Mesh(new T.CylinderGeometry(0.15, 0.3, 0.8, 10), toon(0x2a1a10)); leg.position.y = 0.4; g.add(leg); }
    else if (it.type === 'jukebox') { w = 1.1; d = 0.7; g.add(box(1, 1.6, 0.6, toon(0x5a2a1a), 0, 0.8, 0)); const arch = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.6, 16, 1, false, 0, Math.PI), toon(0x6a3a2a)); arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.position.set(0, 1.6, 0); g.add(arch);
      const glowB = box(0.8, 0.9, 0.05, basic(neon, 0.75), 0, 0.95, -0.31); glowB.name = 'jglow'; g.add(glowB); }
    else if (it.type === 'arcade') { w = 0.9; d = 0.9; g.add(box(0.8, 1.8, 0.7, toon(0x16161e), 0, 0.9, 0)); const sc = box(0.6, 0.5, 0.05, basic(hx(it.screen || '#7fd3ff'), 0.9), 0, 1.35, -0.36); sc.rotation.x = -0.25; g.add(sc); g.add(box(0.7, 0.08, 0.4, toon(0x26262e), 0, 1.0, -0.4)); g.add(box(0.8, 0.12, 0.72, basic(hx(it.screen || '#7fd3ff'), 0.8), 0, 1.86, 0)); }
    else if (it.type === 'tv') { w = 0; const fr = box(3.4, 2.0, 0.12, toon(0x111116), 0, it.y || 2.7, 0); g.add(fr); const c = document.createElement('canvas'); c.width = 512; c.height = 288; const tx = new T.CanvasTexture(c); const sc = new T.Mesh(new T.PlaneGeometry(3.2, 1.8), new T.MeshBasicMaterial({ map: tx })); sc.position.set(0, it.y || 2.7, 0.07); g.add(sc); objs.tvTex = { c, tx }; objs.tvScreen = sc; }
    else if (it.type === 'sofa') { w = 2.4; d = 1; g.add(box(2.4, 0.4, 0.9, toon(0x3a3550), 0, 0.2, 0)); g.add(box(2.4, 0.7, 0.25, toon(0x34304a), 0, 0.55, -0.4)); g.add(box(0.25, 0.55, 0.9, toon(0x34304a), -1.15, 0.35, 0)); g.add(box(0.25, 0.55, 0.9, toon(0x34304a), 1.15, 0.35, 0)); }
    else if (it.type === 'plant') { w = 0.6; d = 0.6; const pot = new T.Mesh(new T.CylinderGeometry(0.28, 0.22, 0.5, 10), toon(0x5a4a3a)); pot.position.y = 0.25; g.add(pot); for (let i = 0; i < 5; i++) { const lf = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), toon(0x2a7a4a)); lf.position.set(Math.cos(i * 1.3) * 0.18, 0.75 + i * 0.12, Math.sin(i * 1.3) * 0.18); g.add(lf); } }
    else if (it.type === 'viewport') { w = 0; }
    else if (it.type === 'holomap') { w = 3.2; d = 3.2;   // v0.280: the walk-around star map table: a round table with the cluster glowing over it
      const base = new T.Mesh(new T.CylinderGeometry(1.5, 1.7, 0.9, 32), toon(0x1c2633)); base.position.y = 0.45; g.add(base); const top = new T.Mesh(new T.CylinderGeometry(1.55, 1.55, 0.06, 40), basic(0x0e2a33)); top.position.y = 0.92; g.add(top);
      const rim = new T.Mesh(new T.TorusGeometry(1.55, 0.04, 6, 48), basic(neon)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.95; g.add(rim);
      const holo = new T.Group(); holo.position.y = 1.75; g.add(holo); const sys = (S.map && S.map.systems) || []; let mx = 1; for (const q of sys) mx = Math.max(mx, Math.abs(q.x - 50), Math.abs(q.y - 50));
      const known = q => SIM.chartLevel ? SIM.chartLevel(q) > 0 : true, here = S.map && S.map.here, dotG = new T.SphereGeometry(0.05, 8, 6);
      for (const q of sys) { if (q.br) continue; const m = new T.Mesh(dotG, basic(q.id === here ? 0xffc060 : known(q) ? 0x9fe6ff : 0x3a5a6a, 0.95)); m.position.set((q.x - 50) / mx * 1.3, ((q.x * 7 + q.y * 13) % 10 - 5) / 40, (q.y - 50) / mx * 1.3); if (q.id === here) m.scale.setScalar(2.2); holo.add(m); }
      if (here) { const hs = sys.find(q => q.id === here); if (hs) { const ring = new T.Mesh(new T.TorusGeometry(0.12, 0.012, 6, 20), basic(0xffc060)); ring.position.set((hs.x - 50) / mx * 1.3, 0, (hs.y - 50) / mx * 1.3); ring.rotation.x = Math.PI / 2; holo.add(ring); objs.holoHere = ring; } }
      for (const c0 of (S.fleet || [])) { try { const op = SIM.craftOps(c0); if (op.state === 'home') continue; const a = sys.find(q => q.id === op.a), b = sys.find(q => q.id === op.b); if (!b) continue; const k = a ? op.k || 0 : 1, x = a ? a.x + (b.x - a.x) * k : b.x, y = a ? a.y + (b.y - a.y) * k : b.y; const m = new T.Mesh(new T.ConeGeometry(0.04, 0.1, 6), basic(0x7fd3ff)); m.position.set((x - 50) / mx * 1.3, 0.08, (y - 50) / mx * 1.3); holo.add(m); } catch (e) {} }
      const beam = new T.Mesh(new T.CylinderGeometry(1.45, 1.5, 0.9, 32, 1, true), new T.MeshBasicMaterial({ color: neon, transparent: true, opacity: 0.07, side: T.DoubleSide, depthWrite: false })); beam.position.y = 1.42; g.add(beam);
      objs.holo = holo; }
    else if (it.type === 'captchair') { w = 2.6; d = 2.4;   // the raised captain's chair
      const dais = new T.Mesh(new T.CylinderGeometry(1.3, 1.4, 0.12, 28), toon(0x243040)); dais.position.y = 0.06; g.add(dais); const edge = new T.Mesh(new T.TorusGeometry(1.35, 0.03, 6, 40), basic(neon)); edge.rotation.x = Math.PI / 2; edge.position.y = 0.13; g.add(edge);
      g.add(box(0.8, 0.14, 0.75, toon(0x5a2a1e), 0, 0.32 * FS, 0)); g.add(box(0.8, 0.95, 0.14, toon(0x4a2218), 0, 0.32 * FS + 0.5, 0.36)); g.add(box(0.12, 0.3, 0.7, toon(0x3a1a12), -0.46, 0.32 * FS + 0.18, 0)); g.add(box(0.12, 0.3, 0.7, toon(0x3a1a12), 0.46, 0.32 * FS + 0.18, 0));
      g.add(box(0.3, 0.04, 0.2, basic(0x7fd3ff, 0.9), 0.46, 0.32 * FS + 0.35, -0.15)); g.add(box(0.3, 0.04, 0.2, basic(0xffc060, 0.9), -0.46, 0.32 * FS + 0.35, -0.15)); }
    else if (it.type === 'console') { w = 1.6; d = 0.9; g.add(box(1.5, 0.9, 0.7, toon(0x1e2834), 0, 0.45, 0)); const sc = box(1.3, 0.05, 0.55, basic(hx(it.screen || '#7fd3ff'), 0.85), 0, 0.93, -0.02); sc.rotation.x = -0.35; g.add(sc);
      g.add(box(1.4, 0.6, 0.06, toon(0x18202a), 0, 1.25, 0.32)); const up = box(1.2, 0.48, 0.02, basic(hx(it.screen || '#7fd3ff'), 0.35), 0, 1.25, 0.28); g.add(up); objs['con_' + it.id] = up; }
    else if (it.type === 'screen') { w = 0; const fr = box(2.6, 1.5, 0.1, toon(0x111116), 0, it.y || 2.7, 0); g.add(fr); const c = document.createElement('canvas'); c.width = 512; c.height = 300; const tx = new T.CanvasTexture(c); const sc = new T.Mesh(new T.PlaneGeometry(2.45, 1.36), new T.MeshBasicMaterial({ map: tx })); sc.position.set(0, it.y || 2.7, -0.06); sc.rotation.y = Math.PI; g.add(sc); screens.push({ it, c, tx }); }
    else if (it.type === 'coffee') { w = 1.4; d = 0.7; g.add(box(1.4, 0.95, 0.6, toon(0x2a3340), 0, 0.475, 0)); g.add(box(1.5, 0.06, 0.7, toon(0x8a6a4a), 0, 0.98, 0)); g.add(box(0.45, 0.55, 0.35, toon(0x3a3a44), -0.35, 1.28, 0.05)); g.add(box(0.06, 0.06, 0.02, basic(0xff4040), -0.25, 1.4, -0.13));   // v0.283: the Bridge's coffee station
      for (let i = 0; i < 4; i++) { const cup = new T.Mesh(new T.CylinderGeometry(0.05, 0.04, 0.1, 10), toon([0xf0e6d0, 0x7fd3ff, 0xffc060, 0xe0e0e0][i])); cup.position.set(0.15 + i * 0.14, 1.06, -0.1); g.add(cup); } }
    else if (it.type === 'mug') { w = 0; const m0 = new T.Mesh(new T.CylinderGeometry(0.06, 0.05, 0.12, 12), toon(0xffc060)); m0.position.y = 0.32 * FS + 0.38; g.add(m0); }
    else if (it.type === 'plaque' || it.type === 'photo') { w = 0; const c = document.createElement('canvas'); c.width = 512; c.height = 360; const x = c.getContext('2d');
      if (it.type === 'plaque') { x.fillStyle = '#3a2a12'; x.fillRect(0, 0, 512, 360); x.strokeStyle = '#e0b030'; x.lineWidth = 10; x.strokeRect(14, 14, 484, 332); x.fillStyle = '#ffd86a'; x.font = 'bold 44px serif'; x.textAlign = 'center'; x.fillText(String(S.shipName || 'The Virgin Gale').toUpperCase().slice(0, 18), 256, 110); x.font = '28px serif'; x.fillText('ARK OF THE LAST HUMAN WORLD', 256, 170); x.fillText('“Keep going.”', 256, 240); }
      else { x.fillStyle = '#d8e4ee'; x.fillRect(0, 0, 512, 360); x.fillStyle = '#1c2a3a'; x.fillRect(18, 18, 476, 300); const crew = (o.crowd || []).slice(0, 6); for (let i = 0; i < Math.max(4, crew.length); i++) { const px = 70 + i * 75; x.fillStyle = ['#ffc060', '#7fd3ff', '#9fd36a', '#ff9a7a', '#c77dff', '#f0e6d0'][i % 6]; x.beginPath(); x.arc(px, 170, 26, 0, Math.PI * 2); x.fill(); x.fillRect(px - 26, 200, 52, 90); } x.fillStyle = '#1c2a3a'; x.font = '26px sans-serif'; x.textAlign = 'center'; x.fillText('The Bridge crew', 256, 346); }
      const fr = box(1.5, 1.08, 0.06, toon(0x2a2018), 0, it.y || 1.7, 0); g.add(fr); const pl = new T.Mesh(new T.PlaneGeometry(1.4, 0.98), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); pl.position.set(0, it.y || 1.7, -0.04); pl.rotation.y = Math.PI; g.add(pl); }
    else if (it.type === 'intercom') { w = 0; g.add(box(0.36, 0.5, 0.08, toon(0x2a3340), 0, it.y || 1.4, 0)); for (let i = 0; i < 4; i++) g.add(box(0.24, 0.025, 0.02, toon(0x101418), 0, (it.y || 1.4) + 0.12 - i * 0.05, -0.05)); g.add(box(0.07, 0.07, 0.03, basic(0x4fc2b2), 0, (it.y || 1.4) - 0.16, -0.05)); }
    else if (it.type === 'camcore') { w = 1.2; d = 1.2; g.add(box(1.0, 1.0, 0.8, toon(0x1a2a30), 0, 0.5, 0)); const orb = new T.Mesh(new T.SphereGeometry(0.32, 20, 14), new T.MeshBasicMaterial({ color: 0x4fc2b2, transparent: true, opacity: 0.85 })); orb.position.y = 1.55; g.add(orb); objs.camOrb = orb;
      const halo = new T.Mesh(new T.TorusGeometry(0.5, 0.02, 6, 32), basic(0x9fe6d8, 0.7)); halo.position.y = 1.55; g.add(halo); objs.camHalo = halo; const lt = new T.PointLight(0x4fc2b2, 0.8, 5); lt.position.y = 1.6; g.add(lt); }
    else if (it.type === 'door') { w = 0; g.add(box(1.4, 2.5, 0.12, toon(0x2a2422), 0, 1.25, 0.02)); g.add(box(1.1, 2.25, 0.06, toon(0x4a3a32), 0, 1.13, -0.04)); g.add(box(0.08, 0.08, 0.1, basic(0xf0a63a), 0.4, 1.1, -0.1));   // v0.257: the Scrap Pit door, with its neon sign
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x2 = c.getContext('2d'); x2.fillStyle = 'rgba(0,0,0,0)'; x2.fillRect(0, 0, 512, 128); x2.font = 'bold 84px sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.shadowColor = it.neon || '#ff3b6b'; x2.shadowBlur = 24; x2.fillStyle = it.neon || '#ff3b6b'; x2.fillText(it.sign || 'SCRAP PIT', 256, 66);
      const sg = new T.Mesh(new T.PlaneGeometry(1.9, 0.48), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true })); sg.position.set(0, 2.85, -0.09); sg.rotation.y = Math.PI; g.add(sg); }
    scene.add(g); objs[it.id] = g; if (w) { const sw = Math.abs(Math.sin(it.rot || 0)) > 0.7; addCol(it.x, it.z, sw ? d : w, sw ? w : d); }
    if (it.use) usable.push(it); }
  for (const it of V.layout) build(it); if (o.remote) for (let i = usable.length - 1; i >= 0; i--) if (usable[i].use === 'cards' && !o.ui.cards) usable.splice(i, 1);
  const sf = s => { if (s.face != null) return s.face; const ob = V.layout.find(x => x.id === s.at); return ob ? Math.atan2(ob.x - s.x, ob.z - s.z) : 0; };
  for (const s of V.seats) { if (s.kind === 'chair') { const g = new T.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = sf(s); g.add(box(0.5, 0.06, 0.5, toon(0x3a2a20), 0, 0.3 * FS, 0)); g.add(box(0.5, 0.6, 0.06, toon(0x3a2a20), 0, 0.3 * FS + 0.3, -0.25)); scene.add(g); }
    else if (s.kind === 'stool') { const st = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.06, 12), toon(0x7a4a2a)); st.position.set(s.x, 0.3 * FS, s.z); scene.add(st); const lg = new T.Mesh(new T.CylinderGeometry(0.04, 0.06, 0.3 * FS, 6), toon(0x333333)); lg.position.set(s.x, 0.15 * FS, s.z); scene.add(lg); } }
  // ---------- people ----------
  const ML = o.D.mutationLooks, crowd = [], taken = new Set();
  const lookOf = p => { const muts = {}; if (p.remote) return { look: p.look, muts: p.muts || {} }; try { for (const x of SIM.mutations(p)) muts[x.zone] = { type: x.m.type, tier: x.m.tier }; } catch (e) {} let look = p.look; try { if (SIM.outfitOf && !SIM.isAlien(p)) look = SIM.outfitOf(p).look || look; } catch (e) {} return { look, muts }; };
  const orbits = [];   // v0.263: Companions ride along in the Game Room too
  function addComps(f, p) { if (!p || p.remote || !SIM.compHolder || !root.V3D.creature) return; for (const cm of (S.companions || []).filter(x => SIM.compHolder(x) === p)) { try { const L = SIM.compLook(cm.c); if (!L) continue; const m = root.V3D.creature(L.look, L.hues, 1); m.scale.multiplyScalar(0.5);
      const at = { shoulder: [0.24, 1.45, 0], neck: [0, 1.42, -0.14], orbit: [0.5, 1.95, 0], heel: [0.5, 0.05, 0.3] }[cm.ride] || [0.24, 1.45, 0]; m.position.set(at[0], at[1], at[2]); if (cm.ride === 'heel') m.scale.multiplyScalar(1.5); f.add(m); if (cm.ride === 'orbit') orbits.push(m); } catch (e) {} } }
  const fig = p => { const L = lookOf(p), f = root.V3D.person(L.look, L.muts, ML); f.scale.setScalar(FS); scene.add(f); addComps(f, p); return f; };
  const seatFree = at => V.seats.filter(s => (at === 'sofa' ? s.kind === 'sofa' : at === 'station' ? /^b_/.test(s.id) : s.at === at) && !taken.has(s.id));
  function placeNPC(n) {
    const sp = V.spots[V.actSpots[n.act] || 'chat'] || V.spots.chat; n.spot = V.actSpots[n.act] || 'chat'; n.anim = sp.anim || ''; n.prop = sp.prop || ''; n.sit = false; n.face = null;
    if (sp.seat) { const fr = seatFree(sp.seat); if (fr.length) { const s = fr[(hs(n.pid) % fr.length)]; taken.add(s.id); n.seat = s.id; n.tx = s.x; n.tz = s.z; n.face = sf(s); n.sit = true; return; } }
    const A = sp.area || V.spots.chat.area; const a = (hs(n.pid + n.act) % 628) / 100, rr = (hs(n.pid) % 100) / 100 * A[2]; n.tx = A[0] + Math.cos(a) * rr; n.tz = A[1] + Math.sin(a) * rr; if (sp.ring) { n.tx = A[0] + Math.cos(a) * 2.2; n.tz = A[1] + Math.sin(a) * 1.55; }
    n.face = sp.face != null ? sp.face : null; }
  const hs = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  for (const c of (o.remoteCrowd || o.crowd || SIM.venueCrowd(v.id))) { const p = c.look ? { id: c.pid, look: c.look, name: { first: c.name, last: '' }, remote: true } : S.people[c.pid]; if (!p) continue; const n = { p, pid: c.pid, act: c.act, name: c.name || SIM.fullName(p), look: c.look ? null : lookOf(p).look, regular: !!c.regular, f: fig(p), gait: { seed: (hs(c.pid) % 100) / 10 }, t0: Math.random() * 20 };
    placeNPC(n); const door = [W2 - 1, 0]; n.f.position.set(n.regular ? door[0] : n.tx, 0, n.regular ? door[1] : n.tz); n.walking = n.regular; if (n.face != null && !n.regular) n.f.rotation.y = n.face; if (n.prop && !calm()) root.V3D.hold(n.f, n.prop); crowd.push(n); }
  // the captain
  const capP = S.people[S.captain]; const me = { f: fig(capP), x: W2 - 1.5, z: 0, yaw: -Math.PI / 2, vx: 0, vz: 0, sit: null, emote: null, emoteT: 0, held: null, heldUntil: 0, walkTo: null, gait: { seed: 1 } };
  me.f.position.set(me.x, 0, me.z); me.f.rotation.y = me.yaw;
  // ---------- camera ----------
  const C = { yaw: -Math.PI / 2 + 0.5, pitch: 0.42, dist: 6.5, mode: 'follow', tx: me.x, ty: 1.4, tz: me.z };
  function size() { const rc = host.getBoundingClientRect(); const w = Math.max(50, rc.width), h = Math.max(50, rc.height); r.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); const tb = el.querySelector('.grtop'); if (tb) el.style.setProperty('--grtop', Math.round(tb.getBoundingClientRect().height) + 'px'); }   // side panels start under the top bar (it wraps on phones)
  size(); const ro = new ResizeObserver(size); ro.observe(host);
  function camUpdate(dt) { const k = calm() ? 1 : Math.min(1, dt * 6);
    if (C.mode === 'eyes') { ceil.visible = true; C.tx = me.x; C.tz = me.z; cam.position.set(me.x, (me.sit ? 1.15 : 1.62) * FS * 0.98, me.z); const dir = new T.Vector3(Math.sin(C.yaw), -Math.sin(C.pitch - 0.42) , Math.cos(C.yaw)); cam.lookAt(cam.position.clone().add(dir)); me.f.visible = false; return; }
    if (C.focus && C.mode === 'follow' && !calm() && performance.now() - C.user > 4000) { const want = Math.atan2(C.focus.x - C.tx, C.focus.z - C.tz); let d = (want - C.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; C.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 0.5); }   // v0.241: left alone, the camera drifts gently toward whoever's up at the table
    me.f.visible = true; const tgt = C.mode === 'top' ? { x: 0, y: 0, z: 0 } : { x: me.x, y: 1.2, z: me.z }; C.tx += (tgt.x - C.tx) * k; C.ty += (tgt.y - C.ty) * k; C.tz += (tgt.z - C.tz) * k;
    const dist = C.mode === 'top' ? 17 : C.dist, pitch = C.mode === 'top' ? 1.25 : C.pitch;
    let px = C.tx - Math.sin(C.yaw) * Math.cos(pitch) * dist, pz = C.tz - Math.cos(C.yaw) * Math.cos(pitch) * dist, py = C.ty + Math.sin(pitch) * dist;
    if (C.mode === 'top') { ceil.visible = false; } else { ceil.visible = true; px = Math.max(-W2 + 0.3, Math.min(W2 - 0.3, px)); pz = Math.max(-D2 + 0.3, Math.min(D2 - 0.3, pz)); py = Math.min(H - 0.2, py); }
    cam.position.set(px, py, pz); cam.lookAt(C.tx, C.ty, C.tz); }
  // ---------- input ----------
  const keys = {}; let drag = null, pinch = null, stick = { x: 0, y: 0 }, locked = false; C.user = performance.now(); C.focus = null;
  ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(ev => el.addEventListener(ev, () => { C.user = performance.now(); }, { passive: true, capture: true }));   // v0.241: any input hands the camera back
  function helpText() { const h = el.querySelector('#grhelp'); if (!h) return; const U = esc(String(o.ui.useKey || 'e').toUpperCase()), E = esc(String(o.ui.emoteKey || 't').toUpperCase());
    h.textContent = LOOK === 'stick' ? 'Thumb stick (bottom left) to walk · drag to look · tap the floor to walk there' : LOOK === 'mouse' ? (locked ? 'Move the mouse to look · WASD to walk (Shift runs) · ' + U + ' uses · hold ' + E + ' for emotes · Esc frees the mouse' : 'Click the room to look around with the mouse · WASD to walk · ' + U + ' uses') : 'WASD or arrows to walk (Shift runs) · drag to look · ' + U + ' uses · hold ' + E + ' for emotes'; }
  // v0.229: mouse look: click the room and the mouse turns you, no button held; Esc gives it back
  const plc = () => { locked = document.pointerLockElement === cv; if (!locked) for (const k in keys) if (k !== 'shift') { /* keep walking keys as they are */ } helpText(); };
  document.addEventListener('pointerlockchange', plc);
  cv.addEventListener('mousemove', e => { if (!locked) return; C.yaw -= e.movementX * 0.0035; C.pitch = Math.max(0.05, Math.min(1.35, C.pitch + e.movementY * 0.0025)); });
  const unlock = () => { if (document.pointerLockElement === cv && document.exitPointerLock) document.exitPointerLock(); };
  // v0.229: the thumb stick on phones
  setTimeout(() => { const sk = el.querySelector('#grstick'); if (!sk) return; const kn = sk.querySelector('.grknob'); let id = null;
    const mv = e => { const r = sk.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R0 = r.width / 2; let x = (e.clientX - cx) / R0, y = (e.clientY - cy) / R0; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } stick = { x, y }; kn.style.transform = `translate(${x * R0 * 0.6}px, ${y * R0 * 0.6}px)`; };
    sk.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; try { sk.setPointerCapture(id); } catch (x) {} mv(e); if (me.sit) stand(); });
    sk.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
    const up = e => { if (e.pointerId !== id) return; id = null; stick = { x: 0, y: 0 }; kn.style.transform = ''; }; sk.addEventListener('pointerup', up); sk.addEventListener('pointercancel', up); }, 0);
  const ray = new T.Raycaster();
  function floorAt(e) { const rc = cv.getBoundingClientRect(), v2 = new T.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); ray.setFromCamera(v2, cam); const pl = new T.Plane(new T.Vector3(0, 1, 0), 0), pt = new T.Vector3(); return ray.ray.intersectPlane(pl, pt) ? pt : null; }
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; });
  cv.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); if (pinch) return; C.yaw -= dx * 0.006; C.pitch = Math.max(0.05, Math.min(1.35, C.pitch + dy * 0.004)); });
  cv.addEventListener('pointerup', e => { if (LOOK === 'mouse' && e.pointerType === 'mouse' && !locked && drag && drag.moved < 8 && e.button === 0 && cv.requestPointerLock) { drag = null; try { const pr = cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch (x) {} return; }
    if (locked) { drag = null; return; }
    if (drag && drag.moved < 8 && (e.button === 0 || e.pointerType !== 'mouse')) { const pt = floorAt(e); if (pt) { me.walkTo = { x: pt.x, z: pt.z }; if (me.sit) stand(); } } drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = Math.max(2.2, Math.min(14, C.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  cv.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
  cv.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinch) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); C.dist = Math.max(2.2, Math.min(14, C.dist * pinch / d)); pinch = d; } }, { passive: true });
  cv.addEventListener('touchend', () => { pinch = null; }, { passive: true });
  const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
  function onKey(e, down) { if (typing() || document.querySelector('.pj-overlay, .sheet-back, .gmenu-back, .camwin.camover')) { for (const k in keys) keys[k] = false; return; } const k = e.key.toLowerCase(), EK = (o.ui.emoteKey || 't').toLowerCase();
    if (k === EK) { e.preventDefault(); if (down && !e.repeat && wheel.hidden) openWheel(true); else if (!down && wheel.dataset.hold === '1') pickWheel(); return; }
    if (!wheel.hidden) { if (down && /arrow/.test(k)) { e.preventDefault(); moveWheel(k === 'arrowright' || k === 'arrowdown' ? 1 : -1); } else if (down && k === 'enter') { e.preventDefault(); pickWheel(); } else if (down && k === 'escape') { e.preventDefault(); closeWheel(); } return; }
    if (down && k === 'escape' && (locked || document.pointerLockElement === cv)) { e.preventDefault(); unlock(); return; }   // v0.229: Esc gives the mouse back first
    if (down && k === 'escape' && !el.querySelector('#grside').hidden) { e.preventDefault(); toggleList(false); return; }
    if (down && k === String(o.ui.useKey || 'e').toLowerCase()) { e.preventDefault(); useNear(); return; }
    if (o.ui.ptt && k === String(o.ui.pttKey || 'v').toLowerCase()) { e.preventDefault(); if (!e.repeat) o.ui.ptt(down); return; }   // v0.225: hold to talk
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'q'].includes(k)) { keys[k] = down; if (down && me.sit && ['w', 's', 'a', 'd', 'arrowup', 'arrowdown'].includes(k)) stand(); if (/arrow|^[wasd]$/.test(k) && e.target === document.body) e.preventDefault(); } }
  helpText();
  const kd = e => onKey(e, true), ku = e => onKey(e, false); root.addEventListener('keydown', kd); root.addEventListener('keyup', ku);
  // v0.228: a key let go while something else had focus (Chrome's right-click menu, another window, a panel) must never leave you walking
  const letGo = () => { for (const k in keys) keys[k] = false; }; cv.addEventListener('contextmenu', e => { e.preventDefault(); letGo(); });
  root.addEventListener('blur', letGo); const visL = () => { if (document.hidden) letGo(); }; document.addEventListener('visibilitychange', visL);
  const focL = e => { if (e.target !== document.body && e.target !== cv && !/^(BUTTON)$/.test(e.target.tagName || '')) letGo(); }; document.addEventListener('focusin', focL);
  // ---------- moving ----------
  function blocked(x, z) { if (x < -W2 + 0.35 || x > W2 - 0.35 || z < -D2 + 0.6 || z > D2 - 0.35) return true; for (const c of colliders) if (x > c.x0 - 0.25 && x < c.x1 + 0.25 && z > c.z0 - 0.25 && z < c.z1 + 0.25) return true; return false; }
  function stepMe(dt) {
    let fx = 0, fz = 0; const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - (Math.abs(stick.y) > 0.15 ? stick.y : 0), sd = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + (Math.abs(stick.x) > 0.15 ? stick.x : 0);
    if (keys.arrowleft) C.yaw += dt * 1.8; if (keys.arrowright) C.yaw -= dt * 1.8;
    if (f || sd) { me.walkTo = null; fx = Math.sin(C.yaw) * f - Math.cos(C.yaw) * sd; fz = Math.cos(C.yaw) * f + Math.sin(C.yaw) * sd; }
    else if (me.walkTo) { const dx = me.walkTo.x - me.x, dz = me.walkTo.z - me.z, d = Math.hypot(dx, dz); if (d < 0.15) { me.walkTo = null; if (me.after) { const a = me.after; me.after = null; a(); } } else { fx = dx / d; fz = dz / d; } }
    const L = Math.hypot(fx, fz); if (L > 0) { fx /= L; fz /= L; const sp = (keys.shift ? R.run : R.walk) * dt; let nx = me.x + fx * sp, nz = me.z + fz * sp;
      if (!blocked(nx, nz)) { me.x = nx; me.z = nz; } else if (!blocked(nx, me.z)) me.x = nx; else if (!blocked(me.x, nz)) me.z = nz; else if (me.walkTo) { const near = Math.hypot(me.walkTo.x - me.x, me.walkTo.z - me.z) < 2.2, a = me.after; me.walkTo = null; me.after = null; if (near && a) a(); }   /* v0.237: close enough to the table: use it */
      const want = Math.atan2(fx, fz); let dd = want - me.yaw; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; me.yaw += dd * Math.min(1, dt * 12); me.moving = keys.shift ? 'run' : 'walk'; me.emote = null; } else me.moving = null;
    me.f.position.set(me.x, 0, me.z); me.f.rotation.y = me.yaw;
  }
  // ---------- using things ----------
  const SEATN = { sofa: 'Sit on the sofa', stool: 'Sit at the bar', chair: 'Sit down' };   // v0.233: any free seat can be sat on
  function nearSeat() { if (me.sit) return null; let best = null, bd = 1.2; for (const s0 of V.seats) { if (taken.has(s0.id)) continue; const d = Math.hypot(s0.x - me.x, s0.z - me.z); if (d < bd) { bd = d; best = s0; } } return best ? { type: 'seat', id: 'seat:' + best.id, x: best.x, z: best.z, seat: best, label: SEATN[best.kind] || 'Sit down', d: bd } : null; }
  function nearest() { const np = nearNPC(), th = nearest0(); if (np && (!th || np.d < (th.type === 'seat' ? Math.min(0.7, th.d) : 0.7))) return np; return th; }
  function nearest0() { const st0 = nearSeat(); /* stools only when you're right at one, so the bar stays easy to reach */ if (st0 && st0.d < (st0.seat.kind === 'stool' ? 0.62 : 0.8) && st0.seat.at !== 'cards') return st0; let best = null, bd = 1e9; for (const it of usable) { const d = Math.hypot(it.x - me.x, it.z - me.z) - (it.type === 'bar' ? 2.6 : it.type === 'viewport' ? 4.5 : it.type === 'tv' ? 3 : it.type === 'cards' ? 1.5 : it.type === 'pool' ? 1.6 : 0.6); if (d < R.reach && d < bd) { bd = d; best = it; } } return best; }
  function nearNPC() { let best = null, bd = 1.35; for (const n of crowd) { if (n.held) continue; const d = Math.hypot(n.f.position.x - me.x, n.f.position.z - me.z); if (d < bd) { bd = d; best = n; } } return best ? { type: 'npc', id: 'npc:' + best.pid, x: best.f.position.x, z: best.f.position.z, n: best, label: 'Talk to ' + best.name.split(' ')[0], d: bd } : null; }   // v0.279
  function useNear(it) { it = it || nearest(); if (!it) { o.ui.toast('Nothing to use right here. Walk up to something, or open 👥 In the room.'); return; } use(it); }
  function goUse(it) { const tx = it.type === 'bar' ? it.x : it.type === 'viewport' ? me.x : it.type === 'tv' ? it.x : it.x - Math.sin(it.rot || 0) * (it.stand || 1.1), tz = it.type === 'bar' ? it.z - 1.6 : it.type === 'viewport' ? -D2 + 1.4 : it.type === 'tv' ? it.z - 3.5 : it.z - Math.cos(it.rot || 0) * (it.stand || 1.1);
    if (me.sit) stand(); me.walkTo = { x: tx, z: tz }; me.after = () => { me.yaw = Math.atan2(it.x - me.x, it.z - me.z); use(it); }; }
  function use(it) { o.ui.sound('click'); for (const k in keys) keys[k] = false; unlock();
    if (it.type === 'seat') { if (taken.has(it.seat.id)) return o.ui.toast('Someone’s sitting there.'); sit(it.seat); return; }
    if (it.type === 'npc') return npcCard(it.n);   // v0.228: opening anything stops walking

    if (it.use === 'bar') return barMenu();
    if (it.use === 'jukebox') return o.ui.jukebox ? o.ui.jukebox() : o.ui.music();
    if (it.use === 'poojectile') return o.ui.arcade ? o.ui.arcade('poojectile') : null;
    if (it.use === 'scrappit') return o.ui.scrappit ? o.ui.scrappit() : null;   // v0.257
    if (it.use === 'hullrun') return o.ui.hullrun ? o.ui.hullrun() : null;   // v0.259
    if (it.use === 'slots') return o.ui.slots ? o.ui.slots({ host: el }) : null;   // v0.223
    if (it.use === 'pool') { const near = crowd.slice().sort((a, b) => Math.hypot(a.f.position.x - it.x, a.f.position.z - it.z) - Math.hypot(b.f.position.x - it.x, b.f.position.z - it.z)); return o.ui.pool && o.ui.pool({ near: near.map(n => n.pid), host: el }); }
    if (it.use === 'cards') { const free = V.seats.filter(x => x.at === 'cards' && !taken.has(x.id)); if (!free.length && !(me.sit && me.sit.at === 'cards')) return o.ui.toast('Every chair at the table is taken.');
      if (!(me.sit && me.sit.at === 'cards')) { const sct = free.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; sit(sct); }
      const at = crowd.filter(n => n.seat && (V.seats.find(x => x.id === n.seat) || {}).at === 'cards'), near = crowd.filter(n => !at.includes(n));
      return o.ui.cards && o.ui.cards({ at: at.map(n => n.pid), near: near.map(n => n.pid), join: pid => { const n = crowd.find(x => x.pid === pid); if (!n) return; const fr = V.seats.filter(x => x.at === 'cards' && !taken.has(x.id))[0]; if (!fr) return; if (n.seat) taken.delete(n.seat); taken.add(fr.id); n.seat = fr.id; n.tx = fr.x; n.tz = fr.z; n.face = sf(fr); n.sit = true; n.spot = 'cards'; n.anim = 'cards'; n.prop = 'cards'; n.walking = true; root.V3D.hold(n.f, ''); }, host: el, table: tableCards }); }
    if (it.use === 'command') { const cs = V.seats.find(x => x.captain); if (cs && !(me.sit && me.sit.id === cs.id)) sit(cs); return o.ui.command ? o.ui.command() : null; }   // v0.280: the Bridge
    if (it.use === 'holomap') { C.mode = 'follow'; C.pitch = 0.75; C.dist = 4.2; caption('The cluster, turning slowly over the table. Gold is us; blue cones are our craft.'); return o.ui.go ? o.ui.go('missions', 'map') : null; }
    if (it.use === 'console' || it.use === 'screen') { const [tab, seg] = String(it.go || '').split(':'); return o.ui.go ? o.ui.go(tab, seg) : null; }
    if (it.use === 'cam') { caption('CAM’s light brightens.'); return o.ui.cam ? o.ui.cam() : null; }
    if (it.use === 'goto') return o.ui.rooms ? gotoPanel() : null;
    if (it.use === 'snacks') return snackMenu(it);   // v0.283: little things to do
    if (it.use === 'water') { const g0 = objs[it.id]; if (g0 && !calm()) { g0.scale.setScalar(1.12); setTimeout(() => g0.scale.setScalar(1), 500); } caption(pick1(['You water the plant. It looks pleased.', 'A little water. The leaves perk up.', 'The plant drinks it up. Somebody has to look after it.'])); if (o.ui.small) o.ui.small('water'); return; }
    if (it.use === 'mug') { me.held = 'mug'; me.heldUntil = performance.now() / 1000 + R.holdSec; if (!calm()) root.V3D.hold(me.f, 'mug'); caption(pick1(['Your mug. It says WORLD’S OKAYEST CAPTAIN.', 'Your mug. Still warm. Somebody refilled it.', 'Your mug, with a chip on the rim you’ve grown fond of.'])); return; }
    if (it.use === 'plaque' || it.use === 'photo') { const side = el.querySelector('#grside'), L = o.ui.panel ? o.ui.panel(it.use) : { title: it.label, lines: [] }; side.innerHTML = `<h2 tabindex="-1" id="grplh">${esc(L.title)}</h2>${L.lines.map(t => `<p style="margin:4px 0">${esc(t)}</p>`).join('')}<button class="btn small" id="grplx">Close</button>`; side.hidden = false; side.querySelector('#grplx').onclick = () => { side.hidden = true; cv.focus(); }; side.querySelector('#grplh').focus(); return; }
    if (it.use === 'intercom') { const L = o.ui.intercom ? o.ui.intercom() : null; caption(L || 'Static. Then someone humming, badly.'); return; }
    if (it.use === 'viewport') { C.mode = 'follow'; C.yaw = Math.PI; C.pitch = 0.12; C.dist = 3.2; caption('Stars, and the colour of the nearest nebula.'); return; }
    if (it.use === 'tv') { C.yaw = 0; C.pitch = 0.25; C.dist = 5; return tvPanel(); } }
  // ---------- the bar ----------
  function barMenu() { const side = el.querySelector('#grside'); const price = n => o.ui.fmt(Math.max(1, Math.round(n * o.ui.price())));
    side.innerHTML = `<h2 tabindex="-1" id="grbarh">🍺 ${esc(v.name)}</h2><p class="muted" style="margin:0 0 6px;font-size:.85rem">Whatever you buy goes to ${esc(v.owner)}.</p><ul class="plain">${V.menu.map(m => `<li class="row" style="gap:6px;align-items:center;padding:4px 0"><span aria-hidden="true" style="font-size:1.3em">${m.icon}</span><span style="flex:1">${esc(m.label)}</span><button class="btn small" data-grbuy="${m.id}">Buy · ${price(m.price)}</button></li>`).join('')}</ul><button class="btn small" id="grbarx">Done</button>`;
    side.hidden = false; el.querySelector('#grlist').setAttribute('aria-expanded', 'false');
    side.querySelectorAll('[data-grbuy]').forEach(b => b.onclick = () => { const er = o.ui.buy ? o.ui.buy(b.dataset.grbuy) : SIM.venueBuy(v.id, b.dataset.grbuy); if (er) return o.ui.toast(er); const m = V.menu.find(x => x.id === b.dataset.grbuy); me.held = m.prop; me.heldUntil = performance.now() / 1000 + R.holdSec; if (!calm()) root.V3D.hold(me.f, m.prop); o.ui.sound('click'); caption(m.icon + ' ' + m.label + ' in hand.'); credits(); });
    side.querySelector('#grbarx').onclick = () => { side.hidden = true; cv.focus(); }; side.querySelector('#grbarh').focus(); }
  // ---------- v0.279: Go to: hop straight to another 3D room on this ship ----------
  function gotoPanel() { const side = el.querySelector('#grside'), L = o.ui.rooms ? o.ui.rooms() : [];
    side.innerHTML = `<h2 tabindex="-1" id="grgoh">🚪 Go to</h2><p class="muted" style="margin:0 0 6px;font-size:.85rem">Rooms you can walk around in on this ship. You go straight there.</p><ul class="plain">${L.map(r => `<li class="row" style="gap:6px;align-items:center;padding:3px 0"><span style="flex:1"><strong>${esc(r.icon || '🍸')} ${esc(r.name)}</strong><br><span class="muted" style="font-size:.82rem">${esc(r.where || '')}</span></span><button class="btn small" data-grgoto="${esc(r.id)}">Go</button></li>`).join('') || '<li class="muted">No other rooms to walk around in yet. Build another bar or game room, or a Bridge.</li>'}</ul><button class="btn small" id="grgox">Close</button>`;
    side.hidden = false; el.querySelector('#grgoto').setAttribute('aria-expanded', 'true');
    side.querySelectorAll('[data-grgoto]').forEach(b => b.onclick = () => { o.ui.sound('click'); o.ui.goRoom(b.dataset.grgoto); });
    side.querySelector('#grgox').onclick = () => { side.hidden = true; el.querySelector('#grgoto').setAttribute('aria-expanded', 'false'); cv.focus(); }; side.querySelector('#grgoh').focus(); }
  { const gb = el.querySelector('#grgoto'); if (gb) gb.onclick = () => { const side = el.querySelector('#grside'); if (!side.hidden && side.querySelector('#grgoh')) { side.hidden = true; gb.setAttribute('aria-expanded', 'false'); } else gotoPanel(); }; }
  // ---------- v0.279: talking to people (E, or tap) ----------
  function npcCard(n) { if (o.ui.tip) o.ui.tip('panel:roomtalk'); const side = el.querySelector('#grside'), p = n.p, local = !p.remote && SIM.venueChat; me.yaw = Math.atan2(n.f.position.x - me.x, n.f.position.z - me.z); if (!n.sit) n.f.rotation.y = Math.atan2(me.x - n.f.position.x, me.z - n.f.position.z);
    const line = local ? SIM.venueChat(n.pid) : 'Hey, Captain!', job = local && p.duty ? ((o.D.duties || []).find(x => x.id === p.duty) || {}).label : '';
    side.innerHTML = `<h2 tabindex="-1" id="grnpch">${esc(n.name)}</h2><p class="muted" style="margin:0 0 6px;font-size:.85rem">${esc((job ? job + ' · ' : '') + doing(n))}</p><p class="grsay">“${esc(line)}”</p>
      <div class="row" style="flex-wrap:wrap;gap:6px">${local ? `<button class="btn small" data-npc="drink">🍺 Buy them a drink</button><button class="btn small" data-npc="card">👤 Their card</button>` : ''}<button class="btn small" data-npc="wave">👋 Wave</button><button class="btn small" data-npc="x">Done</button></div>`;
    side.hidden = false; el.querySelector('#grlist').setAttribute('aria-expanded', 'false'); caption(n.name.split(' ')[0] + ': “' + line + '”');
    side.querySelectorAll('[data-npc]').forEach(b => b.onclick = () => { const k = b.dataset.npc;
      if (k === 'x') { side.hidden = true; cv.focus(); return; }
      if (k === 'card') { if (o.ui.person) o.ui.person(n.pid); return; }
      if (k === 'wave') { emote('wave'); caption(n.name.split(' ')[0] + ' waves back.'); return; }
      if (k === 'drink') { const er = SIM.venueTreat ? SIM.venueTreat(v.id, n.pid) : 'Not here.'; if (er) return o.ui.toast(er); o.ui.sound('click'); n.prop = 'mug'; if (!calm()) root.V3D.hold(n.f, 'mug'); caption(n.name.split(' ')[0] + ' raises a glass to you.'); credits(); npcCard(n); } });
    side.querySelector('#grnpch').focus(); }
  const pick1 = L => L[Math.floor(Math.random() * L.length)];
  function snackMenu(it) { const side = el.querySelector('#grside');   // v0.283: a free snack or drink (the Bridge's coffee station, the Quarters' fridge)
    side.innerHTML = `<h2 tabindex="-1" id="grsnh">${esc(it.label)}</h2><p class="muted" style="margin:0 0 6px;font-size:.85rem">On the house.</p><ul class="plain">${(it.menu || []).map(m => `<li class="row" style="gap:6px;align-items:center;padding:4px 0"><span aria-hidden="true" style="font-size:1.3em">${m.icon}</span><span style="flex:1">${esc(m.label)}</span><button class="btn small" data-grsn="${esc(m.id)}">Take one</button></li>`).join('')}</ul><button class="btn small" id="grsnx">Close</button>`;
    side.hidden = false; side.querySelectorAll('[data-grsn]').forEach(b => b.onclick = () => { const m = it.menu.find(x => x.id === b.dataset.grsn); if (m.prop) { me.held = m.prop; me.heldUntil = performance.now() / 1000 + R.holdSec; if (!calm()) root.V3D.hold(me.f, m.prop); } o.ui.sound('click'); caption(m.icon + ' ' + m.label + ' in hand.'); if (o.ui.small) o.ui.small('treat:' + m.label); });
    side.querySelector('#grsnx').onclick = () => { side.hidden = true; cv.focus(); }; side.querySelector('#grsnh').focus(); }
  // ---------- sitting ----------
  function sitNear() { let best = null, bd = 1.6; for (const s of V.seats) { if (taken.has(s.id)) continue; const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd) { bd = d; best = s; } } return best; }
  // v0.261: a game at the card table keeps its players' real bodies seated, and shows what's happening to them
  function holdAt(pids, at) { const out = []; if (!(me.sit && me.sit.at === at)) { const fr = V.seats.filter(x => x.at === at && !taken.has(x.id)).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (fr) sit(fr); }
    for (const pid of pids) { const n = crowd.find(x => x.pid === pid); if (!n) continue; n.held = true; if (n.seat && (V.seats.find(x => x.id === n.seat) || {}).at === at) { out.push(pid); continue; }
      const fr = V.seats.filter(x => x.at === at && !taken.has(x.id))[0]; if (!fr) continue; if (n.seat) taken.delete(n.seat); taken.add(fr.id); n.seat = fr.id; n.tx = fr.x; n.tz = fr.z; n.face = sf(fr); n.sit = true; n.spot = at; n.anim = at; n.prop = ''; n.walking = true; root.V3D.hold(n.f, ''); out.push(pid); } return out; }
  function unhold() { for (const n of crowd) if (n.held) { n.held = false; if (n.extraMuts) bodyMuts(n.pid, null); } if (me.extraMuts) bodyMuts('me', null); }
  function bodyMuts(pid, muts) {   // swap a body for one wearing these mutations on top of its own (null puts it back)
    const isMe = pid === 'me', n = isMe ? me : crowd.find(x => x.pid === pid); if (!n || !n.f) return; const key = JSON.stringify(muts || null); if ((n.extraKey || 'null') === key) return; n.extraKey = key; n.extraMuts = muts || null;
    const p = isMe ? S.people[S.captain] : (n.p || S.people[pid]); if (!p) return; const L = lookOf(p), mm = Object.assign({}, L.muts, muts || {}), old = n.f, f = root.V3D.person(L.look, mm, ML); f.scale.setScalar(FS); f.position.copy(old.position); f.rotation.copy(old.rotation); f.visible = old.visible; scene.remove(old); scene.add(f); addComps(f, p); n.f = f; if (isMe) f.userData.me = true; }
  function sit(s) { me.sit = s; me.x = s.x; me.z = s.z; me.yaw = sf(s); me.walkTo = null; me.f.position.set(me.x, 0, me.z); me.f.rotation.y = me.yaw; caption('You sit down.'); }
  function stand() { if (!me.sit) return; const s = me.sit; me.sit = null; me.x = s.x - Math.sin(sf(s)) * 0.7; me.z = s.z - Math.cos(sf(s)) * 0.7; if (blocked(me.x, me.z)) { me.x = s.x; me.z = s.z + 0.8; } }
  // ---------- emotes ----------
  const wheel = el.querySelector('#grwheel'); let wSel = 0; const EM = V.emotes.concat([{ id: 'sit', icon: '🪑', label: 'Sit / stand' }]);
  function openWheel(hold) { wSel = 0; wheel.dataset.hold = hold ? '1' : ''; const grid = innerWidth < 600;
    wheel.className = 'grwheel' + (grid ? ' grid' : ''); wheel.innerHTML = `<div class="grwring" role="menu" aria-label="Emotes">${EM.map((m, i) => { const a = (i / EM.length) * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * 120, y = Math.sin(a) * 120; return `<button role="menuitem" class="grwi${i === wSel ? ' on' : ''}" data-wi="${i}" style="${grid ? '' : `transform:translate(${x}px,${y}px)`}"><span aria-hidden="true">${m.icon}</span><span class="grwl">${esc(m.label)}</span></button>`; }).join('')}<div class="grwc" aria-hidden="true">${esc(EM[0].label)}</div></div>`;
    wheel.hidden = false; wheel.querySelectorAll('[data-wi]').forEach(b => { b.onmouseenter = () => setWheel(+b.dataset.wi); b.onfocus = () => setWheel(+b.dataset.wi); b.onclick = () => { setWheel(+b.dataset.wi); pickWheel(); }; });
    wheel.onmousemove = e => { if (grid) return; const rc = wheel.querySelector('.grwring').getBoundingClientRect(), dx = e.clientX - (rc.left + rc.width / 2), dy = e.clientY - (rc.top + rc.height / 2); if (Math.hypot(dx, dy) < 40) return; let a = Math.atan2(dy, dx) + Math.PI / 2; if (a < 0) a += Math.PI * 2; setWheel(Math.round(a / (Math.PI * 2) * EM.length) % EM.length); };
    wheel.onclick = e => { if (e.target === wheel) closeWheel(); };
    if (!hold) wheel.querySelector('[data-wi="0"]').focus(); o.ui.announce('Emotes. Arrow keys to choose, Enter to use.'); }
  function setWheel(i) { wSel = i; wheel.querySelectorAll('[data-wi]').forEach(b => b.classList.toggle('on', +b.dataset.wi === i)); const c = wheel.querySelector('.grwc'); if (c) c.textContent = EM[i].label; }
  function moveWheel(d) { setWheel((wSel + d + EM.length) % EM.length); const b = wheel.querySelector(`[data-wi="${wSel}"]`); if (b && wheel.dataset.hold !== '1') b.focus(); }
  function closeWheel() { wheel.hidden = true; wheel.innerHTML = ''; }
  function pickWheel() { const m = EM[wSel]; closeWheel(); if (!m) return; emote(m.id); }
  function emote(id) { if (id === 'sit') { if (me.sit) { stand(); caption('You stand up.'); } else { const s = sitNear(); if (s) sit(s); else o.ui.toast('No free seat right here. Walk up to a stool, chair or sofa.'); } return; }
    const m = V.emotes.find(x => x.id === id); if (!m) return; me.emAt = Date.now(); me.emote = (me.sit && m.seated) ? m.seated : id; me.emoteT = performance.now() / 1000 + (id === 'dance' ? 12 : id === 'vape' ? 8 : 4);
    if (m.prop && !calm()) root.V3D.hold(me.f, m.prop); caption(m.icon + ' ' + m.label + (me.sit ? ' (sitting)' : '')); o.ui.sound('click');
    for (const n of crowd) { const d = Math.hypot(n.f.position.x - me.x, n.f.position.z - me.z); if (d < 4 && ['wave', 'cheer', 'toast', 'laugh'].includes(id) && hs(n.pid + performance.now()) % 3 === 0) { n.react = { anim: id === 'toast' ? 'toast' : id === 'laugh' ? 'laugh' : 'wave', until: performance.now() / 1000 + 3 }; } } }
  // ---------- list view (everything here, as text and buttons) ----------
  function toggleList(on) { const side = el.querySelector('#grside'), b = el.querySelector('#grlist'); on = on == null ? side.hidden || !side.querySelector('#grlisth') : on; if (!on) { side.hidden = true; b.setAttribute('aria-expanded', 'false'); return; }
    side.innerHTML = `<h2 tabindex="-1" id="grlisth">👥 In ${esc(v.name)}</h2><h3 style="margin:6px 0 2px">Things</h3><ul class="plain">${usable.map(it => `<li class="row" style="gap:6px;align-items:center;padding:2px 0"><span style="flex:1">${esc(it.label)}</span><button class="btn small" data-grgo="${it.id}">${esc(it.prompt || 'Go')}</button></li>`).join('')}
      <li class="row" style="gap:6px;align-items:center;padding:2px 0"><span style="flex:1">Somewhere to sit</span><button class="btn small" id="grsitnear">Sit down</button></li></ul>
      <h3 style="margin:8px 0 2px">People (${crowd.length})</h3><ul class="plain">${crowd.map(n => `<li class="row" style="padding:2px 0;gap:6px;align-items:center"><span style="flex:1"><button class="linkish" data-grp="${esc(n.pid)}">${esc(n.name)}</button> <span class="muted" style="font-size:.85rem">${esc(doing(n))}</span></span><button class="btn small" data-grtalk="${esc(n.pid)}">Talk</button></li>`).join('') || '<li class="muted">Nobody else is here right now.</li>'}</ul>${o.ui.invite ? '<p style="margin:8px 0 0"><button class="btn small" id="grinvite">💌 Invite a fleetmate</button></p>' : ''}`;
    side.hidden = false; b.setAttribute('aria-expanded', 'true');
    side.querySelectorAll('[data-grgo]').forEach(x => x.onclick = () => { const it = usable.find(q => q.id === x.dataset.grgo); toggleList(false); goUse(it); });
    side.querySelectorAll('[data-grp]').forEach(x => x.onclick = () => { if (o.ui.person) o.ui.person(x.dataset.grp); });
    side.querySelectorAll('[data-grtalk]').forEach(x => x.onclick = () => { const n = crowd.find(q => q.pid === x.dataset.grtalk); if (!n) return; toggleList(false); npcCard(n); });   // talking from the list doesn't need you to cross the room
    side.querySelector('#grsitnear').onclick = () => { let best = null, bd = 1e9; for (const s of V.seats) { if (taken.has(s.id)) continue; const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd) { bd = d; best = s; } } if (!best) return o.ui.toast('Every seat is taken.'); toggleList(false); me.walkTo = { x: best.x - Math.sin(sf(best)) * 0.6, z: best.z - Math.cos(sf(best)) * 0.6 }; me.after = () => sit(best); };
    const ib = side.querySelector('#grinvite'); if (ib) ib.onclick = () => o.ui.invite();   // v0.236
    side.querySelector('#grlisth').focus(); }
  const DOING = { station: 'on duty at a station', map: 'at the star map table', drink: 'having a drink at the bar', cards: 'playing cards', gamble: 'gambling at cards', dance: 'dancing', watch: 'watching the TV', view: 'looking out the viewport', vape: 'vaping by the window', pool: 'watching the pool table', arcade: 'at the arcade cabinets', chat: 'chatting' };
  const doing = n => (n.regular ? 'just came in, ' : '') + (DOING[n.spot] || 'hanging out');
  // ---------- captions, credits, the TV ----------
  let capT = 0; function caption(t) { const c = el.querySelector('#grcap'); c.textContent = t; c.classList.add('on'); clearTimeout(capT); capT = setTimeout(() => c.classList.remove('on'), 3500); }
  function credits() { const c = el.querySelector('#grcred'); if (c) c.textContent = '💳 ' + o.ui.credits(); }
  const tvLine = () => o.ui.tvLine ? o.ui.tvLine() : 'Ship news';
  let tvAt = -99; function drawTV(t) { if (!objs.tvTex || t - tvAt < 6) return; tvAt = t; const { c, tx } = objs.tvTex, x = c.getContext('2d'); x.fillStyle = '#0a1020'; x.fillRect(0, 0, 512, 288); x.fillStyle = '#7fd3ff'; x.font = 'bold 26px sans-serif'; x.fillText('📺 ' + (V.tv.lines[Math.abs(Math.floor((+t || 0) / 6)) % V.tv.lines.length] || V.tv.lines[0]), 20, 44);
    x.fillStyle = '#f0f0f0'; x.font = '22px sans-serif'; const words = tvLine().split(' '); let line = '', y = 96; for (const w of words) { if (x.measureText(line + w).width > 470) { x.fillText(line, 20, y); line = ''; y += 30; if (y > 260) break; } line += w + ' '; } if (y <= 260) x.fillText(line, 20, y); tx.needsUpdate = true; }
  // ---------- cards on the card table (from the card game) ----------
  const cardTex = {}; let tableGrp = null;
  function cardMat(c) { const k = c ? c.r + c.s : 'back'; if (cardTex[k]) return cardTex[k]; const cvs = document.createElement('canvas'); cvs.width = 64; cvs.height = 90; const x = cvs.getContext('2d'); x.fillStyle = c ? '#f8f6ee' : '#7a2a3a'; x.fillRect(0, 0, 64, 90); x.strokeStyle = '#222'; x.lineWidth = 3; x.strokeRect(1, 1, 62, 88);
    if (c) { const K = root.CARDS; x.fillStyle = K.colour ? K.colour(c) : (K.red(c) ? '#c0202a' : '#111'); x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText(K.short(c).slice(0, -1), 32, 38); x.font = '32px sans-serif'; x.fillText(K.short(c).slice(-1), 32, 76); } else { x.strokeStyle = '#e0b04a'; x.strokeRect(8, 8, 48, 74); }
    return (cardTex[k] = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cvs) })); }
  // v0.231: chips on the table, a dealer (a CAM drone) behind it, and the roulette wheel when it's out
  const CHIPC = [0xd23a3a, 0x2a6ad2, 0x2aa04a, 0x222222, 0xe0b030];
  function chips(g, x, z, amt) { const n = Math.min(12, Math.max(1, Math.ceil(amt / 5))); for (let k = 0; k < n; k++) { const c = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.012, 14), toon(CHIPC[k % CHIPC.length])); c.position.set(x + (k % 3 === 2 ? 0.004 : 0), 0.008 + k * 0.012, z); g.add(c); } }
  let drone = null; function dealerDrone(on) { const tb = V.layout.find(x => x.type === 'cards'); if (!tb) return; if (!on) { if (drone) { scene.remove(drone); drone = null; } return; } if (drone) return;
    drone = new T.Group(); const body = new T.Mesh(new T.SphereGeometry(0.22, 16, 12), toon(0xb8c4d0)); drone.add(body); const eye = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), basic(0x7fd3ff)); eye.position.set(0, 0.02, 0.19); drone.add(eye);
    const ring = new T.Mesh(new T.TorusGeometry(0.26, 0.02, 6, 24), toon(0x5a6474)); ring.rotation.x = Math.PI / 2; drone.add(ring); drone.position.set(tb.x, 1.55, tb.z - 1.05); drone.userData.base = 1.55; scene.add(drone); }
  let rlWheel = null, rlSpin = null; function tableRlWheel(st) { const tb = V.layout.find(x => x.type === 'cards'); if (!tb) return; if (!st) { if (rlWheel) scene.remove(rlWheel); rlWheel = null; rlSpin = null; return; }
    if (!rlWheel) { rlWheel = new T.Group(); const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), W = (root.ROUL && root.ROUL.WHEEL) || [0]; for (let i = 0; i < W.length; i++) { const a = i / W.length * Math.PI * 2, a2 = a + Math.PI * 2 / W.length, n = W[i]; x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 250, a, a2); x.closePath(); x.fillStyle = n === 0 ? '#1f8a3a' : (root.ROUL.colour(n) === 'red' ? '#b02020' : '#151515'); x.fill(); x.strokeStyle = '#c8a24a'; x.stroke(); const m = (a + a2) / 2; x.save(); x.translate(256 + Math.cos(m) * 215, 256 + Math.sin(m) * 215); x.rotate(m + Math.PI / 2); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText(String(n), 0, 8); x.restore(); }
      x.beginPath(); x.arc(256, 256, 130, 0, 7); x.fillStyle = '#3a2416'; x.fill(); const disc = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.03, 48), [toon(0x3a2416), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }), toon(0x3a2416)]); rlWheel.add(disc); rlWheel.userData.disc = disc;
      const rim = new T.Mesh(new T.TorusGeometry(0.44, 0.03, 8, 48), toon(0x6a4a2a)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.02; rlWheel.add(rim); const ball = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), toon(0xf8f6ee)); ball.position.set(0, 0.04, 0.36); rlWheel.add(ball); rlWheel.userData.ball = ball;
      rlWheel.position.set(tb.x, 0.88, tb.z); scene.add(rlWheel); }
    if (st.spin) rlSpin = { t0: performance.now(), dur: calm() ? 1 : st.spin.dur || 3200, n: st.spin.n }; }
  function stepTable(t) { stepPot(); if (drone) { drone.position.y = drone.userData.base + (calm() ? 0 : Math.sin(t * 2) * 0.04); drone.lookAt(me.x, 1.3, me.z); }
    if (rlWheel && rlSpin) { const W = root.ROUL.WHEEL, k = Math.min(1, (performance.now() - rlSpin.t0) / rlSpin.dur), e = 1 - Math.pow(1 - k, 3), idx = Math.max(0, W.indexOf(rlSpin.n)), m = (idx + 0.5) / W.length * Math.PI * 2;
      const phi = (1 - e) * 14, D = rlWheel.userData.disc; D.rotation.y = phi;   // the pocket's spot on the disc (cylinder cap mapping: local x = −sin m, z = cos m), turned with it
      const lx = -Math.sin(m) * 0.31, lz = Math.cos(m) * 0.31, px = lx * Math.cos(phi) + lz * Math.sin(phi), pz = -lx * Math.sin(phi) + lz * Math.cos(phi);
      const ba = (1 - e) * -26 + 1.2, ox = Math.cos(ba) * 0.37, oz = Math.sin(ba) * 0.37, w2 = Math.pow(e, 6); rlWheel.userData.ball.position.set(ox + (px - ox) * w2, 0.04, oz + (pz - oz) * w2); if (k >= 1) rlSpin = null; } }
  function tableCards(st) { const tb = V.layout.find(x => x.type === 'cards'); if (!tb) return; if (tableGrp) { scene.remove(tableGrp); } tableGrp = new T.Group(); tableGrp.position.set(tb.x, 0.85, tb.z); scene.add(tableGrp);
    if (st && st.kind === 'rl') { if (!st.dealerPid) dealerDrone(true); tableRlWheel(st); tableTalk(st, tb); return; } if (!st) { dealerDrone(false); tableRlWheel(null); tableTalk({}, tb); return; } tableRlWheel(null); if (!st.dealerPid) dealerDrone(true);
    if (st.pot && !(st.win && st.win.length)) chips(tableGrp, 0.25, 0.25, st.pot);
    tableTalk(st, tb);
    const geo = new T.PlaneGeometry(0.2, 0.28); (st.board || []).forEach((c, i) => { const m = new T.Mesh(geo, cardMat(c)); m.rotation.x = -Math.PI / 2; m.position.set((i - (st.board.length - 1) / 2) * 0.24, 0.001, 0); tableGrp.add(m); });
    const seatsAt = V.seats.filter(x => x.at === 'cards'); (st.seats || []).forEach((s, i) => { const who = s.id === 'me' ? (me.sit && me.sit.at === 'cards' ? me.sit : null) : (crowd.find(n => n.pid === s.id) || {}).seat; const se = typeof who === 'string' ? seatsAt.find(x => x.id === who) : who; if (!se || s.state === 'fold' || s.state === 'out') return;
      const dx = se.x - tb.x, dz = se.z - tb.z, L = Math.hypot(dx, dz) || 1; for (let k = 0; k < s.n; k++) { const m = new T.Mesh(geo, cardMat(null)); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(dx, dz); m.position.set(dx / L * 0.62 + (k - (s.n - 1) / 2) * 0.12 * (dz / L), 0.002 + k * 0.001, dz / L * 0.62 - (k - (s.n - 1) / 2) * 0.12 * (dx / L)); tableGrp.add(m); } if (s.bet) chips(tableGrp, dx / L * 0.4 + 0.12 * (dz / L), dz / L * 0.4 - 0.12 * (dx / L), s.bet); }); }
  /* v0.241: at the card table: a name banner over whoever's up ("thinking…" while the crew decide), the pot sliding to the winner,
     the camera drifting toward the actor, and a crew member dealing when one works here (CAM's drone otherwise) */
  function labelSprite(text, bg, fg) { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = bg || '#000000c0'; x.beginPath(); x.roundRect ? x.roundRect(4, 4, 504, 88, 24) : x.rect(4, 4, 504, 88); x.fill(); x.fillStyle = fg || '#fff'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 50, 490);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(1.3, 0.244, 1); sp.renderOrder = 9; return sp; }
  let turnTag = null, turnKey = '', potFly = null, potHand = null, dealerFig = null;
  function seatOf(id) { const seatsAt = V.seats.filter(x => x.at === 'cards'); if (id === 'me') return me.sit && me.sit.at === 'cards' ? me.sit : null; const n = crowd.find(c => c.pid === id); if (n && n.seat) return seatsAt.find(x => x.id === n.seat) || null; const ot = others.get && others.get(id); return ot && ot.f ? { x: ot.f.position.x, z: ot.f.position.z } : null; }
  function tableTalk(st, tb) {
    const tk = st.turn ? st.turn.id + ':' + (st.turn.thinking ? 1 : 0) : ''; if (tk !== turnKey) { turnKey = tk; if (turnTag) { scene.remove(turnTag); turnTag = null; } C.focus = null;
      if (st.turn) { const se = seatOf(st.turn.id); if (se) { turnTag = labelSprite(st.turn.id === 'me' ? 'Your turn' : st.turn.name + (st.turn.thinking ? ' · thinking…' : '’s turn'), st.turn.id === 'me' ? '#e0a03a' : '#000000c0', st.turn.id === 'me' ? '#000' : '#fff'); turnTag.position.set(se.x, 2.45, se.z); scene.add(turnTag); if (st.turn.id !== 'me') C.focus = { x: se.x, z: se.z }; } } }
    if (st.win && st.win.length && potHand !== st.hand && (st.pot || 0) > 0) { potHand = st.hand; const se = seatOf(st.win[0]); if (se && !calm()) { if (potFly) scene.remove(potFly); potFly = new T.Group(); chips(potFly, 0, 0, st.pot); potFly.position.set(tb.x + 0.25, 0.85, tb.z + 0.25); scene.add(potFly); potFly.userData = { t0: performance.now(), from: potFly.position.clone(), to: new T.Vector3(tb.x + (se.x - tb.x) * 0.55, 0.85, tb.z + (se.z - tb.z) * 0.55) }; } }
    if (st.dealerPid !== (dealerFig && dealerFig.pid)) { if (dealerFig && dealerFig.n) { dealerFig.n.tx = dealerFig.was.x; dealerFig.n.tz = dealerFig.was.z; dealerFig.n.walking = true; dealerFig.n.anim = ''; } dealerFig = null;
      const n = st.dealerPid && crowd.find(c => c.pid === st.dealerPid); if (n) { dealerFig = { pid: st.dealerPid, n, was: { x: n.f.position.x, z: n.f.position.z } }; if (n.seat) { taken.delete(n.seat); n.seat = null; } n.sit = false; n.tx = tb.x; n.tz = tb.z - 1.25; n.face = 0; n.walking = true; n.spot = 'cards'; n.anim = 'cards'; n.prop = 'cards'; } }
    if (dealerFig) dealerDrone(false); }
  function stepPot() { if (!potFly) return; const U = potFly.userData, k = Math.min(1, (performance.now() - U.t0) / 900), e = 1 - Math.pow(1 - k, 3); potFly.position.lerpVectors(U.from, U.to, e); potFly.position.y = 0.85 + Math.sin(k * Math.PI) * 0.12; if (k >= 1 && performance.now() - U.t0 > 2500) { scene.remove(potFly); potFly = null; } }
  // ---------- the TV: anyone walks up and puts on a YouTube video or playlist; it plays on the wall, or popped out ----------
  const TV = { id: null, list: null, el: null, pop: false, hide: false, vol: o.ui.tvVol != null ? o.ui.tvVol : 0.8, mute: false, cc: !!o.ui.captions };
  function ytParse(u) { u = String(u || '').trim(); let m, id = null, list = null; try { const x = new URL(u); list = x.searchParams.get('list'); if (/youtu\.be$/.test(x.hostname)) id = x.pathname.slice(1).split('/')[0]; else if ((m = x.pathname.match(/\/(embed|shorts|live)\/([\w-]{11})/))) id = m[2]; else id = x.searchParams.get('v'); } catch (e) { if (/^[\w-]{11}$/.test(u)) id = u; } if (id && !/^[\w-]{11}$/.test(id)) id = null; if (list && !/^[\w-]{10,64}$/.test(list)) list = null; return id || list ? { id, list } : null; }
  function tvCmd(func, args) { const f = TV.el && TV.el.querySelector('iframe'); if (f && f.contentWindow) try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), '*'); } catch (e) {} }
  function tvVolume() { const near = Math.max(0.15, Math.min(1, 1 - (Math.hypot(me.x - 0, me.z - 5.8) - 3) / 14)); tvCmd(TV.mute || TV.hide ? 'mute' : 'unMute'); tvCmd('setVolume', [Math.round(100 * TV.vol * (TV.pop ? 1 : near))]); }
  function tvStart(p, opt) { opt = opt || {}; const keepT0 = opt.keepT0 ? TV.t0 : null, keepKey = opt.remoteKey || null; tvStop(); TV.id = p.id; TV.list = p.list; TV.t0 = keepT0 != null ? keepT0 : Date.now() - (p.start || 0) * 1000; TV.remote = !!opt.remote; TV.remoteKey = keepKey; TV.cam = null; TV.vid = p.id || null; TV.idx = p.index != null ? p.index : null; TV.pos = null; TV.fixT = Date.now(); if (!opt.remote && !opt.quiet) TV.pickAt = Date.now();
    const q = new URLSearchParams({ autoplay: '1', enablejsapi: '1', playsinline: '1', rel: '0', cc_load_policy: TV.cc ? '1' : '0', origin: location.origin }); if (p.list) q.set('list', p.list); if (p.list && p.index != null) q.set('index', String(p.index)); if (p.start) q.set('start', String(Math.max(0, Math.round(p.start))));
    const src = 'https://www.youtube-nocookie.com/embed/' + (p.id || 'videoseries') + '?' + q.toString(); const d = document.createElement('div'); d.className = 'grtv'; d.innerHTML = `<iframe title="The TV" width="640" height="360" src="${esc(src)}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    el.appendChild(d); TV.el = d; TV.hide = false; const ifr = d.querySelector('iframe'); ifr.addEventListener('load', () => { setTimeout(tvVolume, 600); try { ifr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'grtv', channel: 'widget' }), '*'); } catch (e) {} });
    caption('📺 On the TV now.'); if (o.ui.onTv && !opt.remote && !opt.quiet) o.ui.onTv(p); }   // v0.271: only a real pick tells the host; tuning in to the host's TV never does
  // v0.271: the YouTube player tells us which video is on and where it is, so a guest who walks in lands close to the host and then plays on freely
  function tvInfo(e) { const f = TV.el && TV.el.querySelector('iframe'); if (!f || e.source !== f.contentWindow) return; let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (er) { return; } if (!d || d.event !== 'infoDelivery' || !d.info) return; const I = d.info;
    if (I.currentTime != null) TV.pos = { t: +I.currentTime, at: Date.now() }; if (I.playlistIndex != null) TV.idx = I.playlistIndex; if (I.videoData && I.videoData.video_id) TV.vid = I.videoData.video_id; if (I.playerState != null) TV.state = I.playerState; }
  root.addEventListener('message', tvInfo);
  function tvPosNow() { if (!TV.pos) return null; return TV.pos.t + (TV.state === 1 ? (Date.now() - TV.pos.at) / 1000 : 0); }
  function tvStop() { if (TV.cam) { try { TV.cam.stop(); } catch (e) {} TV.cam = null; } if (TV.el) TV.el.remove(); TV.el = null; TV.id = TV.list = null; TV.pop = false; }
  function tvCam(tab, src) {   // v0.261: the camera channel — any ship we can see, inside, outside or in space (just on your own screen)
    if (!o.ui.camFeed) return; if (TV.cam && TV.el) { TV.cam.set({ tab, src }); return; } tvStop(); const d = document.createElement('div'); d.className = 'grtv cam'; d.innerHTML = '<div class="grcamhost"></div><p class="grcamcap" aria-live="off"></p>'; el.appendChild(d); TV.el = d; TV.hide = false;
    const cp = d.querySelector('.grcamcap'); TV.cam = o.ui.camFeed(d.querySelector('.grcamhost'), t => { if (cp.textContent !== t) cp.textContent = t || ''; }); TV.cam.set({ tab, src }); caption('📺 The camera channel.'); }
  function tvRemember(url, p) { if (!o.ui.tvLinks) return; const L = o.ui.tvLinks(); L.recent = [{ url, kind: p.list ? 'playlist' : 'video', at: Date.now() }].concat(L.recent.filter(r => r.url !== url)); o.ui.saveTvLinks(L); }
  function tvPlace() { if (!TV.el) return; const d = TV.el; d.classList.toggle('pop', TV.pop); d.style.visibility = TV.hide ? 'hidden' : '';
    if (TV.pop || TV.hide) { d.style.transform = ''; return; }
    const sc = objs.tvScreen; if (!sc) return; const rc = host.getBoundingClientRect(), pts = []; const toCam = cam.position.clone().sub(sc.getWorldPosition(new T.Vector3())), nrm = new T.Vector3(0, 0, 1).applyQuaternion(sc.getWorldQuaternion(new T.Quaternion()));
    if (toCam.dot(nrm) <= 0) { d.style.visibility = 'hidden'; return; }
    for (const [lx, ly] of [[-1.6, 0.9], [1.6, 0.9], [1.6, -0.9], [-1.6, -0.9]]) { const w = sc.localToWorld(new T.Vector3(lx, ly, 0.001)), v = w.clone().project(cam); if (v.z > 1) { d.style.visibility = 'hidden'; return; } pts.push([(v.x + 1) / 2 * rc.width, (1 - v.y) / 2 * rc.height]); }
    d.style.transform = quad(640, 360, pts); }
  function quad(w, h, P) {   // the CSS matrix that maps a w×h box onto four points on screen (a projective transform)
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3; let a, b, c, d2, e, f, g, hh;
    if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = x1 - x0; b = x3 - x0; c = x0; d2 = y1 - y0; e = y3 - y0; f = y0; g = 0; hh = 0; }
    else { const det = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / det; hh = (dx1 * dy3 - dx3 * dy1) / det; a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3; c = x0; d2 = y1 - y0 + g * y1; e = y3 - y0 + hh * y3; f = y0; }
    return `matrix3d(${a / w},${d2 / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${c},${f},0,1)`; }
  function linksH() { if (!o.ui.tvLinks) return ''; const L = o.ui.tvLinks(), short = u => u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 42);
    const sv = L.saved.map((x, i) => `<li class="row" style="gap:4px;align-items:center;margin:2px 0"><button class="btn small" data-tvplay="${esc(x.url)}" style="flex:1;text-align:left">▶ ${esc(x.name)}</button><button class="btn small" data-tvren="${i}" aria-label="Rename ${esc(x.name)}">✎</button><button class="btn small" data-tvdel="saved|${i}" aria-label="Remove ${esc(x.name)}">✕</button></li>`).join('');
    const rc = L.recent.map((x, i) => `<li class="row" style="gap:4px;align-items:center;margin:2px 0"><button class="btn small" data-tvplay="${esc(x.url)}" style="flex:1;text-align:left">▶ ${esc(short(x.url))} <span class="muted">(${x.kind === 'playlist' ? 'playlist' : 'video'})</span></button><button class="btn small" data-tvdel="recent|${i}" aria-label="Forget this one">✕</button></li>`).join('');
    return `<details class="lifebox" open><summary>☆ Saved links (${L.saved.length})</summary>${sv ? `<ul class="plain">${sv}</ul>` : '<p class="muted small" style="margin:2px 0">Paste a link and tap ☆ Save link to keep it here, with a name.</p>'}</details>
      <details class="lifebox"${L.saved.length ? '' : ' open'}><summary>🕘 Recently played (${L.recent.length})</summary>${rc ? `<ul class="plain">${rc}</ul>` : '<p class="muted small" style="margin:2px 0">Links you put on show up here.</p>'}</details>`; }
  function camH() { if (!o.ui.camFeed) return ''; const ships = o.ui.camShips ? o.ui.camShips() : [], cur = TV.cam ? TV.cam.src : '';
    return `<h3 style="margin:10px 0 2px">📷 Camera channel</h3><p class="muted small" style="margin:0 0 4px">Watch a ship on the TV, like the live view. Only on your screen.</p>${ships.length > 1 ? `<label class="field" style="margin:2px 0"><span>Ship</span><select id="grcamship">${ships.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap">${[['inside', '🏠 Inside'], ['outside', '🚀 Outside'], ['space', '🌌 Space']].map(([k, l]) => `<button class="btn small${TV.cam && TV.cam.tab === k ? ' primary' : ''}" data-tvcam="${k}" aria-pressed="${!!(TV.cam && TV.cam.tab === k)}">${l}</button>`).join('')}</div>`; }
  function tvPanel() { const side = el.querySelector('#grside');
    side.innerHTML = `<h2 tabindex="-1" id="grtvh">📺 The TV</h2>${TV.cam ? '<p style="margin:0 0 6px">On the camera channel (only on your screen).</p>' : TV.el ? `<p style="margin:0 0 6px">Playing ${TV.list ? 'a playlist' : 'a video'}.</p>` : `<p class="muted" style="margin:0 0 6px;font-size:.85rem">Put something on for the room: paste a YouTube link (a video or a playlist).</p>`}
      <label class="field"><span>YouTube link</span><input id="grtvurl" type="url" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off"></label>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><button class="btn small primary" id="grtvgo">▶ Put it on</button>${TV.el ? '<button class="btn small" id="grtvoff">⏹ Turn it off</button>' : ''}<button class="btn small" id="grtvsave" title="Keep this link in your saved list">☆ Save link</button></div>
      ${linksH()}${camH()}
      ${TV.el ? `<h3 style="margin:8px 0 2px">Just for you</h3><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" id="grtvpop" aria-pressed="${TV.pop}">${TV.pop ? '⤡ Back on the wall' : '⤢ Pop it out'}</button><button class="btn small" id="grtvhide" aria-pressed="${TV.hide}">${TV.hide ? '👁 Show it' : '🙈 Hide it'}</button><label class="row" style="gap:4px;font-size:.85rem"><input type="checkbox" id="grtvmute"${TV.mute ? ' checked' : ''}> Mute</label></div><label class="row" style="gap:6px;font-size:.85rem;margin-top:6px">Volume <input type="range" id="grtvvol" min="0" max="1" step="0.05" value="${TV.vol}" aria-label="TV volume"></label>` : ''}
      <label class="row" style="gap:6px;font-size:.85rem;margin-top:6px"><input type="checkbox" id="grtvcc"${TV.cc ? ' checked' : ''}> Captions on (where the video has them)</label>
      <p class="muted" style="font-size:.78rem;margin:6px 0 0">Louder the closer you stand. Popped out, you can use YouTube’s own controls.</p><button class="btn small" id="grtvx" style="margin-top:6px">Done</button>`;
    side.hidden = false; const q = s2 => side.querySelector(s2);
    q('#grtvgo').onclick = () => { const u = q('#grtvurl').value, p = ytParse(u); if (!p) return o.ui.toast('That doesn’t look like a YouTube link.'); tvRemember(u.trim(), p); tvStart(p); tvPanel(); };
    q('#grtvsave').onclick = () => { const u = q('#grtvurl').value.trim() || (TV.el && !TV.cam ? 'https://www.youtube.com/' + (TV.list ? 'playlist?list=' + TV.list : 'watch?v=' + TV.id) : ''), p = ytParse(u); if (!p) return o.ui.toast('Paste a YouTube link first, or put something on.');
      const nm = (prompt('Name this link', '') || '').trim().slice(0, 40) || (p.list ? 'Playlist' : 'Video') + ' ' + (p.id || p.list).slice(0, 6); const L = o.ui.tvLinks(); L.saved = [{ name: nm, url: u }].concat(L.saved.filter(x => x.url !== u)); o.ui.saveTvLinks(L); o.ui.toast('Saved: ' + nm); tvPanel(); };
    side.querySelectorAll('[data-tvplay]').forEach(b => b.onclick = () => { const p = ytParse(b.dataset.tvplay); if (!p) return; tvRemember(b.dataset.tvplay, p); tvStart(p); tvPanel(); });
    side.querySelectorAll('[data-tvdel]').forEach(b => b.onclick = () => { const L = o.ui.tvLinks(), [k, i] = b.dataset.tvdel.split('|'); L[k].splice(+i, 1); o.ui.saveTvLinks(L); tvPanel(); });
    side.querySelectorAll('[data-tvren]').forEach(b => b.onclick = () => { const L = o.ui.tvLinks(), x = L.saved[+b.dataset.tvren]; if (!x) return; const nm = (prompt('Rename this link', x.name) || '').trim().slice(0, 40); if (!nm) return; x.name = nm; o.ui.saveTvLinks(L); tvPanel(); });
    side.querySelectorAll('[data-tvcam]').forEach(b => b.onclick = () => { tvCam(b.dataset.tvcam, (q('#grcamship') || {}).value || ''); tvPanel(); });
    if (q('#grcamship')) q('#grcamship').onchange = e => { if (TV.cam) { TV.cam.set({ tab: TV.cam.tab, src: e.target.value }); } };
    if (q('#grtvoff')) q('#grtvoff').onclick = () => { tvStop(); caption('📺 Off.'); tvPanel(); };
    if (q('#grtvpop')) q('#grtvpop').onclick = () => { TV.pop = !TV.pop; tvVolume(); tvPanel(); };
    if (q('#grtvhide')) q('#grtvhide').onclick = () => { TV.hide = !TV.hide; tvVolume(); tvPanel(); };
    if (q('#grtvmute')) q('#grtvmute').onchange = e => { TV.mute = e.target.checked; tvVolume(); };
    if (q('#grtvvol')) q('#grtvvol').oninput = e => { TV.vol = +e.target.value; tvVolume(); if (o.ui.saveTvVol) o.ui.saveTvVol(TV.vol); };
    q('#grtvcc').onchange = e => { TV.cc = e.target.checked; if (TV.el && !TV.cam) { const pos = tvPosNow(), p = { id: TV.list ? null : (TV.vid || TV.id), list: TV.list, index: TV.idx, start: pos || 0 }; tvStart(p, { quiet: true, keepT0: true, remote: TV.remote, remoteKey: TV.remoteKey }); } };
    q('#grtvx').onclick = () => { side.hidden = true; cv.focus(); }; q('#grtvh').focus(); }
  // ---------- v0.280: the Bridge's touches: light strips, a rail round the captain's dais, ceiling panels; the holo map turns, CAM's orb breathes; red alert ----------
  function bridgeDeco() { const g = new T.Group(); scene.add(g); for (const [x, z, c, i] of [[-5, -3, 0xbfe8ff, 0.9], [5, -3, 0xbfe8ff, 0.9], [-5, 3.5, 0xdff0ff, 0.8], [5, 3.5, 0xdff0ff, 0.8], [0, -1.2, 0x4fc2b2, 1.2], [0, 3.2, 0xffd8a0, 0.7]]) { const L0 = new T.PointLight(c, i, 11); L0.position.set(x, H - 0.4, z); g.add(L0); }
    for (const z of [-4, 0, 4]) { const p0 = box(RM.w - 3, 0.04, 0.5, basic(0xbfe8ff, 0.35), 0, H - 0.02, z); g.add(p0); }
    for (const [x, z, w0, d0] of [[0, -6.3, RM.w - 2, 0.06], [-W2 + 0.4, 0, 0.06, RM.d - 2], [W2 - 0.4, 0, 0.06, RM.d - 2]]) g.add(box(w0, 0.03, d0, basic(neon, 0.8), x, 0.02, z));
    const cc = V.layout.find(x => x.type === 'captchair'); if (cc) for (let i = 0; i < 10; i++) { const a = Math.PI * 0.25 + i / 9 * Math.PI * 1.5; g.add(box(0.06, 0.8, 0.06, toon(0x3a4a5a), cc.x + Math.cos(a) * 1.5, 0.4, cc.z + Math.sin(a) * 1.5)); }
    const alertL = []; for (const [x, z] of [[-W2 + 0.3, -5], [W2 - 0.3, -5], [-W2 + 0.3, 5], [W2 - 0.3, 5]]) { const L0 = new T.PointLight(0xff2020, 0, 8); L0.position.set(x, 3.6, z); g.add(L0); const bulb = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), basic(0x551010)); bulb.position.set(x, 3.6, z); g.add(bulb); alertL.push([L0, bulb]); }
    return t3 => { if (objs.holo && !calm()) objs.holo.rotation.y = t3 * 0.08; if (objs.holoHere) objs.holoHere.scale.setScalar(1 + 0.25 * Math.sin(t3 * 3));
      if (objs.camOrb) { const k = calm() ? 1 : 1 + 0.06 * Math.sin(t3 * 1.6); objs.camOrb.scale.setScalar(k); if (objs.camHalo && !calm()) objs.camHalo.rotation.x = t3 * 0.5; }
      const red = o.ui.redAlert && o.ui.redAlert(); for (const [L0, b] of alertL) { const on = red && (calm() || Math.sin(t3 * 4) > 0); L0.intensity = on ? 1.4 : 0; b.material.color.setHex(on ? 0xff2020 : 0x551010); }
      drawScreens(t3); }; }
  let scrAt = -99; function drawScreens(t) { if (!screens.length || t - scrAt < 3) return; scrAt = t;
    for (const sc of screens) { const x = sc.c.getContext('2d'), w = sc.c.width, h = sc.c.height, L = o.ui.screen ? o.ui.screen(sc.it.show) : { title: sc.it.label, lines: [] };
      x.fillStyle = '#06121a'; x.fillRect(0, 0, w, h); x.fillStyle = '#4fc2b2'; x.fillRect(0, 0, w, 56); x.fillStyle = '#06121a'; x.font = 'bold 34px sans-serif'; x.textBaseline = 'middle'; x.fillText(L.title || '', 14, 29);
      x.font = '32px sans-serif'; (L.lines || []).slice(0, 6).forEach((ln, i) => { x.fillStyle = ln.c || '#cfe8f0'; x.fillText(String(ln.t || ln).slice(0, 26), 14, 90 + i * 40); }); sc.tx.needsUpdate = true; } }
  // ---------- v0.233: cozy touches: a neon sign over the bar, posters, the trophy wall, wall lights, string lights, a rug ----------
  const cozy = TPL ? bridgeDeco() : (() => { const g = new T.Group(); scene.add(g); const cv2 = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t2 = new T.CanvasTexture(c); return t2; };
    const plane = (w, h, tex, x, y, z, ry, extra) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial(Object.assign({ map: tex, transparent: true }, extra || {}))); m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); return m; };
    const nm = String(v.name || 'The bar').toUpperCase().slice(0, 22);
    plane(3.6, 0.8, cv2(1024, 228, (x, w, h) => { x.font = 'bold 120px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff4aa0'; x.shadowBlur = 40; x.fillStyle = '#ffd0ec'; x.fillText(nm, w / 2, h / 2, w - 40); x.shadowBlur = 0; x.strokeStyle = '#ff4aa0'; x.lineWidth = 4; x.strokeText(nm, w / 2, h / 2, w - 40); }), -5.2, 3.55, D2 - 0.06, Math.PI);
    const POST = [['VISIT THE NEBULA', '#3a1a6a', '#ff7ae0'], ['SPACE POOL LEAGUE', '#0a3a4a', '#7fe8ff'], ['CAM SAYS: HYDRATE', '#3a2a0a', '#ffd84a'], ['THE AIRLOCK FOUR · LIVE', '#1a3a1a', '#9aff7a']];
    const poster = (i, x, y, z, ry) => { const [txt, bg, fg] = POST[i % POST.length]; const fr = box(1.06, 1.46, 0.04, toon(0x2a2018), x, y, z, ry); g.add(fr); plane(0.96, 1.36, cv2(256, 360, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg); gr.addColorStop(1, '#05030c'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.beginPath(); c.arc(w / 2, h * 0.38, 70, 0, 7); c.fill(); c.fillStyle = '#05030c55'; c.beginPath(); c.arc(w / 2 + 25, h * 0.38 - 15, 60, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; const words = txt.split(' '); let line = '', yy = h * 0.72; for (const wd of words) { if (c.measureText(line + wd).width > w - 30) { c.fillText(line, w / 2, yy); line = ''; yy += 32; } line += wd + ' '; } c.fillText(line, w / 2, yy); }), x + Math.sin(ry || 0) * 0.03, y, z + Math.cos(ry || 0) * 0.03, ry); };
    poster(0, 3.4, 2.3, D2 - 0.05, Math.PI); poster(1, 5.3, 2.3, D2 - 0.05, Math.PI); poster(2, -W2 + 0.05, 2.3, 3.4, Math.PI / 2); poster(3, W2 - 0.05, 2.3, -3.6, -Math.PI / 2);
    // the trophy wall: a shelf with a cup for every tournament won here, and a plaque with the latest names
    const TR = (o.SIM.trophies ? o.SIM.trophies(v.id) : []).slice(0, 6); g.add(box(0.3, 0.06, 2.6, toon(0x4a2a16), -W2 + 0.15, 1.6, -0.6)); g.add(box(0.3, 0.06, 2.6, toon(0x4a2a16), -W2 + 0.15, 2.3, -0.6));
    TR.forEach((tr, i) => { const cup = new T.Group(); const gold = new T.MeshToonMaterial({ color: 0xe0b030, emissive: 0x3a2a00 }); const b0 = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 0.05, 10), gold); b0.position.y = 0.03; cup.add(b0); const st0 = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.1, 6), gold); st0.position.y = 0.1; cup.add(st0); const bowl = new T.Mesh(new T.CylinderGeometry(0.09, 0.05, 0.12, 12), gold); bowl.position.y = 0.21; cup.add(bowl); cup.position.set(-W2 + 0.15, i < 3 ? 1.63 : 2.33, -1.5 + (i % 3) * 0.9); g.add(cup); });
    plane(1.4, 0.55, cv2(512, 200, (c, w, h) => { c.fillStyle = '#2a1a0a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e0b030'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#ffd84a'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('🏆 CHAMPIONS', w / 2, 52); c.font = '26px sans-serif'; c.fillStyle = '#fff'; (TR.length ? TR.slice(0, 3).map(tr => tr.name + ' · ' + tr.game) : ['Your name here?']).forEach((l, i) => c.fillText(l, w / 2, 98 + i * 34, w - 30)); }), -W2 + 0.04, 3.0, -0.6, Math.PI / 2, { transparent: false });
    // warm wall lights and a string of fairy lights along the back wall
    const glowT = cv2(64, 64, (c, w) => { const rg = c.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, '#fff2d0'); rg.addColorStop(0.4, '#ffc06088'); rg.addColorStop(1, '#ff900000'); c.fillStyle = rg; c.fillRect(0, 0, w, w); });
    for (const [x, z, ry] of [[-W2 + 0.08, -4, 0], [-W2 + 0.08, 2.4, 0], [W2 - 0.08, -2.2, 0], [W2 - 0.08, 3, 0], [-1.8, D2 - 0.08, 0], [1.8, D2 - 0.08, 0]]) { g.add(box(0.12, 0.22, 0.12, toon(0x8a6a3a), x, 2.7, z)); const sp = new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sp.scale.set(1.1, 1.1, 1); sp.position.set(x, 2.75, z); g.add(sp); void ry; }
    const bulbs = []; for (let i = 0; i < 34; i++) { const x = -W2 + 0.6 + i * (RM.w - 1.2) / 33, sag = Math.sin((i % 6) / 6 * Math.PI) * 0.18; const m = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), basic([0xffd84a, 0xff7ae0, 0x7fe8ff, 0x9aff7a][i % 4])); m.position.set(x, H - 0.35 - sag, D2 - 0.12); g.add(m); bulbs.push(m); }
    const warm = new T.PointLight(0xffb060, 0.8, 9); warm.position.set(-5.2, 3, 3.6); g.add(warm);
    // a rug in front of the sofas
    const rug = new T.Mesh(new T.PlaneGeometry(6, 2.6), new T.MeshToonMaterial({ map: cv2(256, 112, (c, w, h) => { c.fillStyle = '#5a1a2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e0b030'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16); c.strokeStyle = '#ff7ae088'; c.lineWidth = 3; c.strokeRect(20, 20, w - 40, h - 40); for (let i = 0; i < 5; i++) { c.fillStyle = '#e0b03088'; c.beginPath(); c.arc(40 + i * 44, h / 2, 10, 0, 7); c.fill(); } }) })); rug.rotation.x = -Math.PI / 2; rug.position.set(1.6, 0.012, -3.2); g.add(rug);
    return t3 => { if (calm()) return; bulbs.forEach((m, i) => { m.scale.setScalar(0.8 + 0.35 * (0.5 + 0.5 * Math.sin(t3 * 1.3 + i * 0.9))); }); }; })();
  // ---------- v0.233: out the window: something's always going by (a turning planet, a sun, drifting asteroids, nebula, ships, the odd comet) ----------
  const sky = (() => { const g = new T.Group(); scene.add(g); const Z0 = -D2, add = m => { g.add(m); return m; }, R2 = Math.random;
    const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return new T.CanvasTexture(c); };
    const pTex = tex(256, 128, (x, w, h) => { const cols = ['#c8743a', '#e0a060', '#a0502a', '#f0c890', '#b86a3a']; for (let i = 0; i < 24; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * h / 24, w, h / 24 + 1); } x.fillStyle = '#ffffff22'; for (let i = 0; i < 40; i++) { x.beginPath(); x.ellipse(R2() * w, R2() * h, 6 + R2() * 18, 2 + R2() * 4, 0, 0, 7); x.fill(); } });
    const planet = add(new T.Mesh(new T.SphereGeometry(2.2, 32, 20), new T.MeshToonMaterial({ map: pTex }))); planet.position.set(5.5, 3.4, Z0 - 7);
    const ring = new T.Mesh(new T.RingGeometry(2.8, 3.9, 48), new T.MeshBasicMaterial({ color: 0xd8c0a0, transparent: true, opacity: 0.35, side: T.DoubleSide })); ring.rotation.x = Math.PI / 2.4; planet.add(ring);
    const glowT = tex(128, 128, (x, w) => { const rg = x.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, '#fff8e0'); rg.addColorStop(0.25, '#ffd070cc'); rg.addColorStop(1, '#ff902000'); x.fillStyle = rg; x.fillRect(0, 0, w, w); });
    const sun = add(new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); sun.scale.set(5, 5, 1); sun.position.set(-7, 4.6, Z0 - 8.5);
    const clouds = []; for (let i = 0; i < 3; i++) { const col = ['#7a3aff', '#ff4aa0', '#3ad0ff'][i]; const ct = tex(256, 256, (x, w) => { for (let k = 0; k < 6; k++) { const cx = 92 + R2() * 72, cy = 92 + R2() * 72, rr = 44 + R2() * 44, rg = x.createRadialGradient(cx, cy, 0, cx, cy, rr); rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00'); x.fillStyle = rg; x.fillRect(0, 0, w, w); } });
      const m = add(new T.Mesh(new T.PlaneGeometry(9, 6), new T.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false }))); m.position.set(-12 + i * 9, 2 + i * 0.8, Z0 - 8.2 + i * 0.2); clouds.push(m); }
    const rockM = new T.MeshToonMaterial({ color: 0x6a6258 }), rocks = []; for (let i = 0; i < 7; i++) { const r = add(new T.Mesh(new T.IcosahedronGeometry(0.15 + R2() * 0.45, 0), rockM)); r.userData = { v: 0.25 + R2() * 0.6, rx: R2() - 0.5, ry: R2() - 0.5 }; r.position.set(-W2 - 8 + R2() * (RM.w + 16), 0.8 + R2() * 4, Z0 - 1.5 - R2() * 5); rocks.push(r); }
    const mkShip = (len, col) => { const s0 = new T.Group(); s0.add(box(len, len * 0.2, len * 0.34, toon(col), 0, 0, 0)); s0.add(box(len * 0.34, len * 0.1, len * 0.7, toon(0x6a6f79), -len * 0.2, 0, 0)); const e = new T.Mesh(new T.SphereGeometry(len * 0.09, 8, 6), basic(0x7fd3ff)); e.position.set(-len * 0.55, 0, 0); s0.add(e); s0.visible = false; return add(s0); };
    const ships = [mkShip(0.8, 0x8a8f99), mkShip(1.6, 0xa07a5a), mkShip(0.5, 0xc0c8d0)]; ships.forEach((s0, i) => { s0.userData = { t: 2 + i * 7, v: 0 }; });
    const comet = add(new T.Mesh(new T.PlaneGeometry(2.4, 0.08), new T.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.8, depthWrite: false }))); comet.visible = false; let cometT = 15;
    return function step(dt) { const k = calm() ? 0.3 : 1; planet.rotation.y += dt * 0.03 * k; planet.position.x -= dt * 0.02 * k; if (planet.position.x < -14) planet.position.x = 14;
      for (const c of clouds) { c.position.x += dt * 0.05 * k; if (c.position.x > 16) c.position.x = -16; }
      for (const r of rocks) { r.position.x += dt * r.userData.v * k; r.rotation.x += dt * r.userData.rx * k; r.rotation.y += dt * r.userData.ry * k; if (r.position.x > W2 + 8) { r.position.x = -W2 - 8; r.position.y = 0.8 + R2() * 4; r.position.z = Z0 - 1.5 - R2() * 5; } }
      for (const s0 of ships) { const u = s0.userData; if (!s0.visible) { u.t -= dt; if (u.t < 0) { s0.visible = true; u.dir = R2() < 0.5 ? 1 : -1; u.v = (0.8 + R2() * 1.6) * u.dir; s0.position.set(u.dir > 0 ? -W2 - 10 : W2 + 10, 1 + R2() * 3.6, Z0 - 2 - R2() * 5); s0.rotation.y = u.dir > 0 ? 0 : Math.PI; } } else { s0.position.x += dt * u.v * k; if (Math.abs(s0.position.x) > W2 + 11) { s0.visible = false; u.t = 6 + R2() * 16; } } }
      if (!calm()) { cometT -= dt; if (cometT < 0 && !comet.visible) { comet.visible = true; comet.userData = { vx: 7 + R2() * 4, vy: -1.2 - R2() }; comet.position.set(-W2 - 6, 4.5 + R2(), Z0 - 6); comet.rotation.z = Math.atan2(comet.userData.vy, comet.userData.vx); } if (comet.visible) { comet.position.x += dt * comet.userData.vx; comet.position.y += dt * comet.userData.vy; if (comet.position.x > W2 + 6) { comet.visible = false; cometT = 25 + R2() * 35; } } } }; })();
  // ---------- v0.230: a game drawn over the room (pool) can steer the room's camera, and hide the room's own copy of its table ----------
  let CAMO = null, camoOff = 0, camoHid = null; const FOV0 = cam.fov;
  function camOverride(c) { el.classList.toggle('ingame', !!c); if (!c) { CAMO = null; if (camoHid && objs[camoHid]) objs[camoHid].visible = true; camoHid = null; cam.fov = FOV0; cam.clearViewOffset(); cam.updateProjectionMatrix(); me.f.visible = true; return; }
    if (c.hide && camoHid !== c.hide) { if (camoHid && objs[camoHid]) objs[camoHid].visible = true; camoHid = c.hide; if (objs[camoHid]) objs[camoHid].visible = false; } CAMO = c; }
  // ---------- v0.228: the media pill: the TV and the jukebox from anywhere in the room, games included ----------
  const pill = document.createElement('div'); pill.className = 'grpill'; pill.hidden = true; el.appendChild(pill); let pillOpen = false, pillKey = '';
  function pillState() { const JK = root.JUKE && root.JUKE.state ? root.JUKE.state() : null; return { tv: !!TV.el, list: !!TV.list, remote: !!TV.remote, pop: !!TV.pop, mute: !!TV.mute, song: JK && JK.cur ? JK.cur : '', playing: JK && JK.playing }; }
  function pillDraw(force) { const P = pillState(), key = JSON.stringify(P) + pillOpen; if (!force && key === pillKey) return; pillKey = key;
    if (!P.tv && !P.song) { pill.hidden = true; pillOpen = false; return; } pill.hidden = false; const JV = root.JUKE && root.JUKE.getVol ? root.JUKE.getVol() : { vol: 1, mute: false };
    pill.innerHTML = `<button class="grpillb" id="grpillb" aria-expanded="${pillOpen}" aria-controls="grpillp">${P.tv ? '📺' : ''}${P.song ? '🎵 <span class="grpillt">' + esc(P.song) + '</span>' : ''} <span aria-hidden="true">${pillOpen ? '▴' : '▾'}</span><span class="sr-only"> TV and music controls</span></button>
      <div class="grpillp" id="grpillp"${pillOpen ? '' : ' hidden'}>
        ${P.tv ? `<div class="grpills"><strong>📺 The TV</strong><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" id="gpmini" aria-pressed="${P.pop}">${P.pop ? '⤡ Back on the wall' : '⤢ Mini player'}</button><button class="btn small" id="gpmute" aria-pressed="${P.mute}">${P.mute ? '🔈 Unmute' : '🔇 Mute'}</button>${P.remote ? (o.ui.tvVote ? '<button class="btn small" id="gpvote">🗳 Vote to skip</button>' : '') : (P.list ? '<button class="btn small" id="gpnext">⏭ Next video</button>' : '') + '<button class="btn small" id="gpoff">⏹ Off</button>'}</div>
          <label class="row small" style="gap:6px">Volume <input type="range" id="gpvol" min="0" max="1" step="0.05" value="${TV.vol}"></label></div>` : ''}
        <div class="grpills"><label class="field" style="margin:0"><span class="small">Put something on the TV (a YouTube link)</span><input id="gpurl" type="url" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off"></label><button class="btn small primary" id="gpgo" style="margin-top:4px">▶ Put it on</button></div>
        ${P.song ? `<div class="grpills"><strong>🎵 ${esc(P.song)}</strong><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" id="gpskip">⏭ Skip</button><button class="btn small" id="gpjm" aria-pressed="${JV.mute}">${JV.mute ? '🔈 Unmute' : '🔇 Mute'}</button>${o.ui.jukebox ? '<button class="btn small" id="gpjk">Open the jukebox</button>' : ''}</div><label class="row small" style="gap:6px">Volume <input type="range" id="gpjv" min="0" max="1" step="0.05" value="${JV.vol}"></label></div>` : ''}</div>`;
    const q = s2 => pill.querySelector(s2);
    q('#grpillb').onclick = () => { pillOpen = !pillOpen; pillDraw(true); if (pillOpen) { const f = pill.querySelector('.grpillp button'); if (f) f.focus(); } };
    if (q('#gpmini')) q('#gpmini').onclick = () => { TV.pop = !TV.pop; TV.hide = false; tvVolume(); tvPlace(); pillDraw(true); };
    if (q('#gpmute')) q('#gpmute').onclick = () => { TV.mute = !TV.mute; tvVolume(); pillDraw(true); };
    if (q('#gpnext')) q('#gpnext').onclick = () => tvCmd('nextVideo');
    if (q('#gpvote')) q('#gpvote').onclick = () => { o.ui.tvVote(TV.id + '|' + TV.list + '|' + TV.t0); o.ui.toast('Your vote to skip is in.'); };
    if (q('#gpoff')) q('#gpoff').onclick = () => { tvStop(); caption('📺 Off.'); pillDraw(true); };
    if (q('#gpvol')) q('#gpvol').oninput = e => { TV.vol = +e.target.value; tvVolume(); if (o.ui.saveTvVol) o.ui.saveTvVol(TV.vol); };
    q('#gpgo').onclick = () => { const u = q('#gpurl').value, p = ytParse(u); if (!p) return o.ui.toast('That doesn’t look like a YouTube link.'); tvRemember(u.trim(), p); tvStart(p); pillDraw(true); };
    if (q('#gpskip')) q('#gpskip').onclick = () => { root.JUKE.skip(); setTimeout(() => pillDraw(true), 300); };
    if (q('#gpjm')) q('#gpjm').onclick = () => { root.JUKE.vol(null, !root.JUKE.getVol().mute); pillDraw(true); };
    if (q('#gpjv')) q('#gpjv').oninput = e => root.JUKE.vol(+e.target.value, null);
    if (q('#gpjk')) q('#gpjk').onclick = () => { pillOpen = false; pillDraw(true); o.ui.jukebox(); }; }
  const tvLoud = () => !!(TV.el && !TV.mute && TV.vol > 0.02 && !TV.hide);
  // ---------- v0.237: the Active games list (bottom left): every game running in this room, whoever started it ----------
  let gmKey = '', gmOpen = true; const GICON = { bj: '🂡', he: '♠', pool: '🎱', hd: '🧪', rl: '🎡', pt: '🃏' };
  function gamesDraw() { const box = el.querySelector('#grgames'); if (!box) return; const L = o.ui.games ? o.ui.games() : []; const k = JSON.stringify([L, gmOpen]); if (k === gmKey) return; gmKey = k; if (box.contains(document.activeElement) && L.length) return void (gmKey = '');
    if (!L.length) { box.hidden = true; box.innerHTML = ''; return; } box.hidden = false;
    box.innerHTML = `<button class="grgamesh" id="grgamesh" aria-expanded="${gmOpen}">🎲 Active games (${L.length})</button>${gmOpen ? `<ul>${L.map((g, i) => `<li><span class="grgl"><span aria-hidden="true">${GICON[g.kind] || '🎲'}</span> <strong>${esc(g.label)}</strong> <span class="muted">· ${esc(g.who)} · ${g.max ? g.n + ' of ' + g.max + ' seats' : g.n + ' playing'}</span></span><button class="btn small" data-ggo="${i}">${g.mine ? 'Back to it' : g.inIt ? 'Rejoin' : g.full ? 'Watch' : 'Join'}</button></li>`).join('')}</ul>` : ''}`;
    box.querySelector('#grgamesh').onclick = () => { gmOpen = !gmOpen; gmKey = ''; gamesDraw(); el.querySelector('#grgamesh').focus(); };
    box.querySelectorAll('[data-ggo]').forEach(b => b.onclick = () => { const g = L[+b.dataset.ggo]; walkUse(g.table); }); }
  function walkUse(use) { const it = usable.find(q => q.use === use); if (!it) return; toggleList(false); const nr = nearest(); if (nr === it) return use(it); caption('🚶 Heading to the ' + (it.label || 'table').toLowerCase() + '.'); goUse(it);
    const t0 = performance.now(), chk = setInterval(() => { if (!me.after) return clearInterval(chk); if (nearest() === it || performance.now() - t0 > 8000) { clearInterval(chk); const a = me.after; me.walkTo = null; me.after = null; if (nearest() === it) a(); } }, 400); }   // close enough counts, even if a chair or a fleetmate is in the way
  const pillT = setInterval(() => { if (!pill.contains(document.activeElement)) pillDraw();
    const JS = root.JUKE && root.JUKE.state ? root.JUKE.state() : null; if (root.AUDIO && root.AUDIO.roomDuck) root.AUDIO.roomDuck(tvLoud() || !!(JS && JS.cur));   // v0.235: the soundtrack steps aside for the TV and the jukebox
    if (tvLoud() && root.JUKE && root.JUKE.dropNpc) root.JUKE.dropNpc(); gamesDraw(); }, 1000);   // and the crew's songs make way for the TV
  // ---------- fleetmates in the room (presence) ----------
  const others = new Map(); let sayMine = null;
  function tagEl(text) { const d = document.createElement('div'); d.className = 'grtag'; d.textContent = text; el.appendChild(d); return d; }
  function setOthers(list) { const seen = new Set();
    for (const x of list || []) { const d = x.d || {}; seen.add(x.id); let q = others.get(x.id);
      if (!q) { const f = root.V3D.person(d.look || {}, d.muts || {}, ML); f.scale.setScalar(FS); scene.add(f); q = { id: x.id, f, tag: tagEl('⛵ ' + (d.cap || 'Captain') + ' · ' + (d.ship || '')), x: d.x || 0, z: d.z || 0, yaw: d.yaw || 0, gait: { seed: 3 } }; f.position.set(q.x, 0, q.z); others.set(x.id, q); caption('⛵ ' + (d.cap || 'A captain') + ' of the ' + (d.ship || 'fleet') + ' walked in.'); if (o.ui.sound) o.ui.sound('click'); }
      q.talk = !!(d.vc && d.vc.on && d.vc.talk); q.tag.classList.toggle('talk', q.talk); q.tx = d.x; q.tz = d.z; q.tyaw = d.yaw; q.sit = !!d.sit; q.held = d.held || ''; q.em = d.em && Date.now() - (d.emT || 0) < 10000 ? d.em : null; q.cap = d.cap; q.ship = d.ship;
      if (d.say && d.sayT && d.sayT !== q.sayT) { q.sayT = d.sayT; q.say = d.say; q.sayUntil = performance.now() / 1000 + 6; caption('💬 ' + (d.cap || 'Someone') + ': ' + d.say); roomLog.push({ who: d.cap || 'Someone', text: d.say }); }
      if (q.heldNow !== q.held) { q.heldNow = q.held; if (!calm()) root.V3D.hold(q.f, q.held); } }
    for (const [id, q] of others) if (!seen.has(id)) { scene.remove(q.f); q.tag.remove(); others.delete(id); caption('⛵ ' + (q.cap || 'A captain') + ' left.'); } }
  const roomLog = [];
  function stepOthers(dt, t) { const rc = host.getBoundingClientRect();
    for (const q of others.values()) { if (q.tx == null) continue; const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz); const moving = d > 0.12 && !q.sit;
      if (moving) { const sp = Math.min(d, 3.2 * dt); q.x += dx / d * sp; q.z += dz / d * sp; q.yaw = Math.atan2(dx, dz); } else { q.x = q.tx; q.z = q.tz; if (q.tyaw != null) q.yaw = q.tyaw; }
      q.f.position.set(q.x, 0, q.z); q.f.rotation.y = q.yaw; if (moving) root.V3D.pose(q.f, 'walk', calm() ? 0 : t, q.gait); else root.V3D.pose(q.f, 'stand', calm() ? 0 : t, q.gait, { pose: q.sit ? 'sit' : 'stand', anim: calm() ? '' : q.em || '' });
      const v = new T.Vector3(q.x, (q.sit ? 1.25 : 1.5) * FS, q.z).project(cam); const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; q.tag.style.display = vis ? '' : 'none'; if (vis) { q.tag.style.transform = `translate(${(v.x + 1) / 2 * rc.width}px, ${(1 - v.y) / 2 * rc.height}px) translate(-50%, -100%)`; q.tag.textContent = (q.say && performance.now() / 1000 < q.sayUntil ? '💬 ' + q.say : '⛵ ' + (q.cap || 'Captain')); q.tag.classList.toggle('say', !!(q.say && performance.now() / 1000 < q.sayUntil)); } } }
  function presence() { const em = me.emote && performance.now() / 1000 < me.emoteT ? me.emote : null;
    return { x: Math.round(me.x * 100) / 100, z: Math.round(me.z * 100) / 100, yaw: Math.round(me.yaw * 100) / 100, sit: me.sit ? 1 : 0, held: me.held || '', em, emT: em ? (me.emAt || Date.now()) : 0, say: sayMine && Date.now() - sayMine.t < 8000 ? sayMine.text : '', sayT: sayMine ? sayMine.t : 0 }; }
  function sayInRoom(text) { sayMine = { text: String(text).slice(0, 140), t: Date.now() }; me.sayUntil = performance.now() / 1000 + 6; caption('💬 You: ' + sayMine.text); roomLog.push({ who: 'You', text: sayMine.text }); }
  // ---------- the loop ----------
  let alive = true, last = performance.now(), t = 0, shipT = 3;
  function frame(now) { if (!alive) return; requestAnimationFrame(frame); if (orbits.length && !(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) { const t0 = now / 1600; for (const m of orbits) { m.position.x = Math.cos(t0) * 0.5; m.position.z = Math.sin(t0) * 0.5; m.position.y = 1.95 + Math.sin(t0 * 2) * 0.08; } } if (document.hidden || document.querySelector('.pj-overlay')) { last = now; return; } const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
    if (wheel.hidden || wheel.dataset.hold === '1') stepMe(dt);
    const ts = now / 1000; if (me.held && ts > me.heldUntil) { me.held = null; root.V3D.hold(me.f, ''); } if (me.emote && ts > me.emoteT) { me.emote = null; root.V3D.hold(me.f, me.held && !calm() ? me.held : ''); }
    const sipping = me.held && !me.moving && !me.emote && (Math.floor(ts) % 14 < 2);
    if (me.moving) root.V3D.pose(me.f, me.moving, calm() ? 0 : t, me.gait); else root.V3D.pose(me.f, 'stand', calm() ? 0 : t, me.gait, { pose: me.sit ? 'sit' : 'stand', anim: calm() ? '' : me.emote || (sipping ? (me.held === 'snack' ? 'drink' : 'drink') : '') });
    for (const n of crowd) { const f = n.f, dx = n.tx - f.position.x, dz = n.tz - f.position.z, d = Math.hypot(dx, dz);
      if (n.walking && d > 0.08) { const sp = 1.6 * dt; f.position.x += dx / d * Math.min(sp, d); f.position.z += dz / d * Math.min(sp, d); f.rotation.y = Math.atan2(dx, dz); root.V3D.pose(f, 'walk', calm() ? 0 : t + n.t0, n.gait); continue; }
      if (n.walking) { n.walking = false; if (n.face != null) f.rotation.y = n.face; if (n.prop && !calm()) root.V3D.hold(f, n.prop); }
      if (n.face == null && n.spot === 'chat') { const o2 = crowd.find(x => x !== n && x.spot === 'chat' && Math.hypot(x.f.position.x - f.position.x, x.f.position.z - f.position.z) < 2.2); if (o2) f.rotation.y = Math.atan2(o2.f.position.x - f.position.x, o2.f.position.z - f.position.z); }
      const re = n.react && ts < n.react.until ? n.react.anim : null; if (re && !n.sit) f.rotation.y = Math.atan2(me.x - f.position.x, me.z - f.position.z);
      root.V3D.pose(f, 'stand', calm() ? 0 : t + n.t0, n.gait, { pose: n.sit ? 'sit' : 'stand', anim: calm() ? '' : re || n.anim });
      if (!calm() && n.anim === 'vape' && n.f.visible) puff(n.f, ts, n); }
    // now and then someone moves on to something else
    if (!calm() && crowd.length && Math.random() < dt / 9) { const n = crowd[Math.floor(Math.random() * crowd.length)]; if (!n.walking && !n.held) { if (n.seat) taken.delete(n.seat); n.seat = null; const opts = ['drink', 'dance', 'chat', 'view', 'pool', 'arcade', 'watch', 'cards']; n.act = Object.keys(V.actSpots).find(k => V.actSpots[k] === opts[Math.floor(Math.random() * opts.length)]) || 'chat'; root.V3D.hold(n.f, ''); placeNPC(n); n.walking = true; } }
    // the jukebox glows, ships pass the viewport, the TV changes
    const jg = objs.jukebox && objs.jukebox.getObjectByName('jglow'); if (jg && !calm()) jg.material.opacity = 0.55 + Math.sin(t * 2.2) * 0.2;
    if (!calm()) { shipT -= dt; const sh = view.ship; if (shipT < 0 && !sh.visible) { sh.visible = true; sh.position.x = -W2 - 3; sh.position.y = 1.6 + Math.random() * 1.6; } if (sh.visible) { sh.position.x += dt * 1.4; if (sh.position.x > W2 + 3) { sh.visible = false; shipT = 25 + Math.random() * 40; } } }
    if (!TV.el) drawTV(t); updPuffs(ts); camUpdate(dt); stepOthers(dt, t); stepTable(t); sky(dt); cozy(t);
    if (CAMO) { cam.position.set(CAMO.pos[0], CAMO.pos[1], CAMO.pos[2]); cam.quaternion.set(CAMO.quat[0], CAMO.quat[1], CAMO.quat[2], CAMO.quat[3]); ceil.visible = true; me.f.visible = false;   // v0.230: a game drawn over the room steers our camera
      const ok2 = (CAMO.offX || 0) + ':' + (CAMO.offY || 0); if (cam.fov !== CAMO.fov || ok2 !== camoOff) { cam.fov = CAMO.fov; camoOff = ok2; const rc = host.getBoundingClientRect(); if (CAMO.offY || CAMO.offX) cam.setViewOffset(rc.width, rc.height, CAMO.offX || 0, CAMO.offY || 0, rc.width, rc.height); else cam.clearViewOffset(); cam.updateProjectionMatrix(); } }   /* v0.240: Hot Dose shifts sideways too, clear of its panel */
    if (root.JUKE) { const jb = V.layout.find(x => x.type === 'jukebox'), HR = (o.D.jukebox && o.D.jukebox.hear) || { near: 2, far: 16, min: 0.12 }; if (jb) root.JUKE.proximity(Math.max(HR.min, Math.min(1, 1 - (Math.hypot(me.x - jb.x, me.z - jb.z) - HR.near) / (HR.far - HR.near)))); }
    if (TV.el && t - (TV.volT || 0) > 1) { TV.volT = t; tvVolume(); }
    if (o.ui.npcSong && crowd.length && t > (o.npcSongAt || (o.npcSongAt = 20 + Math.random() * 40))) { const NE = (o.D.jukebox && o.D.jukebox.npcEvery) || [60, 140]; o.npcSongAt = t + NE[0] + Math.random() * (NE[1] - NE[0]); const n = crowd[Math.floor(Math.random() * crowd.length)]; o.ui.npcSong(n.name.split(' ')[0]); }
    const near = me.moving ? null : nearest(); const pr = el.querySelector('#grprompt'), ub = el.querySelector('#gruse'); if (near) { pr.hidden = false; if (ub.dataset.id !== near.id) { ub.dataset.id = near.id; ub.textContent = (matchMedia('(pointer:coarse)').matches ? '' : String(o.ui.useKey || 'e').toUpperCase() + ' · ') + (near.prompt || near.label); } } else pr.hidden = true;
    r.render(scene, cam); tvPlace(); }
  const puffs = []; const PG = new T.SphereGeometry(0.1, 8, 6);
  function puff(f, ts, n) { if (ts - (n.puffAt || 0) < 3.4) return; n.puffAt = ts + (hs(n.pid) % 10) / 10; const m = new T.Mesh(PG, basic(0xdfe8f0, 0.45)); m.position.set(f.position.x + Math.sin(f.rotation.y) * 0.35, 1.55 * FS, f.position.z + Math.cos(f.rotation.y) * 0.35); scene.add(m); puffs.push({ m, t0: ts, y: m.position.y }); }
  function updPuffs(ts) { for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i], u = (ts - q.t0) / 2.2; if (u >= 1) { scene.remove(q.m); q.m.material.dispose(); puffs.splice(i, 1); continue; } q.m.position.y = q.y + u * 0.9; q.m.scale.setScalar(1 + u * 3); q.m.material.opacity = 0.45 * (1 - u); } if (me.emote === 'vape' && !calm()) puff(me.f, ts, me); }
  requestAnimationFrame(frame);
  // ---------- HUD wiring ----------
  credits();
  el.querySelector('#gremote').onclick = () => { if (wheel.hidden) openWheel(false); else closeWheel(); };
  el.querySelector('#grmusic').onclick = () => o.ui.music();
  el.querySelector('#grchat').onclick = () => { const inRoom = others.size > 0 || o.remote; const t2 = prompt(inRoom ? 'Say something to the room (everyone here hears it):' : 'Say something to the fleet:'); if (t2 && t2.trim()) { if (inRoom) sayInRoom(t2.trim()); else { o.ui.chat(t2.trim()); caption('💬 Sent to the fleet.'); } } };
  el.querySelector('#grvoice').onclick = () => o.ui.voice(); if (el.querySelector('#grlive')) el.querySelector('#grlive').onclick = () => o.ui.live(el.querySelector('#grlive'));
  el.querySelector('#grcam').onclick = () => { C.mode = C.mode === 'follow' ? 'top' : C.mode === 'top' ? 'eyes' : 'follow'; if (C.mode === 'follow') { C.pitch = 0.42; C.dist = 6.5; } caption('Camera: ' + ({ follow: 'behind you', top: 'from above', eyes: 'first person' })[C.mode] + '.'); };
  el.querySelector('#grlist').onclick = () => toggleList();
  el.querySelector('#gruse').onclick = () => useNear();
  el.querySelector('#grleave').onclick = () => close(true);
  cv.tabIndex = 0;
  o.ui.announce('You walk into ' + v.name + '. ' + (crowd.length ? crowd.length + ' people here.' : 'Nobody else is here right now.') + ' Open In the room for a list of everything.');
  function close(byUser) { if (!alive) return; alive = false; clearInterval(pillT); if (root.AUDIO && root.AUDIO.roomDuck) root.AUDIO.roomDuck(false); unlock(); document.removeEventListener('pointerlockchange', plc); tvStop(); root.removeEventListener('message', tvInfo); for (const q of others.values()) q.tag.remove(); ro.disconnect(); root.removeEventListener('keydown', kd); root.removeEventListener('blur', letGo); document.removeEventListener('visibilitychange', visL); document.removeEventListener('focusin', focL); root.removeEventListener('keyup', ku); try { r.dispose(); r.forceContextLoss(); } catch (e) {} el.remove(); document.body.classList.remove('inroom'); OPEN = null; if (o.done) o.done({ byUser }); }
  OPEN = { close, el, emote, holdAt, unhold, bodyMuts, presence, camOverride, tvLoud, walkUse, say: t => caption(t), gamesDraw: () => { gmKey = ''; gamesDraw(); }, tvKey: () => TV.el && !TV.cam ? TV.id + '|' + TV.list + '|' + TV.t0 : null, tvNext: () => { if (!TV.el) return; if (TV.list) { tvCmd('nextVideo'); caption('📺 Skipped, by vote.'); } else { tvStop(); caption('📺 Turned off, by vote.'); } }, itemById: id => { const it = V.layout.find(x => x.id === id); return it ? { x: it.x, z: it.z, rot: it.rot || 0 } : null; }, setOthers, sayInRoom, caption, roomLog, mePos: () => ({ x: me.x, z: me.z }), others: () => [...others.values()].map(q => ({ id: q.id, cap: q.cap, x: q.x, z: q.z })), tvNow: () => TV.el && !TV.cam && !TV.remote ? { id: TV.id, list: TV.list, t0: TV.t0, vid: TV.vid || TV.id, idx: TV.idx, pos: tvPosNow() } : null,
    tvSync: ref => {   // v0.271: tune in once (within a few seconds of the host), then play on freely; only a different video or a big drift (a minute or more) is corrected, by seeking, never by reloading
      if (!ref) { if (TV.el && TV.remote) tvStop(); return; } const key = ref.id + '|' + ref.list + '|' + ref.t0, guess = ref.pos != null ? ref.pos : Math.max(0, (Date.now() - ref.t0) / 1000);
      if (TV.el && TV.remote && TV.remoteKey === key) { if (Date.now() - (TV.fixT || 0) < 12000) return;
        if (ref.list && ref.vid && TV.vid && ref.vid !== TV.vid && ref.idx != null) { TV.fixT = Date.now(); tvCmd('playVideoAt', [ref.idx]); setTimeout(() => tvCmd('seekTo', [Math.max(0, guess + 2), true]), 1500); return; }
        const mine = tvPosNow(); if (mine != null && ref.pos != null && (!ref.vid || ref.vid === TV.vid) && Math.abs(mine - ref.pos) > 60) { TV.fixT = Date.now(); tvCmd('seekTo', [Math.max(0, ref.pos + 1), true]); } return; }
      if (TV.el && !TV.remote) { if (ref.id === TV.id && ref.list === TV.list) { TV.remote = true; TV.remoteKey = key; return; } if (ref.t0 < (TV.pickAt || 0) - 15000) return; }   // our own pick: the host puts it on too and we just carry on; a newer pick by the host wins
      tvStart({ id: ref.list ? (ref.idx != null ? null : ref.id) : (ref.vid || ref.id), list: ref.list, index: ref.list ? ref.idx : null, start: guess }, { remote: true, remoteKey: key }); }, crowdData: () => crowd.map(n => ({ pid: n.pid, name: n.name, act: n.act, look: n.look || null })), use: id => { const it = usable.find(x => x.id === id); if (it) use(it); }, debug: () => ({ crowd: crowd.map(n => ({ pid: n.pid, spot: n.spot, sit: n.sit, walking: !!n.walking })), me: { x: me.x, z: me.z, sit: !!me.sit, held: me.held, emote: me.emote }, near: (nearest() || {}).id || null, cam: C.mode, tv: TV.el ? { id: TV.id, list: TV.list, pop: TV.pop, hide: TV.hide, tf: TV.el.style.transform.slice(0, 20) } : null }), tvStart: u => { const p = ytParse(u); if (p) tvStart(p); return p; }, tvPanel: () => tvPanel(), ytParse, walkTo: (x, z) => { me.walkTo = { x, z }; }, place: (x, z) => { me.x = x; me.z = z; me.walkTo = null; }, list: on => toggleList(on), wheel: on => on ? openWheel(false) : closeWheel(), credits };
  return OPEN;
}
root.GROOM = { open, isOpen: () => !!OPEN, current: () => OPEN };
})(typeof window !== 'undefined' ? window : globalThis);
