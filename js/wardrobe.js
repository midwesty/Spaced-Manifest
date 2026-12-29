/* SPACED: Manifest — who's wearing what (v0.358): clothes that fit anybody, what newcomers pick for themselves, and earned marks. Part of the
   simulation; no page code here. The pieces are in data/wardrobe.json, their shapes in js/dress.js.
   p.look.wear = { head, torso, arms, legs: id or '', c: { slot: '#rrggbb' }, sash: 0 for no work sash }. No wear at all = what they picked themselves. */
(function (root) {
'use strict';
function make(C) {
  const X = () => C.D.wardrobe, on = () => !!X() && C.S.cfg.switches.wardrobe !== false, SL = ['head', 'torso', 'arms', 'legs'], hex = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
  let IX = null; const item = id => { if (!X()) return null; if (!IX || IX.of !== X()) { IX = { of: X() }; for (const i of X().items) IX[i.id] = i; } return id && id !== 'of' ? IX[id] || null : null; };
  const DAY = 1440, roll = k => (C.hash(k) % 9973) / 9973;
  /* only known pieces, in the right spot, in real colors */
  function clean(w) { if (!w || typeof w !== 'object') return undefined; const o = { c: {} }; for (const z of SL) { const i = item(w[z]); o[z] = i && i.slot === z ? i.id : ''; if (o[z] && w.c && hex(w.c[z])) o.c[z] = w.c[z]; } if (w.sash === 0 || w.sash === false) o.sash = 0; return o; }
  /* what someone of another people arrives in: often nothing. The same person always picks the same */
  function own(p) { const o = { head: '', torso: '', arms: '', legs: '', c: {} }, ch = X() && X().chance[p.species]; if (!ch || C.mixed(p)) return o; for (const z of SL) { if (roll(p.id + 'wear' + z) >= ch) continue; const L = X().items.filter(i => i.slot === z && i.from === p.species); if (!L.length) continue; const i = L[C.hash(p.id + 'pick' + z) % L.length]; o[z] = i.id; if (roll(p.id + 'hue' + z) < 0.5) o.c[z] = X().colors[C.hash(p.id + 'col') % 12][0]; } return o; }
  const wearOf = p => (p.look && p.look.wear) || (C.alien(p) ? own(p) : null);
  /* earned, never announced */
  function marks(p) { if (!on()) return null; const M = X().marks, B = C.parts(p), o = {}; if (!B) return null; const has = k => [B.head, B.torso].includes(k), n = (v, k) => Math.min(M[k].max, Math.max(0, Math.floor(v)));
    if (has('cindrak') && B.torso === 'cindrak' && p.fights) o.shell = n(p.fights, 'shell'); if (has('thallin')) { const y = C.years(p); if (y >= 1) o.bloom = n(y, 'bloom'); } if (has('lumari')) { const f = C.friends(p); if (f) o.light = n(f, 'light'); } return Object.keys(o).length ? o : null; }
  function marksText(p) { const m = marks(p); if (!m) return ''; return Object.keys(m).map(k => X().marks[k].text[m[k] === 1 ? 0 : 1].replace('{n}', m[k])).join('. ') + '.'; }
  /* for drawing: { slot: [id, color], marks } */
  function draw(p, w) { if (!on()) return null; const W = w === undefined ? wearOf(p) : w, o = {}, m = p ? marks(p) : null; if (W) for (const z of SL) { const i = item(W[z]); if (i) o[z] = [i.id, (W.c && W.c[z]) || i.color]; } if (m) o.marks = m; return Object.keys(o).length ? o : null; }
  const sash = p => { const w = p.look && p.look.wear; return !(on() && w && w.sash === 0); };
  function text(p) { const w = wearOf(p); if (!on() || !w) return ''; const L = SL.map(z => item(w[z])).filter(Boolean).map(i => i.label.toLowerCase()); return L.length ? L.join(', ') : ''; }
  /* a few have opinions about our things. A line, and nothing else */
  function says(p, was) { if (!on() || !C.alien(p) || roll(p.id + 'opinion') >= X().opinionated) return ''; const w = wearOf(p), i = SL.map(z => (w[z] && w[z] !== (was || {})[z] ? item(w[z]) : null)).find(q => q && q.from === 'ours'), G = X().grumble[p.species]; if (!i || !G) return ''; return G[C.hash(p.id + i.id) % G.length].replace(/\{name\}/g, p.name.first).replace(/\{item\}/g, i.label.toLowerCase()); }
  function fought(L) { for (const p of L) if (p && !p.robot && !p.guest && C.ageOf(p) >= 18) p.fights = (p.fights || 0) + 1; }
  return { on, item, clean, own, wearOf, marks, marksText, draw, sash, text, says, fought, SLOTS: SL };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.WEARKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
