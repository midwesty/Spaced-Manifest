/* SPACED: Manifest — Take Command (v0.348): when a fight the ship is in comes due, the clock can wait while the captain fights it by hand. If nobody
   is there to answer (the game is closed, or you're at another helm), the crew handle it the usual way. js/sim.js hands this what it needs. */
(function (root) {
'use strict';
function make(C) {
  const X = () => (C.D.battle || {}).command || null, on = () => !!X() && C.battles() && C.S.cfg.switches.command !== false; let liveFn = null;
  const live = () => on() && !C.S.offlineRun && !C.S.over && !C.S.station && !!liveFn && !!liveFn(), pref = () => C.S.cmdPref || 'ask', W = () => C.S.cmdWait || null;
  const PREFS = [['ask', 'Always ask'], ['big', 'Big fights only'], ['never', 'Never']];
  const big = str => str >= C.ours() * X().bigShare;
  /* should the clock wait for this one? o: { chose: true | false | undefined, str } */
  const want = o => live() && (o.chose === true || (o.chose !== false && pref() !== 'never' && (pref() === 'ask' || big(o.str))));
  function hold(src, id, key, planned) { C.S.cmdWait = { src, id, key, planned: !!planned, at: C.S.t }; }
  function setup() {   // what openBattlePrep needs
    const w = W(); if (!w) return null; const o = C.intel().find(w.key); if (!o) return null; return { cmd: w.key, intel: w.key, faction: o.fac, mission: 'skirmish', tier: 1 }; }
  /* the crew handle it: the same rules as always */
  function auto() { const w = W(); if (!w) return ''; C.S.cmdWait = null; if (C.S.battleNow) delete C.S.battleNow; C.settle(w, 'auto'); return ''; }
  /* a fight ended: settle whatever was waiting on it. Returns the words for the summary. */
  function onBattle(res) { const w = W(), su = res && res.replay && res.replay.setup; if (!w || !su || su.cmd !== w.key) return null; C.S.cmdWait = null; return C.settle(w, res.result, res) || null; }
  function gate() {   // called by the clock: true = wait
    if (!W()) return false; if (!C.intel().find(W().key)) { C.S.cmdWait = null; return false; } if (live()) return true; auto(); return false; }
  return { on, live, setLive: f => { liveFn = f; }, pref, setPref: v => { C.S.cmdPref = v; }, PREFS, want, big, hold, waiting: W, setup, auto, onBattle, gate, mul: () => (X() || {}).reward || 1.25 };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.CMDKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
