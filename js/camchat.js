/* SPACED: Manifest — talking to CAM (v0.278).
   A small pill you can drag anywhere opens a chat window. CAM answers from a written list (data/cam_chat.json), every
   Handbook tip and room or mission note, and live facts from the game (crew, craft, money, supplies). No outside AI:
   it matches words. "Not what I'm looking for" steps to the next-best guess. CAM never repeats what the player typed. */
(function () {
  const C = { data: null, loading: null, win: null, pill: null, ranked: [], at: 0, misses: 0, used: {}, ctx: null, idx: null };
  const STOP = new Set('a an the is are am i me my you your we our us to of in on at for and or do does did can could would should how what who where when why which it its this that these those be been with please cam tell show give about there any some get got have has had just so if then than really very much many like want need know let lets also too was were will im id ive youre yours one thing things way ok okay hey'.split(' '));
  const norm = t => ' ' + String(t || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\bwhat's\b/g, 'what is').replace(/\bwho's\b/g, 'who is').replace(/\bwhere's\b/g, 'where is').replace(/\bhow's\b/g, 'how is').replace(/\bit's\b/g, 'it is').replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim() + ' ';
  const stem = w => w.length > 4 ? w.replace(/(ings|ing|ies|ed|es|s)$/, '') : w;
  const toks = t => norm(t).trim().split(' ').filter(w => w && !STOP.has(w)).map(stem);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const strip = t => String(t || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const pick = L => L[Math.floor(Math.random() * L.length)];
  const X = () => C.ctx ? C.ctx() : null;

  async function load() {
    if (C.data) return C.data; if (C.loading) return C.loading;
    C.loading = fetch('data/cam_chat.json').then(r => r.json()).then(j => { C.data = j; buildIndex(); return j; }); return C.loading; }
  function buildIndex() {   // every answerable thing as { kind, id, phrases, tokens, title, text } plus how rare each word is
    const x = X(), D = x && x.D, docs = [];
    for (const it of C.data.intents) docs.push({ kind: 'intent', it, phrases: it.q.map(norm), tok: new Set(it.q.flatMap(toks)) });
    const tips = (D && D.tips && D.tips.tips) || []; for (const t of tips) if (t.title && t.text) docs.push({ kind: 'tip', title: t.title, text: strip(t.text), tok: new Set(toks(t.title)), body: new Set(toks(t.text)) });
    for (const r of (D && D.rooms) || []) if (r.about || r.desc) docs.push({ kind: 'tip', title: r.label + ' (room)', text: strip(r.about || r.desc), tok: new Set(toks(r.label)), body: new Set(toks(r.about || r.desc)) });
    for (const m of (D && D.missions) || []) if (m.about || m.desc) docs.push({ kind: 'tip', title: (m.label || m.name || m.id) + ' (mission)', text: strip(m.about || m.desc), tok: new Set(toks(m.label || m.name || m.id)), body: new Set(toks(m.about || m.desc)) });
    const df = {}; for (const d of docs) for (const w of new Set([...d.tok, ...(d.body || [])])) df[w] = (df[w] || 0) + 1;
    C.idx = { docs, idf: w => Math.log(1 + docs.length / (1 + (df[w] || 0))) }; }

  /* ---------- reading the game ---------- */
  function game() { const x = X(); return x && x.SIM && x.SIM.S ? x : null; }
  function people(state) { const g = game(); if (!g) return []; const S = g.SIM.S; return S.order.map(id => S.people[id]).filter(p => p && (!state || state.includes(p.state))); }
  function findCraft(nI) { const g = game(); if (!g) return null; let best = null; for (const c of g.SIM.S.fleet || []) { const n = norm(c.name).trim(); if (n.length >= 3 && nI.includes(' ' + n + ' ') && (!best || n.length > norm(best.name).length)) best = c; } return best; }
  function findPerson(nI) { const g = game(); if (!g) return null; const L = people(['active', 'mission', 'reviving', 'asleep', 'brig']); let best = null, bs = 0;
    for (const p of L) { const f = norm(g.SIM.fullName(p)).trim(), fn = norm(p.name.first).trim(); const s = nI.includes(' ' + f + ' ') ? 3 : fn.length >= 3 && !STOP.has(fn) && nI.includes(' ' + fn + ' ') ? (p.state === 'asleep' ? 1 : 2) : 0; if (s > bs) { bs = s; best = p; } } return best; }
  const SKILL = { pilot: 'piloting', fly: 'piloting', flyer: 'piloting', medic: 'medicine', doctor: 'medicine', nurse: 'medicine', surgeon: 'surgery', engineer: 'repair', mechanic: 'repair', repair: 'repair', gunner: 'marksmanship', shot: 'marksmanship', shooter: 'marksmanship', guard: 'security', cook: 'cooking', chef: 'cooking', farmer: 'botany', gardener: 'botany', scientist: 'research', researcher: 'research', leader: 'leadership', diplomat: 'diplomacy', navigator: 'navigation', reactor: 'reactor_ops', teacher: 'teaching', miner: 'mining', builder: 'fabricating', vet: 'animal_care', counselor: 'counsel', counsellor: 'counsel', artist: 'arts', cryo: 'cryo_tech' };
  const when = (g, t) => { const d = Math.max(0, (t - g.SIM.S.t) / 1440); return d >= 1.5 ? Math.round(d) + ' days' : Math.max(1, Math.round(d * 24)) + ' hours'; };
  function live(fn, nI) {   // returns { text, open? } or null when it doesn't apply
    const g = game(); if (!g && !['coin', 'dice', 'number'].includes(fn)) return null; const SIM = g && g.SIM, S = SIM && SIM.S, D = g && g.D;
    switch (fn) {
      case 'coin': return { text: pick(['Heads.', 'Tails.']) + ' ' + pick(['No take-backs.', 'The coin has spoken.', 'I flipped it very fairly.', '']) };
      case 'dice': { const m = /d(\d{1,3})/.exec(nI), n = m ? Math.max(2, Math.min(100, +m[1])) : 6; return { text: 'You rolled a ' + (1 + Math.floor(Math.random() * n)) + (n !== 6 ? ' on a d' + n : '') + '.' }; }
      case 'number': return { text: pick(['', 'How about ', 'I pick ']) + (1 + Math.floor(Math.random() * 100)) + '.' };
      case 'craft': { const c = findCraft(nI); if (!c) { const L = (S.fleet || []).filter(q => q.built); if (!L.length) return /where/.test(nI) && /craft|ship|shuttle|fleet/.test(nI) ? { text: 'We have no craft yet. Ship → Fleet has the shipyard.', go: 'ship:fleet' } : null; if (!/craft|fleet|shuttle|my ship/.test(nI)) return null;
          return { text: L.slice(0, 8).map(q => { const o = SIM.craftOps(q); return q.name + ': ' + (o.state === 'home' ? 'home' : o.what.toLowerCase()) + (o.eta ? ', there in ' + when(g, o.eta) : ''); }).join('. ') + '.', go: 'ship:fleet' }; }
        const o = SIM.craftOps(c); let t = 'The ' + c.name + ' ' + (o.state === 'home' ? (SIM.craftReady(c) ? 'is home, but ' + SIM.craftReady(c).replace(/^The [^ ]+ /, '').replace(/\.$/, '') : 'is home, docked and ready') : o.state === 'building' ? 'is still being built' : 'is ' + o.what.charAt(0).toLowerCase() + o.what.slice(1)) + '.';
        if (o.eta && o.state !== 'home') t += ' It gets there in ' + when(g, o.eta) + (o.home && o.home !== o.eta ? ' and is back with us in ' + when(g, o.home) : '') + '.'; if (o.plan) t += ' ' + o.plan + ' more stop' + (o.plan > 1 ? 's' : '') + ' on its flight plan.';
        return { text: t, open: { craft: c.id } }; }
      case 'person': { const p = findPerson(nI); if (!p) return null; const st = { active: 'awake', mission: 'out on a mission', reviving: 'waking up', asleep: 'asleep in pod ' + (p.pod || '?'), brig: 'in the brig' }[p.state] || p.state;
        const job = p.duty ? (((D.duties || []).find(x => x.id === p.duty) || {}).label || p.duty) : (p.state === 'active' ? 'no job yet' : ''); const mo = p.morale != null && p.state === 'active' ? (p.morale >= 70 ? 'in good spirits' : p.morale >= 45 ? 'doing all right' : 'not doing well') : '';
        return { text: SIM.fullName(p) + ' is ' + st + (job ? ', ' + job.toLowerCase() : '') + (mo ? ', ' + mo : '') + '.' + (p.earthProfession ? ' Back home: ' + p.earthProfession.toLowerCase() + '.' : ''), open: { person: p.id } }; }
      case 'free': { const L = people(['active']).filter(p => !p.isCaptain && !p.duty && !p.robot); return { text: L.length ? L.length + ' awake with no job: ' + L.slice(0, 8).map(SIM.fullName).join(', ') + (L.length > 8 ? ', and more' : '') + '.' : 'Nobody awake is idle. Everyone has a job. I’m impressed.', go: 'crew:staffing' }; }
      case 'waiting': { const L = g.ui && g.ui.waiting ? g.ui.waiting() : []; return { text: L.length ? 'Waiting on you: ' + L.slice(0, 5).map(strip).join('; ') + (L.length > 5 ? '; and ' + (L.length - 5) + ' more in the inbox' : '') + '.' : 'Nothing is waiting on you right now. Enjoy it. It never lasts.', go: L.length ? 'inbox' : null }; }
      case 'money': { const E = SIM.econReport ? SIM.econReport() : null; if (!E) return { text: 'The economy is switched off, so: none, and also all of it.' }; const c = S.captain && S.people[S.captain], R = SIM.moneyReport ? SIM.moneyReport('ship', 'week') : null;
        return { text: 'The treasury holds ' + SIM.credFmt(E.treasury) + '.' + (c ? ' Your own wallet: ' + SIM.credFmt(c.cr || 0) + '.' : '') + (R ? ' This week so far: ' + (R.inTotal - R.outTotal >= 0 ? 'up ' : 'down ') + SIM.credFmt(Math.abs(R.inTotal - R.outTotal)) + '.' : ''), go: 'money' }; }
      case 'res': { const r = S.res, f = SIM.flows ? SIM.flows() : null, day = k => f && f.sum && f.sum[k] < 0 ? ' (about ' + Math.max(0, Math.floor((r[k] || 0) / -f.sum[k])) + ' days at this rate)' : '';
        return { text: 'Food ' + Math.floor(r.food || 0) + day('food') + ', water ' + Math.floor(r.water || 0) + day('water') + ', air ' + Math.round(r.air || 0) + '%, fuel ' + Math.floor(r.fuel || 0) + ', metals ' + Math.floor(r.metals || 0) + ', parts ' + Math.floor(r.parts || 0) + ', medicine ' + Math.floor(r.medicine || 0) + '.' }; }
      case 'best': { let sk = null; for (const w of nI.trim().split(' ')) { const s = SKILL[w] || SKILL[w.replace(/s$/, '')]; if (s) { sk = s; break; } } if (!sk) return null; const L = people(['active', 'mission']).filter(p => !p.robot); if (!L.length) return { text: 'Nobody is awake to be the best at anything yet.' };
        const b = L.slice().sort((a, b2) => ((b2.skills || {})[sk] || 0) - ((a.skills || {})[sk] || 0))[0], lab = ((D.skills || []).find && (D.skills || []).find(x => x.id === sk) || {}).label || sk;
        return { text: 'Best at ' + lab.toLowerCase() + ' among the awake: ' + SIM.fullName(b) + ' (' + ((b.skills || {})[sk] || 0) + ').', open: { person: b.id } }; }
      case 'count': { const a = people(['active', 'mission', 'reviving']).filter(p => !p.robot).length, s = people(['asleep']).length; return { text: a + ' awake, ' + s + ' still asleep.' + (SIM.automachs && SIM.automachs().length ? ' Plus ' + SIM.automachs().length + ' AutoMachs, who don’t count themselves.' : '') }; }
      case 'here': { const sys = SIM.sysOf && SIM.sysOf(S.map.here), tr = S.map.trip; return { text: tr && !tr.stopped ? 'Under way to ' + ((SIM.sysOf(tr.to) || {}).name || 'somewhere') + ', about ' + when(g, tr.end) + ' out.' : 'We are at ' + ((sys || {}).name || 'an unnamed star') + '.', go: 'missions:map' }; }
      case 'trip': { const tr = S.map.trip; return { text: tr && !tr.stopped ? 'Not yet. ' + ((SIM.sysOf(tr.to) || {}).name || 'Our destination') + ' in about ' + when(g, tr.end) + '. Yes, I’m counting too.' : 'We’re not going anywhere right now. So, in a sense, we’re always there.', go: 'missions:map' }; }
      case 'colonies': { const L = S.colonies || []; return { text: L.length ? L.map(c => c.name + (SIM.colPop ? ' (' + SIM.colPop(c) + ' people)' : '')).join(', ') + '.' : 'No colonies yet. Space → Colonies, when you’re ready.', go: 'missions:colonies' }; }
      case 'time': { const d = Math.floor(S.t / 1440), h = Math.floor(S.t % 1440 / 60), mi = Math.floor(S.t % 60); return { text: 'Day ' + d + ', ' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + ' ship time.' }; }
      case 'sick': { const L = people(['active', 'mission', 'reviving']).filter(p => !p.robot && ((p.health != null && p.health < 70) || p.sick)); return { text: L.length ? 'Not well: ' + L.slice(0, 8).map(p => SIM.fullName(p) + (p.health != null ? ' (' + Math.round(p.health) + '%)' : '')).join(', ') + '.' : 'Everyone awake is healthy. Knock on hull plating.', go: 'crew:health' }; }
      case 'me': { const c = S.captain && S.people[S.captain]; return { text: c ? 'You are Captain ' + SIM.fullName(c) + ', of the ' + String(S.shipName || 'Virgin Gale').replace(/^The /, '') + '.' : 'You haven’t told me who you are yet.' , open: c ? { person: c.id } : null }; }
      case 'mood': { const L = people(['active']).filter(p => !p.robot && !p.isCaptain && p.morale != null).sort((a, b) => a.morale - b.morale).slice(0, 3); return { text: L.length ? 'Lowest spirits: ' + L.map(p => SIM.fullName(p) + ' (' + Math.round(p.morale) + ')').join(', ') + '. Their cards say why.' : 'Nobody awake to be unhappy yet.', open: L[0] ? { person: L[0].id } : null }; }
    }
    return null; }

  /* ---------- matching ---------- */
  function rank(input) {
    const nI = norm(input), T = new Set(toks(input)), out = []; if (!C.idx) return out;
    for (const d of C.idx.docs) { let s = 0;
      if (d.kind === 'intent' && d.it.only && nI.trim().split(' ').length > 3) continue;
      if (d.kind === 'intent') { for (const p of d.phrases) { if (p.trim().length >= 2 && nI.includes(' ' + p.trim() + ' ')) s = Math.max(s, 3 + p.trim().split(' ').length * 2); } for (const w of T) if (d.tok.has(w)) s += C.idx.idf(w);
        if (d.it.fn) { const L = live(d.it.fn, nI); if (!L) continue; if (['craft', 'person', 'best'].includes(d.it.fn) && L.open) s += 6; if (s < 1.5) continue; out.push({ s, d, live: L }); continue; } }
      else { for (const w of T) { if (d.tok.has(w)) s += C.idx.idf(w) * 1.6; else if (d.body.has(w)) s += C.idx.idf(w) * 0.5; } s *= 0.75; }
      if (s >= 1.5) out.push({ s, d }); }
    out.sort((a, b) => b.s - a.s); const seen = new Set(); return out.filter(r => { const k = r.d.kind === 'intent' ? r.d.it.id : r.d.title; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8); }
  function answerOf(r) {
    if (r.d.kind === 'tip') return { text: r.d.text, from: 'From the Handbook: ' + r.d.title };
    const it = r.d.it; if (r.live) return Object.assign({ go: it.go }, r.live);
    const u = C.used[it.id] || (C.used[it.id] = []); let pool = it.a.map((_, i) => i).filter(i => !u.includes(i)); if (!pool.length) { u.length = 0; pool = it.a.map((_, i) => i); }
    const i = pick(pool); u.push(i); const a = { text: it.a[i], go: it.go };
    if (it.lore) { const g = game(); if (g) { const S = g.SIM.S; S.camLore = S.camLore || {}; if (!S.camLore[it.lore]) { S.camLore[it.lore] = Math.floor(S.t / 1440); const n = Object.keys(S.camLore).length, N = C.data.intents.filter(x => x.lore).length; a.lore = 'Story found: ' + n + ' of ' + N + '.'; } } }
    return a; }

  /* ---------- the window ---------- */
  function say(who, text, extra) {
    const log = C.win && C.win.querySelector('.camlog'); if (!log) return; const m = document.createElement('div'); m.className = 'cammsg ' + who;
    const b = document.createElement('div'); b.className = 'cambub'; if (extra && extra.from) { const f = document.createElement('div'); f.className = 'camfrom'; f.textContent = extra.from; b.appendChild(f); }
    const tx = document.createElement('div'); tx.textContent = text; b.appendChild(tx); if (extra && extra.lore) { const l = document.createElement('div'); l.className = 'camlore'; l.textContent = '📜 ' + extra.lore; b.appendChild(l); }
    m.appendChild(b);
    if (extra && (extra.go || extra.open || extra.more || extra.chips)) { const row = document.createElement('div'); row.className = 'camacts';
      const btn = (lab, fn, cls) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn small' + (cls ? ' ' + cls : ''); x.textContent = lab; x.onclick = fn; row.appendChild(x); };
      if (extra.open && extra.open.craft != null) btn('🚀 Open its card', () => { const g = game(); if (g && g.ui.openCraft) g.ui.openCraft(extra.open.craft); });
      if (extra.open && extra.open.person) btn('👤 Open their card', () => { const g = game(); if (g && g.ui.openPerson) g.ui.openPerson(extra.open.person); });
      if (extra.go) btn('➜ Take me there', () => { const g = game(); if (g && g.ui.go) g.ui.go(extra.go); });
      if (extra.more) btn('Not what I’m looking for', () => next(), 'camnext');
      for (const c of extra.chips || []) btn(c, () => ask(c), 'camchip');
      m.appendChild(row); }
    log.appendChild(m); log.scrollTop = log.scrollHeight; }
  // v0.290: CAM "types" for a moment, then the reply lands with a soft chime
  function calm() { return document.body.classList.contains('calm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function camSay(text, extra) {   // replies queue up in order, each with its own moment of typing
    const delay = calm() ? 450 : 700 + Math.min(500, String(text).length * 4);
    C.chain = (C.chain || Promise.resolve()).then(() => new Promise(res => { const log = C.win && C.win.querySelector('.camlog'); if (!log) return res();
      const t = document.createElement('div'); t.className = 'cammsg cam typing'; t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<div class="cambub"><span class="camdots"><i></i><i></i><i></i></span></div>'; log.appendChild(t); log.scrollTop = log.scrollHeight;
      setTimeout(() => { t.remove(); if (C.win) { say('cam', text, extra); try { const x = X(); if (x && x.chime) x.chime(); } catch (e) {} } res(); }, delay); })); }
  function next() {
    C.at++; if (C.at < C.ranked.length) { const a = answerOf(C.ranked[C.at]); camSay(a.text, Object.assign({ more: true }, a)); return; }
    C.misses++;
    camSay(pick(C.data.fallback), { chips: pick([C.data.suggest.slice(0, 4), C.data.suggest.slice(4, 8), C.data.suggest.slice(8)]), go: 'log:handbook' }); }
  async function ask(text) {
    const q = String(text || '').trim().slice(0, 200); if (!q) return; await load(); if (!C.idx) buildIndex(); say('me', q); const nI = norm(q);
    if (C.data.careKeys.some(k => nI.includes(' ' + norm(k).trim() + ' '))) { C.ranked = []; C.at = 0; return camSay(pick(C.data.care)); }
    if (C.data.crude.some(k => nI.includes(' ' + norm(k).trim() + ' '))) { C.ranked = []; C.at = 0; return camSay(pick(C.data.deflect)); }
    C.ranked = rank(q); C.at = 0;
    if (!C.ranked.length) { C.misses++; return camSay(pick(C.data.fallback), { chips: C.data.suggest.slice(0, 4) }); }
    const a = answerOf(C.ranked[0]); camSay(a.text, Object.assign({ more: true }, a)); }
  function place() {   // keep the pill on screen; the window opens beside it
    const p = C.pill; if (!p) { if (C.win) { const W = innerWidth, H = innerHeight, ww = Math.min(380, W - 16), wh = Math.min(480, H - 24); Object.assign(C.win.style, { width: ww + 'px', height: wh + 'px', left: Math.max(8, W - ww - 16) + 'px', top: Math.max(8, (H - wh) / 2) + 'px' }); } return; } const x = X(), st = (x && x.settings && x.settings()) || {}, pos = st.camPill || null, W = innerWidth, H = innerHeight, r = p.getBoundingClientRect();
    let left = pos ? pos.x * W : W - r.width - 10, top = pos ? pos.y * H : H * 0.42; left = Math.max(4, Math.min(W - r.width - 4, left)); top = Math.max(4, Math.min(H - r.height - 4, top));
    p.style.left = left + 'px'; p.style.top = top + 'px';
    if (C.win) { const w = C.win, ww = Math.min(380, W - 16), wh = Math.min(480, H - 24); w.style.width = ww + 'px'; w.style.height = wh + 'px';
      let wl = left + r.width / 2 < W / 2 ? left : left + r.width - ww, wt = top + r.height / 2 < H / 2 ? top + r.height + 6 : top - wh - 6; wl = Math.max(8, Math.min(W - ww - 8, wl)); wt = Math.max(8, Math.min(H - wh - 8, wt)); w.style.left = wl + 'px'; w.style.top = wt + 'px'; } }
  function savePos(left, top) { const x = X(); if (!x || !x.settings) return; const st = x.settings(); st.camPill = { x: left / innerWidth, y: top / innerHeight }; if (x.saveSettings) x.saveSettings(); }
  function show() {   // the pill: in the main game only (not inside races, the Pit, battles, the Game Room or the title)
    const x = X(), st = (x && x.settings && x.settings()) || {}, on = x && game() && st.camChat !== false && !/\b(inbattle|inroom|inmenu|gmenuon)\b/.test(document.body.className);
    if (!on) { if (C.pill) { C.pill.remove(); C.pill = null; } if (C.win && !C.forced) close(); return; }
    if (C.pill) return; const p = document.createElement('button'); p.type = 'button'; p.id = 'campill'; p.className = 'campill'; p.setAttribute('aria-label', 'Talk to CAM. Drag to move; arrow keys move it too.'); p.innerHTML = '<span class="camdot" aria-hidden="true"></span><span>CAM</span>';
    document.body.appendChild(p); C.pill = p; place(); badge();
    let drag = null; p.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, l: p.offsetLeft, t: p.offsetTop, moved: false }; try { p.setPointerCapture(e.pointerId); } catch (er) {} });
    p.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 6) return; drag.moved = true; p.style.left = Math.max(4, Math.min(innerWidth - p.offsetWidth - 4, drag.l + dx)) + 'px'; p.style.top = Math.max(4, Math.min(innerHeight - p.offsetHeight - 4, drag.t + dy)) + 'px'; if (C.win) { savePos(p.offsetLeft, p.offsetTop); place(); } });
    p.addEventListener('pointerup', () => { if (drag && drag.moved) { savePos(p.offsetLeft, p.offsetTop); place(); p._noclick = true; setTimeout(() => { p._noclick = false; }, 50); } drag = null; });
    p.addEventListener('click', () => { if (p._noclick) return; C.win ? close() : open(); });
    p.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault(); const n = e.shiftKey ? 48 : 16; savePos(Math.max(4, Math.min(innerWidth - p.offsetWidth - 4, p.offsetLeft + k[0] * n)), Math.max(4, Math.min(innerHeight - p.offsetHeight - 4, p.offsetTop + k[1] * n))); place(); }); }
  async function open(forced) {   // forced: opened from CAM's console on the Bridge, over the 3D room
    if (forced) C.forced = true; if (C.win) return; const w = document.createElement('div'); w.className = 'camwin'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Talk to CAM');
    w.innerHTML = '<div class="camhead"><span class="camdot" aria-hidden="true"></span><strong>CAM</strong><span class="muted camsub">the Gale’s mind</span><button type="button" class="btn small camx" aria-label="Close the chat">✕</button></div><div class="camlog" role="log" aria-live="polite"></div><form class="camform"><input type="text" class="camin" maxlength="200" autocomplete="off" aria-label="Ask CAM something" placeholder="Ask me anything…"><button class="btn small primary" type="submit">Send</button></form>';
    if (C.forced) w.classList.add('camover'); document.body.appendChild(w); C.win = w; if (C.pill) C.pill.setAttribute('aria-expanded', 'true'); place();
    w.querySelector('.camx').onclick = () => close(); w.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); if (C.pill) C.pill.focus(); } });
    const inp = w.querySelector('.camin'); w.querySelector('.camform').onsubmit = e => { e.preventDefault(); const v = inp.value; inp.value = ''; ask(v); };
    try { await load(); } catch (e) { say('cam', 'My conversation files didn’t load. Try again in a moment.'); return; }
    const x = X(); if (x && x.tip) x.tip('panel:camchat');
    const c = game() && game().SIM.S.captain && game().SIM.S.people[game().SIM.S.captain];
    notesInto(w); C.unread = 0; C.alerts = 0; badge();
    camSay((c ? 'Captain ' + c.name.last + '. ' : '') + pick(['What can I do for you?', 'Ask me anything: the ship, the crew, the stars, or me.', 'I’m listening. I’m always listening, but now officially.']), { chips: C.data.suggest.slice(0, 4) });
    setTimeout(() => inp.focus(), 30); }
  // v0.290: CAM's latest notes (what the old banner showed) and the wake suggestion sit at the top of the chat
  function notesInto(w) { const x = X(); const N = x && x.camNotes ? x.camNotes() : null; if (!N) return; const log = w.querySelector('.camlog'); const box = document.createElement('div'); box.className = 'camnotes';
    if (N.suggest) { const sg = document.createElement('div'); sg.className = 'camsuggest'; const t = document.createElement('div'); t.textContent = 'I suggest waking ' + N.suggest.name + ': ' + N.suggest.reason; sg.appendChild(t); const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small primary'; b.id = 'camsgbtn'; b.textContent = '👤 ' + N.suggest.name; b.onclick = () => { if (x.ui && x.ui.openPerson) x.ui.openPerson(N.suggest.id); }; sg.appendChild(b); box.appendChild(sg); }
    if (N.lines.length) { const h = document.createElement('div'); h.className = 'camnoteh'; h.textContent = 'My recent notes'; box.appendChild(h); for (const l of N.lines) { const d = document.createElement('div'); d.className = 'camnote' + (l.alert ? ' alert' : ''); d.innerHTML = (l.alert ? '<span aria-hidden="true">⚠ </span>' : '') + l.html; box.appendChild(d); } }
    if (box.childNodes.length) log.appendChild(box); }
  function badge() { const p = C.pill; if (!p) return; let b = p.querySelector('.cambadge'); const n = (C.alerts || 0) + (C.unread || 0); p.classList.toggle('alert', !!C.alerts); if (!n) { if (b) b.remove(); p.setAttribute('aria-label', 'Talk to CAM. Drag to move; arrow keys move it too.'); return; }
    if (!b) { b = document.createElement('span'); b.className = 'cambadge'; p.appendChild(b); } b.textContent = n > 9 ? '9+' : String(n); p.setAttribute('aria-label', 'Talk to CAM: ' + n + ' new' + (C.alerts ? ', ' + C.alerts + ' urgent' : '') + '. Drag to move; arrow keys move it too.'); }
  function notify(line) {   // a new CAM line arrived: glow (and count it) unless the chat is open
    if (C.win) { const log = C.win.querySelector('.camlog'); if (log) { const d = document.createElement('div'); d.className = 'camnote live' + (line.alert ? ' alert' : ''); d.innerHTML = (line.alert ? '<span aria-hidden="true">⚠ </span>' : '') + line.html; log.appendChild(d); log.scrollTop = log.scrollHeight; } return; }
    if (line.alert) C.alerts = (C.alerts || 0) + 1; else C.unread = (C.unread || 0) + 1; badge(); const p = C.pill; if (!p) return; p.classList.remove('pulse'); void p.offsetWidth; p.classList.add('pulse'); setTimeout(() => p.classList.remove('pulse'), 1600); }
  function close() { C.chain = null; C.forced = false; if (C.win) { C.win.remove(); C.win = null; } if (C.pill) C.pill.setAttribute('aria-expanded', 'false'); }
  window.CAMCHAT = { init(ctx) { C.ctx = ctx; show(); new MutationObserver(show).observe(document.body, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', place); },
    refresh: show, open, close, ask, notify, rank: q => rank(q).map(r => r.d.kind === 'intent' ? r.d.it.id : 'tip:' + r.d.title), load, _C: C };
})();
