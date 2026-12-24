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
root.SHOW = { overlay, slowmo, reduced };
})(typeof window !== 'undefined' ? window : globalThis);
