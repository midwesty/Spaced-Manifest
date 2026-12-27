/* SPACED: Manifest — Hull Running (v0.259 prototype, v0.262 prototype 2, v0.268 prototype 3). Pure race engine: no page code.
   Prototype 3: races run over real ships' hulls. summary(S) packs a ship; genTrack() lays a course over it (keel loop or a
   topside circuit) and turns the parts it crosses into hazards (on visible cycles; the dice decide), breakable pieces and
   extra routes. Runners are built from parts; their abilities (jump, glide, climb, bash, float) open routes. Each stretch, in
   race order, racers claim routes (each has room for so many), spend their own clock on minor moves and commit one major move.
   Race conditions (meteors, solar wind, raiders, ion storm, nebula) add warned events. Pieces wreck into rubble for the rest of
   the race. Crates hold two items, better the further back you are. Same setup + same plans = same race. */
(function (root) {
'use strict';
function rng(R) { let t = (R.rng = (R.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (R, a) => a[Math.floor(rng(R) * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hstr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/* ---- ships and courses ---- */
function summary(S) {   // a ship packed for a race: hull cells per deck, parts, name (no people, no private anything)
  const d0 = S.decks[0]; return { name: S.shipName || 'The ship', W: d0.w, H: d0.h, paint: Object.assign({}, S.paint || {}), decks: S.decks.map(d => ({ level: d.level || 0, hull: d.hull.map(v => v ? 1 : 0).join('') })), parts: (S.parts || []).map(p => ({ part: p.part, deck: p.deck, x: p.x, y: p.y, face: p.face })) }; }
function grid(sum) { const W = sum.W, Hh = sum.H, top = new Array(W * Hh).fill(-1), bot = new Array(W * Hh).fill(99);
  for (const d of sum.decks) for (let i = 0; i < W * Hh; i++) if (d.hull[i] === '1') { top[i] = Math.max(top[i], d.level + 1); bot[i] = Math.min(bot[i], d.level); }
  return { W, Hh, top: (x, y) => x < 0 || y < 0 || x >= W || y >= Hh ? -1 : top[y * W + x], bot: (x, y) => x < 0 || y < 0 || x >= W || y >= Hh ? 99 : bot[y * W + x] }; }
function genTrack(sum, tpl, H, seed) {
  const G = grid(sum), q = H.rules, PF = H.partFeatures || {}, rowsN = []; for (let y = 0; y < G.Hh; y++) { let n = 0; for (let x = 0; x < G.W; x++) if (G.top(x, y) > 0) n++; rowsN.push(n); }
  const best = Math.max(...rowsN); if (best < 8) return null; const mid = (G.Hh - 1) / 2, yc = rowsN.map((n, y) => [n - Math.abs(y - mid) * 0.6, y]).sort((a, b) => b[0] - a[0])[0][1];
  const firstRow = rowsN.findIndex(n => n > 0), lastRow = rowsN.length - 1 - rowsN.slice().reverse().findIndex(n => n > 0);
  const ext = y => { let a = -1, b = -1; for (let x = 0; x < G.W; x++) if (G.top(x, y) > 0) { if (a < 0) a = x; b = x; } return [a, b]; };
  const goodRow = y => y >= 0 && y < G.Hh && rowsN[y] >= best * 0.55; const side = [3, 2, 4, 1, 5].flatMap(d => [yc - d, yc + d]).filter(goodRow);
  const yA = side.find(y => y < yc), yB = side.find(y => y > yc), [x0, x1] = ext(yc);
  const st = [], mk = (zone, label, about, lanes) => st.push({ id: 's' + st.length, zone, label, about, lanes });
  const tops = () => [yc, yA, yB].filter(y => y != null);
  if (tpl === 'topside') { const ya = yA != null ? yA : yc - 1, yb = yB != null ? yB : yc + 1, [a0, a1] = ext(ya), [b0, b1] = ext(yb), n = 3;
    for (let i = 0; i < n; i++) mk('top', ['Bow straight', 'Midships run', 'Aft run'][i], 'Over the top of the hull, down the port side.', { rows: [ya, ya - 1, yc].filter(goodRow), xa: Math.round(a1 - (a1 - a0) * i / n), xb: Math.round(a1 - (a1 - a0) * (i + 1) / n) });
    mk('top', 'Stern hairpin', 'Swing across the stern, past the engines.', { cross: true, x: Math.max(a0, b0), ya, yb });
    for (let i = 0; i < n; i++) mk('top', ['Aft return', 'Midships return', 'Bow return'][i], 'Back up the starboard side of the hull.', { rows: [yb, yb + 1, yc].filter(goodRow), xa: Math.round(b0 + (b1 - b0) * i / n), xb: Math.round(b0 + (b1 - b0) * (i + 1) / n) });
    mk('top', 'Bow hairpin', 'Swing across the bow.', { cross: true, x: Math.min(a1, b1), ya: yb, yb: ya }); }
  else { const n = 3; for (let i = 0; i < n; i++) mk('top', ['Bow run', 'Midships', 'Aft deck'][i], 'Over the top of the hull, bow to stern.', { rows: tops(), xa: Math.round(x1 - (x1 - x0) * i / n), xb: Math.round(x1 - (x1 - x0) * (i + 1) / n) });
    mk('stern', 'Engine drop', 'Over the stern edge and down past the engines.', { rows: tops() });
    for (let i = 0; i < n; i++) mk('under', ['Keel run', 'Underbelly', 'Forward keel'][i], 'Upside down along the underside, on magnetic plating.', { rows: tops(), xa: Math.round(x0 + (x1 - x0) * i / n), xb: Math.round(x0 + (x1 - x0) * (i + 1) / n) });
    mk('bow', 'Bow climb', 'Up the face of the bow and back over the top.', { rows: tops() }); }
  const T = { id: 'ship:' + tpl, label: (tpl === 'topside' ? 'Topside Circuit' : 'Keel Loop') + ': ' + sum.name, ship: sum.name, template: tpl, stretches: [] };
  // v0.292: extra routes run a lane over from the centre line, on the plating (they used to lie on top of it, or under it)
  const beside = (path, zone, dz) => path.map(p => { const x = Math.floor(p[0]), z = Math.floor(p[2]) + dz, t = zone === 'top' ? G.top(x, z) : zone === 'under' ? G.bot(x, z) : 1; return [p[0], zone === 'top' ? Math.max(p[1], t) : zone === 'under' ? Math.min(p[1], t) : p[1], p[2] + dz * 0.95, p[3], p[4], p[5]]; });
  for (const s of st) { const ways = [], L = s.lanes;
    const lanePath = (y, xa, xb, zone) => { const pts = [], dx = xb >= xa ? 1 : -1; let steps = 0, gaps = 0, prev = null;
      for (let x = xa; dx > 0 ? x <= xb : x >= xb; x += dx) { const t = zone === 'under' ? G.bot(x, y) : G.top(x, y); if (zone === 'under' ? t > 90 : t < 0) { gaps++; continue; } if (prev != null && prev !== t) steps++; prev = t; pts.push([x + 0.5, t, y + 0.5, 0, zone === 'under' ? -1 : 1, 0]); }
      return { pts, steps, gaps }; };
    const feats = (way, face, cells) => { for (const p of sum.parts) { if (p.face !== face || !cells.has(p.x + ',' + p.y)) continue; const f = PF[p.part]; if (!f) continue;
        let bi = 0, bd = 99; way.path.forEach((pt, i) => { const d = Math.abs(pt[0] - 0.5 - p.x) + Math.abs(pt[2] - 0.5 - p.y); if (d < bd) { bd = d; bi = i; } }); const at = bi / Math.max(1, way.path.length - 1);
        if (f.hazard && !way.hazards.some(h => h.id === f.hazard.id)) way.hazards.push(Object.assign({}, f.hazard, { phase: hstr(seed + ':' + s.id + ':' + way.id + f.hazard.id) % f.hazard.every, at, part: p.part, px: p.x + 0.5, pz: p.y + 0.5 }));
        if (f.piece && way.pieces.length < 2 && !way.pieces.some(x => x.id === f.piece.id)) way.pieces.push(Object.assign({}, f.piece, { uid: s.id + ':' + way.id + ':' + f.piece.id, at, part: p.part }));
        if (f.route) way.hangar = f.route; } };
    const addLane = (y, i) => { let P, face, lab; const cells = new Set();
      if (L.cross) { const pts = [], xx = L.x + (i - 1) * (s.label.startsWith('Stern') ? 1 : -1); for (let yy = L.ya; L.yb > L.ya ? yy <= L.yb : yy >= L.yb; yy += L.yb > L.ya ? 1 : -1) { const t = G.top(xx, yy); if (t > 0) { pts.push([xx + 0.5, t, yy + 0.5, 0, 1, 0]); cells.add(xx + ',' + yy); } } P = { pts, steps: 0, gaps: 0 }; face = 'top'; lab = ['Tight line', 'Middle line', 'Wide line'][i] || 'Line'; }
      else if (s.zone === 'stern' || s.zone === 'bow') { const up = s.zone === 'bow', xx = up ? ext(y)[1] : ext(y)[0], x = up ? xx + 1 : xx, tt = G.top(xx, y), bb = G.bot(xx, y), pts = [];
        for (let k = 0; k <= 6; k++) pts.push([x, up ? bb + (tt - bb) * k / 6 : tt - (tt - bb) * k / 6, y + 0.5, up ? 1 : -1, 0, 0]); P = { pts, steps: 0, gaps: 0 }; face = up ? 'e' : 'w'; for (let yy = y - 2; yy <= y + 2; yy++) cells.add(xx + ',' + yy);
        lab = (up ? 'Up the bow' : 'Down the stern') + (i === 0 ? ', centre' : y < yc ? ', port side' : ', starboard side'); }
      else { P = lanePath(y, L.xa, L.xb, s.zone); face = s.zone === 'under' ? 'bottom' : 'top'; for (const pt of P.pts) for (let d = -1; d <= 1; d++) cells.add(Math.floor(pt[0]) + ',' + (Math.floor(pt[2]) + d)); lab = y === yc ? 'Centre line' : (Math.abs(y - yc) > 2 && (L.rows || []).some(o => o !== y && o !== yc && (o < yc) === (y < yc)) && Math.abs(y - yc) > Math.abs((L.rows.find(o => o !== y && o !== yc && (o < yc) === (y < yc))) - yc) ? 'Outer ' : '') + (y < yc ? 'port line' : 'starboard line'); lab = lab[0].toUpperCase() + lab.slice(1); if (ways.some(w => w.label === lab)) lab = 'Inner ' + lab.toLowerCase(); }
      if (!P.pts.length) return null; const w = { id: 'l' + i, label: lab, kind: P.steps ? 'steps' : P.gaps ? 'gappy' : s.zone === 'under' ? 'keel' : 'plating', path: P.pts, steps: P.steps, gaps: P.gaps, hazards: [], pieces: [], room: (y === yc || (y == null && i === 1)) ? 3 : 2, risk: 0.03 + P.steps * 0.025 + P.gaps * 0.04, row: y };
      w.base = q.unitTime * Math.max(4, P.pts.length) + P.steps * q.stepTime + P.gaps * q.gapTime; feats(w, face, cells); ways.push(w); return w; };
    (L.cross ? [null, null, null] : (L.rows || [yc]).slice(0, 3)).forEach((y, i) => addLane(y, i));
    if (!ways.length) continue; const main = ways[0], hasPiece = ways.some(w => w.pieces.length), hasStep = ways.some(w => w.steps || w.gaps), hang = ways.find(w => w.hangar);
    if (hang && ways.length < 4) ways.push({ id: 'hangar', label: hang.hangar.label, kind: 'tunnel', path: beside(main.path, s.zone, 1), hazards: [], pieces: [], room: 2, risk: 0.07, base: main.base * hang.hangar.time, about: hang.hangar.about || '' });
    const extra = (H.extraRoutes || []).filter(x => (x.id === 'wall' && (s.zone === 'top' || s.zone === 'under') && !L.cross) || (x.id === 'fly' && s.zone !== 'under') || (x.id === 'leap' && (hasStep || s.zone === 'stern')) || (x.id === 'smash' && (hasPiece || ways.some(w => w.hazards.length >= 2))));
    for (const x of extra) { if (ways.length >= 4) break; let path;
      if (x.id === 'fly') path = main.path.map((p, k, a) => [p[0] + (s.zone === 'stern' ? -1.5 * Math.sin(k / Math.max(1, a.length - 1) * Math.PI) : 0), p[1] + (s.zone === 'stern' ? 0 : Math.sin(k / Math.max(1, a.length - 1) * Math.PI) * 2.2 + 0.3), p[2], p[3], p[4], p[5]]);
      else if (x.id === 'wall') { const r0 = (L.rows || [yc])[0], port = r0 !== yc ? r0 < yc : (s.id.charCodeAt(1) % 2) === 0, cells = new Set();
        path = main.path.map(p => { const cx = Math.floor(p[0]); let yE = port ? firstRow : lastRow; for (let yy = 0; yy < G.Hh; yy++) { const y2 = port ? yy : G.Hh - 1 - yy; if (G.top(cx, y2) > 0) { yE = y2; break; } }
          cells.add(cx + ',' + yE); const mid = (G.top(cx, yE) + G.bot(cx, yE)) / 2; return [p[0], mid, port ? yE : yE + 1, 0, 0, port ? -1 : 1]; });
        const ww = { id: x.id, label: x.label, kind: x.kind, needs: x.needs, air: false, path, hazards: [], pieces: [], room: 2, risk: 0.05, base: main.base * x.time, about: x.about }; feats(ww, port ? 'n' : 's', cells); ways.push(ww); continue; }
      else path = beside(main.path, s.zone, -1);
      ways.push({ id: x.id, label: x.label, kind: x.kind, needs: x.needs, air: !!x.air, path, hazards: [], pieces: [], room: 2, risk: x.air ? q.airRisk : 0.05, base: main.base * x.time, about: x.about }); }
    T.stretches.push({ id: s.id, label: s.label, about: s.about, zone: s.zone, ways }); }
  if (T.stretches.length < 4) return null; const HT = [], HB = []; for (let y = 0; y < G.Hh; y++) for (let x = 0; x < G.W; x++) { HT.push(G.top(x, y)); HB.push(G.bot(x, y)); } T.hull = { W: G.W, H: G.Hh, top: HT, bot: HB }; return T; }
/* ---- runners from parts ---- */
function buildOf(H, r) { if (r.build && r.build.parts) return r.build; const c = H.chassis.find(x => x.id === r.chassis) || H.chassis[0]; return { preset: c.id, parts: Object.assign({}, c.parts || {}) }; }
function runnerStats(H, build) { const P = id => (H.runnerParts || []).find(p => p.id === id), C = { speed: 1, grip: 1, air: 1, armor: 1, cool: 1, abilities: [], moves: [], tags: [], looks: {} };
  const mk = sl => Math.max(1, Math.min(3, (build.mk || {})[sl] || 1)) - 1, core = P((build.parts || {}).core); if (core) { Object.assign(C, core.stats || {}); if (mk('core')) { C.speed += 0.005 * mk('core'); C.armor += 0.04 * mk('core'); } }
  for (const sl in build.parts || {}) { const p = P(build.parts[sl]); if (!p) continue; C.looks[sl] = p.look; if (p.start) C.start = p.start; if (sl !== 'core') for (const k in p.stats || {}) { const v = p.stats[k]; C[k] = (C[k] || 0) + (v > 0 ? v * (1 + 0.25 * mk(sl)) : v * (1 - 0.2 * mk(sl))); } if (sl !== 'core' && mk(sl)) C.grip += 0.004 * mk(sl);
    for (const a of p.abilities || []) if (!C.abilities.includes(a)) C.abilities.push(a); for (const m of p.moves || []) if (!C.moves.includes(m)) C.moves.push(m); for (const t of p.tags || []) if (!C.tags.includes(t)) C.tags.push(t); }
  const pre = H.chassis.find(c => c.id === build.preset); if (pre) { C.moves = pre.moves.slice(); C.label = pre.label; C.colors = pre.colors; if (!build.parts || !build.parts.core) Object.assign(C, { speed: pre.speed, grip: pre.grip, air: pre.air, armor: pre.armor }); } else { C.label = build.label || 'Custom runner'; C.colors = build.colors || ['#8a929a', '#22252a']; }
  for (const m of C.moves) for (const t of ((H.moves.find(x => x.id === m) || {}).tags || [])) if (!C.tags.includes(t)) C.tags.push(t); return C; }
/* ---- a race ---- */
function create(setup, H) {   // setup: { seed, laps, track | ship + template, cond, racers: [{ id, name, chassis | build, you, style, look }] }
  let TR = null; if (setup.ship) TR = genTrack(setup.ship, setup.template || 'keel', H, setup.seed >>> 0); if (!TR) TR = H.tracks.find(t => t.id === setup.track) || H.tracks[0];
  const R = { v: 3, rng: (setup.seed >>> 0) || 7, laps: setup.laps || H.rules.laps, track: TR.id, lap: 1, si: 0, done: false, log: [], ev: 0, racers: [], plans: {}, last: {}, stretchNo: 0, minors: {}, crates: {}, cond: setup.cond || 'clear', pieces: {}, fires: {}, warnNow: null, rec: [] };
  Object.defineProperty(R, 'H', { value: H, enumerable: false, writable: true }); Object.defineProperty(R, 'T', { value: TR, enumerable: false, writable: true });
  for (const s of TR.stretches) for (const w of s.ways) for (const p of w.pieces || []) R.pieces[p.uid] = { hp: p.hp, max: p.hp, state: 'intact' };
  setup.racers.forEach((r, i) => { const build = buildOf(H, r), C = runnerStats(H, build);
    R.racers.push({ id: r.id, name: r.name, chassis: build.preset || r.chassis || 'custom', build, you: !!r.you, style: r.style || 'push', look: r.look || null, colors: r.colors || null, mark: r.mark || null, num: r.num || null, t: i * 0.15, heat: 0, flow: 0, charges: {}, finished: false, place: null, mishaps: 0,
      power: 100, boost: C.startBoost ? Math.round(C.startBoost) : 0, glide: 0, item: C.start || null, item2: null, armed: false, ticks: H.rules.ticks || 3, grip: 0, u: -i * 0.03, hits: 0, shield: 0, turbo: 0, od: 0, warp: 0, wrecks: 0 });
    Object.defineProperty(R.racers[i], 'C', { value: C, enumerable: false, writable: true }); });
  newLap(R); say(R, 'start', {}); return R; }
function Q(R) { return R.H.rules; }
function T(R) { return R.T || R.H.tracks.find(t => t.id === R.track); }
function stretch(R) { return T(R).stretches[R.si]; }
function CH(R, r) { return r.C || runnerStats(R.H, buildOf(R.H, r)); }
function can(R, r, ab) { return !ab || CH(R, r).abilities.includes(ab); }
function MV(R, id) { return R.H.moves.find(m => m.id === id); }
function WP(R, id) { return (R.H.weapons || []).find(w => w.id === id); }
function MN(R, id) { return (R.H.minor || []).find(m => m.id === id); }
function COND(R) { return (R.H.conditions || []).find(c => c.id === R.cond) || { id: 'clear' }; }
function newLap(R) { for (const r of R.racers) { r.charges = {}; for (const m of CH(R, r).moves) r.charges[m] = 1; }
  R.crates = {}; if (!(R.H.weapons || []).length) return; for (const s of T(R).stretches) for (const w of s.ways) if (rng(R) < (Q(R).pickupChance || 0)) (R.crates[s.id] = R.crates[s.id] || {})[w.id] = 1; }
function say(R, k, v) { const L = (R.H.announcer || {})[k]; if (!L || !L.length) return; let t = pick(R, L); for (const x in v) t = t.split('{' + x + '}').join(v[x]); R.log.push({ i: R.ev++, cam: true, text: t, lap: R.lap, si: R.si }); }
function standings(R) { return R.racers.slice().sort((a, b) => (a.finished === b.finished ? 0 : a.finished ? -1 : 1) || a.t - b.t); }
function claims(R) { const c = {}; for (const id in R.plans) { const w = R.plans[id].way; (c[w] = c[w] || []).push(id); } return c; }
function roomOf(R, w) { return w.room || Q(R).room || 2; }
function isFull(R, w, rid) { const c = claims(R)[w.id] || []; return c.filter(x => x !== rid).length >= roomOf(R, w); }
function rubble(R, w) { return (w.pieces || []).some(p => (R.pieces[p.uid] || {}).state === 'rubble'); }
function damaged(R, w) { return (w.pieces || []).some(p => (R.pieces[p.uid] || {}).state === 'damaged'); }
const ABL = { climb: 'climb', glide: 'glide', jump: 'jump', bash: 'smash through', float: 'float' };
function locked(R, r, w) { return w.needs && !can(R, r, w.needs) ? 'Needs a runner that can ' + (ABL[w.needs] || w.needs) + '.' : ''; }
function hazardNow(R, h) { return (R.stretchNo + (h.phase || 0)) % (h.every || 1) === 0; }
const getsOver = (R, r) => ['bash', 'climb', 'glide'].some(a => can(R, r, a));
function wayTime(R, r, w, thr) { const C = CH(R, r), q = Q(R); let t = w.base / C.speed * q.throttle[thr].time * (1 - r.flow / 100 * 0.12);
  if (rubble(R, w)) t *= getsOver(R, r) ? q.rubbleTime : 1.4; if (r.turbo > 0) t *= 0.94; if (r.od > 0) t *= 0.85;
  const cd = COND(R); if (cd.tail && R.si % 2 === 0) t *= cd.tail; return t; }
function riskOf(R, r, w, thr, move) { const q = Q(R), C = CH(R, r); if (r.od > 0) return 0; if (move && (MV(R, move) || {}).kind === 'safe') return 0;
  let k = (w.risk || 0) + q.throttle[thr].risk + r.heat / 400 + (r.grip || 0) + (damaged(R, w) ? q.debrisRisk : 0) + (rubble(R, w) && !getsOver(R, r) ? 0.15 : 0);
  if (w.air && COND(R).cross) k += COND(R).cross; k /= C.grip * (w.air ? C.air : 1) * Math.pow(C.armor, 0.5); if (move === 'gap_leap' && w.air) k = 0; if (w.air && r.glide >= (q.glideUse || 40)) k *= q.glideRisk || 0.5; return Math.max(0, k); }
function canThrottle(R, r, k) { const t = Q(R).throttle[k]; return !!t && (!t.needBoost || r.boost >= t.needBoost); }
function hazChance(R, r, h, thr) { if (r.od > 0) return 0; let c = h.chance; if (h.float && can(R, r, 'float')) c *= Q(R).floatHazard || 0.4; if (thr === 'safe') c *= Q(R).hazardSafe; if (r.grip) c *= Q(R).hazardGrip; return c; }
function fireOn(R, s, w) { const f = R.fires[s.id + '|' + w.id]; return f && f >= R.stretchNo ? f : 0; }
function preview(R, rid) { const s = stretch(R), r = R.racers.find(x => x.id === rid), C = CH(R, r), q = Q(R), cl = claims(R), crates = R.crates[s.id] || {}, cd = COND(R);
  const ways = s.ways.map(w => { const who = (cl[w.id] || []).filter(x => x !== rid), lk = locked(R, r, w);
    return { id: w.id, label: w.label, kind: w.kind || 'plating', air: !!w.air, needs: w.needs || null, locked: lk, about: w.about || '', good: !!w.needs && !lk, room: roomOf(R, w), taken: who.map(x => R.racers.find(y => y.id === x).name), full: who.length >= roomOf(R, w), crate: crates[w.id] ? 'crate' : null,
      hazards: (w.hazards || []).map(h => ({ id: h.id, label: h.label, icon: h.icon, now: hazardNow(R, h), inTurns: hazardNow(R, h) ? 0 : (h.every - ((R.stretchNo + h.phase) % h.every)) % h.every, chance: Math.round(hazChance(R, r, h, 'push') * 100), floats: !!(h.float && can(R, r, 'float')) })),
      pieces: (w.pieces || []).map(p => ({ uid: p.uid, label: p.label, icon: p.icon, state: (R.pieces[p.uid] || {}).state || 'intact', tags: p.tags })), rubble: rubble(R, w), fire: !!fireOn(R, s, w),
      time: Object.fromEntries(Object.keys(q.throttle).map(k => [k, +wayTime(R, r, w, k).toFixed(2)])), risk: Object.fromEntries(Object.keys(q.throttle).map(k => [k, Math.round(clamp(riskOf(R, r, w, k, null), 0, 0.95) * 100)])) }; });
  const moves = C.moves.filter(m => r.charges[m] > 0).map(m => MV(R, m)).filter(Boolean), W = r.item && WP(R, r.item);
  if (W && r.armed && W.kind !== 'self') moves.push({ id: 'fire', label: 'Fire: ' + W.label, about: W.about, kind: 'fire', icon: W.icon });
  const wrecks = []; for (const w of s.ways) for (const p of w.pieces || []) { const ps = R.pieces[p.uid]; if (!ps || ps.state === 'rubble') continue; const tg = C.tags.find(t => p.tags.includes(t)); if (tg) wrecks.push({ id: 'wreck:' + p.uid, label: 'Wreck the ' + p.label + ' on the ' + w.label.toLowerCase(), way: w.id, tag: tg }); }
  const order = standings(R).filter(x => !x.finished), pos = order.indexOf(r);
  return { stretch: s, lap: R.lap, laps: R.laps, n: R.si + 1, of: T(R).stretches.length, ways, moves, wrecks, ticks: r.ticks, bars: { heat: Math.round(r.heat), power: Math.round(r.power), boost: Math.round(r.boost), glide: Math.round(r.glide) },
    item: r.item ? Object.assign({}, WP(R, r.item), { armed: r.armed }) : null, item2: r.item2 ? Object.assign({}, WP(R, r.item2)) : null, throttles: Object.keys(q.throttle).filter(k => canThrottle(R, r, k)), minors: (R.H.minor || []).map(m => Object.assign({}, m, { why: minorWhy(R, r, m) })),
    pos: pos + 1, ahead: order.slice(0, pos).map(x => x.id), planned: Object.keys(R.plans), cond: cd, warn: R.warnNow && R.warnNow.si === R.si && R.warnNow.stretchNo === R.stretchNo ? R.warnNow : null, abilities: C.abilities, shield: r.shield, od: r.od, turbo: r.turbo }; }
function selfItem(R, r) { return [r.item, r.item2].find(id => id && (WP(R, id) || {}).kind === 'self'); }
function minorWhy(R, r, M) { if (r.ticks < (M.ticks || 1)) return 'No minor moves left this stretch.'; if (M.power && r.power < -M.power) return 'Not enough power.';
  if (M.heat && r.heat <= 0) return 'You’re already cool.'; if (M.boost && r.boost >= 100) return 'Boost is full.'; if (M.glide && r.glide >= 100) return 'Glide is full.';
  const W = r.item && WP(R, r.item); if (M.arm && (!W || W.kind === 'self')) return 'You aren’t carrying a weapon in your first slot.'; if (M.arm && r.armed) return 'Already prepped.'; if (M.use && !selfItem(R, r)) return 'You aren’t carrying an item for yourself.';
  if (M.risk && r.grip) return 'Already done this stretch.'; return ''; }
function takeItem(r, id) { if (r.item === id) { r.item = r.item2; r.item2 = null; r.armed = false; } else if (r.item2 === id) r.item2 = null; }
function minor(R, rid, id) { const r = R.racers.find(x => x.id === rid), M = MN(R, id); if (!r || !M || R.done) return 'Not now.'; const why = minorWhy(R, r, M); if (why) return why;
  r.ticks -= M.ticks || 1; if (M.power) r.power = clamp(r.power + M.power, 0, 100); if (M.heat) r.heat = clamp(r.heat + M.heat, 0, 150); if (M.boost) r.boost = clamp(r.boost + M.boost, 0, 100); if (M.glide) r.glide = clamp(r.glide + M.glide, 0, 100); if (M.risk) r.grip = M.risk;
  if (M.arm) r.armed = true;
  if (M.use) { const iid = selfItem(R, r), W = WP(R, iid); if (W.heat) r.heat = clamp(r.heat + W.heat, 0, 150); if (W.power) r.power = clamp(r.power + W.power, 0, 100); if (W.boost) r.boost = clamp(r.boost + W.boost, 0, 100);
    if (W.shield) r.shield = 1; if (W.turbo) r.turbo = W.turbo; if (W.overdrive) r.od = W.overdrive; if (W.warp) r.warp = W.warp; (R.minors[rid] = R.minors[rid] || []).push({ id, item: W.id, anim: W.anim }); takeItem(r, iid); return ''; }
  (R.minors[rid] = R.minors[rid] || []).push({ id }); return ''; }
function aheadOf(R, r, gap) { const st = standings(R).filter(x => !x.finished), i = st.indexOf(r); return i > 0 && r.t - st[i - 1].t < (gap || 1.2) ? st[i - 1] : null; }
function behindOf(R, r, gap) { const st = standings(R).filter(x => !x.finished), i = st.indexOf(r); return i >= 0 && i < st.length - 1 && st[i + 1].t - r.t < (gap || 1.2) ? st[i + 1] : null; }
function range(R) { return (Q(R).weaponRange || 2.2) * (COND(R).range || 1); }
function autoPlan(R, r) { const s = stretch(R), q = Q(R), crates = R.crates[s.id] || {}; let best = null;
  let thr = r.style; if (r.heat > 60) thr = 'safe'; else if (canThrottle(R, r, 'boost') && (r.style === 'redline' || r.boost >= 80)) thr = 'boost';
  const ok = s.ways.filter(w => !locked(R, r, w)), free = ok.filter(w => !isFull(R, w, r.id)), ways = free.length ? free : ok.length ? ok : s.ways;
  for (const w of ways) { const t = wayTime(R, r, w, thr), k = riskOf(R, r, w, thr, null), hz = (w.hazards || []).filter(h => hazardNow(R, h)).reduce((a, h) => a + hazChance(R, r, h, thr) * h.time, 0) + (fireOn(R, s, w) ? 0.3 : 0);
    const score = t + k * q.mishapTime * 2.2 + hz - ((crates[w.id] && (!r.item || !r.item2)) ? 0.35 : 0); if (!best || score < best.score) best = { w, score }; }
  let move = null; const W = r.item && WP(R, r.item);
  if (W && r.armed && W.kind !== 'self') { const tgt = W.kind === 'ahead' || W.kind === 'hook' ? aheadOf(R, r, W.kind === 'hook' ? 3 : range(R)) : W.kind === 'behind' ? behindOf(R, r, range(R)) : W.kind === 'leader' ? (standings(R)[0] !== r) : W.kind === 'allahead' ? !!aheadOf(R, r, 99) : W.kind === 'near' ? (aheadOf(R, r, 2) || behindOf(R, r, 2)) : null; if (tgt) move = 'fire'; }
  if (!move) for (const m of CH(R, r).moves.filter(m => r.charges[m] > 0)) { const M = MV(R, m); if (!M) continue;
    if ((M.kind === 'air' && best.w.air) || (M.kind === 'safe' && riskOf(R, r, best.w, thr, null) > 0.15) || (M.kind === 'self' && (M.heat ? r.heat + M.heat < 55 : R.si === T(R).stretches.length - 1)) || ((M.kind === 'ahead' || M.kind === 'draft' || M.kind === 'grab') && aheadOf(R, r)) || (M.kind === 'behind' && behindOf(R, r))) { move = m; break; } }
  if (!move && behindOf(R, r, 1.5)) { const C = CH(R, r); for (const p of best.w.pieces || []) { const ps = R.pieces[p.uid]; if (ps && ps.state !== 'rubble' && C.tags.some(t => p.tags.includes(t)) && rng(R) < 0.5) { move = 'wreck:' + p.uid; break; } } }
  return { throttle: thr, way: best.w.id, move }; }
function autoMinors(R, r) { const s = stretch(R), q = Q(R);
  for (let g = 0; g < 5 && r.ticks > 0; g++) { const W = r.item && WP(R, r.item);
    if (r.heat > 55 && !minor(R, r.id, 'vent')) continue;
    const si = selfItem(R, r), SW = si && WP(R, si); if (SW && ((SW.heat && r.heat > 50) || (SW.power && r.power < 40) || SW.shield || SW.turbo || SW.warp || SW.overdrive) && !minor(R, r.id, 'use')) continue;
    if (W && W.kind !== 'self' && !r.armed && !minor(R, r.id, 'arm')) continue;
    if (s.ways.some(w => w.air) && r.glide < (q.glideUse || 40) && r.power > 30 && !minor(R, r.id, 'trim')) continue;
    if (r.power > 60 && r.boost < 70 && !minor(R, r.id, 'charge')) continue;
    if (s.ways.some(w => (w.hazards || []).some(h => hazardNow(R, h))) && r.power > 30 && !r.grip && !minor(R, r.id, 'grip')) continue;
    break; } }
function planAhead(R, rid) { const out = []; for (const r of standings(R)) { if (r.id === rid) break; if (r.finished || r.you || R.plans[r.id]) continue; autoMinors(R, r); plan(R, r.id, 'auto'); out.push(r.id); } return out; }
function plan(R, rid, p) { const r = R.racers.find(x => x.id === rid); if (!r || R.done) return 'Not now.'; const s = stretch(R);
  if (p === 'same') p = R.last[rid] ? Object.assign({}, R.last[rid], { move: null }) : null; if (p === 'auto' || !p) { if (p === 'auto' && rid && r.you) autoMinors(R, r); p = autoPlan(R, r); }
  p = Object.assign({}, p); let w = s.ways.find(x => x.id === p.way); if (!w) w = s.ways.find(x => !locked(R, r, x)) || s.ways[0];
  if (locked(R, r, w)) { if (p.strict) return locked(R, r, w); w = s.ways.find(x => !locked(R, r, x)) || s.ways[0]; }
  if (isFull(R, w, rid)) { const alt = s.ways.find(x => !isFull(R, x, rid) && !locked(R, r, x)); if (alt) { if (p.strict) return 'That route is full: ' + roomOf(R, w) + ' runners already claimed it.'; w = alt; } else p.crowded = true; }
  p.way = w.id; delete p.strict; if (!canThrottle(R, r, p.throttle)) p.throttle = 'push';
  if (p.move && String(p.move).startsWith('wreck:')) { const uid = p.move.slice(6), ps = R.pieces[uid], C = CH(R, r), pc = s.ways.flatMap(x => x.pieces || []).find(x => x.uid === uid); if (!ps || ps.state === 'rubble' || !pc || !C.tags.some(t => pc.tags.includes(t))) p.move = null; }
  else if (p.move === 'fire') { const W = r.item && WP(R, r.item); if (!W || !r.armed || W.kind === 'self') p.move = null; } else if (p.move && !(r.charges[p.move] > 0)) p.move = null;
  R.plans[rid] = p; return ''; }
function ready(R) { return R.racers.every(r => r.finished || R.plans[r.id]); }
const CAUSE = { steps: 'caught a lip on the deck step', gappy: 'misjudged a gap in the plating', keel: 'lost grip on the keel plating', plating: 'hit a loose panel', tunnel: 'clipped the hangar door', wall: 'peeled off the hull wall', fly: 'came down hard', leap: 'came up short on the leap', smash: 'bounced off the hatch', steam: 'caught by a steam blast', wash: 'blown off line by the engine wash', ramp: 'a bad landing off the ramp', duct: 'clipped the duct wall', rail: 'slipped off the rail', roof: 'skidded on the roof plating', timing: 'mistimed a vent', mast: 'clipped the mast', rim: 'scraped the rim', low: 'hit a seam in the plating', middle: 'hit a loose panel' };
function hitPiece(R, s, w, uid, n, by, ev) { const p = (w.pieces || []).find(x => x.uid === uid), ps = R.pieces[uid]; if (!p || !ps || ps.state === 'rubble') return; ps.hp = Math.max(0, ps.hp - (n || 1)); const was = ps.state; ps.state = ps.hp <= 0 ? 'rubble' : 'damaged';
  if (ps.state !== was) { ev.push({ k: 'piece', uid, way: w.id, state: ps.state, label: p.label, by: by ? by.id : null, at: p.at }); if (ps.state === 'rubble') { if (by) by.wrecks++; say(R, 'wreck', { name: by ? by.name : 'The storm', piece: p.label }); } } }
function resolve(R) { if (R.done) return []; for (const r of standings(R)) if (!r.finished && !R.plans[r.id]) { autoMinors(R, r); plan(R, r.id, 'auto'); }
  R.rec.push(JSON.parse(JSON.stringify({ rng: R.rng, plans: R.plans, minors: R.minors })));   // what everyone chose: enough to watch it again, or to send it to another ship
  const s = stretch(R), q = Q(R), cd = COND(R), st0 = standings(R), lead0 = st0[0].id, add = {}, riskAdd = {}, E = {}, crates = R.crates[s.id] || {}, PE = [];
  for (const r of R.racers) { add[r.id] = 0; riskAdd[r.id] = 0; } const live = st0.filter(r => !r.finished), n0 = live.length; let EV = null;
  // 1. each racer's own run: route, throttle, boost, glide, warp, the route's hazards
  for (const r of live) { const p = R.plans[r.id], w = s.ways.find(x => x.id === p.way), TH = q.throttle[p.throttle];
    const e = E[r.id] = { id: r.id, way: w.id, kind: w.kind || 'plating', throttle: p.throttle, move: p.move, mishap: false, air: !!w.air, hitBy: [], hazHits: [], minors: R.minors[r.id] || [], u0: r.u, t0: r.t, od: r.od > 0, shieldUsed: false };
    let t = wayTime(R, r, w, p.throttle); e.k = riskOf(R, r, w, p.throttle, p.move === 'fire' || String(p.move || '').startsWith('wreck') ? null : p.move) + (p.crowded ? (q.crowdedRisk || 0.1) : 0); e.crowded = !!p.crowded;
    if (TH.needBoost) { r.boost -= TH.needBoost; e.boost = true; say(R, 'boost', { name: r.name }); }
    if (w.air && r.glide >= (q.glideUse || 40)) { r.glide -= q.glideUse || 40; t *= q.glideTime || 0.92; e.glide = true; }
    if (r.warp) { t = Math.max(t * 0.4, t - r.warp); e.warp = true; r.warp = 0; say(R, 'warp', { name: r.name }); }
    for (const h of (w.hazards || []).filter(h => hazardNow(R, h))) { const ch = hazChance(R, r, h, p.throttle); if (ch && rng(R) < ch) { if (r.shield) { r.shield = 0; e.shieldUsed = true; continue; } t += h.time / Math.pow(CH(R, r).armor, 0.7); r.heat = clamp(r.heat + (h.heat || 0), 0, 150); e.hazHits.push({ id: h.id, label: h.label, icon: h.icon, anim: h.anim, at: h.at }); say(R, 'hazard', { name: r.name, feature: h.label.toLowerCase() }); } }
    if (fireOn(R, s, w) && !can(R, r, 'float') && !(r.od > 0) && rng(R) < 0.3) { t += 0.8; r.heat = clamp(r.heat + 10, 0, 150); e.hazHits.push({ id: 'fire', label: 'Fires left by the raiders', icon: '🔥', anim: 'fire', at: 0.5 }); }
    if (cd.heat) r.heat = clamp(r.heat + cd.heat, 0, 150);
    e.t = t; }
  // 2. race-wide events: a warned meteor front or raiders arrive
  if (R.warnNow && R.warnNow.si === R.si && R.warnNow.stretchNo === R.stretchNo) { const kind = R.warnNow.kind; EV = { kind, si: R.si };
    for (const r of live) { const e = E[r.id]; if (r.od > 0 || rng(R) >= (cd.chance || 0.3) * (e.throttle === 'safe' ? q.hazardSafe : 1)) continue; if (r.shield) { r.shield = 0; e.shieldUsed = true; continue; } e.t += cd.time || 1; r.heat = clamp(r.heat + (cd.heat || 0), 0, 150); e.hazHits.push({ id: kind, label: kind === 'meteors' ? 'A meteor strike' : 'The raiders’ strafing run', icon: kind === 'meteors' ? '☄' : '💥', anim: kind, at: 0.35 + rng(R) * 0.3 }); say(R, kind === 'meteors' ? 'meteor' : 'hazard', { name: r.name, feature: 'raiders' }); }
    if (kind === 'meteors') for (const w of s.ways) for (const p of w.pieces || []) if (rng(R) < 0.5) hitPiece(R, s, w, p.uid, 1, null, PE);
    if (kind === 'raiders') { const w = pick(R, s.ways); R.fires[s.id + '|' + w.id] = R.stretchNo + T(R).stretches.length; EV.fire = w.id; say(R, 'raid', { stretch: s.label }); } }
  // 3. moves, weapons and wrecking, in race order
  const hit = (tg, by, what, icon, anim, dt, dk, dh) => { if (!tg || !E[tg.id]) return false; const te = E[tg.id]; if (tg.od > 0) { te.hitBy.push({ by: by.id, name: by.name, what, icon, anim, blocked: 'overdrive' }); return false; } if (tg.shield) { tg.shield = 0; te.shieldUsed = true; te.hitBy.push({ by: by.id, name: by.name, what, icon, anim, blocked: 'patch' }); return false; }
    add[tg.id] += (dt || 0) / Math.pow(CH(R, tg).armor, 0.7); riskAdd[tg.id] += dk || 0; if (dh) tg.heat = clamp(tg.heat + dh, 0, 150); te.hitBy.push({ by: by.id, name: by.name, what, icon, anim, risk: !!dk }); tg.hits++; return true; };
  for (const r of live) { const p = R.plans[r.id], e = E[r.id], w = s.ways.find(x => x.id === p.way); if (!p.move) continue;
    if (String(p.move).startsWith('wreck:')) { const uid = p.move.slice(6), ww = s.ways.find(x => (x.pieces || []).some(pp => pp.uid === uid)); e.wreck = uid; e.anim = 'wreck'; if (ww) { e.wreckWay = ww.id; hitPiece(R, s, ww, uid, 2, r, PE); } continue; }
    if (p.move === 'fire') { const W = WP(R, r.item); takeItem(r, r.item); if (!W) continue; e.fire = W.id; e.fireLabel = W.label; e.anim = W.anim;
      if (cd.misfire && rng(R) < cd.misfire) { e.misfire = true; continue; } if (cd.miss && rng(R) < cd.miss) { e.missed = true; continue; }
      if (W.kind === 'ahead') { const tg = aheadOf(R, r, range(R)); e.target = tg ? tg.id : null; if (tg) { if (W.steal) { const got = tg.item2 || tg.item; if (got && hit(tg, r, W.label, W.icon, W.anim, 0)) { takeItem(tg, got); if (!r.item) r.item = got; else if (!r.item2) r.item2 = got; e.stole = got; } } else hit(tg, r, W.label, W.icon, W.anim, W.time, W.risk, W.heat); say(R, 'fire', { name: r.name, item: W.label, target: tg.name }); } }
      else if (W.kind === 'behind') { const tg = behindOf(R, r, range(R)); e.target = tg ? tg.id : null; if (tg) { hit(tg, r, W.label, W.icon, W.anim, W.time, W.risk, W.heat); say(R, 'fire', { name: r.name, item: W.label, target: tg.name }); } if ((W.tags || []).includes('blast')) for (const pp of w.pieces || []) hitPiece(R, s, w, pp.uid, 1, r, PE); }
      else if (W.kind === 'leader') { const tg = standings(R).filter(x => !x.finished)[0]; if (tg && tg !== r) { e.target = tg.id; if (hit(tg, r, W.label, W.icon, W.anim, W.time, 0, W.heat)) say(R, 'audit', { target: tg.name }); } }
      else if (W.kind === 'hook') { const tg = aheadOf(R, r, 3); if (tg) { e.target = tg.id; const gap = r.t - tg.t; if (hit(tg, r, W.label, W.icon, W.anim, W.time)) { add[r.id] -= gap + 0.3; say(R, 'hook', { name: r.name, target: tg.name }); } } }
      else if (W.kind === 'near') { e.targets = []; for (const x of live) if (x !== r && Math.abs(x.t - r.t) < 2) { if (hit(x, r, W.label, W.icon, W.anim, W.time)) e.targets.push(x.id); } for (const pp of w.pieces || []) hitPiece(R, s, w, pp.uid, 1, r, PE); }
      else if (W.kind === 'allahead') { e.targets = []; for (const x of live) if (x.t < r.t) { if (hit(x, r, W.label, W.icon, W.anim, W.time)) { x.armed = false; e.targets.push(x.id); } } }
      continue; }
    const M = MV(R, p.move); if (!M) continue; r.charges[p.move]--; e.moveLabel = M.label; e.anim = M.anim; say(R, 'move', { name: r.name, move: M.label });
    if (M.heat) r.heat = clamp(r.heat + M.heat, 0, 150); if (M.kind === 'self') e.t += M.time; if (M.kind === 'air' && w.air) e.t *= 1 + M.time; if (M.kind === 'draft') { const a = aheadOf(R, r); if (a) { e.t *= 1 + M.time; e.target = a.id; } }
    if (M.kind === 'ahead' || M.kind === 'grab') { const a = aheadOf(R, r); if (a) { hit(a, r, M.label, '💥', M.anim, M.time); e.target = a.id; if (M.self) e.t += M.self; } }
    if (M.kind === 'behind') { const b = behindOf(R, r); if (b) { hit(b, r, M.label, '💥', M.anim, M.time); e.target = b.id; } }
    if ((M.tags || []).length) for (const pp of w.pieces || []) if (pp.tags.some(t => M.tags.includes(t))) { hitPiece(R, s, w, pp.uid, 1, r, PE); break; } }
  // 4. crowding, the dice, heat, power, pickups
  for (const w of s.ways) { const on = live.filter(r => E[r.id].way === w.id).sort((a, b) => a.t - b.t);
    for (let i = 1; i < on.length; i++) if (on[i].t - on[i - 1].t < (q.crowdGap || 0.7)) { const a = on[i - 1], b = on[i]; riskAdd[a.id] += q.crowdRisk || 0.06; riskAdd[b.id] += q.crowdRisk || 0.06; E[a.id].crowd = b.id; E[b.id].crowd = a.id; } }
  const ordF = live.map(r => r.id);
  for (const r of live) { const p = R.plans[r.id], e = E[r.id], w = s.ways.find(x => x.id === p.way), TH = q.throttle[p.throttle], k = r.od > 0 ? 0 : clamp(e.k + riskAdd[r.id], 0, 0.95), roll = rng(R);
    if (roll < k) { e.mishap = true; r.mishaps++; e.t += q.mishapTime / Math.pow(CH(R, r).armor, 0.8); r.heat += q.mishapHeat; r.flow = 0;
      const wh = e.hitBy.find(h => h.risk && !h.blocked), dp = (w.pieces || []).find(pp => (R.pieces[pp.uid] || {}).state === 'damaged');
      e.cause = wh ? 'lost it in ' + wh.name + '’s ' + wh.what : e.crowd && roll < riskAdd[r.id] ? 'bumped by ' + R.racers.find(x => x.id === e.crowd).name : dp ? 'hit debris from the ' + dp.label.toLowerCase() : CAUSE[e.kind] || 'clipped the ' + s.label.toLowerCase();
      e.causeKind = wh ? 'weapon' : e.crowd && roll < riskAdd[r.id] ? 'bump' : 'track';
      if (e.causeKind === 'bump') say(R, 'bump', { name: r.name, other: R.racers.find(x => x.id === e.crowd).name, feature: s.label }); else say(R, 'mishap', { name: r.name, feature: s.label }); }
    else { r.flow = Math.min(100, r.flow + q.flowPer); r.boost = clamp(r.boost + (q.boostPerClean || 0) + (TH.cleanBoost || 0) + (CH(R, r).boostGain || 0), 0, 100); }
    if (e.hazHits.length && !e.cause) { e.cause = 'caught by the ' + e.hazHits[0].label.toLowerCase(); e.causeKind = 'hazard'; }
    r.heat = Math.max(0, r.heat + TH.heat - q.coolPerStretch * (CH(R, r).cool || 1)); if (r.heat >= q.spinAt) { e.t += q.spinTime; r.heat = 50; e.spin = true; e.cause = e.cause || 'overheated and spun'; say(R, 'mishap', { name: r.name, feature: s.label }); }
    else if (r.heat >= 70 && !e.mishap) say(R, 'hot', { name: r.name });
    r.power = clamp(r.power + (q.powerRegen || 0) + (CH(R, r).powerGain || 0) + (cd.power || 0), 0, 100);
    if (crates[w.id] && (!r.item || !r.item2)) { const pos = ordF.indexOf(r.id) / Math.max(1, n0 - 1), B = q.tierBands || [0.34, 0.67], tier = pos < B[0] ? 'A' : pos < B[1] ? 'B' : 'C';
      const L = (R.H.weapons || []).filter(x => x.tier === tier || (tier === 'C' && x.tier === 'B' && rng(R) < 0.25)); const got = pick(R, L.length ? L : R.H.weapons).id;
      if (!r.item) { r.item = got; r.armed = false; } else r.item2 = got; e.pickup = got; e.tier = tier; delete crates[w.id]; say(R, 'pickup', { name: r.name, item: WP(R, got).label }); }
    if (r.turbo > 0) r.turbo--; if (r.od > 0) r.od--;
    add[r.id] += e.t; r.grip = 0; r.ticks = q.ticks || 3; R.last[r.id] = R.plans[r.id]; }
  for (const r of R.racers) r.t += add[r.id];
  // 5. where everyone is now, and next turn's warning
  R.stretchNo++; const lead = standings(R).filter(r => !r.finished)[0];
  for (const r of live) { r.u = R.stretchNo - Math.min(0.92, (r.t - lead.t) / (q.spreadEvery || 4.9)); const e = E[r.id]; e.u1 = r.u; e.t = +(add[r.id]).toFixed(2); e.place = standings(R).indexOf(r) + 1; e.bars = { heat: Math.round(r.heat), power: Math.round(r.power), boost: Math.round(r.boost), glide: Math.round(r.glide) }; e.items = [r.item, r.item2]; }
  R.plans = {}; R.minors = {}; const after = standings(R); if (after[0].id !== lead0) say(R, 'lead', { name: after[0].name });
  const siPlayed = R.si; R.si++; if (R.si >= T(R).stretches.length) { R.si = 0; R.lap++; if (R.lap <= R.laps) newLap(R); if (R.lap === R.laps && R.laps > 1) say(R, 'lap', {}); }
  if (R.lap > R.laps) { R.done = true; const st = standings(R); st.forEach((r, i) => { r.finished = true; r.place = i + 1; }); say(R, st[1] && st[1].t - st[0].t < 0.3 ? 'close' : 'finish', { name: st[0].name }); }
  R.warnNow = null; if (!R.done && (cd.id === 'meteors' || cd.id === 'raiders') && rng(R) < 0.45) { const ns = T(R).stretches[R.si]; R.warnNow = { kind: cd.id, si: R.si, stretchNo: R.stretchNo, label: ns.label }; say(R, 'warn', { what: cd.id === 'meteors' ? 'a meteor front' : 'a raider strafing run', stretch: ns.label }); }
  const out = live.map(r => E[r.id]); out.pieces = PE; out.event = EV; out.si = siPlayed; return out; }
function snapshot(R) { return JSON.stringify(R); }
function restore(R, s) {   // put everything back as it was then, in place (the screen keeps hold of the same objects)
  const o = JSON.parse(s), L = R.racers; for (const k in o) if (k !== 'racers') R[k] = o[k]; o.racers.forEach((x, i) => { for (const k of Object.keys(L[i])) if (!(k in x)) delete L[i][k]; Object.assign(L[i], x); }); return R; }
/* v0.315: take a minor move back before Go. base = how things stood when planning began; keep = the ones to do again, in order. Says which no longer work. */
function redoMinors(R, base, rid, keep) { restore(R, base); return keep.filter(id => minor(R, rid, id)); }
function playRec(R, x) { if (R.done || !x) return false; for (const id in x.minors || {}) for (const m of x.minors[id]) minor(R, id, m.id); R.minors = JSON.parse(JSON.stringify(x.minors || {})); R.plans = JSON.parse(JSON.stringify(x.plans || {})); R.rng = x.rng >>> 0; return true; }
function result(R) { const st = standings(R); return { done: R.done, order: st.map(r => ({ id: r.id, name: r.name, chassis: r.chassis, you: r.you, time: +r.t.toFixed(2), place: r.place, mishaps: r.mishaps, hits: r.hits, wrecks: r.wrecks, look: r.look })) }; }
const API = { create, snapshot, restore, redoMinors, playRec, preview, plan, ready, resolve, standings, result, autoPlan, stretch, minor, planAhead, claims, autoMinors, summary, genTrack, runnerStats, buildOf, track: T, can, hazardNow };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HULLRUN = API;
})(typeof window !== 'undefined' ? window : globalThis);
