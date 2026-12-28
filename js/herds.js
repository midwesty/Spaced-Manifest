/* SPACED: Manifest — herds and breeds (v0.301). A herd is a group of animals; a breed is a design made official.
   Part of the simulation: no page code here. js/sim.js hands it what it needs, so every copy of the ship (stations, seed
   ships, tests) runs the same rules. */
(function (root) {
'use strict';
function make(C) {   // C: live S and D, and the simulation's own helpers
  const DAY = 1440, EP = [0, 25, 60, 100], herd = id => (C.S.herds || []).find(q => q.id === +id), T = h => C.tiersOfHerd(h), born = h => C.herdGenome(h).born || {}, clone = o => JSON.parse(JSON.stringify(o));
  const clean = o => { const r = {}; for (const k of Object.keys(o || {}).sort()) if (o[k]) r[k] = o[k]; return r; }, same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b)), sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  const RULE = () => (C.D.hb.breeds || {}).herds || { lostKept: 10, cloneExoticPerTier: 1 };
  const name = h => h ? h.name || C.herdDef(h).label : '';
  function rename(id, n) { const h = herd(id); if (!h) return 'No such herd.'; n = String(n || '').trim().slice(0, 40); if (n) h.name = n; else delete h.name; return ''; }

  /* ---------- young ones (v0.330): a herd's count includes them; they give half the food and don't breed until they're grown.
     h.juvUntil = the whole herd is young. h.yg = [{ n, t }]: n of them grown at time t. Animals born in a herd arrive grown, as before. ---------- */
  const batches = h => (h.yg || []).filter(y => y.n > 0 && C.S.t < y.t);
  const youngOf = h => !h || !h.count ? 0 : h.juvUntil && C.S.t < h.juvUntil ? h.count : Math.min(h.count, batches(h).reduce((a, y) => a + y.n, 0)), adultsOf = h => (h ? h.count - youngOf(h) : 0);
  const foodOf = (h, n) => { const d = C.herdDef(h), a = Math.min(n, adultsOf(h)); return (a + (n - a) * 0.5) * d.size * C.D.hb.herds.slaughterFood * (d.yieldMul || 1) * (d.meatMul == null ? 1 : d.meatMul); };   // grown ones go first
  const tidyYoung = h => { if (!h.yg) return; const L = batches(h); if (L.length && h.count) h.yg = L; else delete h.yg; };
  const addYoung = (h, n, t) => { if (n > 0 && t > C.S.t) h.yg = batches(h).concat({ n, t }); };

  /* ---------- splitting and combining ---------- */
  function splitWhy(id, n) { const h = herd(id); n = Math.floor(+n || 0); if (!h || !h.count) return 'No such herd.'; if (h.count < 2) return 'There’s only one animal.'; if (n < 1) return 'Move at least one.'; if (n >= h.count) return 'Leave at least one behind.'; return ''; }
  function split(id, n, nm) { const why = splitWhy(id, n); if (why) return { error: why }; const h = herd(id); n = Math.floor(+n);
    const yn = youngOf(h), k = clone(h); k.id = C.S.uid++; k.count = n; if (h.yg && yn) { let go = Math.round(n * yn / h.count); delete k.yg; for (const y of h.yg) { const m = Math.min(go, y.n); if (m) { addYoung(k, m, y.t); y.n -= m; go -= m; } } tidyYoung(h); } delete k.cap; delete k.extra; delete k.offered; nm = String(nm || '').trim().slice(0, 40); if (nm) k.name = nm; else if (h.name) k.name = (h.name + ' II').slice(0, 40);
    h.count -= n; C.S.herds.push(k); C.log('🐾 ' + n + ' of the ' + name(h) + ' were split off' + (k.name ? ' as ' + k.name : '') + '.', 'info'); return { id: k.id }; }
  function combineWhy(from, to, n) { const a = herd(from), b = herd(to); if (!a || !b || a === b || !a.count || !b.count) return 'Pick two different herds.'; if ((a.job || '') !== (b.job || '')) return 'One of them is at work.'; if (a.src !== b.src || a.sp !== b.sp) return 'Only the same kind of animal can share a herd.';
    if (a.src === 'hybrid' && !!a.hybrid.fertile !== !!b.hybrid.fertile) return 'One is fertile and the other is sterile. Try fertility work on the sterile herd first.'; if (!C.crossing().sameForm(a, b)) return 'They’re built too differently to share a herd: ' + [C.crossing().text(a), C.crossing().text(b)].filter(Boolean).join(' and ') + '. A breeding pair can bring them closer.';
    const dom = C.D.hb.herds.domesticAt; if ((a.tame >= dom) !== (b.tame >= dom)) return 'Tame them both first.'; if (n != null && (Math.floor(+n) < 1 || Math.floor(+n) > a.count)) return 'Move between 1 and ' + a.count + '.'; return ''; }
  const mates = id => { const h = herd(id); return h ? C.S.herds.filter(q => q !== h && q.count && (q.job || '') === (h.job || '') && q.src === h.src && q.sp === h.sp && C.crossing().sameForm(q, h)) : []; };
  function blend(from, to, n) {   // what the target herd turns into: every change averaged by head count, so the bigger herd counts more
    const a = herd(from), b = herd(to); n = Math.min(a.count, Math.max(1, Math.floor(n == null ? a.count : +n))); const m = b.count, w = (x, y) => (x * n + y * m) / (n + m), Ta = T(a), Tb = T(b), Ba = born(a), Bb = born(b), tiers = {}, bn = {}, ex = {};
    for (const t of new Set([...Object.keys(Ta), ...Object.keys(Tb)])) { const bv0 = Math.round(w(Ba[t] || 0, Bb[t] || 0)), v = Math.min(Math.round(w(Ta[t] || 0, Tb[t] || 0)), Math.max(3, bv0)), bv = Math.min(v, bv0); if (v) { tiers[t] = v; if (bv) bn[t] = bv; if (v > bv) ex[t] = EP[v]; } }
    const tr = {}; for (const k of new Set([...Object.keys(a.traits || {}), ...Object.keys(b.traits || {})])) { const v = w((a.traits || {})[k] || 0, (b.traits || {})[k] || 0); if (v > 0.01) tr[k] = Math.round(v * 100) / 100; }
    const strain = C.strainOf(tiers, bn); return { n, count: n + m, tiers, born: bn, exposure: ex, traits: tr, strain, band: C.strainBand(strain) }; }
  const preview = (from, to, n) => { const why = combineWhy(from, to, n); if (why) return { why }; const X = blend(from, to, n), b = herd(to), d = C.herdDef(Object.assign({}, b, { count: X.count, exposure: X.exposure, traits: X.traits, genome: Object.assign({}, C.herdGenome(b), { born: X.born }) })); return Object.assign(X, { why: '', def: d }); };
  function combine(from, to, n, quiet) { const why = combineWhy(from, to, n); if (why) return why; const a = herd(from), b = herd(to), X = blend(from, to, n), ga = C.herdGenome(a), gb = C.herdGenome(b), m = b.count, k = X.n, lin = {};
    for (const [g, c] of [[ga, k], [gb, m]]) for (const s in g.lineage || {}) lin[s] = Math.round(((lin[s] || 0) + g.lineage[s] * c / (k + m)) * 10) / 10;
    b.genome = Object.assign({}, gb, { lineage: lin, born: X.born, genBirths: 0, gen: Math.max(gb.gen || 0, ga.gen || 0) }); b.exposure = X.exposure; b.traits = X.traits; b.health = Math.round((a.health * k + b.health * m) / (k + m)); b.tame = Math.min(1, Math.max(a.tame, b.tame));
    if (k >= m && a.quirks) b.quirks = [...new Set((b.quirks || []).concat(a.quirks))].slice(0, 3); { const yA = a.juvUntil && C.S.t < a.juvUntil, yB = b.juvUntil && C.S.t < b.juvUntil; if (yA && !yB) addYoung(b, k, a.juvUntil); else if (yB && !yA) { addYoung(b, b.count, b.juvUntil); delete b.juvUntil; } else if (!yA) for (const y of (a.yg || []).slice()) { const q = Math.min(y.n, Math.round(y.n * k / Math.max(1, a.count))); addYoung(b, q, y.t); y.n -= q; } if (!yA && !yB) delete b.juvUntil; tidyYoung(a); } delete b.offered;
    if (b.hybrid && a.hybrid && a.hybrid.size !== b.hybrid.size) b.hybrid.size = Math.round((a.hybrid.size * k + b.hybrid.size * m) / (k + m)); b.count += k; a.count -= k; const na = name(a), nb = name(b);
    if (!a.count) { lose(a); C.S.herds = C.S.herds.filter(x => x !== a); for (const j of C.S.labJobs || []) if (j.kind !== 'person') for (const q of ['a', 'b', 'h']) if (j[q] === a.id) j[q] = b.id; for (const l of C.S.loose || []) if (l.from === a.id) l.from = b.id; }
    if (!quiet) C.log('🐾 ' + k + ' of the ' + na + ' joined the ' + nb + ': ' + b.count + ' in one herd now.', 'info'); return ''; }

  /* ---------- breeds: a herd's design, made official ---------- */
  const keyOf = h => !h ? '' : h.breed && C.S.genes[h.breed] ? h.breed : h.src === 'hybrid' && C.S.genes['hybrid:' + h.sp] && !C.S.genes['hybrid:' + h.sp].line ? 'hybrid:' + h.sp : '';
  const std = key => { const g = C.S.genes[key]; return g && g.kind === 'breed' ? g.std : { tiers: {}, born: {} }; };
  const changed = h => { const k = keyOf(h); return !!k && !same(T(h), std(k).tiers); };
  const herdsOf = key => { const g = C.S.genes[key]; if (!g) return []; return (C.S.herds || []).filter(h => h.count && keyOf(h) === key); };
  function breedWhy(id) { const h = herd(id); if (!h || !h.count) return 'No such herd.'; if (h.src !== 'hybrid' && !Object.keys(T(h)).length) return 'Nothing sets these apart yet. Cross them or give them a mutation first.'; if (keyOf(h) && !changed(h)) return 'They’re already a breed: ' + C.S.genes[keyOf(h)].label + '.'; return ''; }
  const design = h => ({ tiers: clean(T(h)), born: clean(born(h)), exposure: clean(h.exposure), traits: clone(h.traits || {}) });
  function makeBreed(id, nm) { const why = breedWhy(id); if (why) return { error: why }; const h = herd(id), S = C.S; nm = String(nm || '').trim().slice(0, 40) || h.name || ''; if (!nm) return { error: 'Give the breed a name.' }; if (Object.values(S.genes).some(g => (g.kind === 'breed' || (g.kind === 'hybrid' && !g.line)) && g.label.toLowerCase() === nm.toLowerCase())) return { error: 'We already have a breed called ' + nm + '.' };
    const ln = h.src === 'hybrid' ? S.genes['hybrid:' + h.sp] : null; let key;
    if (ln && ln.line && !Object.keys(T(h)).length) { key = 'hybrid:' + h.sp; delete ln.line; ln.label = nm; ln.hybrid.label = nm; ln.day = Math.floor(S.t / DAY); for (const q of S.herds) if (q.src === 'hybrid' && q.sp === h.sp) q.hybrid.label = nm; }
    else { key = 'breed:' + S.uid++; S.genes[key] = { kind: 'breed', label: nm, src: h.src, sp: h.sp, hybrid: h.hybrid ? Object.assign(clone(h.hybrid), { label: nm }) : undefined, std: design(h), lineage: clone(C.herdGenome(h).lineage || {}), day: Math.floor(S.t / DAY) }; h.breed = key; for (const q of S.herds) if (q !== h && q.count && q.src === h.src && q.sp === h.sp && !q.breed && same(T(q), T(h)) && (!q.hybrid || !!q.hybrid.fertile === !!h.hybrid.fertile)) q.breed = key; }
    if (h.name === nm) delete h.name; noOffer(id); C.log('📜 ' + nm + ' is a breed of our own now. Three generations bred true and it goes on the register.', 'good'); C.story('The ' + nm + ' became a breed of our own aboard ' + S.shipName + '.', [], 'warm'); return { key }; }
  function updateWhy(id) { const h = herd(id), k = keyOf(h), g = C.S.genes[k]; if (!g) return 'Not one of our breeds.'; if (g.registered) return 'A registered breed can’t change. Make this herd a breed of its own instead.'; if (g.kind !== 'breed') return 'Make this herd a breed of its own instead.'; if (!changed(h)) return 'It already matches.'; return ''; }
  function update(id) { const why = updateWhy(id); if (why) return why; const h = herd(id), g = C.S.genes[keyOf(h)]; g.std = design(h); g.trueGen = 0; C.log('📜 The ' + g.label + ' breed was updated to match this herd. Its generations start counting again.', 'info'); return ''; }
  function offerDay(h) {   // once, when a herd's mutations start being born into it
    if (h.offered || breedWhy(h.id) || !sum(born(h))) return; h.offered = 1; C.S.breedOffers = (C.S.breedOffers || []).concat(h.id); const t = 'The ' + name(h) + ' are having babies born with their mutations. Make them a breed?'; C.log('📜 ' + t + ' (Crew → Animals)', 'alert'); C.news(t, { tab: 'crew', sub: 'animals' }); }
  function noOffer(id) { C.S.breedOffers = (C.S.breedOffers || []).filter(x => x !== +id); return ''; }
  const offers = () => (C.S.breedOffers || []).map(herd).filter(h => h && h.count && !breedWhy(h.id));

  /* ---------- the DNA vault: one entry a breed, one a living herd that isn't simply a breed, and the last samples of herds we lost ---------- */
  const worth = h => h.count && (h.src === 'hybrid' || Object.keys(T(h)).length) && (!keyOf(h) || changed(h));
  const snap = h => ({ label: name(h), src: h.src, sp: h.sp, hybrid: h.hybrid ? clone(h.hybrid) : undefined, breed: h.breed, exposure: clone(h.exposure || {}), traits: clone(h.traits || {}), quirks: h.quirks ? h.quirks.slice() : undefined, genome: clone(C.herdGenome(h)), at: Math.floor(C.S.t / DAY) });
  function lose(h) { const L = C.S.herdDna = C.S.herdDna || {}; if (h.src === 'hybrid' || Object.keys(T(h)).length) { const k = keyOf(h); if (k && !changed(h)) delete L[h.id]; else L[h.id] = Object.assign(snap(h), { gone: C.S.t, keep: (L[h.id] || {}).keep }); } }
  function dnaDay() { const S = C.S, L = S.herdDna = S.herdDna || {}, live = new Set(); for (const h of S.herds || []) { if (!h.count) continue; live.add(String(h.id)); if (worth(h)) L[h.id] = Object.assign(snap(h), (L[h.id] || {}).keep ? { keep: 1 } : {}); else delete L[h.id]; }
    for (const c of S.cold || []) live.add(String(c.h.id));   // v0.306: in the freezer isn't lost
    for (const id in L) if (!live.has(id) && !L[id].gone) L[id].gone = S.t; const lost = Object.keys(L).filter(id => L[id].gone && !L[id].keep).sort((a, b) => L[b].gone - L[a].gone || b - a); for (const id of lost.slice(RULE().lostKept)) delete L[id]; }
  function keep(id, on) { const x = (C.S.herdDna || {})[id]; if (!x) return 'That sample is gone.'; if (on) x.keep = 1; else delete x.keep; return ''; }
  function samples() { const S = C.S, out = []; for (const k in S.genes) if (S.genes[k].kind === 'breed') out.push({ key: k, kind: 'breed', label: S.genes[k].label }); else if (S.genes[k].kind === 'hybrid' && !S.genes[k].line) out.push({ key: k, kind: 'breed', label: S.genes[k].label });
    for (const h of S.herds || []) if (worth(h)) out.push({ key: 'herd:' + h.id, kind: 'herd', label: name(h) }); const L = S.herdDna || {}; for (const id of Object.keys(L).filter(id => L[id].gone).sort((a, b) => L[b].gone - L[a].gone || b - a)) out.push({ key: 'herd:' + id, kind: 'lost', label: L[id].label, keep: !!L[id].keep, gone: L[id].gone }); return out; }
  function sampleHerd(key) {   // a herd as this sample would grow it
    const k = key.slice(0, key.indexOf(':')), id = key.slice(key.indexOf(':') + 1), S = C.S, base = { id: -1, count: 1, tame: 1, health: 90 }, G = { lineage: {}, born: {}, looks: {}, gen: 0, genBirths: 0 };
    if (k === 'earth') return Object.assign(base, { src: 'earth', sp: id, genome: G }); if (k === 'sp') return Object.assign(base, { src: 'wild', sp: id, genome: G });
    if (k === 'hybrid') { const g = S.genes[key]; return g && g.hybrid ? Object.assign(base, { src: 'hybrid', sp: g.hybrid.family, hybrid: clone(g.hybrid), genome: G }) : null; }
    if (k === 'breed') { const g = S.genes[key]; return g ? Object.assign(base, { src: g.src, sp: g.sp, breed: key, hybrid: g.hybrid ? clone(g.hybrid) : undefined, exposure: clone(g.std.exposure || {}), traits: clone(g.std.traits || {}), genome: Object.assign(G, { lineage: clone(g.lineage || {}), born: clone(g.std.born || {}) }) }) : null; }
    if (k === 'herd') { const h = herd(id), x = h && h.count ? snap(h) : (S.herdDna || {})[id]; if (!x) return null; const o = Object.assign(base, clone(x), { name: x.label }); for (const q of ['label', 'at', 'gone', 'keep']) delete o[q]; return o; } return null; }
  const extra = key => { const h = sampleHerd(key); return h ? sum(T(h)) * RULE().cloneExoticPerTier : 0; };
  function grow(key, snapH, n) {   // the clones step out: into the herd they were copied from, or one that matches, or a herd of their own
    const S = C.S, k = key.slice(0, key.indexOf(':')), id = +key.slice(key.indexOf(':') + 1), h0 = snapH || sampleHerd(key); if (!h0) return null; const src = k === 'herd' ? herd(id) : null;
    let h = src && src.count && !src.job && C.crossing().exact(src, h0) && same(T(src), T(h0)) ? src : S.herds.find(q => q.count && !q.job && q.src === h0.src && q.sp === h0.sp && (q.breed || '') === (h0.breed || '') && (!h0.hybrid || !!q.hybrid.fertile === !!h0.hybrid.fertile) && C.crossing().exact(q, h0) && same(T(q), T(h0)) && !(k === 'herd' && q.name && q.name !== h0.name));
    if (!h) { h = clone(h0); h.id = S.uid++; h.count = 0; h.offered = 1; if (h.name === C.herdDef(Object.assign({}, h, { name: '' })).label) delete h.name; if (h.src === 'wild') h.tame = Math.max(0, ...S.herds.filter(q => q.count && q.src === 'wild' && q.sp === h.sp).map(q => q.tame)); if (h.genome && !Object.keys(h.genome.looks || {}).length) { const lin = h.genome.lineage, bn = h.genome.born; delete h.genome; const g = C.herdGenome(h); if (Object.keys(lin || {}).length) g.lineage = lin; g.born = bn || {}; } S.herds.push(h); }
    h.count += n; return h; }
  return { herd, name, youngOf, adultsOf, foodOf, tidyYoung, addYoung, rename, splitWhy, split, combineWhy, mates, preview, combine, keyOf, std, changed, herdsOf, breedWhy, makeBreed, updateWhy, update, offerDay, noOffer, offers, dnaDay, lose, keep, samples, sampleHerd, extra, grow, sum, same };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.HERDKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
