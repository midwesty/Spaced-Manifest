/* SPACED: Manifest — Flash Doses (v0.373): a mutation that lasts one fight. Made in the Mutation Lab out of exotics, in a lab slot like any other job there,
   and handed out in the Ready Room. Whoever takes one is worn out for a couple of days, and nothing about it is permanent. js/sim.js hands this what it needs. */
(function (root) {
'use strict';
function make(C) {
  const DAY = 1440, X = () => (C.D.boarding || {}).flash || null, POW = () => (C.D.away || {}).powers || {}, on = () => !!X() && C.S.cfg.switches.boarding !== false, st = () => { const d = C.S.flash = C.S.flash || {}; d.have = d.have || {}; d.want = d.want || {}; return d; };
  const have = k => (C.S.flash && C.S.flash.have && C.S.flash.have[k]) || 0, making = k => (C.S.labJobs || []).filter(j => j.kind === 'flash' && (!k || j.key === k)).length, known = k => !!C.known(k), types = () => Object.keys(POW());
  const slots = () => ({ used: C.busy(), of: C.slots() }), staffed = () => C.staff() > 0, days = () => X().days * (staffed() ? 1 : X().aloneMul);
  function why(k) { if (!on()) return 'Not available.'; if (!POW()[k]) return 'No such mutation.'; if (!known(k)) return 'We haven’t seen this one yet.'; if (!C.lab()) return 'Needs a working mutation lab.'; if (have(k) + making(k) >= X().max) return 'That’s as many as will keep.'; const s = slots(); if (s.used >= s.of) return 'Every lab slot is busy (' + s.used + ' of ' + s.of + ').'; return C.afford(X().cost); }
  function start(k) { const w = why(k); if (w) return w; C.pay(X().cost); C.S.labJobs = C.S.labJobs || []; C.S.labJobs.push({ id: C.S.uid++, kind: 'flash', key: k, label: 'Flash Dose: ' + POW()[k].name, stage: 'flash', since: C.S.t, until: C.S.t + Math.round(days() * DAY), size: 1 }); return ''; }
  function done(j) { const d = st(); d.have[j.key] = Math.min(X().max, have(j.key) + 1); C.log('💉 A ' + POW()[j.key].name + ' Flash Dose is ready. That’s ' + d.have[j.key] + ' on hand.', 'good'); }
  function restock() { if (!on() || !C.S.flash) return; for (const k of types()) { const w = st().want[k] || 0; if (have(k) + making(k) < w && !why(k)) start(k); } }   // one of each a day, so the lab still has room for everything else
  function setWant(k, n) { st().want[k] = Math.max(0, Math.min(X().max, Math.floor(+n || 0))); return ''; }
  function take(L) { for (const k of L || []) if (have(k) > 0) st().have[k]--; } function back(k) { if (k && POW()[k]) st().have[k] = Math.min(X().max, have(k) + 1); }
  function wear(p) { p.wornUntil = C.S.t + X().wornDays * DAY; p.health = Math.max(20, Math.round((p.health == null ? 100 : p.health) - X().wornHealth)); if (p.needs && p.needs.energy != null) p.needs.energy = Math.min(p.needs.energy, 25); C.moodlet(p, 'Worn out from a Flash Dose', -5, X().wornDays); C.plog(p, 'Took a Flash Dose in a fight.'); }
  const worn = p => !!(p && p.wornUntil && p.wornUntil > C.S.t);
  return { on, types, have, making, known, why, start, done, restock, setWant, want: k => (C.S.flash && C.S.flash.want && C.S.flash.want[k]) || 0, take, back, wear, worn, days, slots, staffed, list: () => types().filter(k => have(k) > 0).map(k => ({ k, n: have(k) })) };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.FLASHKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
