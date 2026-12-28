/* SPACED: Manifest — animal parts (v0.339). A part is something an animal's body does: wool, a stinger, a fuel sac. Every kind has its own, already counted in its numbers.
   Crossing passes each one on by chance, a splice can ask for them, and a part an animal wasn't made for comes with a price. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const R = () => C.D.hb.parts, LIST = () => R().list, part = id => LIST().find(p => p.id === id), HOME = { water: 'gills', air: 'wings' };
  const body = h => h.hybrid || (h.src === 'wild' && (C.species(h.sp) || {}).hybrid) || null, uniq = L => [...new Set(L)], sorted = L => LIST().map(p => p.id).filter(id => L.includes(id));
  /* the parts a body has (not counting a second home, which is worked out from where it lives) */
  function of(h) { const b = body(h); if (b && b.parts) return b.parts.slice(); return sorted(uniq(C.habitat().kinsOf(h).flatMap(k => k.parts || []))); }   // a crossbreed from before parts counts everything its kinds had
  const natOf = h => { const b = body(h); return b && b.parts ? (b.nat || []).slice() : of(h); };
  /* a second home is a part too: gills or wings, for the one its shape wasn't made for */
  const second = L => (L.length < 2 ? [] : L.slice(1).map(k => HOME[k]).filter(Boolean)), homeNat = h => { const b = body(h); return !(b && b.parts) || !!b.homeNat; };
  const all = h => second(C.habitat().homesOf(h)).concat(of(h)), added = h => { const n = natOf(h), own = homeNat(h); return all(h).filter(id => (['gills', 'wings'].includes(id) ? !own : !n.includes(id))); };
  const slots = h => { const b = body(h); return Math.max(R().slots, (b && b.slots) || 0, all(h).length); };

  /* what one animal of size 1 makes each day: { resource: amount } */
  function rates(h, uses) { const b = body(h), P = R().products, seen = new Set(), out = {}, add = u => { const x = P[u]; if (!x || seen.has(u)) return; seen.add(u); out[x[0]] = (out[x[0]] || 0) + x[1]; }; for (const u of uses || []) if (!(b && b.parts && u === 'food')) add(u); for (const id of of(h)) { const p = part(id); if (p && p.makes) add(p.makes); } return out; }
  const products = (h, d) => { const o = rates(h, d.rawUses || d.uses), m = d.size * (d.yieldMul || 1), rich = (BODY(d) || {}).rich || {}; for (const k in o) o[k] *= m * (rich[k] || 1); return o; };
  const BODY = d => (C.D.hb.bodies || {})[d.cls];   // v0.340: living crystal and cyborgs live by their own rules
  /* what the added parts do to a body. Natural ones are already in its numbers. */
  function apply(h, d) { d.parts = all(h); d.rawUses = d.uses; d.meatMul = 1; const L = added(h), bd = BODY(d); if (bd) { d.foodMul = (d.foodMul || 1) * bd.feed; if (bd.power) d.powerUse = d.size * bd.power; if (bd.meat === 0) { d.meatMul = 0; d.uses = d.uses.filter(u => u !== 'food'); } } if (!L.length) return d; d.uses = d.uses.slice(); for (const id of L) { const p = part(id); if (!p) continue; for (const o of [p.up || {}, on() ? p.down || {} : {}]) { if (o.hardiness) d.hardiness += o.hardiness; if (o.temper) d.temper = Math.max(0, Math.min(5, d.temper + o.temper)); if (o.fertility) d.fertility = Math.max(0.2, d.fertility * o.fertility); if (o.meat != null) d.meatMul *= o.meat; if (o.feed) d.foodMul = (d.foodMul || 1) * o.feed; if (o.sale) d.saleMul = (d.saleMul || 1) * o.sale; } } if (!d.meatMul) d.uses = d.uses.filter(u => u !== 'food'); return d; }

  /* ---------- crossing ---------- */
  const deco = s => (s.look.extras || []).filter(x => !['xfins', 'xwings'].includes(x) && !s.parts.some(id => (part(id) || {}).look === x));   // looks that aren't a part: spikes, a sail
  const looks = L => L.map(id => (part(id) || {}).look).filter(Boolean);
  const from = h => ({ parts: of(h), nat: natOf(h), homeNat: homeNat(h), slots: slots(h) });
  /* which parts a child gets. want: the ones asked for in a splice; odds: how often asking works */
  function pass(A, B, homes, want, odds, top, rnd) { const pool = sorted(uniq(A.parts.concat(B.parts))), rank = pool.map(id => { const both = A.parts.includes(id) && B.parts.includes(id), r = rnd(); let ok, w = 0; if (want) { w = want.includes(id) ? 1 : 0; ok = w ? r < odds : r < (1 - odds) / 2; } else ok = both || r < 0.5; return { id, ok, w, r: rnd() }; }).filter(x => x.ok).sort((a, b) => b.w - a.w || a.r - b.r);
    return sorted(rank.slice(0, Math.max(0, top - (homes.length - 1))).map(x => x.id)); }
  /* the uses that aren't a part (meat, work, company) come from both sides; the rest come with the parts */
  const partUse = s => s.parts.map(id => (part(id) || {}).makes).filter(u => u && u !== 'food').concat('fiber'), uses = (A, B) => uniq(A.uses.filter(u => !partUse(A).includes(u)).concat(B.uses.filter(u => !partUse(B).includes(u))));
  const most = (A, B, asked, mk) => Math.max(R().slots, A.slots, B.slots, asked && asked.length > R().slots && mk >= R().fourthMk ? R().slotsMax : 0);
  const text = id => { const p = part(id); return p ? p.label + ': ' + p.gives + (p.cost ? ', but ' + p.cost : '') + '.' : ''; };

  /* ---------- a few things happen by themselves ---------- */
  function day() { const T = (C.S.herds || []).filter(h => h.count && h.tame >= C.D.hb.herds.domesticAt), has = id => T.filter(h => added(h).includes(id)); if (!on()) return;
    const st = has('stinger'); if (st.length && C.rand() < R().sting.chance) { const w = C.working().filter(p => /herd|pens|muck|tanks|aviary|animals|tame/.test(p.duty || '')), p = w[Math.floor(C.rand() * w.length)], h = st[Math.floor(C.rand() * st.length)]; if (p) { p.health = Math.max(20, p.health - R().sting.health); C.moodlet(p, 'Stung by the ' + C.herds().name(h).toLowerCase(), -4, 2); C.log('😖 ' + C.fullName(p) + ' was stung by the ' + C.herds().name(h).toLowerCase() + '. It’s sore, not serious.', 'info'); } }
    const fr = has('frills'); if (fr.length) { const L = C.working(), h = fr[Math.floor(C.rand() * fr.length)]; for (let i = 0; i < R().frills.people && L.length; i++) { const p = L[Math.floor(C.rand() * L.length)]; C.moodlet(p, 'Watched the ' + C.herds().name(h).toLowerCase() + ' for a while', R().frills.mood, 1); } } }
  const tameMul = () => ((C.S.herds || []).some(h => h.count >= 2 && !h.job && added(h).includes('antennae')) ? R().antennaeTame : 1), on = () => C.S.cfg.switches.animalParts !== false;
  return { R, LIST, part, of, natOf, second, homeNat, all, added, slots, rates, products, apply, deco, looks, from, pass, uses, most, text, day, tameMul, on, sorted };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.PARTKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
