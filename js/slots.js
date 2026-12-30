/* SPACED: Manifest — the slot machines (v0.223): Classic Space Slots and Brain 'Splosion from the original SPACED, rebalanced
   (data/slots.json). Rules (SLOTS) are pure and seeded. The panel (SLUI): reels that roll and stop one by one (reduce motion:
   they just land), wins outlined (never flashing) and read out line by line. */
(function (root) {
'use strict';
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pick(M, R) { const tot = M.symbols.reduce((a, s) => a + s.weight, 0); let r = R() * tot; for (const s of M.symbols) { r -= s.weight; if (r < 0) return s.id; } return M.symbols[M.symbols.length - 1].id; }
function spin(D, M, seed) { const R = rng(seed); return Array.from({ length: D.reels }, () => Array.from({ length: D.rows }, () => pick(M, R))); }
/* grid[reel][row] → { win (in line bets), lines: [{ line, sym, n, pay }], scatter: { n, free, payX } } */
function score(D, M, grid) { const S = id => M.symbols.find(s => s.id === id), out = { win: 0, lines: [], scatter: null };
  D.lines.forEach((L, li) => { const syms = L.map((row, reel) => grid[reel][row]); let base = syms.find(id => !S(id).wild); if (!base) base = M.symbols.filter(s => s.pay).sort((a, b) => b.pay[5] - a.pay[5])[0].id; const B = S(base); if (B.scatter || !B.pay) return;
    let n = 0; for (const id of syms) { if (id === base || S(id).wild) n++; else break; } const pay = B.pay[n] || 0; if (pay) { out.win += pay; out.lines.push({ line: li, sym: base, n, pay, cells: L.slice(0, n).map((row, reel) => [reel, row]) }); } });
  const sc = M.symbols.find(s => s.scatter); if (sc) { const cells = []; grid.forEach((col, reel) => col.forEach((id, row) => { if (id === sc.id) cells.push([reel, row]); })); if (cells.length >= 3) out.scatter = { n: cells.length, free: sc.free || 0, payX: sc.payX || 0, cells }; }
  return out; }
/* what a machine returns on average (for the balance test and the Builder) */
function rtp(D, M, n, seed) { let paid = 0, bet = 0, free = 0; const lines = D.lines.length;
  for (let i = 0; i < n; i++) { const isFree = free > 0; if (isFree) free--; else bet += lines; const r = score(D, M, spin(D, M, (seed || 1) * 100003 + i)); paid += r.win; if (r.scatter) { free += r.scatter.free; paid += r.scatter.payX * lines; } }
  return paid / bet; }
const SLOTS = { spin, score, rtp, rng };

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => typeof document !== 'undefined' && (document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
function open(o) {   // o: { host, D (slots.json), bank(), pay(n) → '' or why not, win(n), seed, ui: { announce, sound, toast, fmt }, onSpin(r, bet), onLeave() }
  const D = o.D, el = document.createElement('div'); el.className = 'cdpanel slpanel'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Slot machine'); o.host.appendChild(el);
  let bigWin = false; let M = D.machines[0], bet = D.bets[0], seed = o.seed >>> 0, grid = spin(D, M, seed + 1), res = null, spinning = false, free = 0, alive = true, tmr = [], msg = '', SHOW3 = null, spinN = 0, sp3 = null, lastWon = 0;
  const fmt = o.ui.fmt || (n => n + ' cr'), S = id => M.symbols.find(s => s.id === id);
  const lit = () => { const L = new Set(); if (res) { for (const w of res.lines) for (const [a, b] of w.cells) L.add(a + ':' + b); if (res.scatter) for (const [a, b] of res.scatter.cells) L.add(a + ':' + b); } return L; };
  function go() { if (spinning) return; const cost = bet * D.lines.length; if (!free) { const er = o.pay(cost); if (er) return o.ui.toast(er); } else free--;
    seed = (seed * 1103515245 + 12345) >>> 0; const g = spin(D, M, seed); res = null; bigWin = false; spinning = true; o.ui.sound('click'); draw(); const in3 = SHOW3 && SHOW3.looking(), four = in3 && !calm() && (!o.ui.cuts || o.ui.cuts()) && close4(g) ? 1000 : 0, stopAt = k => calm() ? 0 : in3 ? 900 + k * 380 + (k === 4 ? four : 0) : 450 + k * 260;
    sp3 = { id: ++spinN, grid: g, stops: Array.from({ length: D.reels }, (_, k) => stopAt(k)), hold: four }; push3();
    const roll = () => { if (!alive || !spinning) return; if (!calm()) { grid = grid.map((col, k) => el.dataset['stop' + k] ? col : col.map(() => M.symbols[Math.floor(Math.random() * M.symbols.length)].id)); drawReels(); tmr.push(setTimeout(roll, 70)); } };
    for (let k = 0; k < D.reels; k++) tmr.push(setTimeout(() => { el.dataset['stop' + k] = '1'; grid[k] = g[k]; drawReels(); if (k === D.reels - 1) finish(g, cost); }, stopAt(k)));
    roll(); }
  /* the last reel takes its time when it matters: two bonus symbols up, or four in a row already on a line. The result was set before the reels moved */
  function close4(g) { const sc = M.symbols.find(x => x.scatter), n = sc ? g.slice(0, 4).flat().filter(id => id === sc.id).length : 0; return n >= 2 || score(D, M, g).lines.some(w => w.n >= 4); }
  function push3() { if (!o.on3d) return; const res3 = o.on3d({ M, D, grid, spin: spinning ? sp3 : null, res: spinning ? null : res, won: spinning ? 0 : lastWon, cost: bet * D.lines.length, bank: o.bank(), free, go, fmt }), was = SHOW3; SHOW3 = res3 && res3.looking ? res3 : null; if (!was !== !SHOW3) draw(); }
  function finish(g, cost) { for (let k = 0; k < D.reels; k++) delete el.dataset['stop' + k]; tmr.forEach(clearTimeout); tmr = []; grid = g; res = score(D, M, g); spinning = false;
    let won = res.win * bet; if (res.scatter) { won += res.scatter.payX * cost; free += res.scatter.free; } lastWon = won; if (won) o.win(won); bigWin = won >= cost * 5;   // v0.232: a big win gets the coin shower
    const parts = res.lines.map(w => `${w.n} ${S(w.sym).name}${w.n > 1 ? 's' : ''} on line ${w.line + 1}: ${fmt(w.pay * bet)}`); if (res.scatter) parts.push(res.scatter.n + ' ' + S(M.symbols.find(s => s.scatter).id).name + 's: ' + (res.scatter.free ? res.scatter.free + ' free spins' : fmt(res.scatter.payX * cost)));
    msg = won ? '🎉 You win ' + fmt(won) + '. ' + parts.join(' · ') : (res.scatter ? parts.join(' · ') : 'No win.') + (free ? ' ' + free + ' free spin' + (free === 1 ? '' : 's') + ' left.' : '');
    o.ui.announce(grid.map((col, k) => 'Reel ' + (k + 1) + ': ' + col.map(id => S(id).name).join(', ')).join('. ') + '. ' + msg); o.ui.sound(won >= cost * 5 ? 'cheer' : won ? 'chime' : 'click'); if (o.onSpin) o.onSpin(res, won, free ? 0 : cost); draw(); }
  function drawReels() { const box = el.querySelector('.slreels'); if (!box) return; const L = lit();
    box.innerHTML = grid.map((col, k) => `<div class="slreel">${col.map((id, r) => { const s = S(id); return `<div class="slcell${L.has(k + ':' + r) ? ' on' : ''}" style="color:${s.color}" title="${esc(s.name)}"><span class="slg">${esc(s.glyph)}</span><span class="sln">${esc(s.name)}</span></div>`; }).join('')}</div>`).join(''); }
  function draw() { if (!alive) return;
    const in3 = SHOW3 && SHOW3.looking(); el.innerHTML = `<div class="row" style="gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap"><strong>🎰 ${esc(M.label)}</strong>${SHOW3 ? `<span class="cdview"><button class="btn small" id="cdlook" aria-pressed="${in3}">🎥 ${in3 ? 'At the machine' : 'Looking round'}</button>${o.ui.cuts ? `<button class="btn small" id="cdcuts" aria-pressed="${o.ui.cuts()}">Action shots: ${o.ui.cuts() ? 'on' : 'off'}</button>` : ''}</span>` : ''}<span>${fmt(o.bank())}</span><button class="btn small" id="slx" aria-label="Leave the machine">✕ Leave</button></div>
      <div class="pal" role="group" aria-label="Which machine" style="margin:4px 0">${D.machines.map((m, i) => `<button aria-pressed="${m === M}" data-slm="${i}"${spinning ? ' disabled' : ''}>${esc(m.label)}</button>`).join('')}</div>
      <p class="muted small" style="margin:0 0 4px">${esc(M.about)}</p>${in3 ? '<p class="small muted" style="margin:0 0 4px">Tap the machine to spin, or use the button.</p>' : ''}<div class="slcab th-${esc(M.id)}${res && (res.win || res.scatter) ? ' won' : ''}${bigWin ? ' big' : ''}"${in3 ? ' hidden' : ''}><div class="slmarq" aria-hidden="true">${'<i></i>'.repeat(18)}</div><div class="slreels" aria-hidden="true"></div><div class="slmarq" aria-hidden="true">${'<i></i>'.repeat(18)}</div>${bigWin && !calm() ? '<div class="slcoins" aria-hidden="true">' + Array.from({ length: 26 }, (_, i) => `<b style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.12}s">🪙</b>`).join('') + '</div>' : ''}</div>
      <p class="small" role="status" style="margin:6px 0">${esc(msg || 'Nine lines. Line bet × 9 per spin.')}</p>
      <div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><span>Line bet</span><span class="pal rlseg" role="group" aria-label="Line bet">${D.bets.map(b => `<button data-slbet="${b}" aria-pressed="${b === bet}"${spinning ? ' disabled' : ''}>${fmt(b)} <small>(${fmt(b * D.lines.length)} a spin)</small></button>`).join('')}</span><button class="btn primary" id="slgo"${spinning ? ' disabled' : ''}>${free ? 'Free spin (' + free + ')' : 'Spin'}</button></div>
      <details class="small"><summary>What pays</summary><ul class="plain">${M.symbols.map(s => `<li><span style="color:${s.color}">${esc(s.glyph)}</span> ${esc(s.name)}: ${s.wild ? 'stands in for anything but ' + esc(M.symbols.find(x => x.scatter).name) : s.scatter ? '3 or more anywhere: ' + (s.free ? s.free + ' free spins' : s.payX + '× your bet') : s.pay.slice(3).map((p, i) => (i + 3) + ' in a row ' + p + '×').join(', ')}</li>`).join('')}</ul></details>`;
    drawReels(); el.querySelector('#slx').onclick = close; el.querySelector('#slgo').onclick = go; el.querySelectorAll('[data-slbet]').forEach(b => b.onclick = () => { bet = +b.dataset.slbet; draw(); });
    { const a = el.querySelector('#cdlook'), b = el.querySelector('#cdcuts'); if (a) a.onclick = () => { SHOW3.view(!SHOW3.looking()); draw(); }; if (b) b.onclick = () => { o.ui.cuts(!o.ui.cuts()); draw(); }; }
    el.querySelectorAll('[data-slm]').forEach(b => b.onclick = () => { M = D.machines[+b.dataset.slm]; free = 0; res = null; msg = ''; grid = spin(D, M, seed + 7); draw(); }); if (!push3.busy) { push3.busy = true; push3(); push3.busy = false; } }
  function close() { if (!alive) return; alive = false; tmr.forEach(clearTimeout); el.remove(); if (o.on3d) o.on3d(null); if (o.onLeave) o.onLeave(); }
  draw(); const f = el.querySelector('#slgo'); if (f) f.focus();
  return { close, spin: go, state: () => ({ spinning, free, last: res ? res.win : null }) };
}
root.SLOTS = SLOTS; root.SLUI = { open };
if (typeof module !== 'undefined') module.exports = SLOTS;
})(typeof window !== 'undefined' ? window : globalThis);
