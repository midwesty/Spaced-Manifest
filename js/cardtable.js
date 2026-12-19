/* SPACED: Manifest — the card table screen (v0.214). Sits on top of the Game Room: your hand in 2D (big cards with the suit
   in a shape and a colour, and the card said out loud in words), the table, what everyone is doing, their tells, and the
   buttons. Keys: H hit, S stand, D double; F fold, C check or call, R raise. The rules are in js/cards.js. */
(function (root) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const C = () => root.CARDS;
const YV = { checks: 'check', calls: 'call', raises: 'raise', folds: 'fold', wins: 'win', goes: 'go', bets: 'bet', stands: 'stand', hits: 'hit', doubles: 'double', busts: 'bust', posts: 'post', is: 'are', has: 'have', takes: 'take' }, you = t => String(t).replace(/\bYou (\w+)\b/g, (m0, v) => YV[v] ? 'You ' + YV[v] : m0);   // the rules text names everyone in the third person
let DEAL = null;   // v0.231: while drawing, which cards are new (they slide in one by one; a turned-over hole card flips)
function cardHTML(c, hide, key) { const a0 = DEAL && key ? DEAL(key + (hide || !c ? ':x' : ':' + C().short(c)), !(hide || !c) && DEAL.was(key + ':x')) : '', [a, dl] = a0.split('|'), dS = dl ? 'animation-delay:' + dl + 's;' : '';   // v0.260: one style attribute (a second one hid the card's colour)
  if (hide || !c) return `<span class="ccard back${a}"${dS ? ' style="' + dS + '"' : ''} aria-label="a card, face down"></span>`; const K = C(); return `<span class="ccard${K.red(c) ? ' red' : ''}${a}" style="${dS}color:${K.colour(c)}" aria-label="${esc(K.long(c))}">${K.suitFace(c)}</span>`; }
function open(o) {   // o: { host (element), kind 'bj'|'he', me: { id, name, bank }, npcs: [{ id, name, bank, t }], dealer, stakes, seed, ui: { announce, sound, toast, fmt }, onHand(G), onLeave(G), on3d(state) }
  const K = C(); let G = null, seed = o.seed >>> 0, busy = false, tells = {}, timer = 0;
  const el = document.createElement('div'); el.className = 'cdpanel'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', o.kind === 'bj' ? 'Blackjack' : 'Texas Hold’em'); o.host.appendChild(el);
  const remotes = (o.remotes || []).slice();   // fleetmates sitting in (host side): { id, name, bank }
  const seats = () => [{ id: o.me.id, name: 'You', bank: o.me.bank, npc: false }].concat(remotes.map(r => ({ id: r.id, name: r.name, bank: r.bank, npc: false, remote: true })), o.npcs.map(n => ({ id: n.id, name: n.name, bank: n.bank, npc: true, t: n.t })));
  const stake = o.stakes || {};
  function start() { if (banner) { banner.remove(); banner = null; } if (REM) { G = o.remoteOf.first || null; if (G) draw(); else el.innerHTML = '<p class="muted">Waiting for the host to deal…</p>'; return; } seed = (seed * 1103515245 + 12345) >>> 0;
    const prev = G, list = seats().map(x => { const g = prev && prev.seats.find(y => y.id === x.id); return g ? Object.assign(x, { bank: g.bank }) : x; });   // banks carry over; fleetmates who sat down join now
    if (o.kind === 'bj') { G = K.bjNew({ seed, seats: list, min: stake.min || 2, max: stake.max || 50 }); for (const s of G.seats) if (s.bank < G.min) s.state = 'out'; }
    else { G = K.heNew({ seed, seats: list, blinds: stake.blinds || [1, 2], rake: stake.rake, button: prev ? (prev.button + 1) % list.length : 0 }); tells = {}; }
    draw(); if (o.kind === 'he') loop(); }
  const me = () => G.seats.find(s => s.id === o.me.id);
  /* v0.241: the dealer talks (a line on the table and read out), your turn chimes, and hands are read out the way a dealer would */
  let said = '', lastStreet = -1, lastTurnMe = false; const DN = () => o.dealer || 'The dealer';
  function say(t) { if (!t || t === said) return; said = t; o.ui.announce(DN() + ': ' + t); if (o.onSay) o.onSay(t); }
  function talk() { if (!G) return; const K2 = C();
    if (o.kind === 'bj') { if (G.phase === 'bet') say('Place your bets.'); else if (G.phase === 'play') say('Dealer shows the ' + K2.long(G.dealer[0]) + '.'); else if (G.phase === 'done') say(G.dv > 21 ? 'Dealer busts with ' + G.dv + '!' : 'Dealer stands on ' + G.dv + '.'); }
    else { if (G.street !== lastStreet) { lastStreet = G.street; say(['Blinds are in. Cards coming out.', 'The flop.', 'The turn.', 'The river.', 'Showdown.'][G.street] || ''); }
      if (G.phase === 'done') { const W = G.seats.filter(x => x.won); if (W.length) say(W.map(w => (w.id === o.me.id ? 'You' : w.name) + ' take' + (w.id === o.me.id ? '' : 's') + ' it' + (w.score && G.board.length >= 3 ? ' with ' + K2.handName(w.hole.concat(G.board)).toLowerCase() : '')).join('; ') + '.'); } }
    const mt = myTurn(); if (mt && !lastTurnMe) o.ui.sound('turn'); lastTurnMe = mt; }
  function myTurn() { const s = G && G.seats[G.turn]; return !!s && s.id === o.me.id && G.phase === 'play'; }
  const REM = !!o.remoteOf;   // we're a guest at a fleetmate's table: the host runs the game, we send our moves
  function loop() { if (REM) return draw(); clearTimeout(timer); if (!G || G.phase !== 'play') { if (G && G.phase === 'done') finish(); return; } const s = G.seats[G.turn]; if (!s) return; if (!s.npc) { draw(); if (s.remote && o.onWait) o.onWait(s); return; }
    busy = true; draw(); timer = setTimeout(() => { busy = false; const a = o.kind === 'bj' ? K.bjNpcMove(G) : K.heNpcMove(G); if (o.kind === 'he' && a) { const tl = K.tell(s.t || {}, K.strength(G, s) > 0.6); if (tl) tells[s.id] = s.name + ' ' + tl + '.'; } loop(); }, calm() ? 250 : 900 + Math.random() * 900); }   // v0.231: the crew take a moment to think
  function act(a, amt) { if (!myTurn() || busy) return; if (REM) { o.remoteOf.send({ a, amt }); o.ui.sound('click'); busy = true; draw(); return; } const er = o.kind === 'bj' ? K.bjAct(G, o.me.id, a) : K.heAct(G, o.me.id, a, amt); if (er) { o.ui.toast(er); return; } o.ui.sound('click'); loop(); draw(); }
  function applyRemote(id, m) {   // host: a fleetmate's move arrives with their check-in
    if (REM || !G) return; if (m.bet != null && o.kind === 'bj' && G.phase === 'bet') { K.bjBet(G, id, m.bet); draw(); return; }
    const s = G.seats[G.turn]; if (!s || s.id !== id || G.phase !== 'play') return; const er = o.kind === 'bj' ? K.bjAct(G, id, m.a) : K.heAct(G, id, m.a, m.amt); if (er) { if (o.kind === 'bj') K.bjAct(G, id, 'stand'); else K.heAct(G, id, K.heToCall(G, s) ? 'fold' : 'check'); } loop(); draw(); }
  function seatRemote(r) { if (REM || remotes.some(x => x.id === r.id)) return; remotes.push(r); o.ui.announce(r.name + ' sits down at the table. They join from the next hand.'); draw(); }
  function dropRemote(id) { const i = remotes.findIndex(x => x.id === id); if (i < 0) return; remotes.splice(i, 1); const s = G && G.seats.find(x => x.id === id); if (s && G.phase === 'play') { if (G.seats[G.turn] === s) applyRemote(id, { a: o.kind === 'bj' ? 'stand' : 'fold' }); else if (o.kind === 'he') s.state = 'fold'; } }
  function setRemoteState(G2) { if (!REM) return; const was = G && G.n; G = G2; busy = false; if (G.n !== was) draw(); if (G.phase === 'done' && !G.settled) { G.settled = true; if (o.onHand) o.onHand(G); } }
  function finish() { if (G.settled) return; G.settled = true; draw(); if (o.onHand) o.onHand(G); const m = me(); if (m) o.me.bank = m.bank;
    const line = o.kind === 'bj' ? (m && m.res ? ({ win: 'You win ' + o.ui.fmt(m.paid - m.bet), lose: 'You lose ' + o.ui.fmt(m.bet), push: 'A push: your bet comes back', blackjack: 'Blackjack! You win ' + o.ui.fmt(m.paid - m.bet) })[m.res] : 'You sat this one out') : G.log[G.log.length - 1];
    o.ui.announce(line); showBanner(); }
  let banner = null, bannerT = 0;   // v0.231: the result, big and clear
  function showBanner() { const m = me(); let big = '', small = '', good = false;
    if (o.kind === 'bj') { const dv = G.dv; if (m && m.res) { good = m.res === 'win' || m.res === 'blackjack'; big = m.res === 'blackjack' ? 'Blackjack!' : m.res === 'win' ? (dv > 21 ? 'Dealer busts!' : 'You win!') : m.res === 'push' ? 'Push' : (C().bjValue(m.hand).v > 21 ? 'Bust' : 'Dealer wins'); small = m.res === 'push' ? 'Your bet comes back.' : good ? '+' + o.ui.fmt(m.paid - m.bet) : '−' + o.ui.fmt(m.bet); }
      else { big = dv > 21 ? 'Dealer busts!' : 'Dealer has ' + dv; small = G.seats.filter(s => s.res === 'win' || s.res === 'blackjack').map(s => s.name).join(', ') ? G.seats.filter(s => s.res === 'win' || s.res === 'blackjack').map(s => s.name).join(', ') + ' win' : ''; } }
    else { const W = G.seats.filter(x => x.won), nm = x => x.id === o.me.id ? 'You' : x.name; good = W.some(x => x.id === o.me.id); big = good ? (W.length > 1 ? 'Split pot' : 'You win the pot!') : (W.map(nm).join(' & ') || 'Hand over') + (W.length === 1 ? ' wins' : ' win'); small = you(G.log[G.log.length - 1] || ''); }
    banner = document.createElement('div'); banner.className = 'cdbanner' + (good ? ' good' : ''); banner.setAttribute('aria-hidden', 'true'); banner.innerHTML = `<div class="cdbig">${esc(big)}</div>${small ? `<div class="cdsmall">${esc(small)}</div>` : ''}`; el.appendChild(banner);
    o.ui.sound(good ? 'cheer' : 'click'); clearTimeout(bannerT); bannerT = setTimeout(() => { if (banner) banner.remove(); banner = null; }, 3200); }
  function deal(n) { if (o.kind !== 'bj' || G.phase !== 'bet') return; if (REM) { o.remoteOf.send({ bet: n }); o.ui.toast('Bet placed. The dealer deals when everyone’s in.'); return; } const er = K.bjBet(G, o.me.id, n); if (er) return o.ui.toast(er); K.bjDeal(G); o.ui.sound('click'); const m = me(); o.ui.announce('Your cards: ' + m.hand.map(K.long).join(' and ') + '. The dealer shows the ' + K.long(G.dealer[0]) + '.'); loop(); if (G.phase === 'done') finish(); draw(); }
  function draw() { if (!G) return; const m = me(), D2 = o.dealer || 'the house';
    if (draw.n !== G.n || !draw.seen) { draw.seen = new Set(); draw.n = G.n; } const SEEN = draw.seen; let dk = 0;
    DEAL = (key, flip) => { if (SEEN.has(key)) return ''; SEEN.add(key); if (calm()) return ''; const d = (dk++) * 0.22; return (flip ? ' flipin' : ' dealin') + '|' + d.toFixed(2); }; DEAL.was = key => SEEN.has(key);
    talk(); let h = `<div class="cdhead"><strong>${o.kind === 'bj' ? '🂡 Blackjack' : '♠ Texas Hold’em'}</strong><span class="muted"> · dealt by ${esc(D2)}${o.kind === 'bj' ? ' · bets ' + o.ui.fmt(G.min) + '–' + o.ui.fmt(G.max) : ' · blinds ' + G.blinds.join('/')}</span><span class="cdbank">💳 ${o.ui.fmt(m ? m.bank : o.me.bank)}</span></div>`;
    if (o.kind === 'bj') {
      const dh = G.phase === 'play' || G.phase === 'bet' ? G.dealer.map((c, i) => cardHTML(c, i === 1 && G.phase === 'play', 'd' + i)).join('') : G.dealer.map((c, i) => cardHTML(c, false, 'd' + i)).join('');
      h += `<div class="cdrow"><span class="cdwho">Dealer${G.phase === 'done' ? ' · ' + (G.dv > 21 ? 'bust' : G.dv) : ''}</span><span class="cdcards">${dh || '<span class="muted">…</span>'}</span></div>`;
      h += G.seats.map((s, i) => `<div class="cdrow${G.turn === i && G.phase === 'play' ? ' on' : ''}"><span class="cdwho">${esc(s.id === o.me.id ? 'You' : s.name)}<small>${s.bet ? ' · bet ' + o.ui.fmt(s.bet) : ''}${s.hand.length ? ' · ' + K.bjValue(s.hand).v : ''}${s.res ? ' · ' + ({ win: '✔ wins', lose: '✖ loses', push: '= push', blackjack: '★ blackjack' })[s.res] : s.state === 'bust' ? ' · ✖ bust' : s.state === 'out' ? ' · sitting out' : ''}</small></span><span class="cdcards">${s.hand.map((c, k) => cardHTML(c, false, 's' + i + ':' + k)).join('')}</span></div>`).join('');
      if (G.phase === 'bet') h += `<div class="cdacts"><label class="row" style="gap:6px">Bet <input type="number" id="cdbet" min="${G.min}" max="${Math.min(G.max, m.bank)}" value="${Math.min(Math.max(G.min, o.lastBet || G.min), m.bank)}" style="width:80px" inputmode="numeric"></label><button class="btn primary" id="cddeal">Deal</button><button class="btn" id="cdleave">Leave the table</button></div>`;
      else if (myTurn()) h += `<div class="cdacts"><button class="btn primary" data-cda="hit">Hit <kbd>H</kbd></button><button class="btn" data-cda="stand">Stand <kbd>S</kbd></button>${m.hand.length === 2 && m.bank >= m.bet ? '<button class="btn" data-cda="double">Double <kbd>D</kbd></button>' : ''}</div>`;
      else if (G.phase === 'done') h += `<div class="cdacts"><button class="btn primary" id="cdnext">Next hand</button><button class="btn" id="cdleave">Leave the table</button></div>`;
      else h += `<div class="cdacts muted">${G.seats[G.turn] && G.seats[G.turn].remote ? 'Waiting for ' + esc(G.seats[G.turn].name) + '…' : busy ? esc((G.seats[G.turn] || {}).name || '') + ' is thinking…' : '…'}</div>`;
    } else {
      const pot = G.seats.reduce((a, s) => a + s.total, 0);
      h += `<div class="cdrow"><span class="cdwho">Table · pot ${o.ui.fmt(pot)}</span><span class="cdcards">${G.board.map((c, k) => cardHTML(c, false, 'b' + k)).join('') || '<span class="muted">no cards yet</span>'}</span></div>`;
      h += G.seats.map((s, i) => { const show = s.id === o.me.id || (G.phase === 'done' && (s.state === 'in' || s.state === 'allin') && G.seats.filter(x => x.state === 'in' || x.state === 'allin').length > 1); return `<div class="cdrow${G.turn === i && G.phase === 'play' ? ' on' : ''}${s.state === 'fold' || s.state === 'out' ? ' gone' : ''}"><span class="cdwho">${i === G.button ? '<span title="dealer button" aria-label="dealer button">Ⓓ</span> ' : ''}${esc(s.id === o.me.id ? 'You' : s.name)}<small> · ${o.ui.fmt(s.bank)}${s.in ? ' · in ' + o.ui.fmt(s.in) : ''}${s.state === 'fold' ? ' · folded' : s.state === 'allin' ? ' · all in' : s.state === 'out' ? ' · out' : ''}${s.won ? ' · ★ won ' + o.ui.fmt(s.won) + (s.score ? ' (' + K.HANDN[s.score[0]] + ')' : '') : ''}</small>${tells[s.id] ? `<em class="cdtell">${esc(tells[s.id])}</em>` : ''}</span><span class="cdcards">${s.hole.map((c, k) => cardHTML(c, !show, 'h' + i + ':' + k)).join('')}</span></div>`; }).join('');
      if (m && m.hole && m.hole.length && m.state !== 'fold') h += `<div class="cdread">Your hand: <strong>${esc(K.handName(m.hole.concat(G.board)))}</strong></div>`;
      if (G.phase === 'done') { const shown = G.seats.filter(x => x.id !== o.me.id && (x.state === 'in' || x.state === 'allin') && x.score); if (shown.length) h += `<div class="cdread">${shown.map(x => esc(x.name) + ': ' + esc(K.handName(x.hole.concat(G.board)))).join(' · ')}</div>`; }
      if (myTurn()) { const call = K.heToCall(G, m), minTo = Math.min(G.bet + G.minRaise, m.in + m.bank);
        h += `<div class="cdacts"><button class="btn" data-cda="fold">Fold <kbd>F</kbd></button><button class="btn primary" data-cda="${call ? 'call' : 'check'}">${call ? 'Call ' + o.ui.fmt(Math.min(call, m.bank)) : 'Check'} <kbd>C</kbd></button>${m.bank > call ? `<label class="row" style="gap:4px">to <input type="number" id="cdraise" min="${minTo}" max="${m.in + m.bank}" value="${minTo}" style="width:80px" inputmode="numeric"></label><button class="btn" data-cda="raise">Raise <kbd>R</kbd></button>` : ''}</div>`; }
      else if (G.phase === 'done') h += `<div class="cdacts"><button class="btn primary" id="cdnext">${G.seats.filter(s => s.bank > 0).length > 1 && m.bank > 0 ? 'Next hand' : 'New table'}</button><button class="btn" id="cdleave">Leave the table</button></div>`;
      else h += `<div class="cdacts muted">${G.seats[G.turn] && G.seats[G.turn].remote ? 'Waiting for ' + esc(G.seats[G.turn].name) + '…' : busy ? esc((G.seats[G.turn] || {}).name || '') + ' is thinking…' : '…'}</div>`;
    }
    h += `${said ? `<div class="cdsay"><span aria-hidden="true">💬</span> <strong>${esc(DN())}:</strong> ${esc(said)}</div>` : ''}<div class="cdlog" aria-live="polite">${esc(you(G.log.slice(-2).join(' ')))}</div>`;
    const keep = document.activeElement && el.contains(document.activeElement) ? (document.activeElement.dataset.cda || document.activeElement.id) : null;
    DEAL = null; el.innerHTML = h; if (banner) el.appendChild(banner);
    el.querySelectorAll('[data-cda]').forEach(b => b.onclick = () => act(b.dataset.cda, +(el.querySelector('#cdraise') || {}).value || 0));
    const dl = el.querySelector('#cddeal'); if (dl) dl.onclick = () => { const n = +el.querySelector('#cdbet').value; o.lastBet = n; deal(n); };
    const nx = el.querySelector('#cdnext'); if (nx) nx.onclick = () => { if (REM) return o.ui.toast('The host deals the next hand.'); start(); };
    const lv = el.querySelector('#cdleave'); if (lv) lv.onclick = () => close();
    if (keep) { const k = el.querySelector(`[data-cda="${keep}"]`) || el.querySelector('#' + keep); if (k) k.focus(); } else { const f = el.querySelector('.cdacts .primary'); if (f && el.contains(document.activeElement) === false && document.activeElement === document.body) f.focus(); }
    if (o.on3d) o.on3d({ kind: o.kind, board: o.kind === 'bj' ? G.dealer.map((c, i) => (i === 1 && G.phase === 'play' ? null : c)) : G.board, seats: G.seats.map(s => ({ id: s.id, n: (o.kind === 'bj' ? s.hand : s.hole).length, state: s.state, bet: o.kind === 'bj' ? s.bet || 0 : s.in || 0 })), pot: o.kind === 'bj' ? 0 : G.seats.reduce((a, s) => a + (s.total || 0), 0), dealer: o.dealer || '', dealerPid: o.dealerPid || null, hand: G.seed, turn: G.phase === 'play' && G.seats[G.turn] ? { id: G.seats[G.turn].id, name: G.seats[G.turn].id === o.me.id ? 'You' : G.seats[G.turn].name, thinking: busy } : null, win: G.phase === 'done' ? G.seats.filter(x => x.won || x.res === 'win' || x.res === 'blackjack').map(x => x.id) : null, say: said });
  }
  function onKey(e) { if (!G || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return; const k = e.key.toLowerCase(), map = o.kind === 'bj' ? { h: 'hit', s: 'stand', d: 'double' } : { f: 'fold', c: 'c', r: 'raise' };
    const a = map[k]; if (!a || !myTurn()) return; e.preventDefault(); e.stopPropagation(); if (a === 'c') { const m = me(); act(K.heToCall(G, m) ? 'call' : 'check'); } else act(a, +(el.querySelector('#cdraise') || {}).value || 0); }
  root.addEventListener('keydown', onKey, true);
  function close() { clearTimeout(timer); root.removeEventListener('keydown', onKey, true); el.remove(); if (o.onLeave) o.onLeave(G); }
  start(); const f = el.querySelector('#cddeal') || el.querySelector('.cdacts .primary'); if (f) f.focus();
  return { close, state: () => G, act, deal: n => deal(n), next: () => start(), applyRemote, seatRemote, dropRemote, setRemoteState, kind: o.kind, pub: () => G ? Object.assign(JSON.parse(JSON.stringify(Object.assign({}, G, { deck: undefined, settled: undefined, seats: G.seats.map(x => Object.assign({}, x, { name: x.id === o.me.id ? (o.me.pubName || 'The host') : x.name })) }))), { n: (G.log || []).length + ':' + G.phase + ':' + G.turn + ':' + (G.seats || []).map(x => (x.hand || x.hole || []).length + x.state + (x.bet || x.in || 0)).join(',') }) : null };
}
root.CARDUI = { open, cardHTML };
})(typeof window !== 'undefined' ? window : globalThis);
