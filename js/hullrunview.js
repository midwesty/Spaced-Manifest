/* SPACED: Manifest — Hull Running race screen (v0.259 prototype). A 3D run over the hull with a chase camera,
   a plan panel for each stretch, CAM calling it, and a podium. The race itself is js/hullrun.js. */
(function (root) {
'use strict';
const T = root.THREE, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
function runnerMesh(ch, you) { const g = new T.Group(), c1 = new T.Color(ch.colors[0]), c2 = new T.Color(ch.colors[1]), m1 = new T.MeshLambertMaterial({ color: c1 }), m2 = new T.MeshLambertMaterial({ color: c2 });
  const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (ch.id === 'skimmer') { add(new T.BoxGeometry(1.4, 0.25, 0.8), m1, 0, 0.3, 0); add(new T.ConeGeometry(0.3, 0.7, 4), m2, 0.9, 0.3, 0).rotation.z = -Math.PI / 2; }
  else if (ch.id === 'crawler') { add(new T.SphereGeometry(0.45, 12, 8), m1, 0, 0.55, 0); for (let i = 0; i < 6; i++) { const l = add(new T.CylinderGeometry(0.05, 0.04, 0.7, 5), m2, (i % 3 - 1) * 0.35, 0.3, i < 3 ? 0.45 : -0.45); l.rotation.x = i < 3 ? 0.8 : -0.8; } }
  else if (ch.id === 'grinder') { add(new T.BoxGeometry(1.2, 0.6, 0.9), m1, 0, 0.55, 0); for (const z of [0.5, -0.5]) add(new T.BoxGeometry(1.3, 0.35, 0.2), m2, 0, 0.2, z); }
  else { add(new T.SphereGeometry(0.42, 12, 8), m1, 0, 0.8, 0); add(new T.CylinderGeometry(0.12, 0.2, 0.5, 8), m2, 0, 0.3, 0); }
  if (you) { const r = new T.Mesh(new T.RingGeometry(0.8, 0.95, 24), new T.MeshBasicMaterial({ color: 0xf0a63a, side: T.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; g.add(r); }
  return g; }
function open(o) {   // o: { R, H, HR (engine), me, announce, sound, music, done(result) -> prize info, closed() }
  const R = o.R, H = o.H, HR = o.HR, ME = o.me, TR = H.tracks.find(t => t.id === R.track), N = TR.stretches.length;
  const el = document.createElement('div'); el.id = 'battle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Hull Running');
  el.innerHTML = `<div class="bwrap"><div class="bstage" id="hrstage"><div class="bcap" id="hrcap" aria-live="polite"></div></div><div class="bpanel" id="hrpanel"></div></div>`;
  document.body.appendChild(el); document.body.classList.add('inbattle');
  const st = { anim: null, skip: false, plan: { throttle: 'push', way: null, move: '' }, closing: false, seen: 0 };
  // ---- 3D ----
  let V = null;
  if (T && root.V3D && root.V3D.ok) try {
    const host = el.querySelector('#hrstage'), cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'width:100%;height:100%;display:block'; host.prepend(cv);
    const r3 = new T.WebGLRenderer({ canvas: cv, antialias: true }); r3.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); r3.setClearColor(0x05060a);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, 0.1, 1000); scene.add(new T.AmbientLight(0xffffff, 0.6)); const sun = new T.DirectionalLight(0xfff0d8, 1); sun.position.set(-30, 50, 20); scene.add(sun);
    { const g = new T.BufferGeometry(), n = 700, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 3.14, rr = 300; p[i * 3] = Math.cos(a) * Math.sin(b) * rr; p[i * 3 + 1] = Math.cos(b) * rr; p[i * 3 + 2] = Math.sin(a) * Math.sin(b) * rr; } g.setAttribute('position', new T.BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.5, sizeAttenuation: false }))); }
    // the hull, and the course as a loop over its top: one segment per stretch
    const hull = new T.Mesh(new T.BoxGeometry(70, 4, 22), new T.MeshLambertMaterial({ color: 0x6a6e6a })); hull.position.y = -2; scene.add(hull);
    const pts = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * 28, 0, Math.sin(a) * 7.5)); }
    const segCol = { straight: 0x3a3f44, hazard: 0x7a3a2a, ramp: 0x2c5f5a, tunnel: 0x2e2a26, gap: 0x111116 };
    TR.stretches.forEach((s, i) => { const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5), seg = new T.Mesh(new T.BoxGeometry(len, 0.12, 3.2), new T.MeshLambertMaterial({ color: segCol[s.feature] || 0x3a3f44 })); seg.position.copy(mid); seg.lookAt(b.x, mid.y, b.z); seg.rotateY(Math.PI / 2); scene.add(seg);
      if (s.feature === 'ramp') { const rp = new T.Mesh(new T.BoxGeometry(2.5, 0.2, 3), new T.MeshLambertMaterial({ color: 0xf0a63a })); rp.position.copy(mid); rp.position.y = 0.5; rp.rotation.z = 0.3; scene.add(rp); }
      if (s.feature === 'tunnel') { const tu = new T.Mesh(new T.CylinderGeometry(2, 2, len * 0.6, 12, 1, true, 0, Math.PI), new T.MeshLambertMaterial({ color: 0x4a4f3a, side: T.DoubleSide })); tu.position.copy(mid); tu.lookAt(b.x, mid.y, b.z); tu.rotateX(Math.PI / 2); scene.add(tu); }
      if (s.feature === 'hazard') for (let k = 0; k < 3; k++) { const v = new T.Mesh(new T.CylinderGeometry(0.3, 0.4, 1.4, 8), new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.5 })); v.position.copy(a.clone().lerp(b, (k + 1) / 4)); v.position.y = 0.8; v.position.x += 1.8; scene.add(v); } });
    const startLine = new T.Mesh(new T.BoxGeometry(0.3, 0.14, 3.4), new T.MeshBasicMaterial({ color: 0xffffff })); startLine.position.copy(pts[0]); scene.add(startLine);
    const meshes = {}; R.racers.forEach(r => { const m = runnerMesh(H.chassis.find(c => c.id === r.chassis), r.id === ME); m.scale.setScalar(0.6); scene.add(m); meshes[r.id] = m; });
    const at = (u, lane) => { const tot = u % N, i = Math.floor(tot), f = tot - i, a = pts[i], b = pts[i + 1], p = a.clone().lerp(b, f), dir = b.clone().sub(a).normalize(), side = new T.Vector3(-dir.z, 0, dir.x); p.add(side.multiplyScalar(lane)); return { p, dir }; };
    const place = (id, u, lane, y, spin) => { const m = meshes[id]; if (!m) return; const { p, dir } = at(u, lane); m.position.set(p.x, (y || 0), p.z); m.rotation.y = Math.atan2(-dir.z, dir.x) + (spin || 0); };
    const camAt = (u) => { const { p, dir } = at(u, 0); cam.position.set(p.x - dir.x * 7, 4.2, p.z - dir.z * 7); cam.lookAt(p.x + dir.x * 4, 0.5, p.z + dir.z * 4); };
    const size = () => { const w = el.querySelector('#hrstage').clientWidth, h = el.querySelector('#hrstage').clientHeight; r3.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
    size(); root.addEventListener('resize', size);
    let raf = 0; const pos = {}; R.racers.forEach((r, i) => { pos[r.id] = { u: 0, lane: (i - (R.racers.length - 1) / 2) * 0.55, y: 0, spin: 0 }; });
    const frame = () => { raf = requestAnimationFrame(frame); for (const id in pos) place(id, pos[id].u, pos[id].lane, pos[id].y, pos[id].spin); camAt(pos[ME] ? pos[ME].u : 0); r3.render(scene, cam); };
    frame();
    V = { pos, dispose: () => { cancelAnimationFrame(raf); root.removeEventListener('resize', size); r3.dispose(); } };
  } catch (e) { console.warn('hull running 3D:', e); V = null; }
  const cap = t => { const c = el.querySelector('#hrcap'); if (c) c.textContent = t; };
  // the stretch plays out: each racer covers it in time proportional to its stretch time (the fastest in about 5 s)
  function play(ev, si0) { return new Promise(res => { if (!V || reduced() || st.skip) { for (const e of ev) if (V) { V.pos[e.id].u = si0 + 1; V.pos[e.id].y = 0; V.pos[e.id].spin = 0; } return res(); }
    const tmin = Math.min(...ev.map(e => e.t)), dur = 5000, t0 = performance.now();
    const step = () => { const k = (performance.now() - t0) / dur; let all = true;
      for (const e of ev) { const f = Math.min(1, k * tmin / e.t); if (f < 1) all = false; const P = V.pos[e.id]; P.u = si0 + f; P.y = e.air ? Math.sin(Math.min(1, Math.max(0, (f - 0.3) / 0.4)) * Math.PI) * 2.2 : 0; P.spin = e.mishap && f > 0.4 && f < 0.7 ? (f - 0.4) * 20 : 0; }
      if (all || st.skip) { for (const e of ev) { V.pos[e.id].u = si0 + 1; V.pos[e.id].y = 0; V.pos[e.id].spin = 0; } return res(); } requestAnimationFrame(step); };
    step(); }); }
  function newCam() { const L = R.log.slice(st.seen); st.seen = R.log.length; const c = L.filter(l => l.cam).map(l => l.text); if (c.length) { cap('CAM: ' + c[c.length - 1]); o.announce('CAM: ' + c.join(' ')); } }
  function standingsHTML() { return `<ol style="margin:0;padding-left:20px;font-size:.88rem">${HR.standings(R).map((r, i, a) => `<li${r.id === ME ? ' style="font-weight:bold"' : ''}>${esc(r.name)} <span class="muted">· ${esc(H.chassis.find(c => c.id === r.chassis).label)}${i ? ' · +' + (r.t - a[0].t).toFixed(1) + 's' : ''}${r.heat >= 60 ? ' · 🔥 hot' : ''}</span></li>`).join('')}</ol>`; }
  function draw() { const P = el.querySelector('#hrpanel');
    if (R.done) { const res = o.done ? o.done(HR.result(R)) : {}; const ord = HR.result(R).order;
      P.innerHTML = `<section class="bsum" role="region" aria-label="Race result"><h2>🏁 ${esc(TR.label)}: results</h2><ol>${ord.map(r => `<li${r.you ? ' style="font-weight:bold"' : ''}>${r.place === 1 ? '🥇' : r.place === 2 ? '🥈' : r.place === 3 ? '🥉' : ''} ${esc(r.name)} <span class="muted">· ${r.time}s${r.mishaps ? ' · ' + r.mishaps + ' mishap' + (r.mishaps === 1 ? '' : 's') : ''}</span></li>`).join('')}</ol>
        ${res && res.text ? `<p>${esc(res.text)}</p>` : ''}<button class="btn primary" id="hrclose">Back to the Game Room</button></section>`; P.querySelector('#hrclose').onclick = close; P.querySelector('#hrclose').focus(); o.music && o.music('victory'); return; }
    const pv = HR.preview(R, ME), p = st.plan; if (!pv.ways.some(w => w.id === p.way)) p.way = pv.ways[0].id; if (p.move && !pv.moves.some(m => m.id === p.move)) p.move = '';
    P.innerHTML = `<h2 style="margin:0 0 2px">🏁 ${esc(TR.label)}</h2><p class="muted" style="margin:0 0 6px">Lap ${pv.lap} of ${pv.laps} · stretch ${pv.n} of ${pv.of}</p>
      <section class="card"><h3 style="margin:0 0 2px">${esc(pv.stretch.label)}</h3><p class="small" style="margin:0 0 6px">${esc(pv.stretch.about)}</p>
        <fieldset style="border:0;padding:0;margin:0"><legend class="small"><strong>Which way</strong></legend>${pv.ways.map(w => `<label class="row" style="gap:6px;min-height:40px;align-items:center"><input type="radio" name="hrway" value="${w.id}"${p.way === w.id ? ' checked' : ''} style="width:22px;height:22px"> <span>${esc(w.label)}${w.good ? ' <strong title="Your chassis is good here">✓ your chassis</strong>' : ''}${w.air ? ' ✈ airtime' : ''}<br><span class="muted small">about ${w.time[p.throttle]}s at ${esc(H.rules.throttle[p.throttle].label)} · crash risk ${w.risk[p.throttle]}%</span></span></label>`).join('')}</fieldset>
        <div class="row" role="radiogroup" aria-label="Throttle" style="gap:6px;margin:6px 0">${Object.entries(H.rules.throttle).map(([k, t]) => `<button class="btn small${p.throttle === k ? ' primary' : ''}" role="radio" aria-checked="${p.throttle === k}" aria-pressed="${p.throttle === k}" data-hrthr="${k}">${esc(t.label)}</button>`).join('')}</div>
        <label class="field"><span>Move (one charge each per lap)</span><select id="hrmove"><option value="">None</option>${pv.moves.map(m => `<option value="${m.id}"${p.move === m.id ? ' selected' : ''}>${esc(m.label)}: ${esc(m.about)}</option>`).join('')}</select></label>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn primary" id="hrgo">Go</button><button class="btn" id="hrsame"${R.last[ME] ? '' : ' aria-disabled="true"'}>Same as last time</button><button class="btn" id="hrauto">Plan it for me</button></div></section>
      <section class="card"><h3 style="margin:0 0 4px">Positions</h3>${standingsHTML()}</section><button class="btn small" id="hrquit">Retire from the race</button>`;
    P.querySelectorAll('[name="hrway"]').forEach(x => x.onchange = () => { p.way = x.value; draw(); });
    P.querySelectorAll('[data-hrthr]').forEach(x => x.onclick = () => { p.throttle = x.dataset.hrthr; draw(); P.querySelector(`[data-hrthr="${p.throttle}"]`).focus(); });
    P.querySelector('#hrmove').onchange = e => { p.move = e.target.value; };
    P.querySelector('#hrgo').onclick = () => go({ throttle: p.throttle, way: p.way, move: p.move || null });
    P.querySelector('#hrsame').onclick = () => { if (R.last[ME]) go('same'); };
    P.querySelector('#hrauto').onclick = () => go('auto');
    P.querySelector('#hrquit').onclick = () => { if (confirm('Retire from the race?')) close(); }; }
  async function go(plan) { if (st.anim) return; HR.plan(R, ME, plan); const si0 = R.stretchNo; o.sound && o.sound('click'); const ev = HR.resolve(R); newCam();
    const P = el.querySelector('#hrpanel'); P.innerHTML = `<p>${esc(TR.stretches[(si0) % N].label)}…</p><button class="btn" id="hrskip">Skip ▶▶</button><section class="card"><h3 style="margin:0 0 4px">Positions</h3>${standingsHTML()}</section>`; const sk = P.querySelector('#hrskip'); st.skip = false; sk.onclick = () => { st.skip = true; }; sk.focus();
    st.anim = true; const me = ev.find(e => e.id === ME); if (me) o.announce((me.mishap ? 'You had a mishap. ' : '') + (me.moveLabel ? 'You used ' + me.moveLabel + '. ' : '') + 'You are ' + ord(HR.standings(R).findIndex(r => r.id === ME) + 1) + '.');
    await play(ev, si0); st.anim = null; draw(); }
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  function close() { if (st.closing) return; st.closing = true; if (V) V.dispose(); el.remove(); document.body.classList.remove('inbattle'); if (o.closed) o.closed(); }
  newCam(); draw(); el.querySelector('#hrpanel input, #hrpanel button') && el.querySelector('#hrpanel input').focus();
  return { close };
}
root.HRVIEW = { open };
})(typeof window !== 'undefined' ? window : globalThis);
