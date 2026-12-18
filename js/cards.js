/* SPACED: Manifest — card games (v0.214): Blackjack and Texas Hold'em at the Game Room card table.
   The rules live here (plain logic, no screen), so tests can play whole hands and fleet tables can replay them later:
   every deal comes from a seed. The crew who sit in play by their own personality (risk, patience, honesty, temper, impulse)
   and their own credits, and they have tells. The house is whoever runs the place. */
(function (root) {
'use strict';
const SUITS = ['s', 'h', 'd', 'c'], SUITN = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }, SUITC = { s: '♠', h: '♥', d: '♦', c: '♣' };
const RANKN = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' }, RANKC = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function deck(seed, n) { const d = []; for (let k = 0; k < (n || 1); k++) for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push({ r, s }); const R = rng(seed); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; }
const short = c => (RANKC[c.r] || String(c.r)) + SUITC[c.s];
const long = c => RANKN[c.r] + ' of ' + SUITN[c.s];
const red = c => c.s === 'h' || c.s === 'd';
// v0.235: the four-colour deck (on by default): spades black, clubs green, hearts red, diamonds blue; colour is never the only clue (each card also shows its suit's letter)
const C4 = { s: '#111111', c: '#17803a', h: '#c0202a', d: '#1d5fd0' }, C2 = { s: '#111111', c: '#111111', h: '#c0202a', d: '#c0202a' };
const colour = c => ((typeof window !== 'undefined' && window.CARD2) ? C2 : C4)[c.s];
const suitFace = c => `<b>${(RANKC[c.r] || String(c.r))}</b><i aria-hidden="true">${SUITC[c.s]}<small>${c.s.toUpperCase()}</small></i>`;
/* ---------- Blackjack ---------- */
function bjValue(cards) { let v = 0, aces = 0; for (const c of cards) { if (c.r === 14) { aces++; v += 11; } else v += Math.min(10, c.r); } while (v > 21 && aces) { v -= 10; aces--; } return { v, soft: aces > 0 }; }
function bjNew(o) {   // o: { seed, seats: [{ id, name, bank, npc, t (traits) }], min, max }
  const G = { kind: 'bj', seed: o.seed, deck: deck(o.seed, 4), at: 0, min: o.min || 2, max: o.max || 50, seats: o.seats.map(s => Object.assign({ hand: [], bet: 0, state: 'bet', res: null, paid: 0 }, s)), dealer: [], phase: 'bet', turn: -1, log: [] };
  return G; }
const draw = G => G.deck[G.at++ % G.deck.length];
function bjBet(G, id, n) { const s = G.seats.find(x => x.id === id); if (!s || G.phase !== 'bet') return 'Not now.'; n = Math.round(n); if (n < G.min || n > G.max) return 'Bets are ' + G.min + ' to ' + G.max + '.'; if (n > s.bank) return 'Not enough credits.'; s.bet = n; s.state = 'in'; return ''; }
function bjNpcBets(G) { for (const s of G.seats) if (s.npc && s.state === 'bet') { const t = s.t || {}, want = G.min + Math.round((G.max - G.min) * Math.min(1, ((t.risk || 50) / 100) * 0.4 + ((t.hooked || 0) / 100) * 0.6) * 0.5); const n = Math.min(s.bank, Math.max(G.min, want)); if (n >= G.min) { s.bet = n; s.state = 'in'; } else s.state = 'out'; } }
function bjDeal(G) { if (G.phase !== 'bet') return 'Not now.'; bjNpcBets(G); const P = G.seats.filter(s => s.state === 'in'); if (!P.length) return 'Nobody has bet.'; for (const s of P) s.bank -= s.bet;
  for (let k = 0; k < 2; k++) { for (const s of P) s.hand.push(draw(G)); G.dealer.push(draw(G)); }
  G.phase = 'play'; for (const s of P) if (bjValue(s.hand).v === 21) { s.state = 'bj'; G.log.push(s.name + ' has blackjack!'); }
  if (bjValue(G.dealer).v === 21) { G.log.push('The dealer has blackjack.'); return bjFinish(G); }
  G.turn = -1; bjNext(G); return ''; }
function bjNext(G) { const i = G.seats.findIndex((s, k) => k > G.turn && s.state === 'in'); if (i < 0) return bjFinish(G); G.turn = i; return ''; }
function bjAct(G, id, a) { const s = G.seats[G.turn]; if (G.phase !== 'play' || !s || s.id !== id) return 'Not your turn.';
  if (a === 'hit') { s.hand.push(draw(G)); const v = bjValue(s.hand).v; if (v > 21) { s.state = 'bust'; G.log.push(s.name + ' busts with ' + v + '.'); bjNext(G); } else if (v === 21) { s.state = 'stand'; bjNext(G); } }
  else if (a === 'stand') { s.state = 'stand'; bjNext(G); }
  else if (a === 'double') { if (s.hand.length !== 2 || s.bank < s.bet) return 'You can double only on your first two cards, with enough credits.'; s.bank -= s.bet; s.bet *= 2; s.hand.push(draw(G)); s.state = bjValue(s.hand).v > 21 ? 'bust' : 'stand'; G.log.push(s.name + ' doubles down.'); bjNext(G); }
  else return 'Unknown move.'; return ''; }
function bjNpcMove(G) { const s = G.seats[G.turn]; if (!s || !s.npc || G.phase !== 'play') return null; const v = bjValue(s.hand), up = Math.min(10, G.dealer[0].r === 14 ? 11 : G.dealer[0].r), t = s.t || {};
  let a = v.v <= 11 ? (v.v >= 10 && s.hand.length === 2 && up < v.v && s.bank >= s.bet && (t.risk || 50) > 45 ? 'double' : 'hit') : v.v >= 17 ? 'stand' : up >= 7 ? 'hit' : v.soft && v.v <= 17 ? 'hit' : 'stand';
  if ((t.impulse || 50) > 75 && v.v >= 15 && v.v <= 17 && a === 'stand') a = 'hit';   // the impulsive push their luck
  bjAct(G, s.id, a); return a; }
function bjFinish(G) { if (G.phase === 'done') return ''; G.phase = 'dealer'; const live = G.seats.some(s => s.state === 'stand' || s.state === 'in');
  if (live) while (bjValue(G.dealer).v < 17) G.dealer.push(draw(G));
  const dv = bjValue(G.dealer).v, dbj = G.dealer.length === 2 && dv === 21; G.house = 0;
  for (const s of G.seats) { if (!['in', 'stand', 'bust', 'bj'].includes(s.state)) continue; const pv = bjValue(s.hand).v; let pay = 0;
    if (s.state === 'bust') s.res = 'lose'; else if (s.state === 'bj') { if (dbj) { s.res = 'push'; pay = s.bet; } else { s.res = 'blackjack'; pay = s.bet + Math.floor(s.bet * 1.5); } }
    else if (dbj) s.res = 'lose'; else if (dv > 21 || pv > dv) { s.res = 'win'; pay = s.bet * 2; } else if (pv === dv) { s.res = 'push'; pay = s.bet; } else s.res = 'lose';
    s.bank += pay; s.paid = pay; G.house += s.bet - pay; }
  G.phase = 'done'; G.dv = dv; return ''; }
function bjAgain(G, seed) { const n = bjNew({ seed, seats: G.seats.map(s => ({ id: s.id, name: s.name, bank: s.bank, npc: s.npc, t: s.t })), min: G.min, max: G.max }); n.deck = deck(seed, 4); return n; }
/* ---------- Texas Hold'em ---------- */
function rank5(c) {   // a comparable score for exactly five cards: [category, ...tiebreaks]
  const rs = c.map(x => x.r).sort((a, b) => b - a), cnt = {}; for (const r of rs) cnt[r] = (cnt[r] || 0) + 1;
  const flush = c.every(x => x.s === c[0].s); let uniq = [...new Set(rs)]; let straight = 0; if (uniq.length === 5) { if (uniq[0] - uniq[4] === 4) straight = uniq[0]; else if (uniq.join() === '14,5,4,3,2') straight = 5; }
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), by = groups.map(g => g[1]);
  if (straight && flush) return [8, straight]; if (groups[0][0] === 4) return [7, ...by]; if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...by]; if (flush) return [5, ...rs];
  if (straight) return [4, straight]; if (groups[0][0] === 3) return [3, ...by]; if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...by]; if (groups[0][0] === 2) return [1, ...by]; return [0, ...rs]; }
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
function best(cards) { const n = cards.length; let b = null; const pick = (start, acc) => { if (acc.length === 5) { const sc = rank5(acc); if (!b || cmp(sc, b) > 0) b = sc; return; } for (let i = start; i <= n - (5 - acc.length); i++) pick(i + 1, acc.concat([cards[i]])); }; pick(0, []); return b; }
const PLUR = r => ({ 6: 'sixes' })[r] || RANKN[r] + 's';
function handName(cards) {   // v0.241: a hand read out the way a dealer would: "Two pair, jacks and fives"
  if (!cards || cards.length < 2) return ''; const up = w => w[0].toUpperCase() + w.slice(1);
  if (cards.length < 5) { const [a, b] = cards.slice().sort((x, y) => y.r - x.r); if (cards.length === 2) return a.r === b.r ? 'Pocket ' + PLUR(a.r) : up(RANKN[a.r]) + '-' + RANKN[b.r] + (a.s === b.s ? ', suited' : ''); }
  const sc = best(cards); if (!sc) return ''; const [k, x, y] = sc;
  return [up(RANKN[x]) + ' high', 'A pair of ' + PLUR(x), 'Two pair, ' + PLUR(x) + ' and ' + PLUR(y), 'Three ' + PLUR(x), 'A straight to the ' + RANKN[x], 'A flush, ' + RANKN[x] + ' high', 'A full house, ' + PLUR(x) + ' over ' + PLUR(y), 'Four ' + PLUR(x), x === 14 ? 'A royal flush' : 'A straight flush to the ' + RANKN[x]][k] || ''; }
const HANDN = ['high card', 'a pair', 'two pair', 'three of a kind', 'a straight', 'a flush', 'a full house', 'four of a kind', 'a straight flush'];
function heNew(o) {   // o: { seed, seats: [{ id, name, bank, npc, t }], blinds: [sb, bb], button, rake: { pct, cap } }
  const G = { kind: 'he', rake: o.rake || null, raked: 0, seed: o.seed, deck: deck(o.seed, 1), at: 0, blinds: o.blinds || [1, 2], button: o.button || 0, seats: o.seats.map(s => Object.assign({ hole: [], in: 0, total: 0, state: s.bank > 0 ? 'in' : 'out', acted: false }, s)), board: [], street: 0, bet: 0, minRaise: 0, turn: -1, phase: 'play', log: [], pots: null };
  const P = G.seats.filter(s => s.state === 'in'); if (P.length < 2) { G.phase = 'done'; return G; }
  for (let k = 0; k < 2; k++) for (const s of P) s.hole.push(draw(G));
  const sb = heNextSeat(G, G.button), bb = heNextSeat(G, sb); hePost(G, G.seats[sb], G.blinds[0]); hePost(G, G.seats[bb], G.blinds[1]); G.bet = G.blinds[1]; G.minRaise = G.blinds[1]; G.turn = heNextSeat(G, bb); G.log.push('Blinds ' + G.blinds[0] + '/' + G.blinds[1] + '.'); return G; }
function heNextSeat(G, i, pred) { const n = G.seats.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n, s = G.seats[j]; if (pred ? pred(s) : s.state === 'in') return j; } return -1; }
function hePost(G, s, n) { const p = Math.min(n, s.bank); s.bank -= p; s.in += p; s.total += p; if (!s.bank) s.state = 'allin'; }
const heLive = G => G.seats.filter(s => s.state === 'in' || s.state === 'allin');
function heToCall(G, s) { return Math.max(0, G.bet - s.in); }
function heAct(G, id, a, amt) {
  const s = G.seats[G.turn]; if (G.phase !== 'play' || !s || s.id !== id) return 'Not your turn.'; const call = heToCall(G, s);
  if (a === 'fold') { s.state = 'fold'; G.log.push(s.name + ' folds.'); }
  else if (a === 'check') { if (call) return 'You have to call ' + call + ', raise or fold.'; G.log.push(s.name + ' checks.'); }
  else if (a === 'call') { hePost(G, s, call); G.log.push(s.name + (s.state === 'allin' ? ' calls, all in.' : ' calls ' + call + '.')); }
  else if (a === 'raise') { const to = Math.round(amt); const min = G.bet + G.minRaise, max = s.in + s.bank; if (to < Math.min(min, max) || to > max) return 'Raise to between ' + Math.min(min, max) + ' and ' + max + '.'; const add = to - s.in; if (to - G.bet >= G.minRaise) G.minRaise = to - G.bet; G.bet = Math.max(G.bet, to); hePost(G, s, add); for (const x of G.seats) if (x !== s && x.state === 'in') x.acted = false; G.log.push(s.name + (s.state === 'allin' ? ' goes all in (' + to + ').' : ' raises to ' + to + '.')); }
  else return 'Unknown move.';
  s.acted = true; return heAdvance(G); }
function heAdvance(G) {
  const live = heLive(G); if (live.length === 1) return heShowdown(G);
  const canAct = G.seats.filter(s => s.state === 'in'); const done = canAct.every(s => s.acted && s.in === G.bet) || (canAct.length <= 1 && canAct.every(s => s.in >= G.bet));
  if (!done) { G.turn = heNextSeat(G, G.turn, s => s.state === 'in' && !(s.acted && s.in === G.bet)); if (G.turn >= 0) return ''; }
  // next street
  for (const s of G.seats) { s.in = 0; s.acted = false; } G.bet = 0; G.minRaise = G.blinds[1]; G.street++;
  if (G.street === 1) { G.board.push(draw(G), draw(G), draw(G)); G.log.push('The flop: ' + G.board.map(short).join(' ') + '.'); }
  else if (G.street === 2 || G.street === 3) { G.board.push(draw(G)); G.log.push((G.street === 2 ? 'The turn: ' : 'The river: ') + short(G.board[G.board.length - 1]) + '.'); }
  else return heShowdown(G);
  if (G.seats.filter(s => s.state === 'in').length < 2) return heAdvance(G);   // everyone else is all in: run the cards out
  G.turn = heNextSeat(G, G.button, s => s.state === 'in'); return ''; }
function heShowdown(G) {
  while (G.board.length < 5 && heLive(G).length > 1) G.board.push(draw(G));
  const live = heLive(G); for (const s of live) s.score = live.length > 1 ? best(s.hole.concat(G.board)) : null;
  // side pots by how much each put in
  const levels = [...new Set(G.seats.filter(s => s.total > 0).map(s => s.total))].sort((a, b) => a - b); let prev = 0; G.pots = [];
  for (const L of levels) { const amt = G.seats.reduce((a, s) => a + Math.max(0, Math.min(s.total, L) - prev), 0); const elig = live.filter(s => s.total >= L); if (amt > 0) G.pots.push({ amt, elig }); prev = L; }
  if (G.rake && G.street >= 1) { const big = G.pots.slice().sort((a, b) => b.amt - a.amt)[0]; if (big) { const r = Math.min(G.rake.cap, Math.floor(big.amt * G.rake.pct)); big.amt -= r; G.raked = r; } }   // the house takes a little from pots that saw a flop
  for (const p of G.pots) { if (!p.elig.length) continue; let win = [p.elig[0]]; for (const s of p.elig.slice(1)) { const c = live.length > 1 ? cmp(s.score, win[0].score) : 0; if (c > 0) win = [s]; else if (c === 0 && live.length > 1) win.push(s); }
    const each = Math.floor(p.amt / win.length); let odd = p.amt - each * win.length; for (const w of win) { w.bank += each + (odd-- > 0 ? 1 : 0); w.won = (w.won || 0) + each; } p.win = win.map(w => w.id); }
  G.phase = 'done'; const W = G.seats.filter(s => s.won); G.log.push(W.map(w => w.name + ' wins ' + w.won + (w.score ? ' with ' + HANDN[w.score[0]] : '')).join('; ') + '.'); return ''; }
function strength(G, s) {   // 0..1, roughly how good their hand is now (pre-flop by the hole cards, after by the made hand)
  const h = s.hole; if (!G.board.length) { const hi = Math.max(h[0].r, h[1].r), lo = Math.min(h[0].r, h[1].r), pair = h[0].r === h[1].r; let v = (hi + lo) / 28 * 0.55 + (pair ? 0.3 + hi / 14 * 0.2 : 0) + (h[0].s === h[1].s ? 0.06 : 0) + (hi - lo <= 2 ? 0.04 : 0); return Math.min(1, v); }
  const sc = best(h.concat(G.board)); return Math.min(1, 0.15 + sc[0] * 0.12 + (sc[1] || 0) / 14 * 0.1); }
function heNpcMove(G, R) {   // personality: risk and impulse raise, patience folds weak hands, shifty people bluff, temper chases
  const s = G.seats[G.turn]; if (!s || !s.npc || G.phase !== 'play') return null; R = R || Math.random; const t = s.t || {}, st = strength(G, s), call = heToCall(G, s), pot = G.seats.reduce((a, x) => a + x.total, 0);
  const bluff = R() < (60 - (t.honest || 50)) / 300 + (t.risk || 50) / 900, agg = ((t.risk || 50) + (t.impulse || 50)) / 200, fold = 0.2 + (t.patience || 50) / 400 - (t.temper || 50) / 600 - (t.hooked || 0) / 500;
  const callOdds = call / Math.max(1, pot + call); let a = 'check', amt = 0;
  if ((st > 0.62 && R() < agg + 0.2) || bluff) { a = 'raise'; amt = Math.min(s.in + s.bank, G.bet + Math.max(G.minRaise, Math.round(pot * (0.4 + agg * 0.6)))); }
  else if (call) a = st < fold + callOdds * 0.6 ? 'fold' : 'call';
  if (a === 'raise' && amt <= G.bet) a = call ? 'call' : 'check'; if (a === 'call' && !call) a = 'check';
  const er = heAct(G, s.id, a, amt); if (er) heAct(G, s.id, call ? 'call' : 'check'); return a; }
function heAgain(G, seed) { const seats = G.seats.map(s => ({ id: s.id, name: s.name, bank: s.bank, npc: s.npc, t: s.t })); return heNew({ seed, seats, blinds: G.blinds, rake: G.rake, button: (G.button + 1) % seats.length }); }
function tell(t, strong, R) {   // what you can read off someone (if anything)
  R = R || Math.random; const shows = R() < 0.15 + (t.impulse || 50) / 250 - (t.patience || 50) / 400; if (!shows) return null;
  const good = ['sits up a little straighter', 'stops fidgeting', 'stacks their chips neatly', 'can’t quite hide a smile'], bad = ['glances at their credits', 'taps the table twice', 'rubs their neck', 'looks at the door'];
  const L = strong ? good : bad; return L[Math.floor(R() * L.length)]; }
root.CARDS = { deck, short, long, red, colour, suitFace, rng, bjValue, bjNew, bjBet, bjDeal, bjAct, bjNpcMove, bjFinish, bjAgain, rank5, best, cmp, HANDN, handName, heNew, heAct, heNpcMove, heToCall, heAgain, heShowdown, strength, tell };
if (typeof module !== 'undefined') module.exports = root.CARDS;
})(typeof window !== 'undefined' ? window : globalThis);
