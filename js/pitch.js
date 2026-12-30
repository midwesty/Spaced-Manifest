/* SPACED: Manifest — Pitch (v0.222). Four players in two partnerships (partners sit across). Six cards each; bid 2–4 (the
   dealer has to take it at 2 if everyone passes); the bidder's first card names trump. Follow suit if you can, but you may
   always trump. Points each hand: High, Low, Jack (of trump) and Game (10s 10, aces 4, kings 3, queens 2, jacks 1). Make
   your bid and you score what you took; miss it and you go back by the bid. First to 11. Rules (PITCH) are pure and seeded;
   the panel (PTUI) sits on the Game Room like the other card games. */
(function (root) {
'use strict';
const K = () => root.CARDS || (typeof require !== 'undefined' ? require('./cards.js') : null);
const GAMEPTS = { 10: 10, 14: 4, 13: 3, 12: 2, 11: 1 };
const SUITN = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }, SUITC = { s: '♠', h: '♥', d: '♦', c: '♣' };
const team = (G, pid) => G.players.findIndex(p => p.id === pid) % 2;
function newGame(o) {   // o: { seed, players: [4 × { id, name, npc, t }], target, dealer }
  const G = { seed: o.seed >>> 0, n: 0, players: o.players.slice(0, 4).map((p, i) => Object.assign({ team: i % 2 }, p)), target: o.target || 11, dealer: o.dealer || 0, scores: [0, 0], phase: 'bid', lines: [], over: null, hands: [] };
  newHand(G); return G; }
function say(G, s) { G.lines.push(s); }
function newHand(G) { G.n++; const d = K().deck((G.seed + G.n * 7919) >>> 0); G.hands = [0, 1, 2, 3].map(i => d.slice(i * 6, i * 6 + 6).sort((a, b) => a.s === b.s ? b.r - a.r : a.s < b.s ? -1 : 1));
  G.bids = [null, null, null, null]; G.high = 0; G.bidder = -1; G.turn = (G.dealer + 1) % 4; G.phase = 'bid'; G.trump = null; G.trick = []; G.lead = -1; G.taken = [[], []]; G.played = []; G.tricks = 0;
  say(G, G.players[G.dealer].name + ' deals. Bidding starts with ' + G.players[G.turn].name + '.'); }
const legalBids = (G, i) => { const L = [0]; for (let b = Math.max(2, G.high + 1); b <= 4; b++) L.push(b); if (i === G.dealer && G.high === 0) return [2, 3, 4]; return L; };
function bid(G, pid, b) { const i = G.players.findIndex(p => p.id === pid); if (G.phase !== 'bid' || i !== G.turn) return 'Not your turn.'; if (!legalBids(G, i).includes(b)) return 'You can’t bid that.';
  G.bids[i] = b; if (b > G.high) { G.high = b; G.bidder = i; } say(G, G.players[i].name + (b ? ' bids ' + b + '.' : ' passes.') + (i === G.dealer && G.high === 2 && G.bids.filter(x => x).length === 1 && b === 2 ? ' (Stuck with it.)' : ''));
  if (i === G.dealer) { G.phase = 'play'; G.turn = G.bidder; G.lead = G.bidder; say(G, G.players[G.bidder].name + ' wins the bid at ' + G.high + ' and leads. Their first card names trump.'); } else G.turn = (G.turn + 1) % 4; return ''; }
function legalCards(G, i) { const h = G.hands[i]; if (!G.trick.length) return h.map((c, k) => k); const led = G.trick[0].c.s, has = h.some(c => c.s === led); return h.map((c, k) => k).filter(k => !has || h[k].s === led || h[k].s === G.trump); }
function winnerOf(G) { let best = 0; for (let k = 1; k < G.trick.length; k++) { const a = G.trick[best].c, b = G.trick[k].c, led = G.trick[0].c.s; const sa = a.s === G.trump ? 2 : a.s === led ? 1 : 0, sb = b.s === G.trump ? 2 : b.s === led ? 1 : 0; if (sb > sa || (sb === sa && b.r > a.r)) best = k; } return G.trick[best].p; }
function play(G, pid, k) { const i = G.players.findIndex(p => p.id === pid); if (G.phase !== 'play' || i !== G.turn) return 'Not your turn.'; if (!legalCards(G, i).includes(k)) return 'Follow suit if you can (or play trump).';
  const c = G.hands[i].splice(k, 1)[0]; if (!G.trump) { G.trump = c.s; say(G, 'Trump is ' + SUITC[c.s] + ' ' + SUITN[c.s] + '.'); } G.trick.push({ p: i, c }); G.played.push({ p: i, c }); say(G, G.players[i].name + ' plays the ' + K().long(c) + '.');
  if (G.trick.length < 4) { G.turn = (G.turn + 1) % 4; return ''; }
  const w = winnerOf(G); G.taken[w % 2].push(...G.trick.map(x => Object.assign({ by: x.p }, x.c))); say(G, G.players[w].name + ' takes the trick.'); G.lastTrick = G.trick; G.lastW = w; G.trick = []; G.tricks++; G.turn = w; G.lead = w;
  if (G.tricks === 6) scoreHand(G); return ''; }
function scoreHand(G) { const T = G.trump, tr = G.played.filter(x => x.c.s === T), pts = [0, 0], why = [[], []];
  const hi = tr.reduce((a, b) => !a || b.c.r > a.c.r ? b : a, null), lo = tr.reduce((a, b) => !a || b.c.r < a.c.r ? b : a, null);
  if (hi) { pts[hi.p % 2]++; why[hi.p % 2].push('High (' + K().short(hi.c) + ')'); } if (lo) { pts[lo.p % 2]++; why[lo.p % 2].push('Low (' + K().short(lo.c) + ')'); }
  for (const t of [0, 1]) if (G.taken[t].some(c => c.s === T && c.r === 11)) { pts[t]++; why[t].push('Jack'); }
  const gp = G.taken.map(L => L.reduce((a, c) => a + (GAMEPTS[c.r] || 0), 0)); if (gp[0] !== gp[1]) { const t = gp[0] > gp[1] ? 0 : 1; pts[t]++; why[t].push('Game (' + gp[t] + ' to ' + gp[1 - t] + ')'); }
  const bt = G.bidder % 2, tn = t => G.players[t].name + ' and ' + G.players[t + 2].name;
  if (pts[bt] >= G.high) { G.scores[bt] += pts[bt]; say(G, tn(bt) + ' make their bid: +' + pts[bt] + (why[bt].length ? ' (' + why[bt].join(', ') + ')' : '') + '.'); }
  else { G.scores[bt] -= G.high; say(G, tn(bt) + ' are set: −' + G.high + (why[bt].length ? ' (they had ' + why[bt].join(', ') + ')' : '') + '.'); }
  if (pts[1 - bt]) { G.scores[1 - bt] += pts[1 - bt]; say(G, tn(1 - bt) + ' +' + pts[1 - bt] + ' (' + why[1 - bt].join(', ') + ').'); }
  G.lastHand = { pts, why, bid: G.high, bidder: G.bidder };
  const won = [0, 1].filter(t => G.scores[t] >= G.target); if (won.length) { const w = won.length === 2 ? bt : won[0]; G.over = { team: w, why: tn(w) + ' reach ' + G.scores[w] }; G.phase = 'over'; say(G, tn(w) + ' win the game, ' + G.scores[w] + ' to ' + G.scores[1 - w] + '!'); return; }
  G.phase = 'between'; }
function nextHand(G) { if (G.phase !== 'between') return 'Not now.'; G.dealer = (G.dealer + 1) % 4; newHand(G); return ''; }
/* the crew: bid on a strong suit, lead high trump, win cheaply, dump low */
function suitValue(h, s) { const c = h.filter(x => x.s === s); let v = 0; if (c.some(x => x.r === 14)) v += 1; if (c.some(x => x.r === 13) && c.length >= 3) v += 0.5; if (c.some(x => x.r === 11)) v += 0.6; if (c.some(x => x.r <= 3)) v += 0.6; v += Math.max(0, c.length - 2) * 0.35; return v; }
function npcMove(G) { const i = G.turn, p = G.players[i], h = G.hands[i], risk = ((p.t && p.t.risk) || 50) / 100;
  if (G.phase === 'between') return { k: 'next' }; if (G.phase === 'bid') { const best = Math.max(...['s', 'h', 'd', 'c'].map(s => suitValue(h, s))) + (risk - 0.5) * 0.6; const want = best >= 3.1 ? 4 : best >= 2.4 ? 3 : best >= 1.7 ? 2 : 0; const L = legalBids(G, i); const b = L.includes(want) ? want : (L[0] === 0 ? 0 : L[0]); return { k: 'bid', b }; }
  if (G.phase !== 'play') return null; const L = legalCards(G, i), cards = L.map(k => ({ k, c: h[k] }));
  if (!G.trump) { const s = ['s', 'h', 'd', 'c'].filter(x => h.some(c => c.s === x)).sort((a, b) => suitValue(h, b) - suitValue(h, a))[0]; const pick = cards.filter(x => x.c.s === s).sort((a, b) => b.c.r - a.c.r)[0]; return { k: 'play', i: pick.k }; }
  const T = G.trump, low = arr => arr.slice().sort((a, b) => (a.c.s === T) - (b.c.s === T) || (GAMEPTS[a.c.r] || 0) - (GAMEPTS[b.c.r] || 0) || a.c.r - b.c.r)[0];
  if (!G.trick.length) { const hiT = cards.filter(x => x.c.s === T && x.c.r >= 13); if (hiT.length) return { k: 'play', i: hiT[0].k }; return { k: 'play', i: low(cards).k }; }
  const cur = winnerOf(G), partnerWinning = cur % 2 === i % 2;
  if (partnerWinning) { const give = cards.filter(x => x.c.s !== T && (GAMEPTS[x.c.r] || 0) > 0).sort((a, b) => (GAMEPTS[b.c.r] || 0) - (GAMEPTS[a.c.r] || 0))[0]; return { k: 'play', i: (G.trick.length === 3 && give ? give : low(cards)).k }; }
  const wins = cards.filter(x => { const save = G.trick; G.trick = save.concat({ p: i, c: x.c }); const w = winnerOf(G) === i; G.trick = save; return w; }).sort((a, b) => a.c.r - b.c.r);
  const worth = G.trick.reduce((a, x) => a + (GAMEPTS[x.c.r] || 0) + (x.c.s === T && x.c.r === 11 ? 5 : 0), 0);
  if (wins.length && (worth > 0 || G.trick.length === 3 || risk > 0.5)) return { k: 'play', i: wins[0].k }; return { k: 'play', i: low(cards).k }; }
function act(G, pid, a) { return a.k === 'bid' ? bid(G, pid, a.b) : a.k === 'play' ? play(G, pid, a.i) : a.k === 'next' ? nextHand(G) : 'Unknown move.'; }
function replay(G, log) { for (const x of log || []) act(G, x.pid, x.a); return G; }
const PITCH = { replay, newGame, bid, play, act, nextHand, legalBids, legalCards, winnerOf, npcMove, GAMEPTS, SUITN, SUITC, team };

/* the panel */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => typeof document !== 'undefined' && (document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
function cardBtn(c, attrs) { const k = K(); return `<button class="ccard${k.red(c) ? ' red' : ''}" style="color:${k.colour(c)}" ${attrs || ''} aria-label="${esc(k.long(c))}">${k.suitFace(c)}</button>`; }
function cardSpan(c) { const k = K(); return `<span class="ccard${k.red(c) ? ' red' : ''}" style="color:${k.colour(c)}" aria-label="${esc(k.long(c))}">${k.suitFace(c)}</span>`; }
function open(o) {   // o: { host, G, me (player id), ui: { announce, sound, toast }, onEnd(G), onLeave(G, ended) }
  const G = o.G, el = document.createElement('div'); el.className = 'cdpanel ptpanel'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Pitch'); o.host.appendChild(el);
  let seen = 0, timer = 0, alive = true, ended = false, SHOW3 = null, beatN = 0, beat = null, hold = null; const meI = G.players.findIndex(p => p.id === o.me);
  function news() { const L = G.lines.slice(seen); seen = G.lines.length; if (L.length) { o.ui.announce(L.join(' ')); } return L; }
  /* v0.363: when the fourth card of a trick lands, it stays on the table for a moment so you can see who took it */
  function trickNow() { return hold ? hold.t : G.trick.map(x => ({ id: G.players[x.p].id, c: x.c })); }
  function watch(p, a) { const h = G.hands[p], c = a && a.k === 'play' && h ? h[a.i] : null, t = G.trick.map(x => ({ id: G.players[x.p].id, c: x.c })); return c && t.length === 3 ? { t: t.concat({ id: G.players[p].id, c }), n: G.tricks } : null; }
  function after(w) { if (!w || calm() || !SHOW3) return loop(); const by = G.phase === 'play' && !G.trick.length ? G.players[G.turn].id : (G.lastW != null && G.players[G.lastW] || {}).id || null; hold = { t: w.t, by }; beat = { k: 'trick', id: by, n: ++beatN }; draw(); clearTimeout(timer); timer = setTimeout(() => { hold = null; loop(); }, 1500); }
  function loop() { if (!alive) return; clearTimeout(timer); hold = null; news(); draw(); if (G.over) { if (!ended) { ended = true; if (o.onEnd) o.onEnd(G); draw(); } return; }
    const p = G.players[G.turn]; if (G.phase === 'between') { return; } if (!p.npc || o.send) return;   // v0.239: at a fleetmate's game only they move the drones and crew
    timer = setTimeout(() => { if (!alive) return; const a = npcMove(G), w = a && watch(G.turn, a); if (a) { act(G, p.id, a); if (o.log) o.log({ pid: p.id, a }); } if (!SHOW3) o.ui.sound('click'); after(w); }, calm() ? 300 : 900); }
  function myMove(a) { if (o.send) { if (busy) return; busy = true; o.send(a); o.ui.sound('click'); draw(); return; } if (hold) return; const w = watch(meI, a), er = act(G, o.me, a); if (er) return o.ui.toast(er); if (o.log) o.log({ pid: o.me, a }); o.ui.sound('click'); after(w); }   // a move of ours: played here, or sent to whoever runs the game
  let busy = false;
  const allOpen = () => { try { return localStorage.getItem('sm-cdall') === '1'; } catch (e) { return false; } };
  function draw() { if (!alive) return; const me = G.players[meI], mine = G.players[G.turn] === me && !G.over && !hold, legal = G.phase === 'play' && mine ? legalCards(G, meI) : [];
    const tn = t => esc(G.players[t].name) + ' & ' + esc(G.players[t + 2].name);
    const seat = i => { const p = G.players[i], b = G.bids[i]; return `<li class="${G.turn === i && !G.over && G.phase !== 'between' ? 'hdcur' : ''}">${esc(p.name)}${i === meI ? '' : i % 2 === meI % 2 ? ' <span class="muted">(your partner)</span>' : ''}${b != null ? ' · ' + (b ? 'bid ' + b : 'pass') : ''}${G.bidder === i && G.phase !== 'bid' ? ' · ★ bidder' : ''} · ${G.hands[i].length} cards</li>`; };
    let ctl = '';
    if (G.over) ctl = `<p><strong>🏆 ${esc(G.over.why)}.</strong></p>${o.again ? '<button class="btn primary" id="ptagain">Another game</button> ' : ''}`;
    else if (G.phase === 'between') ctl = `<p class="small">${G.lastHand ? 'That hand: ' + tn(0) + ' ' + G.lastHand.pts[0] + ', ' + tn(1) + ' ' + G.lastHand.pts[1] + '.' : ''}</p>${o.send ? '<p class="muted small">The next hand starts when ' + esc(o.runnerName || 'the host') + ' deals.</p>' : '<button class="btn primary" id="ptnext">Next hand</button>'}`;
    else if (G.phase === 'bid' && mine) ctl = `<p>Your bid${G.high ? ' (to beat: ' + G.high + ')' : ''}:</p><div class="row" style="gap:6px">${legalBids(G, meI).map(b => `<button class="btn${b ? ' primary' : ''}" data-ptbid="${b}">${b ? 'Bid ' + b : 'Pass'}</button>`).join('')}</div>${meI === G.dealer && !G.high ? '<p class="small muted">Everyone passed, so the dealer has to bid.</p>' : ''}`;
    else if (G.phase === 'play' && mine) ctl = `<p>${!G.trump ? 'You lead, and your card names trump.' : G.trick.length ? 'Follow suit if you can, or play trump.' : 'Your lead.'}</p>`;
    else ctl = `<p class="muted">${busy && mine ? 'Sent…' : 'Waiting for ' + esc(G.players[G.turn].name) + '…'}</p>`;
    el.innerHTML = `<div class="row" style="gap:8px;align-items:center;justify-content:space-between"><strong>🃏 Pitch</strong><span>${tn(0)} <b>${G.scores[0]}</b> · ${tn(1)} <b>${G.scores[1]}</b> <span class="muted">(to ${G.target})</span></span>${SHOW3 ? `<span class="cdview"><button class="btn small" id="cdlook" aria-pressed="${SHOW3.looking()}">🎥 ${SHOW3.looking() ? 'At the table' : 'Looking round'}</button>${o.ui.cuts ? `<button class="btn small" id="cdcuts" aria-pressed="${o.ui.cuts()}">Action shots: ${o.ui.cuts() ? 'on' : 'off'}</button>` : ''}</span>` : ''}<button class="btn small" id="ptx">✕ Leave</button></div>
      <p class="small" style="margin:4px 0">${G.trump ? 'Trump: <strong>' + SUITC[G.trump] + ' ' + SUITN[G.trump] + '</strong>' : 'Trump not named yet'}${G.high ? ' · bid ' + G.high + ' by ' + esc(G.players[G.bidder].name) : ''}</p>
      ${SHOW3 && SHOW3.looking() ? `<details class="cdall"${allOpen() ? ' open' : ''}><summary>The table, in words</summary>` : ''}<ul class="plain small ptseats">${[0, 1, 2, 3].map(seat).join('')}</ul>
      <div class="small muted">On the table:</div><div class="pttrick" aria-label="On the table">${trickNow().map(x => `<span class="pttc${hold && hold.by === x.id ? ' took' : ''}">${cardSpan(x.c)}<span class="small">${esc((G.players.find(p => p.id === x.id) || {}).name || '')}${hold && hold.by === x.id ? ' takes it' : ''}</span></span>`).join('') || '<span class="small muted">nothing yet</span>'}</div>${SHOW3 && SHOW3.looking() ? '</details>' : ''}
      <div class="pthand" role="group" aria-label="Your hand">${meI < 0 ? '<p class="small muted">You’re watching this game.</p>' : ''}${(meI < 0 ? [] : G.hands[meI]).map((c, k) => cardBtn(c, `data-ptc="${k}"${legal.includes(k) ? '' : ' disabled'}`)).join('')}</div>
      <div class="ptctl">${ctl}</div><details class="small ptlog"${(() => { try { return localStorage.getItem('sm-logopen') !== '0'; } catch (e) { return true; } })() ? ' open' : ''}><summary>What happened</summary><ol reversed>${G.lines.slice(-14).reverse().map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`;
    el.querySelector('#ptx').onclick = close;
    { const lg = el.querySelector('.ptlog'); if (lg) lg.ontoggle = () => { try { localStorage.setItem('sm-logopen', lg.open ? '1' : '0'); } catch (e) {} }; }
    el.querySelectorAll('[data-ptbid]').forEach(b => b.onclick = () => { myMove({ k: 'bid', b: +b.dataset.ptbid }); });
    el.querySelectorAll('[data-ptc]').forEach(b => b.onclick = () => { myMove({ k: 'play', i: +b.dataset.ptc }); });
    const nx = el.querySelector('#ptnext'); if (nx) nx.onclick = () => myMove({ k: 'next' }); const ag = el.querySelector('#ptagain'); if (ag) ag.onclick = () => o.again();
    if (o.on3d) { const N = G.players, res = o.on3d({ kind: 'pt', me: meI < 0 ? N[0].id : N[meI].id === 'me' ? 'me' : N[meI].id, places: N.map(p => p.id), board: [], seats: N.map((p, i) => ({ id: p.id, name: i === meI ? 'You' : p.name, n: G.hands[i].length, cards: G.hands[i].map(c => (i === meI ? c : null)), state: 'in', bet: 0, sub: [i % 2 === meI % 2 ? 'your partner' : '', G.bidder === i && G.phase !== 'bid' ? 'bid ' + G.high : G.bids[i] != null && G.phase === 'bid' ? (G.bids[i] ? 'bids ' + G.bids[i] : 'passes') : ''].filter(Boolean).join(' · ') })), pick: legal.length && !busy ? { ok: legal, go: k => myMove({ k: 'play', i: k }) } : null, trick: trickNow(), takes: hold ? hold.by : null, hand: G.seed + ':' + G.n, turn: !G.over && G.phase !== 'between' && !hold ? { id: N[G.turn].id, name: N[G.turn].name, thinking: !!N[G.turn].npc } : null, win: null, beat }); const was = SHOW3; SHOW3 = res && res.looking ? res : null; if (!was !== !SHOW3 && !draw.again) { draw.again = true; draw(); draw.again = false; } }
    { const a = el.querySelector('#cdlook'), b = el.querySelector('#cdcuts'), f = el.querySelector('.cdall'); if (a) a.onclick = () => { SHOW3.view(!SHOW3.looking()); draw(); }; if (b) b.onclick = () => { o.ui.cuts(!o.ui.cuts()); draw(); }; if (f) f.ontoggle = () => { try { localStorage.setItem('sm-cdall', f.open ? '1' : '0'); } catch (e) {} }; }
    const f = el.querySelector('.ptctl button, .pthand button:not([disabled])'); if (f && mine && document.activeElement && !el.contains(document.activeElement)) f.focus(); }
  function close() { if (!alive) return; alive = false; clearTimeout(timer); el.remove(); if (o.on3d) o.on3d(null); if (o.onLeave) o.onLeave(G, ended); }
  function remoteAct(pid, a) {   // v0.239: the runner gets a fleetmate's move (only on their turn); a watcher gets the runner's log
    if (!a || G.over) return false; const turnP = G.players[G.turn]; if (a.k !== 'next' && (!turnP || turnP.id !== pid)) return false; if (a.k === 'next' && G.phase !== 'between') return false;
    const w = watch(G.players.findIndex(p => p.id === pid), a), er = act(G, pid, a); if (er) return false; if (o.log) o.log({ pid, a }); busy = false; after(w); return true; }
  loop(); return { close, G, remoteAct, state: () => ({ phase: G.phase, turn: G.players[G.turn].id, over: !!G.over, scores: G.scores.slice() }) };
}
root.PITCH = PITCH; root.PTUI = { open };
if (typeof module !== 'undefined') module.exports = PITCH;
})(typeof window !== 'undefined' ? window : globalThis);
