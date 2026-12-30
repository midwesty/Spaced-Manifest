/* SPACED: Manifest — roulette (v0.221). One zero, the usual bets. Rules (ROUL) are pure and seeded so a fleet table can share
   just the seed; the panel (RLUI) sits on top of the Game Room like the card games: bets as buttons (every one also says its
   odds), a wheel that spins (or just shows the number with reduce motion), and the crew at the table betting their own way. */
(function (root) {
'use strict';
const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const colour = n => n === 0 ? 'green' : REDS.includes(n) ? 'red' : 'black';
const BETS = {   // id → { label, pays (to 1), wins(n) }
  red: { label: 'Red', pays: 1, wins: n => colour(n) === 'red' }, black: { label: 'Black', pays: 1, wins: n => colour(n) === 'black' },
  odd: { label: 'Odd', pays: 1, wins: n => n > 0 && n % 2 === 1 }, even: { label: 'Even', pays: 1, wins: n => n > 0 && n % 2 === 0 },
  low: { label: '1 to 18', pays: 1, wins: n => n >= 1 && n <= 18 }, high: { label: '19 to 36', pays: 1, wins: n => n >= 19 },
  d1: { label: '1st dozen (1–12)', pays: 2, wins: n => n >= 1 && n <= 12 }, d2: { label: '2nd dozen (13–24)', pays: 2, wins: n => n >= 13 && n <= 24 }, d3: { label: '3rd dozen (25–36)', pays: 2, wins: n => n >= 25 },
  c1: { label: 'Column 1 (1, 4, 7…)', pays: 2, wins: n => n > 0 && n % 3 === 1 }, c2: { label: 'Column 2 (2, 5, 8…)', pays: 2, wins: n => n > 0 && n % 3 === 2 }, c3: { label: 'Column 3 (3, 6, 9…)', pays: 2, wins: n => n > 0 && n % 3 === 0 } };
const betOk = id => typeof id === 'string' && (Object.prototype.hasOwnProperty.call(BETS, id) || (/^n\d{1,2}$/.test(id) && +id.slice(1) <= 36));
const betInfo = id => /^n\d+$/.test(id) ? { label: 'Number ' + id.slice(1), pays: 35, wins: n => n === +id.slice(1) } : BETS[id];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function spin(seed) { const R = rng(seed); return WHEEL[Math.floor(R() * 37)]; }
/* bets: [{ who, bet, amt }] → { n, colour, res: { who: net change }, house (what the house made; negative when it pays out), lines } */
function settle(n, bets) { const res = {}; let house = 0; const lines = [];
  for (const b of bets) { const I = betInfo(b.bet); if (!I) continue; const d = I.wins(n) ? b.amt * I.pays : -b.amt; res[b.who] = (res[b.who] || 0) + d; house -= d; }
  return { n, colour: colour(n), res, house, lines }; }
/* the crew bet their own way: careful ones on even-money, bold ones on dozens and numbers */
function npcBets(t, bank, R, min, max) { if (bank < min) return []; const risk = (t && t.risk != null ? t.risk : 50) / 100, hooked = (t && t.hooked) || 0;
  const amt = Math.max(min, Math.min(max, bank, Math.round(min * (1 + risk * 3 + hooked / 25) * (0.6 + R())))), out = [];
  const pickEven = () => ['red', 'black', 'odd', 'even', 'low', 'high'][Math.floor(R() * 6)];
  if (R() < 0.55 - risk * 0.3) out.push({ bet: pickEven(), amt }); else if (R() < 0.6) out.push({ bet: ['d1', 'd2', 'd3', 'c1', 'c2', 'c3'][Math.floor(R() * 6)], amt }); else out.push({ bet: 'n' + Math.floor(R() * 37), amt: Math.max(min, Math.round(amt / 2)) });
  if (risk > 0.6 && R() < 0.4 && bank > amt * 3) out.push({ bet: 'n' + Math.floor(R() * 37), amt: min });
  return out; }
const ROUL = { REDS, WHEEL, BETS, colour, betInfo, spin, settle, npcBets, rng };

/* the panel */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => typeof document !== 'undefined' && (document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
const SHAPE = { red: '◆', black: '■', green: '●' };
function open(o) {   // o: { host, me: { id, name, bank }, npcs: [{ id, name, bank, t }], min, max, seed, croupier, ui: { announce, sound, toast, fmt }, onSpin(result, bets), onLeave() }
  const el = document.createElement('div'); el.className = 'cdpanel rlpanel'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Roulette'); o.host.appendChild(el);
  const fmt = o.ui.fmt || (n => n + ' cr'), R = rng(o.seed ^ 0x5bd1e995); let seed = o.seed >>> 0, bets = [], chip = o.min, spinning = false, last = [], ang = 0, num = null, alive = true, raf = 0, SHOW3 = null, spinN = 0, spinId = 0, lastR = null, skip = false;
  const banks = { [o.me.id]: o.me.bank }; for (const n of o.npcs) banks[n.id] = n.bank;
  const myBets = () => bets.filter(b => b.who === o.me.id), staked = () => myBets().reduce((a, b) => a + b.amt, 0);
  function place(bet) { if (spinning) return; if (banks[o.me.id] - staked() < chip) return o.ui.toast('Not enough credits for that chip.'); const ex = bets.find(b => b.who === o.me.id && b.bet === bet); if (ex) ex.amt += chip; else bets.push({ who: o.me.id, bet, amt: chip }); sendBets(); o.ui.sound('click'); o.ui.announce(fmt(chip) + ' on ' + betInfo(bet).label + '. ' + fmt(staked()) + ' down in all.'); draw(); }
  let round = o.startRound || 1; const sendBets = () => { if (o.remote) o.remote.send(myBets().map(b => ({ bet: b.bet, amt: b.amt })), round); };   // v0.239: at a fleetmate's wheel, our bets go to them; they spin
  const rname = id => id === o.me.id ? 'You' : (o.npcs.find(x => x.id === id) || {}).name || (o.names && o.names[id]) || 'A fleetmate';
  function doSpin() { if (spinning || o.remote) return; if (!myBets().length && !confirmNone) { confirmNone = true; o.ui.toast('No bets from you this spin. Press Spin again to watch.'); return; } confirmNone = false;
    for (const n of o.npcs) { if (banks[n.id] < o.min) continue; for (const b of npcBets(n.t, banks[n.id], R, o.min, o.max)) bets.push({ who: n.id, bet: b.bet, amt: b.amt }); }
    for (const rb of o.remoteBets ? o.remoteBets(round) : []) { if (rb && rb.who && (betOk(rb.bet))) bets.push({ who: rb.who, bet: rb.bet, amt: Math.max(o.min, Math.min(o.max, Math.round(+rb.amt || 0))) }); }
    seed = (seed * 1103515245 + 12345) >>> 0; const n = spin(seed), res = settle(n, bets); if (o.onRound) o.onRound(round, n); spinAnim(n, res); }
  function spinAnim(n, res) { spinning = true; o.ui.sound('confirm'); o.ui.announce((o.croupier || 'The croupier') + ' spins. No more bets.'); if (o.onSay) o.onSay('No more bets!'); draw();
    const long = SHOW3 && SHOW3.looking() && (!o.ui.cuts || o.ui.cuts()), T3 = calm() ? 1 : long ? 5600 : 3200; spinId = ++spinN; skip = false; push3({ n, dur: T3, id: spinId }); const target = WHEEL.indexOf(n) / 37 * Math.PI * 2, t0 = performance.now(), dur = calm() ? 0 : T3, a0 = ang % (Math.PI * 2), a1 = Math.PI * 2 * 5 + target;
    const step = now => { if (!alive) return; const k = dur && !skip ? Math.min(1, (now - t0) / dur) : 1; ang = a0 + (a1 - a0) * (1 - Math.pow(1 - k, 3)); drawWheel(); if (k < 1) raf = requestAnimationFrame(step); else done(n, res); }; raf = requestAnimationFrame(step); }
  let confirmNone = false;
  /* v0.364: the table in the room (js/wheelshow.js). It's told what's on the layout; taps on it come back through place() */
  function push3(spin) { if (!o.on3d) return; const res = o.on3d({ kind: 'rl', me: o.me.id, seats: [{ id: o.me.id }].concat(o.npcs.map(x => ({ id: x.id, name: x.name }))), bets: bets.map(b => Object.assign({}, b)), open: !spinning, place, spin: (push3.last = spin || null), last: lastR }); const was = SHOW3; SHOW3 = res && res.looking ? res : null; if (!was !== !SHOW3) draw(); }
  const seg = (id, list, cur, f) => `<span class="pal rlseg" role="group" aria-label="${id}">${list.map(v => `<button data-rl${id}="${v}" aria-pressed="${v === cur}"${spinning ? ' disabled' : ''}>${f(v)}</button>`).join('')}</span>`, openD = k => { try { const v = localStorage.getItem('sm-rl' + k); return v == null ? k === 'b' && !(SHOW3 && root.innerWidth >= 1000) : v === '1'; } catch (e) { return true; } };
  function done(n, res) { num = n; for (const k in res.res) banks[k] = (banks[k] || 0) + res.res[k]; const who = rname;
    last = [`<strong>${n} ${SHAPE[res.colour]} ${res.colour}</strong>`].concat(Object.keys(res.res).map(k => `${esc(who(k))} ${res.res[k] === 0 ? 'break' + (k === o.me.id ? '' : 's') + ' even' : res.res[k] > 0 ? 'win' + (k === o.me.id ? '' : 's') + ' ' + fmt(res.res[k]) : 'lose' + (k === o.me.id ? '' : 's') + ' ' + fmt(-res.res[k])}`));
    o.ui.announce(n + ', ' + res.colour + '. ' + (res.res[o.me.id] != null ? (res.res[o.me.id] === 0 ? 'You break even.' : res.res[o.me.id] > 0 ? 'You win ' + fmt(res.res[o.me.id]) : 'You lose ' + fmt(-res.res[o.me.id])) : ''));
    if (o.onSay) o.onSay(n + ', ' + res.colour + '.' + (res.res[o.me.id] > 0 ? ' A winner!' : '')); o.ui.sound(res.res[o.me.id] > 0 ? 'cheer' : 'click'); if (o.onSpin) o.onSpin(res, bets.slice()); lastR = { id: spinId, n, bets: bets.slice(), res: res.res }; bets = []; spinning = false; round++; sendBets(); draw(); }
  function remoteSpin(r, n) { if (!o.remote || spinning || r < round) return false; if (r > round) { round = r; if (myBets().length) o.ui.toast('Your bets missed that spin; they’re back in your pocket.'); bets = []; } const res = settle(n, myBets()); spinAnim(n, res); return true; }   // the runner spun: our own bets settle here
  let cv = null;
  function drawWheel() { if (!cv) return; const x = cv.getContext('2d'), W = cv.width, c = W / 2, r = c - 4; x.clearRect(0, 0, W, W);
    for (let i = 0; i < 37; i++) { const a = -Math.PI / 2 + (i / 37) * Math.PI * 2 - ang, a2 = a + Math.PI * 2 / 37, n = WHEEL[i]; x.beginPath(); x.moveTo(c, c); x.arc(c, c, r, a, a2); x.closePath(); x.fillStyle = n === 0 ? '#1f8a3a' : colour(n) === 'red' ? '#b02020' : '#151515'; x.fill(); x.strokeStyle = '#c8a24a'; x.lineWidth = 1; x.stroke();
      const m = (a + a2) / 2; x.save(); x.translate(c + Math.cos(m) * r * 0.82, c + Math.sin(m) * r * 0.82); x.rotate(m + Math.PI / 2); x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(W / 22) + 'px sans-serif'; x.textAlign = 'center'; x.fillText(String(n), 0, 4); x.restore(); }
    x.beginPath(); x.arc(c, c, r * 0.55, 0, 7); x.fillStyle = '#3a2416'; x.fill(); x.fillStyle = '#f0e6c8'; x.beginPath(); x.moveTo(c, 2); x.lineTo(c - 7, -8 + 14); x.lineTo(c + 7, 6); x.fill();
    if (num != null && !spinning) { x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(W / 7) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(num), c, c); } }
  function draw() { if (!alive) return; const B = (id, extra) => { const mine = bets.find(b => b.who === o.me.id && b.bet === id); return `<button class="btn small${mine ? ' primary' : ''}" data-rlb="${id}"${spinning ? ' disabled' : ''}>${extra || ''}${esc(betInfo(id).label)} <span class="muted">${betInfo(id).pays}:1</span>${mine ? ' · ' + fmt(mine.amt) : ''}</button>`; };
    el.innerHTML = `<div class="row" style="gap:8px;align-items:center;justify-content:space-between"><strong>🎡 Roulette</strong>${SHOW3 ? `<span class="cdview"><button class="btn small" id="cdlook" aria-pressed="${SHOW3.looking()}">🎥 ${SHOW3.looking() ? 'At the table' : 'Looking round'}</button>${o.ui.cuts ? `<button class="btn small" id="cdcuts" aria-pressed="${o.ui.cuts()}">Action shots: ${o.ui.cuts() ? 'on' : 'off'}</button>` : ''}</span>` : ''}<span>You have ${fmt(banks[o.me.id] - staked())}${staked() ? ' (' + fmt(staked()) + ' down)' : ''}</span><button class="btn small" id="rlx">✕ Leave the table</button></div>
      <div class="rlwrap">${SHOW3 && SHOW3.looking() ? '' : '<canvas width="220" height="220" class="rlwheel" aria-hidden="true"></canvas>'}<div class="rlbets">
        ${SHOW3 && SHOW3.looking() ? '<p class="small muted" style="margin:0 0 4px">Tap the table to put a chip down, or use the buttons.</p>' : ''}<details class="rldet" data-k="b"${openD('b') ? ' open' : ''}><summary>Bets, as buttons</summary>
        <div class="row" style="gap:4px;flex-wrap:wrap">${B('red', '◆ ')}${B('black', '■ ')}${B('odd')}${B('even')}${B('low')}${B('high')}</div>
        <div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${B('d1')}${B('d2')}${B('d3')}</div><div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${B('c1')}${B('c2')}${B('c3')}</div>
        </details><details class="rldet" data-k="n"${openD('n') ? ' open' : ''}><summary>Single numbers (35 to 1)</summary><div class="rlnums">${Array.from({ length: 37 }, (_, i) => { const mine = bets.find(b => b.who === o.me.id && b.bet === 'n' + i); return `<button class="rln ${colour(i)}${mine ? ' on' : ''}" data-rlb="n${i}" aria-label="${i} ${colour(i)}${mine ? ', ' + fmt(mine.amt) + ' down' : ''}"${spinning ? ' disabled' : ''}>${i}<small>${SHAPE[colour(i)]}</small></button>`; }).join('')}</div></details>
        ${myBets().length ? `<p class="small" style="margin:4px 0 0">Your bets: ${myBets().map(b => esc(betInfo(b.bet).label) + ' ' + fmt(b.amt)).join(' · ')}</p>` : ''}
        <div class="row" style="gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap"><span>Chip</span>${seg('chip', [o.min, o.min * 2, o.min * 5, o.max].filter((v, i, a) => v <= o.max && a.indexOf(v) === i), chip, fmt)}
          <button class="btn small" id="rlclear"${spinning || !myBets().length ? ' disabled' : ''}>Take my bets back</button>${o.remote ? `<span class="muted small">${spinning ? 'Spinning…' : esc(o.remote.runnerName || 'The host') + ' spins'}</span>` : `<button class="btn primary" id="rlspin"${spinning ? ' disabled' : ''}>${spinning ? 'Spinning…' : 'Spin'}</button>`}${spinning && !calm() ? '<button class="btn small" id="rlskip">Show me now</button>' : ''}</div></div></div>
      <p class="small" aria-live="polite" style="margin:6px 0 0">${last.join(' · ') || 'Place your bets, then spin. The crew at the table bet too.'}</p>
      <p class="muted small" style="margin:2px 0 0">${o.npcs.map(n => esc(n.name) + ' ' + fmt(banks[n.id])).join(' · ')}</p>`;
    cv = el.querySelector('canvas'); drawWheel();
    el.querySelectorAll('[data-rlb]').forEach(b => b.onclick = () => place(b.dataset.rlb));
    el.querySelectorAll('[data-rlchip]').forEach(b => b.onclick = () => { chip = +b.dataset.rlchip; draw(); }); el.querySelectorAll('.rldet').forEach(d => d.ontoggle = () => { try { localStorage.setItem('sm-rl' + d.dataset.k, d.open ? '1' : '0'); } catch (e) {} });
    { const a = el.querySelector('#cdlook'), b = el.querySelector('#cdcuts'), c = el.querySelector('#rlskip'); if (a) a.onclick = () => { SHOW3.view(!SHOW3.looking()); draw(); }; if (b) b.onclick = () => { o.ui.cuts(!o.ui.cuts()); draw(); }; if (c) c.onclick = () => { skip = true; if (SHOW3) SHOW3.skip(); }; }
    el.querySelector('#rlclear').onclick = () => { bets = bets.filter(b => b.who !== o.me.id); sendBets(); draw(); };
    const sp = el.querySelector('#rlspin'); if (sp) sp.onclick = doSpin; el.querySelector('#rlx').onclick = close; if (!push3.busy) { push3.busy = true; push3(spinning ? push3.last : null); push3.busy = false; } }
  function close() { if (!alive) return; alive = false; cancelAnimationFrame(raf); el.remove(); if (o.on3d) o.on3d(null); if (o.onLeave) o.onLeave(); }
  draw(); if (o.onSay) o.onSay('Place your bets.'); const f = el.querySelector('#rlspin'); if (f) f.focus();
  return { close, place, spin: doSpin, remoteSpin, banks, round: () => round, state: () => ({ spinning, num, bets: bets.length, round }) };
}
root.ROUL = ROUL; root.RLUI = { open };
if (typeof module !== 'undefined') module.exports = ROUL;
})(typeof window !== 'undefined' ? window : globalThis);
