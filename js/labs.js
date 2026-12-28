/* SPACED: Manifest — the animal labs (v0.306): doses and what they'd do, how many jobs the labs can run, when a herd's next
   generation comes, and the freezer. Part of the simulation; js/sim.js hands it what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const DAY = 1440, EP = [0, 25, 60, 100], TOP = 3, herd = id => (C.S.herds || []).find(q => q.id === +id), clone = o => JSON.parse(JSON.stringify(o)), F = () => C.D.hb.herds.freezer || { thaw: { medicine: 1 } };
  const tierOf = ep => ep >= 100 ? 3 : ep >= 60 ? 2 : ep >= 25 ? 1 : 0;

  /* ---------- doses: one press, one dose, the whole herd ---------- */
  const born = (h, t) => (C.herdGenome(h).born || {})[t] || 0, points = (h, t) => Math.max((h.exposure || {})[t] || 0, EP[Math.min(TOP, born(h, t))]);   // born with it counts as that much already taken
  const perDose = h => (C.D.hb.breeding.mutate.ep + C.output('mutation_trial') * 5) * (C.isYoung(h) ? C.stages().juvEpMul : 1);
  function dose(id, type) {   // where this herd stands with one exposure, and what the next dose does
    const h = herd(id); if (!h) return null; const at = points(h, type), per = perDose(h), lv = Math.max(tierOf(at), born(h, type)), to = tierOf(at + per), next = lv >= TOP ? null : EP[lv + 1];
    return { at: Math.round(at), per: Math.round(per), level: lv, after: Math.max(lv, to), max: lv >= TOP, next, left: next == null ? 0 : Math.max(1, Math.ceil((next - at) / per)), toTop: lv >= TOP ? 0 : Math.max(1, Math.ceil((EP[TOP] - at) / per)) }; }
  function give(h, type) { h.exposure = h.exposure || {}; const b = Math.max(tierOf(h.exposure[type] || 0), born(h, type)); h.exposure[type] = points(h, type) + perDose(h); return { before: b, after: Math.max(tierOf(h.exposure[type]), born(h, type)) }; }

  /* ---------- how many jobs at once ---------- */
  function jobSlots() { const L = C.stages(); if (!L) return 99; const add = C.okRooms('mutation_lab').reduce((a, r) => a + ((r.mk || 1) >= 3 ? L.slotsMk3 : L.slots), 0), old = C.S.rooms.some(r => (L.slotRooms || []).includes(r.type) && r.built && (r.mk || 1) >= 3) ? L.slotsMk3 : L.slots; return Math.max(add, old); }   // labs add up; nobody has fewer than before v0.306
  const cloneTanks = () => C.okRooms('cloning_lab').reduce((a, r) => a + Math.max(1, Math.min(3, r.mk || 1)), 0);
  function rooms() {   // each lab in a line: what it does, what's in use, how to get more
    const n = t => C.okRooms(t).length, S = C.S, growing = (S.cloneJobs || []).filter(j => !j.queued).length, waiting = (S.cloneJobs || []).length - growing;
    return [
      ...C.habitat().KINDS().map(k => { const K = C.habitat().kind(k); return { id: K.room, does: { land: 'Pens for your herds. They breed here.', water: 'Tanks for anything that swims. They breed here, and the fish and algae feed the ship.', air: 'Room to fly. They breed here.' }[k], n: n(K.room), use: C.habitat().used(k), of: C.habitat().space(k), unit: K.space, more: 'Build more, or upgrade one.' }; }),
      { id: 'xeno_lab', does: 'Holds and studies wild animals. Studying fills in the Codex.', n: n('xeno_lab'), use: C.heldTotal(), of: C.holdCap(), unit: 'places', more: 'Build more.' },
      { id: 'mutation_lab', does: 'Exposures, crosses, splices and fertility work on animals.', n: n('mutation_lab'), use: C.labBusy(), of: n('mutation_lab') ? jobSlots() : 0, unit: 'jobs', more: 'Each lab runs 2 jobs, or 3 at Mk III. Exposures don’t use one.' },
      { id: 'cloning_lab', does: 'Grows clones of animals and people from the DNA vault.', n: n('cloning_lab'), use: growing, of: cloneTanks(), unit: 'tanks', note: waiting ? waiting + ' waiting' : '', more: 'Each lab grows 1 at Mk I, 2 at Mk II, 3 at Mk III.' },
      { id: 'tank', room: 'cloning_lab', does: 'The gestation tank: a child of two people.', n: C.gestTanks(), use: C.tanksBusy(), of: C.gestTanks(), unit: 'tanks', more: 'Comes with each cloning lab at Mk II or higher.' },
      { id: 'cryo_bay', does: 'The freezer: animals that don’t eat or age.', n: n('cryo_bay'), use: used(), of: cap(), unit: 'places', more: 'Build more cryo bays.' } ]; }

  /* ---------- the next generation ---------- */
  function generation(id) { const h = herd(id); if (!h || !h.count) return null; const g = C.herdGenome(h), d = C.herdDef(h), need = Math.max(2, h.count), have = Math.min(need, g.genBirths || 0);
    const why = d.fertile === false ? 'They’re sterile, so there won’t be one.' : h.count < 2 ? 'One animal can’t breed alone.' : h.cap && h.extra !== 'eat' && h.count >= h.cap ? 'Stopped: the herd is at the limit you set. Raise it, or slaughter the extras.' : C.habitat().free(C.habitat().placeOf(h)) < d.size ? 'Stopped: the ' + C.habitat().kind(C.habitat().placeOf(h)).place.toLowerCase() + ' are full.' : h.health <= 50 ? 'Stopped: they’re not well enough to breed.' : '';
    const rate = why ? 0 : h.count * C.D.hb.herds.birthRate * d.fertility * (1 + C.output('breed_animals') * 0.3) * C.habitat().breedMul(h); return { gen: g.gen || 0, have, need, why, days: rate ? Math.max(1, Math.ceil((need - have) / rate)) : null }; }

  /* ---------- the freezer: herd animals, kept exactly as they are ---------- */
  const cold = () => C.S.cold = C.S.cold || [], coldCount = () => (C.S.cold || []).reduce((a, c) => a + c.n, 0), cap = () => C.frozenCap(), used = () => C.frozenTotal();
  function freezeWhy(id, n) { const h = herd(id); n = Math.floor(+n || 0); if (!h || !h.count) return 'No such herd.'; if (!C.okRooms('cryo_bay').length) return 'Needs a working cryo bay.'; if (n < 1 || n > h.count) return 'Freeze between 1 and ' + h.count + '.'; if ((C.S.labJobs || []).some(j => j.kind !== 'person' && j.kind !== 'pfert' && [j.a, j.b, j.h].includes(h.id)) && n >= h.count) return 'The lab is working with this herd. Leave at least one, or wait.'; if (used() + n > cap()) return 'The cryo bay has room for ' + Math.max(0, cap() - used()) + ' more.'; return ''; }
  function freeze(id, n) { const why = freezeWhy(id, n); if (why) return why; const h = herd(id); n = Math.floor(+n); const k = clone(h); for (const q of ['count', 'job', 'cond', 'rest', 'from']) delete k[q]; cold().push({ id: C.S.uid++, h: k, n, at: C.S.t, label: C.name(h) }); h.count -= n; C.log('❄ ' + n + ' of the ' + C.name(h) + ' went into the freezer, just as they are.', 'info'); return ''; }
  function coldHerd(c, n) { return Object.assign(clone(c.h), { count: n || c.n }); }
  const thawCost = n => { const o = {}; for (const k in F().thaw) o[k] = F().thaw[k] * n; return o; };
  function thawWhy(cid, n) { const c = cold().find(x => x.id === +cid); n = Math.floor(+n || 0); if (!c) return 'Not in the freezer.'; if (n < 1 || n > c.n) return 'Thaw between 1 and ' + c.n + '.'; { const w = C.habitat().roomWhy(Object.assign(coldHerd(c, n), { count: 0 }), C.herdDef(coldHerd(c, n)).size * n); if (w) return w; } return C.afford(thawCost(n)); }
  function thaw(cid, n) { const why = thawWhy(cid, n); if (why) return why; const S = C.S, c = cold().find(x => x.id === +cid); n = Math.floor(+n); C.pay(thawCost(n)); const h0 = coldHerd(c, n), same = q => !q.job && q.src === h0.src && q.sp === h0.sp && (q.breed || '') === (h0.breed || '') && (q.name || '') === (h0.name || '') && (!h0.hybrid || !!q.hybrid.fertile === !!h0.hybrid.fertile) && C.crossing().exact(q, h0) && C.sameChanges(q, h0) && JSON.stringify(C.herdGenome(q).born || {}) === JSON.stringify(C.herdGenome(h0).born || {});
    const home = S.herds.find(q => q.id === h0.id && same(q)) || S.herds.find(q => q.count && same(q)); if (h0.juvUntil) h0.juvUntil += S.t - c.at;
    if (home) { if (!home.count) { home.health = h0.health; home.tame = h0.tame; } home.count += n; C.habitat().settle(home, true); } else { h0.at = C.habitat().fit(Object.assign({}, h0, { count: 0 }), C.herdDef(h0).size * n) || h0.at;  const old = S.herds.find(q => q.id === h0.id); if (old && !old.count) S.herds.splice(S.herds.indexOf(old), 1); else if (old) h0.id = S.uid++; S.herds.push(h0); }
    c.n -= n; if (!c.n) S.cold = S.cold.filter(x => x !== c); C.log('❄ ' + n + ' ' + c.label + ' thawed and back with the herds.', 'good'); return ''; }
  return { dose, give, perDose, points, jobSlots, cloneTanks, rooms, generation, cold, coldCount, coldHerd, freezeWhy, freeze, thawWhy, thaw, thawCost, TOP };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.LABKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
