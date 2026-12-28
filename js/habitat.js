/* SPACED: Manifest — where animals live and what they're worth (v0.331). Homes (land, water, air), what a kind is like, and one animal's numbers.
   Part of the simulation; js/sim.js hands it what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const HOMES = ['land', 'water', 'air'], uniq = L => HOMES.filter(k => L.includes(k)), H = () => C.D.hb.herds, r1 = v => Math.round(v * 10) / 10;
  /* a lineage key is an Earth animal, a wild species, or (older crossbreeds) a parent's name */
  function kin(k) { k = String(k); const D = C.D, e = D.earth[k.replace(/^earth:/, '')] || D.hb.earth.find(x => x.label.toLowerCase() === k.toLowerCase()); if (e) return e; const s = C.species(k); if (s) return s.earth ? D.earth[s.earth] : D.fauna.families.find(f => f.id === s.family) || null; return D.fauna.families.find(f => f.id === k) || null; }
  function kinsOf(h, deep) { if (h.src !== 'hybrid') { const x = kin(h.sp); return x ? [x] : []; } const out = [], g = C.genome(h), add = x => { if (x && !out.includes(x)) out.push(x); };
    for (const k of Object.keys((g && g.lineage) || {}).concat((h.hybrid || {}).parents || [])) { const x = kin(k); if (x) add(x); else if ((deep || 0) < 4) { const G = Object.values(C.S.genes || {}).find(q => q.kind === 'hybrid' && q.hybrid && (q.label === k || q.hybrid.label === k)); if (G) for (const y of kinsOf({ src: 'hybrid', sp: '', hybrid: G.hybrid, genome: { lineage: {} } }, (deep || 0) + 1)) add(y); } } return out; }
  function homesOf(h) { if (!h) return ['land']; if (h.src === 'hybrid' && h.hybrid && h.hybrid.home) return uniq(h.hybrid.home); const L = uniq(kinsOf(h).flatMap(x => x.home || ['land'])); return L.length ? L : ['land']; }   // a mix from before v0.334 can live wherever its parents could
  const WORD = { land: 'on land', water: 'in water', air: 'in the air' }, homeWords = L => L.map(k => WORD[k]).join(' or ');
  function about(h) { const d = C.herdDef(h), L = homesOf(h), K = kinsOf(h), one = h.src !== 'hybrid' && K[0], mv = { legs: 'walks', wings: 'flies', fins: 'swims', tentacles: 'pulls itself along' }[(d.look || {}).limbs] || 'slides and wriggles';
    const br = one ? one.breathes : uniq(L).length > 1 && L.includes('water') ? 'air and water alike' : L[0] === 'water' ? 'water, through gills' : 'air';
    return { home: L, homeText: homeWords(L), breathes: br || 'air', move: one ? one.move : mv, diet: one ? one.diet : [...new Set(K.map(x => x.diet).filter(Boolean))].slice(0, 3).join('; ') || 'what it finds', cls: d.cls, limbs: d.look, temper: d.temper, hardiness: d.hardiness, fertility: d.fertility, lifespan: d.lifespan }; }
  /* one animal's numbers and the whole herd's */
  function numbers(h) { const d = C.herdDef(h), P = H().produce, n = h.count || 1, tame = h.tame >= H().domesticAt, hp = (h.health == null ? 100 : h.health) / 100, makes = {}; if (tame) for (const u of d.uses) if (P[u]) makes[u] = d.size * P[u] * hp * (d.yieldMul || 1);
    const eats = d.size * H().feedPerSize * (d.foodMul || 1), food = d.uses.includes('food') ? Math.round(d.size * H().slaughterFood * (d.yieldMul || 1)) : 0; return { size: d.size, space: d.size * n, food, eats: r1(eats), eatsAll: r1(eats * n), makes: Object.fromEntries(Object.entries(makes).map(([k, v]) => [k, Math.round(v * 100) / 100])), makesAll: Object.fromEntries(Object.entries(makes).map(([k, v]) => [k, r1(v * n)])), youngSale: C.youngPrice(d, C.tiers(h)), breedSale: C.breedPrice(h) }; }
  return { HOMES, WORD, kin, kinsOf, homesOf, homeWords, about, numbers };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.HABKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
