/* SPACED: Manifest — the card table screen (v0.214). Sits on top of the Game Room: your hand in 2D (big cards with the suit
   in a shape and a colour, and the card said out loud in words), the table, what everyone is doing, their tells, and the
   buttons. Keys: H hit, S stand, D double; F fold, C check or call, R raise. The rules are in js/cards.js. */
(function (root) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const C = () => root.CARDS;
function cardHTML(c, hide) { if (hide || !c) return '<span class="ccard back" aria-label="a card, face down"></span>'; const K = C(); return `<span class="ccard${K.red(c) ? ' red' : ''}" aria-label="${esc(K.long(c))}"><b>${esc(K.short(c).slice(0, -1))}</b><i aria-hidden="true">${esc(K.short(c).slice(-1))}</i></span>`; }
function open(o) {   // o: { host (element), kind 'bj'|'he', me: { id, name, bank }, npcs: [{ id, name, bank, t }], dealer, stakes, seed, ui: { announce, sound, toast, fmt }, onHand(G), onLeave(G), on3d(state) }
  const K = C(); let G = null, seed = o.seed >>> 0, busy = false, tells = {}, timer = 0;
  const el = document.createElement('div'); el.className = 'cdpanel'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', o.kind === 'bj' ? 'Blackjack' : 'Texas Hold’em'); o.host.appendChild(el);
  const seats = () => [{ id: o.me.id, name: 'You', bank: o.me.bank, npc: false }].concat(o.npcs.map(n => ({ id: n.id, name: n.name, bank: n.bank, npc: true, t: n.t })));
  const stake = o.stakes || {};
  function start() { seed = (seed * 1103515245 + 12345) >>> 0;
    if (o.kind === 'bj') { G = G ? K.bjAgain(G, seed) : K.bjNew({ seed, seats: seats(), min: stake.min || 2, max: stake.max || 50 }); for (const s of G.seats) if (s.bank < G.min) s.state = 'out'; }
    else { G = G ? K.heAgain(G, seed) : K.heNew({ seed, seats: seats(), blinds: stake.blinds || [1, 2], rake: stake.rake }); tells = {}; }
    draw(); if (o.kind === 'he') loop(); }
  const me = () => G.seats.find(s => s.id === o.me.id);
  function myTurn() { const s = G && G.seats[G.turn]; return !!s && s.id === o.me.id && G.phase === 'play'; }
  function loop() { clearTimeout(timer); if (!G || G.phase !== 'play') { if (G && G.phase === 'done') finish(); return; } const s = G.seats[G.turn]; if (!s) return; if (!s.npc) { draw(); return; }
    busy = true; draw(); timer = setTimeout(() => { busy = false; const a = o.kind === 'bj' ? K.bjNpcMove(G) : K.heNpcMove(G); if (o.kind === 'he' && a) { const tl = K.tell(s.t || {}, K.strength(G, s) > 0.6); if (tl) tells[s.id] = s.name + ' ' + tl + '.'; } loop(); }, calm() ? 250 : 750); }
  function act(a, amt) { if (!myTurn() || busy) return; const er = o.kind === 'bj' ? K.bjAct(G, o.me.id, a) : K.heAct(G, o.me.id, a, amt); if (er) { o.ui.toast(er); return; } o.ui.sound('click'); loop(); draw(); }
  function finish() { if (G.settled) return; G.settled = true; draw(); if (o.onHand) o.onHand(G); const m = me(); if (m) o.me.bank = m.bank;
    const line = o.kind === 'bj' ? (m && m.res ? ({ win: 'You win ' + o.ui.fmt(m.paid - m.bet), lose: 'You lose ' + o.ui.fmt(m.bet), push: 'A push: your bet comes back', blackjack: 'Blackjack! You win ' + o.ui.fmt(m.paid - m.bet) })[m.res] : 'You sat this one out') : G.log[G.log.length - 1];
    o.ui.announce(line); }
  function deal(n) { if (o.kind !== 'bj' || G.phase !== 'bet') return; const er = K.bjBet(G, o.me.id, n); if (er) return o.ui.toast(er); K.bjDeal(G); o.ui.sound('click'); const m = me(); o.ui.announce('Your cards: ' + m.hand.map(K.long).join(' and ') + '. The dealer shows the ' + K.long(G.dealer[0]) + '.'); loop(); if (G.phase === 'done') finish(); draw(); }
  function draw() { if (!G) return; const m = me(), D2 = o.dealer || 'the house';
    let h = `<div class="cdhead"><strong>${o.kind === 'bj' ? '🂡 Blackjack' : '♠ Texas Hold’em'}</strong><span class="muted"> · dealt by ${esc(D2)}${o.kind === 'bj' ? ' · bets ' + o.ui.fmt(G.min) + '–' + o.ui.fmt(G.max) : ' · blinds ' + G.blinds.join('/')}</span><span class="cdbank">💳 ${o.ui.fmt(m ? m.bank : o.me.bank)}</span></div>`;
    if (o.kind === 'bj') {
      const dh = G.phase === 'play' || G.phase === 'bet' ? G.dealer.map((c, i) => cardHTML(c, i === 1 && G.phase === 'play')).join('') : G.dealer.map(c => cardHTML(c)).join('');
      h += `<div class="cdrow"><span class="cdwho">Dealer${G.phase === 'done' ? ' · ' + (G.dv > 21 ? 'bust' : G.dv) : ''}</span><span class="cdcards">${dh || '<span class="muted">…</span>'}</span></div>`;
      h += G.seats.map((s, i) => `<div class="cdrow${G.turn === i && G.phase === 'play' ? ' on' : ''}"><span class="cdwho">${esc(s.name)}<small>${s.bet ? ' · bet ' + o.ui.fmt(s.bet) : ''}${s.hand.length ? ' · ' + K.bjValue(s.hand).v : ''}${s.res ? ' · ' + ({ win: '✔ wins', lose: '✖ loses', push: '= push', blackjack: '★ blackjack' })[s.res] : s.state === 'bust' ? ' · ✖ bust' : s.state === 'out' ? ' · sitting out' : ''}</small></span><span class="cdcards">${s.hand.map(c => cardHTML(c)).join('')}</span></div>`).join('');
      if (G.phase === 'bet') h += `<div class="cdacts"><label class="row" style="gap:6px">Bet <input type="number" id="cdbet" min="${G.min}" max="${Math.min(G.max, m.bank)}" value="${Math.min(Math.max(G.min, o.lastBet || G.min), m.bank)}" style="width:80px" inputmode="numeric"></label><button class="btn primary" id="cddeal">Deal</button><button class="btn" id="cdleave">Leave the table</button></div>`;
      else if (myTurn()) h += `<div class="cdacts"><button class="btn primary" data-cda="hit">Hit <kbd>H</kbd></button><button class="btn" data-cda="stand">Stand <kbd>S</kbd></button>${m.hand.length === 2 && m.bank >= m.bet ? '<button class="btn" data-cda="double">Double <kbd>D</kbd></button>' : ''}</div>`;
      else if (G.phase === 'done') h += `<div class="cdacts"><button class="btn primary" id="cdnext">Next hand</button><button class="btn" id="cdleave">Leave the table</button></div>`;
      else h += `<div class="cdacts muted">${busy ? esc(G.seats[G.turn].name) + ' is thinking…' : '…'}</div>`;
    } else {
      const pot = G.seats.reduce((a, s) => a + s.total, 0);
      h += `<div class="cdrow"><span class="cdwho">Table · pot ${o.ui.fmt(pot)}</span><span class="cdcards">${G.board.map(c => cardHTML(c)).join('') || '<span class="muted">no cards yet</span>'}</span></div>`;
      h += G.seats.map((s, i) => { const show = !s.npc || (G.phase === 'done' && (s.state === 'in' || s.state === 'allin') && G.seats.filter(x => x.state === 'in' || x.state === 'allin').length > 1); return `<div class="cdrow${G.turn === i && G.phase === 'play' ? ' on' : ''}${s.state === 'fold' || s.state === 'out' ? ' gone' : ''}"><span class="cdwho">${i === G.button ? '<span title="dealer button" aria-label="dealer button">Ⓓ</span> ' : ''}${esc(s.name)}<small> · ${o.ui.fmt(s.bank)}${s.in ? ' · in ' + o.ui.fmt(s.in) : ''}${s.state === 'fold' ? ' · folded' : s.state === 'allin' ? ' · all in' : s.state === 'out' ? ' · out' : ''}${s.won ? ' · ★ won ' + o.ui.fmt(s.won) + (s.score ? ' (' + K.HANDN[s.score[0]] + ')' : '') : ''}</small>${tells[s.id] ? `<em class="cdtell">${esc(tells[s.id])}</em>` : ''}</span><span class="cdcards">${s.hole.map(c => cardHTML(c, !show)).join('')}</span></div>`; }).join('');
      if (myTurn()) { const call = K.heToCall(G, m), minTo = Math.min(G.bet + G.minRaise, m.in + m.bank);
        h += `<div class="cdacts"><button class="btn" data-cda="fold">Fold <kbd>F</kbd></button><button class="btn primary" data-cda="${call ? 'call' : 'check'}">${call ? 'Call ' + o.ui.fmt(Math.min(call, m.bank)) : 'Check'} <kbd>C</kbd></button>${m.bank > call ? `<label class="row" style="gap:4px">to <input type="number" id="cdraise" min="${minTo}" max="${m.in + m.bank}" value="${minTo}" style="width:80px" inputmode="numeric"></label><button class="btn" data-cda="raise">Raise <kbd>R</kbd></button>` : ''}</div>`; }
      else if (G.phase === 'done') h += `<div class="cdacts"><button class="btn primary" id="cdnext">${G.seats.filter(s => s.bank > 0).length > 1 && m.bank > 0 ? 'Next hand' : 'New table'}</button><button class="btn" id="cdleave">Leave the table</button></div>`;
      else h += `<div class="cdacts muted">${busy ? esc(G.seats[G.turn].name) + ' is thinking…' : '…'}</div>`;
    }
    h += `<div class="cdlog" aria-live="polite">${esc(G.log.slice(-2).join(' '))}</div>`;
    const keep = document.activeElement && el.contains(document.activeElement) ? (document.activeElement.dataset.cda || document.activeElement.id) : null;
    el.innerHTML = h;
    el.querySelectorAll('[data-cda]').forEach(b => b.onclick = () => act(b.dataset.cda, +(el.querySelector('#cdraise') || {}).value || 0));
    const dl = el.querySelector('#cddeal'); if (dl) dl.onclick = () => { const n = +el.querySelector('#cdbet').value; o.lastBet = n; deal(n); };
    const nx = el.querySelector('#cdnext'); if (nx) nx.onclick = () => start();
    const lv = el.querySelector('#cdleave'); if (lv) lv.onclick = () => close();
    if (keep) { const k = el.querySelector(`[data-cda="${keep}"]`) || el.querySelector('#' + keep); if (k) k.focus(); } else { const f = el.querySelector('.cdacts .primary'); if (f && el.contains(document.activeElement) === false && document.activeElement === document.body) f.focus(); }
    if (o.on3d) o.on3d({ kind: o.kind, board: o.kind === 'bj' ? G.dealer.map((c, i) => (i === 1 && G.phase === 'play' ? null : c)) : G.board, seats: G.seats.map(s => ({ id: s.id, n: (o.kind === 'bj' ? s.hand : s.hole).length, state: s.state })) });
  }
  function onKey(e) { if (!G || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return; const k = e.key.toLowerCase(), map = o.kind === 'bj' ? { h: 'hit', s: 'stand', d: 'double' } : { f: 'fold', c: 'c', r: 'raise' };
    const a = map[k]; if (!a || !myTurn()) return; e.preventDefault(); e.stopPropagation(); if (a === 'c') { const m = me(); act(K.heToCall(G, m) ? 'call' : 'check'); } else act(a, +(el.querySelector('#cdraise') || {}).value || 0); }
  root.addEventListener('keydown', onKey, true);
  function close() { clearTimeout(timer); root.removeEventListener('keydown', onKey, true); el.remove(); if (o.onLeave) o.onLeave(G); }
  start(); const f = el.querySelector('#cddeal') || el.querySelector('.cdacts .primary'); if (f) f.focus();
  return { close, state: () => G, act, deal: n => deal(n), next: () => start() };
}
root.CARDUI = { open, cardHTML };
})(typeof window !== 'undefined' ? window : globalThis);
