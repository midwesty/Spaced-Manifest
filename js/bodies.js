/* SPACED: Manifest — bodies made of more than one people (v0.302): which people each part comes from, how a child of two
   bodies turns out, the odds in the gestation tank, and peoples of our own. Part of the simulation; js/sim.js hands it what it needs. */
(function (root) {
'use strict';
const PARTS = ['head', 'torso', 'arms', 'legs', 'skin', 'inner'], LOOKS = ['skin', 'hair', 'build'];
function make(C) {
  const R = () => (C.D.life && C.D.life.splice && C.D.life.splice.mix) || {}, sp = p => p && p.species && C.D.ppl[p.species] ? p.species : 'human', clone = o => JSON.parse(JSON.stringify(o));
  const bodyOf = p => p.blend ? p.blend.parts : Object.fromEntries(PARTS.map(k => [k, sp(p)])), lineageOf = p => p.lineage || { [sp(p)]: 100 }, uniq = b => [...new Set(PARTS.map(k => b[k]))], sameBody = (a, b) => PARTS.every(k => a[k] === b[k]);
  const kin = s => s === 'human' ? 'human' : (C.D.ppl[s] || {}).family || s;   // the Poignant are human, three centuries removed
  const peoplesIn = (a, b) => [...new Set([...uniq(bodyOf(a)), ...uniq(bodyOf(b))])], kinds = L => new Set(L.map(kin)).size;
  const name = s => s === 'human' ? 'Human' : String((C.D.ppl[s] || {}).name || s).replace(/^the /, '').replace(/^./, c => c.toUpperCase());
  /* v0.314: a body of its own shape. Only when neither parent stands on a human frame, and nobody asked for Upright */
  const upright = p => sp(p) === 'human' || (p.blend ? !p.blend.own : (C.D.ppl[sp(p)] || {}).family === 'human'), ownShape = (a, b) => !!a && !!b && !upright(a) && !upright(b);
  function creature(p) {   // how someone who isn't human-shaped looks: body from the torso, limbs from the legs, what's on the head from the head
    const P0 = p && C.D.ppl[p.species]; if (!P0) return null; if (!(p.blend && p.blend.own)) return { look: P0.look, hues: P0.hues.slice() }; const B = p.blend.parts, L = k => (C.D.ppl[B[k]] || P0).look, HEADX = R().headExtras || ['frills', 'horns'], ex = [...new Set((L('head').extras || []).filter(x => HEADX.includes(x)).concat((L('torso').extras || []).filter(x => !HEADX.includes(x))))];
    return { look: { body: L('torso').body, limbs: L('legs').limbs, n: L('legs').n, extras: ex, eyes: L('head').eyes }, hues: (C.D.ppl[B.skin] || P0).hues.slice() }; }
  const mixed = (a, b) => peoplesIn(a, b).length > 1;
  const labMk = () => Math.max(0, ...C.okRooms(C.D.life.splice.room).map(r => r.mk || 1)), skill = () => C.output('mutation_trial');
  function odds(a, b, up) { const P = C.D.life.splice, n = peoplesIn(a, b); let o = P.odds - (n.length - 1) * (R().perPeople || 0) - (up && ownShape(a, b) ? (R().upright || {}).odds || 0 : 0); if (kinds(n) > 1) o -= R().perKind || 0; o += Math.max(0, labMk() - P.mk) * (R().labOdds || 0); return Math.round(Math.max(R().minOdds || 0.2, Math.min(0.95, o)) * 100) / 100; }
  const partOdds = () => Math.round(Math.min(R().partMax || 0.95, (R().part || 0.75) + Math.max(0, labMk() - C.D.life.splice.mk) * (R().labPart || 0) + Math.min(R().skillPart || 0, skill() * 0.005)) * 100) / 100;
  function roll(a, b, plan, rnd) {   // what each part turns out to be; plan: { head: 'a' | 'b' | '' } leaves the blanks to chance
    const A = bodyOf(a), B = bodyOf(b), po = partOdds(), parts = {}, from = {}, look = {}; plan = plan || {};
    const side = k => { const r = rnd(); return plan[k] === 'a' ? (r < po ? 'a' : 'b') : plan[k] === 'b' ? (r < po ? 'b' : 'a') : r < 0.5 ? 'a' : 'b'; };
    for (const k of PARTS) { from[k] = side(k); parts[k] = from[k] === 'a' ? A[k] : B[k]; } for (const k of LOOKS) look[k] = k === 'skin' ? from.skin : side(k); return { parts, look }; }
  function naturalFertile(a, b, parts) {   // is a child with this body able to have children of its own?
    const n = [...new Set([...uniq(parts)])]; if (kinds(n) <= 1) return true; let o = R().fertile || 0.2; const fa = a.blend && a.blend.fertile, fb = b && b.blend && b.blend.fertile; if (fa && fb && sameBody(a.blend.parts, b.blend.parts)) o = R().fertileTrue || 0.9; else o += ((fa ? 1 : 0) + (fb ? 1 : 0)) * (R().fertileParent || 0.25); return C.rand() < Math.min(0.95, o); }
  function apply(k, parents, made) {   // give a newborn its body. made: what the tank rolled, or null for a natural birth
    const [a, b] = parents; if (!parents.some(p => sp(p) !== 'human' || p.blend || p.lineage)) { if (made && made.look) looks(k, parents, made.look); return k; }
    const X = made || (b ? roll(a, b, null, C.rand) : { parts: clone(bodyOf(a)), look: { skin: 'a', hair: 'a', build: 'a' } }), parts = X.parts, U = uniq(parts), lin = {};
    for (const p of parents) for (const [s, v] of Object.entries(lineageOf(p))) lin[s] = Math.round(((lin[s] || 0) + v / parents.length) * 10) / 10; if (Object.keys(lin).length > 1) k.lineage = lin;
    if (parts.inner !== 'human') k.species = parts.inner; else delete k.species;
    looks(k, parents, X.look);
    const own = b ? ownShape(a, b) && !X.up : !upright(a); if (own) { k.look = null; k.gender = 'none'; k.attraction = 'both'; if (U.length > 1) { k.blend = { parts, own: true, fertile: false, gen: 0 }; const L = parents.map(p => p.blend); if (L.length > 1 && L.every(m => m && m.own && sameBody(m.parts, parts))) k.blend.gen = Math.min(...L.map(m => m.gen || 0)) + 1; } }
    else if (U.length > 1 || X.up) { k.blend = { parts, fertile: naturalFertile(a, b || a, parts), gen: 0 }; const L = parents.map(p => p.blend); if (L.length > 1 && L.every(m => m && !m.own && sameBody(m.parts, parts))) k.blend.gen = Math.min(...L.map(m => m.gen || 0)) + 1; dress(k); }
    else if (U[0] !== 'human' && C.D.ppl[U[0]].family !== 'human') { k.look = null; k.gender = 'none'; k.attraction = 'both'; }
    const N = [parts.head, parts.inner].map(s => s !== 'human' && C.D.ppl[s]).find(Boolean); if (N && N.crew && N.crew.first && !k.namesake) k.name.first = N.crew.first[Math.floor(C.rand() * N.crew.first.length)];
    return k; }
  function looks(k, parents, L) { if (!k.look || !L) return; const of = w => (parents[L[w] === 'b' && parents[1] ? 1 : 0] || {}).look || null, s = of('skin'), h = of('hair'), b = of('build'); if (s && s.skin) k.look.skin = s.skin; if (h && h.hair) k.look.hair = h.hair; if (b) { if (b.build) k.look.build = b.build; if (b.height) k.look.height = b.height; } }
  function dress(k) {   // what the pictures and the 3D figures need, kept with the rest of someone's look
    if (!k.look || !k.blend) return; const P = k.blend.parts, hue = {}; for (const s of uniq(P)) if (s !== 'human') hue[s] = C.D.ppl[s].hues.slice(0, 2); k.look.mix = { head: P.head, torso: P.torso, arms: P.arms, legs: P.legs, skin: P.skin, hue };
    if (P.skin !== 'human' && P.skin !== 'poignant') k.look.skin = hue[P.skin][0]; else if (P.skin === 'poignant') k.look.skin = (R().poignantSkin || '#9a9a92'); if (!['human', 'poignant'].includes(P.head)) { k.look.hairStyle = 'bald'; k.look.face = 'none'; k.look.acc = 'none'; } }
  const shares = p => Object.entries(lineageOf(p)).sort((a, b) => b[1] - a[1]).map(([s, v]) => name(s) + ' ' + Math.round(v) + '%').join(', ');
  /* a people of our own: a body that has bred true for a few generations can be put on the record */
  const folkOf = p => p && p.blend ? (C.S.folks || []).find(f => !f.own === !p.blend.own && sameBody(f.parts, p.blend.parts)) || null : null, trueGens = () => R().trueGens || 3;
  function folkWhy(id) { const p = C.S.people[id]; if (!p || !p.blend) return 'Only a body of more than one people.'; if (folkOf(p)) return 'They’re already on the record as ' + folkOf(p).name + '.'; if (!p.blend.fertile && !p.blend.own) return 'This line can’t have children yet.'; if ((p.blend.gen || 0) < trueGens()) return 'Needs ' + trueGens() + ' generations with the same body (this is generation ' + (p.blend.gen || 0) + ').'; return ''; }
  function register(id, nm) { const why = folkWhy(id); if (why) return why; nm = String(nm || '').trim().replace(/^the /i, '').slice(0, 30); if (!nm) return 'Give them a name.'; if ((C.S.folks || []).some(f => f.name.toLowerCase() === nm.toLowerCase())) return 'We already have a people called that.'; const p = C.S.people[id];
    (C.S.folks = C.S.folks || []).push({ id: C.S.uid++, name: nm, parts: clone(p.blend.parts), own: p.blend.own || undefined, lineage: clone(lineageOf(p)), day: Math.floor(C.S.t / 1440) + 1, first: id }); C.log('📜 A new people: the ' + nm + ', first of ' + C.S.shipName + '.', 'good'); C.story('The ' + nm + ' are a people of their own now. They began in a tank aboard ' + C.S.shipName + ', and they are nobody’s experiment any more.', [id], 'warm'); return ''; }
  return { upright, ownShape, creature, PARTS, LOOKS, bodyOf, lineageOf, uniq, name, mixed, peoplesIn, odds, partOdds, roll, apply, dress, shares, folkOf, folkWhy, register, trueGens, sameBody };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.BODYKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
