/* Hot Dose (v0.219): CAM's volunteer exposure trial, a push-your-luck table game. Pure rules, no screen: the same seed and the
   same actions give the same game on every device (the fleet sends only the actions). Data: data/hotdose.json, exposure types
   from mutation_looks.json. */
(function (root) {
'use strict';
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);

/* players: [{ id, name, npc, bold 0..1 }]; types: the exposure types on offer (ids); ML: mutation_looks (glyphs, labels) */
function newGame(o) {
  const H = o.H, RU = H.rules, R = rng(o.seed), G = { H, ML: o.ML || { types: {} }, names: o.names || {}, mode: o.mode === 'research' ? 'research' : 'stable', seed: o.seed >>> 0, R, round: 1, turn: 0, uid: 0, tray: [], mix: '', ev: [], log: [], over: null,
    stage: 'pre', used: 0, gunAt: null, dosedThisTurn: false,
    players: o.players.map(p => ({ id: p.id, name: p.name, npc: !!p.npc, bold: p.bold == null ? 0.5 : p.bold, remote: !!p.remote, strain: 0, muts: {}, uses: {}, zones: {}, tools: [], apron: false, acid: 0, out: false, sab: 0, pts: 0, seen: {}, passed: false, doses: 0 })) };
  const all = Object.keys(H.powers).filter(t => !o.types || o.types.includes(t)); G.types = [];
  while (G.types.length < Math.min(RU.typesPerGame, all.length)) { const t = all[Math.floor(R() * all.length)]; if (!G.types.includes(t)) G.types.push(t); }
  say(G, H.text.start); newTray(G); deal(G); startTurn(G); return G; }
const P = G => G.players[G.turn];
const alive = G => G.players.filter(p => !p.out);
const typeName = (G, t) => G.names[t] || (t[0].toUpperCase() + t.slice(1));
const glyph = (G, t) => (G.ML.types[t] || {}).glyph || '•';
function say(G, s, extra) { G.ev.push(Object.assign({ t: 'text', s }, extra || {})); }
function newTray(G) { const RU = G.H.rules, n = alive(G).length + RU.trayExtra, cans = [], hot = G.round >= RU.heatFrom;   // from round heatFrom the trial runs hot: no safe canisters, stronger doses
  if (!hot) { for (let i = 0; i < RU.trayStabs; i++) cans.push({ kind: 'stab' }); for (let i = 0; i < RU.trayDuds; i++) cans.push({ kind: 'dud' }); }
  while (cans.length < Math.max(n, 3)) { const t = G.types[Math.floor(G.R() * G.types.length)], r = G.R(); cans.push({ kind: 'dose', type: t, tier: Math.min(3, (r < 0.45 ? 1 : r < 0.82 ? 2 : 3) + (hot ? 1 : 0)) }); }
  if (hot && !G.hotSaid) { G.hotSaid = true; say(G, G.H.text.hot, { k: 'hot' }); }
  for (const c of cans) c.uid = ++G.uid; shuffle(G, cans); G.tray = cans; for (const p of G.players) p.seen = {}; G.mix = mixText(G); say(G, fill(G.H.text.tray, { mix: G.mix }), { k: 'tray' }); G.ev.push({ t: 'tray' }); }
function mixText(G) { const c = {}; for (const x of G.tray) { const k = x.kind === 'dose' ? x.type : x.kind; c[k] = (c[k] || 0) + 1; }
  return Object.keys(c).map(k => c[k] + ' ' + (k === 'stab' ? 'Stabiliser' : k === 'dud' ? 'Dud' : glyph(G, k) + ' ' + typeName(G, k))).join(', '); }
function shuffle(G, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(G.R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function deal(G) { const RU = G.H.rules, T = G.H.tools; for (const p of G.players) if (!p.out) for (let i = 0; i < RU.drawPerRound && p.tools.length < RU.holdMax; i++) p.tools.push(T[Math.floor(G.R() * T.length)].id); }
function startTurn(G) { const p = P(G); G.stage = p.out ? 'monster' : 'pre'; G.used = 0; G.gunAt = null; G.dosedThisTurn = false;
  if (!p.out && p.uses.fungal && p.strain > 0) { p.strain -= 1; say(G, p.name + '’s spores soak up 1 strain.', { who: p.id, k: 'power' }); } }
function canDesc(G, c) { return !c ? '?' : c.kind === 'stab' ? 'a Stabiliser' : c.kind === 'dud' ? 'a Dud' : glyph(G, c.type) + ' ' + typeName(G, c.type) + ' (tier ' + c.tier + ')'; }

/* what the player whose turn it is can do now (for lists and buttons) */
function options(G) { const p = P(G), H = G.H; if (G.over) return { stage: 'over' };
  if (G.stage === 'monster') return { stage: 'monster', canSab: p.sab !== G.round, rivals: G.players.filter(q => q !== p && q.tools.length).map(q => q.id) };
  const rivals = alive(G).filter(q => q !== p).map(q => q.id);
  if (G.stage === 'after') return { stage: 'after', extra: G.mode === 'research' && G.tray.length > 0 };
  return { stage: 'pre', toolsLeft: H.rules.toolsPerTurn - G.used, tools: p.tools.map((id, i) => Object.assign({ i }, H.tools.find(t => t.id === id))), powers: Object.keys(p.uses).filter(t => p.uses[t] > 0 && H.powers[t] && H.powers[t].when === 'use').map(t => Object.assign({ type: t }, H.powers[t])), rivals, gun: G.gunAt, cans: G.tray.length }; }

function act(G, a) {   // returns '' or why not
  if (G.over) return 'The trial is over.'; const p = P(G), H = G.H; G.log.push(a); let er = '';
  if (a.k === 'tool') er = useTool(G, p, a);
  else if (a.k === 'power') er = usePower(G, p, a);
  else if (a.k === 'dose') { if (G.stage !== 'pre') er = 'Not now.'; else if (!G.tray[a.can]) er = 'Pick a canister.'; else { const at = G.gunAt ? G.players.find(q => q.id === G.gunAt) : p; const c = G.tray.splice(a.can, 1)[0]; if (at !== p) say(G, fill(H.text.forced, { from: p.name, who: at.name }), { who: at.id, k: 'gun' }); hit(G, at, c, at !== p ? p : null, false); G.dosedThisTurn = true; G.stage = 'after'; afterAny(G); if (!G.over && (G.mode !== 'research' || p.out || !G.tray.length)) next(G); } }
  else if (a.k === 'extra') { if (G.stage !== 'after' || G.mode !== 'research' || !G.tray[a.can]) er = 'Not now.'; else { const c = G.tray.splice(a.can, 1)[0]; hit(G, p, c, null, true); afterAny(G); if (!G.over) next(G); } }
  else if (a.k === 'end') { if (G.stage === 'pre') er = 'Take your dose first.'; else next(G); }
  else if (a.k === 'sab') { if (G.stage !== 'monster' || p.sab === G.round) er = 'Not now.'; else { p.sab = G.round;
      if (a.what === 'shake') { shuffle(G, G.tray); for (const q of G.players) q.seen = {}; say(G, '👹 ' + p.name + ' the Monster shakes the tray!', { who: p.id, k: 'sab', tool: 'shake' }); }
      else { const q = G.players.find(x => x.id === a.at && x.tools.length); if (!q) er = 'They have nothing to steal.'; else { const i = Math.floor(G.R() * q.tools.length), t = q.tools.splice(i, 1)[0]; say(G, '👹 ' + p.name + ' the Monster swipes ' + q.name + '’s ' + toolName(G, t) + ' and smashes it.', { who: p.id, k: 'sab', tool: 'siphon', at: q.id }); } }
      if (!er) next(G); } }
  else if (a.k === 'pass') { if (G.stage !== 'monster') er = 'Not now.'; else next(G); }
  else er = 'Unknown move.';
  if (er) G.log.pop(); return er; }
const toolName = (G, id) => (G.H.tools.find(t => t.id === id) || {}).label || id;
function useTool(G, p, a) { const H = G.H; if (G.stage !== 'pre') return 'Not now.'; if (G.used >= H.rules.toolsPerTurn) return 'You’ve used ' + H.rules.toolsPerTurn + ' tools this turn.';
  const id = p.tools[a.i]; if (!id) return 'No such tool.'; const T = H.tools.find(t => t.id === id), riv = G.players.find(q => q.id === a.at && q !== p && !q.out), ev = { who: p.id, k: 'tool', tool: id };
  if (id === 'scanner') { const c = G.tray[a.can]; if (!c) return 'Pick a canister.'; p.seen[c.uid] = 1; say(G, p.name + ' scans canister ' + (a.can + 1) + '.', ev); G.ev.push({ t: 'peek', who: p.id, can: a.can, uid: c.uid, see: canDesc(G, c) }); }
  else if (id === 'stab') { const n = Math.min(p.strain, H.rules.stabRemoves); p.strain -= n; say(G, p.name + ' uses a stabiliser shot: −' + n + ' strain.', Object.assign({ n }, ev)); }
  else if (id === 'tongs') { const x = G.tray[a.can], y = G.tray[a.can2]; if (!x || !y || a.can === a.can2) return 'Pick two canisters.'; G.tray[a.can] = y; G.tray[a.can2] = x; for (const q of G.players) if (q !== p) { delete q.seen[x.uid]; delete q.seen[y.uid]; } say(G, p.name + ' swaps canisters ' + (a.can + 1) + ' and ' + (a.can2 + 1) + '.', ev); }
  else if (id === 'gun') { if (!riv) return 'Pick who to aim at.'; G.gunAt = riv.id; say(G, p.name + ' loads the dose gun and aims at ' + riv.name + '.', Object.assign({ at: riv.id }, ev)); }
  else if (id === 'apron') { p.apron = true; say(G, p.name + ' puts on a lead apron.', ev); }
  else if (id === 'siphon') { if (!riv) return 'Pick a rival.'; if (!riv.tools.length) return riv.name + ' has no tools.'; const t = riv.tools.splice(Math.floor(G.R() * riv.tools.length), 1)[0]; p.tools.push(t); say(G, p.name + ' siphons ' + riv.name + '’s ' + toolName(G, t) + '.', Object.assign({ at: riv.id }, ev)); }
  else if (id === 'shake') { shuffle(G, G.tray); for (const q of G.players) q.seen = {}; say(G, p.name + ' shakes up the tray. Nobody knows what’s where now.', ev); }
  else if (id === 'sample') { if (!riv) return 'Pick a rival.'; const ty = a.type && riv.muts[a.type] ? a.type : Object.keys(riv.muts)[0]; if (!ty) return riv.name + ' has no mutations to copy.'; p.uses[ty] = Math.min(H.rules.usesMax, (p.uses[ty] || 0) + 1); say(G, p.name + ' takes a sample from ' + riv.name + ' and copies ' + H.powers[ty].label + '.', Object.assign({ at: riv.id }, ev)); }
  else return 'That tool does nothing.';
  p.tools.splice(a.i, 1); G.used++; void T; return ''; }
function usePower(G, p, a) { const H = G.H, W = H.powers[a.type]; if (G.stage !== 'pre' || !W || W.when !== 'use' || !(p.uses[a.type] > 0)) return 'Not now.';
  const riv = G.players.find(q => q.id === a.at && q !== p && !q.out), ev = { who: p.id, k: 'power', type: a.type };
  if (a.type === 'bioelectric') { const c = G.tray[a.can]; if (!c) return 'Pick a canister.'; p.seen[c.uid] = 1; say(G, p.name + '’s static sense tingles over canister ' + (a.can + 1) + '.', ev); G.ev.push({ t: 'peek', who: p.id, can: a.can, uid: c.uid, see: canDesc(G, c) }); }
  else if (a.type === 'magnetic') { if (!riv || !riv.tools.length) return 'Pick a rival with tools.'; const t = riv.tools.splice(Math.floor(G.R() * riv.tools.length), 1)[0]; p.tools.push(t); say(G, p.name + '’s pull field yanks ' + riv.name + '’s ' + toolName(G, t) + ' across the table.', ev); }
  else if (a.type === 'corrosive') { if (!riv) return 'Pick a rival.'; riv.acid += 1; say(G, p.name + ' gives ' + riv.name + ' an acid touch. Their next dose counts 1 more.', ev); }
  else if (a.type === 'parasitic') { if (!riv) return 'Pick a rival.'; const n = Math.min(2, p.strain); p.strain -= n; say(G, p.name + ' leeches ' + n + ' strain onto ' + riv.name + '.', ev); riv.strain += n; checkVolatile(G, riv); afterAny(G); }
  else return 'Nothing happens.';
  p.uses[a.type]--; return ''; }
function nextAlive(G, p) { const n = G.players.length, i0 = G.players.indexOf(p); for (let k = 1; k < n; k++) { const q = G.players[(i0 + k) % n]; if (!q.out) return q; } return null; }
function hit(G, v, c, from, extra) { const H = G.H, RU = H.rules, ev = { who: v.id };
  if (from && v.uses.hollow > 0) { v.uses.hollow--; say(G, v.name + '’s hollow shell swallows the shot. Blocked!', Object.assign({ k: 'block', type: 'hollow' }, ev)); return; }
  if (from && v.uses.glassform > 0) { v.uses.glassform--; say(G, v.name + '’s mirror skin bounces it back at ' + from.name + '!', Object.assign({ k: 'block', type: 'glassform' }, ev)); return hit(G, from, c, null, false); }
  if (v.apron) { v.apron = false; say(G, 'The lead apron soaks it up. ' + v.name + ' is fine.', Object.assign({ k: 'block', tool: 'apron' }, ev)); return; }
  if (c.kind === 'dose' && v.uses.volcanic > 0 && !v.passed) { const q = nextAlive(G, v); if (q && q !== v) { v.uses.volcanic--; say(G, v.name + '’s heat pass flings it to ' + q.name + '!', Object.assign({ k: 'block', type: 'volcanic' }, ev)); q.passed = true; hit(G, q, c, null, false); q.passed = false; return; } }
  if (c.kind === 'dud') { say(G, fill(H.text.dud, { who: v.name }), Object.assign({ k: 'dud' }, ev)); return; }
  if (c.kind === 'stab') { const n = Math.min(v.strain, RU.stabRemoves); v.strain -= n; say(G, fill(H.text.stab, { who: v.name, n }), Object.assign({ k: 'stab', n }, ev)); return; }
  const had = Object.keys(v.muts), stack = !!v.muts[c.type]; let gain = c.tier + v.acid; v.acid = 0; const gills = v.uses.abyssal > 0; if (gills) { v.uses.abyssal--; gain = 0; }
  const clash = !stack && had.some(t => H.clashes.some(([a, b]) => (a === t && b === c.type) || (b === t && a === c.type))); if (clash && !gills) gain += RU.clashAdds;
  const combo = !stack && had.some(t => H.combos.some(([a, b]) => (a === t && b === c.type) || (b === t && a === c.type)));
  v.muts[c.type] = (v.muts[c.type] || 0) + 1; v.uses[c.type] = Math.min(RU.usesMax, (v.uses[c.type] || 0) + 1); v.doses++;
  let zone = Object.keys(v.zones).find(z => v.zones[z].type === c.type); if (zone) v.zones[zone].tier = Math.min(3, v.zones[zone].tier + 1); else { zone = RU.zones.find(z => !v.zones[z]) || RU.zones[Math.floor(G.R() * RU.zones.length)]; v.zones[zone] = { type: c.type, tier: Math.max(1, Math.min(3, c.tier)) }; }
  v.strain += gain; const bits = [gills ? 'Deep gills: no strain!' : '+' + gain + ' strain' + (clash ? ' (it clashes!)' : '') + '.'];
  if (stack) bits.push('It stacks: ' + H.powers[c.type].label + ' gets stronger.'); else bits.push('New power: ' + H.powers[c.type].label + '.'); if (combo) bits.push('Combo!');
  say(G, fill(H.text.dose, { who: v.name, glyph: glyph(G, c.type), type: typeName(G, c.type), tier: c.tier, gain: bits.join(' ') }), Object.assign({ k: 'dose', type: c.type, tier: c.tier, zone, stack, clash, gain }, ev));
  G.ev.push({ t: 'mutate', who: v.id, type: c.type, zone, tier: v.zones[zone].tier });
  checkVolatile(G, v);
  if (G.mode === 'research' && !v.out) { const PT = RU.points; v.pts += (stack ? PT.stack : PT.newType) + (combo ? PT.combo : 0) + (extra ? PT.extraDose : 0); } }
function checkVolatile(G, v) { const H = G.H; if (v.out || v.strain < H.rules.volatileAt) return;
  if (v.uses.cryonic > 0) { v.uses.cryonic--; v.strain = H.rules.volatileAt - 1; say(G, v.name + ' freezes solid at ' + v.strain + ' strain. Cold sleep saves them!', { who: v.id, k: 'block', type: 'cryonic' }); return; }
  v.out = true; v.tools = []; v.apron = false; say(G, fill(H.text.volatile, { who: v.name }), { who: v.id, k: 'volatile' }); G.ev.push({ t: 'volatile', who: v.id }); }
function afterAny(G) { const RU = G.H.rules, st = alive(G); if (st.length <= 1) return finish(G); if (!G.tray.length) newTray(G); void RU; }
function next(G) { if (G.over) return; const n = G.players.length; let k = 0;
  do { G.turn = (G.turn + 1) % n; if (G.turn === 0) { G.round++; if (G.mode === 'research' && G.round > G.H.rules.roundLimit) return finish(G); newTray(G); deal(G); say(G, '— Round ' + G.round + ' —', { k: 'round' }); } k++; }
  while (k <= n && G.players[G.turn].out && G.players[G.turn].sab === G.round);
  startTurn(G); }
function finish(G) { const st = alive(G); let w;
  if (G.mode === 'stable') w = st[0] || G.players.slice().sort((a, b) => a.strain - b.strain)[0];
  else w = G.players.slice().sort((a, b) => (b.pts - a.pts) || ((a.out ? 1 : 0) - (b.out ? 1 : 0)) || (a.strain - b.strain))[0];
  G.over = { winner: w.id, why: G.mode === 'stable' ? w.name + ' is the last one stable' : w.name + ' has the most research points (' + w.pts + ')' };
  say(G, fill(G.H.text.win, { who: w.name }), { who: w.id, k: 'win' }); G.ev.push({ t: 'win', who: w.id }); G.stage = 'over'; }

/* the crew's turns: what a bold or careful volunteer does (uses the game's own dice, so fleet copies agree) */
function npcMove(G) { const p = P(G), H = G.H, RU = H.rules, O = options(G); if (G.over) return null; G.NR = G.NR || rng(G.seed * 3 + 11); const R = G.NR;   // its own dice: the crew's choices travel as actions, so they mustn't move the rules' dice
  const rivals = alive(G).filter(q => q !== p), lead = rivals.slice().sort((a, b) => G.mode === 'research' ? b.pts - a.pts : a.strain - b.strain)[0], weak = rivals.slice().sort((a, b) => b.strain - a.strain)[0];
  if (O.stage === 'monster') { if (!O.canSab) return { k: 'pass' }; const rich = G.players.filter(q => q !== p && !q.out && q.tools.length).sort((a, b) => b.tools.length - a.tools.length)[0]; return rich && R() < 0.7 ? { k: 'sab', what: 'steal', at: rich.id } : { k: 'sab', what: 'shake' }; }
  const margin = Math.round(H.npc.safeMargin - p.bold * (H.npc.safeMargin - H.npc.boldMargin)), room = RU.volatileAt - p.strain;
  const known = i => p.seen[G.tray[i] && G.tray[i].uid] ? G.tray[i] : null, cost = c => c.kind === 'dose' ? c.tier + p.acid : c.kind === 'stab' ? -2 : 0;
  const pick = () => { let best = -1, bv = 1e9; for (let i = 0; i < G.tray.length; i++) { const c = known(i), v = c ? cost(c) : 2.1; if (v < bv) { bv = v; best = i; } } return { i: best, v: bv }; };
  if (O.stage === 'after') { const c = pick(); return O.extra && c.v < room - margin - 1 && R() < p.bold ? { k: 'extra', can: c.i } : { k: 'end' }; }
  if (O.toolsLeft > 0) { const has = id => p.tools.indexOf(id);
    if (has('stab') >= 0 && room <= margin + 1 && p.strain > 0) return { k: 'tool', i: has('stab') };
    if (has('scanner') >= 0) { const u = G.tray.findIndex((c, i) => !known(i)); if (u >= 0) return { k: 'tool', i: has('scanner'), can: u }; }
    if (has('apron') >= 0 && !p.apron && room <= margin + 2) return { k: 'tool', i: has('apron') };
    if (has('siphon') >= 0 && rivals.some(q => q.tools.length) && p.tools.length < 3) return { k: 'tool', i: has('siphon'), at: rivals.filter(q => q.tools.length).sort((a, b) => b.tools.length - a.tools.length)[0].id };
    if (has('sample') >= 0) { const q = rivals.find(x => Object.keys(x.muts).some(t => H.powers[t].when !== 'turn')); if (q) return { k: 'tool', i: has('sample'), at: q.id, type: Object.keys(q.muts).find(t => H.powers[t].when !== 'turn') }; }
    const c = pick(); if (has('gun') >= 0 && !G.gunAt && (c.v >= room - margin || (p.bold > 0.6 && c.v >= 2 && R() < 0.5))) return { k: 'tool', i: has('gun'), at: (p.bold > 0.5 ? weak : lead).id }; }
  for (const w of O.powers || []) { if (w.type === 'parasitic' && p.strain >= 3) return { k: 'power', type: w.type, at: weak.id }; if (w.type === 'bioelectric') { const u = G.tray.findIndex((c, i) => !known(i)); if (u >= 0) return { k: 'power', type: w.type, can: u }; } if (w.type === 'magnetic' && rivals.some(q => q.tools.length)) return { k: 'power', type: w.type, at: rivals.find(q => q.tools.length).id }; if (w.type === 'corrosive') return { k: 'power', type: w.type, at: lead.id }; }
  const c = pick(); return { k: 'dose', can: Math.max(0, c.i) }; }
/* bring a fresh game up to date from a list of actions (fleet tables) */
function replay(G, log) { for (const a of log || []) { if (G.over) break; act(G, a); } G.ev = []; return G; }
function drain(G) { const e = G.ev; G.ev = []; return e; }
const HD = { newGame, options, act, npcMove, replay, drain, canDesc, typeName, glyph, mixText, toolName, rng, alive };
root.HD = HD; if (typeof module !== 'undefined') module.exports = HD;
})(typeof window !== 'undefined' ? window : globalThis);
