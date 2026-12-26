/* SPACED: Manifest — the show (v0.292): the broadcast layer shared by Hull Running, and next the Scrap Pit and ship battles.
   Big banners, the INSTANT REPLAY frame and the wipe back to live. Everything here is dressing (aria-hidden): each game says the
   same things in its panels and to screen readers. Calm mode and reduced motion keep the words and drop the movement. */
(function (root) {
'use strict';
const doc = root.document, reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) || (doc && doc.body.classList.contains('calm'));
// slow time around the middle of a clip: 0..1 in, 0..1 out
const slowmo = (x, k) => x + Math.sin(2 * Math.PI * x) * (k == null ? 0.11 : k);
function overlay(stage, o) { o = o || {}; const el = doc.createElement('div'); el.className = 'show'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="shbars"></div><div class="shrep"><span class="shtag"><i></i>INSTANT REPLAY</span><span class="shsub"></span></div><div class="shban"><b></b><small></small></div><div class="shwipe"><span></span></div>'; stage.appendChild(el);
  const q = s => el.querySelector(s); let bt = 0, wt = 0;
  const banner = (text, b) => { b = b || {}; const B = q('.shban'); clearTimeout(bt); B.querySelector('b').textContent = text; B.querySelector('small').textContent = b.sub || ''; B.style.setProperty('--shc', b.color || '#f0a63a'); B.className = 'shban on' + (b.kind ? ' ' + b.kind : ''); if (!reduced()) { void B.offsetWidth; B.classList.add('pop'); } bt = setTimeout(() => { B.className = 'shban'; }, b.ms || 1900); };
  const wipe = text => { if (reduced()) return; const W = q('.shwipe'); clearTimeout(wt); W.querySelector('span').textContent = text || ''; W.className = 'shwipe'; void W.offsetWidth; W.className = 'shwipe go'; wt = setTimeout(() => { W.className = 'shwipe'; }, 900); };
  const replay = (on, sub) => { if (on) { q('.shsub').textContent = sub || ''; clearTimeout(bt); q('.shban').className = 'shban'; } const was = el.classList.contains('rep'); el.classList.toggle('rep', !!on); if (!!on !== was) wipe(on ? 'INSTANT REPLAY' : (o.back || 'BACK TO THE ACTION')); };
  return { el, banner, wipe, replay, clear: () => { clearTimeout(bt); q('.shban').className = 'shban'; el.classList.remove('rep'); }, dispose: () => { clearTimeout(bt); clearTimeout(wt); el.remove(); } }; }
// one camera for every show: glide to a shot, cut to it, shake; a rig never fights the player's own dragging (each game decides when to use it)
function rig(T, start) { const R = { p: start.p.clone(), l: start.l.clone(), up: (start.up || new T.Vector3(0, 1, 0)).clone(), fov: null, _cut: false, _shake: 0 };
  R.cut = () => { R._cut = true; }; R.shake = v => { R._shake = Math.max(R._shake, v); };
  R.update = (cam, goal, dt, speed) => { const calm = reduced(), k = calm || R._cut ? 1 : Math.min(1, dt * (speed || 3.2)); R._cut = false; R.p.lerp(goal.p, k); R.l.lerp(goal.l, k); R.up.lerp(goal.up || new T.Vector3(0, 1, 0), Math.min(1, k * 0.8)).normalize(); cam.up.copy(R.up); cam.position.copy(R.p);
    if (R._shake > 0) { R._shake = Math.max(0, R._shake - dt * 1.7); if (!calm) cam.position.add(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(R._shake * 0.7)); }
    const f = goal.fov || 0; if (f && Math.abs(cam.fov - f) > 0.05) { cam.fov += (f - cam.fov) * k; cam.updateProjectionMatrix(); } cam.lookAt(R.l); };
  return R; }
// two fingers on a screen: how much they moved apart or together
function pinch(cv, fn) { const P = new Map(), X = { on: false }; let d0 = 0; const D = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }; cv.addEventListener('pointerdown', e => { P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 2) { X.on = true; d0 = D(); } });
  cv.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 2) { const d = D(); if (d0 > 8 && d > 8) fn(d0 / d); d0 = d; } }); const off = e => { P.delete(e.pointerId); if (!P.size) X.on = false; }; for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, off); return X; }
// replays on or off is one choice for every show, kept on this device
const prefs = { get replays() { try { return root.localStorage.getItem('show.replays') !== 'off'; } catch (e) { return true; } }, set replays(v) { try { root.localStorage.setItem('show.replays', v ? 'on' : 'off'); } catch (e) {} } };
// 3, 2, 1 and a word, in the big numbers; stops at once if told to
async function countdown(node, word, stop, sound) { if (reduced()) { node.textContent = ''; return; } for (let i = 3; i >= 0; i--) { if (stop()) break; node.textContent = i ? String(i) : word; node.classList.remove('pop'); void node.offsetWidth; node.classList.add('pop'); if (sound) sound(i ? 'click' : 'klaxon'); const t0 = performance.now(); while (performance.now() - t0 < (i ? 700 : 750) && !stop()) await new Promise(r => setTimeout(r, 40)); } node.textContent = ''; }
// with fleetmates: 'your plan is in' (who we're waiting for, the clock, and the host's stand-in buttons), the same for every game
function waitHTML(mp, esc, o) { const W = mp.waits().filter(w => w.id !== mp.meId && w.name !== 'you'), au = mp.autos(); return `<h2 style="margin:0 0 4px">${esc(o.title)}</h2>${o.sent ? '<p style="margin:0 0 6px"><strong>✔ Your plan is in.</strong></p>' : o.note ? `<p style="margin:0 0 6px">${esc(o.note)}</p>` : ''}
  <p id="mpwho" role="status" style="margin:0 0 6px">${mp.gone() ? '<strong>The host has left.</strong> This one can’t go on without them.' : mp.stale() ? 'Haven’t heard from the host for a little while. Still trying…' : W.length ? 'Waiting for ' + esc(W.map(w => 'the ' + w.name + (w.away ? ' (no signal)' : '')).join(', ')) + '…' : 'Everyone’s in. Here we go…'}</p>${au.length ? `<p class="small muted" style="margin:0 0 6px">The computer is planning for ${esc(au.map(a => a.name === 'you' ? 'you' : 'the ' + a.name).join(', '))}.</p>` : ''}
  <div class="row" style="gap:6px;flex-wrap:wrap">${o.sent ? '<button class="btn" id="mpback">Change my plan</button>' : ''}</div>
  ${mp.host ? `<section class="card"><h3 class="small" style="margin:0 0 4px">You’re the host</h3><p class="muted small" style="margin:0 0 4px">If someone’s stepped away, the computer can plan for them until they’re back.</p>${mp.others().map(x => `<label class="row" style="gap:8px;min-height:40px;align-items:center"><input type="checkbox" data-mpauto="${esc(x.id)}"${x.auto ? ' checked' : ''} style="width:22px;height:22px"><span>Plan for the ${esc(x.name)}</span></label>`).join('')}</section>` : ''}<button class="btn small" id="mpleave" style="margin-top:8px">Leave</button>`; }
// the clock while you're choosing, if the host set one
function clockHTML(mp, t0) { if (!mp.timer) return ''; const s = Math.max(0, Math.ceil(mp.timer - (performance.now() - t0) / 1000)); return `<p class="small" id="mpclock" style="margin:0 0 6px">⏱ ${s ? s + ' seconds left, then the computer picks for you.' : 'Time’s up: the computer is picking for you.'}</p>`; }
root.SHOW = { overlay, waitHTML, clockHTML, pinch, slowmo, reduced, rig, prefs, countdown };
})(typeof window !== 'undefined' ? window : globalThis);
