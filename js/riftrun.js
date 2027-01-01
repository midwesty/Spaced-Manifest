/* SPACED: Manifest — going into the Rift's pockets for real (v0.391): which of the four is next, what it takes to go in, where we've got to, and what each way out costs or pays.
   Words and numbers are in data/rift.json (go). The fights are js/hunt.js and js/pockets.js; js/boarding.js runs the one on foot. js/sim.js hands this what it needs. No page code here.
   C.S.rift.go: clear (pockets done), step ('' at the door, or 'keepers' once the hunt is won), tries, show (a scene still to play: 'out' | 'back'), told (the story page still to read) */
(function (root) {
'use strict';
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
function make(C) {
  const G = () => (C.D.rift || {}).go || null, L = () => (G() ? G().pockets : []), R = () => C.rift(), peek = () => (C.S.rift && C.S.rift.go) || { clear: 0, step: '', tries: 0 }, st = () => (C.S.rift.go = C.S.rift.go || { clear: 0, step: '', tries: 0 });
  const on = () => !!G() && R().on() && R().awake() && !!C.S.rift, next = () => L()[peek().clear] || null, level = () => C.level(), fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : m)), needMark = () => peek().clear + 1;
  const row = () => L().map((p, i) => ({ id: p.id, name: p.name, icon: p.icon, about: p.about, k: i < peek().clear ? 'quiet' : i === peek().clear ? 'awake' : 'asleep' }));
  /* ---------- going in ---------- */
  const fuel = () => C.D.rift.drive.lookFuel;
  function enterWhy() { if (!on()) return 'Not now.'; const p = next(); if (!p) return G().words.allQuiet; if (!p.built) return fill(G().words.soon, { name: p.name }); if (R().mark() < needMark()) return 'It takes a Rift Drive, Mark ' + ROMAN[peek().clear] + '.'; if (C.fighting()) return 'There’s a fight waiting for an answer first.'; if (!C.footOn()) return 'Fights on foot are switched off in Settings, and this needs one.'; const w = R().goWhy(fuel()); if (w) return w; return C.canField() ? '' : 'It takes at least three people who are fit to fight.'; }
  function enter() { const w = enterWhy(); if (w) return w; C.burn(fuel()); const s = st(); s.tries++; s.seed = C.hash('pocket:' + C.S.seed + ':' + s.clear + ':' + s.tries) >>> 0; return ''; }
  /* ---------- pocket 1, part 1: the hunt. Our own ship as it is now ---------- */
  function huntSetup() { const b = C.battle(), su = C.hunt().setup({ seed: st().seed || 1, level: level(), gale: b.gale, crew: b.crew, system: b.system }, C.D.pockets); su.counts = false; su.x.real = true; return su; }
  function hunted(res) {   // the ship battle is over: what it cost, and where that leaves us
    const s = st(), won = res.result === 'won', lines = [], out = C.finish(Object.assign({}, res, { faction: null, noPrize: true, disabled: [], mission: 'skirmish' })) || {}; if (out.wear) lines.push('Wear on the outer rooms: ' + out.wear + ' points, for repair crews to see to.'); const used = Object.entries(out.used || {}).filter(q => q[1] > 0); if (used.length) lines.push('Used: ' + used.map(([k, n]) => n + ' ' + k).join(', ') + '.');
    if (won) { s.step = 'keepers'; C.log('🌀 ' + G().words.hunted, 'good'); C.cam(G().words.camHunted); } else if (res.result === 'withdrew') { C.log('🌀 ' + G().words.left, 'info'); lines.push(G().words.leftNote); } else lines.push(...thrown(!!res.gone));
    return { won, lines }; }
  /* the Rift puts us back at Landfall. How hard depends on the difficulty setting */
  function thrown(gone) { const s = st(), T = G().thrown[level()] || G().thrown.cozy, out = []; if (!T.keep) s.step = ''; s.show = 'back'; const w = T.wear ? C.wear(T.wear) : 0, h = T.hurt ? C.hurt(T.hurt) : []; if (w) out.push('Being put back shook the ship: ' + w + ' rooms need repairs.'); if (h.length) out.push(h.join(' and ') + (h.length > 1 ? ' were' : ' was') + ' hurt.'); out.push(s.step ? G().words.keepNote : G().words.redo); C.log('🌀 ' + G().words[gone ? 'broke' : 'thrown'], 'bad'); C.cam(G().words.camBack); return out; }
  /* ---------- part 2: aboard the long wreck, on foot ---------- */
  function keepers() { const s = st(); if (s.step !== 'keepers') return 'Not now.'; const J = G().job, n = C.D.pockets.wreck.crew.slice(-1)[0].length; return C.foot(Object.assign({}, J, { kind: 'rift', pocket: 'wreck', safe: true, letGo: true, cancel: true, foes: n, seed: C.hash('keepers:' + C.S.seed + ':' + s.clear + ':' + s.tries) >>> 0 })) ? '' : 'Not now.'; }
  function fought(job, res, r) { const lines = r ? r.lines : [], s = st(); if (res === 'won') return lines.push(...clear()); if (res === 'withdrew') { lines.push(G().words.keepNote); C.log('🌀 ' + G().words.left, 'info'); return; } lines.push(...thrown(false)); }
  /* ---------- a pocket goes quiet for good ---------- */
  function clear() { const s = st(), p = next(); if (!p) return []; const out = [], W = p.reward || {}; s.clear++; s.step = ''; s.tries = 0; s.show = 'out'; s.told = p.id; for (const k in W.res || {}) { C.gain(k, W.res[k]); out.push('+' + W.res[k] + ' ' + k); } for (const k in W.mats || {}) { C.mat(k, W.mats[k]); out.push('+' + W.mats[k] + ' ' + C.matName(k, W.mats[k])); } C.log('🌀 ' + fill(G().words.quiet, { name: p.name }), 'good'); for (const t of p.story || []) C.cam(t); C.cleared(p); return ['We brought back: ' + out.map(x => x.replace(/^\+/, '')).join(', ') + '.']; }
  /* ---------- the Drive's next Mark: one pocket, and some Shearglass ---------- */
  const markCost = () => G().markCost;
  function markWhy() { if (!on()) return 'Not now.'; const m = R().mark(); if (!m) return 'We need a Rift Drive first.'; if (m >= 4 || m > peek().clear) return 'It takes one more pocket first.'; const c = markCost(); for (const k in c) if ((C.mats()[k] || 0) < c[k]) return 'It takes ' + c[k] + ' ' + C.matName(k, c[k]) + '. We have ' + (C.mats()[k] || 0) + '.'; return ''; }
  const canMark = () => on() && R().mark() > 0 && R().mark() < 4 && R().mark() <= peek().clear;
  function markUp() { const w = markWhy(); if (w) return w; const c = markCost(); for (const k in c) C.mat(k, -c[k]); C.S.rift.mark = R().mark() + 1; C.log('🌀 ' + fill(G().words.marked, { m: ROMAN[C.S.rift.mark - 1] }), 'good'); return ''; }
  const STAGES = [['p1', 'The Graveyard'], ['p1k', 'Aboard the long wreck'], ['p1done', 'The Graveyard is quiet'], ['m2', 'Mark II']];
  function jump(id) { R().jump('open'); C.S.rift.go = { clear: 0, step: '', tries: 0 }; const s = C.S.rift.go; C.toRift(); if (id === 'p1k') { s.step = 'keepers'; s.tries = 1; s.seed = 9; } if (id === 'p1done' || id === 'm2') { s.clear = 1; if (id === 'm2') C.S.rift.mark = 2; } }
  const shown = () => { const s = st(), k = s.show; delete s.show; return k; }, told = () => { const s = st(), id = s.told; delete s.told; return L().find(p => p.id === id) || null; };
  return { on, peek, next, row, level, fuel, enterWhy, enter, huntSetup, hunted, keepers, fought, markWhy, markUp, markCost, canMark, needMark, STAGES, jump, shown, told, ROMAN, K: G };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.RIFTRUN = make;
})(typeof window !== 'undefined' ? window : globalThis);
