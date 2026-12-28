/* SPACED: Manifest — what a crossbreed turns out to be (v0.334): its shape, where it lives and its size. Crossing leaves all three to chance; splicing lets the
   captain ask for each. The lab rolls once, at the embryo check, and the scan shows it. In a breeding pen, young take after either parent. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const R = () => C.D.hb.breeding.forms, HAB = () => C.habitat(), clone = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ORDER = ['land', 'water', 'air'], uniq = L => ORDER.filter(k => L.includes(k)), same = (a, b) => a.join() === b.join();
  const X = ['xfins', 'xwings'], bare = L => (L || []).filter(x => !X.includes(x)), LIMB = { land: ['legs', 4], water: ['fins', 2], air: ['wings', 2] };
  /* one parent, as the pieces a child can take */
  const side = h => { const d = C.herdDef(h); return { label: d.label, look: d.look, hues: d.hues, cls: d.cls, size: d.size, home: HAB().homesOf(h), uses: d.rawUses || d.uses, ...PT().from(h) }; };
  const PT = () => C.parts();
  /* put a body together: the shape's body and head, limbs that suit where it lives, and extra fins or wings if it lives in more than one place */
  function build(shape, other, home, size, parts, rnd) { home = uniq(home); const p = home[0], fits = q => q.home.includes(p) && q.look.limbs !== 'none', from = same(shape.home, other.home) ? (rnd() < 0.5 ? shape : other) : fits(shape) ? shape : fits(other) ? other : null, ls = shape.look, limbs = from ? [from.look.limbs, from.look.n] : LIMB[p], ex = [...new Set(PT().deco(shape).slice(0, 3).concat(PT().deco(other).filter(x => !['cyber', 'facets'].includes(x)).slice(0, 1), PT().looks(parts)))];
    if (home.length > 1) { if (home.includes('water') && limbs[0] !== 'fins') ex.push('xfins'); if (home.includes('air') && limbs[0] !== 'wings') ex.push('xwings'); }
    const look = { body: ls.body, limbs: limbs[0], n: limbs[1], extras: ex, eyes: ls.eyes }; if (ls.as) look.as = ls.as; return { look, cls: shape.cls, hues: [shape.hues[0], other.hues[1] || other.hues[0]], home, size: clamp(Math.round(size), 1, 5), shape: shape.shape || shape.label, ...worn(shape, home, parts) }; }
  /* parts its shape was made with are natural to it; the rest were added */
  const worn = (shape, home, parts) => { const n = parts.length + home.length - 1, o = { parts, nat: parts.filter(x => shape.nat.includes(x)), homeNat: home.length < 2 || (shape.homeNat && same(shape.home, home)) }; if (n > PT().R().slots) o.slots = n; return o; };
  const partOdds = () => Math.round(Math.min(R().partMax, R().part + Math.max(0, C.labMk() - 1) * R().labPart + Math.min(R().skillPart, C.output('mutation_trial') * 0.01)) * 100) / 100, bothOdds = () => Math.round(partOdds() * R().bothMul * 100) / 100;
  /* plan: { shape: 'a'|'b', home: 'a'|'b'|'both', size: 'small'|'mid'|'big' }; anything left out is chance */
  function roll(ha, hb, plan, rnd) { plan = plan || {}; const A = side(ha), B = side(hb), po = partOdds(), pick = (w, r) => (w === 'a' ? (r < po ? 'a' : 'b') : w === 'b' ? (r < po ? 'b' : 'a') : r < 0.5 ? 'a' : 'b'), s = pick(plan.shape, rnd()), lo = Math.min(A.size, B.size), hi = Math.max(A.size, B.size);
    let home; if (same(A.home, B.home)) home = A.home; else { const all = uniq(A.home.concat(B.home)), r = rnd(), r2 = rnd(); if (plan.home === 'both') home = r < bothOdds() ? all : r2 < 0.5 ? A.home : B.home; else if (plan.home) home = (r < po ? plan.home : plan.home === 'a' ? 'b' : 'a') === 'a' ? A.home : B.home; else home = r < R().both ? all : r2 < 0.5 ? A.home : B.home; }
    const want = { small: lo, mid: Math.round((lo + hi) / 2), big: hi }[plan.size], size = want != null && rnd() < po ? want : lo + Math.floor(rnd() * (hi - lo + 1)); const parts = PT().pass(A, B, home, plan.parts, po, PT().most(A, B, plan.parts, C.labMk()), rnd); return Object.assign(build(s === 'a' ? A : B, s === 'a' ? B : A, home, size, parts, rnd), { uses: PT().uses(A, B), from: s }); }
  /* two animals of one line whose bodies differ: the child takes each thing after one of them */
  const formOf = h => (h && h.hybrid ? JSON.stringify([h.hybrid.cls, h.hybrid.look.body, h.hybrid.look.limbs, h.hybrid.look.as || '', HAB().homesOf(h)].concat(h.hybrid.parts ? [PT().of(h).join('+')] : [])) : ''), sameForm = (a, b) => formOf(a) === formOf(b), exact = (a, b) => sameForm(a, b) && (!a.hybrid || a.hybrid.size === b.hybrid.size);
  function child(a, b, rnd) { if (!a.hybrid) return null; const H = clone(a.hybrid); if (exact(a, b)) return H; const q = h => Object.assign({ shape: h.hybrid.shape || '' }, h.hybrid, { home: HAB().homesOf(h) }, PT().from(h)), A = q(a), B = q(b), s = rnd() < 0.5 ? A : B, o = s === A ? B : A, home = same(A.home, B.home) ? A.home : rnd() < R().both ? uniq(A.home.concat(B.home)) : rnd() < 0.5 ? A.home : B.home, size = rnd() < 0.5 ? A.size : B.size;
    const parts = PT().pass(A, B, home, null, 0, Math.max(A.slots, B.slots), rnd), lk = clone(s.look); lk.extras = [...new Set(PT().deco(s).concat((lk.extras || []).filter(x => X.includes(x)), PT().looks(parts)))]; const F = same(A.home, B.home) ? { look: lk, cls: s.cls, hues: s.hues.slice(), home: A.home, size, shape: s.shape, ...worn(s, home, parts) } : build(s, o, home, size, parts, rnd); if (F.slots == null) delete H.slots; return Object.assign(H, F, { fertile: a.hybrid.fertile }); }
  const words = f => [f.shape ? f.shape.toLowerCase().split(/ [×⧓] /)[0] + '-shaped' : '', 'lives ' + HAB().homeWords(f.home), 'size ' + f.size, f.parts && f.parts.length ? f.parts.map(id => PT().part(id).label.toLowerCase()).join(' and ') : ''].filter(Boolean);
  const text = h => (h.hybrid && h.hybrid.home ? words(h.hybrid).join(', ') : '');
  return { labMk: () => C.labMk(), side, build, roll, child, formOf, sameForm, exact, partOdds, bothOdds, words, text };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.CROSSKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
