/* SPACED: Manifest — the Choir (v0.378, prototype): six pillars, a hidden set of notes, clues, strain and things that wake up. The rules only: the screen is js/choirview.js, the words and
   numbers data/choir.json. Same number in, same puzzle out. Everyone gets one voice move and one small move a turn; nothing is ever timed. */
(function (root) {
'use strict';
const rng = B => { B.s = (B.s + 0x6D2B79F5) | 0; let t = Math.imul(B.s ^ B.s >>> 15, 1 | B.s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, ri = (B, a, b) => a + Math.floor(rng(B) * (b - a + 1));
const fits = (c, v) => { const a = v[c.a], b = c.b == null ? 0 : v[c.b]; return c.k === 'is' ? a === c.n : c.k === 'isnt' ? a !== c.n : c.k === 'higher' ? a > b : c.k === 'match' ? a === b : c.k === 'apart' ? Math.abs(a - b) === c.n : c.k === 'sum' ? a + b === c.n : c.k === 'low' ? a <= 2 : a >= 4; };
let ALL = null; const all = () => { if (!ALL) { ALL = []; for (let i = 0; i < 15625; i++) { const v = []; let q = i; for (let k = 0; k < 6; k++) { v.push(q % 5 + 1); q = Math.floor(q / 5); } ALL.push(v); } } return ALL; };
const lvl = B => B.D.levels.find(l => l.id === B.level) || B.D.levels[1], right = B => B.v.reduce((a, n, i) => a + (n === B.goal[i] ? 1 : 0), 0), awake = B => B.foes.filter(f => f.up && !f.off);
function puzzle(B) {   // enough clues that there's exactly one answer, the plain ones held back for later
  const g = B.goal, C = [], F = []; for (let a = 0; a < 6; a++) { C.push({ k: 'is', a, n: g[a] }); if (g[a] <= 2) F.push({ k: 'low', a }); if (g[a] >= 4) F.push({ k: 'high', a }); F.push({ k: 'isnt', a, n: (g[a] + ri(B, 0, 3)) % 5 + 1 }); for (let b = 0; b < 6; b++) if (a !== b) { if (g[a] > g[b]) F.push({ k: 'higher', a, b }); if (a < b) { if (g[a] === g[b]) F.push({ k: 'match', a, b }); else F.push({ k: 'apart', a, b, n: Math.abs(g[a] - g[b]) }); F.push({ k: 'sum', a, b, n: g[a] + g[b] }); } } }
  const good = F.filter(c => fits(c, g)), out = []; let L = all(); while (L.length > 1 && out.length < B.D.rules.maxClues - 2 && good.length) { let best = null, bn = 1e9; for (let k = 0; k < 7; k++) { const i = ri(B, 0, good.length - 1), c = good[i], n = L.filter(v => fits(c, v)).length; if (n < L.length && n < bn) { best = i; bn = n; } } if (best == null) { good.splice(ri(B, 0, good.length - 1), 1); continue; } const c = good.splice(best, 1)[0]; if (out.filter(q => q.a === c.a && q.b === c.b).length) continue; out.push(c); L = L.filter(v => fits(c, v)); }
  while (L.length > 1) { const O = [0, 1, 2, 3, 4, 5].map(a => [a, new Set(L.map(v => v[a])).size]).sort((x, y) => y[1] - x[1]), c = C[O[0][0]]; out.push(c); L = L.filter(v => fits(c, v)); } return out; }
function create(o, D) {
  const B = { D, seed: o.seed >>> 0, s: (o.seed ^ 0x43686f72) | 0, level: o.level || 'standard', calm: !!o.calm, team: o.team.map(u => Object.assign({ ear: 0 }, u)), round: 1, turn: 0, strain: 0, bled: 0, voice: 1, small: 1, foes: [], held: {}, known: [], done: null, moves: 0, log: [] }, L = lvl(B); B.goal = [...Array(6)].map(() => ri(B, 1, 5));
  for (let t = 0; t < 400; t++) { B.v = [...Array(6)].map(() => ri(B, 1, 5)); const d = B.v.reduce((a, n, i) => a + Math.abs(n - B.goal[i]), 0); if (d >= L.dist[0] && d <= L.dist[1] && right(B) <= 1) break; }
  B.deck = puzzle(B); for (let i = 0; i < L.clues && B.deck.length; i++) B.known.push(B.deck.shift()); B.foes = L.wake.map((r, i) => ({ id: 'c' + i, wake: r, up: false, off: 0, at: null, dir: 1 })); rouse(B, []); return B; }
const who = B => B.team[B.turn], rise = B => (B.calm ? 0 : lvl(B).rise + Math.floor((B.round - 1) / Math.max(lvl(B).step, B.team.length < 3 ? 2 : 1)) + Math.max(0, B.team.length - 3));
function settle(B, f) { const free = [0, 1, 2, 3, 4, 5].filter(i => !B.foes.some(q => q !== f && q.up && !q.off && q.at === i)); f.at = free[ri(B, 0, free.length - 1)]; f.dir = B.v[f.at] >= 5 ? -1 : B.v[f.at] <= 1 ? 1 : rng(B) < 0.5 ? 1 : -1; }
function rouse(B, ev) { for (const f of B.foes) if (!f.up && f.wake <= B.round) { f.up = true; settle(B, f); ev.push({ k: 'wake', f: f.id, a: f.at }); } }
/* what one move would do, or why it can't: the same for buttons, friends and tests */
function why(B, m) {
  if (B.done) return 'It’s over.'; const R = B.D.rules, v = B.v[m.a]; if (['up', 'down', 'hold'].includes(m.k)) { if (!B.voice) return 'That’s this turn’s voice move used.'; if (v == null) return 'Pick a pillar.'; if (m.k === 'up' && v >= R.notes) return 'It’s as high as it goes.'; if (m.k === 'down' && v <= 1) return 'It’s as low as it goes.'; if (m.k === 'hold' && B.held[m.a]) return 'Someone is holding it already.'; return ''; }
  if (m.k === 'end') return ''; if (!B.small) return 'That’s this turn’s small move used.'; if (m.k === 'bleed') return B.calm ? 'Strain is off.' : B.strain < 1 ? 'There’s no strain to bleed.' : ''; if (m.k === 'listen') return B.deck.length ? '' : 'We’ve heard everything it has to say.'; if (m.k === 'shoo') return awake(B).some(f => f.id === m.f) ? '' : 'Nothing is awake.'; return 'Unknown move.'; }
const bleedNow = B => Math.min(B.strain, B.bled ? B.D.rules.bleedAgain : B.D.rules.bleed);
function act(B, m) {
  const w = why(B, m); if (w) return { why: w, ev: [] }; const ev = [], u = who(B), R = B.D.rules; B.moves++;
  if (m.k === 'up' || m.k === 'down') { const from = B.v[m.a]; B.v[m.a] += m.k === 'up' ? 1 : -1; B.voice = 0; ev.push({ k: 'note', a: m.a, from, to: B.v[m.a], by: u.name }); }
  if (m.k === 'hold') { B.held[m.a] = u.id; B.voice = 0; ev.push({ k: 'hold', a: m.a, by: u.name }); }
  if (m.k === 'bleed') { const n = bleedNow(B); B.strain -= n; B.bled++; B.small = 0; ev.push({ k: 'bleed', n, by: u.name }); }
  if (m.k === 'listen') { const n = u.ear >= R.keenEar ? 2 : 1; for (let i = 0; i < n && B.deck.length; i++) { const c = B.deck.shift(); c.by = u.name; B.known.push(c); ev.push({ k: 'clue', c, by: u.name }); } B.small = 0; }
  if (m.k === 'shoo') { const f = B.foes.find(q => q.id === m.f); ev.push({ k: 'shoo', f: f.id, a: f.at, by: u.name }); f.off = R.shooRounds; f.at = null; B.small = 0; }
  if (right(B) === 6) { B.done = 'won'; ev.push({ k: 'won' }); return { why: '', ev }; }
  if (m.k === 'end' || (!B.voice && !B.small)) next(B, ev); return { why: '', ev }; }
function next(B, ev) { B.voice = 1; B.small = 1; B.turn++; if (B.turn < B.team.length) return ev.push({ k: 'turn', by: who(B).name }); B.turn = 0;
  for (const f of awake(B)) { const from = B.v[f.at], to = Math.max(1, Math.min(5, from + f.dir)); if (B.held[f.at]) ev.push({ k: 'pushheld', f: f.id, a: f.at }); else if (to !== from) { B.v[f.at] = to; ev.push({ k: 'push', f: f.id, a: f.at, from, to }); } }
  if (right(B) === 6) { B.done = 'won'; return ev.push({ k: 'won' }); } const s = rise(B); B.strain = Math.min(B.D.rules.max, B.strain + s); if (B.strain >= B.D.rules.max && !B.calm) { ev.push({ k: 'round', n: B.round, s }); B.done = 'lost'; return ev.push({ k: 'lost' }); }
  B.held = {}; B.bled = 0; B.round++; ev.push({ k: 'round', n: B.round, s }); for (const f of B.foes) { if (f.off) { f.off--; if (!f.off) { settle(B, f); ev.push({ k: 'back', f: f.id, a: f.at }); } } else if (f.up) settle(B, f); } rouse(B, ev); ev.push({ k: 'turn', by: who(B).name }); }
/* what the clues we have still leave open: for each pillar, the notes it could be */
function open(B) { const key = B.known.length; if (B._o && B._o.key === key) return B._o.v; let L = all(); for (const c of B.known) L = L.filter(v => fits(c, v)); const v = [0, 1, 2, 3, 4, 5].map(a => [1, 2, 3, 4, 5].filter(n => L.some(q => q[a] === n))); Object.defineProperty(B, '_o', { value: { key, v, n: L.length }, enumerable: false, configurable: true, writable: true }); return v; }
/* a sensible player, for tests and for tuning the numbers: works from the clues and from how many were right each time */
function bot(B, M) { M.seen = M.seen || []; M.seen.push([B.v.slice(), right(B)]); let L = all(); for (const c of B.known) L = L.filter(v => fits(c, v)); if (!M.plain) L = L.filter(v => M.seen.every(([q, n]) => q.reduce((a, x, i) => a + (x === v[i] ? 1 : 0), 0) === n)); const dist = v => v.reduce((a, n, i) => a + Math.abs(n - B.v[i]), 0);
  if (B.voice) { const t = L.filter(v => dist(v) > 0).sort((a, b) => dist(a) - dist(b))[0] || L[0], F = awake(B), off = t.map((n, i) => n - B.v[i]); if (off.every(d => !d)) return { k: 'hold', a: [0, 1, 2, 3, 4, 5].find(i => !B.held[i]) }; let a = off.findIndex((d, i) => d && !F.some(f => f.at === i && Math.sign(f.dir) === Math.sign(d))); if (a < 0) a = off.findIndex(d => d); return { k: off[a] > 0 ? 'up' : 'down', a }; }
  const F = awake(B), s = B.strain + rise(B); if (!B.calm && s >= 8 && B.strain > 0) return { k: 'bleed' }; if (B.deck.length && L.length > 3) return { k: 'listen' }; if (F.length) return { k: 'shoo', f: F[0].id }; if (!B.calm && B.strain > 0) return { k: 'bleed' }; return { k: 'end' }; }
const API = { create, why, act, right, rise, awake, who, open, bleedNow, bot, fits, level: lvl };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.CHOIR = API;
})(typeof window !== 'undefined' ? window : globalThis);
