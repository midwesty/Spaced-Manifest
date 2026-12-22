/* SPACED: Manifest — the money breakdown (v0.275): where every credit came from and went, and the captain's pay. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { CR, D, UI, closeSheet, esc, isWide, openPerson, openSheet, renderAll, tip, toast } from '../ui.js';
export { initMoney, openMoney };
/* ---------- v0.275: the money breakdown: where every credit came from and went, for the ship, the captain and the crew ---------- */
const MNY = { pot: 'ship', per: 'week', sel: null, table: false };
const MPER = [['day', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['life', 'Lifetime']];
function moneyGo(go) {   // Take me there
  const T = { credits: ['crew', 'crewSeg', 'economy'], colonies: ['missions', 'spaceSeg', 'colonies'], map: ['missions', 'spaceSeg', 'map'], market: ['missions', 'spaceSeg', 'map'], villages: ['missions', 'spaceSeg', 'map'],
    calls: ['missions', 'spaceSeg', 'missions'], jobs: ['missions', 'spaceSeg', 'missions'], fleetops: ['ship', null, null], fleet: ['missions', 'spaceSeg', 'comms'], animals: ['crew', 'crewSeg', 'animals'], robotics: ['crew', 'crewSeg', 'automachs'],
    pit: ['crew', 'crewSeg', 'automachs'], politics: ['crew', 'crewSeg', 'council'], captives: ['crew', 'crewSeg', 'authority'], gameroom: ['ship', null, null], hullrun: ['ship', null, null], leases: ['missions', 'spaceSeg', 'map'],
    company: ['missions', 'spaceSeg', 'map'], exchange: ['missions', 'spaceSeg', 'map'], fronts: ['missions', 'spaceSeg', 'map'] }[go];
  if (!T) return; closeSheet(true); UI.tab = T[0]; if (T[1]) UI[T[1]] = T[2]; renderAll(); window.scrollTo(0, 0); }
function openMoney(pot) {
  if (!SIM.moneyReport || !D.money) return toast('The money breakdown is switched off.'); if (pot) MNY.pot = pot; MNY.sel = null;
  openSheet('<div id="mnyroot"></div>', sh => { tip('panel:money'); const box = sh.closest('.sheet') || sh.querySelector('.sheet'); if (box) { box.classList.add('mnysheet'); box.classList.toggle('ibwide', isWide()); } moneyRender(); });
}
function moneyBars(rows, key, tot, color, shape) {   // a sorted list of streams with a bar each (labels always, colour + shape for legit/shady)
  if (!rows.length) return '<p class="muted" style="font-size:.86rem;margin:2px 0">Nothing yet.</p>'; const mx = Math.max(1, ...rows.map(r => r[key]));
  return `<ul class="mnybars">${rows.map(r => { const lab = r.cat[key] || r.cat.in || r.cat.out || r.k, pct = tot ? Math.round(r[key] / tot * 100) : 0;
    return `<li><button class="linkish mnyrow${MNY.sel === r.k ? ' on' : ''}" data-mnysel="${esc(r.k)}" aria-label="${esc(lab + ': ' + CR(r[key]) + ', ' + pct + '% of the total' + (r.cat.shady ? ', shady' : ''))}"><span class="mnylab"><span aria-hidden="true">${r.cat.icon || '•'}</span> ${esc(lab)} ${r.cat.shady ? '<span class="mnyshady" title="Shady">◆</span>' : '<span class="mnylegit" title="Legit">⚖</span>'}</span><span class="mnyamt">${CR(r[key])} <span class="muted">${pct}%</span></span><span class="mnybar" aria-hidden="true"><span style="width:${Math.max(2, r[key] / mx * 100)}%;background:${r.cat.shady ? '#c77dff' : color}"></span></span></button></li>`; }).join('')}</ul>`; }
function moneyChart(R) {   // weekly in (up) and out (down) bars, the balance as a line; a table version beside it
  const W = R.weeks; if (!W.length) return '<p class="muted">The chart fills in week by week from today.</p>';
  if (MNY.table) return `<table class="mnytbl"><caption class="sr-only">Money in and out by week</caption><thead><tr><th>Week from day</th><th>In</th><th>Out</th><th>Net</th>${R.pot !== 'crew' ? '<th>Balance</th>' : ''}</tr></thead><tbody>${W.slice().reverse().map(w => `<tr><td>${w.w * 7}</td><td>${CR(w.in)}</td><td>${CR(w.out)}</td><td>${(w.in - w.out >= 0 ? '+' : '−') + CR(Math.abs(w.in - w.out))}</td>${R.pot !== 'crew' ? `<td>${w.bal == null ? '—' : CR(w.bal)}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  const w = 460, h = 190, mid = 105, n = W.length, bw = Math.max(4, Math.min(26, (w - 40) / n - 4)), mx = Math.max(1, ...W.map(x => Math.max(x.in, x.out))), sc = v => v / mx * 90, x = i => 30 + i * ((w - 40) / n) + ((w - 40) / n - bw) / 2;
  const bals = W.map((q, i) => q.bal == null ? null : [x(i) + bw / 2, q.bal]).filter(Boolean), bmx = Math.max(1, ...bals.map(b => Math.abs(b[1]))), by = v => mid - v / bmx * 95;
  const best = W.reduce((a, q) => q.in - q.out > a.in - a.out ? q : a, W[0]), net = W.reduce((a, q) => a + q.in - q.out, 0);
  const lbl = `Money in and out over the last ${n} week${n === 1 ? '' : 's'}: in ${CR(W.reduce((a, q) => a + q.in, 0))}, out ${CR(W.reduce((a, q) => a + q.out, 0))}, net ${net >= 0 ? 'up' : 'down'} ${CR(Math.abs(net))}. Best week from day ${best.w * 7}.`;
  return `<svg class="mnychart" viewBox="0 0 ${w} ${h + 22}" role="img" aria-label="${esc(lbl)}">
    <line x1="24" x2="${w}" y1="${mid}" y2="${mid}" stroke="#ffffff40"/><text x="0" y="${mid - 78}" font-size="14" fill="#8fd18f">▲ in</text><text x="0" y="${mid + 88}" font-size="14" fill="#ff8a7a">▼ out</text>
    ${W.map((q, i) => `<rect x="${x(i).toFixed(1)}" y="${(mid - sc(q.in)).toFixed(1)}" width="${bw.toFixed(1)}" height="${sc(q.in).toFixed(1)}" fill="#5fbf6f"><title>From day ${q.w * 7}: in ${CR(q.in)}</title></rect><rect x="${x(i).toFixed(1)}" y="${mid}" width="${bw.toFixed(1)}" height="${sc(q.out).toFixed(1)}" fill="#e2705f" opacity=".85"><title>From day ${q.w * 7}: out ${CR(q.out)}</title></rect>`).join('')}
    ${bals.length > 1 ? `<polyline fill="none" stroke="#f0b44c" stroke-width="2.5" stroke-dasharray="6 3" points="${bals.map(b => b[0].toFixed(1) + ',' + by(b[1]).toFixed(1)).join(' ')}"/>` : ''}
    <text x="30" y="${h + 16}" font-size="13" fill="#ffffffb0">day ${W[0].w * 7}</text><text x="${w}" y="${h + 16}" font-size="13" fill="#ffffffb0" text-anchor="end">this week</text></svg>
    <p class="muted mnykey" style="font-size:.8rem;margin:2px 0 0"><span style="color:#5fbf6f">■</span> in · <span style="color:#e2705f">■</span> out${bals.length > 1 ? ' · <span style="color:#f0b44c">╌</span> balance' : ''}${R.shadyIn || R.shadyOut ? ' · <span style="color:#c77dff">◆</span> shady (in the lists)' : ''}</p>`; }
function moneyRender() {
  const root = document.getElementById('mnyroot'); if (!root) return; const pot = MNY.pot, R = SIM.moneyReport(pot, MNY.per), wide = isWide(), sinceTxt = 'Kept since day ' + R.since + (R.since > 0 ? ' (when this screen arrived)' : '') + '.';
  const ins = R.rows.filter(r => r.in > 0).sort((a, b) => b.in - a.in), outs = R.rows.filter(r => r.out > 0).sort((a, b) => b.out - a.out), net = R.inTotal - R.outTotal;
  const groups = D.money.groups.map(g => { const rs = R.rows.filter(r => (r.cat.group || 'other') === g.id); return { g, i: rs.reduce((a, r) => a + r.in, 0), o: rs.reduce((a, r) => a + r.out, 0) }; }).filter(x => x.i || x.o);
  const potName = { ship: 'the ship', cap: 'the captain', crew: 'the crew' }[pot];
  const left = `<div class="mnycol"><div class="pal" role="tablist" aria-label="Whose money">${[['ship', '🚀 Ship'], ['cap', '💳 Captain'], ['crew', '👥 Crew']].map(([k, l]) => `<button class="${MNY.pot === k ? 'on' : ''}" role="tab" aria-selected="${MNY.pot === k}" data-mnypot="${k}">${l}</button>`).join('')}</div>
    <div class="row mnyper" role="group" aria-label="Period" style="flex-wrap:wrap;gap:4px;margin:8px 0">${MPER.map(([k, l]) => `<button class="btn small${MNY.per === k ? ' primary' : ''}" aria-pressed="${MNY.per === k}" data-mnyper="${k}">${l}</button>`).join('')}</div>
    <section class="card mnytot"><div class="kv"><span>Money in</span><strong style="color:#8fd18f">▲ ${CR(R.inTotal)}</strong></div><div class="kv"><span>Money out</span><strong style="color:#ff9a8a">▼ ${CR(R.outTotal)}</strong></div>
      <div class="kv"><span>Net</span><strong>${net >= 0 ? '+' : '−'}${CR(Math.abs(net))}</strong></div>
      ${R.shadyIn || R.shadyOut ? `<div class="kv"><span>Legit ⚖ / shady ◆ in</span><span>${CR(R.inTotal - R.shadyIn)} / <span style="color:#d6a8ff">${CR(R.shadyIn)}</span></span></div>` : ''}
      <p class="muted" style="font-size:.78rem;margin:4px 0 0">${esc(sinceTxt)}</p></section>
    <h4 class="mnyh">By kind</h4>${groups.length ? `<ul class="mnygroups">${groups.map(x => `<li><span>${esc(x.g.label)}</span><span>${x.i ? '<span style="color:#8fd18f">+' + CR(x.i) + '</span>' : ''}${x.i && x.o ? ' · ' : ''}${x.o ? '<span style="color:#ff9a8a">−' + CR(x.o) + '</span>' : ''}</span></li>`).join('')}</ul>` : '<p class="muted" style="font-size:.86rem">Nothing in this period yet.</p>'}</div>`;
  const mid = `<div class="mnycol"><section class="card"><div class="row" style="justify-content:space-between;align-items:baseline;flex-wrap:wrap"><h3 style="margin:0">Week by week · ${esc(potName)}</h3><button class="btn small" id="mnytbl" aria-pressed="${MNY.table}">${MNY.table ? '📊 Show the chart' : '▦ Show as a table'}</button></div>${moneyChart(R)}</section>
    <section class="card"><h3 style="margin:0 0 4px">Money in · ${esc(MPER.find(x => x[0] === MNY.per)[1].toLowerCase())}</h3>${moneyBars(ins, 'in', R.inTotal, '#5fbf6f')}</section>
    <section class="card"><h3 style="margin:0 0 4px">Money out</h3>${moneyBars(outs, 'out', R.outTotal, '#e2705f')}</section></div>`;
  const right = `<div class="mnycol">${moneySide(R)}</div>`;
  root.innerHTML = `<h2>📊 Money: where it came from and where it went</h2><div class="hrlobby mny3">${left}${mid}${right}</div>`;
  root.querySelectorAll('[data-mnypot]').forEach(b => b.onclick = () => { MNY.pot = b.dataset.mnypot; MNY.sel = null; moneyRender(); });
  root.querySelectorAll('[data-mnyper]').forEach(b => b.onclick = () => { MNY.per = b.dataset.mnyper; moneyRender(); const f = root.querySelector(`[data-mnyper="${MNY.per}"]`); if (f) f.focus(); });
  root.querySelectorAll('[data-mnysel]').forEach(b => b.onclick = () => { MNY.sel = MNY.sel === b.dataset.mnysel ? null : b.dataset.mnysel; moneyRender(); const d = root.querySelector('#mnydetail'); if (d && !wide) d.scrollIntoView({ block: 'start', behavior: UI.settings.calm ? 'auto' : 'smooth' }); });
  root.querySelectorAll('[data-mnygo]').forEach(b => b.onclick = () => moneyGo(b.dataset.mnygo));
  root.querySelectorAll('[data-pid]').forEach(b => b.onclick = () => openPerson(b.dataset.pid));
  const tb = root.querySelector('#mnytbl'); if (tb) tb.onclick = () => { MNY.table = !MNY.table; moneyRender(); const t2 = document.getElementById('mnytbl'); if (t2) t2.focus(); };
  moneyWireCap(root);
}
function moneySide(R) {
  let h = '';
  if (MNY.sel) { const st = SIM.moneyStream(MNY.sel, R.pot), c = st.cat;
    h += `<section class="card" id="mnydetail" aria-live="polite"><h3 style="margin:0 0 4px">${c.icon || '•'} ${esc(c.in || c.out || c.id)} ${c.shady ? '<span class="mnyshady">◆ shady</span>' : '<span class="mnylegit">⚖ legit</span>'}</h3>
      ${c.in ? `<div class="kv"><span>${esc(c.in)}, all time</span><strong>${CR(st.lifeIn)}</strong></div>` : ''}${c.out ? `<div class="kv"><span>${esc(c.out)}, all time</span><strong>${CR(st.lifeOut)}</strong></div>` : ''}
      ${st.bestWeek ? `<div class="kv"><span>Best week</span><span>${CR(st.bestWeek)} (from day ${st.bestWeekDay})</span></div>` : ''}
      ${c.hint ? `<p style="font-size:.88rem;margin:6px 0">${esc(c.hint)}</p>` : ''}${c.go ? `<button class="btn small" data-mnygo="${esc(c.go)}">➜ Take me there</button>` : ''}
      ${st.recent.length ? `<h4 class="mnyh">Recent</h4><ul class="mnyrecent">${st.recent.map(e => `<li><span>Day ${e.day}</span><span style="color:${e.n >= 0 ? '#8fd18f' : '#ff9a8a'}">${e.n >= 0 ? '+' : '−'}${CR(Math.abs(Math.round(e.n)))}</span></li>`).join('')}</ul>` : ''}
      <button class="btn small" data-mnysel="${esc(MNY.sel)}">✕ Close</button></section>`; }
  if (R.pot === 'cap') h += capPayHTML();
  if (R.pot === 'crew') { const C = SIM.crewMoney(); if (C) h += `<section class="card"><h3 style="margin:0 0 4px">👥 The crew's money</h3><div class="kv"><span>Savings, all together</span><strong>${CR(C.savings)}</strong></div>${C.debt ? `<div class="kv"><span>In debt, all together</span><strong style="color:#ff9a8a">${CR(C.debt)}</strong></div>` : ''}<div class="kv"><span>People earning</span><span>${C.people}</span></div>
      <h4 class="mnyh">Best off</h4><ul class="mnyrecent">${C.richest.map(p => `<li><button class="linkish plink" data-pid="${esc(p.id)}">${esc(p.name)}</button><span>${CR(p.cr)}</span></li>`).join('')}</ul>
      ${C.biz.length ? `<h4 class="mnyh">Top crew businesses</h4><ul class="mnyrecent">${C.biz.map(b => `<li><span>${esc(b.name)}</span><span>${CR(b.life)} all time</span></li>`).join('')}</ul>` : '<p class="muted" style="font-size:.86rem">No crew businesses open yet.</p>'}
      <p class="muted" style="font-size:.8rem;margin:6px 0 0">The ship's view counts the crew only where money crosses: wages out, taxes and the stores in.</p><button class="btn small" data-mnygo="credits">➜ Credits screen</button></section>`; }
  if (R.pot !== 'crew') { const rec = R.recent.slice(0, 12); h += `<section class="card"><h3 style="margin:0 0 4px">Latest</h3>${rec.length ? `<ul class="mnyrecent">${rec.map(e => `<li><span>${e.cat.icon || '•'} ${esc((e.n >= 0 ? e.cat.in : e.cat.out) || e.cat.in || e.cat.out || e.k)} <span class="muted">day ${e.day}</span></span><span style="color:${e.n >= 0 ? '#8fd18f' : '#ff9a8a'}">${e.n >= 0 ? '+' : '−'}${CR(Math.abs(Math.round(e.n)))}</span></li>`).join('')}</ul>` : '<p class="muted" style="font-size:.86rem">Nothing yet.</p>'}</section>`; }
  const un = SIM.moneyUntried(); if (un.length && R.pot !== 'crew') h += `<section class="card"><h3 style="margin:0 0 4px">💡 Ways you haven't tried yet</h3><ul class="mnyuntried">${un.slice(0, 10).map(c => `<li><strong>${c.icon || '•'} ${esc(c.in)}</strong> ${c.shady ? '<span class="mnyshady">◆</span>' : ''}<br><span style="font-size:.86rem">${esc(c.hint)}</span>${c.go ? ` <button class="btn small" data-mnygo="${esc(c.go)}">➜ Take me there</button>` : ''}</li>`).join('')}</ul></section>`;
  return h; }
function capPayHTML() {
  const I = SIM.capPayInfo(); if (!I) return ''; const law = I.maxMul < 3 ? ' (capped by law)' : '';
  return `<section class="card" id="mnycap"><h3 style="margin:0 0 4px">💳 Captain's pay</h3>
    <div class="kv"><span>Your pay</span><strong>${I.hold ? 'Held back' : CR(I.pay) + ' a day'}</strong></div><div class="kv"><span>The normal wage</span><span>${CR(I.fair)} a day</span></div><div class="kv"><span>Your own wallet</span><span>${CR(I.wallet)}</span></div>
    ${I.held ? `<div class="kv"><span>Held so far</span><span>${CR(I.held)}</span></div>` : ''}${I.owed ? `<div class="kv"><span>You owe the treasury</span><strong style="color:#ff9a8a">${CR(I.owed)}</strong></div>` : ''}
    <label class="field"><span>Set your pay (0 to ${CR(I.max)} a day${esc(law)})</span><span class="row" style="gap:6px"><input type="number" id="mnyrate" min="0" max="${I.max}" step="1" value="${I.rate == null ? I.fair : I.rate}" style="width:7em" inputmode="numeric"><button class="btn small" id="mnyrateset">Set</button>${I.rate != null ? '<button class="btn small" id="mnyratereset">Normal wage</button>' : ''}</span></label>
    <p class="muted" style="font-size:.8rem;margin:2px 0 6px">Much more than the normal wage sours the principled and the kind; less, or holding your pay, earns respect. The council can cap it by law.</p>
    <div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn small" id="mnyhold">${I.hold ? '▶ Take my pay again' + (I.held ? ' (and what was held)' : '') : '⏸ Hold my pay'}</button></div>
    <label class="field" style="margin-top:6px"><span>Borrow from the treasury (up to ${CR(I.loanMax)}; paid back from your pay)</span><span class="row" style="gap:6px"><input type="number" id="mnyloan" min="1" max="${I.loanMax}" step="1" style="width:7em" inputmode="numeric"><button class="btn small" id="mnyborrow"${I.loanMax < 1 ? ' aria-disabled="true"' : ''}>Borrow</button>${I.owed ? '<button class="btn small" id="mnyrepay">Pay it all back</button>' : ''}</span></label>
    <p class="muted" style="font-size:.8rem;margin:2px 0 0">Big or old loans don't sit well with the crew.</p></section>`; }
function moneyWireCap(root) {
  const q = s2 => root.querySelector(s2), done = e => { if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('confirm'); moneyRender(); }, num = id => q(id) && q(id).value;
  if (q('#mnyrateset')) q('#mnyrateset').onclick = () => done(SIM.setCapPay(num('#mnyrate')));
  if (q('#mnyratereset')) q('#mnyratereset').onclick = () => done(SIM.setCapPay(null));
  if (q('#mnyhold')) q('#mnyhold').onclick = () => { const I = SIM.capPayInfo(); done(SIM.setCapHold(!I.hold)); };
  if (q('#mnyborrow')) q('#mnyborrow').onclick = () => done(SIM.capBorrow(num('#mnyloan')));
  if (q('#mnyrepay')) q('#mnyrepay').onclick = () => { const I = SIM.capPayInfo(); done(SIM.capRepay(I.owed)); };
}
function initMoney() {   // page-wide hooks, set up once by ui.js at the same moment as before
  UI.openMoney = p => openMoney(p); document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#mnyopen')) openMoney('ship'); });
}
