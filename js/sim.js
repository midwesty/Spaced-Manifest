/* SPACED: Manifest — simulation core (v0.1)
   No DOM in this file. Runs in the browser and in Node (tests).
   Deterministic: every random roll uses the ship's own rand(), so the same
   seed and the same actions always give the same ship. */
(function (root) {
'use strict';
const VERSION = '0.172.0';
const DAY = 1440, STEP = 10;           // game minutes per day; sim step
const DECKS = 3;   // starting decks; more can be added
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let D = null, S = null;                 // data, state
const listeners = [];

/* ---------- helpers ---------- */
const idx = a => { const o = {}; for (const x of a) o[x.id] = x; return o; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const SWITCH_DEFAULTS = { fronts: true, politics: true, battles: true, battleLimits: true, crewLeave: true, retireesGo: false, deepFinds: true, stationWatch: true, traffic: true, villages: true, factions: true, trade: true, npcCrews: true, pull: true, incidents: true, mingle2: true, hours: true, leases: true, intermingle: true, flightRaids: true, newsMood: true, podDecay: true, breakdowns: true, needs: true, heat: true, investigators: true, interdiction: true, life: true, volunteer: true, crime: true, events: true, council: true, colonies: true, economy: true, challenges: true, fleet: false, sandbox: false };   // v0.107: every switch and its default; older saves get any they're missing
function rand() { let a = S.rng = (S.rng + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : '');
const r1 = v => Math.round(v * 10) / 10;

function setData(d) {
  D = d;
  D.crewNames = d.crewNames || null; D.frt = d.freight || null; D.lse = d.leases || null; D.hrs = d.hours || null; D.trf = d.traffic || null; D.vlg = d.villages || null; D.fac = d.factions || null; D.cmd = d.commodities || null; FCACHE = {}; D.morale = d.morale || null;
  D.mods = d.ship.modules; moreShapes(D.mods); D.hs = d.shipStats; D.hp = d.hullParts; D.part = idx(d.hullParts.parts); D.names = d.shipNames; D.room = idx(d.rooms); D.skill = idx(d.skills); D.stats = d.stats || []; D.life = d.life || null; D.mgr = d.managers || null; D.st = d.stations || null; D.feed = d.missionFeed || null; D.ev = d.events || null; D.cn = d.council || null; D.eco = d.economy || null; D.chal = d.challenges || null; D.fl = d.fleet || null; D.paper = d.paper || null; D.col = d.colonies || null; if (D.col) { D.cbld = idx(D.col.buildings); D.cjob = idx(D.col.jobs); D.ctplt = idx(D.col.templates); } if (D.st) { D.st._of = {}; for (const r in D.st.stations) for (const k of [D.st.stations[r].crew].concat(D.st.stations[r].specialists)) D.st._of[k] = r; } D.duty = idx(d.duties); D.mission = idx(d.missions); D.dept = idx(d.departments);
  D.through = {};
  for (const t in d.hullParts.throughHull) { if (t[0] === '_') continue; const th = d.hullParts.throughHull[t]; D.through[t] = th; D.part[th.id] = { id: th.id, label: th.label, shape: th.shape, faces: [], cost: {}, mass: 0, drag: 1, power: 0, stats: {}, note: 'Part of the ' + D.room[t].label + '. It moves with the room.', through: t }; }
  D.craft = d.craft; D.ccls = idx(d.craft.classes); D.cmod = idx(d.craft.modules); D.ctpl = idx(d.craft.templates);
  D.up = d.upgrades;
  D.cluster = d.cluster; D.biome = idx(d.planets.biomes); D.star = idx(d.cluster.starTypes);
  D.mrules = d.missionRules; loadMissionRules();
  D.exp = d.exposures ? Object.assign({}, d.exposures, { type: idx(d.exposures.types) }) : null; D.xr = d.exposureRules;
  D.fauna = d.fauna; D.fam = d.fauna ? idx(d.fauna.families) : {};
  D.hb = d.husbandry; D.earth = d.husbandry ? idx(d.husbandry.earth) : {};
  D.dec = d.decor; D.decItem = d.decor ? idx(d.decor.items) : {};
  D.mlooks = d.mutationLooks;
  D.battle = d.battle || null;
  D.pp = d.peoples; D.ppl = d.peoples ? idx(d.peoples.peoples) : {};
}

/* ---------- new game ---------- */
function newGame(seed) {
  S = {
    version: VERSION, seed: seed >>> 0, rng: seed >>> 0, t: 8 * 60, act: 1,
    res: { food: 110, water: 300, air: 100, fuel: 40, metals: 220, parts: 60, medicine: 20, research: 0, ice: 0, silicates: 0, organics: 0, chemicals: 0, crystals: 0, exotics: 0 }, leads: [],
    power: { gen: 0, use: 0, short: false }, battery: 0, batteryCap: 0,
    trust: D.config.aiTrust.start, rooms: [], uid: 1, people: {}, order: [], captain: null, heir: null, acting: null,
    missions: [], log: [], stats: { woke: 0, deaths: 0, missions: 0, built: 0 }, over: false,
    flags: {}, tips: { seen: {}, on: true, walk: { on: true, step: 0, offered: true } }, cfg: { offlineMode: 'paused', switches: Object.assign({}, SWITCH_DEFAULTS) },
    suggestion: null, lastReal: 0,
  };
  S.decks = [startDeck(), ...D.ship.start.extraDecks.map(extraDeck)]; setLevels(); S.shafts = []; S.windows = []; S.stowed = { window: 0, parts: {} }; S.parts = []; S.paint = Object.assign({}, D.hp.paint.default); S.shipName = D.names.start; S.fleet = []; S.map = genCluster(); S.fauna = {}; S.studyFocus = null; S.peoples = genPeoples(); S.encounter = null; S.trophies = []; S.genes = {}; S.cloneJobs = []; S.herds = []; S.vault = Object.fromEntries(D.hb.earth.map(e => [e.id, e.vault])); UNDO.length = 0;
  for (const [type, x, y] of D.ship.start.rooms) addRoom(type, cellsOf(type, 'standard', 0).map(([a, b]) => [x + a, y + b]), true, 'standard', 0, 'standard');
  if (D.ship.start.vault) placeCryoVault(true); S.vaultV = 1;
  relink(); powerStep(true);
  for (const p of D.manifest.sleepers) {
    S.people[p.id] = Object.assign(JSON.parse(JSON.stringify(p)), {
      state: 'asleep', reviveLeft: 0, duty: null, trainSkill: null, health: 100, morale: 60, xp: {}, isCaptain: false, look: randomLook(p.gender),
    });
    S.order.push(p.id);
  }
  rollCrew(D.manifest.sleepers.map(p => p.id)); S.crewRolled = 1;
  for (const id of S.order) { const q = S.people[id]; q.look = lookFill(q.look || {}, id, q.gender); } S.lookV = 1;   // v0.81: every ark's crew is its own
  return S;
}
function randomLook(gender) {
  const L = D.story.looks, pk = a => a[Math.floor(rand() * a.length)];
  const lk = lookFill({ skin: pk(L.skin), hair: pk(L.hair), hairStyle: pk(L.hairStyle), suit: pk(L.suit) }, 'n' + (S.lookN = (S.lookN || 0) + 1), gender);
  if ((L.dyed || []).includes(lk.hair)) { const r = seedRng(S.seed + ':dye:' + S.lookN); if (r() < 0.7) { const nat = L.hair.filter(c => !L.dyed.includes(c)); lk.hair = nat[Math.floor(r() * nat.length)]; } }   // dyed hair is the exception
  return lk;
}
/* v0.82: build, height, eyes, facial hair and an accessory. Drawn from their own seeded stream so the game's dice don't move;
   people from before get theirs filled in once, to suit them. */
function lookFill(look, key, gender) {
  const L = D.story.looks; if (!look || !L.build) return look; const r = seedRng((S ? S.seed : 0) + ':look:' + key), pk = a => a[Math.floor(r() * a.length)];
  if (!look.build) look.build = pk(L.build);
  if (!look.height) look.height = Math.round((0.92 + r() * 0.16) * 100) / 100;
  if (!look.eyes) look.eyes = pk(L.eyes);
  if (!look.face) look.face = gender === 'man' && r() < 0.55 ? pk(L.face.filter(f => f !== 'none')) : 'none';
  if (!look.acc) look.acc = pk(L.acc);
  return look;
}
function lookText(look) {   // the same look in plain words, for screen readers and files
  const L = D.story.looks, B = L.labels || {}; if (!look) return ''; const lb = (k, v) => (B[k] && B[k][v]) || '';
  const h = look.height || 1, tall = h >= 1.05 ? 'tall' : h <= 0.95 ? 'short' : '';
  const bits = [[tall, lb('build', look.build)].filter(Boolean).join(', ') + ' build', (lb('hair', look.hair) + ' hair, ' + lb('hairStyle', look.hairStyle)).trim(), lb('eyes', look.eyes) ? lb('eyes', look.eyes) + ' eyes' : '', lb('face', look.face), lb('acc', look.acc)].filter(x => x && x !== ' build');
  return bits.join(' · ');
}
/* ---------- the deck grid ---------- */
function startDeck() {
  const st = D.ship.start, [w, h] = st.grid;
  const dk = { w, h, name: 'Main deck', hull: new Array(w * h).fill(0), corr: new Array(w * h).fill(0) };
  const put = (r, arr, v) => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) arr[y * w + x] = v; };
  st.open.forEach(r => put(r, dk.hull, 1)); st.sealed.forEach(r => put(r, dk.hull, 2)); st.corridor.forEach(r => put(r, dk.corr, 1));
  return dk;
}
function extraDeck(spec) {
  const [w, h] = D.ship.start.grid;
  const dk = { w, h, name: spec.name, hull: new Array(w * h).fill(0), corr: new Array(w * h).fill(0) };
  for (const r of spec.sealed) for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) dk.hull[y * w + x] = 2;
  return dk;
}
const DK = d => S.decks[d || 0];
const gi = (x, y) => y * S.decks[0].w + x;
const inB = (x, y) => x >= 0 && y >= 0 && x < S.decks[0].w && y < S.decks[0].h;
function maskCells(mask, rot) {
  let c = []; mask.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.push([x, y]); }));
  for (let r = 0; r < ((rot || 0) % 4); r++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
  return c.map(([x, y]) => [x - mx, y - my]);
}
/* v0.72: every room also comes rounded (corners trimmed to hug a curve), and large and large-rounded for stations.
   Made from each room's standard shape by one rule, so all rooms stay consistent. Bigger shapes do more and draw more power. */
function moreShapes(mods) {
  const trim = (m, deep) => { const h = m.length, w = m[0].length, g = m.map(r => r.split('')); const cut = (x, y) => { if (g[y] && g[y][x]) g[y][x] = '.'; };
    if ((!deep || w < 5 || h < 5) && w >= 3) { cut(0, 0); cut(w - 1, 0); }   // one curved side (turn it to face the hull); big rooms round every corner
    else if (w >= 5 && h >= 5) { for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) cut(x, y); if (deep && w >= 6 && h >= 6) for (const [x, y] of [[1, 0], [0, 1], [w - 2, 0], [w - 1, 1], [0, h - 2], [1, h - 1], [w - 1, h - 2], [w - 2, h - 1]]) cut(x, y); }
    else if (w >= 3) { cut(0, 0); cut(w - 1, 0); } else if (h >= 3) { cut(0, 0); cut(0, h - 1); } else return null;
    return g.map(r => r.join('')); };
  for (const type in mods) { const M = mods[type]; if (!M || !Array.isArray(M.variants) || M.variants.some(v => v.made)) continue;
    const st = M.variants.find(v => v.id === 'standard'), n = st ? st.mask.join('').split('#').length - 1 : 0; if (!st || st.round || n < 2) continue;
    const w = st.mask[0].length, h = st.mask.length, L = Array.from({ length: Math.max(h + 1, Math.round(h * 1.5)) }, () => '#'.repeat(Math.max(w + 1, Math.round(w * 1.5))));
    const r1 = n >= 4 ? trim(st.mask) : null; if (r1) M.variants.push({ id: 'rounded', label: 'Rounded', mask: r1, made: true });
    M.variants.push({ id: 'large', label: 'Large (stations)', mask: L, stationOnly: true, made: true });
    const r2 = trim(L, true); if (r2) M.variants.push({ id: 'large_rounded', label: 'Large rounded (stations)', mask: r2, stationOnly: true, made: true }); }
}
function variantOf(type, vid) { const m = D.mods[type]; return (m && (m.variants.find(v => v.id === vid) || m.variants[0])) || null; }
function cellsOf(type, vid, rot) { const v = variantOf(type, vid); return maskCells(v.mask, v.round ? 0 : rot); }
function roomAt(x, y, d) { d = d || 0; return S.rooms.find(r => (r.deck || 0) === d && r.cells.some(c => c[0] === x && c[1] === y)); }
/* ---------- the cryo vault (v0.60): all 300 sleepers in one vault on the lower deck, at the back of the ship ---------- */
function vaultReach() { const v = S.rooms.find(r => r.type === 'cryo_bay' && r.variant === 'vault'); return !v || (v.deck || 0) === 0 || !!v.reach; }
function placeCryoVault(isNew) {
  const V = D.ship.start.vault, lower = deckAtLevel(-1); if (!V || lower < 0) return 'no lower deck';
  const dk = S.decks[lower], mask = variantOf('cryo_bay', 'vault').mask, w = mask[0].length, h = mask.length;
  const cor = []; for (const [cx, cy, cw, ch] of V.corridor) for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) cor.push([x, y]);
  const free = (x0, y0) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { if (!inB(x, y) || !dk.hull[gi(x, y)] || roomAt(x, y, lower)) return false; } return true; };
  let at = free(V.x, V.y) ? [V.x, V.y] : null, dx = 0;
  for (let y = 0; y < dk.h && !at; y++) for (let x = 0; x < dk.w && !at; x++) if (free(x, y)) { at = [x, y]; dx = x - V.x; }   // something's built there: the nearest free spot toward the back
  if (!at) return 'no room';
  const cells = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([at[0] + x, at[1] + y]);
  for (const [x, y] of cells) { dk.hull[gi(x, y)] = 1; dk.corr[gi(x, y)] = 0; }
  const bays = S.rooms.filter(r => r.type === 'cryo_bay'), keep = bays[0];
  let v;
  if (keep) { const decor = keep.decor; Object.assign(keep, { deck: lower, cells, x: at[0], y: at[1], variant: 'vault', rot: 0, size: 1, built: true }); keep.decor = decor; v = keep; for (const b of bays.slice(1)) S.rooms.splice(S.rooms.indexOf(b), 1); }
  else v = addRoom('cryo_bay', cells, true, 'vault', 0, 'standard', lower);
  if (dx === 0 || isNew) for (const [x, y] of cor) { if (inB(x + dx, y) && !roomAt(x + dx, y, lower)) { dk.hull[gi(x + dx, y)] = 1; dk.corr[gi(x + dx, y)] = 1; } }
  // open the sealed sections the vault sits in (free): the back two-thirds of the lower deck
  const touched = cells.concat(cor.map(([x, y]) => [x + dx, y])).concat(isNew ? [V.lift] : []), rects = [];
  for (const [x, y] of touched) { const rc = sealedRectAt(x, y, lower); if (rc && !rects.includes(rc)) rects.push(rc); }
  for (const rc of rects) for (let y = rc[1]; y < rc[1] + rc[3]; y++) for (let x = rc[0]; x < rc[0] + rc[2]; x++) if (dk.hull[gi(x, y)] === 2) dk.hull[gi(x, y)] = 1;
  if (isNew) {   // a lift shaft joined to the main corridor; its lower stop meets the vault corridor (the upper stop appears when that section is repaired)
    const [lx, ly] = V.lift, sh = { id: S.uid++, x: lx, y: ly, from: 0 }; S.shafts = S.shafts || []; S.shafts.push(sh);
    for (const d of [0, lower]) { if (roomAt(lx, ly, d)) continue; S.decks[d].hull[gi(lx, ly)] = 1; S.decks[d].corr[gi(lx, ly)] = 0; const L = addRoom('lift', [[lx, ly]], true, 'standard', 0, 'standard', d); L.shaft = sh.id; }
  }
  if (!isNew) relink(); return '';
}
/* ---------- challenges and achievements (v0.61): daily, weekly, a 4-week season, and achievements.
   They run on the real-world calendar (not game time), so they're kept out of the deterministic sim: the UI passes in the date. ---------- */
const CH = () => (D.chal && D.chal.on && S.cfg.switches.challenges !== false ? D.chal : null);
function bump(k, n) { S.tally = S.tally || {}; S.tally[k] = (S.tally[k] || 0) + (n == null ? 1 : n); }
function tallyMax(k, v) { S.tally = S.tally || {}; if (v > (S.tally[k] || 0)) S.tally[k] = v; }
function metric(k) {   // cumulative numbers that only go up (so progress = now − when the challenge started)
  const T = S.tally || {}, P0 = S.prod || {}, ppl = S.order.map(P).filter(Boolean);
  if (k.startsWith('made:')) { const r = (P0.res || {})[k.slice(5)]; return r ? Math.floor(r.made) : 0; }
  if (k.startsWith('mission:')) return T[k] || 0;
  switch (k) {
    case 'woke': return S.stats.woke || 0;
    case 'built': return S.stats.built || 0;
    case 'missions_ok': return T.missions_ok || 0;
    case 'visited': return (S.map.visited || []).length;
    case 'colonies': return (S.colonies || []).length;
    case 'colonists': return ppl.filter(p => p.state === 'colony').length;
    case 'births': return ppl.filter(p => /^Born /.test(p.origin || '')).length;
    case 'clones': return ppl.filter(p => p.clone).length;
    case 'aliens': return ppl.filter(p => isAlien(p) && p.state !== 'dead').length;
    case 'lang': return Math.floor(Object.values(S.peoples || {}).reduce((a, st) => a + (st.lang || 0), 0));
    case 'langMax': return Math.floor(Math.max(0, ...Object.values(S.peoples || {}).map(st => st.lang || 0)));
    case 'herdMax': return Math.max(0, ...(S.herds || []).map(h => h.count), ...(S.colonies || []).flatMap(c => (c.herds || []).map(h => h.count)));
    case 'herdBirths': return T.herdBirths || 0;
    case 'crafts': return (S.fleet || []).filter(c => c.built).length + (T.craftsLost || 0);
    case 'runsDone': return T.runsDone || 0;
    case 'colonySupply': return (T.runsDone || 0) + (T.shippedDown || 0);
    case 'hearings': return T.hearings || 0;
    case 'weddings': return Math.floor(ppl.filter(p => p.partner && p.rel && p.rel[p.partner] && p.rel[p.partner].st === 'married').length / 2) + (T.weddingsGone || 0);
    case 'businesses': return S.econ ? S.econ.biz.length : 0;
    case 'bizSales': return S.econ ? Math.floor(S.econ.biz.reduce((a, b) => a + (b.lifeRev || 0), 0)) : 0;
    case 'awakeMax': tallyMax('awakeMax', awake().length); return T.awakeMax || awake().length;
    case 'day': return Math.floor(S.t / DAY) + 1;
    case 'allRepaired': return S.rooms.filter(r => r.built).every(r => r.cond >= 70) ? 1 : 0;
    case 'avgMorale': { const w = working(); return w.length ? Math.round(w.reduce((a, p) => a + p.morale, 0) / w.length) : 0; }
  }
  return 0;
}
function chalAvail(t) {
  const n = t.needs; if (!n) return true;
  if (n.startsWith('room:')) return hasRoom(n.slice(5)); if (n.startsWith('mission:')) return !!(D.mission[n.slice(8)] && missionAvailable(n.slice(8)));
  if (n === 'peoples') return Object.values(S.peoples || {}).some(st => st.contact === 2 && (st.lang || 0) < 100);
  if (n === 'cases') return (S.cases || []).some(c => !c.done); if (n === 'biz') return !!(S.econ && S.econ.biz.some(b => b.open));
  if (n === 'colony') return (S.colonies || []).some(c => !c.indep); if (n === 'herds') return (S.herds || []).some(h => h.count >= 2);
  if (n === 'jump') return jumpCraft().length > 0 && (S.colonies || []).length > 0;
  return true;
}
const dateKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayIndex = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
function chalPick(pool, key, count, skip) {   // the same picks for everyone on the same date, skipping what this ship can't do yet
  let h = 2166136261; for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const order = pool.map(t => [r(), t]).sort((a, b) => a[0] - b[0]).map(x => x[1]), out = [];
  for (const t of order) { if (out.length >= count) break; if ((skip || []).includes(t.id) || !chalAvail(t)) continue; const n = t.n[0] + Math.floor(r() * (t.n[1] - t.n[0] + 1)); out.push({ tpl: t.id, n, base: t.absolute ? 0 : metric(t.metric), claimed: false }); }
  return out;
}
function rewardFor(tier, seedKey) {
  const C = CH(), list = C.rewards[tier]; let h = 0; for (const ch of seedKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const R = list[h % list.length];
  return { kind: R.kind, amt: Math.max(1, Math.round(R.base + R.perAwake * awake().length)) };
}
function chalTick(now) {   // called by the UI with the real date
  const C = CH(); if (!C || !S || !S.order) return; now = now || new Date(); const G = S.chal = S.chal || { ach: {}, season: { key: null, stars: 0, claimed: [] } };
  const dk = dateKey(now), di = dayIndex(now), wk = String(di - ((now.getDay() + 6) % 7));   // weeks start Monday
  if (!G.day || G.day.key !== dk) {
    const was = G.day; G.prev = was && dayIndex(new Date(was.key + 'T12:00:00')) === di - 1 ? Object.assign(was, { grace: true }) : null;
    const dpool = C.dailyPool; G.day = { key: dk, list: chalPick(dpool, 'd' + dk, C.daily.count), rerolls: C.daily.rerolls };
  }
  if (!G.week || G.week.key !== wk) G.week = { key: wk, list: chalPick(C.weeklyPool, 'w' + wk, C.weekly.count) };
  const ep = dayIndex(new Date(C.season.epoch + 'T12:00:00')), sk = String(Math.floor((di - ep) / C.season.days));
  if (G.season.key !== sk) G.season = { key: sk, stars: 0, claimed: [], start: ep + Number(sk) * C.season.days };
  for (const a of C.achievements) if (!G.ach[a.id] && metric(a.metric) >= a.n) G.ach[a.id] = { at: Math.floor(S.t / DAY) + 1, claimed: false };
}
function chalProgress(item, pool) { const t = pool.find(x => x.id === item.tpl); if (!t) return { have: 0, need: 1, t: { label: '?' } }; const have = t.absolute ? metric(t.metric) : metric(t.metric) - item.base; return { have: Math.max(0, Math.min(have, item.n)), need: item.n, done: have >= item.n, t, label: t.label.replace('{n}', item.n).replace(/\b1 (\w+?)s\b/, '1 $1') }; }
function chalView() {   // everything the Challenges page shows
  const C = CH(); if (!C || !S.chal) return null; const G = S.chal;
  const row = (it, pool, tier, kind, share) => { const p = chalProgress(it, pool), rw = rewardFor(tier, kind + it.tpl + (G[kind === 'p' ? 'prev' : kind === 'd' ? 'day' : 'week'] || {}).key); if (share) rw.amt = Math.max(1, Math.round(rw.amt * share)); return Object.assign({ id: kind + ':' + it.tpl, reward: rw, claimed: it.claimed }, p); };
  const S0 = G.season, tiers = []; for (let i = 1; i <= C.season.tiers; i++) tiers.push({ tier: i, stars: i * C.season.starsPerTier, reward: C.season.special[i] ? { kind: C.season.special[i], amt: 1 } : rewardFor('season', 's' + S0.key + i), reached: S0.stars >= i * C.season.starsPerTier, claimed: S0.claimed.includes(i) });
  return {
    day: G.day.list.map(it => row(it, C.dailyPool, 'daily', 'd')), prev: G.prev ? G.prev.list.map(it => row(it, C.dailyPool, 'daily', 'p', C.daily.graceShare)) : [], rerolls: G.day.rerolls,
    week: G.week.list.map(it => row(it, C.weeklyPool, 'weekly', 'w')),
    season: { stars: S0.stars, tiers, ends: S0.start + C.season.days },
    ach: C.achievements.map(a => ({ id: 'a:' + a.id, label: a.label, about: a.about, have: Math.min(metric(a.metric), a.n), need: a.n, done: !!G.ach[a.id], claimed: !!(G.ach[a.id] && G.ach[a.id].claimed), reward: rewardFor('achievement', a.id) }))
  };
}
function giveReward(rw, why) {
  const k = rw.kind, n = rw.amt; let text = '';
  if (k === 'credits') { econ().treasury += n; text = credFmt(n) + ' for the treasury'; }
  else if (k === 'trust') { S.trust = clamp(S.trust + n, 0, 100); text = '+' + n + ' CAM trust'; }
  else if (k === 'festival') { for (const p of working()) moodlet(p, 'A festival day', 8, 3); text = 'a festival day: everyone’s mood lifts'; }
  else if (k === 'embryos') { const ids = Object.keys(D.earth || {}); const pick = ids.find(id => !(S.vault || {})[id]) || ids[Math.floor(rand() * ids.length)]; S.vault = S.vault || {}; S.vault[pick] = (S.vault[pick] || 0) + 4; text = '4 rare ' + D.earth[pick].label.toLowerCase() + ' embryos for the seed vault'; }
  else if (k === 'lead') { const sy = sysOf(S.map.here), pls = sy ? (sy.planets || []).map(id => planetById(id)).filter(Boolean) : []; const L = newLead({ sys: S.map.here }, pls.length ? pls[Math.floor(rand() * pls.length)] : null); text = 'a lead to explore: ' + L.label + (L.planet ? ' on ' + planetById(L.planet).name : ''); }
  else if (k === 'recruit') { const before = S.order.length; if (PC()) rescueSurvivors(1, []); if (S.order.length > before) text = 'a castaway who asks to join the crew'; else { const sl = sleepers()[0]; if (sl) { sl.state = 'reviving'; sl.reviveLeft = 0.5; sl.wokeAt = S.t; S.stats.woke++; text = fullName(sl) + ', woken early by a lucky pod cycle'; } else { S.res.metals += 100; text = '100 metals'; } } }
  else { S.res[k] = (S.res[k] || 0) + n; text = n + ' ' + k; }
  log('CAM: A supply drop for ' + why + ': ' + text + '.', 'good'); return text;
}
function claimChal(id) {
  const C = CH(); if (!C) return 'Challenges are switched off.'; const G = S.chal, V = chalView(); const [kind, rest] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (kind === 'a') { const a = V.ach.find(x => x.id === id); if (!a || !a.done) return 'Not earned yet.'; if (a.claimed) return 'Already claimed.'; G.ach[rest].claimed = true; G.season.stars += C.achievementStars; return giveReward(a.reward, 'the achievement “' + a.label + '”'); }
  if (kind === 's') { const t = V.season.tiers.find(x => String(x.tier) === rest); if (!t || !t.reached) return 'Not reached yet.'; if (t.claimed) return 'Already claimed.'; G.season.claimed.push(t.tier); return giveReward(t.reward, 'season tier ' + t.tier); }
  const set = kind === 'd' ? G.day : kind === 'p' ? G.prev : G.week, list = kind === 'p' ? V.prev : kind === 'd' ? V.day : V.week; if (!set) return 'Gone.';
  const row = list.find(x => x.id === id), it = set.list.find(x => x.tpl === rest); if (!row || !it) return 'Gone.'; if (!row.done) return 'Not done yet.'; if (it.claimed) return 'Already claimed.';
  it.claimed = true; G.season.stars += kind === 'w' ? C.weekly.stars : C.daily.stars; return giveReward(row.reward, (kind === 'w' ? 'a weekly' : kind === 'p' ? 'yesterday’s' : 'a daily') + ' challenge');
}
function claimAllChal() { const V = chalView(); if (!V) return []; const ids = [].concat(V.day, V.prev, V.week, V.ach).filter(x => x.done && !x.claimed).map(x => x.id).concat(V.season.tiers.filter(t => t.reached && !t.claimed).map(t => 's:' + t.tier)); const got = []; for (const id of ids) { const r = claimChal(id); if (r && !/^(Not|Already|Gone)/.test(r)) got.push(r); } return got; }
function rerollChal(tpl) { const G = S.chal, C = CH(); if (!G || !G.day || G.day.rerolls < 1) return 'No rerolls left today.'; const i = G.day.list.findIndex(x => x.tpl === tpl); if (i < 0) return 'Not today’s.'; if (G.day.list[i].claimed) return 'Already claimed.';
  const fresh = chalPick(C.dailyPool, 'r' + G.day.key + G.day.rerolls + tpl, 1, G.day.list.map(x => x.tpl)); if (!fresh.length) return 'Nothing else to swap in.'; G.day.list[i] = fresh[0]; G.day.rerolls--; return ''; }
function chalReady() { const V = chalView(); if (!V) return 0; return [].concat(V.day, V.prev, V.week, V.ach).filter(x => x.done && !x.claimed).length + V.season.tiers.filter(t => t.reached && !t.claimed).length; }
function addRoom(type, cells, built, variant, rot, finish, deck) {
  const base = (D.mods[type] && D.mods[type].base) || cells.length, vv = variantOf(type, variant || 'standard');
  const r = { uid: S.uid++, type, variant: variant || 'standard', rot: rot || 0, finish: finish || 'standard', cells, deck: deck || 0,
    x: Math.min(...cells.map(c => c[0])), y: Math.min(...cells.map(c => c[1])), size: vv && vv.size ? vv.size : Math.round(cells.length / base * 100) / 100,
    built: !!built, progress: 0, cond: 100 };
  S.rooms.push(r); return r;
}
const buildNeed = r => r.cells.length * 3;
const TIER = r => { const t = D.up.tiers[(r.mk || 1) - 1] || D.up.tiers[0]; return r.mod && D.fac ? modTier(t, r.mod) : t; };   // v0.142: an engineer's mod changes a room's output or power
/* Access: corridors and built walk-through rooms form a network flooding out from the main deck's core rooms
   (bridge, cryo bay, AI core). Lifts at the same spot on neighboring decks form a shaft that carries the network
   up and down. A room works when it touches that network. */
const CORE = ['bridge', 'cryo_bay', 'ai_core'];
let CONN = new Map(), LIVE = [];
function relink() { SSC = null; relinkCore(); checkWindows(); checkParts(); assignBerths(); }
function relinkCore() {
  const ND = S.decks.length, info = new Map(), by = S.decks.map(() => new Map());
  for (const r of S.rooms) for (const [x, y] of r.cells) by[r.deck || 0].set(gi(x, y), r);
  const walkable = (d, i) => S.decks[d].corr[i] || (by[d].has(i) && D.mods[by[d].get(i).type] && D.mods[by[d].get(i).type].walkthrough && by[d].get(i).built);
  const live = S.decks.map(() => new Set()), q = [];
  const mark = (d, x, y) => { if (!inB(x, y)) return; const i = gi(x, y); if (walkable(d, i) && !live[d].has(i)) { live[d].add(i); q.push([d, i]); } };
  const seed = (r) => { for (const [x, y] of r.cells) { mark(r.deck || 0, x, y); for (const [a, b] of N4) mark(r.deck || 0, x + a, y + b); } };
  const liftsVia = new Set();
  for (const r of S.rooms) if ((r.deck || 0) === 0 && CORE.includes(r.type)) seed(r);
  while (q.length) {
    const [d, c] = q.pop(), x = c % S.decks[0].w, y = (c / S.decks[0].w) | 0;
    for (const [a, b] of N4) mark(d, x + a, y + b);
    const here = by[d].get(c);
    if (here && here.type === 'lift' && here.built) for (const nd of [deckAtLevel((S.decks[d].level || 0) - 1), deckAtLevel((S.decks[d].level || 0) + 1)]) {   // v0.37.1: neighbours by height, not list order
      if (nd < 0 || nd >= ND) continue; const o = by[nd].get(c);
      if (o && o.type === 'lift' && o.built && !liftsVia.has(o.uid)) { liftsVia.add(o.uid); seed(o); }
    }
  }
  LIVE = live;
  for (const r of S.rooms) {
    const d = r.deck || 0;
    if (d === 0 && CORE.includes(r.type)) { info.set(r.uid, { via: 'core', door: null }); continue; }
    if (r.type === 'cryo_bay' && r.variant === 'vault') { r.reach = r.cells.some(([x, y]) => N4.some(([a, b]) => inB(x + a, y + b) && live[d].has(gi(x + a, y + b)))); info.set(r.uid, { via: 'core', door: null }); continue; }
    if (liftsVia.has(r.uid)) { info.set(r.uid, { via: 'shaft', door: null }); continue; }
    if (r.cells.some(([x, y]) => live[d].has(gi(x, y)))) { info.set(r.uid, { via: 'network', door: null }); continue; }
    let best = null;
    for (const [x, y] of r.cells) for (const [a, b] of N4) {
      if (!inB(x + a, y + b)) continue; const n = gi(x + a, y + b); if (!live[d].has(n)) continue;
      const o = by[d].get(n);
      if (!o) { best = { via: 'corridor', door: [x, y, a, b] }; break; }
      if (!best) best = { via: o.uid, door: [x, y, a, b] };
    }
    if (best) info.set(r.uid, best);
  }
  CONN = info;
}
const isLinked = r => CONN.has(r.uid);

/* ---------- captain ---------- */
function createCaptain(o) {
  const bg = D.story.backgrounds.find(b => b.id === o.background) || D.story.backgrounds[0];
  const p = {
    id: 'CAPT', pod: 'A-0-00', name: { first: o.first || 'Unnamed', last: o.last || '' }, gender: o.gender || 'woman', attraction: o.attraction || 'both',
    ageAtSleep: o.age || 35, origin: o.origin || 'Unknown (records damaged)', earthProfession: bg.label, dept: D.skill[Object.keys(bg.skills)[0]].dept,
    stats: o.stats || Object.fromEntries(D.stats.map(st => [st.id, 3])), skills: Object.assign({ leadership: 1 }, bg.skills), traits: o.traits || {}, interests: [], goal: 'explorer',
    podCondition: 100, fileIntegrity: 100, revivalDays: 0, exposure: { hollow: { head: 8, torso: 8, arms: 8, legs: 8, internal: 8 } },
    family: [], secret: '', aiPriority: 100, background: bg.id,
    state: 'active', reviveLeft: 0, duty: 'command_watch', trainSkill: null, health: 85, morale: 70, xp: {}, isCaptain: true, look: lookFill(Object.assign({}, o.look || randomLook(o.gender)), 'CAPT', o.gender || 'woman'), line: 1,
  };
  S.people.CAPT = p; S.order.unshift('CAPT'); S.captain = 'CAPT'; S.stats.woke++;
  computeSuggestion();
  return p;
}

/* ---------- queries ---------- */
const P = id => S.people[id];
const awake = () => S.order.map(P).filter(p => p.state === 'active' || p.state === 'reviving' || p.state === 'mission');
const working = () => S.order.map(P).filter(p => p.state === 'active');
const sleepers = () => S.order.map(P).filter(p => p.state === 'asleep');
const fullName = p => (p.name.first + ' ' + p.name.last).trim();
const roomOk = type => S.rooms.some(r => r.type === type && r.built && r.cond >= 30 && isLinked(r));
const hasRoom = type => S.rooms.some(r => r.type === type && r.built);
const bedsQ = () => Math.round(S.rooms.filter(r => r.type === 'quarters' && r.built && isLinked(r)).reduce((a, r) => a + r.size * 4, 0));
/* v0.111: an alien habitat's places (4 a room) are bunks for the people it's tuned to */
const habCap = sp => Math.round(S.rooms.filter(r => r.type === 'habitat' && r.built && r.tune === sp && isLinked(r)).reduce((a, r) => a + (r.size || 1) * 4, 0));
function habUsed() { const n = {}; for (const id of S.order) { const p = S.people[id]; if (p && ['active', 'reviving'].includes(p.state) && p.species && D.ppl && D.ppl[p.species]) n[p.species] = (n[p.species] || 0) + 1; } return n; }
const beds = () => { const u = habUsed(); let h = 0; for (const sp in u) h += Math.min(u[sp], habCap(sp)); return bedsQ() + h; };   // bunks in use-able terms: quarters, plus habitat places that are filled
const bedsAll = () => { let h = 0; for (const r of S.rooms) if (r.type === 'habitat' && r.built && r.tune && isLinked(r)) h += (r.size || 1) * 4; return bedsQ() + h; };
function bunkFor(p) { const sp = p && p.species; if (sp && D.ppl && D.ppl[sp] && (habUsed()[sp] || 0) < habCap(sp)) return true; return awake().length < beds(); }

function effSkill(p, skillId) {
  const sk = D.skill[skillId]; if (!sk) return 0;
  const lvl = p.skills[skillId] || 0;
  let e;
  if (lvl > 0) e = lvl + (p.xp[skillId] || 0) / ((lvl + 1) * 10) + mutBonus(p, sk.stat) * D.xr.altBonusShare;
  else {
    const best = Math.max(statOf(p, sk.stat) || 1, statOf(p, sk.stat2) || 1);
    const related = Object.keys(p.skills).some(k => p.skills[k] > 0 && D.skill[k] && D.skill[k].dept === sk.dept);
    e = best * (related ? 0.7 : 0.4);
  }
  return e * (0.5 + 0.5 * p.health / 100) * (0.8 + 0.4 * p.morale / 100);
}
/* ---------- exposure: points per type per body zone; tiers bring mutations ---------- */
const tierOf = ep => ep >= 100 ? 3 : ep >= 60 ? 2 : ep >= 25 ? 1 : 0;
function zoneMutation(p, zone) {
  let best = null;
  for (const t in (p.exposure || {})) { const ep = (p.exposure[t] || {})[zone] || 0; if (ep >= 25 && (!best || ep > best.ep)) best = { type: t, ep }; }
  if (!best) return null;
  const tier = tierOf(best.ep), T = D.exp.type[best.type], m = T && T.mutations[zone] && T.mutations[zone].find(x => x.tier === tier);
  return { type: best.type, typeLabel: T ? T.name : best.type, tier, ep: best.ep, name: m ? m.name : '', description: m ? m.description : '', drawback: T ? T.drawback : '' };
}
function mutations(p) { return D.exp.zones.map(z => ({ zone: z.id, label: z.label, m: zoneMutation(p, z.id) })).filter(x => x.m); }
function mutBonus(p, stat) {
  if (!D.exp) return 0; let b = 0;
  for (const z of D.exp.zones) { if (z.stat !== stat && z.alt !== stat) continue; const m = zoneMutation(p, z.id); if (m) b += D.exp.tiers[m.tier - 1].statBonus; }
  return b;
}
const statOf = (p, st) => (p.stats[st] || 0) + mutBonus(p, st);
function tolerances(p) { const t = Object.keys(p.exposure || {}).filter(t => Object.values(p.exposure[t]).some(v => v >= D.exp.rules.tolerance.ep)); for (const x of p.innate || []) if (!t.includes(x)) t.push(x); return t; }
function dose(p, type, zone, amt) {
  if (!amt || !D.exp || !D.exp.type[type] || p.state === 'dead') return;
  if (PC() && isAlien(p) && homeType(p) === type && !p._dosing) amt *= PC().homeDose;
  const zs = zone === 'all' ? D.exp.zones.map(z => z.id) : [zone];
  p.exposure = p.exposure || {}; const e = p.exposure[type] = p.exposure[type] || {};
  p.expPeak = p.expPeak || {}; const pk = p.expPeak[type] = p.expPeak[type] || {};
  for (const z of zs) {
    const before = zoneMutation(p, z), was = e[z] || 0; e[z] = r1(was + amt);
    if (tierOf(e[z]) > (pk[z] || 0)) pk[z] = tierOf(e[z]);
    const after = zoneMutation(p, z);
    if (after && (!before || before.tier !== after.tier || before.type !== after.type)) log(fullName(p) + ': ' + after.name + ' (' + after.typeLabel.toLowerCase() + ', ' + D.exp.zones.find(q => q.id === z).label.toLowerCase() + ', tier ' + after.tier + '). ' + after.description.charAt(0).toUpperCase() + after.description.slice(1) + '.', after.tier >= 2 ? 'alert' : 'info');
  }
}
function exposureDay(work) {
  if (!D.exp) return;
  const X = D.xr;
  for (const p of work) { const d = p.duty && D.duty[p.duty]; if (!d || !d.exposure || !/:/.test(d.exposure)) continue; const [t, z, lv] = d.exposure.split(':'); dose(p, t, z, (X.doses[lv] || 0) * 0.5); }
  if (S.map && S.map.trip) for (const p of awake()) if (p.state !== 'mission') dose(p, 'hollow', 'all', X.voyagePerDay);
  // without fresh exposure, low-tier points fade; tiers 2 and 3 never fade
  for (const id of S.order) { const p = P(id); if (!p || p.state === 'dead' || !p.exposure) continue;
    for (const t in p.exposure) for (const z in p.exposure[t]) { const pk = ((p.expPeak || {})[t] || {})[z] || 0; if (pk >= 2 || t === 'hollow') continue; p.exposure[t][z] = r1(Math.max(0, p.exposure[t][z] - X.decayPerDay)); } }
}
function canReverse(pid, type, zone) {
  const p = P(pid); if (!p) return 'No one.';
  if (!roomOk('medbay')) return 'Needs a working med bay.';
  const ep = ((p.exposure || {})[type] || {})[zone] || 0, pk = ((p.expPeak || {})[type] || {})[zone] || 0;
  if (tierOf(ep) !== 1 || pk >= 2) return 'Only a tier 1 change can be reversed.';
  return afford(D.xr.reverse.cost);
}
function reverseMutation(pid, type, zone) {
  const why = canReverse(pid, type, zone); if (why) return why;
  pay(D.xr.reverse.cost); const p = P(pid); p.exposure[type][zone] = D.xr.reverse.to; p.expPeak[type][zone] = 0;
  log('The med bay reversed ' + fullName(p) + '\'s ' + D.exp.zones.find(z => z.id === zone).label.toLowerCase() + ' change.', 'info'); return '';
}
function missionExposure(type, prep) {
  const md = MISSION_DEFS[type], pl = prep && prep.target && planetById(prep.target);
  if (!md || !pl || !md.exposure || md.exposure === 'none' || !D.biome[pl.biome].exposure) return null;
  const per = D.xr.doses[md.exposure] * missionDays(type, prep) * D.xr.missionOnSite * (prep.suits ? 1 - D.xr.suits.cut : 1);
  return { type: D.biome[pl.biome].exposure, per: Math.round(per * 10) / 10 };
}
function dutyOptions() {
  return D.duties.filter(d => !(D.st && D.st.aliases[d.id]) && (d.room === 'anywhere' || hasRoom(d.room)));
}
function isOffRole(p, dutyId) {
  const d = D.duty[dutyId]; if (!d) return false;
  return !(p.skills[d.skill] > 0);
}

/* ---------- logging ---------- */
function log(text, kind) {
  S.log.push({ t: S.t, text, kind: kind || 'info' });
  if (S.log.length > 400) S.log.splice(0, S.log.length - 400);
  for (const f of listeners) f({ type: 'log', text, kind });
}
const say = (key, o) => { log(fill(D.story.events[key] || key, o || {}), key === 'offline' ? 'cam' : (/died|starv|air|broken|power/.test(key) ? 'alert' : 'cam')); for (const f of listeners) f({ type: 'event', key }); };

/* ---------- actions ---------- */
function canWake(id) {
  const p = P(id); if (!p || p.state !== 'asleep') return 'Not asleep.';
  if (!bunkFor(p)) return isAlien(p) ? 'No free bunks: build more quarters, or a habitat tuned to the ' + peopleName(p.species) + ' (4 places each).' : 'No free bunks. Build more quarters.';
  const med = hasRoom('medbay') ? 2 : 3;
  if (S.res.food < 3) return 'Not enough food (3 needed).';
  if (S.res.medicine < med) return 'Not enough medicine (' + med + ' needed).';
  return '';
}
function wake(id) {
  const why = canWake(id); if (why) return why;
  const p = P(id), med = hasRoom('medbay') ? 2 : 3;
  S.res.food -= 3; S.res.medicine -= med;
  p.state = 'reviving'; p.reviveLeft = p.revivalDays * (hasRoom('medbay') ? 1 : 1.5); p.health = 60; p.wokeAt = S.t;
  S.stats.woke++;
  if (S.suggestion && S.suggestion.id === id) { S.trust = clamp(S.trust + 3, 0, 100); log('CAM: Thank you for listening.', 'cam'); }
  say('woke', { name: fullName(p) });
  checkAct(); computeSuggestion();
  return '';
}
function assign(id, dutyId, trainSkill) {
  const p = P(id); if (!p || (p.state !== 'active' && p.state !== 'reviving')) return 'Not available.';
  if (dutyId && !D.duty[dutyId]) return 'Unknown duty.';
  if (dutyId && FM() && ageOf(p) < FM().workAge) return 'Too young to work. Children go to school.';
  if (dutyId && dutyId !== 'train' && FM() && ageOf(p) < FM().adultAge) return 'Under 18: apprenticeship (Training) only.';
  p.duty = dutyId || null; p.trainSkill = dutyId === 'train' ? (trainSkill || p.trainSkill || 'leadership') : null;
  return '';
}
function setHeir(id) { const p = P(id); if (!p || p.isCaptain || p.state === 'dead' || p.state === 'asleep') return 'Not eligible.'; S.heir = id; log(fullName(p) + ' is named heir to the captaincy.', 'info'); return ''; }

function fits(cells, d) {
  const dk = DK(d);
  for (const [x, y] of cells) {
    if (!inB(x, y)) return 'Off the edge of the deck.';
    if (dk.hull[gi(x, y)] === 0) return 'Outside the hull. Add a hull section first.';
    if (dk.hull[gi(x, y)] === 2) return 'That area is sealed. Repair it first.';
    if (roomAt(x, y, d)) return 'Another room is in the way.';
    if ((S.shafts || []).some(s => s.x === x && s.y === y)) return 'Reserved for a lift shaft.';
  }
  return '';
}
const afford = cost => { for (const k in cost) if ((S.res[k] || 0) < cost[k]) return 'Not enough ' + k + '.'; return ''; };
const pay = cost => { for (const k in cost) S.res[k] -= cost[k]; };
/* o = { variant, rot, finish, deck } ; x, y = top-left of the shape */
function placeCells(type, x, y, o) { return cellsOf(type, (o && o.variant) || 'standard', (o && o.rot) || 0).map(([a, b]) => [x + a, y + b]); }
function canBuild(type, x, y, o) {
  const def = D.room[type]; if (!def || !D.mods[type]) return 'Unknown room.';
  if (def.unlockAct > S.act) return 'Unlocks later (act ' + def.unlockAct + ').';
  if (def.onlyOn && !def.onlyOn.includes(vesselKind())) return 'Only ' + def.onlyOn.map(k => k === 'front' ? 'a front’s ship' : k === 'company' ? 'the company’s ship' : k === 'station' ? 'a station' : k === 'seed' ? 'a seed ship' : 'our ship').join(' or ') + ' can build this.';   // v0.169
  if (CORE.includes(type) && !(type === 'cryo_bay' && (S.station || S.seedShip || S.hqShip || !S.rooms.some(r => r.type === 'cryo_bay')))) return 'The ship has only one of these.';   // v0.152: stations and seed ships can build cryo bays
  if (type === 'captains_quarters' && S.rooms.some(r => r.type === type)) return "There is only one captain's quarters.";
  { const vv = variantOf(type, (o && o.variant) || 'standard'); if (vv && vv.stationOnly && !S.station) return 'Large rooms are for space stations.'; }
  const cells = placeCells(type, x, y, o), d0 = (o && o.deck) || 0;
  const why = fits(cells, d0); if (why) return why;
  if (D.through[type] && !outsideFace(type, cells, d0, null)) return 'Needs an outside wall: place it against the edge of the hull, or on the top or bottom deck under open space.';
  return afford(def.cost);
}
/* ---------- copying a room (v0.54): a copy is built like any room, then catches up to the original's upgrades and decor ---------- */
function copyPlan(uid) { const r = S.rooms.find(q => q.uid === uid); if (!r) return null; return { mk: r.mk || 1, decor: (r.decor || []).filter(e => e.item && !e.fish).map(e => e.item), from: D.room[r.type].label }; }
function setPlan(uid, plan) { const r = S.rooms.find(q => q.uid === uid); if (r && plan) r.plan = JSON.parse(JSON.stringify(plan)); }
function followPlan(r) {
  const pl = r.plan; if (!pl || !r.built) return;
  while (pl.decor && pl.decor.length) { const it = pl.decor[0]; if (canDecor(r.uid, it)) break; addDecor(r.uid, it); pl.decor.shift(); }
  if ((r.mk || 1) < pl.mk && !r.up) { if (!canUpgrade(r.uid)) upgradeRoom(r.uid); else return; }
  if ((r.mk || 1) >= pl.mk && !(pl.decor || []).length) delete r.plan;
}
function planDay() { for (const r of S.rooms) if (r.plan && r.built && !r.up) followPlan(r); }   // retry when we can afford it
function build(type, x, y, o) {
  const why = canBuild(type, x, y, o); if (why) return why;
  const d = (o && o.deck) || 0, def = D.room[type], cells = placeCells(type, x, y, o), dk = DK(d);
  pay(def.cost);
  for (const [a, b] of cells) if (dk.corr[gi(a, b)]) { dk.corr[gi(a, b)] = 0; S.res.metals += D.ship.corridorCost.metals; }
  const nr = addRoom(type, cells, false, o && o.variant, o && o.rot, o && o.finish, d);
  if (type === 'lift') { (S.shafts = S.shafts || []).push({ id: S.uid++, x: cells[0][0], y: cells[0][1], from: d }); nr.shaft = S.shafts[S.shafts.length - 1].id; syncShafts(); }
  relink();
  log('Construction started: ' + def.label + (S.decks.length > 1 ? ' on ' + dk.name.toLowerCase() : '') + '. Assign someone to Construction to speed it up.', 'info');
  if (S.station) { nr.by = S.station.by || ''; stationNote('started ' + (/^[aeiou]/i.test(def.label) ? 'an ' : 'a ') + def.label.toLowerCase() + ' on ' + dk.name.toLowerCase()); }
  return '';
}
function demolish(uid) {
  const r = S.rooms.find(x => x.uid === uid); if (!r) return 'No such room.';
  if (['cryo_bay', 'bridge', 'ai_core', 'reactor'].includes(r.type) && S.rooms.filter(x => x.type === r.type).length < 2) return "The ship can't lose its only " + D.room[r.type].label.toLowerCase() + '.';
  const def = D.room[r.type];
  for (const k in def.cost) S.res[k] += Math.floor(def.cost[k] / 2);
  if (r.type === 'lift' && r.shaft) { S.shafts = (S.shafts || []).filter(s => s.id !== r.shaft); S.rooms = S.rooms.filter(x => x.shaft !== r.shaft); log('The whole lift shaft was taken out, on every deck.', 'info'); }
  S.rooms = S.rooms.filter(x => x !== r); relink();
  log(def.label + ' taken apart. Half the materials were recovered.', 'info');
  if (S.station) stationNote('took apart ' + (/^[aeiou]/i.test(def.label) ? 'an ' : 'a ') + def.label.toLowerCase());
  return '';
}
function setCorridor(x, y, on, d) {
  const dk = DK(d); if (!inB(x, y)) return 'Off the deck.';
  const i = gi(x, y);
  if (on) {
    if (dk.corr[i]) return ''; if (dk.hull[i] !== 1) return dk.hull[i] === 2 ? 'Sealed. Repair it first.' : 'Outside the hull.';
    if (roomAt(x, y, d)) return 'A room is there.'; if ((S.shafts || []).some(s => s.x === x && s.y === y)) return 'Reserved for a lift shaft.'; if (S.res.metals < D.ship.corridorCost.metals) return 'Not enough metals.';
    dk.corr[i] = 1; S.res.metals -= D.ship.corridorCost.metals;
  } else { if (!dk.corr[i]) return ''; dk.corr[i] = 0; S.res.metals += D.ship.corridorCost.metals; }
  relink(); return '';
}
function hullPiece(id) { return D.ship.hullPieces.find(h => h.id === id); }
function canAddHull(id, x, y, rot, d) {
  if (S.seedShip) return seedGrowWhy();
  const p = hullPiece(id); if (!p) return 'Unknown piece.';
  const dk = DK(d); let touch = false;
  for (const [a, b] of maskCells(p.mask, rot).map(([a, b]) => [x + a, y + b])) {
    if (!inB(a, b)) return 'Past the edge of the build area.';
    if (dk.hull[gi(a, b)]) return 'Overlaps the existing hull.';
    for (const [m, n] of N4) if (inB(a + m, b + n) && dk.hull[gi(a + m, b + n)]) touch = true;
  }
  return touch ? afford(p.cost) : 'Hull sections must attach to the existing hull.';
}
function addHull(id, x, y, rot, d) {
  const why = canAddHull(id, x, y, rot, d); if (why) return why;
  const p = hullPiece(id), dk = DK(d); pay(p.cost);
  for (const [a, b] of maskCells(p.mask, rot)) dk.hull[gi(x + a, y + b)] = 1;
  log('Hull extended: ' + p.label + '. The ship is heavier now.', 'info'); syncShafts(); relink(); return '';
}
/* v0.113: hull block by block. Add a block that touches the hull, or take an empty one off (full metal back). Taking blocks off can't
   split a deck in two, and the block must be bare: no room, corridor, lift shaft, window or hull part on it. */
const HCELL = () => D.ship.hullCellCost || 2.5;
function hullParts(dk, d) { const seen = new Uint8Array(dk.w * dk.h); let n = 0; for (let i = 0; i < dk.hull.length; i++) { if (!dk.hull[i] || seen[i]) continue; n++; const q = [i]; seen[i] = 1; while (q.length) { const c = q.pop(), x = c % dk.w, y = (c / dk.w) | 0; for (const [m, k] of N4) { const a = x + m, b = y + k; if (a < 0 || b < 0 || a >= dk.w || b >= dk.h) continue; const j = b * dk.w + a; if (dk.hull[j] && !seen[j]) { seen[j] = 1; q.push(j); } } } } return n; }
function canHullCell(x, y, d, on) {
  if (on && S.seedShip) return seedGrowWhy();
  const dk = DK(d); if (!dk || !inB(x, y)) return 'Past the edge of the build area.'; const i = gi(x, y);
  if (on) { if (dk.hull[i]) return dk.hull[i] === 2 ? 'Sealed: repair it first.' : 'Already hull.'; let touch = false; for (const [m, n] of N4) if (inB(x + m, y + n) && dk.hull[gi(x + m, y + n)]) touch = true; if (!touch) return 'New hull must touch the existing hull.'; return (S.res.metals || 0) < HCELL() ? 'Not enough metals (' + HCELL() + ' a block).' : ''; }
  if (!dk.hull[i]) return 'Not hull.'; if (dk.hull[i] === 2) return 'Sealed: strip it from Repair instead.'; if (dk.corr[i]) return 'Corridor there: take it up first.'; if (roomAt(x, y, d)) return 'A room is there.';
  if ((S.shafts || []).some(q => q.x === x && q.y === y)) return 'A lift shaft runs through there.'; if ((S.windows || []).some(w => (w.deck || 0) === d && w.x === x && w.y === y)) return 'A window is there.'; if ((S.parts || []).some(q => (q.deck || 0) === d && q.x === x && q.y === y)) return 'A hull part is mounted there.';
  const before = hullParts(dk, d); dk.hull[i] = 0; const after = hullParts(dk, d); dk.hull[i] = 1; if (after > before) return 'That would split the deck in two.'; if (dk.hull.filter(v => v).length <= 1) return 'A deck needs some hull.';
  return '';
}
function setHullCell(x, y, d, on) {
  const why = canHullCell(x, y, d, on); if (why) return why; const dk = DK(d), i = gi(x, y);
  if (on) { dk.hull[i] = 1; S.res.metals -= HCELL(); } else { dk.hull[i] = 0; S.res.metals += HCELL(); }
  syncShafts(); relink(); return '';
}
const PRIO = { high: 2, normal: 1, low: 0 };
function buildQueue() {
  const jobs = S.rooms.filter(r => !r.built || r.up);
  return jobs.map((r, i) => [r, i]).sort((a, b) => (PRIO[b[0].prio || 'normal'] - PRIO[a[0].prio || 'normal']) || ((a[0].built ? 1 : 0) - (b[0].built ? 1 : 0)) || a[1] - b[1]).map(x => x[0]);
}
function setPriority(uid, p) { const r = S.rooms.find(q => q.uid === uid); if (!r || (r.built && !r.up)) return 'Nothing is being built there.'; if (!(p in PRIO)) return 'Unknown priority.'; if (p === 'normal') delete r.prio; else r.prio = p; return ''; }
function stripSection(x, y, d) {
  const dk = DK(d); if (!inB(x, y) || dk.hull[gi(x, y)] !== 2) return 'That area is not sealed.';
  const rect = sealedRectAt(x, y, d), q = [[x, y]]; let n = 0;
  while (q.length) { const [a, b] = q.pop(); if (!inB(a, b) || dk.hull[gi(a, b)] !== 2 || (rect && !inRect(rect, a, b))) continue; dk.hull[gi(a, b)] = 0; n++; for (const [m, k] of N4) q.push([a + m, b + k]); }
  const got = n * (D.ship.stripPerCell || 3); S.res.metals += got;
  log('A dead section was stripped for scrap: +' + got + ' metals. That part of the hull is gone; new hull can be added there later.', 'good'); syncShafts(); relink(); return '';
}
function repairSection(x, y, d) {
  const dk = DK(d); if (!inB(x, y) || dk.hull[gi(x, y)] !== 2) return 'That area is not sealed.';
  const why = afford(D.ship.repairCost); if (why) return why;
  pay(D.ship.repairCost);
  const q = [[x, y]]; let n = 0;
  // repair one sealed block at a time (rectangles in the data), not a whole deck
  const startRect = sealedRectAt(x, y, d);
  while (q.length) { const [a, b] = q.pop(); if (!inB(a, b) || dk.hull[gi(a, b)] !== 2 || (startRect && !inRect(startRect, a, b))) continue; dk.hull[gi(a, b)] = 1; n++; for (const [m, k] of N4) q.push([a + m, b + k]); }
  log('A sealed section was repaired: ' + n + ' cells opened for building.', 'good'); syncShafts(); relink(); return '';
}
const inRect = (r, x, y) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
function sealedRectAt(x, y, d) {
  const spec = (d || 0) === 0 ? D.ship.start.sealed : ((D.ship.start.extraDecks[(d || 0) - 1] || {}).sealed || []);
  return spec.find(r => inRect(r, x, y)) || null;
}
function sealedSections(d) {
  const dk = DK(d), seen = new Set(), out = [];
  for (let y = 0; y < dk.h; y++) for (let x = 0; x < dk.w; x++) {
    if (dk.hull[gi(x, y)] !== 2 || seen.has(gi(x, y))) continue;
    const rect = sealedRectAt(x, y, d), q = [[x, y]]; let n = 0;
    while (q.length) { const [a, b] = q.pop(); if (!inB(a, b) || dk.hull[gi(a, b)] !== 2 || seen.has(gi(a, b)) || (rect && !inRect(rect, a, b))) continue; seen.add(gi(a, b)); n++; for (const [m, k] of N4) q.push([a + m, b + k]); }
    out.push({ x, y, n });
  }
  return out;
}
function canAddDeck() {
  if (S.seedShip) return seedGrowWhy();
  if (S.decks.length >= D.ship.maxDecks) return 'The ship is at its deck limit.';
  return afford(D.ship.newDeckCost);
}
function addDeck() {
  const why = canAddDeck(); if (why) return why;
  pay(D.ship.newDeckCost);
  const m = S.decks[0], dk = { w: m.w, h: m.h, name: 'Deck ' + (S.decks.length + 1), hull: m.hull.map(v => v ? 1 : 0), corr: new Array(m.w * m.h).fill(0), level: Math.min(...S.decks.map(k => k.level || 0)) - 1 };
  S.decks.push(dk); syncShafts(); relink();
  log('A new deck frame was built: ' + dk.name + '. It needs a lift shaft to reach it.', 'good'); return '';
}
function mass() {
  let hull = 0, corr = 0;
  for (const dk of S.decks) for (let i = 0; i < dk.hull.length; i++) { if (dk.hull[i]) hull++; if (dk.corr[i]) corr++; }
  const m = hull + S.rooms.reduce((a, r) => a + r.cells.length * 0.6, 0) + corr * 0.1 + (S.parts || []).reduce((a, p) => a + D.part[p.part].mass, 0);
  return { mass: Math.round(m), fuelPerJump: Math.round(m * D.ship.fuelPerMass * 10) / 10, hull };
}
/* Lift shafts: placed once, a stop appears on every deck where the spot is open (free). */
function syncShafts() {
  let added = 0;
  for (const sh of (S.shafts || [])) for (let d = 0; d < S.decks.length; d++) {
    if (S.rooms.some(r => r.shaft === sh.id && (r.deck || 0) === d)) continue;
    const dk = DK(d), i = gi(sh.x, sh.y);
    if (dk.hull[i] !== 1 || roomAt(sh.x, sh.y, d)) continue;
    if (dk.corr[i]) dk.corr[i] = 0;
    const r = addRoom('lift', [[sh.x, sh.y]], true, 'standard', 0, 'standard', d); r.shaft = sh.id; added++;
  }
  if (added) log('Lift stops opened on ' + added + ' deck' + (added > 1 ? 's' : '') + '.', 'good');
}
function shaftStatus(id) {
  const sh = (S.shafts || []).find(s => s.id === id); if (!sh) return [];
  return S.decks.map((dk, d) => {
    const stop = S.rooms.find(r => r.shaft === id && (r.deck || 0) === d);
    if (stop) return { deck: d, state: stop.built ? 'open' : 'building' };
    const v = dk.hull[gi(sh.x, sh.y)], o = roomAt(sh.x, sh.y, d);
    return { deck: d, state: v === 0 ? 'no hull here' : v === 2 ? 'waits for repair' : o ? 'blocked by ' + D.room[o.type].label : 'pending' };
  });
}
function moveCost(r) { const c = {}; for (const k in D.room[r.type].cost) { const v = Math.ceil(D.room[r.type].cost[k] / 4); if (v) c[k] = v; } return c; }
function canMove(uid, x, y, rot) {
  const r = S.rooms.find(q => q.uid === uid); if (!r) return 'No such room.';
  if (r.type === 'lift') return 'Lift shafts stay put. Take it apart and place a new one.';
  const cells = cellsOf(r.type, r.variant, rot).map(([a, b]) => [x + a, y + b]);
  const others = S.rooms; S.rooms = S.rooms.filter(q => q !== r);
  const why = fits(cells, r.deck || 0); S.rooms = others;
  return why || afford(moveCost(r));
}
function moveRoom(uid, x, y, rot) {
  const why = canMove(uid, x, y, rot); if (why) return why;
  const r = S.rooms.find(q => q.uid === uid), dk = DK(r.deck || 0);
  pay(moveCost(r));
  const ox = r.x, oy = r.y, orot = r.rot || 0;
  r.cells = cellsOf(r.type, r.variant, rot).map(([a, b]) => [x + a, y + b]); r.rot = rot;
  r.x = Math.min(...r.cells.map(c => c[0])); r.y = Math.min(...r.cells.map(c => c[1]));
  if (orot === rot) for (const w of (S.windows || [])) if (w.room === r.uid) { w.x += r.x - ox; w.y += r.y - oy; }
  for (const [a, b] of r.cells) if (dk.corr[gi(a, b)]) { dk.corr[gi(a, b)] = 0; S.res.metals += D.ship.corridorCost.metals; }
  relink(); log(D.room[r.type].label + ' moved. Its crew and condition came with it.', 'info'); return '';
}
function repaint(uid, finish) {
  const r = S.rooms.find(q => q.uid === uid); if (!r || !D.ship.finishes.some(f => f.id === finish)) return 'Not possible.';
  r.finish = finish; return '';
}
/* Undo for ship edits: snapshots of the layout and materials, cleared when a new game day starts. */
const UNDO = [];
function snapshot(label) {
  UNDO.push({ label, day: Math.floor(S.t / DAY), json: JSON.stringify({ decks: S.decks, rooms: S.rooms, shafts: S.shafts || [], windows: S.windows || [], stowed: S.stowed, parts: S.parts || [], paint: S.paint, fleet: S.fleet || [], modStore: S.modStore || {}, res: S.res, uid: S.uid }) });
  if (UNDO.length > 15) UNDO.shift();
}
function undo(silent) {
  while (UNDO.length && UNDO[UNDO.length - 1].day !== Math.floor(S.t / DAY)) UNDO.pop();
  const u = UNDO.pop(); if (!u) return 'Nothing to undo today.';
  const o = JSON.parse(u.json); S.decks = o.decks; S.rooms = o.rooms; S.shafts = o.shafts; S.windows = o.windows || []; S.stowed = o.stowed || { window: 0, parts: {} }; S.parts = o.parts || []; S.paint = o.paint || S.paint; S.fleet = o.fleet || S.fleet; S.modStore = o.modStore || S.modStore; S.res = o.res; S.uid = o.uid;
  relink(); if (!silent) log('Undone: ' + u.label + '.', 'info'); return '';
}
const undoCount = () => UNDO.filter(u => u.day === Math.floor(S.t / DAY)).length;
function connInfo(uid) { return CONN.get(uid) || null; }
/* Deck heights: main deck 0, the lower deck below, the upper deck above, new decks further down. */
function setLevels() {
  let low = -1;
  S.decks.forEach((k, i) => { if (k.level !== undefined) return; k.level = i === 0 ? 0 : /upper/i.test(k.name) ? 1 : low--; });
}
const deckOrder = () => S.decks.map((k, i) => i).sort((a, b) => (S.decks[b].level || 0) - (S.decks[a].level || 0));   // top to bottom
const deckBelow = d => { const L = S.decks[d].level || 0; let best = -1; S.decks.forEach((k, i) => { if ((k.level || 0) < L && (best < 0 || k.level > S.decks[best].level)) best = i; }); return best; };

/* ---------- windows: one object, seen from inside and (if it faces space) from outside ---------- */
const SIDES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
function windowFacing(x, y, side, d) {
  const [a, b] = SIDES[side], nx = x + a, ny = y + b;
  if (!inB(nx, ny) || !DK(d).hull[gi(nx, ny)]) return 'outside';
  return 'inside';
}
function canWindow(x, y, side, d) {
  d = d || 0; if (!SIDES[side]) return 'Pick a wall: north, east, south or west.';
  if (!inB(x, y)) return 'Off the deck.';
  const r = roomAt(x, y, d); if (!r) return 'Windows go in a room\'s wall. Pick a cell inside a room.';
  const [a, b] = SIDES[side], o = inB(x + a, y + b) ? roomAt(x + a, y + b, d) : null;
  if (o === r) return 'That is the middle of the room, not a wall. Pick an edge cell and the wall that faces out.';
  if ((S.windows || []).some(w => w.deck === d && ((w.x === x && w.y === y && w.side === side) || (w.x === x + a && w.y === y + b && SIDES[w.side][0] === -a && SIDES[w.side][1] === -b)))) return 'There is already a window there.';
  if (windowFacing(x, y, side, d) === 'outside' && (S.parts || []).some(p => p.deck === d && p.x === x && p.y === y && p.face === side)) return 'A hull part is mounted on the outside of that wall.';
  return (S.stowed && S.stowed.window > 0) ? '' : afford(D.hs.windows.cost);
}
function addWindow(x, y, side, d) {
  d = d || 0; const why = canWindow(x, y, side, d); if (why) return why;
  if (S.stowed.window > 0) S.stowed.window--; else pay(D.hs.windows.cost);
  const r = roomAt(x, y, d);
  S.windows.push({ id: S.uid++, deck: d, x, y, side, room: r.uid });
  return '';
}
function removeWindow(id) {
  const w = (S.windows || []).find(q => q.id === id); if (!w) return 'No such window.';
  S.windows = S.windows.filter(q => q !== w); S.stowed.window++; return '';
}
/* A window whose room moved away or was taken apart goes to stowed parts: placing it again is free. */
function checkWindows() {
  if (!S.windows) return;
  let n = 0;
  S.windows = S.windows.filter(w => {
    const r = roomAt(w.x, w.y, w.deck), [a, b] = SIDES[w.side];
    const okw = r && r.uid === w.room && !(inB(w.x + a, w.y + b) && roomAt(w.x + a, w.y + b, w.deck) === r);
    if (!okw) n++; return okw;
  });
  if (n) { S.stowed.window += n; log(n + ' window' + (n > 1 ? 's were' : ' was') + ' taken down and stowed. Placing ' + (n > 1 ? 'them' : 'it') + ' again is free.', 'info'); }
}
const windowsOf = uid => (S.windows || []).filter(w => w.room === uid);

/* ---------- hull parts: mounted on any outer face of the hull ---------- */
const deckAtLevel = L => S.decks.findIndex(k => (k.level || 0) === L);
function faceOpen(d, x, y, face) {
  if (!inB(x, y) || !DK(d).hull[gi(x, y)]) return false;
  if (SIDES[face]) { const [a, b] = SIDES[face]; return !inB(x + a, y + b) || !DK(d).hull[gi(x + a, y + b)]; }
  const o = deckAtLevel((DK(d).level || 0) + (face === 'top' ? 1 : -1));
  return o < 0 || !DK(o).hull[gi(x, y)];
}
const partAt = (d, x, y, face, skip) => (S.parts || []).find(p => p !== skip && p.deck === d && p.x === x && p.y === y && p.face === face);
const windowOn = (d, x, y, face) => SIDES[face] && (S.windows || []).some(w => w.deck === d && w.x === x && w.y === y && w.side === face && windowFacing(x, y, face, d) === 'outside');
function canMount(id, d, x, y, face) {
  const c = D.part[id]; if (!c) return 'No such part.';
  if (!c.faces.includes(face)) return c.label + ' only fits on the ' + c.faces.map(f => D.hp.faces[f]).join(', ') + '.';
  if (!inB(x, y) || !DK(d).hull[gi(x, y)]) return 'No hull there.';
  if (!faceOpen(d, x, y, face)) return 'That face is inside the ship, not on the outside.';
  if (partAt(d, x, y, face)) return 'Another part is mounted there.';
  if (windowOn(d, x, y, face)) return 'There is a window there.';
  if (c.spine) for (let k = 1; k < c.spine; k++) if (!inB(x - k, y) || !DK(d).hull[gi(x - k, y)]) return c.label + ' runs back through ' + c.spine + ' hull squares in a row: this one and the ' + (c.spine - 1) + ' behind it (toward the stern).';   // v0.134
  return (S.stowed.parts[id] || 0) > 0 ? '' : afford(c.cost);
}
function mount(id, d, x, y, face) {
  const why = canMount(id, d, x, y, face); if (why) return why;
  if ((S.stowed.parts[id] || 0) > 0) S.stowed.parts[id]--; else pay(D.part[id].cost);
  S.parts.push({ id: S.uid++, part: id, deck: d, x, y, face }); SSC = null; return '';
}
function unmount(uid) {
  const p = (S.parts || []).find(q => q.id === uid); if (!p) return 'No such part.';
  if (p.room) return 'This is part of a room. Move or take apart the room instead.';
  S.parts = S.parts.filter(q => q !== p); S.stowed.parts[p.part] = (S.stowed.parts[p.part] || 0) + 1; SSC = null; return '';
}
/* Flex rule: when the hull grows over a part, it slides outward to the new edge on the same line (or up/down to the new top/bottom).
   If it can't fit there, it is stowed (free to mount again). Nothing is destroyed. */
function checkParts(dry) {
  if (!S.parts) return { moved: 0, stowed: 0 };
  if (!dry) attachThrough();
  let moved = 0, stowed = 0; const keep = [];
  for (const p0 of S.parts) {
    if (p0.room) { keep.push(p0); continue; }
    const p = dry ? Object.assign({}, p0) : p0;
    if (faceOpen(p.deck, p.x, p.y, p.face)) { keep.push(p0); continue; }
    if (!inB(p.x, p.y) || !DK(p.deck).hull[gi(p.x, p.y)]) { stowed++; if (!dry) S.stowed.parts[p.part] = (S.stowed.parts[p.part] || 0) + 1; continue; }
    if (SIDES[p.face]) { const [a, b] = SIDES[p.face]; while (inB(p.x + a, p.y + b) && DK(p.deck).hull[gi(p.x + a, p.y + b)]) { p.x += a; p.y += b; } }
    else { const step = p.face === 'top' ? 1 : -1; let d = p.deck; while (true) { const o = deckAtLevel((DK(d).level || 0) + step); if (o < 0 || !DK(o).hull[gi(p.x, p.y)]) break; d = o; } p.deck = d; }
    if (partAt(p.deck, p.x, p.y, p.face, p0) || windowOn(p.deck, p.x, p.y, p.face) || keep.some(k => k.deck === p.deck && k.x === p.x && k.y === p.y && k.face === p.face)) { stowed++; if (!dry) S.stowed.parts[p.part] = (S.stowed.parts[p.part] || 0) + 1; continue; }
    moved++; keep.push(p0);
  }
  if (!dry) { S.parts = keep; if (moved || stowed) log('The hull changed shape: ' + (moved ? moved + ' hull part' + (moved > 1 ? 's' : '') + ' shifted outward' : '') + (moved && stowed ? ', ' : '') + (stowed ? stowed + ' stowed (free to mount again)' : '') + '.', 'info'); }
  return { moved, stowed };
}
/* What a hull change would do to mounted parts, without doing it. */
function previewHull(id, x, y, rot, d) {
  const why = canAddHull(id, x, y, rot, d); if (why) return null;
  const snap = JSON.stringify(DK(d).hull), p = D.ship.hullPieces.find(h => h.id === id);
  for (const [a, b] of maskCells(p.mask, rot)) if (inB(x + a, y + b) && !DK(d).hull[gi(x + a, y + b)]) DK(d).hull[gi(x + a, y + b)] = 1;
  const r = checkParts(true); DK(d).hull = JSON.parse(snap); return r;
}
/* Through-hull rooms: their outside piece sits on an open outer face of one of their cells. */
function outsideFace(type, cells, d, skipRoom, prefer) {
  const th = D.through[type]; if (!th) return null;
  const taken = (x, y, f) => (S.parts || []).some(p => p.room !== skipRoom && p.deck === d && p.x === x && p.y === y && p.face === f) || windowOn(d, x, y, f);
  if (prefer && cells.some(c => c[0] === prefer.x && c[1] === prefer.y) && faceOpen(d, prefer.x, prefer.y, prefer.face) && !taken(prefer.x, prefer.y, prefer.face)) return prefer;
  for (const f of th.faces) for (const [x, y] of cells) if (faceOpen(d, x, y, f) && !taken(x, y, f)) return { x, y, face: f };
  return null;
}
function attachThrough() {
  const live = new Set(S.rooms.map(r => r.uid));
  S.parts = S.parts.filter(p => !p.room || live.has(p.room));
  for (const r of S.rooms) {
    if (!D.through[r.type]) continue;
    const d = r.deck || 0, cur = S.parts.find(p => p.room === r.uid);
    const ok = cur && r.cells.some(c => c[0] === cur.x && c[1] === cur.y) && cur.deck === d && faceOpen(d, cur.x, cur.y, cur.face);
    if (ok) { if (r.sealedIn) { r.sealedIn = false; } continue; }
    const f = outsideFace(r.type, r.cells, d, r.uid, r.prefer);
    if (cur) S.parts = S.parts.filter(p => p !== cur);
    if (f) { S.parts.push({ id: S.uid++, part: D.through[r.type].id, deck: d, x: f.x, y: f.y, face: f.face, room: r.uid }); if (r.sealedIn) log(D.room[r.type].label + ' opens to space again.', 'good'); r.sealedIn = false; }
    else if (!r.sealedIn) { r.sealedIn = true; log(D.room[r.type].label + ' is sealed in: its outside wall is covered. Move it to the edge of the hull.', 'bad'); }
  }
}
/* From the exterior: put a through-hull room behind a chosen spot on the hull. */
function placeThrough(type, d, x, y, face) {
  if (!D.through[type]) return 'That room does not open through the hull.';
  if (!faceOpen(d, x, y, face)) return 'That face is inside the ship, not on the outside.';
  if (partAt(d, x, y, face) || windowOn(d, x, y, face)) return 'Something is already mounted there.';
  const v = D.mods[type].variants[0].id; let first = '';
  for (let rot = 0; rot < 4; rot++) for (const [a, b] of cellsOf(type, v, rot)) {
    const ox = x - a, oy = y - b, why = canBuild(type, ox, oy, { variant: v, rot, deck: d });
    if (why) { first = first || why; continue; }
    const e = build(type, ox, oy, { variant: v, rot, deck: d }); if (e) return e;
    const r = S.rooms[S.rooms.length - 1]; r.prefer = { x, y, face };
    const cur = S.parts.find(p => p.room === r.uid); if (cur) { cur.x = x; cur.y = y; cur.face = face; }
    return '';
  }
  return 'No room behind that spot: ' + (first || 'something is in the way') ;
}
/* Gunner pods: crewed full strength, drone-run half, empty none. */
function gunnery() {
  const G = D.hp.gunnery, pods = okRooms('gun_pod').length;
  const crew = Math.min(pods, working().filter(p => p.duty === 'gun_crew').length);
  const cap = okRooms('drone_bay').length * G.dronesPerBay + (okRooms('drone_bay').length ? working().filter(p => p.duty === 'drone_ops').length * G.dronesPerCrew : 0);
  const drone = Math.min(pods - crew, cap);
  return { pods, crew, drone, idle: pods - crew - drone, defense: crew * G.crewed + drone * G.drone };
}
/* ---------- small craft: the fleet ---------- */
function newCraft(tpl) {
  const t = D.ctpl[tpl], cl = D.ccls[t.class];
  return { id: S.uid++, name: nameFor(cl.names), cls: t.class, tpl, cells: t.cells.slice(), cond: 100, built: false, progress: 0, berth: null, status: 'building' };
}
function craftStats(c) {
  const cl = D.ccls[c.cls], v = { seats: 0, cargo: 0, thrust: 0, economy: 0, armor: 0, defense: 0, sensors: 0, care: 0, jump: 0 }; let mass = cl.mass, cockpit = false;
  for (const m of c.cells) { if (!m) continue; const md = D.cmod[m]; mass += md.mass; if (m === 'cockpit') cockpit = true; for (const k in md.stats) v[k] += md.stats[k]; }
  v.mass = mass; v.speed = Math.round(v.thrust / mass * D.craft.rules.speedFactor * 10) / 10; v.cockpit = cockpit; v.economy = Math.min(60, v.economy);
  return v;
}
function craftCost(c) { const t = Object.assign({}, D.ccls[c.cls].hullCost); for (const m of c.cells) if (m) for (const k in D.cmod[m].cost) t[k] = (t[k] || 0) + D.cmod[m].cost[k]; return t; }
const craftNeed = c => c.cells.filter(Boolean).length * D.craft.rules.buildPerCell;
function berths() {
  return S.rooms.filter(r => D.craft.berths[r.type] && r.built && !r.sealedIn).map(r => {
    const cap = Math.max(1, Math.round(D.craft.berths[r.type] * (r.type === 'hangar' ? r.size : 1)));
    return { room: r, cap, used: S.fleet.filter(c => c.berth === r.uid).reduce((a, c) => a + D.ccls[c.cls].size, 0) + leaseBerthUse(r.uid) };
  });
}
function freeBerth(size, skip) { const b = berths().find(b => b.cap - b.used + (skip && skip.berth === b.room.uid ? D.ccls[skip.cls].size : 0) >= size); return b ? b.room : null; }
function assignBerths() {
  if (!S.fleet) return;
  const ok = new Set(berths().map(b => b.room.uid));
  for (const c of S.fleet) if (c.berth && !ok.has(c.berth)) { c.berth = null; log('The ' + c.name + ' lost its berth. It is tethered outside until a hangar or docking bay has room.', 'bad'); }
  for (const c of S.fleet) if (!c.berth && !craftOut(c)) { const r = freeBerth(D.ccls[c.cls].size); if (r) { c.berth = r.uid; log('The ' + c.name + ' moved into the ' + D.room[r.type].label.toLowerCase() + '.', 'info'); } }
}
function canBuildCraft(tpl) {
  const t = D.ctpl[tpl]; if (!t) return 'No such design.';
  if (S.fleet.some(c => !c.built)) return 'The shipyard is busy: one craft at a time.';
  if (!freeBerth(D.ccls[t.class].size)) return D.ccls[t.class].size > 1 ? 'Needs a free big berth: an empty docking bay, or a hangar with room.' : 'Needs a free berth: build a hangar or docking bay (Exterior → Parts → Through the hull).';
  return afford(craftCost({ cls: t.class, cells: t.cells }));
}
function buildCraft(tpl) {
  const why = canBuildCraft(tpl); if (why) return why;
  const c = newCraft(tpl); pay(craftCost(c)); c.berth = freeBerth(D.ccls[c.cls].size).uid; S.fleet.push(c);
  log('Work started on the ' + c.name + ' (' + D.ccls[c.cls].label.toLowerCase() + '). Hangar and docking crews build it faster.', 'info'); return '';
}
function craftReady(c) {
  if (!c.built) return 'The ' + c.name + ' is still being built.';
  if (craftOut(c)) return 'The ' + c.name + ' is ' + craftWhere(c) + '.';
  if (!c.berth) return 'The ' + c.name + ' has no berth.';
  if (c.cond < 30) return 'The ' + c.name + ' is too damaged to fly. It mends while docked.';
  if (!craftStats(c).cockpit) return 'The ' + c.name + ' has no cockpit.';
  return '';
}
function canRefit(id, i, mod) {
  const c = S.fleet.find(q => q.id === id); if (!c) return 'No such craft.';
  if (craftOut(c)) return 'The ' + c.name + ' is ' + craftWhere(c) + '.';
  const cl = D.ccls[c.cls]; if (i < 0 || i >= cl.w * cl.h) return 'Off the craft.';
  if (!mod) return c.cells[i] ? '' : 'That cell is already empty.';
  const md = D.cmod[mod]; if (!md) return 'No such module.';
  if (md.classes && !md.classes.includes(c.cls)) return md.label + ' only fits a ' + md.classes.map(k => D.ccls[k].label.toLowerCase()).join(' or ') + '.';
  const x = i % cl.w; if (md.only === 'stern' && x !== 0) return md.label + ' goes in the stern column (far left).'; if (md.only === 'nose' && x !== cl.w - 1) return md.label + ' goes in the nose column (far right).';
  if (c.cells[i] === mod) return 'Already there.';
  if ((S.modStore || {})[mod] > 0) return '';
  return afford(md.cost);
}
function refit(id, i, mod) {
  const why = canRefit(id, i, mod); if (why) return why;
  const c = S.fleet.find(q => q.id === id), old = c.cells[i];
  S.modStore = S.modStore || {};
  if (old) S.modStore[old] = (S.modStore[old] || 0) + 1;   // removed modules go to the parts store (v0.28)
  if (mod) { if (S.modStore[mod] > 0) { S.modStore[mod]--; if (!S.modStore[mod]) delete S.modStore[mod]; } else pay(D.cmod[mod].cost); }
  c.cells[i] = mod || null; return '';
}
const SCRAP_BACK = 0.75;
function scrapModule(mod, n) {
  const have = (S.modStore || {})[mod] || 0; n = Math.min(n || 1, have); if (!n) return 'None in store.';
  const got = {}; for (const k in D.cmod[mod].cost) { const v = Math.floor(D.cmod[mod].cost[k] * SCRAP_BACK * n); S.res[k] = (S.res[k] || 0) + v; got[k] = v; }
  S.modStore[mod] -= n; if (!S.modStore[mod]) delete S.modStore[mod];
  log('Scrapped ' + n + ' ' + D.cmod[mod].label.toLowerCase() + ' module' + (n > 1 ? 's' : '') + ': ' + Object.entries(got).map(([k, v]) => v + ' ' + k).join(', ') + ' back.', 'info'); return '';
}
function renameCraft(id, name) { const c = S.fleet.find(q => q.id === id); name = String(name || '').trim().slice(0, 40); if (!c || !name) return 'It needs a name.'; c.name = name; return ''; }
function scrapCraft(id) {
  const c = S.fleet.find(q => q.id === id); if (!c) return 'No such craft.'; if (craftOut(c)) return 'It is ' + craftWhere(c) + '.';
  S.modStore = S.modStore || {}; for (const m of c.cells) if (m) S.modStore[m] = (S.modStore[m] || 0) + 1;
  const hc = D.ccls[c.cls].hullCost; for (const k in hc) S.res[k] += Math.floor(hc[k] * SCRAP_BACK);
  S.fleet = S.fleet.filter(q => q !== c); log('The ' + c.name + ' was broken up. Its modules went to the parts store; the hull gave back ' + Object.entries(hc).map(([k, v]) => Math.floor(v * SCRAP_BACK) + ' ' + k).join(', ') + '.', 'info'); return '';
}
function missionFuel(type, prep) {
  const md = MISSION_DEFS[type], c = md.craft && prep && prep.craft && S.fleet.find(q => q.id === prep.craft);
  if (!c) return md.fuel; const cs = craftStats(c); return Math.max(1, Math.round(md.fuel * (cs.mass / 10) * (1 - cs.economy / 100)));
}
function missionDays(type, prep) {
  const md = MISSION_DEFS[type], c = md.craft && prep && prep.craft && S.fleet.find(q => q.id === prep.craft);
  if (!c) return md.days; return Math.round(md.days * clamp(D.craft.rules.speedBase / Math.max(5, craftStats(c).speed), 0.5, 2) * 100) / 100;
}
/* ---------- room upgrades (Mk I to III) ---------- */
const upgradeNeed = r => r.cells.length * (D.up.tiers[(r.up || 2) - 1].work);
function upgradeCost(r) {
  const t = D.up.tiers[(r.mk || 1)]; if (!t) return null;
  const c = {}; for (const k in D.room[r.type].cost) { const v = Math.ceil(D.room[r.type].cost[k] * t.costMul * r.size); if (v) c[k] = v; }
  c.parts = Math.max(c.parts || 0, D.up.minParts * (t.mk - 1)); return c;
}
function canUpgrade(uid) {
  const r = S.rooms.find(q => q.uid === uid); if (!r) return 'No such room.';
  if (D.up.never.includes(r.type)) return 'This room has no upgrades.';
  if (!r.built) return 'Finish building it first.';
  if (r.up) return 'Already being upgraded.';
  if (!D.up.tiers[(r.mk || 1)]) return 'Already at the top mark.';
  if (D.up.tiers[(r.mk || 1)].engineer && !r.mk4ok) return 'Mk IV needs an engineer’s plans. Engineers work at outposts and trading posts (Space → Factions → Engineers).';
  if (S.rooms.some(q => q.up)) return 'One upgrade at a time: the crew is busy on another.';
  return afford(upgradeCost(r));
}
function upgradeRoom(uid) {
  const why = canUpgrade(uid); if (why) return why;
  const r = S.rooms.find(q => q.uid === uid); pay(upgradeCost(r)); r.up = (r.mk || 1) + 1; r.upProg = 0;
  log('Upgrade work started on the ' + D.room[r.type].label + ' (to ' + D.up.tiers[r.up - 1].label + '). It keeps working meanwhile.', 'info'); return '';
}
/* ---------- the star map: the first cluster, generated from the seed ---------- */
function genCluster() { return genClusterFor(S.seed); }
function genClusterFor(seed) {   // v0.67: a friend's galaxy is built from their number the same way
  const C = D.cluster; let st = (seed ^ 0x9e3779b9) >>> 0;
  const r = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ st >>> 15, 1 | st); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (w) => { const tot = Object.values(w).reduce((a, b) => a + b, 0); let x = r() * tot; for (const k in w) { x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; };
  const used = new Set([C.home.name]);
  const name = () => { for (let i = 0; i < 50; i++) { const n = C.names.start[Math.floor(r() * C.names.start.length)] + C.names.end[Math.floor(r() * C.names.end.length)]; if (!used.has(n)) { used.add(n); return n; } } return 'System ' + used.size; };
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const traits = (biome) => { const T = C.biomeTraits[biome] || {}, P = { gravity: ['low', 'normal', 'high'], atmosphere: ['none', 'thin', 'breathable', 'toxic', 'dense'] };
    return { gravity: T.gravity || P.gravity[Math.floor(r() * 3)], atmosphere: T.atmosphere || (biome === 'temperate' ? 'breathable' : P.atmosphere[[0, 1, 3, 4][Math.floor(r() * 4)]]) }; };
  const home = C.home, systems = [{ id: home.id, name: home.name, star: home.star, x: home.at[0], y: home.at[1], known: 2,
    planets: home.planets.map((p, i) => Object.assign({ id: home.id + '_' + i, name: p.name, biome: p.biome, size: p.size, scan: 0, note: p.note || '' }, traits(p.biome))) }];
  let tries = 0;
  while (systems.length < C.systems && tries++ < 2000) {
    const x = 6 + r() * (C.size[0] - 12), y = 6 + r() * (C.size[1] - 12);
    if (systems.some(q => Math.hypot(q.x - x, q.y - y) < C.minGap)) continue;
    const star = pick(Object.fromEntries(C.starTypes.map(t => [t.id, t.weight]))), sd = D.star[star], nm = name();
    const n = sd.planets[0] + Math.floor(r() * (sd.planets[1] - sd.planets[0] + 1)), id = 'sys' + systems.length;
    const planets = []; for (let i = 0; i < n; i++) { const b = pick(C.biomeWeights); planets.push(Object.assign({ id: id + '_' + i, name: nm + ' ' + ROMAN[i], biome: b, size: ['small', 'medium', 'large'][Math.floor(r() * 3)], scan: 0, note: '' }, traits(b))); }
    systems.push({ id, name: nm, star, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, known: 0, planets });
  }
  const m = { systems, here: home.id, trip: null, visited: [home.id] };
  return m;
}
const sysOf = id => S.map.systems.find(q => q.id === id);
const here = () => sysOf(S.map.here);
const brOf = s => !s ? '' : s.id === D.cluster.home.id ? '*' : (s.br || '');   // '*' the shared home system, '' our galaxy, else a friend's
const sameBr = (a, b) => { const x = brOf(a), y = brOf(b); return x === '*' || y === '*' || x === y; };
const viaPortal = (a, b) => { const x = brOf(a), y = brOf(b); return !!(a && b) && x !== y && ((x && x !== '*') || (y && y !== '*')); };
const portalDays = () => (D.fl && D.fl.portal ? D.fl.portal.hours / 24 : 0.2);
const lyBetween = (a, b) => { if (sameBr(a, b)) return Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 10) / 10; const h = D.cluster.home.at; return Math.round((Math.hypot(a.x - h[0], a.y - h[1]) + Math.hypot(h[0] - b.x, h[1] - b.y)) * 10) / 10; };
function sensorRange() { return D.cluster.travel.sensorRange + shipStats().val.sensors * D.cluster.travel.sensorPerPoint; }
function chartLevel(sys) {   // 0 uncharted, 1 star seen by sensors, 2 visited
  if (S.map.visited.includes(sys.id)) return 2;
  if (S.fh && S.fh.seen && S.fh.seen[sys.id]) return 2;   // charted by a ship in our fleet
  const h = here(); return h && lyBetween(h, sys) <= sensorRange() ? 1 : 0;
}
/* ---------- v0.89: relays. A relay (or a station) in both systems turns a weeks-long trip into a few hours' hop.
   Ours live in S.relays; the fleet's come in each ship's check-in (info.relays); stations count too. ---------- */
const RLY = () => (D.fl && D.fl.relay) || null;
function relayPoints() {   // local system id -> who built it
  const out = {}; for (const r of S.relays || []) if (r.done) out[r.sys] = 'us';
  const F = S.fh; if (F && F.joined) { for (const m of F.members || []) if (m.status === 'active' && m.id !== F.id && m.info && Array.isArray(m.info.relays)) for (const g of m.info.relays.slice(0, 40)) { const id = lidOf(String(g)); if (sysOf(id) && !out[id]) out[id] = bareShip(m.ship); }
    for (const st of F.stations || []) { const g = String(st.sys || ''); if (g && g[0] !== '>') { const id = lidOf(g); if (sysOf(id) && !out[id]) out[id] = 'station ' + st.name; } } }
  for (const id in S.localSt || {}) { const x = S.localSt[id]; if (x.sys && x.sys[0] !== '>' && sysOf(x.sys) && !out[x.sys]) out[x.sys] = 'station ' + x.name; }
  return out;
}
function relayHop(a, b) { const R = RLY(); if (!R || !a || !b || a.id === b.id) return false; const P0 = relayPoints(); return !!(P0[a.id] && P0[b.id]); }
function canBuildRelay() { const R = RLY(); if (!R) return 'Relays aren’t available.'; if (S.map.trip) return 'Not while travelling.'; if (S.station) return 'A station is a relay point already.';
  if ((S.relays || []).some(r => r.sys === S.map.here)) return 'We already have a relay here.'; if (relayPoints()[S.map.here]) return 'There’s a relay point here already (' + relayPoints()[S.map.here] + ').';
  if ((S.relays || []).length + (S.pods || []).length >= R.maxPerShip) return 'At most ' + R.maxPerShip + ' relays per ship (relay pods on the way count too).'; return afford(R.cost); }
function buildRelay() { const why = canBuildRelay(); if (why) return why; const R = RLY(); pay(R.cost); S.relays = S.relays || []; S.relays.push({ sys: S.map.here, done: false, until: S.t + R.buildDays * DAY, by: bareShip(S.shipName) });
  log('📡 Building a relay at ' + sysOf(S.map.here).name + '. About ' + R.buildDays + ' days.', 'info'); return ''; }
/* v0.116: relay pods. Ours to send (and lose); once one becomes a relay, every captain in the fleet can hop to it, like any relay. */
const POD = () => { const R = RLY(); return R && R.pod ? R.pod : null; };
function podCost() { const R = RLY(), P = POD(), c = Object.assign({}, R.cost); for (const k in P.hull) c[k] = (c[k] || 0) + P.hull[k]; return c; }
function podFor(id) { const P = POD(), to = sysOf(id); if (!P || !to || S.map.trip) return null; const t = tripFor(id); if (!t) return null;   // the Gale's own trip, at a pod's pace and a fraction of the fuel
  return { ly: t.ly, days: Math.max(1, Math.round(t.days * (S.station ? P.speedMul / Math.max(1, (STN() && STN().travelMul) || 5) : P.speedMul) * 10) / 10), fuel: Math.max(1, Math.ceil(t.fuel * P.fuelMul)), cost: podCost() }; }
function canLaunchPod(id) { const R = RLY(), P = POD(); if (!R || !P) return 'Relay pods aren’t available.'; if (S.map.trip) return 'Send pods from a system, not while travelling.'; const to = sysOf(id); if (!to) return 'Pick a system.';
  if (id === S.map.here) return 'We’re here: build a relay instead.'; if (!sameGal(to, here())) return 'Pods can’t cross the portal: send one from the other side.'; if (relayPoints()[id]) return 'There’s a relay point there already.';
  if ((S.relays || []).some(r => r.sys === id) || (S.pods || []).some(q => q.to === id)) return 'We already have a relay there or on the way.';
  if ((S.relays || []).length + (S.pods || []).length >= R.maxPerShip) return 'At most ' + R.maxPerShip + ' relays per ship (relay pods on the way count too).';
  const f = podFor(id); if (S.res.fuel < f.fuel) return 'Not enough fuel: the pod needs ' + f.fuel + '.'; return afford(f.cost); }
function launchPod(id) { const why = canLaunchPod(id); if (why) return why; const f = podFor(id); pay(f.cost); S.res.fuel -= f.fuel; S.pods = S.pods || [];
  const pod = { id: 'pod' + S.uid++, from: S.map.here, to: id, start: S.t, end: S.t + Math.round(f.days * DAY), ly: f.ly }; S.pods.push(pod);
  log('📡 A relay pod set off for ' + sysOf(id).name + ': about ' + Math.max(1, Math.round(f.days)) + ' days there, then ' + RLY().buildDays + ' days to set up.', 'info'); return ''; }
function podPoint(p) { const a = sysOf(p.from), b = sysOf(p.to); if (!a || !b) return null; const k = Math.min(1, Math.max(0, (S.t - p.start) / Math.max(1, p.end - p.start))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, k }; }
/* v0.118: relays at our settlements: the settlement pays from its own stores and its people build it */
function colonyRelayWhy(cid) { const R = RLY(), c = (S.colonies || []).find(x => x.id === cid); if (!R) return 'Relays aren’t available.'; if (!c) return 'No such settlement.'; const K = R.settlement || { minPeople: 10, settledDays: 20, buildDays: 10 };
  if (relayPoints()[c.sys]) return 'There’s a relay point in this system already.'; if ((S.relays || []).some(r => r.sys === c.sys) || (S.pods || []).some(q => q.to === c.sys)) return 'We already have a relay here or on the way.';
  if (colPop(c) < K.minPeople) return 'It takes at least ' + K.minPeople + ' people living there (' + colPop(c) + ' now).';
  const age = Math.floor(S.t / DAY) - (c.founded || 0); if (age < K.settledDays) return 'The settlement needs to stand ' + K.settledDays + ' days first (' + (K.settledDays - age) + ' to go).';
  if ((S.relays || []).length + (S.pods || []).length >= R.maxPerShip) return 'At most ' + R.maxPerShip + ' relays per ship (relay pods on the way count too).';
  const short = Object.entries(R.cost).filter(([k, v]) => (c.res[k] || 0) < v).map(([k, v]) => (v - Math.floor(c.res[k] || 0)) + ' more ' + k); return short.length ? 'The settlement’s stores need ' + short.join(', ') + '.' : ''; }
function buildColonyRelay(cid) { const why = colonyRelayWhy(cid); if (why) return why; const R = RLY(), K = R.settlement, c = S.colonies.find(x => x.id === cid);
  for (const k in R.cost) c.res[k] -= R.cost[k]; S.relays = S.relays || []; S.relays.push({ sys: c.sys, done: false, until: S.t + K.buildDays * DAY, by: bareShip(S.shipName), col: c.id });
  log('📡 ' + c.name + ' started building a relay: about ' + K.buildDays + ' days.', 'info'); return ''; }
function podsDay() { const P = POD(); if (!P) return;
  for (const p of (S.pods || []).slice()) { const nm = (sysOf(p.to) || {}).name || 'a system';
    if (S.t >= p.end) { S.pods.splice(S.pods.indexOf(p), 1); if ((S.relays || []).some(r => r.sys === p.to)) { for (const k in RLY().cost) S.res[k] = (S.res[k] || 0) + RLY().cost[k]; log('📡 Our relay pod reached ' + nm + ', but we have a relay there already: its relay parts came back to the stores.', 'info'); continue; }
      S.relays = S.relays || []; S.relays.push({ sys: p.to, done: false, until: S.t + RLY().buildDays * DAY, by: bareShip(S.shipName), pod: true }); log('📡 Our relay pod reached ' + nm + ' and is setting up: about ' + RLY().buildDays + ' days.', 'good'); continue; }
    if (rand() < P.troublePerDay) { if (rand() < P.lostShare) { S.pods.splice(S.pods.indexOf(p), 1); log('📡 We lost contact with the relay pod bound for ' + nm + ': raiders, by the last signal. It’s gone.', 'bad'); }
      else { const d = P.delayDays[0] + Math.floor(rand() * (P.delayDays[1] - P.delayDays[0] + 1)); p.end += d * DAY; p.start += d * DAY; log('📡 The relay pod bound for ' + nm + ' ' + (rand() < 0.5 ? 'dodged a raider and hid for ' : 'went around a debris field: ') + d + ' day' + (d > 1 ? 's' : '') + ' late.', 'info'); } } } }
function relaysDay() { podsDay(); try { seedYardDay(); seedColoniesDay(); findsDay(); } catch (e) {} try { leaveDay(); } catch (e) {} for (const r of S.relays || []) if (!r.done && S.t >= r.until) { r.done = true; log('📡 The relay at ' + ((sysOf(r.sys) || {}).name || 'a system') + ' is online. Trips between relay points take hours now.', 'good'); } }
function tripPoint() {   // v0.109: where the ship is right now, between the stars
  const tr = S.map && S.map.trip; if (!tr) return null; const a = tr.via || sysOf(tr.from), b = sysOf(tr.to); if (!a || !b) return null; const k = Math.min(1, Math.max(0, (S.t - tr.start) / Math.max(1, tr.end - tr.start)));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, br: (sysOf(tr.from) || {}).br, id: 'deep', planets: [], k };
}
function tripFor(id) {
  if (S.map.trip && S.map.trip.ride && !S.map.trip.stopped && RLY()) { const P0 = tripPoint(), to = sysOf(id); if (to && P0 && relayPoints()[id]) return { ly: Math.round(Math.hypot(P0.x - to.x, P0.y - to.y) * 10) / 10, relay: true, days: Math.round(RLY().hopHours / 24 * 100) / 100, fuel: Math.max(1, Math.ceil(shipStats().val.fuel * 4 / D.cluster.travel.fuelLY * RLY().fuelMul)) }; }   // v0.114: hopping off a station we ride with
  const to = sysOf(id), stopped = S.map.trip && S.map.trip.stopped, from = stopped ? tripPoint() : here(); if (!to || !from) return null;
  const T = D.cluster.travel, st = shipStats().val, ly = lyBetween(from, to);
  const tc = STX() ? effAmt('helm_watch', 'travelTime') : 0, fc = STX() ? effAmt('plot_course', 'travelFuel') : 0;
  const smul = S.station && STN() ? STN().travelMul || 5 : S.seedShip && S.seedShip.speedRef ? Math.max(1, st.speed) / S.seedShip.speedRef : 1;   // v0.75: a station creeps along; v0.119: a seed ship keeps the Gale's pace
  if (!stopped && relayHop(from, to)) { const R = RLY(); return { ly, portal: viaPortal(from, to), relay: true, days: Math.round((R.hopHours / 24 + (viaPortal(from, to) ? portalDays() : 0)) * 100) / 100, fuel: Math.max(1, Math.ceil(st.fuel * ly / T.fuelLY * (1 - fc) * R.fuelMul)) }; }
  return { ly, portal: viaPortal(from, to), days: Math.round((ly * T.daysPerLY * T.speedRef / Math.max(1, st.speed) * (1 - tc) * smul + (viaPortal(from, to) ? portalDays() : 0)) * 10) / 10, fuel: Math.ceil(st.fuel * ly / T.fuelLY * (1 - fc)) };
}
/* ---------- supply runs and routes (v0.57): jump-capable freighters and gunships carry cargo, crew and frozen sleepers
   to your colonies in other systems, bring surplus home, and meet the Gale wherever it is ---------- */
const JR = () => D.craft.rules.jump;
function jumpCraft() { return (S.fleet || []).filter(c => c.built && craftStats(c).jump > 0); }
function galeSys() { return S.map.trip ? S.map.trip.to : S.map.here; }
function colPop(col) { return S.order.filter(id => { const p = P(id); return p && p.colony === col.id && p.state === 'colony'; }).length; }
function runLeg(c, fromSys, toSys) {
  const a = sysOf(fromSys), b = sysOf(toSys); if (!a || !b) return null; const J = JR(), st = craftStats(c), T = D.cluster.travel, ly = lyBetween(a, b);
  if (relayHop(a, b)) { const R = RLY(); return { ly, portal: viaPortal(a, b), relay: true, days: Math.round((R.hopHours / 24 + (viaPortal(a, b) ? portalDays() : 0)) * 100) / 100, fuel: Math.max(1, Math.ceil(ly * st.mass * J.fuelPerLYMass * (1 - st.economy / 100) * R.fuelMul)) }; }
  return { ly, portal: viaPortal(a, b), days: Math.max(J.minDays, Math.round((ly * T.daysPerLY * T.speedRef / Math.max(1, st.speed) * J.daysMul + (viaPortal(a, b) ? portalDays() : 0)) * 10) / 10), fuel: Math.ceil(ly * st.mass * J.fuelPerLYMass * (1 - st.economy / 100)) };
}
function runPlan(o) {   // o: { craft, colony, crew:[], people:[], cargo:{res:n}, sleepers:n, back:'surplus'|'none' }
  const c = S.fleet.find(q => q.id === o.craft), col = colonyById(o.colony); if (!c || !col) return null;
  const st = craftStats(c), out = runLeg(c, galeSys(), col.sys), home = runLeg(c, col.sys, galeSys()); if (!out || !home) return null;
  const load = Object.values(o.cargo || {}).reduce((a, n) => a + (+n || 0), 0) + (o.sleepers || 0) * JR().podCargo + Object.entries(o.animals || {}).reduce((a, [hid, n]) => { const h = (S.herds || []).find(q => String(q.id) === String(hid)); return a + (h ? (+n || 0) * herdDef(h).size * (CA() ? CA().cargoPerSize : 5) : 0); }, 0), seats = (o.crew || []).length + (o.people || []).length;
  const esc = (o.escorts || []).map(id => S.fleet.find(q => q.id === id)).filter(Boolean), escFuel = esc.reduce((a, e) => { const x = runLeg(e, galeSys(), col.sys), y = runLeg(e, col.sys, galeSys()); return a + (x ? x.fuel : 0) + (y ? y.fuel : 0); }, 0);
  const threat = threatInfo({ guard: o.hire != null ? o.hire : undefined, craft: c, escorts: esc, hold: o.cargo, people: (o.people || []).length + (o.crew || []).length, pods: o.sleepers || 0, from: galeSys(), at: col.sys, hostile: !!(col.indep && col.indep.stance === 'hostile') });
  return { threat, escFuel, out, home, fuel: out.fuel + home.fuel + escFuel, load, cargoCap: st.cargo, seats, seatCap: st.seats, arrive: S.t + Math.round(out.days * DAY), back: S.t + Math.round((out.days + home.days) * DAY), arriveDay: Math.floor((S.t + out.days * DAY) / DAY) };
}
function canRun(o) {
  if (!jumpCraft().length) return 'You need a freighter or gunship with a jump drive (Fleet → refit one, or build a Long-range hauler).';
  const c = S.fleet.find(q => q.id === o.craft); if (!c || !c.built) return 'Pick a craft.'; if (!craftStats(c).jump) return 'The ' + c.name + ' has no jump drive.';
  if (craftOut(c)) return 'The ' + c.name + ' is ' + craftWhere(c) + '.'; if (!craftStats(c).cockpit) return 'The ' + c.name + ' has no cockpit.';
  const col = colonyById(o.colony); if (!col) return 'Pick a colony.'; if (col.sys === S.map.here && !S.map.trip) return col.name + ' is in this system: send things down directly from the colony screen.';
  const crew = (o.crew || []).map(P); if (crew.length < JR().minCrew) return 'Someone has to fly it.'; if (crew.some(p => !p || p.state !== 'active' || p.isCaptain)) return 'The crew must be awake and aboard (not the captain).';
  const pp = (o.people || []).map(P); if (pp.some(p => !p || p.state !== 'active' || p.isCaptain || (o.crew || []).includes(p.id))) return 'Colonists must be awake crew, not the flight crew.';
  const pl = runPlan(o); if (!pl) return 'No route there.'; if (pl.seats > pl.seatCap) return 'Only ' + pl.seatCap + ' seats aboard the ' + c.name + '.'; if (pl.load > pl.cargoCap) return 'Too much cargo: ' + pl.load + ' of ' + pl.cargoCap + (o.sleepers ? ' (each frozen sleeper takes ' + JR().podCargo + ')' : '') + '.';
  for (const k in o.cargo || {}) if ((S.res[k] || 0) < (o.cargo[k] || 0)) return 'Not enough ' + k + ' aboard.';
  if ((o.sleepers || 0) > pickSleepers(o.sleepers || 0).length) return 'Not that many sleepers fit to go.';
  for (const hid in o.animals || {}) { const h = (S.herds || []).find(q => String(q.id) === String(hid)), n = +o.animals[hid] || 0; if (n > 0 && (!h || h.count < n)) return 'Not that many ' + (h ? herdDef(h).label.toLowerCase() : 'animals') + ' aboard.'; }
  { const ah = Object.entries(o.animals || {}).filter(([, n]) => +n > 0); if (ah.length && col && !col.indep) { const need = ah.reduce((a, [hid, n]) => { const h = S.herds.find(q => String(q.id) === String(hid)); return a + n * herdDef(h).size; }, 0); if (colPens(col) - colPenUsed(col) < need) return col.name + ' doesn’t have the pen space: build a ranch there first.'; } }
  for (const id of o.escorts || []) { const e = S.fleet.find(q => q.id === id); if (!e || !e.built || craftOut(e) || !craftStats(e).jump) return 'Escorts must be built, aboard, and able to jump.'; if (id === o.craft) return 'A craft can’t escort itself.'; }
  if (S.res.fuel < pl.fuel) return 'Not enough fuel: the round trip needs ' + pl.fuel + ' (you have ' + Math.floor(S.res.fuel) + ').';
  if (o.hire != null) { if (!LSE()) return 'Hired teams are switched off in Settings.'; const w = teamReady(o.hire, null, 'guard', null); if (w) return w; }
  return '';
}
function launchRun(o, routeId) {
  const why = canRun(o); if (why) return why; const c = S.fleet.find(q => q.id === o.craft), col = colonyById(o.colony), pl = runPlan(o);
  S.res.fuel -= pl.fuel; const cargo = {}; for (const k in o.cargo || {}) { const n = Math.floor(o.cargo[k] || 0); if (n > 0) { S.res[k] -= n; cargo[k] = n; } }
  const pods = pickSleepers(o.sleepers || 0).slice(); for (const id of pods) P(id).state = 'transit';
  const animals = []; for (const hid in o.animals || {}) { const h = S.herds.find(q => String(q.id) === String(hid)), n = Math.floor(+o.animals[hid] || 0); if (h && n > 0) { h.count -= n; animals.push({ herd: JSON.parse(JSON.stringify(h)), n }); } }
  for (const id of (o.crew || []).concat(o.people || [])) { const p = P(id); p.state = 'mission'; p.prevDuty = p.duty; p.duty = null; p.onRun = true; }
  S.runs = S.runs || []; S.runId = (S.runId || 0) + 1;
  const r = { fromSys: galeSys(), legAt: S.t, id: S.runId, pick: o.back === 'pick' ? Object.assign({}, o.pick || {}) : undefined, escorts: (o.escorts || []).slice(), craft: c.id, colony: col.id, crew: (o.crew || []).slice(), people: (o.people || []).slice(), pods, animals, cargo, back: o.back || 'surplus', leg: 'out', start: S.t, arrive: pl.arrive, ret: null, route: routeId || null, got: {}, delivered: null };
  if (o.hire != null && LSE()) { teamOut(o.hire, 'run:' + r.id); r.hire = o.hire; }
  S.runs.push(r); c.status = 'run'; for (const id of r.escorts) { const e = S.fleet.find(q => q.id === id); if (e) e.status = 'escort'; }
  log('The ' + c.name + ' jumped for ' + col.name + ' with ' + runWhat(r) + '. Arrives in about ' + pl.out.days + ' days.', 'info'); clog(col, 'The ' + c.name + ' is on its way from the Gale.');
  if (col.request && col.request.res && cargo[col.request.res]) col.request.coming = r.id;
  return '';
}
function runWhat(r) { const bits = Object.entries(r.cargo).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + k); if (r.people.length) bits.push(r.people.length + ' colonist' + (r.people.length > 1 ? 's' : '')); if (r.pods.length) bits.push(r.pods.length + ' frozen sleeper' + (r.pods.length > 1 ? 's' : '')); for (const a of r.animals || []) bits.push(a.n + ' ' + herdDef(a.herd).label.toLowerCase()); return bits.length ? bits.join(', ') : 'an empty hold'; }
function runRisk(r, c) { return flightAttack({ guard: r.hire != null ? r.hire : undefined, craft: c, escorts: (r.escorts || []).filter(id => !(r.escJoin && r.escJoin[id] > S.t)).map(id => S.fleet.find(q => q.id === id)).filter(Boolean), hold: r.leg === 'out' ? r.cargo : r.got, people: (r.people || []).length + (r.crew || []).length, pods: (r.pods || []).length, crew: r.crew, at: r.leg === 'out' ? (colonyById(r.colony) || {}).sys : galeSys(), from: r.leg === 'out' ? galeSys() : (colonyById(r.colony) || {}).sys, hostile: (() => { const col0 = colonyById(r.colony); return !!(col0 && col0.indep && col0.indep.stance === 'hostile'); })(), what: 'supply run' }); }
/* ---------- v0.91: threat. How tempting a flight looks (what it carries), how far out it is, and how well it can look after
   itself (its own guns and armour, plus any escorts). Shown before launch; played out on arrival; any attack leaves a trail. ---------- */
const FR = () => D.frt;
function flightsOnMap() {   // v0.93: where our craft are between the stars right now
  const out = [], k = (a, e) => Math.max(0, Math.min(1, (S.t - a) / Math.max(1, e - a))), cn = id => (S.fleet.find(q => q.id === id) || {}).name || 'a craft';
  for (const r of S.runs || []) { const col = colonyById(r.colony); if (!col || r.legAt == null) continue; if (r.leg === 'out' && r.fromSys) out.push({ name: cn(r.craft), what: 'supply run', a: r.fromSys, b: col.sys, k: k(r.legAt, r.arrive) }); else if (r.leg === 'home') out.push({ name: cn(r.craft), what: 'supply run, heading back', a: col.sys, b: galeSys(), k: k(r.legAt, r.ret) }); }
  for (const so of S.sorties || []) for (const id of so.craft) { const g = galeSys(); if (so.sys === g) continue; out.push({ name: cn(id), what: so.state === 'out' ? 'rescue mission' : 'rescue mission, heading back', a: so.state === 'out' ? g : so.sys, b: so.state === 'out' ? so.sys : g, k: so.state === 'out' ? k(so.out, so.arr) : k(so.home - Math.round((so.backHours || 0) * 60), so.home) }); }
  for (const f of S.freight || []) if (f.a && f.b && f.legAt != null) out.push({ name: cn(f.craft), what: f.leg === 'out' ? 'freight' : 'freight, heading back', a: f.a, b: f.b, k: k(f.legAt, f.leg === 'out' ? f.arrive : f.ret) });
  for (const c of S.fleet || []) if (c.fly && ((c.status === 'based' && S.t < c.baseAt) || c.status === 'returning')) out.push({ name: c.name, what: c.status === 'returning' ? 'coming home' : 'on its way to be based', a: c.fly.a, b: c.fly.b, k: k(c.fly.at, c.fly.end) });
  return out.filter(x => x.a !== x.b && sysOf(x.a) && sysOf(x.b));
}
function craftOut(c) { return ['away', 'run', 'based', 'returning', 'freight', 'escort', 'sortie', 'salvage', 'meet'].includes(c.status); }
function craftWhere(c) { const col = c.base && colonyById(c.base); return c.status === 'meet' ? 'out to meet one of our flights' : c.status === 'salvage' ? 'out at a deep-space find' : c.status === 'sortie' ? 'out on a rescue' : c.status === 'based' ? 'based at ' + (col ? col.name : 'a colony') : c.status === 'freight' ? 'flying freight' : c.status === 'returning' ? 'on its way back to us' : c.status === 'escort' ? 'escorting a run' : 'away'; }
function lureOf(hold, people, pods) { const F = FR(); if (!F) return 0; let v = 0; for (const k in hold || {}) v += (hold[k] || 0) * (F.value[k] != null ? F.value[k] : 1); return v + (people || 0) * F.people.crew + (pods || 0) * F.people.pod; }
function regionOf(sysId) { const sy = sysOf(sysId), home = sysOf(D.cluster.home.id); if (!sy || !home || sy.id === home.id) return 'home'; return lyBetween(home, sy) < (D.ev.rules.nearLy || 40) ? 'near' : 'deep'; }
function protectionOf(c, escorts) { let p = 0; for (const q of [c].concat(escorts || [])) { if (!q) continue; const st = craftStats(q); p += st.defense * 2 + st.armor; } return p; }
function threatInfo(o) {   // o: { craft, escorts, hold, people, pods, from, at, hostile }
  const F = FR(); if (!F || !raidsOn()) return { chance: 0, level: 'None', why: ['raids on flights are switched off'] }; const T = F.threat;
  const lure = lureOf(o.hold, o.people, o.pods), lm = Math.min(T.lureMax, 0.3 + lure / T.lureScale), reg = Math.max(T.region[regionOf(o.at)] || 1, T.region[regionOf(o.from)] || 1);
  const relay = o.from && o.at && relayHop(sysOf(o.from), sysOf(o.at)) ? T.relayMul : 1, gp = o.guard != null && LSE() ? teamGuardPower(o.guard) : 0, prot = protectionOf(o.craft, o.escorts) + gp;
  const ch = Math.min(0.6, T.base * lm * reg * relay * (o.hostile ? T.hostileMul : 1) / (1 + prot / T.protectK));
  const level = T.levels.find(([cut]) => ch <= cut)[1], why = [];
  why.push(lure < 100 ? 'a light load' : lure < 400 ? 'a tempting load' : 'a fat, juicy load'); why.push(regionOf(o.at) === 'deep' ? 'deep space' : regionOf(o.at) === 'near' ? 'past home space' : 'near home');
  if (relay < 1) why.push('a quick relay hop'); why.push(prot ? 'armed or armoured (' + prot + ')' : 'no guns or armour'); if (o.escorts && o.escorts.length) why.push(o.escorts.length + ' escort' + (o.escorts.length > 1 ? 's' : '')); if (gp) why.push('a hired team guarding it (' + ((leaseCo((leaseById(o.guard) || {}).co) || {}).name || 'a team') + ')'); if (o.hostile) why.push('a hostile colony');
  return { chance: Math.round(ch * 1000) / 1000, level, lure: Math.round(lure), protection: prot, why };
}
function raidsOn() { return !(S.cfg && S.cfg.switches && S.cfg.switches.flightRaids === false); }
function flightAttack(o) {   // returns false (no trouble), true (hit but got through), or 'lost'
  const F = FR(), J = JR(); if (!F || !raidsOn()) return false; const T = F.threat, th = threatInfo(o); if (rand() >= th.chance) return false;
  const c = o.craft, st = craftStats(c), lure = th.lure, raider = T.raiderStr[0] + lure * T.raiderStr[1], prot = th.protection, sy = sysOf(o.at), where = sy ? sy.name : 'deep space';
  const lost = {}; const take = share => { for (const k in o.hold || {}) { const n = Math.floor((o.hold[k] || 0) * share); if (n > 0) { o.hold[k] -= n; lost[k] = (lost[k] || 0) + n; } } };
  const fight = prot * (0.6 + rand() * 0.8) - raider * (0.6 + rand() * 0.8); let res;
  if (fight > 0) { res = o.noLoss ? 'drove' : true; log('⚔ Raiders jumped the ' + c.name + ' near ' + where + (o.escorts && o.escorts.length ? ', but it and its escort' + (o.escorts.length > 1 ? 's' : '') + ' drove them off.' : ', but its guns drove them off.'), 'good');
    if (rand() < T.prizeOnWin && CB()) { makePrize(); log('One of the raiders was left drifting: a ship to board (Space → Missions → Prizes).', 'good'); } }
  else if (st.speed >= T.escapeSpeed && rand() < T.escapeOdds) { take(T.lossShare[0] / 2); res = true; log('⚔ Raiders went for the ' + c.name + ' near ' + where + '. It outran them' + (Object.keys(lost).length ? ', dumping ' + Object.entries(lost).map(([k, n]) => n + ' ' + k).join(', ') : '') + '.', 'alert'); }
  else { take(T.lossShare[0] + rand() * (T.lossShare[1] - T.lossShare[0])); for (const id of o.crew || []) { const p = P(id); if (p) p.health = Math.max(5, p.health - ri(T.hurt[0], T.hurt[1])); }
    if (!o.noLoss && rand() < T.lostCraft * (1 - Math.min(0.9, st.armor / 20))) { log('⚔ Raiders caught the ' + c.name + ' near ' + where + '.', 'bad'); res = 'lost'; }
    else if (o.noLoss) { c.cond = Math.max(0, c.cond - 20); res = true; log('⚔ Raiders caught the ' + c.name + ' near ' + where + '.' + (Object.keys(lost).length ? ' They took ' + Object.entries(lost).map(([k, n]) => n + ' ' + k).join(', ') + '.' : '') + ' The craft is damaged and the crew hurt, but everyone got away.', 'bad'); }
    else { res = true; log('⚔ Raiders caught the ' + c.name + ' near ' + where + '.' + (Object.keys(lost).length ? ' They took ' + Object.entries(lost).map(([k, n]) => n + ' ' + k).join(', ') + '.' : '') + ' The crew are hurt, but it got away.', 'bad'); } }
  if (o.guard != null && LSE()) guardFight(o.guard, fight > 0);
  if (sy) attackTrail(sy.id, 'Whoever attacked the ' + c.name, lost);
  return res;
}
function attackTrail(sysId, label, goods) {   // any attack can be investigated: a trail to follow, where it happened
  const C = CT(); if (!C) return; const c = addContract({ type: 'track_raiders', sys: sysId, goods: goods || {}, label, until: S.t + C.trailDays * DAY });
  if (c) log('🎯 ' + label + ' left a trail at ' + ((sysOf(sysId) || {}).name || 'that system') + '. Within ' + C.trailDays + ' days: Space → Missions → Track the raiders.', 'alert');
}
/* ---------- v0.91: freight. Craft based at a colony, or built there, carry its goods wherever we say: to us, another of our
   colonies, or a station. Send now or on a schedule; the colony keeps a month's supply. Collect runs fetch goods for us. ---------- */
function colKeep(col, k) { const F = FR(), R = D.col.rules, pop = colPop(col), days = (F && F.keepDays) || 30; return k === 'food' ? pop * R.foodPerPerson * days : k === 'water' ? pop * R.waterPerPerson * days : ((GV().reserve || {})[k] || 0); }
function colSpare(col, k) { return Math.max(0, Math.floor((col.res[k] || 0) - colKeep(col, k))); }
function basedAt(colId) { return (S.fleet || []).filter(c => c.base === colId && c.built && c.status === 'based' && S.t >= (c.baseAt || 0)); }
function canBaseCraft(cid, colId) { const c = S.fleet.find(q => q.id === cid), col = colonyById(colId); if (!c || !c.built) return 'Pick a built craft.'; if (craftOut(c)) return 'The ' + c.name + ' is ' + craftWhere(c) + '.';
  if (!craftStats(c).jump) return 'Only craft with a jump drive can be based at a colony.'; if (!col) return 'Pick a colony.'; if (col.indep) return col.name + ' is independent now.'; return ''; }
function baseCraft(cid, colId) { const why = canBaseCraft(cid, colId); if (why) return why; const c = S.fleet.find(q => q.id === cid), col = colonyById(colId), lg = runLeg(c, galeSys(), col.sys);
  c.base = col.id; c.status = 'based'; c.berth = null; c.baseAt = S.t + Math.round((lg ? lg.days : 1) * DAY); c.fly = { a: galeSys(), b: col.sys, at: S.t, end: c.baseAt }; log('The ' + c.name + ' is off to be based at ' + col.name + '. There in about ' + (lg ? lg.days : 1) + ' days.', 'info'); clog(col, 'The ' + c.name + ' is coming to be based here.'); return ''; }
/* v0.153: sending a craft (or a captured ship) somewhere else: a colony (based there), or a station, a seed ship or a fleet mate
   (one of our crew ferries it over and comes home; it parks in a free berth there, or waits alongside until there is one) */
function craftPack(c) { return { v: 1, name: String(c.name || 'Craft').slice(0, 40), cls: c.cls, tpl: c.tpl, cells: c.cells.slice(), cond: Math.round(c.cond) }; }
function packShape(k) { if (!k || typeof k !== 'object' || !D.ccls[k.cls] || !Array.isArray(k.cells) || k.cells.length > 60 || !k.cells.every(m => !m || D.cmod[m])) return 'That isn’t a ship we understand.'; if (typeof k.name !== 'string' || !k.name) return 'It needs a name.'; return ''; }
function craftRoom(k) { const why = packShape(k); if (why) return why; return freeBerth(D.ccls[k.cls].size) ? '' : 'No free berth for the ' + k.name + ': a docking bay or a hangar with room.'; }
function takeCraftPack(k, from) { const why = craftRoom(k); if (why) return why; const fb = freeBerth(D.ccls[k.cls].size), c = { id: S.uid++, name: k.name, cls: k.cls, tpl: D.ctpl[k.tpl] ? k.tpl : Object.keys(D.ctpl).find(t => D.ctpl[t].class === k.cls), cells: k.cells.slice(), cond: clamp(+k.cond || 50, 5, 100), built: true, progress: 0, berth: fb.uid, status: 'docked' };
  c.progress = craftNeed(c); S.fleet.push(c); log('🚀 The ' + c.name + ' docked with us' + (from ? ', sent from ' + String(from).slice(0, 40) : '') + '.', 'good'); return ''; }
function ferryPilots() { return S.order.map(P).filter(p => p && p.state === 'active' && !p.isCaptain && !p.child); }
function ferryDays(k, destSys) { const c = { cls: k.cls, cells: k.cells }, lg = destSys ? runLeg(c, galeSys(), destSys) : null; return lg ? Math.max(0.5, lg.days) : 3; }
function prizeToCraft(z) { const C = CB(), c = newCraft(C.keepAs); c.built = true; c.status = 'docked'; c.cond = C.keepCond; c.name = 'The ' + z.name; c.progress = craftNeed(c); return c; }
function ferryWhy(src, dest, pid) {
  const z = src.prize ? prizeById(src.prize) : null, c = src.craft != null ? S.fleet.find(q => q.id === src.craft) : null;
  if (src.prize) { if (!z || !prizesHere().includes(z)) return 'That ship is gone.'; if (!z.boarded) return 'Board it first.'; if (S.missions.some(m => !m.done && m.prep && m.prep.target === z.id)) return 'Our boarding team is still over there.'; }
  else { if (!c || !c.built) return 'Pick a built craft.'; if (c.status !== 'docked' || craftOut(c)) return 'The ' + c.name + ' isn’t docked with us.'; }
  if (!dest || !dest.kind) return 'Pick where it goes.'; if (dest.kind === 'colony') return '';
  if (!['station', 'seed', 'mate', 'home'].includes(dest.kind) || !dest.id) return 'Pick where it goes.'; if (!ferryPilots().some(p => p.id === pid)) return 'Pick someone to fly it over.'; return ''; }
function ferrySend(src, dest, pid) {
  const why = ferryWhy(src, dest, pid); if (why) return why; let c;
  if (src.prize) { const z = prizeById(src.prize), C = CB(); c = prizeToCraft(z); if (!z.cargoTaken) for (const k in z.cargo) S.res[k] = (S.res[k] || 0) + z.cargo[k]; S.prizes = S.prizes.filter(x => x !== z); pAtt(z.pid, C.attitude.keep); }
  else c = S.fleet.find(q => q.id === src.craft);
  if (dest.kind === 'colony') { if (src.prize) { c.berth = null; S.fleet.push(c); const e = baseCraft(c.id, dest.id); if (e) { S.fleet = S.fleet.filter(q => q !== c); return e; } return ''; } return baseCraft(c.id, dest.id); }
  const k = craftPack(c), days = ferryDays(k, dest.sys), p = P(pid); if (!src.prize) S.fleet = S.fleet.filter(q => q !== c);
  p.prevDuty = p.duty; p.duty = null; p.state = 'leave'; p.leaveUntil = S.t + Math.round(days * 2 * DAY); p.ferry = k.name; p.leaveAt = null;
  S.ferries = S.ferries || []; S.ferries.push({ id: 'fy' + S.uid++, pack: k, dest: { kind: dest.kind, id: String(dest.id), name: String(dest.name || 'them').slice(0, 40), sys: dest.sys || null }, at: S.t + Math.round(days * DAY), pilot: pid });
  log('🚀 ' + fullName(p) + ' is flying the ' + k.name + ' over to ' + (dest.kind === 'mate' ? 'the ' : '') + dest.name + ': about ' + Math.max(1, Math.round(days)) + ' days there, the same back.', 'info'); return ''; }
function ferryHomeless(k) { const C = CB() || { stripMetals: [20, 40], stripParts: [10, 20] }; S.res.metals += C.stripMetals[0]; S.res.parts += C.stripParts[0]; log('🚀 The ' + k.name + ' came back to us with no berth free, so it was broken up for metals and parts.', 'warn'); }
function ferriesDue() { return (S.ferries || []).filter(f => S.t >= f.at && !f.done); }
function ferryDone(id, text, kind) { const f = (S.ferries || []).find(x => x.id === id); if (!f) return; f.done = true; S.ferries = S.ferries.filter(x => x !== f); log('🚀 ' + text, kind || 'good'); }
function ferryWait(id, why) { const f = (S.ferries || []).find(x => x.id === id); if (!f || f.told) return; f.told = 1; log('🚀 The ' + f.pack.name + ' is waiting alongside ' + f.dest.name + ': ' + why, 'warn'); }
function ferryHome(id) {   // couldn't be delivered (the station is gone, say): the pilot brings it back to us, or breaks it up if we've no berth
  const f = (S.ferries || []).find(x => x.id === id); if (!f) return; S.ferries = S.ferries.filter(x => x !== f);
  if (!craftRoom(f.pack)) takeCraftPack(f.pack, f.dest.name + ', undelivered'); else { const C = CB() || { stripMetals: [20, 40], stripParts: [10, 20] }; S.res.metals += C.stripMetals[0]; S.res.parts += C.stripParts[0]; log('🚀 The ' + f.pack.name + ' couldn’t be delivered and we had no berth for it, so it was broken up for metals and parts.', 'warn'); } }
function recallCraft(cid) { const c = S.fleet.find(q => q.id === cid); if (!c || !c.base || c.status !== 'based') return 'It isn’t based anywhere idle.'; const col = colonyById(c.base), lg = col ? runLeg(c, col.sys, galeSys()) : null;
  c.status = 'returning'; c.retAt = S.t + Math.round((lg ? lg.days : 1) * DAY); c.fly = col ? { a: col.sys, b: galeSys(), at: S.t, end: c.retAt } : null; log('The ' + c.name + ' is coming back from ' + (col ? col.name : 'its colony') + '.', 'info'); return ''; }
function canColonyCraft(colId) { const col = colonyById(colId), F = FR(); if (!col || !F) return 'No colony.'; if (!col.buildings.some(b => b.built && b.type === F.colonyCraft.building)) return col.name + ' needs a spaceport first.';
  if ((S.fleet || []).some(c => c.base === col.id && !c.built)) return 'The spaceport is already building one.'; const cost = craftCost(newCraft(F.colonyCraft.template));
  for (const k in cost) if ((col.res[k] || 0) < cost[k]) return col.name + ' needs ' + Object.entries(cost).map(([a, b]) => b + ' ' + a).join(', ') + ' (it has ' + Math.floor(col.res[k] || 0) + ' ' + k + ').'; return ''; }
function colonyCraft(colId) { const why = canColonyCraft(colId); if (why) return why; const col = colonyById(colId), F = FR(), c = newCraft(F.colonyCraft.template), cost = craftCost(c);
  for (const k in cost) col.res[k] -= cost[k]; c.base = col.id; c.status = 'based'; c.berth = null; c.cprog = 0; S.fleet.push(c); clog(col, 'The spaceport started building the ' + c.name + '.'); log(col.name + '’s spaceport started building the ' + c.name + '.', 'info'); return ''; }
function colonyCraftDay() { const F = FR(); if (!F) return; for (const c of S.fleet || []) { if (c.built || !c.base) continue; const col = colonyById(c.base); if (!col) continue;
    const makers = colonistsOf(col).filter(p => p.cjob === 'maker').length; c.cprog = (c.cprog || 0) + 1 / F.colonyCraft.days * (1 + makers * F.colonyCraft.makerSpeed * 10);
    if (c.cprog >= 1) { c.built = true; c.status = 'based'; c.baseAt = S.t; log(col.name + '’s spaceport finished the ' + c.name + '. It’s based there, ready for freight.', 'good'); clog(col, 'The ' + c.name + ' is finished.'); } } }
function destSys(to) { if (!to) return null; if (to.kind === 'gale') return galeSys(); if (to.kind === 'friend') { const id = to.col && lidOf(String(to.col.s || '')); return id && sysOf(id) ? id : null; } if (to.kind === 'colony') { const c = colonyById(to.id); return c ? c.sys : null; }
  if (to.kind === 'station') { const st = ((S.fh || {}).stations || []).find(x => x.id === to.id), loc = (S.localSt || {})[to.id]; const g = st ? String(st.sys || '') : loc ? String(loc.sys || '') : ''; return g && g[0] !== '>' ? lidOf(g) : null; } return null; }
function destName(to) { if (!to) return '?'; if (to.kind === 'gale') return 'the ' + bareShip(S.shipName); if (to.kind === 'friend') return (to.col && to.col.n || 'a friend’s colony') + ' (the ' + (to.ship || 'friend') + '’s colony)'; if (to.kind === 'colony') return (colonyById(to.id) || {}).name || 'a colony';
  if (to.kind === 'station') { const st = ((S.fh || {}).stations || []).find(x => x.id === to.id) || (S.localSt || {})[to.id]; return (st ? st.name : 'a station') + (to.bank ? ' (our bank there)' : ''); } return '?'; }
function freightPlan(o) {   // o: { from (colony), craft, to: {kind,id}, cargo, escorts }
  const col = colonyById(o.from), c = S.fleet.find(q => q.id === o.craft), ds = destSys(o.to); if (!col || !c || !ds) return null; const out = runLeg(c, col.sys, ds), back = runLeg(c, ds, col.sys); if (!out || !back) return null;
  const load = Object.values(o.cargo || {}).reduce((a, n) => a + (+n || 0), 0), th = threatInfo({ craft: c, escorts: (o.escorts || []).map(id => S.fleet.find(q => q.id === id)), hold: o.cargo, from: col.sys, at: ds });
  return { out, back, fuel: out.fuel + back.fuel, load, cap: craftStats(c).cargo, threat: th, arrive: S.t + Math.round(out.days * DAY) };
}
function canFreight(o) { const col = colonyById(o.from); if (!col) return 'Pick a colony.'; if (o.hire != null) { if (!LSE()) return 'Hired teams are switched off in Settings.'; const w = teamReady(o.hire, null, 'guard', col.id); if (w) return w; } const c = S.fleet.find(q => q.id === o.craft); if (!c || c.base !== col.id || c.status !== 'based' || S.t < (c.baseAt || 0) || !c.built) return 'Pick a craft based at ' + col.name + '.';
  if (o.to && o.to.kind === 'colony' && o.to.id === col.id) return 'That’s where it already is.'; if (o.to && o.to.kind === 'friend' && !(S.fh && S.fh.joined)) return 'Join a fleet first.'; if (o.to && o.to.kind === 'friend' && Object.keys(o.cargo || {}).filter(k => o.cargo[k] > 0).length > 1) return 'One kind of supply per trade.'; const pl = freightPlan(o); if (!pl) return 'Pick where it goes.'; if (pl.load <= 0) return 'Pick something to send.'; if (pl.load > pl.cap) return 'Too much: ' + pl.load + ' of ' + pl.cap + ' cargo.';
  for (const k in o.cargo || {}) if ((col.res[k] || 0) < (o.cargo[k] || 0)) return col.name + ' only has ' + Math.floor(col.res[k] || 0) + ' ' + k + '.';
  if ((col.res.fuel || 0) + (S.res.fuel || 0) < pl.fuel) return 'Not enough fuel for the trip (' + pl.fuel + ').'; return ''; }
function sendFreight(o, routeId) { const why = canFreight(o); if (why) return why; const col = colonyById(o.from), c = S.fleet.find(q => q.id === o.craft), pl = freightPlan(o);
  let f = pl.fuel; const fc = Math.min(f, Math.floor(col.res.fuel || 0)); col.res.fuel = (col.res.fuel || 0) - fc; f -= fc; S.res.fuel -= f;   // the colony pays fuel first
  const cargo = {}; for (const k in o.cargo) { const n = Math.floor(o.cargo[k] || 0); if (n > 0) { col.res[k] -= n; cargo[k] = n; } }
  S.freight = S.freight || []; S.runId = (S.runId || 0) + 1; S.freight.push({ id: 'fr' + S.runId, craft: c.id, from: col.id, to: o.to, cargo, leg: 'out', arrive: pl.arrive, route: routeId || null, legAt: S.t, a: col.sys, b: destSys(o.to), hire: o.hire != null && LSE() ? o.hire : undefined }); if (o.hire != null && LSE()) teamOut(o.hire, 'fr:fr' + S.runId);
  c.status = 'freight'; const what = Object.entries(cargo).map(([k, n]) => n + ' ' + k).join(', ');
  log('📦 The ' + c.name + ' left ' + col.name + ' with ' + what + ' for ' + destName(o.to) + '. About ' + pl.out.days + ' days.', 'info'); clog(col, 'Sent ' + what + ' to ' + destName(o.to) + ' on the ' + c.name + '.'); return ''; }
function freightDay() {
  for (const fr of (S.freight || []).slice()) { const c = S.fleet.find(q => q.id === fr.craft), col = colonyById(fr.from); if (!c || !col) { S.freight.splice(S.freight.indexOf(fr), 1); continue; }
    if (fr.leg === 'out' && S.t >= fr.arrive) {
      if (c.status === 'sortie') continue;   // turned aside: it carries on once the fight is over
      if (fr.to.kind === 'gale' && S.map.trip) { fr.arrive = S.map.trip.end + Math.round(DAY / 4); continue; }   // meets us when we arrive
      const ds = destSys(fr.to), r0 = flightAttack({ guard: fr.hire, craft: c, escorts: (fr.escorts || []).filter(id => !(fr.escJoin && fr.escJoin[id] > S.t)).map(id => S.fleet.find(q => q.id === id)).filter(Boolean), hold: fr.cargo, from: col.sys, at: ds, crew: [] });
      if (r0 === 'lost') for (const id of fr.escorts || []) { const e = S.fleet.find(q => q.id === id); if (e && e.status === 'escort') e.status = 'docked'; }
      if (r0 === 'lost') { log('📦 We lost the ' + c.name + ' and its freight.', 'bad'); if (fr.hire != null) guardDone(fr.hire, true); S.fleet.splice(S.fleet.indexOf(c), 1); S.freight.splice(S.freight.indexOf(fr), 1); for (const rt of S.froutes || []) if (rt.craft === c.id) { rt.dead = 1; news('The freight schedule of the lost ' + c.name + ' has ended.', { tab: 'missions', sub: 'colonies', colony: col.id }); } continue; }
      const what = Object.entries(fr.cargo).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + k).join(', ') || 'nothing (it was all taken)';
      if (fr.to.kind === 'gale') { for (const k in fr.cargo) S.res[k] = (S.res[k] || 0) + fr.cargo[k]; log('📦 The ' + c.name + ' delivered ' + what + ' from ' + col.name + '.', 'good'); }
      else if (fr.to.kind === 'colony') { const dc = colonyById(fr.to.id); if (dc) { for (const k in fr.cargo) dc.res[k] = (dc.res[k] || 0) + fr.cargo[k]; clog(dc, 'Freight arrived from ' + col.name + ': ' + what + '.'); } log('📦 The ' + c.name + ' delivered ' + what + ' from ' + col.name + ' to ' + destName(fr.to) + '.', 'good'); }
      else if (fr.to.kind === 'friend') { S.friendDrops = S.friendDrops || []; for (const k in fr.cargo) if (fr.cargo[k] > 0) S.friendDrops.push({ to: fr.to.to, col: { n: fr.to.col.n, p: fr.to.col.p }, give: { kind: 'res', res: k, n: fr.cargo[k], src: col.id }, want: fr.to.want || null, craft: c.name, from: col.name });
        log('📦 The ' + c.name + ' reached ' + destName(fr.to) + ' with ' + what + '. Their captain gets it as soon as they accept' + (fr.to.want ? ' the trade' : '') + '.', 'good'); }
      else if (fr.to.kind === 'station') { S.stationDrops = S.stationDrops || []; S.stationDrops.push({ station: fr.to.id, bank: !!fr.to.bank, cargo: Object.assign({}, fr.cargo), from: col.name }); log('📦 The ' + c.name + ' reached ' + destName(fr.to) + ' with ' + what + ' for its stores.', 'good'); }
      fr.leg = 'back'; fr.legAt = S.t; fr.a = ds; fr.b = col.sys; const lg = runLeg(c, ds, col.sys); fr.ret = S.t + Math.round((lg ? lg.days : 1) * DAY); fr.cargo = {}; continue; }
    if (fr.leg === 'back' && S.t >= fr.ret) { for (const id of fr.escorts || []) { const e = S.fleet.find(q => q.id === id); if (e && e.status === 'escort') e.status = 'docked'; } c.status = 'based'; c.baseAt = S.t; if (fr.hire != null) guardDone(fr.hire); S.freight.splice(S.freight.indexOf(fr), 1); clog(col, 'The ' + c.name + ' is back.'); }
  }
  for (const c of S.fleet || []) if (c.status === 'returning' && S.t >= (c.retAt || 0)) { if (S.map.trip) { c.retAt = S.map.trip.end + Math.round(DAY / 4); continue; } c.status = 'docked'; c.base = null; const b = freeBerth(D.ccls[c.cls].size); c.berth = b ? b.uid : null; log('The ' + c.name + ' is back aboard' + (b ? '.' : ', tethered outside until a berth is free.'), 'good'); }
  freightRoutesDay();
}
function freightRoutesDay() {
  const day = Math.floor(S.t / DAY);
  for (const rt of S.froutes || []) { if (day < rt.next) continue; const c = S.fleet.find(q => q.id === rt.craft), col = colonyById(rt.from); if (!c || !col) { rt.dead = 1; continue; }
    const miss = routeMissing(rt, true); if (miss.length && !(rt.go && !miss.some(x => x.k === 'craft'))) { routeHold(rt, miss, 'The freight schedule from ' + col.name); continue; }
    const cargo = {}; let room = craftStats(c).cargo; for (const k in rt.cargo) { const n = Math.min(rt.cargo[k], colSpare(col, k), room); if (n > 0) { cargo[k] = n; room -= n; } }
    if (rt.due == null) rt.due = rt.next;
    if (!Object.keys(cargo).length) { rt.next = day + 1; continue; } const e = sendFreight({ from: rt.from, craft: c.id, to: rt.to, cargo, hire: rt.hire != null && !miss.some(x => x.k === 'team') ? rt.hire : undefined }, rt.id); if (e) { rt.why = e; rt.next = day + 1; continue; } rt.why = null; rt.runs = (rt.runs || 0) + 1; routeSent(rt, miss); }
  if (S.froutes) S.froutes = S.froutes.filter(r => !r.dead);
}
function addFreightRoute(o) { const c = S.fleet.find(q => q.id === o.craft), col = colonyById(o.from); if (!c || !col || c.base !== col.id) return 'Pick a craft based at that colony.'; if (!destSys(o.to)) return 'Pick where it goes.';
  const every = Math.max(3, Math.min(120, Math.floor(o.every || 15))); S.froutes = S.froutes || []; if (S.froutes.some(r => r.craft === c.id)) return 'The ' + c.name + ' already runs a freight schedule.';
  S.runId = (S.runId || 0) + 1; S.froutes.push({ id: 'fq' + S.runId, craft: c.id, from: col.id, to: o.to, every, cargo: Object.assign({}, o.cargo || {}), next: Math.floor(S.t / DAY), hire: o.hire != null ? o.hire : undefined });
  log('📦 Standing freight: the ' + c.name + ' takes ' + col.name + '’s spare ' + Object.keys(o.cargo || {}).join(', ') + ' to ' + destName(o.to) + ' every ' + every + ' days (keeping a month’s supply).', 'info'); return ''; }
function dropFreightRoute(id) { const n = (S.froutes || []).length; S.froutes = (S.froutes || []).filter(r => r.id !== id); return S.froutes.length < n ? '' : 'No such schedule.'; }
function runsDay() {
  if (!S.runs || !S.runs.length) { routesDay(); return; } const J = JR();
  for (const r of S.runs.slice()) {
    const c = S.fleet.find(q => q.id === r.craft), col = colonyById(r.colony);
    if (!c) { S.runs.splice(S.runs.indexOf(r), 1); continue; }
    if (r.leg === 'out' && S.t >= r.arrive) {
      if (runRisk(r, c) === 'lost') { runLost(r, c); continue; }
      if (!col) { r.leg = 'home'; r.ret = S.t + DAY; log('The ' + c.name + ' found no colony to deliver to and turned back.', 'bad'); continue; }
      if (col.indep && col.indep.stance === 'hostile') { log(col.name + ' turned the ' + c.name + ' away. Nothing was delivered.', 'bad'); r.got = Object.assign({}, r.cargo); r.leg = 'home'; r.atSys = col.sys; const lg0 = runLeg(c, col.sys, galeSys()); r.ret = S.t + Math.round((lg0 ? lg0.days : 1) * DAY); r.cargo = {}; for (const id of r.people) { const pp = P(id); if (pp) { pp.state = 'mission'; } } r.crew = r.crew.concat(r.people); r.people = []; for (const id of r.pods) { const pp = P(id); if (pp) pp.state = 'asleep'; } r.pods = []; r.animalsBack = r.animals; r.animals = []; continue; }
      for (const k in r.cargo) col.res[k] = (col.res[k] || 0) + r.cargo[k];
      if (col.indep) col.indep.regard = clamp(col.indep.regard + C3().independence.giftRegard * (1 + Object.values(r.cargo).reduce((a, n) => a + n, 0) / 100), 0, 100); else treat(col, 'supply');
      for (const id of r.people) { const p = P(id); if (!p) continue; delete p.onRun; hardship(p, 'colony'); p.state = 'colony'; p.colony = col.id; p.duty = null; p.cjob = 'idle'; clog(col, fullName(p) + ' arrived on the ' + c.name + '.'); }
      for (const id of r.pods) { const p = P(id); if (!p) continue; p.state = 'colony'; p.colony = col.id; p.reviveLeft = 0; p.duty = null; p.cjob = 'idle'; p.health = Math.min(p.health, 80); p.groggyUntil = S.t + D.col.rules.groggyDays * DAY; p.joined = Math.floor(S.t / DAY); clog(col, fullName(p) + ' was woken from cryo, groggy.'); }
      if ((r.animals || []).length) { col.herds = col.herds || []; for (const a of r.animals) intoHerds(col.herds, a.herd, a.n); clog(col, 'Animals arrived on the ' + c.name + '.'); }
      autoJobs(col);
      const room = craftStats(c).cargo; let used = 0;
      if (r.back === 'pick') { for (const k in r.pick || {}) { const n = Math.max(0, Math.min(+r.pick[k] || 0, colSpare(col, k), room - used)); if (n > 0) { col.res[k] -= n; r.got[k] = n; used += n; } } }
      if (r.back === 'surplus') { const G = GV(); for (const k of ['metals', 'food', 'organics', 'parts', 'water', 'research']) { const spare = Math.floor((col.res[k] || 0) - ((G.reserve || {})[k] || 0) * 1.5 - (k === 'food' ? colPop(col) * 10 : k === 'water' ? colPop(col) * 6 : 0)); let n = Math.max(0, Math.min(spare, room - used));
        if (n > 0 && col.indep && ECO()) { const E2 = econ(), price = E2.price; n = Math.min(n, Math.floor(E2.treasury / price)); if (n > 0) { E2.treasury -= Math.ceil(n * price); col.paid = (col.paid || 0) + Math.ceil(n * price); } }   // an independent colony sells its surplus
        if (n > 0) { col.res[k] -= n; r.got[k] = n; used += n; } } }
      const req = col.request; if (req && req.coming === r.id) { if (Math.floor(S.t / DAY) > req.until) { treat(col, 'late'); col.loyalty = clamp(col.loyalty + GV().loyalty.granted * J.lateLoyalty, 0, 100); clog(col, 'The help we asked for came, late.'); col.request = null; } }
      col.loyalty = clamp(col.loyalty + 1, 0, 100); r.delivered = runWhat(r);
      log('The ' + c.name + ' reached ' + col.name + ' and delivered ' + r.delivered + '.' + (used ? ' It loaded ' + Object.entries(r.got).map(([k, n]) => n + ' ' + k).join(', ') + ' for the Gale.' : ''), 'good');
      r.leg = 'home'; r.atSys = col.sys; r.legAt = S.t; const lg = runLeg(c, col.sys, galeSys()); r.ret = S.t + Math.round((lg ? lg.days : 1) * DAY); r.people = []; r.pods = []; r.cargo = {}; r.animals = []; continue;
    }
    if (r.leg === 'home' && S.t >= r.ret) {
      if (S.map.trip) { r.ret = S.map.trip.end + Math.round(DAY / 4); continue; }   // the Gale is under way: the craft meets it when it arrives
      if (runRisk(r, c) === 'lost') { runLost(r, c); continue; }
      for (const k in r.got) S.res[k] = (S.res[k] || 0) + r.got[k];
      for (const a of r.animalsBack || []) intoHerds(S.herds, a.herd, a.n);
      for (const id of r.crew) { const p = P(id); if (p && p.state === 'mission') { p.state = 'active'; p.duty = p.prevDuty || null; delete p.prevDuty; delete p.onRun; } }
      c.status = 'docked'; if (!c.berth || !berths().some(b => b.room.uid === c.berth)) { const b = freeBerth(D.ccls[c.cls].size); c.berth = b ? b.uid : null; }
      for (const id of r.escorts || []) { const e = S.fleet.find(q => q.id === id); if (e && e.status === 'escort') e.status = 'docked'; }
      log('The ' + c.name + ' is back aboard' + (Object.keys(r.got).length ? ' with ' + Object.entries(r.got).map(([k, n]) => n + ' ' + k).join(', ') : '') + '.', 'good');
      if (r.hire != null) guardDone(r.hire); S.runs.splice(S.runs.indexOf(r), 1); bump('runsDone');
    }
  }
  routesDay();
}
function runLost(r, c) {
  log('We lost contact with the ' + c.name + '. The craft and everyone aboard are gone.', 'bad');
  for (const id of r.crew.concat(r.people)) { const p = P(id); if (p && p.state !== 'dead') kill(p, 'lost aboard the ' + c.name + ' between the stars'); }
  for (const id of r.pods) { const p = P(id); if (p && p.state !== 'dead') kill(p, 'lost in cryo aboard the ' + c.name); }
  S.fleet.splice(S.fleet.indexOf(c), 1); S.runs.splice(S.runs.indexOf(r), 1); bump('craftsLost');
  for (const id of r.escorts || []) { const e = S.fleet.find(q => q.id === id); if (e && e.status === 'escort') e.status = 'docked'; }
  if (r.hire != null) guardDone(r.hire, true);
  for (const rt of S.routes || []) if (rt.craft === c.id) { rt.dead = 1; news('The supply route of the lost ' + c.name + ' has ended.', { tab: 'missions', sub: 'missions' }); }
}
function runCrew(n) {   // routes pick their own pilot: the best free pilot who isn't protected
  return working().filter(p => p.state === 'active' && !p.isCaptain && !p.noAway && !p.injured && p.health >= 60 && !(FM() && ageOf(p) < 18)).sort((a, b) => effSkill(b, 'piloting') - effSkill(a, 'piloting')).slice(0, n).map(p => p.id);
}
function addRoute(o) {   // o: { craft, colony, every, cargo:{}, sleepers, back }
  const c = S.fleet.find(q => q.id === o.craft), col = colonyById(o.colony); if (!c || !craftStats(c).jump) return 'Pick a craft with a jump drive.'; if (!col) return 'Pick a colony.';
  const every = Math.max(5, Math.min(120, Math.floor(o.every || 20))); S.routes = S.routes || []; if (S.routes.some(rt => rt.craft === o.craft)) return 'The ' + c.name + ' already runs a route.';
  S.runId = (S.runId || 0) + 1; S.routes.push({ id: 'rt' + S.runId, craft: c.id, colony: col.id, every, cargo: Object.assign({}, o.cargo || {}), sleepers: o.sleepers || 0, back: o.back || 'surplus', pick: o.back === 'pick' ? Object.assign({}, o.pick || {}) : undefined, next: Math.floor(S.t / DAY), runs: 0, skipped: 0, escorts: (o.escorts || []).slice(), hire: o.hire != null ? o.hire : undefined });
  log('A standing supply route: the ' + c.name + ' to ' + col.name + ' every ' + every + ' days.', 'info'); return '';
}
function dropRoute(id) { const n = (S.routes || []).length; S.routes = (S.routes || []).filter(r => r.id !== id); return S.routes.length < n ? '' : 'No such route.'; }
/* v0.98: a scheduled trip leaves on its due day if its craft, escorts and team are all free. If not, it waits; two days past due it
   asks the captain (Send without / Keep waiting / Edit), and never gives up on its own. The next trip counts from the due day. */
function routeMissing(rt, frt) {
  const out = [], c = S.fleet.find(q => q.id === rt.craft);
  if (!c) out.push({ k: 'craft', text: 'its craft is gone' });
  else if (frt ? (c.status !== 'based' || S.t < (c.baseAt || 0)) : craftOut(c)) out.push({ k: 'craft', text: 'the ' + c.name + ' is ' + craftWhere(c) });
  for (const id of rt.escorts || []) { const e = S.fleet.find(q => q.id === id); if (!e) out.push({ k: 'escort', id, text: 'an escort was destroyed or scrapped' }); else if (craftOut(e) || !e.built) out.push({ k: 'escort', id, text: 'escort the ' + e.name + ' is ' + craftWhere(e) }); }
  if (rt.hire != null) { const l = leaseById(rt.hire); if (!l || l.ended || !LSE()) out.push({ k: 'team', text: 'the hired team is no longer with you' }); else { const w = teamReady(rt.hire, null, 'guard', frt ? rt.from : null); if (w) out.push({ k: 'team', text: w }); } }
  return out;
}
function routeHold(rt, miss, label) {   // waiting: ask once the window has passed, unless told to keep waiting
  const day = Math.floor(S.t / DAY), due = rt.due != null ? rt.due : rt.next; if (rt.due == null) rt.due = due;
  if (rt.hold) { rt.hold.what = miss.map(x => x.text); return; }
  if (!rt.wait && day >= due + 2) { rt.hold = { day, what: miss.map(x => x.text), craftOk: !miss.some(x => x.k === 'craft') }; log(label + ' is waiting: ' + rt.hold.what.join('; ') + '.', 'alert'); }
}
function answerRoute(id, how) {   // 'send' (go without what's missing) or 'wait' (leave as soon as everything is back)
  const rt = (S.routes || []).find(r => r.id === id) || (S.froutes || []).find(r => r.id === id); if (!rt) return 'No such route.';
  if (how === 'wait') { rt.wait = true; rt.hold = null; return ''; }
  if (routeMissing(rt, !!rt.from).some(x => x.k === 'craft')) return 'The route’s own craft isn’t free, so it can’t go yet.';
  rt.go = true; rt.hold = null; if (rt.from) freightRoutesDay(); else routesDay(); return '';
}
function routeSent(rt, miss) { const due = rt.due != null ? rt.due : rt.next, day = Math.floor(S.t / DAY); rt.next = Math.max(day + 1, due + rt.every); rt.due = null; rt.hold = null; rt.wait = false; rt.go = false;
  if (miss.length) news('A scheduled flight left without: ' + miss.map(x => x.text).join('; ') + '.', { tab: 'missions', sub: 'missions' }); }
function routesDay() {
  const day = Math.floor(S.t / DAY);
  for (const rt of S.routes || []) {
    if (day < rt.next) continue; const c = S.fleet.find(q => q.id === rt.craft); if (!c) { rt.dead = 1; continue; }
    const col = colonyById(rt.colony); if (!col || (col.sys === S.map.here && !S.map.trip)) { rt.next = day + 1; continue; }   // nothing to fly while the Gale is there
    const miss = routeMissing(rt, false); if (miss.length && !(rt.go && !miss.some(x => x.k === 'craft'))) { routeHold(rt, miss, 'The supply route to ' + col.name); continue; }
    const cargo = {}; for (const k in rt.cargo) cargo[k] = Math.min(rt.cargo[k], Math.max(0, Math.floor((S.res[k] || 0) - (k === 'food' ? awake().length * 15 : k === 'water' ? awake().length * 10 : k === 'fuel' ? 40 : 0))));
    const o = { craft: c.id, colony: rt.colony, crew: runCrew(1), people: [], cargo, sleepers: Math.min(rt.sleepers, pickSleepers(rt.sleepers).length), back: rt.back, pick: rt.pick,
      escorts: (rt.escorts || []).filter(id => !miss.some(x => x.k === 'escort' && x.id === id)), hire: rt.hire != null && !miss.some(x => x.k === 'team') ? rt.hire : undefined };
    if (rt.due == null) rt.due = rt.next;
    const e = launchRun(o, rt.id); if (e) { rt.skipped++; rt.why = e; rt.next = day + 1; if (rt.skipped === 1 || rt.skipped % 10 === 0) log('The supply route to ' + col.name + ' is held up: ' + e, 'alert'); continue; }
    rt.runs++; rt.skipped = 0; rt.why = null; routeSent(rt, miss);
  }
  if (S.routes) S.routes = S.routes.filter(r => !r.dead);
}
/* v0.114: a moving station is a relay point wherever it is. From a relay point we hop to it in hours and ride along to where it's headed;
   while riding, we can hop off to any relay point. */
function hopToStation(stId, name, destG, leftDays) {
  const R = RLY(); if (!R) return 'Relays aren’t available.'; if (S.map.trip || S.map.hop) return 'The ship is already under way.'; const dest = lidOf(String(destG || ''));
  if (!sysOf(dest)) return 'We don’t know where that station is headed.'; if (!(relayPoints()[S.map.here] || S.station)) return 'Hops need a relay point where we are: build a relay here, or fly to one.';
  if (S.missions.some(m => !m.done)) return 'A team is still out. The ship will not leave without them.'; if (S.fleet.some(c => c.status === 'away')) return 'A craft is still out.';
  const fuel = Math.max(1, Math.ceil(shipStats().val.fuel * 4 / D.cluster.travel.fuelLY * R.fuelMul)); if (S.res.fuel < fuel) return 'Not enough fuel: the hop needs ' + fuel + '.';
  if (S.fh && S.fh.dock) fleetDock(null); S.res.fuel -= fuel; const days = R.hopHours / 24 + Math.max(0, +leftDays || 0), to = sysOf(dest);
  S.map.trip = { from: S.map.here, to: dest, start: S.t, end: S.t + Math.round(days * DAY), ly: lyBetween(here(), to), fuel, id: S.t, ride: String(stId), rideName: bareShip(name || 'station') };
  fleetDock({ fid: String(stId), ship: name || 'station', station: true, rooms: [] });
  log('📡 Hopped to ' + bareShip(name || 'the station') + ' and docked; riding along to ' + to.name + ', about ' + Math.max(1, Math.round(days)) + ' days.', 'info'); return '';
}
function canTravel(id) {
  if (S.map.trip && S.map.trip.ride && !S.map.trip.stopped) { if (!RLY()) return 'Relays aren’t available.'; return relayPoints()[id] ? '' : 'While riding with a station you can hop to any relay point; for anywhere else, Stop here first.'; }   // v0.114
  const stopped = S.map.trip && S.map.trip.stopped; if ((S.map.trip && !stopped) || S.map.hop) return 'The ship is already under way.';
  if (id === S.map.here && !stopped) return 'You are here.';
  // v0.80: a galaxy we've been linked to stays open for good, whether its ark is online, offline or gone from the fleet
  const t = tripFor(id); if (!t) return 'Unknown destination.';
  if (S.missions.some(m => !m.done)) return 'A team is still out. The ship will not leave without them.';
  if (S.fleet.some(c => c.status === 'away')) return 'A craft is still out.';
  if (S.res.fuel < t.fuel) return 'Not enough fuel: this crossing needs ' + t.fuel + ' (you have ' + Math.floor(S.res.fuel) + ').';
  return '';
}
function travel(id) {
  const why = canTravel(id); if (why) return why;
  if (S.map.trip && S.map.trip.ride && !S.map.trip.stopped) { const R = RLY(), was = S.map.trip, P0 = tripPoint(), to = sysOf(id), fuel = Math.max(1, Math.ceil(shipStats().val.fuel * 4 / D.cluster.travel.fuelLY * R.fuelMul)); if (S.res.fuel < fuel) return 'Not enough fuel: the hop needs ' + fuel + '.';
    S.res.fuel -= fuel; if (S.fh && S.fh.dock) fleetDock(null); S.map.trip = { from: was.from, via: { x: P0.x, y: P0.y }, to: id, start: S.t, end: S.t + Math.round(R.hopHours / 24 * DAY), ly: Math.round(Math.hypot(P0.x - to.x, P0.y - to.y) * 10) / 10, fuel, id: S.t };
    log('📡 Left ' + (was.rideName || 'the station') + ' and hopped for ' + to.name + ': about ' + R.hopHours + ' hours.', 'info'); return ''; }
  const t = tripFor(id), was = S.map.trip; S.res.fuel -= t.fuel;
  if (S.fh && S.fh.dock) fleetDock(null);   // v0.70: casting off
  if (was && was.stopped) { const P0 = tripPoint(); S.map.trip = { from: was.from, via: { x: P0.x, y: P0.y }, to: id, start: S.t, end: S.t + Math.max(30, Math.round(t.days * DAY)), ly: t.ly, fuel: t.fuel, id: S.t };   // v0.109: a new course from where we stopped
    log('New course from deep space: ' + sysOf(id).name + ', ' + t.ly + ' light-years, about ' + t.days + ' days. ' + t.fuel + ' fuel.', 'info'); return ''; }
  S.map.trip = { from: S.map.here, to: id, start: S.t, end: S.t + Math.round(t.days * DAY), ly: t.ly, fuel: t.fuel, id: S.t };
  log('The Virgin Gale is under way to ' + sysOf(id).name + ': ' + t.ly + ' light-years, about ' + t.days + ' days. ' + t.fuel + ' fuel burned for the crossing.', 'info');
  return '';
}
/* in-system flight (v0.33): the Gale orbits one world at a time; hops take hours, longer for worlds farther apart */
const orbitIx = pid => { const i = +String(pid).split('_').pop(); return isNaN(i) ? 0 : i; };
function ensureAt() { if (S.map && S.map.at === undefined) { const h = here(); S.map.at = h && h.planets.length ? h.planets[0].id : null; } }
function orbitHere() { ensureAt(); return S.map && S.map.at ? planetById(S.map.at) : null; }
function hopFor(pid) {
  const pl = planetById(pid), at = orbitHere(); if (!pl || !at) return null; const T = D.cluster.travel, st = shipStats().val, d = Math.abs(orbitIx(pid) - orbitIx(at.id));
  return { hours: Math.round((1 + 1.5 * d) * T.speedRef / Math.max(1, st.speed) * 10) / 10, fuel: Math.round(d * 0.5 * 10) / 10, steps: d };
}
function canFly(pid) {
  if (!S.map) return 'No map.'; if (S.map.trip) return 'The ship is between stars.'; if (S.map.hop) return 'Already under way.';
  const pl = planetById(pid); if (!pl || !here().planets.some(p => p.id === pid)) return 'Not in this system.'; if (S.map.at === pid) return 'Already in orbit here.';
  const h = hopFor(pid); if (S.res.fuel < h.fuel) return 'Not enough fuel (' + h.fuel + ').'; return '';
}
function flyTo(pid) {
  const why = canFly(pid); if (why) return why; const h = hopFor(pid); S.res.fuel -= h.fuel;
  S.map.hop = { from: S.map.at, to: pid, start: S.t, end: S.t + Math.round(h.hours * 60), fuel: h.fuel };
  log('Under way to ' + planetById(pid).name + ': about ' + h.hours + ' hours.', 'info'); return '';
}
/* v0.109: stop anywhere. The unflown part's fuel goes back in the tanks; resume, or set a new course from right here. */
function canStop() { const tr = S.map && (S.map.trip || S.map.hop); if (!tr) return 'Not under way.'; if (tr.stopped) return 'Already stopped.'; if (S.t >= tr.end - 10) return 'Arriving now.'; return ''; }
function stopTravel() {
  const why = canStop(); if (why) return why; const tr = S.map.trip || S.map.hop, k = (S.t - tr.start) / Math.max(1, tr.end - tr.start), back = Math.floor((tr.fuel || 0) * (1 - k) * 10) / 10;
  if (tr.id == null) tr.id = tr.start; tr.stopped = S.t; tr.owed = back; if (back > 0) S.res.fuel += back; if (S.map.trip) try { findRoll(FND() ? FND().stopChance : 0); } catch (e) {}
  if (S.map.trip) { const a = sysOf(S.map.trip.from), b = sysOf(S.map.trip.to); log('All stop. The ship is holding in deep space' + (a && b ? ' between ' + a.name + ' and ' + b.name : '') + '.' + (back > 0 ? ' ' + back + ' fuel stays in the tanks.' : ''), 'info'); }
  else log('All stop, between worlds.' + (back > 0 ? ' ' + back + ' fuel stays in the tanks.' : ''), 'info');
  return '';
}
function resumeTravel() {
  const tr = S.map && (S.map.trip || S.map.hop); if (!tr || !tr.stopped) return 'Not stopped.'; if ((tr.owed || 0) > S.res.fuel) return 'Not enough fuel to go on: ' + tr.owed + ' needed.';
  S.res.fuel -= tr.owed || 0; tr.owed = 0; tr.stopped = null; log('Under way again.', 'info'); return '';
}
function retargetHop(pid) {   // stopped between worlds: head for any world in the system
  const hp = S.map.hop; if (!hp || !hp.stopped) return 'Not stopped.'; const h = hopFor(pid); if (!h) return 'Not in this system.'; if (S.res.fuel < h.fuel) return 'Not enough fuel (' + h.fuel + ').';
  S.res.fuel -= h.fuel; S.map.hop = { from: hp.from, to: pid, start: S.t, end: S.t + Math.round(h.hours * 60), fuel: h.fuel }; log('Under way to ' + planetById(pid).name + ': about ' + h.hours + ' hours.', 'info'); return '';
}
function hopArrive() { const h = S.map.hop; S.map.at = h.to; S.map.hop = null; const pl = planetById(h.to); log('In orbit of ' + pl.name + '. ' + (pl.scan < 1 ? 'Unscanned: the bridge can scan it now.' : planetLine0(pl)), 'info'); }
function planetLine0(pl) { return D.biome[pl.biome].label + ', ' + pl.size + '.'; }
function teleport(id) {   // testing only (admin): arrive anywhere at once
  const to = sysOf(id); if (!to) return 'No such star.'; if (id === S.map.here && !S.map.trip) return 'You are here.';
  S.map.trip = { from: S.map.here, to: id, start: S.t, end: S.t, ly: 0 }; arrive(); log('(Admin) Teleported to ' + to.name + '.', 'info'); return '';
}
function arrive() {
  const tr = S.map.trip, to = sysOf(tr.to); S.map.here = tr.to; S.map.trip = null; S.map.hop = null; S.map.at = to.planets.length ? to.planets[to.planets.length - 1].id : null;
  const first = !S.map.visited.includes(to.id); if (first) S.map.visited.push(to.id);
  to.known = 2;
  poignantCheck(to);
  log('Arrived at ' + to.name + ' (' + D.star[to.star].label.toLowerCase() + '). ' + (to.planets.length ? to.planets.length + ' world' + (to.planets.length > 1 ? 's' : '') + ' in orbit' + (first ? ', none scanned yet.' : '.') : 'No worlds, only debris.'), 'good');
}
function planetById(id) { for (const sy of S.map.systems) { const p = sy.planets.find(q => q.id === id); if (p) return p; } return null; }
/* ---------- planet life: species generated per world from data/fauna.json families ---------- */
function faunaOf(pl) {
  if (!D.fauna) return [];
  if (S.fauna[pl.id]) return S.fauna[pl.id];
  let h = ((pl.seed != null ? pl.seed : S.seed) ^ 0x51ed27) >>> 0; for (const ch of (pl.lid || pl.id)) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  let st = h; const r = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ st >>> 15, 1 | st); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri2 = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[Math.floor(r() * a.length)];
  const fams = D.fauna.families.filter(f => f.biomes.includes(pl.biome)), rng = D.fauna.perWorld[pl.biome] || [1, 3];
  const n = fams.length ? Math.min(fams.length + 2, ri2(rng[0], rng[1])) : 0, W = D.fauna.words, out = [], names = new Set();
  for (let i = 0; i < n; i++) {
    const f = pick(fams), size = ri2(f.size[0], f.size[1]), temper = ri2(f.temper[0], f.temper[1]);
    let nm = ''; for (let k = 0; k < 8 && (!nm || names.has(nm)); k++) { const sw = pick(W.size[String(size)] || ['']), tw = W.temper[String(temper)]; nm = [sw, tw && r() < 0.5 ? pick(tw) : pick(W.color), f.label].filter(Boolean).join(' ').toLowerCase(); nm = nm.charAt(0).toUpperCase() + nm.slice(1); }
    names.add(nm);
    const ex = f.look.extras.slice(); if (r() < 0.3) ex.push(pick(['spikes', 'glow', 'frills', 'plates', 'antennae']));
    const nl = f.look.limbs === 'legs' && f.look.n >= 4 ? f.look.n + pick([0, 0, 2, -2]) : f.look.n;
    out.push({ id: pl.id + '_s' + i, planet: pl.id, family: f.id, name: nm, size, temper, hardiness: ri2(1, 5), fertility: ri2(1, 5), smarts: ri2(1, 5),
      tame: Math.round(Math.max(0, Math.min(1, f.tame + (r() - 0.5) * 0.2)) * 100) / 100, hues: f.hues.slice(), look: { body: f.look.body, limbs: f.look.limbs, n: Math.max(0, nl), extras: [...new Set(ex)], eyes: f.look.eyes + (r() < 0.2 ? 2 : 0) },
      pop: D.fauna.study.wildPop, known: 0, study: 0, held: 0 });
  }
  return (S.fauna[pl.id] = out);
}
function speciesById(id) { if (!id || typeof id !== 'string' || !id.includes('_s')) return null; const pid = id.slice(0, id.lastIndexOf('_s')), pl = planetById(pid); return (pl ? faunaOf(pl).find(x => x.id === id) : null) || (S.xfauna && S.xfauna[id]) || null; }   // v0.149: species that came to us as gifts
function allKnownSpecies() { const o = []; for (const k in S.fauna) for (const x of S.fauna[k]) if (x.known >= 1) o.push(x); return o; }
const holdCap = () => okRooms('xeno_lab').reduce((a, r) => a + labCap(r), 0);
const heldTotal = () => S.rooms.filter(r => r.type === 'xeno_lab').reduce((a, r) => a + labHeld(r), 0);
const holdFree = () => holdCap() - heldTotal();
/* labs (v0.30): each xenobiology lab runs its own study, holds its own animals, and needs crew to feed and care for them */
const LABS = () => okRooms('xeno_lab');
const labCap = r => Math.round(D.fauna.study.holdPerLab * r.size);
const labHeld = r => Object.values(r.held || {}).reduce((a, b) => a + b, 0);
function labStaff(r) { const ls = LABS(), ds = STX() ? stationDuties('xeno_lab') : ['dissect_specimen']; return working().filter(p => ds.includes(p.duty) && ls[hstr(p.id) % Math.max(1, ls.length)] === r); }
function syncHeld() { for (const k in S.fauna) for (const x of S.fauna[k]) x.held = 0; for (const r of S.rooms) if (r.type === 'xeno_lab') for (const id in r.held || {}) { const sp = speciesById(id); if (sp) sp.held += r.held[id]; } }
function putInLabs(spId, n) {   // fills the labs with the most space first; returns how many fit
  let left = n; for (const r of LABS().slice().sort((a, b) => (labCap(b) - labHeld(b)) - (labCap(a) - labHeld(a)))) { const f = Math.min(left, labCap(r) - labHeld(r)); if (f > 0) { r.held = r.held || {}; r.held[spId] = (r.held[spId] || 0) + f; left -= f; } if (!left) break; }
  syncHeld(); return n - left;
}
function takeFromLabs(spId, n) { let left = n; for (const r of S.rooms.filter(q => q.type === 'xeno_lab')) { const h = (r.held || {})[spId] || 0, t = Math.min(h, left); if (t) { r.held[spId] -= t; if (!r.held[spId]) delete r.held[spId]; left -= t; } if (!left) break; } syncHeld(); return n - left; }
function setStudy(id, labUid) {
  const sp = speciesById(id); if (!sp) return 'No such species.'; if (sp.known < 2) return 'Needs samples or a live specimen first.'; if (sp.known >= 3) return 'Already studied.';
  const ls = LABS(); if (!ls.length) return 'Needs a working xenobiology lab.';
  const r = labUid != null ? ls.find(q => q.uid === labUid) : (ls.find(q => q.study === id) || ls.find(q => !q.study) || ls[0]); if (!r) return 'No such lab.';
  r.study = id; return '';
}
function clearStudy(labUid) { const r = S.rooms.find(q => q.uid === labUid); if (r) r.study = null; return ''; }
function labDay() {
  const H = D.hb.herds;
  for (const r of LABS()) {
    const staff = labStaff(r), n = labHeld(r);
    // care: each carer handles a few animals; unfed or unattended animals decline, and at worst one dies
    if (n) { r.spc = r.spc == null ? 100 : r.spc; const care = staff.reduce((a, p) => a + Math.max(1, effSkill(p, 'animal_care')), 0) * H.careNeedPer / 3, fed = S.res.food > 0;
      r.spc = clamp(r.spc + (!fed ? -15 : care >= n ? 6 : -8 * (1 - care / n)), 0, 100);
      if (r.spc < 50 && !r.spWarned) { r.spWarned = true; log('The animals in the xeno lab are ' + (!fed ? 'going hungry: we are out of food' : 'not getting enough care: its crew cover about ' + Math.floor(care) + ' of ' + n + ' animals (each covers about ' + Math.round(H.careNeedPer / 3) + ', more with animal care skill)') + '.', 'bad'); }
      if (r.spc >= 70) r.spWarned = false;
      if (r.spc <= 0) { const ids = Object.keys(r.held), id = ids[Math.floor(rand() * ids.length)], sp = speciesById(id); r.held[id]--; if (!r.held[id]) delete r.held[id]; syncHeld(); r.spc = 40; log('A ' + (sp ? sp.name : 'specimen') + ' died in the xeno lab.', 'bad'); } }
    // study
    const sp = r.study && speciesById(r.study); if (!sp) { if (r.study) r.study = null; continue; }
    if (sp.known >= 3) { r.study = null; continue; }
    const o = staff.reduce((a, p) => a + Math.max(effSkill(p, 'xenobiology'), effSkill(p, D.duty[p.duty].skill)), 0); if (!o) continue;
    sp.study += o * D.fauna.study.perOutput * ((r.held || {})[sp.id] ? 1.5 : 1);
    if (sp.study >= D.fauna.study.need) { sp.known = 3; for (const q of LABS()) if (q.study === sp.id) q.study = null; S.res.research += 20; addTrophy('studied', { species: sp.name }); const f = D.fam[sp.family];
      log('Study complete: the ' + sp.name + '. ' + D.fauna.classes[f.class].charAt(0).toUpperCase() + D.fauna.classes[f.class].slice(1) + ', ' + f.diet + '. Good for: ' + f.uses.map(u => D.fauna.useWords[u]).join(', ') + '. Tamability: ' + Math.round(sp.tame * 100) + '%. +20 research.', 'good'); }
  }
}
function studyDay() { labDay(); }
/* frozen specimens: kept in the cryo bay; they don't eat and don't age */
const frozenCap = () => okRooms('cryo_bay').reduce((a, r) => a + Math.round(6 * r.size), 0);
const frozenTotal = () => Object.values(S.frozen || {}).reduce((a, b) => a + b, 0);
function freezeSpecimen(spId, n) {
  const sp = speciesById(spId); if (!sp || !sp.held) return 'None held.'; if (!roomOk('cryo_bay')) return 'Needs a working cryo bay.';
  n = Math.min(n || sp.held, sp.held, frozenCap() - frozenTotal()); if (n < 1) return 'The cryo bay has no room for animals (' + frozenCap() + ' places).';
  takeFromLabs(spId, n); S.frozen = S.frozen || {}; S.frozen[spId] = (S.frozen[spId] || 0) + n;
  log(n + ' ' + sp.name + (n > 1 ? 's' : '') + ' frozen in the cryo bay.', 'info'); return '';
}
function thawSpecimen(spId, n) {
  const sp = speciesById(spId), have = (S.frozen || {})[spId] || 0; if (!sp || !have) return 'None frozen.';
  n = Math.min(n || 1, have); const put = putInLabs(spId, n); if (!put) return 'No room in the labs. Build another xenobiology lab or free a place.';
  S.frozen[spId] -= put; if (!S.frozen[spId]) delete S.frozen[spId]; log(put + ' ' + sp.name + (put > 1 ? 's' : '') + ' thawed into the xeno lab.', 'info'); return '';
}
function releaseSpecimens(id) { const sp = speciesById(id); if (!sp || !sp.held) return 'None held.'; const n = sp.held, home = S.map.systems.find(sy => sy.planets.some(p => p.id === sp.planet)); if (home && home.id === S.map.here && !S.map.trip) sp.pop = Math.min(D.fauna.study.wildPop, sp.pop + n); takeFromLabs(id, n); log('The ' + sp.name + ' specimens were released.', 'info'); return ''; }
/* ---------- husbandry: herds in the pens, the seed vault, taming, pets ---------- */
function baseDef(h) {
  if (h.src === 'hybrid') return Object.assign({ temper: 1, tame: 1, lifespan: 800, earth: false }, h.hybrid);
  if (h.src === 'earth') { const e = D.earth[h.sp]; return { label: e.label, size: e.size, uses: e.uses, fertility: e.fertility, temper: 1, tame: 1, cls: e.class, family: 'earth:' + e.id, look: e.look, hues: e.hues, lifespan: e.lifespan, earth: true }; }
  const sp = speciesById(h.sp);
  if (sp && sp.earth) { const e = D.earth[sp.earth]; return { label: e.label, size: e.size, uses: e.uses, fertility: e.fertility, temper: 1, tame: 1, cls: e.class, family: 'earth:' + e.id, look: e.look, hues: e.hues, lifespan: e.lifespan, earth: true }; }
  const f = sp && D.fam[sp.family];
  return sp && f ? { label: sp.name, size: sp.size, uses: f.uses, fertility: sp.fertility, temper: sp.temper, tame: sp.tame, cls: f.class, family: f.id, look: sp.look, hues: sp.hues, lifespan: 300 + sp.hardiness * 200, hardiness: sp.hardiness, earth: false }
    : { label: 'Unknown', size: 1, uses: [], fertility: 1, temper: 0, tame: 0, cls: '', family: '', look: {}, hues: ['#888888', '#aaaaaa'], lifespan: 400 };
}
function herdMut(h) { let best = null; for (const t in (h.exposure || {})) { const tier = tierOf(h.exposure[t]); if (tier && (!best || tier > best.tier)) best = { type: t, tier }; } return best; }
function herdDef(h) {
  const d = Object.assign({}, baseDef(h)), tr = h.traits || {}, mu = herdMut(h), ML = D.mlooks;
  d.size = clamp(Math.round(d.size + (tr.size || 0)), 1, 5); d.fertility = clamp(d.fertility + (tr.fertility || 0), 0.5, 6);
  d.temper = clamp(d.temper - (tr.temper || 0), 0, 5); d.hardiness = (d.hardiness || 3) + (tr.hardiness || 0) + (mu ? mu.tier * D.hb.breeding.mutate.tierHardy : 0);
  d.yieldMul = 1 + (tr.yield || 0) * 0.15 + (mu ? mu.tier * D.hb.breeding.mutate.tierYield : 0);
  if (mu && ML && ML.types[mu.type]) { d.hues = mu.tier >= 2 ? [ML.types[mu.type].color, ML.types[mu.type].glow] : [d.hues[0], ML.types[mu.type].glow]; if (mu.tier >= 3) d.look = Object.assign({}, d.look, { extras: [...new Set([...(d.look.extras || []), 'glow'])] }); d.mutation = mu; }
  if (h.src === 'hybrid') d.fertile = h.hybrid.fertile;
  return d;
}
const penSpace = () => okRooms('husbandry').reduce((a, r) => a + Math.round(D.hb.herds.spacePerRoom * r.size * TIER(r).out), 0);
const penUsed = () => (S.herds || []).reduce((a, h) => a + h.count * herdDef(h).size, 0);
function herdFor(src, sp) { let h = S.herds.find(q => q.src === src && q.sp === sp); if (!h) { h = { id: S.uid++, src, sp, count: 0, tame: src === 'earth' ? 1 : 0, health: 80 }; S.herds.push(h); } return h; }
function canThaw(id) {
  const e = D.earth[id]; if (!e) return 'No such animal.';
  if (!roomOk('seed_vault')) return 'The seed vault is not working.';
  if ((S.vault[id] || 0) < D.hb.herds.thawPer) return 'Not enough embryos left.';
  if (penSpace() - penUsed() < e.size * D.hb.herds.thawPer) return 'No room in the pens. Build or upgrade a husbandry bay.';
  return afford(D.hb.herds.thawCost);
}
function thaw(id) {
  const why = canThaw(id); if (why) return why;
  pay(D.hb.herds.thawCost); S.vault[id] -= D.hb.herds.thawPer; herdFor('earth', id).count += D.hb.herds.thawPer;
  log(D.hb.herds.thawPer + ' ' + D.earth[id].label.toLowerCase() + ' embryos thawed and raised. ' + S.vault[id] + ' left in the vault.', 'good'); return '';
}
function toPens(spId) {
  const sp = speciesById(spId); if (!sp || !sp.held) return 'None held.';
  const room = penSpace() - penUsed(), n = Math.min(sp.held, Math.floor(room / sp.size)); if (n < 1) return 'No room in the pens.';
  takeFromLabs(spId, n); herdFor('wild', spId).count += n; log(n + ' ' + sp.name + (n > 1 ? 's' : '') + ' moved to the husbandry pens. Taming begins with people on "Taming a specimen".', 'info'); return '';
}
function shipCondition() {   // v0.137: the ship's health outside battle: average room condition, and what's worn
  const built = S.rooms.filter(r => r.built), cond = built.length ? Math.round(built.reduce((a, r) => a + (r.cond == null ? 100 : r.cond), 0) / built.length) : 100;
  const worn = built.filter(r => (r.cond == null ? 100 : r.cond) < 60).sort((a, b) => a.cond - b.cond).map(r => ({ uid: r.uid, label: D.room[r.type] ? D.room[r.type].label : r.type, cond: Math.round(r.cond), off: r.cond < 30 }));
  const R = D.battle && D.battle.rules.gale, hull = R ? Math.round(R.hullBase + (shipStats().val.armor || 0) * R.hullPerArmor) : null;
  return { cond, worn, hull, hullNow: hull != null ? Math.round(hull * cond / 100) : null }; }
function careInfo() {   // v0.137: animal care in plain numbers, for the screens
  const H = D.hb.herds, animals = (S.herds || []).reduce((a, h) => a + h.count, 0), care = shiftOutput('feed_herd') + (STX() ? 0 : shiftOutput('muck_pens')), covered = Math.floor(care * H.careNeedPer);
  const carers = working().filter(p => ['feed_herd', 'muck_pens'].includes(p.duty)).length, spots = slots('husbandry');
  const labs = LABS().map(r => { const st = labStaff(r), n = labHeld(r), cov = Math.floor(st.reduce((a, p) => a + Math.max(1, effSkill(p, 'animal_care')), 0) * H.careNeedPer / 3); return { uid: r.uid, held: n, covered: cov, carers: st.length, health: r.spc == null ? 100 : Math.round(r.spc), spots: Math.max(1, Math.round((D.room.xeno_lab.staff || 1) * r.size)) + TIER(r).slots }; });
  const eat = (S.herds || []).reduce((a, h) => a + h.count * herdDef(h).size * H.feedPerSize, 0) + heldTotal() * 0.2;
  return { animals, covered, carers, spots, bays: okRooms('husbandry').length, per: H.careNeedPer, labs, eat: Math.round(eat * 10) / 10, food: Math.floor(S.res.food || 0), sick: (S.herds || []).filter(h => h.count && h.health < 50).map(h => herdDef(h).label) }; }
function herdDay(out) {
  if (!S.herds || !S.herds.length) { petDay(); return; }
  const H = D.hb.herds, animals = S.herds.reduce((a, h) => a + h.count, 0), care = out('feed_herd') + (STX() ? 0 : out('muck_pens')), fed = S.res.food > 0;
  const wild = S.herds.filter(h => h.count && h.tame < H.domesticAt);
  for (const h of S.herds) {
    if (!h.count) continue; const d = herdDef(h);
    h.health = clamp(h.health + (!fed ? -8 : care * H.careNeedPer >= animals ? 2 : -2), 10, 100);
    if (h.count >= 2 && h.health > 50 && d.fertile !== false && penUsed() + d.size <= penSpace() && !(h.cap && h.extra !== 'eat' && h.count >= h.cap)) { const br = 1 + out('breed_animals') * 0.3, b = h.count * H.birthRate * d.fertility * br; const nb = Math.floor(b) + (rand() < b % 1 ? 1 : 0);
      if (nb) { h.count += nb; bump('herdBirths', nb); if (h.favor) { const B = D.hb.breeding; h.traits = h.traits || {}; h.traits[h.favor] = Math.min(B.shiftCap, (h.traits[h.favor] || 0) + B.shiftPerBirth * nb * (1 + out('breed_animals') * (B.breederBoost - 1))); } } }
    if (h.cap && h.extra === 'eat' && h.count > h.cap) { const n = h.count - h.cap; h.count = h.cap; S.res.food += n * d.size * D.hb.herds.slaughterFood; S.meatToday = (S.meatToday || 0) + n * d.size * D.hb.herds.slaughterFood; h.lastCull = n; }
    if (h.health <= 15 && rand() < 0.2) { h.count--; const cv = Math.floor(care * H.careNeedPer); log('One of the ' + d.label.toLowerCase() + (h.src === 'earth' ? '' : 's') + ' died in the pens. ' + (!fed ? 'We ran out of food.' : 'Care covers ' + cv + ' of ' + animals + ' animals: each carer looks after about ' + H.careNeedPer + ' (Feeding the herds or Mucking out pens; ' + slots('husbandry') + ' working spots in the bays).'), 'bad'); }
    if (wild.includes(h)) { h.tame = Math.min(1, h.tame + out('tame_specimen') * H.tamePerOutput * d.tame / (1 + d.temper * 0.3) / wild.length);
      if (h.tame >= H.domesticAt) log('The ' + d.label + ' herd is domesticated. They breed in the pens, work, and some could become pets.', 'good'); }
  }
  const sl = Math.floor(out('slaughter')); if (sl > 0) { const h = S.herds.filter(q => q.count > 2 && herdDef(q).uses.includes('food')).sort((a, b) => b.count - a.count)[0]; if (h) { const n = Math.min(sl, h.count - 2); h.count -= n; S.res.food += n * herdDef(h).size * H.slaughterFood; S.meatToday = (S.meatToday || 0) + n * herdDef(h).size * H.slaughterFood; } }
  petDay();
}
/* ---------- breeding: favor a trait, expose to mutate, crossbreed, release ---------- */
function setFavor(herdId, trait) { const h = S.herds.find(q => q.id === herdId); if (!h) return 'No such herd.'; if (trait && !D.hb.breeding.traits[trait]) return 'Not a trait.'; h.favor = trait || null; return ''; }
function canMutate(herdId, type) {
  const h = S.herds.find(q => q.id === herdId); if (!h || !h.count) return 'No such herd.';
  if (!roomOk('mutation_lab')) return 'Needs a working mutation lab.';
  if (!D.exp.type[type] || type === 'hollow') return 'Pick an exposure the lab can make.';
  return afford(D.hb.breeding.mutate.cost);
}
function mutateHerd(herdId, type) {
  const why = canMutate(herdId, type); if (why) return why;
  const h = S.herds.find(q => q.id === herdId), before = herdMut(h); pay(D.hb.breeding.mutate.cost);
  h.exposure = h.exposure || {}; h.exposure[type] = (h.exposure[type] || 0) + D.hb.breeding.mutate.ep + out0('mutation_trial') * 5;
  const after = herdMut(h), d = baseDef(h);
  if (h.src === 'hybrid' && !h.hybrid.fertile && D.hb.breeds && rand() < D.hb.breeds.mutateFertile) makeFertile('hybrid:' + h.sp, 'The exposure');
  log('The ' + d.label + ' herd was exposed to ' + D.exp.type[type].name.toLowerCase() + ' in the mutation lab' + (after && (!before || after.tier !== before.tier || after.type !== before.type) ? ': tier ' + after.tier + ' changes show (hardier, more productive, new colors).' : '. No visible change yet.'), 'info'); return '';
}
function bestAt(p, duty) { const C = isAlien(p) && D.ppl[p.species].crew; return C && C.bestAt && C.bestAt[duty] || 1; }   // each people has jobs it does better than anyone (v0.35)
function out0(duty) { return working().filter(p => p.duty === duty && !p.injured).reduce((a, p) => a + effSkill(p, D.duty[duty].skill) * bestAt(p, duty), 0) * workMul(); }
function relation(a, b) { const A = baseDef(a), B = baseDef(b); if (A.family && A.family === B.family) return 'family'; if (A.cls && A.cls === B.cls) return 'class'; return 'none'; }
function canCross(aId, bId) {
  const a = S.herds.find(q => q.id === aId), b = S.herds.find(q => q.id === bId);
  if (!a || !b || a === b) return 'Pick two different herds.';
  if (!a.count || !b.count) return 'Both herds need animals.';
  if (a.tame < D.hb.herds.domesticAt || b.tame < D.hb.herds.domesticAt) return 'Both need to be domesticated first.';
  const rel = relation(a, b); if (rel === 'none') return 'Different body classes (' + baseDef(a).cls + ' and ' + baseDef(b).cls + ') cannot interbreed. A gene lab might, later.';
  if (rel === 'family') return 'Same family: they already breed together in the pens.';
  if (penUsed() + Math.round((baseDef(a).size + baseDef(b).size) / 2) > penSpace()) return 'No room in the pens.';
  return afford(D.hb.breeding.cross.cost);
}
function crossOdds(aId, bId) { const C = D.hb.breeding.cross; return Math.min(0.6, C.sameClass + out0('breed_animals') * C.perBreederOutput); }
function crossbreed(aId, bId) {
  const why = canCross(aId, bId); if (why) return why;
  const C = D.hb.breeding.cross, a = S.herds.find(q => q.id === aId), b = S.herds.find(q => q.id === bId), A = herdDef(a), B = herdDef(b);
  pay(C.cost);
  if (rand() > crossOdds(aId, bId)) { log('The ' + A.label.toLowerCase() + ' and ' + B.label.toLowerCase() + ' cross did not take this time.', 'info'); return ''; }
  const fertile = rand() < C.fertileChance, look = { body: A.look.body, limbs: B.look.limbs, n: B.look.n, extras: [...new Set([...(A.look.extras || []).slice(0, 2), ...(B.look.extras || []).slice(0, 2)])], eyes: A.look.eyes };
  const hyb = { label: A.label + ' × ' + B.label.toLowerCase(), size: Math.round((A.size + B.size) / 2), uses: [...new Set([...A.uses, ...B.uses])], fertility: (A.fertility + B.fertility) / 2, cls: A.cls, family: 'hybrid:' + [A.family, B.family].sort().join('+'), look, hues: [A.hues[0], B.hues[1]], hardiness: Math.max(A.hardiness || 3, B.hardiness || 3) + 1, fertile, parents: [A.label, B.label], gen: Math.max(A.gen || 1, B.gen || 1) + 1 };
  const h = { id: S.uid++, src: 'hybrid', sp: hyb.family, count: 1, tame: 1, health: 90, hybrid: hyb }; S.herds.push(h);
  S.genes['hybrid:' + hyb.family] = { kind: 'hybrid', label: hyb.label, hybrid: hyb, day: Math.floor(S.t / DAY) };
  log('A ' + hyb.label.toLowerCase() + ' was born. Hardier than either parent' + (fertile ? ', and fertile: a new breed could start here.' : ', but sterile, like a mule.'), 'good'); return '';
}
function releaseFit(herdId, planetId) {
  const h = S.herds.find(q => q.id === herdId), pl = planetById(planetId); if (!h || !pl) return 0;
  const R = D.hb.breeding.release, d = herdDef(h), mu = herdMut(h);
  let fit = ((R.fit[pl.biome] || {})[d.cls] || 0) + (d.hardiness - 3) * R.hardyBonus;
  if (mu && mu.type === D.biome[pl.biome].exposure) fit += 0.1 * mu.tier;
  return Math.round(clamp(fit, 0, 1.2) * 100) / 100;
}
function canRelease(herdId, planetId, n) {
  const h = S.herds.find(q => q.id === herdId), pl = planetById(planetId); if (!h || !pl) return 'Pick a herd and a world.';
  if (S.map.trip || !here().planets.includes(pl)) return 'You can only release on a world in this system.';
  if (pl.scan < 2) return 'Survey the world first.';
  if (n < D.hb.breeding.release.min || n > h.count) return 'Release at least ' + D.hb.breeding.release.min + ' (you have ' + h.count + ').';
  return '';
}
function releaseHerd(herdId, planetId, n) {
  const why = canRelease(herdId, planetId, n); if (why) return why;
  const R = D.hb.breeding.release, h = S.herds.find(q => q.id === herdId), pl = planetById(planetId), d = herdDef(h), fit = releaseFit(herdId, planetId);
  h.count -= n;
  const outcome = fit < 0.2 ? 'died' : fit < R.settle ? 'struggles' : fit < R.invasive ? 'settled' : 'invasive';
  if (outcome === 'died') { log('The released ' + d.label.toLowerCase() + ' could not survive on ' + pl.name + '. None lasted a season.', 'bad'); return ''; }
  const sp = { id: pl.id + '_s9' + S.uid++, planet: pl.id, family: h.src === 'wild' ? baseDef(h).family : null, earth: h.src === 'earth' ? h.sp : null, introduced: true, name: d.label + ' (introduced)', size: d.size, temper: d.temper, hardiness: Math.round(d.hardiness), fertility: Math.round(d.fertility), smarts: 2, tame: d.tame, hues: d.hues.slice(), look: d.look, cls: d.cls, uses: d.uses,
    pop: outcome === 'struggles' ? 15 : outcome === 'settled' ? 45 : 80, known: 3, study: 0, held: 0 };
  faunaOf(pl).push(sp);
  if (outcome === 'invasive') { for (const x of faunaOf(pl)) if (x !== sp && !x.introduced) x.pop = Math.max(0, x.pop - ri(R.nativeHit[0], R.nativeHit[1])); log('The ' + d.label.toLowerCase() + ' took to ' + pl.name + ' too well. They are spreading fast and pushing out the native life.', 'bad'); }
  else log('The ' + d.label.toLowerCase() + ' ' + (outcome === 'settled' ? 'settled in on ' + pl.name + ' and found a place among the native life.' : 'are hanging on, barely, on ' + pl.name + '.'), outcome === 'settled' ? 'good' : 'info');
  return '';
}
/* ---------- the gene vault and cloning ---------- */
function geneList() {
  const out = D.hb.earth.map(e => ({ key: 'earth:' + e.id, kind: 'earth', label: e.label }));
  for (const x of allKnownSpecies()) if ((x.known >= 3 || x.captured || x.held || (S.frozen || {})[x.id]) && !x.introduced) out.push({ key: 'sp:' + x.id, kind: 'species', label: x.name + (x.known >= 3 ? '' : ' (catalogued, not yet studied)') });   // v0.30: DNA is filed as soon as a lab has one
  for (const k in S.genes) out.push(Object.assign({ key: k }, S.genes[k]));
  return out;
}
function geneRec(p) {   // v0.53: the record the ship keeps on everyone
  const pid = p.id, keep = {}; for (const t in (p.exposure || {})) for (const z in p.exposure[t]) if (tierOf(p.exposure[t][z]) >= D.hb.genes.person.keepTier) { keep[t] = keep[t] || {}; keep[t][z] = 60; }
  return { kind: 'person', label: fullName(p), pid, base: JSON.parse(JSON.stringify({ name: p.name, gender: p.gender, attraction: p.attraction, origin: p.origin, earthProfession: p.earthProfession, industry: p.industry, dept: p.dept, stats: p.stats, traits: p.traits, interests: p.interests, look: p.look, species: p.species || undefined })), exposure: keep, day: Math.floor(S.t / DAY) };
}
function captureDNA(p) { if (!p || !S.genes || S.genes['person:' + p.id] || p.id === undefined) return false; S.genes['person:' + p.id] = Object.assign(geneRec(p), { auto: true, at: S.t }); return true; }
function dnaDay() {   // the ship samples everyone who lives aboard or stays a day
  if (!(D.life && D.life.dna && D.life.dna.auto)) return; S.genes = S.genes || {};
  S.dnaV = 1; for (const id of S.order) { const p = P(id); if (!p) continue; if (!captureDNA(p) && ['active', 'reviving', 'mission', 'leave', 'colony'].includes(p.state)) Object.assign(S.genes['person:' + id], geneRec(p)); }   // the living are re-sampled, so changes carry
}
function bankDNA(pid) {
  const p = P(pid); if (!p) return 'Not possible.';
  if (S.genes['person:' + pid]) { Object.assign(S.genes['person:' + pid], geneRec(p)); return ''; }
  captureDNA(p); log(fullName(p) + "'s DNA is now in the gene vault.", 'info'); return '';
}
function canClone(key) {
  const g = S.genes[key] ? Object.assign({ key }, S.genes[key]) : geneList().find(x => x.key === key); if (!g) return 'Not in the vault.';
  if (!roomOk('cloning_lab')) return 'Needs a working cloning lab.';
  if (S.cloneJobs.some(j => j.key === key)) return 'Already growing.';
  if (S.cloneJobs.length >= okRooms('cloning_lab').length + 3) return 'The queue is full (3 waiting).';
  return afford(g.kind === 'person' ? D.hb.genes.person.cost : D.hb.genes.animal.cost);
}
function startClone(key) {
  const why = canClone(key); if (why) return why;
  const g = S.genes[key] ? Object.assign({ key }, S.genes[key]) : geneList().find(x => x.key === key), G = g.kind === 'person' ? D.hb.genes.person : D.hb.genes.animal;
  pay(G.cost); const fast = STX() ? Math.min(0.5, effAmt('cloning_tech', 'cloneSpeed') + effAmt('vault_keeper', 'cloneSpeed')) : 0; const tanks = okRooms('cloning_lab').length, growing = S.cloneJobs.filter(j => !j.queued).length, len = Math.round(G.days * DAY * (1 - fast));
  if (growing < tanks) S.cloneJobs.push({ id: S.uid++, key, label: g.label, kind: g.kind, start: S.t, done: S.t + len });
  else S.cloneJobs.push({ id: S.uid++, key, label: g.label, kind: g.kind, queued: true, len });   // v0.87: waits for a free tank
  log('The cloning lab ' + (growing < tanks ? 'started growing ' : 'queued ') + (g.kind === 'person' ? 'a clone of ' + g.label : g.label.toLowerCase() + 's') + '. About ' + G.days + ' days' + (growing < tanks ? '' : ' once a tank is free') + '.', g.kind === 'person' ? 'alert' : 'info');
  if (g.kind === 'person') log('CAM: A body, not a person. Whatever grows in that tank will not remember being ' + g.label + '. I would like that written down somewhere.', 'cam');
  return '';
}
function cloneDay() {
  { const tanks = okRooms('cloning_lab').length; let grow = (S.cloneJobs || []).filter(j => !j.queued).length; for (const j of S.cloneJobs || []) if (j.queued && grow < tanks) { j.queued = false; j.start = S.t; j.done = S.t + Math.round((j.len || 10 * DAY) * (LSE() ? 1 - Math.min(0.5, leasePerk('clone')) : 1)); grow++; log('The cloning lab started growing ' + j.label + ' from the queue.', 'info'); } }
  for (const j of (S.cloneJobs || []).slice()) {
    if (j.queued || S.t < j.done) continue;
    const [kind, id] = [j.key.slice(0, j.key.indexOf(':')), j.key.slice(j.key.indexOf(':') + 1)];
    if (kind === 'earth' || kind === 'sp' || kind === 'hybrid') {
      const need = 2 * (kind === 'earth' ? D.earth[id].size : 2); if (penUsed() + need > penSpace()) continue;   // waits for pen room
      if (kind === 'earth') herdFor('earth', id).count += D.hb.genes.animal.count;
      else if (kind === 'sp') herdFor('wild', id).count += D.hb.genes.animal.count;
      else { const g = S.genes[j.key]; let h = S.herds.find(q => q.src === 'hybrid' && q.sp === g.hybrid.family); if (!h) { h = { id: S.uid++, src: 'hybrid', sp: g.hybrid.family, count: 0, tame: 1, health: 90, hybrid: JSON.parse(JSON.stringify(g.hybrid)) }; S.herds.push(h); } h.count += D.hb.genes.animal.count;
        if (!g.hybrid.fertile && D.hb.breeds && rand() < D.hb.breeds.cloneFertile) makeFertile(j.key, 'A copying error in the tank'); }
      log('The cloning lab finished: ' + j.label.toLowerCase() + ' ×' + D.hb.genes.animal.count + ' in the pens.', 'good');
    } else if (kind === 'person') {
      const g = S.genes[j.key], nid = 'c' + S.uid++;
      const B = JSON.parse(JSON.stringify(g.base)); if (!B.species && P(g.pid) && P(g.pid).species) B.species = P(g.pid).species;   // v0.87: a clone is of the same people
      S.people[nid] = Object.assign(B, { id: nid, pod: 'clone tank', name: { first: B.name.first, last: B.name.last + ' II' }, ageAtSleep: D.hb.genes.person.age, earthProfession: 'None (grown aboard)', goal: '', secret: '', family: [g.pid], podCondition: 100, fileIntegrity: 100, revivalDays: 0, aiPriority: 50,
        skills: {}, xp: {}, state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 100, morale: 50, isCaptain: false, exposure: JSON.parse(JSON.stringify(g.exposure || {})), clone: true, cloneOf: g.pid });
      S.order.push(nid);
      log(B.name.first + ' ' + B.name.last + ' II stepped out of the tank: the body of ' + g.label + ', a mind of their own, and no memories at all. The crew does not know how to act around them yet.', 'alert');
    }
    S.cloneJobs = S.cloneJobs.filter(x => x !== j);
  }
}
/* ---------- the peoples ---------- */
const nearBase = (st, sys) => [st.base].concat(st.bases || []).some(id => { const b = id && sysOf(id); return b && (b.id === sys.id || lyBetween(sys, b) < 25); });   // a fleet people can have a base in each galaxy
function placePeoples(seed, systems, skip) {   // where each people lives in a galaxy; v0.67.1: also run for friends' galaxies, from their number
  let st = (seed ^ 0x2f6b1d) >>> 0; const r = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ st >>> 15, 1 | st); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const out = {}, taken = new Set(), sys = systems.filter(x => x.id !== skip), sysOfPl = pl => systems.find(x => x.planets.includes(pl));
  for (const p of D.pp.peoples) {
    out[p.id] = { worlds: [], base: null };
    if (p.fleet) { const cand = sys.filter(x => ['remnant', 'binary'].includes(x.star)); const b = (cand.length ? cand : sys)[Math.floor(r() * (cand.length || sys.length))]; out[p.id].base = b.id; continue; }
    let pool = []; for (const sy of sys) for (const pl of sy.planets) if (p.biomes.includes(pl.biome) && !taken.has(pl.id)) pool.push(pl);
    if (!pool.length) for (const sy of sys) for (const pl of sy.planets) if (pl.biome !== 'gas_giant' && !taken.has(pl.id)) pool.push(pl);
    for (let k = 0; k < p.worlds && pool.length; k++) { const pl = pool.splice(Math.floor(r() * pool.length), 1)[0]; pl.people = p.id; taken.add(pl.id); out[p.id].worlds.push(pl.id); pool = pool.filter(q => sysOfPl(q) !== sysOfPl(pl) || r() < 0.3); }
  }
  return out;
}
function genPeoples() {
  if (!D.pp) return {};
  const at = placePeoples(S.seed, S.map.systems, S.map.here), out = {};
  for (const p of D.pp.peoples) out[p.id] = { contact: 0, attitude: 0, lang: 0, worlds: at[p.id].worlds, tech: p.tech, techGiven: 0, techUntil: null, outcome: null, base: at[p.id].base };
  return out;
}
function attWord(a) { return a <= -40 ? 'hostile' : a < -10 ? 'cold' : a < 15 ? 'wary' : a < 45 ? 'warm' : a < 75 ? 'friendly' : 'close'; }
function firstContact(pid, plId, approach, result, got) {
  const P0 = D.ppl[pid], st = S.peoples[pid], C = D.pp.contact, ap = C.approaches[approach], tm = C.tempers[P0.temper] || { base: 0, strengthAtt: 0 };
  if (result === 'failure') { got.push('the team never found them'); return; }
  let score = tm.base + ap.att + (approach === 'strength' ? tm.strengthAtt : 0) + (result === 'great' ? 15 : result === 'partial' ? -10 : 0) + ri(-10, 10);
  let oc = C.outcomes.find(o => score >= o.min);
  if (P0.tech <= C.worship.maxTech && score > 0 && rand() < C.worship.chance) { oc = { id: 'worship', text: C.worship.text }; score += 30; }
  st.contact = 2; st.attitude = clamp(score, -100, 100); st.outcome = oc.id; st.metDay = Math.floor(S.t / DAY); newsMood('firstContact');
  log('First contact with ' + P0.name + ' on ' + planetById(plId).name + '. ' + oc.text, oc.id === 'hostile' ? 'bad' : 'good');
  log('CAM: They communicate in ' + D.pp.languages[P0.language].label + '. ' + (P0.language === 'old_speech' ? 'I can follow most of it already.' : 'Real conversation will take study.'), 'cam');
  if (P0.seesUs && !/^TODO/.test(P0.seesUs)) log('CAM: ' + P0.seesUs, 'cam');
  addTrophy('first_contact', { people: P0.name.replace(/^the /, '') }, got);
  got.push('met ' + P0.name + ' (' + attWord(st.attitude) + ')');
}
function studyLanguage(pid) {
  const st = S.peoples[pid], P0 = D.ppl[pid]; if (!st || st.contact < 2) return 'Meet them first.';
  if (st.contact >= 3) return 'We can already talk.';
  const why = afford({ research: D.pp.language.research }); if (why) return why; pay({ research: D.pp.language.research });
  st.lang = Math.min(100, st.lang + D.pp.language.perStudy * 40 / D.pp.languages[P0.language].talk);
  if (st.lang >= 100) { st.contact = 3; log('We can talk with ' + P0.name + ' now: haltingly, but really talk.', 'good'); }
  return '';
}
function peopleHere(pid) { const st = S.peoples[pid]; if (!st || S.map.trip) return false; return D.ppl[pid].fleet ? (st.base === S.map.here || (st.bases || []).includes(S.map.here)) : st.worlds.some(w => here().planets.some(p => p.id === w)); }
function peopleSystems(pid) {   // v0.137: which systems a people can be found in (for "where are they?")
  const st = S.peoples[pid]; if (!st) return []; const ids = D.ppl[pid] && D.ppl[pid].fleet ? [st.base].concat(st.bases || []).filter(Boolean) : S.map.systems.filter(sy => (sy.planets || []).some(p => (st.worlds || []).includes(p.id))).map(sy => sy.id);
  return [...new Set(ids)].map(id => sysOf(id)).filter(Boolean).map(sy => ({ id: sy.id, name: sy.name })); }
const notHere = pid => { const w = peopleSystems(pid); return 'They are not in this system' + (w.length ? ': you’ll find them in ' + w.map(x => x.name).join(' or ') : '') + '.'; };
function canDeal(pid, act) {
  const st = S.peoples[pid]; if (!st) return 'Unknown people.';
  if (st.contact < 3) return 'We cannot really talk with them yet.';
  if (st.ambassador && P(st.ambassador)) return '';   // our envoy handles it from anywhere
  if (!peopleHere(pid)) return notHere(pid);
  if (!S.fleet.some(c => craftReady(c) === '') && !D.ppl[pid].fleet) return 'Needs a ready craft to carry the envoys down.';
  if (act === 'share_tech') { if (D.ppl[pid].tech >= 3) return 'They are already ahead of us there.'; if (st.techUntil) return 'They are still taking in what we gave.'; return afford(D.pp.actions.share_tech.cost); }
  if (act === 'gift') return afford(D.pp.actions.gift.cost);
  return '';
}
function gift(pid) { const why = canDeal(pid, 'gift'); if (why) return why; pay(D.pp.actions.gift.cost); factionsOnGift(pid); const st = S.peoples[pid]; st.attitude = clamp(st.attitude + D.pp.actions.gift.att, -100, 100); log('Gifts carried to ' + D.ppl[pid].name + '. They are ' + attWord(st.attitude) + ' toward us.', 'info'); return ''; }
function trade(pid, giveKey) {
  const why = canDeal(pid, 'trade'); if (why) return why;
  const P0 = D.ppl[pid], st = S.peoples[pid], A = D.pp.actions.trade; if (!P0.wants.includes(giveKey)) return 'They do not want that.';
  if ((S.res[giveKey] || 0) < A.give) return 'Not enough ' + giveKey + '.';
  if (st.attitude <= -40) return 'They will not trade with us.';
  S.res[giveKey] -= A.give; const m = (st.attitude >= 45 ? 1.4 : st.attitude >= 15 ? 1.1 : 0.8) * (st.ambassador && PC() ? PC().ambassador.tradeMul : 1), got = [];
  for (const k in P0.trades) { const v = Math.round(P0.trades[k] * 4 * m); S.res[k] = (S.res[k] || 0) + v; got.push('+' + v + ' ' + k); }
  st.attitude = clamp(st.attitude + A.att, -100, 100); log('Traded ' + A.give + ' ' + giveKey + ' with ' + P0.name + ': ' + got.join(', ') + '.', 'good'); return '';
}
function shareTech(pid) {
  const why = canDeal(pid, 'share_tech'); if (why) return why;
  const A = D.pp.actions.share_tech, st = S.peoples[pid], P0 = D.ppl[pid]; pay(A.cost);
  st.attitude = clamp(st.attitude + A.att, -100, 100); st.techGiven++; st.techUntil = Math.floor(S.t / DAY) + A.days;
  for (const o in S.peoples) if (o !== pid && S.peoples[o].contact >= 2) S.peoples[o].attitude = clamp(S.peoples[o].attitude + A.rival, -100, 100);
  (S.interventions = S.interventions || []).push({ day: Math.floor(S.t / DAY), people: pid, kind: 'share_tech' });
  log('We shared technology with ' + P0.name + '. It will take them a season to take it in. Others noticed.', 'alert'); return '';
}
function peoplesDay() {
  if (!S.peoples) return; const day = Math.floor(S.t / DAY);
  for (const id in S.peoples) { const st = S.peoples[id];
    if (st.techUntil && day >= st.techUntil) { st.techUntil = null; st.tech = Math.min(3, st.tech + 1); log(D.ppl[id].name + ' are now ' + D.pp.techWords[st.tech] + '. What they do with it is theirs.', 'alert'); }
    if (st.contact >= 2) st.attitude += (0 - st.attitude) * 0.003; }
}
function poignantCheck(sys) {
  const P0 = D.ppl.poignant, st = S.peoples && S.peoples.poignant; if (!P0 || !st || S.encounter) return;
  const near = nearBase(st, sys);
  if (!near || rand() > D.pp.poignant.chancePerArrival) return;
  S.encounter = { kind: 'poignant', sys: sys.id, day: Math.floor(S.t / DAY), at: S.t };
  log('A Poignant ship has hailed us. Decision needed (Space → Peoples).', 'bad');
}
function encounterOptions() { return [{ id: 'tribute', label: 'Give them supplies (' + Object.entries(D.pp.poignant.tribute).map(([k, v]) => v + ' ' + k).join(', ') + ')', safe: true }, { id: 'talk', label: 'Talk first' }, { id: 'refuse', label: 'Refuse' }]; }
function answerEncounter(opt) {
  const e = S.encounter; if (!e) return 'Nothing to answer.';
  const st = S.peoples.poignant, T = D.pp.poignant;
  if (st.contact < 2) { st.contact = D.pp.languages.old_speech.talk <= 10 ? 3 : 2; st.lang = 100; addTrophy('first_contact', { people: 'Poignant' }); }
  if (opt === 'tribute') { const why = afford(T.tribute); if (why) return why; pay(T.tribute); st.attitude = clamp(st.attitude + 10, -100, 100); log('We gave the Poignant ship supplies. They left without a word of thanks, but they left.', 'info'); }
  else if (opt === 'talk') { st.attitude = clamp(st.attitude + 3, -100, 100); log('We talked. They are what is left of the Poignance, and they know what the Virgin Gale is. They will be back. (TODO: Mat writes this conversation.)', 'alert'); }
  else { st.attitude = clamp(st.attitude - 15, -100, 100); const def = shipStats().val.defense;
    if (def >= 10) log('We refused. They looked at our guns and turned away. For now.', 'info');
    else { const lost = []; for (const k in T.theft) { const v = Math.min(S.res[k] || 0, T.theft[k]); S.res[k] -= v; if (v) lost.push(v + ' ' + k); } const r = S.rooms.filter(q => q.built)[Math.floor(rand() * S.rooms.filter(q => q.built).length)]; if (r) r.cond = Math.max(0, r.cond - 20);
      log('We refused, and they took it anyway: ' + lost.join(', ') + ' gone, and the ' + (r ? D.room[r.type].label.toLowerCase() : 'hull') + ' damaged in the boarding. Guns or drones would have kept them off.', 'bad'); } }
  S.encounter = null; return '';
}
/* ---------- daily life (v0.24): Humanaquarium's people engine, ported (HA itself is read only) and rewired to ship rooms ----------
   Needs fall by the hour; each person scores the activities open to them (need deficits, interests, traits, repetition, hour)
   and picks among the best; people sharing a room talk, joke, argue and help, which builds friendships and rivalries. */
let OKC = null; const okR = t => { if (!OKC) return okRooms(t); let v = OKC.get(t); if (!v) { v = okRooms(t); OKC.set(t, v); } return v; };
const LIFEON = () => !!(D.life && S.cfg.switches.life !== false);
const hstr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
let ACTX = null;
function lifeIdx() { if (!ACTX || ACTX._d !== D.life) { ACTX = { _d: D.life }; for (const a of D.life.acts) ACTX[a.id] = a; } return ACTX; }
const hourNow = () => Math.floor((S.t % DAY) / 60);
const tr = (p, k) => (p.traits && p.traits[k] != null ? p.traits[k] : 50);
function shiftFor(p) { if (p.isCaptain) return 'day'; const h = hstr(p.id) % 10; return h < 5 ? 'day' : h < 8 ? 'swing' : 'night'; }
const SHIFT = p => D.life.shifts.find(s => s.id === (p.shift || 'day')) || D.life.shifts[0];
function onShift(p, h) { const s = SHIFT(p); return s.start < s.end ? h >= s.start && h < s.end : h >= s.start || h < s.end; }
const localHour = (p, h) => (h - SHIFT(p).start + 7 + 48) % 24;   // every shift lives the same day, shifted: work starts at "7"
function setShift(id, sh) { const p = P(id); if (!p || !D.life.shifts.some(s => s.id === sh)) return 'Unknown shift.'; p.shift = sh; if (p.act && p.act.id === 'work') p.act.until = S.t; return ''; }
function lifeInit(p) {
  if (!D.life) return; p.needs = p.needs || {};
  for (const n of D.life.needs) if (p.needs[n.id] == null) p.needs[n.id] = 55 + hstr(p.id + n.id) % 40;
  p.rel = p.rel || {}; p.moodlets = p.moodlets || []; p.recent = p.recent || []; p.trace = p.trace || []; p.plog = p.plog || [];
  if (!p.shift) p.shift = shiftFor(p);
}
/* v0.88: the crew take the news: a boost or a blow, and big good news means a party in the common rooms */
function newsMood(key, team) {
  const M = D.morale, N = M && M.news[key]; if (!N || (S.cfg && S.cfg.switches && S.cfg.switches.newsMood === false)) return;
  const tm = new Set(team || []);
  if (N.team && tm.size) for (const id of tm) { const p = P(id); if (p && ['active', 'reviving'].includes(p.state)) moodlet(p, N.text, N.team[0], N.team[1]); }
  if (N.ship) for (const p of awake()) if (!tm.has(p.id)) moodlet(p, N.text, N.ship[0], N.ship[1]);
  if (N.party && M.party) { S.party = { until: S.t + M.party.days * DAY, label: M.party.label + ': ' + N.text.toLowerCase() }; lifeEvent('party', [], 'a party: ' + N.text.toLowerCase()); }
}
function moodlet(p, text, v, days, who) { p.moodlets = (p.moodlets || []).filter(m => m.text !== text); p.moodlets.push({ text, v, until: S.t + days * DAY, who: who || null }); }
function relOf(a, b) { a.rel = a.rel || {}; let r = a.rel[b.id]; if (!r) { r = a.rel[b.id] = { a: 0, f: 0 }; const k = Object.keys(a.rel); if (k.length > D.life.social.maxRel + 5) { k.sort((x, y) => (Math.abs(a.rel[x].a) + a.rel[x].f) - (Math.abs(a.rel[y].a) + a.rel[y].f)); for (const id of k.slice(0, k.length - D.life.social.maxRel)) if (id !== b.id && !a.rel[id].st) delete a.rel[id]; } } return r; }
function relWord(r) { const L = D.life.social; return r.st || (r.a >= L.closeAt && r.f >= 40 ? 'close friend' : r.a >= L.friendAt && r.f >= 20 ? 'friend' : r.a <= -45 ? 'enemy' : r.a <= L.rivalAt ? 'rival' : 'knows'); }
function plog(p, text) { p.plog = p.plog || []; p.plog.unshift({ t: S.t, text }); if (p.plog.length > 30) p.plog.pop(); }
function story(text, ids, kind) { S.stories = S.stories || []; S.stories.push({ t: S.t, text, ids, kind: kind || 'life' }); if (S.stories.length > 200) S.stories.splice(0, S.stories.length - 200); }
function homeRoom(p) {
  if (p.homeWith && P(p.homeWith) && P(p.homeWith).state !== 'dead' && p.id > p.homeWith) return homeRoom(P(p.homeWith));
  if (FM() && ageOf(p) < 18 && (p.parents || []).length) { const pa = p.parents.map(P).find(q => q && q.state !== 'dead'); if (pa) return homeRoom(pa); }
  if (p.isCaptain) { const cq = okR('captains_quarters')[0]; if (cq) return cq; }
  if (isAlien(p) && D.ppl[p.species].crew && D.ppl[p.species].crew.lives.length) { const hb = okR('habitat').find(r => r.tune === p.species) || D.ppl[p.species].crew.lives.map(t => okR(t)[0]).find(Boolean); if (hb) return hb; }
  const qs = okR('quarters'); return qs.length ? qs[hstr(p.id) % qs.length] : (S.rooms.find(r => r.type === 'cryo_bay') || null);
}
function roomFor(p, types, here) {
  if (here) { const cur = S.rooms.find(r => r.uid === p.at); return cur || homeRoom(p); }
  for (const t of types) { if (t === 'quarters') return homeRoom(p); const rs = okR(t); if (rs.length) { const same = rs.filter(r => (r.deck || 0) === ((S.rooms.find(q => q.uid === p.at) || {}).deck || 0)); const pool = same.length && rand() < 0.7 ? same : rs; return pool[Math.floor(rand() * pool.length)]; } }
  return null;
}
function setAct(p, A, room, dur, why, label) {
  p.act = { id: A.id, label: label || A.label, emo: A.emo || '•', pose: A.pose || 'stand', room: room ? room.uid : null, start: S.t, until: S.t + Math.max(10, Math.round(dur)), why: why || [] };
  p.at = p.act.room;
  p.recent = (p.recent || []).concat(A.id).slice(-6);
  p.trace = (p.trace || []); p.trace.unshift({ t: S.t, label: p.act.label, emo: p.act.emo, why: p.act.why, room: room ? D.room[room.type].label : '' }); if (p.trace.length > 8) p.trace.pop();
}
const WORK = { id: 'work', label: 'Working', emo: '🛠️', pose: 'stand' }, REVIVE = { id: 'reviving', label: 'Recovering from revival', emo: '❄️', pose: 'lie' };
/* ---------- v0.100 opening hours: venues, crew businesses and tenant shops keep hours; owners work their own business off-shift
   (and hire help when they can't cover it); people get a day off a week (staggered; production unchanged for now). Switch: hours. */
const HRS = () => (D.hrs && S.cfg.switches.hours !== false ? D.hrs : null);
function openAt(spec, h) { if (!spec || spec === 'always') return true; for (const [a, b] of spec) { if (b > 24 ? (h >= a || h < b - 24) : (h >= a && h < b)) return true; } return false; }
function hoursText(spec) { if (!spec || spec === 'always') return 'open all hours'; const f = x => String(x % 24).padStart(2, '0') + ':00'; return spec.map(([a, b]) => f(a) + '–' + f(b)).join(', '); }
function leaseAtRoom(uid) { return S.lease ? S.lease.list.find(l => !l.ended && l.room === uid) || null : null; }
function roomHours(r) {   // what a room's hours are: a tenant's, a crew business's, or the venue's own
  const H = HRS(); if (!H || !r) return 'always';
  if (r.type === 'lease_shop') { const l = leaseAtRoom(r.uid), c = l && leaseCo(l.co); if (!c) return [[0, 0]]; return H.always.includes(c.id) ? 'always' : (H.leaseBiz[c.biz] || 'always'); }
  return H.venues[r.type] || 'always';
}
function roomOpen(r, h) { return !HRS() || openAt(roomHours(r), h == null ? hourNow() : h); }
function bizHours(b) { const H = HRS(); return H ? (H.biz[b.kind] || 'always') : 'always'; }
function bizOpenNow(b, h) { return !HRS() || openAt(bizHours(b), h == null ? hourNow() : h); }
function dayOff(p, day) { const H = HRS(); if (!H || !H.rules.daysOff) return false; const d = (day == null ? Math.floor(S.t / DAY) : day) % 7, k = hstr(p.id) % 7; for (let i = 0; i < H.rules.daysOff; i++) if ((k + i * 3) % 7 === d) return true; return false; }
function openRoomFor(p, types, here, h) {   // like roomFor, but only rooms open right now
  if (here) return roomFor(p, types, here);
  for (const t of types) { if (t === 'quarters') return homeRoom(p); const rs = okR(t).filter(r => roomOpen(r, h)); if (rs.length) { const cur = (S.rooms.find(q => q.uid === p.at) || {}).deck || 0, same = rs.filter(r => (r.deck || 0) === cur), pool = same.length && rand() < 0.7 ? same : rs; return pool[Math.floor(rand() * pool.length)]; } }
  return null;
}
const isHelper = (b, id) => (b.helpers || []).includes(id);
function myBizNow(p, h) { const G = S.econ; if (!G || !G.biz) return null; return G.biz.find(b => b.open && (b.owner === p.id || isHelper(b, p.id)) && bizOpenNow(b, h) && (b.hrsDay !== Math.floor(S.t / DAY) || (b.ownerHrs || 0) < D.hrs.rules.ownerHoursMax || isHelper(b, p.id))) || null; }
function bizHourTick() {   // once a game hour: which open businesses had someone at the counter
  const H = HRS(), G = S.econ; if (!H || !G || !G.biz) return; const h = hourNow(), day = Math.floor(S.t / DAY);
  if (S.bizHr === S.t - (S.t % 60)) return; S.bizHr = S.t - (S.t % 60);
  for (const b of G.biz) { if (!b.open) continue; if (b.covDay !== day) { b.covDay = day; b.hOpen = 0; b.hStaff = 0; b.hTemp = 0; }
    if (!bizOpenNow(b, h)) continue; b.hOpen++;
    const at = [b.owner].concat(b.helpers || []).map(P).find(q => q && q.act && q.act.id === 'run_business' && q.act.biz === b.id); if (at) { b.hStaff++; if (at.id === b.owner) { if (b.hrsDay !== day) { b.hrsDay = day; b.ownerHrs = 0; } b.ownerHrs++; } } }
  for (const p of S.order.map(P)) { if (!p || p.state !== 'active' || !p.act) continue; if (p.workDay !== day) { p.workDay = day; p.workHrs = 0; } if (p.act.id === 'work' || p.act.id === 'run_business') p.workHrs++; }
}
function bizCoverDay(b) {   // end of day: good owners hire a helper or pay temp help when they can't cover the hours
  const H = HRS(); if (!H || !b.open) return 1; const R = H.rules, open = b.hOpen || 0; if (!open) return 1;
  let cov = (b.hStaff || 0) / open; const owner = P(b.owner);
  if (cov < R.tempCoverBelow && b.cash > R.tempWagePerHour * (open - b.hStaff)) { const hrs = Math.round((open - b.hStaff) * 0.6), w = hrs * R.tempWagePerHour * (econ().price || 1); if (hrs > 0) { b.cash -= w; econ().treasury += 0; b.hTemp = hrs; cov = Math.min(1, cov + hrs / open); } }
  b.lowDays = cov < R.helperCoverBelow ? (b.lowDays || 0) + 1 : 0;
  b.helpers = b.helpers || [];
  if (b.helpers.length < 2 && b.lowDays >= R.helperAfterDays) {   // a good manager hires help: a crew member with no ship duty first, else someone with the most free time
    const pool = S.order.map(P).filter(q => q && q.state === 'active' && q.id !== b.owner && !(S.econ.biz || []).some(x => x.open && (isHelper(x, q.id) || x.owner === q.id)) && (!FM() || ageOf(q) >= 16)).sort((a, c) => (a.duty ? 1 : 0) - (c.duty ? 1 : 0) || hstr(a.id) - hstr(c.id));
    if (pool[0]) { b.helpers.push(pool[0].id); b.lowDays = 0; const who = owner ? fullName(owner) : 'The ship'; log(who + ' hired ' + fullName(pool[0]) + ' to help at ' + (b.name || 'the business') + '.', 'info'); if (owner) story(fullName(owner) + ' couldn’t keep ' + (b.name || 'the business') + ' open alone and hired ' + fullName(pool[0]) + ' to help.', [owner.id, pool[0].id], 'life'); }
  }
  return cov;
}
function bizTakeMul(b) { const H = HRS(); if (!H) return 1; const cov = b.cover != null ? b.cover : 1; return cov + (1 - cov) * H.rules.unstaffedTake; }
function workMoods() {   // long days and struggling businesses weigh on people
  const H = HRS(); if (!H) return; const R = H.rules, day = Math.floor(S.t / DAY);
  for (const p of S.order.map(P)) if (p && p.state === 'active' && p.workDay === day && (p.workHrs || 0) >= R.longDayHours) moodlet(p, 'Working all hours', R.longDayMood, 1);
  for (const b of (S.econ && S.econ.biz) || []) { if (!b.open) continue; b.lossDays = b.cash < (b.cashY != null ? b.cashY : b.cash) ? (b.lossDays || 0) + 1 : 0; b.cashY = b.cash; const o = P(b.owner); if (o && b.lossDays >= R.strugglingDays) moodlet(o, 'Their business is struggling', R.strugglingMood, 1); }
}
function decideLife(p) {
  const h = hourNow(), lh = localHour(p, h), I = lifeIdx(), L = D.life;
  if (p.injured) { const mb = okR('medbay')[0]; return setAct(p, { id: 'recovering', label: mb ? 'Recovering in the med bay' : 'Resting in their bunk, hurt', emo: '🩹', pose: 'lie' }, mb || homeRoom(p), 240, ['injured']); }
  if (inBrig(p)) { const b = okR('brig')[0]; return setAct(p, { id: 'brig', label: 'Locked in the brig', emo: '🔒', pose: 'sit' }, b || homeRoom(p), 180, ['serving a sentence']); }
  if (p.latrinesUntil > S.t && hourNow() >= 17 && hourNow() < 19) return setAct(p, { id: 'latrines', label: 'On latrine duty', emo: '🧽', pose: 'stand' }, okR('laundry')[0] || homeRoom(p), 120, ['a punishment']);
  if (p.state === 'reviving') return setAct(p, REVIVE, S.rooms.find(r => r.type === 'cryo_bay') || homeRoom(p), 120, ['still thawing out']);
  if (S.party && S.t < S.party.until && D.morale && !(p.duty && onShift(p, h)) && h >= 17 && h < 23 && hstr(p.id + ':' + Math.floor(S.t / DAY)) % 100 < D.morale.party.chance * 100) { const rm = D.morale.party.rooms.map(t => okR(t)[0]).find(Boolean); if (rm) return setAct(p, { id: 'party', label: S.party.label, emo: D.morale.party.emo, pose: 'stand' }, rm, 90, ['a celebration']); }
  if (FM()) {
    const F = FM(), st = stageOf(p);
    if (st === 'baby') { const sl = p.needs.energy < 45 || h >= 19 || h < 7; const BA = F.babyActs[sl ? 'sleep' : 'play']; return setAct(p, { id: sl ? 'sleep' : 'baby_play', label: sl ? 'Sleeping' : 'Playing on the floor', emo: sl ? '💤' : '🧸', pose: sl ? 'lie' : 'sit' }, okR('nursery')[0] && !sl ? okR('nursery')[0] : homeRoom(p), BA[0] + rand() * (BA[1] - BA[0]), [sl ? 'babies sleep a lot' : 'babies play']); }
    const fn = (S.funerals || []).find(f => !f.done && f.day === Math.floor(S.t / DAY) && f.room != null && !(p.fnSeen === f.pid) && mourner(p, f.pid));
    if (fn && h + (S.t % 60) / 60 >= F.funeral.start && h < F.funeral.end) { p.fnSeen = fn.pid; fn.att.push(p.id); const dp = P(fn.pid); return setAct(p, { id: 'funeral', label: 'At the service for ' + (dp ? dp.name.first : 'a friend'), emo: '🕯️', pose: 'stand' }, S.rooms.find(r => r.uid === fn.room), Math.max(30, F.funeral.end * 60 - (S.t % DAY)), ['saying goodbye']); }
    const ag = ageOf(p); if (ag >= F.schoolAges[0] && ag < F.schoolAges[1] && lh >= 8 && lh < 14 && !p.duty && okR('schoolroom').length) return setAct(p, { id: 'school', label: 'In class', emo: '📚', pose: 'sit' }, okR('schoolroom')[0], (14 - lh) * 60 - (S.t % 60), ['school day']);
  }
  // work comes first during their shift (they still break for a meal when starving)
  if (p.duty && !(p.leaveUntil > S.t) && !(HRS() && dayOff(p)) && onShift(p, h) && p.needs.hunger > 15 && p.needs.energy > 8 && (!FM() || ageOf(p) >= FM().workAge)) {
    const du = D.duty[p.duty], rm = du && du.room && du.room !== 'anywhere' ? (okR(du.room)[hstr(p.id) % Math.max(1, okR(du.room).length)] || homeRoom(p)) : roomFor(p, ['bridge', 'workshop', 'commons'], false) || homeRoom(p);
    const left = ((SHIFT(p).end - h + 24) % 24 || 24) * 60 - (S.t % 60);
    return setAct(p, WORK, rm, Math.min(left, 240), [p.shift + ' shift'], du ? du.label : 'Working');
  }
  if (HRS() && !p.guest && p.needs.energy > 30 && p.needs.hunger > 25 && lh >= 7 && lh < 23) { const b = myBizNow(p, h); if (b && hstr(p.id + ':' + Math.floor(S.t / 60)) % 100 < (isHelper(b, p.id) ? 85 : 70)) { const rm = S.rooms.find(r => r.uid === b.room) || homeRoom(p); setAct(p, lifeIdx().run_business || { id: 'run_business', label: 'Running their business', emo: '🧾' }, rm, 60, [isHelper(b, p.id) ? 'helping out' : 'their own business'], (isHelper(b, p.id) ? 'Helping at ' : 'Running ') + (b.name || bizKind(b.kind).label || 'their business')); p.act.biz = b.id; return; } }
  const out = [], age = ageOf(p);
  for (const A of L.acts) {
    if (A.special) continue;
    if (A.minAge && age < A.minAge) continue; if (A.maxAge && age > A.maxAge) continue;
    if (A.hours && !(lh >= A.hours[0] && lh < A.hours[1])) continue;
    if (A.lowMood && p.morale > 40) continue;
    if (A.with === 'partner' && !p.partner) continue;
    if (A.with === 'pet' || A.pet) { if (!p.pet) continue; }
    if (A.with === 'sick' && p.health > 60) continue;
    if (A.with === 'sleeper' && !(p.family || []).length) continue;
    if (A.orbit && !(S.map && S.map.here)) continue;
    if (A.changed && !(p.exposure && mutations(p).length)) continue;
    if (A.sickOnly && p.health > 50) continue;
    const room = A.here ? null : A.rooms.find(t => t === 'quarters' || (HRS() ? okR(t).some(r => roomOpen(r, h)) : okR(t).length));
    if (!A.here && !room) continue;
    let s = A.bias || 0; const why = [];
    for (const n in A.fx) { const def = 100 - (p.needs[n] == null ? 60 : p.needs[n]), fx = A.fx[n]; if (fx <= 0) { if (n === 'energy' && p.needs.energy < 30) s -= 18; continue; } const c = Math.min(fx, def) * def / 100 * 0.9; s += c; if (def > 55 && c > 8) why.push((L.needs.find(x => x.id === n) || {}).word || n); }
    if (A.id === 'sleep') { s = (100 - p.needs.energy) * 0.8 + (lh >= 22 || lh < 6 ? 45 : 0) - (lh >= 9 && lh < 20 ? 50 : 0); why.length = 0; if (p.needs.energy < 35) why.push('exhausted'); if (lh >= 22 || lh < 6) why.push('it’s late'); }
    if (A.interest && (p.interests || []).includes(A.interest)) { s += 14; why.push('loves ' + A.interest); }
    if (A.social && S.station && barNightNow() && (A.rooms || []).some(t => t === 'lounge' || t === 'lease_shop' || t === 'rec_deck')) { s += 25; why.push('it’s bar night'); }
    if (A.social) { s += (tr(p, 'social') - 50) / 4; if (tr(p, 'social') > 68) why.push('outgoing'); }
    else if (room === 'quarters' && tr(p, 'social') < 32) { s += 6; why.push('homebody'); }
    if (A.fit) { s += (tr(p, 'drive') - 50) / 3; if (tr(p, 'drive') > 65) why.push('fitness-driven'); }
    if (A.art) s += (tr(p, 'creativity') - 50) / 5;
    if (A.sub) { s += (tr(p, 'vice') - 45) / 6; if (p.morale < 38) { s += (38 - p.morale) * 0.5 * (tr(p, 'vice') / 55); why.push('feeling low'); } if (tr(p, 'vice') < 40) s -= 10; }
    if (A.comfort && p.morale < 40 && !A.sub) { s += (40 - p.morale) * 0.6; why.push('feeling low'); }
    if (A.chore) s += (tr(p, 'drive') - 50) / 8;
    if (A.tw) for (const k in A.tw) s += (tr(p, k) - 50) * A.tw[k];
    if (A.with === 'friend') { const fr = Object.keys(p.rel || {}).map(P).filter(q => q && q.state === 'active' && p.rel[q.id].a > 25); if (!fr.length) continue; s += 8; why.push('misses a friend'); }
    if (A.with === 'partner') { s += 22 + tr(p, 'romance') / 6; why.push('wants time with ' + (P(p.partner) ? P(p.partner).name.first : 'their partner')); }
    if (A.with === 'party') { const fr = Object.values(p.rel || {}).filter(r => r.a > 25).length; if (fr < 3) continue; s += fr * 2 - 6; why.push('feels like celebrating'); }
    if (A.with === 'sleeper') { s += 6; why.push('misses family in cryo'); }
    s -= (p.recent || []).filter(x => x === A.id).length * L.repeatPenalty;
    if ((lh >= 23 || lh < 6) && A.id !== 'sleep' && A.id !== 'nap') s -= 15;
    s += rand() * 6;
    out.push({ A, s, why, room });
  }
  out.sort((a, b) => b.s - a.s);
  const top = out.slice(0, L.pickTop); if (!top.length) return setAct(p, { id: 'idle', label: 'Killing time', emo: '…' }, homeRoom(p), 30, []);
  const tot = top.reduce((a, c) => a + Math.max(1, c.s), 0); let r = rand() * tot, ch = top[0];
  for (const c of top) { r -= Math.max(1, c.s); if (r <= 0) { ch = c; break; } }
  const A = ch.A, dur = A.dur[0] + rand() * (A.dur[1] - A.dur[0]);
  let rm = HRS() ? openRoomFor(p, A.rooms, A.here, h) : roomFor(p, A.rooms, A.here); let label = A.label;
  if (A.id === 'tenant_shop' && rm) { const l = leaseAtRoom(rm.uid), c = l && leaseCo(l.co); if (c) label = 'At ' + c.name; }
  if (A.with === 'friend' && A.id === 'visit') { const fr = Object.keys(p.rel).map(P).filter(q => q && q.state === 'active' && p.rel[q.id].a > 25).sort((a, b) => p.rel[b.id].a - p.rel[a.id].a)[0]; if (fr) { rm = homeRoom(fr); label = 'Visiting ' + fr.name.first; } }
  setAct(p, A, rm, dur, ch.why.slice(0, 3), label);
}
const INTER = [
  { id: 'chat', w: () => 10, fx: [2, 3], m: 1 },
  { id: 'joke', w: a => 2 + tr(a, 'social') / 30 + tr(a, 'creativity') / 40, fx: [4, 2], m: 3, t: 'shared a laugh with' },
  { id: 'deep', w: (a, b, r) => (r.f > 40 ? 6 : 1), fx: [6, 3], m: 4, t: 'had a heart-to-heart with' },
  { id: 'argue', w: (a, b, r) => Math.max(0, (tr(a, 'impulse') + (100 - tr(a, 'kindness'))) / 70 - 1) + (r.a < -10 ? 5 : 0) + (a.morale < 30 ? 4 : 0), fx: [-10, 1], m: -8, t: 'argued with' },
  { id: 'insult', w: (a, b, r) => Math.max(0, (60 - tr(a, 'kindness')) / 25) + (r.a < -30 ? 4 : 0) - (tr(a, 'kindness') > 70 ? 3 : 0), fx: [-18, 1], m: -10, t: 'insulted' },
  { id: 'help', w: a => tr(a, 'kindness') / 30, fx: [6, 2], m: 4, t: 'helped out' },
  { id: 'brag', w: a => tr(a, 'ambition') / 40, fx: [-2, 2], m: 0 },
  { id: 'teach', w: (a, b) => Object.keys(a.skills || {}).some(k => (a.skills[k] || 0) - ((b.skills || {})[k] || 0) >= 3) ? 1.5 : 0, fx: [4, 3], m: 2, t: 'taught a thing or two to' },
  { id: 'gossip', w: () => 1.5, fx: [3, 2], m: 1 },
  { id: 'flirt', w: (a, b, r) => FM() && canRomance(a, b) ? tr(a, 'romance') / 14 + (r.r || 0) / 10 + (!a.partner ? 3 : 0) + (a.partner && a.partner !== b.id ? -(100 - tr(a, 'impulse')) / 20 : 0) : 0, fx: [2, 2], m: 3, t: 'flirted with', romance: true },
];
const SOCIAL_ROOMS = new Set(['mess_hall', 'lounge', 'commons', 'rec_deck', 'gym', 'theater', 'arboretum', 'observation', 'galley', 'chapel', 'swap_meet', 'schoolroom', 'studio']);
function interact(a, b, room) {
  const fr = feud(a, b), FR = PC() && PC().frictions;
  const calm0 = STX() ? 1 / (1 + EF('security_patrol').calm * out0('security_patrol') + EF('guard_brig').calm * out0('guard_brig')) : 1;
  const calm = calm0 * (fr ? FR.argueMul : 1);
  const r = relOf(a, b), ws = INTER.map(x => Math.max(0, x.w(a, b, r)) * (x.fx[0] < -5 ? calm : 1)), tot = ws.reduce((x, y) => x + y, 0); let k = rand() * tot, I = INTER[0];
  for (let i = 0; i < INTER.length; i++) { k -= ws[i]; if (k <= 0) { I = INTER[i]; break; } }
  const r2 = relOf(b, a), before = relWord(r), before2 = relWord(r2), L = D.life.social;
  r.a = clamp(r.a + I.fx[0] * L.likeStep / 1.6 * (0.6 + rand() * 0.8), -100, 100); r.f = clamp(r.f + I.fx[1] * L.familiarStep / 1.2, 0, 100);
  r2.a = clamp(r2.a + I.fx[0] * 0.7 * (0.6 + rand() * 0.8), -100, 100); r2.f = clamp(r2.f + I.fx[1], 0, 100);
  if ((I.id === 'argue' || I.id === 'insult') && (a.guest || b.guest) && INC()) incidentMaybe(a, b, room);
  if (I.romance) { r.r = clamp((r.r || 0) + FM().flirt.romanceStep, 0, 100); r2.r = clamp((r2.r || 0) + FM().flirt.romanceStep * (canRomance(b, a) && r2.a > 0 ? 0.8 : 0.1), 0, 100); romanceCheck(a, b, r, r2); }
  if (I.m) { moodlet(b, (I.m > 0 ? 'Good moment with ' : 'Bad moment with ') + a.name.first, I.m, 1, a.id); }
  if (I.t) { const lb = room ? D.room[room.type].label.toLowerCase() : 'ship', where = (/^(bridge|rec deck|observation|hangar)/.test(lb) ? 'on the ' : 'in the ') + lb; plog(a, cap1(I.t) + ' ' + fullName(b) + ' ' + where + '.'); plog(b, fullName(a) + ' ' + I.t + ' them ' + where + '.');
    if (rand() < 0.35) story(fullName(a) + ' ' + I.t + ' ' + fullName(b) + ' ' + where + '.', [a.id, b.id], I.fx[0] < 0 ? 'tension' : 'warm'); }
  const after = relWord(r);
  if (after !== before && /friend/.test(after) && peopleOf(a) !== peopleOf(b) && !S.flags['oneCrew_' + [peopleOf(a), peopleOf(b)].sort().join('_')]) { S.flags['oneCrew_' + [peopleOf(a), peopleOf(b)].sort().join('_')] = true; const t = 'A first: ' + fullName(a) + ' and ' + fullName(b) + ' are friends across peoples. The crew noticed.'; story(t, [a.id, b.id], 'warm'); log(t, 'good'); }
  if (after !== before && ['friend', 'close friend', 'rival', 'enemy'].includes(after)) {
    const msg = after === 'friend' ? fullName(a) + ' and ' + fullName(b) + ' have become friends.' : after === 'close friend' ? fullName(a) + ' and ' + fullName(b) + ' are close now. They save each other a seat.' : after === 'rival' ? fullName(a) + ' can’t stand ' + fullName(b) + '. It’s becoming a thing.' : fullName(a) + ' and ' + fullName(b) + ' are enemies now.';
    story(msg, [a.id, b.id], after.includes('friend') ? 'warm' : 'tension'); log(msg, 'life'); plog(a, msg);
    if (after.includes('friend')) moodlet(a, 'New friend: ' + b.name.first, 6, 4, b.id); else moodlet(a, 'Rivalry with ' + b.name.first, -5, 4, b.id);
  }
  void before2;
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
function lifeStep(dt) {
  if (!LIFEON() || S.offlineRun) return;   // catch-up skips the hour-by-hour detail (too slow over many days); life resumes on return
  OKC = new Map(); const L = D.life, ppl = S.order.map(P).filter(p => p && (p.state === 'active' || p.state === 'reviving' || (p.state === 'colony' && p.visitDay === Math.floor(S.t / DAY) && visitHours()))).concat(guestsHere().map(P).filter(Boolean)), occ = new Map();
  bizHourTick();
  for (const p of ppl) {
    lifeInit(p); const sleeping = p.act && (p.act.id === 'sleep' || p.act.id === 'reviving');
    for (const n of L.needs) { let dec = n.perHour; if (sleeping) dec = n.id === 'energy' ? 0 : dec * 0.35; if (n.id === 'social') dec *= 0.5 + tr(p, 'social') / 100; p.needs[n.id] -= dec * dt / 60; }
    if (p.act) { const A = lifeIdx()[p.act.id]; if (A && A.fx) for (const n in A.fx) p.needs[n] += A.fx[n] * dt / 60; if (p.act.id === 'work') { p.needs.fun -= 0.5 * dt / 60; p.needs.social += 1 * dt / 60; } }
    for (const n of L.needs) p.needs[n.id] = clamp(p.needs[n.id], 0, 100);
    if (p.needs.hunger < 8 && p.act && !/eat|food|breakfast|lunch|dinner|meal|snack|takeout|fridge/.test(p.act.id) && rand() < 0.05) p.act.until = S.t;
    if (p.injured && p.act && p.act.id !== 'recovering') p.act.until = S.t;
    if (!p.injured && p.act && p.act.id !== 'work' && p.act.id !== 'reviving' && p.act.id !== 'brig' && p.act.id !== 'captain_meeting' && !(p.leaveUntil > S.t) && p.duty && onShift(p, hourNow()) && p.needs.hunger > 15 && p.needs.energy > 8 && !(p.act.id === 'sleep' && p.needs.energy < 25)) { if (p.act.id === 'sleep') plog(p, 'Dragged themselves out of bed for their shift.'); p.act.until = S.t; }   // the shift calls
    if (!p.act || S.t >= p.act.until) decideLife(p);
    if (p.act && p.act.room != null && p.act.id !== 'sleep' && p.act.id !== 'reviving') { const k = p.act.room; if (!occ.has(k)) occ.set(k, []); occ.get(k).push(p); }
  }
  for (const [uid, list] of occ) {
    if (list.length < 2) continue; const room = S.rooms.find(r => r.uid === uid), socialRoom = room && SOCIAL_ROOMS.has(room.type);
    const tries = Math.min(5, Math.ceil(list.length / 2));
    for (let i = 0; i < tries; i++) {
      if (rand() > L.social.meetPerTick * dt / 10 * (socialRoom ? 1 : 0.4)) continue;
      const a = list[Math.floor(rand() * list.length)], b = list[Math.floor(rand() * list.length)]; if (a === b) continue;
      const A = lifeIdx()[a.act.id]; if (!(A && A.social) && !socialRoom && a.act.id !== 'work') continue;
      interact(a, b, room);
    }
  }
  for (const p of ppl) p.moodlets = (p.moodlets || []).filter(m => m.until > S.t);
  OKC = null;
}
function lifeMood(p) {   // folded into the daily morale target
  if (!LIFEON() || !p.needs) return 0; const M = D.life.moraleFromNeeds; let m = 0, all = true;
  for (const n of D.life.needs) { const v = p.needs[n.id]; if (v < M.low) m += M.perLow; if (v < M.allGood) all = false; }
  return m + (all ? M.bonus : 0) + (p.moodlets || []).reduce((a, x) => a + x.v, 0) * 0.5;
}
function lifeOf(p) {
  const room = p.act && S.rooms.find(r => r.uid === p.act.room);
  return { act: p.act, room, roomLabel: room ? D.room[room.type].label : '', deck: room ? (room.deck || 0) : null, needs: D.life ? D.life.needs.map(n => ({ id: n.id, label: n.label, v: Math.round((p.needs || {})[n.id] || 0) })) : [],
    shift: p.shift ? SHIFT(p) : null, trace: p.trace || [], plog: p.plog || [], moodlets: (p.moodlets || []).slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v)),
    rels: Object.keys(p.rel || {}).map(id => ({ p: P(id), r: p.rel[id] })).filter(x => x.p && x.r.f >= 10).map(x => ({ id: x.p.id, name: fullName(x.p), word: relWord(x.r), a: Math.round(x.r.a), f: Math.round(x.r.f) })).sort((a, b) => Math.abs(b.a) - Math.abs(a.a)) };
}
/* ---------- families (v0.27): Humanaquarium's romance, couples, children, aging, deaths and funerals, ported ---------- */
const FM = () => D.life && D.life.family;
const yearNow = () => S.t / DAY / (FM() ? FM().daysPerYear : 120);
function ageOf(p) { return p.ageY != null ? p.ageY : (p.ageAtSleep || 30); }
function stageOf(p) { const a = ageOf(p); for (const [lim, st] of FM().stages) if (a < lim) return st; return 'elder'; }
const adultP = p => ageOf(p) >= (FM() ? FM().adultAge : 18);
function sexOf(p) { return p.gender === 'woman' ? 'f' : p.gender === 'man' ? 'm' : 'x'; }
function likes(a, b) { const s = sexOf(b); return a.attraction === 'both' || (a.attraction === 'women' && s === 'f') || (a.attraction === 'men' && s === 'm'); }
function kinIds(p) { const out = new Set([p.id]); for (const f of p.family || []) out.add(f.id); for (const x of (p.parents || []).concat(p.children || [])) out.add(x); for (const pa of p.parents || []) { const q = P(pa); if (q) for (const c of q.children || []) out.add(c); for (const g of (q && q.parents) || []) out.add(g); } return out; }
function canRomance(a, b) {
  if (!FM() || a === b || a.state === 'dead' || b.state === 'dead') return false;
  if (!humanBody(a) || !humanBody(b)) return false;   // other body plans: not yet (see the breeding rules)
  const aa = ageOf(a), ab = ageOf(b); if (aa < 18 || ab < 18) return false;
  if (Math.abs(aa - ab) > Math.max(6, Math.min(aa, ab) * 0.25 + 3)) return false;
  if (!likes(a, b) || !likes(b, a)) return false;
  return !kinIds(a).has(b.id);
}
function partnerOf(p) { return p.partner ? P(p.partner) : null; }
function couple(a, b, st) { a.partner = b.id; b.partner = a.id; a.pstat = b.pstat = st; a.since = b.since = yearNow(); const r1 = relOf(a, b), r2 = relOf(b, a); r1.st = r2.st = st === 'married' ? 'spouse' : 'dating'; }
function romanceCheck(a, b, r, r2) {
  const F = FM().flirt; if (!canRomance(a, b) || a.partner === b.id) return;
  if (a.guest || b.guest) {   // v0.97: a romance across ships becomes a long-distance one (and maybe a transfer request)
    if ((r.r || 0) > F.datingAt[0] && (r2.r || 0) > F.datingAt[1] && r.a > F.datingAt[2] && r2.a > 5) { const me = a.guest ? b : a, them = a.guest ? a : b; if (me.guest || (me.farLove && me.farLove.id === them.id) || me.partner) return;
      me.farLove = { id: them.id, name: fullName(them), ship: them.guest.ship, since: S.t }; moodlet(me, 'Falling for ' + them.name.first, 15, 3, them.id); plog(me, 'Fell for ' + fullName(them) + ', visiting from the ' + them.guest.ship + '.');
      story(fullName(me) + ' and ' + fullName(them) + ', visiting from the ' + them.guest.ship + ', are seeing each other.', [me.id, them.id], 'warm'); }
    return; }
  if (a.partner) { const pt = partnerOf(a); if (pt && pt.act && b.act && pt.act.room === a.act.room && tr(pt, 'impulse') > 55) { relOf(pt, a).a -= 8; relOf(pt, b).a -= 10; moodlet(pt, 'Jealous of ' + b.name.first, -10, 1, b.id); plog(pt, 'Watched ' + a.name.first + ' flirt with ' + fullName(b) + '.'); } }
  if ((r.r || 0) > F.datingAt[0] && (r2.r || 0) > F.datingAt[1] && r.a > F.datingAt[2] && r2.a > 5) {
    if (!a.partner && !b.partner) { couple(a, b, 'dating'); moodlet(a, 'Started seeing ' + b.name.first, 15, 2, b.id); moodlet(b, 'Started seeing ' + a.name.first, 15, 2, a.id); const t = fullName(a) + ' and ' + fullName(b) + ' are seeing each other. The whole deck knows.'; story(t, [a.id, b.id], 'warm'); log(t, 'life'); }
    else if (!r.affair && rand() < F.affairChance && ((a.partner && tr(a, 'impulse') > 58 && tr(a, 'kindness') < 60) || (b.partner && tr(b, 'impulse') > 58 && tr(b, 'kindness') < 60))) { r.affair = r2.affair = true; plog(a, 'Started something secret with ' + fullName(b) + '.'); plog(b, 'Started something secret with ' + fullName(a) + '.'); }
  }
}
function breakup(p, q, why) {
  const wasMarried = p.pstat === 'married'; p.partner = q.partner = null; p.pstat = q.pstat = null; delete p.homeWith; delete q.homeWith;
  const r = relOf(p, q), r2 = relOf(q, p); r.st = r2.st = 'ex'; r.r = r2.r = 10;
  moodlet(p, (wasMarried ? 'Divorced from ' : 'Broke up with ') + q.name.first, -22, 4, q.id); moodlet(q, (wasMarried ? 'Divorced from ' : 'Broke up with ') + p.name.first, -22, 4, p.id);
  const t = fullName(p) + ' and ' + fullName(q) + (wasMarried ? ' are divorcing' : ' broke up') + (why ? ' ' + why : '') + '.'; story(t, [p.id, q.id], 'tension'); log(t, 'life');
}
function makeChild(mom, dad, how) {
  const F = FM(), parents = [mom, dad].filter(Boolean), id = 'B' + S.uid++;
  const tr2 = {}; for (const k of ['social', 'ambition', 'kindness', 'impulse', 'creativity', 'drive', 'vice', 'romance']) { const a = tr(parents[0], k), b = parents[1] ? tr(parents[1], k) : a; tr2[k] = Math.round(clamp((a + b) / 2 + (rand() - 0.5) * 36, 2, 98)); }
  const stats = {}; for (const st of D.stats) { const a = (parents[0].stats || {})[st.id] || 2, b = parents[1] ? (parents[1].stats || {})[st.id] || 2 : a; stats[st.id] = clamp(Math.round((a + b) / 2 + (rand() - 0.5) * 2), 1, 6); }
  const look = randomLook(); const src = parents[Math.floor(rand() * parents.length)]; if (src.look) { look.skin = src.look.skin; if (rand() < 0.6) look.hair = src.look.hair; }
  const gender = rand() < 0.5 ? 'woman' : 'man', last = mom.pstat === 'married' && dad && rand() < 0.6 ? dad.name.last : mom.name.last;
  const firsts = D.story.childNames || ['Aria', 'Kael', 'Juno', 'Ravi', 'Mira', 'Theo', 'Nova', 'Ezra', 'Lena', 'Orin', 'Sol', 'Vega', 'Ines', 'Tomas', 'Wren', 'Idris'];
  const k = S.people[id] = { id, pod: 'born aboard', name: { first: firsts[Math.floor(rand() * firsts.length)], last }, gender, attraction: rand() < 0.9 ? (gender === 'woman' ? 'men' : 'women') : 'both', ageAtSleep: 0, ageY: 0,
    origin: 'Born aboard The Virgin Gale', earthProfession: 'None (born aboard)', industry: '', dept: '', stats, skills: {}, traits: tr2, interests: [...new Set(parents.flatMap(q => q.interests || []))].slice(0, 2), goal: '', secret: '', family: parents.map(q => ({ id: q.id, rel: 'parent' })),
    podCondition: 100, fileIntegrity: 100, revivalDays: 1, aiPriority: 50, state: 'active', reviveLeft: 0, duty: null, health: 95, morale: 70, xp: {}, exposure: {}, look, parents: parents.map(q => q.id), children: [], born: S.t, bornHow: how || 'born' };
  const inn = {}; for (const q of parents) for (const m of mutations(q)) if (m.m.tier >= F.innateFromTier) inn[m.m.type] = true; if (Object.keys(inn).length) k.innate = Object.keys(inn);
  if (parents.some(q => q.species === 'poignant')) k.species = parents.every(q => q.species === 'poignant') ? 'poignant' : undefined;
  if (mom.state === 'colony' && colonyById(mom.colony)) { const cc = colonyById(mom.colony); k.state = 'colony'; k.colony = cc.id; k.cjob = 'idle'; k.origin = 'Born at ' + cc.name; k.pod = 'born at ' + cc.name; clog(cc, 'A baby was born: ' + k.name.first + ' ' + k.name.last + '.'); }
  S.order.push(id); for (const q of parents) { (q.children = q.children || []).push(id); q.family = (q.family || []).concat({ id, rel: 'child' }); const r1 = relOf(q, k), r2 = relOf(k, q); r1.st = r2.st = 'family'; r1.a = r2.a = 80; r1.f = r2.f = 90; moodlet(q, 'New baby', 25, 3, id); }
  lifeInit(k); S.stats.births = (S.stats.births || 0) + 1;
  const t = fullName(k) + ' was ' + (how === 'embryo' ? 'born from the embryo bank to ' : 'born to ') + parents.map(fullName).join(' and ') + '. The first cry carried down the corridor.' + (k.innate ? ' CAM notes an unusual tolerance: ' + k.innate.join(', ') + '.' : '');
  story(t, [k.id].concat(parents.map(q => q.id)), 'warm'); log(t, 'good');
  return k;
}
function familyDay() {
  if (!FM() || !LIFEON()) return; const F = FM(), dy = 1 / F.daysPerYear;
  if (S.cfg.births == null) S.cfg.births = 'allowed';
  for (const p of S.order.map(P).filter(q => q && ['active', 'reviving', 'mission', 'colony'].includes(q.state))) {
    const before = ageOf(p); p.ageY = before + dy; const a = p.ageY;
    if (Math.floor(a) > Math.floor(before)) { const ai = Math.floor(a);
      if (ai === F.adultAge) { const t = fullName(p) + ' turned ' + ai + '. An adult now: they can take any duty.'; story(t, [p.id], 'warm'); log(t, 'life'); moodlet(p, 'Came of age', 12, 3); }
      else if (ai === F.workAge) { story(fullName(p) + ' turned ' + ai + ' and can start an apprenticeship (Training duty).', [p.id], 'warm'); } }
    // mortality (awake only; cryo pauses aging)
    const M = F.mortality, py = a < 1 ? M.baby : a < M.from ? M.young : M.base * Math.exp(M.k * (a - M.from));
    if (p.state !== 'mission' && rand() < py * dy) { const pick = arr => arr[Math.floor(rand() * arr.length)]; kill(p, a >= 75 ? pick(F.oldCauses) : pick(F.youngCauses)); continue; }
  }
  // couples (once per pair)
  for (const p of S.order.map(P).filter(q => q && q.partner && q.state !== 'dead')) {
    const q = partnerOf(p); if (!q || q.state === 'dead') { p.partner = null; p.pstat = p.pstat === 'married' ? 'widowed' : null; continue; } if (p.id > q.id) continue;
    const r = relOf(p, q), r2 = relOf(q, p);
    for (const x of [p, q]) { const y = x === p ? q : p; for (const [id, rr] of Object.entries(x.rel || {})) { if (!rr.affair || id === y.id) continue; if (rand() < 0.12 / 7) { rr.affair = false; const z = P(id); if (z && z.rel && z.rel[x.id]) z.rel[x.id].affair = false; relOf(y, x).a -= 60; moodlet(y, 'Betrayed by ' + x.name.first, -35, 6, x.id); const t = fullName(y) + ' found out about ' + fullName(x) + ' and ' + (z ? fullName(z) : 'someone') + '. Half the deck heard it.'; story(t, [y.id, x.id].concat(z ? [z.id] : []), 'tension'); log(t, 'life'); } } }
    if (r.a < F.breakupAt || r2.a < F.breakupAt) { breakup(p, q); continue; }
    const MR = F.marry;
    if (p.pstat === 'dating') {
      if (yearNow() - p.since > MR.afterYears && ageOf(p) >= MR.minAge && ageOf(q) >= MR.minAge && r.a > MR.aff[0] && r2.a > MR.aff[1] && (r.r || 0) > MR.romance && rand() < MR.chancePerDay) {
        if (F.wedding && !p.engaged) { const W = F.wedding, dayN = Math.floor(S.t / DAY) + W.after[0] + Math.floor(rand() * (W.after[1] - W.after[0] + 1)); p.engaged = q.engaged = dayN; moodlet(p, 'Engaged to ' + q.name.first, 20, 4, q.id); moodlet(q, 'Engaged to ' + p.name.first, 20, 4, p.id); const t0 = fullName(p) + ' and ' + fullName(q) + ' are engaged. The wedding is set for day ' + (dayN + 1) + '.'; story(t0, [p.id, q.id], 'warm'); log(t0, 'life'); continue; }
        if (F.wedding) continue;
        couple(p, q, 'married'); moodlet(p, 'Just married', 30, 4, q.id); moodlet(q, 'Just married', 30, 4, p.id); p.homeWith = q.id;
        const room = okR('chapel')[0] || okR('observation')[0] || okR('commons')[0], t = fullName(p) + ' and ' + fullName(q) + ' were married' + (room ? ' in the ' + D.room[room.type].label.toLowerCase() : '') + (S.captain && P(S.captain) && P(S.captain).state === 'active' ? ', with the captain officiating' : '') + '.';
        story(t, [p.id, q.id], 'warm'); log(t, 'good');
      } else if (yearNow() - p.since > 0.5 && r.a > 35 && r2.a > 35 && !p.homeWith && rand() < 0.08 / 7) { p.homeWith = q.id; story(fullName(p) + ' and ' + fullName(q) + ' moved into the same quarters.', [p.id, q.id], 'warm'); }
    }
    // children
    const home = x => x.state === 'colony' ? 'col:' + x.colony : 'ship', together = home(p) === home(q);
    if (together && (p.state === 'colony' ? colBirthsOk(colonyById(p.colony) || {}) : S.cfg.births === 'allowed')) {
      const PR = F.pregnancy, mom = sexOf(p) === 'f' ? p : sexOf(q) === 'f' ? q : null, dad = mom === p ? q : p;
      if (mom && sexOf(dad) === 'm' && !mom.pregUntil && ageOf(mom) >= PR.ages[0] && ageOf(mom) < PR.ages[1] && humanBody(mom) && humanBody(dad)) {
        const kids = (mom.children || []).filter(c => P(c) && P(c).state !== 'dead').length, want = Math.round(((mom.kidsWanted ?? (2 + hstr(mom.id) % 3)) + (dad.kidsWanted ?? (2 + hstr(dad.id) % 3))) / 2);
        const fert = (PR.fert.find(([lim]) => ageOf(mom) < lim) || [0, 0])[1], pr = (kids < want ? PR.wantChance : PR.doneChance) * fert * (mom.pstat === 'married' ? 1 : PR.datingMul) * (LSE() && !mom.guest ? 1 + leasePerk('preg') : 1);
        if (rand() < pr) { mom.pregUntil = yearNow() + PR.years; mom.pregBy = dad.id; moodlet(mom, 'Expecting', 15, 3); moodlet(dad, 'Expecting', 12, 3); plog(mom, 'Found out she is pregnant.'); plog(dad, 'Found out they are expecting.'); story(fullName(mom) + ' and ' + fullName(dad) + ' are expecting.', [mom.id, dad.id], 'warm'); }
      } else if (!mom || sexOf(dad) !== 'm') {
        const E = F.embryo; if (p.pstat === 'married' && okR(E.needs).length && (p.children || []).length < 2 && rand() < E.chancePerDay) makeChild(p, q, 'embryo');
      }
    }
  }
  weddingsDay(); calendarDay(); shoreLeaveDay(); childcareDay();
  for (const mom of S.order.map(P).filter(q => q && q.pregUntil && q.state !== 'dead')) if (yearNow() >= mom.pregUntil) { const dad = P(mom.pregBy), pf = mom.pregFar; mom.pregUntil = 0; mom.pregBy = null; mom.pregFar = null; const kid = makeChild(mom, dad && dad.state !== 'dead' && !dad.guest ? dad : null); if (pf && kid) { kid.farParent = pf; lifeEvent('birth', [mom.id], 'the birth of ' + kid.name.first + ', child of ' + fullName(mom) + ' and ' + pf.name); } }
  // funerals: tomorrow's service
  for (const f of S.funerals || []) if (!f.done && Math.floor(S.t / DAY) > f.day) { f.done = true; const p = P(f.pid); const n = f.att.length; const t = 'A service for ' + (p ? fullName(p) : 'a crew member') + ' was held in the ' + f.where + '. ' + (n ? n + ' came to say goodbye.' : 'Nobody came.'); story(t, [f.pid].concat(f.att.slice(0, 4)), 'tension'); log(t, 'life'); }
}
function scheduleFuneral(p) {
  if (!FM()) return; const F = FM().funeral, room = F.rooms.map(t => okRooms(t)[0]).find(Boolean); S.funerals = (S.funerals || []).filter(f => !f.done || S.t - f.day * DAY < DAY * 30);
  lifeEvent('funeral', [p.id], 'the funeral of ' + fullName(p));
  S.funerals.push({ pid: p.id, day: Math.floor(S.t / DAY) + 1, room: room ? room.uid : null, where: room ? D.room[room.type].label.toLowerCase() : 'airlock, committed to the stars', att: [] });
  for (const q of S.order.map(P).filter(x => x && x.state !== 'dead' && x.rel && x.rel[p.id])) { const r = q.rel[p.id], fam = ['spouse', 'family', 'dating'].includes(r.st) || (q.parents || []).includes(p.id) || (p.parents || []).includes(q.id);
    if (fam || r.a > 40) { const g = fam ? F.familyGrief : F.grief; moodlet(q, 'Grieving ' + p.name.first, g[0], g[1], p.id); plog(q, 'Lost ' + fullName(p) + '.'); } }
}
function mourner(p, pid) { const r = p.rel && p.rel[pid]; return !!r && (['family', 'spouse', 'dating', 'ex'].includes(r.st) || r.a > 40); }
/* ---------- stations (v0.29): one crew duty per working room plus specialists; every duty does something ---------- */
const STX = () => D.st;
function stationOfDuty(id) { return STX() && STX()._of[id]; }
function stationDuties(room) { const s = STX() && STX().stations[room]; return s ? [s.crew].concat(s.specialists) : []; }
function staffed(room) { const ds = stationDuties(room); return ds.length > 0 && working().some(p => ds.includes(p.duty)); }
const sp = id => out0(id);   // a specialist's own output: their skill in that job
const EF = id => (STX() && STX().effects[id]) || {};
function effAmt(id, key) { const e = EF(id), v = (e[key] || 0) * sp(id); return e.cap != null ? Math.min(e.cap, v) : v; }
function stationMorale(p) {
  if (!STX()) return 0; let m = 0;
  for (const id in STX().effects) { const e = STX().effects[id]; if (e.morale && sp(id) > 0) m += Math.min(e.cap || 99, e.morale * sp(id)); }
  if (p.morale < 45 && sp('counsel_crew') > 0) m += effAmt('counsel_crew', 'lowMorale');
  if (FM() && (p.children || []).some(id => P(id) && P(id).state !== 'dead' && ageOf(P(id)) < 6) && sp('run_creche') > 0) m += effAmt('run_creche', 'parentMorale');
  if ((p.moodlets || []).some(x => /^Grieving/.test(x.text)) && sp('memorial_keeper') > 0) m += 15 * effAmt('memorial_keeper', 'griefCut');
  return Math.min(10, m);
}
function stationDay() {
  if (!STX()) return;
  // chemist: medicine from organics
  if (sp('synth_medicine') > 0) { const e = EF('synth_medicine'), use = Math.min(S.res.organics || 0, e.organics * sp('synth_medicine')); if (use > 0) { S.res.organics -= use; S.res.medicine += use / e.organics * e.medicine; } }
  // ore and ice
  if (sp('refine_ore') > 0) { const c = (D.mrules.convert && D.mrules.convert.silicates) || { metals: 0.5 }, n = Math.min(S.res.silicates || 0, EF('refine_ore').ore * sp('refine_ore')); if (n > 0) { S.res.silicates -= n; for (const k in c) S.res[k] = (S.res[k] || 0) + n * c[k]; } }
  if (sp('process_ice') > 0) { const n = Math.min(S.res.ice || 0, EF('process_ice').ice * sp('process_ice')); if (n > 0) { S.res.ice -= n; S.res.water += n * 3; S.res.fuel += n * 0.25; } }
  // surgeon: the badly hurt heal faster
  if (sp('surgery_op') > 0) for (const p of awake()) if (p.health < 40) p.health = Math.min(100, p.health + EF('surgery_op').heal * sp('surgery_op'));
  // exposure tech: unsettled exposure fades
  if (sp('exposure_scan') > 0) { const f = effAmt('exposure_scan', 'fade'); for (const p of awake()) for (const t in p.exposure || {}) for (const z in p.exposure[t]) if (p.exposure[t][z] < 60) p.exposure[t][z] = Math.max(0, p.exposure[t][z] * (1 - f)); }
  // teaching, drills, mentoring
  if (sp('teach_class') > 0 && FM()) for (const k of working().concat(S.order.map(P).filter(q => q && q.state === 'active'))) { const a = ageOf(k); if (a >= 6 && a < 18 && k.act && k.act.id === 'school') { const sk = Object.keys(D.skill)[hstr(k.id + Math.floor(S.t / DAY / 30)) % Object.keys(D.skill).length]; gainXp(k, sk, EF('teach_class').kidXp * sp('teach_class')); } }
  if (sp('flight_drills') > 0) for (const p of working()) if ((p.skills.piloting || 0) > 0) gainXp(p, 'piloting', EF('flight_drills').xp * sp('flight_drills'));
  const tm = effAmt('mentor_trainee', 'trainMul') + effAmt('archivist', 'trainMul') + effAmt('sim_instructor', 'trainMul');
  if (tm > 0) for (const p of working()) if (p.duty === 'train' && p.trainSkill) gainXp(p, p.trainSkill, 1.2 * tm);
  // comms: language study creeps forward; signal analyst finds leads
  if (sp('comms_watch') > 0) for (const pid in S.peoples || {}) { const st = S.peoples[pid]; if (st.contact === 2 && st.lang < 100) { st.lang = Math.min(100, st.lang + EF('comms_watch').lang * sp('comms_watch') * 40 / D.pp.languages[D.ppl[pid].language].talk); if (st.lang >= 100) { st.contact = 3; log('The comms watch cracked enough of ' + D.ppl[pid].name + '’s language to really talk.', 'good'); } } }
  if (sp('decode_signal') > 0 && S.map && rand() < effAmt('decode_signal', 'leadChance')) { const L = newLead({ sys: S.map.here }, null); log('A signal analyst picked something out of the noise: ' + L.label + '. (Space → Missions → Leads)', 'good'); }
  // habitat keeper: alien crew without a proper home suffer less
  if (sp('habitat_keeper') > 0) for (const p of working()) if (isAlien(p) && !hasHome(p)) p.health = Math.min(100, p.health - (PC() ? PC().noHome.health : 0) * effAmt('habitat_keeper', 'alienHealth'));
}
/* ---------- crime, the brig and authority (v0.31): Humanaquarium's port, part 3 ---------- */
const CR = () => D.life && D.life.crime, AU = () => D.life && D.life.authority;
function rep() { S.rep = S.rep || { kind: 0, fair: 0 }; return S.rep; }
const repWord = () => { const r = rep(); return (r.kind > 25 ? 'kind' : r.kind < -25 ? 'harsh' : 'even-handed') + (r.fair > 25 ? ' and fair' : r.fair < -25 ? ' and arbitrary' : ''); };
function grudgeOf(p) { let g = null; for (const id in p.rel || {}) { const q = P(id); if (q && q.state === 'active' && p.rel[id].a < -30 && (!g || p.rel[id].a < g.a)) g = { q, a: p.rel[id].a }; } return g; }
function inBrig(p) { return p.brigUntil && p.brigUntil > S.t; }
function security() { return out0('security_patrol') + out0('guard_brig'); }
/* ---------- Gale credits (v0.56): wages, spending, debt, prices, and crew businesses (from Humanaquarium, ship-shaped) ---------- */
const ECO = () => (D.eco && D.eco.on && S.cfg.switches.economy !== false ? D.eco : null);
function econ() { const E = D.eco; if (!S.econ) S.econ = { treasury: E ? E.start.treasury : 0, printed: 0, price: 1, priceWeek: [1], biz: [], hist: [], nextBiz: 1, paid: 0, taxed: 0 }; return S.econ; }
function wallet(p) { if (p.cr == null) { const E = D.eco; p.cr = E ? E.start.wallet[0] + hstr(p.id + 'cr') % (E.start.wallet[1] - E.start.wallet[0]) : 0; } return p.cr; }
function moneySense(p) { return Math.round((100 - tr(p, 'impulse')) * 0.6 + (100 - tr(p, 'vice')) * 0.25 + tr(p, 'drive') * 0.15); }
function moneyHabit(p) { const m = moneySense(p); return m > 70 ? 'Careful with credits' : m > 55 ? 'Sensible with credits' : m > 40 ? 'Spends a bit freely' : m > 28 ? 'Lives day to day' : 'Credits burn a hole in their pocket'; }
function wagePolicy() { const f = councilFx().find(x => x.wagePolicy); return f ? f.wagePolicy : 'equal'; }
function taxRate() { if (S.station && STN()) { const v = stc().fees.biz; return (v != null ? v : (STN().bizTaxDefault != null ? STN().bizTaxDefault : 10)) / 100; } const f = councilFx().find(x => x.taxRate != null); return f ? f.taxRate : 0.1; }
function isHead(p) { return !!(p.lead || councilSeatOf(p.id) || p.isCaptain || (S.council && Object.values(S.council.seats || {}).includes(p.id))); }
function wageOf(p) {
  const E = ECO(); if (!E || !['active'].includes(p.state) || inBrig(p) || (FM() && ageOf(p) < 16)) return 0; const W = E.wages, pol = wagePolicy();
  if (!p.duty) return W.stipend; if (p.duty === 'train') return W.trainee;
  if (pol === 'skill') { const sk = D.duty[p.duty] && D.duty[p.duty].skill; return Math.round(W.skillBase + W.skillPer * (sk ? effSkill(p, sk) : 1)); }
  if (pol === 'rank') return Math.round(W.rankBase * (isHead(p) ? W.rankMul : 1));
  return W.equal;
}
const credFmt = v => (v < 0 ? '−' : '') + '₲' + Math.abs(Math.round(v));
function bizKind(id) { return ECO() && ECO().business.kinds.find(k => k.id === id); }
function bizSkill(p, k) { return D.skill[k.skill] ? effSkill(p, k.skill) * 20 : tr(p, k.skill); }
function openBizIn(room) { return econ().biz.filter(b => b.open && b.room === room.uid); }
function bizSlots(room) { const E = ECO(); return E ? (E.business.slotsPerRoom[room.type] || 0) : 0; }
function bizName(k, p) { const n = k.names[hstr(p.id + k.id) % k.names.length]; return n.replace('{last}', p.name.last).replace('{first}', p.name.first); }
function canOpenBiz(pid, kindId, roomUid) {
  const E = ECO(); if (!E) return 'The economy is switched off.'; const p = P(pid), k = bizKind(kindId), r = S.rooms.find(q => q.uid === roomUid);
  if (!p || p.state !== 'active') return 'They need to be on their feet.'; if (FM() && ageOf(p) < 18) return 'Only adults run businesses.';
  if (!k) return 'Pick a kind of business.'; if (!r || !r.built) return 'Pick a room.'; if (!k.rooms.includes(r.type)) return k.label + ' can’t go in a ' + D.room[r.type].label.toLowerCase() + '.';
  if (openBizIn(r).length >= bizSlots(r)) return 'No free stall space in that room.';
  if (econ().biz.some(b => b.open && b.owner === pid)) return 'They already run a business.';
  const cost = Math.round(E.business.startCost * econ().price); if (wallet(p) < cost) return 'They need ' + credFmt(cost) + ' to start (they have ' + credFmt(wallet(p)) + ').';
  return '';
}
/* v0.92: deals. Who pays the start-up: the owner ('self'), the ship's treasury ('ship') or the captain's own wallet ('captain').
   A backer takes a share of what the owner draws. Company businesses (pid 'ship') belong to the ship outright. */
const BK = () => ECO() && ECO().business.backing;
function bizFair(pid, share) {   // how a crew member takes an offer: 'glad', 'grudging' or 'no'
  const B = BK(), p = P(pid); if (!B || !p) return { fair: 0.3, verdict: 'glad', text: '' }; share = Math.max(0, Math.min(0.95, +share || 0));
  const fair = Math.round((B.fairBase + (wallet(p) < B.poorUnder * econ().price ? B.poorBonus : 0) - (tr(p, 'ambition') - 50) / 50 * B.ambitionCut) * 100) / 100;
  const verdict = share <= fair ? 'glad' : share <= fair + B.refuseOver ? 'grudging' : 'no';
  return { fair, verdict, text: verdict === 'glad' ? fullName(p) + ' thinks that’s fair.' : verdict === 'grudging' ? fullName(p) + ' would take it, but resent it (fair to them is about ' + Math.round(fair * 100) + '%).' : fullName(p) + ' would turn it down (fair to them is about ' + Math.round(fair * 100) + '%).' };
}
function dealPayer(by) { if (by === 'ship') return { have: econ().treasury, label: 'the treasury', pay: n => { econ().treasury -= n; } }; if (by === 'captain') { const c = S.captain && P(S.captain); return c ? { have: wallet(c), label: 'your own wallet', pay: n => { c.cr -= n; } } : null; } return null; }
function canDealBiz(pid, kindId, roomUid, deal) {
  const E = ECO(); if (!E) return 'The economy is switched off.'; deal = deal || {}; const cost = Math.round(E.business.startCost * econ().price);
  if (pid === 'ship') { const k = bizKind(kindId), r = S.rooms.find(q => q.uid === roomUid); if (!k) return 'Pick a kind of business.'; if (!r || !r.built) return 'Pick a room.'; if (!k.rooms.includes(r.type)) return k.label + ' can’t go in a ' + D.room[r.type].label.toLowerCase() + '.'; if (openBizIn(r).length >= bizSlots(r)) return 'No free stall space in that room.'; if (econ().treasury < cost) return 'The treasury needs ' + credFmt(cost) + '.'; return ''; }
  if (!deal.by || deal.by === 'self') return canOpenBiz(pid, kindId, roomUid);
  const py = dealPayer(deal.by); if (!py) return 'Nobody to pay for it.'; if (py.have < cost) return 'It costs ' + credFmt(cost) + ' to start; ' + py.label + ' has ' + credFmt(py.have) + '.';
  const p = P(pid); if (p && p.isCaptain && deal.by === 'captain') { const w0 = p.cr; p.cr = Math.max(p.cr, cost); const w = canOpenBiz(pid, kindId, roomUid); p.cr = w0; return w; }
  const w0 = p ? p.cr : 0; if (p) p.cr = Math.max(p.cr || 0, cost); const why = canOpenBiz(pid, kindId, roomUid); if (p) p.cr = w0; if (why) return why;
  if (bizFair(pid, deal.share).verdict === 'no') return bizFair(pid, deal.share).text; return '';
}
function dealBiz(pid, kindId, roomUid, deal) {
  const why = canDealBiz(pid, kindId, roomUid, deal); if (why) return why; deal = deal || {}; const E = ECO(), G = econ(), k = bizKind(kindId), r = S.rooms.find(q => q.uid === roomUid), cost = Math.round(E.business.startCost * G.price);
  if (pid === 'ship') { G.treasury -= cost; const nm = k.names[hstr('ship' + k.id + G.nextBiz) % k.names.length].replace('{last}', bareShip(S.shipName)).replace('{first}', bareShip(S.shipName));
    G.biz.push({ id: G.nextBiz++, kind: k.id, name: nm, owner: 'ship', ship: true, company: true, room: r.uid, cash: 0, open: true, since: Math.floor(S.t / DAY), luck: 0.85 + rand() * 0.3, fail: 0, today: 0, life: 0, lifeRev: 0, helpers: [], best: 0, days: 0 });
    log('The ship opened ' + nm + ' in the ' + D.room[r.type].label.toLowerCase() + '. Its takings go to the treasury.', 'good'); return ''; }
  if (!deal.by || deal.by === 'self') return openBiz(pid, kindId, roomUid);
  const p = P(pid), py = dealPayer(deal.by), share = p.isCaptain && deal.by === 'captain' ? 0 : Math.max(0, Math.min(0.95, +deal.share || 0)), fair = bizFair(pid, share);
  py.pay(cost); p.cr = wallet(p) + cost; const e = openBiz(pid, kindId, roomUid); if (e) { p.cr -= cost; py.pay(-cost); return e; }
  const b = G.biz[G.biz.length - 1]; if (share > 0) { b.backer = deal.by; b.share = share; }
  if (share > 0) { const B = BK(); if (fair.verdict === 'grudging') moodlet(p, 'An unfair business deal', B.unfairMood, B.unfairDays); else moodlet(p, 'Backed by ' + (deal.by === 'ship' ? 'the ship' : 'the captain'), B.happyMood, 5);
    log((deal.by === 'ship' ? 'The ship' : 'The captain') + ' backed ' + b.name + ' for ' + Math.round(share * 100) + '% of what ' + fullName(p) + ' takes home.' + (fair.verdict === 'grudging' ? ' ' + p.name.first + ' isn’t happy about the terms.' : ''), fair.verdict === 'grudging' ? 'alert' : 'info'); }
  return '';
}
function backerCut(b, d) {   // a backer's share of an owner's draw
  if (!b.backer || !b.share || d <= 0) return d; const cut = Math.round(d * b.share); if (b.backer === 'ship') econ().treasury += cut; else if (b.backer === 'captain') { const c = S.captain && P(S.captain); if (c) c.cr = wallet(c) + cut; } b.paidBack = (b.paidBack || 0) + cut; return d - cut;
}
function openBiz(pid, kindId, roomUid, quiet) {
  const why = canOpenBiz(pid, kindId, roomUid); if (why) return why; const E = ECO(), G = econ(), p = P(pid), k = bizKind(kindId), r = S.rooms.find(q => q.uid === roomUid);
  const cost = Math.round(E.business.startCost * G.price); p.cr -= cost;
  const b = { id: G.nextBiz++, kind: k.id, name: bizName(k, p), owner: pid, room: r.uid, cash: cost, open: true, since: Math.floor(S.t / DAY), luck: 0.85 + rand() * 0.3, fail: 0, today: 0, life: 0, lifeRev: 0, helpers: [], best: 0, days: 0 };
  G.biz.push(b); plog(p, 'Opened ' + b.name + '.'); moodlet(p, 'Opened a business', 8, 3);
  log(E.business.lines.open.replace('{name}', fullName(p)).replace('{biz}', b.name).replace('{room}', D.room[r.type].label.toLowerCase()), 'good'); return '';
}
function closeBiz(id, how) {
  const E = ECO(), G = econ(), b = G.biz.find(x => x.id === id); if (!b || !b.open) return 'Not open.'; const p = P(b.owner), L = E.business.lines;
  if (how === 'nationalize') { b.owner = 'ship'; b.ship = true; if (p) { moodlet(p, 'The ship took my business', -12, 10); plog(p, 'Lost ' + b.name + ' to the ship.'); } S.trust = clamp(S.trust - 1, 0, 100); log(L.nationalize.replace('{biz}', b.name).replace('{name}', p ? fullName(p) : 'The owner'), 'alert'); return ''; }
  b.open = false; b.closed = Math.floor(S.t / DAY); if (p && b.cash > 0) p.cr += backerCut(b, b.cash); b.cash = 0;
  if (how === 'order') { if (p) moodlet(p, 'The captain closed my business', -8, 7); log(L.shut.replace('{biz}', b.name), 'alert'); }
  else { if (p) { moodlet(p, 'My business failed', -10, 7); plog(p, b.name + ' closed.'); } log(L.close.replace('{biz}', b.name).replace('{name}', p ? fullName(p) : 'The owner').replace('{days}', b.days), 'bad'); }
  return '';
}
function econDay() {
  const E = ECO(); if (!E) return; const G = econ(), B = E.business, today = Math.floor(S.t / DAY), aw = working().filter(p => p.state === 'active');
  let paid = 0, printed = 0, taxed = 0;
  // wages
  for (const p of aw) { wallet(p); const w = wageOf(p); if (!w) continue; let get = w; if (p.cr < 0) { const rep = Math.min(-p.cr, w * E.wages.debtRepay); p.cr += rep; get -= rep; G.treasury += rep; } p.cr += get; paid += w; G.treasury -= w; }
  if (G.treasury < 0) { printed = -G.treasury; G.printed += printed; G.treasury = 0; }
  // spending: treats, hobbies, gifts — at crew businesses where there are any, the ship's galley and lounge otherwise
  const open = G.biz.filter(b => b.open); for (const b of open) { b.today = 0; b.rev = 0; b.cover = bizCoverDay(b); } workMoods();
  const supply = (k, n) => { for (const r in k.supplies || {}) S.res[r] = Math.max(0, (S.res[r] || 0) - k.supplies[r] * n); };
  for (const p of aw) {
    if (FM() && ageOf(p) < 14) continue; const ref = E.wages.equal * G.price, buys = (rand() < E.spend.chance ? 1 : 0) + (rand() < E.spend.second ? 1 : 0) + (p.cr > ref * 5 ? 1 : 0) + (p.cr > ref * 12 ? 1 : 0);   // the better off spend more
    for (let i = 0; i < buys; i++) {
      const cats = E.spend.categories.map(c => [c, tr(p, c.trait) + 10]); let t = rand() * cats.reduce((a, c) => a + c[1], 0), C = cats[0][0]; for (const [c, w] of cats) { t -= w; if (t <= 0) { C = c; break; } }
      const price = Math.round(C.price * G.price), room = p.cr - price, floor = moneySense(p) > 55 ? price * 2 : moneySense(p) > 35 ? 0 : -E.debt.limit;
      if (room < floor) continue;
      const shops = open.filter(b => bizKind(b.kind).cat === C.id);   // no crew business for it? the ship's stores sell it, and the credits go back to the treasury
      p.cr -= price;
      if (shops.length) { const w = shops.map(b => (0.5 + bizSkill(P(b.mgr) || P(b.owner) || p, bizKind(b.kind)) / 100) * b.luck * (p.rel && p.rel[b.owner] && p.rel[b.owner].a > 20 ? 1.4 : 1)); let u = rand() * w.reduce((a, x) => a + x, 0), pick = shops[0]; for (let j = 0; j < shops.length; j++) { u -= w[j]; if (u <= 0) { pick = shops[j]; break; } }
        if (HRS() && bizTakeMul(pick) < 1 && rand() > bizTakeMul(pick)) { G.treasury += price; continue; }   // v0.100: nobody at the counter: they bought it from the ship's stores instead
        pick.today++; pick.rev += price; const tx = Math.round(price * taxRate()); pick.cash += price - tx; G.treasury += tx; taxed += tx; const k = bizKind(pick.kind); supply(k, 1); pick.cash -= k.supplyCost; G.treasury += k.supplyCost; }
      else if (C.gift) { const fr = Object.entries(p.rel || {}).filter(([id, r]) => P(id) && P(id).state === 'active' && r.a > 30).sort((a, b) => b[1].a - a[1].a)[0]; if (!fr) { p.cr += price; continue; } const q = P(fr[0]); G.treasury += price; relOf(q, p).a = Math.min(100, relOf(q, p).a + 3); relOf(p, q).a = Math.min(100, relOf(p, q).a + 1); moodlet(q, 'Got a gift from ' + p.name.first, 3, 2, p.id); }
      else G.treasury += price;
      moodlet(p, 'Bought ' + C.label, C.mood, 1); if (C.xp && D.duty[p.duty]) gainXp(p, D.duty[p.duty].skill, C.xp);
    }
    if (p.cr < 0) moodlet(p, 'In debt', E.debt.mood, 1); else p.moodlets = (p.moodlets || []).filter(m => m.text !== 'In debt');
  }
  { const vis = (S.guests || []).length; if (vis && open.length) for (let i = 0; i < vis; i++) {   // v0.98: visitors, tenants' staff and teams shop too: outside money, more takings, more tax
    if (rand() >= E.spend.chance) continue; const C = E.spend.categories[Math.floor(rand() * E.spend.categories.length)], shops = open.filter(b => bizKind(b.kind).cat === C.id); if (!shops.length) continue;
    const pick = shops[Math.floor(rand() * shops.length)], price = Math.round(C.price * G.price), tx = Math.round(price * taxRate()); if (HRS() && bizTakeMul(pick) < 1 && rand() > bizTakeMul(pick)) continue; pick.today++; pick.rev += price; pick.cash += price - tx; G.treasury += tx; taxed += tx; const k = bizKind(pick.kind); supply(k, 1); pick.cash -= k.supplyCost; G.treasury += k.supplyCost; } }
  // businesses: pay helpers, owners take a draw, losers close, the busy hire
  for (const b of open) {
    const k = bizKind(b.kind), own = P(b.owner); b.days++; b.life += b.today; b.lifeRev += b.rev; if (b.rev > b.best) { b.best = b.rev; b.bestDay = today; }
    b.hist = (b.hist || []).concat([b.rev]).slice(-30);
    b.helpers = b.helpers.filter(id => P(id) && P(id).state === 'active'); for (const id of b.helpers) { b.cash -= B.helperWage; P(id).cr = wallet(P(id)) + B.helperWage; }
    if (b.ship) { if (b.cash > 0) { G.treasury += b.cash; b.cash = 0; } continue; }
    if (!own || own.state === 'dead' || own.state === 'departed') { closeBiz(b.id, 'fail'); continue; }
    if (b.cash > B.drawAbove) { const d = Math.round((b.cash - B.drawAbove) * B.drawShare); b.cash -= d; own.cr = wallet(own) + backerCut(b, d); }
    b.fail = b.cash < 0 ? b.fail + 1 : 0; if (b.fail >= B.failDays) { closeBiz(b.id, 'fail'); continue; }
    if (b.today >= B.helperAt && b.helpers.length < 2) { const h = aw.filter(q => q.id !== b.owner && wallet(q) < 60 && !G.biz.some(z => z.open && z.helpers.includes(q.id)) && !(FM() && ageOf(q) < 16)).sort((x, y) => wallet(x) - wallet(y))[0];
      if (h) { b.helpers.push(h.id); log(B.lines.hire.replace('{biz}', b.name).replace('{name}', fullName(h)), 'info'); } }
  }
  // new ventures: ambitious people with savings and a free stall
  if (rand() < B.openChance) {
    const rooms = S.rooms.filter(r => r.built && bizSlots(r) > openBizIn(r).length && isLinked(r));
    const who = aw.filter(p => tr(p, 'ambition') >= B.minAmbition && wallet(p) >= B.minSavings * G.price && !G.biz.some(b => b.open && b.owner === p.id) && !p.isCaptain && !(FM() && ageOf(p) < 18));
    if (rooms.length && who.length) { const p = who.sort((a, b) => tr(b, 'ambition') + wallet(b) / 10 - tr(a, 'ambition') - wallet(a) / 10)[0];
      const opts = []; for (const k of B.kinds) for (const r of rooms) if (k.rooms.includes(r.type)) opts.push([k, r, bizSkill(p, k) + 20 - open.filter(b => b.kind === k.id).length * 25]);
      opts.sort((a, b) => b[2] - a[2]); if (opts.length) openBiz(p.id, opts[0][0].id, opts[0][1].uid); }
  }
  // prices: printing to make payroll pushes them up; they settle back slowly
  const H30 = (G.hist || []).slice(-29), pr30 = H30.reduce((a, h) => a + h.printed, 0) + printed, pd30 = H30.reduce((a, h) => a + h.paid, 0) + paid;
  const target = 1 + E.prices.printInflation * pr30 / Math.max(1, pd30); G.price = Math.round(Math.max(1, G.price + (target - G.price) * (target > G.price ? 0.25 : E.prices.settleBack * 25)) * 1000) / 1000;   // printing to cover payroll pushes prices up; they settle back slowly
  G.priceWeek = (G.priceWeek || []).concat([G.price]).slice(-7);
  if (G.price > G.priceWeek[0] * (1 + E.prices.upAlarm) && !(G.alarmDay > today - 7)) { G.alarmDay = today; log(B.lines.inflation, 'alert'); for (const p of aw) moodlet(p, 'Prices are up', -3, 3); }
  G.paid = paid; G.taxed = taxed; G.printedToday = printed;
  G.hist = (G.hist || []).concat([{ day: today, treasury: Math.round(G.treasury), paid, taxed, printed: Math.round(printed), price: G.price, biz: G.biz.filter(b => b.open).length }]).slice(-30);
}
function econReport() {
  const G = econ(), live = S.order.map(P).filter(p => p && p.state !== 'dead' && p.cr != null);
  const total = live.reduce((a, p) => a + p.cr, 0), debt = live.filter(p => p.cr < 0);
  return { treasury: G.treasury, price: G.price, printed: G.printed, paid: G.paid || 0, taxed: G.taxed || 0, inCirc: Math.round(total), debtors: debt.length, debt: Math.round(debt.reduce((a, p) => a - p.cr, 0)), biz: G.biz, hist: G.hist || [], policy: wagePolicy(), tax: taxRate(),
    richest: live.slice().sort((a, b) => b.cr - a.cr).slice(0, 5).map(p => p.id), poorest: live.slice().sort((a, b) => a.cr - b.cr).slice(0, 5).map(p => p.id) };
}
function bizOf(pid) { return S.econ ? S.econ.biz.find(b => b.open && (b.owner === pid || b.helpers.includes(pid))) : null; }
function crimeDay() {
  const C = CR(); if (!C || !LIFEON() || S.cfg.switches.crime === false) return; const day = Math.floor(S.t / DAY);
  for (const p of working()) {
    if (p.isCaptain || inBrig(p) || (FM() && ageOf(p) < C.minAge) || day - (p.lastCrime || -99) < C.cooldownDays) continue;
    const g = grudgeOf(p), pr = (p.orders && (p.orders.curfew || p.orders.confine) ? -15 : 0) + (ECO() && p.cr < 0 ? Math.min(ECO().crime.debtCap, -p.cr * ECO().crime.debtPressure) : 0) + (45 - p.morale) * 0.4 + (tr(p, 'impulse') - 50) / 5 + (tr(p, 'vice') - 50) / 8 + (50 - tr(p, 'kindness')) / 5 + (g ? -g.a / 6 : 0) + (p.latrinesUntil > S.t ? -10 : 0) - security() * 3 - (rep().kind < -25 ? 6 : 0);
    if (pr < -15 || rand() > Math.min(C.cap, C.base * Math.exp(pr / C.scale)) * cMul('crimeMul')) continue;
    const opts = C.kinds.map(k => ({ k, w: k.w === 'grudge' ? (g ? 3 : 0) : k.w === 'temper' ? (g && tr(p, 'impulse') > 60 ? 2 : 0) : k.w === 'vice' ? tr(p, 'vice') / 30 : 1 })).filter(o => o.w > 0);
    const tot = opts.reduce((a, o) => a + o.w, 0); let r = rand() * tot, K = opts[0].k; for (const o of opts) { r -= o.w; if (r <= 0) { K = o.k; break; } }
    p.lastCrime = day; const victim = (K.id === 'assault' || K.id === 'harassment' || K.id === 'vandalism') && g ? g.q : null; let what = fullName(p) + ' ' + K.label + (victim && K.id !== 'vandalism' ? ' ' + fullName(victim) : '');
    if (K.take) for (const k in K.take) if ((S.res[k] || 0) > C.theftFloor) S.res[k] -= K.take[k];   // small, and never from a store that's nearly empty
    if (K.damage) { const rm = (victim && homeRoom(victim)) || S.rooms.filter(x => x.built)[Math.floor(rand() * S.rooms.filter(x => x.built).length)]; if (rm) { rm.cond = Math.max(0, rm.cond - K.damage); what += ' (the ' + D.room[rm.type].label.toLowerCase() + ')'; } }
    if (K.hurt && victim) { victim.health = Math.max(5, victim.health - K.hurt); moodlet(victim, 'Attacked by ' + p.name.first, -20, 5, p.id); relOf(victim, p).a -= 30; kinFeud(victim, p); }
    if (victim && p.wrongedBy === victim.id) { what += ' (payback, people say, for what ' + victim.name.first + ' did to them)'; delete p.wrongedBy; } if (victim && (K.hurt || K.mood)) victim.wrongedBy = p.id;
    if (K.mood && victim) { moodlet(victim, 'Harassed by ' + p.name.first, K.mood, 4, p.id); relOf(victim, p).a -= 15; }
    const D2 = C.detect, caught = rand() < Math.min(D2.cap, D2.base + D2.perSecurity * security());
    plog(p, (caught ? 'Got caught: ' : 'Got away with it: ') + what.replace(fullName(p) + ' ', '') + '.');
    if (caught) { S.cases = S.cases || []; S.cases.push({ id: 'case' + S.uid++, pid: p.id, kind: K.id, text: what, victim: victim ? victim.id : null, t: S.t }); log('Security caught it: ' + what + '. The case is waiting for the captain. (Crew → Cases)', 'bad'); story(what + '.', [p.id].concat(victim ? [victim.id] : []), 'tension'); }
    else if (victim || K.take || K.damage) { (S.unsolved = S.unsolved || []).push({ id: 'u' + S.uid++, pid: p.id, kind: K.id, text: what, victim: victim ? victim.id : null, t: S.t }); }
    if (!caught && (victim || K.take || K.damage)) log('Something happened aboard: ' + (K.take ? 'supplies went missing from the stores' : K.damage ? 'a room was smashed up' : 'someone was ' + (K.id === 'assault' ? 'attacked' : 'harassed')) + '. Nobody saw who.', 'bad');
  }
  // the brig: release, escapes; latrines end
  const brigs = okR('brig'), guards = out0('guard_brig');
  for (const p of S.order.map(P).filter(q => q && q.brigUntil)) {
    if (S.t >= p.brigUntil) { p.brigUntil = 0; log(fullName(p) + ' was released from the brig.', 'info'); continue; }
    if (!brigs.length || (!guards && rand() < C.escapeChance)) { p.brigUntil = 0; moodlet(p, 'Broke out of the brig', 10, 2); log(fullName(p) + (brigs.length ? ' slipped out of the unguarded brig.' : ' walked out: there is no working brig.'), 'bad'); }
  }
  closeDay(); investigateDay(); habitsDay();
  // offline: the steward sentences by the default
  if (S.offlineRun) for (const c of (S.cases || []).slice()) sentence(c.id, stewardSentence(C.stewardSentence), true);
}
function crowdReacts(p, harsh, deserved, what) {   // every crew member weighs the captain's act by their own personality
  const R = rep(); R.kind = clamp(R.kind - harsh * 6 + (harsh <= 0 ? 4 : 0), -100, 100); R.fair = clamp(R.fair + (deserved ? 3 : harsh > 0 ? -6 : 1), -100, 100);
  let up = 0, down = 0;
  for (const q of working()) { if (q === p || q.isCaptain) continue;
    const likes = harsh > 0 ? (deserved ? (tr(q, 'ambition') + (100 - tr(q, 'kindness'))) / 2 + 15 : (100 - tr(q, 'kindness')) - 15) : tr(q, 'kindness') + (deserved ? -20 : 10);
    const v = (likes - 50) / 12; if (Math.abs(v) < 1) continue; moodlet(q, (v > 0 ? 'Approves of the captain' : 'Resents the captain') + ': ' + what, Math.round(clamp(v, -4, 4)), 2); if (v > 0) up++; else down++; }
  return { up, down };
}
function sentence(caseId, sid, steward) {
  const C = CR(), c = (S.cases || []).find(x => x.id === caseId); if (!c) return 'No such case.'; const s = C.sentences.find(x => x.id === sid); if (!s) return 'Unknown sentence.';
  const p = P(c.pid); if (!p || p.state === 'dead') { S.cases = S.cases.filter(x => x !== c); return ''; }
  if (s.needs && !okR(s.needs).length) return 'Needs a working ' + D.room[s.needs].label.toLowerCase() + '.';
  if (sid === 'latrines') { p.latrinesUntil = S.t + s.days * DAY; moodlet(p, 'Latrine duty', s.mood, s.days); }
  if (sid === 'demote') { p.duty = null; delete p.lock; }
  if (sid === 'brig') { p.brigUntil = S.t + s.days * DAY; p.duty = null; moodlet(p, 'In the brig', -20, s.days); }
  if (sid === 'cryo') { p.state = 'asleep'; p.duty = null; p.revivalDays = 1; if (S.heir === p.id) S.heir = null; }
  (p.record = p.record || []).push({ t: S.t, crime: c.kind, text: c.text, sentence: s.label });
  if (['brig', 'latrines', 'demote', 'cryo'].includes(sid)) hardship(p, sid, !steward);
  S.cases = S.cases.filter(x => x !== c);
  const r = crowdReacts(p, s.harsh, true, s.label.toLowerCase());
  log((steward ? 'The steward ruled on ' : 'The captain ruled on ') + fullName(p) + ': ' + s.label.toLowerCase() + '. ' + (r.up || r.down ? r.up + ' approve, ' + r.down + ' grumble.' : ''), 'info');
  return '';
}
function capBusy() { return S.capBusyUntil && S.capBusyUntil > S.t ? Math.ceil((S.capBusyUntil - S.t) / 60) : 0; }
/* ---------- the captain's personal orders and spending (v0.63): no case, no record, just the captain's prerogative.
   Each order lasts the days you pick; how people take it depends on who they are and how often you lean on them. ---------- */
const OR = () => D.life && D.life.orders;
function ordersOf(p) { const day = Math.floor(S.t / DAY), o = p.orders || {}; for (const k in o) if (o[k].until && o[k].until <= day) delete o[k]; return o; }
function pMul(p) { const o = p.orders; if (!o) return 1; const day = Math.floor(S.t / DAY), on = k => o[k] && (!o[k].until || o[k].until > day); return on('confine') ? 0 : on('double') ? OR().double.work : on('light') ? OR().light.work : 1; }
function giveOrder(pid, kind, days, extra) {
  const R = OR(); if (!R) return 'Not available.'; const p = P(pid), cap = S.captain && P(S.captain), day = Math.floor(S.t / DAY), d = R[kind]; if (!d) return 'Unknown order.';
  if (!p || !['active', 'reviving'].includes(p.state) || p.isCaptain) return 'They need to be aboard and on their feet (not the captain).';
  if (!cap || cap.state !== 'active') return 'The captain is not aboard.';
  days = Math.max(1, Math.min(30, Math.floor(days || d.days || 3))); p.orders = ordersOf(p); const lean = (p.leanedOn || 0);
  if (d.cost) { const w = afford(d.cost); if (w) return w; pay(d.cost); }
  if (d.credits) { const amt = Math.round((extra && extra.amount) || d.credits) ; if (kind === 'gift') { if (wallet(cap) < amt) return 'You have ' + credFmt(wallet(cap)) + ' of your own.'; cap.cr -= amt; } else { if (econ().treasury < amt) return 'The treasury has ' + credFmt(econ().treasury) + '.'; econ().treasury -= amt; } p.cr = wallet(p) + amt; }
  const nm = fullName(p), say = t => log('Captain: ' + t, 'info');
  switch (kind) {
    case 'double': case 'light': delete p.orders.double; delete p.orders.light; p.orders[kind] = { until: day + days, since: day }; if (kind === 'double') p.leanedOn = lean + 1; say((kind === 'double' ? 'Double shifts for ' : 'Light duty for ') + nm + ', ' + days + ' days.'); break;
    case 'extra': case 'short': delete p.orders.extra; delete p.orders.short; p.orders[kind] = { until: day + days }; if (kind === 'short') p.leanedOn = lean + 1; say((kind === 'extra' ? 'Extra rations for ' : 'Short rations for ') + nm + ', ' + days + ' days.'); break;
    case 'confine': p.orders.confine = { until: day + days }; p.leanedOn = lean + 1; moodlet(p, 'Confined to quarters', d.mood, days); say(nm + ' is confined to quarters for ' + days + ' days.'); break;
    case 'curfew': p.orders.curfew = { until: day + days }; moodlet(p, 'Under curfew', d.mood, days); say('A curfew for ' + nm + ', ' + days + ' days.'); break;
    case 'praise': moodlet(p, 'Praised by the captain in front of everyone', d.mood + (tr(p, 'social') > 60 ? 2 : 0), 4, cap.id); for (const q of working()) if (q !== p && !q.isCaptain) relOf(q, p).a = Math.min(100, relOf(q, p).a + 2); relOf(p, cap).a += 6; say(nm + ' was praised in front of the crew.'); break;
    case 'berate': { const driven = tr(p, 'drive') > 60; moodlet(p, 'Berated by the captain in public', d.mood, 4, cap.id); relOf(p, cap).a -= driven ? 4 : 12; if (driven) p.orders.fired = { until: day + 3 }; p.leanedOn = lean + 1; const r = crowdReacts(p, 1, (p.record || []).length > 0, 'a public dressing-down'); say(nm + ' was berated in front of the crew.' + (driven ? ' They took it as a challenge.' : '') + ' ' + r.up + ' approve, ' + r.down + ' grumble.'); break; }
    case 'promote': { if (p.lead) return 'They already lead their department.'; const dep = (D.duty[p.duty] || {}).dept || p.dept || 'general'; for (const q of S.order.map(P)) if (q && q.lead === dep && q !== p) { delete q.lead; moodlet(q, 'Replaced as department lead', -8, 5); } p.lead = dep; moodlet(p, 'Promoted by the captain', d.mood, 6, cap.id); relOf(p, cap).a += 8; plog(p, 'Promoted to lead their department.'); say(nm + ' now leads their department.'); break; }
    case 'demote': { if (!p.lead) return 'They don’t lead anything.'; delete p.lead; moodlet(p, 'Demoted by the captain', d.mood, 8, cap.id); relOf(p, cap).a -= 14; plog(p, 'Demoted.'); say(nm + ' was demoted.'); break; }
    case 'aide': { const was = S.aide && P(S.aide); if (was && was !== p) { moodlet(was, 'No longer the captain’s aide', -4, 3); } S.aide = p.id; moodlet(p, 'The captain’s aide', d.mood, 6, cap.id); say(nm + ' is now the captain’s aide.'); break; }
    case 'mentor': { const q = extra && P(extra.other); if (!q || q === p || q.state !== 'active') return 'Pick someone to learn from.'; p.orders.mentor = { until: day + days, by: q.id }; for (const [x, y] of [[p, q], [q, p]]) { const r = relOf(x, y); r.f = clamp((r.f || 0) + 8, 0, 100); } say(fullName(q) + ' will mentor ' + nm + ' for ' + days + ' days.'); break; }
    case 'talk': { moodlet(p, 'A private talk with the captain', d.mood, 3, cap.id); relOf(p, cap).a += 8; relOf(cap, p).a += 4; S.capBusyUntil = S.t + Math.round(AU().busyMinutes * (S.aide && P(S.aide) && P(S.aide).state === 'active' ? 0.5 : 1)); say('The captain had a private talk with ' + nm + '.'); break; }
    case 'gift': case 'bonus': moodlet(p, kind === 'gift' ? 'A gift from the captain' : 'A bonus from the captain', d.mood, 3, cap.id); relOf(p, cap).a += 6; if (kind === 'bonus' && !(p.record || []).length) { /* deserved enough */ } say((kind === 'gift' ? 'The captain gave ' : 'A bonus of ' + credFmt(Math.round((extra && extra.amount) || d.credits)) + ' for ') + nm + (kind === 'gift' ? ' a gift.' : '.')); break;
    case 'dayoff': for (const n in p.needs || {}) p.needs[n] = 95; p.leaveUntil = S.t + DAY; moodlet(p, 'A day off from the captain', d.mood, 2, cap.id); say(nm + ' has the day off.'); break;
    case 'pardon': { const had = !!(p.brigUntil || Object.keys(p.orders).some(k => ['confine', 'curfew', 'short', 'double'].includes(k)) || p.latrinesUntil); if (!had) return 'Nothing to pardon.'; p.brigUntil = 0; p.latrinesUntil = 0; for (const k of ['confine', 'curfew', 'short', 'double']) delete p.orders[k]; moodlet(p, 'Pardoned by the captain', d.mood, 4, cap.id); relOf(p, cap).a += 10; say(nm + ' was pardoned.'); break; }
  }
  if (d.reaction && p.leanedOn >= OR().grudgeAfter) { relOf(p, cap).a -= 6; if (p.leanedOn === OR().grudgeAfter) plog(p, 'Feels the captain keeps leaning on them.'); }
  return '';
}
function ordersDay() {
  const R = OR(); if (!R) return; const day = Math.floor(S.t / DAY);
  for (const p of working()) { const o = ordersOf(p); if (!Object.keys(o).length) continue;
    if (o.double) { const n = day - (o.double.since || day); p.health = Math.max(20, p.health - R.double.health); if (n >= R.double.graceDays) moodlet(p, 'Worked to the bone', tr(p, 'drive') > 65 ? -1 : R.double.mood, 1); }
    if (o.light) { p.health = Math.min(100, p.health + R.light.health); moodlet(p, 'On light duty', R.light.mood, 1); }
    if (o.extra) { moodlet(p, 'Extra rations', R.extra.mood, 1); S.res.food = Math.max(0, S.res.food - R.extra.food); }
    if (o.short) { moodlet(p, 'Short rations', R.short.mood, 1); S.res.food += R.short.food; }
    if (o.mentor) { const q = P(o.mentor.by); if (q && q.state === 'active') { const sk = Object.entries(q.skills || {}).sort((a, b) => b[1] - a[1])[0]; if (sk) gainXp(p, sk[0], R.mentor.xp); } }
  }
  if (S.aide && (!P(S.aide) || !['active', 'reviving', 'mission', 'leave'].includes(P(S.aide).state))) S.aide = null;
  for (const p of S.order.map(P)) if (p && p.leanedOn && day % 10 === 0) p.leanedOn = Math.max(0, p.leanedOn - 1);
}
/* spending the treasury: traders and hired specialists */
function traderHere() { if (S.map.trip) return null; const ppl = Object.keys(S.peoples || {}).find(pid => S.peoples[pid].contact === 2 && D.ppl[pid] && peopleHere(pid) && (S.peoples[pid].attitude || 0) > -30); const col = (S.colonies || []).find(c => c.sys === S.map.here && !(c.indep && c.indep.stance === 'hostile') && c.buildings.some(b => b.built && b.type === 'market')); return ppl ? { kind: 'people', id: ppl, name: D.ppl[ppl].name } : col ? { kind: 'colony', id: col.id, name: col.name } : null; }
function tradePrice(res) { const T = OR().trade; return Math.ceil((T.prices[res] || 5) * econ().price); }
function buyFromTraders(res, n) { const t = traderHere(), T = OR().trade; if (!t) return 'No traders here. Look for a people you’ve met, or a colony with a market.'; n = Math.floor(n); if (!(n > 0) || !T.prices[res]) return 'Pick something to buy.'; const cost = tradePrice(res) * n; if (econ().treasury < cost) return 'That costs ' + credFmt(cost) + '; the treasury has ' + credFmt(econ().treasury) + '.'; econ().treasury -= cost; S.res[res] = (S.res[res] || 0) + n; log('Bought ' + n + ' ' + res + ' from ' + t.name + ' traders for ' + credFmt(cost) + '.', 'info'); return ''; }
function hireable() { return Object.keys(S.peoples || {}).filter(pid => S.peoples[pid].contact === 2 && D.ppl[pid] && D.ppl[pid].crew && (S.peoples[pid].attitude || 0) > -20); }
function hireSpecialist(pid, days) {
  const H = OR().hire; if (!hireable().includes(pid)) return 'They won’t work for us yet: you need contact and decent standing.'; if (!bunkFor({ species: pid })) return 'No free bunk for them.';
  days = Math.max(10, Math.min(60, Math.floor(days || 20))); const cost = Math.round(H.perDay * days * econ().price); if (econ().treasury < cost) return 'A ' + days + '-day contract costs ' + credFmt(cost) + '; the treasury has ' + credFmt(econ().treasury) + '.';
  econ().treasury -= cost; const id = 'h' + S.uid++;
  const p = S.people[id] = Object.assign(makeVolunteer(pid), { id, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 90, morale: 60, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), hired: { until: Math.floor(S.t / DAY) + days, pid } });
  for (const k in p.skills) p.skills[k] = Math.min(5, p.skills[k] + H.skillBonus); S.order.push(id); if (LIFEON()) lifeInit(p);
  log('Hired ' + fullName(p) + ' of ' + D.ppl[pid].name + ' for ' + days + ' days (' + credFmt(cost) + ').', 'good'); return '';
}
function hiresDay() { const day = Math.floor(S.t / DAY); for (const p of S.order.map(P)) if (p && p.hired && p.state === 'active' && day >= p.hired.until) { p.state = 'departed'; p.duty = null; p.cause = 'went home when their contract ended'; log(fullName(p) + '’s contract is up. They went home.', 'info'); } }
function bribeCase(caseId) { const c = (S.cases || []).find(x => x.id === caseId); if (!c) return 'No such case.'; const cost = Math.round(OR().bribe.case * econ().price); if (econ().treasury < cost) return 'Making it go away costs ' + credFmt(cost) + '.'; econ().treasury -= cost; S.cases = S.cases.filter(x => x !== c);
  if (rand() < OR().bribe.found) { const R = rep(); R.fair = clamp(R.fair - 15, -100, 100); for (const p of working()) moodlet(p, 'The captain paid to bury a case', -5, 4); log('Word got out: the captain paid witnesses to bury a case. Nobody is pleased.', 'bad'); }
  else log('The case quietly went away.', 'info'); return ''; }
function captainHand(id, act, otherId) {
  const A = AU(); if (!A) return 'Not available.'; const a = A.hand.find(x => x.id === act); if (!a) return 'Unknown.';
  const p = P(id), cap = S.captain && P(S.captain); if (!p || p.state !== 'active') return 'They need to be aboard and on their feet.'; if (!cap || cap.state !== 'active') return 'The captain is not aboard.';
  if (p === cap) return 'Not on yourself.'; const b = capBusy(); if (b) return 'The captain is busy for about ' + b + ' more hour' + (b > 1 ? 's' : '') + '.';
  if (a.needs && !okR(a.needs).length) return 'Needs a working ' + D.room[a.needs].label.toLowerCase() + '.';
  if (a.cost) { const w = afford(a.cost); if (w) return w; pay(a.cost); }
  const q = otherId && P(otherId); if (a.target && (!q || q === p)) return 'Pick someone else.';
  const deserved = (p.record || []).length > 0 || !!(S.cases || []).find(c => c.pid === p.id);
  if (a.self) moodlet(p, a.label + ' (the captain)', a.self, a.id === 'latrines' ? 5 : 3, cap.id);
  relOf(p, cap).a += a.kind > 0 ? 6 : a.kind < 0 ? -8 : 0;
  if (act === 'leave') { for (const n in p.needs || {}) p.needs[n] = 95; p.leaveUntil = S.t + DAY; }
  if (act === 'party') { const room = p.act && S.rooms.find(r => r.uid === p.act.room); for (const x of working().filter(x => x.act && room && x.act.room === room.uid && x !== p)) moodlet(x, 'Party for ' + p.name.first, a.room, 1); story('The captain threw a party for ' + fullName(p) + (room ? ' in the ' + D.room[room.type].label.toLowerCase() : '') + '.', [p.id], 'warm'); }
  if (act === 'latrines') p.latrinesUntil = S.t + 5 * DAY;
  if (act === 'brig') { p.brigUntil = S.t + 8 * DAY; p.duty = null; }
  if (act === 'pair') { q.shift = p.shift; for (const [x, y] of [[p, q], [q, p]]) { const r = relOf(x, y); r.f = clamp(r.f + 15, 0, 100); r.a = clamp(r.a + 5, -100, 100); } }
  if (act === 'separate') { q.shift = D.life.shifts.find(s => s.id !== p.shift).id; for (const [x, y] of [[p, q], [q, p]]) relOf(x, y).a = clamp(relOf(x, y).a + 8, -100, 100); }
  S.capBusyUntil = S.t + Math.round(A.busyMinutes * (S.aide && P(S.aide) && P(S.aide).state === 'active' ? 0.5 : 1));
  if (cap.act) cap.act.until = S.t; cap.act = { id: 'captain_meeting', label: 'Meeting with ' + p.name.first, emo: '🎖️', pose: 'stand', room: p.act ? p.act.room : null, start: S.t, until: S.t + A.busyMinutes, why: ["the captain's business"] };
  const r = a.kind !== 0 ? crowdReacts(p, a.kind < 0 ? -a.kind : 0, a.kind < 0 ? deserved : true, a.label.toLowerCase()) : { up: 0, down: 0 };
  log('Captain: ' + a.label.replace('…', ' ' + (q ? fullName(q) : '')).toLowerCase().replace(/^./, c => c.toUpperCase()) + ' — ' + fullName(p) + '.' + (r.up || r.down ? ' ' + r.up + ' approve, ' + r.down + ' grumble.' : ''), 'info');
  return '';
}
function camHand(id, act, otherId) {
  const A = AU(); if (!A) return 'Not available.'; const a = A.cam.find(x => x.id === act); if (!a) return 'Unknown.';
  const p = P(id); if (!p || p.state !== 'active') return 'They need to be aboard.'; const q = otherId && P(otherId); if (a.target && (!q || q === p)) return 'Pick someone else.';
  if (S.trust < a.trust + 5) return 'CAM won’t. Its trust in you is too low for this.';
  if (a.needsHeld && !heldTotal()) return 'No live specimens aboard.';
  S.trust = clamp(S.trust - a.trust, 0, 100);
  if (act === 'spoil') { moodlet(p, 'A rotten meal', -8, 1); p.health = Math.max(5, p.health - 8); }
  if (act === 'rumor') { const others = working().filter(x => x !== p && !x.isCaptain); for (let i = 0; i < Math.min(4, others.length); i++) { const x = others[Math.floor(rand() * others.length)]; relOf(x, p).a -= 10; } plog(p, 'People are whispering about them.'); }
  if (act === 'nudge') { for (const [x, y] of [[p, q], [q, p]]) { const r = relOf(x, y); r.r = clamp((r.r || 0) + 20, 0, 100); r.a += 5; } if (canRomance(p, q)) romanceCheck(p, q, relOf(p, q), relOf(q, p)); }
  if (act === 'critter') { moodlet(p, 'Something was loose in their quarters', -12, 2); story('A specimen got loose in ' + fullName(p) + '’s quarters. It took four people and a laundry bag.', [p.id], 'tension'); }
  if (act === 'secret') { if (!p.secret) { S.trust += a.trust; return 'They have no secret on file.'; } for (const x of working()) if (x !== p) relOf(x, p).a -= 8; moodlet(p, 'Their secret got out', -20, 5); log('Word spread through the ship: ' + p.secret, 'bad'); p.secret = ''; }
  if (rand() < A.discover) { const R = rep(); R.fair = clamp(R.fair + A.discoverRep, -100, 100); S.trust = clamp(S.trust + A.discoverTrust, 0, 100); for (const x of working()) moodlet(x, 'The captain used CAM against the crew', -6, 4); log('It came out that the captain had CAM ' + a.label.toLowerCase().replace('…', 'push people together') + '. The crew are shaken.', 'bad'); }
  else log('CAM: Done. I would rather not be asked again.', 'cam');
  return '';
}
function sandbox(id, act, otherId) {
  if (!S.cfg.switches.sandbox) return 'The sandbox switch is off (Menu → admin → switches).'; const p = P(id), q = otherId && P(otherId); if (!p) return 'No one.';
  if (act === 'lightning') { p.health = Math.max(1, p.health - 60); log('An arc jumped from a conduit and struck ' + fullName(p) + '.', 'bad'); }
  if (act === 'youth') { p.ageY = Math.max(18, ageOf(p) - 10); log(fullName(p) + ' woke up ten years younger. Nobody can explain it.', 'good'); }
  if (act === 'talent') { const ks = Object.keys(D.skill), k = ks[Math.floor(rand() * ks.length)]; p.skills[k] = (p.skills[k] || 0) + 2; log(fullName(p) + ' is suddenly good at ' + D.skill[k].label.toLowerCase() + '.', 'good'); }
  if (act === 'smitten' && q) { const r = relOf(p, q); r.r = 90; r.a = Math.max(r.a, 40); if (canRomance(p, q)) romanceCheck(p, q, r, relOf(q, p)); log(fullName(p) + ' has fallen hard for ' + fullName(q) + '.', 'life'); }
  if (act === 'feud' && q) { relOf(p, q).a = -60; relOf(q, p).a = -60; log(fullName(p) + ' and ' + fullName(q) + ' are at each other’s throats.', 'life'); }
  if (act === 'fire') { const r = homeRoom(p); if (r) r.cond = Math.max(0, r.cond - 50); moodlet(p, 'Fire in their quarters', -15, 3); log('A fire broke out in ' + fullName(p) + '’s quarters.', 'bad'); }
  if (act === 'badhair') moodlet(p, 'Bad hair day', -4, 1);
  return '';
}
/* ---------- managers (v0.26): a personnel officer and a cryo officer run things by your policy; hand assignments are locked ---------- */
const MG = () => D.mgr;
function mgrState() { S.mgr = S.mgr || {}; const M = MG(); if (!S.mgr.personnel) S.mgr.personnel = { on: true, policy: 'best_fit', order: M.personnel.defaultOrder.slice() }; if (!S.mgr.cryo) S.mgr.cryo = Object.assign({ on: true, policy: 'cam', dept: '' }, M.cryo.defaults); S.mgr.log = S.mgr.log || []; return S.mgr; }
function officer(kind) { const M = MG(); return M && working().find(p => p.duty === M[kind].duty) || null; }
function mlog(text) { const g = mgrState(); g.log.unshift({ t: S.t, text }); if (g.log.length > 30) g.log.pop(); log(text, 'info'); }
function setLock(id, on) { const p = P(id); if (!p) return 'No one.'; if (on) p.lock = true; else delete p.lock; return ''; }
function setMinimum(duty, n) { const g = mgrState(); g.personnel.mins = g.personnel.mins || {}; if (!D.duty[duty]) return 'No such job.'; n = Math.max(0, Math.min(20, Math.round(n) || 0)); if (n) g.personnel.mins[duty] = n; else delete g.personnel.mins[duty]; return ''; }
function setManager(kind, patch) { const g = mgrState(); if (!g[kind]) return 'Unknown manager.'; Object.assign(g[kind], patch); return ''; }
function openPlaces() {   // duty -> how many more could work there (rooms share their staff places)
  const out = {}, byRoom = {};
  for (const d of dutyOptions()) { if (d.id === 'train' || d.id === MG().personnel.duty || d.id === MG().cryo.duty) continue; if (d.room === 'anywhere') { out[d.id] = 1; continue; } (byRoom[d.room] = byRoom[d.room] || []).push(d); }
  for (const room in byRoom) { const cap = slots(room), used = working().filter(p => byRoom[room].some(d => d.id === p.duty)).length, free = cap - used; if (free > 0) for (const d of byRoom[room]) out[d.id] = free; }
  return out;
}
function personnelDay() {
  const M = MG(); if (!M) return; const g = mgrState(), C = g.personnel, of = officer('personnel');
  if (!of) { if (S.flags.hadPersonnel) { S.flags.hadPersonnel = false; log('CAM: Nobody holds the personnel officer post. Staffing is back in your hands.', 'cam'); } return; }
  S.flags.hadPersonnel = true; if (!C.on) return;
  const R = M.personnel, eff = effSkill(of, R.skill), moves = Math.min(R.maxMoves, R.movesBase + Math.floor(eff * R.movesPerSkill));
  const rank = d => { const i = C.order.indexOf(D.duty[d].dept); return i < 0 ? 0 : (C.order.length - i) * 0.08; };
  const free = p => !p.lock && !p.isCaptain && p.id !== of.id && p.duty !== 'train' && p.duty !== M.cryo.duty && (!FM() || ageOf(p) >= 18);
  let done = 0;
  // minimums first: "always keep at least N on this job"
  C.mins = C.mins || {};
  for (const d in C.mins) { if (!D.duty[d]) continue;
    while (done < moves && working().filter(p => p.duty === d).length < C.mins[d]) {
      const cand = working().filter(free).filter(p => p.duty !== d && !(p.duty && C.mins[p.duty] && working().filter(q => q.duty === p.duty).length <= C.mins[p.duty])).sort((a, b) => effSkill(b, D.duty[d].skill) - effSkill(a, D.duty[d].skill))[0];
      if (!cand) break; const from = cand.duty && D.duty[cand.duty] ? D.duty[cand.duty].label.toLowerCase() : 'no job'; cand.duty = d; cand.trainSkill = null; done++;
      mlog('Personnel officer ' + fullName(of) + ' moved ' + fullName(cand) + ' from ' + from + ' to ' + D.duty[d].label.toLowerCase() + ' (your minimum of ' + C.mins[d] + ').'); } }
  for (let k = done; k < moves; k++) {
    const open = openPlaces(), ids = Object.keys(open).filter(d => open[d] > 0); if (!ids.length) break;
    let best = null;
    for (const p of working().filter(free)) {
      const cur = p.duty && D.duty[p.duty] ? effSkill(p, D.duty[p.duty].skill) : -9;
      if (p.duty && (C.policy === 'fill_empty' || C.policy === 'stable')) continue;
      for (const d of ids) { if (d === p.duty) continue; const dd = D.duty[d], v = effSkill(p, dd.skill);
        if (C.policy === 'happy' && !(p.skills[dd.skill] > 0)) continue;
        if (C.policy === 'stable' && v < 1.6) continue;
        const gain = p.duty ? v - cur - R.swapGain : v + 3;
        if (gain <= 0) continue; const sc = gain + rank(d); if (!best || sc > best.sc) best = { p, d, sc, v }; } }
    if (!best) break;
    const from = best.p.duty && D.duty[best.p.duty] ? D.duty[best.p.duty].label.toLowerCase() : 'no job';
    best.p.duty = best.d; best.p.trainSkill = null; done++;
    mlog('Personnel officer ' + fullName(of) + ' moved ' + fullName(best.p) + ' from ' + from + ' to ' + D.duty[best.d].label.toLowerCase() + ' (' + (best.v >= 3 ? 'a good fit' : best.v >= 1.6 ? 'a fair fit' : 'the best free place') + ').');
  }
  if (done) gainXp(of, R.skill, done);
}
function cryoDay() {
  const M = MG(); if (!M) return; const g = mgrState(), C = g.cryo, of = officer('cryo');
  if (!of || !C.on) return;
  const R = M.cryo, n = Math.min(R.maxPerDay, R.perDayBase + (R.perSkillHalf ? Math.floor(effSkill(of, R.skill) / 2) : 0));
  for (let k = 0; k < n; k++) {
    if (beds() - awake().length <= C.keepBunks) return; if (S.res.food < C.minFood || S.res.medicine < C.minMedicine) return; if (C.minFoodDays && S.res.food < (awake().length + 1) * C.minFoodDays) return;
    const sl = sleepers().filter(p => canWake(p.id) === ''); if (!sl.length) return;
    let pick = null, why = '';
    if (C.fillMins !== false) { const mins = (g.personnel && g.personnel.mins) || {}; for (const d in mins) { if (!D.duty[d] || working().filter(p => p.duty === d).length >= mins[d]) continue; const sk = D.duty[d].skill, c2 = sl.filter(p => (p.skills[sk] || 0) > 0).sort((a, b) => (b.skills[sk] || 0) - (a.skills[sk] || 0))[0]; if (c2) { pick = c2; why = 'trained for ' + D.duty[d].label.toLowerCase() + ', below your minimum'; break; } } }
    if (!pick) {
    if (C.policy === 'cam' && S.suggestion && sl.some(p => p.id === S.suggestion.id)) { pick = P(S.suggestion.id); why = 'CAM’s pick'; }
    else if (C.policy === 'failing' || C.policy === 'cam') { pick = sl.slice().sort((a, b) => a.podCondition - b.podCondition)[0]; why = 'pod at ' + Math.round(pick.podCondition) + '%'; }
    else if (C.policy === 'gaps') { const open = openPlaces(), need = Object.keys(open).filter(d => !working().some(p => p.duty === d && effSkill(p, D.duty[d].skill) >= 3)); let bv = -1;
      for (const p of sl) for (const d of need) { const v = (p.skills[D.duty[d].skill] || 0); if (v > bv) { bv = v; pick = p; why = 'for ' + D.duty[d].label.toLowerCase(); } } if (!pick) { pick = sl[0]; why = 'next in line'; } }
    else if (C.policy === 'dept') { const ins = sl.filter(p => p.dept === C.dept); pick = (ins.length ? ins : sl).slice().sort((a, b) => a.podCondition - b.podCondition)[0]; why = ins.length ? 'trained for ' + ((D.departments.find(x => x.id === C.dept) || {}).label || 'that department').toLowerCase() : 'nobody left from that department'; }
    }
    if (!pick) return;
    if (wake(pick.id) === '') { mlog('Cryo officer ' + fullName(of) + ' began waking ' + fullName(pick) + ' (' + why + ').'); gainXp(of, R.skill, 1); }
    else return;
  }
}
function volunteerDay() {
  const M = MG(); if (!M || officer('personnel') || S.cfg.switches.volunteer === false) return;
  const open = openPlaces(), ids = Object.keys(open).filter(d => open[d] > 0); if (!ids.length) return;
  for (const p of working()) {
    if (p.duty || p.lock || p.isCaptain || (FM() && ageOf(p) < 18) || rand() > M.volunteer.chancePerDay) continue;
    const opts = ids.filter(d => open[d] > 0 && (!M.volunteer.needSkill || p.skills[D.duty[d].skill] > 0 || (p.interests || []).some(i => (D.duty[d].label + ' ' + D.duty[d].skill).toLowerCase().includes(i.slice(0, 5)))));
    if (!opts.length) continue; const d = opts.sort((a, b) => effSkill(p, D.duty[b].skill) - effSkill(p, D.duty[a].skill))[0];
    p.duty = d; open[d]--; log(fullName(p) + ' started helping out: ' + D.duty[d].label.toLowerCase() + '. Nobody asked them to.', 'life');
  }
}
/* ---------- alien crew (v0.22): volunteers from warm peoples, their own bodies, diets and homes ---------- */
const PC = () => D.pp && D.pp.crew;
const isAlien = p => !!(p && p.species && D.ppl[p.species]);
const humanBody = p => !isAlien(p) || D.ppl[p.species].family === 'human';
function homeType(p) {
  if (!isAlien(p)) return null; const P0 = D.ppl[p.species];
  if (P0.crew.start) return P0.crew.start.type;
  const st = S.peoples[p.species], pl = st && st.worlds[0] && planetById(st.worlds[0]);
  return pl ? D.biome[pl.biome].exposure : null;
}
function homeBiome(p) { const st = isAlien(p) && S.peoples[p.species], pl = st && st.worlds[0] && planetById(st.worlds[0]); return pl ? pl.biome : null; }
function aliensOf(pid) { return S.order.map(P).filter(p => p && p.species === pid && p.state !== 'dead'); }
function makeVolunteer(pid) {
  const P0 = D.ppl[pid], C = P0.crew, pk = a => a[Math.floor(rand() * a.length)];
  const stats = {}; for (const st of D.stats) stats[st.id] = clamp(2 + ri(0, 2) + (C.stats[st.id] || 0), 1, 6);
  const skills = {}, pool = C.skills.slice(); for (let i = 0; i < 2 && pool.length; i++) skills[pool.splice(Math.floor(rand() * pool.length), 1)[0]] = ri(2, 4);
  const traits = {}; for (const k of ['social', 'ambition', 'kindness', 'impulse', 'creativity', 'drive', 'vice', 'romance']) traits[k] = ri(5, 95);
  const human = P0.family === 'human';
  return { name: { first: pk(C.first), last: pk(C.last) }, gender: human ? pk(['woman', 'man']) : 'none', attraction: 'both', ageAtSleep: ri(20, 50), origin: human ? 'The Poignance fleet' : P0.name.replace(/^the /, '').replace(/^./, c => c.toUpperCase()) + ' homeworld',
    earthProfession: 'None (not from Earth)', industry: '', dept: '', stats, skills, traits, interests: [], goal: '', secret: '', family: [], podCondition: 100, fileIntegrity: 100, revivalDays: 1, aiPriority: 50,
    look: human ? randomLook() : null, species: pid };
}
function canRecruit(pid) {
  const st = S.peoples[pid]; if (!st || !st.offer) return 'No one has offered to join.';
  if (!peopleHere(pid)) return notHere(pid);
  if (!D.ppl[pid].fleet && !S.fleet.some(c => craftReady(c) === '')) return 'Needs a ready craft to bring them aboard.';
  if (!bunkFor({ species: pid })) return 'No free bunks. Build more quarters, or a habitat tuned to their people.';
  return '';
}
function recruit(pid) {
  const why = canRecruit(pid); if (why) return why;
  const st = S.peoples[pid], P0 = D.ppl[pid], C = P0.crew, id = 'x' + S.uid++;
  const p = S.people[id] = Object.assign(st.offer.person, { id, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 90, morale: 60, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY) });
  if (C.start) { p._dosing = true; for (const z of D.exp.zones) dose(p, C.start.type, z.id, C.start.ep); delete p._dosing; }
  S.order.push(id); st.offer = null; if (st.aboardSince == null) st.aboardSince = Math.floor(S.t / DAY);
  log(fullName(p) + ' of ' + P0.name + ' came aboard. ' + C.note, 'good');
  if (aliensOf(pid).length === 1) log('CAM: The first of ' + P0.name + ' to live among us. The crew will need time. So will ' + (P0.family === 'human' ? 'they' : 'it') + '.', 'cam');
  return '';
}
function canAmbassador(id) { const p = P(id); if (!p || !isAlien(p) || p.state !== 'active') return 'Only crew from another people, aboard and well.'; const st = S.peoples[p.species]; if (st.ambassador) return 'They already have an envoy of ours: ' + (P(st.ambassador) ? fullName(P(st.ambassador)) : 'someone') + '.'; if (!peopleHere(p.species)) return 'We have to be in their system to send them home.'; return ''; }
function sendAmbassador(id) { const why = canAmbassador(id); if (why) return why; const p = P(id), st = S.peoples[p.species], A = PC().ambassador; p.state = 'ambassador'; p.duty = null; st.ambassador = id; st.attitude = clamp(st.attitude + A.attitude, -100, 100);
  log(fullName(p) + ' went home as our envoy to ' + D.ppl[p.species].name + '. We can deal with them from anywhere now, on better terms.', 'good'); story(fullName(p) + ' left the Gale to speak for us among ' + D.ppl[p.species].name + '.', [p.id], 'warm'); return ''; }
function recallAmbassador(pid) { const st = S.peoples[pid]; if (!st || !st.ambassador) return 'No envoy there.'; if (!peopleHere(pid)) return 'We have to be in their system to bring them back.'; const p = P(st.ambassador); if (p) { p.state = 'active'; lifeInit(p); } st.ambassador = null; log(fullName(p) + ' came back aboard.', 'info'); return ''; }
function declineOffer(pid) { const st = S.peoples[pid]; if (!st || !st.offer) return 'Nothing to decline.'; log('We turned down ' + fullName(st.offer.person) + ' of ' + D.ppl[pid].name + ', kindly.', 'info'); st.offer = null; return ''; }
function homeCap(pid) {
  const lives = D.ppl[pid].crew.lives; if (!lives.length) return Infinity;
  return okRooms('habitat').filter(r => r.tune === pid).length * 4 + lives.filter(t => t !== 'habitat').reduce((a, t) => a + okRooms(t).length * 4, 0);
}
function hasHome(p) { if (!isAlien(p)) return true; const cap = homeCap(p.species); if (cap === Infinity) return true; return aliensOf(p.species).filter(q => q.state === 'active' || q.state === 'reviving').indexOf(p) < cap; }
function tuneHabitat(roomId, pid) { const r = S.rooms.find(q => q.uid === roomId); if (!r || r.type !== 'habitat') return 'Not a habitat.'; if (pid && (!D.ppl[pid] || !S.peoples[pid] || S.peoples[pid].contact < 2)) return 'We have not met them.'; r.tune = pid || null; log('Habitat retuned' + (pid ? ' for ' + D.ppl[pid].name : '') + '.', 'info'); return ''; }
function unease() {   // human crew get used to each people aboard: uneasy at first, proud later
  if (!PC()) return 0; const U = PC().unease, day = Math.floor(S.t / DAY); let m = 0;
  for (const pid in S.peoples) { if (!aliensOf(pid).some(p => p.state !== 'asleep')) continue; const f = Math.min(1, (day - (S.peoples[pid].aboardSince || day)) / U.days); m += U.start + (U.after - U.start) * f; }
  return m;
}
const peopleOf = p => (isAlien(p) ? p.species : 'human');
function feud(a, b) { const F = PC() && PC().frictions; if (!F) return false; const x = peopleOf(a), y = peopleOf(b); return x !== y && F.pairs.some(([m, n]) => (m === x && n === y) || (m === y && n === x)); }
function oneCrew() { return S.order.map(P).some(p => p && p.state === 'active' && Object.keys(p.rel || {}).some(id => { const q = P(id); return q && q.state === 'active' && peopleOf(q) !== peopleOf(p) && /friend/.test(relWord(p.rel[id])); })); }
function frictionMood(p) {   // living beside a people yours can't stand, on the same shift, wears on you
  const F = PC() && PC().frictions; if (!F || p.state !== 'active') return 0;
  const near = working().filter(q => q !== p && q.shift === p.shift && feud(p, q)); if (!near.length) return 0;
  const calmers = out0('counsel_crew') + out0('commons_host'); return Math.min(0, F.moodPerDay * Math.min(3, near.length) + calmers);
}
function crewMood(p) { if (!PC()) return 0; const base = isAlien(p) ? (hasHome(p) ? 0 : PC().noHome.morale) : unease(); return base + frictionMood(p) + (PC().oneCrew && S.flags.oneCrewCache ? PC().oneCrew.morale : 0); }
function canFreeze(id) {
  const p = P(id); if (!p || p.state !== 'active') return 'Only someone awake and aboard.';
  if (p.isCaptain) return 'The captain stays awake.';
  if (!roomOk('cryo_bay')) return 'Needs a working cryo bay.';
  return afford(PC() ? PC().freeze.cost : { medicine: 1 });
}
function freeze(id) {
  const why = canFreeze(id); if (why) return why;
  const p = P(id); pay(PC().freeze.cost); p.state = 'asleep'; p.duty = null; p.trainSkill = null; p.revivalDays = PC().freeze.revivalDays; p.podCondition = 100;
  if (S.heir === id) S.heir = null;
  log(fullName(p) + ' went back into cryo. They can be woken again like any sleeper.', 'info'); return '';
}
function crewDay() {
  if (!PC()) return; const C = PC(), day = Math.floor(S.t / DAY); S.flags.oneCrewCache = oneCrew();
  for (const pid in S.peoples) { const st = S.peoples[pid], P0 = D.ppl[pid]; if (!P0.crew) continue;
    if (st.offer && day >= st.offer.until) { log(fullName(st.offer.person) + ' of ' + P0.name + ' stopped waiting for us.', 'info'); st.offer = null; }
    if (!st.offer && st.contact >= 3 && st.attitude >= C.minAttitude && day >= (st.nextOffer || 0) && aliensOf(pid).length < C.maxPerPeople) {
      st.offer = { person: makeVolunteer(pid), until: day + C.offerDays }; st.nextOffer = day + Math.max(1, Math.round(C.everyDays * cMul('volunteerMul')));
      log(fullName(st.offer.person) + ' of ' + P0.name + ' asks to join the crew. (Space → Peoples)', 'good'); }
    const here = aliensOf(pid).filter(p => p.state !== 'asleep').length; if (here) st.attitude = clamp(st.attitude + C.attitudePerDay, -100, 100);
  }
  for (const r of okRooms('habitat')) if (!r.tune) { const need = Object.keys(S.peoples).find(pid => aliensOf(pid).some(q => !hasHome(q))); if (need) { r.tune = need; log('The new habitat was tuned for ' + D.ppl[need].name + '.', 'info'); } }
  for (const p of awake()) if (isAlien(p) && p.state !== 'mission' && !hasHome(p)) { p.health = clamp(p.health + C.noHome.health, 0, 100);
    if (!S.flags['home_' + p.species]) { S.flags['home_' + p.species] = true; log(fullName(p) + ' has nowhere that feels like home and is getting sick. ' + D.ppl[p.species].name.replace(/^./, c => c.toUpperCase()) + ' need: ' + D.ppl[p.species].crew.lives.map(t => D.room[t].label.toLowerCase()).join(' or ') + '.', 'bad'); } }
}
function stewardEncounter() { const ok2 = !afford(D.pp.poignant.tribute); answerEncounter(ok2 ? 'tribute' : 'refuse'); log('The steward answered the Poignant ship for you.', 'cam'); }
function canAdopt(pid, herdId) {
  const p = P(pid), h = S.herds.find(q => q.id === herdId); if (!p || !h) return 'Not possible.';
  if (p.pet) return fullName(p) + ' already has a pet.';
  const d = herdDef(h); if (h.tame < D.hb.herds.domesticAt) return 'Not tame yet.';
  if (!d.uses.includes('companion') && !d.uses.includes('fun')) return 'Not a companion animal.';
  if (h.count < 1) return 'None left.'; return '';
}
function adopt(pid, herdId, name) {
  const why = canAdopt(pid, herdId); if (why) return why;
  const p = P(pid), h = S.herds.find(q => q.id === herdId), d = herdDef(h), PT = D.hb.pets;
  h.count--; const pers = PT.personalities[Math.floor(rand() * PT.personalities.length)];
  p.pet = { name: (name || PT.names[Math.floor(rand() * PT.names.length)]).slice(0, 30), src: h.src, sp: h.sp, label: d.label, personality: pers.id, born: S.t, lifespan: d.lifespan };
  log(fullName(p) + ' adopted a ' + d.label.toLowerCase() + ' and named it ' + p.pet.name + '. It is ' + pers.label + '.', 'good'); return '';
}
function petDay() {
  const PT = D.hb.pets, today = Math.floor(S.t / DAY);
  for (const id of S.order) {
    const p = S.people[id]; if (!p || !p.pet || p.state === 'dead') continue;
    const age = (S.t - p.pet.born) / DAY;
    if (age > p.pet.lifespan) { log(p.pet.name + ', ' + fullName(p) + '\'s ' + p.pet.label.toLowerCase() + ', died of old age. ' + p.name.first + ' is taking it hard.', 'bad'); p.griefUntil = today + PT.griefDays; delete p.pet; continue; }
    if (p.state === 'active' && rand() < PT.storyChance) { const pers = PT.personalities.find(x => x.id === p.pet.personality), t = pers.stories[Math.floor(rand() * pers.stories.length)]; log(t.replace(/\{pet\}/g, p.pet.name).replace(/\{owner\}/g, p.name.first), 'info'); }
  }
}
/* ---------- decor, the captain's quarters, trophies ---------- */
function addTrophy(kind, vars, got) {
  if (!D.dec) return; let label = D.dec.trophies[kind]; if (!label) return;
  for (const k in vars) label = label.replace('{' + k + '}', vars[k]);
  label = label.charAt(0).toUpperCase() + label.slice(1);
  if (S.trophies.some(t => t.label === label)) return;
  S.trophies.push({ id: 't' + S.uid++, label, kind, day: Math.floor(S.t / DAY) });
  if (got) got.push('a trophy: ' + label.toLowerCase()); else log('A trophy for the shelves: ' + label.toLowerCase() + '.', 'good');
}
const decorSlots = r => (D.dec.slots[r.type] || D.dec.slots.default) + (r.size >= 2 && r.type !== 'captains_quarters' ? 1 : 0);
const trophyPlaced = tid => S.rooms.some(r => (r.decor || []).some(x => x.trophy === tid));
function aquaticHerd() { return (S.herds || []).find(h => h.count >= (D.decItem.aquarium.fish || 2) && h.tame >= D.hb.herds.domesticAt && herdDef(h).cls === 'aquatic'); }
function canDecor(uid, what) {
  const r = S.rooms.find(q => q.uid === uid); if (!r) return 'No such room.';
  if (!r.built) return 'Finish building it first.';
  if ((r.decor || []).length >= decorSlots(r)) return 'No free decor slots in this room (' + decorSlots(r) + ').';
  if (String(what).startsWith('t')) { const t = S.trophies.find(x => x.id === what); if (!t) return 'No such trophy.'; if (trophyPlaced(what)) return 'That trophy is already on display.'; return ''; }
  const it = D.decItem[what]; if (!it) return 'No such item.';
  if (it.onlyIn && !it.onlyIn.includes(r.type)) return it.label + ' only goes in the ' + it.onlyIn.map(t => D.room[t].label.toLowerCase()).join(' or ') + '.';
  if (it.needsWindow && !(S.windows || []).some(w => w.room === uid && windowFacing(w.x, w.y, w.side, w.deck) === 'outside')) return 'Needs a window looking out into space in this room.';
  if (it.fish && !aquaticHerd()) return 'Needs ' + it.fish + ' tame fish in the pens (thaw goldfish or tilapia, or tame an alien swimmer).';
  return afford(it.cost);
}
function addDecor(uid, what) {
  const why = canDecor(uid, what); if (why) return why;
  const r = S.rooms.find(q => q.uid === uid); r.decor = r.decor || [];
  if (String(what).startsWith('t')) { r.decor.push({ trophy: what }); return ''; }
  const it = D.decItem[what]; pay(it.cost); const e = { item: what };
  if (it.fish) { const h = aquaticHerd(); h.count -= it.fish; e.fish = { src: h.src, sp: h.sp, label: herdDef(h).label }; }
  r.decor.push(e); return '';
}
function removeDecor(uid, i) {
  const r = S.rooms.find(q => q.uid === uid); if (!r || !r.decor || !r.decor[i]) return 'Nothing there.';
  const e = r.decor[i]; if (e.fish) { const h = herdFor(e.fish.src, e.fish.sp); h.count += D.decItem.aquarium.fish; }
  r.decor.splice(i, 1); return '';
}
function decorValue(r) { return (r.decor || []).reduce((a, e) => a + (e.trophy ? D.dec.trophyMorale : D.decItem[e.item] ? D.decItem[e.item].morale : 0), 0); }
function decorMorale(p) {
  if (!D.dec) return 0; let v = 0;
  const du = p.duty && D.duty[p.duty]; if (du && du.room) v += Math.min(D.dec.caps.room, S.rooms.filter(r => r.type === du.room).reduce((a, r) => a + decorValue(r), 0));
  if (p.id === S.captain) { const cq = S.rooms.find(r => r.type === 'captains_quarters' && r.built); if (cq) v += Math.min(D.dec.caps.captain, 2 + decorValue(cq)); }
  return v;
}
function partPower() { let make = 0, use = 0; for (const p of (S.parts || [])) { const w = D.part[p.part].power; if (w > 0) make += w; else use -= w; } return { make, use }; }
function setPaint(main, trim) {
  if (main && D.hp.paint.main.some(c => c.id === main)) S.paint.main = main;
  if (trim && D.hp.paint.trim.some(c => c.id === trim)) S.paint.trim = trim;
  return '';
}
function renameShip(name) { name = String(name || '').trim().slice(0, 40); if (!name) return 'The ship needs a name.'; S.shipName = name; log('The ship is now called ' + name + '.', 'info'); return ''; }
/* A default name for a new, captured or found craft: the first unused name in that kind's pool. */
function nameFor(kind) {
  const used = new Set([S.shipName, ...((S.fleet || []).map(f => f.name))]), pool = D.names.pools[kind] || D.names.pools.shuttle;
  const free = pool.filter(n => !used.has(n)); return free.length ? free[Math.floor(rand() * free.length)] : pool[0] + ' ' + (used.size + 1);
}

/* ---------- the ship's stat block ---------- */
let SSC = null;   // cached stats; cleared by relink and each day
function shipStats() {
  const key = S.cfg.switches.heat + '|' + awake().length + '|' + (S.windows || []).length + '|' + S.rooms.length + '|' + (S.parts || []).length + '|' + working().map(p => p.duty === 'gun_crew' || p.duty === 'drone_ops' || p.duty === 'dock_crew' ? p.duty[0] : '').join('');
  if (SSC && SSC.key === key && SSC.S === S) return SSC.v;
  const v0 = statsNow(); SSC = { key, S, v: v0 }; return v0;
}
function statsNow() {
  const H = D.hs, ms = mass(), v = Object.assign({}, H.base);
  for (const k of ['view', 'heat', 'cool']) v[k] = 0;
  for (const r of S.rooms) {
    const c = H.rooms[r.type]; if (!c || !r.built || r.cond < 30 || !isLinked(r)) continue;
    for (const k in c) v[k] = (v[k] || 0) + c[k] * r.size * (k === 'heat' ? TIER(r).power : TIER(r).out);
  }
  let drag = 0;
  for (const p of (S.parts || [])) { const c = D.part[p.part]; drag += c.drag; for (const k in c.stats) v[k] = (v[k] || 0) + c.stats[k]; }
  const gun = gunnery(); v.defense += gun.defense; v.cargo += working().filter(p => p.duty === 'dock_crew').length * D.hp.gunnery.dockCrewCargo;
  let win = { outside: 0, inside: 0 };
  for (const w of (S.windows || [])) win[windowFacing(w.x, w.y, w.side, w.deck)]++;
  v.view += win.outside * H.windows.outsideView + win.inside * H.windows.insideView;
  // streamlining: how close each deck is to a compact shape
  let sl = 0, nd = 0;
  for (const dk of S.decks) { let A = 0, P = 0;
    for (let y = 0; y < dk.h; y++) for (let x = 0; x < dk.w; x++) { if (!dk.hull[y * dk.w + x]) continue; A++; for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (!inB(nx, ny) || !dk.hull[gi(nx, ny)]) P++; } }
    if (A) { sl += Math.min(1, 4 * Math.sqrt(A) / P); nd++; } }
  const made = v.heat + awake().length * H.heat.perPerson, shed = ms.hull * H.heat.shedPerHullCell + v.cool;
  const pct = shed > 0 ? made / shed : 2, on = S.cfg.switches.heat !== false;
  const factor = !on || pct <= 1 ? 1 : Math.max(H.heat.slowestOutput, 1 - (pct - 1));
  const r1 = n => Math.round(n * 10) / 10;
  const val = { speed: r1(v.thrust / Math.max(1, ms.mass) * H.speedFactor), thrust: v.thrust, mass: ms.mass, fuel: ms.fuelPerJump, streamlining: nd ? Math.max(0, Math.min(100, Math.round(sl / nd * 100 - drag))) : 0,
    shields: r1(v.shields), armor: r1(v.armor), defense: r1(v.defense), sensors: r1(v.sensors), cargo: Math.round(v.cargo), docking: Math.floor(v.docking), view: r1(v.view) };
  return { val, list: H.stats.map(s => ({ id: s.id, label: s.label, note: s.note, value: val[s.id] })),
    gunnery: gun, heat: { made: r1(made), shed: r1(shed), pct: Math.round(pct * 100), hot: on && pct > 1, factor: Math.round(factor * 100) / 100, on }, windows: win };
}
const corridorLive = (x, y, d) => !!(LIVE[d || 0] && LIVE[d || 0].has(gi(x, y)));

/* ---------- missions: rules from data/mission_rules.json ---------- */
const MISSION_DEFS = {};
function loadMissionRules() { for (const k in MISSION_DEFS) delete MISSION_DEFS[k]; for (const k in D.mrules) if (D.mission[k] && D.mrules[k] && typeof D.mrules[k] === 'object' && !Array.isArray(D.mrules[k])) MISSION_DEFS[k] = Object.assign({ show: true }, D.mrules[k]); }
/* Everything a mission of this type could aim at here and now. */
function targetBusy(id) { return S.missions.some(m => !m.done && m.prep && m.prep.target === id); }   // a team is already out on it
function missionTargets(type) {
  const md = MISSION_DEFS[type]; if (md && md.target === 'prize') return prizesHere().filter(z => !z.boarded && !targetBusy(z.id)).map(z => ({ id: z.id, label: 'The ' + z.name + ' (' + z.crew + ' aboard)' }));
  if (!md || !S.map || S.map.trip) return [];
  if (md.target === 'lead' || md.target === 'people' || md.target === 'species' || md.target === 'contract') return missionTargets0(type).filter(t => !targetBusy(t.id));
  return missionTargets0(type);
}
function missionTargets0(type) {
  const md = MISSION_DEFS[type];
  if (!md.craft && md.target === 'planet' && S.map) { ensureAt(); return missionTargets1(type).filter(t => t.id === S.map.at); }   // the bridge only scans the world the Gale orbits
  return missionTargets1(type);
}
function missionTargets1(type) {
  const md = MISSION_DEFS[type];
  const sy = here();
  if (md.target === 'system') return [{ id: sy.id, label: sy.name }];
  if (md.target === 'contract') return (S.contracts || []).filter(c => c.type === type && c.sys === sy.id && S.t < c.until).map(c => ({ id: c.id, label: c.label + ' (' + Math.max(1, Math.ceil((c.until - S.t) / DAY)) + ' days left)' }));
  if (md.target === 'species') return sy.planets.flatMap(p => p.scan >= 2 ? faunaOf(p) : []).filter(sp => sp.known >= (md.seenMin || 1) && sp.pop > 0).map(sp => ({ id: sp.id, label: sp.name + ' on ' + planetById(sp.planet).name }));
  if (md.target === 'people') return sy.planets.filter(p => p.people && S.peoples[p.people] && S.peoples[p.people].contact === 1).map(p => ({ id: 'ppl:' + p.people + ':' + p.id, label: D.ppl[p.people].name + ' on ' + p.name }));
  if (md.target === 'lead') return (S.leads || []).filter(l => l.sys === sy.id).map(l => ({ id: l.id, label: l.label + (l.planet ? ' on ' + planetById(l.planet).name : '') }));
  return sy.planets.filter(p => (md.scanMin === undefined || p.scan >= md.scanMin) && (md.scanMax === undefined || p.scan <= md.scanMax)
    && (!md.biomes || md.biomes.includes(p.biome)) && (!md.notBiomes || !md.notBiomes.includes(p.biome))
    && (md.repeat || !S.missions.some(m => !m.done && m.type === type && m.prep.target === p.id))).map(p => ({ id: p.id, label: p.name }));
}
function missionAvailable(type) {
  const m = MISSION_DEFS[type]; if (!m) return false;
  if (m.craft ? !S.fleet.some(c => craftReady(c) === '') : !hasRoom(m.needs)) return false;
  return missionTargets(type).length > 0;
}
/* mission roles (v0.25): pilot (anyone, or CAM remotely), lead, one specialist */
const RL = () => D.mrules && D.mrules.roles;
function roleEff(role, who) {
  const R = RL(); if (!R) return 0;
  if (role === 'pilot' && who === 'cam') return R.pilot.cam.base + S.trust * R.pilot.cam.perTrust;
  const p = P(who); if (!p) return 0; const sk = role === 'pilot' ? R.pilot.skill : role === 'lead' ? R.lead.skill : (R.spec[role] || {}).skill;
  return sk ? effSkill(p, sk) : 0;
}
function specFor(type) { const R = RL(); return R && R.byMission[type] ? Object.assign({ id: R.byMission[type] }, R.spec[R.byMission[type]]) : null; }
function rolesOf(prep) { return (prep && prep.roles) || {}; }
function roleOdds(type, team, prep) {
  const R = RL(), md = MISSION_DEFS[type]; if (!R) return { odds: 0, notes: [] }; const ro = rolesOf(prep), notes = []; let o = 0;
  if (md.craft && ro.pilot) { const e = roleEff('pilot', ro.pilot), v = (e - R.pilot.par) * R.pilot.oddsPer; o += v; notes.push('pilot ' + (v >= 0 ? '+' : '') + Math.round(v)); }
  if (ro.lead && team.includes(ro.lead)) { const v = roleEff('lead', ro.lead) * R.lead.oddsPer + (ro.lead === S.captain ? R.lead.captainBonus : 0); o += v; notes.push('lead +' + Math.round(v)); }
  else if (team.length >= R.lead.noLeadFrom) { o -= R.lead.noLeadPenalty; notes.push('nobody in charge −' + R.lead.noLeadPenalty); }
  const sp = specFor(type); if (sp && ro.spec && team.includes(ro.spec)) { const v = roleEff(sp.id, ro.spec) * R.specOddsPer + (sp.oddsBonus || 0) * 3; o += v; notes.push(sp.label.toLowerCase() + ' +' + Math.round(v)); }
  return { odds: o, notes };
}
function suitCost() { return Math.ceil(D.xr.suits.partsPerPerson * (STX() && sp('fab_gear') > 0 ? 1 - EF('fab_gear').suitCut : 1)); }
function missionOdds(type, team, prep) {
  const md = MISSION_DEFS[type], def = D.mission[type];
  const members = team.map(P).filter(Boolean);
  if (!members.length) return { odds: 0, exact: false };
  let odds = md.base;
  if (md.target === 'prize' && prep && prep.target) { const z = prizeById(prep.target); if (z) odds -= Math.max(0, z.crew - members.length) * 4; }
  for (const sk of def.skills) {
    const effs = members.map(p => effSkill(p, sk));
    odds += Math.max(...effs) * 4 + (effs.reduce((a, b) => a + b, 0) / effs.length) * 1.5;
  }
  if (prep && prep.supplies) odds += 10;
  if (STX() && sp('prep_mission') > 0) odds += effAmt('prep_mission', 'odds');
  const cr = prep && prep.craft && S.fleet.find(c => c.id === prep.craft);
  if (cr && md.craft) { const cs = craftStats(cr), R = D.craft.rules; odds += Math.min(R.oddsCap, cs.armor * R.armorOdds + cs.defense * R.defenseOdds) + Math.min(5, cs.sensors * 0.3) - (cr.cond < 60 ? 5 : 0); }
  if (cr && md.craft && prep.escorts && prep.escorts.length) { const R = D.craft.rules, C = CT() || {}; let b = 0; for (const id of prep.escorts) { const e = S.fleet.find(q => q.id === id); if (e) { const es = craftStats(e); b += (es.armor * R.armorOdds + es.defense * R.defenseOdds) * (C.escortOdds || 0.5); } } odds += Math.min(C.escortOddsCap || 20, Math.round(b)); }
  if (md.starBonus && S.map) odds += md.starBonus[here().star] || 0;
  if (prep && prep.hire != null && LSE()) odds += teamOdds(prep.hire, type);
  const RO = RL() ? roleOdds(type, team, prep) : null; if (RO) odds += RO.odds;
  const ro = rolesOf(prep), spec = RO ? ((ro.pilot && ro.pilot !== 'cam' && roleEff('pilot', ro.pilot) >= 3) || members.some(p => (p.skills.navigation || 0) >= 3)) : members.some(p => (p.skills.piloting || 0) >= 3 || (p.skills.navigation || 0) >= 3);
  if (!RO && spec) odds += 5;
  odds -= members.filter(p => p.health < 60).length * 5;
  { const sp = prep && prep.target && speciesById(prep.target); if (sp && md.temperRisk) odds -= sp.temper * md.temperRisk + (md.capture ? sp.size * 2 : 0); }
  { const pl = prep && prep.target && S.map && (planetById(prep.target) || (speciesById(prep.target) && planetById(speciesById(prep.target).planet))); if (pl) { const xt = D.biome[pl.biome].exposure; odds += members.filter(p => tolerances(p).includes(xt)).length * D.xr.toleranceOdds; } }
  { const pl = prep && prep.target && S.map && planetById(prep.target); if (pl && PC() && members.some(p => homeBiome(p) === pl.biome)) odds += PC().missionHomeOdds; }
  odds = Math.round(clamp(odds, 5, 95));
  const exact = spec || S.trust >= 30;
  return { odds, exact, notes: RO ? RO.notes : [], word: odds >= 80 ? 'very good' : odds >= 60 ? 'good' : odds >= 40 ? 'risky' : 'poor' };
}
function canLaunch(type, team, prep) {
  const md = MISSION_DEFS[type], def = D.mission[type]; if (!md) return 'Unknown mission.';
  if (S.map && S.map.trip && md.target !== 'prize') return 'The ship is between stars. Missions wait until it arrives.';
  if (S.map && S.map.hop && md.target !== 'prize') return 'The ship is moving between worlds. Missions wait until it is in orbit.';
  for (const id of (prep && prep.escorts) || []) { const e = S.fleet.find(q => q.id === id); if (!md.craft) return 'Only missions that fly a craft can take escorts.'; if (!e || id === prep.craft) return 'Pick escort craft other than the mission’s own.'; const w = craftReady(e); if (w) return w; }
  if (md.craft ? !S.fleet.some(c => craftReady(c) === '') : !hasRoom(md.needs)) return md.craft ? 'Needs a craft that is docked and ready. Build one in Ship → Fleet.' : 'Needs a ' + D.room[md.needs].label + '.';
  const tg = missionTargets(type); if (!tg.length) return 'Nothing here for this kind of mission right now.';
  if (md.target !== 'system' && prep && prep.target && targetBusy(prep.target) && !md.repeat) return 'A team is already out on that.';
  if (md.target !== 'system' && !(prep && tg.some(t => t.id === prep.target))) return md.target === 'lead' ? 'Pick a lead.' : md.target === 'species' ? 'Pick a species.' : md.target === 'people' ? 'Pick who to meet.' : 'Pick a world.';
  if (md.contact) { const ap = D.pp.contact.approaches[(prep && prep.approach) || 'careful']; if (!ap) return 'Pick an approach.'; if (ap.cost) { const w = afford(ap.cost); if (w) return 'Gifts: ' + w.toLowerCase(); } }
  if (prep && prep.hire != null) { if (!LSE()) return 'Hired teams are switched off in Settings.'; const w = teamReady(prep.hire, missionOdds(type, team, prep).odds); if (w) return w; }
  if (md.capture && holdFree() < 1) return 'No room to hold live specimens. Build a xenobiology lab (each holds ' + D.fauna.study.holdPerLab + ').';
  if (!team.length) return 'Pick a team.';
  if (RL() && md.craft) { const pi = rolesOf(prep).pilot; if (!pi) return 'Pick a pilot (anyone on the team, or let CAM fly remotely).'; if (pi !== 'cam' && !team.includes(pi)) return 'The pilot has to be on the team.'; }
  { const ro = rolesOf(prep), held = ['pilot', 'lead', 'spec'].map(k => ro[k]).filter(x => x && x !== 'cam'); if (new Set(held).size < held.length) return 'One person, one role.'; }
  if (team.length < def.minTeam || team.length > def.maxTeam) return 'Team size ' + def.minTeam + '–' + def.maxTeam + '.';
  if (team.some(id => !P(id) || P(id).state !== 'active')) return 'Everyone on the team must be on their feet.';
  if (team.some(id => P(id).injured)) return fullName(P(team.find(id => P(id).injured))) + ' is injured and needs to heal first.';
  if (md.craft) { const cr = prep && prep.craft && S.fleet.find(c => c.id === prep.craft); if (!cr) return 'Pick a craft.'; const w = craftReady(cr); if (w) return w; if (craftStats(cr).seats < team.length) return 'The ' + cr.name + ' only has ' + craftStats(cr).seats + ' seats.'; }
  if (S.res.fuel < missionFuel(type, prep)) return 'Not enough fuel.';
  if (prep && prep.supplies && (S.res.food < 4 || S.res.parts < 4)) return 'Supplies cost 4 food and 4 parts.';
  if (prep && prep.suits && S.res.parts < suitCost() * team.length + (prep.supplies ? 4 : 0)) return 'Sealed suits cost ' + suitCost() + ' parts each.';
  if (team.length === working().length) return 'Someone has to stay aboard.';
  return '';
}
/* ---------- auto-staffing a mission (v0.54): best results, training, or safest; protected people stay home ---------- */
function autoTeam(type, prep, how) {
  how = how || 'best'; const md = MISSION_DEFS[type], def = D.mission[type]; if (!md || !def) return { team: [], roles: {}, left: [] };
  const mins = (mgrState().personnel || {}).mins || {}, onDuty = {}; for (const p of working()) if (p.duty) onDuty[p.duty] = (onDuty[p.duty] || 0) + 1;
  const kids = new Set(); for (const id of S.order) { const k = P(id); if (k && k.state !== 'dead' && FM() && ageOf(k) < 1) for (const pa of (k.parents || [])) kids.add(pa); }
  const left = [];
  const ok = p => { const why = p.isCaptain ? 'the captain' : p.noAway ? 'kept aboard' : p.injured ? 'hurt' : p.health < (how === 'safe' ? 75 : 50) ? 'not well' : kids.has(p.id) ? 'a baby at home' : FM() && ageOf(p) < 18 ? 'too young' : councilSeatOf(p.id) && S.council && (S.council.proposal || S.council.ultimatum) ? 'needed at a council vote' : p.duty && mins[p.duty] && onDuty[p.duty] <= mins[p.duty] ? 'needed to keep ' + D.duty[p.duty].label.toLowerCase() + ' at its minimum' : '';
    if (why) left.push({ id: p.id, why }); return !why; };
  const pool = working().filter(p => p.state === 'active' && ok(p));
  const sk = p => def.skills.reduce((a, k) => a + effSkill(p, k), 0) / Math.max(1, def.skills.length);
  const cr = md.craft && prep && prep.craft && S.fleet.find(c => c.id === prep.craft), seats = cr ? craftStats(cr).seats : 99, max = Math.min(def.maxTeam, seats);
  const team = [];
  const score = t => missionOdds(type, t, Object.assign({}, prep, { roles: {} })).odds || 0;
  if (how === 'train') {   // one expert to keep them safe, then the people who most need the practice
    const ex = pool.slice().sort((a, b) => sk(b) - sk(a))[0]; if (ex) team.push(ex.id);
    for (const p of pool.filter(p => p !== ex).sort((a, b) => sk(a) - sk(b) || b.health - a.health)) { if (team.length >= Math.min(max, Math.max(def.minTeam, 3))) break; team.push(p.id); }
  } else {
    const rank = how === 'safe' ? p => sk(p) * 2 + p.health / 25 + Object.values(p.skills || {}).reduce((a, b) => a + b, 0) / 6 : sk;
    const cands = pool.slice().sort((a, b) => rank(b) - rank(a)).slice(0, 14);
    while (team.length < max) { let best = null, bs = team.length ? score(team) : -1;
      for (const p of cands) { if (team.includes(p.id)) continue; const v = score([...team, p.id]) + (how === 'safe' ? rank(p) * 0.3 : 0); if (v > bs + (team.length < def.minTeam ? -999 : 0.5)) { bs = v; best = p.id; } }
      if (!best) break; team.push(best); if (how === 'safe' && team.length >= def.minTeam + 1) break; }
  }
  const roles = {}, R = RL();
  if (R) { const pick = (role, eff) => { const c = team.filter(id => !Object.values(roles).includes(id)).map(id => [id, eff(id)]).sort((a, b) => b[1] - a[1])[0]; return c ? c[0] : null; };
    if (md.craft) { const pi = pick('pilot', id => roleEff('pilot', id)); roles.pilot = pi && roleEff('pilot', pi) >= roleEff('pilot', 'cam') ? pi : 'cam'; }
    const ld = pick('lead', id => roleEff('lead', id)); if (ld) roles.lead = ld;
    const spc = specFor(type); if (spc) { const sp = pick('spec', id => roleEff(spc.id, id)); if (sp) roles.spec = sp; } }
  return { team, roles, left: left.filter(x => x.why !== 'the captain') };
}
function setNoAway(id, on) { const p = P(id); if (!p) return 'No one.'; if (on) p.noAway = true; else delete p.noAway; return ''; }
function launch(type, team, prep) {
  S.lastTeam = S.lastTeam || {}; S.lastTeam[type] = { team: team.slice(), roles: Object.assign({}, (prep && prep.roles) || {}) };
  prep = Object.assign({}, prep || {});
  if (MISSION_DEFS[type] && MISSION_DEFS[type].target === 'system' && S.map) prep.target = S.map.here;
  const why = canLaunch(type, team, prep); if (why) return why;
  const md = MISSION_DEFS[type], def = D.mission[type];
  const o = missionOdds(type, team, prep);
  if (md.contact) { prep.approach = prep.approach || 'careful'; const ap = D.pp.contact.approaches[prep.approach]; if (ap.cost) pay(ap.cost); }
  { const sp = specFor(type), ro = rolesOf(prep); if (sp && sp.fuelSave && ro.spec && team.includes(ro.spec)) prep.fuelSaved = Math.round(missionFuel(type, prep) * Math.min(0.4, sp.fuelSave * roleEff(sp.id, ro.spec)) * 10) / 10; }
  S.res.fuel -= missionFuel(type, prep) - (prep.fuelSaved || 0); if (prep.supplies) { S.res.food -= 4; S.res.parts -= 4; } if (prep.suits) S.res.parts -= suitCost() * team.length;
  const mx = missionExposure(type, prep);
  for (const id of team) { const p = P(id); p.state = 'mission'; p.prevDuty = p.duty; p.duty = null; }
  const days = missionDays(type, prep);
  const m = { uid: S.uid++, roll: rand() * 100, feed: [], fi: 0, type, team: team.slice(), prep, odds: o.odds, exposure: mx, start: S.t, end: S.t + Math.round(days * DAY), done: false, yieldMul: 1, leadBonus: 0, sys: S.map ? S.map.here : null };
  if (md.decision && rand() < md.decision) { const ev = D.mrules.decisions[Math.floor(rand() * D.mrules.decisions.length)]; m.event = ev.id; m.decideAt = S.t + Math.round((m.end - S.t) * 0.5); }
  const cr = md.craft && S.fleet.find(c => c.id === prep.craft); if (cr) { cr.status = 'away'; m.craft = cr.id; m.escorts = []; for (const id of prep.escorts || []) { const e = S.fleet.find(q => q.id === id); if (e) { e.status = 'escort'; m.escorts.push(id); S.res.fuel = Math.max(0, S.res.fuel - Math.ceil(missionFuel(type, prep) / 2)); } } }
  if (prep.hire != null && LSE()) { const l = leaseById(prep.hire), c = l && leaseCo(l.co); if (l) { teamOut(l.id, m.uid); m.hire = l.id; log(c.name + ' went with them.', 'info'); } }
  S.missions.push(m);
  if (team.includes(S.captain)) {
    S.acting = pickActing();
    log('Captain ' + fullName(P(S.captain)) + ' is leading the ' + def.label + ' team. ' + (S.acting ? fullName(P(S.acting)) + ' has the bridge.' : 'Nobody has the bridge.'), 'info');
  }
  if (o.odds < 40) { m.warned = true; log('CAM: I estimate those odds as poor. I advise against it.', 'cam'); }
  log(def.label + ' launched with ' + team.length + ' aboard' + (prep.target && planetById(prep.target) ? ' for ' + planetById(prep.target).name : '') + '.', 'info');
  return '';
}
/* Mid-mission choices: the mission holds until you answer. The steward takes the safe option while you're away. */
function missionPhase(m) {
  if (m.done) return 'back';
  if (m.waiting) return 'waiting';
  const k = (S.t - m.start) / Math.max(1, m.end - m.start);
  return k < 0.3 ? 'outbound' : k < 0.7 ? 'on site' : 'returning';
}
function decide(uid, optId) {
  const m = S.missions.find(q => q.uid === uid); if (!m || !m.waiting) return 'Nothing to decide.';
  const ev = D.mrules.decisions.find(e => e.id === m.event), o = ev && ev.options.find(x => x.id === optId); if (!o) return 'Not an option.';
  m.odds = clamp(m.odds + o.odds, 5, 95); m.yieldMul *= o.yield; m.end = Math.max(S.t + 30, m.end + Math.round(o.days * DAY)); m.leadBonus += o.lead || 0;
  m.waiting = false; m.choice = o.id;
  log(D.mission[m.type].label + ': ' + o.label.toLowerCase() + '.', 'info'); return '';
}
/* ---------- mission reports (v0.32): the team reports in as they go; the tone follows how it will end ---------- */
function feedFill(m, t) {
  const ro = rolesOf(m.prep), nm = id => id === 'cam' ? 'CAM (remote)' : P(id) ? P(id).name.first : 'someone', crew = m.team.map(P).filter(Boolean);
  const pl = m.prep && m.prep.target && (planetById(m.prep.target) || (speciesById(m.prep.target) && planetById(speciesById(m.prep.target).planet)));
  const sps = pl && pl.scan >= 2 ? faunaOf(pl).filter(x => x.known >= 1) : [], c = m.craft && S.fleet.find(x => x.id === m.craft);
  const any = () => crew.length ? crew[Math.floor(rand() * crew.length)].name.first : 'the team';
  return t.replace(/\{pilot\}/g, ro.pilot ? nm(ro.pilot) : 'CAM (remote)').replace(/\{lead\}/g, ro.lead ? nm(ro.lead) : any()).replace(/\{spec\}/g, ro.spec ? nm(ro.spec) : any()).replace(/\{crew\}/g, any())
    .replace(/\{planet\}/g, pl ? pl.name : 'the site').replace(/\{biome\}/g, pl ? D.biome[pl.biome].label.toLowerCase() : 'open space').replace(/\{craft\}/g, c ? 'The ' + c.name : 'The craft')
    .replace(/\{species\}/g, sps.length ? sps[Math.floor(rand() * sps.length)].name : 'creature').replace(/\{system\}/g, S.map ? here().name : 'the');
}
function feedStep(m) {
  const F = D.feed; if (!F || !m.feed) return; const k = (S.t - m.start) / Math.max(1, m.end - m.start);
  while ((m.fi || 0) < F.steps.length && k >= F.steps[m.fi || 0]) {
    const ph = F.phases[m.fi || 0]; m.fi = (m.fi || 0) + 1;
    const good = m.roll != null ? m.roll <= m.odds + (rand() - 0.5) * 20 : rand() < m.odds / 100;
    let t;
    if (ph === 'event' && !(m.type === 'orbital_scan')) { const pl = m.prep && m.prep.target && (planetById(m.prep.target) || (speciesById(m.prep.target) && planetById(speciesById(m.prep.target).planet))); const E = F.events, pool = [];
      if (pl && pl.scan >= 2 && faunaOf(pl).some(x => x.known >= 1)) pool.push(...E.species); if (pl && E.biome[pl.biome]) pool.push(E.biome[pl.biome]); if (/mining|ice|salvage/.test(m.type)) pool.push(...E.ore); pool.push(...E.generic);
      t = pool[Math.floor(rand() * pool.length)]; }
    else { const B = (F.byType && F.byType[m.type] && F.byType[m.type][ph]) || F.lines[ph] || F.lines.work, L = B[good ? 'good' : 'bad']; t = L[Math.floor(rand() * L.length)]; }
    m.feed.push({ t: S.t, text: feedFill(m, t), tone: ph === 'event' ? 'event' : good ? 'good' : 'bad' }); m.news = true;
  }
}
function missionStep(step) {
  for (const m of S.missions) {
    if (m.done) continue;
    if (m.waiting) { if (m.waitAt == null) m.waitAt = S.t; if (S.offlineRun && !watchWaits(m.waitAt)) { const ev = D.mrules.decisions.find(e => e.id === m.event); decide(m.uid, (ev.options.find(o => o.safe) || ev.options[0]).id); log('The steward chose the safe option for you.', 'cam'); } else { m.end += step; continue; } }
    if (m.decideAt && !m.choice && !m.waiting && S.t >= m.decideAt) { m.waiting = true; const ev = D.mrules.decisions.find(e => e.id === m.event); if (m.feed) { m.feed.push({ t: S.t, text: 'Holding for orders: ' + ev.about, tone: 'event' }); m.news = true; } log('Decision needed on the ' + D.mission[m.type].label.toLowerCase() + ': ' + ev.about + ' (Space → Missions)', 'bad'); continue; }
    if (!m.waiting) feedStep(m);
    if (S.t >= m.end) resolveMission(m);
  }
}
const ricv = (r) => Array.isArray(r) ? ri(r[0], r[1]) : r;
function addYield(spec, mult, got, pl) {
  const out = {};
  if (spec && spec.from === 'biome' && pl) { const b = D.biome[pl.biome].resources; for (const k in b) if (!spec.only || spec.only.includes(k)) out[k] = (out[k] || 0) + b[k] * spec.mult * (0.7 + rand() * 0.6); }
  else if (spec) for (const k in spec) out[k] = (out[k] || 0) + ricv(spec[k]);
  const conv = D.mrules.convert || {};
  for (const k in out) {
    let v = Math.round(out[k] * mult); if (!v) continue;
    const to = conv[k] && k !== '_note' ? conv[k] : { [k]: 1 };
    for (const t in to) { const n = Math.round(v * to[t]); if (!n) continue; if (t === 'specimens') { S.res.research += n * 3; got.push('+' + n + ' specimen' + (n > 1 ? 's' : '') + ' (studied for research)'); continue; } S.res[t] = (S.res[t] || 0) + n; got.push('+' + n + ' ' + t); }
  }
}
function newLead(m, pl) {
  const L = D.mrules.leads, k = L[Math.floor(rand() * L.length)];
  const lead = { id: 'lead' + S.uid++, kind: k.id, label: k.label, about: k.about, sys: m.sys, planet: pl ? pl.id : null, found: S.t };
  (S.leads = S.leads || []).push(lead); return lead;
}
function pickActing() {
  if (S.heir && P(S.heir) && P(S.heir).state === 'active') return S.heir;
  const c = working().filter(p => !p.isCaptain).sort((a, b) => effSkill(b, 'leadership') - effSkill(a, 'leadership'));
  return c.length ? c[0].id : null;
}
/* ---------- v0.90: contracts. Missions that come to you: the comms team picks something up, the lab asks for a sample,
   raiders leave a trail after hitting a colony (and a trail can lead to their base). Each waits a few days in one system. ---------- */
const CT = () => (D.mrules && D.mrules.contracts) || null;
function addContract(o) { S.contracts = (S.contracts || []).filter(c => S.t < c.until); if (!o.pid && S.contracts.some(c => c.type === o.type && c.sys === o.sys)) return null; const c = Object.assign({ id: 'ct' + S.uid++, at: S.t }, o); S.contracts.push(c); return c; }
function contractsDay() {
  const C = CT(); if (!C) return; S.contracts = (S.contracts || []).filter(c => { if (S.t < c.until) return true; log('📋 ' + c.label + ': the chance has passed.', 'info'); return false; });
  if (S.map.trip) return; const sy = here(); if (!sy) return; const day = Math.floor(S.t / DAY);
  if (roomOk('comms') && working().some(p => ['comms_watch', 'decode_signal'].includes(p.duty)) && rand() < C.commsDaily) {
    const c = addContract({ type: 'comms_trace', sys: sy.id, label: 'A signal the comms team picked up', until: S.t + C.days * DAY, prize: rand() < C.commsPrize });
    if (c) log('📡 The comms team picked something up nearby: Space → Missions → Trace a signal. About ' + C.days + ' days to act.', 'alert'); }
  if (roomOk('lab') && working().some(p => ['research_shift', 'analyze_samples'].includes(p.duty)) && rand() < C.labDaily) {
    const pls = sy.planets.filter(p => p.scan >= 1 && p.biome !== 'gas_giant'); if (pls.length) { const pl = pls[Math.floor(rand() * pls.length)];
      const c = addContract({ type: 'lab_request', sys: sy.id, planet: pl.id, label: 'Samples from ' + pl.name + ' for the lab', until: S.t + C.days * DAY });
      if (c) log('🔬 The research team needs samples from ' + pl.name + ': Space → Missions → Fetch for the lab.', 'alert'); } }
  { const tr = traderHere(), dk = S.fh && S.fh.dock && S.fh.dock.station; if ((tr || dk) && rand() < (C.convoyDaily || 0)) {   // v0.93: someone needs guarding
      const near = S.map.systems.filter(q => !q.br === !sy.br && q.id !== sy.id).map(q => [q, lyBetween(q, sy)]).sort((a, b) => a[1] - b[1]).slice(0, 4), to = near.length ? near[Math.floor(rand() * near.length)][0] : sy;
      const who = tr ? 'A ' + (D.ppl[tr] ? D.ppl[tr].name : 'trader') + ' trader' : 'A freighter at the station';
      const c = addContract({ type: 'escort_convoy', sys: sy.id, to: to.id, people: tr || null, label: who + ' needs an escort to ' + to.name, until: S.t + C.days * DAY });
      if (c) log('🛡 ' + c.label + ': Space → Missions → Escort a convoy. About ' + C.days + ' days to answer.', 'alert'); } }
}
function raidTrail(col, goods) {   // after raiders loot a colony
  const C = CT(); if (!C) return; const c = addContract({ type: 'track_raiders', sys: col.sys, col: col.id, goods, label: 'The raiders who hit ' + col.name, until: S.t + C.trailDays * DAY });
  if (c) log('🎯 The raiders left a trail from ' + col.name + '. Get there within ' + C.trailDays + ' days to go after them: Space → Missions → Track the raiders.', 'alert');
}
function contractReward(m, result, got) {
  const c = (S.contracts || []).find(x => x.id === (m.prep && m.prep.target)); if (!c) return; const C = CT(), ok0 = result === 'great' || result === 'success' || result === 'partial', k = result === 'great' ? 1.3 : result === 'partial' ? 0.5 : 1;
  S.contracts = S.contracts.filter(x => x !== c); if (m.type === 'breakout') return breakoutResult(c, ok0, got); try { jobOnContract(c, ok0); } catch (e) {} if (!ok0) { got.push(m.type === 'track_raiders' || m.type === 'raider_base' ? 'it was an ambush' : m.type === 'escort_convoy' ? 'raiders took the convoy' : 'nothing came of it'); if (m.type === 'escort_convoy' && FR()) attackTrail(c.sys, 'The raiders who took the convoy'); return; }
  if (m.type === 'track_raiders') { const back = []; for (const r in c.goods || {}) { const n = Math.floor(c.goods[r] * C.recover * k); if (n) { S.res[r] = (S.res[r] || 0) + n; back.push(n + ' ' + r); } } if (back.length) got.push('recovered ' + back.join(', '));
    if (rand() < C.capturePrisoners && CB()) { S.prisoners = S.prisoners || []; const n = Math.min(ri(1, 2), Math.max(0, brigCap() - brigUsed())); for (let i = 0; i < n; i++) S.prisoners.push(makePrisoner('poignant', 'raider trail')); if (n) got.push(n + ' raider' + (n > 1 ? 's' : '') + ' taken prisoner'); }
    if (rand() < C.baseChance) { const near = S.map.systems.filter(q => !q.br === !here().br && q.id !== c.sys).map(q => [q, lyBetween(q, here())]).sort((a, b) => a[1] - b[1]).slice(0, 3); const sy = near.length ? near[Math.floor(rand() * near.length)][0] : here();
      addContract({ type: 'raider_base', sys: sy.id, label: 'A raider base at ' + sy.name, until: S.t + C.baseDays * DAY }); got.push('the trail leads to a raider base at ' + sy.name); log('🎯 The trail leads to a raider base at ' + sy.name + '. Space → Missions → Assault a raider base, within ' + C.baseDays + ' days.', 'alert'); } }
  else if (m.type === 'raider_base') { if (CB()) { makePrize(); got.push('one of their ships, left for us to board'); } S.prisoners = S.prisoners || []; const n = Math.min(ri(1, 3), Math.max(0, brigCap() - brigUsed())); for (let i = 0; i < n; i++) S.prisoners.push(makePrisoner('poignant', 'raider base')); if (n) got.push(n + ' prisoner' + (n > 1 ? 's' : '')); for (const p of awake()) moodlet(p, 'We hit the raiders back', 4, 4); }
  else if (m.type === 'escort_convoy') { if (ECO()) { const cr = Math.round(ri(C.convoyCredits[0], C.convoyCredits[1]) * k); econ().treasury += cr; got.push(credFmt(cr) + ' for the job'); }
    for (const r in C.convoyGoods || {}) { const n = Math.round(ri(C.convoyGoods[r][0], C.convoyGoods[r][1]) * k); if (n) { S.res[r] = (S.res[r] || 0) + n; got.push(n + ' ' + r); } }
    if (c.people && S.peoples && S.peoples[c.people]) { S.peoples[c.people].attitude = clamp((S.peoples[c.people].attitude || 0) + 4, -100, 100); got.push('goodwill with the ' + (D.ppl[c.people] ? D.ppl[c.people].name : 'traders')); } }
  else if (m.type === 'lab_request') { const v = Math.round(ri(C.labResearch[0], C.labResearch[1]) * k); S.res.research = (S.res.research || 0) + v; got.push('+' + v + ' research for the lab'); for (const p of working().filter(q => q.dept === 'science' || ['research_shift', 'analyze_samples'].includes(q.duty))) moodlet(p, 'Got the samples we needed', 4, 3); }
  else if (m.type === 'comms_trace') { if (c.prize && CB()) { makePrize(); got.push('a disabled ship at the source, to board'); } else if (rand() < 0.5) { const sy = here(), pl = sy.planets[Math.floor(rand() * sy.planets.length)]; if (pl) { const l = newLead(m, pl); got.push('a lead: ' + l.label.toLowerCase()); } } }
}
function resolveMission(m) {
  const def = D.mission[m.type], md = MISSION_DEFS[m.type] || {};
  const r = m.roll != null ? m.roll : rand() * 100;
  let result = r <= m.odds * 0.25 ? 'great' : r <= m.odds ? 'success' : r <= m.odds + (100 - m.odds) * 0.5 ? 'partial' : 'failure';
  let disaster = result === 'failure' && rand() < 0.3;
  if (result !== 'failure') { bump('missions_ok'); bump('mission:' + m.type); }
  const spY = specFor(m.type), roY = rolesOf(m.prep), yB = spY && spY.yieldPer && roY.spec && m.team.includes(roY.spec) ? 1 + Math.min(0.3, spY.yieldPer * roleEff(spY.id, roY.spec)) : 1;
  const mult = { great: 1.5, success: 1, partial: 0.5, failure: 0 }[result] * (m.yieldMul || 1) * yB * cMul('yieldMul');
  if ((result === 'great' || result === 'success') && CO()) gainInfluence(CO().influence.mission);
  const spT = m.prep && m.prep.target && speciesById(m.prep.target), pT = m.prep && typeof m.prep.target === 'string' && m.prep.target.startsWith('ppl:') ? m.prep.target.split(':') : null;
  const got = [], pl = m.prep && m.prep.target && (planetById(m.prep.target) || (spT && planetById(spT.planet)) || (pT && planetById(pT[2])));
  const cr0 = m.craft && S.fleet.find(c => c.id === m.craft), haul = md.cargo && cr0 ? clamp(craftStats(cr0).cargo / D.craft.rules.cargoBase, 0.5, 3) : 1;
  if (mult) {
    if (md.research) { const v = Math.round(ricv(md.research) * mult); if (v) { S.res.research += v; got.push('+' + v + ' research'); } }
    addYield(md.yield, mult * haul, got, pl);
    if (md.scanTo && pl && pl.scan < md.scanTo) {
      pl.scan = md.scanTo;
      if (md.scanTo === 1) got.push(pl.name + ' is a ' + D.biome[pl.biome].label.toLowerCase() + ' (' + pl.gravity + ' gravity, ' + pl.atmosphere + ' air, ' + D.biome[pl.biome].exposure + ' exposure)');
      else got.push(pl.name + ' is now ' + (md.scanTo === 2 ? 'surveyed: resources and hazards mapped' : 'scouted: ready for samples and settlement plans'));
    }
    if (md.scanTo && pl) for (const v of revealOnPlanet(pl.id)) got.push('found ' + v.name + ' (' + D.vlg.kinds[v.kind].label.toLowerCase() + ' of the ' + peopleName(v.pid) + ')');
    if (m.type === 'investigate_lead') {
      const lead = (S.leads || []).find(l => l.id === m.prep.target);
      if (lead) { const k = D.mrules.leads.find(x => x.id === lead.kind); addYield(k.yield, mult, got, null); S.leads = S.leads.filter(l => l !== lead); const tp = lead.planet && planetById(lead.planet); addTrophy('investigate_lead', { lead: k.label, planet: tp ? tp.name : here().name }, got); if (k.note) log('CAM: Filed for later. ' + k.note, 'cam'); }
    }
    if (md.contact && pT) firstContact(pT[1], pT[2], m.prep.approach || 'careful', result, got);
    if ((m.type === 'survey_landing' || m.type === 'orbital_scan') && pl && pl.people && S.peoples[pl.people].contact === 0 && (m.type === 'survey_landing' || D.ppl[pl.people].tech >= 2)) { S.peoples[pl.people].contact = 1; got.push('signs of a people on ' + pl.name + (m.type === 'orbital_scan' ? ': lights on the night side' : ': tracks, tended ground, things made') + '. A first contact mission is possible'); }
    if (m.type === 'survey_landing' && pl && !pl.landed) { pl.landed = true; addTrophy('first_landing', { planet: pl.name }, got); }
    if (md.reveal && pl) { const hid = faunaOf(pl).filter(x => x.known < 1), n = Math.ceil(faunaOf(pl).length * md.reveal * Math.min(1, mult)); const seen = hid.slice(0, n); seen.forEach(x => { x.known = 1; }); if (seen.length) got.push('new life: ' + seen.map(x => x.name).join(', ')); else if (!faunaOf(pl).length) got.push('no life found'); }
    if (md.sample && pl) { const c = faunaOf(pl).filter(x => x.known === 1); if (c.length) { const x = c[Math.floor(rand() * c.length)]; x.known = 2; got.push('samples of the ' + x.name); } }
    if (md.capture && spT) { const n = Math.min(holdFree(), Math.max(1, Math.round(ri(D.fauna.yields.capture[0], D.fauna.yields.capture[1]) * Math.min(1, mult)))); if (n > 0) { if (!spT.captured) { spT.captured = true; addTrophy('first_capture', { species: spT.name }, got); } putInLabs(spT.id, n); spT.pop = Math.max(0, spT.pop - n); spT.known = Math.max(spT.known, 2); got.push(n + ' live ' + spT.name + (n > 1 ? 's' : '') + ' in holding'); } }
    if (md.hunt && spT && result === 'great') addTrophy('great_hunt', { species: spT.name }, got);
    if (md.hunt && spT) { const Y = D.fauna.yields.hunt, spec = {}; for (const k in Y) spec[k] = Y[k] * spT.size; addYield(spec, mult * haul, got, null); spT.pop = Math.max(0, spT.pop - ri(5, 12)); spT.known = Math.max(spT.known, 2);
      if (spT.pop <= 0) log('The ' + spT.name + ' is gone from ' + planetById(spT.planet).name + '. We hunted it out.', 'bad'); else if (spT.pop < 30) log('CAM: The ' + spT.name + ' population is thinning (' + spT.pop + '% left). Another few hunts could finish it.', 'cam'); }
    if (m.type === 'orbital_scan') S.trust = clamp(S.trust + 1, 0, 100);
    if ((md.leadChance || m.leadBonus) && rand() < (md.leadChance || 0) + (m.leadBonus || 0)) { const l = newLead(m, pl); got.push('a lead: ' + l.label.toLowerCase() + (pl ? ' on ' + pl.name : '')); }
  }
  if (m.type === 'board') boardResult(m, result, got);
  let note = '';
  for (const id of m.team) {
    const p = P(id); if (m.exposure && m.exposure.per) dose(p, m.exposure.type, 'all', m.exposure.per); p.state = 'active'; p.duty = p.prevDuty || null; delete p.prevDuty;
    for (const sk of def.skills) gainXp(p, sk, mult ? 5 : 2);
    if (p.isCaptain) gainXp(p, 'leadership', 4);
  }
  if (disaster) {
    const victim = P(m.team[Math.floor(rand() * m.team.length)]);
    victim.health = Math.max(5, victim.health - 50);
    const crd = m.craft && S.fleet.find(c => c.id === m.craft); if (crd) crd.cond = Math.max(0, crd.cond - D.craft.rules.disasterDamage);
    const sp0 = specFor(m.type), ro0 = rolesOf(m.prep), save = sp0 && sp0.saveLife && ro0.spec && m.team.includes(ro0.spec) && P(ro0.spec).state !== 'dead' ? Math.min(0.6, sp0.saveLife * roleEff(sp0.id, ro0.spec)) : 0;
    if (rand() < 0.35 * (1 - save) * (crd && craftStats(crd).care ? 1 - D.craft.rules.careSave : 1)) { kill(victim, 'died on the ' + def.label.toLowerCase()); if (m.warned) S.trust = clamp(S.trust - 3, 0, 100); note = ' ' + fullName(victim) + ' did not come back.'; }
    else note = ' ' + fullName(victim) + ' was badly hurt.';
  }
  contractReward(m, result, got);
  { const c = m.craft && S.fleet.find(q => q.id === m.craft); if (c && FR() && raidsOn() && !disaster) { const r0 = flightAttack({ craft: c, escorts: (m.escorts || []).map(id => S.fleet.find(q => q.id === id)).filter(Boolean), hold: m.haul || {}, people: m.team.length, crew: m.team, from: m.sys, at: m.sys, noLoss: true, quiet: true }); if (r0) got.push(r0 === 'drove' ? 'raiders tried for us on the way home and were driven off' : 'raiders hit us on the way home'); } }
  if (m.hire != null && D.lse) teamJobDone(m, result, disaster);
  { const c = m.craft && S.fleet.find(q => q.id === m.craft); if (c) c.status = 'docked'; for (const id of m.escorts || []) { const e = S.fleet.find(q => q.id === id); if (e && e.status === 'escort') e.status = 'docked'; } }
  m.done = true; m.result = disaster ? 'disaster' : result; m.got = got.slice();
  if (m.feed) { const words = D.feed ? D.feed.debrief : {}; m.debrief = { result: m.result, text: (words[m.result] || '') + note, got: got.slice(), team: m.team.map(id => ({ id, name: P(id) ? fullName(P(id)) : '?', state: P(id) ? P(id).state : 'dead', health: P(id) ? Math.round(P(id).health) : 0 })), exposure: m.exposure ? Object.assign({}, m.exposure) : null, odds: m.odds, days: Math.round((S.t - m.start) / DAY * 10) / 10 };
    m.feed.push({ t: S.t, text: 'Back aboard. ' + (words[m.result] || '') + (got.length ? ' Brought back: ' + got.join(', ') + '.' : '') + note, tone: /great|success/.test(m.result) ? 'good' : 'bad' }); m.news = true; }
  S.stats.missions++;
  newsMood({ great: 'missionGreat', success: 'missionSuccess', partial: 'missionPartial', failure: 'missionFailure', disaster: 'missionDisaster' }[m.result], m.team);
  const words = { great: 'A great haul.', success: 'Success.', partial: 'Partial success.', failure: 'They came back empty-handed.' };
  say('missionBack', { mission: def.label, result: (disaster ? 'Disaster.' : words[result]) + (got.length ? ' ' + got.join(', ') + '.' : '') + note });
  if (m.team.includes(S.captain) && P(S.captain) && P(S.captain).state === 'active') S.acting = null;
}

/* ---------- people over time ---------- */
function gainXp(p, sk, n) {
  if (!D.skill[sk]) return;
  p.xp[sk] = (p.xp[sk] || 0) + n;
  const lvl = p.skills[sk] || 0, need = (lvl + 1) * 10;
  if (lvl < 5 && p.xp[sk] >= need) { p.xp[sk] -= need; p.skills[sk] = lvl + 1; log(fullName(p) + ' improved at ' + D.skill[sk].label + ' (level ' + (lvl + 1) + ').', 'good'); }
}
/* ---------- mishaps (v0.53): rare accidents aboard ---------- */
function mishapDay() {
  const M = D.life && D.life.mishaps; if (!M || !M.on || S.offlineRun && S.cfg.safeOffline) return;
  const lifts = S.rooms.filter(r => r.type === 'lift' && r.built); if (!lifts.length) return;
  for (const r of lifts) {
    const open = (S.shafts || []).find(sh => sh.id === r.shaft) && shaftStatus(r.shaft).some(x => x.state === 'building' || x.state === 'pending');
    const ch = M.liftDaily * (r.cond < 40 ? M.badLiftMul : 1) * (open ? M.openShaftMul : 1);
    if (rand() >= ch) continue;
    const who = working().filter(p => !p.isCaptain && ageOf(p) >= 14 && !p.injured); if (!who.length) return;
    const p = who[Math.floor(rand() * who.length)], dk = (S.decks[r.deck || 0] && S.decks[r.deck || 0].name) || 'deck ' + ((r.deck || 0) + 1), fill = t => t.replace('{name}', fullName(p)).replace('{deck}', dk);
    if (rand() < M.deathChance) { log(fill(M.lines.dead), 'bad'); kill(p, 'fell down a lift shaft'); }
    else { p.health = Math.max(5, p.health - ri(M.injury[0], M.injury[1])); log(fill(M.lines.hurt), 'bad'); }
    log(M.lines.cam, 'cam'); return;
  }
}
function kill(p, why) {
  p.state = 'dead'; p.duty = null; p.diedAt = S.t; p.cause = why;
  S.stats.deaths++;
  if (S.heir === p.id) S.heir = null;
  if (FM()) scheduleFuneral(p);
  if (isAlien(p) && S.peoples[p.species] && PC()) { const st = S.peoples[p.species]; st.attitude = clamp(st.attitude + PC().deathAttitude, -100, 100); log(D.ppl[p.species].name.replace(/^./, c => c.toUpperCase()) + ' will hear that ' + fullName(p) + ' died with us. They are ' + attWord(st.attitude) + ' toward us now.', 'bad'); }
  if (p.isCaptain) succession(p);
  checkOver();
}
function succession(old) {
  old.isCaptain = false;
  let heir = S.heir && P(S.heir) && ['active', 'reviving', 'mission'].includes(P(S.heir).state) ? P(S.heir) : null;
  let picked = false;
  if (!heir) {
    const c = awake().filter(q => !FM() || ageOf(q) >= 18).sort((a, b) => (effSkill(b, 'leadership') + b.aiPriority / 25) - (effSkill(a, 'leadership') + a.aiPriority / 25));
    heir = c[0] || null; picked = !!heir;
  }
  if (!heir) { S.captain = null; return; }
  heir.isCaptain = true; heir.line = (old.line || 1) + 1; S.captain = heir.id; S.heir = null; S.acting = null;
  say('captainDied', { name: fullName(old), heir: fullName(heir) });
  if (picked) { say('aiPicked', { heir: fullName(heir) }); S.flags.aiPickedCaptain = true; }
}
function checkOver() {
  if (!awake().length && !sleepers().length) { S.over = true; log('There is no one left. The Virgin Gale drifts on, silent.', 'alert'); }
}
function checkAct() {
  const n = awake().length;
  if (S.act < 2 && n >= 5) { S.act = 2; say('act2'); }
  if (S.act < 3 && n >= 12) { S.act = 3; say('act3'); }
}
function computeSuggestion() {
  const sl = sleepers(); if (!sl.length) { S.suggestion = null; return; }
  const aw = awake(), has = sk => aw.some(p => (p.skills[sk] || 0) >= 2);
  const foodDays = S.res.food / Math.max(1, aw.length);
  const want = !has('repair') ? ['repair', 'We need hands to build a med bay.'] :
    !has('cryo_tech') ? ['cryo_tech', 'A cryo technician would make revivals safer and slow pod failure.'] :
    foodDays < 10 ? ['botany', 'Food is running low. We need someone who can grow it.'] :
    !has('reactor_ops') ? ['reactor_ops', 'The reactor needs a trained hand.'] :
    !has('life_systems') ? ['life_systems', 'Air and water systems need tending.'] :
    !has('piloting') && hasRoom('hangar') ? ['piloting', 'The hangar needs a pilot.'] : ['', 'This one matters. I would rather not say why yet.'];
  let c = want[0] ? sl.filter(p => (p.skills[want[0]] || 0) >= 2) : [];
  if (!c.length) c = sl.slice();
  c.sort((a, b) => (want[0] ? (b.skills[want[0]] || 0) - (a.skills[want[0]] || 0) : 0) || b.aiPriority - a.aiPriority || (a.podCondition - b.podCondition));
  S.suggestion = { id: c[0].id, reason: want[1] };
}

/* ---------- the daily tick ---------- */
const okRooms = type => S.rooms.filter(r => r.type === type && r.built && r.cond >= 30 && isLinked(r) && !r.sealedIn);
const okCount = type => Math.round(okRooms(type).reduce((a, r) => a + r.size * TIER(r).out, 0) * 100) / 100;   // bigger rooms count for more
function slots(type) { return okRooms(type).reduce((a, r) => a + Math.max(1, Math.round((D.room[type].staff || 1) * r.size)) + TIER(r).slots, 0); }
/* Workers fill a room's staff slots at full strength; extra people help at 25%. */
function shiftOutput(dutyId) { return shiftOutput0(dutyId) * workMul(); }
function shiftOutput0(dutyId) {
  const d = D.duty[dutyId];
  if (d && d.room === 'cryo_bay' && !vaultReach()) return 0;   // nobody can get down to the vault yet
  if (STX()) { if (STX().aliases[dutyId]) return 0; const room = STX()._of[dutyId], stn = room && STX().stations[room];
    if (stn && stn.crew === dutyId) { const ds = stationDuties(room), n = slots(room);
      const ws = working().filter(p => ds.includes(p.duty) && !p.injured).map(p => Math.max(...stn.skills.map(k => effSkill(p, k)), effSkill(p, D.duty[p.duty].skill)) * bestAt(p, p.duty) * pMul(p)).sort((a, b) => b - a);
      return ws.reduce((a, e, i) => a + (i < n ? e : e * 0.25), 0); } }
  const ws = working().filter(p => p.duty === dutyId && !p.injured).map(p => effSkill(p, d.skill) * bestAt(p, dutyId) * pMul(p)).sort((a, b) => b - a);
  if (d.room === 'anywhere') return ws.reduce((a, b) => a + b, 0);
  const n = slots(d.room);
  return ws.reduce((a, e, i) => a + (i < n ? e : e * 0.25), 0);
}
/* Power first: reactors, crew, storage batteries. Sets S.power for the day. */
function powerStep(apply) {
  const reactors = okCount('reactor'), fueled = S.res.fuel > 0;
  const crew = reactors && fueled ? shiftOutput('reactor_shift') * 2 : 0;
  const pp = partPower(), gen = ((reactors && fueled ? reactors * 30 + crew : 4) + pp.make) * balProd('power');
  const use = S.rooms.filter(r => r.built && r.cond >= 30 && isLinked(r)).reduce((a, r) => a + Math.max(0, -D.room[r.type].power) * r.size * TIER(r).power, 0) + pp.use;
  const cap = okCount('power_storage') * 30;
  let battery = Math.min(S.battery || 0, cap), short = false;
  const net = gen - use;
  if (net >= 0) battery = Math.min(cap, battery + net);
  else if (battery >= -net) battery += net;
  else { battery = 0; short = true; }
  if (apply) { S.power = { gen: r1(gen), use: r1(use), short, crew: r1(crew), reactors }; S.battery = r1(battery); S.batteryCap = cap; }
  return { gen, use, short, cap, battery };
}
/* Every daily resource flow, itemized. The day applies these; the status panel shows them. */
/* ---------- production records (v0.55): what each source made and used, today and over the voyage ---------- */
const PRODK = ['food', 'water', 'air', 'power', 'fuel', 'research', 'parts', 'metals', 'organics'];
const prodKey = l => String(l).replace(/\s*×[\d.]+/g, '').replace(/\d+(\.\d+)?%?/g, '#').replace(/\s+/g, ' ').trim();
/* ---------- the pantry (v0.65): what kind of food is in the stores; a varied diet lifts morale ---------- */
const PAN = () => D.life && D.life.pantry;
function pantryDay(fl, otherFood) {
  const K = PAN(); if (!K) return; const T = K.types.map(t => t.id); S.pantry = S.pantry || Object.fromEntries(T.map(t => [t, (K.start[t] || 0) * (S.res.food || 0)]));
  const add = (mix, v) => { for (const t in mix) S.pantry[t] = (S.pantry[t] || 0) + v * mix[t]; };
  const herdAlien = (() => { let a = 0, t = 0; for (const h of S.herds || []) { if (h.tame < D.hb.herds.domesticAt) continue; const d = herdDef(h), v = d.uses.includes('food') ? h.count * d.size : 0; t += v; if (!d.earth) a += v; } return t ? a / t : 0; })();
  for (const x of fl.F.food || []) if (x.v > 0) { if (x.src.startsWith('Herd produce')) { add({ dairy: 1 - herdAlien, alien: herdAlien }, x.v); continue; } const m = K.sources.find(([pre]) => x.src.startsWith(pre)); add(m ? m[1] : K.otherTo, x.v); }
  const meat = S.meatToday || 0; if (meat) add({ meat: 1 }, meat); S.meatToday = 0;
  const alien = S.alienFoodToday || 0; if (alien) add({ alien: 1 }, alien); S.alienFoodToday = 0;
  if (otherFood > meat + alien) add(K.otherTo, otherFood - meat - alien);
  const sum = T.reduce((a, t) => a + Math.max(0, S.pantry[t] || 0), 0), want = Math.max(0, S.res.food || 0);   // eating and everything else: scale to what's really in the stores
  for (const t of T) S.pantry[t] = sum > 0 ? Math.max(0, S.pantry[t] || 0) * want / sum : (K.start[t] || 0) * want;
}
function pantryMix() { const K = PAN(); if (!K || !S.pantry) return []; const tot = K.types.reduce((a, t) => a + (S.pantry[t.id] || 0), 0) || 1; return K.types.map(t => ({ id: t.id, label: t.label, icon: t.icon, n: Math.round(S.pantry[t.id] || 0), share: (S.pantry[t.id] || 0) / tot })); }
function dietVariety() { const K = PAN(); if (!K || !S.pantry || (S.res.food || 0) < 1) return 0; return pantryMix().filter(x => x.share >= K.variety.countAt).length; }
function dietMood() { const K = PAN(); if (!K) return 0; const n = dietVariety(); return n ? (K.variety.mood[String(Math.min(6, n))] || 0) : 0; }
function recordProd(fl) {
  const P0 = S.prod = S.prod || { days: [], src: {}, res: {}, snap: null }, today = Math.floor(S.t / DAY);
  const other = {}; if (P0.snap) for (const k of PRODK) if (k !== 'air' && k !== 'power') { const d = (S.res[k] || 0) - (fl.sum[k] || 0) - P0.snap[k]; if (Math.abs(d) > 0.05) other[k] = Math.round(d * 10) / 10; }
  const row = { day: today, res: {}, src: {} };
  for (const k of PRODK) { let made = 0, used = 0;
    for (const x of fl.F[k] || []) { const key = k + '|' + prodKey(x.src), L = P0.src[key] = P0.src[key] || { k, label: x.src, made: 0, used: 0, days: 0, best: 0, bestDay: 0, first: today, zero: 0 };
      L.label = x.src; L.days++; if (x.v > 0) { made += x.v; L.made += x.v; if (x.v > L.best) { L.best = x.v; L.bestDay = today; } } else used -= x.v, L.used -= x.v; L.last = x.v; L.lastDay = today; row.src[key] = x.v; }
    if (other[k]) { const key = k + '|Other', L = P0.src[key] = P0.src[key] || { k, label: 'Other: missions, trades, building, events', made: 0, used: 0, days: 0, best: 0, bestDay: 0, first: today, zero: 0 };
      L.days++; if (other[k] > 0) { made += other[k]; L.made += other[k]; } else { used -= other[k]; L.used -= other[k]; } L.last = other[k]; L.lastDay = today; row.src[key] = other[k]; }
    for (const key in P0.src) if (P0.src[key].k === k && P0.src[key].lastDay !== today && P0.src[key].lastDay === today - 1) P0.src[key].zero = (P0.src[key].zero || 0) + 1;   // a source that went quiet
    row.res[k] = { made: Math.round(made * 10) / 10, used: Math.round(used * 10) / 10 };
    const R = P0.res[k] = P0.res[k] || { made: 0, used: 0 }; R.made += made; R.used += used; }
  P0.days.push(row); if (P0.days.length > 30) P0.days.shift();
  pantryDay(fl, Math.max(0, other.food || 0));
  P0.snap = {}; for (const k of PRODK) P0.snap[k] = S.res[k] || 0;
}
function prodReport() {   // for the Production page
  const P0 = S.prod || { days: [], src: {}, res: {} }, D7 = P0.days.slice(-7), today = P0.days[P0.days.length - 1];
  return PRODK.map(k => { const t = today ? today.res[k] : { made: 0, used: 0 }, wk = D7.map(r => (r.res[k] ? r.res[k].made - r.res[k].used : 0)), avg = wk.length ? wk.reduce((a, b) => a + b, 0) / wk.length : 0;
    const half = Math.floor(wk.length / 2), a = wk.slice(0, half), b = wk.slice(half), m = x => x.length ? x.reduce((p, q) => p + q, 0) / x.length : 0, trend = wk.length >= 4 ? m(b) - m(a) : 0;
    const srcs = Object.keys(P0.src).filter(key => P0.src[key].k === k).map(key => Object.assign({ key, today: today && today.src[key] != null ? today.src[key] : 0, week: D7.reduce((acc, r) => acc + (r.src[key] || 0), 0), series: P0.days.map(r => r.src[key] || 0) }, P0.src[key]));
    return { k, made: t ? t.made : 0, used: t ? t.used : 0, net: t ? Math.round((t.made - t.used) * 10) / 10 : 0, avg: Math.round(avg * 10) / 10, trend: Math.round(trend * 10) / 10, life: P0.res[k] || { made: 0, used: 0 }, stock: S.res[k] || 0, series: P0.days.map(r => r.res[k] ? Math.round((r.res[k].made - r.res[k].used) * 10) / 10 : 0), srcs };
  });
}
/* v0.99: balance sliders (Settings → Resources, for testing): production per resource and how much everyone uses, 25–300%, default 100% */
function balProd(k) { const B = S.cfg && S.cfg.bal; return B && B.prod && B.prod[k] != null ? B.prod[k] : 1; }
function balUse() { const B = S.cfg && S.cfg.bal; return B && B.use != null ? B.use : 1; }
function setBalance(k, v) { S.cfg.bal = S.cfg.bal || { prod: {}, use: 1 }; S.cfg.bal.prod = S.cfg.bal.prod || {}; const x = Math.round(clamp(+v || 1, 0.25, 3) * 100) / 100; if (k === 'use') S.cfg.bal.use = x; else S.cfg.bal.prod[k] = x; SSC = null; }
function resetBalance() { S.cfg.bal = { prod: {}, use: 1 }; SSC = null; }
function visitorLoad() {   // v0.99: visitors use the host's supplies: ships' and the public's visitors for the hours they're aboard (~60%), tenants' staff and teams fully (they live here)
  let n = 0, f = 0; for (const gid of S.guests || []) { const g = S.people[gid]; if (!g || !g.guest) continue; n++; f += /^(ten|tm)/.test(g.guest.from || '') ? 1 : 0.6; } return { n, f: Math.round(f * 10) / 10 };
}
function flows() {
  const n = awake().length, out = shiftOutput, pf = (S.power.short ? 0.6 : 1) * shipStats().heat.factor, US = balUse();
  const F = { food: [], water: [], air: [], power: [], fuel: [], research: [], parts: [], metals: [], organics: [] }, H = {};
  const add = (k, src, v) => { if (Math.abs(v) > 0.001) F[k].push({ src, v: Math.round(v * 100) / 100 }); };
  const hint = (k, t) => { (H[k] = H[k] || []).push(t); };
  if ((S.prisoners || []).length && D.ev && D.ev.combat) add('food', 'Prisoners in the brig (' + S.prisoners.length + ')', -S.prisoners.length * D.ev.combat.prisoners.food);
  const reactors = okCount('reactor'), fueled = S.res.fuel > 0;
  if (reactors && fueled) { add('power', 'Reactor' + (reactors > 1 ? ' ×' + reactors : '') + ' (automatic)', reactors * 30); add('power', 'Reactor crew', out('reactor_shift') * 2); }
  else add('power', reactors ? 'Backup cells (no fuel!)' : 'Backup cells (no working reactor!)', 4);
  const byType = {};
  for (const r of S.rooms) if (r.built && r.cond >= 30 && isLinked(r) && D.room[r.type].power < 0) byType[r.type] = (byType[r.type] || 0) + D.room[r.type].power * r.size * TIER(r).power;
  for (const t in byType) add('power', D.room[t].label, byType[t]);
  if (S.fauna) add('food', 'Live specimens', -heldTotal() * 0.2);
  if (S.herds) { const H = D.hb.herds; let eat = 0; const pr = { food: 0, fiber: 0, research: 0 };
    for (const h of S.herds) { const d = herdDef(h); eat += h.count * d.size * H.feedPerSize; if (h.tame >= H.domesticAt) for (const u of d.uses) if (pr[u] !== undefined) pr[u] += h.count * d.size * H.produce[u] * (h.health / 100) * (d.yieldMul || 1); }
    add('food', 'Herds (feed)', -eat); add('food', 'Herd produce (eggs, milk, honey)', pr.food); add('organics', 'Fiber and wool', pr.fiber); add('research', 'Lab animals', pr.research); if (D.hb.breeds) add('research', 'Studying our own breeds', breedsAboard() * D.hb.breeds.researchPerBreed);
    add('food', 'Pets', -S.order.filter(id => S.people[id] && S.people[id].pet && !['dead', 'colony', 'colony_reviving', 'departed', 'captive'].includes(S.people[id].state)).length * D.hb.pets.food); }
  { const pp = partPower(); add('power', 'Solar wings', pp.make); add('power', 'Hull parts (shields, sensors, turrets)', -pp.use); }
  if (reactors && fueled) add('fuel', 'Reactor burn', -reactors * 0.6 * (1 - (STX() ? effAmt('refuel_reactor', 'fuelSave') : (out('refuel_reactor') > 0 ? 0.33 : 0))));
  const hydro = okCount('hydroponics');
  if (hydro && LSE() && leasePerk('crops')) add('food', 'Tenant fertilizer', hydro * 1.5 * pf * leasePerk('crops'));
  if (hydro) { add('food', 'Hydroponics' + (hydro > 1 ? ' ×' + hydro : '') + ' (automatic)', hydro * 1.5 * pf); add('food', 'Crop crew', out('tend_crops') * 1.3 * pf); if (STX() && sp('crossbreed_crops') > 0) add('food', 'Botanist (better strains)', (hydro * 1.5 + out('tend_crops') * 1.3) * effAmt('crossbreed_crops', 'foodMul') * pf); }
  const aqua = okCount('aquaculture');
  if (aqua) { add('food', 'Aquaculture' + (aqua > 1 ? ' ×' + aqua : '') + ' (automatic)', aqua * 1 * pf); add('food', 'Fish tank crew', out('fish_tanks') * 0.8 * pf); }
  const cooks = out('cook_meals') > 0, aw = awake(), nh = Math.round(aw.filter(p => !isAlien(p) || D.ppl[p.species].family === 'human').reduce((a, p) => a + (FM() && ageOf(p) < 12 ? FM().kidFood : 1), 0) * 10) / 10, groups = {};
  for (const p of aw) if (isAlien(p) && D.ppl[p.species].family !== 'human') (groups[p.species] = groups[p.species] || []).push(p);
  add('food', 'Meals for ' + nh + (cooks ? '' : ' (no cook: 10% waste)'), -nh * (cooks ? 1 : 1.1) * cMul('foodMul') * US);
  const VL = visitorLoad(); if (VL.n) add('food', 'Visitors (' + VL.n + ' aboard)', -VL.f * US);
  let alienWater = 0, alienAir = 0;
  for (const pid in groups) { const C = D.ppl[pid].crew, k = groups[pid].length, nm = D.ppl[pid].name.replace(/^the /, '') + ' crew (' + k + ')';
    for (const r in C.diet) { if (r === 'water') alienWater += C.diet[r] * k * US; else add(r, nm, -C.diet[r] * k * US); }
    alienAir += (C.air || 0) * k * US; }
  const recl = okCount('water_reclaimer');
  const rate = recl ? Math.min(0.97, 0.75 + 0.05 * recl + 0.03 * out('water_reclaim')) : 0.3;
  const vW = VL.f * 3 * US; add('water', 'Drinking and washing', -nh * 3 * US); add('water', 'Other crew (their own needs)', -alienWater); if (VL.n) add('water', 'Visitors (' + VL.n + ' aboard)', -vW);
  add('water', 'Reclaimed (' + Math.round(rate * 100) + '%' + (recl ? '' : ', no working reclaimer') + ')', (nh * 3 * US + alienWater + vW) * rate);
  const scrubbers = okCount('air_scrubber');
  add('air', 'Scrubbers' + (scrubbers > 1 ? ' ×' + scrubbers : '') + ' (automatic)', scrubbers * 4 * 2 * pf);
  add('air', 'Scrubber crew', out('scrubber_maint') * 1.5 * 2 * pf);
  if (STX() && okCount('arboretum')) add('air', 'Groundskeeper', effAmt('groundskeeper', 'air') * pf);
  if (hydro) add('air', 'Plants in hydroponics', hydro * 2 * 2 * pf);
  add('air', 'Breathing (' + nh + ')', -nh * 2 * US); add('air', alienAir >= 0 ? 'Other crew breathing out' : 'Other crew breathing', alienAir); if (VL.n) add('air', 'Visitors breathing (' + VL.n + ' aboard)', -VL.f * 2 * US);
  if (okCount('lab')) add('research', 'Research crew', out('research_shift') * 0.5 * pf);
  if (okCount('fabricator')) { const f = Math.min(out('fab_parts') * pf, S.res.metals); add('parts', 'Fabricator', f); add('metals', 'Fabricator feedstock', -f); }
  // the production sliders: every source of a resource (not water reclaimed: that's recovery, not production)
  for (const k in F) { const m = balProd(k); if (m === 1) continue; for (const x of F[k]) if (x.v > 0 && !/^Reclaimed/.test(x.src)) { x.v = Math.round(x.v * m * 100) / 100; x.src += ' (' + Math.round(m * 100) + '% in Settings)'; } }
  // hints: what's holding a resource back, when it can be pinpointed
  const built = t => S.rooms.filter(r => r.type === t && r.built), why = (k, t, one, many) => { const all = built(t); if (!all.length) return;
    const unl = all.filter(r => !isLinked(r)).length, worn = all.filter(r => isLinked(r) && r.cond < 30).length, sealed = all.filter(r => r.sealedIn).length, w = x => x + ' ' + (x > 1 ? many : one);
    if (unl) hint(k, w(unl) + ' not connected: ' + (unl > 1 ? 'they do' : 'it does') + ' nothing until a corridor reaches ' + (unl > 1 ? 'them' : 'it') + '.');
    if (worn) hint(k, w(worn) + ' worn below 30%: ' + (worn > 1 ? 'they stop' : 'it stops') + ' working until repaired.');
    if (sealed) hint(k, w(sealed) + ' sealed off by hull damage.'); };
  why('air', 'air_scrubber', 'scrubber', 'scrubbers'); why('air', 'hydroponics', 'hydroponics room', 'hydroponics rooms'); why('food', 'hydroponics', 'hydroponics room', 'hydroponics rooms');
  why('food', 'aquaculture', 'fish tank', 'fish tanks'); why('water', 'water_reclaimer', 'reclaimer', 'reclaimers'); why('power', 'reactor', 'reactor', 'reactors'); why('research', 'lab', 'lab', 'labs'); why('parts', 'fabricator', 'fabricator', 'fabricators');
  { const sumOf = (k, sg) => F[k].filter(x => sg > 0 ? x.v > 0 : x.v < 0).reduce((a, x) => a + x.v, 0);   // v0.137: plain-number gaps
    const am = sumOf('air', 1), au = -sumOf('air', -1); if (au > am + 0.5) hint('air', 'Breathing ' + Math.round(au) + ' a day, making ' + Math.round(am) + '. Each awake person breathes 2. A scrubber makes 8 at full power (about 4 people), a scrubber crew member about 3, a hydroponics room 4. About ' + Math.ceil((au - am) / 8) + ' more scrubber' + (Math.ceil((au - am) / 8) === 1 ? '' : 's') + (pf < 1 ? ' (or fix the power first: everything is running at ' + Math.round(pf * 100) + '%)' : '') + ' would cover it, or fewer people awake or aboard.');
    if (S.power.short) { const users = F.power.filter(x => x.v < 0).sort((a, b) => a.v - b.v).slice(0, 3).map(x => x.src + ' (' + Math.round(-x.v) + ')'); hint('power', 'The battery is empty and we use more than we make (' + Math.round(S.power.gen) + ' made, ' + Math.round(S.power.use) + ' used), so everything runs at 60%. Get to at least +1: another reactor makes 30 with fuel; or switch off something big. Biggest users: ' + users.join(', ') + '.'); } }
  if (S.power.short) for (const k of ['food', 'air', 'research', 'parts']) if (F[k].some(x => x.v > 0)) hint(k, 'Running at 60%: power is short.');
  { const hf = shipStats().heat.factor; if (hf < 0.99) for (const k of ['food', 'air', 'research', 'parts']) if (F[k].some(x => x.v > 0)) hint(k, 'Running at ' + Math.round(hf * 100) + '%: the ship is too hot or too cold.'); }
  if (!recl && (nh || alienWater)) hint('water', 'No working water reclaimer: only 30% of used water comes back.');
  if (scrubbers && !out('scrubber_maint')) hint('air', 'Nobody on scrubber duty: scrubbers run on their own, but crew on duty add more.');
  if (!scrubbers && !hydro) hint('air', 'Nothing is making air: build a scrubber or hydroponics.');
  if (hydro && !out('tend_crops')) hint('food', 'Nobody tending crops: hydroponics run on their own, but crew on duty add more.');
  if (okCount('reactor') && S.res.fuel <= 0) hint('power', 'The reactor has no fuel: running on backup cells.');
  else if (!okCount('reactor')) hint('power', 'No working reactor: running on backup cells.');
  if (VL.n) for (const k of ['food', 'water', 'air']) hint(k, VL.n + ' visitor' + (VL.n > 1 ? 's' : '') + ' aboard use our supplies. Settings → Visitors aboard at once.');
  for (const k in F) if (balProd(k) !== 1 && F[k].length) hint(k, 'Production is set to ' + Math.round(balProd(k) * 100) + '% in Settings → Resources.');
  if (US !== 1) for (const k of ['food', 'water', 'air']) hint(k, 'Everyone uses ' + Math.round(US * 100) + '% (Settings → Resources).');
  const sum = {}; for (const k in F) sum[k] = F[k].reduce((a, x) => a + x.v, 0);
  return { F, sum, pf, H };
}
function day() {
  { const dn = Math.floor(S.t / DAY); if (dn > 0 && dn % 100 === 0 && S.lastHundred !== dn) { S.lastHundred = dn; newsMood('dayHundred'); } }
  SSC = null; printPaper(); relaysDay(); contractsDay(); colonyCraftDay(); freightDay(); minglingDay(); barNightDay(); trafficDay(); villagesDay(); factionsDay(); try { gatherDay(); } catch (e) {} try { jobsDay(); } catch (e) {} try { heatDay(); } catch (e) {} try { ransomDay(); } catch (e) {} try { shadyDay(); } catch (e) {} npcVisitsDay(); raidsDay(); try { crewChangesDay(); } catch (e) {} farFamilyDay(); cultureDay(); colonyVisitors(Math.min(20, S.visitCap != null ? S.visitCap : 8)); leaseDay(); dnaDay(); mishapDay(); planDay(); econDay(); runsDay(); captiveDay(); ordersDay(); hiresDay(); dropsDay(); if (STX() && sp('gym_staff') > 0) { const hh = effAmt('gym_staff', 'healthAll') * 4; for (const p of working()) if (p.health < 100) p.health = Math.min(100, p.health + hh); }
  const sw = S.cfg.switches, aw = awake(), work = working(), n = aw.length;
  const offline = !!S.offlineRun;
  const out = id => shiftOutput(id);
  powerStep(true);
  if (S.power.short && !S.flags.powerWarned) { say('power'); S.flags.powerWarned = true; }
  if (!S.power.short) S.flags.powerWarned = false;
  const fl = flows(), pf = fl.pf, cooks = out('cook_meals');
  for (const k of ['food', 'water', 'fuel', 'research', 'parts', 'metals', 'organics']) S.res[k] = (S.res[k] || 0) + (fl.sum[k] || 0);
  S.res.air = clamp(S.res.air + fl.sum.air, 0, 100);
  recordProd(fl);
  // healing
  const heal = (roomOk('medbay') ? 4 : 1) + out('med_shift') * 3;
  for (const p of aw) {   // v0.34.1: badly hurt people stop working and rest (in the med bay if there is one) until they're back to 60
    if (!p.injured && p.health < 35 && p.state === 'active') { p.injured = true; hardship(p, 'hurt'); log(fullName(p) + ' is injured and off duty until they heal' + (roomOk('medbay') ? ' (resting in the med bay).' : '. There is no med bay: healing will be slow.'), 'bad'); }
    else if (p.injured && p.health >= 60) { p.injured = false; log(fullName(p) + ' has healed and is back on duty.', 'good'); }
    if (p.injured) p.health = Math.min(100, p.health + (roomOk('medbay') ? 3 : 1));   // bed rest
  }
  for (const p of aw) if (p.health < 100) { const h = Math.min(100 - p.health, heal + (p.state === 'reviving' ? 2 : 0)); p.health += h; if (h > 2 && S.res.medicine > 0 && p.health < 50) S.res.medicine = Math.max(0, S.res.medicine - 0.1); }
  // needs
  if (sw.needs) {
    const short = [];
    if (S.res.food < 0) { S.res.food = 0; short.push('food'); }
    if (S.res.water < 0) { S.res.water = 0; short.push('water'); }
    if (S.res.air < 25) short.push('air');
    if (short.length) {
      if (!S.flags.needWarned) { say(short.includes('food') ? 'starving' : 'air'); S.flags.needWarned = true; }
      for (const p of aw) {
        p.morale = clamp(p.morale - 6, 0, 100);
        if (!offline || S.cfg.offlineMode === 'hardcore') { p.health -= 6 * short.length; if (p.health <= 0) { kill(p, 'died of ' + short.join(' and ') + ' shortage'); S.trust = clamp(S.trust - 4, 0, 100); } }
        else p.health = Math.max(20, p.health - 2);
      }
    } else S.flags.needWarned = false;
  }
  // morale: views from windows and observation rooms help; a hot ship drags
  const SST = shipStats(), MOODX = Math.min(D.hs.windows.viewCap, SST.val.view) * D.hs.windows.viewMorale + (SST.heat.hot ? D.hs.heat.hotMorale : 0);
  if (SST.heat.hot && !S.flags.hotWarned) { S.flags.hotWarned = true; log('The ship is running hot (' + SST.heat.pct + '% of what the hull can shed). Every room slows down. Add coolers like a water reservoir, or more hull.', 'bad'); }
  if (!SST.heat.hot) S.flags.hotWarned = false;
  for (const p of work) {
    let target = 60 + (cooks > 0 ? 5 : -5) + (roomOk('mess_hall') ? 5 : 0) + (S.power.short ? -8 : 0) + MOODX + (p.pet ? D.hb.pets.moraleOwner : 0) + decorMorale(p) + crewMood(p) + lifeMood(p) + stationMorale(p) + (p.griefUntil && p.griefUntil > Math.floor(S.t / DAY) ? D.hb.pets.griefMorale : 0);
    if (p.duty && isOffRole(p, p.duty)) target -= 6 * ((p.traits.ambition || 50) / 50);
    if (!p.duty) target -= 4;
    if (D.hb.breeds) target += Math.min(D.hb.breeds.moraleCap, breedsAboard() * D.hb.breeds.moralePerBreed);
    target += dietMood() + dockMood();
    if (CO()) target += cSum('morale') + (councilSeatOf(p.id) ? CO().mood.seatMoodlet : 0) + (p.isCaptain ? cSum('captainMorale') : 0);
    p.morale = clamp(p.morale + (target - p.morale) * 0.15, 0, 100);
  }
  exposureDay(work);
  studyDay(out);
  herdDay(out);
  peoplesDay();
  crewDay();
  familyDay();
  stationDay();
  crimeDay(); prisonDay(); councilDay(); for (const c of (S.colonies || [])) colonyDay(c);
  if (D.mgr) { personnelDay(); cryoDay(); volunteerDay(); }
  cloneDay();
  // xp from shifts
  for (const p of work) {
    if (!p.duty) continue;
    if (p.duty === 'train') gainXp(p, p.trainSkill, hasRoom('archive') ? 1.8 : 1.2);
    else gainXp(p, D.duty[p.duty].skill, 0.6);
  }
  // construction
  const job = buildQueue()[0];   // highest priority first; new rooms before upgrades at the same priority
  if (job && !job.built) {
    const site = job; if (!Number.isFinite(site.progress)) site.progress = 0; site.progress += (1 + out('construct') * 1.5) * pf;   // CAM's drones always help a little
    if (site.progress >= buildNeed(site)) { site.built = true; delete site.prio; S.stats.built++; relink(); say('built', { room: D.room[site.type].label }); computeSuggestion(); followPlan(site); }
  } else if (job) {
    const up = job; up.upProg += (1 + out('construct') * 1.5) * pf; if (up.upProg >= upgradeNeed(up)) { up.mk = up.up; delete up.up; delete up.upProg; delete up.prio; SSC = null; followPlan(up); log(D.room[up.type].label + ' upgraded to ' + TIER(up).label + '.', 'good'); }
  }
  if (D.ship.droneScrap) S.res.metals += D.ship.droneScrap;   // CAM's drones pick scrap out of the dead spaces
  // the shipyard: craft are built by hangar and docking crews (and a little by CAM's drones)
  const yard = S.fleet.find(c => !c.built && !c.base);   // colony-built craft are built at their colony
  if (yard) { yard.progress += (1 + out('shuttle_maint') * 1.5 + out('dock_crew')) * pf; if (yard.progress >= craftNeed(yard)) { yard.built = true; yard.status = 'docked'; log('The ' + yard.name + ' (' + D.ccls[yard.cls].label.toLowerCase() + ') is finished and docked.', 'good'); } }
  for (const c of S.fleet) if (c.built && c.status === 'docked') c.cond = clamp(c.cond + D.craft.rules.dockedRepair + out('shuttle_maint'), 0, 100);
  // breakdowns + repair
  if (sw.breakdowns) {
    let fix = out('repair_rounds') * 3 + out('fix_breakdown') * 6 + (STX() ? EF('hull_walk').fix * out('hull_walk') : 0);
    { const dk = S.fh && S.fh.dock, R = STN() && STN().dockRepair; if (dk && dk.station && R && dk.sys === S.map.here && !S.map.trip) fix = fix * R.mul + R.flat; }   // v0.73: docked at a station: its crews help
    const focus = D.ev && D.ev.rules.repairFocus || 0, worst = S.rooms.filter(r => r.built && r.cond < 60).sort((a, b) => a.cond - b.cond)[0], even = worst ? 1 - focus : 1;
    for (const r of S.rooms) {
      if (!r.built) continue;
      const was = r.cond, cut = r.variant === 'vault' && !r.reach ? 0 : 1;   // repair crews can't reach a vault with no way down
      r.cond = clamp(r.cond - rand() * 1.4 * (STX() && staffed(r.type) && cut ? STX().staffed.wearCut : 1) + cut * (fix / Math.max(1, S.rooms.length) * 1.5 * even + (r === worst ? fix * 1.5 * focus : 0)), 0, 100);
      if (was >= 30 && r.cond < 30) say('broken', { room: D.room[r.type].label });
      if (r.breached && r.cond >= 30) { r.breached = false; log('Repair crews sealed the breach: the ' + D.room[r.type].label.toLowerCase() + ' is back in service.', 'good'); }
    }
  }
  // drone patrols: each working drone bay mends the worst-off room a little
  for (let i = 0; i < okRooms('drone_bay').length; i++) { const w = S.rooms.filter(r => r.built).sort((a, b) => a.cond - b.cond)[0]; if (w) w.cond = clamp(w.cond + D.hp.gunnery.patrolRepair, 0, 100); }
  // AI core
  S.trust = clamp(S.trust + out('ai_core_maint') * 0.15, 0, 100);
  // cryo
  const revive = out('revive_sleeper'), podCare = out('pod_maint');
  for (const p of S.order.map(P)) {
    if (p.state === 'reviving') {
      p.reviveLeft -= 1 + revive * 0.25;
      if (p.reviveLeft <= 0) {
        p.state = 'active'; p.morale = 60;
        if (!hasRoom('medbay') && rand() < 0.08) { p.health = Math.min(p.health, 40); log(fullName(p) + ' had a hard revival without a med bay.', 'alert'); }
        say('revived', { name: fullName(p) });
      }
    } else if (p.state === 'asleep' && sw.podDecay) {
      p.podCondition = r1(p.podCondition - Math.max(0.03, 0.15 - podCare * 0.02));
      if (p.podCondition <= 0) { kill(p, 'pod failure'); say('podDied', { pod: p.pod, name: fullName(p) }); S.trust = clamp(S.trust - 4, 0, 100); }
    }
    for (const z in (p.exposure.hollow || {})) if (p.state !== 'dead') p.exposure.hollow[z] = r1(p.exposure.hollow[z] + 0.01);
  }
  for (const k in S.res) S.res[k] = r1(Math.max(0, S.res[k]));
  computeSuggestion();
}

/* ---------- time ---------- */
function advance(minutes) {
  if (S.over) return;
  ensureAt();
  let left = Math.floor(minutes);
  while (left > 0 && !S.over) {
    const step = Math.min(STEP, left);
    const before = Math.floor(S.t / DAY), hr0 = Math.floor(S.t / 60);
    S.t += step; left -= step;
    if (S.map && S.map.trip && (S.map.trip.stopped || S.map.trip.held)) { S.map.trip.start += step; S.map.trip.end += step; }   // v0.155: held by an interdiction too   // v0.109: holding still
    if (S.map && S.map.hop && S.map.hop.stopped) { S.map.hop.start += step; S.map.hop.end += step; }
    if (Math.floor(S.t / 60) > hr0 && D.trf && D.trf.npc) { try { raidsHour(); sortiesStep(); } catch (e) { console.warn('sorties', e); } }
    if (Math.floor(S.t / 60) > hr0 && (S.finds || []).length) { try { findsStep(); } catch (e) { console.warn('finds', e); } }
    if (Math.floor(S.t / 60) > hr0 && (S.meets || []).length) { try { meetsStep(); } catch (e) { console.warn('meets', e); } }
    if (Math.floor(S.t / 60) > hr0 && (S.bookings || []).length) { try { bookingsStep(); } catch (e) { console.warn('bookings', e); } }
    if (Math.floor(S.t / 60) > hr0 && !S.offlineRun && D.trf) { try { friendsArrive(); } catch (e) {} refreshDock(); }
    missionStep(step);
    lifeStep(step);
    if (S.map && S.map.trip && S.t >= S.map.trip.end) arrive();
    if (S.map && S.map.hop && S.t >= S.map.hop.end) hopArrive();
    if (S.encounter && S.offlineRun && !watchWaits(S.encounter.at != null ? S.encounter.at : S.t)) stewardEncounter();
    hazardStep(step);
    if (Math.floor(S.t / DAY) > before) day();
  }
  S.missions = S.missions.filter(m => !m.done || S.t - m.end < DAY * 3);
}
/* ---------- events and hazards (v0.36): sensors warn, the captain picks a response on the bridge or standing orders do;
   damage lands on the outer rooms of the side that's hit, softened by armor and shields; a room knocked to 0 vents and seals itself ---------- */
const EV = () => (D.ev && S.cfg.switches.events !== false ? D.ev : null);
const evKind = id => D.ev && D.ev.kinds.find(k => k.id === id);
const faceLabel = f => { const x = D.ev && D.ev.faces.find(q => q.id === f); return x ? x.label : f; };
function warnHours() { const R = D.ev.rules; return Math.min(R.warnMaxHours, R.warnBaseHours + shipStats().val.sensors * R.warnPerSensor); }
function stepOptions(kindId, stepId) {
  const K = evKind(kindId), st = K && K.steps.find(x => x.id === stepId); if (!st) return [];
  if (!st.shields) return st.options;
  const sh = shipStats().val.shields, none = sh <= 0 ? ' (we have no shields yet: mount shield emitters on the hull)' : '';
  return [{ id: 'spread', label: 'Spread evenly', note: 'Every side gets the same cover.' + none }].concat(D.ev.faces.map(f => ({ id: f.id, label: f.shape + ' Angle to the ' + f.label, note: 'Strong on that side, thin everywhere else.' + none })));
}
function hazardPick(h, st) { const sd = (S.standing || {})[h.kind] || {}; return (h.picks || {})[st.id] || sd[st.id] || st.default; }
function pickHazard(stepId, optId) {
  const h = S.hazard; if (!h) return 'Nothing is coming.'; const K = evKind(h.kind), st = K.steps.find(x => x.id === stepId);
  if (!st || !stepOptions(h.kind, stepId).some(o => o.id === optId)) return 'Not an option.';
  h.picks = h.picks || {}; h.picks[stepId] = optId; return '';
}
function setStanding(kindId, stepId, optId) {
  const K = evKind(kindId), st = K && K.steps.find(x => x.id === stepId); if (!st || !stepOptions(kindId, stepId).some(o => o.id === optId)) return 'Not an option.';
  S.standing = S.standing || {}; S.standing[kindId] = S.standing[kindId] || {}; S.standing[kindId][stepId] = optId; return '';
}
function standingOf(kindId, stepId) { const K = evKind(kindId), st = K.steps.find(x => x.id === stepId); return ((S.standing || {})[kindId] || {})[stepId] || st.default; }
function evRegion() {   // v0.88: home (Landfall), near (within 40 light-years of it), or deep space
  const sys = S.map && (S.map.trip ? sysOf(S.map.trip.to) : sysOf(S.map.here)), home = sysOf(D.cluster.home.id); if (!sys || !home || sys.id === home.id) return 'home';
  return lyBetween(home, sys) < (D.ev.rules.nearLy || 40) ? 'near' : 'deep';
}
function pickKind() {
  const trip = !!(S.map && S.map.trip), sys = S.map && S.map.systems.find(x => x.id === S.map.here), list = [];
  for (const K of D.ev.kinds) {
    if (K.where === 'trip' && !trip) continue; if (K.where === 'orbit' && trip) continue;
    let w = trip ? (K.tripWeight || K.weight) : (K.orbitWeight || K.weight);
    if (K.stars) w *= (sys && K.stars[sys.star]) || 1;
    { const day = Math.floor(S.t / DAY), last = (S.evLast || {})[K.id], gap = K.cooldownDays != null ? K.cooldownDays : (D.ev.rules.repeatGapDays || 0); if (last != null && day - last < gap) continue; }   // v0.88: fewer repeats
    if (K.regions) w *= K.regions[evRegion()] != null ? K.regions[evRegion()] : 1;
    if (K.people) { const st = S.peoples && S.peoples[K.people]; if (!st) continue; if (sys && nearBase(st, sys)) w *= 3; }
    list.push([K, w]);
  }
  let t = rand() * list.reduce((a, x) => a + x[1], 0); for (const [K, w] of list) { if ((t -= w) <= 0) return K; } return list.length ? list[list.length - 1][0] : null;
}
function spawnHazard(kindId, leadHours) {
  const E = EV(); if (!E || S.hazard) return null; const K = evKind(kindId); if (!K) return null;
  const faces = ['e', 'w', 'n', 's', 'n', 's', 'top', 'bottom'], face = faces[Math.floor(rand() * faces.length)], known = shipStats().val.sensors >= E.rules.faceSensors;
  const lead = leadHours != null ? leadHours : warnHours(), day = Math.floor(S.t / DAY);
  S.evLast = S.evLast || {}; S.evLast[K.id] = day;
  S.hazard = { uid: S.uid++, kind: K.id, at: S.t + Math.round(lead * 60), warned: S.t, face, faceKnown: known, picks: {}, str: K.base.fight ? E.rules.raiderStrength[0] + rand() * (E.rules.raiderStrength[1] - E.rules.raiderStrength[0]) + day * E.rules.raiderPerDay : 0 };
  if (K.victims) { const known = Object.keys(S.peoples || {}).filter(pid => S.peoples[pid].contact >= 1 && pid !== 'poignant'); S.hazard.victim = known.length ? known[Math.floor(rand() * known.length)] : null; }
  const where = K.warn.replace('{victim}', S.hazard.victim ? D.ppl[S.hazard.victim].name.replace(/^the /, '') : 'settler').replace('{face}', K.base.hits ? (known ? ' on our ' + faceLabel(face) : ' (sensors can’t tell from which side)') : '');
  log('▲ Sensors: ' + where + ' About ' + Math.max(1, Math.round(lead)) + ' hours out. Decide on the bridge, or standing orders will.', 'bad');
  return S.hazard;
}
function hazardStep(step) {
  const E = EV(); if (!E) { if (S.hazard) S.hazard = null; return; }   // switched off: anything pending is dropped
  if (S.hazard) { if (S.t >= S.hazard.at) resolveHazard(); return; }
  if (Math.floor(S.t / 60) === Math.floor((S.t - step) / 60)) return;   // roll once an hour
  const day = S.t / DAY, R = E.rules; S.flags = S.flags || {};
  if (!S.flags.firstMeteor && day >= R.firstMeteorDay) { S.flags.firstMeteor = true; spawnHazard('meteor_shower'); return; }
  if (!S.flags.firstRaid && day >= R.firstRaidDay && S.peoples && S.peoples.poignant) { S.flags.firstRaid = true; spawnHazard('raiders'); return; }
  if (!S.flags.firstMeteor || S.t < (S.hazNext || 0)) return;   // nothing random before the first, guaranteed shower
  if (S.fh && S.fh.evFollow && S.fh.evFollow.sys === S.map.here && !S.map.trip) return;   // v0.69: another ship here rolls this system's events for all of us
  if (rand() < R.basePerDay * (S.map && S.map.trip ? R.tripMul : 1) / R.rollsPerDay) { const K = pickKind(); if (K) spawnHazard(K.id); }
}
function exposedRooms(face) {   // the rooms nearest the side that's hit: shots pass empty hull and corridors and stop at the first rooms
  const built = S.rooms.filter(r => r.built); if (!built.length) return [];
  if (face === 'top' || face === 'bottom') return built.filter(r => r.cells.some(c => faceOpen(r.deck, c[0], c[1], face)));   // decks above or below shelter the rooms under them
  const [a, b] = SIDES[face], depth = r => Math.min(...r.cells.map(c => -(c[0] * a + c[1] * b))), out = [];
  for (const d of new Set(built.map(r => r.deck))) { const on = built.filter(r => r.deck === d), m = Math.min(...on.map(depth)); out.push(...on.filter(r => depth(r) <= m + 2)); }
  return out;
}
function evadeOdds(captain) { const R = D.ev.rules, best = Math.max(0, ...working().filter(p => !p.injured).map(p => effSkill(p, 'piloting'))); return Math.min(R.evadeCap, R.evadeBase + best * R.evadePerSkill + (captain ? R.captainBonus : 0)); }
function faceArmor(face) {   // the hull's general armor covers every side; armor plates count extra on the side they're mounted on
  const R = D.ev.rules, plates = (S.parts || []).filter(p => D.part[p.part] && D.part[p.part].stats && D.part[p.part].stats.armor), all = plates.reduce((a, p) => a + D.part[p.part].stats.armor, 0);
  const general = Math.max(0, shipStats().val.armor - all), here = plates.filter(p => p.face === face).reduce((a, p) => a + D.part[p.part].stats.armor, 0);
  return Math.round((general + here * (R.armorLocal || 1)) * 10) / 10;
}
function exposureOf(r) { return D.ev ? D.ev.faces.filter(f => exposedRooms(f.id).includes(r)).map(f => f.id) : []; }
function shieldCut(face, pickF) { const R = D.ev.rules, sh = Math.min(R.shieldCap, shipStats().val.shields * R.shieldPerPoint); if (!pickF || pickF === 'spread') return sh; return Math.min(0.9, sh * (pickF === face ? R.shieldAngled : R.shieldOffAngle)); }
function hurt(p, amt, why) { if (p.state !== 'active' && p.state !== 'reviving') return; p.health = Math.max(1, p.health - amt); plog && p.act && plog(p, why); }
let FXN = null;   // v0.51: what a hazard did, for the views to replay
function fxCell(r, face) { const [a, b] = SIDES[face] || [0, 0]; let best = r.cells[0], bv = -1e9; for (const c of r.cells) { const v = c[0] * a + c[1] * b; if (v > bv) { bv = v; best = c; } } return best; }
function hullHits(n, face, shieldPick, injuryMul, lines) {
  const R = D.ev.rules, ar = Math.min(R.armorCap, faceArmor(face) * R.armorPerPoint), sh = shieldCut(face, shieldPick); let hurtN = 0, lost = 0;
  const hit = {}; let empty = 0;
  for (let i = 0; i < n; i++) {
    const pool = exposedRooms(face), r = pool.length ? pool[Math.floor(rand() * pool.length)] : null; if (!r) { empty++; continue; }
    const dmg = ri(R.hitDamage[0], R.hitDamage[1]) * (1 - ar) * (1 - sh), was = r.cond; r.cond = Math.max(0, Math.round(r.cond - dmg)); hit[r.uid] = r;
    if (FXN) FXN.hits.push({ deck: r.deck || 0, level: (S.decks[r.deck || 0] || {}).level || 0, cell: fxCell(r, face), dmg: Math.round(dmg), breach: was > 0 && r.cond === 0 });
    const inside = working().filter(p => p.at === r.uid);
    for (const p of inside) if (rand() < Math.min(0.9, dmg * R.injuryPerDamage) * injuryMul) { hurt(p, ri(R.injuryHealth[0], R.injuryHealth[1]), 'Hurt when the hull was hit.'); hurtN++; }
    if (was > 0 && r.cond === 0) { r.breached = true; lines.push('Breach in the ' + D.room[r.type].label.toLowerCase() + ': it vented and sealed itself off. It needs repairs before it works again.');
      for (const p of inside) if (p.state === 'active' && rand() < R.spaceLossOdds * injuryMul) { kill(p, 'lost to space in a hull breach'); lost++; lines.push(fullName(p) + ' was lost to space in the breach.'); } }
  }
  const names = Object.values(hit).map(r => D.room[r.type].label.toLowerCase());
  if (n) lines.push(n + ' hit' + (n > 1 ? 's' : '') + ' on our ' + faceLabel(face) + (names.length ? ', damaging the ' + [...new Set(names)].join(', ') : '') + '.' + (ar || sh ? ' Armor' + (sh ? ' and shields' : '') + ' took ' + Math.round((1 - (1 - ar) * (1 - sh)) * 100) + '% of it.' : ''));
  if (empty) lines.push(empty + ' struck empty hull sections, which took the blow for the rooms inside.');
  if (hurtN) lines.push(hurtN + ' crew hurt.');
  if (Object.keys(hit).length && !working().some(p => p.duty === 'repair_rounds' || p.duty === 'fix_breakdown')) lines.push('Nobody is on repair duty: the damage won’t mend until someone is.');
  return { hurtN, lost };
}
function zapRooms(n, lines) {
  const pool = S.rooms.filter(r => r.built && D.room[r.type].power < 0 && r.cond > 0), hitL = [];
  for (let i = 0; i < n && pool.length; i++) { const r = pool[Math.floor(rand() * pool.length)]; r.cond = Math.max(0, r.cond - ri(10, 25)); hitL.push(D.room[r.type].label.toLowerCase()); if (FXN) FXN.zaps.push({ deck: r.deck || 0, level: (S.decks[r.deck || 0] || {}).level || 0, cell: r.cells[Math.floor(r.cells.length / 2)] }); }
  if (hitL.length) lines.push('Burnt-out systems in the ' + [...new Set(hitL)].join(', ') + '.');
}
function rescueSurvivors(n, lines) {
  if (!PC()) return; const opts = Object.keys(S.peoples || {}).filter(pid => D.ppl[pid] && D.ppl[pid].crew && homeCap(pid) === Infinity); let came = 0;
  for (let i = 0; i < n; i++) { if (!opts.length || awake().length >= beds()) break; const pid = opts.includes('poignant') && rand() < 0.6 ? 'poignant' : opts[Math.floor(rand() * opts.length)], id = 'x' + S.uid++;
    const p = S.people[id] = Object.assign(makeVolunteer(pid), { id, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 60, morale: 55, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), rescued: true });
    const C0 = D.ppl[pid].crew; if (C0.start) { p._dosing = true; for (const z of D.exp.zones) dose(p, C0.start.type, z.id, C0.start.ep); delete p._dosing; } S.order.push(id); if (S.peoples[pid].aboardSince == null) S.peoples[pid].aboardSince = Math.floor(S.t / DAY); if (LIFEON()) lifeInit(p); moodlet(p, 'Pulled from a dying ship', 6, 10); came++; lines.push(fullName(p) + ' of ' + D.ppl[pid].name + ' was rescued and joined the crew.'); }
  if (!came) lines.push(n && awake().length >= beds() ? 'The survivors are safe. With no free bunks, we left them at the nearest beacon.' : 'We were too late: nobody was left alive.');
}
function resolveHazard() {
  const h = S.hazard, K = evKind(h.kind), R = D.ev.rules, B = K.base, lines = [], ch = {}; FXN = { hits: [], zaps: [], won: true, weFired: true };
  S.hazard = null; S.hazNext = S.t + R.minGapDays * DAY;
  for (const st of K.steps) { let id = hazardPick(h, st); let o = stepOptions(K.id, st.id).find(x => x.id === id) || stepOptions(K.id, st.id)[0];
    if (o.cost && afford(o.cost)) { const fb = st.options.find(x => !x.cost) || o; lines.push('We couldn’t afford “' + o.label.toLowerCase() + '”, so: ' + fb.label.toLowerCase() + '.'); o = fb; }
    if (o.cost) pay(o.cost); ch[st.id] = o; }
  const opts = Object.values(ch), mul = k => opts.reduce((a, o) => a * (o[k] != null ? o[k] : 1), 1), has = k => opts.find(o => o[k]);
  const capt = S.captain && P(S.captain), captGo = !!has('captain') && capt && capt.state === 'active' && !capt.injured;
  if (has('captain') && !captGo) lines.push('The captain couldn’t go, so the team went without them.');
  const shieldPick = (K.steps.find(st => st.shields) && ch[K.steps.find(st => st.shields).id].id) || 'spread';
  let hits = B.hits ? ri(B.hits[0], B.hits[1]) : 0, outcome = 'good';
  if (K.id === 'raiders') {
    const st = S.peoples && S.peoples.poignant;
    if (has('pay')) { hits = 0; FXN.weFired = false; lines.push('We paid. They took the supplies and left.'); if (st) st.attitude = clamp(st.attitude + 3, -100, 100); }
    else { let fight = !!has('fightNow');
      if (has('evade')) { if (rand() < evadeOdds(false)) { hits = 0; lines.push('We outran them.'); } else { fight = true; lines.push('They caught us. We had to fight.'); } }
      if (fight) { const gd = groupDefense(), our = shipStats().val.defense + shipStats().val.armor * 0.5 + gd.bonus, roll = our * (0.7 + rand() * 0.6); if (gd.bonus) lines.push('Ships docked with us joined the fight: ' + gd.who.join(', ') + ' (+' + gd.bonus + ' defense).');
        if (roll >= h.str) { hits = Math.floor(hits / 2); lines.push('Our guns disabled their ship' + (hits ? ', but not before they landed a few shots' : '') + '.'); makePrize(K.people); if (rand() < 0.4) { const g = ri(5, 15); S.res.parts += g; lines.push('We picked ' + g + ' parts out of the debris they left.'); } }
        else { outcome = 'bad'; FXN.won = false; const took = []; for (const k in B.theft) { const v = Math.min(Math.floor(S.res[k] || 0), B.theft[k]); S.res[k] -= v; if (v) took.push(v + ' ' + k); }
          lines.push('They were too strong for us (our defense ' + Math.round(our) + ' against roughly ' + Math.round(h.str) + '). They boarded and took ' + (took.join(', ') || 'nothing we had') + '.'); if (st) st.attitude = clamp(st.attitude - 5, -100, 100); if (!S.map.trip && FR()) attackTrail(S.map.here, 'The raiders who boarded the ' + bareShip(S.shipName)); } } }
  } else if (K.id === 'attack_witnessed') {
    const vn = h.victim ? D.ppl[h.victim].name : 'the settlers', vst = h.victim && S.peoples[h.victim], our = shipStats().val.defense + shipStats().val.armor * 0.5;
    if (has('intervene')) { const roll = our * (0.7 + rand() * 0.6);
      if (roll >= h.str) { hits = Math.floor(hits / 2); lines.push('We fired first and drove the raiders off ' + vn + '’s ship. They’re alive because we stopped.'); if (vst) vst.attitude = clamp(vst.attitude + 12, -100, 100); makePrize('poignant'); const rs = []; if (rand() < 0.5) { rescueSurvivors(ri(1, 2), rs); lines.push(...rs); } for (const p of working()) moodlet(p, 'We saved them', 4, 4); S.trust = clamp(S.trust + 2, 0, 100); }
      else { outcome = 'bad'; FXN.won = false; const took = []; for (const k in B.theft) { const v = Math.min(Math.floor(S.res[k] || 0), B.theft[k]); S.res[k] -= v; if (v) took.push(v + ' ' + k); } lines.push('We fired first, but they were too strong (our ' + Math.round(our) + ' against roughly ' + Math.round(h.str) + '). They turned on us and took ' + (took.join(', ') || 'nothing') + '. ' + vn.replace(/^./, c => c.toUpperCase()) + ' got away in the confusion.'); if (vst) vst.attitude = clamp(vst.attitude + 6, -100, 100); } }
    else if (has('warnOff')) { hits = 0; FXN.weFired = false; if (our * (0.6 + rand() * 0.8) >= h.str * 0.8) { lines.push('We hailed them and showed our guns. The raiders broke off. ' + vn.replace(/^./, c => c.toUpperCase()) + ' slipped away.'); if (vst) vst.attitude = clamp(vst.attitude + 6, -100, 100); S.trust = clamp(S.trust + 1, 0, 100); }
      else { outcome = 'bad'; lines.push('We hailed them. They laughed and finished what they started. ' + vn.replace(/^./, c => c.toUpperCase()) + ' lost their ship.'); for (const p of working()) moodlet(p, 'We only watched', -3, 3); } }
    else { hits = 0; outcome = 'bad'; FXN.weFired = false; FXN.won = false; lines.push('We stayed out of it. ' + vn.replace(/^./, c => c.toUpperCase()) + ' lost their ship, and everyone aboard the Gale watched it happen.'); if (vst) vst.attitude = clamp(vst.attitude - 4, -100, 100); }
  } else if (has('evade') && hits) { if (rand() < evadeOdds(false)) { hits = Math.floor(hits * 0.25); lines.push('The pilot wove through most of it.'); } else lines.push('We tried to dodge and couldn’t.'); }
  if (hits) { const r = hullHits(hits, h.face, shieldPick, mul('injuryMul'), lines); if (r.lost || r.hurtN > 2) outcome = 'bad'; }
  if (B.rad) { const amt = B.rad * mul('radMul'); if (amt > 0.2) { for (const p of awake()) if (p.state !== 'mission') dose(p, B.radType, 'all', amt); lines.push('Everyone aboard took a dose of ' + B.radType + ' exposure.'); } else lines.push('The crew sheltered in the core and came out fine.'); }
  if (B.zap) zapRooms(Math.round(ri(B.zap[0], B.zap[1]) * mul('zapMul')), lines);
  const dl = has('delayHours'); if (dl) { if (S.map.trip) { S.map.trip.end = Math.max(S.t + 30, S.map.trip.end + dl.delayHours * 60); lines.push(dl.delayHours > 0 ? 'The detour added ' + dl.delayHours + ' hours to the trip.' : 'It carried us: the trip is ' + -dl.delayHours + ' hours shorter.'); } }
  const ck = has('chance'); let failed = false;   // v0.88: some choices can go either way
  if (ck) { const bonus = captGo ? 0.1 : 0; if (rand() > ck.chance + bonus) { failed = true; outcome = ck.fail && ck.fail.bad === false ? outcome : 'bad'; const F = ck.fail || {}; if (F.text) lines.push(F.text); if (F.mood) for (const p of working()) moodlet(p, F.moodText || 'It went wrong out there', F.mood, 2);
      if (F.risk && rand() < F.risk) { const v = working().filter(p => !p.isCaptain && !p.injured)[0]; if (v) { hurt(v, ri(20, 40), 'Hurt when an investigation went wrong.'); lines.push(fullName(v) + ' was hurt.'); } }
      if (F.hits) { const r = hullHits(ri(F.hits[0], F.hits[1]), h.face, shieldPick, 1, lines); if (r.lost) outcome = 'bad'; }
      if (F.spawn) { lines.push(F.spawnText || ''); } }
    else if (ck.say) lines.push(ck.say); }
  for (const o of opts) if (!failed && o.say && o !== ck) lines.push(o.say);
  if (!failed) { const rs2 = has('research'); if (rs2) { const v = ri(rs2.research[0], rs2.research[1]); S.res.research = (S.res.research || 0) + v; lines.push('Research: +' + v + '.'); }
    const ld = has('lead'); if (ld) { const sy = sysOf(S.map.here), pl = sy && sy.planets.length ? sy.planets[Math.floor(rand() * sy.planets.length)] : null; if (pl && !S.map.trip) { const L0 = newLead({ sys: sy.id }, pl); lines.push('It left us a lead on ' + pl.name + ': ' + L0.label.toLowerCase() + ' (Space → Missions).'); } }
    const pz = has('prize'); if (pz && rand() < (pz.prize === true ? 1 : pz.prize)) { makePrize(); lines.push('There’s a disabled ship out there to board (Space → Missions → Prizes).'); } }
  const lt = !failed && has('loot'); if (lt) { const got = []; const lm = mul('lootMul'); for (const k in lt.loot) { const v = Math.round(ri(lt.loot[k][0], lt.loot[k][1]) * lm); S.res[k] = (S.res[k] || 0) + v; got.push(v + ' ' + k); } lines.push('Salvage: ' + got.join(', ') + '.'); }
  const rk = has('risk'); if (rk && rand() < rk.risk * (captGo ? 0.5 : 1)) { const team = working().filter(p => !p.isCaptain && !p.injured); const v = team[Math.floor(rand() * team.length)]; if (v) { hurt(v, ri(25, 45), 'Hurt on an away team.'); lines.push(fullName(v) + ' was hurt on the away team.'); outcome = 'bad'; } }
  const rs = has('rescue'); if (rs) rescueSurvivors(ri(rs.rescue[0], rs.rescue[1]) + (captGo ? 1 : 0), lines);
  if (captGo) { if (rand() < R.captainRisk) { hurt(capt, ri(20, 40), 'Hurt leading an away team.'); lines.push('The captain was hurt leading the team.'); } else lines.push('The captain led the team. The crew noticed.'); for (const p of working()) moodlet(p, 'The captain went out with the team', 3, 3); }
  const md = mul('mood'), mo = opts.reduce((a, o) => a + (o.mood || 0), 0); if (mo) for (const p of working()) moodlet(p, mo < 0 ? 'A tense few hours' : 'A good day', mo, 1);
  const tr = opts.reduce((a, o) => a + (o.trust || 0), 0); if (tr) S.trust = clamp(S.trust + tr, 0, 100);
  const tp = has('trap'); if (tp && rand() < tp.trap) { FXN.trap = true; lines.push('It was a trap. Raiders were waiting behind the wreck.'); log(K.icon + ' ' + K.label + ': ' + lines.join(' '), 'bad'); recordHazard(h, K, ch, lines, 'bad'); spawnHazard('raiders', 1); return; }
  { const fu = failed ? ((has('chance') || {}).fail || {}).spawn : (has('spawn') || {}).spawn; if (fu && !S.hazard) spawnHazard(fu, 1); }
  if (outcome === 'good' && CO()) gainInfluence(CO().influence.hazard);
  log(K.icon + ' ' + (outcome === 'good' ? K.good : K.after) + ' ' + lines.join(' '), outcome === 'good' ? 'good' : 'bad');
  recordHazard(h, K, ch, lines, outcome);
}
function recordHazard(h, K, ch, lines, outcome) {
  newsMood(outcome === 'good' ? 'eventGood' : 'eventBad');
  const fx = FXN ? Object.assign(FXN, { anim: K.anim || null, tint: K.tint || null, face: h.face, shields: shipStats().val.shields, shieldCut: shieldCut(h.face, (K.steps.find(st => st.shields) && ch[K.steps.find(st => st.shields).id] || {}).id || 'spread') }) : null; FXN = null;
  S.hazLog = S.hazLog || []; S.hazLog.push({ fx, uid: S.uid++, t: S.t, kind: K.id, picks: Object.fromEntries(Object.entries(ch).map(([k, o]) => [k, o.id])), lines, outcome, auto: !Object.keys(h.picks || {}).length });
  if (S.hazLog.length > D.ev.rules.historyKeep) S.hazLog.splice(0, S.hazLog.length - D.ev.rules.historyKeep);
  if (outcome === 'bad') story(K.label + ': ' + lines.join(' '), [], 'hard');
}
/* ---------- ship combat (v0.38): disabled raiders, boarding, prisoners and the brig. No slavery: prisoners go home, get handed over, earn parole, or join us if they choose ---------- */
const CB = () => D.ev && D.ev.combat;
const prizeLoc = () => (S.map && S.map.trip ? 'trip:' + (S.map.trip.id != null ? S.map.trip.id : S.map.trip.start) : S.map ? S.map.here : '');
function prizesHere() { return (S.prizes || []).filter(z => (z.waits || z.loc === prizeLoc()) && S.t < z.until); }   // waits (v0.136): a station's prize travels with it
function prizeById(id) { return (S.prizes || []).find(z => z.id === id); }
/* v0.86: admin helpers for testing */
/* v0.98.2: rescue tools for a station (admin, at its helm). Restore: everyone who died comes back at full health, every room and part
   repaired. Supplies: tops the stores back up to the founding package; never takes anything away. */
function stationMasterBack() {   // v0.98.3: a station always has its Station Master at the helm role (time only runs with a captain)
  if (!S.station) return; const cur = S.captain && S.people[S.captain]; if (cur && cur.state !== 'dead' && cur.isCaptain) return;
  const ms = Object.values(S.people).filter(p => p && !p.guest && p.state !== 'dead'), m = ms.find(p => p.name && p.name.first === 'Station' && p.name.last === 'Master') || ms[0]; if (!m) return;
  for (const p of Object.values(S.people)) if (p && p !== m) p.isCaptain = false; m.isCaptain = true; S.captain = m.id; S.over = false;
}
function adminRestoreStation() {
  if (!S.station) return { error: 'Take the helm of a station first.' }; let back = 0, fixed = 0;
  for (const id in S.people) { const p = S.people[id]; if (!p || p.state !== 'dead' || p.guest) continue;
    p.state = 'active'; p.health = 100; p.morale = 70; delete p.diedAt; delete p.cause; p.injured = false; p.duty = p.duty || null; if (p.needs) for (const k in p.needs) p.needs[k] = 100; if (!S.order.includes(id)) S.order.push(id); back++; S.stats.deaths = Math.max(0, (S.stats.deaths || 0) - 1); }
  if (back) { S.funerals = (S.funerals || []).filter(f => !(S.people[f.pid] && S.people[f.pid].state === 'active')); for (const q of Object.values(S.people)) if (q && q.moodlets) q.moodlets = q.moodlets.filter(m => !(m.who && S.people[m.who] && S.people[m.who].state === 'active' && /die|death|grie|loss|funeral|mourn/i.test(m.text))); }
  for (const r of S.rooms) if (r.built && r.cond < 100) { r.cond = 100; fixed++; } for (const pt of S.parts || []) if (pt.cond != null && pt.cond < 100) { pt.cond = 100; fixed++; }
  S.over = false; stationMasterBack(); SSC = null; relink(); powerStep(true); computeSuggestion();
  log('🛠 CAM pulled everyone through: ' + back + ' brought back, ' + fixed + ' room' + (fixed === 1 ? '' : 's') + ' and parts repaired.', 'good'); return { back, fixed };
}
function adminStationSupplies() {
  if (!S.station) return { error: 'Take the helm of a station first.' }; const K = STN(), pkg = Object.assign({}, K && K.package || {}, { air: 100 }), got = [];
  for (const k in pkg) { const want = +pkg[k] || 0, have = S.res[k] || 0; if (have < want) { S.res[k] = want; got.push((want - Math.floor(have)) + ' ' + k); } }
  log('🛠 Stores topped up to the founding package' + (got.length ? ': ' + got.join(', ') : ' (nothing was below it)') + '.', 'good'); return { got };
}
function adminFinishAll() {   // every room, upgrade, craft and colony building done and working now
  let n = 0;
  for (const r of S.rooms) { if (!r.built) { r.progress = buildNeed(r); r.built = true; delete r.prio; S.stats.built++; n++; } if (r.up) { r.mk = r.up; delete r.up; delete r.upProg; delete r.prio; n++; } if (r.cond != null && r.cond < 30) r.cond = 100; }
  for (const c of S.fleet || []) if (!c.built) { c.progress = craftNeed(c); c.built = true; c.status = 'docked'; n++; }
  for (const c of S.colonies || []) for (const b of c.buildings || []) if (!b.built) { b.progress = bldNeed(b); b.built = true; n++; }
  SSC = null; relink(); powerStep(true); computeSuggestion(); log('🛠 Admin: finished ' + n + ' construction job' + (n === 1 ? '' : 's') + '.', 'info'); return n;
}
function adminEvent(kind) {   // start any event now (or a prize ship, or a colony raid)
  if (kind === 'prize') { const z = makePrize(); return z ? '' : 'Combat is switched off.'; }
  if (kind === 'convoy_request') { if (S.map.trip) return 'Not while travelling.'; const sy = here(), C = CT() || { days: 8 }, to = S.map.systems.find(q => q.id !== sy.id && !q.br === !sy.br) || sy; return addContract({ type: 'escort_convoy', sys: sy.id, to: to.id, label: 'A freighter needs an escort to ' + to.name, until: S.t + C.days * DAY }) ? '' : 'There’s already one here.'; }
  if (kind === 'comms_request' || kind === 'lab_request' || kind === 'raider_trail') { if (S.map.trip) return 'Not while travelling.'; const sy = here(), C = CT() || { days: 8, trailDays: 10 };
    if (kind === 'raider_trail') { const c = (S.colonies || [])[0]; const ct = addContract({ type: 'track_raiders', sys: sy.id, col: c ? c.id : null, goods: { food: 40, metals: 30 }, label: 'Raiders seen nearby', until: S.t + C.trailDays * DAY }); return ct ? '' : 'There’s already one here.'; }
    if (kind === 'lab_request') { const pl = sy.planets.find(p => p.biome !== 'gas_giant'); if (!pl) return 'No world here to sample.'; return addContract({ type: 'lab_request', sys: sy.id, planet: pl.id, label: 'Samples from ' + pl.name + ' for the lab', until: S.t + C.days * DAY }) ? '' : 'There’s already one here.'; }
    return addContract({ type: 'comms_trace', sys: sy.id, label: 'A signal the comms team picked up', until: S.t + C.days * DAY, prize: true }) ? '' : 'There’s already one here.'; }
  if (kind === 'colony_raid') { const c = (S.colonies || []).find(x => !x.indep); if (!c) return 'No colony to raid.'; const R = C3().raids, d0 = R.daily, f0 = c.founded, day = Math.floor(S.t / DAY); R.daily = 9; c.founded = day - R.startAfter - 1; try { colonyRaidDay(c, colonyStats(c), day); } finally { R.daily = d0; c.founded = f0; } return ''; }
  if (S.hazard) return 'Another event is already on its way. Let it play out first.';
  const h = spawnHazard(kind, 0.25); return h ? '' : 'That event can’t happen right now (events switched off, or it needs travel or an orbit).';
}
function makePrize(pid, detached) {   // detached (v0.136): build it without keeping it here (it goes to a station)
  const C = CB(); if (!C) return null; S.prizes = S.prizes || [];
  const cargo = {}; for (const k in C.cargo) cargo[k] = ri(C.cargo[k][0], C.cargo[k][1]);
  const z = { id: 'prize' + S.uid++, name: C.names[Math.floor(rand() * C.names.length)], pid: pid || 'poignant', loc: prizeLoc(), crew: ri(C.crew[0], C.crew[1]), cargo, captives: rand() < C.captiveOdds ? ri(C.captives[0], C.captives[1]) : 0, until: S.t + C.prizeDays * DAY, boarded: false, cargoTaken: false };
  if (detached) return z;
  S.prizes.push(z); log('The raider ship ' + z.name + ' is dead in space with ' + z.crew + ' aboard. Decide what to do with it (Space → Missions → Prizes). Its people will come for it in about ' + C.prizeDays + ' days.', 'alert'); return z;
}
const pAtt = (pid, v) => { const st = S.peoples && S.peoples[pid]; if (st && v) st.attitude = clamp(st.attitude + v, -100, 100); };
function prizeAct(id, act) {
  const C = CB(), z = prizeById(id); if (!z || !prizesHere().includes(z)) return 'That ship is gone.';
  if (S.missions.some(m => !m.done && m.prep && m.prep.target === id)) return 'Our boarding team is still over there.';
  if (act === 'release') { S.prizes = S.prizes.filter(x => x !== z); pAtt(z.pid, C.attitude.release); S.trust = clamp(S.trust + 1, 0, 100); log('We let the ' + z.name + ' go. They limped off.', 'info'); return ''; }
  if (act === 'cargo') { if (z.cargoTaken) return 'We already took its cargo.'; const got = []; for (const k in z.cargo) { S.res[k] = (S.res[k] || 0) + z.cargo[k]; got.push(z.cargo[k] + ' ' + k); } z.cargoTaken = true; pAtt(z.pid, C.attitude.cargo); log('We took the ' + z.name + '’s cargo: ' + got.join(', ') + '.', 'good'); return ''; }
  if (act === 'strip' || act === 'keep') { if (!z.boarded) return 'Board it first.';
    if (act === 'keep') { const fb = freeBerth(D.ccls[D.ctpl[C.keepAs].class].size); if (!fb) return 'No free berth for it. A docking bay or a hangar with room.'; const c = newCraft(C.keepAs); c.built = true; c.status = 'docked'; c.cond = C.keepCond; c.berth = fb.uid; c.name = 'The ' + z.name; S.fleet.push(c); log('The ' + z.name + ' is ours now: a battered ' + D.ccls[c.cls].label.toLowerCase() + ' in the fleet. Docked repairs will bring it up.', 'good'); }
    else { const mt = ri(C.stripMetals[0], C.stripMetals[1]), pt = ri(C.stripParts[0], C.stripParts[1]); S.res.metals += mt; S.res.parts += pt; log('We stripped the ' + z.name + ': ' + mt + ' metals and ' + pt + ' parts.', 'good'); }
    if (!z.cargoTaken) { for (const k in z.cargo) S.res[k] = (S.res[k] || 0) + z.cargo[k]; }
    S.prizes = S.prizes.filter(x => x !== z); pAtt(z.pid, C.attitude[act]); return ''; }
  return 'Unknown order.';
}
function brigCap() { const C = CB(); return C ? okR('brig').length * C.brigPer : 0; }
function brigUsed() { return (S.prisoners || []).length + S.order.map(P).filter(p => p && inBrig(p)).length; }
function makePrisoner(pid, from, fac) {
  const C = CB(), P0 = D.ppl[pid], pk = a => a[Math.floor(rand() * a.length)], M = C.prisoners.moods;
  const r = rand(), mood = r < M.bitter ? 'bitter' : r < M.bitter + M.wary ? 'wary' : 'willing';
  return { id: 'pr' + S.uid++, name: { first: pk(P0.crew.first), last: pk(P0.crew.last) }, pid, mood, taken: Math.floor(S.t / DAY), from, fac: fac !== undefined ? fac : (FAC() ? raiderFactionIn(locSys()) : null), rank: CPT() ? rollRank() : null };   // v0.144: who they belong to, and how much they matter
}
function boardResult(m, result, got) {
  const C = CB(), z = prizeById(m.prep.target); if (!z) return;
  if (result === 'failure') { pAtt(z.pid, C.attitude.board); got.push('they held the ' + z.name); return; }
  z.boarded = true; pAtt(z.pid, C.attitude.board);
  const fight = result === 'partial' ? Math.ceil(z.crew / 2) : result === 'success' ? 1 : 0, alive = Math.max(0, z.crew - fight);
  const room = Math.max(0, brigCap() - brigUsed()), take = Math.min(alive, room); S.prisoners = S.prisoners || [];
  for (let i = 0; i < take; i++) S.prisoners.push(makePrisoner(z.pid, z.name));
  if (take) got.push(take + ' prisoner' + (take > 1 ? 's' : '') + ' in the brig');
  if (alive > take) got.push((alive - take) + ' left locked aboard their ship: no room in the brig' + (brigCap() ? '' : ' (we have no brig)'));
  if (fight) got.push(fight + ' of theirs fought to the end');
  if (z.captives) { const lines = []; rescueSurvivors(z.captives, lines); got.push('captives freed: ' + lines.join(' ')); z.captives = 0; }
  got.push('the ' + z.name + ' is ours to strip or keep');
}
function prisonerAct(id, act, to) {
  const C = CB(), PR = C.prisoners, x = (S.prisoners || []).find(q => q.id === id); if (!x) return 'No such prisoner.';
  const st = S.peoples[x.pid], name = x.name.first + ' ' + x.name.last, gone = () => { S.prisoners = S.prisoners.filter(q => q !== x); };
  if (act === 'ransom' || act === 'return') { if (!st || st.contact < 2) return 'We can’t talk to their people yet.'; if (canDeal(x.pid, 'trade')) return canDeal(x.pid, 'trade');
    if (act === 'ransom') { for (const k in PR.ransom) S.res[k] = (S.res[k] || 0) + PR.ransom[k]; log(D.ppl[x.pid].name.replace(/^./, c => c.toUpperCase()) + ' paid ' + Object.entries(PR.ransom).map(([k, v]) => v + ' ' + k).join(' and ') + ' to get ' + name + ' back. They won’t forget it.', 'good'); }
    else log('We sent ' + name + ' home to ' + D.ppl[x.pid].name + ', asking nothing for it.', 'good');
    pAtt(x.pid, PR.attitude[act]); gone(); return ''; }
  if (act === 'bounty') { const st2 = S.peoples[to]; if (!to || to === x.pid || !st2 || st2.contact < 2) return 'Pick a people we know.'; const w = canDeal(to, 'trade'); if (w) return w;
    for (const k in PR.bounty) S.res[k] = (S.res[k] || 0) + PR.bounty[k]; pAtt(to, PR.attitude.bountyTo); pAtt(x.pid, PR.attitude.bounty); log('We handed ' + name + ' over to ' + D.ppl[to].name + ' for the bounty on raiders.', 'info'); gone(); return ''; }
  if (act === 'release') { pAtt(x.pid, PR.attitude.release); S.trust = clamp(S.trust + 1, 0, 100); log('We let ' + name + ' go at the next beacon.', 'info'); gone(); return ''; }
  if (act === 'parole' || act === 'join') {
    if (act === 'join' && x.mood !== 'willing') return 'They haven’t asked to join.';
    if (!bunkFor({ species: x.pid })) return 'No free bunks. Build more quarters.';
    const pid = 'x' + S.uid++, p = S.people[pid] = Object.assign(makeVolunteer(x.pid), { id: pid, name: x.name, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 80, morale: act === 'join' ? 60 : 40, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), formerPrisoner: true });
    const C0 = D.ppl[x.pid].crew; if (C0.start) { p._dosing = true; for (const z of D.exp.zones) dose(p, C0.start.type, z.id, C0.start.ep); delete p._dosing; }
    if (act === 'parole') { p.parole = S.t + PR.paroleDays * DAY; p.bitter = x.mood === 'bitter'; if (p.bitter) p.traits.vice = Math.max(p.traits.vice, 70); }
    S.order.push(pid); if (LIFEON()) lifeInit(p); pAtt(x.pid, PR.attitude[act]); gone();
    log(act === 'join' ? name + ' of ' + D.ppl[x.pid].name + ' joined the crew of their own free will.' : name + ' is out on parole: working aboard under watch for ' + PR.paroleDays + ' days.', 'good'); return ''; }
  return 'Unknown order.';
}
function prisonDay() {
  const C = CB(); if (!C) return; const PR = C.prisoners;
  S.prizes = (S.prizes || []).filter(z => { if (z.waits || S.t < z.until && (z.loc === prizeLoc() || S.missions.some(m => !m.done && m.prep && m.prep.target === z.id))) return true; log('The ' + z.name + ' is gone: ' + (S.t >= z.until ? 'its people came and towed it away.' : 'we left it behind.'), 'info'); return false; });
  const guards = out0('guard_brig'), over = brigUsed() > brigCap();
  for (const x of [...(S.prisoners || [])]) {
    const name = x.name.first + ' ' + x.name.last;
    if ((!guards || over) && rand() < PR.escapeUnguarded * (over ? 3 : 1) * cMul('escape')) { const v = Math.min(Math.floor(S.res.parts || 0), ri(1, 5)); S.res.parts -= v; S.prisoners = S.prisoners.filter(q => q !== x); log(name + ' escaped from the brig' + (v ? ' with ' + v + ' parts' : '') + '. ' + (over ? 'The brig is over capacity.' : 'Nobody was guarding it.'), 'bad'); continue; }
    if (rand() < PR.soften * cMul('soften')) { const was = x.mood; x.mood = x.mood === 'bitter' ? 'wary' : 'willing'; if (was !== 'willing' && x.mood === 'willing') log(name + ', a prisoner from the ' + x.from + ', has asked to join the crew. (Crew → Authority → Prisoners, or tap the brig)', 'alert'); }
  }
  for (const p of S.order.map(P).filter(q => q && q.parole && q.state === 'active')) {
    if (S.t >= p.parole) { p.parole = 0; p.bitter = false; log(fullName(p) + ' finished parole. One of us now.', 'good'); continue; }
    if (p.bitter && rand() < PR.paroleRunOdds / (1 + security())) { const v = Math.min(Math.floor(S.res.food || 0), ri(5, 15)); S.res.food -= v; p.state = 'departed'; p.duty = null; p.parole = 0; log(fullName(p) + ' broke parole and ran, taking ' + v + ' food.', 'bad'); }
  }
}
/* ---------- the council (v0.39): appointed seats (councillors keep their jobs), laws voted on, the captain's edicts, influence.
   Councillors vote from personality, department and how they feel about the captain; they propose laws and, pushed too far, give ultimatums ---------- */
const CO = () => (D.cn && S.cfg.switches.council !== false ? D.cn : null);
function council() {
  if (!S.council) { const C = D.cn; S.council = { seats: {}, laws: {}, edicts: {}, influence: C ? C.influence.start : 0, grievance: 0, proposal: null, ultimatum: null, slowUntil: 0, votes: [], lastFailed: null };
    if (C) { for (const st of C.seats) S.council.seats[st.id] = null; for (const L of C.laws) S.council.laws[L.id] = L.id === 'births' ? (S.cfg.births === 'paused' ? 'paused' : 'allowed') : L.default; } }
  const C2 = D.cn; if (C2) for (const L of C2.laws) if (S.council.laws[L.id] == null) S.council.laws[L.id] = L.default;   // laws added in later versions start at their default in old saves
  return S.council;
}
const lawDef = id => D.cn.laws.find(l => l.id === id);
const lawOpt = (id, o) => lawDef(id).options.find(x => x.id === o);
function councilFx() { const C = CO(); if (!C) return []; const K = council(), out = [];
  for (const L of C.laws) { const o = lawOpt(L.id, K.laws[L.id] || L.default); if (o && o.fx) out.push(o.fx); }
  for (const E of C.edicts) if (K.edicts[E.id]) out.push(E.fx);
  return out; }
function cMul(k) { return councilFx().reduce((a, f) => a * (f[k] != null ? f[k] : 1), 1); }
function cSum(k) { return councilFx().reduce((a, f) => a + (f[k] || 0), 0); }
function workMul() { const C = CO(); return C ? cMul('workMul') * (council().slowUntil > S.t ? C.mood.slowdownMul : 1) : 1; }
function stewardSentence(dflt) { const f = councilFx().find(x => x.steward); return f ? f.steward : dflt; }
function gainInfluence(v) { const C = CO(); if (!C || !v) return; const K = council(); K.influence = clamp(K.influence + v, -50, C.influence.max); }
function councilSeatOf(pid) { if (!S.council) return null; for (const k in S.council.seats) if (S.council.seats[k] === pid) return k; return null; }
const SEAT_KEEP = ['active', 'reviving', 'mission', 'leave', 'ambassador', 'garrison'];   // away on a mission, shore leave or as an envoy: they keep their seat (but can't vote while away)
function councillors() { const K = council(); return Object.entries(K.seats).filter(([seat, pid]) => pid && P(pid) && (P(pid).state === 'active' || (seat.startsWith('col:') && P(pid).state === 'colony'))).map(([seat, pid]) => ({ seat, p: P(pid) })); }
function leanScore(p, lean, seat, depts) { let s = 0; for (const t in (lean || {})) s += lean[t] * ((p.traits[t] == null ? 50 : p.traits[t]) - 50) / 10; if (depts && depts[seat]) s += depts[seat] * 3; return s; }
function optScore(p, seat, lawId, optId) { const o = lawOpt(lawId, optId); return leanScore(p, o.lean, seat, o.depts); }
function captainBias(p) { const C = CO(); return C.mood.captainBias * ((p.morale - 50) / 10 + (S.trust - 50) / 20) - council().grievance * 0.6; }
function voteWhy(p, seat, lawId, optId, bias) {
  const o = lawOpt(lawId, optId), parts = [];
  const TW = { kindness: ['kind heart', 'hard heart'], drive: ['drive', 'easygoing nature'], ambition: ['ambition', 'modesty'], impulse: ['impulsiveness', 'caution'], social: ['love of company', 'love of quiet'], romance: ['romantic streak', 'practical streak'], creativity: ['creativity', 'practical mind'], vice: ['vices', 'clean living'] };
  for (const t in (o.lean || {})) { const tv = (p.traits[t] == null ? 50 : p.traits[t]) - 50, v = o.lean[t] * tv; if (Math.abs(v) >= 25) parts.push([Math.abs(v), 'their ' + ((TW[t] || [t, t])[tv > 0 ? 0 : 1])]); }
  if (o.depts && o.depts[seat]) parts.push([Math.abs(o.depts[seat]) * 30, o.depts[seat] > 0 ? 'good for their department' : 'bad for their department']);
  if (bias != null && Math.abs(bias) >= 1.5) parts.push([Math.abs(bias) * 20, bias > 0 ? 'they trust the captain' : 'they’re unhappy with the captain']);
  parts.sort((a, b) => b[0] - a[0]); return parts.length ? parts[0][1] : 'no strong feelings';
}
function tally(lawId, optId, fromCaptain) {
  const K = council(), cur = K.laws[lawId], votes = [];
  for (const { seat, p } of councillors()) { const bias = fromCaptain ? captainBias(p) : 0, d = optScore(p, seat, lawId, optId) - optScore(p, seat, lawId, cur) + bias; votes.push({ pid: p.id, seat, yes: d > 0, why: voteWhy(p, seat, lawId, optId, fromCaptain ? bias : null) }); }
  const yes = votes.filter(v => v.yes).length; return { votes, yes, passed: !votes.length || yes * 2 > votes.length };
}
function applyLaw(lawId, optId, how) {
  const K = council(), o = lawOpt(lawId, optId); K.laws[lawId] = optId; if (o.fx && o.fx.births) S.cfg.births = o.fx.births;
  if (K.ultimatum && K.ultimatum.law === lawId && K.ultimatum.opt === optId) { K.ultimatum = null; K.grievance = 0; log('The council’s demand is met. They’re back on side.', 'good'); }
  if (K.proposal && K.proposal.law === lawId) K.proposal = null;
  log('New law: ' + lawDef(lawId).label.toLowerCase() + ' → ' + o.label.toLowerCase() + ' (' + how + ').', 'info');
}
function canPropose(lawId, optId) { const C = CO(); if (!C) return 'The council is switched off.'; const L = lawDef(lawId); if (!L || !lawOpt(lawId, optId)) return 'No such law.'; if (council().laws[lawId] === optId) return 'That’s already the law.'; if (council().influence < C.influence.propose) return 'Not enough influence (needs ' + C.influence.propose + ').'; return ''; }
function proposeLaw(lawId, optId) {
  const why = canPropose(lawId, optId); if (why) return { error: why }; const C = CO(), K = council();
  K.influence -= C.influence.propose; const t = tally(lawId, optId, true), rec = { t: S.t, law: lawId, opt: optId, by: 'captain', votes: t.votes, passed: t.passed };
  K.votes.push(rec); if (K.votes.length > 20) K.votes.shift();
  if (t.passed) { applyLaw(lawId, optId, t.votes.length ? 'passed ' + t.yes + ' to ' + (t.votes.length - t.yes) : 'no council seated: your word is law'); K.lastFailed = null; }
  else { K.lastFailed = { law: lawId, opt: optId }; log('The council voted down ' + lawOpt(lawId, optId).label.toLowerCase() + ', ' + t.yes + ' to ' + (t.votes.length - t.yes) + '. You can force it through, at a cost.', 'bad'); }
  return rec;
}
function forceLaw(lawId, optId) { const C = CO(), K = council(); if (!C) return 'The council is switched off.'; if (!K.lastFailed || K.lastFailed.law !== lawId || K.lastFailed.opt !== optId) return 'Propose it first.'; if (K.influence < C.influence.force) return 'Not enough influence (needs ' + C.influence.force + ').';
  K.influence -= C.influence.force; S.trust = clamp(S.trust - C.influence.forceTrust, 0, 100); K.grievance += 2; K.lastFailed = null; applyLaw(lawId, optId, 'forced through over the council'); for (const { p } of councillors()) moodlet(p, 'The captain overruled the council', -8, 5); return ''; }
function appoint(seatId, pid) {
  const C = CO(), K = council(); if (!C) return 'The council is switched off.'; if (!(seatId in K.seats)) return 'No such seat.';
  const p = pid && P(pid); if (pid && (!p || p.state !== 'active')) return 'Only crew who are awake and aboard.'; if (pid && p.isCaptain) return 'The captain doesn’t sit on the council.';
  const old = K.seats[seatId] && P(K.seats[seatId]);
  if (old && old.id !== pid) { if (K.influence < C.influence.replace) return 'Replacing a councillor takes ' + C.influence.replace + ' influence.'; K.influence -= C.influence.replace; moodlet(old, 'Removed from the council', -10, 5); K.grievance += 1; }
  if (pid) { const was = councilSeatOf(pid); if (was && was !== seatId) K.seats[was] = null; }
  K.seats[seatId] = pid || null;
  log(pid ? fullName(p) + ' now holds the ' + C.seats.find(x => x.id === seatId).label.toLowerCase() + ' (on top of their regular job).' : 'The ' + C.seats.find(x => x.id === seatId).label.toLowerCase() + ' is empty.', 'info'); return '';
}
function setEdict(id, on) {
  const C = CO(), K = council(); if (!C) return 'The council is switched off.'; const E = C.edicts.find(e => e.id === id); if (!E) return 'No such edict.';
  if (on && K.influence < E.upkeep * 3) return 'Not enough influence to keep it running.';
  K.edicts[id] = !!on; if (on) for (const { p } of councillors()) if (leanScore(p, E.lean) < -2) K.grievance += 0.5;
  log((on ? 'Edict: ' : 'Edict lifted: ') + E.label.toLowerCase() + '.', 'info'); return '';
}
function answerProposal(accept) {
  const K = council(), pr = K.proposal; if (!pr) return 'No proposal waiting.';
  K.proposal = null; const p = P(pr.by);
  if (accept) { applyLaw(pr.law, pr.opt, 'proposed by ' + (p ? fullName(p) : 'the council') + ', accepted by the captain'); K.grievance = Math.max(0, K.grievance - 1); }
  else { K.grievance += 1; if (p) moodlet(p, 'The captain vetoed their proposal', -6, 4); log('You vetoed the council’s proposal on ' + lawDef(pr.law).label.toLowerCase() + '.', 'info'); }
  return '';
}
function meetUltimatum() { const K = council(), U = K.ultimatum; if (!U) return 'No demand on the table.'; applyLaw(U.law, U.opt, 'the council’s demand, met'); return ''; }
function councilDay() {
  const C = CO(); if (!C) return; const K = council(), day = Math.floor(S.t / DAY);
  for (const k in K.seats) { if (k.startsWith('col:')) continue; const p = K.seats[k] && P(K.seats[k]); if (K.seats[k] && (!p || !SEAT_KEEP.includes(p.state))) { log((p ? fullName(p) : 'A councillor') + ' can no longer sit on the council. The ' + C.seats.find(x => x.id === k).label.toLowerCase() + ' is empty.', 'info'); K.seats[k] = null; } }
  gainInfluence(C.influence.perDay + S.trust * C.influence.perTrust);
  for (const E of C.edicts) if (K.edicts[E.id]) K.influence -= E.upkeep;
  if (K.influence < 0) { const on = C.edicts.filter(e => K.edicts[e.id]).sort((a, b) => b.upkeep - a.upkeep)[0]; if (on) { K.edicts[on.id] = false; log('We ran out of influence: the ' + on.label.toLowerCase() + ' edict lapsed.', 'bad'); } }
  const tp = cSum('trustPerDay'); if (tp) S.trust = clamp(S.trust + tp, 0, 100);
  const seated = councillors(); if (!seated.length) return;
  // proposals expire; ultimatums come due
  if (K.proposal && day >= K.proposal.until) { if (!S.offlineRun) K.grievance += 1; log('The council’s proposal on ' + lawDef(K.proposal.law).label.toLowerCase() + ' lapsed unanswered.', 'info'); K.proposal = null; }
  if (K.ultimatum && day >= K.ultimatum.until) { const U = K.ultimatum; K.ultimatum = null; K.grievance = Math.ceil(C.mood.grievanceUltimatum / 2); K.slowUntil = S.t + C.mood.slowdownDays * DAY; S.trust = clamp(S.trust - C.mood.ultimatumTrust, 0, 100);
    for (const { p } of seated) moodlet(p, 'The captain ignored the council', -C.mood.ultimatumMorale, 7);
    log('The council’s deadline passed. They’ve stopped cooperating: work slows for ' + C.mood.slowdownDays + ' days, and word spreads.', 'bad'); }
  // a councillor brings a proposal
  if (!K.proposal && !K.ultimatum && day % C.mood.proposalEvery === 0 && rand() < C.mood.proposalOdds) {
    let best = null; for (const { seat, p } of seated) for (const L of C.laws) for (const o of L.options) { if (o.id === K.laws[L.id]) continue; const d = optScore(p, seat, L.id, o.id) - optScore(p, seat, L.id, K.laws[L.id]); if (d > 2 && (!best || d > best.d)) best = { d, by: p.id, law: L.id, opt: o.id }; }
    if (best) { const t = tally(best.law, best.opt, false); K.proposal = { by: best.by, law: best.law, opt: best.opt, until: day + C.mood.proposalDays, yes: t.yes, of: t.votes.length };
      log(fullName(P(best.by)) + ' proposes to the council: ' + lawOpt(best.law, best.opt).label.toLowerCase() + ' (' + t.yes + ' of ' + t.votes.length + ' councillors back it). Your call: Crew → Council.', 'alert'); }
  }
  // pushed too far: an ultimatum
  if (!K.ultimatum && K.grievance >= C.mood.grievanceUltimatum) {
    let worst = null; for (const { seat, p } of seated) for (const L of C.laws) for (const o of L.options) { if (o.id === K.laws[L.id]) continue; const d = optScore(p, seat, L.id, o.id) - optScore(p, seat, L.id, K.laws[L.id]) + (50 - p.morale) / 10; if (!worst || d > worst.d) worst = { d, by: p.id, law: L.id, opt: o.id }; }
    if (worst) { K.ultimatum = { by: worst.by, law: worst.law, opt: worst.opt, until: day + C.mood.ultimatumDays }; K.proposal = null;
      log(C.ultimatums[0].text.replace('{name}', fullName(P(worst.by))).replace('{law}', lawDef(worst.law).label.toLowerCase() + ' (to ' + lawOpt(worst.law, worst.opt).label.toLowerCase() + ')').replace('{days}', C.mood.ultimatumDays), 'bad'); }
  }
}
/* ---------- our own breeds (v0.40): name them, clone them, eat them, gift them, cross them again ---------- */
function breedsAboard() { return new Set((S.herds || []).filter(h => h.src === 'hybrid' && h.count > 0).map(h => h.sp)).size; }
function ourBreeds() { return Object.entries(S.genes || {}).filter(([, g]) => g.kind === 'hybrid').map(([key, g]) => { const hs = (S.herds || []).filter(h => h.src === 'hybrid' && h.sp === g.hybrid.family); return { key, g, count: hs.reduce((a, h) => a + h.count, 0), herd: hs[0] || null }; }); }
function makeFertile(key, cause) {
  const g = S.genes[key]; if (!g || g.hybrid.fertile) return; g.hybrid.fertile = true;
  for (const h of S.herds) if (h.src === 'hybrid' && h.sp === g.hybrid.family) h.hybrid.fertile = true;
  log(cause + ' turned the ' + g.label.toLowerCase() + ' fertile. A new breed can grow on its own now.', 'good'); story('The ' + g.label + ' became a breed of its own: fertile, and found nowhere else.', [], 'warm');
}
function renameBreed(key, name) {
  const g = S.genes[key]; if (!g || g.kind !== 'hybrid') return 'Not one of our breeds.'; name = String(name || '').trim().slice(0, 40); if (!name) return 'Give it a name.';
  g.label = name; g.hybrid.label = name; for (const h of S.herds) if (h.src === 'hybrid' && h.sp === g.hybrid.family) h.hybrid.label = name; return '';
}
function setHerdRule(herdId, cap, extra) { const h = S.herds.find(q => q.id === herdId); if (!h) return 'No such herd.'; h.cap = cap > 0 ? Math.round(cap) : null; h.extra = extra === 'eat' ? 'eat' : 'stop'; return ''; }
function cullHerd(herdId, n) {
  const h = S.herds.find(q => q.id === herdId); if (!h || !h.count) return 'No animals there.'; n = Math.min(h.count, Math.max(1, n || 1));
  const d = herdDef(h), f = Math.round(n * d.size * D.hb.herds.slaughterFood * (d.yieldMul || 1)); h.count -= n; S.res.food += f; S.meatToday = (S.meatToday || 0) + f;
  log('We slaughtered ' + n + ' ' + d.label.toLowerCase() + (n > 1 ? 's' : '') + ' for ' + f + ' food.', 'info'); return '';
}
function canGiftAnimal(herdId, pid) {
  const h = S.herds.find(q => q.id === herdId); if (!h || !h.count) return 'No animals there.'; const d = herdDef(h);
  const need = d.fertile === false ? 1 : 2; if (h.count < need) return 'Needs ' + (need === 2 ? 'a breeding pair' : 'one animal') + ' to give.';
  const st = S.peoples && S.peoples[pid]; if (!st || st.contact < 2) return 'We don’t know them well enough.'; return canDeal(pid, 'gift');
}
function giftAnimal(herdId, pid) {
  const why = canGiftAnimal(herdId, pid); if (why) return why; const B = D.hb.breeds, h = S.herds.find(q => q.id === herdId), d = herdDef(h), st = S.peoples[pid], n = d.fertile === false ? 1 : 2;
  h.count -= n; const g = h.src === 'hybrid' ? S.genes['hybrid:' + h.sp] : null;
  let att = B.giftCommon, rew = null;
  if (g) { g.given = g.given || []; const first = !g.given.includes(pid); att = Math.round(B.giftAttitude * (first ? 1 : B.giftRepeat)); if (first) { rew = B.giftReward; for (const k in rew) S.res[k] = (S.res[k] || 0) + rew[k]; } g.given.push(pid); }
  st.attitude = clamp(st.attitude + att, -100, 100);
  log('We gave ' + D.ppl[pid].name + ' ' + (n === 2 ? 'a breeding pair of ' : 'a ') + d.label.toLowerCase() + (n === 2 ? 's' : '') + '.' + (rew ? ' Nothing like it exists anywhere else; they sent back ' + Object.entries(rew).map(([k, v]) => v + ' ' + k).join(', ') + '.' : ''), 'good'); return '';
}
/* ---------- The Daily Gale (v0.41): each morning, a paper written from yesterday ---------- */
function printPaper() {
  const PA = D.paper; if (!PA) return; const today = Math.floor(S.t / DAY), from = (today - 1) * DAY, to = today * DAY;
  if (today < 1 || (S.papers && S.papers.length && S.papers[S.papers.length - 1].day === today)) return;
  const pick = (arr, salt) => arr[(hstr(String(today) + salt) % arr.length)];
  const lines = S.log.filter(l => l.t >= from && l.t < to && l.kind !== 'cam' && !/^CAM:/.test(l.text));
  const secs = PA.sections.map(x => ({ id: x.id, title: x.title, re: new RegExp(x.match, 'i'), items: [] }));
  for (const l of lines) { const sx = secs.find(x => x.re.test(l.text)); if (sx && sx.items.length < 6) sx.items.push({ text: l.text, kind: l.kind }); }
  let head = null; for (const id of PA.headlinePriority) { const sx = secs.find(x => x.id === id); const it = sx.items.find(i => i.kind === 'bad' || i.kind === 'alert') || sx.items.find(i => i.kind === 'good') || (id !== 'ship' && sx.items[0]); if (it) { head = it.text; sx.items.splice(sx.items.indexOf(it), 1); break; } }
  const st = (S.stories || []).filter(x => x.t >= from && x.t < to), gossip = st.length ? pick(st, 'g').text : null;
  const aw = working(), mo = aw.length ? aw.reduce((a, p) => a + p.morale, 0) / aw.length : 50, E = PA.editorial;
  let ed = S.trust < 25 ? pick(E.lowTrust, 'e') : pick(mo >= 65 ? E.high : mo < 40 ? E.low : E.mid, 'e');
  const met = Object.keys(S.peoples || {}).filter(pid => S.peoples[pid].contact >= 2 && D.ppl[pid] && D.ppl[pid].seesUs && !/^TODO/.test(D.ppl[pid].seesUs));
  const quote = met.length && hstr(String(today)) % 3 === 0 ? PA.seesUs.replace('{people}', D.ppl[pick(met, 'q')].name).replace('{line}', D.ppl[pick(met, 'q')].seesUs) : null;
  S.papers = S.papers || []; S.papers.push({ day: today, issue: S.papers.length ? S.papers[S.papers.length - 1].issue + 1 : 1, headline: head || pick(PA.quiet, 'h'), sections: secs.filter(x => x.items.length).map(x => ({ title: x.title, items: x.items })), gossip, editorial: ed, quote, morale: Math.round(mo), awake: aw.length, food: Math.round(S.res.food) });
  S.pressDone = 1; pressNote(S.papers[S.papers.length - 1]);
  if (S.papers.length > PA.keep) S.papers.splice(0, S.papers.length - PA.keep);
}
function pressNote(pp) {   // v0.53: who was in today's paper, kept on their file
  if (!pp) return; const bits = [[pp.headline, true]]; for (const sx of pp.sections || []) for (const it of (sx.items || [])) bits.push([typeof it === 'string' ? it : it.text, false]); if (pp.gossip) bits.push([pp.gossip, false]);
  for (const id of S.order) { const p = P(id), nm = fullName(p); if (nm.length < 4) continue; const hit = bits.find(([t]) => t && t.includes(nm)); if (!hit) continue;
    p.press = p.press || []; if (p.press.some(x => x.issue === pp.issue)) continue; p.press.unshift({ day: pp.day, issue: pp.issue, text: hit[0], front: hit[1] }); if (p.press.length > 40) p.press.length = 40; }
}
/* ---------- colonies (v0.42): outdoor towns on surveyed worlds. Separate buildings on the ground, joined by paths;
   founders from the crew or woken straight from cryo on the ground; they run every day, wherever the Gale is ---------- */
const COL = () => (D.col && S.cfg.switches.colonies !== false ? D.col : null);
function sitesOf(pl) {
  const C = D.col; if (!C || !pl || pl.scan < 2 || C.rules.noColony.includes(pl.biome)) return [];
  const X = C.sites, out = [];
  const pk = pl.lid || pl.id; for (let i = 0; i < 3; i++) { const h = k => (hstr(pk + ':' + i + ':' + k) % 1000) / 1000;
    const fert = Math.round((X.fertility[pl.biome] || 0.5) * (0.6 + h('f') * 0.8) * 100) / 100, water = Math.round((X.water[pl.biome] || 0.5) * (0.6 + h('w') * 0.8) * 100) / 100, ore = Math.round((0.5 + h('o')) * 100) / 100, shelter = Math.round(h('s') * 50) / 100;
    out.push({ id: pl.id + ':s' + i, name: X.names[hstr(pk + i) % X.names.length], fertility: fert, water, ore, shelter, taken: (S.colonies || []).some(c => c.site === pl.id + ':s' + i) }); }
  return out;
}
const colonyById = id => (S.colonies || []).find(c => c.id === id);
const colonistsOf = c => S.order.map(P).filter(p => p && p.colony === c.id && (p.state === 'colony' || p.state === 'colony_reviving'));
const cIdx = (c, x, y) => y * c.size + x;
function inClaim(c, x, y) { const a = (c.size - c.claim) / 2; return x >= a && y >= a && x < a + c.claim && y < a + c.claim; }
function bdims(type, rot) { const d = D.cbld[type]; return rot ? [d.h, d.w] : [d.w, d.h]; }   // v0.47: buildings rotate like ship rooms
function bldAt(c, x, y) { return c.buildings.find(b => { const [w, h] = bdims(b.type, b.rot); return x >= b.x && y >= b.y && x < b.x + w && y < b.y + h; }); }
function areaFree(c, x, y, w, h, ignore) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const o = bldAt(c, i, j); if (!inClaim(c, i, j) || (o && o !== ignore) || c.path[cIdx(c, i, j)]) return false; } return true; }
function colonyNet(c) {   // path tiles reachable from the hub
  const hub = c.buildings.find(b => D.cbld[b.type].founding); const seen = new Set(), q = []; if (!hub) return seen; const [hw, hh] = bdims(hub.type, hub.rot);
  for (let j = hub.y - 1; j <= hub.y + hh; j++) for (let i = hub.x - 1; i <= hub.x + hw; i++) if (i >= 0 && j >= 0 && i < c.size && j < c.size && c.path[cIdx(c, i, j)] && !seen.has(cIdx(c, i, j))) { seen.add(cIdx(c, i, j)); q.push([i, j]); }
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of N4) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= c.size || ny >= c.size) continue; const k = cIdx(c, nx, ny); if (c.path[k] && !seen.has(k)) { seen.add(k); q.push([nx, ny]); } } }
  return seen;
}
function bldLinked(c, b, net) { const d = D.cbld[b.type]; if (d.founding) return true; net = net || colonyNet(c); const [bw, bh] = bdims(b.type, b.rot);
  for (let j = b.y - 1; j <= b.y + bh; j++) for (let i = b.x - 1; i <= b.x + bw; i++) { if ((i === b.x - 1 || i === b.x + bw) && (j === b.y - 1 || j === b.y + bh)) continue; if (i < 0 || j < 0 || i >= c.size || j >= c.size) continue; if (net.has(cIdx(c, i, j))) return true; const o = bldAt(c, i, j); if (o && D.cbld[o.type].founding) return true; }
  return false; }
function autoSpot(c, type) {
  const d = D.cbld[type], net = colonyNet(c), mid = c.size / 2; let best = null;
  for (let y = 0; y < c.size; y++) for (let x = 0; x < c.size; x++) { if (!areaFree(c, x, y, d.w, d.h)) continue; const fake = { type, x, y }; if (!bldLinked(c, fake, net)) continue; const dd = Math.abs(x + d.w / 2 - mid) + Math.abs(y + d.h / 2 - mid); if (!best || dd < best.dd) best = { x, y, dd }; }
  return best;
}
function canPlace(cid, type, x, y, rot) {
  const c = colonyById(cid), d = D.cbld[type]; if (!c || !d) return 'Nothing to place.'; if (d.founding) return 'Every colony has just one landing hub.';
  const pl = planetById(c.planet); if (d.field && !D.col.rules.fieldAir.includes(pl.atmosphere)) return 'Open fields need air you can breathe (or thin air). Build a greenhouse.';
  const [pw, ph] = bdims(type, rot); if (!areaFree(c, x, y, pw, ph)) return 'Not enough clear ground inside the claim there.';
  if (!bldLinked(c, { type, x, y, rot: rot ? 1 : 0 })) return 'It has to touch a path (or the hub) so people can reach it.';
  for (const k in d.cost) if ((c.res[k] || 0) < d.cost[k]) return 'The colony needs ' + d.cost[k] + ' ' + k + ' (has ' + Math.floor(c.res[k] || 0) + ').';
  return '';
}
function placeColony(cid, type, x, y, free, rot) {
  const c = colonyById(cid); rot = rot ? 1 : 0; if (x == null) { rot = 0; const sp = autoSpot(c, type); if (!sp) return 'No clear spot next to a path. Lay more path or grow the claim.'; x = sp.x; y = sp.y; }
  if (!free) { const why = canPlace(cid, type, x, y, rot); if (why) return why; for (const k in D.cbld[type].cost) c.res[k] -= D.cbld[type].cost[k]; }
  c.buildings.push({ uid: S.uid++, type, x, y, rot, built: !!D.cbld[type].founding, progress: 0, cond: 100 }); return '';
}
function setColonyPath(cid, x, y, on) {
  const c = colonyById(cid); if (!c) return 'No colony.'; const k = cIdx(c, x, y), C = D.col.rules;
  if (on) { if (c.path[k]) return ''; if (!inClaim(c, x, y)) return 'Outside the claim.'; if (bldAt(c, x, y)) return 'A building is there.'; if ((c.res.metals || 0) < C.pathCost.metals) return 'The colony is out of metals.'; c.res.metals -= C.pathCost.metals; c.path[k] = 1; }
  else { if (!c.path[k]) return ''; c.path[k] = 0; c.res.metals += C.pathCost.metals; }
  return '';
}
function growClaim(cid) { const c = colonyById(cid), C = D.col.rules; if (!c) return 'No colony.'; if (c.claim >= c.size) return 'The claim already covers the whole map.'; for (const k in C.claimCost) if ((c.res[k] || 0) < C.claimCost[k]) return 'The colony needs ' + C.claimCost[k] + ' ' + k + '.'; for (const k in C.claimCost) c.res[k] -= C.claimCost[k]; c.claim = Math.min(c.size, c.claim + C.claimGrow); return ''; }
function canMoveBld(cid, uid, x, y, rot) {
  const c = colonyById(cid), b = c && c.buildings.find(q => q.uid === uid); if (!b) return 'Nothing there.'; if (D.cbld[b.type].founding) return 'The landing hub stays where it landed.';
  const [w, h] = bdims(b.type, rot); if (!areaFree(c, x, y, w, h, b)) return 'Not enough clear ground there.'; if (!bldLinked(c, { type: b.type, x, y, rot: rot ? 1 : 0 })) return 'It has to touch a path (or the hub).';
  const cost = Math.ceil((D.cbld[b.type].cost.metals || 0) * 0.25); if ((c.res.metals || 0) < cost) return 'Moving it takes ' + cost + ' metals.'; return '';
}
function moveBld(cid, uid, x, y, rot) { const why = canMoveBld(cid, uid, x, y, rot); if (why) return why; const c = colonyById(cid), b = c.buildings.find(q => q.uid === uid); c.res.metals -= Math.ceil((D.cbld[b.type].cost.metals || 0) * 0.25); b.x = x; b.y = y; b.rot = rot ? 1 : 0; clog(c, 'Moved the ' + D.cbld[b.type].label.toLowerCase() + '.'); return ''; }
function demolishBld(cid, uid) {
  const c = colonyById(cid), b = c && c.buildings.find(q => q.uid === uid); if (!b) return 'Nothing there.'; if (D.cbld[b.type].founding) return 'The landing hub can’t be taken down.';
  const back = b.built ? 0.5 : 1; for (const k in D.cbld[b.type].cost) c.res[k] = (c.res[k] || 0) + Math.floor(D.cbld[b.type].cost[k] * back);
  c.buildings = c.buildings.filter(q => q !== b); clog(c, (b.built ? 'Took down' : 'Cancelled') + ' the ' + D.cbld[b.type].label.toLowerCase() + '.'); autoJobs(c); return '';
}
function colonySnapshot(cid, label) { const c = colonyById(cid); if (!c) return; S.colUndo = S.colUndo || {}; const st = S.colUndo[cid] = S.colUndo[cid] || []; st.push({ label, day: Math.floor(S.t / DAY), json: JSON.stringify({ buildings: c.buildings, path: c.path, res: c.res, claim: c.claim }) }); if (st.length > 12) st.shift(); }
function colonyUndoCount(cid) { const st = (S.colUndo || {})[cid] || [], day = Math.floor(S.t / DAY); return st.filter(u => u.day === day).length; }
function colonyUndo(cid) { const st = (S.colUndo || {})[cid] || [], day = Math.floor(S.t / DAY), c = colonyById(cid); const u = st.length && st[st.length - 1]; if (!c || !u || u.day !== day) return 'Nothing to undo today.'; st.pop(); Object.assign(c, JSON.parse(u.json)); autoJobs(c); return ''; }
function bldNeed(b) { const d = D.cbld[b.type]; return (d.cost.metals || 0) / 2 + d.w * d.h * 3; }
function pickSleepers(n) {
  const want = ['botany', 'repair', 'mining', 'medicine', 'fabricating', 'security'];
  return S.order.map(P).filter(p => p.state === 'asleep' && !p.isCaptain && p.podCondition > 20).map(p => [p, want.reduce((a, k) => a + (p.skills[k] || 0), 0) + p.podCondition / 50]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0].id);
}
function foundingCheck(o) {
  const C = COL(), need = []; if (!C) return ['Colonies are switched off.'];
  const pl = planetById(o.planet), T = D.ctplt[o.template]; if (!pl) need.push('Pick a world.'); if (!T) need.push('Pick a template.'); if (!pl || !T) return need;
  if (S.map.trip || S.map.hop) need.push('The Gale has to be in orbit, not traveling.');
  else if (!here().planets.some(q => q.id === pl.id)) need.push('The Gale has to be in ' + pl.name + '’s system.');
  const site = sitesOf(pl).find(x => x.id === o.site); if (!site) need.push('Pick a site (survey the world first).'); else if (site.taken) need.push('That site already has a colony.');
  const crew = (o.crew || []).map(P).filter(p => p && p.state === 'active' && !p.isCaptain), n = crew.length + (o.wake || 0);
  if (n < C.rules.minFounders) need.push('At least ' + C.rules.minFounders + ' founders (you have ' + n + '). Add crew, or wake sleepers on the ground.');
  if ((o.wake || 0) > pickSleepers(o.wake || 0).length) need.push('Not enough sleepers in good pods.');
  if (S.seedShip && SEED() && n < SEED().minColonists) need.push('A seed colony needs at least ' + SEED().minColonists + ' founders (you have ' + n + ').');
  if (!S.seedShip && !S.fleet.some(c => craftReady(c) === '')) need.push('A craft that is docked and ready, to land them.');   // v0.119: a seed ship lands its own people
  const kit = Object.assign({}, T.kit); kit.food = Math.max(kit.food, n * D.col.rules.kitFoodDays); kit.water = Math.max(kit.water, n * D.col.rules.kitWaterDays);
  for (const k in kit) if ((S.res[k] || 0) < kit[k]) need.push('Starter kit: ' + kit[k] + ' ' + k + ' (the Gale has ' + Math.floor(S.res[k] || 0) + ').');
  const bc = {}; for (const b of T.build) for (const k in D.cbld[b].cost) bc[k] = (bc[k] || 0) + D.cbld[b].cost[k]; for (const k in bc) if ((kit[k] || 0) < bc[k]) need.push('The kit doesn’t cover the planned buildings (' + bc[k] + ' ' + k + ').');
  if (T.build.some(b => D.cbld[b].field) && !C.rules.fieldAir.includes(pl.atmosphere)) need.push('This template has open fields, and ' + pl.name + '’s air is ' + pl.atmosphere + '. Pick another template or world.');
  return need;
}
function foundingWarnings(o) {   // not blockers: things that will hurt later
  const C = D.col, pl = planetById(o.planet), T = D.ctplt[o.template], site = pl && sitesOf(pl).find(x => x.id === o.site), out = []; if (!pl || !T || !site) return out;
  const n = (o.crew || []).length + (o.wake || 0), water = T.build.reduce((a, b) => a + (D.cbld[b].water || 0) * (D.cbld[b].wellWater ? site.water : 1), 0), needW = n * C.rules.waterPerPerson;
  if (water < needW) out.push('Water: the plan makes about ' + Math.round(water * 10) / 10 + ' a day, and ' + n + ' people need ' + needW + '. Add a condenser after landing, or pick a wetter site.');
  const farms = T.build.filter(b => D.cbld[b].jobs && D.cbld[b].jobs.farmer); if (!farms.length) out.push('Food: no farms in the plan. The kit lasts about ' + C.rules.kitFoodDays + ' days; build a greenhouse or send food down.');
  else if (farms.some(b => D.cbld[b].field) && site.fertility < 0.5) out.push('Food: this site’s soil is poor (' + Math.round(site.fertility * 100) + '%). Fields will struggle.');
  if (!C.rules.breathable.includes(pl.atmosphere) && T.build.reduce((a, b) => a + (D.cbld[b].sealed ? D.cbld[b].beds || 0 : 0), 0) < n) out.push('Air: it isn’t breathable there. Pressure tents hold everyone at first, but the plan has sealed beds for only ' + T.build.reduce((a, b) => a + (D.cbld[b].sealed ? D.cbld[b].beds || 0 : 0), 0) + ' of ' + n + '. Build a bunkhouse or dome soon.');
  if (D.exp.type[D.biome[pl.biome].exposure] && site.shelter < 0.2) out.push('Exposure: little natural shelter here; people will slowly change (' + D.exp.type[D.biome[pl.biome].exposure].name.toLowerCase() + ').');
  return out;
}
function foundColony(o, force) {
  const need = force ? [] : foundingCheck(o); if (need.length) return need[0];
  const C = D.col, pl = planetById(o.planet), T = D.ctplt[o.template], site = sitesOf(pl).find(x => x.id === o.site), size = C.rules.grid;
  const crew = (o.crew || []).map(P).filter(p => p && p.state === 'active' && !p.isCaptain), sleep = pickSleepers(o.wake || 0).map(P), n = crew.length + sleep.length;
  const kit = Object.assign({}, T.kit); kit.food = Math.max(kit.food, n * D.col.rules.kitFoodDays); kit.water = Math.max(kit.water, n * D.col.rules.kitWaterDays); pay(kit);
  const c = { mode: 'build', directives: [], request: null, proposal: null, id: 'col' + S.uid++, name: site.name, planet: pl.id, sys: here().id, site: site.id, siteInfo: site, template: T.id, founded: Math.floor(S.t / DAY), size, claim: C.rules.claimStart, path: new Array(size * size).fill(0), buildings: [], res: Object.assign({}, kit), loyalty: C.rules.loyaltyStart, log: [], governor: null };
  S.colonies = S.colonies || []; S.colonies.push(c); newsMood(S.colonies.length === 1 ? 'firstColony' : 'newColony');
  const h0 = Math.floor(size / 2) - 1; c.buildings.push({ uid: S.uid++, type: 'landing_hub', x: h0, y: h0, built: true, progress: 0, cond: 100 });
  const a = (size - c.claim) / 2; for (let i = a; i < a + c.claim; i++) { c.path[cIdx(c, i, h0 + 3)] = 1; c.path[cIdx(c, h0 + 3, i)] = 1; } for (let i = h0 - 1; i <= h0 + 3; i++) { c.path[cIdx(c, i, h0 - 1)] = 1; c.path[cIdx(c, h0 - 1, i)] = 1; }
  for (const b of T.build) if (!D.cbld[b].founding) { const why = placeColony(c.id, b, null, null, false); if (why) clog(c, 'No room for a planned ' + D.cbld[b].label.toLowerCase() + ': ' + why); }
  for (const p of crew) { hardship(p, 'colony'); p.state = 'colony'; p.colony = c.id; p.duty = null; }
  for (const p of sleep) { p.state = 'colony'; p.colony = c.id; p.reviveLeft = 0; p.duty = null; p.health = Math.min(p.health, 80); p.groggyUntil = S.t + D.col.rules.groggyDays * DAY; p.joined = Math.floor(S.t / DAY); }   // v0.46: revived on the way down; groggy for a few days
  c.tents = crew.length + sleep.length;   // pressure tents: sealed bunks for everyone until real homes are built
  autoJobs(c);
  log('We founded ' + c.name + ' on ' + pl.name + ': ' + n + ' founders (' + sleep.length + ' woken on the ground), a ' + T.label.toLowerCase() + '. From today it runs on its own.', 'good');
  story(c.name + ' was founded on ' + pl.name + '. ' + n + ' people stepped onto ground that was not a deck.', crew.map(p => p.id), 'warm');
  clog(c, 'Founded. ' + n + ' of us, a landing hub, and a plan.'); return '';
}
function adminColony() {   // testing: found a colony here at once, skipping the checks
  if (!D.col) return 'No colony data.'; if (S.map.trip || S.map.hop) return 'Wait until the Gale is in orbit.';
  const pl = here().planets.find(p => !D.col.rules.noColony.includes(p.biome)); if (!pl) return 'No solid world in this system.';
  pl.scan = Math.max(pl.scan, 2); const site = sitesOf(pl).filter(x => !x.taken).sort((a, b) => b.water - a.water)[0]; if (!site) return 'Every site here is taken.';
  for (const k of ['metals', 'parts', 'food', 'water', 'medicine']) S.res[k] = Math.max(S.res[k] || 0, 600);
  const tpl = D.col.rules.breathable.includes(pl.atmosphere) ? 'farm' : 'dome', e = foundColony({ planet: pl.id, site: site.id, template: tpl, crew: [], wake: Math.min(10, pickSleepers(10).length) }, true); if (e) return e;
  const c = S.colonies[S.colonies.length - 1]; c.res.metals += 150; c.res.parts += 40; placeColony(c.id, 'condenser'); log('Admin: a test colony was founded on ' + pl.name + '.', 'info'); return '';
}
function clog(c, text) { c.log.push({ t: S.t, text }); if (c.log.length > 60) c.log.shift(); }
function autoJobs(c) {
  const ps = colonistsOf(c).filter(p => p.state === 'colony' && !p.cjobLock && !(FM() && C3() && ageOf(p) < C3().growth.childWorkAge)), slots = colonySlots(c), want = [];
  if (c.buildings.some(b => !b.built)) want.push('builder', 'builder');
  for (const j of ['farmer', 'medic', 'rancher', 'miner', 'maker', 'guard']) for (let i = 0; i < (slots[j] || 0); i++) want.push(j);
  if (c.buildings.some(b => !b.built)) want.push('builder', 'builder');
  const free = ps.slice(); for (const p of free) p.cjob = 'idle';
  for (const j of want) { const sk = D.cjob[j].skill; free.sort((a, b) => effSkill(b, sk) - effSkill(a, sk)); const p = free.find(q => q.cjob === 'idle'); if (p) p.cjob = j; }
  for (const p of free) if (p.cjob === 'idle' && c.buildings.some(b => !b.built)) p.cjob = 'builder';
}
function setColonyJob(pid, job) { const p = P(pid); if (!p || !p.colony || !D.cjob[job]) return 'Not possible.'; p.cjob = job; p.cjobLock = true; return ''; }
function colonySlots(c) { const s = {}; const net = colonyNet(c); for (const b of c.buildings) { const d = D.cbld[b.type]; if (!b.built || b.cond < 30 || !bldLinked(c, b, net)) continue; for (const j in (d.jobs || {})) s[j] = (s[j] || 0) + d.jobs[j]; } return s; }
function colonyStats(c) {
  const net = colonyNet(c), on = c.buildings.filter(b => b.built && b.cond >= 30 && bldLinked(c, b, net)), sum = k => on.reduce((a, b) => a + (D.cbld[b.type][k] || 0), 0);
  const pl = planetById(c.planet), breathe = D.col.rules.breathable.includes(pl.atmosphere);
  const tents = c.tents || 0;
  return { tents, realBeds: sum('beds'), power: sum('power'), beds: sum('beds') + tents, sealedBeds: tents + on.filter(b => D.cbld[b.type].sealed).reduce((a, b) => a + (D.cbld[b.type].beds || 0), 0), storage: sum('storage'), defense: sum('defense'), morale: sum('morale'), water: on.reduce((a, b) => a + (D.cbld[b.type].water || 0) * (D.cbld[b.type].wellWater ? c.siteInfo.water : 1), 0), breathe, people: colonistsOf(c).length };
}
function surplusDay(c) {   // v0.157: once a week a colony set to do so sells what it won't need
  const U = D.cmd && D.cmd.surplus; if (!U || !c.sellSurplus || c.failed || c.indep || !c.res) return 0; const n = Math.max(1, colPop(c)); let got = 0; const sold = [];
  for (const k in U.price) { const keep = U.keepDays[k] != null ? U.keepDays[k] * (U.perPerson[k] || 1) * n : (U.keepFlat[k] || 0), extra = Math.floor(((c.res[k] || 0) - keep) * U.share); if (extra <= 0) continue; c.res[k] -= extra; got += extra * U.price[k]; sold.push(extra + ' ' + k); }
  if (!got) return 0; c.treasury = (c.treasury || 0) + got; c.surplusSold = (c.surplusSold || 0) + got; clog(c, 'Sold our surplus (' + sold.join(', ') + ') for ' + credFmt(got) + '.'); return got; }
function setSurplus(id, on) { const c = (S.colonies || []).find(x => x.id === id); if (!c) return 'No such colony.'; if (c.indep) return 'They decide that themselves now.'; c.sellSurplus = !!on; return ''; }
function colonyDay(c) {
  if (!COL()) return; const R = D.col.rules, ps = colonistsOf(c), pl = planetById(c.planet), st = colonyStats(c), pf = st.power < 0 ? 0.6 : 1, day = Math.floor(S.t / DAY);
  if (day % 7 === 3) try { surplusDay(c); } catch (e) {}
  for (const p of ps) if (p.state === 'colony_reviving' && --p.reviveLeft <= 0) { p.state = 'colony'; p.cjob = p.cjob || 'idle'; clog(c, fullName(p) + ' woke up on the ground.'); if (!p.cjobLock) autoJobs(c); }
  const work = ps.filter(p => p.state === 'colony' && p.health > 35 && !(FM() && ageOf(p) < C3().growth.childWorkAge)), slots = colonySlots(c);
  const eff = j => { const sk = D.cjob[j].skill, ws = work.filter(p => p.cjob === j).map(p => Math.max(0.5, effSkill(p, sk)) * (p.groggyUntil > S.t ? R.groggyMul : 1)).sort((a, b) => b - a); const n = j === 'builder' ? 99 : (slots[j] || 0); return ws.slice(0, n).reduce((a, b) => a + b, 0) * pf * (D.cn ? workMul() : 1); };
  // build
  let bp = eff('builder') * R.buildPerSkill; if (work.some(p => p.cjob === 'builder')) bp = Math.max(bp, R.buildMin);
  for (const b of c.buildings) { if (b.built || bp <= 0) continue; const nd = bldNeed(b), take = Math.min(bp, nd - b.progress); b.progress += take; bp -= take; if (b.progress >= nd) { b.built = true; clog(c, 'Finished the ' + D.cbld[b.type].label.toLowerCase() + '.'); autoJobs(c); } }
  // produce
  const farms = c.buildings.filter(b => b.built && D.cbld[b.type].jobs && D.cbld[b.type].jobs.farmer), fieldShare = farms.length ? farms.filter(b => D.cbld[b.type].field).length / farms.length : 0, fert = fieldShare * c.siteInfo.fertility + (1 - fieldShare) * 1;
  const add = (k, v) => { c.res[k] = Math.max(0, (c.res[k] || 0) + v); };
  add('food', eff('farmer') * D.col.rules.farmRate * fert); add('water', st.water * pf);
  const mine = eff('miner'); if (mine) { const br = D.biome[pl.biome].resources; for (const k in br) add(k, mine * 0.5 * br[k] * c.siteInfo.ore); }
  const mk = Math.min(eff('maker'), (c.res.metals || 0) / 2); if (mk > 0) { add('metals', -mk * 2); add('parts', mk); }
  const med = eff('medic');
  // eat, drink, breathe, rest
  const n = ps.filter(p => p.state === 'colony').length, needF = n * R.foodPerPerson, needW = n * R.waterPerPerson, hungry = (c.res.food || 0) < needF, thirsty = (c.res.water || 0) < needW;
  add('food', -needF); add('water', -needW);
  const cap = st.storage; for (const k in c.res) if (!['food', 'water', 'metals', 'parts', 'medicine'].includes(k) && c.res[k] > cap) c.res[k] = cap;
  if (c.tents && (st.breathe ? st.realBeds : st.sealedBeds - c.tents) >= n) { c.tents = 0; clog(c, 'Everyone has a real bed now. The pressure tents are folded away.'); }
  const inTents = c.tents ? Math.max(0, n - (st.breathe ? st.realBeds : st.sealedBeds - c.tents)) : 0;
  const noAir = !st.breathe && st.sealedBeds < n, crowd = st.beds < n;
  const exp = D.biome[pl.biome].exposure, sheltered = st.breathe ? Math.min(1, st.beds / Math.max(1, n)) : Math.min(1, st.sealedBeds / Math.max(1, n));
  for (const p of ps.filter(q => q.state === 'colony')) {
    let target = 58 + st.morale + (D.col.governance && c.loyalty < D.col.governance.loyalty.lowAt ? D.col.governance.loyalty.lowMorale : 0) + (hungry ? -15 : 0) + (thirsty ? -15 : 0) + (crowd ? -8 : 0) + (p.cjob === 'idle' ? -4 : 0) + (st.power < 0 ? -4 : 0) + (inTents ? R.tentMorale * inTents / Math.max(1, n) : 0) + (D.cn ? cSum('morale') * 0.5 : 0);
    p.morale = clamp(p.morale + (target - p.morale) * 0.15, 0, 100);
    p.health = clamp(p.health + (hungry ? -6 : 0) + (thirsty ? -4 : 0) + (noAir ? -10 : 0) + (p.health < 100 ? 1 + med * 2 : 0), 0, 100);
    if (D.exp && D.exp.type[exp] && R.dose) dose(p, exp, 'all', R.dose * (1 - c.siteInfo.shelter) * (1 - sheltered * (1 - R.shelteredDose)));
    if (p.health <= 0) { kill(p, 'died at ' + c.name); clog(c, fullName(p) + ' died.'); log(fullName(p) + ' died at ' + c.name + ' colony.', 'bad'); }
  }
  if ((hungry || thirsty || noAir) && !c.warned) { c.warned = true; log(c.name + ' colony is in trouble: ' + [hungry && 'out of food', thirsty && 'out of water', noAir && 'not enough sealed beds to breathe'].filter(Boolean).join(', ') + '.', 'bad'); } if (!hungry && !thirsty && !noAir) c.warned = false;
  c.loyalty = clamp(c.loyalty + ((ps.reduce((a, p) => a + p.morale, 0) / Math.max(1, ps.length)) - 55) * 0.02, 0, 100);
  governorDay(c, st, { hungry, thirsty, noAir, n });
  colonyPart3(c, st);
  colonyHerdDay(c, work);
  if ((day - c.founded) % R.reportEvery === 0 && day > c.founded) log('Colony news from ' + c.name + ': ' + n + ' people, food ' + Math.floor(c.res.food || 0) + ', water ' + Math.floor(c.res.water || 0) + ', ' + c.buildings.filter(b => b.built).length + ' of ' + c.buildings.length + ' buildings up, loyalty ' + Math.round(c.loyalty) + '.', 'info');
}
/* ---------- colonies, part 3 (v0.58): growth, a council seat, raids and captives, independence, colony money ---------- */
const C3 = () => D.col && D.col.part3;
function treat(c, kind) { const T = C3() && C3().independence.treat; if (!T || T[kind] == null) return; c.treat = (c.treat || 0) + T[kind]; }
function colAdults(c) { return colonistsOf(c).filter(p => p.state === 'colony' && (!FM() || ageOf(p) >= 18)); }
function colBirthsOk(c) { return !c.laws || c.laws.births !== 'paused'; }
function setColonyLaw(cid, law, val) { const c = colonyById(cid); if (!c) return 'No colony.'; if (c.indep) return 'They govern themselves now.'; if (law !== 'births' || !['allowed', 'paused'].includes(val)) return 'Not a law.'; c.laws = c.laws || {}; c.laws.births = val; clog(c, val === 'paused' ? 'New colony law: no new children for now.' : 'New colony law: families may grow again.'); return ''; }
function colonyPart3(c, st) {
  const X = C3(); if (!X) return; const day = Math.floor(S.t / DAY), pop = colPop(c);
  // growth: colonists fall in love too; the governor pauses births when there's no room and no way to build
  if (FM()) { const singles = colAdults(c).filter(p => !p.partner && !inBrig(p)); if (singles.length >= 2 && rand() < X.growth.romanceDaily * singles.length / 2) { const a = singles[Math.floor(rand() * singles.length)], opts = singles.filter(b => b !== a && canRomance(a, b)); if (opts.length) { const b = opts[Math.floor(rand() * opts.length)]; couple(a, b, 'dating'); clog(c, fullName(a) + ' and ' + fullName(b) + ' are seeing each other.'); } } }
  if (X.growth.governorPauseWhenFull && c.governor && c.mode !== 'build') { c.laws = c.laws || {}; const full = st.beds <= pop, short = !affordC(c, (D.cbld.bunkhouse || {}).cost || {}, GV().reserve);
    if (full && short && c.laws.births !== 'paused') { c.laws.births = 'paused'; c.lawBy = 'governor'; clog(c, 'The governor passed a law: no new children until there are beds.'); log(c.name + '’s governor has paused births: no room and nothing to build with.', 'info'); }
    else if (!full && c.laws.births === 'paused' && c.lawBy === 'governor') { c.laws.births = 'allowed'; clog(c, 'There’s room again: the governor lifted the pause on births.'); } }
  // a seat on the Gale's council once the colony is big enough
  if (CO() && !c.indep) { const K = council(), key = 'col:' + c.id;
    if (pop >= X.seat.at) { const cur = P(K.seats[key]); if (!cur || cur.state !== 'colony' || cur.colony !== c.id) { const pick = c.governor && P(c.governor) && P(c.governor).state === 'colony' ? P(c.governor) : colAdults(c).sort((a, b) => (b.stats.presence || 0) - (a.stats.presence || 0))[0]; if (pick) { const first = !(key in K.seats); K.seats[key] = pick.id; if (first) { log(c.name + ' has grown big enough for a seat on the council. ' + fullName(pick) + ' will speak for them.', 'good'); clog(c, 'We have a seat on the Gale’s council.'); } } } }
    else if (key in K.seats && pop < X.seat.at - 3) { delete K.seats[key]; clog(c, 'We lost our council seat: too few of us now.'); } }
  colonyRaidDay(c, st, day);
  colonyIndepDay(c, day);
  colonyMoneyDay(c, st, day, pop); colBizDay(c, day, pop);
}
function colonyRaidDay(c, st, day) {
  const R = C3().raids, L = R.lines; if (day - c.founded < R.startAfter) return;
  const wealth = ['food', 'metals', 'parts', 'medicine'].reduce((a, k) => a + (c.res[k] || 0), 0), ch = R.daily + wealth * R.wealthPer;
  if (rand() >= ch) return;
  const months = (day - c.founded) / 30, strength = R.strength[0] + rand() * (R.strength[1] - R.strength[0]) + months * R.growthPerMonth;
  const guards = colonistsOf(c).filter(p => p.state === 'colony' && p.cjob === 'guard').reduce((a, p) => a + Math.max(0.5, effSkill(p, 'security')), 0), def = (st.defense || 0) + guards * R.guardPer;
  c.raids = (c.raids || []).concat([{ day, strength: Math.round(strength), def: Math.round(def) }]).slice(-12); c.raidedAt = day;
  if (def >= strength) { clog(c, 'Raiders came. We drove them off.'); log(L.repelled.replace('{col}', c.name), 'good'); treat(c, 'repelled'); c.raids[c.raids.length - 1].won = true; return; }
  const share = R.loot[0] + rand() * (R.loot[1] - R.loot[0]) * Math.min(1, (strength - def) / strength + 0.3), loot = [];
  for (const k of ['food', 'metals', 'parts', 'medicine', 'water']) { const n = Math.floor((c.res[k] || 0) * share); if (n > 0) { c.res[k] -= n; loot.push(n + ' ' + k); } }
  for (const p of colonistsOf(c).filter(q => q.state === 'colony')) if (rand() < 0.3) p.health = Math.max(5, p.health - ri(R.hurt[0], R.hurt[1]));
  log(L.looted.replace('{col}', c.name).replace('{loot}', loot.join(', ') || 'little'), 'bad'); clog(c, 'Raiders broke through and took ' + (loot.join(', ') || 'little') + '.');
  { const goods = {}; for (const x of loot) { const [n, r] = x.split(' '); goods[r] = +n; } raidTrail(c, goods); }
  if (rand() < R.captiveChance) {
    const pool = colAdults(c).filter(p => p.id !== c.governor), n = Math.min(pool.length, ri(R.captives[0], R.captives[1])); if (!n) return;
    const taken = []; for (let i = 0; i < n; i++) { const p = pool.splice(Math.floor(rand() * pool.length), 1)[0]; p.state = 'captive'; p.capturedFrom = c.id; taken.push(p.id); hardship(p, 'colony'); plog(p, 'Taken by raiders from ' + c.name + '.'); }
    const near = S.map.systems.filter(q => q.id !== c.sys).map(q => [q, lyBetween(q, sysOf(c.sys))]).sort((a, b) => a[1] - b[1]).slice(0, 4), camp = near.length ? near[Math.floor(rand() * near.length)][0] : sysOf(c.sys);
    const ransom = Math.round((R.ransom.credits[0] + rand() * (R.ransom.credits[1] - R.ransom.credits[0])) * n / 2 * (S.econ ? S.econ.price : 1));
    S.captives = S.captives || []; S.runId = (S.runId || 0) + 1;
    const g = { id: 'cap' + S.runId, colony: c.id, people: taken, camp: camp.id, since: day, until: day + R.holdDays, ransom };
    S.captives.push(g);
    log(L.captives.replace('{who}', taken.map(id => fullName(P(id))).join(', ')).replace('{ransom}', credFmt(ransom)) + ' Their camp is in ' + camp.name + '.', 'alert');
  }
}
function captiveDay() {
  const day = Math.floor(S.t / DAY), L = C3() && C3().raids.lines; if (!L) return;
  for (const g of (S.captives || []).slice()) {
    g.people = g.people.filter(id => P(id) && P(id).state === 'captive'); if (!g.people.length) { S.captives.splice(S.captives.indexOf(g), 1); continue; }
    if (day >= g.until) { const c = colonyById(g.colony); for (const id of g.people) { const p = P(id); p.state = 'departed'; p.cause = 'sold off by raiders'; plog(p, 'Sold off by raiders.'); }
      log(L.sold.replace('{col}', c ? c.name : 'the colony').replace('{who}', g.people.map(id => fullName(P(id))).join(', ')), 'bad'); if (c) { c.loyalty = clamp(c.loyalty - 10, 0, 100); treat(c, 'sold'); clog(c, 'Our people were sold off. The Gale didn’t come.'); }
      S.captives.splice(S.captives.indexOf(g), 1); }
  }
}
function freeCaptives(g, how) {
  const c = colonyById(g.colony), L = C3().raids.lines;
  for (const id of g.people) { const p = P(id); if (!p) continue; if (c) { p.state = 'colony'; p.colony = c.id; p.cjob = 'idle'; } else { p.state = 'active'; delete p.colony; } delete p.capturedFrom; moodlet(p, 'Rescued', 10, 5); plog(p, how === 'ransom' ? 'Ransomed and sent home.' : 'Rescued from the raiders.'); }
  log(L.freed.replace('{who}', g.people.map(id => fullName(P(id))).join(', ')).replace('{col}', c ? c.name : 'the Gale'), 'good');
  if (c) { c.loyalty = clamp(c.loyalty + (how === 'ransom' ? 6 : 12), 0, 100); treat(c, how === 'ransom' ? 'ransom' : 'rescued'); autoJobs(c); }
  S.captives.splice(S.captives.indexOf(g), 1);
}
function payRansom(gid) {
  const g = (S.captives || []).find(x => x.id === gid); if (!g) return 'No such captives.'; const G = econ();
  if (G.treasury < g.ransom) return 'The treasury has ' + credFmt(G.treasury) + '; they want ' + credFmt(g.ransom) + '.';
  G.treasury -= g.ransom; freeCaptives(g, 'ransom'); return '';
}
function rescueOdds(g, craftId, crew) {
  const X = C3().rescue, c = craftId ? S.fleet.find(q => q.id === craftId) : null, sec = (crew || []).reduce((a, id) => a + effSkill(P(id), 'security'), 0), gale = !craftId && S.map.here === g.camp && !S.map.trip;
  const def = c ? craftStats(c).defense + craftStats(c).armor : shipStats().val.defense || 0;
  return Math.max(0.05, Math.min(0.95, X.base + sec * X.perSecurity + def * X.perDefense + (gale ? X.galeBonus : 0)));
}
function canRescue(gid, crew) {
  const g = (S.captives || []).find(x => x.id === gid); if (!g) return 'No such captives.'; if (S.map.here !== g.camp || S.map.trip) return 'The Gale has to be in ' + sysOf(g.camp).name + ', where the camp is.';
  if (!crew || !crew.length) return 'Pick a rescue team.'; if (crew.some(id => !P(id) || P(id).state !== 'active' || P(id).isCaptain)) return 'The team must be awake crew (not the captain).'; return '';
}
function rescue(gid, crew) {   // the Gale is in the camp's system: storm it
  const why = canRescue(gid, crew); if (why) return why; const g = S.captives.find(x => x.id === gid), X = C3().rescue, odds = rescueOdds(g, null, crew);
  for (const id of crew) { const p = P(id); if (rand() < 0.4) p.health = Math.max(5, p.health - ri(X.hurt[0], X.hurt[1])); gainXp(p, 'security', 4); }
  if (rand() < odds) { freeCaptives(g, 'rescue'); return ''; }
  log(C3().raids.lines.failed, 'bad'); g.until = Math.max(Math.floor(S.t / DAY) + 3, g.until - 5); return 'failed';
}
/* independence */
function colonyIndepDay(c, day) {
  const I = C3().independence, L = I.lines;
  if (!c.indep) {
    c.lowDays = c.loyalty < I.lowAt ? (c.lowDays || 0) + 1 : 0;
    if (c.lowDays >= I.days) declareIndep(c, (c.treat || 0) >= 0 ? 'friendly' : 'hostile');
    return;
  }
  const X = c.indep; X.regard = clamp((X.regard == null ? 40 : X.regard) + (X.stance === 'friendly' ? 0.1 : -0.05), 0, 100);
  if (X.stance === 'hostile' && X.regard >= 50) { X.stance = 'friendly'; log(c.name + ' has warmed to us. They’ll trade again.', 'good'); }
  if (X.stance === 'friendly' && X.regard >= I.rejoinRegard && !X.asked && c.loyalty >= 60) { X.asked = true; log(L.rejoin.replace('{col}', c.name), 'good'); }
  if (X.stance === 'hostile' && S.map.here === c.sys && !S.map.trip) for (const p of working().filter(q => q.state === 'active' && !q.isCaptain && q.morale < I.desertMorale)) if (rand() < I.desertDaily) { p.state = 'colony'; p.colony = c.id; p.duty = null; p.cjob = 'idle'; p.deserted = true; hardship(p, 'colony'); log(L.desert.replace('{name}', fullName(p)).replace('{col}', c.name), 'bad'); clog(c, fullName(p) + ' deserted the Gale to join us.'); }
}
function declareIndep(c, stance, granted) {
  const I = C3().independence; if (!c.governor || !P(c.governor) || P(c.governor).state !== 'colony') { const g = colAdults(c).sort((a, b) => effSkill(b, 'leadership') - effSkill(a, 'leadership'))[0]; if (g) c.governor = g.id; }
  c.indep = { since: Math.floor(S.t / DAY), stance, regard: stance === 'friendly' ? 60 : 15, granted: !!granted }; c.mode = 'self'; c.request = null; c.proposal = null;
  if (CO()) { const K = council(), key = 'col:' + c.id; if (stance === 'hostile') delete K.seats[key]; }
  for (const rt of S.routes || []) if (rt.colony === c.id && stance === 'hostile') rt.dead = 1;
  log((granted ? I.lines.granted : I.lines[stance]).replace('{col}', c.name), stance === 'friendly' ? 'info' : 'bad'); clog(c, granted ? 'The captain granted us independence.' : 'We declared independence from the Gale.');
}
function grantIndependence(cid) { const c = colonyById(cid); if (!c) return 'No colony.'; if (c.indep) return 'Already independent.'; treat(c, 'granted_indep'); c.loyalty = clamp(c.loyalty + 10, 0, 100); declareIndep(c, 'friendly', true); return ''; }
function negotiate(cid) { const c = colonyById(cid), N = C3().independence.negotiate; if (!c || !c.indep) return 'Not independent.'; const cost = Math.round(N.credits * econ().price); if (econ().treasury < cost) return 'Talks cost ' + credFmt(cost) + ' in gifts and aid; the treasury has ' + credFmt(econ().treasury) + '.'; econ().treasury -= cost; c.indep.regard = clamp(c.indep.regard + N.regard, 0, 100); c.loyalty = clamp(c.loyalty + 5, 0, 100); clog(c, 'Envoys from the Gale came with gifts.'); return ''; }
function rejoin(cid) { const c = colonyById(cid); if (!c || !c.indep) return 'Not independent.'; if (c.indep.regard < C3().independence.rejoinRegard || c.loyalty < 60) return 'They aren’t ready to rejoin. Keep sending aid and talking.'; delete c.indep; c.lowDays = 0; c.mode = c.governor ? 'advise' : 'build'; log(c.name + ' has rejoined the Gale’s colonies.', 'good'); clog(c, 'We rejoined the Gale.'); return ''; }
function canRetake(cid, crew) { const c = colonyById(cid); if (!c || !c.indep) return 'Not independent.'; if (S.map.here !== c.sys || S.map.trip) return 'The Gale has to be in that system.'; if (!crew || !crew.length) return 'Pick a security team.'; if (crew.some(id => !P(id) || P(id).state !== 'active' || P(id).isCaptain)) return 'The team must be awake crew.'; return ''; }
function retake(cid, crew) {
  const why = canRetake(cid, crew); if (why) return why; const c = colonyById(cid), R = C3().independence.retake, L = C3().independence.lines;
  const odds = Math.min(0.9, R.base + crew.reduce((a, id) => a + effSkill(P(id), 'security'), 0) * R.perSecurity - (colonyStats(c).defense || 0) * 0.02);
  S.trust = clamp(S.trust + R.trust, 0, 100); const dead = ri(R.deaths[0], R.deaths[1]), pool = colonistsOf(c).filter(p => p.state === 'colony');
  for (let i = 0; i < dead && pool.length; i++) { const p = pool.splice(Math.floor(rand() * pool.length), 1)[0]; kill(p, 'killed when the Gale retook ' + c.name); }
  for (const id of crew) if (rand() < 0.35) P(id).health = Math.max(5, P(id).health - ri(15, 45));
  if (rand() < odds) { delete c.indep; c.loyalty = 10; c.lowDays = 0; c.mode = 'build'; treat(c, 'retaken'); log(L.retaken.replace('{col}', c.name), 'alert'); clog(c, 'The Gale took us back by force.'); return ''; }
  log(L.retakeFail.replace('{col}', c.name), 'bad'); if (c.indep) c.indep.regard = clamp(c.indep.regard - 20, 0, 100); return 'failed';
}
/* v0.92: colony businesses. Colonists run shops in a colony with a market; sales are taxed into the colony's treasury at a rate
   we set until independence; each week a share of that treasury comes back to the Gale. Backed shops pay their backer a share. */
const CBZ = () => ECO() && ECO().business.colony;
function colTax(c) { const B = CBZ(); return c.tax != null ? c.tax : B ? B.taxDefault : 0.1; }
function colRemit(c) { const B = CBZ(); return c.indep ? 0 : c.remit != null ? c.remit : B ? B.remitDefault : 0.25; }
function setColonyTax(colId, tax, remit) { const c = colonyById(colId), B = CBZ(); if (!c || !B) return 'No colony.'; if (c.indep) return c.name + ' is independent: it sets its own taxes now.';
  if (tax != null) c.tax = Math.max(0, Math.min(B.taxMax, Math.round(+tax * 100) / 100)); if (remit != null) c.remit = Math.max(0, Math.min(B.remitMax, Math.round(+remit * 100) / 100));
  clog(c, 'Business tax set to ' + Math.round(colTax(c) * 100) + '%; ' + Math.round(colRemit(c) * 100) + '% of the colony treasury goes to the Gale each week.'); return ''; }
function canColBiz(colId, pid, kindId, deal) {
  const B = CBZ(), E = ECO(), c = colonyById(colId), k = bizKind(kindId); deal = deal || {}; if (!B || !E) return 'The economy is switched off.'; if (!c) return 'No colony.';
  if (!c.buildings.some(b => b.built && b.type === B.needs)) return c.name + ' needs a market first.'; if (!k) return 'Pick a kind of business.';
  c.biz = c.biz || []; if (c.biz.filter(b => b.open).length >= B.maxPerColony) return 'The market is full (' + B.maxPerColony + ' businesses).';
  const cost = Math.round(B.startCost * econ().price);
  if (pid === 'ship') { if (c.indep) return c.name + ' is independent.'; return econ().treasury < cost ? 'The treasury needs ' + credFmt(cost) + '.' : ''; }
  const p = P(pid); if (!p || p.colony !== c.id || p.state !== 'colony') return 'Pick someone who lives there.'; if (FM() && ageOf(p) < 18) return 'Only adults run businesses.';
  if (c.biz.some(b => b.open && b.owner === pid)) return 'They already run a business.';
  if (!deal.by || deal.by === 'self') return wallet(p) < cost ? 'They need ' + credFmt(cost) + ' to start (they have ' + credFmt(wallet(p)) + ').' : '';
  const py = dealPayer(deal.by); if (!py) return 'Nobody to pay for it.'; if (py.have < cost) return 'It costs ' + credFmt(cost) + '; ' + py.label + ' has ' + credFmt(py.have) + '.';
  const f = bizFair(pid, deal.share); return f.verdict === 'no' ? f.text : '';
}
function openColBiz(colId, pid, kindId, deal) {
  const why = canColBiz(colId, pid, kindId, deal); if (why) return why; deal = deal || {}; const B = CBZ(), c = colonyById(colId), k = bizKind(kindId), cost = Math.round(B.startCost * econ().price);
  c.bizN = (c.bizN || 0) + 1; const b = { id: c.id + 'b' + c.bizN, kind: k.id, owner: pid, open: true, since: Math.floor(S.t / DAY), luck: 0.85 + rand() * 0.3, today: 0, life: 0, days: 0, hist: [] };
  if (pid === 'ship') { econ().treasury -= cost; b.company = true; b.name = k.names[hstr(c.id + k.id) % k.names.length].replace('{last}', c.name.split(' ')[0]).replace('{first}', c.name.split(' ')[0]); }
  else { const p = P(pid); b.name = bizName(k, p); if (!deal.by || deal.by === 'self') p.cr -= cost; else { dealPayer(deal.by).pay(cost); const share = Math.max(0, Math.min(0.95, +deal.share || 0)); if (share > 0) { b.backer = deal.by; b.share = share; const f = bizFair(pid, share), K = BK(); if (f.verdict === 'grudging') moodlet(p, 'An unfair business deal', K.unfairMood, K.unfairDays); else moodlet(p, 'Backed by ' + (deal.by === 'ship' ? 'the ship' : 'the captain'), K.happyMood, 5); } } moodlet(p, 'Opened a business', 8, 3); }
  c.biz.push(b); clog(c, b.name + ' opened at the market' + (b.company ? ', run for the Gale.' : '.')); log(b.name + ' opened at ' + c.name + '’s market.', 'good'); return '';
}
function closeColBiz(colId, bizId) { const c = colonyById(colId), b = c && (c.biz || []).find(x => x.id === bizId && x.open); if (!b) return 'Not open.'; b.open = false; b.closed = Math.floor(S.t / DAY); const p = P(b.owner); if (p) moodlet(p, 'My business was shut', -8, 7); clog(c, b.name + ' closed.'); return ''; }
function colBizDay(c, day, pop) {
  const B = CBZ(); if (!B || !(c.biz || []).length) return; const G = econ(), open = c.biz.filter(b => b.open); c.treasury = c.treasury || 0; let taxed = 0;
  for (const b of open) { const k = bizKind(b.kind), p = P(b.owner); if (!b.company && (!p || p.state !== 'colony' || p.colony !== c.id)) { b.open = false; b.closed = day; clog(c, b.name + ' closed: its owner has gone.'); continue; }
    const same = open.filter(x => bizKind(x.kind).cat === k.cat).length, rev = Math.round(pop * B.spendPerHead * G.price * (0.5 + (p ? bizSkill(p, k) : 40) / 100) * b.luck / same * (0.8 + rand() * 0.4));
    const food = Math.min(c.res.food || 0, rev * B.supplyFood * ((k.supplies || {}).food ? 1 : 0)); c.res.food = (c.res.food || 0) - food;
    const tax = Math.round(rev * colTax(c)), net = rev - tax; c.treasury += tax; taxed += tax; b.today = rev; b.life += rev; b.days++; b.hist = (b.hist || []).concat([rev]).slice(-30);
    if (b.company) G.treasury += net; else { p.cr = wallet(p) + backerCut(b, net); } }
  c.taxed = taxed; if (c.indep) return;
  const L = (colTax(c) - B.taxDefault) * B.taxLoyalty + (colRemit(c) - B.remitDefault) * B.remitLoyalty; if (L > 0) c.loyalty = clamp(c.loyalty - L, 0, 100);
  if (day % 7 === 0 && c.treasury > 0) { const n = Math.floor(c.treasury * colRemit(c)); if (n > 0) { c.treasury -= n; G.treasury += n; c.remitted = (c.remitted || 0) + n; clog(c, credFmt(n) + ' from the colony treasury went to the Gale.'); } }
}
/* colony money: settled colonies with a market start minting their own; until then Gale credits and barter */
function colonyMoneyDay(c, st, day, pop) {
  const M = C3().money; if (!ECO()) return; const G = econ(); G.fx = G.fx || {};
  if (!c.cur) { if (pop >= M.pop && day - c.founded >= M.days && c.buildings.some(b => b.built && b.type === 'market')) { const nm = c.name.split(' ')[0] + ' ' + M.names[hstr(c.id) % M.names.length]; c.cur = { code: c.id, name: nm, rate: M.rateBase, since: day, hist: [] }; log(c.name + ' has started minting its own money: ' + nm + '.', 'info'); clog(c, 'We minted our own money: ' + nm + '.'); } return; }
  const fd = (c.res.food || 0) / Math.max(1, pop * D.col.rules.foodPerPerson), target = M.rateBase * (0.6 + c.loyalty / 200 + Math.min(0.4, fd / 100) + Math.min(0.3, pop / 150)) * (c.indep && c.indep.stance === 'hostile' ? 0.7 : 1);
  c.cur.rate = Math.round((c.cur.rate + (target - c.cur.rate) * M.rateDrift + (rand() - 0.5) * 0.01) * 1000) / 1000; c.cur.hist = (c.cur.hist || []).concat([c.cur.rate]).slice(-30);
}
function currencies() { const out = [{ code: 'gale', name: ECO() ? ECO().currency.plural : 'Gale credits', rate: 1, held: null }]; for (const c of S.colonies || []) if (c.cur) out.push({ code: c.cur.code, name: c.cur.name, rate: c.cur.rate, held: (econ().fx || {})[c.cur.code] || 0, colony: c.id, hist: c.cur.hist }); return out; }
function exchange(code, amount) {   // amount > 0 buys that currency with treasury credits; < 0 sells it back
  const c = (S.colonies || []).find(q => q.cur && q.cur.code === code); if (!c) return 'No such money.'; const G = econ(); G.fx = G.fx || {}; amount = Math.round(amount); if (!amount) return 'How much?';
  if (amount > 0) { const cost = Math.ceil(amount * c.cur.rate); if (G.treasury < cost) return 'The treasury has ' + credFmt(G.treasury) + '.'; G.treasury -= cost; G.fx[code] = (G.fx[code] || 0) + amount; }
  else { const n = -amount; if ((G.fx[code] || 0) < n) return 'You hold only ' + Math.floor(G.fx[code] || 0) + ' ' + c.cur.name + '.'; G.fx[code] -= n; G.treasury += Math.floor(n * c.cur.rate); }
  return '';
}
/* ---------- animals at colonies (v0.59): herds go down from the Gale or by supply run; ranchers feed, breed and tame them,
   and catch local animals. Same animals, same rules as the Gale's pens. ---------- */
const CA = () => D.col && D.col.part3 && D.col.part3.animals;
function colPens(c) { const net = colonyNet(c); return c.buildings.filter(b => b.built && b.cond >= 30 && bldLinked(c, b, net)).reduce((a, b) => a + (D.cbld[b.type].pens || 0), 0); }
function colPenUsed(c) { return (c.herds || []).reduce((a, h) => a + h.count * herdDef(h).size, 0); }
function herdKey(h) { return h.src + '|' + h.sp + (h.hybrid ? '|' + (h.hybrid.family || '') : ''); }
function intoHerds(list, from, n) {   // add n animals like `from` to a herd list, merging with the same kind
  let h = list.find(q => herdKey(q) === herdKey(from));
  if (!h) { h = JSON.parse(JSON.stringify(Object.assign({}, from, { count: 0 }))); h.id = S.uid++; delete h.cap; delete h.extra; list.push(h); }
  else { h.tame = Math.max(h.tame, from.tame); h.health = Math.round((h.health * h.count + from.health * n) / Math.max(1, h.count + n)); }
  h.count += n; return h;
}
function canHerdDown(herdId, cid, n) {
  const c = colonyById(cid), h = (S.herds || []).find(q => q.id === herdId); n = Math.floor(n);
  if (!c) return 'No colony.'; if (!colonyHere(c)) return 'The Gale has to be in that system (or send them by supply run).'; if (c.indep) return 'They govern themselves now.';
  if (!h || !(n > 0) || h.count < n) return 'Not that many.'; if (colPens(c) - colPenUsed(c) < n * herdDef(h).size) return 'Not enough room in the colony’s pens: build a ranch.';
  return '';
}
function herdDown(herdId, cid, n) { const why = canHerdDown(herdId, cid, n); if (why) return why; bump('shippedDown'); const c = colonyById(cid), h = S.herds.find(q => q.id === herdId); n = Math.floor(n);
  c.herds = c.herds || []; h.count -= n; intoHerds(c.herds, h, n); clog(c, n + ' ' + herdDef(h).label.toLowerCase() + ' came down from the Gale.'); log(n + ' ' + herdDef(h).label.toLowerCase() + ' went down to ' + c.name + '.', 'info'); return ''; }
function herdUp(cid, herdId, n) { const c = colonyById(cid), h = c && (c.herds || []).find(q => q.id === herdId); n = Math.floor(n);
  if (!c || !colonyHere(c)) return 'The Gale has to be in that system.'; if (!h || !(n > 0) || h.count < n) return 'Not that many.'; if (penSpace() - penUsed() < n * herdDef(h).size) return 'No room in the Gale’s pens.';
  h.count -= n; intoHerds(S.herds, h, n); c.herds = c.herds.filter(q => q.count > 0); clog(c, n + ' ' + herdDef(h).label.toLowerCase() + ' went up to the Gale.'); return ''; }
function colonyHerdDay(c, work) {
  const A = CA(); if (!A || !D.hb) return; c.herds = (c.herds || []).filter(h => h.count > 0); const H = D.hb.herds, pl = planetById(c.planet);
  const ranchers = work.filter(p => p.cjob === 'rancher'), care = ranchers.reduce((a, p) => a + Math.max(0.5, effSkill(p, 'animal_care')), 0), pens = colPens(c);
  // colonists' pets eat from the colony's stores
  const pets = colonistsOf(c).filter(p => p.pet).length; if (pets) c.res.food = Math.max(0, (c.res.food || 0) - pets * A.petFood);
  // catching local animals
  if (ranchers.length && pens && rand() < A.catchDaily * ranchers.length) { const fa = faunaOf(pl).filter(sp => !(sp.earth)); if (fa.length) { const sp = fa[Math.floor(rand() * fa.length)], n = 1 + Math.floor(rand() * A.catchMax);
    if (colPenUsed(c) + n * sp.size <= pens) { intoHerds(c.herds, { src: 'wild', sp: sp.id, count: 0, tame: 0, health: 70 }, n); sp.known = Math.max(sp.known || 0, 1); clog(c, 'Our ranchers caught ' + n + ' ' + sp.name + (n > 1 ? 's' : '') + '.'); } } }
  if (!c.herds.length) return;
  const animals = c.herds.reduce((a, h) => a + h.count, 0), wild = c.herds.filter(h => h.tame < H.domesticAt); let eat = 0;
  const fed = (c.res.food || 0) > 0;
  for (const h of c.herds) {
    const d = herdDef(h); eat += h.count * d.size * H.feedPerSize;
    h.health = clamp(h.health + (!fed ? -8 : care * A.careNeedPer >= animals ? 2 : -2), 10, 100);
    if (h.tame >= H.domesticAt) for (const u of d.uses) { const v = h.count * d.size * (H.produce[u] || 0) * (h.health / 100) * (d.yieldMul || 1); if (u === 'food') c.res.food = (c.res.food || 0) + v; if (u === 'fiber') c.res.organics = (c.res.organics || 0) + v; }
    if (h.count >= 2 && h.health > 50 && d.fertile !== false && colPenUsed(c) + d.size <= pens) { const b = h.count * H.birthRate * d.fertility * (1 + ranchers.filter(p => effSkill(p, 'breeding') > 1).length * 0.3); const nb = Math.floor(b) + (rand() < b % 1 ? 1 : 0); if (nb) h.count += nb; }
    if (h.health <= 15 && rand() < 0.2) { h.count--; clog(c, 'One of our ' + d.label.toLowerCase() + ' died. The herds need ranchers and food.'); }
    if (wild.includes(h)) { h.tame = Math.min(1, h.tame + care * H.tamePerOutput * 0.5 * d.tame / (1 + d.temper * 0.3) / wild.length); if (h.tame >= H.domesticAt) clog(c, 'The ' + d.label + ' herd is domesticated.'); }
  }
  c.res.food = Math.max(0, (c.res.food || 0) - eat);
  if (colPenUsed(c) > pens) { const h = c.herds.slice().sort((a, b) => b.count - a.count)[0]; if (h && h.count > 0) { h.count--; if (herdDef(h).uses.includes('food')) c.res.food += herdDef(h).size * H.slaughterFood; } }   // no room: the herd is thinned for meat
}
function colonyHere(c) { return !!(S.map && !S.map.trip && S.map.here === c.sys); }
function shipToColony(cid, k, n) { const c = colonyById(cid); if (!c || !colonyHere(c)) return 'The Gale has to be in that system.'; n = Math.floor(n); if (!(n > 0) || (S.res[k] || 0) < n) return 'The Gale doesn’t have that much.'; S.res[k] -= n; c.res[k] = (c.res[k] || 0) + n; return ''; }
function colonyToShip(cid, k, n) { const c = colonyById(cid); if (!c || !colonyHere(c)) return 'The Gale has to be in that system.'; n = Math.floor(n); if (!(n > 0) || (c.res[k] || 0) < n) return 'The colony doesn’t have that much.'; c.res[k] -= n; S.res[k] = (S.res[k] || 0) + n; return ''; }
function moveToColony(pid, cid) { const c = colonyById(cid), p = P(pid); if (!c || !colonyHere(c)) return 'The Gale has to be in that system.'; if (!p || p.state !== 'active' || p.isCaptain) return 'Only awake crew (not the captain).'; hardship(p, 'colony'); p.state = 'colony'; p.colony = c.id; p.duty = null; p.cjob = 'idle'; autoJobs(c); clog(c, fullName(p) + ' came down from the Gale.'); return ''; }
function moveToShip(pid) { const p = P(pid), c = p && colonyById(p.colony); if (!c || !colonyHere(c)) return 'The Gale has to be in that system.'; if (p.state !== 'colony') return 'Not yet.'; if (awake().length >= beds()) return 'No free bunks on the Gale.'; p.state = 'active'; delete p.colony; p.cjob = null; p.cjobLock = false; if (LIFEON()) lifeInit(p); clog(c, fullName(p) + ' went back up to the Gale.'); return ''; }
function renameColony(cid, name) { const c = colonyById(cid); name = String(name || '').trim().slice(0, 40); if (!c || !name) return 'Give it a name.'; c.name = name; return ''; }
/* ---------- colonies, part 2 (v0.43): a governor, three levels of control, directives, requests, loyalty ---------- */
const GV = () => D.col && D.col.governance;
function setGovernor(cid, pid) { const c = colonyById(cid), p = pid && P(pid); if (!c) return 'No colony.'; if (pid && (!p || p.colony !== c.id || p.state !== 'colony')) return 'Only someone living there.';
  c.governor = pid || null; if (!pid) c.mode = 'build'; else if (c.mode === 'build' && !c.modeSet) c.mode = 'advise';
  clog(c, pid ? fullName(p) + ' is now governor.' : 'No governor.'); log(pid ? fullName(p) + ' is governor of ' + c.name + '.' : c.name + ' has no governor.', 'info'); return ''; }
function setColonyMode(cid, mode) { const c = colonyById(cid); if (!c || !GV().modes.some(m => m.id === mode)) return 'Not an option.'; if (mode !== 'build' && !c.governor) return 'Appoint a governor first.'; c.mode = mode; c.modeSet = true; if (mode === 'build') c.proposal = null; return ''; }
function setDirectives(cid, list) { const c = colonyById(cid), G = GV(); if (!c) return 'No colony.'; list = (list || []).filter(d => G.directives.some(x => x.id === d)); if (list.length > G.maxDirectives) return 'At most ' + G.maxDirectives + ' directives.'; c.directives = list; return ''; }
function affordC(c, cost, reserve) { for (const k in cost) if ((c.res[k] || 0) < cost[k] + ((reserve || {})[k] || 0)) return false; return true; }
function colonyNeed(c, st, f) {   // what the colony most needs next, as a list of building types to try, and why
  const G = GV(), ps = colonistsOf(c), n = ps.length, R = D.col.rules, pl = planetById(c.planet), unbuilt = c.buildings.filter(b => !b.built).length, has = t => c.buildings.some(b => b.type === t);
  const sick = ps.some(p => p.health < 50), waterIn = st.water, waterNeed = n * R.waterPerPerson, farms = c.buildings.filter(b => D.cbld[b.type].jobs && D.cbld[b.type].jobs.farmer).length;
  const fieldOk = D.col.rules.fieldAir.includes(pl.atmosphere), out = [];
  if (waterIn < waterNeed || f.thirsty) out.push([G.needs.water.filter(t => t !== 'well' || c.siteInfo.water >= 0.6), 'we need more water']);
  if (f.hungry || farms * 2 < Math.ceil(n / 3)) out.push([G.needs.food.filter(t => t !== 'farm_field' || (fieldOk && c.siteInfo.fertility >= 0.5)), 'we need more food']);
  if (st.power < 0) out.push([G.needs.power, 'we are short of power']);
  if ((st.breathe ? st.beds : st.sealedBeds) < n + 2) out.push([st.breathe ? G.needs.beds : ['dome', 'bunkhouse'], 'we are running out of beds']);
  if (sick && !has('clinic')) out.push([G.needs.sick, 'people are sick and we have no clinic']);
  if (unbuilt >= 2) return [];   // finish what's started first
  for (const d of (c.directives || [])) out.push([G.wants[d].filter(t => t !== 'farm_field' || fieldOk), 'the ' + G.directives.find(x => x.id === d).label.toLowerCase() + ' directive']);
  return out.filter(o => o[0].length);
}
function governorDay(c, st, f) {
  const G = GV(); if (!G || !c.governor) return; const gov = P(c.governor), day = Math.floor(S.t / DAY);
  if (!gov || gov.state !== 'colony') { c.governor = null; c.mode = 'build'; clog(c, 'The colony lost its governor.'); log(c.name + ' has lost its governor. Appoint another.', 'bad'); return; }
  // requests and proposals time out
  if (c.request && c.request.coming && day >= c.request.until) { if (!c.request.toldLate) { c.request.toldLate = 1; clog(c, 'The deadline passed, but the Gale’s supply run is on its way.'); } }
  else if (c.request && day >= c.request.until) { const met = c.request.res && (c.res[c.request.res] || 0) >= c.request.have + c.request.n * 0.8; c.loyalty = clamp(c.loyalty + (met ? G.loyalty.granted : G.loyalty.ignored), 0, 100); clog(c, met ? 'Our request was met. Thank you.' : 'Our request went unanswered.'); treat(c, met ? 'granted' : 'ignored'); if (!met) log(c.name + '’s request went unanswered. Loyalty fell.', 'bad'); c.request = null; }
  if (c.request && c.request.res && (c.res[c.request.res] || 0) >= c.request.have + c.request.n) { c.loyalty = clamp(c.loyalty + G.loyalty.granted, 0, 100); clog(c, 'The Gale sent what we asked for.'); log(c.name + ' got the ' + c.request.res + ' it asked for. Loyalty rose.', 'good'); c.request = null; }
  if (c.proposal && day >= c.proposal.until) { clog(c, 'The governor’s plan for a ' + D.cbld[c.proposal.type].label.toLowerCase() + ' lapsed.'); c.proposal = null; }
  const every = Math.max(1, G.thinkEvery - Math.floor(effSkill(gov, 'leadership') / 2)); if ((day - c.founded) % every) return;
  autoJobs(c);
  if (c.mode === 'build' || c.proposal) return;
  for (const [types, why] of colonyNeed(c, st, f)) {
    for (const t of types) { const d = D.cbld[t]; if (!d) continue;
      if (!affordC(c, d.cost, G.reserve)) { if (!c.request && !c.indep) { const k = Object.keys(d.cost).find(k => (c.res[k] || 0) < d.cost[k] + (G.reserve[k] || 0)); const nn = Math.ceil((d.cost[k] + (G.reserve[k] || 0) - (c.res[k] || 0)) * 1.5 + 10);
          c.request = { res: k, n: nn, have: Math.floor(c.res[k] || 0), why: 'for a ' + d.label.toLowerCase() + ' (' + why + ')', until: day + G.requestDays }; clog(c, 'Asked the Gale for ' + nn + ' ' + k + ' ' + c.request.why + '.'); log(c.name + ' asks for ' + nn + ' ' + k + ' ' + c.request.why + '. (Space → Colonies)', 'alert'); }
        continue; }
      let sp = autoSpot(c, t); if (!sp && c.mode === 'self') { if (!growClaim(c.id)) { clog(c, 'Grew the claim to make room.'); sp = autoSpot(c, t); } }
      if (!sp) continue;
      if (c.mode === 'self') { placeColony(c.id, t, sp.x, sp.y); clog(c, gov.name.first + ' started a ' + d.label.toLowerCase() + ': ' + why + '.'); autoJobs(c); }
      else { c.proposal = { type: t, why, until: day + G.proposalDays }; clog(c, gov.name.first + ' proposes a ' + d.label.toLowerCase() + ': ' + why + '.'); log(fullName(gov) + ', governor of ' + c.name + ', proposes a ' + d.label.toLowerCase() + ': ' + why + '. (Space → Colonies)', 'alert'); }
      return; }
  }
}
function answerColonyProposal(cid, yes) { const c = colonyById(cid), G = GV(); if (!c || !c.proposal) return 'Nothing proposed.'; const t = c.proposal.type; c.proposal = null;
  if (!yes) { c.loyalty = clamp(c.loyalty + G.loyalty.vetoed, 0, 100); clog(c, 'The captain said no to the ' + D.cbld[t].label.toLowerCase() + '.'); return ''; }
  const e = placeColony(c.id, t); if (e) return e; c.loyalty = clamp(c.loyalty + G.loyalty.approved, 0, 100); clog(c, 'The captain approved the ' + D.cbld[t].label.toLowerCase() + '.'); autoJobs(c); return ''; }
function answerColonyRequest(cid, yes) { const c = colonyById(cid), G = GV(); if (!c || !c.request) return 'No request.'; const R0 = c.request;
  if (!yes) { c.request = null; treat(c, 'declined'); c.loyalty = clamp(c.loyalty + G.loyalty.declined, 0, 100); clog(c, 'The captain turned down our request.'); return ''; }
  const e = shipToColony(c.id, R0.res, R0.n); if (e) return e; c.request = null; treat(c, 'granted'); c.loyalty = clamp(c.loyalty + G.loyalty.granted, 0, 100); clog(c, 'The Gale sent the ' + R0.n + ' ' + R0.res + ' we asked for.'); log('We sent ' + c.name + ' the ' + R0.n + ' ' + R0.res + ' it asked for.', 'good'); return ''; }
function loyaltyWord(v) { return v >= 75 ? 'devoted' : v >= 55 ? 'loyal' : v >= 30 ? 'uneasy' : 'resentful'; }
/* ---------- the people close to you (v0.48): partners, family and close friends feel what happens to someone;
   brig visits and fights; letting a grudge go; payback; weddings as events; birthdays and ship holidays ---------- */
const CL = () => D.life && D.life.close;
function closeOnes(p) {
  const C = CL(); if (!C) return []; const out = [];
  for (const q of S.order.map(P)) { if (!q || q === p || !['active', 'reviving', 'mission', 'colony'].includes(q.state)) continue; const r = q.rel && q.rel[p.id]; if (!r) continue;
    const kind = q.partner === p.id || r.st === 'spouse' || r.st === 'dating' ? 'partner' : r.st === 'family' || (q.family || []).some(f => f.id === p.id) ? 'family' : r.a >= C.threshold ? 'friend' : null;
    if (kind) out.push({ q, kind }); }
  return out;
}
function hardship(p, kind, byCaptain) {
  const C = CL(); if (!C || !LIFEON()) return; const H = C.hardship[kind]; if (!H) return; const cap = S.captain && P(S.captain), text = H.text.replace('{name}', p.name.first);
  for (const { q, kind: k } of closeOnes(p)) {
    if (q.isCaptain && byCaptain && k === 'partner') { const CP = C.captainPartner; moodlet(q, 'Had to sentence ' + p.name.first, CP.captainMood, H.days, p.id); const r = relOf(p, q); r.a -= CP.strain;
      plog(q, 'Sentenced their own partner, ' + fullName(p) + '.'); if (r.a < 20 || rand() < CP.breakupOdds * tr(p, 'impulse') / 60) breakup(p, q, 'after the captain sentenced them'); continue; }
    moodlet(q, text, H[k], H.days, p.id); plog(q, text.replace(/^Misses /, 'Misses ') + '.');
    if (byCaptain && cap && !q.isCaptain && cap.id !== p.id) { const v = C.blameCaptain[k] * (1 - tr(q, 'kindness') / 200); relOf(q, cap).a -= v; if (k !== 'friend') moodlet(q, 'Blames the captain for ' + p.name.first, -3, H.days, cap.id); }
  }
}
function kinFeud(victim, attacker) { const C = CL(); if (!C) return; for (const { q } of closeOnes(victim)) if (q !== attacker) relOf(q, attacker).a += C.feud; }
function closeDay() {
  const C = CL(); if (!C || !LIFEON()) return; const inmates = S.order.map(P).filter(q => q && inBrig(q));
  for (const p of inmates) for (const { q, kind } of closeOnes(p)) {
    if (q.state !== 'active' || inBrig(q) || rand() > C.visits.chance * (kind === 'partner' ? 1 : kind === 'family' ? 0.7 : 0.3)) continue;
    moodlet(p, 'Visited by ' + q.name.first, C.visits.inmate, 1, q.id); moodlet(q, 'Saw ' + p.name.first + ' in the brig', C.visits.visitor, 1, p.id); relOf(p, q).a += 2; plog(q, 'Visited ' + fullName(p) + ' in the brig.'); plog(p, fullName(q) + ' came to visit.');
  }
  if (inmates.length >= 2) for (let i = 0; i < inmates.length; i++) for (let j = i + 1; j < inmates.length; j++) { const a = inmates[i], b = inmates[j], F2 = C.brigFight;
    const heat = ((tr(a, 'impulse') + tr(b, 'impulse')) / 2 - 50 + (50 - (tr(a, 'kindness') + tr(b, 'kindness')) / 2)) / 50 + (relOf(a, b).a < -20 ? 1 : 0);
    if (heat > 0 && rand() < F2.chance * heat) { for (const x of [a, b]) { x.health = Math.max(5, x.health - (F2.hurt[0] + Math.floor(rand() * (F2.hurt[1] - F2.hurt[0])))); x.brigUntil += F2.extraDays * DAY; } relOf(a, b).a -= 15; relOf(b, a).a -= 15;
      const t = fullName(a) + ' and ' + fullName(b) + ' got into a fight in the brig. Both are hurt, and both stay a day longer.'; log(t, 'bad'); story(t, [a.id, b.id], 'tension'); }
    else if (relOf(a, b).a > -10 && rand() < 0.08) { relOf(a, b).a += 4; relOf(b, a).a += 4; } }
  for (const p of working()) { const L = C.letGo, g = grudgeOf(p); if (!g || tr(p, 'kindness') < L.kindAbove || rand() > L.chance * (tr(p, 'kindness') - 55) / 10) continue; relOf(p, g.q).a = Math.max(relOf(p, g.q).a, -25); moodlet(p, 'Decided to let it go', L.mood, 2); plog(p, 'Made peace with ' + fullName(g.q) + '.'); if (p.wrongedBy === g.q.id) delete p.wrongedBy; }
}
function weddingsDay() {
  const F = FM(); if (!F || !F.wedding) return; const W = F.wedding, day = Math.floor(S.t / DAY);
  for (const p of S.order.map(P).filter(q => q && q.engaged && q.partner && q.id < q.partner)) {
    const q = partnerOf(p); if (!q || q.state === 'dead' || q.partner !== p.id) { p.engaged = 0; if (q) q.engaged = 0; continue; }
    if (day < p.engaged) continue;
    if (inBrig(p) || inBrig(q) || !['active', 'reviving'].includes(p.state) || !['active', 'reviving'].includes(q.state)) { p.engaged = q.engaged = day + 3; log('The wedding of ' + fullName(p) + ' and ' + fullName(q) + ' was put off a few days.', 'life'); continue; }
    p.engaged = q.engaged = 0; couple(p, q, 'married'); lifeEvent('wedding', [p.id, q.id], 'the wedding of ' + fullName(p) + ' and ' + fullName(q)); p.homeWith = q.id; moodlet(p, 'Just married', W.coupleMood, 4, q.id); moodlet(q, 'Just married', W.coupleMood, 4, p.id);
    const room = W.rooms.map(t => okR(t)[0]).find(Boolean), cap = S.captain && P(S.captain), capOk = cap && cap.state === 'active' && cap !== p && cap !== q;
    const guests = [...new Set([...closeOnes(p), ...closeOnes(q)].map(x => x.q).filter(g => g !== p && g !== q && g.state === 'active'))];
    for (const g of guests) { moodlet(g, 'Went to ' + p.name.first + ' and ' + q.name.first + '’s wedding', W.guestMood, 2); relOf(g, p).a += 3; relOf(g, q).a += 3; }
    S.res.food = Math.max(0, S.res.food - guests.length * W.foodPerGuest);
    if (capOk) { moodlet(cap, 'Officiated a wedding', W.captainMood, 2); rep().kind = clamp(rep().kind + 2, -100, 100); }
    const t = fullName(p) + ' and ' + fullName(q) + ' were married' + (room ? ' in the ' + D.room[room.type].label.toLowerCase() : '') + (capOk ? ', with the captain officiating' : '') + '. ' + (guests.length ? guests.length + ' guests, and the galley outdid itself.' : 'A quiet ceremony, just the two of them.');
    story(t, [p.id, q.id], 'warm'); log(t, 'good');
  }
}
function calendarDay() {
  const K = D.life.calendar, F = FM(); if (!K || !F) return; const day = Math.floor(S.t / DAY), dOY = day % F.daysPerYear + 1;
  for (const p of working()) { if (p.bday == null) p.bday = hstr(p.id) % F.daysPerYear + 1; if (p.bday !== dOY) continue;
    moodlet(p, 'Birthday', K.birthdayMood, 1); const age = Math.floor(ageOf(p)); plog(p, 'Turned ' + age + ' today.');
    const fr = closeOnes(p).filter(x => x.q.state === 'active'); for (const { q } of fr) moodlet(q, 'Celebrated ' + p.name.first + '’s birthday', K.friendMood, 1);
    log(fullName(p) + ' turned ' + age + ' today' + (fr.length ? '. ' + fr.length + ' friends made a fuss.' : '.') + (age % 10 === 0 ? ' A big one.' : ''), 'life'); }
  for (const H of K.holidays) { if (H.day !== dOY || (H.needs && !okR(H.needs).length)) continue; S.holidaysSeen = S.holidaysSeen || {}; const key = H.id + ':' + Math.floor(day / F.daysPerYear); if (S.holidaysSeen[key]) continue; S.holidaysSeen[key] = 1;
    const aw = working(); for (const p of aw) moodlet(p, H.label, H.mood, 1); S.res.food = Math.max(0, S.res.food - aw.length * (H.foodPerPerson || 0));
    log('🎉 ' + H.text, 'good'); story(H.text, [], 'warm'); }
}
/* ---------- v0.49: investigations and hearings, vice habits, shore leave, childcare (Humanaquarium's police, courts, smokers and trips, made ship-shaped) ---------- */
function investigateDay() {
  const J = D.life.justice; if (!J || !S.unsolved || !S.unsolved.length) return; const I = J.investigate, day = Math.floor(S.t / DAY);
  const dets = working().filter(p => ['security_patrol', 'guard_brig'].includes(p.duty) && !p.injured), sk = dets.reduce((a, p) => a + effSkill(p, 'security'), 0);
  for (const u of S.unsolved.slice()) {
    const p = P(u.pid);
    if (!p || p.state === 'dead' || day - Math.floor(u.t / DAY) > I.coldDays) { S.unsolved = S.unsolved.filter(x => x !== u); if (p && p.state !== 'dead') log('An unsolved ' + ((CR().kinds.find(k => k.id === u.kind) || {}).id || 'crime') + ' case went cold. Whoever did it got away with it.', 'info'); continue; }
    if (!dets.length || rand() > Math.min(I.cap, I.base + I.perSkill * sk)) continue;
    const lead = dets.slice().sort((a, b) => effSkill(b, 'security') - effSkill(a, 'security'))[0];
    S.unsolved = S.unsolved.filter(x => x !== u); S.cases = S.cases || []; S.cases.push({ id: 'case' + S.uid++, pid: u.pid, kind: u.kind, text: u.text, victim: u.victim, t: S.t, found: lead.id });
    gainXp(lead, 'security', 2); log(fullName(lead) + ' worked it out: ' + u.text + '. The case is waiting for the captain. (Crew → Authority)', 'bad'); plog(lead, 'Solved a case: ' + u.text + '.'); story(fullName(lead) + ' tracked down who did it: ' + u.text + '.', [lead.id, u.pid], 'tension');
  }
}
function hearing(caseId) { const res = hearing0(caseId); if (res && !res.error) bump('hearings'); return res; }
function hearing0(caseId) {
  const J = D.life.justice, H = J.hearing, C = CR(), c = (S.cases || []).find(x => x.id === caseId); if (!c) return { error: 'No such case.' }; const p = P(c.pid); if (!p) return { error: 'No one.' };
  let jury = CO() && councillors().length >= H.jurors ? councillors().map(x => x.p).filter(q => q.id !== p.id).slice(0, 5) : working().filter(q => q !== p && !q.isCaptain && !inBrig(q) && ageOf(q) >= 18);
  if (!CO() || councillors().length < H.jurors) jury = jury.sort((a, b) => hstr(a.id + c.id) - hstr(b.id + c.id)).slice(0, H.jurors);
  if (jury.length < H.jurors) return { error: 'Not enough people to hear it (' + H.jurors + ' needed).' };
  const ev = c.found ? H.found : H.strong, votes = jury.map(q => { const lean = ev - (tr(q, 'kindness') - 50) * H.kindLeans - (relOf(q, p).a) * H.friendLeans; return { pid: q.id, guilty: rand() < clamp(lean, 0.05, 0.95) }; });
  const guilty = votes.filter(v => v.guilty).length * 2 > votes.length, kind = jury.reduce((a, q) => a + tr(q, 'kindness'), 0) / jury.length;
  rep().fair = clamp(rep().fair + H.fairRep, -100, 100);
  const who = CO() && councillors().length >= H.jurors ? 'the council' : 'a hearing of ' + jury.length + ' crew';
  if (!guilty) { S.cases = S.cases.filter(x => x !== c); moodlet(p, 'Cleared at a hearing', 10, 3); log(who.replace(/^./, x => x.toUpperCase()) + ' found ' + fullName(p) + ' not guilty (' + votes.filter(v => !v.guilty).length + ' to ' + votes.filter(v => v.guilty).length + '). The case is closed.', 'info'); return { guilty, votes, who }; }
  const sid = kind > 62 ? 'warn' : kind > 45 ? 'latrines' : okR('brig').length ? 'brig' : 'latrines';
  const s = C.sentences.find(x => x.id === sid);
  sentence(c.id, sid, true); log(who.replace(/^./, x => x.toUpperCase()) + ' found ' + fullName(p) + ' guilty and chose ' + s.label.toLowerCase() + '.', 'info');
  return { guilty, votes, who, sentence: sid };
}
function outfitOf(p) {   // v0.50: what someone is wearing right now
  const O = D.life.outfits; if (!O) return { kind: 'own', look: p.look };
  const dept = p.duty && D.duty[p.duty] && D.duty[p.duty].dept, lab = (k, dp) => O.labels[k].replace('{dept}', dp ? ((D.departments.find(x => x.id === dp) || {}).label || dp) : '');
  if ((p.moodlets || []).some(m => /wedding|Just married/.test(m.text) && m.until - S.t > (/^Just married/.test(m.text) ? 3 : 1) * DAY)) return { kind: 'formal', label: lab('formal'), look: Object.assign({}, p.look, { suit: O.formal }) };
  if (p.act && p.act.id === 'sleep') return { kind: 'sleep', label: lab('sleep'), look: Object.assign({}, p.look, { suit: O.sleep }) };
  if (dept && O.uniform[dept] && p.act && p.act.id === 'work') return { kind: 'uniform', label: lab('uniform', dept), look: Object.assign({}, p.look, { suit: O.uniform[dept] }) };
  return { kind: 'own', label: lab('own'), look: p.look };
}
function habitOf(p) { const Hb = D.life.habits; if (!Hb || tr(p, 'vice') < Hb.viceAbove) return null; if (!p.habit) p.habit = Hb.kinds[hstr(p.id + 'habit') % Hb.kinds.length].id; return Hb.kinds.find(k => k.id === p.habit); }
function habitsDay() {
  const Hb = D.life.habits; if (!Hb) return; const hooch = (S.cases || []).concat(S.unsolved || []).some(c => c.kind === 'hooch');
  const gamblers = [];
  for (const p of working()) { const h = habitOf(p); if (!h || inBrig(p)) continue;
    moodlet(p, 'Enjoying ' + h.label, h.mood + (h.id === 'drink' && hooch ? Hb.hoochBonus : 0), 1); p.health = clamp(p.health + h.health, 1, 100); if (h.food) S.res.food = Math.max(0, S.res.food - h.food);
    if (h.rel) gamblers.push(p); }
  for (let i = 0; i + 1 < gamblers.length; i += 2) { const a = gamblers[i], b = gamblers[i + 1], win = rand() < 0.5; relOf(a, b).a += win ? 2 : -2; relOf(b, a).a += win ? -2 : 2; }
}
function childcareDay() {
  const K = D.life.childcare; if (!K || !FM()) return; if (working().some(p => p.duty === 'childcare')) return;
  for (const p of working()) if ((p.children || []).some(id => { const k = P(id); return k && k.state === 'active' && ageOf(k) < K.underAge; })) moodlet(p, 'Juggling a little one with no childcare', K.mood, 1);
}
function canShoreLeave(ids) {
  const L = D.ev && D.ev.shoreLeave; if (!L) return 'Not available.'; if (!S.map || S.map.trip || S.map.hop || !S.map.at) return 'The Gale has to be in orbit of a world.';
  const pl = planetById(S.map.at), col = (S.colonies || []).find(c => c.planet === pl.id);
  if (!col && (pl.scan < 1 || !L.air.includes(pl.atmosphere))) return 'Only worlds with air you can breathe, or a colony.';
  if (!S.fleet.some(c => craftReady(c) === '')) return 'A docked craft that is ready to fly.';
  const ps = (ids || []).map(P).filter(p => p && p.state === 'active' && !p.isCaptain && !inBrig(p)); if (!ps.length) return 'Pick who goes.'; if (ps.length > L.max) return 'At most ' + L.max + ' at a time.';
  return '';
}
function shoreLeave(ids) {
  const why = canShoreLeave(ids); if (why) return why; const L = D.ev.shoreLeave, pl = planetById(S.map.at), col = (S.colonies || []).find(c => c.planet === pl.id);
  const ps = ids.map(P); for (const p of ps) { p.state = 'leave'; p.leaveUntil = S.t + L.days * DAY; p.leaveAt = pl.id; p.prevDuty = p.duty; }
  log(ps.length + ' crew went down to ' + (col ? col.name + ' on ' : '') + pl.name + ' for ' + L.days + ' days of shore leave.', 'good'); return '';
}
function shoreLeaveDay() {
  const L = D.ev && D.ev.shoreLeave; if (!L) return;
  for (const p of S.order.map(P).filter(q => q && q.state === 'leave' && S.t >= q.leaveUntil)) {
    if (p.ferry) { p.state = 'active'; p.duty = p.prevDuty || null; plog(p, 'Ferried the ' + p.ferry + ' over and came home.'); log('🚀 ' + fullName(p) + ' is back from delivering the ' + p.ferry + '.', 'info'); delete p.ferry; delete p.leaveUntil; delete p.leaveAt; continue; }
    if (p.leaveShip) { const K = FDK() || { leaveMood: 10, leaveMoodDays: 5 }; p.state = 'active'; p.duty = p.prevDuty || null; moodlet(p, 'Back from leave aboard the ' + p.leaveShip, K.leaveMood, K.leaveMoodDays); plog(p, 'Spent shore leave aboard the ' + p.leaveShip + ', swapping stories with another ark’s crew.'); delete p.leaveUntil; delete p.leaveAt; delete p.leaveShip; if (LIFEON()) lifeInit(p); continue; }
    const pl = planetById(p.leaveAt), col = (S.colonies || []).find(c => c.planet === p.leaveAt); p.state = 'active'; p.duty = p.prevDuty || null; delete p.leaveUntil; delete p.leaveAt;
    moodlet(p, 'Back from shore leave' + (pl ? ' on ' + pl.name : ''), L.mood, L.moodDays); if (pl && D.biome[pl.biome] && D.exp.type[D.biome[pl.biome].exposure]) dose(p, D.biome[pl.biome].exposure, 'all', L.dose);
    if (rand() < L.hurtOdds) { p.health = Math.max(20, p.health - 25); plog(p, 'Came back from shore leave with a sprained ankle and a story.'); } else plog(p, 'Spent shore leave on ' + (pl ? pl.name : 'a world') + (col ? ' with the people of ' + col.name : '') + '.');
    if (col) { c_loyal(col, L.colonyLoyalty); for (const q of colonistsOf(col).slice(0, 3)) { relOf(p, q).a += 6; relOf(q, p).a += 6; } }
    if (LIFEON()) lifeInit(p);
  }
}
function c_loyal(c, v) { c.loyalty = clamp(c.loyalty + v, 0, 100); }
/* catch-up after the player was away: capped, AI safe mode by default */
function catchUp(realMs) {
  if (S.cfg.offlineMode === 'paused' || S.leftPaused || !realMs || realMs < 60000) return null;   // v0.71.1: a game left paused stays paused
  const capMs = D.config.offline.catchUpCapHours * 3600000;
  const ms = Math.min(realMs, capMs);
  const gameMin = Math.floor(ms / (((S.cfg && S.cfg.pace) || D.config.time.realMinutesPerGameDayAt1x) * 60000) * DAY);
  const before = { day: Math.floor(S.t / DAY), deaths: S.stats.deaths, food: S.res.food, missions: S.stats.missions };
  S.offlineRun = true; advance(gameMin); S.offlineRun = false;
  const summary = (Math.floor(S.t / DAY) - before.day) + ' days passed. ' + (S.stats.missions - before.missions) + ' missions returned. ' +
    (S.stats.deaths - before.deaths ? (S.stats.deaths - before.deaths) + ' lost. ' : 'Nobody was lost. ') + 'Food: ' + Math.round(S.res.food) + '.';
  say('offline', { summary });
  return summary;
}

/* ---------- save ---------- */
/* ---------- the fleet (v0.66): friends' ships linked through a shared hub (see hub/Code.gs).
   fleet.js and ui.js do the talking; everything that changes this save happens here, and is checked first ---------- */
const FL = () => D.fl;
const bareShip = n => String(n == null ? '' : n).replace(/^the\s+/i, '').slice(0, 60);   // 'The Virgin Gale' → 'Virgin Gale', so lines can say 'the Virgin Gale'
function fleetOn() { return !!(D.fl && D.fl.on && S.cfg.switches.fleet); }
function fleetState() {
  if (!S.fh) S.fh = { id: null, url: '', pass: '', joined: false, members: [], feed: [], gales: {}, inbox: [], out: {}, outbox: [], cursor: 0, galeAt: 0, galeSent: -1, hazSent: -1, poll: FL() ? FL().poll.default : 30, seenFeed: 0 };
  return S.fh;
}
const FLEET_LOCAL = ['duty', 'trainSkill', 'act', 'at', 'trace', 'recent', 'press', 'wokeAt', 'lastCrime', 'injured', 'diedAt', 'cause', 'line', 'colony', 'onRun', 'hired', 'lead', 'parole', 'brigUntil', 'fleet', 'prevDuty', 'home', 'moodlets', 'bitter', 'wasState', 'fleetFrom', 'joined'];
const flLine = (k, o) => fill(FL().lines[k], o);
const resLabel = k => ((D.resources || []).find(x => x.id === k) || { label: k }).label;
function fleetMember(id) { return (fleetState().members || []).find(m => m.id === id && m.status === 'active' && m.id !== S.fh.id) || null; }
function fleetGroup(pid) {   // who goes: the person, plus the family who live aboard (awake or frozen); never the captain
  const p = P(pid); if (!p) return [];
  const ids = new Set([p.id]); for (const f of p.family || []) if (f && f.id) ids.add(f.id); for (const x of (p.parents || []).concat(p.children || [])) ids.add(x);
  return [...ids].map(P).filter(q => q && !q.isCaptain && (q.id === p.id || ['active', 'asleep'].includes(q.state)));
}
function groupText(grp) { const lead = grp[0]; return fullName(lead) + (grp.length > 1 ? ' and ' + (grp.length - 1) + ' family member' + (grp.length > 2 ? 's' : '') : ''); }
function fleetCanTransfer(pid, to) {
  if (!fleetOn()) return 'The fleet is switched off (Menu → Settings).';
  const F = fleetState(); if (!F.joined) return 'Join a fleet first, in Space → Comms.';
  const p = P(pid); if (!p || !['active', 'asleep'].includes(p.state) || p.fleet) return 'Only crew who are aboard, awake or in a pod, can transfer.';   // v0.80: sleepers travel pod and all
  if (p.isCaptain) return 'The captain stays with the ship.';
  if (inBrig(p)) return 'Not while they’re in the brig.';
  if (fleetGroup(pid).length > sendMax([pid])) return 'That’s more than ' + sendMax([pid]) + ' people at once.';
  if (to !== undefined && !fleetMember(to)) return 'Pick a ship in the fleet.';
  if (to === undefined && !(F.members || []).some(m => m.status === 'active' && m.id !== F.id)) return 'No other ships in the fleet yet.';
  return '';
}
function sendMax(pids) { const all = [...new Set(pids.flatMap(id => fleetGroup(id).map(q => q.id)))].map(P); return all.length && all.every(q => q.state === 'asleep') ? (FL().sleepMax || 20) : FL().crewMax; }
function fleetCanSend(pids) {   // v0.80: several people (and their families) in one shipment
  pids = [...new Set((pids || []).filter(Boolean))]; if (!pids.length) return 'Pick someone to send.';
  for (const id of pids) { const p = P(id); const w = !p ? 'Unknown person.' : !['active', 'asleep'].includes(p.state) || p.fleet ? fullName(p) + ' can’t travel right now.' : p.isCaptain ? 'The captain stays with the ship.' : inBrig(p) ? fullName(p) + ' is in the brig.' : ''; if (w) return w; }
  const n = new Set(pids.flatMap(id => fleetGroup(id).map(q => q.id))).size, mx = sendMax(pids);
  return n > mx ? 'That’s ' + n + ' people with their families; at most ' + mx + ' at once' + (mx > FL().crewMax ? ' (sleepers only)' : ' when anyone awake goes') + '.' : '';
}
function sendAwake(ids) { return ids.map(P).filter(q => q && q.state !== 'asleep').length; }
function fleetPackCrew(pid) {
  const many = Array.isArray(pid) ? [...new Set(pid)] : [pid];
  if (many.length > 1) { const ids = [...new Set(many.flatMap(id => fleetGroup(id).map(q => q.id)))], grp = ids.map(P).filter(Boolean), sl = grp.filter(q => q.state === 'asleep').length;
    const people = grp.map(q => { const o = JSON.parse(JSON.stringify(q)); for (const k of FLEET_LOCAL) delete o[k]; o.isCaptain = false; o.wasState = q.state; return o; });
    return { ids, label: grp.length + ' people' + (sl ? ' (' + (sl === grp.length ? 'all' : sl) + ' in their pods)' : ''), payload: { v: 1, ver: VERSION, ship: S.shipName, t: S.t, lead: many[0], people } }; }
  pid = many[0];
  const grp = fleetGroup(pid);
  const people = grp.map(q => { const o = JSON.parse(JSON.stringify(q)); for (const k of FLEET_LOCAL) delete o[k]; o.isCaptain = false; o.wasState = q.state; return o; });
  return { ids: grp.map(q => q.id), label: groupText(grp), payload: { v: 1, ver: VERSION, ship: S.shipName, t: S.t, lead: pid, people } };
}
function giftStore(g) { if (!g || !g.src) return null; const c = (S.colonies || []).find(x => x.id === g.src); return c || false; }
const earthHerd = sp => (S.herds || []).find(h => h.src === 'earth' && h.sp === sp);
/* v0.149: any herd can travel, not just Earth animals: alien species carry their description with them, and crossbreeds their make-up */
const alienGift = g => g && g.kind === 'animals' && g.hsrc && g.hsrc !== 'earth';
const giftHerd = g => alienGift(g) ? (S.herds || []).find(h => h.src === g.hsrc && h.sp === g.sp) : earthHerd(g.sp);
function cleanSpec(o, hybrid) { if (!o || typeof o !== 'object') return null; const num = (v, a, b, d) => { v = +v; return isFinite(v) ? clamp(v, a, b) : d; };
  const out = { name: String(o.name || o.label || 'Animal').slice(0, 40), label: String(o.label || o.name || 'Animal').slice(0, 40), size: Math.round(num(o.size, 1, 5, 2)), fertility: num(o.fertility, 0.5, 6, 1), temper: num(o.temper, 0, 5, 1), tame: num(o.tame, 0, 1, 0.5), hardiness: num(o.hardiness, 0, 10, 3) };
  if (hybrid) { const j = JSON.parse(JSON.stringify(o)); return JSON.stringify(j).length > 4000 ? null : Object.assign(j, out); }
  if (!D.fam || !D.fam[o.family]) return null; return Object.assign(out, { family: o.family, look: o.look && typeof o.look === 'object' ? JSON.parse(JSON.stringify(o.look)) : o.look, hues: Array.isArray(o.hues) ? o.hues.slice(0, 6).map(String) : o.hues, known: 3 }); }
function herdGift(hid, n) {   // what a gift of animals from this herd looks like
  const h = (S.herds || []).find(x => x.id === +hid || x.id === hid); if (!h) return null; n = Math.floor(+n || 0);
  if (h.src === 'earth') return { kind: 'animals', sp: h.sp, n };
  const spec = h.src === 'hybrid' ? cleanSpec(h.hybrid, true) : cleanSpec(speciesById(h.sp)); if (!spec) return null;
  return { kind: 'animals', sp: h.sp, n, hsrc: h.src, spec }; }
function giftableHerds() { return (S.herds || []).filter(h => h.count > 0 && (h.src === 'earth' ? !!(D.earth && D.earth[h.sp]) : h.src === 'hybrid' ? !!h.hybrid : !!speciesById(h.sp))); }   // v0.137: live animals travel between ships and stations
function animalRoom(sp, n, g) { if (alienGift(g)) { const sz = (g.spec && g.spec.size) || 1, lb = String((g.spec && (g.spec.name || g.spec.label)) || 'animals').toLowerCase(); return penSpace() - penUsed() >= sz * n ? '' : 'No pen room for ' + n + ' ' + lb + ': build or upgrade a husbandry bay.'; }
  const e = D.earth && D.earth[sp]; if (!e) return 'Unknown animal.'; const sz = (herdDef({ src: 'earth', sp }) || {}).size || 1; return penSpace() - penUsed() >= sz * n ? '' : 'No pen room for ' + n + ' ' + e.label.toLowerCase() + ': build or upgrade a husbandry bay.'; }
function takeGift(g) { const c = giftStore(g); if (c) { c.res[g.res] -= g.n; return; } if (g.kind === 'goods') { cargo()[g.good] = Math.max(0, (cargo()[g.good] || 0) - g.n); if (!cargo()[g.good]) delete cargo()[g.good]; return; } if (g.kind === 'animals') { const h = giftHerd(g); if (h) h.count = Math.max(0, h.count - g.n); return; } if (g.kind === 'res') S.res[g.res] -= g.n; else if (g.kind === 'credits') econ().treasury -= g.n; else if (g.kind === 'embryos') S.vault[g.sp] -= g.n; }
function putGift(g) { if (g && g.kind === 'craft') { const e = takeCraftPack(g.pack, 'a fleet ship'); if (e) ferryHomeless(g.pack); return; } const c = giftStore(g); if (c) { c.res[g.res] = (c.res[g.res] || 0) + g.n; return; } if (g.kind === 'goods') { cargo()[g.good] = (cargo()[g.good] || 0) + g.n; return; } if (g.kind === 'animals') { if (alienGift(g)) { if (g.hsrc !== 'hybrid' && !speciesById(g.sp) && g.spec) { S.xfauna = S.xfauna || {}; S.xfauna[g.sp] = cleanSpec(g.spec); } const h = herdFor(g.hsrc, g.sp); if (g.hsrc === 'hybrid' && !h.hybrid && g.spec) h.hybrid = cleanSpec(g.spec, true); h.count += g.n; return; } herdFor('earth', g.sp).count += g.n; return; } if (g.kind === 'res') S.res[g.res] = (S.res[g.res] || 0) + g.n; else if (g.kind === 'credits') econ().treasury += g.n; else if (g.kind === 'embryos') { S.vault = S.vault || {}; S.vault[g.sp] = (S.vault[g.sp] || 0) + g.n; } }
function giftText(g) {
  if (!g) return 'nothing';
  if (g.kind === 'res') return Math.floor(g.n) + ' ' + resLabel(g.res).toLowerCase();
  if (g.kind === 'credits') return credFmt(g.n) + ' (their treasury)';
  if (g.kind === 'embryos') return Math.floor(g.n) + ' ' + ((D.earth && D.earth[g.sp]) ? D.earth[g.sp].label.toLowerCase() : g.sp) + ' embryo' + (g.n > 1 ? 's' : '');
  if (g.kind === 'goods') return Math.floor(g.n) + ' ' + ((D.cmd && D.cmd.goods[g.good]) ? D.cmd.goods[g.good].label.toLowerCase() : g.good);
  if (g.kind === 'craft') return 'the ' + String((g.pack && g.pack.name) || 'ship').replace(/^the /i, '') + ' (' + ((D.ccls[g.pack && g.pack.cls] || {}).label || 'craft').toLowerCase() + ')';
  if (g.kind === 'animals') return Math.floor(g.n) + ' live ' + (alienGift(g) ? String((g.spec && (g.spec.name || g.spec.label)) || 'animals').toLowerCase() : (D.earth && D.earth[g.sp]) ? D.earth[g.sp].label.toLowerCase() : g.sp);
  return 'a gift';
}
function giftShape(g) {   // the same check for what we send and what arrives
  const G = FL().gifts; if (!g || typeof g !== 'object') return 'Pick something to send.';
  const n = Number(g.n); if (!(n >= 1) || Math.floor(n) !== n) return 'Pick a whole amount.';
  if (g.kind === 'res') { if (!G.res.includes(g.res)) return 'That can’t be sent.'; if (n > G.maxRes) return 'At most ' + G.maxRes + ' at once.'; return ''; }
  if (g.kind === 'credits') { if (n > G.maxCredits) return 'At most ' + credFmt(G.maxCredits) + ' at once.'; return ''; }
  if (g.kind === 'embryos') { if (!(D.earth && D.earth[g.sp])) return 'Unknown embryos.'; if (n > G.maxEmbryos) return 'At most ' + G.maxEmbryos + ' at once.'; return ''; }
  if (g.kind === 'goods') { if (!(D.cmd && D.cmd.goods[g.good])) return 'Unknown goods.'; if (n > (G.maxGoods || 100)) return 'At most ' + (G.maxGoods || 100) + ' at once.'; return ''; }
  if (g.kind === 'craft') return n === 1 ? packShape(g.pack) : 'One ship at a time.';
  if (g.kind === 'animals') { if (alienGift(g)) { if (typeof g.sp !== 'string' || g.sp.length > 80 || typeof g.hsrc !== 'string' || g.hsrc.length > 80 || !cleanSpec(g.spec, g.hsrc === 'hybrid')) return 'Unknown animal.'; } else if (!(D.earth && D.earth[g.sp])) return 'Unknown animal.'; if (n > (G.maxAnimals || 10)) return 'At most ' + (G.maxAnimals || 10) + ' at once.'; return ''; }
  return 'Unknown gift.';
}
function fleetGiftCheck(g, to) {
  if (!fleetOn() || !fleetState().joined) return 'Join a fleet first, in Space → Comms.';
  if (to !== undefined && !fleetMember(to)) return 'Pick a ship in the fleet.';
  const why = giftShape(g); if (why) return why;
  if (g.src) { const c = giftStore(g); if (!c) return 'That colony isn’t ours.'; if (g.kind !== 'res') return 'Colonies can only trade supplies.'; if ((c.res[g.res] || 0) < g.n) return c.name + ' only has ' + Math.floor(c.res[g.res] || 0) + ' ' + resLabel(g.res).toLowerCase() + '.'; return ''; }
  if (g.kind === 'res' && (S.res[g.res] || 0) < g.n) return 'We only have ' + Math.floor(S.res[g.res] || 0) + ' ' + resLabel(g.res).toLowerCase() + '.';
  if (g.kind === 'credits') { if (!ECO()) return 'The economy is switched off.'; if (econ().treasury < g.n) return 'The treasury holds ' + credFmt(econ().treasury) + '.'; }
  if (g.kind === 'embryos' && ((S.vault || {})[g.sp] || 0) < g.n) return 'The seed vault has ' + ((S.vault || {})[g.sp] || 0) + '.';
  if (g.kind === 'animals') { const h = giftHerd(g); if (!h || h.count < g.n) return 'We have ' + (h ? h.count : 0) + '.'; }
  if (g.kind === 'goods' && (cargo()[g.good] || 0) < g.n) return 'The hold has ' + (cargo()[g.good] || 0) + '.';
  return '';
}
/* put something "in the post": crew leave the ship for now, gifts leave the stores. Undone if it comes back. */
function fleetHold(mid, kind, data, to) {
  const F = fleetState(), m = fleetMember(to); if (!m) return 'Pick a ship in the fleet.'; if (F.out[mid]) return 'Already sent.';
  if (kind === 'trade') {
    const why = (data.prepaid ? (fleetOn() && F.joined ? giftShape(data.give) : 'Join a fleet first.') : fleetGiftCheck(data.give, to)) || giftShape(data.want); if (why) return why;
    if (!data.prepaid) takeGift(data.give);
    F.out[mid] = { kind, to, toName: bareShip(m.ship), at: S.t, gift: Object.assign({}, data.give), want: Object.assign({}, data.want), route: data.route || null, label: giftText(data.give) + ' for ' + giftText(data.want) };
    log('⚖ Offered the ' + bareShip(m.ship) + ' ' + giftText(data.give) + ' for ' + giftText(data.want) + '.', 'info'); return '';
  }
  if (kind === 'crew') {
    const why = fleetCanTransfer(data.lead, to); if (why) return why; if (data.ids.length > sendMax(data.ids)) return 'That’s more than ' + sendMax(data.ids) + ' people at once.';
    const prev = {};
    for (const id of data.ids) { const p = P(id); if (!p) continue; prev[id] = { state: p.state, duty: p.duty || null };
      p.state = 'departed'; p.duty = null; p.fleet = { status: 'transit', to: bareShip(m.ship), mid, was: prev[id].state }; if (S.heir === id) S.heir = null; if (S.acting === id) S.acting = null; }
    F.out[mid] = { kind, to, toName: bareShip(m.ship), at: S.t, ids: data.ids.slice(), prev, label: data.label };
    log(flLine('crewOut', { who: data.label, ship: bareShip(m.ship) }), 'info');
  } else {
    const pre = !!data.prepaid; data = Object.assign({}, data); delete data.prepaid;
    const why = pre ? (fleetOn() && F.joined ? giftShape(data) : 'Join a fleet first.') : fleetGiftCheck(data, to); if (why) return why;
    if (!pre) takeGift(data);
    F.out[mid] = { kind, to, toName: bareShip(m.ship), at: S.t, gift: Object.assign({}, data), label: giftText(data) };
    log(flLine('giftOut', { what: giftText(data), ship: bareShip(m.ship) }), 'info');
  }
  return '';
}
/* the hub says what became of something we sent */
const FLEET_WHY = { declined: 'they turned it down', returned: 'the other ship left the fleet', recalled: 'you called it back', missing: 'the hub lost track of it', failed: 'it never left (no connection)' };
function fleetResolve(mid, status) {
  const F = fleetState(), o = F.out[mid]; if (!o || status === 'sent') return false;
  delete F.out[mid];
  const quiet = status === 'failed';
  if (status === 'claimed') {
    if (o.kind === 'crew') { for (const id of o.ids) { const p = P(id); if (!p) continue; captureDNA(p); p.fleet = { status: 'gone', to: o.toName, st: (p.fleet && p.fleet.st) || (String(o.to || '').startsWith('st') ? o.to : null), was: (p.fleet && p.fleet.was) || (o.prev && o.prev[id] && o.prev[id].state) || null, at: S.t }; p.cause = 'transferred to the ' + o.toName; plog(p, 'Transferred to the ' + o.toName + '.'); }
      log(flLine('crewGone', { who: o.label, ship: o.toName }), 'good'); }
    else if (o.kind === 'trade') { F.owed = F.owed || {}; F.owed[mid] = { want: o.want, src: o.gift.src || null, toName: o.toName, label: o.label, at: S.t }; log('⚖ The ' + o.toName + ' took our trade (' + o.label + '). Their side is on its way.', 'good'); }
    else log(flLine('giftTaken', { what: o.label, ship: o.toName }), 'good');
    return true;
  }
  const why = FLEET_WHY[status] || status;
  if (o.kind === 'crew') { for (const id of o.ids) { const p = P(id); if (!p || !p.fleet) continue; p.state = (o.prev[id] || {}).state || 'active'; p.duty = (o.prev[id] || {}).duty || null; delete p.fleet; }
    if (!quiet) log(flLine('crewBack', { who: o.label, why }), 'info'); }
  else { putGift(o.gift);
    if (!quiet) log(flLine('giftBack', { what: o.label, why }), 'info'); }
  return true;
}
/* incoming deliveries: check before the player can accept, then bring them aboard */
function colonyForMail(c) {   // v0.91.1: friends address our colonies by planet (from our check-in) and name
  if (!c) return null; const cs = (S.colonies || []).filter(x => !x.indep); return cs.find(x => gidOf(x.planet) === c.p) || cs.find(x => x.name === c.n) || null; }
function friendColonies() { const F = S.fh; if (!F || !F.joined) return []; const out = [];
  for (const m of F.members || []) if (m.status === 'active' && m.id !== F.id && m.info && Array.isArray(m.info.cols)) for (const c of m.info.cols.slice(0, 30)) out.push({ to: m.id, ship: bareShip(m.ship), n: String(c.n || '').slice(0, 40), p: c.p, s: c.s, pop: c.pop });
  return out; }
function fleetParse(mail) { if (!mail) return null; if (mail._p) return mail._p; try { const o = typeof mail.payload === 'string' ? JSON.parse(mail.payload) : mail.payload; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
function fleetCheckIn(mail) {
  const pl = fleetParse(mail); if (!pl) return 'The package is damaged.';
  if (mail.kind === 'gift') return giftShape(pl.gift) || (pl.gift && pl.gift.kind === 'animals' && !pl.gift.src ? animalRoom(pl.gift.sp, pl.gift.n, pl.gift) : '') || (pl.gift && pl.gift.kind === 'craft' ? craftRoom(pl.gift.pack) : '') || (pl.gift && pl.gift.kind === 'goods' ? goodsRoom(pl.gift.n) : '');
  if (mail.kind !== 'crew') return 'Unknown delivery.';
  const L = pl.people; if (!Array.isArray(L) || !L.length || L.length > Math.max(FL().crewMax, FL().sleepMax || 20)) return 'The crew list is damaged.';
  const ids = new Set();
  for (const o of L) {
    if (!o || typeof o !== 'object' || typeof o.id !== 'string' || ids.has(o.id)) return 'A crew record is damaged.'; ids.add(o.id);
    if (!o.name || typeof o.name.first !== 'string' || typeof o.name.last !== 'string') return 'A crew record has no name.';
    if (!o.stats || typeof o.stats !== 'object') return 'A crew record has no stats.';
    if (o.species && !(D.ppl && D.ppl[o.species])) return 'Someone aboard is from a people this game doesn’t know (update the game?).';
  }
  return '';
}
function fleetMailText(mail) {
  const pl = fleetParse(mail); if (!pl) return 'a damaged package';
  if (mail.kind === 'gift') return pl.trade ? giftText(pl.gift) + ' for ' + giftText(pl.trade.want) : giftText(pl.gift);
  const L = pl.people || [], lead = L.find(o => o.id === pl.lead) || L[0];
  return lead ? lead.name.first + ' ' + lead.name.last + (L.length > 1 ? ' and ' + (L.length - 1) + ' family member' + (L.length > 2 ? 's' : '') : '') : 'crew';
}
function fleetAccept(mail, fromName) {
  const why = fleetCheckIn(mail); if (why) return why;
  const pl = fleetParse(mail), ship = bareShip(fromName || pl.ship || 'other ship');
  if (mail.kind === 'gift') { const g = pl.gift, tc = pl.col ? colonyForMail(pl.col) : null;
    if (tc && g.kind === 'res') { tc.res[g.res] = (tc.res[g.res] || 0) + g.n; clog(tc, 'Freight from the ' + ship + ': ' + giftText(g) + '.'); log('📦 Freight from the ' + ship + ' landed at ' + tc.name + ': ' + giftText(g) + '.', 'good'); return ''; }
    if (g.kind === 'res') S.res[g.res] = (S.res[g.res] || 0) + g.n; else if (g.kind === 'credits') econ().treasury += g.n; else if (g.kind === 'embryos') { S.vault = S.vault || {}; S.vault[g.sp] = (S.vault[g.sp] || 0) + g.n; }
    log(flLine('giftIn', { what: giftText(g), ship }), 'good'); return ''; }
  const map = {}; for (const o of pl.people) map[o.id] = 'f' + S.uid++;
  const dt = S.t - (Number(pl.t) >= 0 ? Number(pl.t) : S.t), dd = Math.round(dt / DAY), day = Math.floor(S.t / DAY);
  let cold = 0;
  const num = (v, a, b, d) => { v = Number(v); return isFinite(v) ? clamp(v, a, b) : d; }, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const lead = pl.people.find(o => o.id === pl.lead) || pl.people[0];
  for (const o0 of pl.people) {
    const o = JSON.parse(JSON.stringify(o0)); for (const k of FLEET_LOCAL) delete o[k];
    o.id = map[o0.id];
    o.name = { first: String(o.name.first).slice(0, 30), last: String(o.name.last).slice(0, 30) };
    o.family = (Array.isArray(o.family) ? o.family : []).filter(f => f && map[f.id]).map(f => ({ id: map[f.id], rel: String(f.rel || 'family').slice(0, 20) }));
    for (const k of ['parents', 'children']) if (o[k] != null) o[k] = (Array.isArray(o[k]) ? o[k] : []).filter(x => map[x]).map(x => map[x]);
    for (const k of ['partner', 'homeWith']) if (o[k] != null) { if (map[o[k]]) o[k] = map[o[k]]; else delete o[k]; }   // v0.82.1: a partner left behind isn't someone aboard here
    const rel = {}; for (const k in obj(o.rel)) if (map[k]) rel[map[k]] = o.rel[k]; o.rel = rel;
    const st = obj(o.stats); o.stats = {}; for (const s of D.stats) o.stats[s.id] = num(st[s.id], 1, 10, 2);
    const sk = obj(o.skills); o.skills = {}; for (const k in sk) if (D.skill[k]) o.skills[k] = num(sk[k], 0, 5, 0);
    const tr = obj(o.traits); o.traits = {}; for (const k in tr) o.traits[k] = num(tr[k], 0, 100, 50);
    o.xp = obj(o.xp); o.exposure = obj(o.exposure); o.needs = obj(o.needs);
    o.health = num(o.health, 1, 100, 80); o.morale = num(o.morale, 0, 100, 60);
    if (o.ageY != null) o.ageY = num(o.ageY, 0, 150, 30); o.ageAtSleep = num(o.ageAtSleep, 0, 150, 30);
    if (o.cr != null) o.cr = Math.max(0, Math.round(num(o.cr, 0, 1e7, 0)));
    if (o.pet && typeof o.pet === 'object' && typeof o.pet.name === 'string') { if (o.pet.born != null) o.pet.born = num(o.pet.born, -1e12, 1e12, S.t) + dt; } else delete o.pet;
    if (o.griefUntil != null) o.griefUntil = num(o.griefUntil, -1e9, 1e9, day) + dd;
    o.isCaptain = false; o.reviveLeft = 0; o.duty = null; o.trainSkill = null; o.joined = day; o.fleetFrom = ship;
    const awakeNow = o0.wasState !== 'asleep' && bunkFor(o);   // v0.111: habitats count for their people
    if (awakeNow) { o.state = 'active'; o.pod = 'none'; } else { if (o0.wasState !== 'asleep') cold++; o.state = 'asleep'; o.pod = 'fleet arrival'; o.podCondition = num(o.podCondition, 1, 100, 90); o.fileIntegrity = num(o.fileIntegrity, 1, 100, 95); o.revivalDays = num(o.revivalDays, 0, 10, 2); }
    S.people[o.id] = o; S.order.push(o.id); if (LIFEON()) lifeInit(o);
    plog(o, 'Came aboard the ' + bareShip(S.shipName) + ' from the ' + ship + '.');
    if (o.state === 'active') moodlet(o, FL().arrival.moodlet, FL().arrival.mood, FL().arrival.days);
  }
  const who = lead.name.first + ' ' + lead.name.last + (pl.people.length > 1 ? ' and ' + (pl.people.length - 1) + ' family member' + (pl.people.length > 2 ? 's' : '') : '');
  log(flLine('crewIn', { who, ship }) + (cold ? ' No free bunks for ' + cold + ' of them, so they went into cryo until there’s room.' : ''), 'good');
  if (!S.flags.fleetCam) { S.flags.fleetCam = true; log(FL().lines.cam, 'cam'); }
  return '';
}
/* ---------- v0.79: the fleet jobs board. Captains post jobs (deliver supplies to my ship, chart a system, settle a colony
   there); another captain takes one, does it in their own game, and hands it in. The poster's game checks and pays.
   Rewards are held back from the poster's stores (escrow), or paid from a weekly fleet allowance made fresh. ---------- */
const JB = () => FL().jobs;
function jobsOf() { const F = fleetState(); F.jobs = F.jobs || []; F.taken = F.taken || {}; return F.jobs; }
function jobAllowLeft() { const F = fleetState(), wk = Math.floor(Math.floor(S.t / DAY) / 7); if (!F.jobAllow || F.jobAllow.wk !== wk) F.jobAllow = { wk, used: 0 }; return Math.max(0, JB().allowance - F.jobAllow.used); }
function jobText(j) { const K = JB().kinds[j.kind] || { label: j.kind, icon: '•' };
  return j.kind === 'deliver' ? K.icon + ' Deliver ' + j.n + ' ' + resLabel(j.res).toLowerCase() + ' to the ' + bareShip(j.ship || S.shipName)
    : j.kind === 'chart' ? K.icon + ' Chart ' + (j.sysName || 'a system') : K.icon + ' Settle a colony at ' + (j.sysName || 'a system'); }
function jobPost(o) {
  if (!fleetOn()) return 'The fleet is switched off.'; const F = fleetState(); if (!F.joined) return 'Join a fleet first.';
  const L = jobsOf(); if (L.filter(j => j.status === 'open' || j.status === 'taken').length >= JB().max) return 'At most ' + JB().max + ' jobs on the board at once.';
  if (!JB().kinds[o.kind]) return 'Pick a kind of job.';
  const j = { id: 'j' + hstr(S.seed + ':' + S.t + ':' + L.length).toString(36), kind: o.kind, status: 'open', taker: null, posted: Math.floor(S.t / DAY) + 1, ship: S.shipName };
  if (o.kind === 'deliver') { const n = Math.floor(Number(o.n)); if (!FL().gifts.res.includes(o.res)) return 'That can’t be delivered.'; if (!(n >= 1 && n <= JB().maxDeliver)) return 'Ask for 1 to ' + JB().maxDeliver + '.'; j.res = o.res; j.n = n; }
  else { const q = sysOf(o.sys); if (!q) return 'Pick a system.'; if (o.kind === 'settle' && !(q.planets || []).length) return 'There’s nowhere to settle there.'; j.sys = gidOf(q.id); j.sysName = q.name; }
  const pay = { kind: 'res', res: o.payRes, n: Math.floor(Number(o.payN)) }, bad = giftShape(pay); if (bad) return bad;
  if (o.by === 'allowance') { if (pay.n > jobAllowLeft()) return 'Only ' + jobAllowLeft() + ' left of this week’s fleet allowance.'; F.jobAllow.used += pay.n; j.by = 'allowance'; }
  else { if ((S.res[pay.res] || 0) < pay.n) return 'Not enough ' + resLabel(pay.res).toLowerCase() + ' to hold back as the reward.'; takeGift(pay); j.by = 'escrow'; }
  j.pay = pay; L.push(j); log('📋 Posted on the fleet jobs board: ' + jobText(j) + '. Reward: ' + giftText(pay) + '.', 'info'); return '';
}
function jobCancel(id) { const j = jobsOf().find(x => x.id === id); if (!j || !['open', 'taken'].includes(j.status)) return 'Nothing to cancel.';
  j.status = 'cancelled'; if (j.by === 'escrow') putGift(j.pay); else if (fleetState().jobAllow) fleetState().jobAllow.used = Math.max(0, fleetState().jobAllow.used - j.pay.n);
  fleetState().jobs = jobsOf().filter(x => x !== j); log('📋 Took ' + jobText(j) + ' off the board.', 'info'); return ''; }
function jobsInfo() { return jobsOf().filter(j => j.status === 'open' || j.status === 'taken').map(j => ({ id: j.id, kind: j.kind, res: j.res, n: j.n, sys: j.sys, sysName: j.sysName, pay: j.pay, by: j.by, status: j.status, taker: j.taker, takerName: j.takerName, posted: j.posted })); }
/* the poster's game: a captain asks to take a job, or hands it in */
function jobTakeIn(id, from, fromName) { const j = jobsOf().find(x => x.id === id);
  if (!j || j.status === 'done') return 'That job is gone.'; if (j.status === 'taken' && j.taker !== from) return 'Someone else is already on it.';
  j.status = 'taken'; j.taker = from; j.takerName = bareShip(fromName); log('📋 The ' + j.takerName + ' took the job: ' + jobText(j) + '.', 'info'); return ''; }
function jobDoneIn(id, from, fromName, goods) {   // returns { ok, pay } or { why }
  const j = jobsOf().find(x => x.id === id);
  if (!j || j.status === 'done') return { why: 'That job is gone.' }; if (j.taker && j.taker !== from) return { why: 'Someone else took that job.' };
  if (j.kind === 'deliver') { if (!goods || goods.kind !== 'res' || goods.res !== j.res || Number(goods.n) < j.n) return { why: 'The delivery was short.' }; putGift({ kind: 'res', res: j.res, n: Math.floor(Number(goods.n)) }); }
  j.status = 'done'; j.taker = from; j.takerName = bareShip(fromName); const F = fleetState(); F.commend = F.commend || {}; F.commend[from] = (F.commend[from] || 0) + 1;
  fleetState().jobs = jobsOf().filter(x => x !== j);
  log('📋 Job done by the ' + j.takerName + ': ' + jobText(j) + '. We paid ' + giftText(j.pay) + '.', 'good'); return { ok: true, pay: j.pay, text: jobText(j) };
}
/* the taker's game: can we hand this in? (their job, as the poster shared it) */
function jobCanHandIn(j) {
  if (!j) return 'Unknown job.';
  if (j.kind === 'deliver') return (S.res[j.res] || 0) >= j.n ? '' : 'You need ' + j.n + ' ' + resLabel(j.res).toLowerCase() + ' aboard.';
  const sid = lidOf(j.sys);
  if (j.kind === 'chart') return S.map.visited.includes(sid) ? '' : 'Visit ' + (j.sysName || 'that system') + ' first.';
  if (j.kind === 'settle') return (S.colonies || []).some(c => c.sys === sid) ? '' : 'Found a colony at ' + (j.sysName || 'that system') + ' first.';
  return 'Unknown job.';
}
function jobHandOut(j) { const why = jobCanHandIn(j); if (why) return { why }; let goods = null; if (j.kind === 'deliver') { goods = { kind: 'res', res: j.res, n: j.n }; takeGift(goods); } return { goods }; }
function jobNote(t) { log(String(t).slice(0, 300), 'warn'); }
function jobTakenMark(pid, id, st) { const F = fleetState(); jobsOf(); if (st) F.taken[pid + ':' + id] = st; else delete F.taken[pid + ':' + id]; }

/* ---------- v0.81: every ark rolls its own crew. The manifest is a template: jobs, departments and the mix stay; names
   (by origin), ages, and a reshuffle of stats and skills come from this ark's seed. Same seed, same crew. ---------- */
function seedRng(str) { let a = hstr(String(str)) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function cultureOf(origin, r) { const N = D.crewNames; if (!N) return null; const c = N.origins[origin]; if (c && N.cultures[c]) return c; const ks = Object.keys(N.cultures); return ks[Math.floor(r() * ks.length)]; }
function rollable(p) { return p && /^S\d+$/.test(p.id) && p.state === 'asleep' && !p.wokeAt && !p.fleetFrom && !p.isCaptain; }
function rollCrew(ids) {
  const N = D.crewNames; if (!N) return 0; const set = new Set(ids.filter(id => rollable(S.people[id]))); if (!set.size) return 0;
  const pk = (r, a) => a[Math.floor(r() * a.length)], old = {};
  // families who share a surname keep sharing one; if someone in the family is already known, theirs stays
  const grp = {}, find = id => { while (grp[id] && grp[id] !== id) id = grp[id]; return id; };
  for (const id of set) { const p = S.people[id]; grp[id] = grp[id] || id;
    for (const f of p.family || []) { const q = S.people[f.id]; if (q && q.name && p.name && q.name.last === p.name.last) { grp[f.id] = grp[f.id] || f.id; grp[find(f.id)] = find(id); } } }
  const lastOf = {};
  for (const id of set) { const p = S.people[id], r = seedRng(S.seed + ':crew:' + id); old[id] = { first: p.name.first, last: p.name.last };
    const ck = cultureOf(p.origin, r), C = N.cultures[ck], patr = !!C.patronymic && N.origins[p.origin] === ck, firsts = p.gender === 'woman' ? C.woman : p.gender === 'man' ? C.man : C.man.concat(C.woman);
    const lasts = patr && p.gender === 'woman' && C.lastWoman ? C.lastWoman : C.last, g = find(id);
    if (!(g in lastOf)) { const known = Object.keys(grp).map(k => S.people[k]).find(q => q && find(q.id) === g && !set.has(q.id)); lastOf[g] = known ? known.name.last : pk(r, lasts); }
    const last = patr ? pk(seedRng(S.seed + ':ln:' + id), lasts) : lastOf[g];   // Icelandic surnames follow the parent's first name, so families don't share one
    let first = pk(r, firsts); if (first === last) first = pk(r, firsts);
    p.name = { first, last };
    if (!(p.family || []).some(f => /parent|child|son|daughter|mother|father/.test(f.rel || ''))) p.ageAtSleep = Math.max(18, Math.min(75, (p.ageAtSleep || 30) + Math.round((r() - 0.5) * 8)));
    const st = p.stats || {}, ks = Object.keys(st); for (let k = 1 + Math.floor(r() * 3); k > 0 && ks.length > 1; k--) { const a = pk(r, ks), b = pk(r, ks); if (a !== b && st[a] > 1 && st[b] < 6) { st[a]--; st[b]++; } }
    const sk = p.skills || {}, main = Object.keys(sk).sort((a, b) => sk[b] - sk[a])[0];
    for (const k in sk) { if (r() < (k === main ? 0.3 : 0.35)) sk[k] = Math.max(k === main ? Math.max(1, sk[k] - 1) : 0, Math.min(5, sk[k] + (r() < 0.5 ? -1 : 1))); if (!sk[k]) delete sk[k]; } }
  // a few files mention someone by first name
  for (const id in S.people) { const q = S.people[id]; if (typeof q.secret !== 'string' || !q.secret) continue; for (const k in old) if (old[k].first !== S.people[k].name.first) q.secret = q.secret.replace(new RegExp('\\b' + old[k].first + '\\b', 'g'), S.people[k].name.first); }
  return set.size;
}
/* ---------- v0.81: a one-time fix for arks that linked before crews were rolled: anyone known in both games with the
   same name gets first and last swapped on one side (a coin flip both games agree on). Remove once testers are past it. ---------- */
function knownNames() { return S.order.map(id => S.people[id]).filter(p => p && !['dead', 'departed'].includes(p.state) && !rollable(p)).slice(0, 200).map(p => p.name.first + ' ' + p.name.last); }
function swapName(p, why) { const was = p.name.first + ' ' + p.name.last; p.name = { first: p.name.last, last: p.name.first }; plog(p, 'Renamed when the arks linked (was ' + was + ')' + (why ? ': ' + why : '') + '.'); return was; }
function nameSwapOnce() {
  const F = fleetState(); if (!F.id) return 0; F.nmDone = F.nmDone || {}; let n = 0;
  const mine = S.order.map(id => S.people[id]).filter(p => p && !['dead', 'departed'].includes(p.state) && !rollable(p));
  if (!F.nmDone._self) { F.nmDone._self = 1; const by = {}; for (const p of mine) (by[p.name.first + ' ' + p.name.last] = by[p.name.first + ' ' + p.name.last] || []).push(p);
    for (const k in by) { const L = by[k]; if (L.length < 2) continue; const keep = L.find(p => !p.fleetFrom) || L[0]; for (const p of L) if (p !== keep && !p.isCaptain) { swapName(p, 'a twin from another ark'); n++; } } }
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || F.nmDone[m.id] || !m.info || !Array.isArray(m.info.nm)) continue;
    const theirs = new Set(m.info.nm.map(String)), pair = [F.id, m.id].sort();
    for (const p of mine) { if (p.isCaptain) continue; const key = p.name.first + ' ' + p.name.last; if (!theirs.has(key)) continue;
      if (pair[hstr(pair.join('|') + '|' + key) % 2] === F.id) { swapName(p, 'the ' + bareShip(m.ship) + ' has a ' + key + ' too'); n++; } }
    F.nmDone[m.id] = 1; }
  if (n) log('📇 ' + n + ' of our crew share a name with someone on a linked ark, so their first and last names were swapped. Their files note the old name.', 'info');
  return n;
}
/* what this ship tells the fleet each check-in */
function fleetInfo() {
  const h = here(), w = working(), trip = S.map.trip;
  const ps = S.papers || [], last = ps[ps.length - 1];
  return { day: Math.floor(S.t / DAY) + 1, awake: awake().length, asleep: sleepers().length, morale: w.length ? Math.round(w.reduce((a, p) => a + p.morale, 0) / w.length) : 0,
    here: trip ? (trip.stopped ? 'in deep space between ' + (sysOf(trip.from) || { name: '?' }).name + ' and ' + (sysOf(trip.to) || { name: '?' }).name : 'travelling to ' + (sysOf(trip.to) || { name: '?' }).name) : (h ? h.name : '?'), colonies: (S.colonies || []).length, headline: last ? String(last.headline).slice(0, 160) : '', ver: VERSION,
    seed: S.seed, loc: { p: !trip && S.map.at ? gidOf(S.map.at) : null, s: gidOf(trip ? trip.from : S.map.here), to: trip ? gidOf(trip.to) : null, k: trip ? Math.round(Math.min(1, (S.t - trip.start) / Math.max(1, trip.end - trip.start)) * 100) / 100 : 0 },
    vis: S.map.visited.filter(id => { const q = sysOf(id); return q && !q.br && id !== D.cluster.home.id; }).slice(0, 120).map(gidOf),
    cols: (S.colonies || []).slice(0, 30).map(c => ({ n: c.name, s: gidOf(c.sys), p: gidOf(c.planet), pop: colPop(c) })), jobs: jobsInfo(), gl: ledgerInfo(), wd: wantedInfo(), nm: knownNames(), relays: (S.relays || []).filter(r => r.done).map(r => gidOf(r.sys)), met: metInfo(), vk: villInfo(), rd: raidInfo(), pull: pullInfo(), nl: NPC() ? npcLifeInfo() : null, le: lifeEvInfo(), inc: incInfo(), stGuns: (S.fh && S.fh.myStGuns) || undefined, trails: (S.contracts || []).filter(c => c.type === 'track_raiders' && !c.from && S.t < c.until).slice(0, 10).map(c => ({ id: c.id, s: gidOf(c.sys), l: String(c.label).slice(0, 80), d: Math.round((c.until - S.t) / DAY * 10) / 10 })), guns: myGuns() };
}
/* ---------- the shared universe (v0.67): the home system is everyone's crossroads; a portal in its orbit leads
   to each linked friend's galaxy, rebuilt here from their galaxy number. Ids that leave this game get our branch code. ---------- */
const brCode = id => 'b' + hstr(String(id)).toString(36).slice(0, 6);
const myCode = () => (S.fh && S.fh.id ? brCode(S.fh.id) : S.station && S.station.code ? S.station.code : null);   // v0.112: a station speaks its founder's galaxy ids, so its traffic matches the fleet's
function gidOf(id) {   // our id → the id every game in the fleet uses
  const c = myCode(); if (!id || !c) return id;
  const sy = sysOf(id) || S.map.systems.find(q => q.planets.some(p => p.id === id));
  return !sy || sy.br || sy.id === D.cluster.home.id ? id : c + '_' + id;
}
function lidOf(g) { const c = myCode(); return c && typeof g === 'string' && g.indexOf(c + '_') === 0 ? g.slice(c.length + 1) : g; }
function fleetBranchOpen(code) { return !!(S.fh && (S.fh.members || []).some(m => m.status === 'active' && brCode(m.id) === code && m.id !== S.fh.id)); }
function fleetBranch(fid, seed, name) {   // add a friend's galaxy to our map (once), named for their ship
  const code = brCode(fid), have = S.map.systems.filter(q => q.br === code);
  if (have.length) { for (const q of have) q.brName = name; return false; }
  seed = Number(seed) >>> 0; const g = genClusterFor(seed), home = D.cluster.home.id;
  for (const sy of g.systems) { if (sy.id === home) continue;
    S.map.systems.push(Object.assign(sy, { id: code + '_' + sy.id, lid: sy.id, br: code, brName: name, known: 0, planets: sy.planets.map(p => Object.assign(p, { id: code + '_' + p.id, lid: p.id, seed })) })); }
  return true;
}
function fleetBranchPeoples(code, seed) {   // the peoples of a friend's galaxy, where their game put them
  const F = fleetState(); F.brPeople = F.brPeople || {}; if (F.brPeople[code] || !D.pp || !S.peoples || !S.map.systems.some(q => q.br === code)) return false;
  seed = Number(seed) >>> 0; const g = genClusterFor(seed), at = placePeoples(seed, g.systems, D.cluster.home.id);
  for (const pid in at) { const st = S.peoples[pid]; if (!st) continue;
    for (const lp of at[pid].worlds) { const id = code + '_' + lp, pl = planetById(id); if (pl) { pl.people = pid; if (!st.worlds.includes(id)) st.worlds.push(id); } }
    if (at[pid].base) { const b = code + '_' + at[pid].base; if (sysOf(b)) { st.bases = st.bases || []; if (!st.bases.includes(b)) st.bases.push(b); } } }
  F.brPeople[code] = true; return true;
}
function fleetBranches() {   // the galaxies on our map: ours, then each friend's
  const out = [{ code: '', name: 'Our galaxy', open: true }], seen = new Set();
  for (const q of S.map.systems) if (q.br && !seen.has(q.br)) { seen.add(q.br); out.push({ code: q.br, name: q.brName || 'A friend', open: true, live: fleetBranchOpen(q.br) }); }
  return out;
}
function chartedBy(id) { const F = S.fh; if (!F || !F.seen || !F.seen[id] || S.map.visited.includes(id)) return ''; return typeof F.seen[id] === 'string' ? F.seen[id] : 'a fleet ship'; }
function inBranch(sys, code) { const b = brOf(sys); return b === '*' || b === (code || ''); }
/* after each check-in: add new friends' galaxies, and learn what they've charted */
/* v0.93: raider trails are shared with the whole fleet; anyone can follow one up (and keeps what they recover) */
function myGuns() { const v = shipStats().val; return Math.round((v.defense || 0) + (v.armor || 0) * 0.5); }
function groupDefense() {   // v0.93: friends docked with us, and the station's guns, help fight raiders off
  const F = S.fh, G = FR() && FR().group;
  if (S.station && G && Array.isArray(S.allyGuns)) { const who = [], b = S.allyGuns.slice(0, G.maxAllies).reduce((a, x) => { who.push('the ' + String(x.name || 'a ship').slice(0, 40)); return a + Math.max(0, +x.guns || 0) * G.shipShare; }, 0); return { bonus: Math.min(G.cap, Math.round(b)), who }; }   // v0.94: ships docked at a station help defend it
  if (!F || !F.joined || !F.dock || !G || S.map.trip) return { bonus: 0, who: [] }; const at = F.dock.fid, who = []; let b = 0;
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || !m.info) continue; const d = m.info.dock || {};
    if ((d.with === at || m.id === at || d.with === F.id) && who.length < G.maxAllies) { b += (+m.info.guns || 0) * G.shipShare; who.push('the ' + bareShip(m.ship)); } }
  if (F.dock.station) { let sg = (F.myStGuns || {})[at] || 0; for (const m of F.members || []) if (m.info && m.info.stGuns && +m.info.stGuns[at] > sg) sg = +m.info.stGuns[at]; if (sg) { b += sg * G.stationShare; who.push('the ' + F.dock.ship + '’s guns'); } }
  return { bonus: Math.min(G.cap, Math.round(b)), who };
}
function sharedTrails() {
  const F = fleetState(); if (!F || !F.joined) return; S.trailSeen = S.trailSeen || {};
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || !m.info || !Array.isArray(m.info.trails)) continue;
    for (const t of m.info.trails.slice(0, 10)) { const key = m.id + ':' + t.id, sid = lidOf(String(t.s || '')); if (S.trailSeen[key] || !sysOf(sid) || !(+t.d > 0)) continue; S.trailSeen[key] = 1;
      const c = addContract({ type: 'track_raiders', sys: sid, from: m.id, label: String(t.l || 'Raiders').slice(0, 80) + ' (the ' + bareShip(m.ship) + '’s trail)', goods: { food: 30, metals: 30, parts: 10 }, until: S.t + Math.min(30, +t.d) * DAY });
      if (c) log('🎯 The ' + bareShip(m.ship) + ' shared a raider trail at ' + sysOf(sid).name + '. Anyone in the fleet can go after them: Space → Missions → Track the raiders.', 'alert'); } }
  const ks = Object.keys(S.trailSeen); if (ks.length > 200) for (const k of ks.slice(0, ks.length - 200)) delete S.trailSeen[k];
}
/* ---------- v0.97: intermingling. People from a docked ship, the station we're docked at, or a nearby colony come aboard as
   real visitors: they use our rooms, eat with us, make friends, argue and fall in love, under the same rules as the crew. ---------- */
function visitHours() { const h = hourNow(); return h >= 8 && h < 22; }
function guestsHere() { return S.map && S.map.trip ? [] : (S.guests || []).filter(id => S.people[id]) .filter(() => visitHours()); }
function mingleOn() { return !(S.cfg && S.cfg.switches && S.cfg.switches.intermingle === false); }
function setGuests(list, from) {   // list: snapshot people from another ship or station. Replaces that source's guests.
  if (!mingleOn()) list = []; S.guests = S.guests || []; const key = id => 'G:' + from + ':' + id, want = new Set((list || []).map(g => key(g.id)));
  for (const gid of S.guests.slice()) { const g = S.people[gid]; if (!g || (g.guest.from === from && !want.has(gid))) guestLeaves(gid); }
  if (S.bans) list = (list || []).filter(g0 => !banned(from, g0.id)); if (crewRel(from) <= -40) list = (list || []).filter((_, i) => i % 2 === 0);   // v0.102: banned people stay away; bad blood keeps some away
  for (const g0 of list || []) { const gid = key(g0.id); if (S.people[gid]) { S.people[gid].guest.seen = S.t; continue; }
    const g = { id: gid, name: Object.assign({}, g0.name), species: g0.species, look: g0.look, gender: g0.gender, ageY: g0.ageY != null ? g0.ageY : g0.ageAtSleep || 30, ageAtSleep: g0.ageAtSleep, bday: g0.bday,
      traits: Object.assign({}, g0.traits || {}), interests: Array.isArray(g0.interests) ? g0.interests.slice(0, 6) : [], famOf: g0.famOf, kid: g0.kid, skills: Object.assign({}, g0.skills || {}), stats: Object.assign({}, g0.stats || {}), exposure: g0.exposure, health: 100, morale: g0.morale || 60, state: 'active', shift: 'day', duty: null,
      needs: Object.assign({}, g0.needs || {}), guest: { ship: String(g0.ship || 'another ship').slice(0, 40), from, home: g0.id, at: S.t, seen: S.t }, rel: {} };
    S.people[gid] = g; S.guests.push(gid); lifeInit(g);
    for (const id of S.order) { const p = P(id); const c = p && p.contacts && p.contacts[gid]; if (c) { p.rel = p.rel || {}; p.rel[gid] = { a: c.a, f: c.f, r: c.r || 0 }; } }   // old friends pick up where they left off
  }
}
function guestLeaves(gid) {
  const g = S.people[gid]; S.guests = (S.guests || []).filter(x => x !== gid); if (!g) return;
  for (const id of S.order) { const p = P(id); if (!p || !p.rel || !p.rel[gid]) continue; const r = p.rel[gid];
    if (r.f >= 2 || Math.abs(r.a) >= 3 || r.r) { p.contacts = p.contacts || {}; p.contacts[gid] = { n: fullName(g), s: g.guest.ship, a: Math.round(r.a), f: Math.round(r.f), r: Math.round(r.r || 0), t: S.t, i: (g.interests || []).slice(0, 4) }; trimContacts(p); }
    delete p.rel[gid]; }
  delete S.people[gid];
}
function trimContacts(p) { const k = Object.keys(p.contacts || {}); if (k.length <= 40) return; k.sort((x, y) => (p.contacts[y].f + Math.abs(p.contacts[y].a)) - (p.contacts[x].f + Math.abs(p.contacts[x].a))); for (const x of k.slice(40)) delete p.contacts[x]; }
function colonyVisitors(cap) {   // colonists of the world we're orbiting come up for the day
  const day = Math.floor(S.t / DAY); if (!mingleOn() || !S.map || S.map.trip || S.map.hop) return 0; const col = (S.colonies || []).find(c => c.planet === S.map.at && !c.indep); if (!col) return 0;
  const cs = colonistsOf(col).filter(p => p.state === 'colony' && ageOf(p) >= 14).sort((a, b) => hstr(a.id + day) - hstr(b.id + day)).slice(0, Math.max(0, cap || 8));
  for (const p of colonistsOf(col)) if (p.visitDay && p.visitDay !== day) { p.visitDay = null; p.act = null; }
  for (const p of cs) { p.visitDay = day; lifeInit(p); } return cs.length;
}
function visitorsOnBoard() { const day = Math.floor(S.t / DAY); if (!visitHours()) return []; return guestsHere().concat(S.order.filter(id => { const p = P(id); return p && p.state === 'colony' && p.visitDay === day; })); }
function clearGuests(keepFrom) { for (const gid of (S.guests || []).slice()) { const g = S.people[gid]; if (!g) { guestLeaves(gid); continue; } if (/^(pub|ten|tm)/.test(g.guest.from)) continue; if (g.guest.from !== keepFrom) guestLeaves(gid); } }   // ships' visitors only: tenants, teams and the public stay
function minglingDay() {   // guests eat with us; friendships made today stick
  // v0.99: visitors' food, water and air now come out of the daily ledger (flows), where Ship status shows them
  for (const gid of (S.guests || []).slice()) { const g = S.people[gid]; if (g && S.t - (g.guest.seen || 0) > 2 * DAY) guestLeaves(gid); }   // nobody refreshed them: they've gone home
}
/* ---------- v0.97 tenants and charters: other peoples' companies lease space (shops in leased storefronts, shuttle lines at a
   visitor terminal, hired teams in contractor quarters, mining claims at colonies). Board refreshes weekly; better companies sign
   as standing grows. Deals: landlord (rent; trouble happens on its own), partner (less rent, a share, and requests you allow or
   veto: trouble only comes from what you allow), charter (teams work for you).
   v0.98: a relationship with every company, renegotiating and swapping, partner requests, staff who want to join the crew,
   teams guarding supply runs and freight (and based at colonies), and updates for the inbox. Nothing here expires on its own. */
const LSE = () => (D.lse && S.cfg.switches.leases !== false ? D.lse : null);
function lease() { if (!S.lease) S.lease = { standing: 10, board: [], boardDay: -99, list: [], nextId: 1 }; const Q = S.lease; Q.rel = Q.rel || {}; Q.reqs = Q.reqs || []; Q.lastReq = Q.lastReq || {}; return Q; }
function leaseCo(id) { return D.lse ? D.lse.companies.find(c => c.id === id) || null : null; }
function leaseActive() { return S.lease ? S.lease.list.filter(l => !l.ended) : []; }
function leaseById(id) { return S.lease ? S.lease.list.find(l => l.id === id) || null : null; }
function leaseRisk(l, k) { const c = leaseCo(l.co); return c && c.risk && c.risk[k] && l.deal !== 'partner' ? c.risk[k] : 0; }   // partners: trouble only through requests you allow
function leasePerk(k) { let v = 0; for (const l of leaseActive()) { const c = leaseCo(l.co); if (c && c.perks && c.perks[k] && l.away == null) v += c.perks[k]; } return v; }
function leaseTierCap() { const L = LSE(); if (!L) return 0; let t = 1; L.rules.tierAt.forEach((a, i) => { if (lease().standing >= a) t = i + 1; }); return t; }
function leaseBerthUse(uid) { let n = 0; for (const l of leaseActive()) if (l.ship && l.ship.berth === uid && !l.base) n += (D.ccls[l.ship.cls] || { size: 1 }).size; return n; }
function news(text, go) { S.news = S.news || []; S.newsN = (S.newsN || 0) + 1; S.news.push({ id: S.newsN, t: S.t, text, go: go || null }); if (S.news.length > 60) S.news.splice(0, S.news.length - 60); }
/* relationship: how much a company likes us. Pay on time, good jobs, fair rent, allowing requests and long leases raise it; late pay,
   vetoes, rent hikes, failed or brutal jobs, poaching their people and broken leases lower it. */
function coRel(co) { const Q = lease(); if (Q.rel[co] == null) { const c = leaseCo(co); return clamp(45 + (c ? c.rep * 5 : 0) + Math.floor(Q.standing / 10), 0, 100); } return Q.rel[co]; }
function coRelAdd(co, d) { const Q = lease(), v = clamp(coRel(co) + d, 0, 100); Q.rel[co] = Math.round(v * 10) / 10; return Q.rel[co]; }
function coRelWord(v) { return v >= 80 ? 'loyal' : v >= 60 ? 'friendly' : v >= 40 ? 'neutral' : v >= 20 ? 'wary' : 'hostile'; }
function leaseBoard(force) {   // weekly: a mix of kinds, weighted toward peoples who live nearby
  const L = LSE(); if (!L) return []; const Q = lease(), day = Math.floor(S.t / DAY); if (!force && day - Q.boardDay < L.rules.refreshDays) return Q.board;
  Q.boardDay = day; const rand = seedRng(S.seed + ':board:' + day), taken = new Set(leaseActive().map(l => l.co)), sys = S.map && S.map.systems && S.map.systems.find(x => x.id === S.map.here);
  const pool = D.lse.companies.filter(c => !taken.has(c.id) && coRel(c.id) >= 10).map(c => { let w = 1; for (const pid of c.people) { const st = S.peoples && S.peoples[pid]; if (st && sys && typeof nearBase === 'function' && nearBase(st, sys)) w += 2; } return [c, w * (c.tier <= leaseTierCap() ? 1 : 0.5)]; });
  const out = [], kinds = Object.keys(L.kinds);
  for (const k of kinds) { const ks = pool.filter(([c]) => c.kind === k && !out.includes(c.id)); if (!ks.length) continue; let t = rand() * ks.reduce((a, x) => a + x[1], 0); for (const [c, w] of ks) if ((t -= w) <= 0) { out.push(c.id); break; } }
  while (out.length < L.rules.boardSize) { const ks = pool.filter(([c]) => !out.includes(c.id)); if (!ks.length) break; let t = rand() * ks.reduce((a, x) => a + x[1], 0), got = null; for (const [c, w] of ks) if ((t -= w) <= 0) { got = c; break; } out.push((got || ks[ks.length - 1][0]).id); }
  Q.board = out; return out;
}
function leaseDeals(coId) { const c = leaseCo(coId); return !c ? [] : c.kind === 'team' ? ['charter'] : ['landlord', 'partner']; }
function leaseTerms(coId, deal, l) {   // l: an active lease, so renegotiated pay and rent count
  const L = LSE(), c = leaseCo(coId); if (!L || !c) return null; const T = L.tierCost[c.tier], d = L.deals[deal] || L.deals.landlord, pr = econ().price || 1, pay = l && l.pay || 1, rm = l && l.rentMul || 1;
  if (c.kind === 'team') { const job = Math.round(T.job * pr * pay); return { fee: Math.round(T.fee * pr), retainer: Math.round(T.retainer * pr * pay), job, guard: Math.round(job * (L.rules.guardShare || 0.5)) }; }
  return { fee: Math.round(T.fee * 0.5 * pr), rent: Math.round(T.rent * d.rent * pr * rm), share: d.share };
}
function leaseSpots(coId) {   // where this company could go: free rooms of the kind it needs, or colonies without a claim
  const L = LSE(), c = leaseCo(coId); if (!L || !c) return []; const used = new Set(leaseActive().map(l => l.room || l.col));
  if (c.kind === 'claim') return (S.colonies || []).filter(col => !col.indep && !used.has(col.id)).map(col => ({ id: col.id, label: col.name }));
  const need = L.kinds[c.kind].needs; return S.rooms.filter(r => r.type === need && r.built && !r.sealedIn && !used.has(r.uid)).map((r, i) => ({ id: r.uid, label: D.room[need].label + ' ' + (i + 1) }));
}
function leaseSpotsAll(coId) {   // v0.162: every room of the kind it needs, numbered the same way every time, with who's in it
  const L = LSE(), c = leaseCo(coId); if (!L || !c) return []; const act = leaseActive();
  if (c.kind === 'claim') return (S.colonies || []).filter(col => !col.indep).map(col => { const l = act.find(x => x.col === col.id), o = l && leaseCo(l.co); return { id: col.id, label: col.name, free: !l, who: o ? 'claimed by ' + o.name : 'no claim on it' }; });
  const need = L.kinds[c.kind].needs, rooms = S.rooms.filter(r => r.type === need && r.built);
  return rooms.map((r, i) => { const l = act.find(x => x.room === r.uid), o = l && leaseCo(l.co), biz = openBizIn(r), dk = (S.decks[r.deck || 0] || {}).name;
    const who = r.sealedIn ? 'sealed off' : o ? 'leased to ' + o.name : biz.length ? 'our ' + biz.map(b => b.name || 'business').join(', ') + ' trades here' : 'empty';
    return { id: r.uid, label: D.room[need].label + ' ' + (i + 1) + (dk ? ' (' + dk + ')' : ''), free: !l && !r.sealedIn, who }; }); }
function canLease(coId, deal, spot) {
  const L = LSE(), c = leaseCo(coId); if (!L) return 'Tenants and charters are switched off in Settings.'; if (!c) return 'Unknown company.';
  if (!leaseBoard().includes(coId)) return 'That offer is no longer on the board.'; const Q = lease();
  if ((Q.no || {})[coId] > Math.floor(S.t / DAY)) return 'The council turned this one down. Try again next week.';
  if (c.tier > leaseTierCap()) return c.name + ' only signs with ships of more standing (' + L.rules.tierAt[c.tier - 1] + ' needed, you have ' + Math.floor(Q.standing) + ').';
  if (coRel(coId) < 20) return c.name + ' won’t deal with you right now (they are ' + coRelWord(coRel(coId)) + ').';
  if (!leaseDeals(coId).includes(deal)) return 'Pick a deal.';
  const spots = leaseSpots(coId);
  if (!spots.length) return c.kind === 'claim' ? 'You need a colony without a claim on it.' : 'You need a free ' + D.room[L.kinds[c.kind].needs].label + '.';
  if (spot != null && !spots.some(x => x.id === spot)) return 'Pick where they go.';
  const t = leaseTerms(coId, deal);
  if (c.kind === 'team') { if (econ().treasury < t.fee) return 'The signing fee is ' + t.fee + ' and the treasury has ' + Math.floor(econ().treasury) + '.';
    if (c.craft && !freeBerth((D.ccls[c.craft] || { size: 1 }).size)) return 'They bring their own ' + c.craft + ': you need a free berth in a ' + D.room.hangar.label + ' or ' + D.room.docking_bay.label + '.'; }
  return '';
}
function leaseFolk(pids, n, tag) { const out = []; for (let k = 0; k < n; k++) { const pid = pids[k % pids.length]; if (!D.ppl[pid]) continue; const v = makeVolunteer(pid); v.id = tag + k; v.job = ri(15, 95); out.push(v); } return out; }
function signLease(coId, deal, spot) {
  const why = canLease(coId, deal, spot); if (why) return why; const L = LSE(), c = leaseCo(coId), Q = lease(), t = leaseTerms(coId, deal), day = Math.floor(S.t / DAY), G = econ();
  if (S.station && CO()) {   // a station's council votes on who moves in
    const K = council(), yes = clamp(0.65 + c.rep * 0.15 - (K.grievance || 0) / 150, 0.1, 0.95), r = rand(), n = 7, ay = Math.round(n * (r < yes ? Math.max(yes, 0.57) : Math.min(yes, 0.43)));
    if (r >= yes) { Q.no = Q.no || {}; Q.no[coId] = day + 7; log('The council voted down the ' + c.name + ' lease, ' + ay + ' to ' + (n - ay) + '.', 'bad'); news('The council voted down the ' + c.name + ' lease, ' + ay + ' to ' + (n - ay) + '.'); return 'The council voted it down, ' + ay + ' to ' + (n - ay) + '.'; }
    log('The council approved the ' + c.name + ' lease, ' + ay + ' to ' + (n - ay) + '.', 'good'); news('The council approved the ' + c.name + ' lease, ' + ay + ' to ' + (n - ay) + '.'); }
  const sp = spot != null ? spot : leaseSpots(coId)[0].id, l = { id: Q.nextId++, co: c.id, kind: c.kind, deal, since: day, owed: 0, xp: 0, lvl: 1, jobs: 0, away: null, taken: 0, pay: 1, rentMul: 1, nf: 0 };
  if (Q.rel[c.id] == null) Q.rel[c.id] = coRel(c.id);
  if (c.kind === 'claim') { l.col = sp; l.left = 100; } else l.room = sp;
  if (c.kind === 'team') { G.treasury -= t.fee; l.members = leaseFolk(c.people, c.size, 'L' + l.id + 'm'); l.nf = c.size; if (c.craft) { const b = freeBerth((D.ccls[c.craft] || { size: 1 }).size); l.ship = { cls: c.craft, berth: b.uid, colors: c.colors }; } }
  else { G.treasury += t.fee; l.staff = c.kind === 'claim' ? [] : leaseFolk(c.people, c.tier, 'L' + l.id + 's'); l.nf = l.staff.length; if (c.kind === 'shuttle') l.ship = { cls: 'shuttle', at: sp, colors: c.colors }; }
  Q.list.push(l); Q.board = Q.board.filter(x => x !== coId); Q.standing = Math.min(100, Q.standing + 2);
  const where = c.kind === 'claim' ? 'a claim at ' + ((colonyById(sp) || {}).name || 'the colony') : 'the ' + D.room[L.kinds[c.kind].needs].label.toLowerCase();
  log(c.name + ' signed on (' + L.deals[deal].label.toLowerCase() + ') and moved into ' + where + '.', 'good');
  story(c.name + ' moved into ' + where + '. ' + c.blurb, [], 'ship'); leaseGuests(); return '';
}
function endLease(id, why) {
  const l = leaseById(id); if (!l || l.ended) return 'Not active.'; if (l.away != null && !why) return 'They are out on a job.'; const c = leaseCo(l.co), Q = lease(), day = Math.floor(S.t / DAY);
  l.ended = day; l.endWhy = why || 'ended'; if (!why && day - l.since < (D.lse.rules.cancelDays || 14)) { Q.standing = Math.max(0, Q.standing - 5); coRelAdd(l.co, -8); }
  Q.reqs = Q.reqs.filter(r => r.lid !== l.id);
  setGuests([], 'ten' + l.id); setGuests([], 'tm' + l.id); setGuests([], 'ten' + l.id + 'f'); if ((l.fam || []).length) story((c ? c.name : 'A tenant') + '’s families packed up and left with them.', [], 'ship');
  if (!why) log('You ended the lease with ' + (c ? c.name : 'a company') + '.', 'info');
  else if (why !== 'swapped') news((c ? c.name : 'A company') + (why === 'quit' ? ' quit.' : why === 'tapped' ? ' tapped out its claim and moved on.' : why === 'lost' ? ' was lost.' : ' left.'), { tab: 'crew', sub: 'economy' });
  return '';
}
/* renegotiating: what you offer against how much they like you. The odds are shown before you try. */
function renegOdds(id, mul) {
  const l = leaseById(id); if (!l || l.ended) return 0; const v = coRel(l.co);
  if (l.kind === 'team') { const cur = l.pay || 1; if (mul >= cur) return 100; return Math.round(clamp((v - 30) / 60 - (cur - mul) * 2, 0, 0.95) * 100); }
  const cur = l.rentMul || 1; if (mul <= cur) return 100; return Math.round(clamp((v - 20) / 70 - (mul - cur) * 1.5, 0, 0.95) * 100);
}
function renegotiate(id, mul) {
  const l = leaseById(id); if (!l || l.ended) return 'Not active.'; if (l.kind === 'claim' && mul == null) return 'Pick a new rent.'; const c = leaseCo(l.co);
  mul = Math.round(clamp(+mul || 1, 0.5, 2) * 100) / 100; const team = l.kind === 'team', cur = team ? (l.pay || 1) : (l.rentMul || 1); if (mul === cur) return 'That’s what you have now.';
  const odds = renegOdds(id, mul), ok = odds >= 100 || rand() * 100 < odds;
  if (!ok) { coRelAdd(l.co, -2); const leave = !team && coRel(l.co) < 25; log(c.name + ' turned down the new ' + (team ? 'pay' : 'rent') + '.' + (leave ? ' They say one more squeeze and they’re gone.' : ''), 'bad'); return c.name + ' said no.' + (leave ? ' They’re close to leaving.' : ''); }
  if (team) { l.pay = mul; coRelAdd(l.co, mul > cur ? 4 + (mul - cur) * 10 : -3 - (cur - mul) * 10); }
  else { l.rentMul = mul; coRelAdd(l.co, mul < cur ? 3 + (cur - mul) * 10 : -3 - (mul - cur) * 10); }
  log(c.name + ' agreed: ' + (team ? 'pay' : 'rent') + ' is now ' + Math.round(mul * 100) + '% of their usual.', 'good'); return '';
}
function swapLease(oldId, coId, deal) {   // let one go and sign another into the same place in one step
  const l = leaseById(oldId); if (!l || l.ended) return 'Not active.'; if (l.away != null) return 'They are out on a job.'; const c = leaseCo(coId); if (!c) return 'Unknown company.';
  if (c.kind !== l.kind) return 'Swap for the same kind of company.'; const spot = l.room || l.col, oldCo = leaseCo(l.co);
  l.ended = Math.floor(S.t / DAY); const why = canLease(coId, deal, spot); l.ended = null; if (why) return why;
  const happy = coRel(l.co) >= 60; endLease(l.id, 'swapped'); coRelAdd(l.co, happy ? -2 : -5);
  const e = signLease(coId, deal, spot); if (e) { l.ended = null; l.endWhy = null; leaseGuests(); return e; }
  log((oldCo ? oldCo.name : 'The old tenant') + ' moved out' + (happy ? ' on good terms' : '') + ' and ' + c.name + ' moved in.', 'info'); return '';
}
function leaseTraffic() {   // public visitors a day through the terminal
  const L = LSE(); if (!L) return 0; const n = S.rooms.filter(r => r.type === 'visitor_terminal' && r.built && !r.sealedIn).length; if (!n) return 0;
  if (S.map && (S.map.trip || S.map.hop)) return 0;   // nobody can reach us between worlds
  const Q = lease(), kinds = new Set(leaseActive().filter(l => l.kind === 'concession').map(l => (leaseCo(l.co) || {}).biz)), extra = Q.extra && Q.extra.until >= Math.floor(S.t / DAY) ? Q.extra.n : 0;
  return Math.round(L.rules.terminalTraffic * n + leasePerk('traffic') + kinds.size * L.rules.uniqueBonus + extra);
}
function leaseGuests() {   // tenants' staff, hired teams and the public, as real people walking our decks
  const L = LSE();
  for (const l of S.lease ? S.lease.list : []) { const on = L && !l.ended; { const c = leaseCo(l.co); setGuests(on && c && l.kind === 'concession' ? tenantFamilies(l, c).map(g => Object.assign({ ship: c.name }, g)) : [], 'ten' + l.id + 'f'); } setGuests(on && l.staff ? l.staff.map(g => Object.assign({ ship: (leaseCo(l.co) || {}).name }, g)) : [], 'ten' + l.id); setGuests(on && l.members && l.away == null && !l.base ? l.members.map(g => Object.assign({ ship: (leaseCo(l.co) || {}).name }, g)) : [], 'tm' + l.id); }
  const tr = L ? leaseTraffic() : 0, day = Math.floor(S.t / DAY), cap = Math.min(tr, S.visitCap != null ? S.visitCap : 8), pids = Object.keys(D.ppl || {}).filter(id => D.ppl[id].crew && D.ppl[id].family !== 'human' || id === 'poignant');
  const pub = []; if (cap > 0 && pids.length) for (let k = 0; k < cap; k++) { const v = makeVolunteer(pids[hstr(day + ':' + k) % pids.length]); v.id = 'd' + day + 'v' + k; v.ship = 'the visitor terminal'; pub.push(v); }
  setGuests(pub, 'pub');
}
function leaseDay() {
  const L = LSE(); if (!L) { if (S.lease) leaseGuests(); return; }
  const Q = lease(), day = Math.floor(S.t / DAY), G = econ(), pr = G.price || 1, R = L.rules, act = leaseActive(); leaseBoard();
  Q.standing = Math.min(100, Q.standing + R.standingPerDay + 0.1 * act.filter(l => l.owed === 0).length);
  const tr = leaseTraffic(), awake = S.order.filter(id => P(id) && P(id).state === 'active').length; let inc = 0;
  if (tr) { inc += Math.round(tr * R.visitorFee * pr); }
  const shops = act.filter(l => l.kind === 'concession'), takeEach = shops.length ? (awake * R.crewSpend + tr * R.spendPerVisitor) * (1 + leasePerk('spend')) / shops.length : 0;
  for (const l of act) { const c = leaseCo(l.co); if (!c) continue; const t = leaseTerms(l.co, l.deal, l);
    if (day - l.since > 0 && (day - l.since) % 30 === 0 && l.owed === 0) coRelAdd(l.co, 1);   // a long, steady lease
    if (l.kind === 'concession') { const take = takeEach * (0.7 + 0.15 * c.tier) * pr; l.today = Math.round(t.rent + take * t.share); inc += l.today; if ((l.rentMul || 1) > 1.2 && rand() < 0.1) coRelAdd(l.co, -1); }
    else if (l.kind === 'shuttle') { const flew = lineRun(l, day - 1) && !lineRaided(l, day - 1) ? 1 : 0, fares = (c.perks.traffic || 0) * R.visitorFee * 2 * pr * (tr ? 1 : 0) * flew; l.today = Math.round(t.rent + fares * t.share + (l.bookFees || 0)); l.bookFees = 0; inc += l.today; l.flown = (l.flown || 0) + flew; }   // v0.122: fares only for runs flown
    else if (l.kind === 'claim') { const col = colonyById(l.col); if (!col || col.indep) { endLease(l.id, 'lost'); continue; }
      const rush = l.rush && l.rush >= day ? 2 : 1; let roy = Math.max(1, Math.round((c.rate || 5) * (l.left / 100) * rush)); const res = c.perks.royalty, k = col.res && col.res[res] != null ? res : 'metals';
      const pRisk = c.risk && c.risk.problems ? c.risk.problems * (l.deal === 'partner' ? (rush > 1 ? 2 : 0) : rush) : 0;
      if (pRisk && rand() < pRisk) { roy = 0; const what = rand() < 0.5 ? 'a cave-in' : 'a strike'; col.loyalty = clamp(col.loyalty - 2, 0, 100); story(c.name + ' had ' + what + ' at ' + col.name + '. No royalties today.', [], 'colony'); news(c.name + ' had ' + what + ' at ' + col.name + '.', { tab: 'missions', sub: 'colonies', colony: col.id }); }
      col.res = col.res || {}; col.res[k] = (col.res[k] || 0) + roy; l.taken += roy; l.today = Math.round(t.rent);
      if (c.risk && c.risk.loyalty && (l.deal !== 'partner' || rush > 1)) col.loyalty = clamp(col.loyalty + c.risk.loyalty, 0, 100);
      l.left = Math.max(0, l.left - (c.deplete || 1) * rush); inc += l.today;
      if (l.left <= 0) { endLease(l.id, 'tapped'); log(c.name + ' tapped out its claim at ' + col.name + ' and moved on.', 'info'); continue; } }
    else if (l.kind === 'team') { if (l.away != null && typeof l.away === 'number' && !(S.missions || []).some(m => m.uid === l.away && !m.done)) l.away = null;
      if ((day - l.since) % 7 === 6) { if (G.treasury >= t.retainer) { G.treasury -= t.retainer; l.owed = 0; coRelAdd(l.co, 1); } else { l.owed++; coRelAdd(l.co, -R.retainerLate); log(c.name + ' were not paid their retainer.', 'bad'); } }
      if (coRel(l.co) <= 5 && l.away == null) { endLease(l.id, 'quit'); log(c.name + ' quit: unpaid and unhappy.', 'bad'); story(c.name + ' packed up and left' + (l.ship ? ' in their ' + l.ship.cls : '') + '.', [], 'ship'); continue; } }
    for (const k of ['envy', 'escape', 'smell', 'theft', 'defect', 'brawl', 'bad_batch', 'incident', 'smuggle']) if (leaseRisk(l, k) && rand() < leaseRisk(l, k)) leaseTrouble(l, c, k);
    leaseAsk(l, c, day);
    leaseJoin(l, c, day);
  }
  G.treasury += inc; Q.lastIncome = inc;
  // perks
  const ppl = S.order.map(P).filter(p => p && p.state === 'active'), mood = Math.min(6, leasePerk('mood') + leasePerk('pets') + leasePerk('learn') * 5);
  if (mood) for (const p of ppl) moodlet(p, 'Shops and services aboard', Math.round(mood), 2);
  if (leasePerk('heal')) for (const p of ppl) if (p.health < 100) p.health = Math.min(100, p.health + leasePerk('heal') * 10);
  if (leasePerk('food') && S.res.food != null) S.res.food += Math.round(ppl.length * leasePerk('food') * 10) / 10;
  if (leasePerk('pawn')) G.treasury += Math.round(15 * leasePerk('pawn') * pr);
  if (leasePerk('repair')) for (const c of S.fleet || []) if (c.cond < 100) c.cond = Math.min(100, c.cond + leasePerk('repair') * 10);
  if (tr && rand() < Math.max(0, R.incidentBase + tr * R.securityPerTraffic / 100 - S.order.filter(id => P(id) && P(id).duty && /secur|guard|patrol/.test(P(id).duty)).length * 0.02)) {
    const k = rand(); if (k < 0.4) { const n = Math.round(40 * pr); G.treasury -= n; story('A visitor walked off with ' + n + ' credits from the terminal.', [], 'crime'); }
    else if (k < 0.8) { const p = ppl[Math.floor(rand() * ppl.length)]; if (p) { p.health = Math.max(20, p.health - 8); story(fullName(p) + ' got into a scuffle with a visitor at the terminal.', [p.id], 'crime'); } }
    else story('Someone sprayed glyphs all over the visitor terminal. Security is looking into it.', [], 'crime'); }
  if (S.station && CO()) { const K = council(); for (const l of act) { const c = leaseCo(l.co); if (c) K.grievance = Math.max(0, (K.grievance || 0) + (c.rep < 0 ? 0.2 : c.rep > 0 ? -0.05 : 0)); } }
  leaseGuests();
}
function leaseTrouble(l, c, k, allowed) {
  const ppl = S.order.map(P).filter(p => p && p.state === 'active'), one = () => ppl[Math.floor(rand() * ppl.length)], G = econ(), tail = allowed ? ' (you allowed it)' : '';
  if (k === 'envy') { for (let i = 0; i < 3; i++) { const p = one(); if (p) moodlet(p, "Can't afford " + c.name, -2, 3); } if (allowed) news('Crew are grumbling about ' + c.name + '’s members-only sale.'); }
  else if (k === 'escape') { for (const p of ppl) moodlet(p, 'Something got loose from ' + c.name, -2, 1); story('Something escaped from ' + c.name + tail + '. It was caught in a vent two decks down. Probably.', [], 'ship'); news('Something escaped from ' + c.name + '.'); }
  else if (k === 'smell') { for (const p of ppl) moodlet(p, 'The smell from ' + c.name, -1, 1); }
  else if (k === 'theft') { const n = Math.round(25 * (G.price || 1)); G.treasury -= n; story('Something went missing near ' + c.name + tail + '. ' + n + ' credits, to be exact.', [], 'crime'); }
  else if (k === 'defect') { const p = one(); if (p) { p.health = Math.max(30, p.health - 6); story(fullName(p) + ' had a bad reaction to a part from ' + c.name + tail + '.', [p.id], 'life'); } }
  else if (k === 'brawl' || k === 'bad_batch') { const p = one(); if (p) { p.health = Math.max(30, p.health - 8); story(fullName(p) + (k === 'brawl' ? ' got hurt in a brawl at ' : ' got sick from something at ') + c.name + tail + '.', [p.id], 'life'); } }
  else if (k === 'incident') story(c.name + ' had a rough landing at the terminal' + tail + '. Nobody hurt; lots of shouting.', [], 'ship');
  else if (k === 'smuggle') { const n = Math.round(80 * (G.price || 1) * (allowed ? 2 : 1)); G.treasury -= n; story('Inspectors came asking about ' + c.name + '\'s cargo' + tail + '. The fine was ' + n + ' credits.', [], 'crime'); news('Inspectors fined us ' + n + ' credits over ' + c.name + '’s cargo.'); }
}
/* partner requests (vetoes) and other things that need the captain. They wait until answered. */
function leaseReqs() { return S.lease ? (S.lease.reqs || []) : []; }
function reqPlace(l) { return l.col ? 'col:' + l.col : 'ship'; }
function leaseAsk(l, c, day) {
  const L = D.lse, Q = lease(), R = L.rules; if (l.deal !== 'partner' || !L.asks || S.hazard) return; const place = reqPlace(l);
  if (Q.reqs.some(r => r.lid === l.id) || day - (Q.lastReq[place] != null ? Q.lastReq[place] : -99) < R.askGapDays) return;
  const keys = Object.keys(c.risk || {}).filter(k => L.asks[k]); if (!keys.length || rand() >= R.askChance) return;
  const k = keys[Math.floor(rand() * keys.length)], A = L.asks[k], col = l.col && colonyById(l.col);
  Q.nextReq = (Q.nextReq || 0) + 1; Q.reqs.push({ id: Q.nextReq, kind: 'veto', key: k, lid: l.id, co: l.co, place, made: day, text: A.text.replace('{co}', c.name).replace('{where}', col ? col.name : 'the claim') }); Q.lastReq[place] = day;
}
function leaseJoin(l, c, day) {   // a tenant's worker or team member, close to our crew and unhappy in their job, asks to join us
  const R = D.lse.rules, Q = lease(), folk = l.kind === 'team' ? (l.away == null && !l.base ? l.members : []) : (l.staff || []); if (!folk || !folk.length || !mingleOn()) return;
  if (Q.reqs.some(r => r.kind === 'join') || day - (Q.lastJoin != null ? Q.lastJoin : -99) < R.joinGapDays) return;
  for (const s of folk) { if (coRel(l.co) < 40 && s.job > 10) s.job -= 0.5; }
  for (const s of folk) { if ((s.job || 50) >= 45) continue; const gid = 'G:' + (l.kind === 'team' ? 'tm' : 'ten') + l.id + ':' + s.id;
    const bond = S.order.map(P).find(p => p && p.state === 'active' && p.rel && p.rel[gid] && ((p.rel[gid].f >= 40 && p.rel[gid].a >= 40) || p.rel[gid].r >= 20 || (p.farLove && p.farLove.id === gid))); if (!bond || rand() >= R.joinChance) continue;
    const love = bond.farLove && bond.farLove.id === gid || (bond.rel[gid].r || 0) >= 20;
    Q.nextReq = (Q.nextReq || 0) + 1; Q.reqs.push({ id: Q.nextReq, kind: 'join', lid: l.id, co: l.co, place: 'ship', made: day, gid, sid: s.id, who: s.name.first + ' ' + s.name.last, bond: bond.id,
      text: s.name.first + ' ' + s.name.last + ' of ' + c.name + ' wants to leave the company and join our crew' + (love ? ', to be with ' : '. They’re close to ') + fullName(bond) + '.' }); Q.lastJoin = day; return; }
}
function teamRaiseAsk(l, c) {
  const Q = lease(); if (Q.reqs.some(r => r.lid === l.id && r.kind === 'raise') || coRel(l.co) >= 90 || (l.pay || 1) >= 1 + 0.1 * (l.lvl - 1)) return;
  const want = Math.round(((l.pay || 1) + 0.15) * 100) / 100; Q.nextReq = (Q.nextReq || 0) + 1;
  Q.reqs.push({ id: Q.nextReq, kind: 'raise', lid: l.id, co: l.co, place: 'ship', made: Math.floor(S.t / DAY), want, text: c.name + ' are getting good (level ' + l.lvl + ') and ask for a raise to ' + Math.round(want * 100) + '% of their usual pay.' });
}
function answerReq(id, yes) {
  const Q = lease(), r = Q.reqs.find(x => x.id === id); if (!r) return 'That has already been answered.'; const l = leaseById(r.lid), c = leaseCo(r.co); Q.reqs = Q.reqs.filter(x => x !== r);
  if (!l || l.ended || !c) return '';
  if (r.kind === 'veto') { const A = D.lse.asks[r.key];
    if (!yes) { coRelAdd(l.co, -3); log('You vetoed ' + c.name + '’s plan.', 'info'); return ''; }
    coRelAdd(l.co, 4); const al = A.allow || {}, G = econ(), pr = G.price || 1, got = [];
    if (al.credits) { const n = Math.round(al.credits * pr); G.treasury += n; got.push(n + ' credits'); }
    if (al.mood) { for (const p of S.order.map(P).filter(p => p && p.state === 'active')) moodlet(p, c.name + '’s big event', al.mood, 2); got.push('a morale boost'); }
    if (al.traffic) { Q.extra = { n: al.traffic, until: Math.floor(S.t / DAY) + 3 }; got.push('more visitors for a few days'); }
    if (al.parts) { S.res.parts = (S.res.parts || 0) + al.parts; got.push(al.parts + ' parts'); }
    if (al.food) { S.res.food = (S.res.food || 0) + al.food; got.push(al.food + ' food'); }
    if (al.rush) { l.rush = Math.floor(S.t / DAY) + al.rush; got.push('double royalties for a week (and double the risk)'); }
    log('You allowed ' + c.name + '’s plan' + (got.length ? ': ' + got.join(', ') : '') + '.', 'good');
    if (A.risk && rand() < A.risk) leaseTrouble(l, c, r.key, true); return ''; }
  if (r.kind === 'raise') { if (yes) { l.pay = r.want; coRelAdd(l.co, 5); log(c.name + ' got their raise.', 'good'); } else { coRelAdd(l.co, -6); log('You turned down ' + c.name + '’s raise.', 'info'); } return ''; }
  if (r.kind === 'join') { if (!yes) { log(r.who + ' stays with ' + c.name + '.', 'info'); return ''; } return joinFromTenant(l, c, r); }
  return '';
}
function joinFromTenant(l, c, r) {
  const list = l.kind === 'team' ? l.members : l.staff, i = (list || []).findIndex(s => s.id === r.sid); if (i < 0) return 'They are no longer here.'; const s = list[i], g = S.people[r.gid];
  const id = 'x' + S.uid++, p = S.people[id] = Object.assign(JSON.parse(JSON.stringify(s)), { id, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: g ? g.health : 90, morale: 70, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), origin: c.name + ' (' + (D.ppl[s.species] ? D.ppl[s.species].name : 'another people') + ')' });
  delete p.ship; delete p.job; S.order.push(id); lifeInit(p);
  if (g) { p.rel = g.rel || {}; for (const q of S.order.map(P)) { if (!q || !q.rel || !q.rel[r.gid]) continue; q.rel[id] = q.rel[r.gid]; delete q.rel[r.gid]; if (q.farLove && q.farLove.id === r.gid) delete q.farLove; if (q.contacts) delete q.contacts[r.gid]; } delete S.people[r.gid]; S.guests = (S.guests || []).filter(x => x !== r.gid); }
  list.splice(i, 1); if (l.kind !== 'team') { const nv = leaseFolk(c.people, 1, 'L' + l.id + 's' + (l.nf++)); if (nv[0]) { nv[0].id = 'L' + l.id + 's' + (l.nf - 1); list.push(nv[0]); } }
  coRelAdd(l.co, -8); log(fullName(p) + ' left ' + c.name + ' and joined the crew.', 'good'); story(fullName(p) + ' quit ' + c.name + ' to join our crew' + (r.bond && P(r.bond) ? ', to be near ' + fullName(P(r.bond)) : '') + '.', [id], 'life');
  news(fullName(p) + ' left ' + c.name + ' and joined our crew.', { tab: 'crew' }); leaseGuests(); return '';
}
/* hired teams: missions (from the Gale) and guarding flights (from the Gale or the colony they're based at) */
function hireTeams() { return leaseActive().filter(l => l.kind === 'team'); }
const TEAMSTAT = { security: 'combat', marksmanship: 'combat', piloting: 'piloting', navigation: 'piloting', astrogation: 'piloting', eva: 'discipline', survival: 'tactics', medicine: 'medical', xenobiology: 'medical', animal_care: 'medical', comms: 'stealth', diplomacy: 'discipline', logistics: 'tactics', repair: 'discipline', mining: 'discipline', geology: 'stealth', research: 'stealth' };
function teamOdds(lid, type) {
  const l = leaseById(lid), c = l && leaseCo(l.co), def = D.mission[type]; if (!l || !c || !def) return 0; const R = D.lse.rules;
  const sk = (def.skills || []).map(s => c.stats[TEAMSTAT[s] || 'tactics'] || 0), avg = sk.length ? sk.reduce((a, b) => a + b, 0) / sk.length : c.stats.tactics;
  return Math.round(Math.min(R.teamOddsCap, avg * R.teamOdds * (1 + 0.1 * (l.lvl - 1)) * (l.members && c.size ? Math.max(0.4, l.members.length / c.size) : 1)));
}
function teamGuardPower(lid) { const l = leaseById(lid), c = l && leaseCo(l.co); if (!c || !l.members) return 0; const frac = c.size ? Math.max(0.4, l.members.length / c.size) : 1;
  return Math.round((c.stats.combat / 8 + c.stats.tactics / 16 + ({ gunship: 8, freighter: 4, shuttle: 2 }[c.craft] || 0)) * frac * (1 + 0.1 * (l.lvl - 1))); }
function teamBusy(l) { const c = leaseCo(l.co), w = l.away;
  if (w == null) return ''; if (typeof w === 'number') return 'out on a mission'; if (/^run:/.test(w)) return 'guarding a supply run'; if (/^fr:/.test(w)) return 'guarding a freight flight'; return 'busy'; }
function teamReady(lid, odds, mode, colId) {   // mode: 'mission' (from the Gale) or 'guard' (a flight from the Gale, or from colId)
  const l = leaseById(lid), c = l && leaseCo(l.co); if (!l || l.ended || !c) return 'That team is not with you.'; if (l.away != null) return c.name + ' are ' + teamBusy(l) + '.';
  const base = l.base ? colonyById(l.base) : null;
  if ((mode || 'mission') === 'mission' && l.base) return c.name + ' are based at ' + (base ? base.name : 'a colony') + '.';
  if (mode === 'guard' && (l.base || null) !== (colId || null)) return c.name + ' are ' + (l.base ? 'based at ' + (base ? base.name : 'a colony') : 'aboard the Gale') + ', not where this flight leaves from.';
  if (!l.members || !l.members.length) return c.name + ' have nobody left fit to go.';
  if (l.owed) return c.name + ' won\'t work until they\'re paid what they\'re owed.';
  const t = leaseTerms(l.co, l.deal, l), fee = mode === 'guard' ? t.guard : t.job; if (econ().treasury < fee) return 'Their fee is ' + fee + ' and the treasury has ' + Math.floor(econ().treasury) + '.';
  if (odds != null && odds < 35 && coRel(l.co) < 75) return c.name + ' turned it down: odds of ' + odds + '% are too poor for them.';
  return '';
}
function setTeamBase(lid, colId) {   // base a team at a colony with a contractor post, or bring it home (null)
  const l = leaseById(lid), c = l && leaseCo(l.co); if (!l || l.ended || l.kind !== 'team') return 'That team is not with you.'; if (l.away != null) return c.name + ' are ' + teamBusy(l) + '.';
  if (colId) { const col = colonyById(colId); if (!col) return 'Pick a colony.'; if (!col.buildings.some(b => b.built && b.type === 'contractor_post')) return col.name + ' needs a ' + ((D.col.buildings.find(b => b.id === 'contractor_post') || {}).label || 'Contractor post') + ' first.';
    if (leaseActive().some(x => x !== l && x.base === colId)) return 'Another team is already based at ' + col.name + '.'; l.base = colId; log(c.name + ' are now based at ' + col.name + '.', 'info'); }
  else { l.base = null; log(c.name + ' are back aboard the Gale.', 'info'); }
  leaseGuests(); return '';
}
function teamOut(lid, tag) { const l = leaseById(lid); if (!l) return; const t = leaseTerms(l.co, l.deal, l); econ().treasury -= /^(run|fr):/.test(tag) ? t.guard : t.job; l.away = tag; setGuests([], 'tm' + l.id); }
function guardDone(lid, lost) {
  const l = leaseById(lid), c = l && leaseCo(l.co); if (!l || !c) return; l.away = null; l.jobs++;
  if (lost) { const n = l.members.length; l.members = []; story('All ' + n + ' of ' + c.name + ' were lost with the flight they were guarding.', [], 'death'); news(c.name + ' were lost guarding a flight.', { tab: 'crew', sub: 'economy' }); endLease(l.id, 'lost'); return; }
  l.xp += D.lse.rules.xpPerJob; const lv = l.lvl; l.lvl = Math.min(D.lse.rules.maxLevel, 1 + Math.floor(l.xp / D.lse.rules.levelEvery)); coRelAdd(l.co, 1); if (l.lvl > lv) teamRaiseAsk(l, c); leaseGuests();
}
function guardFight(lid, won) {   // raiders hit a flight a team was guarding
  const l = leaseById(lid), c = l && leaseCo(l.co); if (!l || !c) return;
  if (won) { l.xp += 1; coRelAdd(l.co, 2); news(c.name + ' helped drive off raiders.', { tab: 'crew', sub: 'economy' }); }
  else if (l.members.length && rand() < 0.4) { const g = l.members[Math.floor(rand() * l.members.length)]; coRelAdd(l.co, -2); story(g.name.first + ' ' + g.name.last + ' of ' + c.name + ' was hurt fighting raiders.', [], 'life'); news(g.name.first + ' ' + g.name.last + ' of ' + c.name + ' was hurt fighting raiders.'); }
}
function teamJobDone(m, result, disaster) {
  const l = m.hire != null && leaseById(m.hire); if (!l) return; const c = leaseCo(l.co), R = D.lse.rules; l.away = null; l.jobs++;
  if (result !== 'failure') { l.xp += R.xpPerJob + (result === 'great' ? 1 : 0); coRelAdd(l.co, result === 'great' ? 3 : 2); if (c.risk && c.risk.brutal && rand() < c.risk.brutal) { rep().kind -= 1; coRelAdd(l.co, 0); story(c.name + ' were brutal on the job. Word gets around.', [], 'ship'); news(c.name + ' were brutal on the job, and people are talking.'); } }
  else { coRelAdd(l.co, -4); if (l.members.length && rand() < (disaster ? 0.6 : 0.3)) { const i = Math.floor(rand() * l.members.length), g = l.members[i];
    if (disaster) { l.members.splice(i, 1); coRelAdd(l.co, -10); story(g.name.first + ' ' + g.name.last + ' of ' + c.name + ' died on the job.', [], 'death'); news(g.name.first + ' ' + g.name.last + ' of ' + c.name + ' died on the job.', { tab: 'crew', sub: 'economy' }); } else story(g.name.first + ' ' + g.name.last + ' of ' + c.name + ' came back hurt.', [], 'life'); } }
  const lv = l.lvl; l.lvl = Math.min(R.maxLevel, 1 + Math.floor(l.xp / R.levelEvery)); if (result === 'great' || l.lvl > lv) teamRaiseAsk(l, c);
  if (coRel(l.co) <= 5) { endLease(l.id, 'quit'); log(c.name + ' quit after a bad job.', 'bad'); }
}
/* ---------- v0.101 intermingling part 2a: getting together. Station bar nights (each station picks its night), parties at a station,
   and life events (weddings, funerals, big parties) shared with friends on other ships through the check-in. Switch: mingle2. */
const M2 = () => S.cfg.switches.mingle2 !== false && mingleOn();
function barNightCfg() { const c = (S.cfg && S.cfg.barNight) || {}; const id = String(S.station && (S.station.id || S.station.name) || 'ship'); return { dow: c.dow != null ? c.dow : hstr(id) % 7, start: c.start != null ? c.start : 19, end: c.end != null ? c.end : 25 }; }
function setBarNight(dow, start, end) { if (!S.station) return 'Only stations hold bar nights.'; dow = Math.max(0, Math.min(6, Math.round(+dow))); start = Math.max(12, Math.min(23, Math.round(+start))); end = Math.max(start + 2, Math.min(start + 10, Math.round(+end))); S.cfg.barNight = { dow, start, end }; return ''; }
function barNightNow(t) { if (!S.station || !M2()) return false; t = t == null ? S.t : t; const B = barNightCfg(), day = Math.floor(t / DAY), h = Math.floor((t % DAY) / 60);
  if (day % 7 === B.dow && h >= B.start && h < Math.min(24, B.end)) return true; return B.end > 24 && ((day + 6) % 7) === B.dow && h < B.end - 24; }
function nextBarNight() { const B = barNightCfg(), day = Math.floor(S.t / DAY), h = Math.floor((S.t % DAY) / 60); let d = (B.dow - day % 7 + 7) % 7; if (d === 0 && h >= Math.min(24, B.end)) d = 7; return { inDays: d, start: B.start, end: B.end, dow: B.dow }; }
function partyNow() { return !!(S.party && S.t < S.party.until); }
function throwStationParty(by, paid) {   // anyone at the helm or docked here; the station's food and drink, the host's credits
  if (!S.station) return 'Parties here are thrown at a station.'; if (!M2()) return 'Intermingling is switched off in Settings.'; if (partyNow()) return 'There’s already a party on.';
  const n = awake().length + (S.guests || []).length, food = Math.ceil(n * 1.5); if ((S.res.food || 0) < food + 20) return 'The station hasn’t got the food for a party (' + food + ' needed).';
  S.res.food -= food; if (paid) econ().treasury += paid;
  const day = Math.floor(S.t / DAY), until = (day + (Math.floor((S.t % DAY) / 60) >= 17 ? 1 : 0)) * DAY + 2 * 60 + (Math.floor((S.t % DAY) / 60) >= 17 ? 0 : DAY);
  S.party = { until: Math.min(until, S.t + DAY), label: 'At the party ' + (by ? by + ' threw' : 'at the station'), host: by || '' };
  lifeEvent('party', [], (by ? by + ' threw a party at ' : 'A party at ') + S.station.name);
  log('🎉 ' + (by ? by + ' is throwing a party' : 'A party') + ' tonight. Every docked crew is invited.', 'good'); news((by || 'Someone') + ' is throwing a party at ' + S.station.name + ' tonight.'); return '';
}
function lifeEvent(k, ids, text) {   // recorded for friends elsewhere (shared through the check-in for 4 days)
  S.lifeEv = (S.lifeEv || []).filter(e => S.t - e.t < 4 * DAY); S.lifeEvN = (S.lifeEvN || 0) + 1;
  S.lifeEv.push({ n: S.lifeEvN, k, ids: ids.slice(0, 4), names: ids.map(P).filter(Boolean).map(p => fullName(p)).slice(0, 4), day: Math.floor(S.t / DAY), t: S.t, text: String(text).slice(0, 160) });
}
function lifeEvInfo() { return (S.lifeEv || []).filter(e => S.t - e.t < 4 * DAY).slice(-6).map(e => ({ n: e.n, k: e.k, ids: e.ids, names: e.names, day: e.day, text: e.text })); }
function eventIdsToday() {   // people at the centre of something today: guests who know them come over
  const day = Math.floor(S.t / DAY), out = new Set();
  for (const p of S.order.map(P)) if (p && p.engaged && p.engaged <= day + 1) { out.add(p.id); if (p.partner) out.add(p.partner); }
  for (const f of S.funerals || []) if (!f.done && f.day >= day && f.day <= day + 1) out.add(f.pid);
  return [...out];
}
function sharedLifeEvents() {   // friends elsewhere had a wedding, a funeral or a party: go if we're docked together, else send regards
  const F = fleetState(); if (!F || !F.joined || !M2()) return; S.lifeSeen = S.lifeSeen || {}; const d = F.dock || null, day = Math.floor(S.t / DAY);
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || !m.info || !Array.isArray(m.info.le)) continue;
    const together = d && (d.fid === m.id || (d.station && m.info.dock && m.info.dock.with === d.fid)), ship = bareShip(m.ship);
    for (const e of m.info.le.slice(-6)) { const key = m.id + ':' + e.n; if (S.lifeSeen[key] || day - (+e.day || 0) > 3) continue; S.lifeSeen[key] = day;
      const ids = (Array.isArray(e.ids) ? e.ids : []).map(String), names = (Array.isArray(e.names) ? e.names : []).map(x => String(x).slice(0, 60)), who = names.join(' and ') || 'friends';
      const knows = S.order.map(P).filter(p => p && p.state === 'active' && p.contacts && ids.some(id => { const c = p.contacts['G:' + m.id + ':' + id]; return c && (c.f >= 25 || c.a >= 20 || c.r); }));
      if (e.k === 'birth') { for (const p of S.order.map(P)) if (p && p.farLove && ids.length && p.farLove.id === 'G:' + m.id + ':' + ids[0]) { moodlet(p, 'A child born on the ' + ship, 14, 4); p.farKids = (p.farKids || []).concat([{ text: String(e.text || '').slice(0, 120), ship, day: +e.day || 0 }]).slice(-6); story(fullName(p) + ' heard: ' + String(e.text || 'a child was born') + ', on the ' + ship + '.', [p.id], 'warm'); } continue; }
      if (e.k === 'party') { if (together) { const go = S.order.map(P).filter(p => p && p.state === 'active' && !(p.duty && onShift(p, hourNow()))).slice(0, 12); for (const p of go) moodlet(p, 'Went to the party on the ' + ship, 4, 1); if (go.length) story(go.length + ' of our crew went over to the ' + ship + ' for ' + String(e.text || 'a party') + '.', go.map(p => p.id).slice(0, 4), 'warm'); } continue; }
      if (!knows.length) continue;
      for (const p of knows) {
        if (e.k === 'wedding') moodlet(p, together ? 'Went to ' + who + '’s wedding on the ' + ship : 'Sent wishes to ' + who + ' on the ' + ship, together ? 6 : 2, 2);
        if (e.k === 'funeral') moodlet(p, together ? 'At the service for ' + who + ' on the ' + ship : 'Grieving ' + who + ' (the ' + ship + ')', together ? -4 : -6, 3);
        for (const id of ids) { const c = p.contacts['G:' + m.id + ':' + id]; if (c && e.k === 'wedding') c.a = Math.min(100, c.a + 3); }
      }
      const ns = knows.slice(0, 3).map(fullName).join(', ') + (knows.length > 3 ? ' and ' + (knows.length - 3) + ' more' : '');
      if (e.k === 'wedding') story(together ? ns + ' went over to the ' + ship + ' for ' + who + '’s wedding.' : ns + ' sent their wishes to ' + who + ', just married on the ' + ship + '.', knows.slice(0, 4).map(p => p.id), 'warm');
      if (e.k === 'funeral') story(together ? ns + ' crossed to the ' + ship + ' to say goodbye to ' + who + '.' : 'Word reached ' + ns + ' that ' + who + ' of the ' + ship + ' has died.', knows.slice(0, 4).map(p => p.id), 'grief');
    } }
}
function barNightDay() {   // a line in the morning about last night's bar night
  if (!S.station || !M2()) return; const B = barNightCfg(), day = Math.floor(S.t / DAY);
  if ((day + 6) % 7 === B.dow && S.barNightTold !== day) { S.barNightTold = day; const from = new Set((S.guests || []).map(g => S.people[g] && S.people[g].guest && S.people[g].guest.ship).filter(Boolean));
    story('Bar night at ' + S.station.name + ': ' + (from.size ? 'crews from ' + [...from].slice(0, 3).join(', ') + ' packed the bar.' : 'a quiet one, just the regulars.'), [], 'warm'); news('Bar night at ' + S.station.name + (from.size ? ' drew crews from ' + [...from].slice(0, 3).join(', ') + '.' : ' was quiet.')); }
}
/* ---------- v0.102 intermingling part 2b: lives that cross ships. Couples on two ships can marry (the wedding happens when they're
   together) and have children (born on the mother's ship); interests rub off between friends; trouble between crews reaches the
   captain (ban, let it go, discipline, or ask their captain); tenants' families live aboard. Switches: mingle2, incidents. */
const INC = () => S.cfg.switches.incidents !== false && M2();
function farFamilyDay() {
  if (!M2() || !FM()) return; const F = FM(), day = Math.floor(S.t / DAY);
  for (const p of S.order.map(P)) { if (!p || p.state !== 'active' || !p.farLove) continue; const fl = p.farLove, g = S.people[fl.id], here = !!(g && (S.guests || []).includes(fl.id)), r = p.rel && p.rel[fl.id];
    if (!fl.married && fl.engaged == null && here && r && (r.r || 0) >= 50 && r.a >= 45 && rand() < 0.05) { fl.engaged = day + 3 + Math.floor(rand() * 5); moodlet(p, 'Engaged to ' + fl.name, 12, 4); story(fullName(p) + ' and ' + fl.name + ' of the ' + fl.ship + ' are engaged. Two ships, one wedding to plan.', [p.id], 'warm'); news(fullName(p) + ' got engaged to ' + fl.name + ' of the ' + fl.ship + '.', { tab: 'crew' }); continue; }
    if (fl.engaged != null && !fl.married && day >= fl.engaged && here) { fl.married = true; fl.since = day; delete fl.engaged; moodlet(p, 'Just married', 20, 4); if (g) moodlet(g, 'Just married', 20, 4);
      const t = fullName(p) + ' married ' + fl.name + ' of the ' + fl.ship + ' aboard the ' + bareShip(S.shipName) + '. They’ll live on their own ships unless a captain approves a transfer.'; story(t, [p.id], 'warm'); log(t, 'good'); lifeEvent('wedding', [p.id], 'the wedding of ' + fullName(p) + ' and ' + fl.name); continue; }
    // a child: when the couple are together, born on the mother's ship
    if (fl.married && here && g && sexOf(p) === 'f' && sexOf(g) === 'm' && !p.pregUntil && S.cfg.births === 'allowed') { const PR = F.pregnancy;
      if (ageOf(p) >= PR.ages[0] && ageOf(p) < PR.ages[1] && humanBody(p) && humanBody(g) && rand() < PR.wantChance * 0.5) { p.pregUntil = yearNow() + PR.years; p.pregBy = fl.id; p.pregFar = { name: fl.name, ship: fl.ship, id: fl.id }; moodlet(p, 'Expecting', 15, 3); plog(p, 'Found out she is pregnant, by ' + fl.name + ' of the ' + fl.ship + '.'); story(fullName(p) + ' is expecting a child with ' + fl.name + ' of the ' + fl.ship + '.', [p.id], 'warm'); } }
  }
}
function cultureDay() {   // interests rub off between close friends on different ships
  if (!M2()) return; const all = [...new Set(D.life.acts.map(a => a.interest).filter(Boolean))];
  for (const p of S.order.map(P)) { if (!p || p.state !== 'active' || !p.contacts) continue; p.interests = p.interests || []; if (p.interests.length >= 6) continue;
    for (const gid in p.contacts) { const c = p.contacts[gid]; if (!c.i || c.f < 40 || c.a < 20) continue; const can = c.i.filter(x => !p.interests.includes(x) && (!all.length || all.includes(x))); if (!can.length || rand() >= 0.006) continue;
      const x = can[Math.floor(rand() * can.length)]; p.interests.push(x); plog(p, 'Picked up ' + x + ' from ' + c.n + ' of the ' + c.s + '.'); story(fullName(p) + ' has picked up ' + x + ' from ' + c.n + ' of the ' + c.s + '.', [p.id], 'warm'); break; }
  }
}
function crewRel(from) { S.crewRel = S.crewRel || {}; return S.crewRel[from] || 0; }
function incidentMaybe(a, b, room, kind) {   // a quarrel between our crew and a visitor can boil over
  if (!INC()) return; const ga = !!a.guest, gb = !!b.guest; if (ga === gb) return; const guest = ga ? a : b, crew = ga ? b : a, from = guest.guest.from || '';
  if (/^(ten|tm)/.test(from) && rand() < 0.5) return; const r = relOf(a, b); if (r.a > -30 || rand() >= 0.12) return;
  const x = rand(), what = x < 0.72 ? 'scuffle' : x < 0.9 ? 'theft' : 'damage', day = Math.floor(S.t / DAY), started = a;   // a is the one acting
  let text = '';
  if (what === 'scuffle') { const h1 = 2 + Math.floor(rand() * 5), h2 = 1 + Math.floor(rand() * 4); b.health = Math.max(25, b.health - h1); a.health = Math.max(25, a.health - h2); text = fullName(a) + ' and ' + fullName(b) + ' came to blows' + (room ? ' in the ' + D.room[room.type].label.toLowerCase() : '') + '. Bruises, nothing worse.';
    if (rand() < 0.08) { b.health = Math.max(20, b.health - 15); text = fullName(a) + ' hurt ' + fullName(b) + ' in a fight' + (room ? ' in the ' + D.room[room.type].label.toLowerCase() : '') + '.'; } }
  else if (what === 'theft') { if (started.guest) { const n = Math.min(Math.max(0, wallet(crew)), 5 + Math.floor(rand() * 25)); crew.cr -= n; text = fullName(guest) + ' walked off with ' + n + ' credits of ' + fullName(crew) + '’s.'; } else text = fullName(crew) + ' was caught going through ' + fullName(guest) + '’s things.'; }
  else { if (room) room.cond = Math.max(30, room.cond - 5); text = 'A shoving match between ' + fullName(a) + ' and ' + fullName(b) + ' broke things' + (room ? ' in the ' + D.room[room.type].label.toLowerCase() : '') + '.'; }
  S.crewRel = S.crewRel || {}; S.crewRel[from] = Math.max(-100, crewRel(from) - (what === 'scuffle' ? 3 : 6));
  S.incidents = (S.incidents || []).filter(i => !i.done || S.t - i.t < 30 * DAY); S.incN = (S.incN || 0) + 1;
  S.incidents.push({ id: S.incN, t: S.t, day, kind: what, text, guestStarted: !!started.guest, gid: guest.id, gname: fullName(guest), from, ship: guest.guest.ship, crew: crew.id, done: false });
  story(text, [crew.id], 'tension'); log('⚠ ' + text, 'bad');
}
function incidentsOpen() { return (S.incidents || []).filter(i => !i.done); }
function answerIncident(id, how) {   // ban / let / ask (their captain) / discipline (our own)
  const i = (S.incidents || []).find(x => x.id === id && !x.done); if (!i) return 'Already dealt with.'; const crew = P(i.crew); i.done = true; i.how = how;
  if (how === 'ban') { S.bans = S.bans || {}; const key = i.from + ':' + String(i.gid).split(':').pop(); S.bans[key] = { name: i.gname, ship: i.ship, day: i.day }; guestLeaves(i.gid); log(i.gname + ' is banned from coming aboard.', 'info'); if (crew) moodlet(crew, 'The captain stood up for them', 3, 2); }
  else if (how === 'ask') { S.incOut = (S.incOut || []).filter(x => S.t - x.t < 7 * DAY); S.incOut.push({ n: i.id, t: S.t, from: i.from, gid: String(i.gid).split(':').pop(), name: i.gname, text: i.text.slice(0, 160) }); log('You asked the ' + i.ship + '’s captain to deal with ' + i.gname + '.', 'info'); }
  else if (how === 'discipline') { if (crew) { moodlet(crew, 'Disciplined by the captain', -4, 3); plog(crew, 'Disciplined over a fight with ' + i.gname + '.'); } rep().fair = clamp((rep().fair || 0) + 1, -100, 100); S.crewRel[i.from] = Math.min(100, crewRel(i.from) + 3); log(crew ? fullName(crew) + ' was disciplined.' : 'Dealt with.', 'info'); }
  else { if (!i.guestStarted && crew) moodlet(crew, 'Got away with it', 2, 1); S.crewRel[i.from] = Math.max(-100, crewRel(i.from) - (i.guestStarted ? 0 : 2)); }
  return '';
}
function banned(from, id) { return !!(S.bans && S.bans[from + ':' + String(id).split(':').pop()]); }
function unban(key) { if (S.bans) delete S.bans[key]; return ''; }
function incInfo() { return (S.incOut || []).slice(-6).map(x => ({ n: x.n, from: x.from, gid: x.gid, name: x.name, text: x.text })); }
function sharedIncidents() {   // another captain asked us to deal with one of ours
  const F = fleetState(); if (!F || !F.joined || !INC()) return; S.incSeen = S.incSeen || {};
  for (const m of F.members || []) { if (m.id === F.id || !m.info || !Array.isArray(m.info.inc)) continue;
    for (const x of m.info.inc.slice(-6)) { const key = m.id + ':' + x.n; if (S.incSeen[key]) continue; S.incSeen[key] = 1; if (String(x.from || '').replace(/^st/, '') !== String(F.id)) continue; const p = P(String(x.gid)); if (!p) continue;
      S.incidents = S.incidents || []; S.incN = (S.incN || 0) + 1; S.incidents.push({ id: S.incN, t: S.t, day: Math.floor(S.t / DAY), kind: 'asked', text: 'The ' + bareShip(m.ship) + '’s captain asks you to deal with ' + fullName(p) + ': ' + String(x.text || '').slice(0, 140), guestStarted: false, gid: null, gname: '', from: m.id, ship: bareShip(m.ship), crew: p.id, done: false }); } }
}
function tenantFamilies(l, c) {   // some tenant staff bring a partner and children; they live aboard while the lease runs
  if (!M2() || !l.staff || !l.staff.length) return []; if (!l.fam) { l.fam = []; let k = 0;
    for (const s of l.staff) { if (rand() >= 0.3) continue; const pid = s.species && D.ppl[s.species] ? s.species : c.people[0]; const pa = makeVolunteer(pid); pa.id = 'L' + l.id + 'f' + (k++); pa.name.last = s.name.last; pa.famOf = s.id; l.fam.push(pa);
      const kids = Math.floor(rand() * 3); for (let j = 0; j < kids; j++) { const kd = makeVolunteer(pid); kd.id = 'L' + l.id + 'f' + (k++); kd.name.last = s.name.last; kd.ageAtSleep = 4 + Math.floor(rand() * 11); kd.ageY = kd.ageAtSleep; kd.famOf = s.id; kd.kid = true; l.fam.push(kd); } } }
  return l.fam;
}
/* ---------- v0.104 the galaxy coming alive, part 1: traffic. Every flight is worked out from the system's fleet-wide id and the game
   day (no randomness from the save), so every captain sees the same ships on the same day, in their own galaxy and in a friend's.
   Ships belong to the alien peoples (any people added to peoples.json gets ships) or to the descendants of the Poignance. Switch: traffic. */
const TRF = () => (D.trf && S.cfg.switches.traffic !== false ? D.trf : null);
function trfRand(key) { let x = hstr(String(key)) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return (x % 100000) / 100000; }; }
function sysPos(id) { const s = sysOf(id); return s ? { x: s.x, y: s.y } : null; }
function fleetStationsIn(sysId) { const F = fleetState(); return ((F && F.stations) || []).filter(x => x && lidOf(x.sys) === sysId); }
/* v0.107: regular ships. Every ship has a home port and a set run of stops nearby (villages, trading posts, people worlds), flown at its
   own speed with a stay at each stop. Where a ship is comes straight from its run and the clock, so it costs nothing and every captain
   in the fleet sees the same ships. More places make more ships, and docks, businesses, tenants, bar nights, colonies and stations draw
   extra visits ("pull"), which each ship shares at check-in. Raiders still roam. */
const SHIPS = new Map();
/* v0.114: where we are for traffic: the system we're in; a station on the move counts as passing the nearest system within reach (deep space: nowhere) */
function anchorSys() { const P0 = tripPoint(); if (!P0) return null; const from = sysOf(S.map.trip.from), R = D.trf ? D.trf.rules.reach : 45; let best = null, bd = 1e9;
  for (const sy of S.map.systems) { if (from && !sameGal(sy, from)) continue; const d = Math.hypot(sy.x - P0.x, sy.y - P0.y); if (d < bd) { bd = d; best = sy; } } return best && bd <= R / 2 ? best.id : null; }
function locSys() { if (!S.map) return null; if (!S.map.trip) return S.map.here; return S.station && !S.map.trip.stopped ? anchorSys() : S.station ? anchorSys() : null; }
function sameGal(a, b) { const h = D.cluster.home.id; return (a.br || '') === (b.br || '') || a.id === h || b.id === h; }
function placesOf(sy) { const pw = (sy.planets || []).filter(p => p.people).map(p => p.people), vs = D.vlg ? villagesIn(sy.id) : []; return { pw, vs, w: pw.length * 2 + vs.length + vs.filter(v => v.kind === 'trading_post').length + (sy.id === D.cluster.home.id ? D.trf.rules.hubWeight || 0 : 0) }; }   // the shared home system is everyone's crossroads
function rosterOf(sy) {
  const g = gidOf(sy.id), key = g + '|' + S.map.systems.length; if (SHIPS.has(key)) return SHIPS.get(key);
  const T = D.trf, R = T.rules, r = trfRand(g + ':roster'), P = placesOf(sy), out = []; SHIPS.set(key, out); if (!sy.planets || !sy.planets.length) return out;
  const posts = P.vs.filter(v => v.kind === 'trading_post'), vill = P.vs.filter(v => v.kind === 'village'), src = [];
  for (const pid of P.pw) for (let i = 0; i < R.perPeopleWorld; i++) src.push({ pid }); for (const v of posts) for (let i = 0; i < R.perPost; i++) src.push({ pid: null }); for (const v of vill) if (v.size >= R.bigVillage || r() < 0.5) src.push({ pid: v.pid });
  const cand = S.map.systems.filter(o => o.id !== sy.id && sameGal(o, sy)).map(o => [o, Math.hypot(o.x - sy.x, o.y - sy.y)]).filter(([o, d]) => d <= R.reach && placesOf(o).w > 0).sort((a, b) => a[1] - b[1] || (gidOf(a[0].id) < gidOf(b[0].id) ? -1 : 1)).slice(0, 6);
  const pids = D.pp.peoples.map(p => p.id), names = new Set();
  for (let i = 0; i < Math.min(R.maxPerSystem, src.length); i++) {
    const pid = src[i].pid || pids[Math.floor(r() * pids.length)]; let nm = ''; for (let t = 0; t < 6 && (!nm || names.has(nm)); t++) nm = 'the ' + T.names.first[Math.floor(r() * T.names.first.length)] + ' ' + T.names.second[Math.floor(r() * T.names.second.length)]; names.add(nm);
    const stops = [sy.id], want = 1 + Math.floor(r() * 3), pool = cand.slice();
    while (stops.length <= want && pool.length) { const w = pool.map(([o, d]) => placesOf(o).w / (1 + d / R.reach)); let x = r() * w.reduce((a, b) => a + b, 0), k = 0; for (; k < w.length - 1; k++) if ((x -= w[k]) <= 0) break; stops.push(pool.splice(k, 1)[0][0].id); }
    if (stops.length === 1) stops.push(null);   // nowhere near to go: out to the far reaches and back
    const speed = R.speed * (0.7 + r() * 0.6), L = stops.length, dwell = stops.map((s, j) => (j === 0 ? R.homeDwell : R.stopDwell) * (0.6 + r() * 0.8)), durs = [];
    for (let j = 0; j < L; j++) { const a = sysOf(stops[j]), b = sysOf(stops[(j + 1) % L]), d = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : R.farLy; durs.push(Math.max(0.4 * DAY, Math.round(d / speed * DAY))); }
    const cycle = dwell.reduce((a, b) => a + b * DAY, 0) + durs.reduce((a, b) => a + b, 0);
    out.push({ id: 'rs' + hstr(g + ':s' + i).toString(36), home: sy.id, pid, kind: pid === 'poignant' ? 'poignant' : 'trader', name: nm, crew: 3 + Math.floor(r() * 9), stops, dwell, durs, cycle, phase: Math.floor(r() * cycle) });
  }
  return out;
}
function goodsOf(pid) { const P0 = D.ppl[pid] || {}, goods = Object.keys(P0.trades || {}); return { goods, wants: (P0.wants || []).filter(w => !goods.includes(w)) }; }   // nobody buys what they're selling
function shipAt(s, t) {   // where a regular ship is at time t: staying at a stop, or between two
  const fa = S.shipFate ? fateOf(s.id, t) : { era: 0, now: null }; if (fa.now && fa.now.k !== 'taken') return null;   // v0.108: in for repairs, wrecked, or lost and not yet replaced
  const sid = fa.era ? s.id + 'e' + fa.era : s.id, nm = eraName(s, fa.era), taken = fa.now && fa.now.k === 'taken';
  const L = s.stops.length, run = t + s.phase, n = Math.floor(run / s.cycle); let x = run - n * s.cycle; const base = Object.assign({ ship: sid, kind: taken ? 'raider' : s.kind, pid: s.pid, name: taken ? nm + ' (under raider colours)' : nm, crew: s.crew, home: s.home, regular: !taken, taken }, taken ? { goods: [], wants: [] } : goodsOf(s.pid));
  for (let j = 0; j < L; j++) { const dw = s.dwell[j] * DAY, pj = (j - 1 + L) % L;
    if (x < dw) return Object.assign(base, { id: sid + '_' + n + '_' + j, from: s.stops[pj], to: s.stops[j], dep: t - x - s.durs[pj], arr: t - x, until: t - x + dw, k: 1, docked: true });
    x -= dw; const du = s.durs[j]; if (x < du) return Object.assign(base, { id: sid + '_' + n + '_' + j + 'f', from: s.stops[j], to: s.stops[(j + 1) % L], dep: t - x, arr: t - x + du, k: x / du, docked: false }); x -= du; }
  return null;
}
function shipById(id) { for (const sy of S.map.systems) { const s = rosterOf(sy).find(x => x.id === id); if (s) return s; } return null; }
function pullSwitch() { return S.cfg.switches.pull !== false; }
function myPull() {   // what draws ships to us: where the ship is parked, and each of our colonies
  const out = []; if (!D.trf || !D.trf.pull || !pullSwitch()) return out; const R = D.trf.pull;
  const LOC = locSys(); if (LOC) { const b = S.rooms.filter(r => r.built); let v = (b.some(r => r.type === 'docking_bay') ? R.dock : 0) + (b.some(r => r.type === 'visitor_terminal') ? R.terminal : 0);
    v += Math.min(R.bizMax, ((econ().biz || []).filter(z => z.open)).length) * R.biz + leaseActive().filter(l => l.kind === 'concession').length * R.tenant + (S.station && M2() ? R.barNight : 0) + (S.station ? R.station : 0); if (v) out.push({ s: LOC, v }); }
  for (const c of S.colonies || []) if (!c.indep && sysOf(c.sys)) { const v = R.colony + ((c.pop || (c.people || []).length || 0) >= R.bigColony ? 1 : 0); const e = out.find(x => x.s === c.sys); if (e) e.v += v; else out.push({ s: c.sys, v }); }
  return out;
}
function stationPullNote(stId) { const F = S.fh; if (!F || !F.joined) return null; let best = null; for (const mb of F.members || []) { if (mb.status !== 'active' || !mb.info || !mb.info.st) continue; const n = mb.info.st[stId]; if (n && n.pl != null && (!best || (+n.at || 0) > best.at)) best = { at: +n.at || 0, v: Math.max(0, Math.min(40, +n.pl || 0)) }; } return best ? best.v : null; }
function pullShare() { const m = pullMap(), out = {}; for (const k in m) out[gidOf(k)] = m[k]; return out; }   // the fleet's pull map in fleet ids, for a station we're running
function stationPullNow() { const L = locSys(); return S.station && L ? myPull().filter(x => x.s === L).reduce((a, x) => a + x.v, 0) : 0; }
function stationMove() { const tr = S.map && S.map.trip; if (!S.station || !tr) return null; return { to: gidOf(tr.to), left: Math.max(0, Math.round((tr.end - S.t) / DAY * 10) / 10), an: locSys() ? gidOf(locSys()) : null }; }   // v0.114: shared in station notes
function pullInfo() { return myPull().slice(0, 12).map(x => ({ s: gidOf(x.s), v: Math.round(x.v * 10) / 10 })); }
function pullMap() {   // every system's pull: ours, plus what fleet ships told us at check-in, plus fleet stations
  const m = {}; if (!D.trf || !D.trf.pull || !pullSwitch()) return m; for (const x of myPull()) m[x.s] = (m[x.s] || 0) + x.v;
  const F = S.fh; if (F && F.joined) for (const mb of F.members || []) if (mb.id !== F.id && mb.status === 'active' && mb.info && Array.isArray(mb.info.pull)) for (const x of mb.info.pull.slice(0, 12)) { const id = lidOf(String(x.s || '')); if (sysOf(id) && +x.v > 0) m[id] = (m[id] || 0) + Math.min(40, +x.v); }
  for (const sy of S.map.systems) for (const st of fleetStationsIn(sy.id)) { const v = stationPullNote(st.id); m[sy.id] = (m[sy.id] || 0) + (v != null ? v : D.trf.pull.station); }   // v0.112: a station's own pull, from whoever last ran it
  if (F && F.joined) for (const st of F.stations || []) { if (String(st.sys || '')[0] !== '>') continue; let an = null, at = -1; for (const mb of F.members || []) { const n = mb.info && mb.info.st && mb.info.st[st.id]; if (n && n.mv && (+n.at || 0) > at) { at = +n.at || 0; an = n.mv.an; } }   // v0.114: a moving station draws ships where it's passing
    const id = an ? lidOf(String(an)) : null; if (id && sysOf(id)) { const v = stationPullNote(st.id); m[id] = (m[id] || 0) + (v != null ? v : D.trf.pull.station); } }
  if (S.station && S.extPull && S.extPull.m) { const here = locSys() || S.map.here, own = myPull().filter(x => x.s === here).reduce((a, x) => a + x.v, 0), o = {}; for (const k in S.extPull.m) { const id = lidOf(k); if (sysOf(id)) o[id] = +S.extPull.m[k] || 0; }
    o[here] = Math.max(0, (o[here] || 0) - (S.extPull.own != null ? S.extPull.own : D.trf.pull.station)) + own; return o; }   // a station at someone's helm sees what the fleet sees, with its own pull up to date
  return m;
}
function pullVisits(t) {   // nearby regular ships that add a stop where the pull is
  const R = D.trf.pull, out = [], day0 = Math.floor(t / DAY), PM = pullMap();
  for (const id in PM) { const sy = sysOf(id); if (!sy) continue; const n = Math.min(R.max, Math.floor(PM[id] * R.perPoint)); if (!n) continue;
    const near = S.map.systems.filter(o => sameGal(o, sy) && Math.hypot(o.x - sy.x, o.y - sy.y) <= D.trf.rules.reach).flatMap(o => rosterOf(o)).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0); if (!near.length) continue;   // same order in every game
    for (const day of [day0 - 1, day0]) for (let k = 0; k < n; k++) { const r = trfRand(gidOf(id) + ':pull:' + day + ':' + k), s = near[Math.floor(r() * near.length)], arr = day * DAY + Math.floor(r() * 20) * 60, a = sysOf(s.home);
      const dur = Math.max(0.3 * DAY, Math.round((a ? Math.hypot(a.x - sy.x, a.y - sy.y) : 10) / D.trf.rules.speed * DAY)), dep = arr - dur, until = arr + R.dwell * DAY;
      if (t < dep || t >= until || s.home === id) continue; out.push(Object.assign({ ship: s.id, kind: s.kind, pid: s.pid, name: s.name, crew: s.crew, home: s.home, regular: true, pulled: true }, goodsOf(s.pid), { id: s.id + '_pv' + day + '_' + k, from: s.home, to: id, dep, arr, until, k: Math.min(1, (t - dep) / dur), docked: t >= arr })); } }
  return out;
}
function trafficFlight(sy, k, j) {   // raider k of system sy in period j: raiders still roam
  const T = D.trf, R = T.rules, g = gidOf(sy.id), rnd = trfRand(g + ':' + k + ':' + j), per = R.periodDays * DAY; if (rnd() >= R.raiderChance || !(sy.planets || []).length) return null;
  const near = S.map.systems.filter(o => o.id !== sy.id && !o.br === !sy.br).map(o => [o, Math.hypot(o.x - sy.x, o.y - sy.y)]).filter(([, d]) => d <= R.reach).sort((a, b) => a[1] - b[1] || (gidOf(a[0].id) < gidOf(b[0].id) ? -1 : 1)).slice(0, 4);
  if (!near.length) return null; const [to, dist] = near[Math.floor(rnd() * near.length)];
  const port = (sy.planets || []).some(p => p.people);
  const kind = 'raider';
  const home = (sy.planets || []).filter(p => p.people).map(p => p.people), pids = D.pp.peoples.map(p => p.id);
  const pid = T.kinds[kind].people || (home.length && rnd() < 0.7 ? home[Math.floor(rnd() * home.length)] : pids[Math.floor(rnd() * pids.length)]);
  const nm = kind === 'raider' ? 'the ' + T.names.raider[Math.floor(rnd() * T.names.raider.length)] : 'the ' + T.names.first[Math.floor(rnd() * T.names.first.length)] + ' ' + T.names.second[Math.floor(rnd() * T.names.second.length)];
  const dep = j * per + Math.floor(rnd() * per * 0.8), dur = Math.max(DAY * 0.4, dist / R.speed * DAY);
  const P0 = D.ppl[pid] || {}, goods = Object.keys(P0.trades || {}), wants = (P0.wants || []).filter(w => !goods.includes(w));   // nobody buys what they're selling
  return { id: 'tf_' + hstr(g + ':' + k + ':' + j).toString(36), kind, pid, name: nm, from: sy.id, to: to.id, dep, arr: dep + dur, goods, wants, crew: 3 + Math.floor(rnd() * 9) };
}
function trafficNow(t) {   // flights in the air (or just leaving / arriving) right now, in the galaxy we can see
  if (!TRF()) return []; t = t == null ? S.t : t; const R = D.trf.rules, per = R.periodDays * DAY, j0 = Math.floor(t / per), out = [];
  for (const sy of S.map.systems) { for (const s of rosterOf(sy)) { const f = shipAt(s, t); if (f) out.push(f); } for (let k = 0; k < R.raiderSlots; k++) for (const j of [j0 - 2, j0 - 1, j0]) { const f = trafficFlight(sy, k, j); if (f && f.dep <= t && t < f.arr + (R.dwellDays || 0) * DAY) { f.k = Math.min(1, (t - f.dep) / (f.arr - f.dep)); f.docked = t >= f.arr; out.push(f); } } }
  if (D.trf.pull) out.push(...pullVisits(t));
  // station shuttles: every fleet station (shared by all) and our colonies run a shuttle to the nearest system
  const extra = []; for (const sy of S.map.systems) { for (const st of fleetStationsIn(sy.id)) extra.push([sy, 'st:' + st.id, 'shuttle', st.name]); for (const c of (S.colonies || []).filter(x => x.sys === sy.id && !x.indep)) extra.push([sy, 'col:' + gidOf(sy.id) + ':' + c.id, 'shuttle', c.name]); }
  for (const [sy, key, kind, nm] of extra) for (const j of [j0 - 1, j0]) { const near = S.map.systems.filter(o => o.id !== sy.id).map(o => [o, Math.hypot(o.x - sy.x, o.y - sy.y)]).sort((a, b) => a[1] - b[1])[0]; if (!near) continue; const rnd = trfRand(key + ':' + j), dep = j * per + Math.floor(rnd() * per * 0.8), dur = Math.max(DAY * 0.4, near[1] / R.speed * DAY), back = rnd() < 0.5;
    if (dep <= t && t < dep + dur) out.push({ id: 'ts_' + hstr(key + ':' + j).toString(36), ship: 'sh' + hstr(key).toString(36), kind, pid: 'poignant', name: nm + ' shuttle', from: back ? near[0].id : sy.id, to: back ? sy.id : near[0].id, dep, arr: dep + dur, k: (t - dep) / dur, goods: [], wants: [], crew: 2 + Math.floor(rnd() * 4) }); }
  for (const l of leaseActive()) { if (l.kind !== 'shuttle') continue; const c = leaseCo(l.co), day = Math.floor(t / DAY), run = c ? lineRun(l, day) : null;   // our tenants' shuttle line (v0.122: the same runs bookings ride)
    if (run && t >= run.dep && t < run.arr) out.push({ id: run.id, ship: 'tt' + l.id, kind: 'tenant', pid: c.people[0], name: c.name + ' shuttle', company: c.name, from: S.map.here, to: run.to, dep: run.dep, arr: run.arr, k: (t - run.dep) / (run.arr - run.dep), goods: [], wants: [], crew: 2 }); }
  return out;
}
function trafficHere() {   // ships we can hail: leaving or arriving in our system right now
  const h = locSys(); if (!TRF() || !S.map || !h) return []; const R = D.trf.rules;
  return trafficNow().filter(f => !(S.gone && S.gone[f.id]) && ((f.from === h && f.k < R.inSystem) || (f.to === h && f.k > 1 - R.inSystem))).map(f => Object.assign(f, { arriving: f.to === h && !f.docked }));
}
function trafficMet(pid) { if (pid === 'poignant') return true; const st = S.peoples && S.peoples[pid]; return !!(st && st.contact >= 1); }
function peopleName(pid) { if (pid === 'poignant') return 'Poignance descendants'; const P0 = D.ppl[pid]; return P0 ? P0.name.replace(/^the /, '') : pid; }
function hailShip(fid) {   // what they say: who they are, where they're going, what they carry
  const f = trafficHere().find(x => x.id === fid); if (!f) return { error: 'That ship has moved on.' }; const K = D.trf.kinds[f.kind], P0 = D.ppl[f.pid];
  S.hailed = S.hailed || {}; const first = S.hailed[f.id] == null; S.hailed[f.id] = Math.floor(S.t / DAY);
  if (f.kind === 'raider') return { f, text: 'No answer. Their weapons stay warm.', tone: 'bad', can: [] };
  if (!trafficMet(f.pid)) return { f, text: 'They answer in a language nobody aboard understands. Make contact with the ' + peopleName(f.pid) + ' first (Space → Peoples).', tone: 'muted', can: [] };
  const st = S.peoples[f.pid] || { attitude: 50 }, mood = f.pid === 'poignant' ? 'friendly' : attWord(st.attitude || 0), dest = (sysOf(f.to) || {}).name || 'the far reaches', orig = (sysOf(f.from) || {}).name || 'the far reaches';
  const text = (f.kind === 'tenant' ? 'The ' + f.company + ' shuttle checks in: running passengers to ' + dest + '.' : 'The ' + f.name.replace(/^the /, '') + ', ' + peopleName(f.pid) + (f.kind === 'shuttle' ? ' station shuttle' : '') + ', ' + (f.arriving ? 'arriving from ' + orig : 'bound for ' + dest) + '. ') + (f.goods.length ? 'Carrying ' + f.goods.join(' and ') + '. ' : '') + (f.wants.length ? 'Buying ' + f.wants.join(' and ') + '. ' : '') + 'They sound ' + mood + '.';
  const can = []; if (K.trade && f.goods.concat(f.wants).length && (S.traded || {})[f.id] == null) can.push('trade'); if (K.news && (S.newsd || {})[f.id] == null) can.push('news');
  return { f, text, tone: mood === 'hostile' || mood === 'cold' ? 'warn' : 'ok', can, first };
}
function tradeOffer(fid) { const f = trafficHere().find(x => x.id === fid); if (!f) return null; const V = D.trf.values, R = D.trf.rules, st = S.peoples[f.pid] || { attitude: 50 }, pr = econ().price || 1, att = f.pid === 'poignant' ? 40 : (st.attitude || 0), adj = 1 - Math.max(-0.2, Math.min(0.2, att / 250));
  return { f, buy: f.goods.filter(g => V[g]).map(g => ({ res: g, n: R.tradeAmount, cost: Math.round(V[g] * R.tradeAmount * pr * adj) })), sell: f.wants.filter(g => V[g]).map(g => ({ res: g, n: R.tradeAmount, pay: Math.round(V[g] * R.tradeAmount * pr * 1.3 / adj) })) }; }
function tradeWith(fid, side, res) {   // one trade per ship per flight
  const o = tradeOffer(fid); if (!o) return 'That ship has moved on.'; const f = o.f; if (!trafficMet(f.pid)) return 'You haven’t made contact with them.'; S.traded = S.traded || {}; if (S.traded[f.id] != null) return 'You’ve already traded with them.';
  const G = econ();
  if (side === 'buy') { const x = o.buy.find(b => b.res === res); if (!x) return 'They don’t sell that.'; if (G.treasury < x.cost) return 'That costs ' + x.cost + ' credits; the treasury has ' + Math.floor(G.treasury) + '.'; G.treasury -= x.cost; S.res[res] = (S.res[res] || 0) + x.n; log('Bought ' + x.n + ' ' + res + ' from ' + f.name + ' for ' + x.cost + ' credits.', 'good'); }
  else { const x = o.sell.find(b => b.res === res); if (!x) return 'They aren’t buying that.'; if ((S.res[res] || 0) < x.n) return 'You need ' + x.n + ' ' + res + ' to sell.'; S.res[res] -= x.n; G.treasury += x.pay; log('Sold ' + x.n + ' ' + res + ' to ' + f.name + ' for ' + x.pay + ' credits.', 'good'); }
  S.traded[f.id] = Math.floor(S.t / DAY); if (S.peoples[f.pid]) S.peoples[f.pid].attitude = Math.min(100, (S.peoples[f.pid].attitude || 0) + D.trf.rules.attitudeTrade); return '';
}
function swapNews(fid) {   // they tell you about where they've been: those systems become charted
  const f = trafficHere().find(x => x.id === fid); if (!f) return { error: 'That ship has moved on.' }; S.newsd = S.newsd || {}; if (S.newsd[f.id] != null) return { error: 'You’ve already swapped news.' }; if (!trafficMet(f.pid) && f.kind !== 'tenant') return { error: 'You don’t share a language yet.' };
  S.newsd[f.id] = Math.floor(S.t / DAY); const got = []; for (const id of [f.from, f.to]) { const sy = sysOf(id); if (sy && !sy.known) { sy.known = 1; got.push(sy.name); } }
  if (S.peoples[f.pid]) S.peoples[f.pid].attitude = Math.min(100, (S.peoples[f.pid].attitude || 0) + D.trf.rules.newsAttitude);
  const line = got.length ? 'They told you about ' + got.join(' and ') + ': now on your star map.' : 'Gossip from the lanes, nothing you didn’t know.'; log('📡 ' + f.name + ': ' + line, 'info'); return { text: line, got };
}
function trafficDay() {   // trim the "already did that" lists
  const day = Math.floor(S.t / DAY); for (const k of ['hailed', 'traded', 'newsd']) if (S[k]) for (const id in S[k]) if (day - S[k][id] > 12) delete S[k][id];
}
/* ---------- v0.138: factions, phase A. Powers are fixed archetypes; every galaxy names its own branch from name pieces, seeded by that
   galaxy, and rolls 5-7 of the 8 (the Poignant always). Local factions are made for each village, outpost and trading post from the galaxy's
   own numbers, so everyone who looks at a galaxy sees the same groups. Influence drifts with the real calendar (every few hours), never with
   anyone's game clock. Your standing is personal and stays in its galaxy; renown is per system. Landfall keeps three fixed factions. ---------- */
const FAC = () => (D.fac && S.cfg.switches.factions !== false ? D.fac : null);
let CLOCK = () => Date.now(); function setClock(fn) { CLOCK = typeof fn === 'function' ? fn : () => Date.now(); FCACHE = {}; }
let FCACHE = {};
function facNow() { return CLOCK() + ((S.fac && S.fac.clockOff) || 0) * 3600e3; }
function politicsTick() { return Math.floor(facNow() / (D.fac.rules.politicsHours * 3600e3)); }
function fstate() { if (!S.fac) S.fac = { st: {}, rn: {}, rnDay: {}, log: [] }; return S.fac; }
function galaxySeedOf(sy) {   // a friend's galaxy: the seed its planets carry (any system of that branch; some systems have no planets)
  if (!sy || !sy.br) return S.seed >>> 0; for (const q of S.map.systems) if (q.br === sy.br) for (const p of q.planets || []) if (p.seed != null) return Number(p.seed) >>> 0; return hstr(sy.br) >>> 0; }
function galaxySeeds() { const out = new Map([[S.seed >>> 0, '']]), seen = new Set(); for (const sy of S.map.systems) if (sy.br && sy.id !== D.cluster.home.id && !seen.has(sy.br)) { seen.add(sy.br); let s = galaxySeedOf(sy); while (out.has(s)) s = (s + 1) >>> 0; out.set(s, sy.br); } return [...out.entries()].sort((a, b) => a[0] - b[0]); }
function galaxySystems(br) { return S.map.systems.filter(sy => sy.id !== D.cluster.home.id && (sy.br || '') === (br || '')); }
function fillName(tpl, r, place) { const F = D.fac.fill; return tpl.replace(/\{(\w+)\}/g, (m, k) => k === 'Place' ? place : (F[k] ? F[k][Math.floor(r() * F[k].length)] : m)); }
function rollPowers(seed, avoid) {   // which Powers this galaxy has, and their names here
  const F = D.fac, R = F.rules, r = trfRand('powers:' + seed), ids = Object.keys(F.powers), always = R.alwaysPowers || [];
  const n = Math.min(ids.length, R.powersMin + Math.floor(r() * (R.powersMax - R.powersMin + 1))), pool = ids.filter(i => !always.includes(i)), got = always.slice();
  while (got.length < n && pool.length) got.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const out = {};
  for (const id of ids) { if (!got.includes(id)) continue; const P = F.powers[id]; let nm = '';
    for (let t = 0; t < 30 && (!nm || avoid.has(nm)); t++) {
      if (P.name) nm = P.name.map(part => part[Math.floor(r() * part.length)]).join(' ');
      else { const sys = r(), reg = D.cluster.names ? D.cluster.names.start[Math.floor(sys * D.cluster.names.start.length)] + D.cluster.names.end[Math.floor(r() * D.cluster.names.end.length)] : 'the Reach'; nm = 'The ' + P.label + ' ' + P.body[Math.floor(r() * P.body.length)] + ' of ' + reg; }
    }
    avoid.add(nm); out[id] = { id, name: nm, P };
  }
  return out;
}
function galaxyPlaces(br) { const out = []; for (const sy of galaxySystems(br)) for (const v of villagesIn(sy.id)) out.push(v); return out; }
function buildGalaxy(seed, br, avoid) {   // every faction in one galaxy, made the same way for anyone who looks
  const F = D.fac, R = F.rules, powers = rollPowers(seed, avoid), facs = {}, bySys = {}, byPlace = {}, types = Object.keys(F.types);
  for (const v of galaxyPlaces(br)) {
    const r = trfRand('fac:' + seed + ':' + v.id), sy = sysOf(v.sys); let n = R.perPlace[0]; while (n < R.perPlace[1] && r() < (v.kind === 'trading_post' ? 0.6 : 0.4)) n++;
    const here = [];
    for (let i = 0; i < n; i++) {
      let type = 'government';
      if (!(i === 0 && v.kind === 'village')) { const w = types.map(t => (F.types[t].w[v.kind] || 0.5) * (here.some(h => h.type === t) ? 0.2 : 1)); let x = r() * w.reduce((a, b) => a + b, 0); type = types[types.length - 1]; for (let k = 0; k < types.length; k++) { x -= w[k]; if (x <= 0) { type = types[k]; break; } } }
      const T = F.types[type], pw = T.power || {}, opts = [], spc = Object.keys(powers).find(p => powers[p].P.people === v.pid);
      for (const k in pw) { if (k === 'none') opts.push([null, pw[k]]); else if (k === 'species') { if (spc) opts.push([spc, pw[k]]); } else if (powers[k]) opts.push([k, pw[k]]); }
      if (spc) for (const a of F.powers[spc].allies || []) if (powers[a] && !opts.some(o => o[0] === a)) opts.push([a, 0.5]);
      let x = r() * opts.reduce((a, o) => a + o[1], 0), power = null; for (const o of opts) { x -= o[1]; if (x <= 0) { power = o[0]; break; } }
      let nm = ''; for (let t = 0; t < 30 && (!nm || avoid.has(nm)); t++) nm = fillName(T.templates[Math.floor(r() * T.templates.length)], r, v.name); avoid.add(nm);
      const id = 'f' + hstr(seed + ':' + v.id + ':' + i).toString(36);
      const f = { id, name: nm, type, power, place: v.id, placeName: v.name, sys: v.sys, planet: v.planet, size: v.size, base: (i === 0 ? 2 : 1) * (0.5 + r()), br: br || '' };
      facs[id] = f; here.push(f);
    }
    byPlace[v.id] = here.map(f => f.id); (bySys[v.sys] = bySys[v.sys] || []).push(...here.map(f => f.id));
  }
  return { seed, br: br || '', powers, facs, bySys, byPlace };
}
function facWorld() {   // all galaxies on our map, oldest seed first; a later galaxy re-rolls any name an earlier one already uses
  if (!FAC()) return null; const key = S.seed + '|' + (myCode() || '') + '|' + S.map.systems.length;
  if (FCACHE.key === key && FCACHE.w) return FCACHE.w;
  const avoid = new Set((D.fac.landfall || []).map(f => f.name)), gal = {}, all = {};
  for (const [seed, br] of galaxySeeds()) { const g = buildGalaxy(seed, br, avoid); gal[br] = g; Object.assign(all, g.facs); }
  for (const L of D.fac.landfall || []) all[L.id] = { id: L.id, name: L.name, type: L.type, power: null, place: null, sys: D.cluster.home.id, fixed: L.share, about: L.about, br: '*' };
  FCACHE = { key, w: { gal, all } }; return FCACHE.w;
}
function galaxyOf(sysId) { const W = facWorld(); if (!W) return null; const sy = sysOf(sysId); if (!sy || sy.id === D.cluster.home.id) return null; return W.gal[sy.br || ''] || null; }
function factionById(fid) { const W = facWorld(); return W ? W.all[fid] || null : null; }
function powerOf(f) { if (!f || !f.power) return null; const g = galaxyOf(f.sys); return g && g.powers[f.power] || null; }
function facWeight(f) {   // a faction's pull right now: its base, drifting slowly with the real calendar
  const R = D.fac.rules, k = politicsTick(); let s = 0; for (let i = 0; i < R.driftTicks; i++) { const r = trfRand(f.id + ':drift:' + (k - i)); s += r() * 2 - 1; }
  return Math.max(0.05, f.base * (1 + R.drift * s / R.driftTicks) * (1 + influenceBoost(f.id)));
}
function factionsIn(sysId) {   // who runs this system: each faction's share of the system (places weighted by people)
  if (!FAC()) return []; const W = facWorld();
  if (sysId === D.cluster.home.id) return (D.fac.landfall || []).map(L => ({ f: W.all[L.id], share: L.share, places: [] }));
  const g = galaxyOf(sysId); if (!g || !g.bySys[sysId]) return [];
  const tot = {}, sizeSum = {}; let all = 0;
  for (const pid in g.byPlace) { const ids = g.byPlace[pid]; if (!ids.length || g.facs[ids[0]].sys !== sysId || (D.fac.shady && isRuined(pid))) continue; const sz = g.facs[ids[0]].size || 1; all += sz;
    const w = ids.map(id => facWeight(g.facs[id])), ws = w.reduce((a, b) => a + b, 0); ids.forEach((id, i) => { tot[id] = (tot[id] || 0) + sz * w[i] / ws; (sizeSum[id] = sizeSum[id] || []).push({ place: pid, share: Math.round(100 * w[i] / ws) }); }); }
  return Object.keys(tot).map(id => ({ f: g.facs[id], share: Math.round(100 * tot[id] / all), places: sizeSum[id] })).sort((a, b) => b.share - a.share);
}
function factionsAt(placeId) { const v = villageById(placeId); if (!v) return []; const row = factionsIn(v.sys).filter(x => x.places.some(p => p.place === placeId)); return row.map(x => ({ f: x.f, share: x.places.find(p => p.place === placeId).share })).sort((a, b) => b.share - a.share); }
function factionRank(f) { if (!f) return ''; if (f.fixed) return 'Landfall (fixed)'; const top = factionsIn(f.sys)[0]; return top && top.f.id === f.id ? 'System power' : 'Local'; }
function powersIn(br) {   // each Power in a galaxy: its name here, its share of the galaxy, how many systems it's in
  const g = (facWorld() || { gal: {} }).gal[br || '']; if (!g) return []; const out = {}; let all = 0;
  for (const sy of galaxySystems(br)) { const fs = factionsIn(sy.id), pop = villagesIn(sy.id).reduce((a, v) => a + v.size, 0); all += pop; for (const x of fs) { const k = x.f.power || ''; if (!k) continue; const o = out[k] = out[k] || { sys: new Set(), w: 0 }; o.w += pop * x.share / 100; o.sys.add(sy.id); } }
  return Object.keys(g.powers).map(id => ({ id, name: g.powers[id].name, P: g.powers[id].P, share: all ? Math.round(100 * ((out[id] || {}).w || 0) / all) : 0, systems: out[id] ? out[id].sys.size : 0, rank: out[id] && out[id].sys.size >= Math.max(2, Math.ceil(galaxySystems(br).filter(s => villagesIn(s.id).length).length / 2)) ? 'Galactic' : out[id] ? 'Regional' : 'Scattered' })).sort((a, b) => b.share - a.share);
}
function factionKnown(f) { if (!f) return false; if (f.fixed) return true; const Q = vstate(); return !!Q.known[f.place] || (fstate().st[f.id] != null); }
function facStanding(fid) { return Math.round(fstate().st[fid] || 0); }
function standingWord(n) { const RK = D.fac.rules.standingRanks; let o = RK[0]; for (const k of RK) if (n >= k.min) o = k; return o; }
function powerKey(br, pid) { return 'p:' + (br || '') + ':' + pid; }
function powerStanding(br, pid) { return Math.round(fstate().st[powerKey(br, pid)] || 0); }
function renownKey(sysId) { return gidOf(sysId); }
function renownOf(sysId) { return Math.round(fstate().rn[renownKey(sysId)] || 0); }
function renownWord(n) { const RK = D.fac.rules.renownRanks; let o = RK[0]; for (const k of RK) if (n >= k.min) o = k; return o.label; }
function addRenown(sysId, n) { if (!FAC() || !sysId) return; const Q = fstate(), k = renownKey(sysId); Q.rn[k] = clamp((Q.rn[k] || 0) + n, 0, D.fac.rules.renownMax); }
function standingLog(text) { const Q = fstate(); Q.log.unshift({ t: S.t, text }); Q.log.length = Math.min(Q.log.length, 40); }
function addStanding(fid, n, why) {   // news travels: allies of their Power in the same system warm or cool with them, rivals the other way
  if (!FAC() || !n) return; const f = factionById(fid); if (!f) return; const R = D.fac.rules, Q = fstate(), lim = v => clamp(v, R.standingMin, R.standingMax);
  Q.st[fid] = lim((Q.st[fid] || 0) + n);
  if (f.fixed) { if (why) standingLog(f.name + ': ' + (n > 0 ? '+' : '') + n + ' (' + why + ')'); return; }
  const g = galaxyOf(f.sys), P = f.power && D.fac.powers[f.power];
  if (P) { const pk = powerKey(f.br, f.power); Q.st[pk] = lim((Q.st[pk] || 0) + n * R.powerShare); }
  for (const x of factionsIn(f.sys)) { const o = x.f; if (o.id === fid || !o.power || !f.power) continue;
    const m = o.power === f.power ? R.rippleAlly : (P.allies || []).includes(o.power) ? R.rippleAlly : (P.rivals || []).includes(o.power) ? R.rippleRival : 0; if (m) Q.st[o.id] = lim((Q.st[o.id] || 0) + n * m); }
  if (P && g) for (const a of P.allies || []) if (g.powers[a]) { const pk = powerKey(f.br, a); Q.st[pk] = lim((Q.st[pk] || 0) + n * R.powerShare * R.rippleAlly); }
  if (P && g) for (const a of P.rivals || []) if (g.powers[a]) { const pk = powerKey(f.br, a); Q.st[pk] = lim((Q.st[pk] || 0) + n * R.powerShare * R.rippleRival); }
  if (why) standingLog(f.name + ': ' + (n > 0 ? '+' : '') + n + ' (' + why + ')');
}
function factionsDay() {   // renown grows while we're in a system
  if (!FAC() || S.map.trip) return; const Q = fstate(), day = Math.floor(S.t / DAY), k = renownKey(S.map.here); if (Q.rnDay[k] === day) return; Q.rnDay[k] = day; addRenown(S.map.here, D.fac.rules.renownPerDay);
}
function factionsOnTrade(vid) { if (!FAC()) return; const fs = factionsAt(vid); const f = (fs.find(x => ['cooperative', 'company', 'government'].includes(x.f.type)) || fs[0] || {}).f; if (f) addStanding(f.id, D.fac.rules.trade, 'traded at ' + f.placeName); const v = villageById(vid); if (v) addRenown(v.sys, D.fac.rules.renownPerTrade); }
function factionsOnGift(pid) { if (!FAC()) return; const g = galaxyOf(S.map.here); if (!g || !g.powers[pid]) return; const Q = fstate(), pk = powerKey(g.br, pid); Q.st[pk] = clamp((Q.st[pk] || 0) + D.fac.rules.gift, -100, 100); standingLog(g.powers[pid].name + ': +' + D.fac.rules.gift + ' (a gift to their people)'); }
function factionsOnBattle(res) {   // a fight we won in a system: raiders beaten pleases the militias and governments there; the pirates' friends don't like it
  if (!FAC() || !res || res.result !== 'won') return; const sid = S.map.here; if (!sid) return; const R = D.fac.rules, fs = factionsIn(sid).map(x => x.f).filter(f => !f.fixed);
  if (res.faction === 'raiders' || !res.faction) { for (const f of fs) { if (f.type === 'militia' || f.type === 'government') { addStanding(f.id, R.raiderWin, 'drove off raiders'); if (D.fac.ledger) ledgerAdd({ k: 'inf', f: f.id, d: 0.05 }); } else if (f.power === 'pirates' || f.type === 'cartel') { addStanding(f.id, -R.raiderWin, 'drove off raiders'); if (D.fac.ledger) ledgerAdd({ k: 'inf', f: f.id, d: -0.05 }); } } }
  else { for (const f of fs) if (f.power === res.faction) addStanding(f.id, -R.battleWin, 'fought their ships'); }
  addRenown(sid, 2);
}
/* ---------- v0.139: commodities, phase B. Trade goods are their own layer, kept in the cargo hold. Every village, outpost and trading
   post has a market: its economy makes some goods (sold cheap) and wants others (bought dear). Prices drift every real hour and with the
   place's faction state, the same for anyone; what you sell or buy there moves the price, and that recovers over game days. ---------- */
const CMD = () => (D.cmd && S.cfg.switches.trade !== false ? D.cmd : null);
function cargo() { if (!S.cargo) S.cargo = {}; return S.cargo; }
function cargoUsed() { let n = 0; const C = cargo(); for (const k in C) n += C[k]; return n; }
function cargoCap() { const R = D.cmd.rules; let n = R.cargoBase + craftHold(); for (const r of okRooms('cargo_hold')) n += r.cells.length * R.holdPerCell * TIER(r).out; return Math.floor(n); }
function marketTick() { return Math.floor(facNow() / ((D.fac ? D.fac.rules.marketHours : 1) * 3600e3)); }
function placeEconomy(v) {   // one or two economies, from the kind of place and its world
  if (v.colony) return ['colony'];
  const R = D.cmd.rules, pl = planetById(v.planet) || {}, w = Object.assign({}, R.economyByKind[v.kind] || {}), b = R.economyByBiome[pl.biome] || {};
  for (const k in b) w[k] = (w[k] || 0) + b[k]; const keys = Object.keys(w), r = trfRand('eco:' + v.id), pick = () => { let x = r() * keys.reduce((a, k) => a + w[k], 0); for (const k of keys) { x -= w[k]; if (x <= 0) return k; } return keys[0]; };
  const a = pick(); let c = r() < (v.kind === 'trading_post' ? 0.7 : 0.35) ? pick() : null; if (c === a) c = null; return c ? [a, c] : [a];
}
function factionState(f) {   // a faction's mood this stretch of the calendar: worked out, not stored
  if (!f || f.fixed || !D.cmd) return null; { const fo = S.fac && S.fac.force && S.fac.force[f.id]; if (fo && facNow() < fo.until) return fo.s; }   /* v0.149: an admin test can force a mood */
  const SR = D.cmd.stateRules, k = politicsTick(), off = hstr(f.id + ':off') % 7, L = SR.minTicks + (hstr(f.id + ':len') % (SR.maxTicks - SR.minTicks + 1)), e = Math.floor((k + off) / L), r = trfRand(f.id + ':state:' + e);
  if (r() >= SR.chance) return null; const ks = Object.keys(SR.weights); let x = r() * ks.reduce((a, s) => a + SR.weights[s], 0); for (const s of ks) { x -= SR.weights[s]; if (x <= 0) return s; } return ks[0];
}
function placeState(v) { if (!FAC()) return null; if (S.blockade && S.blockade.vid === v.id && D.cmd && D.cmd.states.blockaded) return 'blockaded'; const top = factionsAt(v.id)[0]; return top ? factionState(top.f) : null; }
function placeBans(v) {   // governments and militias ban some goods; cartels ban nothing
  const out0 = placeBans0(v); try { for (const g of legalisedIn(v.sys)) out0.delete(g); } catch (e) {} return out0; }
function placeBans0(v) {
  const out = new Set(); if (!FAC()) { for (const g in D.cmd.goods) if (D.cmd.goods[g].banned === 'all' || D.cmd.goods[g].banned === 'most') out.add(g); return out; }
  const BC = D.cmd.rules.banChance;
  for (const x of factionsAt(v.id)) { if (!['government', 'militia'].includes(x.f.type)) continue; for (const g in D.cmd.goods) { const lv = D.cmd.goods[g].banned; if (lv && trfRand(x.f.id + ':ban:' + g)() < (BC[lv] || 0)) out.add(g); } }
  return out;
}
function hasCartel(v) { return FAC() ? factionsAt(v.id).some(x => x.f.type === 'cartel') : false; }
function goodMade(v, g, eco, cartel) {   // does this place make the good?
  const G = D.cmd.goods[g], pl = planetById(v.planet) || {};
  if (G.rare) return (G.rare.biomes || []).includes(pl.biome) || (G.rare.people && G.rare.people === v.pid);
  if (G.alien && v.pid === 'poignant') return false; if (G.cartelMakes && !cartel) return false;
  return G.makes.some(e => eco.includes(e));
}
function rareOrigins(g) { const G = D.cmd.goods[g], out = []; for (const sy of S.map.systems) for (const v of villagesIn(sy.id)) { const pl = planetById(v.planet) || {}; if ((G.rare.biomes || []).includes(pl.biome) || (G.rare.people && G.rare.people === v.pid)) out.push(sy); } return out; }
function marketOf(vid) {
  if (!CMD()) return null; const v = mkPlace(vid); if (!v) return null; const C = D.cmd, R = C.rules, home = v.ship && v.homeId ? villageById(v.homeId) : null, eco = v.ship ? (home ? placeEconomy(home) : ['tourism', 'industrial']) : placeEconomy(v), st = v.ship || v.colony ? null : placeState(v), S0 = st ? C.states[st] : null, bans = v.ship || v.colony ? new Set(Object.keys(C.goods).filter(g => C.goods[g].banned && C.goods[g].banned !== 'few')) : placeBans(v), cartel = v.ship || v.colony ? false : hasCartel(v), tick = marketTick(), day = Math.floor(S.t / DAY);
  const M = (S.mk = S.mk || {}), mine = M[vid] = M[vid] || {}, sy = sysOf(v.sys), rows = [], SM = standingMul(v);
  for (const g in C.goods) {
    const G = C.goods[g], made = goodMade(v, g, eco, cartel), wanted = !made && (G.rare ? true : G.wants.some(e => eco.includes(e)) || (G.cartelWants && cartel)), banned = bans.has(g), under = banned && cartel;
    let p = R.tiers[G.tier] * (made ? R.makerMul : wanted ? R.wantMul : R.otherMul);
    if (G.rare && !made) { const os = rareOrigins(g); if (os.length && sy) { const d = Math.min(...os.map(o => Math.hypot(o.x - sy.x, o.y - sy.y))); p = R.tiers[G.tier] * Math.min(R.rareMax, 1 + R.rareDistance * d / 10); } }
    const r = trfRand(vid + ':' + g + ':h' + tick); p *= 1 + R.hourDrift * (r() * 2 - 1);
    if (S0) { p *= (S0.groups || {})[G.group] || 1; p *= (S0.goods || {})[g] || 1; p *= S0.all || 1; if (made && S0.own) p *= S0.own; }
    if (under) p *= R.under; if (v.ship) p *= R.shipMarkup || 1; if (FAC() && D.fac.ledger) p *= scarcity(sy ? sy.br || '' : '', g);
    const im = mine[g] || { n: 0, d: day }, left = im.n * Math.max(0, 1 - R.recoverPerDay * (day - im.d)), sold = Math.max(0, left), bought = Math.max(0, -left);
    const buy = Math.max(1, Math.round(p * (1 + R.spread) * (1 + R.impact * bought) * SM.buy)), sell = Math.max(1, Math.round(p * (1 - R.spread) * Math.max(R.impactMin, 1 - R.impact * sold) * (S0 && S0.buy ? S0.buy : 1) * SM.sell));
    const stockFull = G.rare ? R.rareStock : R.stock, rs = M['_s' + vid] = M['_s' + vid] || {}, stk = rs[g] && day - rs[g].d < 5 ? rs[g].n : 0;
    rows.push({ good: g, G, made, wanted, banned, under, buy, sell, stock: made && (!banned || under) ? Math.max(0, stockFull - stk) : 0, canSell: !banned || under });
  }
  return { v, eco, state: st, S0, bans, cartel, rows, here: !S.map.trip && S.map.here === v.sys };
}
function tradeWhy(vid) {
  const v = mkPlace(vid); if (!v) return vid && vid.indexOf('ship:') === 0 ? 'They’ve moved on.' : 'Not available.'; if (!CMD()) return 'Trade is switched off.'; const Q = vstate();
  if (v.ship) return v.pid && v.pid !== 'poignant' && !trafficMet(v.pid) ? 'You haven’t made contact with the ' + peopleName(v.pid) + ' yet.' : '';
  if (v.colony) return S.map.trip || S.map.here !== v.sys ? 'You need to be in their system to trade.' : '';
  if (!Q.known[vid]) return 'You haven’t found them yet.'; if (SHD() && isRuined(vid)) return 'Only ruins are left.'; if (S.map.trip || S.map.here !== v.sys) return 'You need to be in their system to trade.'; if (!trafficMet(v.pid)) return 'You haven’t made contact with the ' + peopleName(v.pid) + ' yet.';
  const top = FAC() ? factionsAt(vid)[0] : null; if (top && facStanding(top.f.id) <= -60) return top.f.name + ' won’t trade with us.';
  return '';
}
function liveRoom() { return okRooms('xeno_lab').length + okRooms('cryo_bay').length > 0; }
function buyGood(vid, g, n) {
  const why = tradeWhy(vid); if (why) return why; const m = marketOf(vid), row = m.rows.find(x => x.good === g); n = Math.max(1, Math.floor(n || 1));
  if (!row || !row.made || (row.banned && !row.under)) return 'They don’t sell that here.'; if (row.stock < n) return row.stock ? 'They only have ' + row.stock + ' left.' : 'Sold out for now. Stock comes back in a few days.';
  if (cargoUsed() + n > cargoCap()) return 'The hold is full: ' + cargoUsed() + ' of ' + cargoCap() + '. Build a cargo hold, or sell or move something.';
  if (row.G.live && !liveRoom()) return 'Live cargo needs a xeno lab or a cryo bay to keep it in.';
  const cost = row.buy * n, G = econ(); if (G.treasury < cost) return 'That costs ' + cost + ' credits; the treasury has ' + Math.floor(G.treasury) + '.';
  G.treasury -= cost; cargo()[g] = (cargo()[g] || 0) + n; try { notePaid(g, n, row.buy); } catch (e) {} const day = Math.floor(S.t / DAY), M = S.mk[vid], im = M[g] || { n: 0, d: day }, R = D.cmd.rules;
  M[g] = { n: im.n * Math.max(0, 1 - R.recoverPerDay * (day - im.d)) - n, d: day }; const rs = S.mk['_s' + vid]; rs[g] = rs[g] && day - rs[g].d < 5 ? { n: rs[g].n + n, d: rs[g].d } : { n, d: day };
  tradeTouch(vid); log('Bought ' + n + ' ' + row.G.label.toLowerCase() + ' at ' + m.v.name + ' for ' + cost + ' credits' + (row.under ? ' (under the counter)' : '') + '.', 'info'); return '';
}
function sellGood(vid, g, n) {
  const why = tradeWhy(vid); if (why) return why; const m = marketOf(vid), row = m.rows.find(x => x.good === g); n = Math.max(1, Math.floor(n || 1));
  if ((cargo()[g] || 0) < n) return 'We only have ' + (cargo()[g] || 0) + '.'; if (!row || !row.canSell) return 'That’s banned here, and nobody will touch it.';
  // sell one unit at a time: the price slides as we sell
  const day = Math.floor(S.t / DAY), M = S.mk[vid], R = D.cmd.rules, im = M[g] || { n: 0, d: day }, left = im.n * Math.max(0, 1 - R.recoverPerDay * (day - im.d)), sold0 = Math.max(0, left), f = s0 => Math.max(R.impactMin, 1 - R.impact * s0), base = row.sell / f(sold0);
  let got = 0; for (let i = 0; i < n; i++) got += Math.max(1, Math.round(base * f(sold0 + i))); M[g] = { n: left + n, d: day };
  cargo()[g] -= n; if (!cargo()[g]) delete cargo()[g]; econ().treasury += got;
  if (HT() && !m.v.ship) try { watchCheck(m.v.sys, HT().smuggling.onTrade); } catch (e) {}
  tradeTouch(vid); log('Sold ' + n + ' ' + row.G.label.toLowerCase() + ' at ' + m.v.name + ' for ' + got + ' credits' + (row.under ? ' (under the counter)' : '') + '.', 'info'); return '';
}
function tradeTouch(vid) { if (String(vid).indexOf('ship:') === 0 || String(vid).indexOf('col:') === 0) return; const Q = vstate(), day = Math.floor(S.t / DAY), v = villageById(vid); if (Q.tday[vid] !== day) { if (v && S.peoples[v.pid]) S.peoples[v.pid].attitude = Math.min(100, (S.peoples[v.pid].attitude || 0) + D.vlg.rules.standingPerTrade); factionsOnTrade(vid); Q.tday[vid] = day; } }
function toStores(g, n) {   // goods named like ship supplies can go to stores; food also gives the galley a lift
  const G = D.cmd.goods[g]; n = Math.max(1, Math.floor(n || 1)); if (!G || !G.stores) return 'That can’t go to stores.'; if ((cargo()[g] || 0) < n) return 'We only have ' + (cargo()[g] || 0) + '.';
  cargo()[g] -= n; if (!cargo()[g]) delete cargo()[g]; S.res[G.stores] = (S.res[G.stores] || 0) + n;
  if (G.group === 'food') { const R = D.cmd.rules, day = Math.floor(S.t / DAY), E = (S.eat = S.eat || {}); E[g] = day; for (const k in E) if (day - E[k] > 7) delete E[k];
    const variety = Object.keys(E).length, mood = Math.min(R.galleyMaxMood, R.galleyMood + R.galleyVariety * (variety - 1)), days = Math.min(R.galleyMaxDays, 1 + Math.floor(n / R.galleyBoostPer));
    for (const p of working()) { const old = (p.moodlets || []).find(m => m.text === 'Good eating'); if (!old || old.until < S.t + days * DAY || old.v < mood) moodlet(p, 'Good eating', Math.max(mood, old ? old.v : 0), Math.max(days, old ? Math.ceil((old.until - S.t) / DAY) : 0)); }
    log('Sent ' + n + ' ' + G.label.toLowerCase() + ' to the galley: good eating for ' + days + ' day' + (days > 1 ? 's' : '') + (variety > 1 ? ', and the variety helps' : '') + '.', 'good'); }
  else log('Moved ' + n + ' ' + G.label.toLowerCase() + ' into the ship’s ' + G.stores + '.', 'info');
  return '';
}
function adminCargo() { const ks = Object.keys(D.cmd.goods), C = cargo(); for (const g of ['grains', 'iron', 'medkits', ks[Math.floor(rand() * ks.length)]]) C[g] = (C[g] || 0) + 5; return cargoUsed(); }
/* v0.140: passing traders carry a market of their own (what their home port makes); craft with cargo modules add to the hold while docked;
   crewed rooms gather a little; goods travel between fleet mates as gifts and trades. */
function craftHold() { const R = D.cmd.rules; let n = 0; for (const c of S.fleet || []) if (c.built && !craftOut(c)) n += Math.floor((craftStats(c).cargo || 0) / (R.craftCargoDiv || 3)); return n; }
function shipPlace(id) {   // a trader in our system, as a market: it sells what its home port makes, at a small markup, and deals in no contraband
  const fid = id.slice(5), f = trafficHere().find(x => x.id === fid && (x.kind === 'trader' || x.kind === 'poignant')); if (!f) return null;
  const home = villagesIn(f.home || '')[0] || null;
  return { id, ship: true, f, sys: locSys(), kind: 'trading_post', name: f.name, pid: f.pid || (home && home.pid) || 'poignant', planet: home ? home.planet : null, size: 1, homeId: home ? home.id : null };
}
function mkPlace(id) { return typeof id === 'string' && id.indexOf('ship:') === 0 ? shipPlace(id) : typeof id === 'string' && id.indexOf('col:') === 0 ? colonyPlace(id.slice(4)) : villageById(id); }
function gatherDay() {   // crewed rooms put a little into the hold
  const GA = CMD() && D.cmd.gather; if (!GA || (S.cfg.gather === false)) return; const R = D.cmd.rules, acc = (S.gath = S.gath || {});
  for (const type in GA) { if (type[0] === '_') continue; const G0 = GA[type], rooms = okRooms(type); if (!rooms.length) continue; if (G0.needsHerds && !(S.herds || []).some(h => h.count > 0)) continue;
    const duties = stationDuties(type), crew = working().filter(p => duties.includes(p.duty)).length, staffed = Math.min(rooms.length, crew); if (!staffed) continue;
    const out = rooms.slice(0, staffed).reduce((a, r) => a + TIER(r).out, 0); acc[type] = (acc[type] || 0) + G0.perDay * out;
    const ks = Object.keys(G0.goods), wt = ks.reduce((a, k) => a + G0.goods[k], 0), rr = trfRand(S.seed + ':gath:' + type + ':' + Math.floor(S.t / DAY));
    while (acc[type] >= 1) { if (cargoUsed() >= cargoCap()) { acc[type] = Math.min(acc[type], 1); break; }
      if (G0.costs && Object.keys(G0.costs).some(k => (S.res[k] || 0) < G0.costs[k])) break; for (const k in G0.costs || {}) S.res[k] -= G0.costs[k];
      let x = rr() * wt, g = ks[0]; for (const k of ks) { x -= G0.goods[k]; if (x <= 0) { g = k; break; } } cargo()[g] = (cargo()[g] || 0) + 1; acc[type] -= 1; } }
}
function goodsRoom(n) { return !D.cmd ? 'Trade is switched off.' : cargoUsed() + n <= cargoCap() ? '' : 'No room in the hold for ' + n + ' more (' + cargoUsed() + ' of ' + cargoCap() + ').'; }
function dumpGood(g, n) { n = Math.max(1, Math.floor(n || 1)); if ((cargo()[g] || 0) < n) return 'We only have ' + (cargo()[g] || 0) + '.'; cargo()[g] -= n; if (!cargo()[g]) delete cargo()[g]; log('Jettisoned ' + n + ' ' + D.cmd.goods[g].label.toLowerCase() + '.', 'info'); return ''; }
/* ---------- v0.141: phase C1. The galaxy record (lasting changes players cause, shared through check-ins), production and scarcity,
   who things belong to, job boards, standing effects and selling charts. ---------- */
function ledgerOwn() { if (!S.gl) S.gl = []; return S.gl; }
function ledgerAll() {   // ours plus every fleet mate's, newest first; entries older than keepDays drop off (ruins never do)
  const L = D.fac.ledger, now = facNow(), F0 = S.fh, key = (FCACHE.lv || 0) + '|' + ledgerOwn().length + '|' + Math.floor(now / 3600e3) + '|' + (F0 && F0.members ? F0.members.map(m => m.id + ':' + (m.info && m.info.gl ? m.info.gl.length + ':' + (m.info.gl[0] || {}).t : 0)).join(',') : '');
  if (FCACHE.la && FCACHE.la.key === key) return FCACHE.la.out; const out = [];
  const ok = e => e && (e.k === 'ruin' || e.k === 'own' || e.k === 'law' || now - e.t < L.keepDays * 86400e3);
  for (const e of ledgerOwn()) if (ok(e)) out.push(e);
  const F = S.fh; if (F && F.joined) for (const m of F.members || []) if (m.id !== F.id && m.status === 'active' && m.info && Array.isArray(m.info.gl)) for (const e of m.info.gl.slice(0, 80)) if (ok(e)) out.push(e);
  FCACHE.la = { key, out }; return out;
}
function ledgerAdd(e) { if (!FAC()) return; const L = ledgerOwn(); L.unshift(Object.assign({ t: facNow() }, e)); const keep = D.fac.ledger.keepDays * 86400e3, now = facNow(); S.gl = L.filter((x, i) => i < 200 && (x.k === 'ruin' || x.k === 'own' || x.k === 'law' || now - x.t < keep)); FCACHE.lv = (FCACHE.lv || 0) + 1; }
function ledgerInfo() { if (!FAC()) return undefined; const n = D.fac.ledger.share; return ledgerOwn().slice(0, n).map(e => Object.assign({}, e, { t: Math.round(e.t) })); }
function fade(e) { return e.k === 'ruin' || e.k === 'own' ? 1 : Math.pow(0.5, (facNow() - e.t) / (D.fac.ledger.halfLifeDays * 86400e3)); }
function influenceBoost(fid) { let s = 0; for (const e of ledgerAll()) if (e.k === 'inf' && e.f === fid) s += e.d * fade(e); return clamp(s, -0.8, 2); }
function outputMul(vid, g) {   // what players have done to a place's output of a good (1 = untouched)
  let m = 1; for (const e of ledgerAll()) { if (e.p !== vid) continue; if (e.k === 'ruin') return 0; if (e.k === 'out' && (!e.g || e.g === g)) m *= 1 - (1 - e.m) * fade(e); } return Math.max(0, m); }
function placeProd(v, g, eco, cartel) { return goodMade(v, g, eco, cartel) ? Math.sqrt(Math.max(1, v.size || 1)) * outputMul(v.id, g) : 0; }
function scarcity(br, g) {   // the galaxy's supply of a good against what it would make untouched: less made, dearer everywhere
  const key = 'sc|' + (br || '') + '|' + (FCACHE.lv || 0) + '|' + marketTick() + '|' + ledgerAll().length; FCACHE.sc = FCACHE.sc || {};
  if (!FCACHE.sc[key]) { const now = {}, base = {}; for (const sy of galaxySystems(br)) for (const v of villagesIn(sy.id)) { const eco = placeEconomy(v), ca = hasCartel(v); for (const k in D.cmd.goods) if (goodMade(v, k, eco, ca)) { const b = Math.sqrt(Math.max(1, v.size || 1)); base[k] = (base[k] || 0) + b; now[k] = (now[k] || 0) + b * outputMul(v.id, k); } }
    const f = {}; for (const k in base) f[k] = clamp(Math.pow(base[k] / Math.max(0.01, now[k]), 0.5), 1, 2.5); FCACHE.sc = { [key]: f }; }
  return FCACHE.sc[key][g] || 1;
}
function placeOwner(vid) { for (const e of ledgerAll()) if (e.k === 'own' && e.p === vid) return e.by || 'us'; const top = FAC() ? factionsAt(vid)[0] : null; return top ? top.f.id : null; }
function shipFaction(f) {   // a passing ship flies for someone: a trader for a company, co-op or the guild near home; a raider for the pirates or a cartel
  if (!FAC() || !f) return null; const sid = f.home || locSys(), fs = factionsIn(sid).map(x => x.f).filter(x => !x.fixed), r = trfRand('shipfac:' + f.id);
  const pick = arr => arr.length ? arr[Math.floor(r() * arr.length)].id : null;
  if (f.kind === 'raider') return pick(fs.filter(x => x.power === 'pirates' || x.type === 'cartel'));
  return pick(fs.filter(x => ['company', 'cooperative'].includes(x.type) || x.power === 'traders')) || pick(fs);
}
function raiderFactionIn(sid) { if (!FAC()) return null; const fs = factionsIn(sid).map(x => x.f).filter(x => x.power === 'pirates' || x.type === 'cartel'); return fs.length ? fs[0].id : null; }
function holdings() { if (!S.holdings) S.holdings = []; for (const h of S.holdings) if (!h.id) h.id = 'h' + (S.uid++); return S.holdings; }   /* v0.148: each holding has its own id (a place can hold both our business and our land) */
function findHolding(key) { const H = holdings(); return H.find(x => x.id === key) || H.find(x => x.vid === key) || null; }
function standingMul(v) { if (!FAC() || !v || v.ship) return { buy: 1, sell: 1 }; const top = factionsAt(v.id)[0]; if (!top) return { buy: 1, sell: 1 }; const w = standingWord(facStanding(top.f.id)).label, E = D.fac.standingEffects || {}; return E[w] || { buy: 1, sell: 1 }; }
/* job boards */
function fjobs() { if (!S.fj) S.fj = { active: [], done: {} }; return S.fj; }
function landfallPlace(v) { return v && v.sys === D.cluster.home.id; }
function posterOf(v, r) { if (landfallPlace(v)) { const L = D.fac.landfall; return factionById(L[Math.floor(r() * L.length)].id); } const fs = factionsAt(v.id); if (!fs.length) return null; let x = r() * fs.reduce((a, q) => a + q.share, 0); for (const q of fs) { x -= q.share; if (x <= 0) return q.f; } return fs[0].f; }
function standingTier(n) { const T = D.fac.jobs.tierAt; return n >= T[2] ? 2 : n >= T[1] ? 1 : n >= T[0] ? 0 : -1; }
function boardOf(vid) {   // what's on offer here this stretch of the calendar
  if (!FAC() || !D.fac.jobs) return []; const v = villageById(vid); if (!v || (SHD() && isRuined(vid))) return []; const J = D.fac.jobs, tick = politicsTick(), r = trfRand('board:' + vid + ':' + tick), out = [];
  const n = J.perBoard[0] + Math.floor(r() * (J.perBoard[1] - J.perBoard[0] + 1)), places = galaxyPlaces(sysOf(v.sys) && sysOf(v.sys).br || '').filter(p => p.sys !== v.sys), sy = sysOf(v.sys), st = placeState(v), m = marketOf(vid);
  for (let i = 0; i < n; i++) {
    const f = posterOf(v, r); if (!f) break; const by = J.byType[f.type] || { courier: 1 }; let ks = Object.keys(by), type;
    if (st === 'famine' || st === 'outbreak') { if (i === 0) type = 'relief'; }
    if (!type) { let x = r() * ks.reduce((a, k) => a + by[k], 0); type = ks[0]; for (const k of ks) { x -= by[k]; if (x <= 0) { type = k; break; } } }
    const T = J.types[type], tier = Math.min(2, Math.floor(r() * r() * 3)), id = 'j' + hstr(vid + ':' + tick + ':' + i).toString(36), j = { id, type, tier, poster: f.id, posterName: f.name, at: vid, atName: v.name, sys: v.sys };
    if (['courier', 'cargo', 'escort'].includes(type)) { if (!places.length) continue; const ds = places.map(p => [p, lyBetween(sysOf(p.sys), sy)]).sort((a, b) => a[1] - b[1]).slice(0, 8), d = ds[Math.floor(r() * ds.length)]; j.dest = d[0].id; j.destName = d[0].name; j.destSys = d[0].sys; j.ly = d[1]; }
    if ((type === 'bounty' || type === 'hit') && landfallPlace(v)) continue;
    if (type === 'hit') { const allP = galaxyPlaces(sy.br || ''), tp = hitTarget(f, allP, r); if (!tp) continue; const HK = J.hitKinds, ks2 = Object.keys(HK).filter(k => !HK[k].tier || tier >= HK[k].tier); let x2 = r() * ks2.reduce((a, k) => a + HK[k].w, 0), sk = ks2[0]; for (const k of ks2) { x2 -= HK[k].w; if (x2 <= 0) { sk = k; break; } }
      j.dest = tp.id; j.destName = tp.name; j.destSys = tp.sys; j.ly = lyBetween(sysOf(tp.sys), sy); j.shady = sk; j.targetFac = topOf(tp.id).id; j.targetFacName = topOf(tp.id).name; j.cover = r() < J.coverChance; if (sk === 'blockade') j.bdays = HK.blockade.days[0] + Math.floor(r() * (HK.blockade.days[1] - HK.blockade.days[0] + 1)); }
    if (type === 'defend') { const ds = [v].concat(places).filter(p => !isRuined(p.id) && !landfallPlace(p)).slice(0, 6), d = ds[Math.floor(r() * ds.length)]; if (!d) continue; j.dest = d.id; j.destName = d.name; j.destSys = d.sys; j.ly = lyBetween(sysOf(d.sys), sy); }
    if (type === 'bounty') { const ds = [sy].concat(places.map(p => sysOf(p.sys))).filter(Boolean).filter((q, k, arr) => arr.indexOf(q) === k).map(q => [q, lyBetween(q, sy)]).sort((a, b) => a[1] - b[1]).slice(0, 5), d = ds[Math.floor(r() * ds.length)]; j.destSys = d[0].id; j.ly = d[1]; j.target = bountyTarget(id); }
    if (type === 'cargo') { const made = m ? m.rows.filter(x => x.made && !x.banned && !x.G.live && !x.G.rare) : []; if (!made.length) continue; const g = made[Math.floor(r() * made.length)]; j.good = g.good; j.n = T.n[0] + Math.floor(r() * (T.n[1] - T.n[0] + 1)); }
    if (type === 'supply' || type === 'relief') { const grp = type === 'relief' ? (st === 'famine' ? 'food' : 'medical') : null, want = m ? m.rows.filter(x => !x.G.rare && !x.G.live && x.canSell && (grp ? x.G.group === grp : x.wanted)) : []; if (!want.length) continue; const g = want[Math.floor(r() * want.length)]; j.good = g.good; j.n = T.n[0] + Math.floor(r() * (T.n[1] - T.n[0] + 1)); j.pay = Math.round(g.sell * j.n * T.mul * J.tierPay[tier]); j.state = st; }
    if (type === 'rescue' || type === 'scan') { const ds = [sy].concat(places.map(p => sysOf(p.sys))).filter(Boolean).filter((q, k, arr) => arr.indexOf(q) === k && q.id !== D.cluster.home.id).concat(S.map.systems.filter(q => (q.br || '') === (sy.br || '') && q.id !== D.cluster.home.id && lyBetween(q, sy) < 40 && (q.planets || []).some(pl => pl.biome !== 'gas_giant')))
        .filter((q, k, arr) => arr.indexOf(q) === k && (type === 'rescue' ? q.id !== sy.id : (q.planets || []).some(pl => pl.biome !== 'gas_giant' && !(pl.scan >= 1)))).map(q => [q, lyBetween(q, sy)]).sort((a, b) => a[1] - b[1]).slice(0, 6);   /* v0.157: rescue and scan jobs */
      if (!ds.length) continue; const d = ds[Math.floor(r() * ds.length)]; j.destSys = d[0].id; j.ly = d[1]; if (type === 'rescue') { j.n = T.n[0] + Math.floor(r() * (T.n[1] - T.n[0] + 1)); j.home = v.name; } }
    if (type === 'survey') { const pls = []; for (const q of [sy].concat(places.map(p => sysOf(p.sys))).filter(Boolean)) for (const pl of q.planets || []) if ((pl.scan || 0) < 2 && pl.biome !== 'gas_giant') pls.push([pl, q]); if (!pls.length) continue; const [pl, q] = pls[Math.floor(r() * Math.min(pls.length, 6))]; j.planet = pl.id; j.planetName = pl.name; j.destSys = q.id; j.ly = lyBetween(q, sy); }
    if (j.pay == null) j.pay = Math.round((T.pay[0] + T.pay[1] * (j.ly || 0)) * J.tierPay[tier]);
    j.days = Math.round(T.days[0] + T.days[1] * (j.ly || 0)); j.label = fjobText(j); out.push(j);
  }
  return out;
}
function fjobText(j) { const T = D.fac.jobs.types[j.type], G = j.good && D.cmd ? D.cmd.goods[j.good] : null, dsy = sysOf(j.destSys);
  const HKt = j.shady && D.fac.jobs.hitKinds[j.shady] ? D.fac.jobs.hitKinds[j.shady].text.replace('{days}', j.bdays || '').replace('{faction}', j.targetFacName || '') : '';
  return T.about.replace('{poster}', j.posterName || '').replace('{deed}', HKt + (j.cover ? '. They’ll cover for us' : '')).replace('{target}', j.target || '').replace('{dest}', (j.destName || '') + (dsy ? ' in ' + dsy.name : '')).replace('{n}', j.n || '').replace('{good}', G ? G.label.toLowerCase() : '').replace('{planet}', j.planetName || '').replace('{home}', j.home || j.atName || '').replace('{sys}', dsy ? dsy.name : '').replace('{state}', j.state && D.cmd.states[j.state] ? D.cmd.states[j.state].label : ''); }
function jobWhy(j) {
  if (!j) return 'That job is gone.'; const Q = fjobs(), J = D.fac.jobs; if (Q.done[j.id] || Q.active.some(x => x.id === j.id)) return 'Already taken.';
  if (Q.active.length >= J.maxActive) return 'We already have ' + J.maxActive + ' jobs on. Finish or drop one first.';
  const st = facStanding(j.poster); if (standingTier(st) < 0) return 'They won’t give us work.'; if (standingTier(st) < j.tier) return 'They only give this to captains they rate ' + ['Neutral', 'Cordial', 'Friendly'][j.tier] + ' or better.';
  if (S.map.trip || S.map.here !== j.sys) return 'You need to be in their system to take it.';
  if (j.type === 'cargo' && cargoUsed() + j.n > cargoCap()) return 'No room in the hold for ' + j.n + ' ' + D.cmd.goods[j.good].label.toLowerCase() + ' (' + cargoUsed() + ' of ' + cargoCap() + ').';
  return '';
}
function takeJob(vid, id) {
  const j = boardOf(vid).find(x => x.id === id), why = jobWhy(j); if (why) return why; const Q = fjobs(), a = Object.assign({}, j, { taken: S.t, until: S.t + j.days * DAY });
  if (j.type === 'cargo') cargo()[j.good] = (cargo()[j.good] || 0) + j.n;
  if (j.dest) { const dv = villageById(j.dest); if (dv && !vstate().known[dv.id]) discoverVillage(dv, 'job', true); }
  if (j.type === 'escort') { const c = addContract({ type: 'escort_convoy', sys: j.sys, to: j.destSys, label: j.posterName + ' needs an escort to ' + j.destName, until: a.until, fac: j.poster, job: j.id }); if (!c) return 'They already have an escort job running here.'; a.contract = c.id; }
  Q.active.push(a); log('📋 Took a job for ' + j.posterName + ': ' + j.label + ' About ' + j.days + ' days.', 'info'); return '';
}
function dropJob(id) { const Q = fjobs(), a = Q.active.find(x => x.id === id); if (!a) return 'No such job.'; jobFail(a, 'we dropped it'); return ''; }
function jobFail(a, why) { const Q = fjobs(); Q.active = Q.active.filter(x => x !== a); Q.done[a.id] = 'failed'; addStanding(a.poster, D.fac.jobs.failStanding, 'a job ' + (why || 'not done')); if (a.contract) S.contracts = (S.contracts || []).filter(c => c.id !== a.contract);
  log('📋 Job for ' + a.posterName + ' ' + (why || 'not done') + '. They’ll remember.', 'warn'); }
function jobDone(a, extra) {
  const Q = fjobs(), J = D.fac.jobs; Q.active = Q.active.filter(x => x !== a); Q.done[a.id] = 'done'; const pay = Math.round(a.pay * (extra || 1)); econ().treasury += pay;
  addStanding(a.poster, J.tierStanding[a.tier], 'a job done'); if ((a.type === 'relief' || a.type === 'defend') && D.cmd && D.cmd.own) ledgerAdd({ k: 'help', p: a.type === 'defend' ? a.dest : a.at }); const f = factionById(a.poster); if (f && f.sys) addRenown(f.sys, J.renown); ledgerAdd({ k: 'inf', f: a.poster, d: J.influence });
  log('📋 Job done for ' + a.posterName + ': paid ' + pay + ' credits. ' + (D.fac.jobs.types[a.type] || {}).label + '.', 'good');
}
function handOver(id) {   // supply and relief: hand over goods at the place that asked
  const Q = fjobs(), a = Q.active.find(x => x.id === id); if (!a) return 'No such job.'; if (S.map.trip || S.map.here !== a.sys) return 'Take it to ' + a.atName + '.';
  if ((cargo()[a.good] || 0) < a.n) return 'We have ' + (cargo()[a.good] || 0) + ' of ' + a.n + '.'; cargo()[a.good] -= a.n; if (!cargo()[a.good]) delete cargo()[a.good]; jobDone(a); return '';
}
function jobsDay() {   // deliveries and surveys finish themselves; late jobs fail
  if (!FAC() || !S.fj) return; const Q = fjobs();
  for (const a of Q.active.slice()) {
    if (S.t > a.until) { if (a.type === 'cargo') { /* the goods stay aboard: that's stealing, and they'll know */ } jobFail(a, 'ran out of time'); continue; }
    const at = !S.map.trip && S.map.here === a.destSys;
    if (a.type === 'courier' && at) jobDone(a);
    else if (a.type === 'cargo' && at && (cargo()[a.good] || 0) >= a.n) { cargo()[a.good] -= a.n; if (!cargo()[a.good]) delete cargo()[a.good]; jobDone(a); }
    else if (a.type === 'survey') { const pl = planetById(a.planet); if (pl && (pl.scan || 0) >= 2) jobDone(a); }
    else if (a.type === 'scan') { const q = sysOf(a.destSys); if (q && (q.planets || []).filter(pl => pl.biome !== 'gas_giant').every(pl => (pl.scan || 0) >= 1)) jobDone(a); }
    else if (a.type === 'rescue') { if (!a.picked && at) { a.picked = true; log('🛟 We found the ' + a.posterName + ' crew stranded in ' + (sysOf(a.destSys) || {}).name + ' and took all ' + a.n + ' aboard. Now home to ' + a.atName + '.', 'good'); }
      else if (a.picked && !S.map.trip && S.map.here === a.sys) { log('🛟 The ' + a.n + ' we rescued are home with ' + a.posterName + '.', 'good'); jobDone(a); } }
  }
}
function jobOnContract(c, ok) { if (!c || !c.job) return; const a = fjobs().active.find(x => x.id === c.job); if (!a) return; if (ok) jobDone(a); else jobFail(a, 'went wrong'); }
/* charts */
function chartBuyer(vid) { const v = villageById(vid); if (!v) return null; const top = landfallPlace(v) ? factionById(D.fac.landfall[0].id) : (factionsAt(vid)[0] || {}).f; if (!top) return null; return { key: top.power ? powerKey(top.br, top.power) : top.id, f: top }; }
function chartsFor(vid) {
  if (!FAC() || !D.fac.charts) return { list: [], total: 0 }; const v = villageById(vid), b = chartBuyer(vid); if (!v || !b) return { list: [], total: 0 }; const C = D.fac.charts, sold = ((S.charts || {})[b.key]) || {}, sy0 = sysOf(v.sys), br = sy0.br || '';
  const list = []; for (const sy of S.map.systems) { if (sy.id === v.sys || (sy.br || '') !== br || sy.id === D.cluster.home.id) continue; const lv = chartLevel(sy), had = sold[gidOf(sy.id)] || 0; if (lv >= 2 && lv > had) list.push({ sys: sy.id, name: sy.name, lv, had, pay: Math.round(C.perLevel * (lv - had) + C.perLy * lyBetween(sy, sy0)) }); }
  return { list, total: list.reduce((a, x) => a + x.pay, 0), buyer: b };
}
function sellCharts(vid) {
  const why = tradeWhy(vid); if (why) return why; const c = chartsFor(vid); if (!c.list.length) return 'They already have everything we know.'; const C = D.fac.charts;
  S.charts = S.charts || {}; const sold = S.charts[c.buyer.key] = S.charts[c.buyer.key] || {}; for (const x of c.list) sold[gidOf(x.sys)] = x.lv;
  econ().treasury += c.total; const st = Math.min(C.standingMax, Math.max(1, Math.round(c.list.length / C.standingPer))); addStanding(c.buyer.f.id, st, 'bought our charts');
  log('🗺 Sold charts of ' + c.list.length + ' system' + (c.list.length > 1 ? 's' : '') + ' to ' + c.buyer.f.name + ' for ' + c.total + ' credits.', 'good'); return '';
}
/* ---------- v0.142: phase C2. Bounty hunting on job boards (fought as a Flagship hunt) and engineers: made fresh for every galaxy,
   each with Mk IV plans for a room type or two and a few signature mods. ---------- */
function bountyTarget(id) { const T = D.fac.jobs.targets, r = trfRand('target:' + id), pk = a => a[Math.floor(r() * a.length)]; return pk(T.first) + ' ' + pk(T.epithet) + ' of the ' + pk(T.ship); }
function engageBounty(id) {   // called when we go after a bounty: the next Flagship hunt counts for it
  const a = fjobs().active.find(x => x.id === id); if (!a || (a.type !== 'bounty' && a.type !== 'defend')) return 'No such job.'; if (S.map.trip || S.map.here !== a.destSys) return 'They were last seen in ' + (sysOf(a.destSys) || {}).name + '.';
  fjobs().engaged = id; return '';
}
function bountyOnBattle(res) { const Q = S.fj; if (!Q || !Q.engaged) return; const a = Q.active.find(x => x.id === Q.engaged); Q.engaged = null; if (!a || res.mission !== (a.type === 'defend' ? 'skirmish' : 'flagship')) return; if (res.result === 'won') { jobDone(a); addRenown(a.destSys, 3); } else log(a.type === 'defend' ? '🛡 The raiders held at ' + a.destName + '. We can try again before time runs out.' : '🎯 ' + a.target + ' got away this time. The bounty stands until it runs out.', 'warn'); }
/* engineers */
function engineersIn(br) {   // the same engineers for anyone who looks at this galaxy
  const W = facWorld(); if (!W || !D.fac.engineers) return []; const g = W.gal[br || '']; if (!g) return []; if (g.eng) return g.eng;
  const E = D.fac.engineers, r = trfRand('eng:' + g.seed), places = galaxyPlaces(br).filter(v => v.kind !== 'village'), pool = places.length >= 3 ? places : galaxyPlaces(br), specs = Object.keys(E.specialties), out = [], usedP = new Set();
  const n = Math.min(pool.length, E.perGalaxy[0] + Math.floor(r() * (E.perGalaxy[1] - E.perGalaxy[0] + 1)));
  for (let i = 0; i < n; i++) {
    let v = null; for (let t = 0; t < 20 && (!v || usedP.has(v.id)); t++) v = pool[Math.floor(r() * pool.length)]; if (!v || usedP.has(v.id)) break; usedP.add(v.id);
    const spec = specs[(Math.floor(r() * specs.length) + i) % specs.length], SP = E.specialties[spec], rooms = SP.rooms.slice(), mk4 = [];
    const k = 1 + (r() < 0.5 ? 1 : 0); for (let q = 0; q < k && rooms.length; q++) mk4.push(rooms.splice(Math.floor(r() * rooms.length), 1)[0]);
    const mods = Object.keys(E.mods).filter(m => E.mods[m].spec === spec || E.mods[m].spec === '*'), mine = []; const m = 2 + (r() < 0.5 ? 1 : 0); for (let q = 0; q < m && mods.length; q++) mine.push(mods.splice(Math.floor(r() * mods.length), 1)[0]);
    const name = E.first[Math.floor(r() * E.first.length)] + ' ' + (r() < 0.5 ? E.titles[Math.floor(r() * E.titles.length)] : D.fac.fill.Surname[Math.floor(r() * D.fac.fill.Surname.length)]);
    out.push({ id: 'e' + hstr(g.seed + ':' + v.id).toString(36), name, spec, place: v.id, placeName: v.name, sys: v.sys, mk4, mods: mine, material: SP.material[Math.floor(r() * SP.material.length)] });
  }
  g.eng = out; return out;
}
function engineerById(id) { for (const b of [''].concat(galaxySeeds().map(x => x[1]))) { const e = engineersIn(b).find(x => x.id === id); if (e) return e; } return null; }
function engineersAt(vid) { const v = villageById(vid); if (!v) return []; const sy = sysOf(v.sys); return engineersIn(sy ? sy.br || '' : '').filter(e => e.place === vid); }
function engState(id) { S.eng = S.eng || {}; return S.eng[id] = S.eng[id] || { rapport: 0 }; }
function engineerWhy(e) {
  if (!e) return 'No such engineer.'; if (!vstate().known[e.place]) return 'We haven’t found where they work.'; const top = factionsAt(e.place)[0];
  if (top && facStanding(top.f.id) < D.fac.engineers.unlockStanding) return 'They only work for captains ' + top.f.name + ' rates Cordial or better.';
  if (S.map.trip || S.map.here !== e.sys) return 'We need to be in ' + ((sysOf(e.sys) || {}).name || 'their system') + ' to deal with them.'; return '';
}
function modsOpen(e) { const st = engState(e.id); return e.mods.slice(0, 1 + (st.rapport || 0)); }
function modFits(mod, r, e) { const M = D.fac.engineers.mods[mod]; if (!M) return false; if (M.rooms === '*') return D.fac.engineers.specialties[e.spec].rooms.includes(r.type); return M.rooms.includes(r.type); }
function payEng(credits, good, n) { if (econ().treasury < credits) return 'That costs ' + credits + ' credits.'; if ((cargo()[good] || 0) < n) return 'They want ' + n + ' ' + D.cmd.goods[good].label.toLowerCase() + ' for the work (we have ' + (cargo()[good] || 0) + ').'; econ().treasury -= credits; cargo()[good] -= n; if (!cargo()[good]) delete cargo()[good]; return ''; }
function buyMk4(eid, uid) {
  const e = engineerById(eid), why = engineerWhy(e); if (why) return why; const r = S.rooms.find(q => q.uid === uid); if (!r || !r.built) return 'No such room.'; if (!e.mk4.includes(r.type)) return e.name + ' doesn’t do Mk IV for that room.';
  if ((r.mk || 1) < 3) return 'Get it to Mk III first.'; if (r.mk4ok) return 'We already have the plans for it.'; const C = D.fac.engineers.mk4, p = payEng(C.credits, e.material, C.material); if (p) return p;
  r.mk4ok = e.id; engState(e.id).rapport++; log('🔧 ' + e.name + ' drew up Mk IV plans for the ' + D.room[r.type].label + '. The crew can start the upgrade.', 'good'); return '';
}
function fitMod(eid, uid, mod) {
  const e = engineerById(eid), why = engineerWhy(e); if (why) return why; const r = S.rooms.find(q => q.uid === uid); if (!r || !r.built) return 'No such room.'; if (!modsOpen(e).includes(mod)) return 'They won’t share that one with us yet.'; if (!modFits(mod, r, e)) return 'That mod doesn’t fit this room.';
  const C = D.fac.engineers.mod, p = payEng(C.credits, e.material, C.material); if (p) return p; const old = r.mod; r.mod = mod; MODC = {}; engState(e.id).rapport++; SSC = null;
  log('🔧 ' + e.name + ' fitted ' + D.fac.engineers.mods[mod].label + ' to the ' + D.room[r.type].label + (old ? ' (replacing ' + D.fac.engineers.mods[old].label + ')' : '') + '.', 'good'); return '';
}
function favourFor(e) { const r = trfRand(e.id + ':fav:' + politicsTick()), goods = Object.keys(D.cmd.goods).filter(g => ['dear', 'normal'].includes(D.cmd.goods[g].tier) && D.cmd.goods[g].group !== 'contraband'); return { good: goods[Math.floor(r() * goods.length)], n: D.fac.engineers.favour.n }; }
function doFavour(eid) { const e = engineerById(eid), why = engineerWhy(e); if (why) return why; const f = favourFor(e), st = engState(e.id); if (st.favTick === politicsTick()) return 'They don’t need anything else right now.';
  if ((cargo()[f.good] || 0) < f.n) return 'They’d like ' + f.n + ' ' + D.cmd.goods[f.good].label.toLowerCase() + '.'; cargo()[f.good] -= f.n; if (!cargo()[f.good]) delete cargo()[f.good]; st.rapport += D.fac.engineers.favour.rapport; st.favTick = politicsTick();
  log('🔧 We brought ' + e.name + ' what they needed. They’ll show us more.', 'good'); return ''; }
let MODC = {};
function modTier(t, mod) { const k = t.mk + ':' + mod; if (MODC[k]) return MODC[k]; const M = (D.fac && D.fac.engineers && D.fac.engineers.mods[mod]) || {}; return MODC[k] = Object.assign({}, t, { out: t.out * (M.out || 1), power: t.power * (M.power || 1) }); }
/* ---------- v0.143: phase D1. Heat: crimes count when someone sees them; the wronged faction posts a bounty (on the ship's clock),
   honoured where it or its pact partners are; hunters come by Heat. Smuggling: factions that ban a good watch for it. Hostile
   militias and governments send patrols. Threats wait for the captain's answer. ---------- */
const HT = () => (FAC() && D.fac.heat ? D.fac.heat : null);
function bounties() { if (!S.bounties) S.bounties = []; return S.bounties; }
function bountyLive(b) { const H = HT(); return b && b.tries > 0 && S.t - b.last < (H.bounty.timerDays + H.bounty.timerPerCredit * b.amount) * DAY; }
function liveBounties() { S.bounties = bounties().filter(bountyLive); return S.bounties; }
function pactWith(f, o) {   // does faction o honour f's bounties? the same faction, the same Power, or that Power's allies
  if (!f || !o) return false; if (f.id === o.id) return true; if (!f.power || !o.power) return false; if (f.power === o.power) return true; const P = D.fac.powers[f.power]; return (P.allies || []).includes(o.power);
}
function bountiesHere(sid) { if (!HT() || !sid || sid === D.cluster.home.id) return []; const fs = factionsIn(sid).map(x => x.f); return liveBounties().filter(b => { const f = factionById(b.f); return f && fs.some(o => pactWith(f, o)); }); }
function heat(sid) { return (sid ? bountiesHere(sid) : liveBounties()).reduce((a, b) => a + b.amount, 0); }
function witnessChance(kind, sid) { const H = HT(), W = H.witness; let c = (W.base[kind] != null ? W.base[kind] : 0.5); c += W.perTraffic * trafficHere().length; c += W.perWatcher * factionsIn(sid).filter(x => ['militia', 'government'].includes(x.f.type)).length; return clamp(c, 0, Math.max(W.max, W.base[kind] || 0)); }
function crime(kind, fid, opts) {   // a dirty deed against a faction: maybe seen; if seen, standing falls and a bounty goes up
  const H = HT(); if (!H) return { seen: false }; const o = opts || {}, f = factionById(fid), C = H.crimes[kind] || { bounty: 100, standing: -10 }, sid = o.sys || locSys();
  if (S.asFront && FRT() && FRT().deeds.includes(kind)) { const F = frontById(S.asFront); if (F && !F.dormant) return frontCrime(F, kind, fid, o, sid); if (F) log('🎭 That was while ' + F.name + ' is shut down: this one’s on us.', 'warn'); }   // v0.165; v0.170: anywhere, but far from its presence it's easier to trace
  const seen = o.seen != null ? o.seen : rand() < witnessChance(kind, sid) * (POL() && myLaw(sid, 'courts') ? POL().courtsWitness : 1); try { trailAdd(kind, fid, sid, seen, o.mul || 1); } catch (e) {} if (!seen || !f) return { seen: false };
  addStanding(fid, C.standing, kind.replace(/_/g, ' ')); const amt = Math.round(C.bounty * (o.mul || 1)); let b = bounties().find(x => x.f === fid && bountyLive(x));
  if (b) { b.amount += amt; b.last = S.t; b.tries = Math.min(H.bounty.triesMax, Math.max(b.tries, H.bounty.triesMin + Math.floor(b.amount / H.bounty.triesPer))); b.why = kind; }
  else { b = { id: 'bt' + S.uid++, f: fid, fname: f.name, amount: amt, at: S.t, last: S.t, tries: Math.min(H.bounty.triesMax, H.bounty.triesMin + Math.floor(amt / H.bounty.triesPer)), why: kind, sys: sid }; bounties().push(b); }
  log('⚠ ' + f.name + ' saw what we did (' + kind.replace(/_/g, ' ') + '). They’ve put ' + amt + ' credits on our heads' + (b.amount > amt ? ' (' + b.amount + ' in all)' : '') + '.', 'alert');
  return { seen: true, bounty: b };
}
/* ---------- v0.165: fronts (phase F1, second half, part 1). A front takes the bounty, the standing hit and the trail for deeds done as it,
   within its reach of its HQ; each deed may be traced back to us. HQs you take the helm of come next. ---------- */
const FRT = () => (HT() && D.fac.fronts && S.cfg.switches.fronts !== false ? D.fac.fronts : null);
function fronts() { if (!S.fronts) S.fronts = []; return S.fronts; }
function frontById(id) { return fronts().find(f => f.id === id) || null; }
function frontWhy(name, sys) { const R = FRT(); if (!R) return 'Fronts aren’t available.'; if (!String(name || '').trim()) return 'Give it a name.'; if (fronts().length >= R.maxFronts) return 'We can run at most ' + R.maxFronts + ' fronts.';
  if (!sysOf(sys)) return 'Pick where its HQ is.'; if (sys === D.cluster.home.id) return 'Not at Landfall: everyone knows everyone there.'; if (fronts().some(f => f.name.toLowerCase() === String(name).trim().toLowerCase())) return 'We already run one by that name.'; if (econ().treasury < R.cost) return 'Setting one up costs ' + R.cost + ' credits.'; return ''; }
function foundFront(name, sys) { const why = frontWhy(name, sys); if (why) return why; const R = FRT(); econ().treasury -= R.cost;
  const F = { id: 'fr' + S.uid++, name: String(name).trim().slice(0, 40), hq: sys, kind: 'hideout', since: S.t, bounty: 0, bountyAt: 0, trail: {}, stand: {}, deeds: 0, traced: 0, paid: Math.floor(S.t / (7 * DAY)), dormant: false };
  fronts().push(F); log('🎭 ' + F.name + ' is set up, run from a hideout at ' + sysOf(sys).name + '. Deeds done as it within ' + R.reachLy + ' light years land on it, not us (mostly).', 'good'); return ''; }
function frontShipSys(F) { const x = F && F.ship && (S.localSt || {})[F.ship]; return x && !String(x.sys || '').startsWith('>') ? x.sys : null; }
function presenceVal(e) { const R = FRT(); return e ? e.p * Math.pow(0.5, (S.t - e.t) / ((R.presenceHalfLife || 60) * DAY)) : 0; }
function frontPresence(F, sid) { return presenceVal(((F && F.presence) || {})[sid]); }
function frontReach(F, sid) {   // v0.170: where it's known: its hideout, wherever its ship is, systems where its deeds made it known, and their neighbours once it's big there
  const R = FRT(), b = sysOf(sid); if (!R || !F || !b) return false; if (sid === F.hq || sid === frontShipSys(F)) return true; if (frontPresence(F, sid) >= R.presenceMin) return true;
  for (const k in F.presence || {}) { if (presenceVal(F.presence[k]) < R.presenceLead) continue; const a = sysOf(k); if (a && sameBr(a, b) && lyBetween(a, b) <= R.reachLy) return true; } return false; }
function frontReachList(F) { const out = []; for (const sy of S.map.systems) if (frontReach(F, sy.id)) out.push(sy.id); return out; }
function setAsFront(id) { if (id && !frontById(id)) return 'No such front.'; S.asFront = id || null; return ''; }
function frontCrime(F, kind, fid, o, sid) {
  const H = HT(), R = FRT(), T = INV(), C = H.crimes[kind] || { bounty: 100, standing: -10 }, f = factionById(fid), mul = o.mul || 1;
  const seen = o.seen != null ? o.seen : rand() < witnessChance(kind, sid) * ((F.bribes || {})[sid] != null ? R.bribeWitness : 1), near = frontReach(F, sid); F.deeds++; F.presence = F.presence || {}; F.presence[sid] = { p: frontPresence(F, sid) + (R.presencePerDeed || 6) * (C.bounty / 100) * mul, t: S.t };
  if (T) { const m = F.trail[fid] = F.trail[fid] || {}, e = m[sid]; m[sid] = { p: trailVal(e) + (seen ? T.points.seen : T.points.unseen) * (C.bounty / 100) * mul, t: S.t }; }
  if (seen && f) { F.stand[fid] = (F.stand[fid] || 0) + C.standing; F.bounty = (F.bounty || 0) + Math.round(C.bounty * mul); F.bountyAt = S.t; log('🎭 ' + f.name + ' blames ' + F.name + ' for that (' + kind.replace(/_/g, ' ') + '). ' + F.name + ' has ' + F.bounty + ' credits on it now.', 'warn'); }
  const tr = Math.min(R.traceMax, (R.traceBase + R.tracePerBounty * (C.bounty / 100) * mul + R.tracePerHeat * heat()) * (near ? 1 : R.farTrace || 2)) * (1 - 0.25 * orgRoom(F, 'safe_house', 2)); if (!near) log('🎭 Nobody around here knows ' + F.name + ': that one’s easier to trace back to us.', 'warn'); F.week = (F.week || 0) + 1;
  if (rand() < tr) { F.traced++; const keep = S.asFront; S.asFront = null; let r; try { r = crime(kind, fid, Object.assign({}, o, { seen: true, mul: mul * 0.5, sys: sid })); } finally { S.asFront = keep; }
    log('🕵 Someone connected ' + F.name + ' to us. Part of the blame for that lands on us.', 'bad'); return Object.assign({ traced: true, front: F.id }, r); }
  return { seen: false, front: F.id, frontSeen: seen };
}
function frontHeat(F) { const R = FRT(); return F && F.bounty && S.t - (F.bountyAt || 0) < R.heatDays * DAY ? F.bounty : 0; }
function frontTrail(F) { const T = INV(); if (!T || !F) return 0; let v = 0; for (const fid in F.trail) for (const sid in F.trail[fid]) v = Math.max(v, trailVal(F.trail[fid][sid])); return v; }
function payFront(id) { const F = frontById(id), R = FRT(); if (!F) return 'No such front.'; if (!F.dormant) return 'It’s running.'; if (econ().treasury < R.upkeepWeek) return 'Its upkeep is ' + R.upkeepWeek + ' credits a week.'; econ().treasury -= R.upkeepWeek; F.dormant = false; F.paid = Math.floor(S.t / (7 * DAY)); log('🎭 ' + F.name + ' is back in business.', 'good'); return ''; }
/* ---------- v0.171: F2, a front's services: smuggling routes, standing bribes, a raider haven, and coups ---------- */
function frontServiceWhy(F, need) { if (!F) return 'No such front.'; if (F.dormant) return F.name + ' is shut down until its upkeep is paid.'; return ''; }
function routeWhy(id, from, to) { const R = FRT(), F = frontById(id), w = frontServiceWhy(F); if (w) return w; if (!sysOf(from) || !sysOf(to) || from === to) return 'Pick two different systems.';
  if (!frontReach(F, from) || !frontReach(F, to)) return 'Both ends have to be where ' + F.name + ' is known.'; if ((F.routes || []).length >= R.maxRoutes) return 'A front can run ' + R.maxRoutes + ' routes at most.';
  if ((F.routes || []).some(r => (r.from === from && r.to === to) || (r.from === to && r.to === from))) return 'It already runs that route.'; return ''; }
function frontAddRoute(id, from, to) { const why = routeWhy(id, from, to); if (why) return why; const F = frontById(id); F.routes = F.routes || []; F.routes.push({ id: 'rt' + S.uid++, from, to, since: S.t, runs: 0, busts: 0 }); log('📦 ' + F.name + ' started a smuggling run between ' + sysOf(from).name + ' and ' + sysOf(to).name + '.', 'info'); return ''; }
function frontDropRoute(id, rid) { const F = frontById(id); if (!F) return 'No such front.'; F.routes = (F.routes || []).filter(r => r.id !== rid); return ''; }
function bribeWhy(id, sid) { const F = frontById(id), w = frontServiceWhy(F); if (w) return w; if (!sysOf(sid)) return 'Pick a system.'; if (!frontReach(F, sid)) return F.name + ' isn’t known there.'; return ''; }
function setBribe(id, sid, on) { if (on) { const why = bribeWhy(id, sid); if (why) return why; } const F = frontById(id); if (!F) return 'No such front.'; F.bribes = F.bribes || {}; if (on) F.bribes[sid] = S.t; else delete F.bribes[sid]; return ''; }
function setHaven(id, on) { const F = frontById(id), w = on ? frontServiceWhy(F) : ''; if (w) return w; if (!F) return 'No such front.'; F.haven = !!on; if (on) log('🏴 Raiders are welcome at ' + F.name + '’s hideout now. They’ll pay, and the law there won’t like it.', 'warn'); return ''; }
function frontWeek(F) {   // smuggling runs, bribes and the haven, once a week (from frontsDay)
  const R = FRT(), lines = []; let inc = 0;
  for (const r of F.routes || []) { const watch = factionsIn(r.from).concat(factionsIn(r.to)).filter(x => ['militia', 'government'].includes(x.f.type)).length, bribed = (F.bribes || {})[r.from] != null && (F.bribes || {})[r.to] != null;
    if (rand() < R.routeRisk * (1 + 0.3 * watch) * (bribed ? R.bribeWitness : 1)) { r.busts++; const T = INV(); const fx = factionsIn(r.to).find(x => ['militia', 'government'].includes(x.f.type)) || factionsIn(r.to)[0];
      if (T && fx) { const m = F.trail[fx.f.id] = F.trail[fx.f.id] || {}, e = m[r.to]; m[r.to] = { p: trailVal(e) + R.routeBustTrail, t: S.t }; } lines.push('a run to ' + sysOf(r.to).name + ' was seized'); }
    else { r.runs++; inc += R.routeIncome; } }
  for (const sid in F.bribes || {}) { const c = R.bribeWeek, fromCash = Math.min(F.cash || 0, c); F.cash = (F.cash || 0) - fromCash; if (econ().treasury >= c - fromCash) econ().treasury -= c - fromCash; else { delete F.bribes[sid]; lines.push('the bribe at ' + ((sysOf(sid) || {}).name || 'a system') + ' lapsed, unpaid'); } }
  if (F.haven) { inc += R.havenWeek; for (const x of factionsIn(F.hq).filter(x => ['militia', 'government', 'cooperative'].includes(x.f.type))) addStanding(x.f.id, R.havenStanding, 'a raider haven nearby'); }
  if (inc) F.cash = (F.cash || 0) + inc; if (inc || lines.length) log('🎭 ' + F.name + '’s week: ' + (inc ? inc + ' credits of dirty money' : 'no takings') + (lines.length ? '; ' + lines.join('; ') : '') + '.', lines.length ? 'warn' : 'info'); }
function coupCost(vid) { const R = FRT(), v = villageById(vid); return Math.round(R.coupCost + R.coupPerSize * ((v && v.size) || 50)); }
function coupChance(F, vid) { const R = FRT(), v = villageById(vid), sat = satisfaction(vid); return clamp(R.coupBase + R.coupPerSat * (R.coupMaxSat - sat) + R.coupPerPresence * frontPresence(F, v.sys), 0.05, 0.9); }
function coupWhy(id, vid) { const R = FRT(), F = frontById(id), w = frontServiceWhy(F); if (w) return w; if (!OWN()) return 'Not available.'; const v = villageById(vid); if (!v) return 'No such place.';
  if (S.map.trip || S.map.here !== v.sys) return 'Be there for it.'; if (!landHolder(vid)) return 'Nobody holds the land here to overthrow.'; if (holdings().some(h => h.vid === vid && (h.kind === 'owned' || h.kind === 'occupy' || h.kind === 'commandeer'))) return 'We already hold it.';
  const sat = satisfaction(vid); if (sat > R.coupMaxSat) return 'The people are ' + satisfactionWord(sat) + ': nobody would back a coup (it needs them ' + satisfactionWord(R.coupMaxSat) + ' or worse).'; if (!frontReach(F, v.sys)) return F.name + ' isn’t known here.';
  const c = coupCost(vid); if ((F.cash || 0) + econ().treasury < c) return 'A coup costs ' + c + ' credits (dirty money first).'; return ''; }
function coup(id, vid) { const why = coupWhy(id, vid); if (why) return why; const F = frontById(id), v = villageById(vid), land = landHolder(vid), c = coupCost(vid), fromCash = Math.min(F.cash || 0, c); F.cash -= fromCash; econ().treasury -= c - fromCash;
  const won = rand() < coupChance(F, vid), keep = S.asFront; S.asFront = F.id; try { crime('coup', land.id, { sys: v.sys, seen: !won || rand() < 0.4 }); } finally { S.asFront = keep; }
  if (!won) { frontCaught(F, v.sys); log('🗳 The coup at ' + v.name + ' failed. ' + land.name + ' still holds it, and they know who paid.', 'bad'); return ''; }
  stakes()[land.id] = Math.max(stakes()[land.id] || 0, 51); if (!holdings().some(h => h.fid === land.id)) { gainControl(land.id); const h = holdings().find(x => x.fid === land.id); if (h) { h.legit = OWN().legitimacy.coup; h.front = F.id; } if (S.landPending) S.landPending.how = 'coup'; }
  log('🗳 ' + F.name + '’s coup took ' + v.name + ' from ' + land.name + '. The land is ours to run, through the front.', 'good'); return ''; }
/* ---------- v0.172: F3 politics. Seats on each system's council, lobbying (the company, legal) and owned officials (a front, crooked),
   rigged elections, and laws that go into the shared galaxy record. ---------- */
const POL = () => (FAC() && D.fac.politics && S.cfg.switches.politics !== false ? D.fac.politics : null);
function lawsIn(sid) {   // the laws standing in a system: newest entry per law (and good) wins; repeals are entries too
  const g = gidOf(sid), seen = {}, out = []; for (const e of ledgerAll()) { if (e.k !== 'law' || (e.s !== g && lidOf(e.s) !== sid)) continue; const key = e.law + ':' + (e.g || ''); if (seen[key]) continue; seen[key] = 1; if (!e.off) out.push(e); } return out; }
function legalisedIn(sid) { return lawsIn(sid).filter(e => e.law === 'legalise' && e.g).map(e => e.g); }
function myLaw(sid, law) { const g = gidOf(sid); const e = ledgerOwn().find(x => x.k === 'law' && (x.s === g || lidOf(x.s) === sid) && x.law === law); return !!(e && !e.off); }
function sysCouncil(sid) {   // { total, ours, parts: [...] }
  const P0 = POL(), vs = villagesIn(sid).filter(v => !isRuined(v.id) && landHolder(v.id)), held = holdings().filter(h => h.kind === 'owned' && vs.some(v => v.id === h.vid)).length;
  const lob = (S.lobby || {})[sid], lobby = lob && lob.until > S.t ? 1 : 0, off = fronts().filter(F => !F.dormant && (F.officials || {})[sid] != null).length;
  return { total: vs.length + lobby + off, ours: held + lobby + off, held, lobby, officials: off, places: vs.length }; }
function hasMajority(sid) { const c = sysCouncil(sid); return c.total > 0 && c.ours * 2 > c.total; }
function lobbyWhy(sid) { const P0 = POL(); if (!P0) return 'Not available.'; if (!S.company) return 'Lobbying is done by our company.'; if (!companyReachList().includes(sid)) return S.company.name + ' isn’t known in that system.'; const l = (S.lobby || {})[sid]; if (l && l.until > S.t) return 'Already lobbying there.'; if (econ().treasury < P0.lobbyCost) return 'Lobbying costs ' + P0.lobbyCost + ' credits.'; return ''; }
function lobby(sid) { const why = lobbyWhy(sid); if (why) return why; const P0 = POL(); econ().treasury -= P0.lobbyCost; S.lobby = S.lobby || {}; S.lobby[sid] = { until: S.t + P0.lobbyWeeks * 7 * DAY, at: S.t }; log('🏛 ' + S.company.name + ' is lobbying the council at ' + sysOf(sid).name + ' (a seat’s worth of say for ' + P0.lobbyWeeks + ' weeks).', 'info'); return ''; }
function ownOfficialWhy(id, sid) { const P0 = POL(), F = frontById(id); if (!P0) return 'Not available.'; if (!F || F.dormant) return 'Pick a running front.'; if (!frontReach(F, sid)) return F.name + ' isn’t known there.'; if ((F.officials || {})[sid] != null) return 'It already owns an official there.'; if ((F.cash || 0) + econ().treasury < P0.ownCost) return 'Owning an official costs ' + P0.ownCost + ' credits (dirty money first).'; return ''; }
function ownOfficial(id, sid) { const why = ownOfficialWhy(id, sid); if (why) return why; const P0 = POL(), F = frontById(id), fromCash = Math.min(F.cash || 0, P0.ownCost); F.cash -= fromCash; econ().treasury -= P0.ownCost - fromCash; F.officials = F.officials || {}; F.officials[sid] = S.t;
  const f = factionsIn(sid).find(x => ['government', 'cooperative', 'militia'].includes(x.f.type)); if (f) { const keep = S.asFront; S.asFront = F.id; try { crime('bribery', f.f.id, { sys: sid }); } finally { S.asFront = keep; } }
  log('🏛 ' + F.name + ' owns an official on the council at ' + sysOf(sid).name + ' now (' + P0.ownWeek + ' a week to keep them).', 'info'); return ''; }
function dropOfficial(id, sid) { const F = frontById(id); if (F && F.officials) delete F.officials[sid]; return ''; }
function passLawWhy(sid, law, good) { const P0 = POL(); if (!P0) return 'Not available.'; if (!P0.laws.some(l => l.id === law)) return 'No such law.'; if (!hasMajority(sid)) { const c = sysCouncil(sid); return 'We need a majority on the council (we have ' + c.ours + ' of ' + c.total + ' seats).'; }
  if (law === 'legalise') { if (!good || !D.cmd.goods[good]) return 'Pick the good to legalise.'; if (legalisedIn(sid).includes(good)) return 'It’s already legal here.'; } else if (lawsIn(sid).some(e => e.law === law)) return 'That law already stands here.'; return ''; }
function passLaw(sid, law, good) { const why = passLawWhy(sid, law, good); if (why) return why; ledgerAdd({ k: 'law', s: gidOf(sid), law, g: good || null }); const L = POL().laws.find(l => l.id === law);
  log('🏛 The council at ' + sysOf(sid).name + ' passed our law: ' + L.label + (good ? ' (' + (D.cmd.goods[good].label || good) + ')' : '') + '. It applies to everyone there, friends included.', 'good'); return ''; }
function repealLaw(sid, law, good) { if (!hasMajority(sid)) return 'We need a majority on the council to repeal it.'; if (!lawsIn(sid).some(e => e.law === law && (e.g || null) === (good || null))) return 'That law isn’t standing here.'; ledgerAdd({ k: 'law', s: gidOf(sid), law, g: good || null, off: true }); log('🏛 Repealed at ' + sysOf(sid).name + ': ' + POL().laws.find(l => l.id === law).label + '.', 'info'); return ''; }
function rigWhy(vid, id) { const P0 = POL(), F = frontById(id); if (!P0) return 'Not available.'; const c = (S.campaigns || {})[vid]; if (!c) return 'Back a candidate first.'; if (c.rig) return 'It’s already rigged.'; if (!F || F.dormant) return 'Pick a running front.'; const v = villageById(vid); if (!frontReach(F, v.sys)) return F.name + ' isn’t known here.'; if ((F.cash || 0) + econ().treasury < P0.rigCost) return 'Rigging costs ' + P0.rigCost + ' credits.'; return ''; }
function rigElection(vid, id) { const why = rigWhy(vid, id); if (why) return why; const P0 = POL(), F = frontById(id), fromCash = Math.min(F.cash || 0, P0.rigCost); F.cash -= fromCash; econ().treasury -= P0.rigCost - fromCash; S.campaigns[vid].rig = F.id; log('🗳 ' + F.name + ' is fixing the count at ' + villageById(vid).name + '.', 'warn'); return ''; }
function politicsWeek() { const P0 = POL(); if (!P0) return; const wk = Math.floor(S.t / (7 * DAY)); if (S.polWeek === wk) return; S.polWeek = wk; let inc = 0;
  for (const sy of S.map.systems) if (myLaw(sy.id, 'tariff')) inc += P0.tariffWeek; if (inc) { econ().treasury += inc; log('🏛 Tariffs brought in ' + inc + ' credits this week.', 'info'); }
  for (const F of fronts()) for (const sid in F.officials || {}) { const c = P0.ownWeek, fromCash = Math.min(F.cash || 0, c); F.cash = (F.cash || 0) - fromCash; if (econ().treasury >= c - fromCash) econ().treasury -= c - fromCash; else { delete F.officials[sid]; log('🏛 ' + F.name + ' couldn’t keep paying its official at ' + ((sysOf(sid) || {}).name || 'a system') + '. They answer to someone else now.', 'warn'); } } }
function companyReachList() {   // v0.170: where the company is known: wherever it holds businesses or land, and wherever its ship is
  const co = S.company; if (!co) return []; const out = new Set(); for (const h of holdings()) { const v = villageById(h.vid); if (v && v.sys) out.add(v.sys); } const x = co.ship && (S.localSt || {})[co.ship]; if (x && !String(x.sys || '').startsWith('>') && x.sys) out.add(x.sys); return [...out]; }
function launderCap(F) { const R = FRT(); return R.launderPerWeek + R.launderPerStrongroom * (orgRoom(F, 'strongroom', 2) + orgRoom(S.company, 'strongroom', 2)); }
function launderWhy(id, n) { const F = frontById(id); if (!F) return 'No such front.'; if (!S.company) return 'Laundering goes through our company: found one first.'; n = Math.floor(+n || 0); if (n <= 0) return 'How much?';
  if (n > (F.cash || 0)) return F.name + ' only has ' + Math.floor(F.cash || 0) + ' credits of dirty money.'; const left = launderCap(F) - (F.laundered || 0); if (n > left) return 'The company can only wash ' + Math.max(0, left) + ' more this week (strongrooms raise it).'; return ''; }
function launder(id, n) { const why = launderWhy(id, n); if (why) return why; const R = FRT(), F = frontById(id), co = S.company; n = Math.floor(+n); const cut = Math.round(n * R.launderCut), net = n - cut;
  F.cash -= n; F.laundered = (F.laundered || 0) + n; econ().treasury += net; co.cash = (co.cash || 0) + net; log('🧺 ' + co.name + ' booked ' + net + ' credits of ' + F.name + '’s money as clean business (' + cut + ' lost along the way).', 'info');
  if (rand() < R.launderTrace) { F.traced++; let best = null; for (const fid in F.trail) for (const sid in F.trail[fid]) { const v = trailVal(F.trail[fid][sid]); if (!best || v > best.v) best = { fid, sid, v }; } if (best) trailBump(best.fid, best.sid, Math.max(4, best.v * 0.3)); log('🕵 An auditor noticed money moving between ' + F.name + ' and ' + co.name + '. Some of its trail leads to us now.', 'bad'); }
  return ''; }
function frontCaught(F, sid) {   // a deed done as the front went wrong: one of its people may be caught, and they talk
  const R = FRT(), T = INV(); if (!F || rand() >= R.captureChance) return false; F.captured = (F.captured || 0) + 1; if (T) for (const fid in F.trail) { const e = (F.trail[fid] || {})[sid]; if (e) F.trail[fid][sid] = { p: trailVal(e) * R.captureTrail, t: S.t }; }
  if (rand() < R.traceBase * 3) { F.traced++; log('🕵 One of ' + F.name + '’s people was caught, and talked: they named us.', 'bad'); for (const fid in F.trail) { const e = (F.trail[fid] || {})[sid]; if (e) trailBump(fid, sid, trailVal(e) * 0.5); } }
  else log('⛓ One of ' + F.name + '’s people was caught. Its trail here just got hotter.', 'warn'); return true; }
function cutFront(id, keepShip) {   // v0.170: the ship goes with it, or the company takes it over (and some of the trail with it)
  const F = frontById(id), R = FRT(); if (!F) return 'No such front.'; S.fronts = fronts().filter(x => x !== F); if (S.asFront === id) S.asFront = null;
  let shipTo = null; if (F.ship) { if (keepShip && S.company && !S.company.ship) { S.company.ship = F.ship; const x = (S.localSt || {})[F.ship]; if (x) x.org = { kind: 'company', id: 'company', name: S.company.name }; shipTo = 'company'; } else { if (S.localSt) delete S.localSt[F.ship]; shipTo = 'gone'; } }
  if (rand() < R.cutTrace * (shipTo === 'company' ? 2 : 1)) { for (const fid in F.trail) for (const sid in F.trail[fid]) trailBump(fid, sid, trailVal(F.trail[fid][sid]) * 0.5); log('🕵 We cut ' + F.name + ' loose, but not cleanly: some of its trail leads back to us.', 'bad'); }
  else log('🎭 We cut ' + F.name + ' loose. Its debts and its enemies go with it' + (shipTo === 'gone' ? ', and so does its ship' : shipTo === 'company' ? '; ' + S.company.name + ' keeps its ship' : '') + '.', 'info'); return ''; }
function frontsDay() { const R = FRT(); if (!R) return; const wk = Math.floor(S.t / (7 * DAY));
  for (const F of fronts()) { if (F.dormant || F.paid >= wk) continue; F.paid = wk; try { frontWeek(F); } catch (e) {} const up = Math.round(R.upkeepWeek * (1 - 0.25 * orgRoom(F, 'strongroom', 2)));
    if (orgRoom(F, 'fence', 1) && F.week) { const pay = F.week * (R.fencePerDeed || 120); F.cash = (F.cash || 0) + pay; log('🎭 ' + F.name + '’s fence moved this week’s goods: ' + pay + ' credits of dirty money in its strongbox.', 'good'); } F.week = 0; F.laundered = 0;
    const fromCash = Math.min(F.cash || 0, up); F.cash = (F.cash || 0) - fromCash; const rest = up - fromCash;
    if (econ().treasury >= rest) econ().treasury -= rest; else { F.dormant = true; log('🎭 We couldn’t pay ' + F.name + '’s upkeep. It’s shut down until we do: Space → Factions → Fronts.', 'bad'); } } }
function payBounty(id, how) {   // at the poster's place in full, or through a cartel for less, with a chance it gets out
  const H = HT(), b = liveBounties().find(x => x.id === id); if (!b) return 'No such bounty.'; if (S.map.trip) return 'Not while travelling.'; const sid = S.map.here, fs = factionsIn(sid).map(x => x.f);
  if (how === 'cartel') { if (!fs.some(f => f.type === 'cartel')) return 'There’s no cartel here to fix it.'; } else if (!fs.some(f => f.id === b.f)) return 'Pay ' + b.fname + ' where they are, or find a cartel.';
  const cost = Math.round(b.amount * (how === 'cartel' ? H.bounty.cartelMul : H.bounty.payMul)); if (econ().treasury < cost) return 'That costs ' + cost + ' credits.';
  econ().treasury -= cost; S.bounties = bounties().filter(x => x !== b);
  if (how === 'cartel' && rand() < H.bounty.cartelLeak) { addStanding(b.f, -6, 'heard we paid a cartel'); log('🃏 The cartel made the bounty go away, but word got back to ' + b.fname + '.', 'warn'); }
  else log((how === 'cartel' ? '🃏 The cartel made the bounty go away' : '⚖ We settled with ' + b.fname) + ': ' + cost + ' credits.', 'info'); return '';
}
function threats() { if (!S.threats) S.threats = []; return S.threats; }
function addThreat(o) { if (threats().some(t => t.kind === o.kind)) return null; const t = Object.assign({ id: 'th' + S.uid++, at: S.t, until: S.t + HT().hunters.ignoreDays * DAY, sys: locSys() }, o); threats().push(t); log(t.text, 'alert'); return t; }
function carriedBans(sid) {   // banned goods aboard, and who here watches for them
  const out = []; for (const x of factionsIn(sid)) { const f = x.f, vig = HT().smuggling.vigilance[f.type]; if (!vig || f.fixed) continue; const v = villageById(f.place); if (!v) continue; const bans = placeBans(v); const g = Object.keys(cargo()).filter(k => bans.has(k) && cargo()[k] > 0); if (g.length) out.push({ f, vig, goods: g }); }
  return out;
}
function smuggleMul() { const m = okRooms('cargo_hold').some(r => r.mod && D.fac.engineers.mods[r.mod] && D.fac.engineers.mods[r.mod].smuggle); return m ? HT().smuggling.hiddenMul : 1; }
function watchCheck(sid, base) {   // might someone find our banned goods?
  const H = HT(); if (!H || !sid || sid === D.cluster.home.id || threats().some(t => t.kind === 'search')) return null;
  for (const w of carriedBans(sid)) { const units = w.goods.reduce((a, g) => a + cargo()[g], 0), c = base * w.vig * (1 + H.smuggling.perUnit * units) * smuggleMul();
    if (rand() < c) { const goods = {}; let val = 0; for (const g of w.goods) { goods[g] = cargo()[g]; val += cargo()[g] * D.cmd.rules.tiers[D.cmd.goods[g].tier]; }
      return addThreat({ kind: 'search', f: w.f.id, fname: w.f.name, goods, fine: Math.round(val * H.smuggling.fineMul), text: '🔍 ' + w.f.name + ' know we’re carrying goods they ban. They want the goods and a fine: Space → Factions.' }); } }
  return null;
}
function heatDay() {   // hunters, watchers and patrols, once a day while we're in a system
  const H = HT(); if (!H) return; for (const t of threats().slice()) if (S.t > t.until) threatIgnored(t);   /* a threat left too long resolves itself, badly */
  if (S.map.trip) return; const sid = S.map.here; if (!sid || sid === D.cluster.home.id) return;
  const here = bountiesHere(sid); if (here.length && !threats().some(t => t.kind === 'hunter')) { const b = here.sort((a, c) => c.amount - a.amount)[0];
    if (rand() < Math.min(H.hunters.max, H.hunters.base + H.hunters.perCredit * b.amount) * (fortressIn(sid) ? 0.5 : 1)) { const T = H.hunters.tierAt, tier = b.amount >= T[2] ? 3 : b.amount >= T[1] ? 2 : 1, nm = bountyTarget('hunter' + S.t);
      addThreat({ kind: 'hunter', bounty: b.id, f: b.f, fname: b.fname, tier, name: nm, text: '🎯 A bounty hunter, ' + nm + ', has found us: ' + b.fname + '’s ' + b.amount + ' credits. Fight, pay or run: Space → Factions.' }); } }
  watchCheck(sid, H.smuggling.base);
  if (!threats().some(t => t.kind === 'patrol')) { const hostile = factionsIn(sid).map(x => x.f).filter(f => !f.fixed && ['militia', 'government'].includes(f.type) && facStanding(f.id) <= -60);
    if (hostile.length && rand() < H.patrol.chance * (fortressIn(sid) ? 0.5 : 1)) { const f = hostile[0]; addThreat({ kind: 'patrol', f: f.id, fname: f.name, tier: 1, text: '🚨 A ' + f.name + ' patrol is coming for us: they want us gone. Fight or pay them off: Space → Factions.' }); } }
}
function threatIgnored(t) {
  const H = HT(); S.threats = threats().filter(x => x !== t);
  if (t.kind === 'hunter') { const b = bounties().find(x => x.id === t.bounty), take = Math.min(Math.floor(econ().treasury), Math.round((b ? b.amount : 100) * H.hunters.boardLoss)); econ().treasury -= take; if (b) b.last = S.t; log('🎯 We didn’t answer the hunter. They caught us anyway and took ' + take + ' credits.', 'bad'); }
  else if (t.kind === 'search') { crime('resisting', t.f, { seen: true }); log('🔍 We ignored ' + t.fname + '. Now they call us smugglers who resist.', 'bad'); }
  else if (t.kind === 'rescue') rescueThreatEnd(t, false, false);
  else if (t.kind === 'interdict') ixOutcome(t, false, 'ignored');
  else if (t.kind === 'uprising') giveUpHolding(t.hid || t.vid, true);
  else if (t.kind === 'patrol') { const take = Math.min(Math.floor(econ().treasury), H.patrol.toll * 2); econ().treasury -= take; addStanding(t.f, -3, 'ignored their patrol'); log('🚨 The patrol fired on us and fined us ' + take + ' credits.', 'bad'); }
}
function threatAnswer(id, act) {   // what the captain does: fight (a battle), pay, run, hand over, dump
  const H = HT(), t = threats().find(x => x.id === id); if (!t) return 'That’s over.'; const drop = () => { S.threats = threats().filter(x => x !== t); };
  if (act === 'fight' && t.kind === 'uprising') { const v = villageById(t.vid); if (S.map.trip || !v || S.map.here !== v.sys) return 'Get to ' + (v ? v.name : 'them') + ' first.'; }
  if (t.kind === 'interdict') return ixAnswer(t, act);
  if (act === 'fight') { S.threatFight = t.id; return ''; }
  if (t.kind === 'hunter') { const b = bounties().find(x => x.id === t.bounty);
    if (act === 'pay') { const cost = Math.round((b ? b.amount : 100) * H.bounty.hunterPay); if (econ().treasury < cost) return 'They want ' + cost + ' credits.'; econ().treasury -= cost; drop(); if (b) S.bounties = bounties().filter(x => x !== b); log('🎯 We paid the hunter ' + cost + ' credits; the bounty’s settled.', 'info'); return ''; }
    if (act === 'run') { if (t.cornered) return 'They have us cornered: fight or pay.'; if (rand() < H.hunters.runOdds) { drop(); if (b) b.last = S.t; log('🎯 We slipped the hunter. For now.', 'info'); } else { t.cornered = true; log('🎯 The hunter cut us off. Fight or pay.', 'warn'); } return ''; } }
  if (t.kind === 'search') {
    if (act === 'pay') { if (econ().treasury < t.fine) return 'The fine is ' + t.fine + ' credits.'; econ().treasury -= t.fine; for (const g in t.goods) delete cargo()[g]; addStanding(t.f, -3, 'caught smuggling'); drop(); log('🔍 We paid ' + t.fine + ' credits and handed over the goods.', 'info'); return ''; }
    if (act === 'dump') { for (const g in t.goods) delete cargo()[g]; addStanding(t.f, -1, 'dumped banned goods'); drop(); log('🔍 We dumped the goods before they reached us.', 'info'); return ''; } }
  if (t.kind === 'rescue' && act === 'hand') { drop(); rescueThreatEnd(t, false, true); return ''; }
  if (t.kind === 'uprising' && act === 'leave') { drop(); giveUpHolding(t.hid || t.vid, false); return ''; }
  if (t.kind === 'patrol' && act === 'pay') { const toll = H.patrol.toll; if (econ().treasury < toll) return 'They want ' + toll + ' credits.'; econ().treasury -= toll; addStanding(t.f, 2, 'paid their patrol'); drop(); log('🚨 We paid the patrol ' + toll + ' credits to leave us be.', 'info'); return ''; }
  return 'Not an option.';
}
function threatFaction(t) { if (t.kind === 'interdict') return t.by === 'hunter' ? 'hunters' : t.by === 'raider' ? 'raiders' : 'patrol'; return t.kind === 'hunter' ? 'hunters' : t.kind === 'rescue' ? ((factionById(t.f) || {}).type === 'cartel' || (factionById(t.f) || {}).power === 'pirates' ? 'raiders' : 'patrol') : 'patrol'; }
function threatBattle(id) { const t = threats().find(x => x.id === id); if (!t) return null; return { mission: 'skirmish', tier: t.tier || 1, faction: threatFaction(t), threat: t.id }; }
function threatOnBattle(res) {
  const id = S.threatFight; if (!id) return; S.threatFight = null; const t = threats().find(x => x.id === id); if (!t) return; if (res.faction && res.faction !== threatFaction(t)) return; /* that was some other fight */ S.threats = threats().filter(x => x !== t); const won = res.result === 'won';
  if (t.kind === 'hunter') { const b = bounties().find(x => x.id === t.bounty); if (won) { if (b) { b.tries--; if (b.tries <= 0) log('🎯 ' + b.fname + ' has run out of hunters willing to try. The bounty’s dead.', 'good'); } addRenown(t.sys, 2); }
    else { const take = Math.min(Math.floor(econ().treasury), Math.round((b ? b.amount : 100) * HT().hunters.boardLoss)); econ().treasury -= take; if (b) b.last = S.t; log('🎯 The hunter won and took ' + take + ' credits. The bounty stands.', 'bad'); } }
  else if (t.kind === 'interdict') ixOutcome(t, won, 'fight');
  else if (t.kind === 'rescue') rescueThreatEnd(t, won, false);
  else if (t.kind === 'uprising') { const h = findHolding(t.hid || t.vid); if (won) { if (h) h.resist = SHD().hold.afterWin; log('🔥 We put down the rising at ' + t.fname + '.', 'warn'); crewReact('occupy'); } else giveUpHolding(t.hid || t.vid, true); }
  else { crime('resisting', t.f, { seen: true }); if (!won) { const take = Math.min(Math.floor(econ().treasury), (t.fine || HT().patrol.toll) * 2); econ().treasury -= take; if (t.goods) for (const g in t.goods) delete cargo()[g]; log('⚔ They beat us: ' + take + ' credits and the goods gone.', 'bad'); } }
}
function wantedInfo() { if (!HT()) return undefined; const L = liveBounties(); return L.length ? L.slice(0, 6).map(b => ({ by: b.fname, n: b.amount })) : undefined; }
/* ---------- v0.144: phase D2: captives in the existing brig carry the faction they were taken from. ---------- */
const CPT = () => (FAC() && D.fac.captives ? D.fac.captives : null);
function rollRank() { const C = CPT(); if (!C) return null; const ks = Object.keys(C.rank); let x = rand() * ks.reduce((a, k) => a + C.rank[k].w, 0); for (const k of ks) { x -= C.rank[k].w; if (x <= 0) return k; } return ks[0]; }
function captiveValue(x) { const C = CPT(); return Math.round(C.ransom.base * ((C.rank[x.rank] || {}).value || 1)); }
function demandRansom(id) {
  const C = CPT(); if (!C) return 'Not available.'; const x = (S.prisoners || []).find(q => q.id === id); if (!x) return 'No such prisoner.'; if (!x.fac || !factionById(x.fac)) return 'Nobody in particular will pay for them.';
  if (x.demand) return 'We’re waiting for their answer.'; if (x.again && S.t < x.again) return 'Give them a few days before asking again.';
  const R = C.ransom, f = factionById(x.fac); x.demand = { at: S.t, answer: S.t + (R.answerDays[0] + rand() * (R.answerDays[1] - R.answerDays[0])) * DAY, amount: captiveValue(x) };
  addStanding(x.fac, R.standing, 'a ransom demand'); log('📨 We sent ' + f.name + ' our terms: ' + x.demand.amount + ' credits for ' + x.name.first + ' ' + x.name.last + '.', 'info'); return '';
}
function ransomDay() {   // factions answer: pay, come for them, or ignore us
  const C = CPT(); if (!C) return; const R = C.ransom;
  for (const x of (S.prisoners || []).slice()) { if (!x.demand || S.t < x.demand.answer) continue; const f = factionById(x.fac), d = x.demand; x.demand = null; if (!f) continue;
    const st = placeState(villageById(f.place) || {}), val = (C.rank[x.rank] || {}).value || 1;
    let pay = R.pay + R.payPerValue * val + R.fearPerRenown * (renownOf(f.sys) || 0); if (st === 'bust') pay *= R.bustMul; const rescue = R.rescue * ((R.rescueTypes || {})[f.type] || 1), r = rand(), nm = x.name.first + ' ' + x.name.last;
    if (r < pay) { econ().treasury += d.amount; S.prisoners = S.prisoners.filter(q => q !== x); log('📨 ' + f.name + ' paid ' + d.amount + ' credits. We let ' + nm + ' go.', 'good'); }
    else if (r < pay + rescue) { if (!addThreat({ kind: 'rescue', f: f.id, fname: f.name, prisoner: x.id, tier: val >= 2.5 ? 2 : 1, text: '⚔ ' + f.name + ' sent ships to take ' + nm + ' back. Fight, or hand them over: Space → Factions.' })) x.again = S.t + R.againDays * DAY; }
    else { x.again = S.t + R.againDays * DAY; log('📨 ' + f.name + ' didn’t answer our demand for ' + nm + '. We can ask again in a few days.', 'info'); } }
}
function handOverCaptive(id, toFid) {
  const C = CPT(); if (!C) return 'Not available.'; const x = (S.prisoners || []).find(q => q.id === id); if (!x || !x.fac) return 'No such prisoner.'; const f = factionById(x.fac), to = factionById(toFid); if (!f || !to) return 'Pick a faction.';
  if (!rivalsOf(f).some(r => r.id === to.id)) return to.name + ' has no quarrel with them.'; if (S.map.trip || !factionsIn(S.map.here).some(y => y.f.id === to.id)) return 'Hand them over where ' + to.name + ' is.';
  const pay = Math.round(captiveValue(x) * C.handOver.payMul); econ().treasury += pay; S.prisoners = S.prisoners.filter(q => q !== x); addStanding(to.id, C.handOver.rivalStanding, 'we handed them a captive'); crime('hand_over', f.id, { seen: true });
  log('⛓ We handed ' + x.name.first + ' ' + x.name.last + ' to ' + to.name + ' for ' + pay + ' credits. ' + f.name + ' will want us for it.', 'warn'); return '';
}
function rivalsOf(f) { const out = []; if (!f || S.map.trip) return out; const P = f.power && D.fac.powers[f.power]; for (const y of factionsIn(S.map.here)) { const o = y.f; if (o.fixed || o.id === f.id) continue; if ((P && o.power && (P.rivals || []).includes(o.power)) || (o.place === f.place && o.type !== f.type && ['cartel', 'militia'].includes(o.type) !== ['cartel', 'militia'].includes(f.type))) out.push(o); } return out; }
function maroon(id) {
  const C = CPT(); if (!C) return 'Not available.'; const x = (S.prisoners || []).find(q => q.id === id); if (!x) return 'No such prisoner.'; if (S.map.trip) return 'Not while travelling.';
  const pl = (sysOf(S.map.here).planets || []).filter(p => p.biome !== 'gas_giant'); if (!pl.length) return 'There’s nowhere to put them down here.'; const p = pl[Math.floor(rand() * pl.length)];
  S.prisoners = S.prisoners.filter(q => q !== x); if (x.fac && rand() < C.maroon.seen) addStanding(x.fac, C.maroon.standing, 'we marooned one of theirs');
  log('🏝 We put ' + x.name.first + ' ' + x.name.last + ' down on ' + p.name + ' with a week of supplies.', 'warn'); return '';
}
function rescueThreatEnd(t, won, handed) {   // a rescue force: we keep them if we win
  const x = (S.prisoners || []).find(q => q.id === t.prisoner); if (!x) return; if (won) { addRenown(t.sys, 2); log('⚔ We drove off ' + t.fname + '’s rescue. ' + x.name.first + ' stays in the brig.', 'good'); return; }
  S.prisoners = S.prisoners.filter(q => q !== x); log('⚔ ' + t.fname + ' took ' + x.name.first + ' ' + x.name.last + ' back' + (handed ? '. We handed them over.' : '.'), handed ? 'info' : 'bad'); if (handed) addStanding(t.f, 2, 'gave a captive back');
}
function keepSurvivor(id) {   // hold a rescued survivor instead of setting them free: that's kidnapping, if anyone sees
  const i = (S.rescued || []).findIndex(x => x.id === id); if (i < 0) return 'Already decided.'; if (brigUsed() >= brigCap()) return 'The brig is full.'; const x = S.rescued[i];
  const pr = { id: 'pr' + S.uid++, name: x.person.name, pid: x.pid, mood: 'bitter', taken: Math.floor(S.t / DAY), from: x.ship, fac: x.fac || null, rank: 'crew' }; S.prisoners = (S.prisoners || []).concat([pr]); S.rescued.splice(i, 1);
  if (pr.fac) crime('kidnap', pr.fac); log('⛓ We put ' + fullName(x.person) + ', pulled from the ' + x.ship.replace(/^the /, '') + ', in the brig.', 'warn'); return '';
}
/* ---------- v0.145: phase D3. What we can do to traders and places: shake down, plunder or destroy traders; protection rackets,
   raids, blockades, sabotage and razing places. Fights use the battle system. Each deed is a crime against the faction it hurts,
   moves the economy through the galaxy record, and the crew react by personality. ---------- */
const SHD = () => (FAC() && D.fac.shady ? D.fac.shady : null);
function isRuined(vid) { return ledgerAll().some(e => e.k === 'ruin' && e.p === vid); }
function crewReact(kind) {   // kind people are troubled; hard or greedy ones like it; everyone remembers
  const X = SHD(); if (!X) return; const sev = X.severity[kind] || 1, R = X.reactions; let ash = 0, pr = 0;
  for (const p of working()) { const T = p.traits || {}; p.conscience = (p.conscience || 0) + sev * ((T.kindness || 50) - 50) / 50;
    if ((T.kindness || 0) >= R.kindHigh) { moodlet(p, 'Troubled by what we did', R.ashamed * Math.min(3, sev), R.days + sev); ash++; }
    else if ((T.vice || 0) >= R.viceHigh || ((T.ambition || 0) >= 70 && (T.kindness || 50) < 35)) { moodlet(p, 'Liked the haul', R.proud, R.days); pr++; } }
  if (ash || pr) log('👥 The crew noticed' + (ash ? ': ' + ash + ' troubled' : '') + (pr ? (ash ? ', ' : ': ') + pr + ' pleased' : '') + '.', 'info');
}
function deedWhy(vid) {
  if (!SHD()) return 'Not available.'; const v = villageById(vid); if (!v) return 'No such place.'; if (!vstate().known[vid]) return 'We haven’t found them.'; if (landfallPlace(v)) return 'Landfall is a safe harbour. Not here.';
  if (isRuined(vid)) return 'Only ruins are left.'; if (S.map.trip || S.map.here !== v.sys) return 'We need to be in their system.'; return '';
}
function topOf(vid) { const t = factionsAt(vid)[0]; return t ? t.f : null; }
function coverFor(kind, vid) { const a = fjobs().active.find(x => x.shady === kind && x.dest === vid); return a && a.cover; }
function deedCrime(kind, vid, extra) { const f = topOf(vid); if (!f) return { seen: false }; const cov = coverFor(kind.replace(/^raze_.*/, 'raze'), vid); const o = Object.assign({ mul: cov ? 0.5 : 1 }, extra || {}); if (cov && o.seen == null) o.seen = rand() < witnessChance(kind, f.sys) * 0.5; return crime(kind, f.id, o); }
function deedBattle(kind, vid) {   // the place's defenders come out: militias, or a cartel's guns
  const v = villageById(vid), f = topOf(vid), X = SHD(); return { mission: kind === 'raze' ? 'holdout' : 'skirmish', tier: Math.min(3, (X.defenders[v.kind] || 1) + (v.size > 200 ? 1 : 0)), faction: f && (f.type === 'cartel' || f.power === 'pirates') ? 'raiders' : 'patrol', deed: kind, place: vid };
}
function startDeed(kind, vid) { const why = deedWhy(vid); if (why) return why; if ((kind === 'occupy' || kind === 'commandeer')) { if (holdings().some(h => h.vid === vid)) return 'We already hold it.'; const g = garrisonWhy(kind); if (g) return g; } S.deedFight = { kind, vid }; return ''; }
function deedOnBattle(res) {
  const d = S.deedFight; if (!d) return; S.deedFight = null; if (d.kind === 'plunder' || d.kind === 'destroy') { const won = res.result === 'won'; if (res.faction && res.faction !== 'merchants') return; return traderDeedDone(d, won); }
  const o = deedBattle(d.kind, d.vid); if (res.faction && res.faction !== o.faction) return; const v = villageById(d.vid);
  if (res.result !== 'won') { const Fc = S.asFront && frontById(S.asFront); if (Fc && FRT() && !Fc.dormant) { const vv = villageById(d.vid); try { frontCaught(Fc, (vv && vv.sys) || locSys()); } catch (e) {} } deedCrime(d.kind === 'raze' ? 'raid' : d.kind, d.vid, { seen: true }); log('⚔ ' + (v ? v.name : 'They') + ' held. They know who we are now.', 'bad'); return; }
  if (d.kind === 'raid') doRaid(d.vid); else if (d.kind === 'racket') racketAgreed(d.vid, true); else if (d.kind === 'raze') { S.razePending = d.vid; log('🔥 ' + v.name + '’s defenders are beaten. What happens to the people? (Space → Factions)', 'alert'); } else if (d.kind === 'occupy' || d.kind === 'commandeer') takePlace(d.kind, d.vid);
}
function lootGoods(v, units) { const m = marketOf(v.id), made = m ? m.rows.filter(r => r.made && !r.G.live) : [], got = {}; let n = units; while (n > 0 && made.length && cargoUsed() < cargoCap()) { const r = made[Math.floor(rand() * made.length)]; cargo()[r.good] = (cargo()[r.good] || 0) + 1; got[r.good] = (got[r.good] || 0) + 1; n--; } return got; }
function goodsText(got) { const ks = Object.keys(got); return ks.length ? ks.map(k => got[k] + ' ' + D.cmd.goods[k].label.toLowerCase()).join(', ') : 'nothing (the hold is full)'; }
function takeCaptives(n, pid, fac, from) { const k = Math.min(n, Math.max(0, brigCap() - brigUsed())); S.prisoners = S.prisoners || []; for (let i = 0; i < k; i++) S.prisoners.push(makePrisoner(pid, from, fac)); return k; }
function doRaid(vid) {
  const X = SHD().raid, v = villageById(vid), f = topOf(vid), got = lootGoods(v, ri(X.units[0], X.units[1])), cr = ri(X.credits[0], X.credits[1]); econ().treasury += cr;
  const cap = takeCaptives(ri(X.captives[0], X.captives[1]), v.pid, f ? f.id : null, v.name); ledgerAdd({ k: 'out', p: vid, m: X.out }); if (f) ledgerAdd({ k: 'inf', f: f.id, d: X.influence });
  deedCrime('raid', vid); crewReact('raid'); shadyJobCheck('raid', vid);
  log('⚔ We raided ' + v.name + ': ' + goodsText(got) + ', ' + cr + ' credits' + (cap ? ', and ' + cap + ' captive' + (cap > 1 ? 's' : '') : '') + '.', 'warn');
}
function racketAmount(v) { const X = SHD().racket; return Math.round(X.base + X.perSize * (v.size || 50)); }
function startRacket(vid) {   // demand tribute: they may pay, or their defenders come out
  const why = deedWhy(vid); if (why) return why; S.rackets = S.rackets || {}; if (S.rackets[vid]) return 'They already pay us.'; const v = villageById(vid), X = SHD().racket;
  const militia = factionsAt(vid).some(x => x.f.type === 'militia'), c = X.comply * (militia ? X.militiaMul : 1) + 0.002 * renownOf(v.sys);
  if (rand() < c) { racketAgreed(vid, false); return ''; } S.deedFight = { kind: 'racket', vid }; return 'fight';
}
function racketAgreed(vid, fought) { const v = villageById(vid), X = SHD().racket, amt = racketAmount(v); S.rackets = S.rackets || {}; S.rackets[vid] = { amount: amt, next: S.t + X.every * DAY, f: (topOf(vid) || {}).id || null, since: S.t };
  econ().treasury += amt; deedCrime('racket', vid); crewReact('racket'); shadyJobCheck('racket', vid);
  log('💰 ' + v.name + ' ' + (fought ? 'gave in after the fight' : 'agreed to pay') + ': ' + amt + ' credits now and every ' + X.every + ' days, collected in person.', 'warn'); }
function collectRacket(vid) { const r = (S.rackets || {})[vid]; if (!r) return 'They don’t pay us.'; const v = villageById(vid); if (S.map.trip || S.map.here !== v.sys) return 'Collect it in person.'; if (S.t < r.next) return 'Not due for ' + Math.ceil((r.next - S.t) / DAY) + ' days.';
  econ().treasury += r.amount; r.next = S.t + SHD().racket.every * DAY; if (r.f) addStanding(r.f, -2, 'paying us tribute'); log('💰 Collected ' + r.amount + ' credits from ' + v.name + '.', 'info'); return ''; }
function dropRacket(vid) { if (!S.rackets || !S.rackets[vid]) return 'They don’t pay us.'; delete S.rackets[vid]; log('We stopped collecting from ' + (villageById(vid) || {}).name + '.', 'info'); return ''; }
function startBlockade(vid) { const why = deedWhy(vid); if (why) return why; if (S.blockade) return 'We’re already blockading ' + (villageById(S.blockade.vid) || {}).name + '.'; const v = villageById(vid), X = SHD().blockade;
  S.blockade = { vid, since: S.t, f: (topOf(vid) || {}).id || null }; ledgerAdd({ k: 'out', p: vid, m: X.out, blk: true }); deedCrime('blockade', vid); crewReact('blockade');
  log('⛔ We’re blockading ' + v.name + '. Nothing gets in while we stay in ' + (sysOf(v.sys) || {}).name + '.', 'warn'); return ''; }
function liftBlockade(why) { const b = S.blockade; if (!b) return 'No blockade.'; S.blockade = null; log('⛔ The blockade of ' + (villageById(b.vid) || {}).name + ' is over' + (why ? ': ' + why : '') + '.', 'info'); return ''; }
function blockadeDay() { const b = S.blockade; if (!b) return; const v = villageById(b.vid); if (!v || S.map.trip || S.map.here !== v.sys) return liftBlockade('we left');
  const e = ledgerOwn().find(x => x.blk && x.p === b.vid); if (e) { e.t = facNow(); FCACHE.lv = (FCACHE.lv || 0) + 1; } else ledgerAdd({ k: 'out', p: b.vid, m: SHD().blockade.out, blk: true }); if (b.f) ledgerAdd({ k: 'inf', f: b.f, d: SHD().blockade.influence });
  const days = Math.floor((S.t - b.since) / DAY); shadyJobCheck('blockade', b.vid, days); if (days && days % 7 === 0) deedCrime('blockade', b.vid); }
function sabotage(vid) { const why = deedWhy(vid); if (why) return why; const v = villageById(vid), m = marketOf(vid), made = m.rows.filter(r => r.made); if (!made.length) return 'They make nothing worth breaking.';
  const g = made[Math.floor(rand() * made.length)].good; ledgerAdd({ k: 'out', p: vid, g, m: SHD().sabotage.out }); deedCrime('sabotage', vid); crewReact('sabotage'); shadyJobCheck('sabotage', vid);
  log('🔧 Our people slipped into ' + v.name + ' and wrecked their ' + D.cmd.goods[g].label.toLowerCase() + ' works. Output will be down for days.', 'warn'); return ''; }
function razeChoose(choice) {   // what happens to the people: let them flee, take prisoners, or no quarter
  const vid = S.razePending; if (!vid) return 'Nothing to decide.'; const X = SHD().raze, v = villageById(vid), f = topOf(vid); S.razePending = null; const pop = v.size || 50, kind = 'raze_' + (choice === 'prisoners' ? 'prisoners' : choice === 'none' ? 'none' : 'flee');
  let dead = 0, cap = 0; if (choice === 'none') { const esc = X.none.escape[0] + rand() * (X.none.escape[1] - X.none.escape[0]); dead = Math.round(pop * (1 - esc)); }
  else { dead = Math.round(pop * (X.flee.die[0] + rand() * (X.flee.die[1] - X.flee.die[0]))); if (choice === 'prisoners') cap = takeCaptives(brigCap(), v.pid, f ? f.id : null, v.name); }
  ledgerAdd({ k: 'ruin', p: vid }); if (f) ledgerAdd({ k: 'inf', f: f.id, d: -0.4 }); deedCrime(kind, vid, { mul: choice === 'none' ? 1.5 : 1 }); if (S.peoples[v.pid]) S.peoples[v.pid].attitude = Math.max(-100, (S.peoples[v.pid].attitude || 0) + (X.attitude[kind] || -20));
  crewReact(kind); shadyJobCheck('raze', vid);
  log('🔥 ' + v.name + ' is ruins. ' + (choice === 'none' ? 'Hardly anyone got out; about ' + dead + ' died.' : 'Most of its people fled' + (dead ? '; about ' + dead + ' died in the fighting' : '') + (cap ? '; we took ' + cap + ' prisoner' + (cap > 1 ? 's' : '') : '') + '.'), 'bad'); return '';
}
/* traders */
function traderOf(fid) { return trafficHere().find(x => x.id === fid && (x.kind === 'trader' || x.kind === 'poignant')) || null; }
function shakeDown(fid) {
  if (!SHD()) return 'Not available.'; const f = traderOf(fid); if (!f) return 'They’ve gone.'; const X = SHD().shakedown, fac = shipFaction(f);
  if (rand() < X.comply + X.perRenown * renownOf(locSys())) { const home = villagesIn(f.home || '')[0], got = home ? lootGoods(home, ri(X.units[0], X.units[1])) : {}; S.gone = S.gone || {}; S.gone[fid] = S.t;
    if (fac) crime('attack_trader', fac, {}); crewReact('attack_trader'); log('💰 The ' + f.name + ' handed over ' + goodsText(got) + ' rather than fight.', 'warn'); return ''; }
  return 'They refuse. Plunder them (a fight) or let them go.';
}
function startTraderDeed(kind, fid) { if (!SHD()) return 'Not available.'; const f = traderOf(fid); if (!f) return 'They’ve gone.'; S.deedFight = { kind, fid, name: f.name, home: f.home, fac: shipFaction(f) }; return ''; }
function traderDeedDone(d, won) {
  const X = SHD().plunder; if (!won) { if (d.fac) crime('attack_trader', d.fac, { seen: true }); log('⚔ The ' + d.name + ' got away, and they’ll tell everyone.', 'bad'); return; }
  S.gone = S.gone || {}; S.gone[d.fid] = S.t; const home = villagesIn(d.home || '')[0];
  if (home) ledgerAdd({ k: 'out', p: home.id, m: d.kind === 'destroy' ? X.destroyOut : X.homeOut }); if (d.fac) ledgerAdd({ k: 'inf', f: d.fac, d: X.influence });
  if (d.kind === 'destroy') { if (d.fac) crime('attack_trader', d.fac, { mul: 1.5, seen: rand() < 0.5 * witnessChance('attack_trader', locSys()) }); crewReact('raid'); log('💥 We destroyed the ' + d.name + '. Nothing left to tell the tale, we hope.', 'bad'); return; }
  const got = home ? lootGoods(home, ri(X.units[0], X.units[1])) : {}, cap = takeCaptives(ri(X.captives[0], X.captives[1]), (home && home.pid) || 'poignant', d.fac, d.name);
  if (d.fac) crime('attack_trader', d.fac, {}); crewReact('attack_trader'); log('⚔ We took the ' + d.name + ': ' + goodsText(got) + (cap ? ' and ' + cap + ' captive' + (cap > 1 ? 's' : '') : '') + '.', 'warn');
}
/* v0.145: holdings (occupy for a share, commandeer for all of it), hired shady jobs, defending places, double-crosses */
function garrisonWhy(kind) { const H = SHD().hold[kind], free = working().filter(p => !p.isCaptain && !p.garrison); return free.length < H.garrison + 1 ? 'We need ' + H.garrison + ' crew to spare for a garrison (and someone left to fly the ship).' : ''; }
function takePlace(kind, vid) {
  const X = SHD().hold, H = X[kind], v = villageById(vid), f = topOf(vid), pick = working().filter(p => !p.isCaptain && !p.garrison).sort((a, b) => ((b.skills || {}).security || 0) - ((a.skills || {}).security || 0)).slice(0, H.garrison);
  for (const p of pick) { p.garrison = vid; p.state = 'garrison'; p.prevDuty = p.duty; p.duty = null; moodlet(p, 'On garrison duty', -3, 30); }
  const stayed = kind === 'commandeer' ? Math.round((v.size || 50) * (H.stay[0] + rand() * (H.stay[1] - H.stay[0]))) : 0;
  holdings().push({ vid, kind, share: H.share, since: S.t, garrison: pick.map(p => p.id), store: {}, acc: {}, resist: 0, stayed, f: f ? f.id : null, legit: OWN() ? OWN().legitimacy[kind] : 0, treat: 'fair', level: 0 }); if (kind === 'commandeer' && OWN()) S.landPending = { vid, how: 'commandeer' };
  ledgerAdd({ k: kind === 'commandeer' ? 'own' : 'occ', p: vid, by: 'us', share: H.share }); if (f) ledgerAdd({ k: 'inf', f: f.id, d: X.influence });
  deedCrime(kind, vid, { seen: true }); crewReact(kind); shadyJobCheck(kind, vid);
  log(kind === 'commandeer' ? '🏴 We took over ' + v.name + '. About ' + stayed + ' of its people chose to stay and work for us; the rest left. ' + pick.length + ' crew hold it.' : '🏴 We occupied ' + v.name + ': a share of what it makes is ours. ' + pick.length + ' crew hold it.', 'warn');
}
function holdingWhy(vid) { const h = holdings().find(x => x.vid === vid); return h ? '' : 'We don’t hold it.'; }
function holdingsDay() {
  const X = SHD() && SHD().hold; if (!X) return;
  const O = OWN();
  for (const h of holdings().slice()) { const v = villageById(h.vid); if (!v) continue; const m = marketOf(h.vid), H = X[h.kind] || { resist: 0 }, at = h.fid ? factionsAt(h.vid).find(x => x.f.id === h.fid) : null;
    const dipM = h.dip && S.t < h.dip.until ? h.dip.m : 1, k0 = h.charter === 'outpost' ? 0.6 : 0; const k = k0 ? k0 : h.kind === 'commandeer' || h.kind === 'owned' ? (h.stayed / Math.max(1, v.size || 1)) * (h.kind === 'owned' ? 0.5 : 1) : h.kind === 'business' ? (at ? at.share / 100 : 0) : h.share, mul = holdingOut(h), MM = O ? O.manage : null;
    if (m) for (const r of m.rows) if (r.made && !r.G.live) { const fm = h.focus ? (h.focus === r.good ? MM.focusMul : MM.otherMul) : 1; h.acc[r.good] = (h.acc[r.good] || 0) + Math.sqrt(Math.max(1, v.size || 1)) * X.rate * k * mul * fm * dipM; const n = Math.floor(h.acc[r.good]); if (n > 0) { h.acc[r.good] -= n; const tot = Object.values(h.store).reduce((a, b) => a + b, 0); if (tot < X.storeMax) h.store[r.good] = (h.store[r.good] || 0) + Math.min(n, X.storeMax - tot); } }
    if (O) { const T = O.manage.treat[h.treat || 'fair'] || {}; if (h.kind === 'owned' || h.kind === 'business') { h.content = clamp((h.content == null ? 60 : h.content) + (T.content || 0) - (satisfaction(h.vid) < 30 ? 1 : 0) + (h.content < 60 ? 0.3 : -0.3), 0, 100); h.resist = Math.max(0, h.resist + (h.content < 35 ? 2 : -1) + (T.resist || 0)); }
      else h.resist = Math.max(0, h.resist + (H.resist + (T.resist || 0)) * (1 - (h.legit || 0) / 200) - X.perGuard * h.garrison.length);
      if (h.kind === 'owned' && h.stayed && Math.floor(S.t / DAY) % 7 === 0) { const tax = Math.round(h.stayed * O.residents.tax * (O.residents.taxMul[h.treat || 'fair'] || 1)); econ().treasury += tax; }
      if (h.autosell && m && Object.keys(h.store).length && Math.floor(S.t / DAY) % 7 === 0) { let got = 0; for (const g in h.store) { const r = m.rows.find(x => x.good === g); if (r && r.canSell) got += r.sell * h.store[g]; } h.store = {}; econ().treasury += Math.round(got); if (got) log('🏴 ' + v.name + '’s manager sold the week’s goods for ' + Math.round(got) + ' credits.', 'info'); } }
    else h.resist = Math.max(0, h.resist + H.resist - X.perGuard * h.garrison.length);
    if (h.resist >= X.uprising && !threats().some(t => t.kind === 'uprising' && t.vid === h.vid)) addThreat({ kind: 'uprising', vid: h.vid, hid: h.id, f: h.f, fname: v.name, tier: h.kind === 'commandeer' ? 2 : 1, until: S.t + 2 * DAY, text: '🔥 ' + v.name + ' has risen against our garrison. Get there and fight, or give it up: Space → Factions.' }); }
}
function collectHolding(key) { const h = findHolding(key); if (!h) return 'We don’t hold it.'; const vid = h.vid, v = villageById(vid); if (S.map.trip || S.map.here !== v.sys) return 'Collect it in person.';
  let n = 0; for (const g of Object.keys(h.store)) { while (h.store[g] > 0 && cargoUsed() < cargoCap()) { h.store[g]--; cargo()[g] = (cargo()[g] || 0) + 1; n++; } if (!h.store[g]) delete h.store[g]; }
  log('🏴 Collected ' + n + ' units of goods from ' + v.name + '.', 'info'); return n ? '' : (Object.keys(h.store).length ? 'The hold is full.' : 'Nothing waiting yet.'); }
function giveUpHolding(key, lost) { const h = findHolding(key); if (!h) return 'We don’t hold it.'; const vid = h.vid; S.holdings = holdings().filter(x => x !== h);
  for (const id of h.garrison) { const p = S.people[id]; if (p && p.state === 'garrison') { p.garrison = null; p.state = 'active'; p.duty = p.prevDuty || null; if (lost) p.health = Math.max(20, (p.health || 80) - 30); } }
  S.gl = ledgerOwn().filter(e => !((e.k === 'own' || e.k === 'occ') && e.p === vid)); FCACHE.lv = (FCACHE.lv || 0) + 1; log('🏴 ' + (lost ? 'We lost ' : 'We gave up ') + (villageById(vid) || {}).name + '. The garrison is back aboard' + (lost ? ', hurt' : '') + '.', lost ? 'bad' : 'info'); return ''; }
/* hired shady jobs and defending places */
function hitTarget(f, places, r) {   // a place whose leading faction the poster wants hurt: Power rivals, or a cartel against the law, a company against a co-op
  const rv = (f.power && D.fac.powers[f.power] && D.fac.powers[f.power].rivals) || [], anti = { cartel: ['militia', 'government'], company: ['cooperative'], government: ['cartel'], militia: ['cartel'], cooperative: ['company'] }[f.type] || [];
  const ok = places.filter(p => { if (isRuined(p.id) || landfallPlace(p)) return false; const t = topOf(p.id); return t && t.id !== f.id && ((t.power && rv.includes(t.power)) || anti.includes(t.type)); });
  return ok.length ? ok[Math.floor(r() * ok.length)] : null;
}
function shadyJobCheck(kind, vid, days) { if (!S.fj) return; for (const a of fjobs().active.slice()) { if (a.type !== 'hit' || a.shady !== kind || a.dest !== vid) continue; if (kind === 'blockade' && (days || 0) < a.bdays) continue; jobDone(a); } }
function handCaptiveJob(id) { const a = fjobs().active.find(x => x.id === id); if (!a || a.shady !== 'kidnap') return 'No such job.'; if (S.map.trip || S.map.here !== a.sys) return 'Bring them to ' + a.atName + '.';
  const x = (S.prisoners || []).find(q => q.fac === a.targetFac); if (!x) return 'We have nobody of theirs in the brig.'; S.prisoners = S.prisoners.filter(q => q !== x); crime('kidnap', a.targetFac, {}); crewReact('kidnap'); jobDone(a); return ''; }
function doubleCross(id) { const a = fjobs().active.find(x => x.id === id), J = D.fac.jobs; if (!a || a.type !== 'hit') return 'No such job.'; const t = topOf(a.dest); fjobs().active = fjobs().active.filter(x => x !== a); fjobs().done[a.id] = 'crossed';
  if (t) { addStanding(t.id, J.crossStanding, 'we warned them'); econ().treasury += Math.round(a.pay * J.crossPay); } crime('double_cross', a.poster, { seen: true }); crewReact('double_cross');
  log('🤫 We warned ' + (t ? t.name : 'them') + ' about ' + a.posterName + '’s plans. They paid ' + Math.round(a.pay * J.crossPay) + ' credits; ' + a.posterName + ' wants our heads.', 'warn'); return ''; }
function stakesDay() { const O = OWN(); if (!O || Math.floor(S.t / DAY) % 7 !== 0) return; let tot = 0; for (const fid in stakes()) { const pct = stakes()[fid]; if (pct >= 50) continue; tot += stakeValue(fid) * pct / 100 * O.dividend; } tot = Math.round(tot); if (tot > 0) { econ().treasury += tot; log('💼 Dividends from our stakes: ' + tot + ' credits.', 'info'); } }
/* ---------- v0.151 (F1, first half): trails and investigators. A trail is local: each system remembers what we did there,
   per faction hurt, fading with time. Investigators judge by the hottest neighbourhood, so deeds spread far apart never add up,
   and every galaxy keeps its own (systems behind a portal are never neighbours). ---------- */
const INV = () => (HT() && D.fac.trails && S.cfg.switches.investigators !== false ? D.fac.trails : null);
function trails() { if (!S.trail) S.trail = {}; return S.trail; }
function invs() { if (!S.inv) S.inv = []; return S.inv; }
function trailVal(e) { const T = INV(); return e ? e.p * Math.pow(0.5, (S.t - e.t) / (T.halfLifeDays * DAY)) : 0; }
function trailBump(fid, sid, n) { const m = trails()[fid] = trails()[fid] || {}, e = m[sid]; m[sid] = { p: trailVal(e) + n, t: S.t }; }
function nearSys(sid, ly) { const a = sysOf(sid); if (!a) return []; return S.map.systems.filter(b => b.id !== D.cluster.home.id && (b.br || '') === (a.br || '') && lyBetween(a, b) <= ly).map(b => ({ id: b.id, d: lyBetween(a, b) })); }
function trailAdd(kind, fid, sid, seen, mul) {
  const T = INV(); if (!T || !fid || !sid || kind === 'exposed' || !sysOf(sid)) return; const H = HT(), C = H.crimes[kind] || { bounty: 100 }, here = trailVal((trails()[fid] || {})[sid]);
  const n = (seen ? T.points.seen : T.points.unseen) * (C.bounty / 100) * (mul || 1) * (1 + T.repeatMul * Math.min(T.repeatCap, here / 10));
  for (const x of nearSys(sid, T.spreadLy)) trailBump(fid, x.id, x.id === sid ? n : n * T.spreadMul * (1 - x.d / T.spreadLy));
}
function trailLocal(fid) {   // the hottest neighbourhood for this faction: where it is, and how hot
  const T = INV(), m = trails()[fid]; if (!T || !m) return { v: 0, sys: null }; let best = { v: 0, sys: null };
  for (const sid in m) { if (trailVal(m[sid]) < 0.5) continue; let v = 0; for (const x of nearSys(sid, T.localLy)) v += trailVal(m[x.id]); if (v > best.v) best = { v, sys: sid }; }
  best.v = Math.round(best.v * 10) / 10; return best; }
function trailWord(v) { const T = INV(); return !T ? '' : v >= T.inquiry * 2 ? 'hot' : v >= T.inquiry ? 'clear' : v >= T.rumour ? 'faint' : 'cold'; }
function trailsList() {   // every faction with a trail worth mentioning, hottest first
  if (!INV()) return []; const out = []; for (const fid in trails()) { const L = trailLocal(fid), f = factionById(fid); if (L.v >= 1 && f) out.push({ f, v: L.v, sys: L.sys, word: trailWord(L.v), inv: invs().find(i => i.f === fid) || null }); }
  return out.sort((a, b) => b.v - a.v); }
function taskForce(f) { const T = INV(); if (!f.power) return false; let sum = 0; for (const fid in trails()) { const g = factionById(fid); if (g && g.power === f.power) for (const sid in trails()[fid]) sum += trailVal(trails()[fid][sid]); } return sum >= T.taskForce; }
function invName(seed) { const N = INV().names, r = trfRand('inv:' + seed), pk = a => a[Math.floor(r() * a.length)]; return pk(N.title) + ' ' + pk(N.first) + ' ' + pk(N.last); }
function invPers(i) { return INV().personalities.find(p => p.id === i.pers) || INV().personalities[0]; }
function invDay() {
  const T = INV(); if (!T) return; fstate(); S.fac.rumour = S.fac.rumour || {};
  for (const fid in trails()) { const m = trails()[fid]; for (const sid in m) if (trailVal(m[sid]) < 0.3) delete m[sid]; if (!Object.keys(m).length) delete trails()[fid]; }
  for (const p of working()) if ((p.conscience || 0) >= T.inform.conscience && (p.morale || 50) < T.inform.morale && rand() < T.inform.chance) { const top = trailsList()[0]; if (top) { trailBump(top.f.id, top.sys, T.inform.points); log('👂 Someone aboard has been talking about what we’ve done. ' + top.f.name + '’s trail grows.', 'warn'); break; } }
  const LST = trailsList(); for (const i of invs()) if (!LST.some(x => x.f.id === i.f) && factionById(i.f)) LST.push({ f: factionById(i.f), v: 0, sys: i.sys, inv: i });
  for (const x of LST) { const f = x.f; let i = x.inv;
    if (!i) { if (x.v >= T.inquiry) { const past = (S.fac.invPast || 0), r = trfRand('invp:' + f.id + ':' + past); i = { id: 'iv' + S.uid++, f: f.id, fname: f.name, name: invName(f.id + ':' + past), pers: T.personalities[Math.floor(r() * T.personalities.length)].id, stage: 'inquiry', prog: T.harderPer * past, sys: x.sys, at: S.t };
        invs().push(i); log('🔎 ' + f.name + ' has put ' + i.name + ' on our trail. "Information wanted" notices are up near ' + ((sysOf(x.sys) || {}).name || 'there') + ': Space → Factions.', 'alert'); }
      else if (x.v >= T.rumour && !(S.fac.rumour[f.id] > S.t - 10 * DAY)) { S.fac.rumour[f.id] = S.t; log('🗣 People in ' + ((sysOf(x.sys) || {}).name || 'that system') + ' are whispering about us. ' + f.name + ' may start asking questions. Lying low lets it fade.', 'warn'); }
      continue; }
    i.sys = x.sys || i.sys; if (i.payroll) { if (Math.floor(S.t / DAY) % 7 === 0) { if (econ().treasury >= T.retainer) econ().treasury -= T.retainer; else { i.payroll = false; i.prog += T.bribeFail; log('🔎 We couldn’t pay ' + i.name + '. They’re back on the case.', 'bad'); } } continue; }
    if (x.v >= T.inquiry / 2) i.prog += x.v * T.progressRate * (taskForce(f) ? T.taskMul : 1) + (S.map.here === i.sys && !S.map.trip ? T.hereBonus : 0); else i.prog -= T.coolPerDay;
    if (i.prog <= 0 && x.v < T.rumour) { S.inv = invs().filter(q => q !== i); log('🔎 ' + i.name + ' has given up: the trail went cold.', 'good'); continue; }
    i.prog = Math.max(0, i.prog); if (i.stage === 'inquiry' && i.prog >= T.case) { i.stage = 'case'; log('🔎 ' + i.name + ' has a case against us. Left alone, they’ll make it public: Space → Factions.', 'alert'); }
    if (i.prog >= T.exposure) invExpose(i); }
  for (const i of invs().slice()) if (!factionById(i.f)) S.inv = invs().filter(q => q !== i);
}
function invExpose(i) { const T = INV(), f = factionById(i.f), L = trailLocal(i.f); S.inv = invs().filter(q => q !== i); delete trails()[i.f]; fstate().invPast = (S.fac.invPast || 0) + 1; if (!f) return;
  crime('exposed', f.id, { seen: true, mul: Math.max(1, T.expose.bountyPer * L.v / 100) });
  for (const g of Object.values(facWorld().all)) if (g.id !== f.id && g.power && g.power === f.power) addStanding(g.id, T.expose.allies, 'heard what we did');
  log('📰 ' + i.name + ' made it public: everything ' + f.name + ' could pin on us. Our standing fell with them and their friends, and there’s a price on our heads.', 'bad'); }
function invWhy(id) { const i = invs().find(x => x.id === id); if (!i) return 'They’re gone.'; if (i.payroll) return 'They’re on our payroll.'; return ''; }
function invBribe(id) { const T = INV(), why = invWhy(id); if (why) return why; const i = invs().find(x => x.id === id), cost = T.bribeCost * (i.stage === 'case' ? 2 : 1); if (econ().treasury < cost) return 'A bribe that size costs ' + cost + ' credits.'; econ().treasury -= cost;
  if (rand() < invPers(i).bribe) { i.payroll = true; i.prog = 0; i.stage = 'inquiry'; log('💰 ' + i.name + ' took the money. They’re on our payroll now: ' + T.retainer + ' credits a week keeps them quiet.', 'good'); return ''; }
  i.prog += T.bribeFail; crime('bribery', i.f, {}); log('💰 ' + i.name + ' refused the bribe and wrote it down.', 'bad'); return ''; }
function invStopPaying(id) { const i = invs().find(x => x.id === id); if (!i || !i.payroll) return 'They’re not on our payroll.'; i.payroll = false; log('🔎 We stopped paying ' + i.name + '.', 'info'); return ''; }
function invScare(id) { const T = INV(), why = invWhy(id); if (why) return why; const i = invs().find(x => x.id === id); crime('intimidate', i.f, {}); crewReact('intimidate');
  if (rand() < invPers(i).scare) { i.prog = Math.max(0, i.prog - T.scareWin); if (i.prog < T.case) i.stage = 'inquiry'; log('😠 ' + i.name + ' got the message and backed off, for now.', 'warn'); return ''; }
  i.prog += T.scareFail; log('😠 ' + i.name + ' didn’t scare. The threat went in their file.', 'bad'); return ''; }
function invFrame(id, rival) { const T = INV(), why = invWhy(id); if (why) return why; const i = invs().find(x => x.id === id), r = factionById(rival); if (!r || r.id === i.f) return 'Pick someone else to frame.'; if (econ().treasury < T.frameCost) return 'Faking the evidence costs ' + T.frameCost + ' credits.'; econ().treasury -= T.frameCost;
  if (rand() < T.frameChance) { i.prog = Math.max(0, i.prog - T.frameWin); if (i.prog < T.case) i.stage = 'inquiry'; const m = trails()[i.f]; if (m) for (const k in m) m[k] = { p: trailVal(m[k]) / 2, t: S.t }; log('🃏 ' + i.name + ' swallowed the evidence against ' + r.name + '. Half our trail now points at them.', 'good'); return ''; }
  i.prog += T.bribeFail; crime('framing', i.f, {}); log('🃏 The frame-up fell apart. ' + i.name + ' saw through it.', 'bad'); return ''; }
function invBattle(id) { const i = invs().find(x => x.id === id); if (!i) return null; return { mission: 'skirmish', tier: Math.min(3, (i.stage === 'case' ? 2 : 1) + Math.min(1, S.fac.invPast || 0)), faction: 'patrol', inv: i.id }; }
function invRemoveWhy(id) { const why = invWhy(id); if (why) return why; const i = invs().find(x => x.id === id); if (S.map.trip || S.map.here !== i.sys) return 'They’re in ' + ((sysOf(i.sys) || {}).name || 'another system') + '. Go there first.'; return ''; }
function invRemove(id) { const why = invRemoveWhy(id); if (why) return why; S.invFight = id; return ''; }
function invOnBattle(res) { const id = S.invFight; if (!id) return; S.invFight = null; const i = invs().find(x => x.id === id); if (!i) return; if (res.faction && res.faction !== 'patrol') return; const T = INV();
  if (res.result === 'won') { S.inv = invs().filter(q => q !== i); const m = trails()[i.f]; if (m) for (const k in m) m[k] = { p: trailVal(m[k]) / 2, t: S.t }; fstate().invPast = (S.fac.invPast || 0) + 1; crime('remove_investigator', i.f, { sys: i.sys }); crewReact('remove_investigator'); log('🔎 ' + i.name + ' won’t trouble us again. Whoever comes next will come harder.', 'warn'); }
  else { i.prog += T.fightLoss; log('🔎 ' + i.name + ' got away, and now they’re sure.', 'bad'); } }
/* ---------- v0.155: interdiction. A risky trip may be cut short partway: hunters (a bounty on us), a patrol (banned goods aboard,
   or they want us gone) or raiders (lawless space). The trip holds still until we answer: fight, let it play out, run, pay, submit
   to a search, or surrender (a menu, including handing over the captain once an heir is named). ---------- */
const IX = () => (HT() && D.fac.interdict && S.cfg.switches.interdiction !== false && !S.station ? D.fac.interdict : null);
function ixRisk() {   // what could catch us on this trip, and how likely
  const X = IX(), tr = S.map.trip; if (!X || !tr || tr.to === D.cluster.home.id) return null; const out = []; let w = 0;
  const bs = liveBounties(); if (bs.length) { const amt = bs.reduce((a, b) => a + b.amount, 0); out.push({ by: 'hunter', w: 1 + amt * X.perBounty * 50, b: bs.sort((a, c) => c.amount - a.amount)[0] }); }
  const bans = carriedBans(tr.to); if (bans.length) { const units = bans.reduce((a, x) => a + x.goods.reduce((q, g) => q + cargo()[g], 0), 0); out.push({ by: 'patrol', w: 1 + units * X.perUnit * 20, f: bans[0].f, search: true }); }
  const hostile = factionsIn(tr.to).map(x => x.f).filter(f => !f.fixed && ['militia', 'government'].includes(f.type) && facStanding(f.id) <= -60); if (hostile.length) out.push({ by: 'patrol', w: 1, f: hostile[0] });
  const raid = factionsIn(tr.to).concat(factionsIn(tr.from)).map(x => x.f).filter(f => !f.fixed && (f.type === 'cartel' || f.power === 'pirates')); if (raid.length) out.push({ by: 'raider', w: 0.8, f: raid[0] });
  if (!out.length) return null; for (const o of out) w += o.w; const extra = out.reduce((a, o) => a + (o.w - 1 > 0 ? o.w - 1 : 0), 0);
  return { list: out, chance: Math.min(X.max, X.chance * (1 + extra)) }; }
function ixDay() {   // once per trip, somewhere in the middle
  const X = IX(), tr = S.map && S.map.trip; if (!X || !tr || tr.ix || tr.held || threats().some(t => t.kind === 'interdict')) return; const k = (S.t - tr.start) / Math.max(1, tr.end - tr.start); if (k < 0.2) return;
  tr.ix = 1; const R = ixRisk(); if (!R || rand() >= R.chance) return; let r = rand() * R.list.reduce((a, o) => a + o.w, 0), pick = R.list[0]; for (const o of R.list) { r -= o.w; if (r <= 0) { pick = o; break; } }
  interdict(pick); }
function interdict(o) {
  const X = IX(), tr = S.map.trip; if (!X || !tr) return null; const T = HT().hunters.tierAt, f = o.f || (o.b ? factionById(o.b.f) : null);
  const tier = o.by === 'hunter' && o.b ? (o.b.amount >= T[2] ? 3 : o.b.amount >= T[1] ? 2 : 1) : 1, name = o.by === 'hunter' ? bountyTarget('ix' + S.t) : f ? f.name : 'Raiders';
  const goods = {}; let val = 0; if (o.search) for (const w of carriedBans(tr.to)) for (const g of w.goods) { goods[g] = cargo()[g]; val += cargo()[g] * D.cmd.rules.tiers[D.cmd.goods[g].tier]; }
  const what = o.by === 'hunter' ? '🎯 A bounty hunter, ' + name + ', pulled us out of transit for ' + (o.b ? o.b.fname + '’s ' + o.b.amount + ' credits' : 'a bounty') : o.by === 'patrol' ? '🚨 A ' + name + ' patrol pulled us out of transit' + (o.search ? ': they want to search us' : ': they want us gone') : '🏴 Raiders pulled us out of transit: they want a cut of whatever we carry';
  tr.held = S.t; const t = addThreat({ kind: 'interdict', by: o.by, bounty: o.b ? o.b.id : null, f: f ? f.id : (o.b ? o.b.f : null), fname: f ? f.name : (o.b ? o.b.fname : 'raiders'), name, tier, goods: o.search ? goods : null, fine: o.search ? Math.round(val * HT().smuggling.fineMul) : 0, text: what + '. The trip holds until we answer: Space → Factions.' });
  if (!t) { tr.held = null; return null; } t.until = S.t + 3 * DAY; const mode = S.cfg.interdict || (S.seedShip ? 'auto' : 'ask'); if (mode === 'auto' || (S.offlineRun && mode === 'ask')) ixAnswer(t, 'auto'); else if (mode === 'run') { ixAnswer(t, 'run'); const t2 = threats().find(x => x.id === t.id); if (t2) ixAnswer(t2, 'auto'); }
  return t; }
function ixRelease(t, note) { S.threats = threats().filter(x => x !== t); const tr = S.map.trip; if (tr && tr.held) { tr.held = null; const X = IX() || D.fac.interdict, h = X.delayHours[0] + rand() * (X.delayHours[1] - X.delayHours[0]); tr.end += Math.round(h * 60); } if (note) log(note, 'info'); }
function ixHurt() { const X = D.fac.interdict, n = ri(X.damage[0], X.damage[1]); const rs = S.rooms.filter(r => r.built); for (let i = 0; i < 2 && rs.length; i++) { const r = rs[Math.floor(rand() * rs.length)]; r.cond = Math.max(5, (r.cond || 100) - n); } }
function ixOutcome(t, won, how) {   // after a fight (or letting it play out): who came off better
  const X = D.fac.interdict, H = HT(), b = t.bounty ? bounties().find(x => x.id === t.bounty) : null; ixHurt();
  if (won) { if (t.by === 'hunter' && b) { b.tries--; if (b.tries <= 0) log('🎯 ' + b.fname + ' has run out of hunters willing to try. The bounty’s dead.', 'good'); } if (t.by === 'patrol' && t.f) crime('resisting_interdiction', t.f, { seen: true }); addRenown(locSys(), 1); ixRelease(t, (how === 'auto' ? '⚔ CAM handled it: ' : '⚔ ') + 'we drove them off and went on our way.'); return; }
  if (t.by === 'hunter') { const take = Math.min(Math.floor(econ().treasury), Math.round((b ? b.amount : 100) * H.hunters.boardLoss)); econ().treasury -= take; if (b) b.last = S.t; ixRelease(t, '🎯 They beat us and took ' + take + ' credits. The bounty stands.'); }
  else if (t.by === 'patrol') { const take = Math.min(Math.floor(econ().treasury), (t.fine || H.patrol.toll) * 2); econ().treasury -= take; if (t.goods) for (const g in t.goods) delete cargo()[g]; if (t.f) addStanding(t.f, -3, 'stopped by their patrol'); ixRelease(t, '🚨 They beat us: ' + take + ' credits' + (t.goods && Object.keys(t.goods).length ? ' and the banned goods' : '') + ' gone.'); }
  else { const got = []; for (const g in cargo()) { const n = Math.floor(cargo()[g] * X.raiderTake); if (n > 0) { cargo()[g] -= n; got.push(n + ' ' + D.cmd.goods[g].label.toLowerCase()); } } const cr = Math.min(Math.floor(econ().treasury), X.raiderToll); econ().treasury -= cr; ixRelease(t, '🏴 The raiders took ' + (got.length ? got.join(', ') + ' and ' : '') + cr + ' credits.'); } }
function ixOdds(t) { const X = D.fac.interdict; return clamp(X.autoBase + X.autoPerGun * Math.min(5, myGuns() / 10) + X.autoPerTier * ((t.tier || 1) - 1), 0.1, 0.85); }
function ixAnswer(t, act) {
  const X = D.fac.interdict, H = HT(), b = t.bounty ? bounties().find(x => x.id === t.bounty) : null;
  if (act === 'fight') { S.threatFight = t.id; return ''; }
  if (act === 'auto') { ixOutcome(t, rand() < ixOdds(t), 'auto'); return ''; }
  if (act === 'run') { if (t.cornered) return 'They have us pinned: answer them another way.'; if (rand() < X.runOdds) { if (b) b.last = S.t; ixRelease(t, '🏃 We broke away and slipped back into transit.'); } else { t.cornered = true; log('🏃 They held on to us. Fight, pay or give up.', 'warn'); } return ''; }
  if (act === 'pay') { const cost = t.by === 'hunter' ? Math.round((b ? b.amount : 100) * H.bounty.hunterPay) : t.by === 'patrol' ? (t.fine || H.patrol.toll) : X.raiderToll; if (econ().treasury < cost) return 'They want ' + cost + ' credits.'; econ().treasury -= cost;
    if (t.by === 'hunter' && b) S.bounties = bounties().filter(x => x !== b); if (t.by === 'patrol' && t.goods) for (const g in t.goods) delete cargo()[g]; ixRelease(t, '💰 We paid ' + cost + ' credits' + (t.by === 'hunter' ? '; the bounty’s settled' : t.goods ? ' and handed over the banned goods' : '') + '.'); return ''; }
  if (act === 'submit') { if (t.by !== 'patrol') return 'Not with them.'; let fine = 0; const lost = Object.keys(cargo()).filter(g => carriedBans(S.map.trip ? S.map.trip.to : locSys()).some(w => w.goods.includes(g))); for (const g of lost) { fine += cargo()[g] * D.cmd.rules.tiers[D.cmd.goods[g].tier] * H.smuggling.fineMul; delete cargo()[g]; } fine = Math.min(Math.floor(econ().treasury), Math.round(fine)); econ().treasury -= fine;
    if (t.f) addStanding(t.f, lost.length ? -2 : 1, lost.length ? 'caught smuggling' : 'let them search us'); ixRelease(t, lost.length ? '🔍 They searched us, took the banned goods and fined us ' + fine + ' credits.' : '🔍 They searched us, found nothing, and waved us on.'); return ''; }
  return 'Not an option.'; }
/* surrender to a bounty hunter: a menu */
function heldPeople() { return S.order.map(P).filter(p => p && p.held); }
function surrenderWhy(id, how, arg) {
  const X = D.fac.interdict.surrender, t = threats().find(x => x.id === id), H = HT(); if (!t || !['hunter'].includes(t.by || t.kind)) return 'There’s no hunter to give up to.'; const b = t.bounty ? bounties().find(x => x.id === t.bounty) : null;
  if (how === 'cargo') return Object.keys(cargo()).some(g => cargo()[g] > 0) ? '' : 'Our hold is empty.';
  if (how === 'scapegoat') { if (b && b.amount > X.scapegoatMax) return 'Too big a bounty for anyone to believe it was one crew member.'; const p = P(arg); if (!p || p.isCaptain || p.state !== 'active' || S.heir === p.id) return 'Pick someone from the crew (not the captain or the heir).'; return ''; }
  if (how === 'sellout') { const f = factionById(arg); if (!f || f.fixed || f.id === t.f) return 'Pick who to sell out.'; return ''; }
  if (how === 'captain') { const h = S.heir && P(S.heir); if (!h || h.state !== 'active') return 'Name an heir first: Crew → the person → Make heir.'; return ''; }
  return 'Not an option.'; }
function fateFor(fid) { const X = D.fac.interdict.surrender, f = factionById(fid); if (!f) return 'prison'; if (f.power === 'pirates') return X.pirateFate; const L = X.fates[f.type] || ['prison']; return L[Math.floor(rand() * L.length)]; }
function giveUpPerson(p, t, why) {   // someone goes with the hunter; what becomes of them depends on who wanted them
  const X = D.fac.interdict.surrender, fate = fateFor(t.f), fn = t.fname || 'them';
  p.prevDuty = p.duty; p.duty = null; if (S.heir === p.id) S.heir = null; if (S.acting === p.id) S.acting = null;
  if (fate === 'executed') { kill(p, 'executed by ' + fn); log('⚖ ' + fn + ' executed ' + fullName(p) + '. ' + why, 'bad'); return; }
  p.state = 'departed'; p.held = { f: t.f, fname: fn, fate, at: S.t, until: fate === 'ransom' ? null : S.t + (fate === 'camp' ? X.campDays : X.prisonDays) * DAY, ransom: fate === 'ransom' ? X.ransom : Math.round(X.ransom * (fate === 'camp' ? 2 : 1.5)) };
  try { breakoutFor(p); } catch (e) {}
  plog(p, (fate === 'prison' ? 'Handed over to ' + fn + ' and sent to prison.' : fate === 'camp' ? 'Handed over to ' + fn + ' and sent to a labour camp.' : 'Handed over to ' + fn + ', who will sell them back for a price.'));
  log('⚖ ' + fullName(p) + ' was taken by ' + fn + ': ' + (fate === 'prison' ? 'prison, for about ' + Math.round(X.prisonDays / 365) + ' years' : fate === 'camp' ? 'a labour camp, for about ' + Math.round(X.campDays / 365) + ' years' : 'held for ransom (' + p.held.ransom + ' credits)') + '. ' + why + ' Space → Factions.', 'bad'); }
function surrender(id, how, arg) {
  const why = surrenderWhy(id, how, arg); if (why) return why; const X = D.fac.interdict.surrender, t = threats().find(x => x.id === id), b = t.bounty ? bounties().find(x => x.id === t.bounty) : null, settle = () => { if (b) S.bounties = bounties().filter(x => x !== b); };
  const bans = []; for (const w of carriedBans(S.map.trip ? S.map.trip.to : locSys())) for (const g of w.goods) if (cargo()[g]) { bans.push(g); delete cargo()[g]; }   // banned goods go whatever we choose
  if (how === 'cargo') { let val = 0; for (const g in cargo()) { const n = Math.ceil(cargo()[g] * X.cargoShare); cargo()[g] -= n; val += n * D.cmd.rules.tiers[D.cmd.goods[g].tier]; } const fine = Math.min(Math.floor(econ().treasury), Math.round((b ? b.amount : 100) * X.cargoFine)); econ().treasury -= fine;
    if (b && val + fine >= b.amount * 0.6) settle(); else if (b) b.amount = Math.round(b.amount / 2); ixRelease(t, '📦 We gave up half the hold' + (bans.length ? ' and every banned good' : '') + ', and a ' + fine + '-credit fine. ' + (b && bounties().includes(b) ? 'They halved the bounty.' : 'The bounty’s settled.')); return ''; }
  if (how === 'scapegoat') { const p = P(arg); settle(); giveUpPerson(p, t, 'They took the blame for all of us.'); crewReact('scapegoat'); for (const q of awake()) if (q !== p && relOf(q, p).a > 20) moodlet(q, 'We gave up ' + p.name.first, -10, 10); ixRelease(t, ''); return ''; }
  if (how === 'sellout') { const f = factionById(arg); if (b) b.amount = Math.round(b.amount * (1 - X.selloutCut)); addStanding(f.id, X.selloutStanding, 'we sold them out'); if (rand() < X.selloutBack) { try { trailAdd('sellout', f.id, locSys(), true, 1); } catch (e) {} log('🗡 Word of who talked is getting around ' + f.name + '.', 'warn'); }
    ixRelease(t, '🗡 We sold out ' + f.name + '. The hunter cut the bounty' + (b ? ' to ' + b.amount + ' credits' : '') + ' and let us go.'); return ''; }
  if (how === 'captain') { const old = P(S.captain), h = P(S.heir); settle(); old.isCaptain = false; h.isCaptain = true; h.line = (old.line || 1) + 1; S.captain = h.id; S.heir = null; S.acting = null; giveUpPerson(old, t, 'The bounty’s settled. ' + fullName(h) + ' is captain now.'); crewReact('captain_given'); ixRelease(t, ''); return ''; }
  return 'Not an option.'; }
/* v0.164: rescue missions for people held: a breakout from wherever they're kept (the faction's home system). It's a crime there. */
const HELDWHERE = { prison: 'prison', camp: 'labour camp', ransom: 'holding cells' };
function breakoutFor(p) { const h = p && p.held; if (!h || !D.mission.breakout || !MISSION_DEFS.breakout) return null; if ((S.contracts || []).some(c => c.type === 'breakout' && c.pid === p.id)) return null;
  const f = factionById(h.f), sid = (f && f.sys && sysOf(f.sys)) ? f.sys : (h.sys || locSys() || S.map.here);
  return addContract({ type: 'breakout', sys: sid, pid: p.id, f: h.f, label: 'Break ' + fullName(p) + ' out of ' + h.fname + '’s ' + (HELDWHERE[h.fate] || 'cells'), until: h.until || S.t + 3650 * DAY }); }
function breakoutDrop(pid) { S.contracts = (S.contracts || []).filter(c => !(c.type === 'breakout' && c.pid === pid)); }
function breakoutResult(c, ok0, got) { const R = D.mrules.breakout || {}, p = P(c.pid);
  if (!p || !p.held) { got.push('they weren’t there any more'); return; }
  if (!ok0) { const fn = p.held.fname; p.held.ransom = Math.round(p.held.ransom * (R.failRansomMul || 1.25)); try { addStanding(c.f, R.failStanding || -5, 'a failed breakout'); } catch (e) {} try { crime('breakout', c.f, { sys: c.sys, seen: true, mul: 0.5 }); } catch (e) {}
    got.push('the guards were ready for us; ' + fn + ' raised the price for ' + p.name.first + ' to ' + p.held.ransom + ' credits'); try { breakoutFor(p); } catch (e) {} return; }
  const fn = p.held.fname; p.held = null; p.heldBack = { from: fn, why: 'broken out' }; S.heldBack = (S.heldBack || []).concat(p.id); plog(p, 'Broken out by our own people.');
  got.push(fullName(p) + ' is out and on the way home'); try { crime('breakout', c.f, { sys: c.sys }); } catch (e) {} for (const q of awake()) if (relOf(q, p).a > 20) moodlet(q, 'We got ' + p.name.first + ' back', 8, 6);
  log('🔓 We broke ' + fullName(p) + ' out. Welcome them back from Space → Factions.', 'good'); }
function heldDay() {   // people we handed over: their time served, or a ransom to pay
  for (const p of heldPeople()) try { breakoutFor(p); } catch (e) {}   // v0.164: older saves get their breakout requests
  for (const c of (S.contracts || []).filter(x => x.type === 'breakout')) { const q = P(c.pid); if (!q || !q.held) breakoutDrop(c.pid); }
  for (const p of heldPeople()) { const h = p.held; if (h.until && S.t >= h.until) { p.held = null; p.heldBack = { from: h.fname, why: h.fate === 'camp' ? 'released from the labour camp' : 'paroled from prison' }; S.heldBack = (S.heldBack || []).concat(p.id); log('⚖ ' + fullName(p) + ' has been ' + p.heldBack.why + ' and is on their way back to us: Space → Factions.', 'good'); } } }
function buyBackHeld(pid) { const p = P(pid); if (!p || !p.held) return 'They’re not held.'; const c = p.held.ransom; if (econ().treasury < c) return 'They want ' + c + ' credits.'; econ().treasury -= c; breakoutDrop(pid); const fn = p.held.fname; p.held = null; p.heldBack = { from: fn, why: 'ransomed' }; S.heldBack = (S.heldBack || []).concat(p.id); log('💰 We paid ' + c + ' credits; ' + fullName(p) + ' is coming home.', 'good'); return ''; }
function welcomeBack(pid, asCaptain) { const p = P(pid); if (!p || !p.heldBack) return 'Nobody to welcome.'; S.heldBack = (S.heldBack || []).filter(x => x !== pid); p.state = 'active'; p.duty = null; delete p.heldBack; moodlet(p, 'Free again', 12, 10);
  if (asCaptain && S.captain !== p.id) { const now = P(S.captain); if (now) now.isCaptain = false; p.isCaptain = true; S.captain = p.id; S.acting = null; log('⚖ ' + fullName(p) + ' is back and takes command again' + (now ? '; ' + fullName(now) + ' steps down' : '') + '.', 'good'); }
  else log('⚖ ' + fullName(p) + ' is back aboard' + (p.line ? ', serving as crew' : '') + '.', 'good'); return ''; }
function shadyDay() { try { politicsWeek(); } catch (e) {} try { frontsDay(); } catch (e) {} try { ixDay(); } catch (e) {} try { heldDay(); } catch (e) {} try { invDay(); } catch (e) {} try { blockadeDay(); } catch (e) {} try { holdingsDay(); } catch (e) {} try { stakesDay(); } catch (e) {} try { companyWeek(); } catch (e) {} try { electionsDay(); } catch (e) {} }
/* ---------- v0.147: phase E1. Market analytics (galaxy average, trend, best known price, what we paid), stakes in a place's land and
   businesses, satisfaction with whoever rules, legitimacy, the residents' choice, and managing holdings. ---------- */
const OWN = () => (FAC() && D.cmd && D.cmd.own ? D.cmd.own : null);
function marketAt(vid, hoursAgo) { const Q = fstate(), saved = Q.clockOff || 0; Q.clockOff = saved - hoursAgo; try { return marketOf(vid); } finally { Q.clockOff = saved; } }
function galaxyPrices(br) {   // the average price of each good across the galaxy's places (what they'd pay us), this hour
  const key = 'gp|' + (br || '') + '|' + marketTick() + '|' + (FCACHE.lv || 0); FCACHE.gp = FCACHE.gp || {}; if (FCACHE.gp[key]) return FCACHE.gp[key];
  const sum = {}, n = {}; for (const v of galaxyPlaces(br)) { if (isRuined(v.id)) continue; const m = marketOf(v.id); if (!m) continue; for (const r of m.rows) if (r.canSell) { sum[r.good] = (sum[r.good] || 0) + r.sell; n[r.good] = (n[r.good] || 0) + 1; } }
  const out = {}; for (const g in sum) out[g] = sum[g] / n[g]; FCACHE.gp = { [key]: out }; return out;
}
function cargoCost() { if (!S.cargoCost) S.cargoCost = {}; return S.cargoCost; }
function marketInfo(vid) {   // the market plus context: against the galaxy average, the trend, what we paid, the best price we know elsewhere
  const m = marketOf(vid); if (!m) return null; const M = D.cmd.own ? D.cmd.own.manage : { trendHours: 6, trendPct: 5 }, sy = sysOf(m.v.sys), br = sy ? sy.br || '' : '', avg = galaxyPrices(br), past = marketAt(vid, M.trendHours), C = cargoCost(), known = vstate().known;
  const others = galaxyPlaces(br).filter(p => p.id !== m.v.id && known[p.id] && !isRuined(p.id)).map(p => ({ p, m: marketOf(p.id) })).filter(x => x.m);
  for (const r of m.rows) { const a = avg[r.good]; r.vsAvg = a ? Math.round(100 * (r.sell - a) / a) : 0; const pr = past && past.rows.find(x => x.good === r.good); r.trend = pr ? Math.round(100 * (r.sell - pr.sell) / Math.max(1, pr.sell)) : 0; r.dir = r.trend >= M.trendPct ? 'up' : r.trend <= -M.trendPct ? 'down' : 'flat';
    r.paid = C[r.good] != null ? Math.round(C[r.good]) : null; let best = null; for (const o of others) { const x = o.m.rows.find(y => y.good === r.good); if (x && x.canSell && (!best || x.sell > best.price)) best = { price: x.sell, vid: o.p.id, name: o.p.name, sys: o.p.sys }; } r.best = best; }
  return m;
}
function notePaid(g, n, price) { const C = cargoCost(), have = (cargo()[g] || 0) - n; C[g] = have > 0 && C[g] != null ? (C[g] * have + price * n) / (have + n) : price; }
/* satisfaction and legitimacy */
function satisfaction(vid) {   // how the people of a place feel about whoever rules them, 0-100
  const O = OWN(); if (!O) return 60; const v = villageById(vid); if (!v) return 60; const X = O.satisfaction; let s = X.base; const st = placeState(v); if (st) s += X.states[st] || 0;
  const m = marketOf(vid); if (m) { const made = m.rows.filter(r => r.made); if (made.length) { const avg = made.reduce((a, r) => a + outputMul(vid, r.good), 0) / made.length; s -= X.damage * (1 - avg); } }
  for (const e of ledgerAll()) if (e.k === 'help' && e.p === vid) s += X.help * fade(e);
  return Math.round(clamp(s, 0, 100));
}
function satisfactionWord(n) { return n >= 75 ? 'content' : n >= 55 ? 'getting by' : n >= 35 ? 'unhappy' : n >= 15 ? 'angry' : 'desperate'; }
/* stakes */
function stakes() { if (!S.stakes) S.stakes = {}; return S.stakes; }
function landHolder(vid) { const fs = factionsAt(vid).map(x => x.f); return fs.find(f => f.type === 'government') || fs.find(f => f.type === 'cooperative') || fs[0] || null; }
function stakeValue(fid) {   // what a 100% stake in a faction's operation is worth: a few months of its share of the place's output
  const O = OWN(), f = factionById(fid); if (!O || !f) return 0; const v = villageById(f.place); if (!v) return 0; const m = marketOf(v.id); if (!m) return 0; const at = factionsAt(v.id).find(x => x.f.id === fid), share = at ? at.share / 100 : 0;
  let wk = 0; for (const r of m.rows) if (r.made) wk += placeProd(v, r.good, m.eco, m.cartel) * O.weekGoods * r.sell; const st = placeState(v);
  return Math.max(50, Math.round(wk * share * O.valueWeeks * ((O.moodMul || {})[st] || 1) * (1 + 0.003 * (v.size || 0))));
}
function stakeWhy(fid, pct) {
  const O = OWN(), f = factionById(fid); if (!O || !f) return 'Not available.'; if (f.fixed) return 'Landfall’s councils aren’t for sale.'; const v = villageById(f.place); if (!v) return 'Not available.'; if (isRuined(v.id)) return 'Only ruins are left.';
  if (S.map.trip || S.map.here !== v.sys) return 'Do the deal in person: go to ' + ((sysOf(v.sys) || {}).name || 'their system') + '.'; const have = stakes()[fid] || 0; if (have >= 100) return 'We own all of it.';
  const want = Math.min(100 - have, pct), st = facStanding(fid), desperate = satisfaction(v.id) < 25 || ['bust', 'blockaded', 'famine'].includes(placeState(v));
  if (st < O.needStanding && !desperate) return 'They only sell to captains they rate Friendly (we’re ' + standingWord(st).label + ').';
  if (have + want > 49 && st < O.controlStanding && !desperate) return 'They’ll only give up control to captains they rate Allied (or when they’re desperate).';
  const cost = Math.round(stakeValue(fid) * want / 100); if (econ().treasury < cost) return 'That costs ' + cost + ' credits.'; return '';
}
function buyStake(fid, pct) {
  const why = stakeWhy(fid, pct); if (why) return why; const O = OWN(), f = factionById(fid), v = villageById(f.place), have = stakes()[fid] || 0, want = Math.min(100 - have, pct), cost = Math.round(stakeValue(fid) * want / 100);
  econ().treasury -= cost; stakes()[fid] = have + want; for (const x of factionsAt(v.id)) if (x.f.id !== fid && x.f.power && f.power && (D.fac.powers[f.power].rivals || []).includes(x.f.power)) addStanding(x.f.id, O.rivalStanding, 'we bought into a rival');
  ledgerAdd({ k: 'stake', f: fid, p: v.id, pct: stakes()[fid] }); addRenown(v.sys, 1);
  log('💼 Bought ' + want + '% of ' + f.name + ' at ' + v.name + ' for ' + cost + ' credits (we hold ' + stakes()[fid] + '%).', 'good');
  if (have < 50 && stakes()[fid] >= 50) gainControl(fid); return '';
}
function sellStake(fid, pct) { const O = OWN(), f = factionById(fid), have = stakes()[fid] || 0; if (!f || !have) return 'We hold none of it.'; const v = villageById(f.place); if (S.map.trip || S.map.here !== v.sys) return 'Do the deal in person.';
  const n = Math.min(have, pct), pay = Math.round(stakeValue(fid) * n / 100 * O.sellBack); econ().treasury += pay; stakes()[fid] = have - n; if (!stakes()[fid]) delete stakes()[fid];
  if (have >= 50 && (stakes()[fid] || 0) < 50) { const h = holdings().find(x => x.fid === fid); if (h) giveUpHolding(h.id, false); }
  log('💼 Sold ' + n + '% of ' + f.name + ' back for ' + pay + ' credits.', 'info'); return ''; }
function gainControl(fid) {   // 50% or more: it's ours to run; the land holder's control means the residents' choice
  const f = factionById(fid), v = villageById(f.place), land = landHolder(v.id), isLand = land && land.id === fid;
  if (holdings().some(h => h.vid === v.id && h.fid === fid)) return; const sat = satisfaction(v.id), L = OWN().legitimacy, legit = Math.round(L.bought + (sat < 40 ? (40 - sat) * L.hated : 0));
  holdings().push({ vid: v.id, fid, kind: isLand ? 'owned' : 'business', share: 1, since: S.t, garrison: [], store: {}, acc: {}, resist: 0, stayed: isLand ? (v.size || 50) : 0, legit, content: clamp(sat + 10, 0, 100), treat: 'fair', level: 0, focus: null, autosell: false, f: fid });
  if (isLand) { ledgerAdd({ k: 'own', p: v.id, by: 'us', share: 1 }); S.landPending = { vid: v.id, how: 'bought' }; log('🏞 ' + v.name + '’s land is ours to run. What happens to the people who live there? (Space → Factions)', 'alert'); }
  else log('💼 We control ' + f.name + ' at ' + v.name + '. Run it from Space → Factions → Holdings.', 'good');
}
function residentsChoose(choice) {   // let them stay, resettle them with compensation, or evict them
  const P = S.landPending; if (!P) return 'Nothing to decide.'; const O = OWN(), v = villageById(P.vid), h = holdings().find(x => x.vid === P.vid && (x.kind === 'owned' || x.kind === 'commandeer')); if (!v || !h) { S.landPending = null; return 'That’s gone.'; }
  const pop = v.size || 50, how = P.how || 'bought', att = S.peoples[v.pid] ? (S.peoples[v.pid].attitude || 0) : 0, base = (O.residents.stay[how] || 0.6) + att / 400 + (h.legit - 50) / 400;
  if (choice === 'stay') { h.stayed = Math.round(pop * clamp(base, 0.05, 1)); log('🏞 ' + h.stayed + ' of ' + pop + ' chose to stay in ' + v.name + ' under us; the rest moved on.', 'info'); }
  else if (choice === 'resettle') { const cost = Math.round(pop * O.residents.resettlePer); if (econ().treasury < cost) return 'Resettling them fairly costs ' + cost + ' credits.'; econ().treasury -= cost; h.stayed = 0; h.empty = true; log('🏞 We paid ' + cost + ' credits to resettle ' + v.name + '’s people. The land is empty and ours.', 'info'); }
  else if (choice === 'evict') { h.stayed = 0; h.empty = true; const f = landHolder(v.id); if (f) deedCrime('raze_flee', v.id, { mul: 0.6 }); if (S.peoples[v.pid]) S.peoples[v.pid].attitude = Math.max(-100, (S.peoples[v.pid].attitude || 0) - 15); crewReact('raze_flee'); log('🏞 We drove ' + v.name + '’s people off their land. The buildings are ours.', 'bad'); }
  else return 'Pick one.';
  S.landPending = null; return '';
}
/* managing holdings */
function holdingOut(h) { const M = OWN() ? OWN().manage : null; if (!M) return 1; return (1 + M.perLevel * (h.level || 0)) * ((M.treat[h.treat || 'fair'] || {}).out || 1); }
function investHolding(key) { const h = findHolding(key); if (!h) return 'We don’t hold it.'; const vid = h.vid; const M = OWN().manage; if ((h.level || 0) >= M.levels) return 'It’s as good as it gets.'; const c = M.levelCost[h.level || 0];
  if (econ().treasury < c.credits) return 'That costs ' + c.credits + ' credits.'; for (const g in c) if (g !== 'credits' && (cargo()[g] || 0) < c[g]) return 'It needs ' + c[g] + ' ' + D.cmd.goods[g].label.toLowerCase() + ' from the hold.';
  econ().treasury -= c.credits; for (const g in c) if (g !== 'credits') { cargo()[g] -= c[g]; if (!cargo()[g]) delete cargo()[g]; } h.level = (h.level || 0) + 1; log('🏗 We invested in ' + (villageById(vid) || {}).name + ': level ' + h.level + '.', 'good'); return ''; }
function setHolding(key, k, val) { const h = findHolding(key); if (!h) return 'We don’t hold it.'; if (k === 'treat' && ['generous', 'fair', 'harsh'].includes(val)) h.treat = val; else if (k === 'focus') h.focus = val || null; else if (k === 'autosell') h.autosell = !!val; else return 'Not a setting.'; return ''; }
function garrisonAdjust(key, d) { const h = findHolding(key); if (!h) return 'We don’t hold it.'; const vid = h.vid;
  if (d > 0) { const p = working().filter(q => !q.isCaptain && !q.garrison).sort((a, b) => ((b.skills || {}).security || 0) - ((a.skills || {}).security || 0))[0]; if (!p || working().length < 3) return 'Nobody to spare.'; p.garrison = vid; p.state = 'garrison'; p.prevDuty = p.duty; p.duty = null; h.garrison.push(p.id); return ''; }
  const id = h.garrison.pop(); if (!id) return 'Nobody’s posted there.'; const p = S.people[id]; if (p) { p.garrison = null; p.state = 'active'; p.duty = p.prevDuty || null; } return ''; }
/* ---------- v0.148: phase E2. Shares at the Exchange, colonies as markets, our own company, charters, elections. ---------- */
const EXC = () => (OWN() && D.cmd.exchange ? D.cmd.exchange : null);
function exchangeHere() { if (!EXC() || S.map.trip) return false; if (S.map.here === D.cluster.home.id) return true; return villagesIn(S.map.here).some(v => v.kind === 'trading_post' && vstate().known[v.id] && !isRuined(v.id)); }
function listedCompanies(br) { const X = EXC(); if (!X) return []; const out = []; for (const v of galaxyPlaces(br)) { if (!vstate().known[v.id] || isRuined(v.id)) continue; for (const x of factionsAt(v.id)) if (X.types.includes(x.f.type)) out.push(x.f); } return out; }
function sharePrice(fid, hoursAgo) { const Q = fstate(), saved = Q.clockOff || 0; if (hoursAgo) Q.clockOff = saved - hoursAgo; try { return Math.max(1, Math.round(stakeValue(fid) / 100)); } finally { Q.clockOff = saved; } }
function shareWhy(fid, n) { const X = EXC(); if (!X) return 'There’s no exchange.'; if (!exchangeHere()) return 'Trade shares at an Exchange: a trading post, or Landfall.'; const have = stakes()[fid] || 0; if (have + n > X.max) return 'An exchange only sells up to ' + X.max + '%; deal in person for more (Buy in… at their place).';
  if (facStanding(fid) < X.minStanding) return 'They won’t sell to us.'; const cost = Math.round(sharePrice(fid) * n * X.buyMul); if (econ().treasury < cost) return 'That costs ' + cost + ' credits.'; return ''; }
function buyShares(fid, n) { const why = shareWhy(fid, n); if (why) return why; const X = EXC(), f = factionById(fid), cost = Math.round(sharePrice(fid) * n * X.buyMul); econ().treasury -= cost; stakes()[fid] = (stakes()[fid] || 0) + n; log('📈 Bought ' + n + '% of ' + f.name + ' on the exchange for ' + cost + ' credits.', 'info'); return ''; }
function sellShares(fid, n) { const X = EXC(); if (!exchangeHere()) return 'Trade shares at an Exchange.'; const have = stakes()[fid] || 0; if (have < n) return 'We hold ' + have + '%.'; const pay = Math.round(sharePrice(fid) * n * X.sellMul); econ().treasury += pay; stakes()[fid] = have - n; if (!stakes()[fid]) delete stakes()[fid];
  if (have >= 50 && (stakes()[fid] || 0) < 50) { const h = holdings().find(x => x.fid === fid); if (h) giveUpHolding(h.id, false); } log('📈 Sold ' + n + '% of ' + (factionById(fid) || {}).name + ' for ' + pay + ' credits.', 'info'); return ''; }
/* colonies as markets */
function colonyPlace(id) { const c = (S.colonies || []).find(x => x.id === id); if (!c) return null; const pl = planetById(c.planet) || {}; return { id: 'col:' + c.id, colony: true, sys: c.sys, kind: 'village', name: c.name, pid: 'human', planet: c.planet, size: Math.max(20, colPop(c) * 5) }; }
/* our company */
function company() { return S.company || null; }
function foundCompanyWhy() { const C = OWN() && D.cmd.company; if (!C) return 'Not available.'; if (S.company) return 'We already have a company.'; if (holdings().filter(h => h.kind === 'business' || h.kind === 'owned').length < C.found.holdings) return 'Control at least one business or piece of land first (Buy in… at a place).'; if (econ().treasury < C.found.credits) return 'Founding it costs ' + C.found.credits + ' credits.'; return ''; }
function foundCompany(name, shape, glyph) { const why = foundCompanyWhy(); if (why) return why; const C = D.cmd.company; name = String(name || '').trim().slice(0, 40); if (!name) return 'Give it a name.'; econ().treasury -= C.found.credits;
  S.company = { name, shape: C.shapes.includes(shape) ? shape : C.shapes[0], glyph: C.glyphs.includes(glyph) ? glyph : C.glyphs[0], since: S.t, office: (holdings().find(h => h.kind === 'business' || h.kind === 'owned') || {}).vid || null, manager: null, honesty: 'honest', budget: 0, cash: 0, week: null, pending: null, log: [] };
  log('🏢 We founded ' + name + '. It runs our holdings from now on.', 'good'); return ''; }
function setCompany(k, v) { const co = company(); if (!co) return 'No company.'; if (k === 'honesty' && ['honest', 'corners'].includes(v)) co.honesty = v; else if (k === 'budget') co.budget = Math.max(0, Math.round(+v || 0)); else if (k === 'manager') { const p = S.people[v]; if (v && (!p || p.state !== 'active')) return 'They’re not available.'; if (co.manager && S.people[co.manager]) { const q = S.people[co.manager]; q.state = 'active'; q.duty = q.prevDuty || null; q.garrison = null; } co.manager = v || null; if (p) { p.prevDuty = p.duty; p.duty = null; p.state = 'garrison'; p.garrison = co.office; } } else if (k === 'office') co.office = v; else if (k === 'name') co.name = String(v || '').trim().slice(0, 40) || co.name; else return 'Not a setting.'; return ''; }
function companyWeek() {   // once a week: the company sells what our holdings made, reports, maybe grows, and brings a decision
  const co = company(), C = OWN() && D.cmd.company; if (!co || !C || Math.floor(S.t / DAY) % 7 !== 0 || co.week === Math.floor(S.t / DAY)) return; co.week = Math.floor(S.t / DAY);
  const H = C.honesty[co.honesty] || C.honesty.honest, mgr = co.manager && S.people[co.manager], skill = mgr ? Math.max(...Object.values(mgr.skills || { a: 0 })) : 0, mul = H.profit * (1 + C.managerSkill * skill); let rev = 0;
  for (const h of holdings()) { if (!(h.kind === 'business' || h.kind === 'owned')) continue; const m = marketOf(h.vid); if (!m) continue; for (const g in h.store) { const r = m.rows.find(x => x.good === g); if (r && r.canSell) rev += r.sell * h.store[g]; } h.store = {}; }
  rev = Math.round(rev * mul * (1 + 0.1 * orgRoom(co, 'warehouse', 3) + 0.05 * orgRoom(co, 'strongroom', 2))); econ().treasury += rev; if (orgRoom(co, 'sales_office', 1)) { const seen = {}; for (const h of holdings()) if (h.f && !seen[h.f]) { seen[h.f] = 1; addStanding(h.f, 1, 'our company’s dealings'); } } co.cash += rev; co.log.unshift({ t: S.t, rev }); co.log.length = Math.min(co.log.length, 12);
  if (H.scandal && rand() < H.scandal) { for (const h of holdings()) if (h.f) addStanding(h.f, -5, 'a scandal at our company'); log('📰 Scandal: ' + co.name + ' was caught cutting corners. Standing fell where we work.', 'bad'); }
  if (co.budget > 0) { const opts = []; for (const h of holdings()) for (const x of factionsAt(h.vid)) { const have = stakes()[x.f.id] || 0; if (have >= 100 || facStanding(x.f.id) < C.growthMinStanding) continue; const cost = Math.round(stakeValue(x.f.id) * C.growthStep / 100); if (cost <= co.budget && cost <= econ().treasury) opts.push({ f: x.f, cost }); }
    const o = opts.sort((a, b) => a.cost - b.cost)[0]; if (o) { econ().treasury -= o.cost; co.budget -= o.cost; const had = stakes()[o.f.id] || 0; stakes()[o.f.id] = had + C.growthStep; log('🏢 ' + co.name + ' bought ' + C.growthStep + '% of ' + o.f.name + ' for ' + o.cost + ' credits.', 'info'); if (had < 50 && stakes()[o.f.id] >= 50) gainControl(o.f.id); } }
  if (!co.pending && holdings().length) { const ev = C.events, tot = ev.reduce((a, e) => a + e.w, 0); let x = rand() * tot, e = ev[0]; for (const q of ev) { x -= q.w; if (x <= 0) { e = q; break; } } const h = holdings()[Math.floor(rand() * holdings().length)], v = villageById(h.vid), base = Math.max(100, rev || 300);
    const place = v ? v.name : 'one of our places', costOf = c => c.cost ? Math.round(base * c.cost * 10) : c.sell && h.fid ? Math.round(stakeValue(h.fid) * (stakes()[h.fid] || 0) / 100 * c.sell) : 0, mainCost = costOf(e.choices.find(c => c.cost || c.sell) || {});
    co.pending = { id: e.id, vid: h.vid, place, base, at: S.t, text: e.text.replace('{place}', place).replace('{cost}', mainCost + ' credits'), choices: e.choices.map(c => ({ id: c.id, label: c.label.replace('{cost}', costOf(c) + ' credits') })) }; log('🏢 ' + co.name + ': a decision is waiting (Space → Factions).', 'alert'); }
  log('🏢 ' + co.name + ' took in ' + rev + ' credits this week.', 'info');
}
function companyDecide(choice) { const co = company(), C = D.cmd.company; if (!co || !co.pending) return 'Nothing to decide.'; const P = co.pending, E = C.events.find(e => e.id === P.id), ch = E && E.choices.find(c => c.id === choice); if (!ch) return 'Pick one.';
  const h = holdings().find(x => x.vid === P.vid), cost = ch.cost ? Math.round(P.base * ch.cost * 10) : 0; if (cost && econ().treasury < cost) return 'That costs ' + cost + ' credits.'; econ().treasury -= cost;
  if (h) { if (ch.content) h.content = clamp((h.content == null ? 60 : h.content) + ch.content, 0, 100); if (ch.out) { h.dip = { m: ch.out, until: S.t + ch.days * DAY }; } if (ch.sell && h.fid) { const val = Math.round(stakeValue(h.fid) * (stakes()[h.fid] || 0) / 100 * ch.sell); econ().treasury += val; delete stakes()[h.fid]; giveUpHolding(h.id, false); log('🏢 Sold our holding at ' + P.place + ' for ' + val + ' credits.', 'info'); }
    if (ch.influence && h.f) ledgerAdd({ k: 'inf', f: h.f, d: ch.influence }); if (ch.standing && h.f) addStanding(h.f, ch.standing, 'our donation'); }
  co.pending = null; log('🏢 ' + (P.text || E.text) + ' We chose: ' + ch.label.replace(/ \(\{cost\}\)/, '') + '.', 'info'); return ''; }
/* charters on empty land */
function claimRuins(vid) { const C = OWN() && D.cmd.charters; if (!C) return 'Not available.'; const v = villageById(vid); if (!v || !isRuined(vid)) return 'Only ruins can be claimed.'; if (S.map.trip || S.map.here !== v.sys) return 'Claim it in person.'; if (holdings().some(h => h.vid === vid)) return 'It’s already ours.'; if (econ().treasury < C.claimRuins.credits) return 'Clearing it costs ' + C.claimRuins.credits + ' credits.';
  econ().treasury -= C.claimRuins.credits; holdings().push({ vid, kind: 'owned', share: 1, since: S.t, garrison: [], store: {}, acc: {}, resist: 0, stayed: 0, empty: true, legit: 40, content: 60, treat: 'fair', level: 0, f: null }); log('🏞 We claimed the ruins of ' + v.name + '. The land is empty and ours.', 'info'); return ''; }
function charterWhy(vid, type) {   /* vid: a holding id or a place id */ const C = OWN() && D.cmd.charters; if (!C) return 'Not available.'; const h = findHolding(vid) && findHolding(vid).kind === 'owned' ? findHolding(vid) : holdings().find(x => x.vid === vid && x.kind === 'owned'); if (!h || h.kind !== 'owned' || !h.empty) return 'Charters need empty land we own.'; if (h.charter) return 'It already has a charter.'; const T = C.types[type]; if (!T) return 'No such charter.'; const v = villageById(h.vid); if (S.map.trip || S.map.here !== v.sys) return 'Be there to build it.';
  for (const k in T.cost) { if (k === 'credits') { if (econ().treasury < T.cost[k]) return 'It costs ' + T.cost[k] + ' credits.'; } else if ((S.res[k] || 0) < T.cost[k]) return 'It needs ' + T.cost[k] + ' ' + k + '.'; }
  if (working().filter(p => !p.isCaptain && !p.garrison).length < T.workers + 1) return 'It needs ' + T.workers + ' crew to run it.'; return ''; }
function charter(key, type) { const why = charterWhy(key, type); if (why) return why; const T = D.cmd.charters.types[type], h = findHolding(key) && findHolding(key).kind === 'owned' ? findHolding(key) : holdings().find(x => x.vid === key && x.kind === 'owned'), vid = h.vid; for (const k in T.cost) { if (k === 'credits') econ().treasury -= T.cost[k]; else S.res[k] -= T.cost[k]; }
  h.charter = type; h.empty = false; h.stayed = 0; for (let i = 0; i < T.workers; i++) garrisonAdjust(h.id, 1); if (type === 'outpost') { h.kind = 'owned'; h.workers = T.workers; } log('🏗 We chartered ' + T.label.toLowerCase() + ' at ' + (villageById(vid) || {}).name + '.', 'good'); return ''; }
function fortressIn(sid) { return holdings().some(h => h.charter === 'fortress' && (villageById(h.vid) || {}).sys === sid); }
/* elections */
function electionWhy(vid) { const E = OWN() && D.cmd.elections; if (!E) return 'Not available.'; const v = villageById(vid); if (!v || isRuined(vid)) return 'Not here.'; if (placeState(v) !== 'election') return 'There’s no election here right now.'; if (S.map.trip || S.map.here !== v.sys) return 'Campaign in person.'; return ''; }
function electionEnd(v) { const top = factionsAt(v.id)[0]; if (!top) return facNow(); const Q = fstate(), saved = Q.clockOff || 0, step = D.fac.rules.politicsHours; let end = facNow(); for (let k = 1; k <= 12; k++) { Q.clockOff = saved + k * step; if (factionState(top.f) !== 'election') { end = facNow(); break; } } Q.clockOff = saved; return end; }
function backCandidate(vid, who, spend) {   // who: 'us' or a faction id at this place
  const why = electionWhy(vid); if (why) return why; const E = D.cmd.elections, v = villageById(vid); spend = Math.max(0, Math.min(E.spendMax, Math.round(+spend || 0)));
  const cost = spend * E.spendPer; if (econ().treasury < cost) return 'That campaign costs ' + cost + ' credits.'; if (who !== 'us' && !factionsAt(vid).some(x => x.f.id === who)) return 'Pick a candidate here.'; econ().treasury -= cost;
  S.campaigns = S.campaigns || {}; S.campaigns[vid] = { who, spend: ((S.campaigns[vid] || {}).spend || 0) + spend, until: electionEnd(v), at: S.t }; log('🗳 We’re backing ' + (who === 'us' ? 'ourselves' : (factionById(who) || {}).name) + ' in ' + v.name + '’s election.', 'info'); return ''; }
function electionSupport(vid) { const E = D.cmd.elections, c = (S.campaigns || {})[vid]; if (!c) return 0; const v = villageById(vid), sat = satisfaction(vid), land = landHolder(vid);
  let s = (100 - sat) / 2 + Math.min(30, c.spend) + E.renownMul * renownOf(v.sys); for (const e of ledgerAll()) if (e.k === 'help' && e.p === vid) s += E.helpMul * fade(e);
  if (c.who !== 'us') s += E.standingMul * facStanding(c.who); else if (land) s += E.standingMul * facStanding(land.id); if (c.rig && POL()) s += POL().rigBoost; return Math.round(clamp(s, 0, 100)); }
function electionsDay() { const E = OWN() && D.cmd.elections; if (!E || !S.campaigns) return; for (const vid of Object.keys(S.campaigns)) { const c = S.campaigns[vid]; if (facNow() < c.until) continue; delete S.campaigns[vid]; const v = villageById(vid); if (!v) continue;
  S.campaigns[vid] = c; const sup = electionSupport(vid); delete S.campaigns[vid]; const won = sup + (rand() * 2 - 1) * E.luck >= E.needed;
  if (c.rig) { const land = landHolder(vid), keep = S.asFront; S.asFront = c.rig; try { if (land) crime('rigging', land.id, { sys: v.sys }); } catch (e) {} finally { S.asFront = keep; } }
  if (!won) { log('🗳 ' + v.name + ' voted, and our candidate lost (' + sup + '% support).', 'warn'); continue; }
  if (c.who === 'us') { const land = landHolder(vid); if (land) { stakes()[land.id] = Math.max(stakes()[land.id] || 0, 51); if (!holdings().some(h => h.fid === land.id)) { gainControl(land.id); const h = holdings().find(x => x.fid === land.id); if (h) { h.legit = OWN().legitimacy.elected; } if (S.landPending) S.landPending.how = 'elected'; } } log('🗳 ' + v.name + ' elected us. The land is ours to run, with their blessing.', 'good'); }
  else { ledgerAdd({ k: 'inf', f: c.who, d: E.friendInfluence }); addStanding(c.who, 10, 'we helped them win'); log('🗳 ' + (factionById(c.who) || {}).name + ' won ' + v.name + '’s election with our help.', 'good'); } } }
/* ---------- v0.105 (G2): villages, outposts and trading posts. Worked out from the galaxy's id for each system, so every captain finds
   the same places. You find them by being in the system for a few days (sensors help), by scanning a planet, or when our craft pass
   through; finds are shared with the fleet at check-in. Villagers come up to visit a ship in orbit, and colonies on the same world
   become neighbours. ---------- */
const VLG = () => (D.vlg && S.cfg.switches.villages !== false ? D.vlg : null);
function villagesIn(sysId) {
  const V = D.vlg, sy = sysOf(sysId); if (!V || !sy || !sy.planets || !sy.planets.length) return [];
  const g = gidOf(sysId), r = trfRand(g + ':villages'), R = V.rules, out = [], pw = sy.planets.filter(p => p.people);
  let n = 0; if (sy.id === D.cluster.home.id) n = 1 + (r() < R.extra ? 1 : 0); else if (r() < R.chance) { n = 1; while (n < R.max && r() < R.extra) n++; }
  n = Math.min(R.max, Math.max(n, pw.length * R.peopleWorldExtra));
  const pids = Object.keys(D.ppl), kinds = Object.keys(V.kinds), used = new Set();
  for (let i = 0; i < n; i++) {
    const pl = pw[i] || sy.planets[Math.floor(r() * sy.planets.length)];
    let pid = pl.people; if (!pid || !D.ppl[pid]) { const w = pids.map(p => (D.ppl[p].biomes || []).includes(pl.biome) ? 3 : 1); let x = r() * w.reduce((a, b) => a + b, 0); pid = pids[pids.length - 1]; for (let k = 0; k < pids.length; k++) { x -= w[k]; if (x <= 0) { pid = pids[k]; break; } } }
    let kind = 'village'; if (!(pw[i] && i === 0)) { let x = r() * kinds.reduce((a, k) => a + V.kinds[k].w, 0); for (const k of kinds) { x -= V.kinds[k].w; if (x <= 0) { kind = k; break; } } }
    const K = V.kinds[kind]; let nm = ''; for (let t = 0; t < 8 && (!nm || used.has(nm)); t++) nm = V.names.start[Math.floor(r() * V.names.start.length)] + V.names.end[Math.floor(r() * V.names.end.length)]; used.add(nm);
    out.push({ id: 'v' + hstr(g + ':v' + i).toString(36), sys: sysId, planet: pl.id, pid, kind, name: nm, size: K.size[0] + Math.floor(r() * (K.size[1] - K.size[0] + 1)) });
  }
  return out;
}
function vstate() { if (!S.vill) S.vill = { known: {}, prog: {}, stock: {}, folk: {}, neigh: {}, tday: {} }; return S.vill; }
function villageById(vid) { for (const sy of S.map.systems) { if (!sy.planets || !sy.planets.length) continue; const v = villagesIn(sy.id).find(x => x.id === vid); if (v) return v; } return null; }
function knownVillages(sysId) { if (!VLG()) return []; const Q = vstate(); if (sysId) return villagesIn(sysId).filter(v => Q.known[v.id]); const out = []; for (const sy of S.map.systems) if (Object.keys(Q.known).length) for (const v of villagesIn(sy.id)) if (Q.known[v.id]) out.push(v); return out; }
function villageCount(sysId) { return VLG() ? villagesIn(sysId).length : 0; }
function discoverVillage(v, how, quiet) {
  const Q = vstate(); if (Q.known[v.id]) return false; Q.known[v.id] = { d: Math.floor(S.t / DAY), by: how }; if (FAC()) addRenown(v.sys, D.fac.rules.renownPerFind); const K = D.vlg.kinds[v.kind], pl = planetById(v.planet);
  if (!quiet) log(K.icon + ' Found ' + K.label.toLowerCase() + ' ' + v.name + ' (' + peopleName(v.pid) + ') on ' + (pl ? pl.name : 'a world') + ({ near: ': the sensors picked it out.', scan: ': the scan turned it up.', craft: ': our craft spotted it passing through.', fleet: ': charted by a fleet ship.' }[how] || '.'), 'good');
  return true;
}
function revealOnPlanet(plId) { if (!VLG()) return []; const pl = planetById(plId); if (!pl) return []; const sy = S.map.systems.find(q => q.planets.includes(pl)); return sy ? villagesIn(sy.id).filter(v => v.planet === plId && discoverVillage(v, 'scan')) : []; }
function villageGoods(v) {   // what they sell (cheap) and buy (dear): their people's own trades and wants; trading posts carry more
  const V = D.trf ? D.trf.values : { food: 2, water: 1, organics: 3, medicine: 8, metals: 2, parts: 5, research: 6, fuel: 3 }, P0 = D.ppl[v.pid] || {}, K = D.vlg.kinds[v.kind];
  let goods = Object.keys(P0.trades || {}).filter(g => V[g]); let wants = (P0.wants || []).filter(w => V[w] && !goods.includes(w));
  if (K.post) { const r = trfRand(v.id + ':post'), all = [...new Set(Object.values(D.ppl).flatMap(p => Object.keys(p.trades || {}).concat(p.wants || [])))].filter(g => V[g] && !goods.includes(g) && !wants.includes(g));
    for (let i = 0; i < D.vlg.post.extraGoods && all.length; i++) { const g = all.splice(Math.floor(r() * all.length), 1)[0]; (i % 2 ? wants : goods).push(g); } }
  return { goods, wants, V };
}
function villageOffer(vid) {
  const v = villageById(vid); if (!v || !VLG()) return null; const Q = vstate(), R = D.vlg.rules, K = D.vlg.kinds[v.kind], day = Math.floor(S.t / DAY), { goods, wants, V } = villageGoods(v), P0 = D.ppl[v.pid] || {};
  const full = Math.round(R.stock * (K.post ? D.vlg.post.stockMul : 1)), rd = Math.max(1, Math.round(R.restockDays * (K.post ? D.vlg.post.restockMul : 1)));
  let st = Q.stock[vid]; if (!st || day - st.d >= rd) st = Q.stock[vid] = { d: day, n: {} };
  const att = v.pid === 'poignant' ? 40 : ((S.peoples[v.pid] || {}).attitude || 0), adj = 1 - Math.max(-0.2, Math.min(0.2, att / 250)), pr = econ().price || 1;
  const left = g => Math.max(0, full - (st.n[g] || 0));
  return { v, here: !S.map.trip && S.map.here === v.sys, buy: goods.map(g => ({ res: g, n: R.lot, left: left(g), cost: Math.max(1, Math.round(V[g] * R.lot * pr * R.cheap * (1 - 0.05 * ((P0.trades || {})[g] || 1)) * adj)) })),
    sell: wants.map(g => ({ res: g, n: R.lot, left: left(g), pay: Math.round(V[g] * R.lot * pr * R.dear / adj) })) };
}
function villageTrade(vid, side, res) {
  const o = villageOffer(vid); if (!o) return 'Not available.'; const v = o.v, Q = vstate(), R = D.vlg.rules, G = econ();
  if (!Q.known[vid]) return 'You haven’t found them yet.'; if (!o.here) return 'You need to be in their system to trade.'; if (!trafficMet(v.pid)) return 'You haven’t made contact with the ' + peopleName(v.pid) + ' yet.';
  if (v.pid !== 'poignant' && ((S.peoples[v.pid] || {}).attitude || 0) <= -40) return 'They won’t trade with us.';
  const x = (side === 'buy' ? o.buy : o.sell).find(b => b.res === res); if (!x) return side === 'buy' ? 'They don’t sell that.' : 'They aren’t buying that.'; if (x.left < x.n) return 'They’re out of that for now. Stock comes back in a few days.';
  if (side === 'buy') { if (G.treasury < x.cost) return 'That costs ' + x.cost + ' credits; the treasury has ' + Math.floor(G.treasury) + '.'; G.treasury -= x.cost; S.res[res] = (S.res[res] || 0) + x.n; }
  else { if ((S.res[res] || 0) < x.n) return 'You need ' + x.n + ' ' + res + ' to sell.'; S.res[res] -= x.n; G.treasury += x.pay; }
  Q.stock[vid].n[res] = (Q.stock[vid].n[res] || 0) + x.n; const day = Math.floor(S.t / DAY);
  if (Q.tday[vid] !== day) { if (S.peoples[v.pid]) S.peoples[v.pid].attitude = Math.min(100, (S.peoples[v.pid].attitude || 0) + R.standingPerTrade); factionsOnTrade(vid); Q.tday[vid] = day; }
  log((side === 'buy' ? 'Bought ' + x.n + ' ' + res + ' from ' : 'Sold ' + x.n + ' ' + res + ' to ') + v.name + ' for ' + (side === 'buy' ? x.cost : x.pay) + ' credits.', 'info'); return '';
}
function villageFolk(v) {   // the same few villagers come up each time, the same people in every game (v0.107)
  const n = Math.max(1, Math.min(D.vlg.rules.visitors, Math.ceil(v.size / 8))), out = []; try { for (const x of settlersOf(v)) out.push({ id: x.id, name: x.person.name, species: x.person.species, look: x.person.look, gender: x.person.gender, ageAtSleep: x.person.ageAtSleep, traits: x.person.traits, skills: x.person.skills, stats: x.person.stats, interests: [], ship: v.name }); } catch (e) {}
  for (let i = 0; i < n; i++) { const p = seededPerson(v.pid, v.id + ':f' + i); if (p) out.push({ id: 'f' + i, name: p.name, species: p.species, look: p.look, gender: p.gender, ageAtSleep: p.ageAtSleep, traits: p.traits, skills: p.skills, stats: p.stats, interests: p.interests || [], ship: v.name }); }
  return out;
}
function villagesDay() {
  if (!VLG()) { for (const gid of (S.guests || []).slice()) { const g = S.people[gid]; if (g && /^vil:/.test(g.guest.from)) guestLeaves(gid); } return; }
  const Q = vstate(), R = D.vlg.rules, day = Math.floor(S.t / DAY), present = {};
  if (!S.map.trip) present[S.map.here] = 1 + (shipStats().val.sensors || 0) * R.sensorPerPoint;
  for (const r of S.runs || []) if (r.atSys && r.atSys !== S.map.here && sysOf(r.atSys)) present[r.atSys] = (present[r.atSys] || 0) + R.craftCounts;
  for (const id in present) { const un = villagesIn(id).filter(v => !Q.known[v.id]); if (!un.length) continue; Q.prog[id] = (Q.prog[id] || 0) + present[id];
    if (Q.prog[id] >= R.proximityDays) { Q.prog[id] -= R.proximityDays; discoverVillage(un[0], id === S.map.here && !S.map.trip ? 'near' : 'craft'); } }
  // villagers visit a ship in orbit of their world (people we've met and who don't dislike us)
  const atV = !S.map.trip && !S.map.hop && S.map.at ? knownVillages(S.map.here).filter(v => v.planet === S.map.at && D.vlg.kinds[v.kind].visits && trafficMet(v.pid) && (v.pid === 'poignant' || ((S.peoples[v.pid] || {}).attitude || 0) >= R.visitorsMinAttitude)) : [];
  const want = new Set(atV.map(v => 'vil:' + v.id)); for (const gid of (S.guests || []).slice()) { const g = S.people[gid]; if (g && /^vil:/.test(g.guest.from) && !want.has(g.guest.from)) guestLeaves(gid); }
  for (const v of atV) setGuests(villageFolk(v), 'vil:' + v.id);
  // colonies on the same world as a village become neighbours
  for (const col of S.colonies || []) for (const v of knownVillages(col.sys)) { if (v.planet !== col.planet) continue; const k = col.id + '|' + v.id; if (Q.neigh[k] == null) { Q.neigh[k] = 0; log(col.name + ' has neighbours: ' + v.name + ' of the ' + peopleName(v.pid) + ', on the same world.', 'info'); }
    if (rand() < R.neighbourVisitChance) { const was = Q.neigh[k]; Q.neigh[k] = Math.min(100, Q.neigh[k] + R.neighbourRelPerVisit); if (Math.floor(was / 20) < Math.floor(Q.neigh[k] / 20)) log(col.name + ' and ' + v.name + ' are getting on well: ' + neighWord(Q.neigh[k]) + '.', 'good'); }
    if (rand() < R.neighbourTradeChance && col.res) { const g = villageGoods(v).goods; if (g.length) { const res = g[Math.floor(rand() * g.length)]; col.res[res] = (col.res[res] || 0) + R.neighbourTradeAmount; Q.neigh[k] = Math.min(100, Q.neigh[k] + 1); } } }
  for (const k in Q.stock) if (day - Q.stock[k].d > 60) delete Q.stock[k];
}
function neighWord(n) { return n >= 80 ? 'like family' : n >= 60 ? 'close friends' : n >= 40 ? 'friends' : n >= 20 ? 'friendly' : 'new neighbours'; }
function neighboursOf(colId) { const Q = vstate(), out = []; for (const k in Q.neigh) { const [c, vid] = k.split('|'); if (c === colId) { const v = villageById(vid); if (v) out.push({ v, rel: Q.neigh[k], word: neighWord(Q.neigh[k]) }); } } return out; }
function villInfo() { return VLG() ? knownVillages().slice(0, 150).map(v => ({ s: gidOf(v.sys), v: v.id })) : []; }
function sharedVillages() {
  const F = S.fh; if (!VLG() || !F || !F.joined) return 0; let n = 0, names = [];
  for (const m of F.members || []) if (m.status === 'active' && m.id !== F.id && m.info && Array.isArray(m.info.vk)) for (const x of m.info.vk.slice(0, 150)) { const id = lidOf(String(x.s || '')); if (!sysOf(id)) continue; const v = villagesIn(id).find(q => q.id === x.v); if (v && discoverVillage(v, 'fleet', true)) { n++; names.push(v.name); } }
  if (n) log('⌂ The fleet charted ' + n + ' place' + (n > 1 ? 's' : '') + ' for us: ' + names.slice(0, 4).join(', ') + (n > 4 ? ' and more' : '') + '.', 'info'); return n;
}
/* ---------- v0.106 (G3): NPC crews and raids. Every ship's crew are named people (the same names for everyone). They visit when
   their ship is docked at the station we're at, or when we invite them aboard. Raiders hit traffic in our system or a jump away:
   we get a distress call and can try to stop it (our guns, ready craft, guard teams and fleet friends count). If nobody stops it the
   wreck has survivors for 5 days; rescued people can join us or go home grateful. Raids come from the galaxy's id and the day, so
   every captain nearby hears the same call; whoever deals with it first tells the rest at check-in. ---------- */
const NPC = () => (D.trf && D.trf.npc && S.cfg.switches.npcCrews !== false && TRF() ? D.trf.npc : null);
const NPCP = new Map();
function seededPerson(pid, key) {   // v0.107: a whole person rolled from their own id, so they're the same in every game in the fleet
  const k = pid + '|' + key; if (NPCP.has(k)) return NPCP.get(k); if (!D.ppl[pid] || !D.ppl[pid].crew) return null;
  const keep = [S.rng, S.lookN, S.seed]; S.rng = hstr('npc:' + key) | 0; S.lookN = 0; S.seed = 'npc:' + key; let p; try { p = makeVolunteer(pid); } finally { [S.rng, S.lookN, S.seed] = keep; }
  if (NPCP.size > 3000) NPCP.clear(); NPCP.set(k, p); return p;
}
function crewOf(f, t) {   // the people aboard a ship now: [{ cid, key, person }] (v0.108: people come and go over the years)
  const sid = f.ship || f.id, out = [], turn = D.trf.npc && D.trf.npc.terms && f.regular !== false && /^rs/.test(sid);
  for (let i = 0; i < Math.min((D.trf.npc || { maxShown: 6 }).maxShown, f.crew || 3); i++) { const h = turn ? slotAt(sid, i, t == null ? S.t : t) : { cid: 'c' + i, key: sid + ':c' + i }, p = seededPerson(f.pid, sid + ':' + h.cid); if (p) out.push({ cid: h.cid, key: h.key, person: p }); }
  return out;
}
function npcName(pid, key) { const C = (D.ppl[pid] || {}).crew; if (!C) return null; const r = trfRand(key); return { first: C.first[Math.floor(r() * C.first.length)], last: C.last[Math.floor(r() * C.last.length)] }; }
function crewNames(f) { return crewOf(f).map(x => x.person.name); }
function npcFolk(f) { return crewOf(f).map(({ cid, person: p }) => ({ id: cid, name: p.name, species: p.species, look: p.look, gender: p.gender, ageAtSleep: p.ageAtSleep, traits: p.traits, skills: p.skills, stats: p.stats, interests: p.interests || [], ship: f.name })); }
function canInvite(fid) { const N = NPC(); if (!N) return 'Not available.'; const f = trafficHere().find(x => x.id === fid); if (!f) return 'That ship has moved on.'; if (f.kind === 'raider') return 'Not them.'; if (!D.ppl[f.pid]) return 'They can’t come aboard.';
  if (!trafficMet(f.pid)) return 'You haven’t made contact with the ' + peopleName(f.pid) + '.'; if (f.pid !== 'poignant' && ((S.peoples[f.pid] || {}).attitude || 0) < N.inviteMinAttitude) return 'They don’t trust us enough to come aboard.';
  if ((S.invited || {})[f.ship || f.id] != null) return 'They’re already invited.'; if (!mingleOn()) return 'Visitors are switched off.'; return ''; }
function inviteAboard(fid) { const why = canInvite(fid); if (why) return why; const f = trafficHere().find(x => x.id === fid), sid = f.ship || f.id; S.invited = S.invited || {}; S.invited[sid] = Math.floor(S.t / DAY); setGuests(npcFolk(f), 'npc:' + sid); dismissFriends(sid); refreshDock(); log('The crew of the ' + f.name.replace(/^the /, '') + ' came aboard for a visit.', 'good'); return ''; }
function npcVisitsDay() {   // who's visiting today: invited crews whose ship is still here, and crews docked where we're docked
  const N = NPC(), want = new Map(), LOC = locSys(); if (N && LOC && mingleOn()) { const T = trafficHere(), at = trafficNow(Math.floor(S.t / DAY) * DAY + 14 * 60).filter(x => x.to === LOC || x.from === LOC);
    for (const sid in S.invited || {}) { const f = T.find(x => (x.ship || x.id) === sid) || at.find(x => (x.ship || x.id) === sid); if (f) want.set(sid, f); }
    const docked = (S.station || (S.fh && S.fh.dock && S.fh.dock.station)) && N.dockedVisit; if (docked) for (const f of at) if (f.docked && f.to === LOC && f.kind !== 'raider' && D.ppl[f.pid] && trafficMet(f.pid)) want.set(f.ship || f.id, f);
    for (const [sid, f] of want) setGuests(npcFolk(f), 'npc:' + sid); }
  for (const gid of (S.guests || []).slice()) { const g = S.people[gid]; if (g && /^npc:/.test(g.guest.from) && !want.has(g.guest.from.slice(4))) guestLeaves(gid); }
  const day = Math.floor(S.t / DAY); for (const k in S.invited || {}) if (day - S.invited[k] > 3) delete S.invited[k]; delete S.npcCrew;
}
function knownAboard(f) {   // who on our crew knows someone aboard: [{ crew, npc, close, word }]
  if (!f || f.kind === 'raider' || !D.ppl[f.pid]) return []; const sid = f.ship || f.id, out = [];
  for (const { cid, person } of crewOf(f)) { const gid = 'G:npc:' + sid + ':' + cid; for (const id of S.order) { const p = P(id); const c = p && p.state === 'active' && p.contacts && p.contacts[gid]; if (!c) continue;
    const close = !!c.r || c.a >= 6, word = c.r ? 'sweetheart' : c.a >= 6 ? 'close friend' : c.a >= 2 ? 'friend' : c.a <= -3 ? 'rival' : 'acquaintance'; out.push({ crew: p, npc: person, close, word }); } }
  return out;
}
function friendsArrive() {   // once an hour: a ship carrying someone our crew knows has come into the system
  if (!NPC() || !locSys()) return; S.npcSeen = S.npcSeen || {}; const day = Math.floor(S.t / DAY);
  for (const f of trafficHere()) { const sid = f.ship || f.id; if (S.npcSeen[sid] != null && day - S.npcSeen[sid] < 2) continue; const K = knownAboard(f).filter(x => x.word !== 'acquaintance'); S.npcSeen[sid] = day; if (!K.length) continue;
    const line = 'The ' + f.name.replace(/^the /, '') + ' is here. ' + K.slice(0, 3).map(x => x.npc.name.first + ' ' + x.npc.name.last + ', ' + x.crew.name.first + '’s ' + x.word).join('; ') + (K.length > 3 ? ', and more' : '') + ', aboard.';
    log('📻 ' + line, K.some(x => x.word === 'rival') && !K.some(x => x.close) ? 'info' : 'good');
    if (K.some(x => x.close)) { S.friendsHere = (S.friendsHere || []).filter(x => x.ship !== sid); S.friendsHere.push({ ship: sid, fid: f.id, text: line, at: S.t }); } }
  for (const k in S.npcSeen) if (day - S.npcSeen[k] > 30) delete S.npcSeen[k];
  if (S.friendsHere) S.friendsHere = S.friendsHere.filter(x => trafficHere().some(f => (f.ship || f.id) === x.ship));
}
function npcDockNow() {   // v0.109: NPC ships docked with us: drawn here by our pull, carrying crew we invited, or (at a station) calling in
  const LOC = locSys(); if (!TRF() || !S.map || !LOC) return []; const ports = S.rooms.filter(r => r.built && (S.station ? ['eva_airlock', 'docking_bay', 'visitor_terminal'] : ['visitor_terminal', 'docking_bay']).includes(r.type)), out = []; let pi = 0;
  for (const f of trafficHere()) { if (!f.docked || f.to !== LOC || f.kind === 'raider' || !D.ppl[f.pid]) continue; const sid = f.ship || f.id; if (!(f.pulled || (S.invited || {})[sid] != null || S.station)) continue;
    const r = trfRand(sid + ':look'), cls = f.kind === 'poignant' ? (r() < 0.3 ? 'gunship' : 'shuttle') : f.kind === 'shuttle' || f.kind === 'tenant' ? 'shuttle' : r() < 0.65 ? 'freighter' : 'shuttle', P0 = D.ppl[f.pid] || {};
    out.push({ id: f.id, ship: sid, name: f.name.replace(/^the /, ''), pid: f.pid, kind: f.kind, cls, colors: (P0.hues || ['#6a6e6a', '#c8402a']).slice(0, 2), at: ports.length && pi < ports.length * 2 ? ports[pi++ % ports.length].uid : null }); if (out.length >= 8) break; }
  return out;
}
function refreshDock() { try { const L = npcDockNow(), k = L.map(x => x.id).join(); if (k !== (S.npcDock || []).map(x => x.id).join()) S.npcDock = L; } catch (e) {} }
function dismissFriends(sid) { S.friendsHere = (S.friendsHere || []).filter(x => x.ship !== sid); }
function raidsHour() {   // v0.111: raiders finish on their own clock; wrecks run out of time by the hour
  S.distress = S.distress || []; S.wrecks = S.wrecks || []; S.raidDone = S.raidDone || {};
  for (const d of S.distress.slice()) if (S.t >= d.until) settleDistress(d, null);
  for (const w of S.wrecks.slice()) if (S.t >= w.until && !(S.sorties || []).some(x => x.target === w.id && x.state === 'out' && x.arr <= w.until)) { S.wrecks.splice(S.wrecks.indexOf(w), 1); const lost = D.trf.npc.raids.outcomes ? wreckExpires(w) : w.n;
    log(lost ? '✖ Nobody from the fleet reached the wreck of the ' + w.name.replace(/^the /, '') + ' in time. Others picked up some of the survivors; ' + lost + ' didn’t make it.' : 'Another ship reached the wreck of the ' + w.name.replace(/^the /, '') + ' and picked up the survivors.', lost ? 'bad' : 'info'); }
}
function raidsInRange() { const h = sysOf(locSys()); if (!h) return []; const R = D.trf.npc.raids; return S.map.systems.filter(sy => sy.id === h.id || (sameBr(h, sy) && chartLevel(sy) >= 1 && lyBetween(h, sy) <= R.jumpLy)); }
function raidsDay() {
  try { tenantRaidsDay(); } catch (e) {}
  const N = NPC(); S.distress = S.distress || []; S.wrecks = S.wrecks || []; S.rescued = S.rescued || []; S.raidDone = S.raidDone || {};
  const day = Math.floor(S.t / DAY); for (const k in S.raidDone) if (day - S.raidDone[k] > 20) delete S.raidDone[k];
  if (!N) return; const R = N.raids;
  for (const sy of raidsInRange()) { const g = gidOf(sy.id), r = trfRand(g + ':raid:' + day); if (r() >= R.chancePerSystemDay) continue;
    const id = 'rd' + hstr(g + ':' + day).toString(36); if (S.raidDone[id] != null || S.distress.some(d => d.id === id) || S.wrecks.some(w => w.id === id)) continue;
    const pool = trafficNow(day * DAY + Math.floor(r() * 20) * 60).filter(f => (f.from === sy.id || f.to === sy.id) && /trader|poignant|shuttle/.test(f.kind) && D.ppl[f.pid]); if (!pool.length) continue;
    const f = pool[Math.floor(r() * pool.length)], str = R.strength[0] + Math.floor(r() * (R.strength[1] - R.strength[0] + 1));
    const fh = R.sortie ? R.sortie.finishHours[0] + r() * (R.sortie.finishHours[1] - R.sortie.finishHours[0]) : R.answerHours; S.distress.push({ id, sys: sy.id, fid: f.id, ship: f.ship || f.id, name: f.name, pid: f.pid, crew: f.crew || 3, str, at: S.t, until: S.t + Math.round(fh * 60) });   // v0.111: the raiders' clock
    log('🆘 Distress call: raiders are attacking the ' + f.name.replace(/^the /, '') + ' (' + peopleName(f.pid) + ')' + (sy.id === S.map.here ? ' right here in ' : ' in ') + sy.name + '. Space → Comms to answer.', 'alert'); }
}
/* ---------- v0.122: company routes for real. Our shuttle lines run a daily trip from where we are to one of our colonies or fleet
   stations, in turn. Book seats (our colonists, out or back) and small freight on them. Raiders can hit them (their own dice, so
   the fleet's shared raids are untouched); a line raided too often pulls out. One galaxy; never sleepers. ---------- */
const LRT = () => (D.lse && D.lse.routes) || null;
function lineStops(l) { if (!S.map || !S.map.here) return []; const here = S.map.here, a = sysOf(here), same = sy => a && sy && sameGal(a, sy);
  return (S.colonies || []).filter(x => !x.indep && !x.failed && x.sys !== here && same(sysOf(x.sys))).map(x => x.sys).concat(S.map.systems.filter(o => o.id !== here && same(o) && fleetStationsIn(o.id).length).map(o => o.id)).filter((v, i, A) => A.indexOf(v) === i); }
function lineRun(l, day) { if (!l || l.ended || l.kind !== 'shuttle' || S.map.trip || !TRF()) return null; const cs = lineStops(l); if (!cs.length) return null; const R = D.trf.rules, to = cs[day % cs.length], a = sysOf(S.map.here), b = sysOf(to); if (!a || !b) return null;
  const dur = Math.max(DAY * 0.3, Math.hypot(a.x - b.x, a.y - b.y) / R.speed * DAY), dep = day * DAY + 9 * 60; return { to, dep, arr: dep + dur, id: 'tt_' + l.id + '_' + day }; }
function lineRaided(l, day) { return (S.distress || []).concat(S.wrecks || []).some(d => d.fid === 'tt_' + l.id + '_' + day) || (l.raidDays || []).includes(day); }
function tenantRaidsDay() { const RT = LRT(), N = NPC(); if (!RT || !N) return; const day = Math.floor(S.t / DAY), R = N.raids;
  for (const l of leaseActive()) { const run = lineRun(l, day); if (!run) continue; const r = trfRand('tt:' + l.id + ':' + day + ':' + S.seed); if (r() >= RT.raidRisk) continue; const c = leaseCo(l.co); if (!c) continue;
    const id = 'rt' + hstr(l.id + ':' + day + ':' + S.seed).toString(36); if ((S.distress || []).some(d => d.id === id)) continue; const str = R.strength[0] + Math.floor(r() * (R.strength[1] - R.strength[0] + 1)), fh = R.sortie ? R.sortie.finishHours[0] + r() * (R.sortie.finishHours[1] - R.sortie.finishHours[0]) : R.answerHours;
    const sy = sysOf(run.to); S.distress = S.distress || []; S.distress.push({ id, sys: run.to, fid: run.id, ship: 'tt' + l.id, name: 'the ' + c.name + ' shuttle', pid: c.people[0], crew: 2, str, at: S.t, until: S.t + Math.round(fh * 60), tenant: l.id });
    l.raidDays = (l.raidDays || []).filter(d => day - d <= RT.pullOutDays).concat([day]);
    log('🆘 Distress call: raiders are attacking the ' + c.name + ' shuttle on its run to ' + (sy ? sy.name : 'its stop') + '. Space → Comms to answer.', 'alert');
    if (l.raidDays.length >= RT.pullOutRaids) { endLease(l.id, 'pulled out'); log('🚌 ' + c.name + ' pulled their shuttle line out: raided ' + l.raidDays.length + ' times in ' + RT.pullOutDays + ' days. Too dangerous.', 'bad'); } } }
function bookLine(lid, o) {   // o: { col, out: true|false, people: [ids], res: { k: n } }
  const RT = LRT(), l = leaseActive().find(x => x.id === lid); if (!RT || !l || l.kind !== 'shuttle') return 'That line isn’t running.';
  if (o.st) {   // v0.124: seats to a fleet station (people only; they move in when the run gets there)
    const sy = lineStops(l).find(id => fleetStationsIn(id).some(x => x.id === o.st)); if (!sy) return 'The line doesn’t stop at that station.'; const ids = o.people || [];
    if (!ids.length) return 'Book someone.'; if (ids.some(id => { const p = P(id); return !p || p.state !== 'active' || p.isCaptain || p.booked; })) return 'Only awake crew can take a seat (sleepers never fly with contractors).';
    const fee = ids.length * RT.seatFee; if (ECO() && econ().treasury < fee) return 'The fare is ' + fee + ' credits; the treasury is short.'; if (ECO()) econ().treasury -= fee; l.bookFees = (l.bookFees || 0) + fee;
    for (const id of ids) P(id).booked = l.id; S.bookings = S.bookings || []; const st = fleetStationsIn(sy).find(x => x.id === o.st);
    S.bookings.push({ id: 'bk' + S.uid++, lid, st: o.st, stName: st ? st.name : 'the station', sys: sy, out: true, people: ids.slice(), res: {}, at: S.t, fee });
    log('🚌 Booked ' + ids.length + ' seat' + (ids.length > 1 ? 's' : '') + ' on the ' + (leaseCo(l.co) || {}).name + ' shuttle to ' + (st ? st.name : 'the station') + ' (' + fee + (ECO() ? ' credits' : '') + '). They move in when the run gets there.', 'info'); return ''; }
  const c = (S.colonies || []).find(x => x.id === o.col);
  if (!c || !lineStops(l).includes(c.sys)) return 'The line doesn’t stop there.'; const ids = o.people || [], res = o.res || {};
  if (ids.some(id => { const p = P(id); return !p || (o.out ? p.state !== 'active' || p.isCaptain : !(p.state === 'colony' && p.colony === c.id)); })) return o.out ? 'Only awake crew can take a seat (sleepers never fly with contractors).' : 'Only people living there can ride back.';
  const units = Object.values(res).reduce((a, n) => a + (+n || 0), 0); if (units > RT.maxFreight) return 'A shuttle takes at most ' + RT.maxFreight + ' units of freight.';
  for (const k in res) if ((o.out ? S.res[k] || 0 : c.res[k] || 0) < res[k]) return 'Not enough ' + k + '.'; if (!ids.length && !units) return 'Book someone or something.';
  const fee = ids.length * RT.seatFee + Math.ceil(units / 10) * RT.freightPer10; if (ECO() && econ().treasury < fee) return 'The fare is ' + fee + ' credits; the treasury is short.';
  if (ECO()) econ().treasury -= fee; l.bookFees = (l.bookFees || 0) + fee;
  for (const k in res) { if (o.out) S.res[k] -= res[k]; else c.res[k] -= res[k]; } for (const id of ids) { const p = P(id); p.booked = l.id; if (o.out) p.duty = null; }
  S.bookings = S.bookings || []; S.bookings.push({ id: 'bk' + S.uid++, lid, col: c.id, out: !!o.out, people: ids.slice(), res: Object.assign({}, res), at: S.t, fee });
  log('🚌 Booked on the ' + (leaseCo(l.co) || {}).name + ' shuttle: ' + [ids.length ? ids.length + ' seat' + (ids.length > 1 ? 's' : '') : '', units ? units + ' units of freight' : ''].filter(Boolean).join(' and ') + (o.out ? ' to ' : ' back from ') + c.name + ' (' + fee + (ECO() ? ' credits' : '') + '). It goes on the next run there.', 'info'); return ''; }
function bookingsStep() {   // a booking rides the next run to (or from) its colony that actually flies
  if (!(S.bookings || []).length) return; const day = Math.floor(S.t / DAY);
  for (const b of S.bookings.slice()) { const l = (S.lease ? S.lease.list : []).find(x => x.id === b.lid), c = colonyById(b.col);
    if (b.st) { if (b.due) continue; if (!l || l.ended) { S.bookings.splice(S.bookings.indexOf(b), 1); for (const id of b.people) { const p = P(id); if (p) delete p.booked; } continue; }
      for (const dd of [day - 2, day - 1, day]) { const r = lineRun(l, dd); if (r && r.to === b.sys && S.t >= r.arr && !lineRaided(l, dd) && b.at <= r.dep) { b.due = true; break; } } continue; }   // the game hands them across to the station (bookingDone)
    if (!l || l.ended || !c) { S.bookings.splice(S.bookings.indexOf(b), 1); for (const id of b.people) { const p = P(id); if (p) delete p.booked; } for (const k in b.res) { if (b.out) S.res[k] = (S.res[k] || 0) + b.res[k]; else if (c) c.res[k] = (c.res[k] || 0) + b.res[k]; } log('🚌 A shuttle booking was cancelled: the line stopped running. Everyone and everything stayed put.', 'info'); continue; }
    let run = null; for (const dd of [day - 2, day - 1, day]) { const r = lineRun(l, dd); if (r && r.to === c.sys && S.t >= r.arr && !lineRaided(l, dd) && b.at <= r.dep) { run = r; break; } } if (!run) continue;
    S.bookings.splice(S.bookings.indexOf(b), 1); const nm = (leaseCo(l.co) || {}).name || 'the';
    for (const id of b.people) { const p = P(id); if (!p) continue; delete p.booked; if (b.out) { p.state = 'colony'; p.colony = c.id; p.cjob = 'idle'; clog(c, fullName(p) + ' arrived on the ' + nm + ' shuttle.'); } else if (p.state === 'colony') { p.state = 'active'; delete p.colony; plog(p, 'Came back aboard on the ' + nm + ' shuttle.'); } }
    for (const k in b.res) { if (b.out) c.res[k] = (c.res[k] || 0) + b.res[k]; else S.res[k] = (S.res[k] || 0) + b.res[k]; }
    if (LRT() && c.treasury != null) c.treasury += Math.round((b.fee || 0) * LRT().colonyShare);
    log('🚌 The ' + nm + ' shuttle ' + (b.out ? 'landed at ' + c.name + ' with ' : 'brought back from ' + c.name + ' ') + [b.people.length ? b.people.length + ' passenger' + (b.people.length > 1 ? 's' : '') : '', Object.keys(b.res).length ? Object.entries(b.res).map(([k, n]) => n + ' ' + k).join(', ') : ''].filter(Boolean).join(' and ') + '.', 'good'); } }
/* ---------- v0.123: mid-flight meet-ups. Our flights have real paths now, so a craft can catch one up: to escort it, to swap cargo
   and people, or (for a supply run) the run itself can turn aside to answer a distress call. Seed ships can be met too (the game
   running them hands the goods across). ---------- */
const MEET = () => (D.craft && D.craft.rules && D.craft.rules.meet) || { stepMin: 30, dockHours: 2, galeOnly: false };
function craftLyPerDay(c) { const st = craftStats(c), T = D.cluster.travel, J = JR(); return Math.max(0.05, st.speed / (T.daysPerLY * T.speedRef * (J ? J.daysMul : 1))); }
function galePoint() { const P0 = S.map.trip ? tripPoint() : null; if (P0) return P0; const h = here(); return h ? { x: h.x, y: h.y } : null; }
function pathAt(path, t) { const a = sysOf(path.a), b = sysOf(path.b); if (!a || !b) return null; const k = Math.max(0, Math.min(1, (t - path.t0) / Math.max(1, path.t1 - path.t0))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, k }; }
function interceptPlan(c, path) {   // when and where a craft leaving us now catches a moving flight; or, failing that, meets it at its destination
  const G = galePoint(), v = craftLyPerDay(c), M = MEET(); if (!G || !path) return null; const b = sysOf(path.b); if (!b) return null;
  for (let t = S.t + M.stepMin; t <= Math.max(path.t1, S.t + M.stepMin); t += M.stepMin) { const P0 = pathAt(path, t); if (!P0) return null; if (Math.hypot(P0.x - G.x, P0.y - G.y) <= v * (t - S.t) / DAY) return { at: t, x: P0.x, y: P0.y, atDest: false, back: t + Math.round(Math.hypot(P0.x - G.x, P0.y - G.y) / v * DAY) }; }
  const go = Math.round(Math.hypot(b.x - G.x, b.y - G.y) / v * DAY); return { at: Math.max(path.t1, S.t + go), x: b.x, y: b.y, atDest: true, back: Math.max(path.t1, S.t + go) + go }; }
function isFr(id) { return typeof id === 'string' && /^fr/.test(id); }
function flightObj(id) { return isFr(id) ? (S.freight || []).find(x => x.id === id) : (S.runs || []).find(x => x.id === id); }
function flightPath(o) { if (!o) return null; if (/^fr/.test(String(o.id))) return o.a && o.b && o.legAt != null ? { a: o.a, b: o.b, t0: o.legAt, t1: o.leg === 'out' ? o.arrive : o.ret } : null; return runPath(o); }
function runPath(r) { const col = colonyById(r.colony); if (!col || r.legAt == null) return null; return r.leg === 'out' ? { a: r.fromSys, b: col.sys, t0: r.legAt, t1: r.arrive } : r.leg === 'home' ? { a: col.sys, b: galeSys(), t0: r.legAt, t1: r.ret || r.back } : null; }
function flightsOut() {   // flights we can reach: our supply runs and freight flights (v0.124), on their way out or back
  return (S.runs || []).filter(r => runPath(r)).map(r => { const c = S.fleet.find(q => q.id === r.craft), col = colonyById(r.colony); return { kind: 'run', id: r.id, name: c ? c.name : 'a craft', what: r.leg === 'out' ? 'supply run to ' + (col ? col.name : 'a colony') : 'coming home from ' + (col ? col.name : 'a colony'), path: runPath(r), leg: r.leg }; })
    .concat((S.freight || []).filter(f => flightPath(f)).map(f => { const c = S.fleet.find(q => q.id === f.craft), col = colonyById(f.from); return { kind: 'freight', id: f.id, name: c ? c.name : 'a craft', what: f.leg === 'out' ? 'freight from ' + (col ? col.name : 'a colony') + ' to ' + destName(f.to) : 'freight, heading back to ' + (col ? col.name : 'its colony'), path: flightPath(f), leg: f.leg }; })); }
function meetCraft() { return (S.fleet || []).filter(c => craftReady(c) === '' && craftStats(c).jump); }
function catchUpWhy(runId, craftId) { const r = flightObj(runId), c = S.fleet.find(q => q.id === craftId); if (!r || !flightPath(r)) return 'That flight isn’t out.'; if (!c) return 'Pick a craft.'; const why = craftReady(c); if (why) return why; if (!craftStats(c).jump) return 'The ' + c.name + ' has no jump drive.';
  const pl = interceptPlan(c, flightPath(r)); if (!pl) return 'No way to reach it.'; const fuel = Math.ceil(lyBetween(sysOf(galeSys()), sysOf(flightPath(r).b)) * craftStats(c).mass * JR().fuelPerLYMass * 2); if (S.res.fuel < fuel) return 'Not enough fuel: ' + fuel + ' needed.'; return ''; }
function sendEscort(runId, craftId) {   // catch up and fly alongside for the rest of the run
  const why = catchUpWhy(runId, craftId); if (why) return why; const r = flightObj(runId), c = S.fleet.find(q => q.id === craftId), pl = interceptPlan(c, flightPath(r)), fuel = Math.ceil(lyBetween(sysOf(galeSys()), sysOf(flightPath(r).b)) * craftStats(c).mass * JR().fuelPerLYMass * 2);
  S.res.fuel -= fuel; r.escorts = (r.escorts || []).concat([c.id]); r.escJoin = r.escJoin || {}; r.escJoin[c.id] = pl.at; c.status = 'escort';
  log('🛡 The ' + c.name + ' set off to catch up with the ' + ((S.fleet.find(q => q.id === r.craft) || {}).name || 'run') + (pl.atDest ? ': it can’t catch it on the way, so it meets it at ' + sysOf(flightPath(r).b).name + ' and flies home with it.' : ': it catches up in about ' + Math.max(1, Math.round((pl.at - S.t) / 60)) + ' hours.'), 'info'); return ''; }
function meetWhy(o) {   // o: { target: { kind: 'run', id } | { kind: 'seed', id, path }, craft, give: { res, people }, take: { res, people } }
  const c = S.fleet.find(q => q.id === o.craft); if (!c) return 'Pick a craft to go.'; const w = craftReady(c); if (w) return w; if (!craftStats(c).jump) return 'The ' + c.name + ' has no jump drive.';
  const path = o.target.kind === 'seed' ? o.target.path : flightPath(flightObj(o.target.id)); if (!path) return 'That flight isn’t out.';
  if (o.target.kind === 'freight' && (((o.give || {}).people || []).length || ((o.take || {}).people || []).length)) return 'Freight flights carry cargo only.';
  const g = o.give || {}, tk = o.take || {}, st = craftStats(c), units = Object.values(g.res || {}).reduce((a, n) => a + (+n || 0), 0), back = Object.values(tk.res || {}).reduce((a, n) => a + (+n || 0), 0);
  if (units > st.cargo || back > st.cargo) return 'The ' + c.name + ' carries ' + st.cargo + ' cargo.'; if ((g.people || []).length > st.seats || (tk.people || []).length > st.seats) return 'The ' + c.name + ' has ' + st.seats + ' seats.';
  for (const k in g.res || {}) if ((S.res[k] || 0) < g.res[k]) return 'Not enough ' + k + ' aboard.'; if ((g.people || []).some(id => { const p = P(id); return !p || p.state !== 'active' || p.isCaptain; })) return 'Only awake crew can go across.';
  if (o.target.kind === 'freight' && ((g.people || []).length || (tk.people || []).length)) return 'Freight flights carry cargo only.';
  if (o.target.kind === 'freight') { const f = flightObj(o.target.id); for (const k in tk.res || {}) if (((f.cargo || {})[k] || 0) < tk.res[k]) return 'The freight doesn’t carry that much ' + k + '.'; }
  if (o.target.kind === 'run') { const r = S.runs.find(x => x.id === o.target.id), hold = r.leg === 'out' ? r.cargo || {} : r.got || {}; for (const k in tk.res || {}) if ((hold[k] || 0) < tk.res[k]) return 'The run doesn’t carry that much ' + k + '.'; if ((tk.people || []).some(id => !(r.people || []).includes(id))) return 'Only the run’s passengers can come back.'; }
  if (!interceptPlan(c, path)) return 'No way to reach it.'; return ''; }
function planMeet(o) { const why = meetWhy(o); if (why) return why; const c = S.fleet.find(q => q.id === o.craft), path = o.target.kind === 'seed' ? o.target.path : flightPath(flightObj(o.target.id)), pl = interceptPlan(c, path), g = o.give || {};
  for (const k in g.res || {}) S.res[k] -= g.res[k]; for (const id of g.people || []) { const p = P(id); p.state = 'mission'; p.prevDuty = p.duty; p.duty = null; p.onRun = true; }
  c.status = 'meet'; S.meets = S.meets || []; S.meetId = (S.meetId || 0) + 1; const m = { id: 'mt' + S.meetId, craft: c.id, target: { kind: o.target.kind, id: o.target.id }, at: pl.at, back: pl.back, x: pl.x, y: pl.y, atDest: pl.atDest, give: { res: Object.assign({}, g.res || {}), people: (g.people || []).slice() }, take: { res: Object.assign({}, (o.take || {}).res || {}), people: ((o.take || {}).people || []).slice() }, got: { res: {}, people: [] }, state: 'out' };
  S.meets.push(m); log('🤝 The ' + c.name + ' set off to meet ' + (o.target.kind === 'seed' ? 'the seed ship' : 'the ' + ((S.fleet.find(q => q.id === (flightObj(o.target.id) || {}).craft) || {}).name || 'flight')) + ': about ' + Math.max(1, Math.round((pl.at - S.t) / 60)) + ' hours out.', 'info'); return ''; }
function meetsStep() {   // hourly
  for (const m of (S.meets || []).slice()) { const c = S.fleet.find(q => q.id === m.craft);
    if (m.state === 'out' && S.t >= m.at && m.target.kind === 'run') { const r = (S.runs || []).find(x => x.id === m.target.id); m.state = 'back';
      if (!r || !runPath(r)) { log('🤝 The ' + (c ? c.name : 'craft') + ' missed the meeting: that flight was already done. It’s heading home with everything.', 'info'); m.got = { res: m.give.res, people: m.give.people }; continue; }
      const hold = r.leg === 'out' ? (r.cargo = r.cargo || {}) : (r.got = r.got || {}); for (const k in m.give.res) hold[k] = (hold[k] || 0) + m.give.res[k]; r.people = (r.people || []).concat(m.give.people);
      for (const k in m.take.res) { const n = Math.min(hold[k] || 0, m.take.res[k]); hold[k] -= n; m.got.res[k] = n; } for (const id of m.take.people) if (r.people.includes(id)) { r.people.splice(r.people.indexOf(id), 1); m.got.people.push(id); }
      log('🤝 The ' + (c ? c.name : 'craft') + ' met the ' + ((S.fleet.find(q => q.id === r.craft) || {}).name || 'run') + (m.atDest ? ' at its stop' : ' between the stars') + ' and swapped what was planned. Heading home.', 'good'); }
    if (m.state === 'out' && S.t >= m.at && m.target.kind === 'freight') { const f = flightObj(m.target.id); m.state = 'back';
      if (!f || !flightPath(f)) { log('🤝 The ' + (c ? c.name : 'craft') + ' missed the meeting: that freight flight was already done. It’s heading home with everything.', 'info'); m.got = { res: m.give.res, people: [] }; continue; }
      f.cargo = f.cargo || {}; for (const k in m.give.res) f.cargo[k] = (f.cargo[k] || 0) + m.give.res[k]; for (const k in m.take.res) { const n = Math.min(f.cargo[k] || 0, m.take.res[k]); f.cargo[k] -= n; m.got.res[k] = n; }
      log('🤝 The ' + (c ? c.name : 'craft') + ' met the ' + ((S.fleet.find(q => q.id === f.craft) || {}).name || 'freighter') + ' and swapped cargo. Heading home.', 'good'); }
    if (m.state === 'out' && S.t >= m.at && m.target.kind === 'seed') m.state = 'due';   // the game running the seed ship hands things across (meetDone)
    if (m.state === 'back' && S.t >= m.back) { for (const k in m.got.res) S.res[k] = (S.res[k] || 0) + m.got.res[k]; for (const id of m.got.people) { const p = P(id); if (p) { p.state = 'active'; p.duty = p.prevDuty || null; p.onRun = false; } }
      for (const p of m.gotPeople || []) { const q = Object.assign({}, p); delete q.fleet; q.state = 'active'; q.duty = null; S.people[q.id] = q; if (!S.order.includes(q.id)) S.order.push(q.id); }
      if (c && c.status === 'meet') c.status = 'docked'; S.meets.splice(S.meets.indexOf(m), 1); log('🤝 The ' + (c ? c.name : 'craft') + ' is back from the meeting.', 'info'); } } }
function meetPack(m) {   // what goes across to a seed ship (people as copies, like a launch)
  const people = m.give.people.map(id => { const p = P(id), c = JSON.parse(JSON.stringify(p)); for (const k of FLEET_LOCAL) if (k !== 'colony') delete c[k]; c.rel = {}; c.family = []; delete c.partner; delete c.homeWith; c.isCaptain = false; c.wasState = 'active'; return c; }); return { res: m.give.res, people }; }
function meetDone(id, ok, back) {   // the seed ship's game reports the meeting: ok, and what it handed back ({ res, people: [copies] })
  const m = (S.meets || []).find(x => x.id === id); if (!m || m.state !== 'due') return; m.state = 'back';
  if (ok) { for (const pid of m.give.people) { const p = P(pid); if (p) { p.state = 'departed'; p.fleet = { status: 'seed', to: 'a seed ship', seed: m.target.id }; } } m.give.people = []; m.got = { res: (back && back.res) || {}, people: [] }; m.gotPeople = (back && back.people) || []; log('🤝 The meeting with the seed ship went as planned. Heading home.', 'good'); }
  else { m.got = { res: m.give.res, people: m.give.people }; log('🤝 The craft reached the meeting point, but the seed ship wasn’t there. Heading home with everything.', 'info'); } }
function seedTakeAboard(pk) { for (const k in pk.res || {}) S.res[k] = (S.res[k] || 0) + pk.res[k]; for (const c of pk.people || []) { const p = JSON.parse(JSON.stringify(c)); delete p.wasState; delete p.fleet; p.state = 'active'; p.duty = null; S.people[p.id] = p; if (!S.order.includes(p.id)) S.order.push(p.id); plog(p, 'Came aboard the ' + bareShip(S.shipName) + ' from a meeting in deep space.'); } log('🤝 A craft from the ' + ((S.seedShip || {}).owner || 'Gale') + ' met us: ' + [Object.entries(pk.res || {}).map(([k, n]) => n + ' ' + k).join(', '), (pk.people || []).length ? (pk.people || []).length + ' people' : ''].filter(Boolean).join(' and ') + ' came aboard.', 'good'); }
function seedHandBack(take) { const res = {}, people = []; for (const k in take.res || {}) { const n = Math.min(S.res[k] || 0, take.res[k]); S.res[k] -= n; res[k] = n; }
  for (const id of take.people || []) { const p = P(id); if (!p || p.isCaptain || p.state !== 'active') continue; people.push(JSON.parse(JSON.stringify(p))); delete S.people[id]; S.order.splice(S.order.indexOf(id), 1); } return { res, people }; }
function divertWhy(runId, distId) { const r = flightObj(runId), d = (S.distress || []).find(x => x.id === distId); if (!r || r.leg !== 'out' || !flightPath(r)) return 'Only a flight on its way out can turn aside.'; if (!d) return 'That call is over.';
  const c = S.fleet.find(q => q.id === r.craft); if (!c || c.status !== (isFr(runId) ? 'freight' : 'run')) return 'That craft is busy.'; if ((S.sorties || []).some(x => x.diverted === r.id)) return 'It’s already turned aside.'; const P0 = pathAt(flightPath(r), S.t), ds = sysOf(d.sys); if (!P0 || !ds) return 'No way there.';
  const t1 = Math.round(Math.hypot(ds.x - P0.x, ds.y - P0.y) / craftLyPerDay(c) * DAY); return S.t + t1 > d.until ? 'It wouldn’t get there before the raiders finish.' : ''; }
function divertRun(runId, distId) {   // the run's craft answers the call, then carries on, later
  const why = divertWhy(runId, distId); if (why) return why; const r = flightObj(runId), d = S.distress.find(x => x.id === distId), c = S.fleet.find(q => q.id === r.craft), path = flightPath(r), P0 = pathAt(path, S.t), ds = sysOf(d.sys), b = sysOf(path.b), v = craftLyPerDay(c);
  const t1 = Math.round(Math.hypot(ds.x - P0.x, ds.y - P0.y) / v * DAY), t2 = Math.round(Math.hypot(b.x - ds.x, b.y - ds.y) / v * DAY), delay = Math.max(0, t1 + t2 - (r.arrive - S.t));
  r.arrive += delay; if (r.back) r.back += delay; c.status = 'sortie'; S.sortieId = (S.sortieId || 0) + 1; S.sorties = S.sorties || [];
  S.sorties.push({ id: 'so' + S.sortieId, kind: 'fight', target: d.id, sys: d.sys, craft: [c.id], crew: [], hire: null, gale: false, out: S.t, arr: S.t + t1, backHours: 0, seats: craftStats(c).seats || 0, state: 'out', carry: [], diverted: r.id }); d.sortie = 'so' + S.sortieId;
  log('🛟 The ' + c.name + ' turned aside from its ' + (isFr(runId) ? 'freight run' : 'supply run') + ' to answer the ' + d.name.replace(/^the /, '') + '’s call: there in about ' + Math.max(1, Math.round(t1 / 60)) + ' hours. The run arrives about ' + Math.max(0, Math.round(delay / 60)) + ' hours later.', 'info'); return ''; }
function bookingDone(id, ok, why) { const b = (S.bookings || []).find(x => x.id === id); if (!b) return; S.bookings.splice(S.bookings.indexOf(b), 1); for (const pid of b.people) { const p = P(pid); if (p) delete p.booked; }
  if (!ok) log('🚌 The shuttle got to ' + b.stName + ', but the transfer didn’t go through' + (why ? ': ' + why : '') + '. They’re back aboard.', 'bad'); }
function helpPower(d) {   // what we can bring: [label, power]
  const near = d.sys === locSys(), R = D.trf.npc.raids, out = [];
  if (near) { const g = myGuns(); if (g) out.push(['our guns', g]); const gd = groupDefense(); if (gd.bonus) out.push([gd.who.join(', ') || 'docked friends', gd.bonus]); }
  for (const c of S.fleet || []) { if (craftReady(c) !== '') continue; const st = craftStats(c); if (!near && !(st.jump > 0)) continue; const p = Math.round(((st.defense || 0) + (st.armor || 0) * 0.5) * R.craftShare); if (p > 0) out.push(['the ' + c.name, p]); }
  for (const l of leaseActive()) { const c = leaseCo(l.co); if (c && c.kind === 'team' && !teamBusy(l)) { const p = teamGuardPower(l.id); if (p) out.push([c.name, p]); } }
  const F = S.fh; if (F && F.joined) for (const m of F.members || []) if (m.id !== F.id && m.status === 'active' && m.info && m.info.loc && m.info.loc.s === gidOf(d.sys) && !m.info.loc.to && +m.info.guns > 0) out.push(['the ' + bareShip(m.ship), Math.round(+m.info.guns * R.fleetShare)]);
  return out;
}
function distressOdds(id) { const d = (S.distress || []).find(x => x.id === id); if (!d) return null; const R = D.trf.npc.raids, parts = helpPower(d), p = parts.reduce((a, x) => a + x[1], 0);
  return { d, parts, power: p, odds: p ? Math.max(R.minOdds, Math.min(R.maxOdds, p / (p + d.str))) : 0, near: d.sys === locSys() }; }
/* v0.115: station watch. A station kept running in a fleet game (S.watch, set by the game running it) holds its decisions open for a while
   so any captain can answer from wherever they are; after the grace window, standing orders and the steward decide as before. */
function watchGraceMin() { const K = STN(); return ((K && K.watchGraceHours) || 8) * 60; }
function watchWaits(since) { return !!S.watch && S.t - (since || 0) < watchGraceMin(); }
function watchAlerts() {   // everything waiting on an answer here, in a shape that can travel in a check-in note: [{ k, text, urgent, opts: [{id,label}], pick, until }]
  const out = [], cut = x => String(x).slice(0, 160);
  if (S.hazard) { const h = S.hazard, K = evKind(h.kind); if (K) for (const st of K.steps) out.push({ k: 'h' + h.uid + ':' + st.id, urgent: true, until: h.at, text: cut('▲ ' + (K.label || 'A hazard') + ' coming: ' + (st.label || st.id)), opts: stepOptions(h.kind, st.id).map(o => ({ id: o.id, label: cut(o.label) })).slice(0, 9), pick: hazardPick(h, st) }); }
  if (S.encounter) out.push({ k: 'e' + (S.encounter.at != null ? S.encounter.at : S.encounter.day), urgent: true, until: (S.encounter.at || S.t) + watchGraceMin(), text: 'A Poignant ship is waiting for our answer.', opts: encounterOptions().map(o => ({ id: o.id, label: cut(o.label) })) });
  const L = locSys(); for (const d of S.distress || []) if (S.t < d.until && d.sys === L && !(S.sorties || []).some(x => x.target === d.id)) out.push({ k: 'd' + d.id, urgent: true, until: d.until, text: cut('Raiders are attacking the ' + d.name.replace(/^the /, '') + ' nearby. Nobody helping: it plays out on its own.'), opts: [{ id: 'help', label: 'Send help (whatever is ready)' }] });
  for (const m of S.missions || []) if (!m.done && m.waiting) { const ev = D.mrules.decisions.find(e => e.id === m.event); if (ev) out.push({ k: 'm' + m.uid, urgent: false, until: (m.waitAt || S.t) + watchGraceMin(), text: cut('Decision on a mission: ' + ev.about), opts: ev.options.map(o => ({ id: o.id, label: cut(o.label) })) }); }
  return out.slice(0, 8);
}
function answerAlert(k, opt) {   // the same answers as on the bridge; first answer wins
  k = String(k || ''); opt = String(opt || ''); const a = watchAlerts().find(x => x.k === k); if (!a) return 'That has already been settled.'; if (!a.opts.some(o => o.id === opt)) return 'Not an option.';
  const c = k[0], id = k.slice(1);
  if (c === 'h') return pickHazard(id.split(':')[1], opt);
  if (c === 'e') return answerEncounter(opt) || '';
  if (c === 'd') { const r = answerDistress(id); return r.error || ''; }
  if (c === 'm') { const r = decide(+id, opt); return typeof r === 'string' ? r : ''; }
  return 'Not an option.';
}
function answerDistress(id) {   // v0.111: "send what's ready": a real sortie that takes travel time
  const o = autoSortie('fight', id), e = launchSortie(o); return e ? { error: e } : { launched: true, text: 'Help is on its way.' };
}
function settleDistress(d, how) {   // nobody stopped it: v0.108 outcomes, the same in every game
  S.distress.splice(S.distress.indexOf(d), 1); S.raidDone[d.id] = Math.floor(S.t / DAY); const nm = d.name.replace(/^the /, ''), o = D.trf.npc.raids.outcomes ? raidOutcome(d) : (rand() < D.trf.npc.raids.escapeAlone ? 'helped' : 'wreck');
  if (o === 'helped') log('Another ship answered the ' + nm + '’s call. The crew are safe; the ship is in for repairs.', 'info');
  else if (o === 'taken') log('✖ Raiders took the ' + nm + '. They let the crew go; the ship flies under raider colours now.', 'bad');
  else if (o === 'lost') log('✖ The ' + nm + ' was lost with all hands.', 'bad');
  else { log('✖ The raiders finished with the ' + nm + '. There are survivors in the wreck, for a few days.', 'bad'); toWreck(d); }
}
function letDistressGo(id) { const d = (S.distress || []).find(x => x.id === id); if (!d) return 'That call has ended.'; settleDistress(d, 'ignored'); return ''; }
function toWreck(d) { const R = D.trf.npc.raids, n = Math.max(1, Math.min(d.crew, R.survivors[0] + Math.floor(trfRand(d.id + ':s')() * (R.survivors[1] - R.survivors[0] + 1))));
  const sd = Array.isArray(R.survivorDays) ? (() => { const q = trfRand(d.id + ':hold'); return R.survivorDays[0] + (q() + q()) / 2 * (R.survivorDays[1] - R.survivorDays[0]); })() : R.survivorDays;   // v0.111: 5–30 days, the same for everyone
  S.wrecks.push({ id: d.id, sys: d.sys, ship: d.ship, name: d.name, pid: d.pid, crew: d.crew, n, at: S.t, until: S.t + Math.round(sd * DAY) }); }
function rescueWreck(id) {   // v0.111: a rescue sortie (the Gale, if the wreck is in our system)
  const o = autoSortie('rescue', id), e = launchSortie(o); return e ? { error: e } : { launched: true };
}
function decideRescued(id, act) {   // act: 'join' | 'home'
  const i = (S.rescued || []).findIndex(x => x.id === id); if (i < 0) return 'Already decided.'; const x = S.rescued[i], R = D.trf.npc.raids, P0 = D.ppl[x.pid] || {};
  if (act === 'join') { if (!bunkFor(x.person)) return 'No free bunks. Build more quarters (or a habitat for their people), or take them home.';
    const pid = 'x' + S.uid++, p = S.people[pid] = Object.assign(x.person, { id: pid, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 80, morale: x.wants ? 65 : 45, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), rescued: x.ship });
    const C0 = P0.crew; if (C0 && C0.start) { p._dosing = true; for (const z of D.exp.zones) dose(p, C0.start.type, z.id, C0.start.ep); delete p._dosing; }
    S.order.push(pid); if (LIFEON()) lifeInit(p); if (p.npcKey) endPlace(p.npcKey, S.t, 'joined', bareShip(S.shipName)); log(fullName(p) + ', rescued from the ' + x.ship.replace(/^the /, '') + ', joined the crew.', 'good'); }
  else { if (S.peoples[x.pid]) S.peoples[x.pid].attitude = Math.min(100, (S.peoples[x.pid].attitude || 0) + R.perSurvivor); log(fullName(x.person) + ' went home to the ' + peopleName(x.pid) + ', grateful.', 'info'); }
  S.rescued.splice(i, 1); return '';
}
function raidInfo() { return Object.keys(S.raidDone || {}).slice(-40); }
function sharedRaids() {   // a fleet ship already dealt with it
  const F = S.fh; if (!F || !F.joined) return; for (const m of F.members || []) if (m.id !== F.id && m.status === 'active' && m.info && Array.isArray(m.info.rd)) for (const id of m.info.rd.slice(0, 40)) {
    const d = (S.distress || []).find(x => x.id === id), w = (S.wrecks || []).find(x => x.id === id); S.raidDone = S.raidDone || {};
    if (d) { S.distress.splice(S.distress.indexOf(d), 1); S.raidDone[id] = Math.floor(S.t / DAY); log('The ' + bareShip(m.ship) + ' answered the call from the ' + d.name.replace(/^the /, '') + '.', 'info'); }
    if (w) { S.wrecks.splice(S.wrecks.indexOf(w), 1); S.raidDone[id] = Math.floor(S.t / DAY); log('The ' + bareShip(m.ship) + ' reached the wreck of the ' + w.name.replace(/^the /, '') + ' first.', 'info'); } }
}
/* ---------- v0.108: crews change over time (most stay 2–10 years, a few 15–20), raids we don't stop have outcomes, and the big
   things that happen to an NPC (joining a crew, marrying, dying in a raid) are shared with the fleet at check-in: earliest wins. ---------- */
const YR = 365 * DAY;
function forcedEnds() { return S.npcEnds || (S.npcEnds = {}); }   // crew place key → { t, why, who }
function termLen(key) { const T = D.trf.npc.terms, r = trfRand(key + ':len'); const y = r() < T.longChance ? T.long[0] + r() * (T.long[1] - T.long[0]) : T.normal[0] + r() * (T.normal[1] - T.normal[0]); return Math.round(y * YR); }
function slotAt(sid, i, t) {   // who holds crew place i on ship sid at time t: { g, key, cid, start, end }
  const base = sid + ':c' + i, FE = forcedEnds(); let g = 0, start = -Math.floor(trfRand(base + ':ph')() * termLen(base));   // the first crews are part-way through their time
  for (let n = 0; n < 400; n++) { const key = g ? base + 'g' + g : base, nat = start + termLen(key), fe = FE[key], end = fe && fe.t < nat ? Math.max(start + 1, fe.t) : nat;
    if (t < end) return { g, key, cid: g ? 'c' + i + 'g' + g : 'c' + i, start, end }; start = end; g++; }
  return { g, key: base + 'g' + g, cid: 'c' + i + 'g' + g, start, end: Infinity };
}
function slotHist(sid, i, g) {   // the stint of generation g in place i
  const base = sid + ':c' + i, FE = forcedEnds(); let start = -Math.floor(trfRand(base + ':ph')() * termLen(base));
  for (let k = 0; k <= g; k++) { const key = k ? base + 'g' + k : base, nat = start + termLen(key), fe = FE[key], end = fe && fe.t < nat ? Math.max(start + 1, fe.t) : nat; if (k === g) return { key, cid: k ? 'c' + i + 'g' + k : 'c' + i, start, end, forced: fe && fe.t < nat ? fe : null }; start = end; }
}
function whyLeft(f, h, person) {   // the story of how someone left their ship (the same in every game unless something forced it)
  if (h.forced) return { k: h.forced.why, who: h.forced.who };
  const r = trfRand(h.key + ':why'), age = (person.ageAtSleep || 30) + Math.max(0, (h.end - Math.max(h.start, 0))) / YR + Math.max(0, -h.start) / YR, x = r();
  if (age >= 68 && x < 0.5) return { k: 'died' }; if (age >= 58) return { k: 'retired' };
  const s = f.ship && shipById(f.ship.replace(/e\d+$/, '')), vs = s ? s.stops.filter(Boolean).flatMap(id => D.vlg ? villagesIn(id) : []).filter(v => v.pid === f.pid || v.kind === 'trading_post') : [];
  if (vs.length && x < 0.45) return { k: 'settled', v: vs[Math.floor(r() * vs.length)].id }; if (x < 0.75) return { k: 'shipped' }; return { k: 'moved' };
}
function shipFates() { return S.shipFate || (S.shipFate = {}); }   // raid id → { s, k: 'ok'|'repair'|'taken'|'wreck'|'lost', from, until }
function fateOf(sid, t) { let era = 0, now = null; for (const id in shipFates()) { const x = S.shipFate[id]; if (x.s !== sid || x.k === 'ok') continue; if (x.k === 'lost' && t >= x.until) era++; else if (t >= x.from && t < x.until) now = x; } return { era, now }; }
function eraName(s, era) { if (!era) return s.name; const T = D.trf, r = trfRand(s.id + ':e' + era); return 'the ' + T.names.first[Math.floor(r() * T.names.first.length)] + ' ' + T.names.second[Math.floor(r() * T.names.second.length)]; }
function setFate(raid, sid, k, days) { const F = shipFates(), was = F[raid]; if (was && (was.k === 'ok' || was.from <= S.t && was.k !== 'wreck')) return; F[raid] = { s: sid, k, from: S.t, until: S.t + Math.round(days * DAY) }; }
function raidOutcome(d) {   // nobody stopped it: what happened, the same in every game
  const R = D.trf.npc.raids.outcomes, r = trfRand(d.id + ':out'), x = r(), sid = d.ship && d.ship.replace(/e\d+$/, '');
  if (x < R.helped) { if (sid) setFate(d.id, sid, 'repair', R.repairDays[0] + r() * (R.repairDays[1] - R.repairDays[0])); return 'helped'; }
  if (x < R.helped + R.taken) { if (sid) setFate(d.id, sid, 'taken', R.takenDays[0] + r() * (R.takenDays[1] - R.takenDays[0])); return 'taken'; }
  if (x < R.helped + R.taken + R.wrecked) { if (sid) setFate(d.id, sid, 'wreck', D.trf.npc.raids.survivorDays + R.repairDays[1]); return 'wreck'; }
  if (sid) { setFate(d.id, sid, 'lost', R.lostDays); for (let i = 0; i < (d.crew || 3); i++) { const h = slotAt(d.ship, i, S.t); endPlace(h.key, S.t, 'lost'); } } return 'lost';
}
function endPlace(key, t, why, who) { const FE = forcedEnds(), was = FE[key]; if (was && was.t <= t) return false; FE[key] = { t, why, who: who || null }; return true; }
function wreckExpires(w) {   // nobody from the fleet came: others picked some up
  const R = D.trf.npc.raids.outcomes, r = trfRand(w.id + ':after'); let lost = 0; for (let i = 0; i < (w.crew || w.n); i++) if (r() >= R.pickedUp) { const h = slotAt(w.ship || w.id, i, w.at); if (endPlace(h.key, w.until, 'raid')) lost++; }
  return lost;
}
const WHY = { died: 'passed away', retired: 'retired', settled: 'settled at ', shipped: 'signed on with another ship', moved: 'moved on to a new life', lost: 'was lost with the ship', raid: 'didn’t survive the raid', joined: 'joined the crew of the ' };
function crewChangesDay() {   // our crew hear when someone they know left their ship
  if (!NPC()) return; S.npcGone = S.npcGone || {}; const seen = new Set();
  for (const id of S.order) { const p = P(id); if (!p || p.state !== 'active' || !p.contacts) continue;
    for (const gid of Object.keys(p.contacts)) { const m = /^G:npc:([^:]+):c(\d+)(?:g(\d+))?$/.exec(gid); if (!m || S.npcGone[gid]) continue; const sid = m[1], i = +m[2], g = +(m[3] || 0), s = shipById(sid.replace(/e\d+$/, '')); if (!s) continue;
      const h = slotHist(sid, i, g); if (!h || h.end > S.t) continue; const c = p.contacts[gid], f = { ship: sid, pid: s.pid }, person = seededPerson(s.pid, sid + ':' + h.cid) || { name: { first: '?', last: '' } }, w = whyLeft(f, h, person);
      if (!seen.has(gid)) { seen.add(gid); const v = w.k === 'settled' && villageById(w.v), txt = c.n + ' ' + (WHY[w.k] || 'moved on') + (w.k === 'settled' ? (v ? v.name : 'a village') : w.k === 'joined' ? String(w.who || 'another ship') : '') + ' (' + eraName(s, 0).replace(/^the /, 'the ') + ').';
        story(txt.charAt(0).toUpperCase() + txt.slice(1), [p.id], /died|lost|raid/.test(w.k) ? 'sad' : 'info'); log('📻 ' + txt, /died|lost|raid/.test(w.k) ? 'bad' : 'info'); }
      if (/died|lost|raid/.test(w.k) && (c.a >= 2 || c.r)) moodlet(p, 'Lost ' + c.n.split(' ')[0], c.r || c.a >= 6 ? -14 : -6, c.r ? 10 : 4);
      if (w.k === 'settled') { const v = villageById(w.v); if (v) { const ng = 'G:vil:' + v.id + ':s' + hstr(gid).toString(36); p.contacts[ng] = Object.assign({}, c, { s: v.name }); } }   // they can still be met, at the village
      if (p.farLove && p.farLove.id === gid) { if (/died|lost|raid/.test(w.k)) { story(fullName(p) + ' lost ' + c.n + '.', [p.id], 'sad'); delete p.farLove; } else if (w.k === 'settled') p.farLove.id = 'G:vil:' + w.v + ':s' + hstr(gid).toString(36); }
      S.npcGone[gid] = Math.floor(S.t / DAY); } }
  for (const k in S.npcGone) if (Math.floor(S.t / DAY) - S.npcGone[k] > 400) delete S.npcGone[k];
}
function settlersOf(v) {   // people who left a ship to settle at this village, and live there now
  if (!NPC() || !D.trf.npc.terms) return []; const out = [], sy = sysOf(v.sys); if (!sy) return out;
  for (const o of S.map.systems) { if (!sameGal(o, sy) || Math.hypot(o.x - sy.x, o.y - sy.y) > D.trf.rules.reach) continue;
    for (const s of rosterOf(o)) { if (!s.stops.includes(v.sys)) continue; for (let i = 0; i < Math.min(D.trf.npc.maxShown, s.crew); i++) { const cur = slotAt(s.id, i, S.t);
      for (let g = Math.max(0, cur.g - 3); g < cur.g; g++) { const h = slotHist(s.id, i, g), person = seededPerson(s.pid, s.id + ':' + h.cid); if (!person) continue; const w = whyLeft({ ship: s.id, pid: s.pid }, h, person);
        if (w.k === 'settled' && w.v === v.id && S.t - h.end < 15 * YR) out.push({ id: 's' + hstr('G:npc:' + s.id + ':' + h.cid).toString(36), person, from: s.name }); } } } }
  return out.slice(-3);
}
function npcLifeInfo() {   // what we share: crew places that ended in our game (joined us, lost in raids we saw) and NPCs our crew married or got engaged to
  const e = Object.entries(forcedEnds()).slice(-40).map(([k, x]) => [k, x.t, x.why, x.who || '']);
  const m = []; for (const id of S.order) { const p = P(id); const fl = p && p.state === 'active' && p.farLove; if (fl && /^G:npc:/.test(fl.id) && (fl.married || fl.engaged != null)) m.push([fl.id.slice(6), fl.married ? 'm' : 'e', fullName(p), bareShip(S.shipName), fl.since || 0]); }
  const fx = Object.entries(shipFates()).slice(-30).map(([r, x]) => [r, x.s, x.k, x.from, x.until]);
  return { e, m: m.slice(0, 20), fx };
}
function sharedNpcLife() {
  const F = S.fh; if (!F || !F.joined || !NPC()) return; S.npcLife = S.npcLife || {};
  for (const mb of F.members || []) { if (mb.id === F.id || mb.status !== 'active' || !mb.info || !mb.info.nl) continue; const L = mb.info.nl, who = bareShip(mb.ship);
    for (const x of (Array.isArray(L.fx) ? L.fx : []).slice(0, 30)) { const [r, s, k, from, until] = x; const was = shipFates()[r]; if (!was || k === 'ok' || (was.k !== 'ok' && +from < was.from)) S.shipFate[r] = { s: String(s), k: String(k), from: +from, until: +until }; }
    for (const x of (Array.isArray(L.e) ? L.e : []).slice(0, 40)) { const [k, t, why, wh] = x, mine = forcedEnds()[k];
      if (mine && mine.t <= +t) continue; forcedEnds()[k] = { t: +t, why: String(why), who: String(wh || who) };
      if (mine && mine.why === 'joined') { const p = S.order.map(P).find(q => q && q.npcKey === k && q.state === 'active'); if (p) { p.state = 'departed'; p.duty = null; p.cause = 'had already joined the ' + (wh || who); log(fullName(p) + ' had already joined the ' + (wh || who) + ' before coming to us. They’ve gone to them.', 'info'); } } }
    for (const x of (Array.isArray(L.m) ? L.m : []).slice(0, 20)) { const [key, kind, name, ship, since] = x, cur = S.npcLife[key]; if (cur && cur.since <= +since) continue; S.npcLife[key] = { kind, name: String(name).slice(0, 60), ship: String(ship).slice(0, 40), since: +since };
      for (const p of S.order.map(P)) if (p && p.farLove && p.farLove.id === 'G:npc:' + key && !p.farLove.married && (p.farLove.since || 0) > +since) { log(p.farLove.name + ' was already promised to ' + name + ' of the ' + ship + '. ' + fullName(p) + ' is heartbroken.', 'bad'); moodlet(p, 'Heartbroken', -12, 5); delete p.farLove; } } }
}
function npcTaken(key) { const x = (S.npcLife || {})[key]; return x ? (x.kind === 'm' ? 'married to ' : 'engaged to ') + x.name + ' of the ' + x.ship : ''; }
/* ---------- v0.111: rescues are real missions. Answering a call (or a wreck) plans a sortie: which craft, who flies, a guard team, or the
   Gale herself when the fight is in our system. Raiders take a set number of hours to finish a ship; our craft fly there in game time;
   the fight is settled when they arrive, from what actually went. Late, and the ship's already a wreck: the team pulls out survivors
   if there's room. Survivors fly home aboard and then choose: join us or go home. ---------- */
const SR = () => D.trf.npc.raids.sortie;
function sortieTarget(o) { if (o.kind === 'rescue') { const w = (S.wrecks || []).find(x => x.id === o.target); return w ? { w, sys: w.sys, end: w.until } : null; }
  const d = (S.distress || []).find(x => x.id === o.target); return d ? { d, sys: d.sys, end: d.until } : null; }
function sortiePlan(o) {   // o: { kind: 'fight'|'rescue', target, craft: [ids], crew: [ids], hire, gale }
  const T = sortieTarget(o); if (!T) return null; const R = SR(), here = T.sys === locSys(), cs = (o.craft || []).map(id => S.fleet.find(q => q.id === id)).filter(Boolean), parts = [];
  let hours = 0, fuel = 0, power = 0, seats = 0;
  if (o.gale) { hours = Math.max(hours, R.galeHours); const g = myGuns(); if (g) parts.push(['our guns', g]); power += g; const gd = groupDefense(); if (gd.bonus) { parts.push([gd.who.join(', ') || 'docked friends', gd.bonus]); power += gd.bonus; } seats += 99; }
  for (const c of cs) { const st = craftStats(c); let h = R.inSystemHours, f = 1; if (!here) { const out = runLeg(c, galeSys(), T.sys), back = runLeg(c, T.sys, galeSys()); if (!out || !back) return null; h = out.days * 24; f = out.fuel + back.fuel; c._back = back.days * 24; } else c._back = R.inSystemHours;
    hours = Math.max(hours, h); fuel += f; const p = Math.round((st.defense || 0) * 2 + (st.armor || 0)); if (p) parts.push(['the ' + c.name, p]); power += p; seats += st.seats || 0; }
  const crew = (o.crew || []).map(P).filter(Boolean); seats -= crew.length; const cp = Math.round(crew.reduce((a, p) => a + ((p.skills || {}).marksmanship || 0) + ((p.skills || {}).piloting || 0), 0) * R.skillPower); if (cp) { parts.push(['the crew’s gunnery and flying', cp]); power += cp; }
  if (o.hire != null && LSE()) { const tp = teamGuardPower(o.hire); if (tp) { const l = leaseById(o.hire), c = l && leaseCo(l.co); parts.push([c ? c.name : 'the team', tp]); power += tp; } }
  const arrive = S.t + Math.round(hours * 60), str = T.d ? T.d.str : 0, odds = T.d ? (power ? Math.max(D.trf.npc.raids.minOdds, Math.min(D.trf.npc.raids.maxOdds, power / (power + str))) : 0) : 1;
  return { here, hours: Math.round(hours * 10) / 10, fuel, power, parts, odds, arrive, inTime: arrive < T.end, seats: Math.max(0, seats), survivors: T.w ? T.w.n : 0, end: T.end };
}
function canSortie(o) {
  if (!NPC()) return 'Not available.'; const T = sortieTarget(o); if (!T) return o.kind === 'rescue' ? 'Nothing left to rescue.' : 'That call has ended.'; if ((T.d || T.w).sortie) return 'Help is already on its way.';
  const here = T.sys === locSys(); if (o.gale && !here) return 'The Gale can only go when it’s in our own system.'; if (o.gale && S.map.trip && !S.station) return 'Not while we’re between stars.';
  const cs = (o.craft || []).map(id => S.fleet.find(q => q.id === id)); if (!cs.length && !o.gale) return 'Pick at least one craft' + (here ? ', or take the Gale.' : '.');
  for (const c of cs) { if (!c) return 'Pick a craft.'; const w = craftReady(c); if (w) return w; if (!craftStats(c).cockpit) return 'The ' + c.name + ' has no cockpit.'; if (!here && !craftStats(c).jump) return 'The ' + c.name + ' can’t jump to another system.'; if ((c.cond || 100) < 30) return 'The ' + c.name + ' is too damaged to fly.'; }
  const crew = (o.crew || []).map(P); if (crew.some(p => !p || p.state !== 'active' || p.isCaptain)) return 'The crew must be awake and aboard (not the captain).'; if (cs.length && crew.length < cs.length * JR().minCrew) return 'Each craft needs someone to fly it.';
  const pl = sortiePlan(o); if (!pl) return 'No route there.'; if (pl.seats < 0) return 'Not enough seats for that crew.'; if (o.kind === 'rescue' && !o.gale && pl.seats < 1) return 'No room aboard for survivors.';
  if (S.res.fuel < pl.fuel) return 'Not enough fuel: ' + pl.fuel + ' needed.'; if (o.hire != null) { if (!LSE()) return 'Hired teams are switched off.'; const w = teamReady(o.hire, Math.round(pl.odds * 100), 'guard', null); if (w) return w; }
  return '';
}
function launchSortie(o) {
  const why = canSortie(o); if (why) return why; const R = SR(), T = sortieTarget(o), pl = sortiePlan(o), cs = (o.craft || []).map(id => S.fleet.find(q => q.id === id));
  S.res.fuel -= pl.fuel; S.sortieId = (S.sortieId || 0) + 1; const id = 'so' + S.sortieId;
  for (const pid of o.crew || []) { const p = P(pid); p.state = 'mission'; p.prevDuty = p.duty; p.duty = null; p.onRun = true; }
  for (const c of cs) c.status = 'sortie'; if (o.hire != null && LSE()) teamOut(o.hire, 'run:' + id);
  const back = Math.max(0, ...cs.map(c => c._back || 0)); S.sorties = S.sorties || [];
  S.sorties.push({ id, kind: o.kind, target: o.target, sys: T.sys, craft: cs.map(c => c.id), crew: (o.crew || []).slice(), hire: o.hire != null ? o.hire : null, gale: !!o.gale, out: S.t, arr: pl.arrive, backHours: o.gale && !cs.length ? 0 : back, seats: pl.seats, state: 'out', carry: [] });
  (T.d || T.w).sortie = id; let who = [o.gale ? 'the Gale' : null].concat(cs.map(c => 'the ' + c.name)).filter(Boolean).join(' and '), nm = (T.d || T.w).name.replace(/^the /, '');
  if (S.station) who = who.replace(/^the Gale/, S.station.name);
  log((o.kind === 'rescue' ? '🛟 ' : '🛡 ') + who.charAt(0).toUpperCase() + who.slice(1) + (cs.length > 1 || (o.gale && cs.length) ? ' are' : ' is') + ' on the way to ' + (o.kind === 'rescue' ? 'the wreck of the ' : 'help the ') + nm + ': about ' + (pl.hours >= 36 ? Math.round(pl.hours / 24) + ' days' : Math.max(1, Math.round(pl.hours)) + ' hours') + '.' + (pl.inTime ? '' : ' They may be too late.'), 'info');
  return '';
}
function fillSortie(o) {   // v0.166: Fill the team for the craft already picked (or the usual pick if none)
  if (!o.craft || !o.craft.length) { const a = autoSortie(o.kind, o.target); return { craft: a.craft, crew: a.crew }; }
  const seats = o.craft.map(id => S.fleet.find(c => String(c.id) === String(id))).filter(Boolean).reduce((n, c) => n + Math.max(1, craftStats(c).seats || 1), 0);
  const ppl = awake().filter(p => p.state === 'active' && !p.isCaptain).sort((a, b) => (((b.skills || {}).marksmanship || 0) + ((b.skills || {}).piloting || 0) + ((b.skills || {}).medicine || 0) * (o.kind === 'rescue' ? 1 : 0)) - (((a.skills || {}).marksmanship || 0) + ((a.skills || {}).piloting || 0) + ((a.skills || {}).medicine || 0) * (o.kind === 'rescue' ? 1 : 0)));
  return { craft: o.craft.slice(), crew: ppl.slice(0, seats).map(p => p.id) }; }
function autoSortie(kind, target) {   // "send what's ready": the Gale if it's here; otherwise ready craft with the best flyers and gunners, and a free guard team
  const T = sortieTarget({ kind, target }); if (!T) return { kind, target, craft: [], crew: [] }; const here = T.sys === locSys(), R = SR();
  const o = { kind, target, craft: [], crew: [], hire: null, gale: here && (kind === 'rescue' || myGuns() > 0) };
  if (!o.gale) { const cs = S.fleet.filter(c => craftReady(c) === '' && craftStats(c).cockpit && (here || craftStats(c).jump) && (c.cond || 100) >= 30).sort((a, b) => kind === 'rescue' ? craftStats(b).seats - craftStats(a).seats : (craftStats(b).defense * 2 + craftStats(b).armor) - (craftStats(a).defense * 2 + craftStats(a).armor)).slice(0, kind === 'rescue' ? 1 : R.autoCraft);
    const ppl = awake().filter(p => p.state === 'active' && !p.isCaptain).sort((a, b) => (((b.skills || {}).marksmanship || 0) + ((b.skills || {}).piloting || 0)) - (((a.skills || {}).marksmanship || 0) + ((a.skills || {}).piloting || 0)));
    for (const c of cs) { const need = kind === 'rescue' ? JR().minCrew : Math.min(Math.max(JR().minCrew, (craftStats(c).seats || 1) - 1), 2); const take = ppl.splice(0, need); if (take.length < JR().minCrew) break; o.craft.push(c.id); o.crew.push(...take.map(p => p.id)); }
    if (kind === 'fight' && LSE()) { const t = hireTeams().find(l => teamReady(l.id, null, 'guard', null) === ''); if (t) o.hire = t.id; } }
  return o;
}
function sortieOut(o) { return (S.sorties || []).find(s => s.target === o) || null; }
function sortiesStep() {   // hourly
  for (const s of (S.sorties || []).slice()) { if (s.state === 'out' && S.t >= s.arr) sortieArrive(s); if (s.state === 'back' && S.t >= s.home) sortieHome(s); }
}
function sortieArrive(s) {
  const R = SR(), raid = D.trf.npc.raids, cs = s.craft.map(id => S.fleet.find(q => q.id === id)).filter(Boolean), d = (S.distress || []).find(x => x.id === s.target), w = (S.wrecks || []).find(x => x.id === s.target && S.t < x.until);
  s.state = 'back'; s.home = S.t + Math.round((s.backHours || 0) * 60);
  if (s.kind === 'fight' && d && S.t < d.until) {   // in time: the fight, from what actually went
    const pl = sortiePlan({ kind: 'fight', target: d.id, craft: [], crew: s.crew, hire: s.hire, gale: s.gale }) || { power: 0 }; let power = pl.power; for (const c of cs) power += Math.round((craftStats(c).defense || 0) * 2 + (craftStats(c).armor || 0)) * Math.max(0.4, (c.cond || 100) / 100);
    const odds = power ? Math.max(raid.minOdds, Math.min(raid.maxOdds, power / (power + d.str))) : 0, win = rand() < odds, nm = d.name.replace(/^the /, '');
    S.distress.splice(S.distress.indexOf(d), 1); S.raidDone[d.id] = Math.floor(S.t / DAY); s.result = win ? 'won' : 'lost';
    if (win) { shipFates()[d.id] = { s: (d.ship || '').replace(/e\d+$/, ''), k: 'ok', from: S.t, until: S.t }; const pay = Math.round((raid.reward[0] + rand() * (raid.reward[1] - raid.reward[0])) * (econ().price || 1)); econ().treasury += pay;
      if (S.peoples[d.pid]) S.peoples[d.pid].attitude = Math.min(100, (S.peoples[d.pid].attitude || 0) + raid.gratitude); log('🛡 We drove the raiders off the ' + nm + '. Their people are grateful, and their captain sent ' + pay + ' credits.', 'good'); }
    else { const hurt = []; for (const c of cs) c.cond = Math.max(5, (c.cond || 100) - Math.round(R.damage[0] + rand() * (R.damage[1] - R.damage[0])));
      const atRisk = s.crew.map(P).filter(Boolean).concat(s.gale ? awake().filter(p => !p.isCaptain) : []); for (const p of atRisk) if (rand() < R.hurtChance / (s.gale ? 4 : 1)) { p.health = Math.max(5, p.health - R.hurt); hurt.push(p.name.first); }
      if (d.ship) setFate(d.id, d.ship.replace(/e\d+$/, ''), 'wreck', 20); toWreck(d); log('✖ We couldn’t stop the raiders. The ' + nm + ' is a wreck' + (cs.length ? '; ' + cs.map(c => 'the ' + c.name).join(' and ') + ' took damage' : '') + (hurt.length ? '; ' + hurt.join(', ') + ' hurt' : '') + '.', 'bad'); }
    if (s.hire != null) guardDone(s.hire, win ? 0 : 1); s.hire = null; return; }
  const wk = w || (S.wrecks || []).find(x => x.id === s.target && S.t < x.until);
  if (wk && (s.seats > 0 || s.gale)) {   // a wreck (late for the fight, or a rescue): bring out who we can carry
    const aboard = crewOf({ ship: wk.ship || wk.id, pid: wk.pid, crew: wk.crew || wk.n }), take = s.gale ? wk.n : Math.min(wk.n, s.seats), out = [];
    for (let i = 0; i < take; i++) { const k = wk.crew ? (wk.crew - wk.n) + i : i, a = aboard[k] || aboard[i]; const p = a ? JSON.parse(JSON.stringify(a.person)) : makeVolunteer(wk.pid); if (a) p.npcKey = a.key; s.carry.push({ id: wk.id + ':' + k, person: p, pid: wk.pid, ship: wk.name, wants: rand() < raid.joinRoll, at: S.t }); out.push(fullName(p)); }
    wk.n -= take; if (wk.n <= 0) { S.wrecks.splice(S.wrecks.indexOf(wk), 1); S.raidDone[wk.id] = Math.floor(S.t / DAY); const F0 = shipFates()[wk.id]; if (F0) F0.k = 'repair'; } else delete wk.sortie;
    if (S.peoples[wk.pid]) S.peoples[wk.pid].attitude = Math.min(100, (S.peoples[wk.pid].attitude || 0) + raid.gratitude);
    log('🛟 We pulled ' + take + ' survivor' + (take > 1 ? 's' : '') + ' out of the wreck of the ' + wk.name.replace(/^the /, '') + ': ' + out.join(', ') + '.' + (wk.n > 0 ? ' ' + wk.n + ' still wait for another trip.' : '') + (s.home > S.t ? ' On their way to us.' : ''), 'good'); s.result = 'rescued';
    return; }
  s.result = 'late'; const fate = Object.values(shipFates()).length ? shipFates()[s.target] : null;
  log('We got there too late: ' + (fate && fate.k === 'taken' ? 'raiders had taken the ship.' : fate && fate.k === 'lost' ? 'the ship was lost.' : 'another ship had already helped them.') + ' Heading home.', 'info');
  if (s.hire != null) { guardDone(s.hire, 0); s.hire = null; }
}
function sortieHome(s) {
  if (s.diverted) { const r = flightObj(s.diverted); for (const id of s.craft) { const c = S.fleet.find(q => q.id === id); if (c && c.status === 'sortie') c.status = r ? (isFr(s.diverted) ? 'freight' : 'run') : 'docked'; } if (s.carry.length) { S.rescued = (S.rescued || []).concat(s.carry); log('🛟 ' + s.carry.length + ' rescued ' + (s.carry.length > 1 ? 'people are' : 'person is') + ' riding with the run. Comms: each can join us or go home.', 'good'); } S.sorties.splice(S.sorties.indexOf(s), 1); return; }   // v0.123: a run that turned aside carries on
  for (const id of s.crew) { const p = P(id); if (p && p.state === 'mission') { p.state = 'active'; p.duty = p.prevDuty || null; p.onRun = false; } }
  for (const id of s.craft) { const c = S.fleet.find(q => q.id === id); if (c && c.status === 'sortie') c.status = 'docked'; }
  if (s.hire != null) { guardDone(s.hire, 0); s.hire = null; }
  if (s.carry.length) { S.rescued = (S.rescued || []).concat(s.carry); log('🛟 ' + s.carry.length + ' rescued ' + (s.carry.length > 1 ? 'people are' : 'person is') + ' aboard. Comms: each can join us or go home.', 'good'); }
  S.sorties.splice(S.sorties.indexOf(s), 1);
}
function metInfo() {   // shared with the fleet so friendships exist on both sides
  const out = []; for (const id of S.order) { const p = P(id); if (!p || !p.contacts) continue;
    for (const gid in p.contacts) { const c = p.contacts[gid], m = /^G:([^:]+):(.+)$/.exec(gid); if (!m || /^(st|pub|ten|tm)/.test(m[1])) continue; out.push({ p: p.id, pn: fullName(p), s: m[1], g: m[2], a: c.a, f: c.f, r: c.r || 0, lv: p.farLove && p.farLove.id === gid ? (p.farLove.married ? 'm' : p.farLove.engaged != null ? 'e' : 'l') : undefined }); } }
  return out.sort((x, y) => (y.f + Math.abs(y.a)) - (x.f + Math.abs(x.a))).slice(0, 60);
}
function sharedMet() {
  const F = fleetState(); if (!F || !F.joined) return;
  for (const m of F.members || []) { if (m.id === F.id || !m.info || !Array.isArray(m.info.met)) continue;
    for (const e of m.info.met.slice(0, 60)) { if (e.s !== F.id) continue; const p = P(e.g); if (!p || p.state === 'dead') continue; const gid = 'G:' + m.id + ':' + e.p;
      p.contacts = p.contacts || {}; const c = p.contacts[gid] || (p.contacts[gid] = { n: String(e.pn || '?').slice(0, 60), s: bareShip(m.ship), a: 0, f: 0, r: 0, t: S.t });
      c.a = Math.max(c.a, Math.round((+e.a || 0) * 0.9)); c.f = Math.max(c.f, Math.round(+e.f || 0)); c.r = Math.max(c.r || 0, Math.round((+e.r || 0) * 0.8)); trimContacts(p);
      if (e.lv && M2() && (!p.farLove || p.farLove.id === gid)) { const was = p.farLove || {}; p.farLove = Object.assign({ id: gid, name: c.n, ship: c.s, since: Math.floor(S.t / DAY) }, was, { married: was.married || e.lv === 'm' }); if (e.lv === 'e' && !p.farLove.married && p.farLove.engaged == null) p.farLove.engaged = Math.floor(S.t / DAY) + 3; if (p.farLove.married) delete p.farLove.engaged; } } }
}
function fleetApply() {
  const F = fleetState(), seen = {}; let added = 0;
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || !m.info) continue; const i = m.info;
    if (i.seed != null && isFinite(Number(i.seed)) && fleetBranch(m.id, i.seed, m.ship)) { added++; log('A portal opened in orbit of ' + D.cluster.home.name + ': it leads to the ' + bareShip(m.ship) + '’s galaxy.', 'good'); }
    if (i.seed != null && isFinite(Number(i.seed))) fleetBranchPeoples(brCode(m.id), i.seed);   // v0.67.1: also fills in galaxies added before peoples came along
    const who = bareShip(m.ship);   // v0.79.1: remember who charted it; systems with their colonies count as charted
    for (const g of Array.isArray(i.vis) ? i.vis.slice(0, 200) : []) { const id = lidOf(String(g)); if (sysOf(id) && !seen[id]) seen[id] = who; }
    for (const c of Array.isArray(i.cols) ? i.cols.slice(0, 40) : []) { const id = lidOf(String(c.s || '')); if (sysOf(id) && !seen[id]) seen[id] = who; } }
  F.seen = seen; nameSwapOnce(); sharedTrails(); sharedMet(); try { sharedVillages(); sharedRaids(); sharedNpcLife(); } catch (e) {} try { sharedLifeEvents(); sharedIncidents(); } catch (e) {} return added;
}
/* friends' ships and colonies, placed on our map */
function fleetMarks() {
  const F = S.fh, out = []; if (!F || !F.joined) return out;
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || !m.info) continue; const i = m.info, ship = bareShip(m.ship);
    if (i.loc && i.loc.s) { const at = lidOf(String(i.loc.s)), to = i.loc.to ? lidOf(String(i.loc.to)) : null; const pl = i.loc.p ? lidOf(String(i.loc.p)) : null; if (sysOf(at)) out.push({ kind: 'ship', fid: m.id, ship, sys: at, planet: pl && planetById(pl) ? pl : null, to: to && sysOf(to) ? to : null, k: Number(i.loc.k) || 0, seen: m.seen }); }
    for (const c of Array.isArray(i.cols) ? i.cols.slice(0, 40) : []) { const sy = lidOf(String(c.s || '')), pl = lidOf(String(c.p || '')); if (sysOf(sy)) out.push({ kind: 'colony', fid: m.id, ship, sys: sy, planet: planetById(pl) ? pl : null, name: String(c.n || 'a colony').slice(0, 40), pop: Number(c.pop) || 0 }); } }
  return out;
}
/* v0.68: a look-only copy of our ship for friends to view and walk: decks, rooms, hull and the crew who are up.
   Never includes the hub link or password. Loaded into a separate, frozen copy of the engine on their side. */
const SNAP_KEEP = ['leaveShip', 'id', 'name', 'state', 'duty', 'act', 'at', 'species', 'look', 'gender', 'ageY', 'ageAtSleep', 'bday', 'exposure', 'isCaptain', 'pet', 'dept', 'earthProfession', 'shift', 'health', 'morale', 'stats', 'skills', 'traits', 'needs'];
function shipSnapshot() {
  const o = JSON.parse(JSON.stringify(S)), up = working().concat(awake()).concat(S.order.map(P).filter(p => p && p.state === 'leave' && p.leaveShip)).filter((p, i, a) => a.indexOf(p) === i).slice(0, 48);   // v0.84: people on shore leave go too, so their hosts can show them
  o.people = {}; for (const p of up) { const q = {}; for (const k of SNAP_KEEP) if (p[k] !== undefined) q[k] = JSON.parse(JSON.stringify(p[k])); q.rel = {}; q.family = []; q.xp = {}; q.skills = q.skills || {}; q.stats = q.stats || {}; q.traits = q.traits || {}; o.people[p.id] = q; }
  o.order = up.map(p => p.id); o.genes = {}; o.prod = {}; o.papers = []; o.log = []; o.hazLog = []; o.stories = []; o.press = undefined;
  delete o.fh; delete o.undo; delete o.snaps;
  o.map = Object.assign({}, o.map, { systems: o.map.systems.filter(q => !q.br), trip: null, hop: null });
  o.snapOf = { ship: S.shipName, t: S.t, ver: VERSION };
  return o;
}
function snapKey() { return hstr(JSON.stringify([S.shipName, S.rooms.map(r => [r.type, r.x, r.y, r.deck, r.rot, (r.decor || []).length]), S.decks.map(d => [d.w, d.h, (d.hull || []).join(''), (d.cor || []).length]), (S.windows || []).length, S.hullParts || null])); }
/* v0.69: shared events. When fleet ships share a system, the one that's been there longest rolls its events and
   the rest of us get the same ones (how hard each ship is hit is still its own). ui.js picks the roller. */
function fleetEvFollow(x) { const F = fleetState(); F.evFollow = x && x.fid && x.sys ? { fid: String(x.fid), sys: String(x.sys) } : null; }
function fleetEventIn(e, ship) {
  const F = fleetState(); if (!EV() || !e || S.hazard || S.map.trip) return false;
  const key = String(e.from || '') + ':' + String(e.uid); F.evSeen = F.evSeen || []; if (F.evSeen.includes(key)) return false;
  const K = evKind(String(e.kind || '')); if (!K || K.where === 'trip') return false;
  F.evSeen.push(key); if (F.evSeen.length > 60) F.evSeen.splice(0, F.evSeen.length - 60);
  const h = spawnHazard(K.id, clamp(Number(e.lead) || 2, 0.5, 24)); if (!h) return false;
  h.fleet = bareShip(ship); log('📡 The ' + bareShip(ship) + '’s sensors see it too. Every ship in this system is in it together.', 'info');
  return true;
}
function fleetEvOut() {   // the event coming at us now, to share (never one we were given)
  const h = S.hazard; if (!h || h.fleet || S.map.trip) return null;
  return { uid: h.uid, kind: h.kind, sys: gidOf(S.map.here), lead: Math.max(0.5, Math.round((h.at - S.t) / 60 * 10) / 10) };
}
function fleetHzLog() { return (S.hazLog || []).slice(-4).map(e => ({ uid: e.uid, kind: e.kind, fx: e.fx || null, lines: (e.lines || []).slice(0, 6).map(x => String(x).slice(0, 200)), outcome: e.outcome || null })); }
/* v0.70: docking. Two fleet ships in the same system, each with a docking bay or an EVA airlock, can lock together:
   our crew use rooms of theirs we don't have, and can take shore leave aboard. ui.js decides when we're docked. */
const FDK = () => (D.fl && D.fl.dock) || null;
function canDockHere() { const K = FDK(); return !!(K && S.rooms.some(r => K.rooms.includes(r.type))); }
function fleetDockInfo() { const F = fleetState(); return { can: canDockHere(), allow: F.allowDock !== false, with: F.dock ? F.dock.fid : null, rooms: [...new Set(S.rooms.map(r => r.type))].slice(0, 60) }; }
function fleetCanDock(m) {   // m: a fleet member, as the hub reported them
  const K = FDK(); if (!K || !fleetOn()) return 'The fleet is switched off.';
  if (!m || m.status !== 'active') return 'That ship isn’t in the fleet.';
  if (S.map.trip) return 'Not while we’re travelling.';
  const i = m.info || {}, L = i.loc || {}; if (!L.s || L.to || lidOf(String(L.s)) !== S.map.here) return 'They have to be in this system, not travelling.';
  if (!canDockHere()) return 'We need a docking bay or an EVA airlock.';
  const dk = i.dock || {}; if (!dk.can) return 'They need a docking bay or an EVA airlock.';
  if (dk.allow === false) return 'They don’t allow docking right now.';
  return '';
}
function fleetDock(x) {   // x: { fid, ship, rooms } or null to undock
  const F = fleetState(), was = F.dock;
  if (!x) { if (was) { F.dock = null; log('Undocked from the ' + was.ship + '.', 'info'); } return ''; }
  if (was && was.fid === x.fid) { was.rooms = (x.rooms || []).slice(0, 60); if (!S.map.trip) was.sys = S.map.here; return ''; }
  F.dock = { fid: String(x.fid), ship: bareShip(x.ship), sys: S.map.here, since: S.t, station: !!x.station, rooms: (x.rooms || []).filter(t => typeof t === 'string').slice(0, 60) };
  log('🔗 Docked with the ' + F.dock.ship + '. ' + (dockShared().length ? 'Our crew can use their ' + dockShared().map(t => (D.room[t] || { label: t }).label.toLowerCase()).join(', ') + '.' : 'They have nothing we don’t, but new faces are always welcome.'), 'good');
  return '';
}
function dockShared() { const F = S.fh, K = FDK(); if (!F || !F.dock || !K) return []; const mine = new Set(S.rooms.map(r => r.type)); return (F.dock.rooms || []).filter(t => K.share.includes(t) && !mine.has(t) && D.room[t]); }
function dockMood() { const F = S.fh, K = FDK(); if (!F || !F.dock || !K || F.dock.sys !== S.map.here || S.map.trip) return 0; return Math.min(K.cap + (F.dock.station ? (STN() || {}).dockMood || 0 : 0), K.newFaces + dockShared().length * K.perRoom + (F.dock.station ? (STN() || {}).dockMood || 0 : 0)); }
function fleetShoreLeave(ids) {
  const F = fleetState(), K = FDK(); if (!K || !F.dock) return 'Dock with a fleet ship first.';
  const ps = (ids || []).map(P).filter(p => p && p.state === 'active' && !p.isCaptain && !inBrig(p)); if (!ps.length) return 'Pick who goes.'; if (ps.length > K.leaveMax) return 'At most ' + K.leaveMax + ' at a time.';
  for (const p of ps) { p.state = 'leave'; p.leaveUntil = S.t + K.leaveDays * DAY; p.leaveAt = null; p.leaveShip = F.dock.ship; p.prevDuty = p.duty; }
  log(ps.length + ' crew crossed the airlock for ' + K.leaveDays + ' days of shore leave aboard the ' + F.dock.ship + '.', 'good'); return '';
}
/* v0.71: trades. The offer holds our side until they answer; when they take it, their side comes back as a payment
   our game accepts by itself. Offers can come from the ship or from one of our colonies, and can repeat (a route). */
function fleetTradeCheck(mail) {   // can we take this offer? (we pay what they want from our ship, or from the colony it's for)
  const pl = fleetParse(mail); if (!pl || !pl.trade) return 'Not a trade.';
  const why = giftShape(pl.gift) || giftShape(pl.trade.want); if (why) return why;
  const w = pl.trade.want, tc = pl.col ? colonyForMail(pl.col) : null; if (pl.col && !tc) return 'That colony isn’t ours any more.';
  if (tc) { if (w.kind !== 'res') return 'Colonies can only trade supplies.'; return (tc.res[w.res] || 0) < w.n ? tc.name + ' would need ' + w.n + ' ' + resLabel(w.res).toLowerCase() + ' (it has ' + Math.floor(tc.res[w.res] || 0) + ').' : ''; }
  if (w.kind === 'res' && (S.res[w.res] || 0) < w.n) return 'We’d need ' + w.n + ' ' + resLabel(w.res).toLowerCase() + ' (we have ' + Math.floor(S.res[w.res] || 0) + ').';
  if (w.kind === 'credits' && (!ECO() || econ().treasury < w.n)) return 'We’d need ' + credFmt(w.n) + ' in the treasury.';
  if (w.kind === 'embryos' && ((S.vault || {})[w.sp] || 0) < w.n) return 'We’d need ' + w.n + ' embryos of that kind.';
  return '';
}
function fleetTradePaid(mail) {   // their side of a trade we offered: straight into the store we offered from
  const F = fleetState(), pl = fleetParse(mail); if (!pl || !pl.pay || !F.owed || !F.owed[pl.pay]) return 'Not ours.';
  const o = F.owed[pl.pay], why = giftShape(pl.gift); if (why) return why;
  const g = Object.assign({}, pl.gift, o.src && pl.gift.kind === 'res' && giftStore({ src: o.src }) ? { src: o.src } : {});
  delete F.owed[pl.pay]; putGift(g);
  log('⚖ Trade complete with the ' + o.toName + ': ' + giftText(pl.gift) + ' arrived' + (g.src ? ' at ' + giftStore(g).name : '') + '.', 'good'); return '';
}
/* ---------- space stations (v0.72): a station is its own game, in its own engine, built like a ship.
   makeStation turns a fresh game into the round shell; ui.js stores it (the fleet's Sheet, or our own save) and
   swaps the interface over to it when someone takes the helm. ---------- */
const STN = () => (D.fl && D.fl.station) || null;
function makeStation(o) {
  const K = STN(); if (!K) return 'Stations aren’t available.';
  const n = K.size, c = (n - 1) / 2, dist = (x, y) => Math.hypot(x - c, y - c);
  S.station = { id: String(o.id), name: String(o.name || 'Station').slice(0, 40), founder: String(o.founder || '').slice(0, 60), made: Date.now(), hist: [], by: String(o.founder || ''), code: o.code || null };
  S.shipName = S.station.name;
  // nobody aboard yet but the station master (a steward the station's systems answer to)
  const cap = S.people[S.captain]; S.people = {}; S.order = []; if (cap) { cap.name = { first: 'Station', last: 'Master' }; cap.stats = cap.stats || {}; for (const st of D.stats) if (cap.stats[st.id] == null) cap.stats[st.id] = 3; S.people[cap.id] = cap; S.order = [cap.id]; }
  S.act = Math.max(S.act || 1, ...Object.values(D.room).map(r => r.unlockAct || 1));   // a station can build anything the fleet knows
  S.heir = null; S.missions = []; S.colonies = []; S.vault = {}; S.herds = []; S.fauna = {}; S.genes = {};
  // the round shell: an open hub, a sealed outer ring to open as you grow
  S.decks = K.decks.map((name, i) => { const dk = { w: n, h: n, name, hull: new Array(n * n).fill(0), corr: new Array(n * n).fill(0), level: i === 0 ? 0 : i === 1 ? -1 : 1 };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = dist(x, y); if (r <= K.hullRadius) dk.hull[y * n + x] = i === 0 && r <= K.openRadius ? 1 : 2; } return dk; });
  S.rooms = []; S.shafts = []; S.windows = []; S.parts = []; S.stowed = { window: 0, parts: {} };
  // where it sits: the founder's map, at their system
  if (o.map) { S.map = JSON.parse(JSON.stringify(o.map)); S.map.trip = null; S.map.hop = null; S.map.here = o.sys || S.map.here; S.map.at = o.planet || null; if (!S.map.visited.includes(S.map.here)) S.map.visited.push(S.map.here); }
  if (o.peoples) S.peoples = JSON.parse(JSON.stringify(o.peoples));
  for (const k in S.res) S.res[k] = Math.max(S.res[k], 99999);   // paid for by the founding; set to the package below
  const dk0 = S.decks[0], ring = [];   // (the spokes below open more of the hub deck)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = dist(x, y); if (dk0.hull[y * n + x] === 1 && Math.abs(r - 3.5) < 0.6) ring.push([x, y]); }
  const near = (tx, ty, type, opt) => { const spots = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) spots.push([x, y, Math.hypot(x - tx, y - ty)]); spots.sort((a, b) => a[2] - b[2]);
    for (const [x, y] of spots.slice(0, 260)) { if (CORE.includes(type)) { const cells = placeCells(type, x, y, opt); if (!fits(cells, 0)) { addRoom(type, cells, true, 'standard', 0, 'standard', 0); return true; } continue; }
      if (canBuild(type, x, y, opt || {}) === '') { build(type, x, y, opt || {}); return true; } } return false; };
  // six docking arms: open spokes out to the rim, an airlock at the end of each
  const portAt = []; for (let k = 0; k < K.ports; k++) { const a = (k + 0.5) / K.ports * Math.PI * 2; let last = null;
    for (let r = K.openRadius - 1; r <= K.hullRadius; r += 0.35) { const x = Math.round(c + Math.cos(a) * r), y = Math.round(c + Math.sin(a) * r); if (dist(x, y) > K.hullRadius) break; if (last && x !== last[0] && y !== last[1]) dk0.hull[last[1] * n + x] = 1; dk0.hull[y * n + x] = 1; last = [x, y]; }
    if (last) portAt.push(last); }
  near(c, c, 'lift', { deck: 0 });
  const tpl = K.template.filter(t => t !== 'lift'), spokes = tpl.length;
  tpl.forEach((t, i) => { const a = i / spokes * Math.PI * 2; near(c + Math.cos(a) * 6.5, c + Math.sin(a) * 6.5, t, { deck: 0 }); });
  for (const [px, py] of portAt) near(px, py, 'eva_airlock', { deck: 0 });
  // join every room to the lift with corridor (shortest way through open floor)
  const lift = S.rooms.find(r => r.type === 'lift'), free = (x, y) => x >= 0 && y >= 0 && x < n && y < n && dk0.hull[y * n + x] === 1 && !roomAt(x, y, 0);
  const goal = new Set(lift ? lift.cells.flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]).map(([x, y]) => x + ',' + y) : []);
  for (const r of S.rooms) { if (r === lift) continue; const start = r.cells.flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]).filter(([x, y]) => free(x, y));
    const prev = new Map(), q = []; for (const [x, y] of start) { prev.set(x + ',' + y, null); q.push([x, y]); } let hit = null;
    while (q.length && !hit) { const [x, y] = q.shift(); if (goal.has(x + ',' + y) || dk0.corr[y * n + x]) { hit = x + ',' + y; break; } for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = a + ',' + b; if (!prev.has(k) && free(a, b)) { prev.set(k, x + ',' + y); q.push([a, b]); } } }
    for (let k = hit; k; k = prev.get(k)) { const [x, y] = k.split(',').map(Number); setCorridor(x, y, true, 0); } }
  for (const r of S.rooms) { r.built = true; r.progress = 0; r.cond = 100; }
  relink();
  for (const k in S.res) S.res[k] = 0; Object.assign(S.res, K.package, { air: 100 });
  S.station.hist = []; S.log = []; log('🛰 ' + S.station.name + ' is open. Founded by ' + (S.station.founder || 'the fleet') + '. Its stores hold the founding package.', 'good');
  stationNote('founded the station', S.station.founder);
  return '';
}
/* ---------- v0.119: seed ships. Built at our docking bay, sent with a skeleton crew and sleepers to found a colony.
   A seed ship runs as its own game (like a station, but a real ship: Gale speed, no tenants). It can't grow. Once it founds
   a colony, the colony and its people hand over to the ship that sent it. ---------- */
const SEED = () => (D.fl && D.fl.seed) || null;
/* ---------- v0.168: headquarters ships for fronts and the company. Seed-ship sized, three layouts, and they grow like the Gale. ---------- */
const HQK = () => (D.fl && D.fl.hq) || null;
function vesselKind() { return S.hqShip ? (S.hqShip.org && S.hqShip.org.kind) || 'front' : S.station ? 'station' : S.seedShip ? 'seed' : 'ship'; }   // v0.169: which special rooms this vessel may build
function hqRoomCounts() { const o = {}; for (const r of S.rooms || []) if (r.built && D.room[r.type] && D.room[r.type].onlyOn) o[r.type] = (o[r.type] || 0) + 1; return o; }
function hqSyncRooms(org, counts) { const O = hqOrgOf(org); if (O) O.rooms = Object.assign({}, counts || {}); }   // the headquarters ship tells home what it has built
const orgRoom = (O, t, cap) => Math.min(cap, ((O && O.rooms) || {})[t] || 0);
function hqOrgOf(org) { if (!org) return null; if (org.kind === 'front') return frontById(org.id); if (org.kind === 'company') return S.company || null; return null; }
function hqCost(share, give) { const K = HQK(); if (!K) return null; const sh = clamp(+share || 0, 0, 1), m = give ? K.giveMul : 1, out = {};
  out.credits = Math.round(K.cost.credits * sh * m); for (const k in K.cost) if (k !== 'credits') out[k] = Math.round(K.cost[k] * (1 - sh) * m); return out; }
function hqGiveOptions() {   // ships we could hand over: big boarded prizes here, and seed ships that haven't founded a colony
  const out = []; for (const z of prizesHere()) if (z.big && z.boarded) out.push({ kind: 'prize', id: z.id, name: 'the ' + z.name, about: 'a ' + (z.cls || 'raider') + ' we boarded' });
  for (const e of S.seedShips || []) if (!e.founded && !e.lost && !e.converted) out.push({ kind: 'seed', id: e.id, name: 'the ' + e.name, about: 'a seed ship' + (e.alongside ? ' riding alongside' : '') });
  return out; }
function hqWhy(o) { const K = HQK(); if (!K) return 'Headquarters ships aren’t available.'; o = o || {}; const org = hqOrgOf(o.org);
  if (!org) return o.org && o.org.kind === 'company' ? 'We don’t have a company yet.' : 'Pick which front it’s for.'; if (org.ship) return (org.name || 'It') + ' already has a ship.';
  if (!K.layouts.some(l => l.id === o.layout)) return 'Pick a layout.'; if (!String(o.name || '').trim()) return 'Give the ship a name.'; if (S.map.trip) return 'Set it up where we are: not while travelling.';
  if (o.give && !hqGiveOptions().some(g => g.kind === o.give.kind && g.id === o.give.id)) return 'That ship isn’t ours to give any more.';
  const c = hqCost(o.share, !!o.give); if ((c.credits || 0) > econ().treasury) return 'That needs ' + c.credits + ' credits.'; for (const k in c) if (k !== 'credits' && (S.res[k] || 0) < c[k]) return 'That needs ' + c[k] + ' ' + k + ' (we have ' + Math.floor(S.res[k] || 0) + ').';
  return ''; }
function hqStart(o) {   // pays, takes the given ship, and returns the pack for the new ship's own game
  const why = hqWhy(o); if (why) return { error: why }; const K = HQK(), org = hqOrgOf(o.org), c = hqCost(o.share, !!o.give), id = 'hq' + S.seed.toString(36) + '_' + S.uid++;
  econ().treasury -= c.credits || 0; for (const k in c) if (k !== 'credits') S.res[k] -= c[k]; let res = {};
  if (o.give && o.give.kind === 'prize') { const z = prizeById(o.give.id); if (z) { if (!z.cargoTaken) res = Object.assign({}, z.cargo || {}); S.prizes = (S.prizes || []).filter(q => q !== z); } }
  if (o.give && o.give.kind === 'seed') { const e = (S.seedShips || []).find(x => x.id === o.give.id); if (e) e.converted = id; if (S.seedYard && S.seedYard.alongside === o.give.id) S.seedYard = null; }
  org.ship = id; const nm = String(o.name).trim().slice(0, 40), on = org.name || 'the company';
  log('🚀 ' + on + ' has a ship of its own: the ' + bareShip(nm) + ' (' + (K.layouts.find(l => l.id === o.layout) || {}).label + ')' + (o.give ? ', refitted from ' + (o.give.name || 'one of ours') : '') + '. Take its helm from 🚢 Vessels.', 'good');
  return { id, pack: { id, name: nm, org: { kind: o.org.kind, id: o.org.kind === 'company' ? 'company' : o.org.id, name: on }, layout: o.layout, owner: bareShip(S.shipName), res, map: JSON.parse(JSON.stringify(S.map)), peoples: JSON.parse(JSON.stringify(S.peoples || {})), t: S.t, act: S.act, uidBase: 3000000 + S.uid * 11, give: o.give || null } }; }
/* v0.169: crew for a headquarters ship: our own people cross over, willing prisoners join it, or a cartel sends hires */
function hqHere(sysOfShip) { return !S.map.trip && sysOfShip && sysOfShip === S.map.here; }
function hqSendWhy(ids, sysOfShip) { if (!hqHere(sysOfShip)) return 'Bring it to us first: it has to be in the same system, and we can’t be travelling.'; if (!ids || !ids.length) return 'Pick who goes.';
  for (const pid of ids) { const p = P(pid); if (!p || p.isCaptain || !['active', 'asleep'].includes(p.state)) return 'Only crew aboard (awake or asleep) can cross, and not the captain.'; if (S.heir === pid) return 'Not the heir.'; } return ''; }
function hqSendPeople(ids, hqId, hqName, sysOfShip) { const why = hqSendWhy(ids, sysOfShip); if (why) return { error: why }; const keep = new Set(ids), out = [];
  for (const pid of ids) { const p = P(pid), c = JSON.parse(JSON.stringify(p)); for (const k of FLEET_LOCAL) if (k !== 'colony') delete c[k];
    const rel = {}; for (const k in (c.rel || {})) if (keep.has(k)) rel[k] = c.rel[k]; c.rel = rel; c.family = (c.family || []).filter(f => f && keep.has(f.id));
    for (const k of ['parents', 'children']) if (c[k]) c[k] = c[k].filter(x => keep.has(x)); for (const k of ['partner', 'homeWith']) if (c[k] && !keep.has(c[k])) delete c[k];
    c.isCaptain = false; c.duty = null; c.wasState = p.state; out.push(c); p.state = 'departed'; p.duty = null; p.fleet = { status: 'hq', to: hqName, hq: hqId }; plog(p, 'Crossed over to the ' + hqName + '.'); }
  log('🚀 ' + ids.length + ' crossed over to the ' + hqName + '.', 'info'); return { people: out }; }
function hqCaptives(prIds, sysOfShip) {   // willing prisoners join the headquarters ship's crew instead of ours
  if (!hqHere(sysOfShip)) return { error: 'Bring it to us first: it has to be in the same system.' }; const out = [];
  for (const id of prIds || []) { const x = (S.prisoners || []).find(q => q.id === id); if (!x || x.mood !== 'willing' || !D.ppl[x.pid]) continue;
    const p = Object.assign(makeVolunteer(x.pid), { id: 'x' + S.uid++, name: x.name, pod: 'none', state: 'active', wasState: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 80, morale: 60, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), formerPrisoner: true });
    S.prisoners = S.prisoners.filter(q => q !== x); out.push(p); }
  if (!out.length) return { error: 'Nobody willing was picked.' }; log('⛓ ' + out.length + ' willing prisoner' + (out.length > 1 ? 's' : '') + ' signed on with our headquarters ship.', 'info'); return { people: out }; }
function hqHireWhy(n, sysOfShip) { const R = HQK(); if (!hqHere(sysOfShip)) return 'Hires come to the ship where it is: it has to be in our system.'; const c = factionsIn(S.map.here).find(x => x.f.type === 'cartel' || x.f.power === 'pirates'); if (!c) return 'No cartel works this system.';
  if (!(n > 0)) return 'How many?'; if (econ().treasury < n * R.hireCost) return 'They want ' + R.hireCost + ' credits a head (' + n * R.hireCost + ').'; return ''; }
function hqHire(n, sysOfShip) { const why = hqHireWhy(n, sysOfShip); if (why) return { error: why }; const R = HQK(), c = factionsIn(S.map.here).find(x => x.f.type === 'cartel' || x.f.power === 'pirates'), pids = Object.keys(D.ppl).filter(k => D.ppl[k].crew), out = [];
  econ().treasury -= n * R.hireCost; for (let i = 0; i < n; i++) { const pid = pids[Math.floor(rand() * pids.length)]; out.push(Object.assign(makeVolunteer(pid), { id: 'x' + S.uid++, pod: 'none', state: 'active', wasState: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 90, morale: 55, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY), hiredFrom: c.f.name })); }
  log('💼 ' + c.f.name + ' sent ' + n + ' hire' + (n > 1 ? 's' : '') + ' to our headquarters ship (' + n * R.hireCost + ' credits).', 'info'); return { people: out }; }
function hqTakePeople(recs) {   // on the headquarters ship's own game
  const bays = S.rooms.filter(r => r.type === 'cryo_bay' && r.built).length, sl = (recs || []).filter(r => r.wasState === 'asleep').length; if (sl && !bays) return 'Sleepers need a cryo bay aboard first.';
  for (const c of recs || []) { const p = JSON.parse(JSON.stringify(c)), was = p.wasState; delete p.wasState; delete p.fleet; p.state = was === 'asleep' ? 'asleep' : 'active'; p.duty = null; p.seedCame = true; S.people[p.id] = p; S.order.push(p.id); if (LIFEON()) lifeInit(p); plog(p, 'Came aboard the ' + S.shipName + '.'); }
  relink(); return ''; }
function hqUndo(recs) {   // the ship refused them: put ours back
  for (const r of recs || []) { const p = P(r.id); if (p && p.fleet && p.fleet.status === 'hq') { p.state = r.wasState === 'asleep' ? 'asleep' : 'active'; delete p.fleet; } } }
function hqDrop(id) { for (const F of fronts()) if (F.ship === id) F.ship = null; if (S.company && S.company.ship === id) S.company.ship = null; }
function makeHQShip(o) {   // in a fresh engine (newGame + createCaptain first)
  const K = HQK(); if (!K) return 'Headquarters ships aren’t available.'; const L = K.layouts.find(l => l.id === o.layout) || K.layouts[0], [w, h] = K.grid;
  S.hqShip = { id: String(o.id), name: String(o.name).slice(0, 40), org: o.org, layout: L.id, owner: String(o.owner || ''), made: o.t };
  S.shipName = S.hqShip.name; S.t = o.t || S.t; S.act = Math.max(S.act || 1, o.act || 1); S.uid = Math.max(S.uid, o.uidBase || 0);
  const cap = S.people[S.captain]; S.people = {}; S.order = []; if (cap) { cap.name = Object.assign({}, K.captain); S.people[cap.id] = cap; S.order.push(cap.id); }
  S.heir = null; S.missions = []; S.colonies = []; S.vault = {}; S.herds = []; S.fauna = {}; S.genes = {}; S.fleet = [];
  const inMask = (x, y) => L.open.some(([a, b, c, d]) => x >= a && x < a + c && y >= b && y < b + d) && !L.holes.some(([a, b, c, d]) => x >= a && x < a + c && y >= b && y < b + d);
  S.decks = K.decks.map((name, i) => { const dk = { w, h, name, hull: new Array(w * h).fill(0), corr: new Array(w * h).fill(0), level: i === 0 ? 0 : -i }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inMask(x, y)) dk.hull[y * w + x] = 1; return dk; });
  S.rooms = []; S.shafts = []; S.windows = []; S.parts = []; S.stowed = { window: 0, parts: {} };
  const [lx, ly] = L.lift, sh = { id: S.uid++, x: lx, y: ly, from: 0 }; S.shafts.push(sh); S.decks.forEach((dk, d) => { const R = addRoom('lift', [[lx, ly]], true, 'standard', 0, 'standard', d); R.shaft = sh.id; });
  for (const [type, d, tx, ty, variant] of L.template) { const spots = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) spots.push([x, y, Math.hypot(x - tx, y - ty)]); spots.sort((a, b) => a[2] - b[2]);
    for (const [x, y] of spots) { const cells = placeCells(type, x, y, { variant: variant || 'standard' }); if (cells.some(([a, b]) => a < 0 || b < 0 || a >= w || b >= h || S.decks[d].hull[b * w + a] !== 1)) continue; if (fits(cells, d)) continue;
      if (cells.some(([a, b]) => Math.abs(a - lx) + Math.abs(b - ly) < 2)) continue; addRoom(type, cells, true, variant || 'standard', 0, 'standard', d); break; } }
  S.decks.forEach((dk, d) => { const free = (x, y) => x >= 0 && y >= 0 && x < w && y < h && dk.hull[y * w + x] === 1 && !roomAt(x, y, d), goal = new Set([[lx + 1, ly], [lx - 1, ly], [lx, ly + 1], [lx, ly - 1]].map(([x, y]) => x + ',' + y));
    for (const r of S.rooms.filter(q => (q.deck || 0) === d && q.type !== 'lift')) { const start = r.cells.flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]).filter(([x, y]) => free(x, y));
      const prev = new Map(), q = []; for (const [x, y] of start) { prev.set(x + ',' + y, null); q.push([x, y]); } let hit = null;
      while (q.length && !hit) { const [x, y] = q.shift(); if (goal.has(x + ',' + y) || dk.corr[y * w + x]) { hit = x + ',' + y; break; } for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = a + ',' + b; if (!prev.has(k) && free(a, b)) { prev.set(k, x + ',' + y); q.push([a, b]); } } }
      for (let k = hit; k; k = prev.get(k)) { const [x, y] = k.split(',').map(Number); setCorridor(x, y, true, d); } } });
  for (const r of S.rooms) { r.built = true; r.progress = 0; r.cond = 100; } relink();
  if (o.map) { S.map = JSON.parse(JSON.stringify(o.map)); S.map.hop = null; if (S.map.trip) { S.map.here = S.map.trip.from; S.map.trip = null; } }
  if (o.peoples) S.peoples = JSON.parse(JSON.stringify(o.peoples));
  for (const c of o.people || []) { const p = JSON.parse(JSON.stringify(c)); delete p.wasState; delete p.fleet; p.state = p.state === 'asleep' ? 'asleep' : 'active'; p.duty = null; p.seedCame = true; S.people[p.id] = p; S.order.push(p.id); if (LIFEON()) lifeInit(p); plog(p, 'Came aboard the ' + S.shipName + ', ' + (o.org && o.org.name ? o.org.name + '’s ship' : 'a headquarters ship') + '.'); }
  for (const k in S.res) S.res[k] = 0; for (const k in (o.res || {})) S.res[k] = (S.res[k] || 0) + o.res[k]; S.res.air = 100; S.res.food = Math.max(S.res.food || 0, 40); S.res.water = Math.max(S.res.water || 0, 80); S.res.fuel = Math.max(S.res.fuel || 0, 20);
  S.cfg.offlineMode = 'paused'; S.log = []; log('🚀 The ' + S.shipName + ' is ' + (o.org && o.org.name ? o.org.name + '’s' : 'our') + ' headquarters ship now. It has the basics; build it out and crew it like any ship.', 'good');
  return ''; }

function seedGrowWhy() { return S.seedShip ? 'A seed ship can’t grow: build inside the space it has.' : ''; }
function seedBuildWhy() { const K = SEED(); if (!K) return 'Seed ships aren’t available.'; if (S.station || S.seedShip) return 'Only a full ship can build seed ships.';
  if (!S.rooms.some(r => r.type === 'docking_bay' && r.built && r.cond >= 30)) return 'Needs a working docking bay.'; if (S.seedYard) return 'A seed ship is already in the docking bay.';
  if ((S.seedShips || []).filter(x => !x.gone).length >= K.max) return 'At most ' + K.max + ' seed ships at a time.'; return afford(K.cost); }
function startSeedBuild(name) { const why = seedBuildWhy(); if (why) return why; const K = SEED(); name = String(name || '').trim().slice(0, 40) || 'Seedling';
  pay(K.cost); S.seedYard = { name, start: S.t, until: S.t + K.buildDays * DAY, ready: false }; log('🌱 Work started on the seed ship ' + name + ' in the docking bay: about ' + K.buildDays + ' days.', 'info'); return ''; }
function seedYardInfo() { const Y = S.seedYard; if (!Y) return null; const f = Y.ready ? 1 : clamp((S.t - Y.start) / Math.max(1, Y.until - Y.start), 0, 1); return { name: Y.name, ready: !!Y.ready, frac: f, pct: Math.round(f * 100), days: Y.ready ? 0 : Math.max(1, Math.ceil((Y.until - S.t) / DAY)), stage: Y.ready ? 4 : Math.min(3, Math.floor(f * 4)) }; }   // v0.152
function seedYardDay() { const Y = S.seedYard; if (Y && !Y.ready && S.t >= Y.until) { Y.ready = true; log('🌱 The seed ship ' + Y.name + ' is finished and waiting in the docking bay. Load it up and send it from Colonies → Seed ships.', 'good'); } }
function seedLaunchWhy(o) { const K = SEED(), Y = S.seedYard; if (!K) return 'Seed ships aren’t available.'; if (!Y || !Y.ready) return 'No seed ship is ready in the docking bay.'; if (Y.alongside) return 'It’s riding alongside: send people over and launch it from Colonies → Seed ships.';
  const to = sysOf(o.dest); if (!to) return 'Pick where it’s going.'; if (o.dest === S.map.here && !S.map.trip) return '';
  const crew = (o.crew || []).map(P).filter(p => p && p.state === 'active' && !p.isCaptain), sl = (o.sleepers || []).map(P).filter(p => p && p.state === 'asleep' && !p.isCaptain);
  if (crew.length < 1) return 'It needs at least one awake crew member to fly it.'; if (sl.length > K.cryoCap) return 'Its cryo bay holds ' + K.cryoCap + ' sleepers.';
  if (crew.length + sl.length < K.minColonists) return 'A colony needs at least ' + K.minColonists + ' people aboard (' + (crew.length + sl.length) + ' now).';
  for (const k in (o.res || {})) if ((+o.res[k] || 0) > (S.res[k] || 0)) return 'Not enough ' + k + ' to send.'; if (!(+(o.res || {}).fuel > 0)) return 'Give it some fuel.'; return ''; }
function launchSeed(o) {   // returns { pack } for the UI to make the seed ship's own game, or { error }
  const why = seedLaunchWhy(o); if (why) return { error: why }; const K = SEED(), Y = S.seedYard, id = 'sd' + S.seed.toString(36) + '_' + S.uid++;
  const ids = (o.crew || []).concat(o.sleepers || []), travellers = new Set(ids), people = [];
  for (const pid of ids) { const p = P(pid); const c = JSON.parse(JSON.stringify(p)); for (const k of FLEET_LOCAL) if (k !== 'colony') delete c[k];
    const rel = {}; for (const k in (c.rel || {})) if (travellers.has(k)) rel[k] = c.rel[k]; c.rel = rel; c.family = (c.family || []).filter(f => f && travellers.has(f.id));
    for (const k of ['parents', 'children']) if (c[k]) c[k] = c[k].filter(x => travellers.has(x)); for (const k of ['partner', 'homeWith']) if (c[k] && !travellers.has(c[k])) delete c[k];
    c.isCaptain = false; c.duty = null; c.wasState = p.state; people.push(c);
    p.state = 'departed'; p.duty = null; p.fleet = { status: 'seed', to: Y.name, seed: id }; plog(p, 'Left aboard the seed ship ' + Y.name + '.'); }
  const res = {}; for (const k in (o.res || {})) { const n = Math.max(0, Math.floor(+o.res[k] || 0)); if (n) { res[k] = n; S.res[k] -= n; } }
  S.seedShips = S.seedShips || []; S.seedShips.push({ id, name: Y.name, dest: o.dest, made: S.t, people: ids.slice(), cost: Object.assign({}, K.cost) }); S.seedYard = null;
  log('🌱 The seed ship ' + Y.name + ' left for ' + sysOf(o.dest).name + ' with ' + (o.crew || []).length + ' crew and ' + (o.sleepers || []).length + ' sleepers.', 'good');
  return { id, pack: { id, name: Y.name, owner: bareShip(S.shipName), dest: o.dest, people, res, map: JSON.parse(JSON.stringify(S.map)), peoples: JSON.parse(JSON.stringify(S.peoples || {})), t: S.t, act: S.act, uidBase: 1000000 * (1 + S.seedShips.length) + S.uid * 7, speedRef: Math.max(1, shipStats().val.speed), cost: Object.assign({}, K.cost) } };
}
/* ---------- v0.159: a finished seed ship can come alongside first: it becomes its own vessel riding with the Gale, with its own
   stores, so we can take its helm, build, equip and crew it, then launch it when it's ready. ---------- */
function seedPeopleCopy(ids, aboard) {   // people crossing to a seed ship: copies for it, and they're marked as gone from here
  const keep = new Set(ids.concat(aboard || [])), out = [], Y = S.seedYard;
  for (const pid of ids) { const p = P(pid); const c = JSON.parse(JSON.stringify(p)); for (const k of FLEET_LOCAL) if (k !== 'colony') delete c[k];
    const rel = {}; for (const k in (c.rel || {})) if (keep.has(k)) rel[k] = c.rel[k]; c.rel = rel; c.family = (c.family || []).filter(f => f && keep.has(f.id));
    for (const k of ['parents', 'children']) if (c[k]) c[k] = c[k].filter(x => keep.has(x)); for (const k of ['partner', 'homeWith']) if (c[k] && !keep.has(c[k])) delete c[k];
    c.isCaptain = false; c.duty = null; c.wasState = p.state; out.push(c);
    p.state = 'departed'; p.duty = null; p.fleet = { status: 'seed', to: Y ? Y.name : 'the seed ship', seed: Y ? Y.alongside : null }; plog(p, 'Crossed over to the seed ship ' + (Y ? Y.name : '') + '.'); }
  return out; }
function seedAlongsideWhy() { const K = SEED(), Y = S.seedYard; if (!K) return 'Seed ships aren’t available.'; if (!Y || !Y.ready) return 'No seed ship is ready in the docking bay.'; if (Y.alongside) return 'It’s already alongside.'; return ''; }
function seedAlongside() {   // returns { id, pack } for the UI to make the seed ship's own game
  const why = seedAlongsideWhy(); if (why) return { error: why }; const K = SEED(), Y = S.seedYard, id = 'sd' + S.seed.toString(36) + '_' + S.uid++; Y.alongside = id;
  S.seedShips = S.seedShips || []; S.seedShips.push({ id, name: Y.name, dest: null, alongside: true, made: S.t, people: [], cost: Object.assign({}, K.cost) });
  log('🌱 The ' + Y.name + ' is out of the docking bay and riding alongside. Take its helm from 🚢 Vessels to build and equip it; send people and supplies over from Colonies → Seed ships.', 'good');
  return { id, pack: { id, name: Y.name, owner: bareShip(S.shipName), dest: null, alongside: true, people: [], res: {}, map: JSON.parse(JSON.stringify(S.map)), peoples: JSON.parse(JSON.stringify(S.peoples || {})), t: S.t, act: S.act, uidBase: 1000000 * (1 + S.seedShips.length) + S.uid * 7, speedRef: Math.max(1, shipStats().val.speed), cost: Object.assign({}, K.cost) } }; }
function seedSendWhy(ids) { const Y = S.seedYard; if (!Y || !Y.alongside) return 'The seed ship isn’t alongside.'; if (!ids || !ids.length) return 'Pick who goes.';
  for (const pid of ids) { const p = P(pid); if (!p || p.isCaptain || !['active', 'asleep'].includes(p.state)) return 'Only crew aboard (awake or asleep) can cross, and not the captain.'; } return ''; }
function seedSendPeople(ids, aboard) { const why = seedSendWhy(ids); if (why) return { error: why }; const people = seedPeopleCopy(ids, aboard); log('🌱 ' + ids.length + ' crossed over to the ' + S.seedYard.name + '.', 'info'); return { people }; }
function seedRecall(recs) {   // people coming back from the seed ship alongside
  let n = 0; for (const r of recs || []) { const p = P(r.id); if (!p || !p.fleet || p.fleet.status !== 'seed') continue; p.state = r.state === 'asleep' ? 'asleep' : 'active'; delete p.fleet; for (const k of ['skills', 'xp', 'health', 'morale', 'injured']) if (r[k] !== undefined) p[k] = JSON.parse(JSON.stringify(r[k])); plog(p, 'Came back aboard from the seed ship.'); n++; }
  if (n) log('🌱 ' + n + ' came back aboard from the seed ship.', 'info'); return n; }
function seedMoveRes(k, n) {   // supplies to (n > 0) or from (n < 0) the seed ship alongside: we move ours; the UI moves theirs
  if (!S.seedYard || !S.seedYard.alongside) return 'The seed ship isn’t alongside.'; n = Math.floor(+n || 0); if (!n) return 'Pick an amount.'; if (!(k in S.res)) return 'Unknown supply.';
  if (n > 0 && (S.res[k] || 0) < n) return 'We only have ' + Math.floor(S.res[k] || 0) + '.'; S.res[k] = (S.res[k] || 0) - n; return ''; }
function seedLaunchAlong(dest) { const Y = S.seedYard; if (!Y || !Y.alongside) return 'The seed ship isn’t alongside.'; if (!sysOf(dest)) return 'Pick where it’s going.'; const e = (S.seedShips || []).find(x => x.id === Y.alongside); if (e) { e.dest = dest; e.alongside = false; } log('🌱 The ' + Y.name + ' cast off for ' + sysOf(dest).name + '.', 'good'); S.seedYard = null; return ''; }
/* v0.162: a launched seed ship of ours, in the same system, comes back alongside (out of formation again with Cast off) */
function seedRejoinWhy(id, sysOfIt) { const e = (S.seedShips || []).find(x => x.id === id); if (!e) return 'That isn’t one of our seed ships.'; if (e.founded) return 'It founded its colony; it doesn’t fly any more.'; if (S.seedYard) return 'We already have a seed ship ' + (S.seedYard.alongside ? 'alongside' : 'in the docking bay') + '.'; if (S.map.trip) return 'We’re between systems.'; if (sysOfIt && sysOfIt !== S.map.here) return 'It has to be in the same system as us.'; return ''; }
function seedRejoin(id, sysOfIt) { const why = seedRejoinWhy(id, sysOfIt); if (why) return why; const e = S.seedShips.find(x => x.id === id); e.alongside = true; e.dest = null; S.seedYard = { name: e.name, start: S.t, until: S.t, ready: true, alongside: id }; log('🌱 The ' + e.name + ' came back and is riding alongside again.', 'good'); return ''; }
function seedRoomFor(nSleep) { const K = SEED(), cap = K.cryoCap * Math.max(1, S.rooms.filter(r => r.type === 'cryo_bay' && r.built).length), have = S.order.map(P).filter(p => p && p.state === 'asleep').length; return have + nSleep > cap ? 'Its cryo bays hold ' + cap + ' sleepers (' + have + ' aboard).' : ''; }
function seedTakePeople(recs) { const K = SEED(), cap = K.cryoCap * Math.max(1, S.rooms.filter(r => r.type === 'cryo_bay' && r.built).length), sl = S.order.map(P).filter(p => p && p.state === 'asleep').length + (recs || []).filter(r => r.wasState === 'asleep').length;
  if (sl > cap) return 'Its cryo bays hold ' + cap + ' sleepers.';
  for (const c of recs || []) { const p = JSON.parse(JSON.stringify(c)), was = p.wasState; delete p.wasState; delete p.fleet; p.state = was === 'asleep' ? 'asleep' : 'active'; p.duty = null; p.seedCame = true; S.people[p.id] = p; S.order.push(p.id); if (LIFEON()) lifeInit(p); plog(p, 'Came aboard the seed ship ' + S.shipName + '.'); }
  relink(); return ''; }
function seedGiveBack(ids) { const out = []; for (const pid of ids || []) { const p = P(pid); if (!p || p.isCaptain) continue; out.push({ id: p.id, state: p.state, skills: p.skills, xp: p.xp, health: p.health, morale: p.morale, injured: p.injured }); delete S.people[pid]; S.order = S.order.filter(x => x !== pid); } return out; }
function seedComeAlong(owner, here) { if (!S.seedShip) return 'This isn’t a seed ship.'; if (S.seedShip.founded) return 'It founded its colony.'; if (S.map.trip) return 'Finish the trip first: it has to be in the same system.'; if (here && S.map.here !== here) return 'It has to be in the same system as the ' + (owner || S.seedShip.owner) + '.'; S.seedShip.alongside = String(owner || S.seedShip.owner || 'Gale'); S.seedShip.voyage = false; S.seedShip.dest = null; log('🌱 We’re riding alongside the ' + S.seedShip.alongside + ' again.', 'good'); return ''; }
function seedFollow(here) { if (!S.seedShip || !S.seedShip.alongside || !here) return; if (S.map.here !== here) { S.map.here = here; if (!S.map.visited.includes(here)) S.map.visited.push(here); } S.map.trip = null; }
function seedReadyWhy() { const K = SEED(), aw = S.order.map(P).filter(p => p && !p.isCaptain && p.state === 'active'), all = S.order.map(P).filter(p => p && !p.isCaptain && ['active', 'asleep'].includes(p.state));
  if (aw.length < 1) return 'It needs at least one awake crew member to fly it.'; if (all.length < K.minColonists) return 'A colony needs at least ' + K.minColonists + ' people aboard (' + all.length + ' now).'; if (!(S.res.fuel > 0)) return 'Give it some fuel.'; return ''; }
function seedDepart(dest) { const why = seedReadyWhy(); if (why) return why; S.seedShip.alongside = null; S.seedShip.voyage = true; S.seedShip.dest = dest; log('🌱 We cast off from the ' + S.seedShip.owner + ' for ' + (sysOf(dest) || {}).name + '.', 'good'); return travel(dest) || ''; }
function makeSeedShip(o) {   // in a fresh engine (newGame + createCaptain first)
  const K = SEED(); if (!K) return 'Seed ships aren’t available.'; const [w, h] = K.grid, R = K.open;
  S.seedShip = { id: String(o.id), name: String(o.name).slice(0, 40), owner: String(o.owner || ''), made: o.t, dest: o.dest, cost: o.cost || K.cost, voyage: !o.alongside, alongside: o.alongside ? String(o.owner || 'Gale') : null, founded: null, speedRef: o.speedRef || null };
  S.shipName = S.seedShip.name; S.t = o.t || S.t; S.act = Math.max(S.act || 1, o.act || 1); S.uid = Math.max(S.uid, o.uidBase || 0);
  const cap = S.people[S.captain]; S.people = {}; S.order = []; if (cap) { cap.name = Object.assign({}, K.captain); S.people[cap.id] = cap; S.order.push(cap.id); }
  S.heir = null; S.missions = []; S.colonies = []; S.vault = {}; S.herds = []; S.fauna = {}; S.genes = {}; S.fleet = [];
  S.decks = K.decks.map((name, i) => { const dk = { w, h, name, hull: new Array(w * h).fill(0), corr: new Array(w * h).fill(0), level: i === 0 ? 0 : -i };
    for (let y = R[1]; y < R[1] + R[3]; y++) for (let x = R[0]; x < R[0] + R[2]; x++) dk.hull[y * w + x] = 1; return dk; });
  S.rooms = []; S.shafts = []; S.windows = []; S.parts = []; S.stowed = { window: 0, parts: {} };
  const [lx, ly] = K.lift, sh = { id: S.uid++, x: lx, y: ly, from: 0 }; S.shafts.push(sh); S.decks.forEach((dk, d) => { const L = addRoom('lift', [[lx, ly]], true, 'standard', 0, 'standard', d); L.shaft = sh.id; });
  for (const [type, d, tx, ty, variant] of K.template) { const spots = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) spots.push([x, y, Math.hypot(x - tx, y - ty)]); spots.sort((a, b) => a[2] - b[2]);
    for (const [x, y] of spots) { const cells = placeCells(type, x, y, { variant: variant || 'standard' }); if (cells.some(([a, b]) => a < 0 || b < 0 || a >= w || b >= h || S.decks[d].hull[b * w + a] !== 1)) continue; if (fits(cells, d)) continue;
      if (cells.some(([a, b]) => Math.abs(a - lx) + Math.abs(b - ly) < 2)) continue; addRoom(type, cells, true, variant || 'standard', 0, 'standard', d); break; } }
  S.decks.forEach((dk, d) => { const free = (x, y) => x >= 0 && y >= 0 && x < w && y < h && dk.hull[y * w + x] === 1 && !roomAt(x, y, d), goal = new Set([[lx + 1, ly], [lx - 1, ly], [lx, ly + 1], [lx, ly - 1]].map(([x, y]) => x + ',' + y));
    for (const r of S.rooms.filter(q => (q.deck || 0) === d && q.type !== 'lift')) { const start = r.cells.flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]).filter(([x, y]) => free(x, y));
      const prev = new Map(), q = []; for (const [x, y] of start) { prev.set(x + ',' + y, null); q.push([x, y]); } let hit = null;
      while (q.length && !hit) { const [x, y] = q.shift(); if (goal.has(x + ',' + y) || dk.corr[y * w + x]) { hit = x + ',' + y; break; } for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = a + ',' + b; if (!prev.has(k) && free(a, b)) { prev.set(k, x + ',' + y); q.push([a, b]); } } }
      for (let k = hit; k; k = prev.get(k)) { const [x, y] = k.split(',').map(Number); setCorridor(x, y, true, d); } } });
  for (const r of S.rooms) { r.built = true; r.progress = 0; r.cond = 100; } relink();
  if (o.map) { S.map = JSON.parse(JSON.stringify(o.map)); S.map.hop = null; if (S.map.trip) { S.map.here = S.map.trip.from; S.map.trip = null; } }
  if (o.peoples) S.peoples = JSON.parse(JSON.stringify(o.peoples));
  for (const c of o.people || []) { const p = JSON.parse(JSON.stringify(c)), was = p.wasState; delete p.wasState; delete p.fleet; p.state = was === 'asleep' ? 'asleep' : 'active'; p.duty = null; p.seedCame = true; S.people[p.id] = p; S.order.push(p.id); if (LIFEON()) lifeInit(p); plog(p, 'Set out aboard the seed ship ' + S.shipName + '.'); }
  for (const k in S.res) S.res[k] = 0; for (const k in (o.res || {})) S.res[k] = (S.res[k] || 0) + o.res[k]; S.res.air = 100;
  S.log = []; log(o.alongside ? '🌱 The seed ship ' + S.shipName + ' is riding alongside the ' + (o.owner || 'Gale') + '. It has its own stores: get it built, crewed and stocked, then launch. It can’t grow: build inside the space it has.' : '🌱 The seed ship ' + S.shipName + ' is under way from the ' + (o.owner || 'Gale') + '. It can’t grow: build inside the space it has, and choose with care.', 'good');
  return '';
}
function seedHandover() {   // once it founds a colony, the colony and its people go home to the ship that sent it
  if (!S.seedShip || !(S.colonies || []).length) return null; const c = S.colonies.shift(), people = [];
  for (const id of S.order.slice()) { const p = P(id); if (!p || p.colony !== c.id || p.state !== 'colony') continue; people.push(JSON.parse(JSON.stringify(p))); delete S.people[id]; S.order.splice(S.order.indexOf(id), 1); }
  S.seedShip.founded = S.seedShip.founded || c.id; S.seedShip.voyage = false; log('🌱 ' + c.name + ' is founded. The colony and its ' + people.length + ' people now answer to the ' + S.seedShip.owner + '.', 'good');
  return { colony: JSON.parse(JSON.stringify(c)), people, from: S.shipName }; }
function seedBreakUp() {   // everyone left joins a colony of ours in this system; the stores and part of the ship's cost go with them
  if (!S.seedShip) return { error: 'Not a seed ship.' }; if (S.map.trip) return { error: 'Only in orbit, at a system with one of our colonies.' };
  const K = SEED(), people = S.order.map(P).filter(p => p && !p.isCaptain && p.state !== 'dead').map(p => JSON.parse(JSON.stringify(p))), res = Object.assign({}, S.res);
  for (const k in (S.seedShip.cost || {})) res[k] = (res[k] || 0) + Math.floor(S.seedShip.cost[k] * K.refundShare); delete res.air;
  return { people, res, sys: S.map.here, from: S.shipName, id: S.seedShip.id }; }
function adoptSeedColony(pk) {   // on the sending ship
  if (!pk || !pk.colony) return 'Nothing to take in.'; const c = pk.colony; c.seedFrom = String(pk.from || ''); c.founders = pk.people.map(p => p.id); S.colonies = S.colonies || [];
  if (S.colonies.some(x => x.id === c.id)) return ''; S.colonies.push(c);
  for (const p of pk.people) { const q = Object.assign({}, p); delete q.fleet; q.state = 'colony'; q.colony = c.id; S.people[q.id] = q; if (!S.order.includes(q.id)) S.order.push(q.id); }
  const sd = (S.seedShips || []).find(x => x.name === pk.from && !x.gone); if (sd) sd.colony = c.id;
  log('🌱 The seed ship ' + pk.from + ' founded ' + c.name + '. The colony is ours: ' + pk.people.length + ' people.', 'good'); newsMood('newColony'); return ''; }
function adoptSeedBreakUp(pk) {
  const c = (S.colonies || []).find(x => x.sys === pk.sys && colPop(x) >= 0); if (!c) return 'There’s no colony of ours in that system to take them in.';
  for (const p of pk.people) { const q = Object.assign({}, p); delete q.fleet; q.state = 'colony'; q.colony = c.id; q.duty = null; q.cjob = 'idle'; S.people[q.id] = q; if (!S.order.includes(q.id)) S.order.push(q.id); }
  for (const k in pk.res) if (pk.res[k] > 0) c.res[k] = (c.res[k] || 0) + Math.floor(pk.res[k]);
  const sd = (S.seedShips || []).find(x => x.id === pk.id); if (sd) sd.gone = 'broken up';
  log('🌱 The seed ship ' + pk.from + ' was broken up at ' + c.name + ': its people and stores joined the colony.', 'good'); return ''; }
function seedLost(id, why) {   // the voyage failed: grief at home for those close to them
  const sd = (S.seedShips || []).find(x => x.id === id); if (!sd || sd.gone) return; sd.gone = why || 'lost'; seedGrief(sd.people || [], sd.name);
  log('🌱 We lost the seed ship ' + sd.name + (why ? ': ' + why : '') + '.', 'bad'); }
function seedGrief(ids, name) { const K = SEED(), gone = new Set(ids);
  for (const q of S.order.map(P).filter(x => x && ['active', 'reviving'].includes(x.state))) { moodlet(q, K.failText, K.failMood[0], K.failMood[1]); if (Object.keys(q.rel || {}).some(k => gone.has(k) && (q.rel[k].a > 40 || ['spouse', 'family', 'dating'].includes(q.rel[k].st)))) moodlet(q, 'Grieving those on the ' + name, -15, 30); } }
function seedColoniesDay() { for (const c of S.colonies || []) if (c.seedFrom && !c.failed && Math.floor(S.t / DAY) - (c.founded || 0) > 1 && colPop(c) === 0) { c.failed = true; seedGrief(c.founders || [], c.name); log('🌱 ' + c.name + ', the colony the ' + c.seedFrom + ' seeded, is gone. Nobody is left there.', 'bad'); } }
/* ---------- v0.120: deep-space finds. Stopping between stars, or a station or seed ship crossing deep space, can turn up something
   drifting: debris, a comet, a derelict, an escape pod, an odd signal. Send a craft, bring the ship alongside (stopped only) or ignore it. ---------- */
const FND = () => (D.trf && D.trf.finds && S.cfg.switches.deepFinds !== false ? D.trf.finds : null);
function inDeep() { const tr = S.map && S.map.trip; if (!tr) return false; if (tr.stopped) return true; return !!(S.station || S.seedShip) && !locSys(); }
function findRoll(chance) { const F = FND(); if (!F || !inDeep() || rand() >= chance) return null; const P0 = tripPoint(); if (!P0) return null;
  const tot = F.kinds.reduce((a, k) => a + k.w, 0); let r = rand() * tot, K = F.kinds[0]; for (const k of F.kinds) { if ((r -= k.w) < 0) { K = k; break; } }
  const f = { id: 'fd' + S.uid++, kind: K.id, x: P0.x, y: P0.y, at: S.t, until: S.t + Math.round((F.fadeDays[0] + rand() * (F.fadeDays[1] - F.fadeDays[0])) * DAY), state: 'open' };
  S.finds = (S.finds || []).filter(q => q.state === 'open' || q.state === 'work' || S.t - q.at < 30 * DAY); S.finds.push(f); log('📡 Sensors: ' + K.label + ' drifting nearby. Space → Map, under the ship’s position.', 'info'); return f; }
function findsDay() { const F = FND(); if (!F) return; for (const f of S.finds || []) if (f.state === 'open' && S.t >= f.until) { f.state = 'gone'; log('📡 ' + findKind(f).label.replace(/^./, c => c.toUpperCase()) + ' drifted out of range.', 'info'); } if (inDeep()) findRoll(F.dailyChance); }
function findKind(f) { const F = D.trf && D.trf.finds; return (F && F.kinds.find(k => k.id === f.kind)) || { label: 'something' }; }
function findNear(f) { const P0 = tripPoint(); return !!P0 && Math.hypot(P0.x - f.x, P0.y - f.y) < 3; }
function findOptions(id) { const f = (S.finds || []).find(q => q.id === id); if (!f || f.state !== 'open') return null; const F = FND(), cr = (S.fleet || []).filter(c => craftReady(c) === '');
  return { craft: cr.map(c => ({ id: c.id, name: c.name })), gale: !!(S.map.trip && S.map.trip.stopped && findNear(f)), galeWhy: !(S.map.trip && S.map.trip.stopped) ? 'Only while the ship is stopped.' : !findNear(f) ? 'It’s too far from where we are now.' : '', hours: F ? F.craftHours : [6, 14] }; }
function workFind(id, how) {   // how: a craft id, 'gale', or 'ignore'
  const f = (S.finds || []).find(q => q.id === id); if (!f || f.state !== 'open') return 'That’s gone.'; const F = FND(); if (!F) return 'Finds are switched off.';
  if (how === 'ignore') { f.state = 'ignored'; return ''; }
  if (how === 'gale') { const o = findOptions(id); if (!o.gale) return o.galeWhy; f.state = 'work'; f.by = 'gale'; f.done = S.t + F.galeHours * 60; log('📡 We’re bringing the ship alongside ' + findKind(f).label + '.', 'info'); return ''; }
  const c = (S.fleet || []).find(x => x.id === how); if (!c) return 'Pick a craft.'; const why = craftReady(c); if (why) return why;
  const h = F.craftHours[0] + Math.floor(rand() * (F.craftHours[1] - F.craftHours[0] + 1)); c.status = 'salvage'; f.state = 'work'; f.by = c.id; f.done = S.t + h * 60;
  log('📡 The ' + c.name + ' set off for ' + findKind(f).label + ': back in about ' + h + ' hours.', 'info'); return ''; }
function findsStep() { for (const f of S.finds || []) if (f.state === 'work' && S.t >= f.done) settleFind(f); }
function settleFind(f) { const K = findKind(f), c = f.by !== 'gale' ? (S.fleet || []).find(x => x.id === f.by) : null, got = [], rr = (a) => a[0] + Math.floor(rand() * (a[1] - a[0] + 1));
  f.state = 'done'; if (c) c.status = 'docked';
  if (K.trap && rand() < K.trap) { const ppl = awake().filter(p => !p.isCaptain); const p = ppl.length ? ppl[Math.floor(rand() * ppl.length)] : null; if (p) { p.health = Math.max(5, p.health - 30); plog(p, 'Hurt when ' + K.label + ' turned out to be rigged.'); }
    if (c) c.cond = Math.max(10, (c.cond || 100) - 35); log('📡 ' + K.label.replace(/^./, x => x.toUpperCase()) + ' was rigged. ' + (p ? fullName(p) + ' was hurt' : 'Nobody was hurt') + (c ? ' and the ' + c.name + ' took damage' : '') + '. We got nothing out of it.', 'bad'); return; }
  for (const k in (K.res || {})) { const n = rr(K.res[k]); S.res[k] = (S.res[k] || 0) + n; got.push(n + ' ' + k); }
  const NP = Object.keys(D.ppl || {}).filter(k => D.ppl[k].crew); let ppl = 0;
  if ((K.survivor != null || K.sleepers) && NP.length) { const n = K.survivor != null ? (rand() < K.survivor ? 1 : 1 + Math.floor(rand() * 3)) : (rand() < K.sleepers ? 1 + Math.floor(rand() * 3) : 0);
    for (let i = 0; i < n; i++) { const pid = NP[Math.floor(rand() * NP.length)], p = makeVolunteer(pid); S.rescued = (S.rescued || []).concat([{ id: f.id + ':' + i, person: p, pid, ship: K.label, wants: rand() < 0.6, at: S.t }]); ppl++; } }
  const extra = K.logs ? ' ' + K.logs[Math.floor(rand() * K.logs.length)] : K.lore ? ' ' + K.lore[Math.floor(rand() * K.lore.length)] : '';
  log('📡 ' + (c ? 'The ' + c.name + ' is back from ' : 'We worked ') + K.label + ': ' + (got.length ? got.join(', ') : 'nothing to salvage') + (ppl ? '. ' + ppl + (ppl > 1 ? ' people' : ' person') + ' aboard, alive: Comms, each can join us or go home.' : '.') + extra, 'good'); }
/* ---------- v0.121: crew asking to leave. Rare and realistic; never during a seed ship's voyage. ---------- */
const LVR = () => (D.config && D.config.leaveRequests && S.cfg.switches.crewLeave !== false ? D.config.leaveRequests : null);
function leaveDay() { const L = LVR(); if (!L || S.station || (S.seedShip && S.seedShip.voyage) || S.leaveReq) return; const day = Math.floor(S.t / DAY);
  for (const id of S.order) { const p = P(id); if (p && p.leaving && (!S.map.trip || p.leaving.to)) leaveNow(p); }
  if (S.lastLeave != null && day - S.lastLeave < L.minGapDays) return; const roll = k => (hstr(S.seed + ':leave:' + day + ':' + k) >>> 0) / 4294967296;   // its own dice, so the rest of the ship's luck is untouched
  if (roll('ask') >= L.dailyChance) return;
  const cols = (S.colonies || []).filter(c => !c.failed), opts = [];
  for (const p of awake()) { if (p.isCaptain || p.leaving || (p.askAgain != null && day < p.askAgain) || p.state !== 'active') continue;
    const famCol = cols.find(c => Object.keys(p.rel || {}).some(k => { const q = P(k); return q && q.state === 'colony' && q.colony === c.id && (['spouse', 'family', 'dating'].includes(p.rel[k].st) || (p.parents || []).includes(k) || (p.children || []).includes(k)); }));
    if (famCol) opts.push([p, 'family', L.weights.family, famCol.id]);
    if (ageOf(p) >= L.retireAge) opts.push([p, 'retire', L.weights.retire, cols[0] ? cols[0].id : null]);
    if ((p.morale || 60) < L.unhappyMorale) opts.push([p, 'unhappy', L.weights.unhappy, cols[0] ? cols[0].id : null]);
    if (p.fleetFrom || p.rescued || p.npcKey) opts.push([p, 'homesick', L.weights.homesick, null]); }
  if (!opts.length) return; const tot = opts.reduce((a, o) => a + o[2], 0); let r = roll('who') * tot, pick = opts[0]; for (const o of opts) { if ((r -= o[2]) < 0) { pick = o; break; } }
  const [p, why, , to] = pick; S.leaveReq = { pid: p.id, why, to, at: S.t }; S.lastLeave = day;
  if (why === 'retire' && S.cfg.switches.retireesGo) { answerLeave(true, true); return; }
  log('🧳 ' + fullName(p) + ' ' + leaveText(S.leaveReq) + '. The inbox has their request.', 'info'); }
function leaveText(q) { const L = LVR() || D.config.leaveRequests, c = q && q.to ? colonyById(q.to) : null; return (L.text[q.why] || 'wants to leave').replace('{to}', c ? c.name : 'home'); }
function answerLeave(yes, auto) { const q = S.leaveReq, L = LVR() || D.config.leaveRequests; if (!q) return 'Nothing waiting.'; const p = P(q.pid); S.leaveReq = null; if (!p || p.state === 'dead') return '';
  if (!yes) { moodlet(p, 'Asked to leave and was told no', L.refuseMood[0], L.refuseMood[1]); p.askAgain = Math.floor(S.t / DAY) + L.askAgainDays; log('🧳 ' + fullName(p) + ' stays aboard. They’re not happy about it.', 'info'); return ''; }
  p.leaving = { to: q.to || null, why: q.why }; plog(p, 'Asked to leave, and the captain said yes.'); if (!S.map.trip || q.to) leaveNow(p); else log('🧳 ' + fullName(p) + ' will leave at our next stop.' + (auto ? ' (Standing order: retirees go.)' : ''), 'info'); return ''; }
function leaveNow(p) { const to = p.leaving && p.leaving.to ? colonyById(p.leaving.to) : null; delete p.leaving; p.duty = null;
  if (to) { p.state = 'colony'; p.colony = to.id; p.cjob = 'idle'; clog(to, fullName(p) + ' came to live here.'); log('🧳 ' + fullName(p) + ' left on the next flight to ' + to.name + '.', 'info'); }
  else { p.state = 'departed'; p.fleet = { status: 'retired', to: (here() || {}).name || 'elsewhere' }; log('🧳 ' + fullName(p) + ' left the ship at ' + ((here() || {}).name || 'our stop') + '. We wish them well.', 'info'); } }
/* ---------- v0.125: turn-based battles. The battle itself runs in js/battle.js; here we build its setup from the ship,
   and take the result back (rewards, crew experience, wear on the hull, craft damage). ---------- */
const BTL = () => (D.battle && S.cfg.switches.battles !== false ? D.battle : null);
function battleWhy(o) { if (!BTL()) return 'Battles are switched off.'; if (S.station) return 'Battles launch from a ship’s helm.'; if (S.over) return 'Not now.'; if (!S.captain) return 'No captain.';
  const left = o && (o.admin || o.mp || o.threat || o.deed || o.inv) ? null : battlesLeft(); /* fleet battles don't count against the daily limit */ if (left === 0) return 'The crew need a rest: no more fights today (' + D.battle.rules.perDay + ' a day).'; return ''; }
/* v0.163: attack a raider we hailed: a battle with that ship (and its wingmate, sometimes) */
function attackWhy(fid) { const f = trafficHere().find(x => x.id === fid); if (!f) return 'That ship has moved on.'; if (f.kind !== 'raider') return 'We don’t attack ships that aren’t raiders.'; return battleWhy({}); }
function attackSetup(fid) { const f = trafficHere().find(x => x.id === fid); if (!f) return null; const fac = f.pid === 'cindrak' ? 'cindrak' : 'raiders';
  return { hailed: f.id, foeName: f.name, faction: fac, count: 1 + (hstr('wing:' + f.id) % 2), mission: 'skirmish' }; }
function attackDone(res) { const st = res && res.replay && res.replay.setup, fid = st && st.hailed; if (!fid) return null; const nm = String(st.foeName || 'raider').replace(/^the /i, '');
  if (res.result === 'won') { S.gone = S.gone || {}; S.gone[fid] = S.t; log('⚔ The ' + nm + ' is out of the fight. It won’t trouble anyone in this system again.', 'good'); return 'gone'; }
  if (res.result === 'lost') log('⚔ The ' + nm + ' drove us off. It’s still out there.', 'bad'); else log('⚔ We broke off from the ' + nm + '. It’s still out there.', 'info'); return 'here'; }
function battlesLeft() {   // v0.129: fights left today (null = no limit)
  if (S.cfg && S.cfg.switches && S.cfg.switches.battleLimits === false) return null; const per = D.battle && D.battle.rules.perDay; if (!per) return null; const b = S.battles || {}, day = Math.floor(S.t / DAY); return Math.max(0, per - (b.day === day ? b.today || 0 : 0)); }
function battleRank() { const b = S.battles || {}, pts = b.pts || 0, R = (D.battle.ranks || []).slice().sort((a, c) => a.at - c.at); let cur = R[0] || null, next = null; for (const r of R) { if (pts >= r.at) cur = r; else { next = r; break; } } return { pts, rank: cur, next, medals: Object.assign({}, b.medals || {}) }; }
/* v0.126: battle stock: fabricated before a fight, kept in the magazine */
function magCap() { const R = D.battle.rules; return R.magazineBase + okRooms('magazine').reduce((a, r) => a + Math.round(R.magazinePer * TIER(r).out), 0); }
function mag() { S.mag = S.mag || {}; for (const k in D.battle.items) if (k[0] !== '_' && S.mag[k] == null) S.mag[k] = 0; return S.mag; }
function fabricateWhy(item, n) { const I = D.battle && D.battle.items[item]; if (!I || item[0] === '_') return 'Unknown item.'; n = Math.max(1, Math.floor(n || 1)); if (mag()[item] + n > magCap()) return 'The magazine holds ' + magCap() + ' of each (build a magazine for more).';
  const c = {}; for (const k in I.cost) c[k] = I.cost[k] * n; return afford(c); }
function fabricate(item, n) { const why = fabricateWhy(item, n); if (why) return why; n = Math.max(1, Math.floor(n || 1)); const I = D.battle.items[item], c = {}; for (const k in I.cost) c[k] = I.cost[k] * n; pay(c); mag()[item] += n; log('🔧 Fabricated ' + n + ' ' + I.label + ' for the magazine.', 'info'); return ''; }
/* v0.136: battle stations. Who's there: people whose job it is, plus anyone posted for this fight only (o.posts: { gun_crew: [ids], drone_ops: [ids], hangar: [ids] }).
   A posting doesn't change anyone's job; it lasts for the fight and nothing needs undoing afterwards. */
function battleStations() { const hd = stationDuties('hangar'); return [{ key: 'gun_crew', room: 'gun_pod', duties: ['gun_crew'] }, { key: 'drone_ops', room: 'drone_bay', duties: ['drone_ops'] }, { key: 'hangar', room: 'hangar', duties: hd.length ? hd : ['shuttle_maint', 'prep_mission', 'flight_drills'] }]; }
const battleAdult = p => p && p.state === 'active' && !p.isCaptain && !p.injured && !(FM() && ageOf(p) < FM().adultAge);
function battleOn(key, posts) { const st = battleStations().find(x => x.key === key); if (!st) return []; const base = working().filter(p => st.duties.includes(p.duty) && !p.isCaptain), ids = new Set(base.map(p => p.id));
  for (const id of (posts || {})[key] || []) { const p = P(id); if (battleAdult(p) && !ids.has(p.id)) { ids.add(p.id); base.push(p); } } return base; }
function battleCrew(o) {   // who's at each battle station, and who could be posted there for this fight
  const posts = (o && o.posts) || {}, postedAny = new Set([].concat(...Object.values(posts)).map(String));
  return battleStations().map(st => { const rooms = st.room === 'gun_pod' ? okRooms('gun_pod').length + okRooms('missile_rack').length : okRooms(st.room).length ? 1 : 0; if (!rooms) return null;
    const on = battleOn(st.key, posts), sk = (D.duty[st.duties[0]] || {}).skill, onIds = new Set(on.map(p => p.id));
    const cand = working().filter(p => battleAdult(p) && !onIds.has(p.id) && !postedAny.has(String(p.id))).map(p => ({ id: p.id, name: fullName(p), job: p.duty && D.duty[p.duty] ? D.duty[p.duty].label : 'no job', v: sk ? effSkill(p, sk) : 0 })).sort((a, b) => b.v - a.v);
    return { room: st.room, duty: st.key, rooms, crew: on.length, short: Math.max(0, rooms - on.length), posted: ((posts[st.key]) || []).map(id => P(id)).filter(battleAdult).map(p => ({ id: p.id, name: fullName(p) })), idle: cand }; }).filter(Boolean); }
function battleSetup(o) {
  o = o || {}; const R = D.battle.rules.gale, v = shipStats().val, region = regionOf(galeSys()), tier = o.tier || (region === 'deep' ? 3 : region === 'near' ? 2 : 1);
  const built = S.rooms.filter(r => r.built), cond = built.length ? built.reduce((a, r) => a + (r.cond == null ? 100 : r.cond), 0) / built.length : 100;
  const hull = Math.round(R.hullBase + (v.armor || 0) * R.hullPerArmor), on = key => battleOn(key, o.posts);
  const gunners = on('gun_crew').length, drones = on('drone_ops').length;
  const rooms = { gun_pod: okRooms('gun_pod').map((r, i) => ({ mk: r.mk || 1, out: TIER(r).out, crew: i < gunners })), missile_rack: okRooms('missile_rack').map((r, i) => ({ mk: r.mk || 1, out: TIER(r).out, crew: gunners > okRooms('gun_pod').length + i || gunners > 0 })), drone_bay: okRooms('drone_bay').map(r => ({ mk: r.mk || 1, out: TIER(r).out, crew: drones > 0 })), hangar: okRooms('hangar').map(r => ({ mk: r.mk || 1, out: TIER(r).out, crew: true })) };
  for (const k of ['tractor_beam', 'shield_projector', 'ecm_suite', 'harpoon_bay']) rooms[k] = okRooms(k).map(r => ({ mk: r.mk || 1, out: TIER(r).out, crew: true }));   // v0.127
  for (const k of ['keel_lance', 'prow_spike', 'prow_hammer']) rooms[k] = (S.parts || []).filter(p => p.part === k).map(() => ({ mk: 1, out: 1, crew: k === 'keel_lance' ? gunners > 0 : true }));   // v0.134: hull parts now
  const craft = (S.fleet || []).filter(c => craftReady(c) === '').map(c => { const cs = craftStats(c); return { id: c.id, name: c.name, cls: c.cls, hull: Math.round(40 + (cs.armor || 0) * 5), guns: Math.round(4 + (cs.defense || 0) * 0.6) }; });
  const nm = ids => ids.map(p => fullName(p)).slice(0, 4), cap = S.people[S.captain];
  const crew = { gun_crew: nm(on('gun_crew')), drone_ops: nm(on('drone_ops')), dock_crew: nm(on('hangar')), bridge: nm(working().filter(p => ['command_watch', 'helm_watch', 'plot_course'].includes(p.duty))).concat(cap ? [fullName(cap)] : []).slice(0, 4) };
  const sy = sysOf(galeSys());
  return { seed: (S.seed ^ hstr('battle:' + S.t + ':' + (S.battles ? S.battles.n : 0))) >>> 0, tier, faction: o.faction || null, hailed: o.hailed || null, foeName: o.foeName || null, count: o.count || null, opening: o.opening || null, mission: o.mission || 'skirmish', crew, system: sy ? { id: sy.id, name: sy.name, star: sy.star || null } : null,
    gale: { ammo: (() => { const a = {}, L = o.loadout || {}, cap = D.battle.rules.loadoutCap; for (const k in mag()) a[k] = Math.max(0, Math.min(mag()[k], cap, L[k] != null ? L[k] : cap)); return a; })(), wing: o.wing != null ? o.wing : null, preset: o.preset || 'balanced', name: 'the ' + bareShip(S.shipName), hull, hullNow: Math.round(hull * cond / 100), shield: Math.round(R.shieldBase + (v.shields || 0) * R.shieldPer), guns: Math.round(R.gunsBase + (v.defense || 0) * R.gunsPerDefense), sensors: v.sensors || 0, mass: v.mass || 0, speed: 1, rooms, craft, colors: [S.paint && S.paint.hull || '#6a6e6a', S.paint && S.paint.trim || '#c8402a'] } };
}
function battleFinish(res) {   // the fight is over: what we got, what it cost
  const BR = D.battle.rules, out = { got: {}, xp: [], wear: 0, craft: [] }; if (!res) return out; S.battles = S.battles || { n: 0, won: 0, lost: 0 }; S.battles.n++;
  const won = res.result === 'won', n = (res.disabled || []).length, MI = (D.battle.missions || []).find(m => m.id === res.mission) || {};
  try { out.hailed = attackDone(res); } catch (e) {} try { factionsOnBattle(res); } catch (e) {} try { bountyOnBattle(res); } catch (e) {} try { threatOnBattle(res); } catch (e) {} try { deedOnBattle(res); } catch (e) {} try { invOnBattle(res); } catch (e) {}
  let share = won ? 1 : res.result === 'held' ? BR.rewards.partialOnRetreat : 0;   // v0.128: mission bonuses on top
  if (share && MI.salvageMul) share *= MI.salvageMul; if (MI.bonusPerSaved && res.saved) share += MI.bonusPerSaved * res.saved; if (MI.bonus && res.flagDown) share += MI.bonus;
  if (won && n && !res.noPrize && res.home && D.battle.rules.prizeOnWin !== false) { const f = (D.battle.factions || []).find(x => x.id === res.faction), z = makePrize((f && f.people) || 'poignant', true); if (z) { z.name = String(res.disabled[0].name || z.name).replace(/^the /i, ''); z.fromBattle = true; z.cls = res.disabled[0].cls || null; z.big = !!(HQK() && HQK().bigPrize.includes(z.cls)); S.stationMailQ = (S.stationMailQ || []).concat({ station: res.home, note: 'a prize ship from a fleet battle', payload: { v: 1, prize: z } }); out.prize = z.name; out.prizeAt = res.homeName || 'the station'; } }   // v0.136: a fleet battle's prize waits at the home station
  else if (won && n && !res.noPrize && D.battle.rules.prizeOnWin !== false) { const f = (D.battle.factions || []).find(x => x.id === res.faction), z = makePrize((f && f.people) || 'poignant'); if (z) { z.name = String(res.disabled[0].name || z.name).replace(/^the /i, ''); z.fromBattle = true; z.cls = res.disabled[0].cls || null; z.big = !!(HQK() && HQK().bigPrize.includes(z.cls)); out.prize = z.name; } }   // v0.128: one disabled ship stays behind to board, scrap or free (the usual prize choices)
  { // v0.129: medals and Battle Rank
    const RP = D.battle.rules.rankPoints || {}, got = [], md = id => (D.battle.medals || []).find(m => m.id === id), give = id => { if (md(id)) got.push(id); };
    if (won && (res.galeLostFrac || 0) < 0.05) give('flawless'); if (won && n >= 5) give('sweep'); if (res.mission === 'escort' && won && res.convoy && res.saved === res.convoy) give('shepherd');
    if (res.mission === 'flagship' && res.flagDown) give('giantkiller'); if (res.mission === 'holdout' && won) give('ironwall'); if (res.mission === 'blockade' && won && res.broke) give('breakout');
    if (won && res.revives) give('comeback'); if (won && (res.tier || 1) >= 3) give('deep');
    S.battles.medals = S.battles.medals || {}; for (const id of got) S.battles.medals[id] = (S.battles.medals[id] || 0) + 1;
    const r0 = battleRank().rank, pts = Math.round((RP[res.result] || 0) * (1 + (RP.perTier || 0) * ((res.tier || 1) - 1)) + got.length * (RP.perMedal || 0)); S.battles.pts = (S.battles.pts || 0) + pts; const r1 = battleRank().rank;
    out.medals = got.map(id => ({ id, label: md(id).label, icon: md(id).icon, about: md(id).about })); out.rankPts = pts; out.rank = r1 ? r1.label : null; out.rankUp = !!(r0 && r1 && r1.id !== r0.id);
    if (out.rankUp) log('⚔ Battle Rank: the crew now call you ' + r1.label + '.', 'good'); }
  if (res.replay && res.replay.setup) { S.battleReplays = S.battleReplays || []; const fac = (D.battle.factions || []).find(f => f.id === res.faction);   // v0.131: keep the last few fights to watch again
    S.battleReplays.unshift({ id: 'br' + S.uid++, t: S.t, result: res.result, mission: res.mission || 'skirmish', rounds: res.rounds || 0, vs: fac ? fac.label : '', setup: res.replay.setup, rec: res.replay.rec, me: res.replay.me || 'gale', fleet: !!res.mp, from: res.replay.from || null }); S.battleReplays.length = Math.min(S.battleReplays.length, D.battle.rules.replaysKept || 5); }
  { const lost = Math.max(0, (res.convoy || 0) - (res.saved || 0)), R2 = D.battle.rules;   // v0.135: rescuing crews after the fight
    if (lost && res.result !== 'lost') { const c = lost * (R2.rescueCredits || 30); S.res.credits = (S.res.credits || 0) + c; out.rescued = { freighters: lost, credits: c };
      if (res.home && !res.noPrize) { const pids = Object.keys(D.ppl || {}).filter(k => D.ppl[k].crew), pid = pids.length ? pids[Math.floor(rand() * pids.length)] : null; if (pid) { S.stationMailQ = (S.stationMailQ || []).concat({ station: res.home, note: 'rescued freighter crews', payload: { v: 1, rescued: { n: lost, pid } } }); out.rescued.toStation = res.homeName || 'the station'; } } /* v0.136: survivors who want a new start settle at the home station */
      log('⚔ We pulled the crews off ' + lost + ' crippled freighter' + (lost > 1 ? 's' : '') + '. Their owners paid ' + c + ' credits in thanks.', 'good'); }
    if ((res.alliesDown || []).length && res.result !== 'lost') { out.towed = res.alliesDown.slice(); log('⚔ We helped get ' + res.alliesDown.join(' and ') + ' clear of the fight.', 'info'); } }
  out.mission = MI.id ? { label: MI.label, icon: MI.icon, saved: res.saved || 0, convoy: res.convoy || 0 } : null;
  if (won) S.battles.won++; if (res.result === 'lost') S.battles.lost++;
  { const day = Math.floor(S.t / DAY); if (S.battles.day !== day) { S.battles.day = day; S.battles.today = 0; } S.battles.today++; }   // v0.129: the daily count
  if (res.share && res.share < 1) share *= res.share;   // v0.135: a fleet battle's salvage is split between the ships
  for (const k in BR.rewards.perTier) { const [a, b] = BR.rewards.perTier[k]; let got = 0; for (let i = 0; i < n; i++) got += Math.round((a + rand() * (b - a)) * (res.tier || 1)); got = Math.round(got * share); if (got > 0) { S.res[k] = (S.res[k] || 0) + got; out.got[k] = got; } }
  if (res.home && out.got) { const cargo = {}; for (const k in out.got) if (out.got[k] > 0) { cargo[k] = out.got[k]; S.res[k] = Math.max(0, (S.res[k] || 0) - out.got[k]); }   // v0.136: a fleet battle's salvage goes into our account at the home station
    if (Object.keys(cargo).length) { S.stationDrops = (S.stationDrops || []).concat({ station: res.home, bank: true, cargo, from: 'a fleet battle' }); out.banked = res.homeName || 'the station'; } }
  // wear: hull lost in battle becomes wear on the outer rooms, repaired the usual way
  const pts = Math.round((res.galeLostFrac || 0) * 100 * BR.wear.perPctHull); if (pts > 0) { const outer = S.rooms.filter(r => r.built && r.type !== 'lift').sort((a, c) => (hstr(a.uid + ':' + S.t) % 997) - (hstr(c.uid + ':' + S.t) % 997)).slice(0, BR.wear.rooms);
    for (const r of outer) r.cond = Math.max(30, (r.cond == null ? 100 : r.cond) - Math.round(pts / Math.max(1, outer.length))); out.wear = pts; }
  out.used = {}; for (const k in res.used || {}) { if (S.mag && S.mag[k] != null) { S.mag[k] = Math.max(0, S.mag[k] - res.used[k]); out.used[k] = res.used[k]; } } out.left = Object.assign({}, S.mag || {});
  for (const w of res.wings || []) { const c = (S.fleet || []).find(q => q.id === w.craftId); if (c) { c.cond = Math.min(c.cond || 100, w.down ? 25 : Math.max(30, Math.round(w.hullFrac * 100))); out.craft.push({ name: c.name, cond: c.cond }); } }
  // crew experience: whoever was at the stations that did the work
  const xp = BR.rewards.xp * (won ? 1 : 0.5), give = (duty, sk) => { for (const p of working().filter(q => q.duty === duty)) { gainXp(p, sk, xp); out.xp.push(fullName(p) + ' (' + D.skill[sk].label + ')'); } };
  give('gun_crew', 'marksmanship'); give('drone_ops', 'electrical'); give('helm_watch', 'piloting');
  for (let i = 0; i < (res.injured || 0); i++) { const ppl = working().filter(p => !p.isCaptain); if (!ppl.length) break; const p = ppl[Math.floor(rand() * ppl.length)]; p.health = Math.max(20, p.health - 15); plog(p, 'Hurt on a harpoon pod raid during a battle.'); out.hurt = (out.hurt || []).concat([fullName(p)]); }
  log((won ? '⚔ Victory: ' : res.result === 'lost' ? '⚔ We were beaten and pulled out: ' : res.result === 'withdrew' ? '⚔ We withdrew from the fight: ' : '⚔ They pulled back: ') + (Object.keys(out.got).length ? 'salvage ' + Object.entries(out.got).map(([k, v]) => v + ' ' + k).join(', ') : 'no salvage') + (pts ? '; the hull took a beating (rooms need repair)' : '') + '.', won ? 'good' : res.result === 'lost' ? 'bad' : 'info');
  return out;
}
function stationNote(what, who) { if (!S.station) return; const K = STN(); S.station.hist.unshift({ t: S.t, at: Date.now(), who: String(who || S.station.by || 'someone').slice(0, 60), what: String(what).slice(0, 120) }); S.station.hist.length = Math.min(S.station.hist.length, (K && K.history) || 200); }
function stationDonate(g, who) {   // supplies given to the station land in its stores
  if (!S.station) return 'Not a station.'; const why = giftShape(g) || (g.kind === 'animals' ? animalRoom(g.sp, g.n, g) : '') || (g.kind === 'goods' ? goodsRoom(g.n) : ''); if (why) return why;
  putGift(Object.assign({}, g, { src: null })); stationNote('donated ' + giftText(g), who); log('Donation from ' + (who || 'the fleet') + ': ' + giftText(g) + '.', 'good'); return '';
}
/* v0.82.2: rescue. People marked as transferred to a station who never made it into the station's save come back aboard. */
function lostTo(stName, stPeople) {   // stPeople: the station save's people; returns our people who never arrived there
  const me = bareShip(S.shipName), there = new Set(Object.values(stPeople || {}).filter(q => q && bareShip(q.fleetFrom || '') === me).map(q => q.name.first + ' ' + q.name.last));
  return S.order.map(P).filter(p => p && p.state === 'departed' && p.fleet && p.fleet.status === 'gone' && bareShip(p.fleet.to) === bareShip(stName) && !there.has(p.name.first + ' ' + p.name.last));
}
function bringBack(ids) {
  let n = 0; for (const id of ids) { const p = P(id); if (!p || p.state !== 'departed' || !p.fleet) continue;
    const was = p.fleet.was || (p.wokeAt || p.clone || p.fleetFrom ? 'active' : 'asleep');
    p.state = was === 'asleep' ? 'asleep' : 'active'; p.duty = null; p.fleet = null; delete p.cause; if (p.state === 'asleep') { p.reviveLeft = 0; } plog(p, 'Came back aboard: the transfer never reached the station.'); n++; }
  if (n) log('🚀 ' + n + ' crew whose transfer was lost came back aboard.', 'good'); return n;
}
function fleetHoldStation(mid, data, st) {   // crew leaving to live aboard a station
  const F = fleetState(); if (F.out[mid]) return 'Already sent.'; const lp = P(data.lead);
  if (!lp || !['active', 'asleep'].includes(lp.state)) return 'Only crew who are aboard, awake or in a pod, can move.'; if (lp.isCaptain) return 'The captain stays with the ship.'; if (inBrig(lp)) return 'Not while they’re in the brig.'; if (data.ids.length > sendMax(data.ids)) return 'That’s more than ' + sendMax(data.ids) + ' people at once.';
  const prev = {}; for (const id of data.ids) { const p = P(id); if (!p) continue; prev[id] = { state: p.state, duty: p.duty || null }; p.state = 'departed'; p.duty = null; p.fleet = { status: 'transit', to: bareShip(st.name), mid, st: st.id, was: prev[id].state }; if (S.heir === id) S.heir = null; }
  F.out[mid] = { kind: 'crew', to: st.id, toName: bareShip(st.name), at: S.t, ids: data.ids.slice(), prev, label: data.label };
  log(data.label + ' set off to live aboard ' + st.name + '.', 'info'); return '';
}
/* v0.74: the station bank — each captain's own safe-deposit account, separate from the station's stores (raids hit the stores, not the vault) */
function bankOf(key) { S.bank = S.bank || {}; return S.bank[key] || {}; }
function bankKey(g) { return g.kind === 'res' ? g.res : g.kind === 'credits' ? 'credits' : 'embryo:' + g.sp; }
function addStationPrize(z) {   // v0.136: a prize ship from a fleet battle waits at this station for whoever has the helm (board, strip, keep with a berth, or let go)
  if (!S.station || !z || !z.name) return 'Not a station.'; S.prizes = S.prizes || []; const C = CB(); if (!C) return 'Prizes are switched off.';
  const p = Object.assign({}, z, { id: 'prize' + S.uid++, loc: prizeLoc(), until: S.t + 3650 * DAY, waits: true, boarded: false }); S.prizes.push(p); stationNote('A prize ship, the ' + p.name + ', was brought in from a fleet battle. Whoever has the helm can board it, strip it, keep it (needs a free berth) or let it go.', 'the station'); return ''; }
function addRescued(n, pid, from) {   // v0.136: rescued freighter crews settle at this station as residents
  if (!S.station || !D.ppl[pid] || !D.ppl[pid].crew) return 'Not a station.'; n = Math.max(0, Math.min(6, Math.floor(n || 0))); const names = [];
  for (let i = 0; i < n; i++) { const id = 'r' + S.uid++, p = S.people[id] = Object.assign(makeVolunteer(pid), { id, pod: 'none', state: 'active', reviveLeft: 0, duty: null, trainSkill: null, health: 70, morale: 55, xp: {}, isCaptain: false, exposure: {}, joined: Math.floor(S.t / DAY) }); S.order.push(id); if (LIFEON()) lifeInit(p); names.push(fullName(p)); }
  if (names.length) stationNote('Rescued freighter crew settled here' + (from ? ' after ' + from : '') + ': ' + names.join(', ') + '.', 'the station'); return ''; }
function bankDeposit(key, who, g) { if (!S.station) return 'Not a station.'; const why = giftShape(g); if (why) return why; S.bank = S.bank || {}; const a = S.bank[key] = S.bank[key] || {}; a[bankKey(g)] = (a[bankKey(g)] || 0) + g.n; a._who = String(who || a._who || '').slice(0, 60); stationNote('put ' + giftText(g) + ' in the bank', who); return ''; }
function bankWithdraw(key, who, g) { if (!S.station) return 'Not a station.'; const why = giftShape(g); if (why) return why; const a = (S.bank || {})[key] || {}, k = bankKey(g); if ((a[k] || 0) < g.n) return 'Your account holds ' + Math.floor(a[k] || 0) + '.'; a[k] -= g.n; stationNote('took ' + giftText(g) + ' out of the bank', who); return ''; }
/* supplies sent from a station's stores to one of our colonies arrive after the trip (our own clock) */
function scheduleDrop(colId, g, days, from) { const c = (S.colonies || []).find(x => x.id === colId); if (!c) return 'No such colony.'; if (g.kind !== 'res') return 'Only supplies can go to a colony.'; S.drops = S.drops || []; S.drops.push({ col: colId, g, at: S.t + Math.max(0.2, days) * DAY, from: String(from || 'a station').slice(0, 40) }); log('📦 ' + giftText(g) + ' is on its way to ' + c.name + ' from ' + from + ': about ' + Math.max(1, Math.round(days)) + ' days.', 'info'); return ''; }
/* v0.149: supplies from a station to our own ship: instant when we're docked there, otherwise a courier flies them out */
function shipDrop(g, days, from) { const why = giftShape(g); if (why) return why; S.drops = S.drops || []; S.drops.push({ ship: true, g, at: S.t + Math.max(0.2, days) * DAY, from: String(from || 'a station').slice(0, 40) }); log('📦 ' + giftText(g) + ' is on its way to us from ' + from + ': about ' + Math.max(1, Math.round(days)) + ' days.', 'info'); return ''; }
function shipDropNow(g, from) { const why = giftShape(g) || (g.kind === 'animals' ? animalRoom(g.sp, g.n, g) : '') || (g.kind === 'goods' ? goodsRoom(g.n) : ''); if (why) return why; putGift(Object.assign({}, g, { src: null })); log('📦 ' + giftText(g) + ' came aboard from ' + String(from || 'the station').slice(0, 40) + '.', 'good'); return ''; }
function dropsDay() { if (!S.drops || !S.drops.length) return; const keep = []; for (const d of S.drops) { if (S.t < d.at) { keep.push(d); continue; }
    if (d.ship) { const room = d.g.kind === 'animals' ? animalRoom(d.g.sp, d.g.n, d.g) : d.g.kind === 'goods' ? goodsRoom(d.g.n) : ''; if (room) { if (!d.told) { d.told = 1; log('📦 The courier from ' + d.from + ' is waiting alongside: ' + room, 'warn'); } keep.push(d); continue; } putGift(Object.assign({}, d.g, { src: null })); log('📦 ' + giftText(d.g) + ' came aboard from ' + d.from + '.', 'good'); continue; } const c = (S.colonies || []).find(x => x.id === d.col); if (c) { c.res[d.g.res] = (c.res[d.g.res] || 0) + d.g.n; log('📦 ' + c.name + ' received ' + giftText(d.g) + ' from ' + d.from + '.', 'good'); } } S.drops = keep; }
/* v0.75: where a station is, in the id every game shares (or '' while it's moving) */
function stationSysGid() { if (!S.station) return ''; const g = id => { const q = sysOf(id); return !q || q.br || id === D.cluster.home.id || !S.station.code ? id : S.station.code + '_' + id; }; return S.map.trip ? '>' + g(S.map.trip.to) : g(S.map.here); }   // '>' + where it's headed, while it moves
/* v0.75: the trading hall — offers anyone in the fleet can take. The seller's goods wait in the hall; the buyer's payment goes to the seller's bank account here. */
function hallList() { return (S.hall || []).slice(); }
function hallPost(key, who, give, want) { if (!S.station) return 'Not a station.'; const why = giftShape(give) || giftShape(want); if (why) return why; S.hall = S.hall || []; if (S.hall.length >= ((STN() || {}).hallMax || 40)) return 'The hall is full.';
  const id = 'h' + S.uid++; S.hall.push({ id, key: String(key), who: String(who || '').slice(0, 60), give, want, t: S.t }); stationNote('offered ' + giftText(give) + ' for ' + giftText(want) + ' in the trading hall', who); return id; }
function hallBuy(id, key, who) { const L = S.hall || [], i = L.findIndex(x => x.id === id); if (i < 0) return { error: 'That offer is gone.' }; const o = L[i]; if (o.key === String(key)) return { error: 'That’s your own offer.' };
  L.splice(i, 1); const cut = Math.floor(o.want.n * (stc().fees.hall || 0) / 100), paid = Object.assign({}, o.want, { n: o.want.n - cut }); if (paid.n > 0) bankDeposit(o.key, o.who, paid); if (cut > 0) putGift(Object.assign({}, o.want, { n: cut, src: null }));
  stationNote('bought ' + giftText(o.give) + ' from ' + o.who + (cut ? ' (the hall kept ' + cut + ')' : ''), who); return { give: o.give, want: o.want }; }
function hallCancel(id, key) { const L = S.hall || [], i = L.findIndex(x => x.id === id && x.key === String(key)); if (i < 0) return 'Not your offer.'; const o = L.splice(i, 1)[0]; bankDeposit(o.key, o.who, o.give); return ''; }
/* v0.76: the captains' council. Any fleet captain proposes and votes (from anywhere); a vote runs a day of real time;
   most votes cast wins, a tie fails. Advisory: whoever holds the helm carries a passed vote out, or acts without one. */
function stc() { S.stc = S.stc || { props: [], fees: { dock: 0, hall: 0, biz: (STN() && STN().bizTaxDefault != null ? STN().bizTaxDefault : 10) }, banned: [] }; S.stc.fees = S.stc.fees || { dock: 0, hall: 0 }; S.stc.banned = S.stc.banned || []; return S.stc; }
function stcText(p) { const d = p.data || {};
  if (p.kind === 'law') { const L = lawDef(d.law), o = L && lawOpt(d.law, d.opt); return L && o ? L.label + ': ' + o.label.toLowerCase() : 'a law'; }
  if (p.kind === 'fee') { const F = (STN() || {}).council || { fees: {} }, f = F.fees[d.fee] || { label: d.fee }; return f.label + ' → ' + d.value; }
  if (p.kind === 'rename') return 'Rename the station “' + d.name + '”';
  if (p.kind === 'helm') return (d.allow ? 'Give back helm rights to ' : 'Take helm rights from ') + d.name;
  if (p.kind === 'move') return 'Move the station to ' + ((sysOf(d.sys) || { name: 'somewhere' }).name);
  return 'a proposal'; }
function stcPropose(kind, data, key, who, now) {
  if (!S.station) return 'Not a station.'; const K = stc(), C = (STN() || {}).council || { hours: 24, maxOpen: 12, fees: {} }; data = data || {};
  if (K.props.filter(p => p.status === 'open').length >= C.maxOpen) return 'Too many votes open at once.';
  if (kind === 'law') { const L = lawDef(data.law); if (!L || !L.options.some(o => o.id === data.opt)) return 'Pick a law and an option.'; }
  else if (kind === 'fee') { const f = C.fees[data.fee], v = Math.floor(Number(data.value)); if (!f || !(v >= 0) || v > f.max) return 'Pick a fee and an amount (0 to ' + (f ? f.max : 0) + ').'; data.value = v; }
  else if (kind === 'rename') { data.name = String(data.name || '').trim().slice(0, 40); if (!data.name) return 'Give the new name.'; }
  else if (kind === 'helm') { if (!data.key) return 'Pick a captain.'; data.name = String(data.name || 'a captain').slice(0, 60); data.allow = !!data.allow; }
  else if (kind === 'move') { if (!sysOf(data.sys)) return 'Pick where to.'; }
  else return 'Unknown kind of vote.';
  const p = { id: 'v' + S.uid++, kind, data, by: String(who || '').slice(0, 60), byKey: String(key), at: now, ends: now + C.hours * 3600000, votes: { [String(key)]: 'yes' }, status: 'open' };
  K.props.unshift(p); K.props.length = Math.min(K.props.length, 40); stationNote('proposed: ' + stcText(p), who); return p.id;
}
function stcVote(id, key, choice, now) { const p = stc().props.find(x => x.id === id); if (!p) return 'No such vote.'; stcTally(now); if (p.status !== 'open') return 'That vote has closed.'; if (!['yes', 'no'].includes(choice)) return 'Yes or no.'; p.votes[String(key)] = choice; return ''; }
function stcTally(now) { for (const p of stc().props) if (p.status === 'open' && now >= p.ends) { const v = Object.values(p.votes), y = v.filter(x => x === 'yes').length, n = v.length - y; p.status = y > n ? 'passed' : 'failed'; p.result = y + ' yes, ' + n + ' no'; stationNote('the council vote ' + (p.status === 'passed' ? 'passed' : 'failed') + ': ' + stcText(p) + ' (' + p.result + ')', 'the council'); } }
function stcCount(p) { const v = Object.values(p.votes || {}), y = v.filter(x => x === 'yes').length; return { yes: y, no: v.length - y }; }
function stcCarry(id, who) {   // the helm carries it out (a passed vote, or a captain acting without one)
  const K = stc(), p = K.props.find(x => x.id === id); if (!p) return 'No such vote.'; if (p.status === 'done') return 'Already done.'; const d = p.data;
  if (p.kind === 'law') applyLaw(d.law, d.opt, p.status === 'passed' ? 'the captains’ council voted for it' : 'the helm acted without a vote');
  else if (p.kind === 'fee') K.fees[d.fee] = d.value;
  else if (p.kind === 'rename') { S.station.name = d.name; S.shipName = d.name; }
  else if (p.kind === 'helm') { K.banned = K.banned.filter(k => k !== d.key); if (!d.allow) K.banned.push(d.key); }
  else if (p.kind === 'move') { const e = travel(d.sys); if (e) return e; }
  p.status = 'done'; stationNote('carried out: ' + stcText(p), who); return '';
}
function stcBanned(key) { return stc().banned.includes(String(key)); }
function adminCredits(n) { if (!ECO()) return 'The economy is switched off.'; econ().treasury += Math.round(+n || 0); return ''; }
function adminElection() { if (!FAC() || !OWN() || !D.cmd.elections) return 'Ownership is switched off.'; const vs = knownVillages(S.map.here).filter(v => !isRuined(v.id) && factionsAt(v.id).length);
  if (!vs.length) return 'No known place here with a ruling faction.'; const v = vs[0], top = factionsAt(v.id)[0]; S.fac = S.fac || { st: {}, rn: {}, rnDay: {}, log: [] }; S.fac.force = S.fac.force || {}; S.fac.force[top.f.id] = { s: 'election', until: facNow() + 24 }; FCACHE.lv = (FCACHE.lv || 0) + 1; return v.name; }
function stationTake(g) { takeGift(Object.assign({}, g, { src: null })); }
function stationGiveBack(g) { putGift(Object.assign({}, g, { src: null })); }
function stationInfo() { if (!S.station) return null; return { id: S.station.id, name: S.station.name, founder: S.station.founder, rooms: S.rooms.length, decks: S.decks.length, crew: working().length }; }
function fleetLeave() {
  const F = fleetState(); for (const mid of Object.keys(F.out)) fleetResolve(mid, 'returned');
  Object.assign(F, { joined: false, members: [], gales: {}, inbox: [], outbox: [], cursor: 0, galeAt: 0 });
  log('We left the fleet. The other ships fade from our screens: signal lost.', 'info'); return '';
}
function serialize() { return JSON.stringify(S); }
function load(json) {
  S = typeof json === 'string' ? JSON.parse(json) : json;
  S.genes = S.genes || {}; if (D.life && D.life.dna && D.life.dna.auto && !S.dnaV) for (const id of S.order || []) { const q = S.people[id]; if (q && !S.genes['person:' + id]) S.genes['person:' + id] = Object.assign(geneRec(q), { auto: true, at: q.diedAt || S.t || 0 }); }   // v0.53: everyone on file
  if (!S.dnaV) S.dnaV = 1;
  { const gone = (S.rooms || []).filter(r => ['keel_lance', 'prow_spike', 'prow_hammer'].includes(r.type)); if (gone.length) { S.stowed = S.stowed || { window: 0, parts: {} }; S.stowed.parts = S.stowed.parts || {};   // v0.134: the Keel Lance and prow fittings are hull parts now
    for (const r of gone) { S.stowed.parts[r.type] = (S.stowed.parts[r.type] || 0) + 1; S.parts = (S.parts || []).filter(q => q.room !== r.uid); } S.rooms = S.rooms.filter(r => !gone.includes(r)); try { S.log = S.log || []; log('The Keel Lance and prow fittings are hull parts now: yours are waiting in stowed parts, free to mount (Build → Hull parts).'); } catch (e) {} } }
  if (S.cfg && S.cfg.switches && S.cfg.switches.newsMood === undefined && D.morale) S.cfg.switches.newsMood = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.flightRaids === undefined) S.cfg.switches.flightRaids = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.intermingle === undefined) S.cfg.switches.intermingle = true;
  try { stationMasterBack(); } catch (e) {}   // v0.98.3: a station restored without its captain gets its Station Master back
  if (S.cfg && S.cfg.switches && S.cfg.switches.hours === undefined) S.cfg.switches.hours = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.mingle2 === undefined) S.cfg.switches.mingle2 = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.incidents === undefined) S.cfg.switches.incidents = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.traffic === undefined) S.cfg.switches.traffic = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.villages === undefined) S.cfg.switches.villages = true;
  if (S.cfg && S.cfg.switches && S.cfg.switches.npcCrews === undefined) S.cfg.switches.npcCrews = true;
  if (S.cfg && S.cfg.switches) for (const k in SWITCH_DEFAULTS) if (S.cfg.switches[k] === undefined) S.cfg.switches[k] = SWITCH_DEFAULTS[k];   // v0.107: saves from before a switch existed get it too
  if (S.cfg && S.cfg.switches && S.cfg.switches.leases === undefined) S.cfg.switches.leases = true;
  if (!S.tips) S.tips = { seen: {}, on: true, walk: { on: false, step: 0, offered: false } };   // v0.96: older saves are offered tips and the walkthrough once
  for (const id in S.people || {}) { const q = S.people[id], o = q && q.clone && q.cloneOf && S.people[q.cloneOf]; if (o && o.species && !q.species) q.species = o.species; }   // v0.87: clones that came out human
  for (const k in S.genes || {}) { const g = S.genes[k]; if (g && g.kind === 'person' && g.base && !g.base.species && S.people && S.people[g.pid] && S.people[g.pid].species) g.base.species = S.people[g.pid].species; }
  if (!S.lookV && S.people && D.story && D.story.looks && D.story.looks.build) { S.lookV = 1; for (const id in S.people) { const q = S.people[id]; if (q && q.look) lookFill(q.look, id, q.gender); } }
  if (!S.crewRolled && S.people && D.crewNames) { S.crewRolled = 1; const n = rollCrew(Object.keys(S.people)); if (n && S.log) log('📇 CAM re-checked the cryo records: ' + n + ' sleepers who were never woken have their own names and files now.', 'info'); }
  for (const id of S.order || []) { const q = S.people[id]; if (q && (!q.stats || typeof q.stats !== 'object')) { q.stats = {}; for (const st of D.stats) q.stats[st.id] = 3; } }   // v0.80: station captains were made without stats
  if (S.papers && !S.pressDone) { S.pressDone = 1; for (const pp of S.papers) pressNote(pp); }
  for (const r of S.rooms || []) { if (!r.built && !Number.isFinite(r.progress)) r.progress = r.cells.length * 3; if (r.up && !Number.isFinite(r.upProg)) r.upProg = 0; }   // v0.35.1: repair rooms stuck at NaN by the old admin button
  if (D.st) for (const id in S.people || {}) { const p = S.people[id]; if (p.duty && D.st.aliases[p.duty]) p.duty = D.st.aliases[p.duty]; if (p.prevDuty && D.st.aliases[p.prevDuty]) p.prevDuty = D.st.aliases[p.prevDuty]; }   // v0.29 folded duties
  for (const id in S.people || {}) { const q = S.people[id]; if (q && q.fleetFrom && q.partner) { const o = S.people[q.partner]; if (!o || o.partner !== q.id) delete q.partner; } if (q && q.fleetFrom && q.homeWith && !S.people[q.homeWith]) delete q.homeWith; }   // v0.82.1: arrivals' partner links pointed at someone back home
  if (S.seedShip || S.hqShip) { let n = 0; for (const id of Object.keys(S.people || {})) { const q = S.people[id]; if (/^S\d+$/.test(id) && q.state === 'asleep' && !q.seedCame && !(q.plog || []).some(e => /seed ship/.test(e.text || ''))) { delete S.people[id]; if (S.genes) delete S.genes['person:' + id]; n++; } } if (n) S.order = S.order.filter(id => S.people[id]); }   // v0.162: seed ships had picked up copies of the 300 template sleepers on load
  if (S.station) { let n = 0; for (const id of Object.keys(S.people || {})) if (/^S\d+$/.test(id) && S.people[id].state === 'asleep') { delete S.people[id]; if (S.genes) delete S.genes['person:' + id]; n++; } if (n) { S.order = S.order.filter(id => S.people[id]); if (S.suggestion && !S.people[S.suggestion.id]) S.suggestion = null; } }   // v0.82.1: stations had picked up copies of the 300 template sleepers
  { let added = 0; if (!S.station && !S.snapOf && !S.seedShip && !S.hqShip) for (const m of D.manifest.sleepers) if (S.people && !S.people[m.id]) { S.people[m.id] = Object.assign(JSON.parse(JSON.stringify(m)), { state: 'asleep', reviveLeft: 0, duty: null, trainSkill: null, health: 100, morale: 60, xp: {}, isCaptain: false, look: randomLook() }); S.order.push(m.id); added++; }
    if (added) (S.log = S.log || []).unshift({ t: S.t || 0, text: 'CAM: I finished restoring the cargo manifest. ' + added + ' more sleepers are listed in the cryo banks.', kind: 'cam' }); }   // v0.45: new sleepers merge into old saves
  if (S.battery == null) { S.battery = 0; S.batteryCap = 0; }   // saves from v0.1
  if (!S.decks) migrateToDecks();                                // saves from v0.1-v0.3
  if (S.decks.length === 1) { S.decks[0].name = S.decks[0].name || 'Main deck'; S.decks.push(...D.ship.start.extraDecks.map(extraDeck)); S.rooms.forEach(r => { r.deck = r.deck || 0; }); }  // v0.4
  if (!S.shafts) { S.shafts = []; for (const r of S.rooms.filter(q => q.type === 'lift')) { let sh = S.shafts.find(s => s.x === r.cells[0][0] && s.y === r.cells[0][1]); if (!sh) { sh = { id: S.uid++, x: r.cells[0][0], y: r.cells[0][1], from: r.deck || 0 }; S.shafts.push(sh); } r.shaft = sh.id; } }  // v0.5
  if (!S.windows) { S.windows = []; S.stowed = { window: 0 }; S.cfg.switches.heat = true; }  // v0.6
  if (S.cfg.switches.fleet == null) S.cfg.switches.fleet = false;   // v0.66: the fleet hub starts switched off
  if (S.decks.some(k => k.level === undefined)) setLevels();
  if (!S.parts) { S.parts = []; S.stowed.parts = S.stowed.parts || {}; S.paint = Object.assign({}, D.hp.paint.default); S.shipName = S.shipName || D.names.start; }  // v0.7
  if (!S.fleet) { S.fleet = [];   // v0.9: a ship that already has a hangar finds a shuttle in it
    const hg = S.rooms.find(r => r.type === 'hangar' && r.built);
    if (hg) { const c = newCraft('courier'); c.built = true; c.status = 'docked'; c.berth = hg.uid; S.fleet.push(c); log('CAM: Inventory turned up a working shuttle in the hangar. I have named it the ' + c.name + '.', 'cam'); } }
  if (!S.map) S.map = genCluster();   // v0.11: the star map
  ensureAt();   // v0.33: which world the Gale orbits
  if (!S.leads) S.leads = [];
  if (!S.fauna) { S.fauna = {}; S.studyFocus = null; }   // v0.15: planet life
  if (S.fauna && !S.rooms.some(r => r.type === 'xeno_lab' && r.held)) { const held = []; for (const k in S.fauna) for (const x of S.fauna[k]) if (x.held) held.push([x.id, x.held]); relink(); for (const [id, n] of held) { for (const x of Object.values(S.fauna).flat()) if (x.id === id) x.held = 0; putInLabs(id, n); } if (S.studyFocus) { const l = S.rooms.find(r => r.type === 'xeno_lab'); if (l) l.study = S.studyFocus; S.studyFocus = null; } }   // v0.30: per-lab holding
  if (!S.trophies) S.trophies = [];   // v0.17: decor and trophies
  if (!S.genes) { S.genes = {}; S.cloneJobs = []; }   // v0.19: the gene vault
  if (!S.peoples) { S.peoples = genPeoples(); S.encounter = null; }   // v0.20: the peoples
  if (!S.herds) { S.herds = []; S.vault = Object.fromEntries(D.hb.earth.map(e => [e.id, e.vault]));   // v0.16: the seed vault
    if (!S.rooms.some(r => r.type === 'seed_vault')) { const v = D.mods.seed_vault.variants[0].id; let done = false;
      for (let y = 6; y < 14 && !done; y++) for (let x = 6; x < 26 && !done; x++) { const cells = placeCells('seed_vault', x, y, { variant: v }); if (!fits(cells, 0)) { const r = addRoom('seed_vault', cells, true, v, 0, 'standard', 0); done = true; } }
      log('CAM: I have opened the seed vault records. Embryos of every Earth animal we carry are listed under Crew → Animals.', 'cam'); } }
  for (const k of ['ice', 'silicates', 'organics', 'chemicals', 'crystals', 'exotics']) if (S.res[k] === undefined) S.res[k] = 0;   // v0.12: more stores
  if (!S.vaultV) { S.vaultV = 1; if (D.ship.start.vault && S.decks.length > 1 && !S.rooms.some(r => r.variant === 'vault')) { const e = placeCryoVault(false); log(e ? 'CAM: I could not find room on the lower deck for the new cryo vault (' + e + '). The sleepers stay where they are.' : 'CAM: The sleepers now rest in one cryo vault at the back of the lower deck: all 300 pods, one crew, one set of repairs. Build a lift down and a corridor to it so the crew can reach it. Waking still works; my pod conveyors bring them up.', 'cam'); } }
  UNDO.length = 0;
  S.version = VERSION;
  { const pw0 = S.power && S.power.gen != null ? JSON.stringify(S.power) : null, bt0 = S.battery, bc0 = S.batteryCap; syncShafts(); relink(); powerStep(true); if (pw0) { S.power = JSON.parse(pw0); S.battery = bt0; S.batteryCap = bc0; } }   // v0.88: loading never changes the power reading (it's refreshed by the next day)
  return S;
}
/* v0.3 and older kept rooms in one row per deck. Move them onto the new deck grid:
   starting rooms go to their new spots, anything else is placed in the first free space that fits
   (or refunded if nothing fits). Built state, progress and condition carry over. */
function migrateToDecks() {
  const old = S.rooms || []; S.rooms = []; S.decks = [startDeck(), ...D.ship.start.extraDecks.map(extraDeck)]; delete S.cols;
  const used = new Set();
  for (const o of old) {
    const slot = D.ship.start.rooms.find((r, i) => r[0] === o.type && !used.has(i));
    let cells = null;
    if (slot) { used.add(D.ship.start.rooms.indexOf(slot)); cells = cellsOf(o.type, 'standard', 0).map(([a, b]) => [slot[1] + a, slot[2] + b]); }
    else {
      search: for (const rot of [0, 1]) for (let y = 0; y < DK().h; y++) for (let x = 0; x < DK().w; x++) {
        const c = cellsOf(o.type, 'standard', rot).map(([a, b]) => [x + a, y + b]);
        if (!fits(c) && c.every(([a, b]) => !DK().corr[gi(a, b)]) && c.some(([a, b]) => N4.some(([m, n]) => inB(a + m, b + n) && DK().corr[gi(a + m, b + n)]))) { cells = c; break search; }
      }
    }
    if (!cells) { const def = D.room[o.type]; for (const k in def.cost) S.res[k] += def.cost[k]; log(def.label + " didn't fit on the new deck plan; its materials were returned.", 'info'); continue; }
    const r = addRoom(o.type, cells, o.built, 'standard', 0, 'standard');
    r.uid = o.uid; r.cond = o.cond; r.progress = o.built ? 0 : Math.min(buildNeed(r) - 1, (o.progress || 0));
    relink();
  }
  log('The Virgin Gale was resurveyed: decks are now full floor plans you can build on.', 'cam');
}
function fingerprint() {
  const s = JSON.stringify(Object.assign({}, S, { lastReal: 0 }));
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

const api = {
  cargo, cargoUsed, cargoCap, adminCargo, goodsRoom, fleetBranch, TIER, exchangeHere, listedCompanies, sharePrice, shareWhy, buyShares, sellShares, colonyPlace, company, foundCompanyWhy, foundCompany, setCompany, companyWeek, companyDecide, claimRuins, charterWhy, charter, fortressIn, electionWhy, backCandidate, electionSupport, electionsDay, electionEnd, marketAt, galaxyPrices, marketInfo, cargoCost, satisfaction, satisfactionWord, stakes, landHolder, stakeValue, stakeWhy, buyStake, sellStake, residentsChoose, investHolding, setHolding, garrisonAdjust, holdingOut, stakesDay, garrisonWhy, takePlace, holdingsDay, collectHolding, giveUpHolding, handCaptiveJob, doubleCross, shadyJobCheck, isRuined, crewReact, deedWhy, deedBattle, startDeed, deedOnBattle, doRaid, startRacket, collectRacket, dropRacket, racketAmount, startBlockade, liftBlockade, blockadeDay, sabotage, razeChoose, shakeDown, startTraderDeed, traderOf, captiveValue, demandRansom, ransomDay, handOverCaptive, rivalsOf, maroon, keepSurvivor, makePrisoner, bounties, liveBounties, bountiesHere, heat, witnessChance, crime, payBounty, threats, addThreat, carriedBans, watchCheck, heatDay, threatAnswer, threatBattle, threatOnBattle, engageBounty, engineersIn, engineerById, engineersAt, engState, engineerWhy, modsOpen, modFits, buyMk4, fitMod, favourFor, doFavour, ledgerAdd, ledgerAll, influenceBoost, outputMul, scarcity, placeOwner, shipFaction, raiderFactionIn, holdings, standingMul, fjobs, boardOf, jobWhy, takeJob, dropJob, handOver, jobsDay, chartsFor, sellCharts, standingTier, craftHold, gatherDay, mkPlace, placeEconomy, factionState, placeState, placeBans, marketOf, tradeWhy, buyGood, sellGood, toStores, dumpGood, marketTick,
  setClock, facWorld, galaxyOf, factionById, powerOf, factionsIn, factionsAt, factionRank, powersIn, factionKnown, facStanding, standingWord, powerStanding, renownOf, renownWord, addRenown, addStanding, factionsDay, galaxySeedOf, politicsTick,
  VERSION, DAY, DECKS, setData, seedAlongsideWhy, seedAlongside, seedSendWhy, seedSendPeople, seedRecall, seedMoveRes, seedLaunchAlong, seedTakePeople, seedRoomFor, seedGiveBack, seedFollow, lawsIn, legalisedIn, sysCouncil, hasMajority, lobbyWhy, lobby, ownOfficialWhy, ownOfficial, dropOfficial, passLawWhy, passLaw, repealLaw, rigWhy, rigElection, politicsWeek, placeBans, frontsDay, landHolder, satisfaction, holdings, routeWhy, frontAddRoute, frontDropRoute, bribeWhy, setBribe, setHaven, frontWeek, coupCost, coupChance, coupWhy, coup, companyReachList, frontReachList, frontPresence, launderCap, launderWhy, launder, frontCaught, hqSendWhy, hqSendPeople, hqCaptives, hqHireWhy, hqHire, hqTakePeople, hqUndo, vesselKind, hqRoomCounts, hqSyncRooms, hqCost, hqGiveOptions, hqWhy, hqStart, hqDrop, makeHQShip, fillSortie, fronts, frontById, frontWhy, foundFront, frontReach, setAsFront, frontHeat, frontTrail, payFront, cutFront, breakoutFor, attackWhy, attackSetup, leaseSpotsAll, seedComeAlong, seedRejoinWhy, seedRejoin, seedReadyWhy, seedDepart, surplusDay, setSurplus, ixRisk, ixDay, interdict, ixAnswer, ixOdds, ixOutcome, surrender, surrenderWhy, heldPeople, buyBackHeld, welcomeBack, heldDay, craftPack, packShape, craftRoom, takeCraftPack, ferryPilots, ferryDays, ferryWhy, ferrySend, ferriesDue, ferryDone, ferryWait, ferryHome, seedYardInfo, trailAdd, trailLocal, trailWord, trailsList, invs, invDay, invBribe, invStopPaying, invScare, invFrame, invBattle, invRemoveWhy, invRemove, invOnBattle, invExpose, invPers, herdGift, giftableHerds, shipDrop, shipDropNow, adminCredits, adminElection, jobsOf, jobAllowLeft, jobText, jobPost, jobCancel, jobsInfo, jobTakeIn, jobDoneIn, jobCanHandIn, jobHandOut, jobTakenMark, jobNote, putGift, peopleSystems, animalRoom, shipCondition, careInfo, addStationPrize, addRescued, battleStations, battleOn, battlesLeft, battleRank, okRooms, magCap, mag, fabricateWhy, fabricate, battleCrew, battleWhy, battleSetup, battleFinish, bookingDone, flightObj, flightPath, interceptPlan, flightsOut, meetCraft, catchUpWhy, sendEscort, meetWhy, planMeet, meetsStep, meetPack, meetDone, seedTakeAboard, seedHandBack, divertWhy, divertRun, runPath, pathAt, lineStops, lineRun, bookLine, bookingsStep, tenantRaidsDay, leaveDay, leaveText, answerLeave, findRoll, findOptions, workFind, findKind, findsDay, seedColoniesDay, seedBuildWhy, startSeedBuild, seedLaunchWhy, launchSeed, makeSeedShip, seedHandover, seedBreakUp, adoptSeedColony, adoptSeedBreakUp, seedLost, seedGrowWhy, colonyRelayWhy, buildColonyRelay, podFor, canLaunchPod, launchPod, podPoint, podCost, watchAlerts, answerAlert, watchWaits, locSys, hopToStation, stationMove, anchorSys, canHullCell, setHullCell, stationPullNote, pullShare, stationPullNow, sortiePlan, canSortie, launchSortie, autoSortie, sortieOut, bedsAll, bunkFor, npcDockNow, refreshDock, tripPoint, canStop, stopTravel, resumeTravel, retargetHop, crewNames, crewOf, rosterOf, slotAt, slotHist, whyLeft, settlersOf, npcTaken, raidOutcome, shipFates, fateOf, forcedEnds, npcLifeInfo, knownAboard, dismissFriends, shipById, pullMap, myPull, SWITCH_DEFAULTS, canInvite, inviteAboard, distressOdds, answerDistress, letDistressGo, rescueWreck, decideRescued, villagesIn, knownVillages, villageCount, villageById, discoverVillage, revealOnPlanet, villageOffer, villageTrade, villageFolk, neighboursOf, vstate, trafficNow, trafficHere, trafficMet, peopleName, hailShip, tradeOffer, tradeWith, swapNews, farFamilyDay, cultureDay, incidentMaybe, incidentsOpen, answerIncident, banned, unban, crewRel, tenantFamilies, barNightCfg, setBarNight, barNightNow, nextBarNight, partyNow, throwStationParty, lifeEvent, lifeEvInfo, eventIdsToday, sharedLifeEvents, openAt, hoursText, roomHours, roomOpen, bizHours, bizOpenNow, dayOff, leaseAtRoom, bizTakeMul, balProd, balUse, setBalance, resetBalance, visitorLoad, adminRestoreStation, adminStationSupplies, coRel, coRelAdd, coRelWord, renegOdds, renegotiate, swapLease, leaseReqs, answerReq, setTeamBase, teamGuardPower, teamBusy, answerRoute, routeMissing, news, lease, leaseCo, leaseActive, leaseById, leaseBoard, leaseDeals, leaseTerms, leaseSpots, canLease, signLease, endLease, leaseTraffic, leaseTierCap, leasePerk, hireTeams, teamOdds, teamReady, visitorsOnBoard, clearGuests, setGuests, guestsHere, guestLeaves, colonyVisitors, metInfo, sharedMet, flightsOnMap, myGuns, groupDefense, sharedTrails, taxRate, colTax, colRemit, setColonyTax, canColBiz, openColBiz, closeColBiz, bizFair, canDealBiz, dealBiz, colonyForMail, friendColonies, flightAttackForTest: o => flightAttack(o), craftOut, craftWhere, threatInfo, lureOf, colSpare, colKeep, basedAt, canBaseCraft, baseCraft, recallCraft, canColonyCraft, colonyCraft, freightPlan, canFreight, sendFreight, addFreightRoute, dropFreightRoute, destName, attackTrail, addContract, raidTrail, relayPoints, relayHop, canBuildRelay, buildRelay, newsMood, evRegion, pickKindForTest: () => pickKind(), gunneryInfo: () => gunnery(), adminFinishAll, adminEvent, chartedBy, lostTo, bringBack, rollCrew, lookFill, lookText, nameSwapOnce, knownNames, rollable, fleetOn, fleetState, fleetGroup, fleetCanSend, sendMax, sendAwake, fleetCanTransfer, fleetPackCrew, giftText, giftShape, fleetGiftCheck, fleetHold, fleetResolve, fleetParse, fleetCheckIn, fleetMailText, fleetAccept, fleetInfo, fleetLeave, resLabel, bareShip, fleetApply, fleetMarks, fleetBranches, brCode, faunaOf, shipSnapshot, snapKey, fleetEvFollow, fleetEventIn, fleetEvOut, fleetHzLog, fleetDockInfo, fleetCanDock, fleetDock, dockShared, dockMood, fleetShoreLeave, canDockHere, fleetTradeCheck, fleetTradePaid, giftStore, makeStation, stationNote, stationDonate, stationInfo, stationTake, stationGiveBack, fleetHoldStation, bankOf, bankDeposit, bankWithdraw, scheduleDrop, sysOf, stationSysGid, hallList, hallPost, hallBuy, hallCancel, stc, stcText, stcPropose, stcVote, stcTally, stcCount, stcCarry, stcBanned, inBranch, brOf, viaPortal, gidOf, lidOf, genClusterFor, pantryMix, dietVariety, dietMood, giveOrder, ordersOf, traderHere, tradePrice, buyFromTraders, hireable, hireSpecialist, bribeCase, chalTick, chalView, claimChal, claimAllChal, rerollChal, chalReady, metric, placeCryoVault, vaultReach, colPens, colPenUsed, canHerdDown, herdDown, herdUp, setColonyLaw, payRansom, rescueOdds, canRescue, rescue, grantIndependence, negotiate, rejoin, canRetake, retake, currencies, exchange, colPop, teleport, runCrew, jumpCraft, runLeg, runPlan, canRun, launchRun, runWhat, addRoute, dropRoute, galeSys, econ, wallet, wageOf, moneyHabit, credFmt, bizKind, bizSlots, openBizIn, canOpenBiz, openBiz, closeBiz, econReport, bizOf, prodReport, autoTeam, setNoAway, copyPlan, setPlan, captureDNA, mishapDay, pressNote, spawnHazard, outfitOf, hearing, habitOf, canShoreLeave, shoreLeave, investigateDay, relOf, lifeInit, closeOnes, hardship, closeDay, weddingsDay, calendarDay, adminColony, bdims, canMoveBld, moveBld, demolishBld, colonySnapshot, colonyUndoCount, colonyUndo, setMinimum, setGovernor, setColonyMode, setDirectives, answerColonyProposal, answerColonyRequest, loyaltyWord, colonyNeed, sitesOf, foundingWarnings, colonyById, colonistsOf, canPlace, placeColony, setColonyPath, growClaim, bldNeed, bldLinked, colonyNet, autoSpot, pickSleepers, foundingCheck, foundColony, autoJobs, setColonyJob, colonySlots, colonyStats, colonyHere, shipToColony, colonyToShip, moveToColony, moveToShip, renameColony, inClaim, bldAt, printPaper, ourBreeds, breedsAboard, makeFertile, renameBreed, setHerdRule, cullHerd, canGiftAnimal, giftAnimal, council, meetUltimatum, proposeLaw, forceLaw, canPropose, appoint, setEdict, answerProposal, councilSeatOf, councillors, cMul, workMul, tally, lawDef, makePrize, prizesHere, prizeById, prizeAct, prisonerAct, brigCap, brigUsed, faceArmor, exposureOf, pickHazard, setStanding, standingOf, stepOptions, hazardPick, evKind, warnHours, evadeOdds, exposedRooms, resolveHazard, newGame, createCaptain, wake, canWake, assign, setHeir, build, canBuild, demolish, setCorridor, addHull, canAddHull, repairSection, sealedSections, mass, connInfo, corridorLive, isLinked, addDeck, canAddDeck, shaftStatus, shipStats, gunnery, genPeoples, attWord, studyLanguage, peopleHere, canDeal, gift, trade, shareTech, encounterOptions, answerEncounter, geneList, bankDNA, canClone, startClone, setFavor, canMutate, mutateHerd, relation, canCross, crossOdds, crossbreed, releaseFit, canRelease, releaseHerd, herdMut, decorSlots, canDecor, addDecor, removeDecor, decorValue, decorMorale, herdDef, penSpace, penUsed, canThaw, thaw, toPens, canAdopt, adopt, faunaOf, speciesById, allKnownSpecies, holdCap, heldTotal, holdFree, setStudy, releaseSpecimens, genCluster, tripFor, canTravel, travel, chartLevel, sensorRange, planetById, lyBetween, upgradeCost, canUpgrade, upgradeRoom, upgradeNeed, craftStats, craftCost, craftNeed, berths, canBuildCraft, buildCraft, craftReady, canRefit, refit, renameCraft, scrapCraft, missionFuel, missionDays, placeThrough, canMount, mount, unmount, previewHull, faceOpen, partPower, setPaint, renameShip, nameFor, canWindow, addWindow, removeWindow, windowFacing, windowsOf, deckOrder, deckBelow, moveRoom, canMove, moveCost, repaint, snapshot, undo, undoCount, relink, roomAt, cellsOf, maskCells, placeCells, variantOf, fits,
  launch, canLaunch, zoneMutation, mutations, statOf, tolerances, dose, canReverse, reverseMutation, missionExposure, tierOf, missionTargets, missionPhase, decide, missionOdds, missionAvailable, MISSION_DEFS, advance, catchUp, serialize, load, fingerprint,
  effSkill, isOffRole, dutyOptions, flows, slots, okCount, shiftOutput, powerStep, awake, working, sleepers, fullName, beds, hasRoom, roomOk, computeSuggestion,
  bestAt, feud, oneCrew, canAmbassador, sendAmbassador, recallAmbassador, orbitHere, hopFor, canFly, flyTo, orbitIx, feedStep, rep, repWord, sentence, captainHand, camHand, sandbox, capBusy, inBrig, grudgeOf, targetBusy, geneList, putInLabs, labCap, labHeld, labStaff, clearStudy, freezeSpecimen, thawSpecimen, frozenCap, frozenTotal, out0, stationOfDuty, stationDuties, staffed, suitCost, scrapModule, kill, ageOf, stageOf, partnerOf, canRomance, makeChild, yearNow, couple, breakup, setLock, setManager, mgrState, officer, openPlaces, roleEff, specFor, roleOdds, lifeOf, setShift, relWord, LIFEON, buildQueue, setPriority, stripSection, buildNeed, isAlien, humanBody, homeType, homeBiome, aliensOf, canRecruit, recruit, declineOffer, homeCap, hasHome, tuneHabitat, unease, canFreeze, freeze,
  get S() { return S; }, get D() { return D; }, on: f => listeners.push(f), rand: () => rand(),
};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
