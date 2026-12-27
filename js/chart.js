/* SPACED: Manifest — the mutation chart (v0.307): what this ship has learned about exposures, and what a dose would do before you
   press the button. Part of the simulation; js/sim.js hands it what it needs. */
(function (root) {
'use strict';
function make(C) {
  const X = () => C.D.hb.exposure, st = () => { const S = C.S, c = S.chart = S.chart || {}; for (const k of ['t', 'c', 'b', 'p', 'z']) if (!c[k]) c[k] = {}; return c; }, types = () => C.D.exp.types, copy = o => JSON.parse(JSON.stringify(o));
  const classes = () => Object.keys(X().response), combos = () => (C.D.mlooks || {}).combos || [];
  function learnHerd(h) { const c = st(), T = C.tiersOfHerd(h), d = C.herdDef(Object.assign({ count: 1 }, h)), news = []; for (const t in T) { if (!c.t[t]) { c.t[t] = 1; news.push(t); } c.c[t + ':' + d.cls] = 1; } if (d.combo && !c.b[d.combo.id]) { c.b[d.combo.id] = 1; news.push('combo:' + d.combo.id); } return news; }
  function scan() {   // everything the ship has already done counts (older saves too)
    const S = C.S, c = st(); if (!X()) return; for (const h of S.herds || []) if (h.count || h.exposure) try { learnHerd(h); } catch (e) {} for (const x of S.cold || []) try { learnHerd(x.h); } catch (e) {} for (const p of S.pens || []) for (const x of [p.a, p.b].concat(p.young || [])) if (x) try { learnHerd(Object.assign({}, p.line, { count: 1, exposure: x.ex || {}, genome: Object.assign({}, p.line.genome, { born: x.born || {} }) })); } catch (e) {}
    for (const id in S.herdDna || {}) try { learnHerd(S.herdDna[id]); } catch (e) {}
    for (const k in S.genes || {}) { const g = S.genes[k]; if (g.kind === 'breed' && g.std) for (const t in g.std.tiers || {}) c.t[t] = 1; }
    for (const id of S.order || []) { const p = S.people[id]; if (!p || (!p.exposure && !p.bornT)) continue; for (const t in C.tiersOfPerson(p)) c.p[t] = 1; for (const m of C.mutations(p)) c.z[m.m.type + ':' + m.zone] = Math.max(c.z[m.m.type + ':' + m.zone] || 0, m.m.tier); } }
  const studied = cls => C.knownSpecies().some(s => (s.known || 0) >= 3 && C.classOf(s) === cls);   // studying one kind of body in the lab shows how all of them take exposure
  const knowsType = (t, all) => !!all || !!st().t[t], knowsMatch = (t, cls, all) => !!all || !!st().c[t + ':' + cls] || studied(cls), match = (t, cls, fam) => ((X().families || {})[fam] || {})[t] || (X().response[cls] || {})[t] || 'neutral';
  const GOODDOWN = { food: 1 }, W = { hardiness: 'hardiness', yield: 'product', size: 'size', fertility: 'breeding', temper: 'temper', food: 'food eaten' };
  function words(t, cls, tier, fam) {   // the numbers, in plain words: [{ good, text }]
    const E = X().effects[t]; if (!E) return []; const [um, dm] = X().respMul[cls ? match(t, cls, fam) : 'neutral'] || [1, 1], f = (tier || 3) / 3, out = [];
    for (const [o, m, side] of [[E.up, um, true], [E.down, dm, false]]) for (const k in o) { const v = o[k] * m * f, sg = v > 0 ? '+' : '−', a = Math.abs(v); out.push({ good: side, k, v, text: k === 'yield' || k === 'fertility' || k === 'food' ? sg + Math.round(a * 100) + '% ' + W[k] : k === 'size' ? (a >= 0.5 ? '+1 size' : 'a little heavier') : k === 'temper' ? 'worse temper' : (v > 0 ? 'hardier' : 'more fragile') }); } return out; }
  function row(t, all) { const ty = C.D.exp.type[t], E = X().effects[t], k = knowsType(t, all); return { id: t, name: ty.name, known: k, lab: t !== 'hollow', up: k ? E.upText : '', down: k ? E.downText : '', cls: Object.fromEntries(classes().map(c => [c, knowsMatch(t, c, all) ? match(t, c) : null])) }; }
  const table = all => types().map(t => row(t.id, all));
  const blends = all => combos().map(c => ({ id: c.id, known: !!all || !!st().b[c.id], name: c.name, text: c.text, types: c.types }));
  function progress() { const c = st(); return { types: types().filter(t => c.t[t.id]).length, ofTypes: types().filter(t => t.id !== 'hollow').length, blends: Object.keys(c.b).length, ofBlends: combos().length }; }
  function preview(h, t, all) {   // what the next dose does to this herd, as far as we know
    const X1 = C.dose(h.id, t); if (!X1) return null; const now = C.herdDef(h), B = C.herdGenome(h).born || {}, T0 = C.tiersOfHerd(h), h2 = Object.assign({}, h, { exposure: Object.assign({}, h.exposure, { [t]: [0, 25, 60, 100][Math.min(3, X1.after)] }) }), T1 = C.tiersOfHerd(h2), then = C.herdDef(h2), s1 = C.strainOf(T1, B), nb = then.combo && !(now.combo && now.combo.id === then.combo.id) ? then.combo : null, seen = nb && (all || st().b[nb.id]);
    const kt = knowsType(t, all), km = knowsMatch(t, now.cls, all), fam = now.family; return { type: t, dose: X1, cls: now.cls, now, then, tiers: T1, born: B, strain: s1, strain0: C.strainOf(T0, B), band: C.strainBand(s1), band0: C.strainBand(C.strainOf(T0, B)), changes: X1.after > X1.level, knownType: kt, knownMatch: km, match: km ? match(t, now.cls, fam) : null, words: kt && km && X1.after ? words(t, now.cls, X1.after, fam) : [], up: kt ? X().effects[t].upText : '', down: kt ? X().effects[t].downText : '', blend: nb ? (seen ? nb : { hidden: true }) : null, picture: kt && (!nb || seen) }; }
  return { st, scan, learnHerd, table, row, blends, progress, preview, words, match, classes, knowsType, knowsMatch, combos };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.CHARTKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
