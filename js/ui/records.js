/* SPACED: Manifest — Log → Records (v0.197): the voyage in numbers. Stats, graphs, the hall of records, the chronicle and life stories. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { $, D, S, UI, esc, focusSel, linkNames, openPerson, openSheet, renderMain } from '../ui.js';
export { recHallHTML, recordsHTML, wireRecords };
/* ---------- Records (v0.197): Log → Records. The voyage in numbers: stats, graphs, the hall of records, the chronicle, generations and every life ---------- */
const RECSEGS = [['stats', '📊 Stats'], ['graphs', '📈 Graphs'], ['hall', '🏆 Hall of records'], ['chron', '📜 Chronicle'], ['gens', '🌳 Generations'], ['lives', '📖 Lives']];
const recDay = t => 'Day ' + (Math.floor(t / SIM.DAY) + 1);
const recNum = (v, dec) => (dec ? (Math.round(v * 10) / 10) : Math.round(v)).toLocaleString();
function recHallHTML(short) {
  const L = SIM.recHall(); if (!L.length) return '<p class="muted">No records yet.</p>';
  return `<ul class="plain rechall">${L.slice(0, short ? 6 : 99).map(h => `<li><span class="rhicon" aria-hidden="true">${h.icon}</span><span><strong>${esc(h.label)}</strong><br><button class="linkish" data-person="${esc(h.id)}">${esc(h.name)}</button>${h.dead ? ' <span class="muted">(🕯 died)</span>' : ''} · ${esc(String(h.value))}</span></li>`).join('')}</ul>`;
}
function recGraphSVG(id, range, cmp) {
  const X = D.records, S0 = X.series.find(s => s.id === id), pts0 = SIM.recSeries(id), day = Math.floor(S.t / SIM.DAY);
  const cut = range === 'month' ? day - 30 : range === 'year' ? day - (D.life && D.life.family ? D.life.family.daysPerYear : 120) : -1e9;
  const sets = [[S0, pts0.filter(p => p[0] >= cut)]]; if (cmp && cmp !== id) { const S1 = X.series.find(s => s.id === cmp); if (S1) sets.push([S1, SIM.recSeries(cmp).filter(p => p[0] >= cut)]); }
  const pts = sets[0][1]; if (pts.length < 2) return '<p class="muted">The graph fills in as the days pass: one point a day.</p>';
  const W = 600, H = 220, pad = 36, all = sets.flatMap(x => x[1]), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]), x0 + 1);
  const yMax = Math.max(1, ...sets.map(([s, ps]) => s.max || Math.max(...ps.map(p => p[1])))), yMin = Math.min(0, ...all.map(p => p[1]));
  const sx = d => pad + (d - x0) / (x1 - x0) * (W - pad - 10), sy = v => H - 22 - (v - yMin) / (yMax - yMin || 1) * (H - 40);
  const dash = ['', '6 4'];
  const lines = sets.map(([s, ps], i) => { const step = Math.max(1, Math.ceil(ps.length / (X.rules.graphPoints || 120))), sm = ps.filter((p, j) => j % step === 0 || j === ps.length - 1);
    const last = sm[sm.length - 1]; return `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-dasharray="${dash[i]}" points="${sm.map(p => sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ')}"/><text x="${Math.min(W - 40, sx(last[0]) - 4)}" y="${Math.max(12, sy(last[1]) - 6)}" fill="${s.color}" font-size="13" text-anchor="end">${s.shape} ${recNum(last[1])}</text>`; }).join('');
  const lab = sets.map(([s, ps]) => s.label + ' went from ' + recNum(ps[0][1]) + ' on ' + recDay(ps[0][0] * SIM.DAY) + ' to ' + recNum(ps[ps.length - 1][1]) + ' on ' + recDay(ps[ps.length - 1][0] * SIM.DAY) + ', highest ' + recNum(Math.max(...ps.map(p => p[1])))).join('. ');
  return `<svg class="recgraph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(lab)}."><line x1="${pad}" y1="${H - 22}" x2="${W - 10}" y2="${H - 22}" stroke="currentColor" opacity=".35"/><line x1="${pad}" y1="10" x2="${pad}" y2="${H - 22}" stroke="currentColor" opacity=".35"/>
    <text x="${pad - 4}" y="16" font-size="11" text-anchor="end" fill="currentColor" opacity=".7">${recNum(yMax)}</text><text x="${pad - 4}" y="${H - 22}" font-size="11" text-anchor="end" fill="currentColor" opacity=".7">${recNum(yMin)}</text>
    <text x="${pad}" y="${H - 6}" font-size="11" fill="currentColor" opacity=".7">${recDay(x0 * SIM.DAY)}</text><text x="${W - 10}" y="${H - 6}" font-size="11" text-anchor="end" fill="currentColor" opacity=".7">${recDay(x1 * SIM.DAY)}</text>${lines}</svg>
    <p class="muted" style="font-size:.85rem;margin:4px 0">${sets.map(([s], i) => `<span style="color:${s.color}">${s.shape} ${i ? '- - ' : '—— '}${esc(s.label)}</span>`).join(' · ')}</p>
    <details><summary>Show the numbers</summary><table class="rectable"><thead><tr><th>Day</th>${sets.map(([s]) => `<th>${esc(s.label)}</th>`).join('')}</tr></thead><tbody>${(() => { const ps = sets[0][1], step = Math.max(1, Math.ceil(ps.length / 40)); return ps.filter((p, j) => j % step === 0 || j === ps.length - 1).map(p => `<tr><td>${p[0] + 1}</td>${sets.map(([, q]) => { const f = q.find(r => r[0] === p[0]); return `<td>${f ? recNum(f[1]) : '–'}</td>`; }).join('')}</tr>`).join(''); })()}</tbody></table></details>`;
}
function recordsHTML() {
  const seg = UI.recSeg || 'stats', X = D.records, q = (UI.recQ || '').toLowerCase();
  const nav = `<div class="pal" role="tablist" aria-label="Records" id="recnav" style="margin-bottom:8px">${RECSEGS.map(([k, l]) => `<button role="tab" aria-selected="${seg === k}" aria-pressed="${seg === k}" data-recseg="${k}">${l}</button>`).join('')}</div>`;
  let filt = '', body = '';
  if (seg === 'stats') {
    const g = UI.recG || 'all', L = SIM.recStats().filter(s => (g === 'all' || s.group === g) && (!q || (s.label + ' ' + s.groupLabel).toLowerCase().includes(q)));
    filt = `<div id="recfilters"><label class="sr-only" for="recq">Search the stats</label><input id="recq" type="search" placeholder="Search the stats (meals, battles…)" value="${esc(UI.recQ || '')}" style="width:100%;margin-bottom:6px"><div class="pal" role="group" aria-label="Which stats">${[['all', 'All']].concat(Object.entries(X.groups)).map(([k, l]) => `<button aria-pressed="${g === k}" data-recg="${k}">${esc(l)}</button>`).join('')}</div></div>`;
    body = `<h2 class="sr-only">Voyage stats</h2><ul class="plain recstats" id="reclist">${L.length ? L.map(s => `<li><span aria-hidden="true" class="rhicon">${s.icon}</span><span class="rl">${esc(s.label)} <span class="muted" style="font-size:.78rem">· ${esc(s.groupLabel)}</span></span><strong>${recNum(s.value, s.dec)}</strong></li>`).join('') : '<li class="muted">Nothing matches.</li>'}</ul>`;
  } else if (seg === 'graphs') {
    const id = UI.recSer || 'awake', cmp = UI.recCmp || '', rg = UI.recRange || 'all', opt = sel => X.series.map(s => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${s.shape} ${esc(s.label)}</option>`).join('');
    filt = `<div id="recfilters"><label style="display:block;font-size:.88rem">Show <select id="recser" style="width:100%">${opt(id)}</select></label><label style="display:block;font-size:.88rem;margin-top:4px">Compare with <select id="reccmp" style="width:100%"><option value="">(nothing)</option>${opt(cmp)}</select></label><div class="pal" role="group" aria-label="How far back" style="margin-top:6px">${[['month', 'Last 30 days'], ['year', 'Last year'], ['all', 'The whole voyage']].map(([k, l]) => `<button aria-pressed="${rg === k}" data-recrange="${k}">${l}</button>`).join('')}</div></div>`;
    body = `<h2 class="sr-only">Graphs</h2>${recGraphSVG(id, rg, cmp)}<p class="muted" style="font-size:.82rem">The last year is kept day by day; older days are kept as weekly averages.</p>`;
  } else if (seg === 'hall') body = `<h2 style="margin:0 0 6px">Hall of records</h2>${recHallHTML(false)}`;
  else if (seg === 'chron') { const C = SIM.recChron().reverse(), caps = SIM.recCaptains();
    body = `<h2 style="margin:0 0 6px">Chronicle</h2><section class="card"><h3 style="margin:0 0 4px">⚓ Captains in order</h3><ol class="plain">${caps.map(c => `<li>${c.n}. <button class="linkish" data-person="${esc(c.id)}">${esc(c.name)}</button> <span class="muted" style="font-size:.85rem">· ${recDay(c.from)}${c.to != null ? ' to ' + recDay(c.to) : ', still serving'} (${c.days} days)</span></li>`).join('')}</ol></section>
      ${C.length ? `<ul class="log">${C.map(e => `<li class="good"><span class="muted" style="font-size:.8rem">${recDay(e.t)}</span> <span aria-hidden="true">${e.icon}</span><br>${linkNames(esc(e.text))}</li>`).join('')}</ul>` : '<p class="muted">Firsts and milestones land here as they happen: the first child born aboard, new captains, colonies, records broken.</p>'}`; }
  else if (seg === 'gens') { const G = SIM.recGenerations();
    body = `<h2 style="margin:0 0 6px">Generations</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">Generation 1 is everyone who came aboard. Their children born on the voyage are generation 2, and so on.</p><table class="rectable"><thead><tr><th>Generation</th><th>People</th><th>Living</th><th>First born</th><th>Latest born</th></tr></thead><tbody>${G.map(g => `<tr><td>${g.gen}</td><td>${g.n}</td><td>${g.living}</td><td>${g.first ? `<button class="linkish" data-person="${esc(g.first.id)}">${esc(g.first.name)}</button> <span class="muted">(${recDay(g.first.t)})</span>` : '–'}</td><td>${g.last && (!g.first || g.last.id !== g.first.id) ? `<button class="linkish" data-person="${esc(g.last.id)}">${esc(g.last.name)}</button> <span class="muted">(${recDay(g.last.t)})</span>` : '–'}</td></tr>`).join('')}</tbody></table>`; }
  else if (seg === 'lives') { const f = UI.recLf || 'all', gen = UI.recLg || '', all = SIM.recPeople(), gens = [...new Set(all.map(x => x.gen))].sort((a, b) => a - b);
    const L = all.filter(x => (f === 'all' || (f === 'alive' && x.alive) || (f === 'dead' && !x.alive) || (f === 'born' && x.born)) && (!gen || x.gen === +gen) && (!q || (x.name + ' ' + x.dept + ' ' + x.cause).toLowerCase().includes(q)));
    filt = `<div id="recfilters"><label class="sr-only" for="recq">Search lives</label><input id="recq" type="search" placeholder="Search by name, department or cause" value="${esc(UI.recQ || '')}" style="width:100%;margin-bottom:6px"><div class="pal" role="group" aria-label="Who">${[['all', 'Everyone'], ['alive', 'Living'], ['dead', 'Passed on'], ['born', 'Born aboard']].map(([k, l]) => `<button aria-pressed="${f === k}" data-reclf="${k}">${l}</button>`).join('')}</div><label style="display:block;font-size:.88rem;margin-top:6px">Generation <select id="reclg"><option value="">Any</option>${gens.map(g => `<option value="${g}"${String(g) === gen ? ' selected' : ''}>${g}</option>`).join('')}</select></label></div>`;
    body = `<h2 class="sr-only">Lives</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">${L.length} of ${all.length} people who ever lived aboard. Tap one for their life story.</p><ul class="plain" id="reclist">${L.slice(0, 300).map(x => `<li><button class="linkish" data-life="${esc(x.id)}">${x.alive ? '●' : '🕯'} ${esc(x.name)}</button> <span class="muted" style="font-size:.82rem">· ${x.age} · gen ${x.gen}${x.dept ? ' · ' + esc((D.dept[x.dept] || { label: x.dept }).label || x.dept) : ''}${!x.alive && x.cause ? ' · ' + esc(x.cause) : ''}</span></li>`).join('')}</ul>`; }
  return `<div class="recbox">${nav}${filt}<div id="recbody">${body}</div></div>`;
}
function wireRecords(m) {
  const re = sel => { renderMain(); if (sel) focusSel(sel); };
  m.querySelectorAll('[data-recseg]').forEach(b => b.onclick = () => { UI.recSeg = b.dataset.recseg; UI.recQ = ''; re(`[data-recseg="${UI.recSeg}"]`); });
  m.querySelectorAll('[data-recg]').forEach(b => b.onclick = () => { UI.recG = b.dataset.recg; re(`[data-recg="${UI.recG}"]`); });
  m.querySelectorAll('[data-recrange]').forEach(b => b.onclick = () => { UI.recRange = b.dataset.recrange; re(`[data-recrange="${UI.recRange}"]`); });
  m.querySelectorAll('[data-reclf]').forEach(b => b.onclick = () => { UI.recLf = b.dataset.reclf; re(`[data-reclf="${UI.recLf}"]`); });
  const sel = (id, k) => { const e = m.querySelector(id); if (e) e.onchange = () => { UI[k] = e.value; re(id); }; }; sel('#recser', 'recSer'); sel('#reccmp', 'recCmp'); sel('#reclg', 'recLg');
  const q = m.querySelector('#recq'); if (q) q.oninput = () => { UI.recQ = q.value; clearTimeout(UI.recT); UI.recT = setTimeout(() => { const pos = q.selectionStart; renderMain(); const n = $('#recq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 250); };
  const root = m.closest ? (m.closest('#main') ? m : document) : document;
  root.querySelectorAll('[data-life]').forEach(b => b.onclick = () => openLifeStory(b.dataset.life));
  root.querySelectorAll('#recbody [data-person], .rechall [data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
}
function openLifeStory(pid) {
  const L = SIM.lifeStory(pid); if (!L) return;
  openSheet(`<h2 tabindex="-1" id="lifehead">${L.alive ? '' : '🕯 '}${esc(L.name)}</h2><p class="muted" style="margin:0 0 6px">${L.alive ? 'Age ' + L.age : 'Lived to ' + L.age} · generation ${L.gen}${L.partner ? ' · ' + (L.pstat === 'married' ? 'married to ' : 'with ') + esc(L.partner) : ''}${L.kids ? ' · ' + L.kids + ' child' + (L.kids > 1 ? 'ren' : '') : ''}${L.missions ? ' · ' + L.missions + ' mission' + (L.missions > 1 ? 's' : '') : ''}</p>
    ${L.namesake ? `<p style="margin:0 0 4px">Named after ${esc(L.namesake)}.</p>` : ''}${L.heirlooms.length ? `<p style="margin:0 0 4px">Keeps ${L.heirlooms.map(x => esc(x.item) + ' (from ' + esc(x.from) + ')').join(', ')}.</p>` : ''}${L.mem.length ? `<p style="margin:0 0 4px">Remembers ${L.mem.filter(m => m.rel !== 'acquaint').map(m => esc(m.name)).join(', ')}.</p>` : ''}
    <ol class="plain lifeline">${L.events.map(e => `<li><span class="muted" style="font-size:.8rem">${esc(e.when)}</span><br>${esc(e.text)}</li>`).join('')}</ol>
    <div class="row" style="gap:6px;margin-top:8px"><button class="btn small" id="lifefile">Open their file</button></div>`);
  const b = $('#lifefile'); if (b) b.onclick = () => openPerson(pid); focusSel('#lifehead');
}
