/* SPACED: Manifest — interface (v0.1). Reads/writes the simulation only through SIM's actions. */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app'), live = $('#live');
const FILES = { shipStats: 'ship_stats.json', hullParts: 'hull_parts.json', shipNames: 'ship_names.json', crewNames: 'names.json', morale: 'morale.json', freight: 'freight.json', changes: 'changes.json', leases: 'leases.json', hours: 'hours.json', traffic: 'traffic.json', villages: 'villages.json', factions: 'factions.json', commodities: 'commodities.json', tips: 'tips.json', craft: 'craft.json', upgrades: 'upgrades.json', cluster: 'cluster.json', planets: 'planets.json', missionRules: 'mission_rules.json', exposures: 'exposures.json', exposureRules: 'exposure_rules.json', mutationLooks: 'mutation_looks.json', fauna: 'fauna.json', husbandry: 'husbandry.json', decor: 'decor.json', peoples: 'peoples.json', life: 'life.json', managers: 'managers.json', stations: 'stations.json', missionFeed: 'mission_feed.json', paper: 'paper.json', colonies: 'colonies.json', economy: 'economy.json', challenges: 'challenges.json', fleet: 'fleet.json', events: 'events.json', council: 'council.json', rooms: 'rooms.json', skills: 'skills.json', duties: 'duties.json', missions: 'missions.json', departments: 'departments.json',
  config: 'game_config.json', manifest: 'manifest_v01.json', story: 'story.json', resources: 'resources.json', stats: 'stats.json', audio: 'audio.json', ship: 'ship_modules.json', battle: 'battle.json' };
const UI = { tab: 'ship', speed: 1, paused: false, sheet: null, lastDay: -1, settings: { big: false, calm: false, pauseMenus: true, pauseWarn: true, eventSlow: true }, toastT: 0, lastLogLen: 0 };
window.UI_DEBUG = UI; UI.openSurrender = id => openSurrender(id); UI.homeNews = t => HOME.news(t); UI.updatesAll = () => updatesAll(); UI.renderAll = () => renderAll(); UI.openFerry = k => openFerry(k); UI.ferryTick = () => ferryTick(); UI.openShipCard = id => openShipCard(id); UI.openMarket = id => openMarket(id); UI.openBoard = id => openBoard(id); UI.openEngineer = id => openEngineer(id); UI.openShady = id => openShady(id); UI.openStakes = id => openStakes(id); UI.openHolding = id => openHolding(id); UI.openFaction = id => openFaction(id); UI.startBattle = (o, sv) => startBattle(o, sv); UI.openHandbook = q => openHandbook(q); UI.bugReportText = () => bugReportText(); UI.openWhatsNew = s => openWhatsNew(s); UI.T = { fleetLive: () => fleetLive(), stationList: () => stationList(), stationEngine: id => stationEngine(id), needsYou: () => needsYou(), sta: () => STA, fst: () => FST, stn: () => STN(), saveHelm: () => saveHelm(), home: () => HOME }; UI.openVault = openVault; UI.openVisitor = p => openVisitor(p); UI.portrait = (...a) => portrait(...a); UI.openPerson = openPerson;
try { UI.statusOpen = localStorage.getItem('manifest.statusOpen') !== '0'; } catch (_) {}
document.addEventListener('toggle', e => { if (e.target && e.target.id === 'statusbox') { UI.statusOpen = e.target.open; try { localStorage.setItem('manifest.statusOpen', e.target.open ? '1' : '0'); } catch (_) {} } }, true);   // read-only peek for the test harness
let D, S, HOME = null;   // HOME: our own ship's engine; SIM can be a station's while we hold its helm (v0.72)

/* ---------- boot ---------- */
async function boot() {
  try {
    const d = {};
    await Promise.all(Object.entries(FILES).map(async ([k, f]) => { const r = await fetch('data/' + f); if (!r.ok) throw new Error(f); d[k] = await r.json(); }));
    SIM.setData(d); D = d; HOME = SIM;
  } catch (e) { app.innerHTML = '<p class="loading">Could not load game data (' + esc(e.message) + '). If you opened the file directly, use the GitHub Pages link instead.</p>'; return; }
  try { Object.assign(UI.settings, JSON.parse(localStorage.getItem('spaced-manifest-settings') || '{}')); } catch (e) {}
  applySettings();
  AUDIO.init(D.audio, UI.settings.audio);
  const unlock = () => AUDIO.unlock();
  document.addEventListener('pointerdown', unlock, true); document.addEventListener('keydown', unlock, true);
  const SOUND = { woke: 'wake', revived: 'revived', built: 'build', podDied: 'death', captainDied: 'death', missionBack: 'mission_back',
    starving: 'alert', air: 'alert', power: 'alert', broken: 'alert', act2: 'confirm', act3: 'confirm', aiPicked: 'cam', offline: 'cam' };
  SIM.on(ev => {
    if (ev.type === 'log' && (ev.kind === 'cam' || ev.kind === 'alert')) announce(ev.text);
    if (ev.type === 'event' && SOUND[ev.key] && !S.offlineRun) AUDIO.play(SOUND[ev.key]);
  });
  const saved = await STORE.loadAuto();
  app.removeAttribute('aria-busy');
  if (saved && saved.json) {
    SIM.load(saved.json); S = SIM.S;
    if (!S.captain && !S.over) return startIntro();
    const away = S.lastReal ? Date.now() - S.lastReal : 0;
    const summary = SIM.catchUp(away);
    renderGame();
    if (summary) toast('While you were away: ' + summary, 7000);
  } else startIntro();
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
}
/* v0.94: the new layout. On a wide screen (room for the usual centre column plus two side columns) pages use the sides;
   narrower screens keep everything in the centre column, with drawers and sheets where the new layout needs them. */
const WIDE_MIN = 1750;
function newLayout() { return !!UI.settings.wide; }
function isWide() { return newLayout() && innerWidth >= WIDE_MIN; }
function applyWide() { const w = isWide(); document.body.classList.toggle('wide', w); const t = document.getElementById('top'); if (t) document.documentElement.style.setProperty('--toph', (t.offsetHeight + (document.getElementById('cambar') || { offsetHeight: 0 }).offsetHeight) + 'px'); return w; }
function setSides(l, r) { const a = document.getElementById('wl'), b = document.getElementById('wr'); if (a && a.innerHTML !== (l || '')) a.innerHTML = l || ''; if (b && b.innerHTML !== (r || '')) b.innerHTML = r || ''; }
addEventListener('resize', () => { const was = document.body.classList.contains('wide'); if (applyWide() !== was && typeof S !== 'undefined' && S && document.getElementById('main')) renderMain(); });
function applySettings() {
  document.body.classList.toggle('big', !!UI.settings.big); applyWide();
  document.body.classList.toggle('calm', !!UI.settings.calm);
  try { localStorage.setItem('spaced-manifest-settings', JSON.stringify(UI.settings)); } catch (e) {}
}
function announce(t) { const p = document.createElement('p'); p.textContent = t; live.appendChild(p); while (live.childNodes.length > 5) live.removeChild(live.firstChild); }
function toast(t, ms) {
  let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = t; clearTimeout(UI.toastT); UI.toastT = setTimeout(() => el.remove(), ms || 3500);
}
async function save() {
  const H = HOME && HOME.S; if (!H || !H.captain) return;
  H.lastReal = Date.now(); H.leftPaused = !!UI.paused;
  for (const id in STA.keep) if (STA.keep[id].local) { try { await storeStation(id, STA.keep[id].X, false); } catch (e) {} }
  if (atHelm() && HOME.S.localSt && HOME.S.localSt[STA.id]) await storeStation(STA.id, STA.X, false);
  await STORE.autosave(HOME.serialize(), Math.floor(H.t / HOME.DAY), HOME.VERSION);
}

/* ---------- art: portraits and icons ---------- */
function mutMap(p) { const o = {}; if (p && p.exposure) for (const x of SIM.mutations(p)) o[x.zone] = Object.assign({ tier: x.m.tier, type: x.m.type }, D.mutationLooks.types[x.m.type]); return o; }
/* Head changes on the small portrait: glowing eyes, the zone's color, and the tier 3 shape. */
function headFx(mz) {
  const H = mz.head; if (!H) return { eyes: '#06070a', skin: null, top: '' };
  const c = esc(H.color), g = esc(H.glow);
  const shapes = { crest: `<path d="M27 12 L32 0 L37 12Z" fill="${c}"/>`, caps: `<ellipse cx="22" cy="13" rx="6" ry="4" fill="${c}"/><ellipse cx="42" cy="13" rx="6" ry="4" fill="${c}"/>`,
    spikes: `<path d="M22 14 L24 3 L27 13Z M30 12 L32 1 L34 12Z M37 13 L40 3 L42 14Z" fill="${c}"/>`, frills: `<path d="M18 22 L6 14 L10 30Z M46 22 L58 14 L54 30Z" fill="${c}"/>`,
    horns: `<path d="M24 14 Q18 4 14 2 Q20 8 22 16Z M40 14 Q46 4 50 2 Q44 8 42 16Z" fill="${g}"/>`, antennae: `<path d="M27 12 L22 1 M37 12 L42 1" stroke="${c}" stroke-width="1.5"/><circle cx="22" cy="2" r="2" fill="${g}"/><circle cx="42" cy="2" r="2" fill="${g}"/>`,
    elongate: `<ellipse cx="32" cy="12" rx="11" ry="11" fill="${c}"/>`, facets: `<path d="M20 15 L25 5 L32 11 L39 5 L44 15Z" fill="${g}"/>`, tendrils: `<path d="M24 40 Q22 48 26 56 M40 40 Q42 48 38 56" stroke="${c}" stroke-width="2" fill="none"/>` };
  return { eyes: g, skin: H.tier >= 2 ? H.color : null, top: H.tier >= 3 ? (shapes[H.head] || '') : '' };
}
/* The full body, with every zone's changes. Used in the person panel. */
function bodySVG(p, size) {
  const look = p.look || {}, mz = mutMap(p), s = size || 120, skin = esc(look.skin || '#c98d63'), suit = esc(look.suit || '#6e7a6a');
  const Z = z => mz[z], col = (z, base) => Z(z) && Z(z).tier >= 2 ? esc(Z(z).color) : base, H = headFx(mz);
  const A = Z('arms'), L = Z('legs'), Tq = Z('torso'), I = Z('internal');
  const stilt = L && L.tier >= 3 && L.legs === 'stilts', tail = L && L.tier >= 3 && L.legs === 'tail', tent = A && A.tier >= 3 && A.arms === 'tentacles';
  let o = `<svg class="bodyfig" viewBox="0 0 60 100" width="${s * 0.6}" height="${s}" role="img" aria-label="Full body of ${esc(p.name ? p.name.first : 'this person')}${Object.keys(mz).length ? ', with the changes listed beside it' : ''}"><rect width="60" height="100" fill="#0b1120" rx="4"/>`;
  // legs
  const tleg = L && L.tier >= 3 && L.legs === 'tentacles';
  if (tleg) o += `<path d="M25 56 C 20 70 30 80 18 94" stroke="${esc(L.color)}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M35 56 C 40 70 30 80 42 94" stroke="${esc(L.color)}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  else if (tail) o += `<path d="M30 56 Q30 80 46 92 Q50 95 52 90" stroke="${esc(L.color)}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  else { const lh = stilt ? 40 : 32, lw = stilt ? 5 : 7; o += `<rect x="${29 - lw}" y="56" width="${lw}" height="${lh}" fill="${col('legs', suit)}" stroke="#06070a"/><rect x="31" y="56" width="${lw}" height="${lh}" fill="${col('legs', suit)}" stroke="#06070a"/>`;
    const fy = 56 + lh; if (L && L.tier === 1) o += `<ellipse cx="25" cy="${fy}" rx="4" ry="2" fill="${esc(L.color)}"/><ellipse cx="35" cy="${fy}" rx="4" ry="2" fill="${esc(L.color)}"/>`;
    if (L && L.tier >= 3 && L.legs === 'roots') o += `<path d="M25 ${fy} l-5 6 M25 ${fy} l0 7 M25 ${fy} l5 6 M35 ${fy} l-5 6 M35 ${fy} l0 7 M35 ${fy} l5 6" stroke="${esc(L.color)}" stroke-width="1.5"/>`;
    if (L && L.tier >= 3 && L.legs === 'veins') o += `<path d="M25 58 L24 72 L26 86 M35 58 L36 72 L34 86" stroke="${esc(L.glow)}" stroke-width="1.4" fill="none"/>`;
    if (L && L.tier >= 3 && L.legs === 'webbing') o += `<path d="M22 70 L16 82 L22 84Z M38 70 L44 82 L38 84Z" fill="${esc(L.color)}"/>`; }
  // torso
  o += `<rect x="19" y="26" width="22" height="32" rx="4" fill="${col('torso', suit)}" stroke="${I && I.tier >= 2 ? esc(I.glow) : '#06070a'}" stroke-width="${I && I.tier >= 2 ? 1.5 : 1}"/>`;
  if (Tq && Tq.tier === 1) o += `<ellipse cx="34" cy="38" rx="4" ry="3" fill="${esc(Tq.color)}"/>`;
  if (Tq && Tq.tier === 2) o += `<path d="M20 36 H40 M20 44 H40" stroke="#06070a" stroke-width=".8" opacity=".6"/>`;
  if (Tq && Tq.tier >= 3) o += ({ shell: `<path d="M17 50 Q16 22 30 22 Q44 22 43 50Z" fill="${esc(Tq.color)}" stroke="#06070a"/><path d="M20 32 H40 M19 40 H41" stroke="#06070a" stroke-width=".8"/>`, core: `<circle cx="30" cy="40" r="7" fill="${esc(Tq.glow)}" opacity=".35"/><circle cx="30" cy="40" r="3.5" fill="${esc(Tq.glow)}"/>`,
    growths: `<circle cx="24" cy="34" r="3" fill="${esc(Tq.color)}" stroke="#06070a"/><circle cx="35" cy="46" r="3.5" fill="${esc(Tq.color)}" stroke="#06070a"/><circle cx="33" cy="31" r="2" fill="${esc(Tq.color)}" stroke="#06070a"/>`,
    fins: `<path d="M41 30 L52 36 L41 46Z" fill="${esc(Tq.color)}" stroke="#06070a"/>`, frost: `<path d="M19 27 L15 20 L22 26 M41 27 L45 20 L38 26" stroke="${esc(Tq.glow)}" stroke-width="2"/>` })[Tq.torso] || '';
  // arms
  if (tent) o += `<path d="M18 30 C 8 40 20 48 10 62" stroke="${esc(A.color)}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M42 30 C 52 40 40 48 50 62" stroke="${esc(A.color)}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  else { o += `<rect x="11" y="28" width="7" height="24" rx="3" fill="${col('arms', suit)}" stroke="#06070a"/><rect x="42" y="28" width="7" height="24" rx="3" fill="${col('arms', suit)}" stroke="#06070a"/>`;
    const hc = A ? esc(A.color) : skin; o += `<circle cx="14.5" cy="54" r="3" fill="${hc}" stroke="#06070a"/><circle cx="45.5" cy="54" r="3" fill="${hc}" stroke="#06070a"/>`;
    if (A && A.tier >= 3) o += ({ claws: `<path d="M12 56 L13 62 L15 57 L16 62 L17 56Z M43 56 L44 62 L46 57 L47 62 L48 56Z" fill="${esc(A.glow)}"/>`, blades: `<path d="M11 38 L3 58 L12 50Z M49 38 L57 58 L48 50Z" fill="${esc(A.glow)}" stroke="#06070a" stroke-width=".6"/>`,
      sparks: `<path d="M12 30 L16 36 L12 42 L16 48 M48 30 L44 36 L48 42 L44 48" stroke="${esc(A.glow)}" stroke-width="1.2" fill="none"/>`, veins: `<path d="M14 30 L15 40 L13 50 M46 30 L45 40 L47 50" stroke="${esc(A.glow)}" stroke-width="1.4" fill="none"/>`, vines: `<path d="M11 32 Q18 36 11 40 Q18 44 11 48 M49 32 Q42 36 49 40 Q42 44 49 48" stroke="${esc(A.color)}" stroke-width="1.5" fill="none"/>` })[A.arms] || ''; }
  // head
  o += `<rect x="27" y="21" width="6" height="6" fill="${skin}" stroke="#06070a"/>`;
  if (H.top && mz.head.head === 'elongate') o += `<ellipse cx="30" cy="8" rx="8" ry="9" fill="${esc(mz.head.color)}" stroke="#06070a"/>`;
  o += `<circle cx="30" cy="15" r="9" fill="${H.skin ? esc(H.skin) : skin}" stroke="#06070a"/><path d="M21 13 Q30 3 39 13 Q35 9 30 9 Q25 9 21 13Z" fill="${esc(look.hair || '#1c1a17')}"/>`;
  const fh = { beard: `<path d="M21 15 Q22 25 30 25 Q38 25 39 15 Q36 21 30 20 Q24 21 21 15Z" fill="${esc(look.hair || '#1c1a17')}"/>`, goatee: `<path d="M28 20 Q30 25 32 20Z" fill="${esc(look.hair || '#1c1a17')}"/>`, mustache: `<path d="M27 19 Q30 17.5 33 19Z" fill="${esc(look.hair || '#1c1a17')}"/>` }[look.face]; if (fh) o += fh;   // v0.82
  o += `<circle cx="27" cy="16" r="1.3" fill="${Object.keys(mz).length ? H.eyes : esc(look.eyes || H.eyes)}"/><circle cx="33" cy="16" r="1.3" fill="${Object.keys(mz).length ? H.eyes : esc(look.eyes || H.eyes)}"/>`;
  if (look.acc === 'glasses' || look.acc === 'round_glasses') o += `<g fill="none" stroke="#06070a" stroke-width=".8"><circle cx="27" cy="16" r="2.4"/><circle cx="33" cy="16" r="2.4"/><path d="M29.4 16 H30.6"/></g>`;
  if (H.top && mz.head.head !== 'elongate') o += `<g transform="translate(14 0) scale(0.5)">${H.top}</g>`;
  return o + '</svg>';
}
function portrait(look, size, dead, mz) {
  look = look || {}; const s = size || 64, hc = esc(look.hair || '#1c1a17');
  const capS = '<path d="M16 30 Q14 10 32 9 Q50 10 48 30 Q44 18 32 18 Q20 18 16 30Z"/>';
  const back = { long: '<path d="M14 50 Q10 10 32 9 Q54 10 50 50 L46 50 Q46 22 32 18 Q18 22 18 50Z"/>', afro: '<circle cx="32" cy="23" r="20"/>', locs: '<path d="M13 54 Q9 10 32 8 Q55 10 51 54 L46 54 L45 30 L19 30 L18 54Z"/>',
    ponytail: '<path d="M45 18 Q58 24 53 46 Q49 38 46 28Z"/>' }[look.hairStyle] || '';
  const hair = {
    buzz: '<path d="M18 26 Q32 10 46 26 L46 22 Q32 6 18 22Z"/>', short: capS,
    long: '<path d="M16 30 Q14 10 32 9 Q50 10 48 30 Q44 18 32 18 Q20 18 16 30Z"/>',
    bun: '<circle cx="32" cy="8" r="7"/><path d="M17 28 Q16 11 32 11 Q48 11 47 28 Q42 18 32 18 Q22 18 17 28Z"/>',
    crest: '<path d="M27 4 L37 4 L36 24 L28 24Z"/>', bald: '',
    curly: '<circle cx="18" cy="23" r="5"/><circle cx="22" cy="15" r="5.5"/><circle cx="31" cy="11" r="6"/><circle cx="41" cy="14" r="5.5"/><circle cx="46" cy="22" r="5"/>',
    braids: capS + '<rect x="13" y="26" width="5" height="26" rx="2.5"/><rect x="46" y="26" width="5" height="26" rx="2.5"/>',
    ponytail: capS, mohawk: '<path d="M28 3 L36 3 L36 23 L28 23Z"/>',
    afro: '<path d="M17 26 Q17 14 32 13 Q47 14 47 26 Q42 19 32 19 Q22 19 17 26Z"/>',
    undercut: '<path d="M17 24 Q18 9 34 9 Q50 10 47 21 Q40 14 30 16 Q22 18 17 24Z"/>',
    locs: capS + '<path d="M19 30 L18 52 M24 30 L23 50 M40 30 L41 50 M45 30 L46 52" stroke="' + hc + '" stroke-width="3" fill="none"/>',
    pixie: '<path d="M16 28 Q15 10 32 9 Q49 10 48 26 Q42 16 30 21 Q22 21 16 28Z"/>',
  }[look.hairStyle] || '';
  const sh = { slim: 'M12 64 Q14 48 32 46 Q50 48 52 64Z', broad: 'M3 64 Q5 45 32 43 Q59 45 61 64Z', heavy: 'M1 64 Q1 41 32 41 Q63 41 63 64Z' }[look.build] || 'M8 64 Q10 46 32 44 Q54 46 56 64Z';
  const face = { stubble: `<path d="M20 34 Q32 47 44 34" stroke="${hc}" stroke-width="3.5" opacity=".35" fill="none"/>`, mustache: `<path d="M26.5 34.6 Q32 32 37.5 34.6 Q32 36 26.5 34.6Z" fill="${hc}"/>`,
    beard: `<path d="M18 30 Q19 47 32 47 Q45 47 46 30 Q44 40 37 38.5 Q32 40.5 27 38.5 Q20 40 18 30Z" fill="${hc}" stroke="#06070a" stroke-width="1"/>`, goatee: `<path d="M28 38.5 Q32 46 36 38.5 Q32 40.5 28 38.5Z" fill="${hc}"/>` }[look.face] || '';
  const eye = mz ? headFx(mz).eyes : null, ec = esc(look.eyes || '#3b2a1a');
  const eyes = eye ? `<circle cx="26.5" cy="28" r="1.8" fill="${eye}"/><circle cx="37.5" cy="28" r="1.8" fill="${eye}"/>` : `<circle cx="26.5" cy="28" r="2" fill="${ec}"/><circle cx="37.5" cy="28" r="2" fill="${ec}"/><circle cx="26.5" cy="28" r=".85" fill="#06070a"/><circle cx="37.5" cy="28" r=".85" fill="#06070a"/>`;
  const acc = { glasses: '<g fill="none" stroke="#06070a" stroke-width="1.3"><rect x="22" y="25" width="9" height="6" rx="1.5"/><rect x="33" y="25" width="9" height="6" rx="1.5"/><path d="M31 27.5 H33"/></g>',
    round_glasses: '<g fill="none" stroke="#06070a" stroke-width="1.3"><circle cx="26.5" cy="28" r="4"/><circle cx="37.5" cy="28" r="4"/><path d="M30.5 28 H33.5"/></g>',
    earring: '<circle cx="18.4" cy="33.5" r="1.4" fill="#f0c040" stroke="#06070a" stroke-width=".6"/>',
    headband: '<path d="M18 20 Q32 12 46 20 L46.5 23.5 Q32 15.5 17.5 23.5Z" fill="#c9534a" stroke="#06070a" stroke-width="1"/>' }[look.acc] || '';
  const scarf = look.acc === 'scarf' ? '<path d="M21 42 Q32 49 43 42 L45 48 Q32 55 19 48Z" fill="#c9534a" stroke="#06070a" stroke-width="1.5"/>' : '';
  return `<svg class="portrait" viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
<rect width="64" height="64" fill="#0b1120"/>
${back ? `<g fill="${hc}" stroke="#06070a" stroke-width="1.5">${back}</g>` : ''}<path d="${sh}" fill="${esc(look.suit || '#6e7a6a')}" stroke="#06070a" stroke-width="2"/>
<rect x="27" y="36" width="10" height="10" fill="${esc(look.skin || '#c98d63')}" stroke="#06070a" stroke-width="2"/>${scarf}
${(mz && mz.head && mz.head.tier >= 3 && mz.head.head === 'elongate') ? `<ellipse cx="32" cy="16" rx="12" ry="14" fill="${esc(mz.head.color)}" stroke="#06070a" stroke-width="2"/>` : ''}<ellipse cx="32" cy="27" rx="14" ry="16" fill="${esc((mz && headFx(mz).skin) || look.skin || '#c98d63')}" stroke="#06070a" stroke-width="2"/>
${face}<g fill="${hc}" stroke="#06070a" stroke-width="1.5">${hair}</g>
${eyes}${mz && headFx(mz).top && mz.head.head !== 'elongate' ? headFx(mz).top : ''}
<path d="M27 36 Q32 38 37 36" stroke="#06070a" stroke-width="1.6" fill="none"/>${acc}
${dead ? '<path d="M6 6 L58 58" stroke="#ff6b4a" stroke-width="3"/>' : ''}</svg>`;
}
const ICON = {
  food: '<rect x="3" y="3" width="10" height="10" rx="2" fill="#8fd18a"/>',
  water: '<path d="M8 1 Q14 9 8 15 Q2 9 8 1Z" fill="#4fc2b2"/>',
  air: '<circle cx="8" cy="8" r="6" fill="none" stroke="#d9e8f0" stroke-width="2.5"/>',
  fuel: '<path d="M3 14 L8 2 L13 14Z" fill="#f0a63a"/>',
  metals: '<path d="M2 6 L8 2 L14 6 L14 12 L8 15 L2 12Z" fill="#9aa3a8"/>',
  parts: '<path d="M8 1 L10 5 L15 6 L11 9 L12 15 L8 12 L4 15 L5 9 L1 6 L6 5Z" fill="#c8a46a"/>',
  medicine: '<path d="M6 1 H10 V6 H15 V10 H10 V15 H6 V10 H1 V6 H6Z" fill="#ff6b4a"/>',
  research: '<path d="M8 1 L15 8 L8 15 L1 8Z" fill="#b48ad8"/>',
  power: '<path d="M9 1 L3 9 H8 L6 15 L13 6 H8Z" fill="#ffd24a"/>',
  people: '<circle cx="8" cy="5" r="3.5" fill="#f1e6d0"/><path d="M2 15 Q8 6 14 15Z" fill="#f1e6d0"/>',
  trust: '<circle cx="8" cy="8" r="6.5" fill="none" stroke="#4fc2b2" stroke-width="2"/><circle cx="8" cy="8" r="2.5" fill="#4fc2b2"/>',
};
const icon = k => `<svg viewBox="0 0 16 16" aria-hidden="true">${ICON[k] || ''}</svg>`;
const TABICON = {
  ship: '<path d="M2 12 Q12 4 22 12 Q12 20 2 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  crew: '<circle cx="8" cy="8" r="3" fill="currentColor"/><circle cx="16" cy="8" r="3" fill="currentColor"/><path d="M2 20 Q8 11 14 20M10 20 Q16 11 22 20" stroke="currentColor" stroke-width="2" fill="none"/>',
  manifest: '<rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8 H16 M8 12 H16 M8 16 H13" stroke="currentColor" stroke-width="2"/>',
  missions: '<path d="M4 20 L12 3 L20 20 L12 15Z" fill="none" stroke="currentColor" stroke-width="2"/>',
  log: '<path d="M5 5 H19 M5 10 H19 M5 15 H19 M5 20 H13" stroke="currentColor" stroke-width="2"/>',
  menu: '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>',
};
const DEPTCOL = { command: '#c98a2e', helm: '#d9a85a', flight: '#b5562b', engineering: '#7d6a4a', life_support: '#4f8a84', agriculture: '#6e8a4a',
  husbandry: '#8a6e4a', medical: '#a8504a', science: '#6a5a8a', fabrication: '#7a7a6a', logistics: '#5a6a7a', galley: '#a8783a',
  security: '#5a4a4a', education: '#4a6a8a', comms: '#3a7a8a', eva: '#6a6a6a', culture: '#8a5a7a' };

/* ---------- intro + creator ---------- */
function startIntro() {
  if (!SIM.S || !SIM.S.order) SIM.newGame((Date.now() % 2147483647) >>> 0);
  S = SIM.S;
  dialogue(D.story.opening, () => creator());
}
function dialogue(lines, done, vars) {
  let i = 0, scene = '';
  AUDIO.music('opening');
  app.innerHTML = `<div class="intro"><div class="stage" id="stage"></div><div class="dialog-box" role="region" aria-label="Story">
    <div class="who" id="dwho"></div><p class="line" id="dline" aria-live="polite"></p>
    <div class="row"><button class="btn primary" id="dnext">Continue</button><button class="btn" id="dskip">Skip</button></div></div></div>`;
  const show = () => {
    const l = lines[i];
    if (l.scene && l.scene !== scene) {
      scene = l.scene;
      if (UI.sceneCtl) { UI.sceneCtl.dispose(); UI.sceneCtl = null; }
      const st = $('#stage');
      if ((scene === 'space' || scene === 'approach') && V3D.ok && !UI.settings.flat) {
        st.innerHTML = `<div class="scene3d"><p class="sr-only">${scene === 'space' ? 'The Virgin Gale, a long industrial ship with a spinning habitat ring, drifts past a ringed orange gas giant.' : 'The ship turns toward a cluster of bright young stars beyond the gas giant.'}</p></div>`;
        UI.sceneCtl = V3D.exterior(st.firstChild, scene);
      } else st.innerHTML = sceneSVG(scene);
    }
    if (l.sound) AUDIO.play(l.sound);
    if (l.who === 'CAM') AUDIO.play('cam');
    $('#dwho').textContent = l.who || '';
    $('#dline').textContent = l.text.replace(/\{(\w+)\}/g, (_, k) => (vars || {})[k] || '');
    $('#dnext').textContent = i === lines.length - 1 ? 'Begin' : 'Continue';
  };
  const finish = () => { if (UI.sceneCtl) { UI.sceneCtl.dispose(); UI.sceneCtl = null; } done(); };
  $('#dnext').onclick = () => { i++; if (i >= lines.length) finish(); else show(); };
  $('#dskip').onclick = finish;
  show(); $('#dnext').focus();
}
/* Placeholder cutscene art, drawn in code. The v0.3 art pass replaces these with the 3D look. */
function sceneSVG(name) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = n => Array.from({ length: n }, () => `<circle cx="${(rnd() * 400).toFixed(1)}" cy="${(rnd() * 240).toFixed(1)}" r="${(rnd() * 1.3 + .3).toFixed(2)}" fill="#f4ead2" opacity="${(rnd() * .7 + .3).toFixed(2)}"/>`).join('');
  const ship = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-60" y="-4" width="120" height="8" rx="3" fill="#4f534e" stroke="#06070a" stroke-width="1.5"/>
    <ellipse cx="10" cy="0" rx="6" ry="20" fill="none" stroke="#9a9d92" stroke-width="4"/><rect x="-46" y="-9" width="10" height="18" fill="#b5562b" stroke="#06070a"/><rect x="-32" y="-9" width="10" height="18" fill="#6e7a6a" stroke="#06070a"/>
    <path d="M60 -6 L74 0 L60 6Z" fill="#8a8f86" stroke="#06070a"/><circle cx="-64" cy="0" r="4" fill="#ff8a3a"/><circle cx="-66" cy="0" r="7" fill="#ff8a3a" opacity=".25"/>
    ${[...Array(6)].map((_, i) => `<rect x="${-14 + i * 4}" y="-1" width="2" height="2" fill="#f0a63a"/>`).join('')}</g>`;
  const pods = (y, k, n) => Array.from({ length: n }, (_, i) => { const x = 200 + (i - (n - 1) / 2) * 46 * k; return `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-17" y="-34" width="34" height="68" rx="15" fill="#1d3a3a" stroke="#06070a" stroke-width="2"/><rect x="-11" y="-26" width="22" height="52" rx="10" fill="#4fc2b2" opacity=".35" class="glow"/><ellipse cx="0" cy="-12" rx="6" ry="7" fill="#0b1120" opacity=".5"/></g>`; }).join('');
  const frost = Array.from({ length: 40 }, () => { const x = 120 + rnd() * 160, y = 30 + rnd() * 180; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l${(rnd() * 10 - 5).toFixed(1)} ${(rnd() * 10 - 5).toFixed(1)}" stroke="#e6f4f2" stroke-width="1" opacity=".6"/>`; }).join('');
  const S_ = {
    space: [`A small ship drifts across a field of stars.`, `<rect width="400" height="240" fill="#0b1120"/><g class="drift">${stars(90)}</g><g class="glide">${ship(120, 130, .9)}</g>`],
    approach: [`The ship moves toward a cluster of bright young stars.`, `<rect width="400" height="240" fill="#0b1120"/>${stars(60)}
      ${[[250, 70, '#f0a63a', 9], [290, 95, '#4fc2b2', 6], [230, 105, '#f4ead2', 5], [310, 60, '#ff8a6a', 4], [270, 125, '#f4ead2', 3]].map(([x, y, c, r]) => `<circle cx="${x}" cy="${y}" r="${r * 3}" fill="${c}" opacity=".12" class="twinkle"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('')}
      <g class="push">${ship(150, 170, 1.5)}</g>`],
    cryo: [`Rows of frosted cryo pods glow faintly in a dark bay.`, `<rect width="400" height="240" fill="#0d1414"/><rect x="0" y="0" width="400" height="8" fill="#4fc2b2" opacity=".5" class="flicker"/>
      <path d="M0 240 L130 120 L270 120 L400 240Z" fill="#141c1c"/>${pods(120, .55, 7)}${pods(150, .75, 5)}${pods(195, 1, 4)}`],
    pod: [`Close up: a frosted pod lid, someone faint behind the glass.`, `<rect width="400" height="240" fill="#0d1414"/><rect x="110" y="16" width="180" height="214" rx="70" fill="#1d3a3a" stroke="#06070a" stroke-width="4"/>
      <rect x="124" y="30" width="152" height="186" rx="60" fill="#4fc2b2" opacity=".28"/><ellipse cx="200" cy="96" rx="26" ry="30" fill="#0b1120" opacity=".45"/><path d="M150 216 Q200 150 250 216Z" fill="#0b1120" opacity=".45"/>
      ${frost}<ellipse cx="150" cy="200" rx="90" ry="16" fill="#e6f4f2" opacity=".12" class="fog"/><ellipse cx="260" cy="210" rx="90" ry="14" fill="#e6f4f2" opacity=".1" class="fog2"/>`],
    podopen: [`The pod lid lifts. Warm light spills in.`, `<rect width="400" height="240" fill="#0d1414"/><rect x="110" y="16" width="180" height="214" rx="70" fill="#14110f" stroke="#06070a" stroke-width="4"/>
      <rect x="110" y="16" width="180" height="214" rx="70" fill="#f0a63a" opacity=".0" class="spill"/>
      <g class="lid"><rect x="110" y="16" width="180" height="214" rx="70" fill="#1d3a3a" stroke="#06070a" stroke-width="4"/><rect x="124" y="30" width="152" height="186" rx="60" fill="#4fc2b2" opacity=".25"/>${frost}</g>
      <ellipse cx="200" cy="220" rx="150" ry="22" fill="#e6f4f2" opacity=".18" class="fog"/>`],
    cam: [`CAM's lens: rings of amber and teal light, slowly pulsing.`, `<rect width="400" height="240" fill="#0b0d10"/>
      <circle cx="200" cy="120" r="92" fill="#14110f" stroke="#2a2420" stroke-width="10"/><circle cx="200" cy="120" r="70" fill="none" stroke="#f0a63a" stroke-width="3" opacity=".8"/>
      <g class="spin"><path d="M200 42 A78 78 0 0 1 278 120" fill="none" stroke="#4fc2b2" stroke-width="4" stroke-linecap="round"/><path d="M200 198 A78 78 0 0 1 122 120" fill="none" stroke="#4fc2b2" stroke-width="2" stroke-linecap="round" opacity=".6"/></g>
      <g class="pulse"><circle cx="200" cy="120" r="34" fill="#4fc2b2" opacity=".85"/><circle cx="200" cy="120" r="14" fill="#e6f4f2"/></g>`],
  };
  const sc = S_[name] || S_.space;
  return `<svg class="scene scenein" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${sc[0]}">${sc[1]}</svg>`;
}
const STATS6 = ['might', 'agility', 'wit', 'grit', 'tech', 'presence'];
function creator() {
  const L = D.story.looks, pick = a => a[Math.floor(Math.random() * a.length)];
  const c = { first: '', last: '', gender: 'woman', attraction: 'both', age: 35, background: 'officer',
    stats: { might: 2, agility: 2, wit: 2, grit: 2, tech: 2, presence: 2 },
    look: { skin: pick(L.skin), hair: pick(L.hair), hairStyle: pick(L.hairStyle), suit: pick(L.suit), build: 'average', height: 1, eyes: pick(L.eyes || ['#3b2a1a']), face: 'none', acc: 'none' } };
  const POINTS = 6, spent = () => STATS6.reduce((a, k) => a + c.stats[k], 0) - 12;
  const randLooks = () => { c.look = { skin: pick(L.skin), hair: pick(L.hair), hairStyle: pick(L.hairStyle), suit: pick(L.suit), build: pick(L.build || ['average']), height: pick([0.94, 1, 1.06]), eyes: pick(L.eyes || ['#3b2a1a']), face: c.gender === 'man' && Math.random() < 0.5 ? pick((L.face || ['none']).filter(f => f !== 'none')) : 'none', acc: pick(L.acc || ['none']) }; };
  const LB = L.labels || {}, lab = (k, v) => (LB[k] && LB[k][v]) || v;
  const randStats = () => { for (const k of STATS6) c.stats[k] = 2; for (let n = 0; n < POINTS; n++) { const k = pick(STATS6.filter(s => c.stats[s] < 6)); c.stats[k]++; } };
  const sw = (key, list) => `<div class="swatches" role="radiogroup" aria-label="${key}">${list.map((col, i) =>
    `<button type="button" class="swatch" role="radio" aria-checked="${c.look[key] === col}" aria-label="${key} ${esc(((L.labels || {})[key] || {})[col] || 'option ' + (i + 1))}" data-k="${key}" data-v="${col}" style="background:${col}"></button>`).join('')}</div>`;
  const draw = () => {
    const left = POINTS - spent();
    app.innerHTML = `<div class="creator"><h1>Captain's record</h1><p class="muted">CAM recovered fragments. Fill in the rest. You can change your mind until you confirm.</p>
    <div class="creator-grid"><div class="creator-preview card"><div style="display:flex;justify-content:center">${portrait(c.look, 160)}</div>
      <p style="text-align:center;margin:.5em 0 0"><strong>${esc((c.first + ' ' + c.last).trim() || 'Unnamed')}</strong><br><span class="muted">${esc(D.story.backgrounds.find(b => b.id === c.background).label)}</span></p></div>
    <div>
     <section class="card"><h2>Name</h2>
      <div class="row" style="flex-wrap:nowrap"><label class="field" style="flex:1"><span>First name</span><input type="text" id="cfirst" maxlength="20" value="${esc(c.first)}"></label>
      <label class="field" style="flex:1"><span>Last name</span><input type="text" id="clast" maxlength="20" value="${esc(c.last)}"></label></div>
      <div class="row" style="flex-wrap:nowrap"><label class="field" style="flex:1"><span>Gender</span><select id="cgender"><option value="woman"${c.gender === 'woman' ? ' selected' : ''}>Woman</option><option value="man"${c.gender === 'man' ? ' selected' : ''}>Man</option></select></label>
      <label class="field" style="flex:1"><span>Attracted to</span><select id="cattr">${['men', 'women', 'both'].map(v => `<option value="${v}"${c.attraction === v ? ' selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label>
      <label class="field" style="flex:1"><span>Age</span><input type="number" id="cage" min="21" max="70" value="${c.age}"></label></div></section>
     <section class="card"><h2>Appearance</h2><button class="btn small" id="rlooks">Randomize looks</button>
      <h3 style="margin-top:10px">Skin</h3>${sw('skin', L.skin)}<h3 style="margin-top:10px">Hair color</h3>${sw('hair', L.hair)}
      <label class="field"><span>Hair style</span><select id="chs">${L.hairStyle.map(h => `<option value="${h}"${c.look.hairStyle === h ? ' selected' : ''}>${esc(lab('hairStyle', h))}</option>`).join('')}</select></label>
      ${L.eyes ? `<h3>Eye color</h3>${sw('eyes', L.eyes)}
      <div class="row" style="flex-wrap:wrap"><label class="field" style="flex:1"><span>Build</span><select id="cbuild">${['slim', 'average', 'broad', 'heavy'].map(b => `<option value="${b}"${c.look.build === b ? ' selected' : ''}>${esc(lab('build', b))}</option>`).join('')}</select></label>
      <label class="field" style="flex:1"><span>Height</span><select id="cheight">${[[0.94, 'Shorter'], [1, 'Average'], [1.06, 'Taller']].map(([h, t]) => `<option value="${h}"${Math.abs((c.look.height || 1) - h) < 0.03 ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <div class="row" style="flex-wrap:wrap"><label class="field" style="flex:1"><span>Facial hair</span><select id="cface">${L.face.map(f => `<option value="${f}"${c.look.face === f ? ' selected' : ''}>${esc(lab('face', f) || 'None')}</option>`).join('')}</select></label>
      <label class="field" style="flex:1"><span>Accessory</span><select id="cacc">${[...new Set(L.acc)].map(f => `<option value="${f}"${c.look.acc === f ? ' selected' : ''}>${esc(lab('acc', f) || 'None')}</option>`).join('')}</select></label></div>` : ''}
      <h3>Suit color</h3>${sw('suit', L.suit)}</section>
     <section class="card"><h2>Background</h2><div class="bgcards" role="radiogroup" aria-label="Background">${D.story.backgrounds.map(b =>
       `<button type="button" class="bgcard" role="radio" aria-checked="${c.background === b.id}" data-bg="${b.id}"><strong>${esc(b.label)}</strong><br><span class="muted" style="font-size:.85rem">${esc(b.about)}</span></button>`).join('')}</div></section>
     <section class="card"><h2>Stats</h2><p class="muted" style="margin:0 0 6px">Points left: <strong id="pleft">${left}</strong>. Each stat runs 1–6.</p>
      <button class="btn small" id="rstats">Randomize stats</button>
      ${STATS6.map(k => { const st = D.stats.find(x => x.id === k); return `<div class="stat-row"><span><strong>${st.label}</strong> <span class="muted" style="font-size:.85rem">${esc(st.about)}</span></span>
        <button class="btn small" data-dec="${k}" aria-label="Lower ${st.label}"${c.stats[k] <= 1 ? ' disabled' : ''}>−</button><output aria-live="polite" aria-label="${st.label}">${c.stats[k]}</output>
        <button class="btn small" data-inc="${k}" aria-label="Raise ${st.label}"${c.stats[k] >= 6 || left <= 0 ? ' disabled' : ''}>+</button></div>`; }).join('')}</section>
     <div class="row" style="margin:12px 0 40px"><button class="btn primary" id="cdone">Confirm and take command</button><span id="cerr" class="warn" role="alert"></span></div>
    </div></div></div>`;
    const keep = () => { c.first = $('#cfirst').value.trim(); c.last = $('#clast').value.trim(); c.gender = $('#cgender').value; c.attraction = $('#cattr').value; c.age = Math.max(21, Math.min(70, +$('#cage').value || 35)); c.look.hairStyle = $('#chs').value; if ($('#cbuild')) { c.look.build = $('#cbuild').value; c.look.height = +$('#cheight').value; c.look.face = $('#cface').value; c.look.acc = $('#cacc').value; } };
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { keep(); c.look[b.dataset.k] = b.dataset.v; draw(); focusSel(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`); });
    app.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { keep(); c.background = b.dataset.bg; draw(); focusSel(`[data-bg="${b.dataset.bg}"]`); });
    app.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { keep(); const k = b.dataset.inc; if (c.stats[k] < 6 && spent() < POINTS) c.stats[k]++; draw(); focusSel(`[data-inc="${k}"]`); });
    app.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { keep(); const k = b.dataset.dec; if (c.stats[k] > 1) c.stats[k]--; draw(); focusSel(`[data-dec="${k}"]`); });
    $('#rlooks').onclick = () => { keep(); randLooks(); draw(); focusSel('#rlooks'); };
    $('#rstats').onclick = () => { keep(); randStats(); draw(); focusSel('#rstats'); };
    $('#chs').onchange = () => { keep(); draw(); focusSel('#chs'); };
    for (const k of ['#cbuild', '#cheight', '#cface', '#cacc']) { const el = $(k); if (el) el.onchange = () => { keep(); draw(); focusSel(k); }; }
    ['#cfirst', '#clast'].forEach(s => $(s).oninput = () => { keep(); });
    $('#cdone').onclick = () => {
      keep();
      if (!c.first) { $('#cerr').textContent = 'Give your captain a first name.'; $('#cfirst').focus(); return; }
      if (spent() < POINTS) { $('#cerr').textContent = 'Spend all your stat points (' + (POINTS - spent()) + ' left).'; return; }
      SIM.createCaptain(c); S = SIM.S;
      SIM.S.log.push({ t: S.t, text: 'Captain ' + SIM.fullName(S.people.CAPT) + ' takes command of The Virgin Gale.', kind: 'good' });
      dialogue(D.story.briefing, () => { renderGame(); save(); }, { name: c.last || c.first });
    };
  };
  randStats(); draw(); $('#cfirst').focus();
}
function focusSel(sel) { const el = app.querySelector(sel); if (el) el.focus(); return el; }

/* ---------- game shell ---------- */
function renderGame() {
  UI.fxSeen = null;   // a loaded or new game never replays its last event
  S = SIM.S;
  const tabs = [['ship', 'Ship'], ['crew', 'Crew'], ['manifest', 'Manifest'], ['missions', 'Space'], ['log', 'Log'], ['menu', 'Menu']];
  app.innerHTML = `<div class="shell"><header class="top" id="top"></header><div class="cambar" id="cambar"></div><div id="hazbar"></div><div id="fxcap" class="fxcap" role="status" aria-live="polite" hidden></div>
   <div class="mainrow"><aside id="wl" class="wcol" aria-label="Side panel"></aside><main id="main" tabindex="-1"></main><aside id="wr" class="wcol" aria-label="Details panel"></aside></div>
   <nav class="tabs" aria-label="Sections">${tabs.map(([k, l]) => `<button data-tab="${k}"${UI.tab === k ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${TABICON[k]}</svg>${l}${k === 'missions' && spaceAttention().length ? ' <span class="badge act" aria-label="decision waiting">!</span>' : ''}${k === 'log' && paperUnread() ? ' <span class="badge" aria-label="new paper">📰</span>' : ''}${k === 'log' && SIM.chalReady && UI.chalN ? ' <span class="badge chalb" aria-label="rewards ready">🏅</span>' : ''}${k === 'crew' && crewAttention().length ? ' <span class="badge act" aria-label="something waiting">!</span>' : ''}</button>`).join('')}</nav></div>`;
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { AUDIO.play('click'); const cs = S.cases || [], nc = cs.map(c => c.id).join(','); if (b.dataset.tab === 'crew') { if (UI.tab !== 'crew' && cs.length && cs.some(c => !(UI.casesSeen || '').split(',').includes(c.id))) UI.crewSeg = 'authority'; UI.casesSeen = nc; } UI.tab = b.dataset.tab; app.querySelectorAll('[data-tab]').forEach(x => { if (x === b) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); renderMain(); $('#main').focus(); });
  renderTop(); renderCam(); renderMain();
  AUDIO.music('ship');
  if (HOME && HOME.S && HOME.S.battleNow && window.BATTLE) { try { const sv = JSON.parse(HOME.S.battleNow); setTimeout(() => startBattle(null, sv), 600); } catch (e) { delete HOME.S.battleNow; } }   // v0.125: back into the fight you left
}
function clockText() {
  const d = Math.floor(S.t / SIM.DAY) + 1, m = S.t % SIM.DAY;
  return 'Day ' + d + ' · ' + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
function trustLevel() { const L = D.config.aiTrust.levels; let l = L[0]; for (const x of L) if (S.trust >= x.min) l = x; return l; }
function resChips() {
  const n = SIM.awake().length, foodDays = S.res.food / Math.max(1, n), waterDays = S.res.water / Math.max(1, n * 0.6);
  const chip = (k, label, val, low, extra) => `<span class="chip${low ? ' low' : ''}" role="listitem">${icon(k)}<span>${label} <strong>${val}</strong>${extra || ''}${low ? '<span class="sr-only"> (low)</span>' : ''}</span></span>`;
  return chip('people', 'Awake', n + '/' + (SIM.bedsAll ? SIM.bedsAll() : SIM.beds()), false) +
    chip('food', 'Food', Math.round(S.res.food), foodDays < 7, ' <span class="muted">(' + Math.floor(foodDays) + 'd)</span>') +
    chip('water', 'Water', Math.round(S.res.water), waterDays < 10) +
    chip('air', 'Air', Math.round(S.res.air) + '%', S.res.air < 40) +
    chip('power', 'Power', Math.round(S.power.gen) + '/' + Math.round(S.power.use), S.power.short, S.batteryCap ? ' <span class="muted">⚡' + Math.round(S.battery) + '</span>' : '') +
    chip('fuel', 'Fuel', Math.round(S.res.fuel), S.res.fuel < 8) +
    chip('metals', 'Metals', Math.round(S.res.metals), false) +
    chip('parts', 'Parts', Math.round(S.res.parts), S.res.parts < 5) +
    chip('medicine', 'Medicine', Math.round(S.res.medicine), S.res.medicine < 3) +
    chip('research', 'Research', Math.round(S.res.research), false) +
    chip('trust', 'CAM trust', Math.round(S.trust), false, ' <span class="muted">' + trustLevel().label + '</span>') +
    (TRADEON() && SIM.cargoCap ? (() => { const u = SIM.cargoUsed(), c = SIM.cargoCap(), out = u > c && (S.fleet || []).some(q => SIM.craftOut(q)); return `<button class="chip cargochip" role="listitem" data-cargochip="1" aria-label="Cargo hold: ${u} of ${c}${out ? ', with craft away' : ''}. Open the hold"><span aria-hidden="true">📦</span><span>Cargo <strong>${u}/${c}</strong>${out ? ' <span class="muted">· craft away</span>' : ''}</span></button>`; })() : '');   // v0.157
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cargochip]'); if (!b || !S) return; e.preventDefault(); UI.openCargo = true; const t = document.querySelector('[data-tab="ship"]'); if (t) t.click(); setTimeout(() => { const st = document.querySelector('#statusbox'); if (st) st.open = true; const c = document.querySelector('#cargobox'); if (c) { c.open = true; c.scrollIntoView({ block: 'center' }); const sm = c.querySelector('summary'); if (sm) sm.focus(); } }, 120); });
function captText() { const c = S.captain && S.people[S.captain]; return '· Captain ' + (c ? SIM.fullName(c) : 'none') + (S.acting ? ' (away; ' + SIM.fullName(S.people[S.acting]) + ' has the bridge)' : ''); }
function renderTop() {
  const top = $('#top'); if (!top) return;
  top.innerHTML = `<div class="line1"><div><span class="clock" id="clk">${clockText()}</span> <span class="muted" style="font-size:.85rem" id="capt">${esc(captText())}</span></div>
    <div class="speeds" role="group" aria-label="Game speed">${(() => { const n = needsYou().length; return `<button id="ibbtn" aria-label="Inbox${n ? ', ' + n + ' waiting on you' : ''}" title="Inbox">✉${n ? '<span class="ibn">' + n + '</span>' : ''}</button>`; })()}${vesselList().length > 1 ? '<button id="vsbtn" aria-label="Vessels: switch which one you command" title="Vessels">🚢</button>' : ''}${D.tips ? '<button id="hbbtn" aria-label="Open CAM’s Handbook" title="CAM’s Handbook">?</button>' : ''}${[0, 1, 2, 4, 8].map(v => `<button data-speed="${v}" aria-pressed="${v === 0 ? UI.paused : !UI.paused && UI.speed === v}" aria-label="${v === 0 ? 'Pause' : 'Speed ' + v + 'x'}">${v === 0 ? '❚❚' : v + '×'}</button>`).join('')}</div></div>
    <div class="resbar" id="resbar" role="list" aria-label="Ship resources">${resChips()}</div>`;
  { const hb = top.querySelector('#hbbtn'); if (hb) hb.onclick = () => openHandbook(''); }
  { const ib = top.querySelector('#ibbtn'); if (ib) ib.onclick = () => openInbox(); }
  { const vb = top.querySelector('#vsbtn'); if (vb) vb.onclick = () => openVessels(); }
  top.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => {
    const v = +b.dataset.speed; if (v === 0) UI.paused = !UI.paused; else { UI.speed = v; UI.paused = false; }
    top.querySelectorAll('[data-speed]').forEach(x => { const xv = +x.dataset.speed; x.setAttribute('aria-pressed', String(xv === 0 ? UI.paused : !UI.paused && UI.speed === xv)); });
  });
}
function updateTop() {
  const c = $('#clk'); if (!c) return renderTop();
  if ((vesselList().length > 1) !== !!$('#vsbtn')) return renderTop();   // v0.119: the Vessels button comes and goes
  if (S && Math.floor(S.t / 60) !== UI.badgeHr) { UI.badgeHr = Math.floor(S.t / 60); tabBadges(); const dk = (S.npcDock || []).map(n => n.id + n.at).join(); if (dk !== UI.dockKey) { UI.dockKey = dk; if (UI.hull && UI.hull.canvas && UI.hull.canvas.isConnected) UI.hull.update(S, D, xGhost()); if (UI.deck && UI.deck.redock) UI.deck.redock(); } }   // hourly is plenty; v0.109: NPC ships come and go at our berths
  c.textContent = clockText(); $('#capt').textContent = captText(); $('#resbar').innerHTML = resChips();
}
const PACE = () => (S && S.cfg && S.cfg.pace) || D.config.time.realMinutesPerGameDayAt1x;
function renderCam() {
  const el = $('#cambar'); if (!el) return;
  const last = [...S.log].reverse().find(l => l.kind === 'cam' || l.kind === 'alert');
  const sg = S.suggestion && S.people[S.suggestion.id];
  if (UI.camFold == null) { try { UI.camFold = localStorage.getItem('manifest.camFold') === '1'; } catch (_) { UI.camFold = false; } }
  const fold = UI.camFold;
  el.classList.toggle('folded', fold);
  el.innerHTML = `<span class="tag" aria-hidden="true">CAM</span><div style="flex:1;min-width:0"><div class="${last && last.kind === 'alert' ? 'bad' : ''}${fold ? ' oneline' : ''}">${linkNames(esc(last ? last.text : 'Standing by, Captain.'))}</div>
    ${sg && !fold ? `<div class="muted" style="font-size:.85rem">Suggests waking <button class="btn small" id="sgbtn" style="min-height:30px">${esc(nameFor(sg))}</button> — ${esc(S.suggestion.reason)}</div>` : ''}</div>
    <button class="btn small camfold" id="camfold" aria-expanded="${!fold}" aria-label="${fold ? 'Show CAM in full' : 'Fold CAM to one line'}">${fold ? '▾' : '▴'}</button>`;
  const b = $('#sgbtn'); if (b) b.onclick = () => openPerson(sg.id);
  $('#camfold').onclick = () => { UI.camFold = !UI.camFold; try { localStorage.setItem('manifest.camFold', UI.camFold ? '1' : '0'); } catch (_) {} renderCam(); };
}

/* ---------- file visibility (CAM trust) ---------- */
function vis(p) { return p.id === 'CAPT' || p.state !== 'asleep' ? 999 : p.fileIntegrity + S.trust * 0.6; }
const CORRUPT = '<span class="corrupt" aria-label="corrupted">▒▒▒▒▒</span>';
function nameFor(p) { return SIM.fullName(p); }
/* every name anywhere is a link to that person's file (v0.34.1) */
let NL = null;
function linkNames(html) {   // v0.137: people, systems, colonies, stations and fleet ships named in text become links
  const F = HOME.S && HOME.S.fh, sts = (() => { try { return stationList(true); } catch (e) { return []; } })(), mates = F && F.members ? F.members.filter(m => m.id !== F.id) : [];
  const key = S.order.length + ':' + S.uid + ':' + (S.map ? S.map.systems.length : 0) + ':' + sts.length + ':' + mates.length + ':' + (S.colonies || []).length;
  if (!NL || NL.key !== key) { const E = [];
    for (const p of S.order.map(id => S.people[id]).filter(Boolean)) E.push([esc(SIM.fullName(p)), 'p', p.id]);
    for (const sy of (S.map ? S.map.systems : [])) if (sy.name && /^[A-Z]/.test(sy.name)) E.push([esc(sy.name), 's', sy.id]);
    for (const c of S.colonies || []) if (c.name) E.push([esc(c.name), 'c', c.id]);
    for (const x of sts) if (x.name) E.push([esc(x.name), 'st', x.id]);
    for (const m of mates) if (m.ship) E.push([esc(HOME.bareShip(m.ship)), 'f', m.id]);
    const L = E.filter(([n]) => n.length > 3).sort((a, b) => b[0].length - a[0].length), map = new Map(); for (const e of L) if (!map.has(e[0])) map.set(e[0], e);
    NL = { key, map, re: map.size ? new RegExp('(?<![\\w>"=])(' + [...map.keys()].map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w<])', 'g') : null }; }
  return NL.re ? html.replace(NL.re, n => { const [, t, id] = NL.map.get(n); const cls = { p: 'plink', s: 'slink', c: 'clink', st: 'stlink', f: 'flink' }[t], at = { p: 'data-pid', s: 'data-sys', c: 'data-col', st: 'data-st', f: 'data-fid' }[t]; return `<button class="linkish ${cls}" ${at}="${esc(String(id))}">${n}</button>`; }) : html;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.slink,.clink,.stlink,.flink'); if (!t || !S) return; e.preventDefault(); e.stopPropagation(); if (UI.sheet) closeSheet(true);   // v0.137: where things are
  if (t.classList.contains('slink')) { const sy = SIM_sys(t.dataset.sys); if (!sy) return; const br = SIM.brOf(sy); UI.mapBr = br === '*' ? '' : br; UI.sysSel = sy.id; UI.tab = 'missions'; UI.spaceSeg = 'map'; renderGame(); focusSel('#syspanel h3'); }
  else if (t.classList.contains('clink')) { UI.tab = 'missions'; UI.spaceSeg = 'colonies'; UI.colony = t.dataset.col; renderGame(); }
  else if (t.classList.contains('stlink')) { UI.tab = 'missions'; UI.spaceSeg = 'comms'; renderGame(); }
  else if (t.classList.contains('flink')) openShipCard(t.dataset.fid); }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-faction]'); if (b && S && SIM.factionById && SIM.factionById(b.dataset.faction)) { e.preventDefault(); e.stopPropagation(); if (UI.sheet) closeSheet(true); openFaction(b.dataset.faction); } }, true);   // v0.138
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.plink'); if (b && S && S.people[b.dataset.pid]) { e.preventDefault(); e.stopPropagation(); openPerson(b.dataset.pid); } }, true);

/* ---------- main views ---------- */
function renderMain() {
  const m = $('#main'); if (!m) return;
  if (S.over) { m.innerHTML = `<div class="over"><h1>The Virgin Gale drifts on, silent.</h1><p class="muted">No one is left awake or asleep.</p><button class="btn primary" id="again">Start over</button></div>`; $('#again').onclick = newGameConfirm; return; }
  applyWide(); setSides('', '');
  if (UI.sheet && UI.sheet.side && (UI.sheet.tab !== UI.tab || !isWide())) { const el = UI.sheet.el; UI.sheet = null; if (el) el.remove(); }
  ({ ship: viewShip, manifest: viewManifest, missions: viewSpace, crew: viewCrewTab, log: viewLog, menu: viewMenu })[UI.tab](m);
  wideAfter(m); tipsAfterRender(m); try { syncGuests(); } catch (e) { console.warn('visitors:', e); } tabBadges();
  if (UI.sheet && UI.sheet.side && UI.sheet.el) { const wr = $('#wr'); if (wr) { wr.innerHTML = ''; wr.appendChild(UI.sheet.el); } }
}
/* ---------- Ship tab: the deck as a city builder ---------- */
const COLS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', cellName = (x, y) => (x < 26 ? COLS[x] : 'A' + COLS[x - 26]) + (y + 1);
function B() { const b = UI.build || (UI.build = { mode: 'look', type: 'quarters', variant: 'standard', rot: 0, finish: 'standard', gx: 22, gy: 11, piece: 'straight', erase: false, deck: 0 }); if (b.deck == null || b.deck >= S.decks.length) b.deck = 0; return b; }
const deckName = d => (S.decks[d] && S.decks[d].name) || 'Deck ' + (d + 1);
function ghostInfo() {
  const b = B();
  if (b.mode === 'build') return { cells: SIM.placeCells(b.type, b.gx, b.gy, { variant: b.variant, rot: b.rot }), why: SIM.canBuild(b.type, b.gx, b.gy, { variant: b.variant, rot: b.rot, deck: b.deck }) };
  if (b.mode === 'move') { const r = S.rooms.find(q => q.uid === b.moveUid); if (!r) { b.mode = 'look'; return null; }
    return { cells: SIM.cellsOf(r.type, r.variant, b.rot).map(([x, y]) => [b.gx + x, b.gy + y]), why: SIM.canMove(r.uid, b.gx, b.gy, b.rot) }; }
  if (b.mode === 'window') return { cells: [[b.gx, b.gy]], why: SIM.canWindow(b.gx, b.gy, b.side || 'n', b.deck) };
  if (b.mode === 'hull' && ['add', 'remove'].includes(b.hullTool)) return null;   // v0.113: painting blocks, no outline
  if (b.mode === 'hull') { const p = D.ship.hullPieces.find(h => h.id === b.piece); return { cells: SIM.maskCells(p.mask, b.rot).map(([x, y]) => [b.gx + x, b.gy + y]), why: SIM.canAddHull(b.piece, b.gx, b.gy, b.rot, b.deck) }; }
  return null;
}
const SIDE_NAME = { n: 'north', e: 'east', s: 'south', w: 'west' };
function pickSide(x, y, d) {
  const ok = ['n', 'e', 's', 'w'].filter(k => !SIM.canWindow(x, y, k, d));
  return ok.find(k => SIM.windowFacing(x, y, k, d) === 'outside') || ok[0] || null;
}
function windowName(w) { const r = SIM.roomAt(w.x, w.y, w.deck); return (r ? D.room[r.type].label : 'Room') + ', ' + cellName(w.x, w.y) + ', ' + SIDE_NAME[w.side] + ' wall, ' + (SIM.windowFacing(w.x, w.y, w.side, w.deck) === 'outside' ? 'looks out into space' : 'looks into the next space'); }
function XB() { const b = B(); if (!b.x) b.x = { mode: 'look', part: 'engine', deck: 0, gx: 0, gy: 0, face: 'w' }; return b.x; }
const FACE_NAME = f => D.hullParts.faces[f] || f;
function partSummary(c) {
  const bits = Object.entries(c.stats).map(([k, v]) => (v > 0 ? '+' : '') + v + ' ' + (k === 'cool' ? 'cooling' : k));
  if (c.drag) bits.push((c.drag < 0 ? '+' + (-c.drag) : '−' + c.drag) + ' streamlining');
  if (c.power) bits.push((c.power > 0 ? '+' : '') + c.power + ' power');
  if (c.mass) bits.push('+' + c.mass + ' mass');
  return bits.join(', ') || 'looks only';
}
function partWhere(p) { return deckName(p.deck) + ', ' + cellName(p.x, p.y) + ', ' + FACE_NAME(p.face); }
function xWhy() {
  const x = XB();
  if (!x.room) return SIM.canMount(x.part, x.deck, x.gx, x.gy, x.face);
  if (!SIM.faceOpen(x.deck, x.gx, x.gy, x.face)) return 'That face is inside the ship, not on the outside.';
  if (S.parts.some(p => p.deck === x.deck && p.x === x.gx && p.y === x.gy && p.face === x.face)) return 'Something is already mounted there.';
  return '';
}
function findThroughSpot(t) {
  const x = XB(), th = D.through[t];
  for (const d of SIM.deckOrder()) for (const f of th.faces) for (let yy = 0; yy < S.decks[d].h; yy++) for (let xx = 0; xx < S.decks[d].w; xx++) {
    if (!SIM.faceOpen(d, xx, yy, f) || S.parts.some(p => p.deck === d && p.x === xx && p.y === yy && p.face === f)) continue;
    const v = D.ship.modules[t].variants[0].id;
    for (let rot = 0; rot < 4; rot++) for (const [a, b] of SIM.cellsOf(t, v, rot)) if (!SIM.canBuild(t, xx - a, yy - b, { variant: v, rot, deck: d })) { x.deck = d; x.gx = xx; x.gy = yy; x.face = f; return true; }
  }
  return false;
}
function findSpot(id) {
  const c = D.hullParts.parts.find(q => q.id === id), x = XB();
  for (const d of SIM.deckOrder()) for (const f of c.faces) for (let yy = 0; yy < S.decks[d].h; yy++) for (let xx = 0; xx < S.decks[d].w; xx++) if (!SIM.canMount(id, d, xx, yy, f)) { x.deck = d; x.gx = xx; x.gy = yy; x.face = f; return true; }
  return false;
}
function exteriorPanel() {
  const x = XB();
  if (x.mode === 'parts') {
    const c = D.part[x.part]; if (!x.room && !c.faces.includes(x.face)) x.face = c.faces[0];
    const why = xWhy(), dk = S.decks[0], faces = x.room ? Object.keys(D.hullParts.faces) : c.faces;
    const sel = (id, label, opts, val) => `<label class="field" style="flex:1;min-width:84px"><span>${label}</span><select id="${id}">${opts.map(([v, t]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    return `<h3 style="margin:0 0 6px">Hull parts</h3>
     <p class="muted" style="margin:0 0 6px;font-size:.88rem">Pick a part, then tap the hull, or choose the spot below, or use "Find a spot". The stern is the back of the ship, the nose is the front. Parts that get covered when the hull grows slide outward; if they can't, they're stowed and mounting them again is free.</p>
     <div class="pal" role="radiogroup" aria-label="Part">${D.hullParts.parts.map(q => { const st = (S.stowed.parts || {})[q.id] || 0; return `<button role="radio" aria-checked="${q.id === x.part}" aria-pressed="${q.id === x.part}" data-xp="${q.id}"><strong>${esc(q.label)}</strong><br><span class="muted" style="font-size:.78rem">${st ? st + ' stowed, free' : Object.entries(q.cost).map(([k, v]) => v + ' ' + k).join(', ') || 'free'}</span></button>`; }).join('')}</div>
     <h4 style="margin:8px 0 4px">Through the hull <span class="muted" style="font-weight:400;font-size:.8rem">(a room inside with its doors or turret outside)</span></h4>
     <div class="pal" role="radiogroup" aria-label="Through-hull room">${Object.keys(D.through).map(t => { const r = D.room[t], locked = r.unlockAct > S.act; return `<button role="radio" aria-checked="${x.room === t}" aria-pressed="${x.room === t}" data-xr="${t}"${locked ? ' aria-disabled="true"' : ''}><strong>${esc(r.label)}</strong><br><span class="muted" style="font-size:.78rem">${locked ? 'Later (act ' + r.unlockAct + ')' : Object.entries(r.cost).filter(([, v]) => v).map(([k, v]) => v + ' ' + k).join(', ')}</span></button>`; }).join('')}</div>
     ${x.room ? `<p style="font-size:.88rem;margin:6px 0"><strong>${esc(D.room[x.room].label)}:</strong> ${esc(D.room[x.room].notes)} Its ${esc(D.through[x.room].label.toLowerCase())} goes on the spot you pick; the room takes the floor right behind it.</p>` : `<p style="font-size:.88rem;margin:6px 0"><strong>${esc(c.label)}:</strong>`} ${x.room ? '' : esc(partSummary(c)) + '. ' + esc(c.note) + ' Fits on: ' + c.faces.map(FACE_NAME).join(', ') + '.</p>'}
     <div class="row" style="gap:6px">${sel('xd', 'Deck', SIM.deckOrder().map(i => [i, deckName(i)]), x.deck)}${sel('xf', 'Face', faces.map(f => [f, FACE_NAME(f)]), x.face)}</div>
     <div class="row" style="gap:6px;flex-wrap:nowrap">${sel('xx', 'Column', Array.from({ length: dk.w }, (_, i) => [i, cellName(i, 0).replace(/\d+$/, '')]), x.gx)}${sel('xy', 'Row', Array.from({ length: dk.h }, (_, i) => [i, String(i + 1)]), x.gy)}</div>
     <div class="row"><button class="btn small" id="xfind">Find a spot</button><button class="btn primary" id="xmount">${x.room ? 'Build ' + esc(D.room[x.room].label.toLowerCase()) + ' here' : 'Mount here'}</button></div>
     <p class="${why ? 'warn' : 'ok'}" style="font-size:.88rem;margin:4px 0 0" aria-live="polite">${esc(deckName(x.deck))}, ${cellName(x.gx, x.gy)}, ${esc(FACE_NAME(x.face))}: ${esc(why || 'Fits here.')}</p>
     ${S.parts.length ? `<h4 style="margin:10px 0 4px">Mounted (${S.parts.length})</h4><ul class="plain">${S.parts.map(p => `<li>${esc(D.part[p.part].label)} <span class="muted">${esc(partWhere(p))}${p.room ? ' · part of the ' + esc(D.room[D.part[p.part].through].label) : ''}</span> ${p.room ? `<button class="btn small" data-room="${p.room}">Open room</button>` : `<button class="btn small" data-xun="${p.id}">Take off</button>`}</li>`).join('')}</ul>` : ''}`;
  }
  if (x.mode === 'paint') {
    const sw = (k, attr) => D.hullParts.paint[k].map(c => `<button role="radio" aria-checked="${S.paint[k] === c.id}" aria-pressed="${S.paint[k] === c.id}" data-${attr}="${c.id}"><span class="swatch" style="background:${c.hex}" aria-hidden="true"></span>${esc(c.label)}</button>`).join('');
    return `<h3 style="margin:0 0 6px">Paint and name</h3>
     <h4 style="margin:4px 0">Hull color</h4><div class="pal" role="radiogroup" aria-label="Hull color">${sw('main', 'pm')}</div>
     <h4 style="margin:8px 0 4px">Trim color <span class="muted" style="font-weight:400;font-size:.8rem">(stripes, fins, name)</span></h4><div class="pal" role="radiogroup" aria-label="Trim color">${sw('trim', 'pt')}</div>
     <h4 style="margin:8px 0 4px">Ship's name</h4><div class="row"><label class="field" style="flex:1"><span class="sr-only">Ship's name</span><input id="xname" maxlength="40" value="${esc(S.shipName)}"></label><button class="btn small" id="xrename">Rename</button></div>
     <p class="muted" style="font-size:.85rem;margin:4px 0 0">The name is painted on the side until you mount a Name plate part; then it goes wherever you put the plates.</p>`;
  }
  return lookExterior();
}
function lookExterior() {
  const st = SIM.shipStats(), h = st.heat;
  return `<h3 style="margin:0 0 4px">${esc(S.shipName || 'The Virgin Gale')} from outside</h3>
   <p class="muted" style="margin:0 0 8px;font-size:.88rem">The hull is made from your decks: grow a deck and the outside grows with it. Lit panes are windows that face space. Use Parts to mount engines, fins, armor and more; Paint to change colors and the name. Tap a mounted part to see it.</p>
   <h4 style="margin:6px 0 4px">Ship stats</h4>
   <dl class="statlist">${st.list.map(x => `<div><dt>${esc(x.label)}</dt><dd><strong>${x.value}</strong> <span class="muted">${esc(x.note)}</span></dd></div>`).join('')}</dl>
   ${D.events ? `<p style="font-size:.88rem;margin:6px 0 0"><strong>Armor by side:</strong> ${D.events.faces.map(f => f.shape + ' ' + esc(f.label) + ' ' + SIM.faceArmor(f.id)).join(' · ')}. <span class="muted">Armor plates count extra on the side they're mounted on.</span></p>` : ''}
   ${st.gunnery.pods ? `<h4 style="margin:10px 0 4px">Gunner pods</h4><p style="margin:0;font-size:.9rem">${st.gunnery.pods} pod${st.gunnery.pods > 1 ? 's' : ''}: ${st.gunnery.crew} crewed (full), ${st.gunnery.drone} run by drones (half), ${st.gunnery.idle} idle. Assign people to "Manning a gunner pod".</p>` : ''}
   <h4 style="margin:10px 0 4px">Heat</h4>
   <p style="margin:0;font-size:.9rem" class="${h.hot ? 'bad' : h.pct > 85 ? 'warn' : 'ok'}">${!h.on ? 'Heat is switched off (Menu → switches).' : h.hot ? '▲ Running hot: ' + h.pct + '%. Every room works at ' + Math.round(h.factor * 100) + '% and morale suffers.' : '● ' + h.pct + '% of what the hull can shed. ' + (h.pct > 85 ? 'Close to the limit.' : 'Fine.')}</p>
   <p class="muted" style="margin:2px 0 0;font-size:.85rem">Made ${h.made} (reactors, workshops, fabricators, people). Shed ${h.shed} (every hull cell radiates a little; a water reservoir sinks 6, aquaculture 2). Radiators on the hull shed 5 each.</p>
   <h4 style="margin:10px 0 4px">Windows</h4>
   <p style="margin:0;font-size:.9rem">${st.windows.outside} facing space · ${st.windows.inside} inside${S.stowed && S.stowed.window ? ' · ' + S.stowed.window + ' stowed (free to place again)' : ''}. Add them from any deck with the Windows tool.</p>`;
}
function viaText(r) {
  const c = SIM.connInfo(r.uid); if (!c) return 'no access: needs a corridor, or a walk-through room beside it, that leads back to the bridge';
  if (c.via === 'core') return 'part of the ship\'s core'; if (c.via === 'shaft') return 'lift shaft to another deck'; if (c.via === 'corridor') return 'door onto a corridor'; if (c.via === 'network') return 'open to the corridor network';
  const o = S.rooms.find(x => x.uid === c.via); return 'door through the ' + (o ? D.room[o.type].label.toLowerCase() : 'next room');
}
function maskHTML(mask, round) { const w = Math.max(...mask.map(r => r.length)); return `<span class="mask${round ? ' round' : ''}" aria-hidden="true" style="grid-template-columns:repeat(${w},8px)">${mask.map(r => [...r.padEnd(w, '.')].map(ch => `<i class="${ch === '#' ? 'on' : ''}"></i>`).join('')).join('')}</span>`; }
/* v0.113: a shape picker: a dropdown whose button and every option show the shape, with a larger preview under it (hull pieces, room shapes) */
function bigMask(mask, round) { const w = Math.max(...mask.map(r => r.length)), c = Math.max(8, Math.min(18, Math.floor(150 / Math.max(w, mask.length)))); return `<span class="mask${round ? ' round' : ''}" aria-hidden="true" style="grid-template-columns:repeat(${w},${c}px);grid-auto-rows:${c}px">${mask.map(r => [...r.padEnd(w, '.')].map(ch => `<i class="${ch === '#' ? 'on' : ''}" style="width:${c}px;height:${c}px"></i>`).join('')).join('')}</span>`; }
function shapePicker(id, label, opts, val) { const cur = opts.find(o => o.id === val) || opts[0];
  return `<div class="field" id="${id}" style="position:relative;margin:4px 0"><span>${esc(label)}</span><button type="button" class="btn" id="${id}b" aria-haspopup="listbox" aria-expanded="false" style="display:flex;gap:8px;align-items:center;width:100%;justify-content:space-between"><span style="display:flex;gap:8px;align-items:center">${maskHTML(cur.mask, cur.round)} <span>${esc(cur.label)}${cur.sub ? ' <span class="muted" style="font-size:.8rem">· ' + esc(cur.sub) + '</span>' : ''}</span></span><span aria-hidden="true">▾</span></button>
    <ul class="plain" role="listbox" id="${id}l" aria-label="${esc(label)}" hidden style="position:absolute;z-index:30;left:0;right:0;max-height:45vh;overflow:auto;background:#14181c;border:1px solid #3a4a63;border-radius:10px;margin:2px 0;padding:4px">${opts.map(o => `<li role="option" tabindex="-1" id="${id}o_${esc(o.id)}" aria-selected="${o.id === cur.id}" data-shp="${esc(o.id)}" style="display:flex;gap:10px;align-items:center;justify-content:flex-start;text-align:left;padding:8px;border-radius:8px;cursor:pointer${o.id === cur.id ? ';background:#22303a' : ''}">${maskHTML(o.mask, o.round)} <span>${esc(o.label)}${o.sub ? '<br><span class="muted" style="font-size:.8rem">' + esc(o.sub) + '</span>' : ''}</span></li>`).join('')}</ul>
    <div style="margin:6px 0 2px" aria-hidden="true">${bigMask(cur.mask, cur.round)}</div></div>`; }
function wireShapePicker(root, id, onPick) {
  const btn = root.querySelector('#' + id + 'b'), list = root.querySelector('#' + id + 'l'); if (!btn || !list) return; const opts = [...list.querySelectorAll('[data-shp]')];
  const close = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); }, open = () => { list.hidden = false; btn.setAttribute('aria-expanded', 'true'); const sel = opts.find(o => o.getAttribute('aria-selected') === 'true') || opts[0]; if (sel) { sel.focus(); sel.scrollIntoView({ block: 'nearest' }); } };
  btn.onclick = () => (list.hidden ? open() : close());
  btn.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } };
  opts.forEach((o, i) => { o.onclick = () => { close(); onPick(o.dataset.shp); }; o.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); (opts[i + 1] || o).focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); (opts[i - 1] || o).focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); onPick(o.dataset.shp); } else if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); } }; });
}
const roomShapes = mod => mod.variants.filter(v => !v.hidden && (!v.stationOnly || S.station)).map(v => ({ id: v.id, label: v.label, mask: v.mask, round: v.round, sub: (v.mask.join('').split('#').length - 1) + ' squares' }));
const hullShapes = () => D.ship.hullPieces.map(p => ({ id: p.id, label: p.label, mask: p.mask, sub: p.cost.metals + ' metals' }));
function flatDeck() {
  const d = B().deck, dk = S.decks[d], c = 18, g = ghostInfo();
  const DC = { command: '#c98a2e', helm: '#d9a85a', flight: '#b5562b', engineering: '#8a7550', life_support: '#4f8a84', agriculture: '#6e8a4a', husbandry: '#8a6e4a', medical: '#a8504a', science: '#6a5a8a', fabrication: '#7a7a6a', logistics: '#5a6a7a', galley: '#a8783a', security: '#5a4a4a', education: '#4a6a8a', comms: '#3a7a8a', eva: '#6a6a6a', culture: '#8a5a7a' };
  let h = `<svg id="flatdeck" viewBox="0 0 ${dk.w * c} ${dk.h * c}" width="100%" role="img" aria-label="Top-down plan of the deck. Rooms are listed below."><rect width="${dk.w * c}" height="${dk.h * c}" fill="#0b1120"/>`;
  for (let y = 0; y < dk.h; y++) for (let x = 0; x < dk.w; x++) { const v = dk.hull[y * dk.w + x]; if (!v) continue;
    h += `<rect x="${x * c}" y="${y * c}" width="${c - 1}" height="${c - 1}" fill="${dk.corr[y * dk.w + x] ? '#5d625c' : v === 2 ? '#1a1816' : '#3a3632'}"/>`; }
  for (const r of S.rooms.filter(r => (r.deck || 0) === d)) { const ovf = B().overlay && r.built ? DECKVIEW.overlayInfo(B().overlay, r, S, D, SIM) : null, col = ovf ? '#' + ovf.col.toString(16).padStart(6, '0') : DC[D.room[r.type].dept] || '#777'; for (const [x, y] of r.cells) h += `<rect x="${x * c}" y="${y * c}" width="${c - 1}" height="${c - 1}" fill="${r.built ? col : '#6d4a1c'}" stroke="${SIM.isLinked(r) ? 'none' : '#ff6b4a'}"/>`;
    h += `<text x="${r.cells[0][0] * c + 2}" y="${r.cells[0][1] * c + 12}" fill="#f1e6d0" font-size="9">${esc(D.room[r.type].label.slice(0, 10))}</text>`; }
  if (g) for (const [x, y] of g.cells) h += `<rect x="${x * c}" y="${y * c}" width="${c - 1}" height="${c - 1}" fill="${g.why ? '#ff5a3a' : '#8fd18a'}" opacity=".55"/>`;
  return h + '</svg>';
}
/* ---------- v0.94: the new build menu: a catalog (search, categories, recent, favourites, room pictures),
   a panel with the picked room's details, and placement tools floating on the map ---------- */
const CATS = [['life', 'Life support', ['life_support']], ['food', 'Food', ['agriculture', 'galley', 'husbandry']], ['crew', 'Crew & living', ['culture', 'education']], ['medical', 'Medical', ['medical']], ['science', 'Science', ['science']], ['industry', 'Industry', ['engineering', 'fabrication']], ['flight', 'Flight & defense', ['flight', 'security', 'eva']], ['command', 'Command', ['command', 'helm']], ['utility', 'Utility', ['logistics', 'comms']]];
const catOf = def => (CATS.find(c => c[2].includes(def.dept)) || CATS[CATS.length - 1]);
function footprint(type, round) { const mod = D.ship.modules[type], v = mod && mod.variants[0]; return v ? `<span class="foot" aria-hidden="true" style="display:flex;align-items:center;justify-content:center">${maskHTML(v.mask, v.round || round)}</span>` : '<span class="foot" aria-hidden="true"></span>'; }
function roomPic(type) { const u = DECKVIEW.ok && !UI.settings.flat && DECKVIEW.thumb ? DECKVIEW.thumb(D, type, 96) : null; return u ? `<img src="${u}" alt="" aria-hidden="true">` : footprint(type); }
function buildable() { const vk = SIM.vesselKind ? SIM.vesselKind() : 'ship'; return D.rooms.filter(r => !['bridge', 'ai_core'].includes(r.id) && !r.retired && (!r.onlyOn || r.onlyOn.includes(vk))); }   // v0.169: special rooms only where they can be built   /* v0.146: cryo bays can be built (stations and seed ships need them) */   // v0.134: retired rooms (now hull parts) leave the catalogue
function roomSize(r) { const v = D.ship.modules[r.id] && D.ship.modules[r.id].variants[0]; return v ? Math.max(...v.mask.map(x => x.length)) + '×' + v.mask.length : r.w + '×' + r.h; }
function catCard(r, b, fav) { const locked = r.unlockAct > S.act, cost = Object.entries(r.cost || {}).map(([k, v]) => v + ' ' + k).join(', ') || 'free';
  return `<div class="row" style="gap:4px;flex-wrap:nowrap"><button class="catcard" data-cpick="${r.id}" aria-pressed="${r.id === b.type}"${locked ? ' aria-disabled="true"' : ''}>${roomPic(r.id)}<span style="min-width:0"><span class="cname">${r.onlyOn ? '⭐ ' : ''}${esc(r.label)}</span><span class="cmeta">${roomSize(r)} · ${r.power > 0 ? '+' : r.power < 0 ? '−' : ''}${Math.abs(r.power || 0)} power · ${esc(cost)}${locked ? ' · locked until Act ' + r.unlockAct : ''}</span></span></button><button class="favstar" data-cfav="${r.id}" aria-pressed="${fav.includes(r.id)}" aria-label="${fav.includes(r.id) ? 'Remove ' + esc(r.label) + ' from favourites' : 'Add ' + esc(r.label) + ' to favourites'}">${fav.includes(r.id) ? '★' : '☆'}</button></div>`; }
function catalogList() {
  const b = B(), q = (UI.catQ || '').trim().toLowerCase(), cat = UI.catCat || 'all', fav = UI.settings.favRooms || [];
  let list = buildable(); if (cat === 'fav') list = list.filter(r => fav.includes(r.id)); else if (cat === 'special') list = list.filter(r => r.onlyOn); else if (cat !== 'all') list = list.filter(r => catOf(r)[0] === cat);
  if (q) list = list.filter(r => (r.label + ' ' + (r.about || '') + ' ' + (r.notes || '') + ' ' + catOf(r)[1]).toLowerCase().includes(q));
  list.sort((a, c) => (a.unlockAct > S.act) - (c.unlockAct > S.act) || (!a.onlyOn) - (!c.onlyOn) || a.label.localeCompare(c.label));   // special rooms first
  return list.length ? `<div class="catgrid">${list.map(r => catCard(r, b, fav)).join('')}</div>` : `<p class="muted">Nothing matches “${esc(q)}”.</p>`;
}
function catalogHTML() {
  const rec = (UI.settings.recentRooms || []).filter(id => D.room[id]).slice(0, 5), fav = (UI.settings.favRooms || []).filter(id => D.room[id]), cat = UI.catCat || 'all';
  return `<div id="catalog"><div class="row" style="justify-content:space-between;margin-bottom:6px"><h3 style="margin:0">Build a room</h3><button class="btn small" id="catx" aria-label="Close the room list">✕</button></div>
    <label class="field" style="margin:4px 0"><span class="sr-only">Search rooms</span><input type="search" id="catq" placeholder="Search rooms: hydro, air, power…" value="${esc(UI.catQ || '')}" style="width:100%"></label>
    <div class="catrow" role="group" aria-label="Category">${[['all', 'All'], ...(buildable().some(r => r.onlyOn) ? [['special', '⭐ Special']] : []), ['fav', '★ Favourites'], ...CATS.map(c => [c[0], c[1]])].map(([k, l]) => `<button class="chipbtn" data-ccat="${k}" aria-pressed="${cat === k}">${esc(l)}</button>`).join('')}</div>
    ${rec.length ? `<div class="catrow"><span class="lab">RECENT</span>${rec.map((id, i) => `<button class="chipbtn" data-cpick="${id}">${i + 1} · ${esc(D.room[id].label)}</button>`).join('')}</div>` : ''}
    ${fav.length && cat !== 'fav' ? `<div class="catrow"><span class="lab">★</span>${fav.map(id => `<button class="chipbtn fav" data-cpick="${id}">${esc(D.room[id].label)}</button>`).join('')}</div>` : ''}
    <div id="catlist" style="margin-top:6px">${catalogList()}</div>
    <p class="muted" style="font-size:.8rem;margin:6px 0 0">Pick a room, then click the map to place its ghost.<span class="kbhint"> Keys: B list · R rotate · arrows nudge · Enter build · Esc cancel · 1–5 recent.</span></p></div>`;
}
function pickRoom(id) {
  const def = D.room[id]; if (!def) return; if (def.unlockAct > S.act) return toast(def.label + ' unlocks in Act ' + def.unlockAct + '.');
  const b = B(); b.copyPlan = null; b.mode = 'build'; b.type = id; b.variant = D.ship.modules[id].variants[0].id; b.rot = 0;
  UI.settings.recentRooms = [id].concat((UI.settings.recentRooms || []).filter(x => x !== id)).slice(0, 5); applySettings();
  UI.catOpen = false; if (UI.sheet) closeSheet(); AUDIO.play('click'); renderMain(); announce(def.label + ' picked. Click the map to place it.'); tipRoom(id); focusSel('#fplace') || focusSel('#bplace');
}
function wireCatalog(root) {
  if (!root) return;
  const q = root.querySelector('#catq'); if (q) q.oninput = () => { UI.catQ = q.value; const l = root.querySelector('#catlist'); if (l) { l.innerHTML = catalogList(); wireCatList(root); } };
  root.querySelectorAll('[data-ccat]').forEach(x => x.onclick = () => { UI.catCat = x.dataset.ccat; root.querySelectorAll('[data-ccat]').forEach(y => y.setAttribute('aria-pressed', y === x)); const l = root.querySelector('#catlist'); l.innerHTML = catalogList(); wireCatList(root); });
  const cx = root.querySelector('#catx'); if (cx) cx.onclick = () => { UI.catOpen = false; if (UI.sheet) closeSheet(); else renderMain(); };
  wireCatList(root);
  root.querySelectorAll('.catrow [data-cpick]').forEach(x => x.onclick = () => pickRoom(x.dataset.cpick));
}
function wireCatList(root) {
  root.querySelectorAll('#catlist [data-cpick]').forEach(x => x.onclick = () => pickRoom(x.dataset.cpick));
  root.querySelectorAll('#catlist [data-cfav]').forEach(x => x.onclick = () => { const id = x.dataset.cfav, f = UI.settings.favRooms || []; UI.settings.favRooms = f.includes(id) ? f.filter(y => y !== id) : f.concat([id]); applySettings(); const l = root.querySelector('#catlist'); l.innerHTML = catalogList(); wireCatList(root); focusSel(`[data-cfav="${id}"]`); });
}
function openCatalog() {
  setTimeout(() => tip('ship:catalog'), 0);
  const b = B(); if (b.mode !== 'build') { b.mode = 'build'; b.copyPlan = null; }
  if (isWide()) { UI.catOpen = true; renderMain(); focusSel('#catq'); return; }
  openSheet(catalogHTML(), sh => wireCatalog(sh)); setTimeout(() => focusSel('#catq'), 30);
}
function buildPanelNew(g) {
  const b = B(), def = D.room[b.type], mod = D.ship.modules[b.type]; if (!mod.variants.some(v => v.id === b.variant)) b.variant = mod.variants[0].id;
  const cost = Object.entries(def.cost || {}).map(([k, v]) => { const have = Math.floor(S.res[k] || 0); return `<span>${v} ${esc(k)} <span class="${have >= v ? 'ok' : 'bad'}">(have ${have}${have >= v ? ' ✓' : ' ▲'})</span></span>`; }).join(' · ') || 'free';
  const spare = S.power ? S.power.gen - S.power.use : 0, pw = def.power || 0;
  return `<div class="bchip">${roomPic(b.type)}<div style="flex:1;min-width:0"><h3 style="margin:0">${esc(def.label)}</h3><span class="muted" style="font-size:.85rem">${roomSize(def)} · ${esc(catOf(def)[1])}${def.staff ? ' · staff ' + def.staff : ''}</span></div><button class="btn small primary" id="bcat">Change room (B)</button></div>
   <p style="font-size:.9rem;margin:8px 0 4px">${cost} · ${pw > 0 ? '+' : pw < 0 ? '−' : ''}${Math.abs(pw)} power</p>
   ${pw < 0 && spare + pw < 0 ? `<p class="warn" style="font-size:.85rem;margin:0 0 4px">◆ Power will run short by ${Math.round(-(spare + pw))}. Rooms work at 60% until there's more.</p>` : ''}
   ${roomAboutHTML(b.type, false)}
   ${shapePicker('bvp', 'Shape', roomShapes(mod), b.variant)}
   <div class="row" style="gap:6px">
    <label class="field fsel" style="flex:1;min-width:140px"><span>Finish</span><select id="bfsel">${D.ship.finishes.map(f => `<option value="${f.id}"${f.id === b.finish ? ' selected' : ''}>${esc(f.label)}</option>`).join('')}</select></label></div>
   <details id="bprec"${UI.precOpen ? ' open' : ''}><summary style="cursor:pointer">Precise placement (column and row)</summary>${posControls(g)}</details>
   <p class="${g && g.why ? 'warn' : 'ok'}" style="font-size:.88rem;margin:4px 0 0" aria-live="polite">${cellName(b.gx, b.gy)}: ${esc(g && g.why ? g.why : 'fits here')}</p>`;
}
function wireBuildNew() {
  const P = $('#bpanel'); if (!P) return; const b = B();
  const c = P.querySelector('#bcat'); if (c) c.onclick = openCatalog;
  wireShapePicker(P, 'bvp', id => { b.variant = id; refreshPanel(); focusSel('#bvpb'); });
  const f = P.querySelector('#bfsel'); if (f) f.onchange = () => { b.finish = f.value; refreshPanel(); focusSel('#bfsel'); };
  const d = P.querySelector('#bprec'); if (d) d.ontoggle = () => { UI.precOpen = d.open; };
}
function floatHTML() {
  const b = B(); if (!newLayout() || UI.fp || !['build', 'hull', 'move', 'window'].includes(b.mode) || (b.mode === 'hull' && ['add', 'remove'].includes(b.hullTool))) return '';
  return `<div class="bfloat" role="group" aria-label="Placement tools"><button data-fn="-1,0" aria-label="Move left">◀</button><button data-fn="0,-1" aria-label="Move up">▲</button><button data-fn="0,1" aria-label="Move down">▼</button><button data-fn="1,0" aria-label="Move right">▶</button><span class="sep"></span>
    ${b.mode === 'build' ? '<button id="fcat">Room… (B)</button>' : ''}${b.mode === 'window' ? '' : '<button id="frot">⟲ Rotate</button>'}<button id="fcancel">Cancel</button><button class="go" id="fplace">${b.mode === 'hull' ? 'Add hull' : b.mode === 'move' ? 'Move here' : b.mode === 'window' ? 'Add window' : 'Build here'}</button><span id="fstat" class="muted" style="font-size:.8rem;padding:0 4px" aria-live="polite"></span></div>`;
}
function floatStat(g) { const el = $('#fstat'); if (!el) return; const b = B(); el.textContent = cellName(b.gx, b.gy) + (g && g.why ? ' ▲' : ' ✓'); el.className = g && g.why ? 'warn' : 'ok'; el.title = g && g.why ? g.why : 'Fits here'; }
function wireFloat() {
  const prox = sel => { const el = document.querySelector('#bpanel ' + sel); if (el) { el.click(); return true; } return false; };
  app.querySelectorAll('[data-fn]').forEach(x => x.onclick = () => { if (!prox(`[data-nudge="${x.dataset.fn}"]`)) { const [dx, dy] = x.dataset.fn.split(',').map(Number), b = B(), dk = S.decks[0]; b.gx = Math.max(0, Math.min(dk.w - 1, b.gx + dx)); b.gy = Math.max(0, Math.min(dk.h - 1, b.gy + dy)); refreshPanel(); } focusSel(`[data-fn="${x.dataset.fn}"]`); });
  const r = $('#frot'); if (r) r.onclick = () => { if (!prox('#brot')) { B().rot = (B().rot + 1) % 4; refreshPanel(); } focusSel('#frot'); };
  const pl = $('#fplace'); if (pl) pl.onclick = () => { prox('#bplace'); setTimeout(() => focusSel('#fplace'), 0); };
  const cn = $('#fcancel'); if (cn) cn.onclick = () => { const b = B(); b.mode = 'look'; b.copyPlan = null; UI.catOpen = false; renderMain(); focusSel('[data-bm="look"]'); };
  const fc = $('#fcat'); if (fc) fc.onclick = openCatalog;
  floatStat(ghostInfo());
}
document.addEventListener('keydown', e => {   // v0.94: building shortcuts, only with the new layout on the Ship page
  if (!newLayout() || UI.tab !== 'ship' || UI.fp || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target, tag = t && t.tagName;
  if (UI.sheet && e.key !== 'Escape') { if (!(document.querySelector('.sheet #catalog') && /^[1-5]$/.test(e.key) && tag !== 'INPUT')) return; }
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { if (e.key === 'Escape' && t.id === 'catq') { UI.catOpen = false; if (UI.sheet) closeSheet(); else renderMain(); } return; }
  const b = B(), placing = ['build', 'hull', 'move', 'window'].includes(b.mode) && !(b.mode === 'hull' && ['add', 'remove'].includes(b.hullTool)), k = e.key;
  if (k === 'b' || k === 'B') { e.preventDefault(); openCatalog(); return; }
  if (/^[1-5]$/.test(k) && (UI.catOpen || document.querySelector('.sheet #catalog'))) { const id = (UI.settings.recentRooms || [])[+k - 1]; if (id) { e.preventDefault(); pickRoom(id); } return; }
  if (!placing) return;
  if (k === 'Escape') { if (UI.catOpen) { UI.catOpen = false; renderMain(); return; } if (UI.sheet) return; const c = $('#fcancel'); if (c) { e.preventDefault(); c.click(); } return; }
  if (UI.sheet) return;
  if (k === 'r' || k === 'R') { const x = $('#frot'); if (x) { e.preventDefault(); x.click(); } return; }
  if (k === 'Enter' && !(tag === 'BUTTON' || tag === 'A')) { const x = $('#fplace'); if (x) { e.preventDefault(); x.click(); } return; }
  const dir = { ArrowLeft: '-1,0', ArrowRight: '1,0', ArrowUp: '0,-1', ArrowDown: '0,1' }[k]; if (dir && !(tag === 'BUTTON' && t.closest && t.closest('[role="radiogroup"]'))) { const x = app.querySelector(`[data-fn="${dir}"]`); if (x) { e.preventDefault(); x.click(); } }
});
/* v0.100: opening hours in words, for the rooms list, business rows and room cards */
function openLine(spec, open) { if (!D.hours || S.cfg.switches.hours === false || !spec || spec === 'always') return ''; const h = Math.floor((S.t % SIM.DAY) / 60), f = x => String(x % 24).padStart(2, '0') + ':00';
  if (open) { const cur = spec.find(([a, b]) => b > 24 ? (h >= a || h < b - 24) : (h >= a && h < b)); return cur ? '● Open until ' + f(cur[1]) : '● Open'; }
  const next = spec.map(([a]) => a).sort((x, y) => ((x - h + 24) % 24) - ((y - h + 24) % 24))[0]; return '○ Closed, opens ' + f(next); }
function roomOpenText(r) { if (!r.built || !D.hours || S.cfg.switches.hours === false) return ''; const spec = SIM.roomHours(r); if (!spec || spec === 'always') return r.type === 'lease_shop' && SIM.leaseAtRoom(r.uid) ? '● Open all hours' : ''; return openLine(spec, SIM.roomOpen(r)); }
function roomsSorted(deck) {   // v0.94.1: with the new layout, rooms with a problem come first, then ones being built
  const rs = S.rooms.filter(r => (r.deck || 0) === deck); if (!newLayout()) return rs;
  const rank = r => r.built && (!SIM.isLinked(r) || r.sealedIn || r.cond < 30) ? 0 : !r.built ? 1 : 2; return rs.slice().sort((a, c) => rank(a) - rank(c));
}
function viewShip(m) {
  const b = B(), use3d = DECKVIEW.ok && !UI.settings.flat, g = ghostInfo(), ms = SIM.mass();
  const modes = [['look', 'Look'], ['build', 'Build'], ['corridor', 'Corridor'], ['window', 'Windows'], ['hull', 'Hull'], ['repair', 'Repair']];
  const ext = b.view === 'ext';
  const rail = `<div class="pal deckrail" role="radiogroup" aria-label="Deck">${S.decks.map((dk, i) => { const n = S.rooms.filter(r => (r.deck || 0) === i).length, sealed = dk.hull.filter(v => v === 2).length;
     return `<button role="radio" aria-checked="${!ext && b.deck === i}" aria-pressed="${!ext && b.deck === i}" data-dk="${i}"><strong>${esc(deckName(i))}</strong><br><span class="muted" style="font-size:.78rem">${n} rooms${sealed ? ' · ' + sealed + ' sealed' : ''}</span></button>`; }).join('')}
     <button role="radio" data-ext aria-checked="${b.view === 'ext'}" aria-pressed="${b.view === 'ext'}"><strong>Exterior</strong><br><span class="muted" style="font-size:.78rem">hull, stats, heat</span></button>
     <button role="radio" data-fleet aria-checked="${b.view === 'fleet'}" aria-pressed="${b.view === 'fleet'}"><strong>Fleet</strong><br><span class="muted" style="font-size:.78rem">${S.fleet.length ? S.fleet.length + ' craft' : 'shipyard'}</span></button>
     <button data-adddeck${SIM.canAddDeck() ? ' aria-disabled="true"' : ''}><strong>+ Add a deck</strong><br><span class="muted" style="font-size:.78rem">${D.ship.newDeckCost.metals} metals, ${D.ship.newDeckCost.parts} parts</span></button></div>`;
  const st = SIM.shipStats();
  if (ext) return viewExterior(m, rail, st);
  if (b.view === 'fleet') return viewFleet(m, rail);
  const W = isWide(), shipTop = `   <div class="deckwrap" id="deckhost">${use3d ? '' : flatDeck()}<div class="float-ctl" role="group" aria-label="Camera">
     ${use3d ? '<button id="rotL" aria-label="Turn view left">⟲</button><button id="rotR" aria-label="Turn view right">⟳</button><button id="zin" aria-label="Zoom in">＋</button><button id="zout" aria-label="Zoom out">－</button><button id="dhome" aria-label="Center the view">◎</button>' : ''}
     <button id="viewport" aria-label="Look out the viewport">⧉</button>${use3d ? `<button id="fpbtn" aria-label="${UI.fp ? 'Leave first person' : 'First person: walk the deck'}" aria-pressed="${!!UI.fp}">👁</button>` : ''}</div></div>
   ${use3d && UI.fp ? '<div id="fpbar" class="fpbar" role="group" aria-label="First person controls"></div>' : ''}
   <p class="legend">${use3d ? 'Drag to move, pinch or ＋/－ to zoom, ⟲ ⟳ to turn.' : 'Top-down plan.'} Mass ${ms.mass} · fuel per jump ${ms.fuelPerJump} · heat ${st.heat.on ? st.heat.pct + '%' + (st.heat.hot ? ' (hot!)' : '') : 'off'}. Everything here can also be done from the panel below.${atHelm() && b.deck === 0 && dockedHere(STA.id).length ? ' Docked ships sit outside the airlocks: tap one to walk aboard, or tap their crew.' : ''}</p>${atHelm() && b.deck === 0 ? dockedListHTML() : ''}
   <div class="modes" role="group" aria-label="Ship tool">${modes.map(([k, l]) => `<button data-bm="${k}" aria-pressed="${b.mode === k}">${l}</button>`).join('')}</div>
   <div class="pal ovbar" role="radiogroup" aria-label="Overlay"><span class="muted" style="font-size:.85rem;align-self:center">Overlay:</span>${[{ id: '', label: 'None' }, ...D.upgrades.overlays].map(o => `<button role="radio" aria-checked="${(b.overlay || '') === o.id}" aria-pressed="${(b.overlay || '') === o.id}" data-ov="${o.id}">${esc(o.label)}</button>`).join('')}</div>
   ${b.overlay ? `<p class="muted" style="font-size:.85rem;margin:2px 0 6px">${esc(D.upgrades.overlays.find(o => o.id === b.overlay).about)} Each room's label and the list below spell out its value.</p>` : ''}`;
  const undoH = `   <div class="row" style="justify-content:flex-end;margin:-2px 0 6px"><button class="btn small" id="bundo"${SIM.undoCount() ? '' : ' aria-disabled="true"'}>↶ Undo${SIM.undoCount() ? ' (' + SIM.undoCount() + ')' : ''}</button></div>`, panelH = W && UI.catOpen && b.mode === 'build' ? `<section class="card">${catalogHTML()}</section><section class="card" id="bpanel" hidden>${buildPanelNew(g)}</section>` : `<section class="card" id="bpanel">${newLayout() && b.mode === 'build' ? buildPanelNew(g) : buildPanel(g)}</section>`;
  const queueH = `   ${(() => { const q = SIM.buildQueue(); if (!q.length) return ''; return `<details class="card" id="bqueue"${UI.qOpen === false ? '' : ' open'}><summary><strong>Build queue</strong> <span class="muted" style="font-size:.85rem">${q.length} job${q.length > 1 ? 's' : ''} · builders work top to bottom</span></summary><ol class="bq">${q.map((r, i) => `<li><span>${i === 0 ? '<strong>▶ Now:</strong> ' : ''}${esc(D.room[r.type].label)}${r.built ? ' → ' + esc(D.upgrades.tiers[r.up - 1].label) : ''} <span class="muted">${esc(deckName(r.deck || 0))} · ${r.built ? Math.round((r.upProg || 0) / SIM.upgradeNeed(r) * 100) : Math.round(r.progress / SIM.buildNeed(r) * 100)}%</span></span><label class="field fsel"><span class="sr-only">Priority for ${esc(D.room[r.type].label)}</span><select data-prio="${r.uid}">${['high', 'normal', 'low'].map(p => `<option value="${p}"${(r.prio || 'normal') === p ? ' selected' : ''}>${p === 'high' ? '▲ High' : p === 'low' ? '▼ Low' : '● Normal'}</option>`).join('')}</select></label></li>`).join('')}</ol></details>`; })()}`, roomsH = `   <h3 style="margin-top:14px">Rooms on ${esc(deckName(b.deck))}</h3><div class="list-rooms">${roomsSorted(b.deck).map(r => { const def = D.room[r.type], linked = SIM.isLinked(r), bad = r.built && (!linked || r.sealedIn || r.cond < 30);
     const ovi = b.overlay && r.built ? DECKVIEW.overlayInfo(b.overlay, r, S, D, SIM) : null;
     return `<button data-room="${r.uid}"${newLayout() ? ` class="rpic${bad ? ' rbad' : !r.built ? ' rbuild' : ''}"` : ''}>${newLayout() ? roomPic(r.type) : ''}<span class="rtxt"><strong>${bad && newLayout() ? '▲ ' : ''}${esc(def.label)}</strong>${(r.mk || 1) > 1 ? ' <span class="muted">' + D.upgrades.tiers[r.mk - 1].label + '</span>' : ''} <span class="muted">${cellName(r.x, r.y)} · ${r.cells.length} cells</span>${(() => { const o = roomOpenText(r); return o ? ' <span class="' + (o[0] === '●' ? 'ok' : 'muted') + '" style="font-size:.85rem">' + esc(o) + '</span>' : ''; })()}${ovi ? '<br><span style="font-size:.85rem"><span class="swatch" aria-hidden="true" style="background:#' + ovi.col.toString(16).padStart(6, '0') + '"></span>' + esc(D.upgrades.overlays.find(o => o.id === b.overlay).label) + ': ' + esc(ovi.text) + '</span>' : ''}<br>
     <span class="${!r.built ? 'warn' : !linked || r.sealedIn || r.cond < 30 ? 'bad' : 'muted'}" style="font-size:.85rem">${!r.built ? 'Under construction ' + Math.round(r.progress / (r.cells.length * 3) * 100) + '%' : !linked ? 'No access' : r.sealedIn ? 'Sealed in (no outside wall)' : r.cond < 30 ? 'Broken' : 'Condition ' + Math.round(r.cond) + '% · ' + esc(viaText(r))}</span>${newLayout() ? '</span>' : ''}</button>`; }).join('')}</div>`;
  if (W) { m.innerHTML = `<h2 class="sr-only">Ship</h2>${rail}${shipTop}`; setSides(`<h3 class="wtitle">BUILD QUEUE AND ROOMS</h3>${queueH}${roomsH}`, `${statusPanel()}${undoH}${panelH}`); }
  else m.innerHTML = `<h2 class="sr-only">Ship</h2>${statusPanel()}${rail}${shipTop}${undoH}${panelH}${queueH}${roomsH}`;
  { const dh = $('#deckhost'), fh = floatHTML(); if (dh && fh) dh.insertAdjacentHTML('beforeend', fh); }
  app.querySelectorAll('[data-room]').forEach(x => x.onclick = () => openRoom(+x.dataset.room));
  app.querySelectorAll('[data-prio]').forEach(x => x.onchange = () => { const e = SIM.setPriority(+x.dataset.prio, x.value); if (e) return toast(e); renderMain(); focusSel(`[data-prio="${x.dataset.prio}"]`); announce('Priority set to ' + x.value + '.'); });
  { const bq = app.querySelector('#bqueue'); if (bq) bq.ontoggle = () => { UI.qOpen = bq.open; }; }
  $('#bundo').onclick = () => { const e = SIM.undo(); if (e) return toast(e); AUDIO.play('click'); renderAll(); focusSel('#bundo'); };
  m.querySelectorAll('[data-ov]').forEach(x => x.onclick = () => { b.overlay = x.dataset.ov || null; AUDIO.play('click'); renderMain(); focusSel(`[data-ov="${x.dataset.ov}"]`); announce((b.overlay ? D.upgrades.overlays.find(o => o.id === b.overlay).label : 'No') + ' overlay.'); });
  wireRail(m);
  m.querySelectorAll('[data-dk]').forEach(x => x.onclick = () => { b.view = 'deck'; b.deck = +x.dataset.dk; AUDIO.play('click'); renderMain(); focusSel(`[data-dk="${b.deck}"]`); announce(deckName(b.deck) + ' selected.'); });
  const ad = m.querySelector('[data-adddeck]'); if (ad) ad.onclick = () => { SIM.snapshot('add a deck'); const e = SIM.addDeck(); if (e) return toast(e); AUDIO.play('build'); b.deck = S.decks.length - 1; renderAll(); toast(deckName(b.deck) + ' added. Any lift shafts already have a stop here.'); };
  m.querySelectorAll('[data-bm]').forEach(x => x.onclick = () => { b.copyPlan = null; b.mode = x.dataset.bm; b.rot = 0; if (b.mode === 'window') { const sd = pickSide(b.gx, b.gy, b.deck); if (sd) b.side = sd; } AUDIO.play('click'); renderMain(); focusSel(`[data-bm="${b.mode}"]`); });
  wireBuildPanel(); wireBuildNew(); wireFloat(); if (W && UI.catOpen) wireCatalog(document.getElementById('wr'));
  $('#viewport').onclick = openViewport;
  if (use3d) {
    const host = $('#deckhost');
    if (UI.deck && UI.deck.lost) { UI.deck.dispose(); UI.deck = null; }
    if (window.SIM === HOME && HOME.S.fh && HOME.S.fh.dock) loadGuestSrc();
    if (atHelm()) loadDockSnaps();
    if (!UI.deck) UI.deck = DECKVIEW.create(host, { paused: () => UI.paused, overlay: () => B().overlay, onTap: deckTap, isPainting: () => B().mode === 'corridor' || (B().mode === 'hull' && ['add', 'remove'].includes(B().hullTool)), onPaint: (x, y) => { const hb = B().mode === 'hull'; if (!UI.painting) { UI.painting = true; SIM.snapshot(hb ? (B().hullTool === 'add' ? 'add hull blocks' : 'remove hull blocks') : B().erase ? 'erase corridor' : 'lay corridor'); } if (hb) { const e = SIM.setHullCell(x, y, B().deck, B().hullTool === 'add'); if (e && e !== 'Already hull.' && e !== 'Not hull.' && UI.hullMsg !== e) { UI.hullMsg = e; toast(e); } } else SIM.setCorridor(x, y, !B().erase, B().deck); UI.deck.update(S, D, SIM, null, B().deck); }, onPaintEnd: () => { UI.painting = false; UI.hullMsg = null; renderAll(true); refreshPanel(); }, follow: () => UI.follow, onFollowDeck: d => { B().deck = d; renderMain(); }, onPerson: id => { if (!guestTap(id)) openPerson(id); }, guests: () => atHelm() ? helmGuestsOnDeck() : homeGuests(), hide: () => homeHide(), docked: () => (atHelm() ? helmDocked() : []).concat(npcDockedList()), onDocked: dd => { if (dd.id === 'home') toast('That’s your own ship, docked here.'); else openShipCard(dd.id); } });
    else UI.deck.attach(host);
    host.insertBefore(UI.deck.canvas, host.firstChild);
    UI.deck.update(S, D, SIM, g && { cells: g.cells, bad: !!g.why }, b.deck);
    if (UI.fp && !UI.deck.fpInfo()) UI.deck.fpEnter(UI.fp.mode, UI.fp.pid);
    $('#fpbtn').onclick = () => UI.fp ? fpLeave() : openFirstPerson();
    if (UI.fp) { UI.fpSig = null; fpWatch(); }
    $('#rotL').onclick = () => UI.deck.turn(-1); $('#rotR').onclick = () => UI.deck.turn(1);
    if (UI.follow && S.people[UI.follow] && !UI.fp) { const fb = document.createElement('div'); fb.className = 'followbar'; fb.id = 'followbar'; fb.setAttribute('role', 'status'); host.appendChild(fb); followText(); }
    $('#zin').onclick = () => UI.deck.zoom(0.8); $('#zout').onclick = () => UI.deck.zoom(1.25); $('#dhome').onclick = () => UI.deck.home();
  } else {
    const svg = $('#flatdeck');
    svg.onclick = e => { const r = svg.getBoundingClientRect(), dk = S.decks[b.deck]; deckTap(Math.floor((e.clientX - r.left) / r.width * dk.w), Math.floor((e.clientY - r.top) / r.height * dk.h)); };
  }
}
function wireRail(m) {
  const b = B(), e = m.querySelector('[data-ext]'), fl = m.querySelector('[data-fleet]');
  if (fl) fl.onclick = () => { b.view = 'fleet'; AUDIO.play('click'); renderMain(); focusSel('[data-fleet]'); announce('Fleet and shipyard.'); };
  if (e) e.onclick = () => { b.view = 'ext'; AUDIO.play('click'); renderMain(); focusSel('[data-ext]'); announce('Exterior view. Ship stats are listed below the picture.'); };
}
function viewExterior(m, rail, st) {
  const b = B(), use3d = V3D.ok && !UI.settings.flat;
  m.innerHTML = `<h2 class="sr-only">Ship exterior</h2>${statusPanel()}${rail}
   <div class="deckwrap" id="deckhost">${use3d ? '' : '<p class="muted" style="padding:12px">The 3D exterior is off (flat mode). Everything about the hull is listed below.</p>'}<div class="float-ctl" role="group" aria-label="Camera">
     ${use3d ? '<button id="rotL" aria-label="Turn view left">⟲</button><button id="rotR" aria-label="Turn view right">⟳</button><button id="zin" aria-label="Zoom in">＋</button><button id="zout" aria-label="Zoom out">－</button><button id="dhome" aria-label="Center the view">◎</button>' : ''}</div></div>
   <p class="legend">${use3d ? 'Drag to turn the ship, ＋/－ to zoom.' : ''} The picture shows only what's listed below.${atHelm() ? ' Tap a docked ship to walk aboard.' : HOME.S.fh && HOME.S.fh.dock ? ' Docked with ' + esc(HOME.S.fh.dock.ship) + '.' : ''}</p>${dockedListHTML()}
   <div class="modes" role="group" aria-label="Exterior tool">${[['look', 'Look'], ['parts', 'Parts'], ['paint', 'Paint']].map(([k, l]) => `<button data-xm="${k}" aria-pressed="${XB().mode === k}">${l}</button>`).join('')}</div>
   <div class="row" style="justify-content:flex-end;margin:-2px 0 6px"><button class="btn small" id="bundo"${SIM.undoCount() ? '' : ' aria-disabled="true"'}>↶ Undo${SIM.undoCount() ? ' (' + SIM.undoCount() + ')' : ''}</button></div>
   <section class="card" id="xpanel">${exteriorPanel()}</section>`;
  wireRail(m); wireExterior();
  $('#bundo').onclick = () => { const e = SIM.undo(); if (e) return toast(e); AUDIO.play('click'); renderAll(); focusSel('#bundo'); };
  m.querySelectorAll('[data-xm]').forEach(x => x.onclick = () => { XB().mode = x.dataset.xm; AUDIO.play('click'); renderMain(); focusSel(`[data-xm="${XB().mode}"]`); });
  m.querySelectorAll('[data-dk]').forEach(x => x.onclick = () => { b.view = 'deck'; b.deck = +x.dataset.dk; AUDIO.play('click'); renderMain(); focusSel(`[data-dk="${b.deck}"]`); announce(deckName(b.deck) + ' selected.'); });
  const ad = m.querySelector('[data-adddeck]'); if (ad) ad.onclick = () => { SIM.snapshot('add a deck'); const e = SIM.addDeck(); if (e) return toast(e); AUDIO.play('build'); renderAll(); toast('New deck added. The hull grew to fit it.'); };
  if (use3d) {
    const host = $('#deckhost');
    if (UI.hull && UI.hull.lost) { UI.hull.dispose(); UI.hull = null; }
    if (!UI.hull) UI.hull = V3D.hullView(host, SIM, { onTap: hullTap }); else UI.hull.attach(host);
    if (!UI.hull) return;
    host.insertBefore(UI.hull.canvas, host.firstChild); UI.hull.update(S, D, xGhost()); dockGuest(); seedAlongView(); UI.helmG = null; helmGuests();
    if (!UI.hull.canvas.dataset.gtap) { UI.hull.canvas.dataset.gtap = '1'; let dn = null; UI.hull.canvas.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; }); UI.hull.canvas.addEventListener('pointerup', e => { if (!dn || Math.abs(e.clientX - dn[0]) + Math.abs(e.clientY - dn[1]) > 8 || !UI.hull || !UI.hull.guestAt) return; const nid = UI.hull.npcAt ? UI.hull.npcAt(e.clientX, e.clientY) : null; if (nid) return openShipCard('N:' + nid); const id = UI.hull.guestAt(e.clientX, e.clientY); if (id && id !== 'home') openShipCard(id); else if (id === 'home') toast('That’s your own ship, docked here.'); }); }
    $('#rotL').onclick = () => UI.hull.turn(-1); $('#rotR').onclick = () => UI.hull.turn(1);
    $('#zin').onclick = () => UI.hull.zoom(0.8); $('#zout').onclick = () => UI.hull.zoom(1.25); $('#dhome').onclick = () => UI.hull.home();
  }
}
/* ---------- the fleet: small craft and the shipyard ---------- */
const CSTAT = [['seats', 'seats'], ['cargo', 'cargo'], ['speed', 'speed'], ['armor', 'armor'], ['defense', 'defense'], ['sensors', 'sensors'], ['economy', '% fuel saved'], ['mass', 'mass']];
function craftLine(cs) { return CSTAT.filter(([k]) => cs[k]).map(([k, l]) => cs[k] + ' ' + l).join(' · '); }
function costText(c) { return Object.entries(c).filter(([, v]) => v).map(([k, v]) => v + ' ' + k).join(', ') || 'free'; }
function craftStatus(c) {
  if (!c.built && c.base) return 'Being built at ' + (((S.colonies || []).find(q => q.id === c.base) || {}).name || 'a colony') + '’s spaceport: ' + Math.round((c.cprog || 0) * 100) + '%';
  if (['based', 'returning', 'freight', 'escort'].includes(c.status)) { const w = SIM.craftWhere(c); return w[0].toUpperCase() + w.slice(1); }
  if (!c.built) return 'Being built: ' + Math.min(99, Math.round(c.progress / SIM.craftNeed(c) * 100)) + '%';
  if (c.status === 'away') return 'Away on a mission';
  if (c.status === 'run') return 'On a supply run';
  if (!c.berth) return '▲ No berth: tethered outside';
  const r = S.rooms.find(q => q.uid === c.berth); return 'Docked in the ' + (r ? D.room[r.type].label.toLowerCase() + ' (' + deckName(r.deck || 0) + ', ' + cellName(r.x, r.y) + ')' : 'bay') + (c.cond < 30 ? ' · ▲ too damaged to fly' : '');
}
/* ---------- supply runs and routes (v0.57) ---------- */
const RUNRES = ['food', 'water', 'metals', 'parts', 'organics', 'medicine'];
/* v0.98: a scheduled flight waiting on its craft, escorts or team. It asks once its window has passed; it never gives up on its own. */
function holdHTML(rt) {
  const day = Math.floor(S.t / SIM.DAY), due = rt.due != null ? rt.due : rt.next, team = rt.hire != null && SIM.leaseById ? SIM.leaseById(rt.hire) : null, tc = team && SIM.leaseCo(team.co);
  const parts = [(rt.escorts || []).length ? (rt.escorts.length + ' escort' + (rt.escorts.length > 1 ? 's' : '')) : '', tc ? tc.name + ' guarding' : ''].filter(Boolean);
  let h = parts.length ? `<br><span class="muted" style="font-size:.85rem">With ${esc(parts.join(' and '))}</span>` : '';
  if (rt.hold) tip('panel:routehold');
  if (rt.hold) h += `<div class="warn" style="font-size:.86rem;margin-top:3px" data-rthold="${esc(rt.id)}" role="status">▲ Waiting since day ${due + 1}: ${esc(rt.hold.what.join('; '))}.</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:3px">${rt.hold.craftOk ? `<button class="btn small" data-rtsend="${esc(rt.id)}">Send without it</button>` : ''}<button class="btn small" data-rtwait="${esc(rt.id)}">Keep waiting</button></div>`;
  else if (rt.wait && day >= due) h += `<div class="muted" style="font-size:.85rem;margin-top:3px">◆ Waiting for everyone to be back, then it leaves.</div>`;
  else if (day >= due && day < due + 2) h += `<div class="muted" style="font-size:.85rem;margin-top:3px">◆ Due: waiting for everyone to be free (up to 2 days, then it asks you).</div>`;
  return h;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-rtsend],[data-rtwait]'); if (!t) return; e.preventDefault(); const id = t.dataset.rtsend || t.dataset.rtwait, r = SIM.answerRoute(id, t.dataset.rtsend ? 'send' : 'wait'); if (r) return toast(r); toast(t.dataset.rtsend ? 'It’s on its way without them.' : 'It will leave as soon as everyone is back.'); AUDIO.play('click'); renderAll(); });
function runsHTML() {
  const runs = S.runs || [], routes = S.routes || [], jc = SIM.jumpCraft(), day = Math.floor(S.t / SIM.DAY);
  if (!jc.length && !runs.length && !(S.colonies || []).length) return '';
  const cname = id => (S.fleet.find(c => c.id === id) || {}).name || 'a lost craft', col = id => ((S.colonies || []).find(c => c.id === id) || {}).name || 'a lost colony';
  return `<section class="card"><h3 style="margin:0 0 4px">🚀 Supply runs</h3>
    <p class="muted" style="font-size:.85rem;margin:0 0 6px">A freighter or gunship with a jump drive can fly to your colonies in other systems on its own, faster than the Gale, and meets the Gale wherever it is when it comes back.</p>
    ${runs.length ? `<ul class="plain">${runs.map(r => `<li style="display:block"><strong>${esc(cname(r.craft))}</strong> ${r.leg === 'out' ? `→ ${esc(col(r.colony))}, arrives day ${Math.floor(r.arrive / SIM.DAY) + 1}` : `← heading back${Object.keys(r.got).length ? ' with ' + esc(Object.entries(r.got).map(([k, n]) => n + ' ' + k).join(', ')) : ''}, due day ${Math.floor(r.ret / SIM.DAY) + 1}`}${r.route ? ' <span class="muted">(route)</span>' : ''}<br><span class="muted" style="font-size:.85rem">${r.leg === 'out' ? 'Carrying ' + esc(SIM.runWhat(r)) : 'Delivered ' + esc(r.delivered || 'its load')} · crew ${r.crew.map(id => `<button class="linkish plink" data-pid="${id}">${esc(nameFor(S.people[id]))}</button>`).join(', ')}</span></li>`).join('')}</ul>` : ''}
    ${(S.freight || []).length ? `<h4 style="margin:8px 0 2px">📦 Colony freight under way</h4><ul class="plain">${S.freight.map(f => `<li style="display:block"><strong>${esc(cname(f.craft))}</strong> ${f.leg === 'out' ? esc(col(f.from)) + ' → ' + esc(SIM.destName(f.to)) + ', arrives day ' + (Math.floor(f.arrive / SIM.DAY) + 1) : '← back to ' + esc(col(f.from))}</li>`).join('')}</ul>` : ''}
    ${routes.length ? `<h4 style="margin:8px 0 2px">Standing routes</h4><ul class="plain">${routes.map(rt => `<li style="display:block"><strong>${esc(cname(rt.craft))}</strong> → ${esc(col(rt.colony))} every ${rt.every} days <span class="muted" style="font-size:.85rem">· next day ${Math.max(day, rt.next) + 1} · ${rt.runs} run${rt.runs === 1 ? '' : 's'}</span><br><span class="muted" style="font-size:.85rem">Takes ${Object.entries(rt.cargo).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + k).join(', ') || 'nothing'}${rt.sleepers ? ', ' + rt.sleepers + ' sleepers' : ''}; ${rt.back === 'surplus' ? 'brings back surplus' : 'comes back empty'}</span>${rt.why ? `<br><span class="warn" style="font-size:.85rem">Held up: ${esc(rt.why)}</span>` : ''}${holdHTML(rt)} <button class="btn small" data-rtdrop="${rt.id}">Stop this route</button></li>`).join('')}</ul>` : ''}
    <button class="btn small primary" id="newrun"${jc.length ? '' : ' aria-disabled="true"'}>＋ New supply run${jc.length ? '' : ' (needs a jump drive)'}</button>
    ${jc.length ? '' : '<p class="muted" style="font-size:.85rem;margin:4px 0 0">Build a Long-range hauler in the shipyard, or refit a freighter or gunship with a Jump drive.</p>'}</section>`;
}
function wireRuns(m) {
  const nr = m.querySelector('#newrun'); if (nr) nr.onclick = () => { if (nr.getAttribute('aria-disabled')) return toast(SIM.canRun({})); openRunSheet({}); };
  m.querySelectorAll('[data-rtdrop]').forEach(b => b.onclick = () => { SIM.dropRoute(b.dataset.rtdrop); toast('Route stopped. A run already under way will finish.'); renderMain(); });
}
/* v0.92: deals. Who runs it, who pays the start-up, and the backer's share (with how the owner feels about it) */
function bizDealFields(z, people, extra) {
  const cap = S.captain && S.people[S.captain], self = z.who !== 'ship' && z.by === 'self', capOwn = cap && z.who === cap.id, f = !self && z.who !== 'ship' && !capOwn ? SIM.bizFair(z.who, z.share / 100) : null;
  return `<div class="row" style="flex-wrap:wrap;gap:6px"><label class="field fsel"><span>Who runs it</span><select id="bzwho"><option value="ship"${z.who === 'ship' ? ' selected' : ''}>The ship (a company business)</option>${cap && extra.captain ? `<option value="${cap.id}"${z.who === cap.id ? ' selected' : ''}>You, the captain (${CR(SIM.wallet(cap))})</option>` : ''}${people.map(p => `<option value="${p.id}"${z.who === p.id ? ' selected' : ''}>${esc(nameFor(p))} (${CR(SIM.wallet(p))})</option>`).join('')}</select></label>
     <label class="field fsel"><span>Kind</span><select id="bzkind">${extra.kinds.map(k => `<option value="${k.id}"${z.kind === k.id ? ' selected' : ''}>${esc(k.label)}</option>`).join('')}</select></label>${extra.where || ''}</div>
    ${z.who === 'ship' ? `<p class="muted" style="font-size:.85rem;margin:4px 0">The treasury pays ${CR(extra.cost)} to start; everything it makes (after tax) goes to the treasury.</p>` : `<div class="row" style="flex-wrap:wrap;gap:6px"><label class="field fsel"><span>Who pays the ${CR(extra.cost)} start-up</span><select id="bzby">${capOwn ? '' : `<option value="self"${z.by === 'self' ? ' selected' : ''}>Their own savings</option><option value="ship"${z.by === 'ship' ? ' selected' : ''}>The ship’s treasury (for a share)</option>`}<option value="captain"${z.by === 'captain' || capOwn ? ' selected' : ''}>${capOwn ? 'Your own wallet' : 'Your own wallet (for a share)'}</option></select></label>
      ${f ? `<label class="field" style="width:110px"><span>Our share %</span><input id="bzshare" type="number" min="0" max="95" step="5" value="${z.share}" inputmode="numeric"></label>` : ''}</div>
      ${f ? `<p style="font-size:.88rem;margin:4px 0" class="${f.verdict === 'glad' ? 'ok' : f.verdict === 'grudging' ? 'warn' : 'bad'}" data-bzfair="${f.verdict}">${f.verdict === 'glad' ? '● ' : f.verdict === 'grudging' ? '◆ ' : '▲ '}${esc(f.text)}</p>` : ''}`}`;
}
function bizDealHTML(kinds, rooms, adults, price) {
  const z = UI.bz = Object.assign({ who: adults[0] ? adults[0].id : 'ship', kind: kinds[0].id, room: rooms[0] ? rooms[0].uid : '', by: 'self', share: Math.round(D.economy.business.backing.defaultShare * 100) }, UI.bz || {});
  if (z.room && !rooms.some(r => r.uid === +z.room)) z.room = rooms[0] ? rooms[0].uid : '';
  const why = SIM.canDealBiz(z.who, z.kind, +z.room, { by: z.by, share: z.share / 100 });
  return bizDealFields(z, adults, { captain: true, kinds, cost: Math.round(D.economy.business.startCost * price), where: `<label class="field fsel"><span>Where</span><select id="bzroom">${rooms.map(r => `<option value="${r.uid}"${+z.room === r.uid ? ' selected' : ''}>${esc(D.room[r.type].label)} (${SIM.bizSlots(r) - SIM.openBizIn(r).length} free)</option>`).join('')}</select></label>` })
    + `${why ? `<p class="warn" style="font-size:.86rem;margin:4px 0" role="alert">${whyH(why)}</p>` : ''}<button class="btn small primary" id="bzgo"${why ? ' aria-disabled="true"' : ''}>Open it</button>`;
}
function wireBizDeal(m, check, go, z0) {
  const z = z0 || UI.bz; if (!z) return; const re = sel => { renderMain(); if (sel) focusSel(sel); };
  const on = (id, f) => { const el = m.querySelector(id); if (el) el.onchange = e => { f(e.target.value); re(id); }; };
  on('#bzwho', v => { z.who = v; if (S.captain && v === S.captain) z.by = 'captain'; else if (z.by === 'captain' && v !== S.captain) z.by = 'self'; }); on('#bzkind', v => { z.kind = v; }); on('#bzroom', v => { z.room = v; }); on('#bzby', v => { z.by = v; }); on('#bzshare', v => { z.share = Math.max(0, Math.min(95, Math.round(+v || 0))); });
  const b = m.querySelector('#bzgo'); if (b) b.onclick = () => { const w = check(); if (w) return toast(w); const e = go(); if (e) return toast(e); AUDIO.play('confirm'); if (z0) z0.done = true; else UI.bz = null; renderMain(); };
}
/* ---------- v0.96: first-time tips, CAM's Handbook, fix-it help, CAM's walkthrough ---------- */
const TIPKEYS = { ship: 'tab:ship', status: 'ship:status', build: 'ship:mode:build', corridor: 'ship:mode:corridor', window: 'ship:mode:window', hull: 'ship:mode:hull', repair: 'ship:mode:repair', ext: 'ship:ext', fleet: 'ship:fleet',
  crew: 'tab:crew', people: 'crew:people', staffing: 'crew:staffing', authority: 'crew:authority', council: 'crew:council', economy: 'crew:economy', animals: 'crew:animals', manifest: 'tab:manifest',
  missions: 'tab:missions', map: 'space:map', ops: 'space:missions', codex: 'space:codex', peoples: 'space:peoples', factions: 'space:factions', market: 'space:market', colonies: 'space:colonies', colony: 'space:colony', comms: 'space:comms',
  log: 'tab:log', prod: 'log:prod', chal: 'log:chal', stories: 'log:stories', paper: 'log:paper', handbook: 'log:handbook', menu: 'tab:menu' };
const TIPQ = [];
function tipsLive() { return !!(D.tips && S && S.tips && S.tips.on && !S.station && window.SIM === HOME && !S.over); }
function tipById(k) { return D.tips && D.tips.tips.find(t => t.id === k); }
function tip(k) { if (!tipsLive() || S.tips.seen[k] || TIPQ.some(x => x.id === k)) return; const t = tipById(k); if (!t) return; TIPQ.push(t); tipShow(); }
function roomEntry(id) { const r = D.room[id]; if (!r) return null; const mod = D.ship.modules[id], v = mod && mod.variants[0], cost = Object.entries(r.cost || {}).map(([k, n]) => n + ' ' + k).join(', ') || 'free';
  return { id: 'room:' + id, cat: 'rooms', title: r.label, text: [r.about, r.notes, r.staffTip, 'Size ' + (v ? Math.max(...v.mask.map(x => x.length)) + '×' + v.mask.length : r.w + '×' + r.h) + ' · power ' + (r.power > 0 ? '+' : '') + (r.power || 0) + ' · staff ' + (r.staff || 0) + ' · costs ' + cost + (r.unlockAct > 1 ? ' · unlocks in Act ' + r.unlockAct : '') + '.'].filter(Boolean).join(' '), go: { tab: 'ship', mode: 'build', room: id }, pic: id }; }
function tipRoom(id) { if (!tipsLive() || S.tips.seen['room:' + id]) return; const e = roomEntry(id); if (e && !TIPQ.some(x => x.id === e.id)) { TIPQ.push(e); tipShow(); } }
function tipsClear() { TIPQ.length = 0; const c = $('#tipcard'); if (c) c.remove(); if (UI.tipPause != null) { setPaused(UI.tipPause); UI.tipPause = null; } }
function tipShow() {
  if ($('#tipcard') || !TIPQ.length) return; const t = TIPQ[0];
  if (UI.tipPause == null) { UI.tipPause = !!UI.paused; setPaused(true); }
  const c = document.createElement('div'); c.id = 'tipcard'; c.className = 'tipcard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-labelledby', 'tiptitle');
  c.innerHTML = `<div class="row" style="gap:8px;align-items:flex-start;flex-wrap:nowrap">${t.pic ? roomPic(t.pic) : '<span class="tipicon" aria-hidden="true">CAM</span>'}<div style="min-width:0"><h3 id="tiptitle" style="margin:0 0 4px">${esc(t.title)}</h3><p style="margin:0;font-size:.92rem">${esc(t.text)}</p></div></div>
    <div class="row" style="gap:6px;margin-top:10px;justify-content:flex-end"><button class="btn small" id="tipoff">Turn tips off</button><button class="btn small" id="tipbook">Handbook</button><button class="btn small primary" id="tipok">Got it${TIPQ.length > 1 ? ' (' + (TIPQ.length - 1) + ' more)' : ''}</button></div>
    <p class="muted" style="font-size:.75rem;margin:6px 0 0">The game is paused while this is open.</p>`;
  document.body.appendChild(c); announce('Tip: ' + t.title + '. ' + t.text);
  const done = () => { S.tips.seen[t.id] = 1; TIPQ.shift(); c.remove(); if (TIPQ.length) tipShow(); else { if (UI.tipPause != null) setPaused(UI.tipPause); UI.tipPause = null; } };
  c.querySelector('#tipok').onclick = done; c.querySelector('#tipbook').onclick = () => { done(); tipsClear(); openHandbook(t.title); };
  c.querySelector('#tipoff').onclick = () => { S.tips.on = false; tipsClear(); toast('Tips off. Turn them back on in Menu → Settings; everything is in the Handbook (the ? at the top).'); };
  c.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(); } });
  c.querySelector('#tipok').focus();
}
function tipsAfterRender(m) {
  if (!D.tips || !S || !S.tips || S.station || window.SIM !== HOME) return;
  if (!S.tips.walk.offered) offerHTML(m); else walkRender(m);
  if (!tipsLive()) return; const K = TIPKEYS, b = UI.build || {};
  tip(K[UI.tab] || 'tab:' + UI.tab);
  if (UI.tab === 'ship') { if (b.view === 'ext') tip(K.ext); else if (b.view === 'fleet') tip(K.fleet); else { tip(K.status); if (b.mode && K[b.mode]) tip(K[b.mode]); } }
  if (UI.tab === 'crew') tip(K[UI.crewSeg || 'people']);
  if (UI.tab === 'missions') { const sg = UI.spaceSeg || 'map'; tip(K[sg === 'missions' ? 'ops' : sg]); if (sg === 'colonies' && UI.colony) tip(K.colony); }
  if (UI.tab === 'log' && UI.logSeg && UI.logSeg !== 'log') tip(K[UI.logSeg]);
  setTimeout(() => { if (document.querySelector('#careboard')) tip('panel:care'); if (document.querySelector('#shipcond')) tip('panel:shipcond'); if (document.querySelector('#cargobox')) tip('panel:cargo'); if (document.querySelector('.slink,.clink,.flink')) tip('panel:links'); }, 0);   // v0.137
}
/* the Handbook: every tip (seen or not), every room, duty, resource and mission */
function hbEntries() {
  const out = [], seen = (S.tips && S.tips.seen) || {};
  for (const t of D.tips.tips) out.push(Object.assign({}, t, { seen: !!seen[t.id], mark: true }));
  for (const r of D.rooms) { const e = roomEntry(r.id); if (e) out.push(Object.assign(e, { seen: !!seen[e.id] || S.rooms.some(x => x.type === r.id), mark: true })); }   // a room already aboard counts as found
  for (const x of D.resources) out.push({ id: 'res:' + x.id, cat: 'resources', title: x.label, text: [x.sources ? 'Comes from: ' + x.sources + '.' : '', x.uses ? 'Used for: ' + x.uses + '.' : '', x.perPersonPerDay ? 'Each awake person uses ' + x.perPersonPerDay + ' a day.' : '', ((D.tips.fixes[x.id] || {}).tips || []).join(' ')].filter(Boolean).join(' ') });
  for (const d of D.duties) { const rm = d.room && D.room[d.room], sk = D.skills.find(z => z.id === d.skill); out.push({ id: 'duty:' + d.id, cat: 'duties', title: d.label, text: [rm ? 'Works in the ' + rm.label.toLowerCase() + '.' : 'Works anywhere it’s needed.', sk ? 'Skill: ' + sk.label + '.' : '', d.output ? 'Makes: ' + (typeof d.output === 'string' ? d.output : Object.keys(d.output).join(', ')) + '.' : '', d.risk ? 'Risk: ' + d.risk + '.' : ''].filter(Boolean).join(' '), go: { tab: 'crew', sub: 'staffing' } }); }
  if (D.battle) { const BD = D.battle, need = id => id && D.room[id] ? ' Needs a ' + D.room[id].label.toLowerCase() + '.' : '', bgo = { tab: 'missions', sub: 'missions' };   // v0.132: every battle move, effect, field, mission and medal
    for (const m of BD.orders) out.push({ id: 'battle:o:' + m.id, cat: 'battle', title: 'Order: ' + m.label, text: (m.about || '') + need(m.needs) + (m.mk ? ' Mk ' + m.mk + ' or better.' : '') + (m.ammo && BD.items[m.ammo] ? ' Uses ' + BD.items[m.ammo].label + '.' : ''), go: bgo });
    for (const h of BD.helm) out.push({ id: 'battle:h:' + h.id, cat: 'battle', title: 'Helm: ' + h.label, text: (h.about || '') + need(h.needs), go: bgo });
    for (const k in BD.effects) if (k[0] !== '_') out.push({ id: 'battle:e:' + k, cat: 'battle', title: 'Effect: ' + BD.effects[k].icon + ' ' + BD.effects[k].label, text: BD.effects[k].about || '' });
    for (const k in BD.fields || {}) if (k[0] !== '_' && BD.fields[k].label) out.push({ id: 'battle:f:' + k, cat: 'battle', title: 'Field: ' + BD.fields[k].icon + ' ' + BD.fields[k].label, text: BD.fields[k].about + ' Lasts ' + BD.fields.turns + ' turns and hits anyone in that berth, your ships too.' });
    for (const m of BD.missions || []) out.push({ id: 'battle:m:' + m.id, cat: 'battle', title: 'Mission: ' + m.icon + ' ' + m.label, text: m.about, go: bgo });
    for (const m of BD.medals || []) out.push({ id: 'battle:md:' + m.id, cat: 'battle', title: 'Medal: ' + m.icon + ' ' + m.label, text: m.about });
    for (const k in BD.items) if (k[0] !== '_') out.push({ id: 'battle:i:' + k, cat: 'battle', title: 'Battle stock: ' + BD.items[k].icon + ' ' + BD.items[k].label, text: (BD.items[k].about || '') + ' Costs ' + Object.entries(BD.items[k].cost).map(([a, b]) => b + ' ' + a).join(', ') + ' to fabricate.', go: bgo }); }
  for (const x of D.missions) out.push({ id: 'mission:' + x.id, cat: 'missions', title: x.label, text: [x.about, 'Team ' + x.minTeam + '–' + x.maxTeam + (x.risk ? ', ' + x.risk + ' risk' : '') + '.', x.rewards ? 'Rewards: ' + x.rewards.join(', ') + '.' : ''].filter(Boolean).join(' '), go: { tab: 'missions', sub: 'missions' } });
  return out;
}
function hbList() {
  const q = (UI.hbQ || '').trim().toLowerCase(), cat = UI.hbCat || '', all = hbEntries();
  const list = all.filter(e => (!cat || e.cat === cat) && (!UI.hbNew || (e.mark && !e.seen)) && (!q || (e.title + ' ' + e.text).toLowerCase().includes(q)));
  if (q) { const sc = e => { const t = e.title.toLowerCase(); return t === q ? 0 : t.startsWith(q) ? 1 : t.includes(q) ? 2 : 3; }; list.sort((a, b) => sc(a) - sc(b)); }
  UI.hbView = list;
  return `<p class="muted" style="font-size:.85rem;margin:4px 0" aria-live="polite">${list.length} of ${all.length} entries</p>${list.slice(0, 150).map((e, i) => `<details class="card hbentry"><summary><strong>${esc(e.title)}</strong> <span class="muted" style="font-size:.8rem">· ${esc((D.tips.cats.find(c => c[0] === e.cat) || ['', e.cat])[1])}</span>${e.mark ? (e.seen ? ' <span class="ok" style="font-size:.8rem">● seen</span>' : ' <span class="warn" style="font-size:.8rem">○ not found yet</span>') : ''}</summary>
    <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:nowrap;margin-top:6px">${e.pic ? roomPic(e.pic) : ''}<p style="margin:0;font-size:.92rem;flex:1">${esc(e.text)}</p></div>${e.go ? `<button class="btn small" data-hbgo="${i}" style="margin-top:6px">Show me</button>` : ''}</details>`).join('')}${list.length > 150 ? '<p class="muted">Search or pick a category to see the rest.</p>' : ''}`;
}
function handbookHTML() {
  return `<h2 style="margin:0 0 6px">CAM’s Handbook</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">Everything in one place, found or not. Search for what you’re stuck on: “water”, “air”, “corridor”, “colony”…</p>
   <div id="handbook"><div class="finder"><label class="field" style="flex:1 1 200px"><span class="sr-only">Search the Handbook</span><input type="search" id="hbq" value="${esc(UI.hbQ || '')}" placeholder="Search the Handbook" autocomplete="off"></label>
   <label class="field fsel"><span>Category</span><select id="hbcat"><option value="">Everything</option>${D.tips.cats.map(([k, l]) => `<option value="${k}"${UI.hbCat === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
   <label class="row" style="min-height:40px;gap:6px"><input type="checkbox" id="hbnew"${UI.hbNew ? ' checked' : ''} style="width:22px;height:22px"> Only ones I haven’t found</label></div>
   <div id="hblist">${hbList()}</div></div>`;
}
function wireHandbook(m) {
  if (S.tips && !S.tips.seen['log:handbook']) { S.tips.seen['log:handbook'] = 1; }
  const L = () => { const l = m.querySelector('#hblist'); l.innerHTML = hbList(); wireHbList(m); };
  const q = m.querySelector('#hbq'); if (q) q.oninput = () => { UI.hbQ = q.value; L(); };
  m.querySelector('#hbcat').onchange = e => { UI.hbCat = e.target.value; L(); };
  m.querySelector('#hbnew').onchange = e => { UI.hbNew = e.target.checked; L(); };
  wireHbList(m);
}
function wireHbList(m) { m.querySelectorAll('[data-hbgo]').forEach(b => b.onclick = () => { const e = (UI.hbView || [])[+b.dataset.hbgo]; if (e && e.go) goTo(e.go); }); }
function openHandbook(q) { if (UI.sheet) closeSheet(true); UI.hbQ = q || ''; UI.tab = 'log'; UI.logSeg = 'handbook'; renderGame(); focusSel('#hbq'); }
function goTo(go) {   // "Show me": take the player to the screen a tip or entry is about
  if (UI.sheet) closeSheet(true); UI.tab = go.tab;
  if (go.tab === 'crew' && go.sub) UI.crewSeg = go.sub; if (go.tab === 'missions' && go.sub) UI.spaceSeg = go.sub; if (go.colony) UI.colony = go.colony; if (go.tab === 'log') UI.logSeg = go.sub || 'log';
  if (go.tab === 'ship') { const b = B(); b.view = go.view || 'deck'; if (go.mode) { b.mode = go.mode; b.copyPlan = null; } if (go.room && D.room[go.room] && D.room[go.room].unlockAct <= S.act) { b.type = go.room; b.variant = D.ship.modules[go.room].variants[0].id; } }
  renderGame();
  if (go.focus) setTimeout(() => { const el = document.querySelector(go.focus); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); setTimeout(() => el.classList.remove('flash'), 2400); } }, 60);
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-hbopen]'); if (t) { e.preventDefault(); openHandbook(t.dataset.hbopen); } });
/* fix-it help on a falling status line */
function fixHTML(k) {
  const F = D.tips && D.tips.fixes[k]; if (!F) return '';
  const rooms = S.rooms.filter(r => F.rooms.includes(r.type) && r.built), info = r => { try { return DECKVIEW.overlayInfo('staffing', r, S, D, SIM).text; } catch (e) { return ''; } };
  const missing = F.rooms.filter(t => D.room[t] && !S.rooms.some(r => r.type === t && r.built) && D.room[t].unlockAct <= S.act).slice(0, 2);
  return `<li class="fixit" style="list-style:none;margin:6px 0 0 -22px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--panel2)"><strong>How to fix it</strong>
    ${rooms.length ? `<ul style="margin:4px 0;padding-left:18px">${rooms.map(r => `<li>${esc(D.room[r.type].label)}${(r.mk || 1) > 1 ? ' ' + esc(D.upgrades.tiers[r.mk - 1].label) : ''}: ${esc(info(r) || 'working')}${!SIM.isLinked(r) ? ' · <span class="bad">▲ no access</span>' : r.cond < 30 ? ' · <span class="bad">▲ broken</span>' : ''}</li>`).join('')}</ul>` : ''}
    ${missing.length ? `<p style="margin:4px 0">Not built yet: ${missing.map(t => esc(D.room[t].label)).join(', ')}.</p>` : ''}
    <ul style="margin:4px 0;padding-left:18px">${F.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <button class="btn small" data-hbopen="${esc(FLOWLABEL[k] || k)}">More in the Handbook</button></li>`;
}
/* CAM's walkthrough */
function walkDone(st) { const w = S.tips.walk;
  if (st.id === 'wake') return SIM.awake().length >= 2;
  if (st.id === 'duty') return SIM.working().some(p => !p.isCaptain && p.duty);
  if (st.id === 'build') { if (w.r0 == null) w.r0 = S.rooms.length; return S.rooms.length > w.r0; }
  if (st.id === 'status') return !!w.statusSeen;
  if (st.id === 'scan') return S.missions.some(x => x.type === 'orbital_scan') || S.map.systems.some(sy => sy.planets && sy.planets.some(p => p.scan >= 1));
  if (st.id === 'handbook') return UI.tab === 'log' && UI.logSeg === 'handbook';
  return false; }
function walkRender(m) {
  const w = S.tips.walk; if (!w.on || w.done) return; const steps = D.tips.walk;
  while (w.step < steps.length && walkDone(steps[w.step])) { w.step++; w.r0 = null; }
  if (w.step >= steps.length) { w.done = true; w.on = false; toast('CAM: That’s the basics, Captain. Everything else is in the Handbook.'); return; }
  const st = steps[w.step], html = `<details class="card walkcard" id="walkcard"${UI.walkMin ? '' : ' open'}><summary><strong>CAM’s walkthrough</strong> <span class="muted" style="font-size:.85rem">· step ${w.step + 1} of ${steps.length}: ${esc(st.title)}</span></summary>
    <p style="margin:6px 0;font-size:.92rem">${esc(st.text)}</p><div class="row" style="gap:6px"><button class="btn small primary" id="walkgo">Show me</button><button class="btn small" id="walkskip">Skip this step</button><button class="btn small" id="walkoff">End walkthrough</button></div></details>`;
  const host = isWide() ? $('#wl') : m; if (!host) return; host.insertAdjacentHTML('afterbegin', html);
  const c = $('#walkcard'); c.ontoggle = () => { UI.walkMin = !c.open; };
  $('#walkgo').onclick = () => goTo(st.go); $('#walkskip').onclick = () => { w.step++; w.r0 = null; renderMain(); };
  $('#walkoff').onclick = () => { w.on = false; toast('Walkthrough ended. Restart it any time in Menu → Settings.'); renderMain(); };
}
function offerHTML(m) {
  m.insertAdjacentHTML('afterbegin', `<section class="card" id="tipoffer" style="border-color:var(--teal)"><h3 style="margin:0 0 4px">New: tips, CAM’s Handbook and a walkthrough</h3><p style="margin:0 0 8px;font-size:.92rem">Tips explain each screen the first time you open it, and CAM can walk you through the basics. Everything is also in the Handbook (the ? at the top).</p>
    <div class="row" style="gap:6px"><button class="btn small primary" id="offboth">Tips and walkthrough</button><button class="btn small" id="offtips">Tips only</button><button class="btn small" id="offno">No thanks</button></div></section>`);
  const set = (t, w) => { S.tips.on = t; S.tips.walk.on = w; S.tips.walk.offered = true; renderMain(); };
  $('#offboth').onclick = () => set(true, true); $('#offtips').onclick = () => set(true, false); $('#offno').onclick = () => set(false, false);
}
document.addEventListener('toggle', e => { if (S && S.tips && e.target && e.target.closest && e.target.closest('#statusbox') && e.target.id !== 'statusbox' && e.target.open) { S.tips.walk.statusSeen = true; } }, true);
UI.tipsOff = () => { if (S && S.tips) { S.tips.on = false; S.tips.walk.on = false; S.tips.walk.offered = true; } tipsClear(); const o = $('#tipoffer'), w = $('#walkcard'); if (o) o.remove(); if (w) w.remove(); };
/* ---------- v0.97: real visitors. Pick who comes aboard (rotating daily, up to the Visitors at once setting) and hand them to the game. ---------- */
function visitCap() { const v = UI.settings.visitCap; return v != null ? Math.max(0, Math.min(80, +v)) : (innerWidth < 700 ? 15 : 40); }
function pickVisitors(X, cap, hostName, label, prio) {
  const S0 = X && X.S ? X.S : X; if (!S0 || !S0.people || !cap) return []; const day = Math.floor((S0.t || 0) / 1440), h = t => { let x = 7; for (const c of String(t)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  const all = (S0.order || []).map(id => S0.people[id]).filter(p => p && (p.state === 'active' || (p.state === 'leave' && p.leaveShip === hostName)) && (p.ageY == null || p.ageY >= 14));
  const pk = (prio || []), knows = p => pk.length && p.contacts && pk.some(k => p.contacts[k] && (p.contacts[k].f >= 25 || p.contacts[k].a >= 20 || p.contacts[k].r));   // v0.101: friends of someone marrying or being mourned here come first
  const lv = all.filter(p => p.state === 'leave'), rest = all.filter(p => p.state !== 'leave').sort((a, b) => (knows(b) ? 1 : 0) - (knows(a) ? 1 : 0) || h(a.id + day) - h(b.id + day));
  return lv.concat(rest).slice(0, cap).map(p => ({ id: p.id, name: p.name, species: p.species, look: p.look, gender: p.gender, ageY: p.ageY, ageAtSleep: p.ageAtSleep, bday: p.bday, traits: p.traits, interests: p.interests, skills: p.skills, stats: p.stats, exposure: p.exposure, morale: p.morale, needs: p.needs, ship: label }));
}
function syncGuests(force) {
  if (window.SIM !== HOME || !HOME.setGuests) return; const day = Math.floor((HOME.S.t || 0) / SIM.DAY); if (!force && UI.guestDay === day) return; UI.guestDay = day;
  const d = HOME.S.fh && HOME.S.fh.dock; if (!d || !UI.gsrc || UI.gsrc.fid !== d.fid || !UI.gsrc.X) { HOME.clearGuests(null); return; }
  const from = (d.station ? 'st' : '') + d.fid, myF = String((HOME.S.fh || {}).id || ''), pr = HOME.eventIdsToday ? HOME.eventIdsToday().map(q => 'G:' + myF + ':' + q) : []; HOME.clearGuests(from); HOME.setGuests(pickVisitors(UI.gsrc.X, visitCap(), HOME.S.shipName, d.ship, pr), from);
}
function stationGuests(id, X) {   // the stations we run get the crews docked at them as visitors
  if (!X || !X.setGuests) return; const froms = new Set();
  for (const x of dockedHere(id)) { const src = x.own ? HOME : (DOCKSNAP[x.id] || {}).S; if (!src) continue; const from = x.own ? String((HOME.S.fh || {}).id || 'home') : String(x.id); froms.add(from);
    const busy = (X.barNightNow && X.barNightNow()) || (X.partyNow && X.partyNow()) ? 2 : 1, pr = X.eventIdsToday ? X.eventIdsToday().map(q => 'G:st' + id + ':' + q) : [];
    X.setGuests(pickVisitors(src, Math.ceil(visitCap() * busy / Math.max(1, dockedHere(id).length)), X.S.station ? X.S.station.name : '', x.name, pr), from); }
  for (const gid of (X.S.guests || []).slice()) { const g = X.S.people[gid]; if (g && !froms.has(g.guest.from)) X.guestLeaves(gid); }
}
function openVisitor(p) {
  const day = Math.floor(S.t / SIM.DAY), col = p.colony && (S.colonies || []).find(c => c.id === p.colony), gf = p.guest && p.guest.from || '', from = p.guest ? (gf === 'pub' ? 'A public visitor, through the visitor terminal' : /^ten/.test(gf) ? 'Works for ' + p.guest.ship : /^tm/.test(gf) ? 'One of ' + p.guest.ship + ', a hired team' : 'Visiting from the ' + p.guest.ship) : 'Up for the day from ' + (col ? col.name : 'the colony');
  const sp = p.species && D.peoples ? (D.peoples.peoples.find(x => x.id === p.species) || {}).name : ''; const rels = S.order.map(id => S.people[id]).filter(q => q && q.rel && q.rel[p.id]).map(q => ({ q, r: q.rel[p.id] })).sort((a, b) => b.r.f - a.r.f).slice(0, 10);
  openSheet(`<h2>${esc(nameFor(p))}</h2><p class="muted" style="margin:0 0 6px">${esc(from)}${sp ? ' · ' + esc(sp) : ''}${p.ageY != null ? ' · age ' + Math.floor(SIM.ageOf ? SIM.ageOf(p) : p.ageY) : ''}</p>
    ${p.act ? `<p><span aria-hidden="true">${p.act.emo || ''}</span> <strong>${esc(p.act.label || '')}</strong></p>` : ''}
    <h3 style="margin:10px 0 4px">People they’ve met aboard</h3>${rels.length ? `<ul class="plain">${rels.map(({ q, r }) => `<li><button class="linkish" data-person="${q.id}">${esc(nameFor(q))}</button> <span class="muted">${esc(SIM.relWord ? SIM.relWord(r) : '')}</span></li>`).join('')}</ul>` : '<p class="muted">Nobody yet.</p>'}
    <p class="muted" style="font-size:.85rem">Visitors use our rooms, eat with the crew and make friends. Friendships they make here are remembered after they go home.</p>`, sh => sh.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person))); tip('panel:visitor');
}
const ofSrc = (gid, s) => /^G:(pub|ten|tm)/.test(gid || '') ? 'from ' + s : 'of the ' + s;
function contactsHTML(p) {
  const c = Object.entries(p.contacts || {}).sort((a, b) => (b[1].f + Math.abs(b[1].a)) - (a[1].f + Math.abs(a[1].a))).slice(0, 12), fl = p.farLove;
  if (!c.length && !fl && !p.farParent && !(p.farKids || []).length) return '';
  const word = r => r.a >= 45 && r.f >= 40 ? 'close friend' : r.a >= 20 && r.f >= 20 ? 'friend' : r.a <= -45 ? 'enemy' : r.a <= -20 ? 'rival' : 'knows';
  const canGo = fl && window.SIM === HOME && HOME.fleetCanTransfer && !HOME.fleetCanTransfer(p.id);
  if (fl && fl.married) tip('panel:farfamily');
  return `<details${fl || p.farParent ? ' open' : ''}><summary>Friends and family on other ships (${c.length})</summary>
    ${p.farParent ? `<p style="margin:6px 0">👪 Parent on another ship: <strong>${esc(p.farParent.name)}</strong> of the ${esc(p.farParent.ship)}.</p>` : ''}${(p.farKids || []).length ? `<p style="margin:6px 0">👶 ${p.farKids.map(k => esc(k.text) + ' (the ' + esc(k.ship) + ')').join('; ')}</p>` : ''}
    ${fl ? `<p style="margin:6px 0">♥ ${fl.married ? 'Married to' : fl.engaged != null ? 'Engaged to' : 'Seeing'} <strong>${esc(fl.name)}</strong> ${esc(ofSrc(fl.id, fl.ship))}${fl.engaged != null && !fl.married ? ' (the wedding happens next time they’re together)' : ''}.${canGo && !/^G:(pub|ten|tm)/.test(fl.id || '') ? ` They’d move ships to be together. <button class="btn small" data-pxfer="${p.id}">🚀 Transfer…</button>` : ''}</p>` : ''}
    <ul class="plain">${c.map(([k, r]) => `<li>${esc(r.n)} <span class="muted">${esc(ofSrc(k, r.s))} · ${word(r)}</span></li>`).join('')}</ul></details>`;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-pxfer]'); if (t) { e.preventDefault(); closeSheet(true); openTransfer(t.dataset.pxfer); } });
/* v0.97: "Build it now". Any warning that names a room the player hasn't got offers to build one right away. */
function whyH(why) {
  const h = esc(why); if (!why || !D.rooms || !S) return h; const low = String(why).toLowerCase(); if (/can.t go in|cannot go in|already/.test(low)) return h;
  const hits = D.rooms.filter(r => r.unlockAct <= S.act && !['bridge', 'ai_core', 'cryo_bay'].includes(r.id) && new RegExp('\\b' + r.label.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s)?\\b').test(low)).slice(0, 2);
  return h + hits.map(r => ` <button class="btn small" data-buildnow="${r.id}">🛠 Build ${esc(r.label.toLowerCase())} now</button>`).join('');
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-buildnow]'); if (!t) return; e.preventDefault(); UI.catOpen = false; if (UI.sheet) closeSheet(true); goTo({ tab: 'ship', mode: 'build', room: t.dataset.buildnow }); tip('panel:buildnow'); toast('Place the ' + D.room[t.dataset.buildnow].label.toLowerCase() + ', then come back: your plan is kept.'); });
function threatLine(t) {   // v0.91: how tempting a flight looks to raiders; shape + word + colour
  const sh = t.level === 'High' ? '▲' : t.level === 'Medium' ? '◆' : t.level === 'None' ? '○' : '●', cls = t.level === 'High' ? 'warn' : t.level === 'Medium' ? '' : 'muted';
  return `<p style="font-size:.88rem;margin:4px 0" class="${cls}" data-threat="${esc(t.level)}"><strong>${sh} Raider risk: ${esc(t.level)}</strong>${t.chance ? ' (about ' + Math.round(t.chance * 100) + '% a trip)' : ''}. ${esc((t.why || []).join(', '))}.</p>`;
}
function openRunSheet(pre) {
  setTimeout(() => tip('panel:supplyrun'), 0);
  const jc = SIM.jumpCraft().filter(c => !SIM.craftOut(c)), cols = (S.colonies || []).filter(c => c.sys !== S.map.here || S.map.trip);
  if (!jc.length) return toast(SIM.jumpCraft().length ? 'Every jump-capable craft is out.' : SIM.canRun({}));
  if (!cols.length) return toast('No colonies in other systems yet.');
  const R = UI.run = Object.assign({ craft: jc[0].id, colony: cols[0].id, crew: SIM.runCrew(1), people: [], cargo: {}, sleepers: 0, back: 'surplus', every: 0, escorts: [], pick: {} }, UI.run && UI.run.keep ? UI.run : {}, pre, { keep: false });
  if (!jc.some(c => c.id === R.craft)) R.craft = jc[0].id; if (!cols.some(c => c.id === R.colony)) R.colony = cols[0].id;
  const aw = SIM.working().filter(p => p.state === 'active' && !p.isCaptain), pil = aw.slice().sort((a, b) => SIM.effSkill(b, 'piloting') - SIM.effSkill(a, 'piloting'));
  const draw = (focus) => {
    const pl = SIM.runPlan(R), why = SIM.canRun(R), co = (S.colonies || []).find(c => c.id === R.colony), req = co && co.request, late = req && pl && pl.arriveDay > req.until;
    const escList = jc.filter(c => c.id !== R.craft); R.escorts = R.escorts.filter(id => escList.some(c => c.id === id));
    openSheet(`<h2>Supply run</h2>
      <div class="row" style="flex-wrap:wrap;gap:6px"><label class="field fsel"><span>Craft</span><select id="rcraft">${jc.map(c => `<option value="${c.id}"${c.id === R.craft ? ' selected' : ''}>${esc(c.name)} (${esc(D.craft.classes.find(q => q.id === c.cls).label)})</option>`).join('')}</select></label>
       <label class="field fsel"><span>To</span><select id="rcol">${cols.map(c => `<option value="${c.id}"${c.id === R.colony ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
       <div class="field fsel"><span>Pilot</span> ${pickOneButton('rpilot', 'Who flies it', pil, R.crew[0], id => { R.crew = [id]; R.people = R.people.filter(x => x !== id); draw('[data-pkone="rpilot"]'); }, { cols: personCols(['piloting', 'navigation']), sortDefault: 'sk:piloting' })}</div></div>
      ${pl ? `<p style="font-size:.9rem;margin:6px 0" role="status">${pl.out.ly} light-years: there in <strong>${pl.out.days} days</strong> (day ${pl.arriveDay + 1}), back in about ${pl.home.days} more. Fuel ${pl.fuel} of ${Math.floor(S.res.fuel)}. Seats ${pl.seats} of ${pl.seatCap}. Cargo ${pl.load} of ${pl.cargoCap}.${req ? (late ? ` <span class="warn">${esc(co.name)}’s request is due day ${req.until + 1}: this arrives late, worth half the goodwill.</span>` : ` <span class="ok">In time for ${esc(co.name)}’s request (due day ${req.until + 1}).</span>`) : ''}</p>` : ''}
      <fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Cargo</strong></legend><div class="row" style="flex-wrap:wrap;gap:6px">${RUNRES.map(k => `<label class="field" style="width:96px"><span>${esc(k)} <span class="muted">(${Math.floor(S.res[k] || 0)})</span></span><input type="number" min="0" step="10" data-rq="${k}" value="${R.cargo[k] || 0}" inputmode="numeric"></label>`).join('')}
       <label class="field" style="width:120px"><span>Frozen sleepers <span class="muted">(${D.craft.rules.jump.podCargo} cargo each)</span></span><input type="number" min="0" max="20" id="rsleep" value="${R.sleepers}" inputmode="numeric"></label></div></fieldset>
      ${(S.herds || []).some(h => h.count > 0) ? `<details${Object.values(R.animals || {}).some(n => n > 0) ? ' open' : ''}><summary>Animals (${D.colonies.part3.animals.cargoPerSize} cargo per size)</summary><div class="row" style="flex-wrap:wrap;gap:6px">${S.herds.filter(h => h.count > 0).map(h => `<label class="field" style="width:130px"><span>${esc(SIM.herdDef(h).label)} <span class="muted">(${h.count})</span></span><input type="number" min="0" max="${h.count}" data-ran="${h.id}" value="${(R.animals || {})[h.id] || 0}" inputmode="numeric"></label>`).join('')}</div></details>` : ''}
      <details${R.people.length ? ' open' : ''}><summary>Awake crew to move there (${R.people.length})</summary>${pkReg({ key: 'runppl', attr: 'rpp', people: aw.filter(p => !R.crew.includes(p.id)), picked: R.people, cols: personCols(), sortDefault: 'name', teamLabel: 'Moving there', onPick: ids => { R.people = ids; R.keep = true; draw(); }, redraw: () => { R.keep = true; draw(); } })}</details>
      <label class="field fsel"><span>Coming back</span><select id="rback"><option value="surplus"${R.back === 'surplus' ? ' selected' : ''}>Bring back the colony’s surplus</option><option value="pick"${R.back === 'pick' ? ' selected' : ''}>Collect what I pick</option><option value="none"${R.back === 'none' ? ' selected' : ''}>Come back empty</option></select></label>
      ${R.back === 'pick' && co ? `<fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Collect from ${esc(co.name)}</strong> <span class="muted" style="font-size:.82rem">(it keeps a month’s supply)</span></legend><div class="row" style="flex-wrap:wrap;gap:6px">${RUNRES.map(k => `<label class="field" style="width:96px"><span>${esc(k)} <span class="muted">(${SIM.colSpare(co, k)} spare)</span></span><input type="number" min="0" step="10" data-rpk="${k}" value="${R.pick[k] || 0}" inputmode="numeric"></label>`).join('')}</div></fieldset>` : ''}
      ${escList.length ? `<details${R.escorts.length ? ' open' : ''}><summary>Escorts (${R.escorts.length})</summary><p class="muted" style="font-size:.85rem;margin:4px 0">Armed craft flying alongside make raiders think twice. They burn their own fuel.</p><ul class="plain">${escList.map(c => { const st = SIM.craftStats(c); return `<li><label class="row" style="gap:6px"><input type="checkbox" data-resc="${c.id}"${R.escorts.includes(c.id) ? ' checked' : ''} style="width:20px;height:20px"> ${esc(c.name)} <span class="muted" style="font-size:.82rem">guns ${st.defense}, armour ${st.armor}</span></label></li>`; }).join('')}</ul></details>` : ''}
      ${SIM.flightsOut && SIM.flightsOut().length ? `<p class="muted" style="font-size:.85rem;margin:4px 0">Or catch up with a flight already out: ${SIM.flightsOut().map(f => `<button class="btn small" data-rcu="${esc(String(f.id))}">🛡 the ${esc(f.name)}</button>`).join(' ')}</p>` : ''}
      ${guardPick(R, null)}
      ${pl && pl.threat ? threatLine(pl.threat) : ''}
      <label class="row" style="min-height:40px;gap:6px"><input type="checkbox" id="rrep"${R.every ? ' checked' : ''} style="width:22px;height:22px"> Repeat as a standing route every <input type="number" id="revery" min="5" max="120" value="${R.every || 20}" style="width:70px" inputmode="numeric"> days</label>
      ${why ? `<p class="warn" role="alert" style="font-size:.9rem">${whyH(why)}</p>` : ''}
      <div class="row"><button class="btn primary" id="rgo"${why ? ' aria-disabled="true"' : ''}>🚀 Launch</button></div>`, sh => {
      const re = sel => { if (!sh.isConnected || R.busy) return; R.busy = true; R.keep = true; try { draw(sel); } finally { R.busy = false; } };
      sh.querySelector('#rcraft').onchange = e => { R.craft = +e.target.value || e.target.value; re('#rcraft'); };
      sh.querySelector('#rcol').onchange = e => { R.colony = e.target.value; re('#rcol'); };
      sh.querySelectorAll('[data-rq]').forEach(i => i.onchange = () => { R.cargo[i.dataset.rq] = Math.max(0, Math.floor(+i.value || 0)); re(`[data-rq="${i.dataset.rq}"]`); });
      sh.querySelectorAll('[data-ran]').forEach(i => i.onchange = () => { R.animals = R.animals || {}; R.animals[i.dataset.ran] = Math.max(0, Math.floor(+i.value || 0)); re(`[data-ran="${i.dataset.ran}"]`); });
      sh.querySelector('#rsleep').onchange = e => { R.sleepers = Math.max(0, Math.floor(+e.target.value || 0)); re('#rsleep'); };
      sh.querySelectorAll('[data-rpp]').forEach(i => i.onchange = () => { const id = i.dataset.rpp; R.people = i.checked ? R.people.concat([id]) : R.people.filter(x => x !== id); re(`[data-rpp="${id}"]`); });
      sh.querySelector('#rback').onchange = e => { R.back = e.target.value; re('#rback'); };
      sh.querySelectorAll('[data-rpk]').forEach(i => i.onchange = () => { R.pick[i.dataset.rpk] = Math.max(0, Math.floor(+i.value || 0)); re(`[data-rpk="${i.dataset.rpk}"]`); });
      sh.querySelectorAll('[data-resc]').forEach(i => i.onchange = () => { const id = +i.dataset.resc || i.dataset.resc; R.escorts = i.checked ? R.escorts.concat([id]) : R.escorts.filter(x => x !== id); re(`[data-resc="${i.dataset.resc}"]`); });
      wireGuardPick(sh, R, re);
      sh.querySelector('#rrep').onchange = e => { R.every = e.target.checked ? (+sh.querySelector('#revery').value || 20) : 0; };
      sh.querySelector('#revery').onchange = e => { if (R.every) R.every = +e.target.value || 20; };
      sh.querySelectorAll('[data-rcu]').forEach(b => b.onclick = () => { closeSheet(); openCatchUp(/^fr/.test(b.dataset.rcu) ? b.dataset.rcu : +b.dataset.rcu); });
      sh.querySelector('#rgo').onclick = () => {
        const w = SIM.canRun(R); if (w) return toast(w);
        if (R.every) { const e = SIM.frontAddRoute({ craft: R.craft, colony: R.colony, every: R.every, cargo: R.cargo, sleepers: R.sleepers, back: R.back, pick: R.pick, escorts: R.escorts, hire: R.hire }); if (e) return toast(e); }
        const e = SIM.launchRun(R, R.every ? (S.routes[S.routes.length - 1] || {}).id : null); if (e) return toast(e);
        if (R.every) { const rt = S.routes[S.routes.length - 1]; rt.next = Math.floor(S.t / SIM.DAY) + rt.every; rt.runs = 1; }
        UI.run = null; AUDIO.play('confirm'); closeSheet(); renderAll(); announce('The craft has jumped.');
      };
    });
    if (focus) { const el = document.querySelector('.sheet ' + focus); if (el) el.focus(); }
  };
  draw();
}
function viewFleet(m, rail) {   // v0.160: collapsible sections, a shipyard grid, a sortable craft list; side columns on wide screens
  const b = B(), bs = SIM.berths(), sel = S.fleet.find(c => c.id === UI.refit), W = isWide(), fold = (key, title, body, open) => { UI.fold = UI.fold || {}; const k = 'fleet:' + key, on = UI.fold[k] !== undefined ? UI.fold[k] : open !== false; return `<details class="card fold" data-fold="${k}"${on ? ' open' : ''}><summary><h3 style="margin:0;display:inline">${title}</h3></summary>${body}</details>`; };
  const berthsH = fold('berths', 'Berths' + (bs.length ? ` <span class="muted" style="font-size:.85rem;font-weight:400">· ${bs.reduce((a, x) => a + x.cap - x.used, 0)} free of ${bs.reduce((a, x) => a + x.cap, 0)}</span>` : ''), bs.length ? '<ul class="plain">' + bs.map(x => `<li>${esc(D.room[x.room.type].label)} <span class="muted">${esc(deckName(x.room.deck || 0))}, ${cellName(x.room.x, x.room.y)}</span> <span>${x.used} of ${x.cap} used</span></li>`).join('') + '</ul><p class="muted" style="font-size:.85rem;margin:4px 0 0">A shuttle or gunship takes 1 space, a freighter 2. A hangar holds 2 (more if it\'s bigger), a docking bay 2.</p>'
      : '<p class="muted" style="margin:0">No berths yet. Build a hangar or docking bay: Exterior → Parts → Through the hull, or from a deck against the hull\'s edge.</p>');
  const yardH = fold('yard', 'Shipyard', `<p class="muted" style="margin:0 0 6px;font-size:.86rem">One craft at a time. People on "Shuttle maintenance" (hangar) and "Working the docking bay" build it faster. New craft take a name from the ship's list; rename them any time.</p>
    <div class="ygrid">${D.craft.templates.map(t => { const cl = D.craft.classes.find(c => c.id === t.class), fake = { cls: t.class, cells: t.cells }, cs = SIM.craftStats(fake), why = SIM.canBuildCraft(t.id);
      return `<div class="ycard"><div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap">${craftPic(t.class, 44)}<span><strong>${esc(t.label)}</strong><br><span class="muted" style="font-size:.84rem">${esc(cl.label)}</span></span></div><p style="font-size:.84rem;margin:4px 0">${esc(cl.about)}</p><p class="muted" style="font-size:.82rem;margin:0">${esc(craftLine(cs))}</p><p style="font-size:.82rem;margin:4px 0">${esc(costText(SIM.craftCost(fake)))} · ${SIM.craftNeed(fake)} build-days</p><button class="btn small primary" data-cb="${t.id}"${why ? ' aria-disabled="true"' : ''}>Build</button>${why ? ` <span class="muted" style="font-size:.8rem">${esc(String(why).split(/[:.(]/)[0])}</span>` : ''}</div>`; }).join('')}</div>${(() => { const w = D.craft.templates.map(t => SIM.canBuildCraft(t.id)).find(Boolean); return w ? `<p class="muted" style="font-size:.84rem;margin:6px 0 0">${whyH(w)}</p>` : ''; })()}`);
  const FS = UI.fleetSort || 'class', FF = UI.fleetFilter || 'all', away = c => SIM.craftOut(c) || !['docked'].includes(c.status), fl = S.fleet.filter(c => FF === 'all' ? true : FF === 'docked' ? !away(c) && c.built : FF === 'away' ? away(c) : c.cond < 60)
    .sort((a, c) => FS === 'name' ? a.name.localeCompare(c.name) : FS === 'cond' ? a.cond - c.cond : FS === 'status' ? craftStatus(a).localeCompare(craftStatus(c)) : (a.cls.localeCompare(c.cls) || a.name.localeCompare(c.name)));
  const craftH = fold('craft', `Our craft <span class="muted" style="font-size:.85rem;font-weight:400">· ${S.fleet.length}</span>`, S.fleet.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end;margin:4px 0 8px"><label class="field fsel" style="margin:0"><span>Sort by</span><select id="flsort">${[['class', 'Type'], ['status', 'Where they are'], ['cond', 'Condition (worst first)'], ['name', 'Name']].map(([k, l]) => `<option value="${k}"${FS === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="row" role="group" aria-label="Show" style="gap:4px;flex-wrap:wrap">${[['all', 'All'], ['docked', 'Docked'], ['away', 'Away'], ['repair', 'Needs repair']].map(([k, l]) => `<button class="btn small${FF === k ? ' primary' : ''}" aria-pressed="${FF === k}" data-flf="${k}">${l}</button>`).join('')}</div></div>
    <div class="ygrid">${fl.map(c => { const cl = D.craft.classes.find(q => q.id === c.cls); return `<div class="ycard${UI.refit === c.id ? ' on' : ''}"><div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap">${craftPic(c.cls, 40)}<span><strong>${esc(c.name)}</strong><br><span class="muted" style="font-size:.84rem">${esc(cl.label)} · ${Math.round(c.cond)}%</span></span></div>
      <p class="${!c.berth || c.cond < 30 ? 'bad' : 'muted'}" style="font-size:.84rem;margin:4px 0">${c.cond < 60 ? '▼ ' : ''}${esc(craftStatus(c))}</p><p class="muted" style="font-size:.8rem;margin:0 0 6px">${esc(craftLine(SIM.craftStats(c)))}</p>
      <div class="row" style="gap:4px;flex-wrap:wrap"><button class="btn small" data-cr="${c.id}" aria-pressed="${UI.refit === c.id}">${UI.refit === c.id ? 'Close refit' : 'Refit'}</button>${c.built && c.status === 'docked' ? `<button class="btn small" data-ferry="c:${c.id}">🚀 Send to…</button>` : ''}<button class="btn small danger" data-cs="${c.id}">Scrap</button></div></div>`; }).join('') || '<p class="muted">None match.</p>'}</div>` : '<p class="muted" style="margin:0">None yet.</p>');
  if (W) { m.innerHTML = `<h2 class="sr-only">Fleet</h2>${rail}${yardH}${craftH}${sel ? refitPanel(sel) : ''}`; setSides(`<h3 class="wtitle">BERTHS AND RUNS</h3>${berthsH}${runsHTML()}`, `${statusPanel()}${seedHTML()}`); const L = $('#wl'), R = $('#wr'); if (L) wireRuns(L); if (R) wireSeeds(R); }
  else { m.innerHTML = `<h2 class="sr-only">Fleet</h2>${statusPanel()}${rail}${berthsH}${yardH}${runsHTML()}${seedHTML()}${craftH}${sel ? refitPanel(sel) : ''}`; }
  document.querySelectorAll('[data-fold^="fleet:"]').forEach(d => d.addEventListener('toggle', () => { UI.fold = UI.fold || {}; UI.fold[d.dataset.fold] = d.open; }));
  { const so = m.querySelector('#flsort'); if (so) so.onchange = () => { UI.fleetSort = so.value; renderMain(); focusSel('#flsort'); }; }
  m.querySelectorAll('[data-flf]').forEach(x => x.onclick = () => { UI.fleetFilter = x.dataset.flf; renderMain(); focusSel(`[data-flf="${x.dataset.flf}"]`); });
  wireRail(m);
  m.querySelectorAll('[data-dk]').forEach(x => x.onclick = () => { b.view = 'deck'; b.deck = +x.dataset.dk; AUDIO.play('click'); renderMain(); focusSel(`[data-dk="${b.deck}"]`); });
  const ad = m.querySelector('[data-adddeck]'); if (ad) ad.onclick = () => { SIM.snapshot('add a deck'); const e = SIM.addDeck(); if (e) return toast(e); renderAll(); };
  m.querySelectorAll('[data-cb]').forEach(x => x.onclick = () => { if (x.getAttribute('aria-disabled')) return toast(SIM.canBuildCraft(x.dataset.cb)); SIM.snapshot('start a craft'); const e = SIM.buildCraft(x.dataset.cb); if (e) { SIM.undo(true); return toast(e); } AUDIO.play('build'); toast('Work started on the ' + S.fleet[S.fleet.length - 1].name + '.'); renderAll(); focusSel(`[data-cb="${x.dataset.cb}"]`); });
  m.querySelectorAll('[data-cr]').forEach(x => x.onclick = () => { UI.refit = UI.refit === +x.dataset.cr ? null : +x.dataset.cr; UI.refitMod = UI.refitMod || 'cargo'; renderMain(); focusSel(UI.refit ? '#refit h3' : `[data-cr="${x.dataset.cr}"]`); });
  m.querySelectorAll('[data-cs]').forEach(x => x.onclick = () => { const c = S.fleet.find(q => q.id === +x.dataset.cs); SIM.snapshot('scrap ' + c.name); const e = SIM.scrapCraft(c.id); if (e) { SIM.undo(true); return toast(e); } if (UI.refit === c.id) UI.refit = null; toast(c.name + ' scrapped. Undo is on the deck screens.'); renderAll(); });
  wireRuns(m); wireSeeds(m);
  const rp = m.querySelector('#refit'); if (rp) {
    const c = sel;
    rp.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { UI.refitMod = x.dataset.rm; renderMain(); focusSel(`[data-rm="${UI.refitMod}"]`); });
    rp.querySelectorAll('[data-rc]').forEach(x => x.onclick = () => { const i = +x.dataset.rc, mod = UI.refitMod === 'empty' ? null : UI.refitMod; SIM.snapshot('refit ' + c.name); const e = SIM.refit(c.id, i, mod); if (e) { SIM.undo(true); return toast(e); } AUDIO.play('click'); renderMain(); focusSel(`[data-rc="${i}"]`); });
    rp.querySelectorAll('[data-scrapmod]').forEach(x => x.onclick = () => { const e = SIM.scrapModule(x.dataset.scrapmod, 1); if (e) return toast(e); AUDIO.play('click'); renderAll(true); renderMain(); });
    rp.querySelector('#crn').onclick = () => { const e = SIM.renameCraft(c.id, rp.querySelector('#crname').value); if (e) return toast(e); toast('Renamed.'); renderMain(); focusSel('#crn'); };
  }
}
function refitPanel(c) {
  const cl = D.craft.classes.find(q => q.id === c.cls), md = UI.refitMod || 'cargo', mods = [...D.craft.modules, { id: 'empty', label: 'Empty', cost: {}, note: 'Clear a cell. The module goes to the parts store.' }], store = S.modStore || {};
  const cur = mods.find(q => q.id === md);
  let grid = '';
  for (let y = 0; y < cl.h; y++) { grid += '<div role="row" class="cgrid-row">'; for (let x = 0; x < cl.w; x++) { const i = y * cl.w + x, m = c.cells[i], lab = m ? D.craft.modules.find(q => q.id === m).label : 'Empty';
    grid += `<button role="gridcell" class="ccell${m ? ' on' : ''}" data-rc="${i}" aria-label="Row ${y + 1}, ${x === 0 ? 'stern' : x === cl.w - 1 ? 'nose' : 'column ' + (x + 1)}: ${esc(lab)}. Put ${esc(cur.label)} here.">${esc(lab)}</button>`; } grid += '</div>'; }
  return `<section class="card" id="refit"><h3 style="margin:0 0 4px" tabindex="-1">Refit the ${esc(c.name)}</h3>
    ${SIM.craftOut(c) ? '<p class="warn">It is ' + esc(SIM.craftWhere(c)) + '. Refit when it comes home.</p>' : ''}
    <div class="row"><label class="field" style="flex:1"><span>Name</span><input id="crname" maxlength="40" value="${esc(c.name)}"></label><button class="btn small" id="crn">Rename</button></div>
    <h4 style="margin:8px 0 4px">Module</h4><div class="pal" role="radiogroup" aria-label="Module">${mods.map(q => `<button role="radio" aria-checked="${q.id === md}" aria-pressed="${q.id === md}" data-rm="${q.id}"><strong>${esc(q.label)}</strong><br><span class="muted" style="font-size:.78rem">${store[q.id] ? '<span class="ok">' + store[q.id] + ' in store (free)</span>' : esc(costText(q.cost))}</span></button>`).join('')}</div>
    <p style="font-size:.88rem;margin:6px 0">${esc(cur.note)}</p>
    <p class="muted" style="font-size:.85rem;margin:4px 0">Stern (engines) on the left, nose (cockpit) on the right. Tap a cell to put the module there. Modules you take out go to the parts store, ready to fit to any craft.</p>
    <div role="grid" aria-label="${esc(c.name)} layout" class="cgrid" style="--cw:${cl.w}">${grid}</div>
    ${Object.keys(store).length ? `<h4 style="margin:10px 0 4px">Parts store</h4><ul class="plain">${Object.entries(store).map(([k, n]) => { const mdd = D.craft.modules.find(q => q.id === k); return `<li><span>${esc(mdd.label)} × ${n}</span><button class="btn small danger" data-scrapmod="${k}">Scrap one (${esc(costText(Object.fromEntries(Object.entries(mdd.cost).map(([r, v]) => [r, Math.floor(v * 0.75)]))))} back)</button></li>`; }).join('')}</ul>` : ''}
    <p style="font-size:.88rem;margin:6px 0 0"><strong>Now:</strong> ${esc(craftLine(SIM.craftStats(c)))}${SIM.craftReady(c) && c.built ? ' · <span class="bad">' + esc(SIM.craftReady(c)) + '</span>' : ''}</p></section>`;
}
function openVesselCard(v) {
  if (v.kind === 'craft') { const c = S.fleet.find(q => q.id === v.id); if (!c) return; const cl = D.craft.classes.find(q => q.id === c.cls);
    return openSheet(`<h2>${craftPic(c.cls, 40)} ${esc(c.name)}</h2><p class="muted">${esc(cl.label)} · condition ${Math.round(c.cond)}% · ${esc(craftStatus(c))}</p><p style="font-size:.9rem">${esc(craftLine(SIM.craftStats(c)))}</p>
      <div class="row" style="gap:6px;flex-wrap:wrap">${c.built && c.status === 'docked' ? `<button class="btn small" data-ferry="c:${c.id}">🚀 Send to…</button>` : ''}<button class="btn small" id="vcfleet">Refit in Ship → Fleet</button></div>`, sh => { sh.querySelector('#vcfleet').onclick = () => { closeSheet(); UI.refit = c.id; const b = B(); b.view = 'fleet'; renderAll(); focusSel('#refit h3'); }; }); }
  if (v.kind === 'lease') { const l = SIM.leaseById && SIM.leaseById(+String(v.id).replace(/^L/, '')), co = l && SIM.leaseCo(l.co); if (!co) return;
    return openSheet(`<h2>${esc(co.name)}</h2><p class="muted">${esc(co.kind === 'team' ? 'A hired team' : 'A tenant company')}${l.kind ? ' · ' + esc(l.kind) : ''}</p>${co.blurb ? `<p>${esc(co.blurb)}</p>` : ''}<p class="muted" style="font-size:.86rem">Their ship is parked at our berth. Their lease and terms are under Ship → the room they rent, or Space → Tenants.</p>`); }
  if (v.kind === 'seed') { const Y = S.seedYard; if (!Y) return; const I = SIM.seedYardInfo();
    return openSheet(`<h2>🌱 ${esc(Y.name)}</h2><p>${I.ready ? (Y.alongside ? 'Riding alongside, getting ready to go.' : 'Finished and waiting in the docking bay.') : 'Being built: ' + I.pct + '% done, about ' + I.days + ' days left.'}</p>${I.ready ? '' : bar(I.pct, 'Seed ship built')}
      <div class="row" style="gap:6px;flex-wrap:wrap">${Y.alongside ? '<button class="btn small primary" id="vshelm">Take the helm</button>' : ''}<button class="btn small" id="vscard">Seed ships card</button></div>`, sh => { const h = sh.querySelector('#vshelm'); if (h) h.onclick = async () => { closeSheet(); await takeHelm(Y.alongside); renderAll(); }; sh.querySelector('#vscard').onclick = () => { closeSheet(); const b = B(); b.view = 'fleet'; renderAll(); focusSel('#seedcard h3'); }; }); }
}
function craftPic(cls, size) {   // v0.159: a small picture for each class of craft: shape and outline both differ, so it reads without colour
  const s = size || 32, sh = { shuttle: '<path d="M6 20 L22 12 L42 14 L46 20 L42 26 L22 28 Z" /><rect x="38" y="17" width="5" height="6" fill="#9fe6ff" stroke="none"/>', gunship: '<path d="M4 20 L18 10 L40 16 L46 20 L40 24 L18 30 Z"/><path d="M18 10 L14 4 M18 30 L14 36" stroke-width="2.5"/><rect x="38" y="18" width="5" height="4" fill="#9fe6ff" stroke="none"/>', freighter: '<rect x="6" y="11" width="32" height="18" rx="2"/><path d="M38 13 L46 17 L46 23 L38 27 Z"/><path d="M14 11 L14 29 M22 11 L22 29 M30 11 L30 29" stroke-width="1"/><rect x="41" y="18" width="4" height="4" fill="#9fe6ff" stroke="none"/>' }[cls] || '<ellipse cx="25" cy="20" rx="20" ry="9"/>';
  return `<svg class="craftpic" width="${s}" height="${Math.round(s * 0.8)}" viewBox="0 0 50 40" aria-hidden="true" fill="#5c6f8a" stroke="#e8d9b5" stroke-width="1.5" stroke-linejoin="round">${sh}<circle cx="5" cy="20" r="2.5" fill="#ffb06a" stroke="none"/></svg>`;
}
function xGhost() { const x = XB(); return x.mode === 'parts' ? { deck: x.deck, x: x.gx, y: x.gy, face: x.face, bad: !!xWhy() } : null; }
function refreshX(sel) { const p = $('#xpanel'); if (!p) return; p.innerHTML = exteriorPanel(); wireExterior(); if (UI.hull) UI.hull.update(S, D, xGhost()); if (sel) focusSel(sel); }
function hullTap(t) {
  if (t.vessel) return openVesselCard(t.vessel);   // v0.159: anything floating outside opens its card
  if (t.part) { const p = S.parts.find(q => q.id === t.part); if (!p) return; if (p.room) return openRoom(p.room); const c = D.part[p.part];
    return openSheet(`<h2>${esc(c.label)}</h2><p class="muted">${esc(partWhere(p))}</p><p>${esc(partSummary(c))}.</p><p>${esc(c.note)}</p><div class="row"><button class="btn small danger" id="xoff">Take off (stowed, free to mount again)</button></div>`,
      sh => { sh.querySelector('#xoff').onclick = () => { SIM.snapshot('take off ' + c.label.toLowerCase()); SIM.unmount(p.id); closeSheet(); toast(c.label + ' stowed.'); renderAll(); }; }); }
  const x = XB(); if (x.mode !== 'parts') { x.mode = 'parts'; }
  x.deck = t.deck; x.gx = t.x; x.gy = t.y;
  const c = D.part[x.part]; x.face = t.face;
  if (!x.room && !c.faces.includes(t.face)) toast(c.label + ' only fits on the ' + c.faces.map(FACE_NAME).join(', ') + '.');
  if (!$('#xpanel') || !$('[data-xm="parts"][aria-pressed="true"]')) renderMain(); else refreshX();
}
function wireExterior() {
  const P = $('#xpanel'); if (!P) return; const x = XB();
  P.querySelectorAll('[data-xr]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled')) return toast('Unlocks later.'); x.room = b.dataset.xr; if (xWhy()) findThroughSpot(x.room); refreshX(`[data-xr="${x.room}"]`); });
  P.querySelectorAll('[data-room]').forEach(b => b.onclick = () => openRoom(+b.dataset.room));
  P.querySelectorAll('[data-xp]').forEach(b => b.onclick = () => { x.room = null; x.part = b.dataset.xp; const c = D.part[x.part]; if (!c.faces.includes(x.face) || SIM.canMount(x.part, x.deck, x.gx, x.gy, x.face)) findSpot(x.part); refreshX(`[data-xp="${x.part}"]`); });
  const on = (id, f) => { const e = P.querySelector(id); if (e) e.onchange = () => { f(e.value); refreshX(id); }; };
  on('#xd', v => x.deck = +v); on('#xf', v => x.face = v); on('#xx', v => x.gx = +v); on('#xy', v => x.gy = +v);
  const fd = P.querySelector('#xfind'); if (fd) fd.onclick = () => { if (!(x.room ? findThroughSpot(x.room) : findSpot(x.part))) toast('No open spot for that part right now.'); refreshX('#xfind'); };
  const mt = P.querySelector('#xmount'); if (mt) mt.onclick = () => { SIM.snapshot(x.room ? 'build ' + D.room[x.room].label.toLowerCase() : 'mount ' + x.part); const e = x.room ? SIM.placeThrough(x.room, x.deck, x.gx, x.gy, x.face) : SIM.mount(x.part, x.deck, x.gx, x.gy, x.face); if (x.room && !e) { AUDIO.play('build'); toast(D.room[x.room].label + ' started. Assign someone to Construction to speed it up; give it a corridor if it has no access.'); renderAll(); focusSel('#xmount'); return; } if (e) { SIM.undo(true); toast(e); return; } AUDIO.play('build'); toast('Mounted.'); renderAll(); focusSel('#xmount'); };
  P.querySelectorAll('[data-xun]').forEach(b => b.onclick = () => { SIM.snapshot('take off a part'); SIM.unmount(+b.dataset.xun); AUDIO.play('click'); toast('Part stowed. Mounting it again is free.'); renderAll(); focusSel('#xmount'); });
  P.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { SIM.snapshot('repaint the hull'); SIM.setPaint(b.dataset.pm, null); refreshX(`[data-pm="${b.dataset.pm}"]`); });
  P.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { SIM.snapshot('repaint the trim'); SIM.setPaint(null, b.dataset.pt); refreshX(`[data-pt="${b.dataset.pt}"]`); });
  const rn = P.querySelector('#xrename'); if (rn) rn.onclick = () => { const e = SIM.renameShip(P.querySelector('#xname').value); if (e) return toast(e); toast('Renamed.'); refreshX('#xrename'); };
}
function refreshPanel() { const p = $('#bpanel'); if (!p) return; const g = ghostInfo(); p.innerHTML = newLayout() && B().mode === 'build' ? buildPanelNew(g) : buildPanel(g); wireBuildPanel(); wireBuildNew(); floatStat(g); if (UI.deck && $('#deckhost') && !UI.settings.flat) UI.deck.update(S, D, SIM, g && { cells: g.cells, bad: !!g.why }, B().deck); else if ($('#flatdeck')) $('#flatdeck').outerHTML = flatDeck(); }
function deckTap(x, y) {
  const b = B();
  if (b.mode === 'look') { const r = SIM.roomAt(x, y, b.deck); if (r) return openRoom(r.uid); if (S.decks[b.deck].corr[y * S.decks[b.deck].w + x]) toast('Corridor. To remove it, use Corridor → Erase, or build a room over it.'); return; }
  if (b.mode === 'window') { b.gx = x; b.gy = y; const sd = pickSide(x, y, b.deck); if (sd) b.side = sd; refreshPanel(); return; }
  if (b.mode === 'hull' && ['add', 'remove'].includes(b.hullTool)) { SIM.snapshot(b.hullTool === 'add' ? 'add a hull block' : 'remove a hull block'); const e = SIM.setHullCell(x, y, b.deck, b.hullTool === 'add'); if (e) toast(e); else AUDIO.play('build'); renderAll(true); refreshPanel(); return; }
  if (b.mode === 'build' || b.mode === 'hull') {
    const g = ghostInfo(), w = Math.max(...g.cells.map(c => c[0] - b.gx)) + 1, h = Math.max(...g.cells.map(c => c[1] - b.gy)) + 1;
    b.gx = Math.max(0, x - Math.floor(w / 2)); b.gy = Math.max(0, y - Math.floor(h / 2)); refreshPanel(); return;
  }
  if (b.mode === 'move') { const g = ghostInfo(); if (!g) return; const w = Math.max(...g.cells.map(c => c[0] - b.gx)) + 1, h = Math.max(...g.cells.map(c => c[1] - b.gy)) + 1; b.gx = Math.max(0, x - Math.floor(w / 2)); b.gy = Math.max(0, y - Math.floor(h / 2)); refreshPanel(); return; }
  if (b.mode === 'repair') { SIM.snapshot('repair a section'); const r = SIM.repairSection(x, y, b.deck); if (r) toast(r); else { AUDIO.play('build'); renderAll(); } }
}
function posControls(g) {
  const dk = S.decks[0], b = B();
  const sel = (id, label, n, val, lab) => `<label class="field" style="flex:1;min-width:90px"><span>${label}</span><select id="${id}">${Array.from({ length: n }, (_, i) => `<option value="${i}"${i === val ? ' selected' : ''}>${lab(i)}</option>`).join('')}</select></label>`;
  return `<div class="row" style="flex-wrap:nowrap;gap:6px">${sel('bpx', 'Column', dk.w, b.gx, i => cellName(i, 0).replace(/\d+$/, ''))}${sel('bpy', 'Row', dk.h, b.gy, i => String(i + 1))}</div>
   <div class="row"><button class="btn small" data-nudge="-1,0" aria-label="Move left">◀</button><button class="btn small" data-nudge="0,-1" aria-label="Move up">▲</button><button class="btn small" data-nudge="0,1" aria-label="Move down">▼</button><button class="btn small" data-nudge="1,0" aria-label="Move right">▶</button>
   ${b.mode === 'window' ? '' : '<button class="btn small" id="brot">Rotate</button>'}<button class="btn primary" id="bplace">${b.mode === 'hull' ? 'Add hull' : b.mode === 'move' ? 'Move here' : b.mode === 'window' ? 'Add window' : 'Build here'}</button>${b.mode === 'move' ? '<button class="btn small" id="bmovecancel">Cancel</button>' : ''}</div>
   ${b.mode === 'hull' && !g.why ? (() => { const pv = SIM.previewHull(b.piece, b.gx, b.gy, b.rot, b.deck); return pv && (pv.moved || pv.stowed) ? `<p class="warn" style="font-size:.88rem;margin:4px 0 0">Heads up: ${pv.moved ? pv.moved + ' hull part' + (pv.moved > 1 ? 's' : '') + ' will shift outward' : ''}${pv.moved && pv.stowed ? ', ' : ''}${pv.stowed ? pv.stowed + ' will be stowed (free to mount again)' : ''}. Undo can reverse it.</p>` : ''; })() : ''}
   <p class="${g.why ? 'warn' : 'ok'}" style="font-size:.88rem;margin:4px 0 0" aria-live="polite">${cellName(b.gx, b.gy)}${b.mode === 'window' ? ', ' + SIDE_NAME[b.side || 'n'] + ' wall' : ''}: ${esc(g.why || (b.mode === 'window' ? (SIM.windowFacing(b.gx, b.gy, b.side || 'n', b.deck) === 'outside' ? 'Fits. This window looks out into space.' : 'Fits. An inside window.') : 'Fits here.'))}</p>`;
}
function buildPanel(g) {
  const b = B();
  if (b.mode === 'move') { const r = S.rooms.find(q => q.uid === b.moveUid); const c = SIM.moveCost(r);
    return `<h3 style="margin:0 0 6px">Move ${esc(D.room[r.type].label)}</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">Its crew and condition come along. Moving costs a quarter of the build cost (new fittings, seals and cable): ${Object.entries(c).map(([k, v]) => v + ' ' + k).join(', ') || 'free'}.${Object.entries(c).filter(([k, v]) => (S.res[k] || 0) < v).map(([k, v]) => ` <span class="bad">You have ${Math.floor(S.res[k] || 0)} ${k}.</span>`).join('')}</p>${posControls(g)}`; }
  if (b.mode === 'window') { if (!b.side) b.side = 'n'; const here = (S.windows || []).filter(w => w.deck === b.deck);
    return `<h3 style="margin:0 0 6px">Windows</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">A window goes in one wall of a room. Facing space, it shows on the outside of the ship too. Facing another room or a corridor, it's an inside window. Views lift everyone's morale a little. Cost: ${S.stowed && S.stowed.window ? 'free (' + S.stowed.window + ' stowed)' : D.shipStats.windows.cost.metals + ' metals'}. Tap a room's edge cell, then pick the wall.</p>
     <div class="pal" role="radiogroup" aria-label="Wall">${['n', 'e', 's', 'w'].map(k => `<button role="radio" aria-checked="${b.side === k}" aria-pressed="${b.side === k}" data-ws="${k}">${SIDE_NAME[k][0].toUpperCase() + SIDE_NAME[k].slice(1)} wall</button>`).join('')}</div>
     ${posControls(g)}
     ${here.length ? `<h4 style="margin:8px 0 4px">Windows on ${esc(deckName(b.deck))}</h4><ul class="plain">${here.map(w => `<li>${esc(windowName(w))} <button class="btn small" data-wrm="${w.id}">Take down</button></li>`).join('')}</ul>` : ''}`; }
  if (b.mode === 'look') return `<h3 style="margin:0">Look around ${esc(deckName(b.deck))}</h3><p class="muted" style="margin:4px 0 0">Other decks are reached by lifts: place one lift and it gets a stop on every deck. Tap a room to see what it does and who works there. Red markers and "no access" mean a room can't be reached: give it a corridor, or put it beside a walk-through room (park, bar, galley, mess hall, commons...).</p>`;
  if (b.mode === 'build') {
    const list = D.rooms.filter(r => !['cryo_bay', 'bridge', 'ai_core'].includes(r.id)).sort((a, c) => a.unlockAct - c.unlockAct || a.label.localeCompare(c.label));
    const mod = D.ship.modules[b.type], def = D.room[b.type];
    if (!mod.variants.some(v => v.id === b.variant)) b.variant = mod.variants[0].id;
    return `<h3 style="margin:0 0 6px">Build a room</h3><div class="pal" role="radiogroup" aria-label="Room">${list.map(r => { const locked = r.unlockAct > S.act; return `<button role="radio" aria-checked="${r.id === b.type}" aria-pressed="${r.id === b.type}" data-bt="${r.id}"${locked ? ' aria-disabled="true"' : ''}><strong>${esc(r.label)}</strong><br><span class="muted" style="font-size:.78rem">${locked ? 'Later (act ' + r.unlockAct + ')' : Object.entries(r.cost).filter(([, v]) => v).map(([k, v]) => v + ' ' + k).join(', ') || 'free'}${D.ship.modules[r.id].walkthrough ? ' · walk-through' : ''}</span></button>`; }).join('')}</div>
     <p class="muted" style="font-size:.85rem;margin:6px 0">Building on ${esc(deckName(b.deck))}. ${b.type === 'lift' ? 'Place a lift shaft once: a free stop appears at the same spot on every deck as soon as that spot is open (repaired, or a new deck added).' : esc(def.notes)}</p>
     ${roomAboutHTML(b.type, false)}
     <p class="muted" style="font-weight:400;font-size:.8rem;margin:6px 0 0">Bigger shapes make more and use more power.</p>${shapePicker('bvp', 'Shape', roomShapes(mod), b.variant)}
     <h4 style="margin:6px 0 4px">Finish</h4><div class="pal" role="radiogroup" aria-label="Finish">${D.ship.finishes.map(f => `<button role="radio" aria-checked="${f.id === b.finish}" aria-pressed="${f.id === b.finish}" data-bf="${f.id}">${esc(f.label)}</button>`).join('')}</div>
     ${posControls(g)}`;
  }
  if (b.mode === 'corridor') return `<h3 style="margin:0 0 6px">Corridors</h3><div class="row" role="radiogroup" aria-label="Corridor tool"><button class="btn" role="radio" data-ce="0" aria-checked="${!b.erase}" aria-pressed="${!b.erase}">Lay corridor</button><button class="btn" role="radio" data-ce="1" aria-checked="${b.erase}" aria-pressed="${b.erase}">Erase corridor</button></div>
     <p style="margin:6px 0 0">${b.erase ? 'Tap or drag over corridor to remove it (metal comes back).' : 'Tap or drag across the deck to lay corridor (1 metal per cell).'} Corridors only count when they lead back to the bridge, cryo bay or AI core, directly or through walk-through rooms. Dead ends show in dark red.</p>
     <div class="row" style="margin-top:8px"><button class="btn small" id="cdead">Remove corridor that leads nowhere</button></div>`;
  if (b.mode === 'hull') {
    return `<h3 style="margin:0 0 6px">Grow the hull</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">Pieces must attach to the hull. More hull means more room, more mass, and more fuel every jump.</p>
     <div class="row" role="radiogroup" aria-label="Hull tool" style="gap:6px;flex-wrap:wrap;margin:0 0 6px">${[['piece', 'Add a piece'], ['add', 'Add block by block'], ['remove', 'Remove block by block']].map(([k, l]) => `<button class="btn small${(b.hullTool || 'piece') === k ? ' primary' : ''}" role="radio" data-htool="${k}" aria-checked="${(b.hullTool || 'piece') === k}" aria-pressed="${(b.hullTool || 'piece') === k}">${l}</button>`).join('')}</div>
     ${(b.hullTool || 'piece') === 'piece' ? shapePicker('bpp', 'Hull piece', hullShapes(), b.piece) : `<p style="font-size:.9rem;margin:4px 0">${b.hullTool === 'add' ? 'Tap or drag along the edge of the hull to add blocks (' + (D.ship.hullCellCost || 2.5) + ' metals each).' : 'Tap or drag over bare edge blocks to take them off (' + (D.ship.hullCellCost || 2.5) + ' metals back each). Rooms, corridor, windows and hull parts have to go first, and a deck can’t be split in two.'}</p>`}
     ${(b.hullTool || 'piece') === 'piece' ? posControls(g) : `<div class="row" style="flex-wrap:wrap;gap:6px;align-items:flex-end"><label class="field" style="min-width:90px"><span>Column</span><select id="hcx">${Array.from({ length: S.decks[b.deck].w }, (_, i) => `<option value="${i}"${i === b.gx ? ' selected' : ''}>${cellName(i, 0).replace(/\d+$/, '')}</option>`).join('')}</select></label><label class="field" style="min-width:70px"><span>Row</span><select id="hcy">${Array.from({ length: S.decks[b.deck].h }, (_, i) => `<option value="${i}"${i === b.gy ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label><button class="btn small primary" id="hcgo">${b.hullTool === 'add' ? 'Add a block here' : 'Remove the block here'}</button></div>`}`;
  }
  const secs = SIM.sealedSections(b.deck);
  return `<h3 style="margin:0 0 6px">Repair sealed sections</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">Dark, striped areas were sealed during the voyage. Repairing one opens it for building (${D.ship.repairCost.metals} metals). Tap one on the deck, or pick it here.</p>
   <div class="optlist">${secs.map(x => `<div class="row" style="gap:6px;flex-wrap:wrap"><button data-rep="${x.x},${x.y}">Repair section at ${cellName(x.x, x.y)} · ${x.n} cells</button><button data-strip="${x.x},${x.y}" class="danger">Strip for scrap (+${x.n * (D.ship.stripPerCell || 3)} metals)</button></div>`).join('') || '<p class="muted">Nothing left to repair.</p>'}</div>
   ${secs.length ? '<p class="muted" style="font-size:.82rem;margin:4px 0 0">Stripping gives metal now, but that part of the hull is gone. You can add new hull there later at full price.</p>' : ''}`;
}
function wireBuildPanel() {
  const P = $('#bpanel'); if (!P) return; const b = B();
  const keep = (sel) => { refreshPanel(); focusSel(sel); };
  P.querySelectorAll('[data-bt]').forEach(x => x.onclick = () => { b.copyPlan = null; b.type = x.dataset.bt; b.variant = D.ship.modules[b.type].variants[0].id; keep(`[data-bt="${b.type}"]`); });
  wireShapePicker(P, 'bvp', id => { b.variant = id; keep('#bvpb'); });
  P.querySelectorAll('[data-bf]').forEach(x => x.onclick = () => { b.finish = x.dataset.bf; keep(`[data-bf="${b.finish}"]`); });
  P.querySelectorAll('[data-ws]').forEach(x => x.onclick = () => { b.side = x.dataset.ws; keep(`[data-ws="${b.side}"]`); });
  P.querySelectorAll('[data-wrm]').forEach(x => x.onclick = () => { SIM.snapshot('take down a window'); SIM.removeWindow(+x.dataset.wrm); AUDIO.play('click'); toast('Window taken down and stowed. Placing it again is free.'); renderAll(); focusSel('[data-ws="' + b.side + '"]'); });
  wireShapePicker(P, 'bpp', id => { b.piece = id; keep('#bppb'); }); { const cx = P.querySelector('#hcx'), cy = P.querySelector('#hcy'), go = P.querySelector('#hcgo'); if (cx) cx.onchange = () => { b.gx = +cx.value; }; if (cy) cy.onchange = () => { b.gy = +cy.value; }; if (go) go.onclick = () => { SIM.snapshot(b.hullTool === 'add' ? 'add a hull block' : 'remove a hull block'); const e = SIM.setHullCell(b.gx, b.gy, b.deck, b.hullTool === 'add'); if (e) return toast(e); AUDIO.play('build'); renderAll(true); keep('#hcgo'); }; } P.querySelectorAll('[data-htool]').forEach(x => x.onclick = () => { b.hullTool = x.dataset.htool; tip('panel:hullblocks'); keep(`[data-htool="${b.hullTool}"]`); });
  P.querySelectorAll('[data-ce]').forEach(x => x.onclick = () => { b.erase = x.dataset.ce === '1'; keep(`[data-ce="${x.dataset.ce}"]`); });
  P.querySelectorAll('[data-nudge]').forEach(x => x.onclick = () => { const [dx, dy] = x.dataset.nudge.split(',').map(Number); const dk = S.decks[0]; b.gx = Math.max(0, Math.min(dk.w - 1, b.gx + dx)); b.gy = Math.max(0, Math.min(dk.h - 1, b.gy + dy)); keep(`[data-nudge="${x.dataset.nudge}"]`); });
  P.querySelectorAll('[data-strip]').forEach(x => x.onclick = () => { const [rx, ry] = x.dataset.strip.split(',').map(Number); SIM.snapshot('strip a section'); const r = SIM.stripSection(rx, ry, b.deck); if (r) toast(r); else { AUDIO.play('build'); renderAll(); toast('Stripped for scrap.'); } });
  P.querySelectorAll('[data-rep]').forEach(x => x.onclick = () => { const [rx, ry] = x.dataset.rep.split(',').map(Number); SIM.snapshot('repair a section'); const r = SIM.repairSection(rx, ry, b.deck); if (r) toast(r); else { AUDIO.play('build'); renderAll(); } });
  const sx = P.querySelector('#bpx'), sy = P.querySelector('#bpy');
  if (sx) { sx.onchange = () => { b.gx = +sx.value; keep('#bpx'); }; sy.onchange = () => { b.gy = +sy.value; keep('#bpy'); }; }
  const rot = P.querySelector('#brot'); if (rot) rot.onclick = () => { b.rot = (b.rot + 1) % 4; keep('#brot'); };
  const pl = P.querySelector('#bplace');
  if (pl) pl.onclick = () => {
    if (b.mode === 'window') { SIM.snapshot('add a window'); const e = SIM.addWindow(b.gx, b.gy, b.side, b.deck); if (e) { SIM.undo(true); toast(e); return; } AUDIO.play('confirm'); toast('Window added.'); renderAll(); focusSel('#bplace'); return; }
    const label = b.mode === 'hull' ? 'add hull' : b.mode === 'move' ? 'move a room' : 'build ' + D.room[b.type].label.toLowerCase();
    SIM.snapshot(label);
    const r = b.mode === 'hull' ? SIM.addHull(b.piece, b.gx, b.gy, b.rot, b.deck) : b.mode === 'move' ? SIM.moveRoom(b.moveUid, b.gx, b.gy, b.rot) : SIM.build(b.type, b.gx, b.gy, { variant: b.variant, rot: b.rot, finish: b.finish, deck: b.deck });
    if (r) { SIM.undo(true); toast(r); return; }
    if (b.mode === 'build' && b.copyPlan) { const nr = SIM.S.rooms[SIM.S.rooms.length - 1]; if (nr && nr.type === b.type) SIM.setPlan(nr.uid, b.copyPlan); }
    AUDIO.play('confirm'); toast(b.mode === 'hull' ? 'Hull extended.' : b.mode === 'move' ? 'Room moved.' : b.type === 'lift' ? 'Lift shaft placed. Stops appear on every deck as soon as the spot is open.' : 'Construction started. Assign someone to Construction to speed it up.');
    if (b.mode === 'move') b.mode = 'look';
    renderAll(); focusSel(b.mode === 'look' ? '[data-bm="look"]' : '#bplace');
  };
  const cd = P.querySelector('#cdead');
  const mc = P.querySelector('#bmovecancel'); if (mc) mc.onclick = () => { b.mode = 'look'; renderMain(); focusSel('[data-bm="look"]'); };
  if (cd) cd.onclick = () => { SIM.snapshot('remove dead-end corridor'); const dk = S.decks[b.deck]; let n = 0; for (let y = 0; y < dk.h; y++) for (let x = 0; x < dk.w; x++) if (dk.corr[y * dk.w + x] && !SIM.corridorLive(x, y, b.deck)) { SIM.setCorridor(x, y, false, b.deck); n++; } toast(n ? n + ' dead-end corridor cells removed.' : 'Every corridor leads somewhere.'); renderAll(); };
}
function openViewport() {
  const capt = S.captain && S.people[S.captain];
  openSheet(`<h2>The viewport</h2><div id="vp"></div>
    <p class="muted" style="font-size:.9rem">Through the glass: an orange gas giant with pale rings fills the view, and beyond it a cluster of young stars, amber, teal and white. Drag to look around.</p>`,
    sh => { UI.vp = V3D.exterior(sh.querySelector('#vp'), 'helm', { figure: capt && capt.look }); });
}
const FLOWLABEL = { food: 'Food', water: 'Water', air: 'Air', power: 'Power', fuel: 'Fuel', research: 'Research', parts: 'Parts', metals: 'Metals' };
/* v0.99: Settings → Resources: sliders for testing and balancing (to be removed once balanced). Saved with this game (a station: by whoever has the helm). */
const BALK = ['food', 'water', 'air', 'power', 'fuel', 'metals', 'parts', 'research', 'organics'];
function balanceHTML() {
  const row = (k, label, v) => `<label class="field" style="margin:6px 0"><span>${label}: <strong data-balv="${k}">${Math.round(v * 100)}%</strong>${Math.round(v * 100) !== 100 ? ' <span class="warn">(changed)</span>' : ''}</span><input type="range" min="25" max="300" step="5" value="${Math.round(v * 100)}" data-bal="${k}" aria-label="${label}, percent of normal" style="width:100%"></label>`;
  return `<details class="card" id="balance"><summary><h3 style="display:inline">Resources (testing)</h3> <span class="muted" style="font-size:.82rem">${BALK.some(k => SIM.balProd(k) !== 1) || SIM.balUse() !== 1 ? '<span class="warn">some sliders changed</span>' : 'all at the game’s normal 100%'}</span></summary>
    <p class="muted" style="font-size:.85rem;margin:4px 0">For finding the balance while we test${S.station ? ' (for this station)' : ''}. 100% is the game’s normal amount. Production sliders change how much every source makes; the last slider changes how much everyone eats, drinks and breathes. Ship status marks anything a slider changes.</p>
    ${BALK.map(k => row(k, (FLOWLABEL[k] || k) + ' made', SIM.balProd(k))).join('')}
    ${row('use', 'Food, water and air everyone uses', SIM.balUse())}
    <button class="btn small" id="balreset">Back to defaults (all 100%)</button></details>`;
}
function wireBalance(m) {
  const box = m.querySelector('#balance'); if (!box) return; box.ontoggle = () => { UI.balOpen = box.open; if (box.open) tip('panel:balance'); }; if (UI.balOpen) box.open = true;
  box.querySelectorAll('[data-bal]').forEach(i => { i.oninput = () => { const o = box.querySelector(`[data-balv="${i.dataset.bal}"]`); if (o) o.textContent = i.value + '%'; }; i.onchange = () => { SIM.setBalance(i.dataset.bal, +i.value / 100); renderMain(); focusSel(`[data-bal="${i.dataset.bal}"]`); }; });
  const r = box.querySelector('#balreset'); if (r) r.onclick = () => { SIM.resetBalance(); toast('All resource sliders are back to 100%.'); renderMain(); };
}
function statusPanel() {
  const fl = SIM.flows(), f = n => (n > 0 ? '+' : '') + (Math.abs(n) >= 10 ? Math.round(n) : n.toFixed(1));
  const rows = Object.keys(FLOWLABEL).filter(k => fl.F[k].length).map(k => {
    const net = k === 'power' ? S.power.gen - S.power.use : fl.sum[k];
    const cls = net < -0.05 ? 'bad' : net > 0.05 ? 'ok' : 'muted';
    const unit = k === 'power' ? ' now' : k === 'air' ? ' %/day' : '/day';
    return `<details><summary><span class="flowicon">${icon(k)}</span> ${FLOWLABEL[k]}: <strong class="${cls}" style="white-space:nowrap">${f(net)}${unit}</strong>${k === 'power' ? ' <span class="muted" style="font-size:.85rem">(' + Math.round(S.power.gen) + ' made, ' + Math.round(S.power.use) + ' used)</span>' : ''}</summary>
      <ul style="margin:4px 0 8px;padding-left:22px;font-size:.88rem">${fl.F[k].map(x => `<li>${esc(x.src)}: <span class="${x.v < 0 ? 'bad' : 'ok'}">${f(x.v)}</span></li>`).join('')}
      ${k === 'power' && S.batteryCap ? `<li>Batteries: ${Math.round(S.battery)}/${S.batteryCap} stored</li>` : ''}${(fl.H && fl.H[k] || []).map(h => `<li class="warn" data-hint="${k}" style="list-style:none;margin-left:-16px">▲ ${esc(h)}</li>`).join('')}${k === 'air' ? airGuide(fl) : ''}${net < -0.05 ? fixHTML(k) : ''}</ul></details>`;
  }).join('');
  const cut = S.rooms.filter(r => r.built && !SIM.isLinked(r)).length;
  const short = Object.keys(fl.F).filter(k => k !== 'power' && fl.F[k].reduce((t, x) => t + x.v, 0) < 0 && S.res[k] !== undefined && S.res[k] < 30).map(k => FLOWLABEL[k]);
  const warn = (S.power.short ? 1 : 0) + (cut ? 1 : 0) + short.length;
  return `<details class="card statusbox" id="statusbox"${UI.statusOpen === false ? '' : ' open'}><summary><h3 id="stt" style="margin:0 0 4px;display:inline">Ship status</h3> <span class="muted" style="font-size:.8rem;font-weight:400">${UI.statusOpen === false ? (warn ? '<span class="bad">⚠ ' + warn + ' warning' + (warn > 1 ? 's' : '') + (short.length ? ': ' + esc(short.join(', ')) + ' running low' : '') + '</span> · tap to open' : 'all steady · tap to open') : 'per game day · tap a line to see where it comes from · tap the title to fold'}</span></summary>${seedStatusLine()}${(() => { const sc = SIM.shipCondition(); return `<details id="shipcond" style="margin:4px 0"><summary style="cursor:pointer">🛠 Ship condition: <strong class="${sc.cond < 50 ? 'bad' : sc.cond < 80 ? 'warn' : 'ok'}">${sc.cond}%</strong>${sc.hull ? ' · hull ' + sc.hullNow + ' of ' + sc.hull : ''}${sc.worn.length ? ' · ' + sc.worn.length + ' worn' : ''}</summary><p class="muted" style="margin:2px 0;font-size:.85rem">The average condition of every room. Battles and hazards wear rooms down; repair crew fix them. In battle, your hull starts at this share of its full strength.</p>${sc.worn.length ? `<ul style="margin:2px 0 6px;padding-left:22px;font-size:.88rem">${sc.worn.slice(0, 8).map(w => `<li>${esc(w.label)}: ${w.cond}%${w.off ? ' <span class="bad">(stopped until repaired)</span>' : ''}</li>`).join('')}</ul>` : '<p style="margin:2px 0;font-size:.88rem">Nothing worn below 60%.</p>'}</details>`; })()}${cargoHTML()}${S.power.short ? '<p class="bad" style="margin:4px 0">Power short: everything runs at 60%.</p>' : ''}${cut ? `<p class="bad" style="margin:4px 0">${cut} room${cut > 1 ? 's have' : ' has'} no access and do${cut > 1 ? '' : 'es'} nothing until connected.</p>` : ''}${rows}</details>`;
}
function seedStatusLine() {   // v0.152: the seed ship in the docking bay, at a glance
  const I = SIM.seedYardInfo && !S.station && !S.seedShip ? SIM.seedYardInfo() : null; if (!I) return '';
  return `<p style="margin:4px 0" id="seedstat">🌱 Seed ship <strong>${esc(I.name)}</strong>: ${I.ready ? 'ready in the docking bay. Load it from Colonies → Seed ships.' : I.pct + '% built, about ' + I.days + ' day' + (I.days > 1 ? 's' : '') + ' left'}</p>${I.ready ? '' : bar(I.pct, 'Seed ship built')}`;
}
function airGuide(fl) {   // v0.85: when air runs out, and what it takes per person
  const net = fl.sum.air, n = SIM.awake().length, low = Math.max(0, (S.res.air || 0) - 25);
  const when = net < -0.05 ? `<li class="bad"><strong>At this rate air runs low in about ${Math.max(0, Math.floor(low / -net))} day${Math.floor(low / -net) === 1 ? '' : 's'}</strong> (below 25%).</li>` : '';
  return when + `<li class="muted">Each awake person breathes 2 a day (${n} awake: ${n * 2}). A scrubber makes 8, plus 3 for each crew on it; hydroponics makes 4.${fl.pf < 1 ? ' <span class="bad">Everything is running at ' + Math.round(fl.pf * 100) + '% (power or heat): fix that first.</span>' : ''} Rooms without corridor access make nothing.</li>`;
}
function bar(v, label) { const c = v < 30 ? ' low' : v < 60 ? ' mid' : ''; return `<div class="bar${c}" role="img" aria-label="${label} ${Math.round(v)} percent"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`; }
function roleBadges(p) {
  return (p.pstat === 'married' ? ' <span title="Married" aria-label="married">💍</span>' : p.pstat === 'dating' ? ' <span title="In a relationship" aria-label="in a relationship">♥</span>' : '') + (p.pregUntil ? ' <span title="Expecting" aria-label="expecting">🍼</span>' : '') + (p.born != null && SIM.ageOf(p) < 18 ? ' <span class="badge">Age ' + Math.floor(SIM.ageOf(p)) + '</span>' : '') + (p.isCaptain ? '<span class="badge capt">Captain' + (p.line > 1 ? ' #' + p.line : '') + '</span>' : '') + (S.heir === p.id ? '<span class="badge heir">Heir</span>' : '') + (SIM.councilSeatOf(p.id) ? '<span class="badge">Council</span>' : '') + (S.acting === p.id ? '<span class="badge heir">Acting captain</span>' : '');
}
function stateText(p) { if (p.fleet && p.fleet.status === 'transit') return '🚀 On the way to the ' + p.fleet.to; if (p.fleet && p.fleet.status === 'gone') return '🚀 Transferred to the ' + p.fleet.to; if (p.state === 'departed' && p.hired) return 'Went home (contract ended)'; if (p.state === 'captive') return '⛓ Held by raiders'; if (p.state === 'transit') return '❄ In cryo, on the way to a colony'; if (p.state === 'mission' && p.onRun) return '🚀 On a supply run'; if (p.injured && p.state === 'active') return '🩹 Injured, off duty'; if (p.state === 'ambassador') return 'Away as our envoy'; if (p.state === 'garrison') { const v = SIM.villageById && SIM.villageById(p.garrison); return '🏴 Holding ' + (v ? v.name : 'a place') + ' for us'; } if (p.state === 'departed') return 'Left the ship'; if (p.state === 'leave') return 'On shore leave'; if (p.state === 'colony' || p.state === 'colony_reviving') { const c = SIM.colonyById(p.colony); return (p.state === 'colony_reviving' ? 'Waking up at ' : 'Living at ') + (c ? c.name : 'a colony'); } if (p.parole && p.state === 'active') return 'On parole'; return { active: 'On their feet', reviving: 'Reviving (' + Math.max(0, Math.ceil(p.reviveLeft)) + 'd)', mission: 'Away on a mission', asleep: 'In cryo', dead: 'Dead' }[p.state]; }
/* ---------- Gale credits (v0.56): the treasury, prices, wages and crew businesses ---------- */
const CR = v => SIM.credFmt(v);
function spendHTML() {
  const t = SIM.traderHere(), T = D.life.orders.trade, hire = SIM.hireable();
  return `<section class="card"><h3 style="margin:0 0 4px">Spend the treasury</h3>
   ${t ? `<p style="font-size:.9rem;margin:0 0 4px">Traders from <strong>${esc(t.name)}</strong> are here.</p><div class="row" style="flex-wrap:wrap;gap:6px;align-items:flex-end"><label class="field fsel"><span>Buy</span><select id="tres">${Object.keys(T.prices).map(k => `<option value="${k}">${esc(k)} (${SIM.credFmt(SIM.tradePrice(k))} each)</option>`).join('')}</select></label><label class="field" style="width:80px"><span>How many</span><input type="number" id="tn" min="1" value="20" inputmode="numeric"></label><button class="btn small" id="tbuy">Buy</button></div>`
     : '<p class="muted" style="font-size:.88rem;margin:0 0 4px">No traders here. A people you’ve met, in their own system, or a colony with a market square will trade for credits.</p>'}
   ${hire.length ? `<div class="row" style="flex-wrap:wrap;gap:6px;align-items:flex-end;margin-top:6px"><label class="field fsel"><span>Hire a specialist from</span><select id="hpp">${hire.map(pid => `<option value="${pid}">${esc(D.peoples.peoples.find(x => x.id === pid).name)}</option>`).join('')}</select></label><label class="field fsel"><span>Contract</span><select id="hdays">${[10, 20, 30, 60].map(n => `<option value="${n}">${n} days (${SIM.credFmt(D.life.orders.hire.perDay * n * (S.econ ? S.econ.price : 1))})</option>`).join('')}</select></label><button class="btn small" id="hgo">Hire</button></div><p class="muted" style="font-size:.82rem;margin:2px 0">They’re skilled, need a bunk, and go home when the contract ends.</p>` : '<p class="muted" style="font-size:.85rem;margin:4px 0 0">Once you’re on speaking terms with another people, you can hire their specialists here.</p>'}
   <p class="muted" style="font-size:.82rem;margin:6px 0 0">Bonuses, gifts and other orders are on each person’s file, under Captain’s orders. A case can be made to go away from Crew → Authority.</p></section>`;
}
function wireSpend(m) {
  const b = m.querySelector('#tbuy'); if (b) b.onclick = () => { const e = SIM.buyFromTraders(m.querySelector('#tres').value, +m.querySelector('#tn').value); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); };
  const h = m.querySelector('#hgo'); if (h) h.onclick = () => { const e = SIM.hireSpecialist(m.querySelector('#hpp').value, +m.querySelector('#hdays').value); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); };
}
/* ---------- v0.97 tenants and charters (Crew → Economy). Company signs are shapes in two company colours, never text;
   every style is also said in words for screen readers. */
const LSHAPE = { neon: '◆', corporate: '■', industrial: '⬢', ramshackle: '▲', exotic: '✿' };
const LPERK = { mood: 'crew morale up', spend: 'crew and visitors spend more', preg: 'more pregnancies', birthSafe: 'safer births', pets: 'new pets and livestock', crops: 'crops grow more', pawn: 'turns junk into credits', clone: 'cheaper, faster cloning', heal: 'crew heal faster', food: 'adds some food', learn: 'lessons for the young', repair: 'craft repaired', traffic: 'brings visitors', royalty: 'royalties' };
const LRISK = { envy: 'envy', escape: 'escapes', smell: 'smell complaints', theft: 'theft', defect: 'faulty parts', brawl: 'brawls', bad_batch: 'bad batches', incident: 'rough landings', smuggle: 'inspections and fines', brutal: 'brutal on jobs (hurts your name)', problems: 'cave-ins and strikes', loyalty: 'colony loyalty dips', exposure: 'exposure' };
function leaseGlyph(c) { return `<span class="lglyph" role="img" aria-label="${esc(D.leases.styles[c.style] || c.style)}" title="${esc(D.leases.styles[c.style] || c.style)}" style="background:${esc(c.colors[1])};color:${esc(c.colors[0])};border-color:${esc(c.colors[0])}">${LSHAPE[c.style] || '●'}</span>`; }
function leaseWho(c) { return c.people.map(id => { const P0 = D.peoples.peoples.find(x => x.id === id); return P0 ? P0.name.replace(/^the /, '') : id; }).join(' and '); }
function leaseFacts(c) {
  const perks = Object.entries(c.perks || {}).map(([k, v]) => k === 'royalty' ? 'royalties in ' + v : k === 'traffic' ? '+' + v + ' visitors a day' : LPERK[k] || k), risks = Object.keys(c.risk || {}).map(k => LRISK[k] || k);
  const st = c.stats ? `<div style="font-size:.84rem">${Object.entries(c.stats).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)} <strong>${v}</strong>`).join(' · ')} · ${c.size} people · gear ${'★'.repeat(c.gear)}${c.craft ? ' · own ' + esc(c.craft) : ''} · good at ${esc(c.spec.join(', '))}</div>` : '';
  return `${st}${perks.length ? `<div style="font-size:.84rem"><span class="ok">● Brings:</span> ${esc(perks.join(', '))}</div>` : ''}${risks.length ? `<div style="font-size:.84rem"><span class="warn">▲ Trouble:</span> ${esc(risks.join(', '))}</div>` : ''}`;
}
const RELSHAPE = { loyal: '★', friendly: '●', neutral: '○', wary: '▲', hostile: '✖' };
function relHTML(co) { const v = SIM.coRel(co), w = SIM.coRelWord(v); return `<span class="${v >= 60 ? 'ok' : v >= 40 ? '' : v >= 20 ? 'warn' : 'bad'}" title="Relationship ${Math.round(v)} of 100" data-rel="${w}">${RELSHAPE[w]} ${w[0].toUpperCase() + w.slice(1)}</span>`; }
function guardPick(R, colId) {   // v0.98: a hired team rides along on a supply run or freight flight
  if (!D.leases || S.cfg.switches.leases === false || !SIM.hireTeams) return ''; const teams = SIM.hireTeams().filter(l => (l.base || null) === (colId || null)); if (!teams.length) return '';
  if (R.hire != null && !teams.some(l => l.id === R.hire)) R.hire = null;
  return `<fieldset style="border:0;padding:0;margin:6px 0" id="guardpick"><legend><strong>Hired team</strong> <span class="muted" style="font-size:.82rem">(guards the flight; busy until it’s back)</span></legend><label class="row" style="min-height:40px;gap:6px"><input type="radio" name="ghire" data-ghire="" ${R.hire == null ? 'checked' : ''} style="width:22px;height:22px"> None</label>${teams.map(l => { const c = SIM.leaseCo(l.co), w = SIM.teamReady(l.id, null, 'guard', colId), t = SIM.leaseTerms(l.co, l.deal, l); return `<label class="row" style="min-height:40px;gap:6px"><input type="radio" name="ghire" data-ghire="${l.id}"${R.hire === l.id ? ' checked' : ''}${w && R.hire !== l.id ? ' disabled' : ''} style="width:22px;height:22px"> ${leaseGlyph(c)} ${esc(c.name)} <span class="muted" style="font-size:.82rem">guard strength ${SIM.teamGuardPower(l.id)} · ${CR(t.guard)} a trip${w ? ' · ' + esc(w) : ''}</span></label>`; }).join('')}</fieldset>`;
}
function wireGuardPick(sh, R, re) { sh.querySelectorAll('[data-ghire]').forEach(i => i.onchange = () => { R.hire = i.dataset.ghire ? +i.dataset.ghire : null; tip('panel:guard'); re(`[data-ghire="${i.dataset.ghire}"]`); }); }
function reqItemHTML(r, X) {   // a tenant request with its answers; X: the engine it belongs to (ship or a station)
  const yes = r.kind === 'veto' ? 'Allow' : 'Accept', no = r.kind === 'veto' ? 'Veto' : 'Decline', c = X.leaseCo(r.co);
  return `<li style="display:block;margin:6px 0" data-req="${r.id}">${c ? leaseGlyph(c) : ''} ${esc(r.text)} <span class="muted" style="font-size:.82rem">· day ${r.made + 1}${c ? ' · ' : ''}</span>${c ? relHTML(r.co) : ''}<div class="row" style="gap:6px;margin-top:3px"><button class="btn small primary" data-reqyes="${r.id}">${yes}</button><button class="btn small" data-reqno="${r.id}">${no}</button></div></li>`;
}
function wireReqs(m, X, after) { m.querySelectorAll('[data-reqyes],[data-reqno]').forEach(b => b.onclick = () => { const id = +(b.dataset.reqyes || b.dataset.reqno), e = X.answerReq(id, !!b.dataset.reqyes); if (e) return toast(e); AUDIO.play('click'); if (after) after(); else renderAll(); }); }
function openReneg(id) {
  const l = SIM.leaseById(id), c = l && SIM.leaseCo(l.co); if (!c) return; const team = l.kind === 'team', cur = team ? (l.pay || 1) : (l.rentMul || 1); let v = Math.round(cur * 100);
  tip('panel:reneg');
  const draw = () => { const mul = v / 100, odds = SIM.renegOdds(id, mul), t = SIM.leaseTerms(l.co, l.deal, Object.assign({}, l, team ? { pay: mul } : { rentMul: mul }));
    openSheet(`<h2>${team ? 'Pay for' : 'Rent for'} ${esc(c.name)}</h2><p>${leaseGlyph(c)} Relationship: ${relHTML(l.co)}</p>
      <label class="field" style="max-width:260px"><span>${team ? 'Their pay' : 'Their rent'}, as % of the usual</span><input type="number" id="rnv" min="50" max="200" step="5" value="${v}" inputmode="numeric"></label>
      <p style="font-size:.9rem" role="status">${team ? `Retainer ${CR(t.retainer)} a week · ${CR(t.job)} a mission · ${CR(t.guard)} a guard trip` : `Rent ${CR(t.rent)} a day`}<br><strong>${odds >= 100 ? '● They’ll accept.' : odds >= 60 ? '● Likely: ' + odds + '%' : odds >= 30 ? '◆ Maybe: ' + odds + '%' : '▲ Unlikely: ' + odds + '%'}</strong>${odds < 100 ? ' <span class="muted">A no costs a little relationship.</span>' : ''}</p>
      <div class="row"><button class="btn primary" id="rngo">Offer it</button><button class="btn" id="rnx">Close</button></div>`, sh => {
      sh.querySelector('#rnv').onchange = e => { v = Math.max(50, Math.min(200, Math.round(+e.target.value || 100))); draw(); const el = document.querySelector('.sheet #rnv'); if (el) el.focus(); };
      sh.querySelector('#rnx').onclick = () => closeSheet();
      sh.querySelector('#rngo').onclick = () => { const e = SIM.renegotiate(id, v / 100); closeSheet(); renderAll(); toast(e || c.name + ' agreed.'); };
    }); };
  draw();
}
function openSwap(id) {
  const l = SIM.leaseById(id), c = l && SIM.leaseCo(l.co); if (!c) return; const opts = SIM.leaseBoard().map(SIM.leaseCo).filter(x => x && x.kind === c.kind);
  tip('panel:swap');
  openSheet(`<h2>Swap ${esc(c.name)}</h2><p class="muted">Let them go and sign someone from the board into the same place, in one step. ${SIM.coRel(l.co) >= 60 ? 'They’re on good terms with you, so they’ll go quietly.' : 'They won’t be pleased.'}</p>
    ${opts.length ? `<ul class="plain">${opts.map(o => { const d = SIM.leaseDeals(o.id)[0]; return `<li style="display:block;margin:6px 0">${leaseGlyph(o)} <strong>${esc(o.name)}</strong> <span class="muted" style="font-size:.84rem">${'★'.repeat(o.tier)}</span> ${relHTML(o.id)}<div class="row" style="gap:6px;margin-top:3px">${SIM.leaseDeals(o.id).map(dd => `<button class="btn small" data-swto="${o.id}" data-swdeal="${dd}">Swap in as ${esc(D.leases.deals[dd].label)}</button>`).join('')}</div></li>`; }).join('')}</ul>` : '<p>No one of that kind on the board this week.</p>'}
    <button class="btn" id="swx">Close</button>`, sh => {
    sh.querySelector('#swx').onclick = () => closeSheet();
    sh.querySelectorAll('[data-swto]').forEach(b => b.onclick = () => { const e = SIM.swapLease(id, b.dataset.swto, b.dataset.swdeal); if (e) return toast(e); closeSheet(); renderAll(); toast('Swapped.'); });
  });
}
function leasesHTML() {
  if (!D.leases) return ''; if (S.cfg.switches.leases === false) return `<section class="card" id="leases"><h3 style="margin:0 0 4px">Tenants and charters</h3><p class="muted">Switched off in Settings.</p></section>`;
  const Q = SIM.lease(), board = SIM.leaseBoard(), act = SIM.leaseActive(), L = D.leases, day = Math.floor(S.t / SIM.DAY), next = Math.max(1, L.rules.refreshDays - (day - Q.boardDay)), stars = t => `<span aria-label="tier ${t} of 3">${'★'.repeat(t)}${'☆'.repeat(3 - t)}</span>`;
  UI.ldeal = UI.ldeal || {}; UI.lspot = UI.lspot || {};
  const row = l => { const c = SIM.leaseCo(l.co); if (!c) return ''; const K = L.kinds[c.kind], col = l.col && (S.colonies || []).find(x => x.id === l.col);
    const more = c.kind === 'team' ? `level ${l.lvl} · ${l.members.length} of ${c.size} fit · loyalty <span class="${l.loyal < 30 ? 'bad' : l.loyal < 55 ? 'warn' : 'ok'}">${Math.round(l.loyal)}</span> · ${l.jobs} job${l.jobs === 1 ? '' : 's'}${l.owed ? ' · <span class="bad">owed pay</span>' : ''}${l.away != null ? ' · <strong>out on a job</strong>' : ''}`
      : c.kind === 'claim' ? `at ${esc(col ? col.name : 'a colony')} · deposit ${Math.round(l.left)}% left · ${l.taken} ${esc(c.perks.royalty)} so far · ${CR(l.today || 0)} rent yesterday` : `${CR(l.today || 0)} yesterday${l.deal === 'partner' ? ' (rent and your share)' : ' (rent)'}`;
    const cols = (S.colonies || []).filter(x => !x.indep && x.buildings.some(b => b.built && b.type === 'contractor_post'));
    return `<li style="display:block;margin:6px 0">${leaseGlyph(c)} <strong>${esc(c.name)}</strong> <span class="muted" style="font-size:.84rem">${K.icon} ${esc(K.label)} · ${esc(L.deals[l.deal].label)} · ${stars(c.tier)}</span> ${relHTML(l.co)}<br><span style="font-size:.86rem">${more}${c.kind === 'team' && l.base ? ' · based at ' + esc(((S.colonies || []).find(x => x.id === l.base) || {}).name || 'a colony') : ''}${(l.pay || 1) !== 1 || (l.rentMul || 1) !== 1 ? ' · ' + Math.round((c.kind === 'team' ? l.pay : l.rentMul) * 100) + '% of usual ' + (c.kind === 'team' ? 'pay' : 'rent') : ''}</span>
      ${c.kind === 'shuttle' ? lineInfoHTML(l) : ''}<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:3px">${c.kind === 'shuttle' && SIM.bookLine ? `<button class="btn small" data-lbook="${l.id}">🚌 Book seats or freight…</button>` : ''}<button class="btn small" data-lreneg="${l.id}">${c.kind === 'team' ? 'Change pay…' : 'Change rent…'}</button>${c.kind !== 'claim' ? `<button class="btn small" data-lswap="${l.id}"${l.away != null ? ' disabled' : ''}>Swap…</button>` : ''}${c.kind === 'team' && (cols.length || l.base) ? `<label class="field fsel" style="margin:0"><span class="sr-only">Where ${esc(c.name)} are based</span><select data-lbase="${l.id}"${l.away != null ? ' disabled' : ''}><option value="">Based aboard the Gale</option>${cols.map(x => `<option value="${esc(x.id)}"${l.base === x.id ? ' selected' : ''}>Based at ${esc(x.name)}</option>`).join('')}</select></label>` : ''}<button class="btn small danger" data-lend="${l.id}"${l.away != null ? ' disabled' : ''}>End lease</button></div></li>`; };
  const offer = id => { const c = SIM.leaseCo(id); if (!c) return ''; const K = L.kinds[c.kind], deals = SIM.leaseDeals(id), dl = deals.includes(UI.ldeal[id]) ? UI.ldeal[id] : deals[0], t = SIM.leaseTerms(id, dl), spots = SIM.leaseSpots(id), sp = spots.some(x => x.id === UI.lspot[id]) ? UI.lspot[id] : spots[0] && spots[0].id, why = SIM.canLease(id, dl, sp);
    const terms = c.kind === 'team' ? `You pay ${CR(t.fee)} to sign, ${CR(t.retainer)} a week, and ${CR(t.job)} a job.` : `They pay ${CR(t.fee)} to sign and ${CR(t.rent)} a day${t.share ? ' plus ' + Math.round(t.share * 100) + '% of their takings' : ''}.`;
    return `<li style="display:block;margin:8px 0;padding-top:6px;border-top:1px solid rgba(241,230,208,.08)">${leaseGlyph(c)} <strong>${esc(c.name)}</strong> <span class="muted" style="font-size:.84rem">${K.icon} ${esc(K.label)} · ${stars(c.tier)} · ${esc(leaseWho(c))} · ${esc(L.styles[c.style])}</span> ${relHTML(id)}
      <div style="font-size:.86rem;font-style:italic">“${esc(c.blurb)}”</div>${leaseFacts(c)}
      ${deals.length > 1 ? `<fieldset style="border:0;padding:0;margin:4px 0"><legend class="sr-only">Deal for ${esc(c.name)}</legend>${deals.map(d => `<label class="row" style="min-height:36px;gap:6px"><input type="radio" name="ld_${id}" data-ldeal="${id}" value="${d}"${d === dl ? ' checked' : ''} style="width:20px;height:20px"> <strong>${esc(L.deals[d].label)}</strong> <span class="muted" style="font-size:.82rem">${esc(L.deals[d].about)}</span></label>`).join('')}</fieldset>` : `<div class="muted" style="font-size:.82rem">${esc(L.deals[dl].label)}: ${esc(L.deals[dl].about)}</div>`}
      ${(() => { const all = SIM.leaseSpotsAll ? SIM.leaseSpotsAll(id) : spots.map(x => Object.assign({ free: true, who: '' }, x)), cur = all.find(x => x.id === sp) || all.find(x => x.free); if (!all.length) return '';
        return `<label style="font-size:.86rem">Where: <select data-lspot="${id}">${all.map(x => `<option value="${esc(x.id)}"${x.id === sp ? ' selected' : ''}${x.free ? '' : ' disabled'}>${esc(x.label)}: ${esc(x.who)}${x.free ? '' : ' (taken)'}</option>`).join('')}</select></label>${cur ? `<span class="muted" style="font-size:.84rem;display:block">${esc(cur.label)}: ${esc(cur.who)}.${all.filter(x => x.free).length < all.length ? ' Rooms already leased can’t be picked.' : ''}</span>` : ''}`; })()}
      <div style="font-size:.86rem">${terms}</div>
      <button class="btn small${why ? '' : ' primary'}" data-lsign="${id}"${why ? ' aria-disabled="true"' : ''}>Sign</button>${why ? ` <span class="muted" style="font-size:.84rem">${whyH(why)}</span>` : ''}</li>`; };
  return `<section class="card" id="leases"><h3 style="margin:0 0 4px">Tenants and charters</h3>
    <div class="kv"><span>Standing</span><span><strong>${Math.floor(Q.standing)}</strong> · ${stars(SIM.leaseTierCap())} companies will sign</span><span>Public visitors</span><span>${SIM.leaseTraffic()} a day${S.rooms.some(r => r.type === 'visitor_terminal' && r.built) ? '' : ' <span class="muted">(needs a Visitor terminal)</span>'}</span>${Q.lastIncome != null ? `<span>Yesterday</span><span>${CR(Q.lastIncome)} from tenants and landing fees</span>` : ''}</div>
    ${(() => { const rq = SIM.leaseReqs().filter(r => r.place === 'ship'); return rq.length ? `<div id="lreqs" style="border:1px solid #e0a03a;border-radius:8px;padding:6px 8px;margin:6px 0"><strong>Requests (${rq.length})</strong> <span class="muted" style="font-size:.82rem">They wait until you answer.</span><ul class="plain">${rq.map(r => reqItemHTML(r, SIM)).join('')}</ul></div>` : ''; })()}
    ${act.length ? `<ul class="plain">${act.map(row).join('')}</ul>` : '<p class="muted" style="margin:4px 0">No tenants yet.</p>'}
    <details${UI.lopen ? ' open' : ''} id="lboard"><summary>Contract board (${board.length}) · new offers in ${next} day${next === 1 ? '' : 's'}</summary><ul class="plain">${board.map(offer).join('')}</ul></details></section>`;
}
function wireLeases(m) {
  const b = m.querySelector('#lboard'); if (b) b.ontoggle = () => { UI.lopen = b.open; };
  m.querySelectorAll('[data-ldeal]').forEach(i => i.onchange = () => { UI.ldeal[i.dataset.ldeal] = i.value; renderMain(); focusSel(`[data-ldeal="${i.dataset.ldeal}"][value="${i.value}"]`); });
  m.querySelectorAll('[data-lspot]').forEach(i => i.onchange = () => { UI.lspot[i.dataset.lspot] = +i.value || i.value; renderMain(); });
  m.querySelectorAll('[data-lsign]').forEach(x => x.onclick = () => { const id = x.dataset.lsign, deals = SIM.leaseDeals(id), dl = deals.includes(UI.ldeal[id]) ? UI.ldeal[id] : deals[0], sp = SIM.leaseSpots(id).some(s => s.id === UI.lspot[id]) ? UI.lspot[id] : undefined; const e = SIM.signLease(id, dl, sp); if (e) return toast(e); AUDIO.play('click'); toast((SIM.leaseCo(id) || {}).name + ' signed on.'); renderMain(); });
  wireReqs(m, SIM); if (m.querySelector('#lreqs')) tip('panel:requests');
  m.querySelectorAll('[data-lreneg]').forEach(x => x.onclick = () => openReneg(+x.dataset.lreneg));
  m.querySelectorAll('[data-lbook]').forEach(x => x.onclick = () => openBooking(+x.dataset.lbook));
  m.querySelectorAll('[data-lswap]').forEach(x => x.onclick = () => openSwap(+x.dataset.lswap));
  m.querySelectorAll('[data-lbase]').forEach(x => x.onchange = () => { const e = SIM.setTeamBase(+x.dataset.lbase, x.value || null); if (e) toast(e); renderMain(); });
  if (m.querySelector('[data-rel]')) tip('panel:relationship');
  m.querySelectorAll('[data-lend]').forEach(x => x.onclick = () => { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Tap again to end it (early ends cost standing)'; return; } const e = SIM.endLease(+x.dataset.lend); if (e) return toast(e); renderMain(); });
}
/* v0.122: company routes: where the line runs, and booking seats and freight on it */
function lineInfoHTML(l) {
  if (!SIM.lineStops) return ''; const st = SIM.lineStops(l), day = Math.floor(S.t / SIM.DAY), run = SIM.lineRun(l, day), bk = (S.bookings || []).filter(b => b.lid === l.id);
  return `<p class="muted" style="font-size:.82rem;margin:2px 0">${st.length ? 'Route: ' + esc(st.map(id => (SIM_sys(id) || {}).name || '?').join(' → ')) + (run ? ' · today to ' + esc((SIM_sys(run.to) || {}).name || '') : S.map.trip ? ' · no runs while we travel' : '') : 'No stops yet: the line runs to our colonies and fleet stations in this galaxy.'}${l.flown ? ' · ' + l.flown + ' runs flown' : ''}${bk.length ? ' · ' + bk.length + ' booking' + (bk.length > 1 ? 's' : '') + ' waiting' : ''}</p>`;
}
function openBooking(lid) {
  const l = (S.lease ? S.lease.list : []).find(x => x.id === lid); if (!l) return; const RT = D.leases.routes, stops = SIM.lineStops(l), cols = (S.colonies || []).filter(c => stops.includes(c.sys)), sts = stationList().filter(x => !x.moving && stops.includes(x.sys)); tip('panel:routes');
  if (!cols.length && !sts.length) return openSheet(`<h2>🚌 Book on the line</h2><p>The line doesn’t stop at any of our colonies or fleet stations yet. It runs to them in this galaxy.</p>`);
  const B = UI.book = UI.book && UI.book.lid === lid ? UI.book : { lid, col: cols[0] ? cols[0].id : null, st: cols[0] ? null : sts[0].id, out: true, people: [], res: {} };
  const draw = () => { if (B.st) B.out = true; const c = cols.find(x => x.id === B.col) || cols[0] || { id: null, name: '', res: {} }, who = B.out ? S.order.map(id => S.people[id]).filter(p => p && p.state === 'active' && !p.isCaptain && !p.booked) : S.order.map(id => S.people[id]).filter(p => p && p.state === 'colony' && p.colony === c.id && !p.booked);
    const units = Object.values(B.res).reduce((a, n) => a + (+n || 0), 0), fee = B.people.length * RT.seatFee + Math.ceil(units / 10) * RT.freightPer10;
    openSheet(`<h2>🚌 Book on the line</h2><p class="muted" style="font-size:.88rem">Seats are ${RT.seatFee}${D.economy ? ' credits' : ''} each; freight ${RT.freightPer10} per 10 units, up to ${RT.maxFreight}. Bookings ride the next run that actually flies to that colony. Sleepers never travel with contractors.</p>
      <label class="field fsel"><span>Where to</span><select id="bkcol">${cols.map(x => `<option value="col:${esc(x.id)}"${!B.st && x.id === c.id ? ' selected' : ''}>${esc(x.name)} (our colony)</option>`).join('')}${sts.map(x => `<option value="st:${esc(x.id)}"${B.st === x.id ? ' selected' : ''}>🛰 ${esc(x.name)} (fleet station: seats out only, they move in there)</option>`).join('')}</select></label>
      ${B.st ? '' : `<div class="row" role="radiogroup" aria-label="Direction" style="gap:6px;margin:6px 0">${[[true, 'Out to the colony'], [false, 'Back to the ship']].map(([v, lab]) => `<button class="btn small${B.out === v ? ' primary' : ''}" role="radio" aria-checked="${B.out === v}" data-bkdir="${v ? 1 : 0}">${lab}</button>`).join('')}</div>`}
      <details open><summary>People (${B.people.length})</summary>${pkReg({ key: 'book', attr: 'bkp', people: who, picked: B.people, cols: personCols(), sortDefault: 'name', empty: 'Nobody to book.', onPick: ids => { B.people = ids; setTimeout(draw, 0); }, redraw: () => setTimeout(draw, 0) })}</details>
      ${B.st ? '' : `<fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Freight</strong> <span class="muted" style="font-size:.82rem">(${B.out ? 'from our stores' : 'from ' + esc(c.name) + '’s stores'})</span></legend><div class="row" style="flex-wrap:wrap;gap:6px">${['food', 'water', 'metals', 'parts', 'medicine'].map(k => `<label class="field" style="width:100px"><span>${k} <span class="muted">(${Math.floor((B.out ? S.res[k] : c.res[k]) || 0)})</span></span><input type="number" min="0" data-bkr="${k}" value="${B.res[k] || 0}" inputmode="numeric"></label>`).join('')}</div></fieldset>`}
      <p style="font-size:.9rem">Fare: <strong>${fee}</strong>${D.economy ? ' credits' : ''}</p>
      <div class="row"><button class="btn primary" id="bkgo">Book it</button><button class="btn" id="bkx">Not now</button></div>`, sh => {
      sh.querySelector('#bkx').onclick = () => closeSheet(); sh.querySelector('#bkcol').onchange = e => { const [k, v] = e.target.value.split(':'); if (k === 'st') { B.st = v; B.col = null; B.res = {}; } else { B.col = v; B.st = null; } B.people = []; setTimeout(draw, 0); };
      sh.querySelectorAll('[data-bkdir]').forEach(b => b.onclick = () => { B.out = b.dataset.bkdir === '1'; B.people = []; setTimeout(draw, 0); });
      sh.querySelectorAll('[data-bkp]').forEach(x => x.onchange = () => { const id = x.dataset.bkp; B.people = x.checked ? B.people.concat([id]) : B.people.filter(y => y !== id); setTimeout(draw, 0); });
      sh.querySelectorAll('[data-bkr]').forEach(x => x.onchange = () => { const n = Math.max(0, +x.value || 0); if (n) B.res[x.dataset.bkr] = n; else delete B.res[x.dataset.bkr]; setTimeout(draw, 0); });
      sh.querySelector('#bkgo').onclick = () => { const e = SIM.bookLine(lid, B.st ? { st: B.st, people: B.people } : { col: B.col, out: B.out, people: B.people, res: B.res }); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('confirm'); UI.book = null; closeSheet(); renderMain(); };
    }); };
  draw();
}
function viewEconomy(m) {
  const R = SIM.econReport(), E = D.economy, H = R.hist, lastP = H.length > 7 ? H[H.length - 8].price : 1, pArrow = R.price > lastP + 0.01 ? '↗ rising' : R.price < lastP - 0.01 ? '↘ easing' : '→ steady';
  const open = R.biz.filter(b => b.open), closed = R.biz.filter(b => !b.open).slice(-6).reverse(), law = id => { const L = D.council && D.council.laws.find(x => x.id === id); const cur = S.council && S.council.laws[id] || (L && L.default); const o = L && L.options.find(x => x.id === cur); return o ? o.label : cur; };
  const pname = id => { const p = S.people[id]; return p ? `<button class="linkish plink" data-pid="${id}">${esc(nameFor(p))}</button>` : 'the ship'; };
  const adults = SIM.working().filter(p => p.state === 'active' && !p.isCaptain && SIM.ageOf(p) >= 18).sort((a, b) => SIM.wallet(b) - SIM.wallet(a));
  const kinds = E.business.kinds, rooms = S.rooms.filter(r => r.built && SIM.bizSlots(r) > SIM.openBizIn(r).length);
  m.innerHTML = `<h2 class="sr-only">Credits</h2>
   <section class="card"><h3 style="margin:0 0 4px">${esc(E.currency.plural)} <span class="muted" style="font-weight:400;font-size:.85rem">(${esc(E.currency.symbol)})</span></h3>
    <div class="kv"><span>Treasury</span><span><strong>${CR(R.treasury)}</strong> ${spark(H.map(h => h.treasury), 90, 24, 'Treasury over the last ' + H.length + ' days')}</span>
     <span>In crew pockets</span><span>${CR(R.inCirc)}${R.debtors ? ` · <span class="warn">${R.debtors} in debt (${CR(R.debt)})</span>` : ''}</span>
     <span>Prices</span><span><strong class="${R.price > 1.15 ? 'bad' : R.price > 1.02 ? 'warn' : 'ok'}">×${R.price.toFixed(2)}</strong> ${pArrow} ${spark(H.map(h => h.price), 90, 24, 'Price level over the last ' + H.length + ' days')}</span>
     <span>Yesterday</span><span>paid ${CR(R.paid)} in wages · took in ${CR(R.taxed)} tax${H.length && H[H.length - 1].printed ? ` · <span class="warn">printed ${CR(H[H.length - 1].printed)}</span>` : ''}</span>
     <span>Wages</span><span>${esc(law('wages'))}</span><span>Business tax</span><span>${S.station ? Math.round(SIM.taxRate() * 100) + '% (set by the station council’s Business tax fee)' : esc(law('tax'))}</span></div>
    <p class="muted" style="font-size:.85rem;margin:6px 0 0">Everyone on their feet is paid each day. When the treasury runs dry the ship prints credits to make payroll, and prices climb. The Council sets the Wages and Business tax laws.</p>
    <button class="btn small" id="ecouncil">Wages and tax in the Council…</button></section>
   ${exchangeHTML()}
   ${spendHTML()}
   ${leasesHTML()}
   <section class="card"><h3 style="margin:0 0 4px">Crew businesses (${open.length})</h3>
    ${open.length ? `<ul class="plain">${open.map(b => { const k = SIM.bizKind(b.kind), r = S.rooms.find(q => q.uid === b.room); return `<li style="display:block;margin:6px 0"><strong>${esc(b.name)}</strong> <span class="muted" style="font-size:.85rem">${esc(k.label)} · ${r ? esc(D.room[r.type].label) : '?'} · ${b.company ? 'the ship’s own' : b.ship ? 'run by the ship' : 'owner ' + pname(b.owner)}</span>${D.hours && S.cfg.switches.hours !== false ? (() => { const sp = SIM.bizHours(b); return '<br><span style="font-size:.85rem">' + esc(sp === 'always' ? 'Open all hours' : SIM.hoursText(sp)) + (b.hOpen ? ' · someone at the counter ' + (b.hStaff || 0) + ' of ' + b.hOpen + ' open hours today' + (b.hTemp ? ' (plus temp help)' : '') : '') + ((b.helpers || []).length ? ' · helpers: ' + b.helpers.map(pname).join(', ') : '') + '</span>'; })() : ''}<br>
      <span style="font-size:.88rem">${b.today} customer${b.today === 1 ? '' : 's'} yesterday · cash ${CR(b.cash)} · ${b.life} sales in ${b.days} days${b.fail ? ` · <span class="bad">losing money (${b.fail} day${b.fail > 1 ? 's' : ''})</span>` : ''}${b.helpers.length ? ' · helpers: ' + b.helpers.map(pname).join(', ') : ''}${b.backer ? ' · backed by ' + (b.backer === 'ship' ? 'the ship' : 'you') + ' for ' + Math.round(b.share * 100) + '%' + (b.paidBack ? ' (' + CR(b.paidBack) + ' back so far)' : '') : ''}</span> ${spark(b.hist || [], 70, 20, b.name + ' takings per day')}
      <span class="row" style="gap:4px;margin-top:2px">${b.ship ? '' : `<button class="btn small" data-btake="${b.id}">Take it over for the ship</button>`}<button class="btn small danger" data-bshut="${b.id}">Close it</button></span></li>`; }).join('')}</ul>` : '<p class="muted" style="margin:0">None yet. Ambitious crew with savings open them in rooms like the commons, swap meet, galley, quartermaster or their own quarters.</p>'}
    ${closed.length ? `<details><summary>Closed (${R.biz.filter(b => !b.open).length})</summary><ul class="plain">${closed.map(b => `<li><span>${esc(b.name)} <span class="muted">· ${b.days} days, ${b.life} sales</span></span></li>`).join('')}</ul></details>` : ''}
    <details${UI.bz ? ' open' : ''}><summary>Start or back a business</summary>${bizDealHTML(kinds, rooms, adults, R.price)}</details></section>
   <section class="card"><h3 style="margin:0 0 4px">Who has what</h3><div class="row" style="align-items:flex-start;gap:16px;flex-wrap:wrap">
    <div><strong style="font-size:.88rem">Most saved</strong><ol style="margin:4px 0;padding-left:20px;font-size:.88rem">${R.richest.map(id => `<li>${pname(id)} ${CR(S.people[id].cr)}</li>`).join('')}</ol></div>
    <div><strong style="font-size:.88rem">Least</strong><ol style="margin:4px 0;padding-left:20px;font-size:.88rem">${R.poorest.map(id => `<li>${pname(id)} <span class="${S.people[id].cr < 0 ? 'bad' : ''}">${CR(S.people[id].cr)}</span></li>`).join('')}</ol></div></div></section>`;
  wireExchange(m);
  wireSpend(m); wireLeases(m); if (D.leases && S.cfg.switches.leases !== false) tip('crew:leases');
  m.querySelector('#ecouncil').onclick = () => { UI.crewSeg = 'council'; renderMain(); focusSel('[data-csub="council"]'); };
  m.querySelectorAll('[data-btake]').forEach(b => b.onclick = () => { const e = SIM.closeBiz(+b.dataset.btake, 'nationalize'); if (e) return toast(e); AUDIO.play('click'); renderMain(); });
  m.querySelectorAll('[data-bshut]').forEach(b => b.onclick = () => { const e = SIM.closeBiz(+b.dataset.bshut, 'order'); if (e) return toast(e); AUDIO.play('click'); renderMain(); });
  wireBizDeal(m, () => { const z = UI.bz; return SIM.canDealBiz(z.who, z.kind, +z.room, { by: z.by, share: z.share / 100 }); }, () => { const z = UI.bz; return SIM.dealBiz(z.who, z.kind, +z.room, { by: z.by, share: z.share / 100 }); });
}
function viewCrewTab(m) {
  const seg = UI.crewSeg || 'people';
  m.innerHTML = `<div class="pal" role="tablist" aria-label="Crew" style="margin-bottom:8px">${[['people', 'People'], ['staffing', 'Staffing'], ['authority', 'Authority' + ((S.cases || []).length ? ' !' : '')], ['council', 'Council' + (S.council && (S.council.proposal || S.council.ultimatum) ? ' !' : '')], ...(D.economy && D.economy.on ? [['economy', 'Credits']] : []), ['animals', 'Animals']].map(([k, l]) => `<button role="tab" aria-selected="${seg === k}" aria-pressed="${seg === k}" data-csub="${k}">${l}</button>`).join('')}</div><div id="crewbody"></div>`;
  m.querySelectorAll('[data-csub]').forEach(b => b.onclick = () => { UI.crewSeg = b.dataset.csub; AUDIO.play('click'); renderMain(); focusSel(`[data-csub="${UI.crewSeg}"]`); });
  if (seg === 'economy') viewEconomy($('#crewbody')); else if (seg === 'council') viewCouncil($('#crewbody')); else if (seg === 'animals') viewAnimals($('#crewbody')); else if (seg === 'authority') viewAuthority($('#crewbody')); else if (seg === 'staffing') viewStaffing($('#crewbody')); else viewCrew($('#crewbody'));
}
/* ---------- the lab board (v0.30) ---------- */
function labBoardHTML() {
  const labs = S.rooms.filter(r => r.type === 'xeno_lab'), frozen = Object.entries(S.frozen || {}).filter(([, n]) => n > 0);
  if (!labs.length && !frozen.length) return `<section class="card"><h3 style="margin:0 0 4px">Labs</h3><p class="muted" style="margin:0;font-size:.88rem">Build a xenobiology lab to hold and study live specimens. Each lab runs its own study and needs crew to feed and care for its animals.</p></section>`;
  const studyable = SIM.allKnownSpecies().filter(sp => sp.known === 2 || (sp.known < 3 && sp.held));
  return `<section class="card" id="labboard"><h3 style="margin:0 0 4px">Labs <span class="muted" style="font-size:.85rem;font-weight:400">${SIM.heldTotal()} of ${SIM.holdCap()} places · ${SIM.frozenTotal()} of ${SIM.frozenCap()} frozen</span></h3>
   ${labs.map((r, i) => { const ok = SIM.isLinked(r) && r.built && r.cond >= 30, staff = ok ? SIM.labStaff(r) : [], sp = r.study && SIM.speciesById(r.study), held = Object.entries(r.held || {}).filter(([, n]) => n > 0);
     return `<div class="card" style="padding:8px;margin:6px 0"><strong>Lab ${i + 1}</strong> <span class="muted" style="font-size:.82rem">${esc(deckName(r.deck || 0))} · ${SIM.labHeld(r)} of ${SIM.labCap(r)} held${!ok ? ' · <span class="bad">not working</span>' : ''}</span>
      ${(() => { const L = (SIM.careInfo().labs || []).find(x => x.uid === r.uid); if (!L || !L.held) return ''; const ok = L.covered >= L.held; return `<p style="margin:4px 0;font-size:.88rem"><strong>Care:</strong> ${Math.min(L.covered, L.held)} of ${L.held} animals by ${L.carers} carer${L.carers === 1 ? '' : 's'} (each covers about ${Math.round(D.husbandry.herds.careNeedPer / 3)}; ${L.spots} working spots) · health ${L.health}%${ok ? '' : ' <span class="warn">▲ not enough care</span>'}</p>`; })()}
      <p style="margin:4px 0;font-size:.88rem"><strong>Study:</strong> ${sp ? esc(sp.name) + ' ' + bar(sp.study / D.fauna.study.need * 100, 'Study progress') : '<span class="muted">nothing</span>'}</p>
      <label class="field fsel"><span class="sr-only">Study in lab ${i + 1}</span><select data-labstudy="${r.uid}"><option value="">${sp ? 'Stop studying' : 'Pick a species to study…'}</option>${studyable.map(x => `<option value="${x.id}"${r.study === x.id ? ' selected' : ''}>${esc(x.name)}${x.held ? ' (held)' : ''} — ${Math.round(x.study / D.fauna.study.need * 100)}%</option>`).join('')}</select></label>
      <p style="margin:4px 0;font-size:.85rem"><strong>Crew:</strong> ${staff.length ? staff.map(p => `<button class="linkish" data-person="${p.id}">${esc(nameFor(p))}</button> ${fitMark(SIM.effSkill(p, 'xenobiology'))}`).join(', ') : '<span class="warn">nobody: no study, and held animals go without care</span>'} <button class="btn small" data-labstaff="1">+ Staff</button></p>
      ${held.length ? `<p style="margin:4px 0;font-size:.85rem"><strong>Animal condition:</strong> ${bar(r.spc == null ? 100 : r.spc, 'Animal condition')}</p><ul class="plain">${held.map(([id, n]) => { const x = SIM.speciesById(id); return x ? `<li><span>${creatureSVG(x, 40)} ${esc(x.name)} × ${n}</span><span class="row" style="gap:4px"><button class="btn small" data-topens="${id}">To pens</button><button class="btn small" data-freeze="${id}">Freeze</button><button class="btn small" data-release="${id}">Release</button></span></li>` : ''; }).join('')}</ul>` : ''}</div>`; }).join('')}
   ${frozen.length ? `<h4 style="margin:8px 0 4px">Frozen in the cryo bay</h4><ul class="plain">${frozen.map(([id, n]) => { const x = SIM.speciesById(id); return x ? `<li><span>❄ ${esc(x.name)} × ${n}</span><button class="btn small" data-sthaw="${id}">Thaw one</button></li>` : ''; }).join('')}</ul>` : ''}
   <p class="muted" style="font-size:.8rem;margin:4px 0 0">Every species a lab holds is filed in the gene vault automatically. Frozen animals don't eat.</p></section>`;
}
function wireLabBoard(m) {
  m.querySelectorAll('[data-labstudy]').forEach(x => x.onchange = () => { const e = x.value ? SIM.setStudy(x.value, +x.dataset.labstudy) : SIM.clearStudy(+x.dataset.labstudy); if (e) return toast(e); renderMain(); });
  m.querySelectorAll('[data-freeze]').forEach(x => x.onclick = () => { const e = SIM.freezeSpecimen(x.dataset.freeze, 1); if (e) return toast(e); renderMain(); });
  m.querySelectorAll('[data-sthaw]').forEach(x => x.onclick = () => { const e = SIM.thawSpecimen(x.dataset.sthaw, 1); if (e) return toast(e); renderMain(); });
  m.querySelectorAll('#labboard [data-release]').forEach(x => x.onclick = () => { const e = SIM.releaseSpecimens(x.dataset.release); if (e) return toast(e); renderMain(); });
  m.querySelectorAll('[data-labstaff]').forEach(x => x.onclick = () => openStaffPicker('dissect_specimen', () => { closeSheet(); renderMain(); }));
  m.querySelectorAll('#labboard [data-person]').forEach(x => x.onclick = () => openPerson(x.dataset.person));
}
function herdPic(h, size) { const d = SIM.herdDef(h); return creatureSVG({ look: d.look, hues: d.hues, size: d.size, known: 3, desc: d.label }, size); }
function herdTools(h, d, dom) {
  const B = D.husbandry.breeding, mu = SIM.herdMut(h), tr = h.traits || {}, notes = [];
  if (mu) notes.push(D.exposures.types.find(t => t.id === mu.type).name + ' changes, tier ' + mu.tier + ' (hardier, more productive)');
  const shown = Object.entries(tr).filter(([, v]) => v > 0.05).map(([k, v]) => B.traits[k] + ' +' + v.toFixed(1)); if (shown.length) notes.push('Bred for: ' + shown.join(', '));
  if (h.src === 'hybrid') notes.push(h.hybrid.fertile ? 'Fertile hybrid: a new breed' : 'Sterile hybrid, like a mule');
  const others = S.herds.filter(o => o !== h && o.count && o.tame >= D.husbandry.herds.domesticAt);
  const worlds = S.map.trip ? [] : SIM_sys(S.map.here).planets.filter(p => p.scan >= 2);
  const sel = (id, label, opts) => `<label class="field" style="flex:1;min-width:120px"><span>${label}</span><select id="${id}">${opts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`;
  const known = Object.keys(S.peoples || {}).filter(pid => S.peoples[pid].contact >= 2);
  return `${notes.length ? `<p class="muted" style="margin:2px 0;font-size:.85rem">${esc(notes.join(' · '))}</p>` : ''}
   <details style="margin-top:4px"><summary style="cursor:pointer;font-size:.88rem">Herd size, slaughter, gifts</summary>
    <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><label class="field" style="width:110px"><span>Keep at most</span><input type="number" min="0" max="999" id="cap${h.id}" value="${h.cap || ''}" placeholder="no limit"></label>${sel('ext' + h.id, 'Then', [['stop', 'stop breeding'], ['eat', 'slaughter the extras for food']]).replace(`value="${h.extra === 'eat' ? 'eat' : 'stop'}"`, `value="${h.extra === 'eat' ? 'eat' : 'stop'}" selected`)}<button class="btn small" data-hrule="${h.id}">Set</button></div>
    <p class="muted" style="font-size:.8rem;margin:2px 0 6px">Herds breed on their own while there's pen room${h.cap ? '; this one stops at ' + h.cap : ''}.${h.lastCull ? ' Last cull: ' + h.lastCull + '.' : ''}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" data-cull="${h.id}">Slaughter one (+${Math.round(d.size * D.husbandry.herds.slaughterFood * (d.yieldMul || 1))} food)</button>${known.length ? `${sel('gft' + h.id, 'Give ' + (d.fertile === false ? 'one' : 'a pair') + ' to', known.map(pid => [pid, D.peoples.peoples.find(x => x.id === pid).name]))}<button class="btn small" data-gift="${h.id}">Give</button>` : ''}</div>
   </details>
   <details style="margin-top:4px"><summary style="cursor:pointer;font-size:.88rem">Breeding, mutation, release</summary>
    <div class="row" style="gap:6px;margin-top:6px">${sel('fav' + h.id, 'Breed for', [['', 'nothing in particular'], ...Object.entries(B.traits).map(([k, v]) => [k, v])])}<button class="btn small" data-favor="${h.id}">Set</button></div>
    ${SIM.roomOk ? '' : ''}<div class="row" style="gap:6px">${sel('mut' + h.id, 'Expose in the mutation lab', D.exposures.types.filter(t => t.id !== 'hollow').map(t => [t.id, t.name + ' (1 exotic)']))}<button class="btn small" data-mutate="${h.id}">Expose</button></div>
    ${dom && others.length ? `<div class="row" style="gap:6px">${sel('crs' + h.id, 'Crossbreed with', others.map(o => [o.id, SIM.herdDef(o).label + (SIM.relation(h, o) === 'class' ? ' (same class)' : SIM.relation(h, o) === 'family' ? ' (same family)' : ' (different class)')]))}<button class="btn small" data-cross="${h.id}">Try</button></div>` : ''}
    ${worlds.length && h.count >= 2 ? `<div class="row" style="gap:6px">${sel('rel' + h.id, 'Release 2 on', worlds.map(p => [p.id, p.name + ' (fit ' + Math.round(SIM.releaseFit(h.id, p.id) * 100) + '%)']))}<button class="btn small" data-release2="${h.id}">Release</button></div><p class="muted" style="font-size:.8rem;margin:2px 0">Under 20% fit they die off; around 45–85% they settle in; higher and they may turn invasive and crowd out native life.</p>` : ''}
   </details>`;
}
function viewAnimals(m) {
  const H = D.husbandry.herds, space = SIM.penSpace(), used = SIM.penUsed(), held = SIM.allKnownSpecies().filter(sp => sp.held);
  const pets = S.order.map(id => S.people[id]).filter(p => p && p.pet && p.state !== 'dead');
  m.innerHTML = `<h2 class="sr-only">Animals</h2>
   ${(() => { const ci = SIM.careInfo(); if (!ci.animals) return ''; const ok = ci.covered >= ci.animals; return `<section class="card" id="careboard"><h3 style="margin:0 0 4px">Care ${ok ? '✔' : '▲'}</h3><p style="margin:0;font-size:.9rem"><strong>${Math.min(ci.covered, ci.animals)} of ${ci.animals}</strong> animals cared for by ${ci.carers} carer${ci.carers === 1 ? '' : 's'}. Each carer looks after about ${ci.per} (more with animal care skill); the bays have ${ci.spots} working spot${ci.spots === 1 ? '' : 's'}, and extra carers count for a quarter.${ok ? '' : ' <span class="warn">Not enough: animals lose health every day. ' + (ci.carers < ci.spots ? 'Put ' + Math.max(1, Math.ceil((ci.animals - ci.covered) / ci.per)) + ' more on Feeding the herds.' : 'Build or upgrade a husbandry bay for more working spots.') + '</span>'}</p><p style="margin:4px 0 0;font-size:.88rem">They eat about ${ci.eat} food a day from the ship's stores (${ci.food} left).${ci.food <= 0 ? ' <span class="bad">Out of food: they are going hungry.</span>' : ''}${ci.sick.length ? ' Weak: ' + esc(ci.sick.join(', ')) + '.' : ''}</p></section>`; })()}
   <section class="card"><h3 style="margin:0 0 4px">Pens</h3><p style="margin:0;font-size:.9rem">${used} of ${space} space used${space ? '' : ' · build a husbandry bay (Ship → Build) to keep animals'}. Animals eat food every day. People on "Feeding the herds" and "Mucking out pens" keep them healthy; "Taming a specimen" tames wild ones; "Butchering" turns surplus into food.</p></section>
   ${S.herds.filter(h => h.count).map(h => { const d = SIM.herdDef(h), dom = h.tame >= H.domesticAt, comp = d.uses.includes('companion') || d.uses.includes('fun');
     return `<article class="card" style="display:flex;gap:10px;align-items:flex-start">${herdPic(h, 84)}<div style="flex:1"><strong>${esc(d.label)}</strong> <span class="muted" style="font-size:.85rem">× ${h.count}${d.earth ? ' · from Earth' : ''}</span>
       <p style="margin:3px 0;font-size:.88rem">${dom ? 'Domesticated' : 'Taming: ' + Math.round(h.tame / H.domesticAt * 100) + '%'} · health ${Math.round(h.health)}% · ${esc(d.uses.map(u => D.fauna.useWords[u] || u).join(', '))}</p>
       ${herdTools(h, d, dom)}
       ${dom && comp ? `<div class="row" style="gap:6px;flex-wrap:wrap">${(() => { UI.adoptPick = UI.adoptPick || {}; const ppl = () => S.order.map(id => S.people[id]).filter(p => p.state === 'active' && !p.pet); if (!ppl().some(p => p.id === UI.adoptPick[h.id])) UI.adoptPick[h.id] = (ppl()[0] || {}).id; return pickOneButton('adopt' + h.id, 'Who adopts', ppl, UI.adoptPick[h.id], id => { UI.adoptPick[h.id] = id; renderMain(); focusSel(`[data-adopt="${h.id}"]`); }, { cols: personCols(['animal_care']), sortDefault: 'sk:animal_care' }) + `<input type="hidden" data-adoptwho="${h.id}" value="${esc(UI.adoptPick[h.id] || '')}">`; })()}<button class="btn small" data-adopt="${h.id}">Adopt as a pet</button></div>` : ''}</div></article>`; }).join('')}
   ${labBoardHTML()}
   ${pets.length ? `<section class="card"><h3 style="margin:0 0 4px">Pets</h3><ul class="plain">${pets.map(p => { const pers = D.husbandry.pets.personalities.find(x => x.id === p.pet.personality); return `<li><span><strong>${esc(p.pet.name)}</strong>, ${esc(nameFor(p))}'s ${esc(p.pet.label.toLowerCase())}<br><span class="muted" style="font-size:.85rem">${esc(pers ? pers.label : '')} · ${Math.floor((S.t - p.pet.born) / SIM.DAY)} days old</span></span></li>`; }).join('')}</ul></section>` : ''}
   <section class="card"><h3 style="margin:0 0 4px">Gene vault</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">DNA the ship carries: every Earth animal, every species you've fully studied, every hybrid, and anyone banked in the med bay. A cloning lab grows animals back in ${D.husbandry.genes.animal.days} days, people in ${D.husbandry.genes.person.days}.</p>
    ${S.cloneJobs.length ? '<p style="font-size:.9rem;margin:0 0 6px">Growing: ' + S.cloneJobs.map(j => j.queued ? esc(j.label) + ' (waiting for a tank)' : esc(j.label) + ' (' + Math.max(0, Math.ceil((j.done - S.t) / SIM.DAY)) + ' days)').join(', ') + '</p>' : ''}
    <button class="btn" id="vaultopen">🧬 Open the gene vault (${SIM.geneList().length} samples)</button></section>
   <h3>Seed vault</h3><p class="muted" style="font-size:.88rem;margin:0 0 6px">Frozen embryos from Earth. Each thaw raises ${H.thawPer} animals (${H.thawCost.medicine} medicine) and they arrive tame. When the vault runs out of a kind, that's it, unless we learn to clone.</p>
   <div class="list-rooms">${D.husbandry.earth.map(e => { const why = SIM.canThaw(e.id), n = S.vault[e.id] || 0; return `<div class="card" style="display:flex;gap:8px;align-items:center;margin:4px 0;padding:8px">${creatureSVG({ look: e.look, hues: e.hues, size: e.size, known: 3, desc: e.label }, 56)}<div style="flex:1"><strong>${esc(e.label)}</strong> <span class="muted" style="font-size:.85rem">${n} embryo${n === 1 ? '' : 's'} · ${esc(e.uses.map(u => D.fauna.useWords[u] || u).join(', '))}</span></div><button class="btn small" data-thaw="${e.id}"${why ? ' aria-disabled="true"' : ''} aria-label="Thaw ${esc(e.label)}${why ? ': ' + esc(why) : ''}">Thaw</button></div>`; }).join('')}</div>`;
  { const vo = m.querySelector('#vaultopen'); if (vo) vo.onclick = () => openVault(); }
  const val = id => m.querySelector('#' + id).value;
  m.querySelectorAll('[data-favor]').forEach(b => b.onclick = () => { SIM.setFavor(+b.dataset.favor, val('fav' + b.dataset.favor)); toast('Breeders will favor that.'); renderMain(); });
  m.querySelectorAll('[data-mutate]').forEach(b => b.onclick = () => { const e = SIM.mutateHerd(+b.dataset.mutate, val('mut' + b.dataset.mutate)); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-hrule]').forEach(b => b.onclick = () => { const id = +b.dataset.hrule, e = SIM.setHerdRule(id, +val('cap' + id) || 0, val('ext' + id)); if (e) return toast(e); toast('Herd rule set.'); renderAll(); });
  m.querySelectorAll('[data-cull]').forEach(b => b.onclick = () => { const e = SIM.cullHerd(+b.dataset.cull, 1); if (e) return toast(e); AUDIO.play('click'); renderAll(); });
  m.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => { const id = +b.dataset.gift, e = SIM.giftAnimal(id, val('gft' + id)); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-cross]').forEach(b => b.onclick = () => { const e = SIM.crossbreed(+b.dataset.cross, +val('crs' + b.dataset.cross)); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-release2]').forEach(b => b.onclick = () => { const hid = +b.dataset.release2, pid = val('rel' + hid), pl = SIM.planetById(pid), go = () => { const e = SIM.releaseHerd(hid, pid, 2); if (e) return toast(e); renderAll(); };
    if (pl && pl.people && S.peoples[pl.people] && S.peoples[pl.people].contact >= 1) consequences('release', D.peoples.peoples.find(x => x.id === pl.people).name, go); else go(); });
  m.querySelectorAll('[data-clone]').forEach(b => b.onclick = () => { const e = SIM.startClone(b.dataset.clone); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-thaw]').forEach(b => b.onclick = () => { const e = SIM.thaw(b.dataset.thaw); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); focusSel(`[data-thaw="${b.dataset.thaw}"]`); });
  wireLabBoard(m);
  m.querySelectorAll('[data-topens]').forEach(b => b.onclick = () => { const e = SIM.toPens(b.dataset.topens); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-adopt]').forEach(b => b.onclick = () => { const who = m.querySelector(`[data-adoptwho="${b.dataset.adopt}"]`).value; if (!who) return toast('Choose who adopts first.'); const e = SIM.adopt(who, +b.dataset.adopt); if (e) return toast(e); AUDIO.play('confirm'); toast('Adopted.'); renderAll(); });
}
/* ---------- finder: search, filters, sort and favorites for Crew and Manifest ---------- */
function F(key) { UI.find = UI.find || {}; return UI.find[key] = UI.find[key] || { q: '', dept: '', skill: '', sex: '', age: '', state: '', people: '', fav: false, sort: '' }; }
const isFav = p => !!(S.favs && S.favs[p.id]);
function finderHTML(key, sorts) {
  const f = F(key), sel = (id, label, opts) => `<label class="field fsel"><span>${label}</span><select data-fk="${id}"><option value="">Any</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${f[id] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const peoples = [...new Set(S.order.map(id => S.people[id]).filter(SIM.isAlien).map(p => p.species))];
  const n = ['dept', 'skill', 'sex', 'age', 'state', 'people'].filter(k => f[k]).length + (f.fav ? 1 : 0);
  return `<div class="finder" role="search" aria-label="Find people">
    <label class="field" style="flex:1 1 180px"><span class="sr-only">Search</span><input type="search" data-fk="q" value="${esc(f.q)}" placeholder="Search name, job, skill, origin…" autocomplete="off"></label>
    <label class="field fsel"><span>Sort</span><select data-fk="sort">${sorts.map(([v, l]) => `<option value="${v}"${f.sort === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <button class="btn small" data-fav-only aria-pressed="${f.fav}">★ Favorites</button>
    <details class="fmore"${n ? ' open' : ''}><summary>Filters${n ? ' (' + n + ')' : ''}</summary><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">
      ${sel('dept', 'Department', D.departments.map(d => [d.id, d.label]))}
      ${sel('skill', 'Has skill', D.skills.map(k => [k.id, k.label]))}
      ${sel('sex', 'Sex', [['woman', 'Woman'], ['man', 'Man'], ['none', 'Other / none']])}
      ${sel('age', 'Age', [['0-29', 'Under 30'], ['30-44', '30–44'], ['45-59', '45–59'], ['60-200', '60 and up']])}
      ${key === 'crew' ? sel('state', 'State', [['active', 'Aboard'], ['reviving', 'Reviving'], ['mission', 'On a mission'], ['dead', 'Dead']]) : ''}
      ${peoples.length ? sel('people', 'People', [['human', 'Human (Earth)'], ...peoples.map(id => [id, D.peoples.peoples.find(q => q.id === id).name.replace(/^the /, '')])]) : ''}
      ${n ? '<button class="btn small" data-fclear>Clear filters</button>' : ''}</div></details></div>`;
}
function applyFinder(key, list, seeOk) {
  const f = F(key), q = f.q.trim().toLowerCase(), see = seeOk || (() => 999);
  let out = list.filter(p => {
    const v = see(p), job = v >= 40 ? p.earthProfession : '', sk = v >= 60 ? Object.keys(p.skills).filter(k => p.skills[k] > 0) : [];
    if (f.fav && !isFav(p)) return false;
    if (f.dept && (v < 40 || p.dept !== f.dept)) return false;
    if (f.skill && !sk.includes(f.skill)) return false;
    if (f.sex && (v < 40 || (f.sex === 'none' ? ['woman', 'man'].includes(p.gender) : p.gender !== f.sex))) return false;
    if (f.age) { const [lo, hi] = f.age.split('-').map(Number); if (v < 40 || SIM.ageOf(p) < lo || SIM.ageOf(p) > hi) return false; }
    if (f.state && p.state !== f.state) return false;
    if (f.people && (f.people === 'human' ? SIM.isAlien(p) : p.species !== f.people)) return false;
    if (q) { const hay = [nameFor(p), job, v >= 40 ? p.origin : '', ...sk.map(k => D.skills.find(x => x.id === k).label), p.duty ? (D.duties.find(d => d.id === p.duty) || {}).label : ''].join(' ').toLowerCase(); if (!q.split(/\s+/).every(w => hay.includes(w))) return false; }
    return true; });
  const best = p => Math.max(0, ...Object.values(p.skills || {}));
  const by = { name: (a, b) => nameFor(a).localeCompare(nameFor(b)), age: (a, b) => SIM.ageOf(a) - SIM.ageOf(b), morale: (a, b) => a.morale - b.morale, health: (a, b) => a.health - b.health,
    skill: (a, b) => (f.skill ? (b.skills[f.skill] || 0) - (a.skills[f.skill] || 0) : best(b) - best(a)), pod: (a, b) => a.podCondition - b.podCondition, fav: (a, b) => isFav(b) - isFav(a), ready: (a, b) => readyIn(a) - readyIn(b), dept: (a, b) => String(a.dept || '').localeCompare(String(b.dept || '')) || nameFor(a).localeCompare(nameFor(b)) };
  if (by[f.sort]) out = out.slice().sort(by[f.sort]);
  return out;
}
function wireFinder(m, key, redraw) {
  const f = F(key);
  m.querySelectorAll('[data-fk]').forEach(el => { const k = el.dataset.fk;
    if (k === 'q') el.oninput = () => { f.q = el.value; redraw(); };
    else el.onchange = () => { f[k] = el.value; redraw(true); }; });
  const fo = m.querySelector('[data-fav-only]'); if (fo) fo.onclick = () => { f.fav = !f.fav; redraw(true); };
  const fc = m.querySelector('[data-fclear]'); if (fc) fc.onclick = () => { Object.assign(f, { dept: '', skill: '', sex: '', age: '', state: '', people: '', fav: false }); redraw(true); };
}
const favBtn = p => `<button class="btn small favbtn" data-fav="${p.id}" aria-pressed="${isFav(p)}" aria-label="${isFav(p) ? 'Remove from' : 'Add to'} favorites: ${esc(nameFor(p))}">${isFav(p) ? '★' : '☆'}</button>`;
function wireFavs(m, redraw) { m.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { S.favs = S.favs || {}; if (S.favs[b.dataset.fav]) delete S.favs[b.dataset.fav]; else S.favs[b.dataset.fav] = true; redraw(); }); }
/* crew status at a glance (v0.64): an outline and a badge on each card (shape + color + word), a summary strip, quick filters */
const STAT = {
  waking: { k: 'waking', icon: '⧗', word: 'Waking', about: 'Still coming out of cryo; not available yet.' },
  hurt: { k: 'hurt', icon: '✚', word: 'Hurt or sick', about: 'Injured or in poor health.' },
  away: { k: 'away', icon: '➜', word: 'Away', about: 'On a mission, a supply run, shore leave, or living in a colony.' },
  brig: { k: 'brig', icon: '▥', word: 'In the brig', about: 'Serving a sentence or confined.' },
  nojob: { k: 'nojob', icon: '◌', word: 'No job', about: 'Awake but not assigned to anything.' },
  low: { k: 'low', icon: '☁', word: 'Low morale', about: 'Unhappy: watch for trouble.' },
  baby: { k: 'baby', icon: '◡', word: 'Expecting', about: 'Expecting a baby, or a new parent.' }
};
function readyIn(p) { return p.state === 'reviving' ? p.reviveLeft || 0 : p.state === 'active' ? -1 : 999; }
function isAvail(p) { return p.state === 'active' && !p.injured && !SIM.inBrig(p) && p.health >= 40; }
function statusOf(p) {
  const out = [], o = p.orders || {};
  if (p.state === 'reviving') out.push(Object.assign({}, STAT.waking, { label: 'Waking · ' + Math.max(1, Math.ceil(p.reviveLeft || 0)) + 'd' }));
  if (['mission', 'leave', 'colony', 'captive', 'transit', 'ambassador', 'garrison'].includes(p.state)) out.push(Object.assign({}, STAT.away, { label: p.state === 'colony' ? 'At a colony' : p.state === 'leave' ? 'Shore leave' : p.state === 'garrison' ? 'Garrison' : p.onRun ? 'Supply run' : p.state === 'captive' ? 'Captive' : 'Away' }));
  if (p.state === 'active' && (SIM.inBrig(p) || (o.confine))) out.push(Object.assign({}, STAT.brig, { label: o.confine ? 'Confined' : 'In the brig' }));
  if (['active', 'reviving'].includes(p.state) && (p.injured || p.health < 40)) out.push(Object.assign({}, STAT.hurt, { label: p.injured ? 'Hurt' : 'Unwell' }));
  if (p.state === 'active' && !p.duty && !SIM.inBrig(p) && SIM.ageOf(p) >= 14) out.push(Object.assign({}, STAT.nojob, { label: 'No job' }));
  if (['active', 'reviving'].includes(p.state) && p.morale < 35) out.push(Object.assign({}, STAT.low, { label: 'Low morale' }));
  if (p.pregUntil) out.push(Object.assign({}, STAT.baby, { label: 'Expecting' }));
  return out;
}
function crewStripHTML(all) {
  const c = k => all.filter(p => statusOf(p).some(x => x.k === k)).length, avail = all.filter(isAvail).length, waking = all.filter(p => p.state === 'reviving'), next = waking.length ? Math.max(1, Math.ceil(Math.min(...waking.map(p => p.reviveLeft || 0)))) : 0;
  const chip = (k, n, txt) => n || UI.crewQuick === k ? `<button class="btn small qchip${UI.crewQuick === k ? ' on' : ''}" data-quick="${k}" aria-pressed="${UI.crewQuick === k}">${txt}</button>` : '';
  return `<div class="row qstrip" role="group" aria-label="Quick filters" style="flex-wrap:wrap;gap:6px;margin:4px 0 8px">${chip('avail', avail, '✓ ' + avail + ' available')}${chip('waking', c('waking'), '⧗ ' + c('waking') + ' waking' + (next ? ' (next in ' + next + 'd)' : ''))}${chip('hurt', c('hurt'), '✚ ' + c('hurt') + ' hurt')}${chip('away', c('away'), '➜ ' + c('away') + ' away')}${chip('nojob', c('nojob'), '◌ ' + c('nojob') + ' no job')}${chip('low', c('low'), '☁ ' + c('low') + ' low morale')}${chip('brig', c('brig'), '▥ ' + c('brig') + ' in the brig')}</div>`;
}
function viewCrew(m) {
  const all = S.order.map(id => S.people[id]).filter(p => p.state !== 'asleep');
  m.innerHTML = `<h2 class="sr-only">Crew</h2><h3 style="margin:0 0 6px">People <span class="muted" style="font-size:.9rem">${SIM.awake().length} awake · ${SIM.beds()} bunks</span></h3>
   ${crewStripHTML(all)}${finderHTML('crew', [['', 'Ship order'], ['ready', 'Ready soonest'], ['dept', 'By department'], ['name', 'Name'], ['age', 'Age'], ['skill', 'Best skill'], ['morale', 'Lowest morale'], ['health', 'Lowest health'], ['fav', 'Favorites first']])}
   <details class="legend"><summary>What the outlines mean</summary><ul class="plain" style="font-size:.85rem">${Object.values(STAT).map(x => `<li><span class="stbadge st-${x.k}">${x.icon} ${esc(x.word)}</span> ${esc(x.about)}</li>`).join('')}</ul></details><div id="plist"></div>`;
  m.querySelectorAll('[data-quick]').forEach(b => b.onclick = () => { UI.crewQuick = UI.crewQuick === b.dataset.quick ? null : b.dataset.quick; renderMain(); focusSel(`[data-quick="${b.dataset.quick}"]`); });
  const draw = full => { if (full) return renderMain(); const people = applyFinder('crew', UI.crewQuick ? all.filter(p => statusOf(p).some(x => x.k === UI.crewQuick) || (UI.crewQuick === 'avail' && isAvail(p))) : all), host = m.querySelector('#plist');
  host.innerHTML = `<p class="muted sr-live" aria-live="polite" style="font-size:.85rem;margin:4px 0">${people.length === all.length ? '' : 'Showing ' + people.length + ' of ' + all.length}</p><div class="people">${people.map(p => {
     const duty = p.duty ? D.duties.find(d => d.id === p.duty) : null;
     const sts = statusOf(p);
     return `<article class="card person${sts.length ? ' st-' + sts[0].k : ''}"${p.state === 'dead' ? ' style="opacity:.6"' : ''}>${pic(p, 64)}<div>
      ${sts.length ? `<div class="strow">${sts.map(x => `<span class="stbadge st-${x.k}">${x.icon} ${esc(x.label)}</span>`).join('')}</div>` : ''}<h3 style="margin:0">${esc(nameFor(p))}${roleBadges(p)}</h3>
      <div class="muted" style="font-size:.85rem">${esc(p.earthProfession)} · ${stateText(p)}</div>${nowText(p)}
      ${p.state !== 'dead' ? `<div class="kv" style="margin:6px 0"><span>Health</span>${bar(p.health, 'Health')}<span>Morale</span>${bar(p.morale, 'Morale')}</div>
      <div style="font-size:.88rem">${duty && p.state === 'reviving' ? 'Will start: ' : ''}${duty ? (p.state === 'reviving' ? '' : 'Duty: ') + '<strong>' + esc(duty.label) + '</strong>' + (p.duty === 'train' ? ' (' + esc(D.skills.find(s => s.id === p.trainSkill).label) + ')' : '') + (SIM.isOffRole(p, p.duty) && p.duty !== 'train' ? ' <span class="warn">(untrained)</span>' : '') : (p.state === 'active' ? '<span class="warn">No duty assigned</span>' : '')}</div>` : `<div class="muted">${esc(p.cause || '')}</div>`}
      <div class="row" style="margin-top:6px"><button class="btn small" data-person="${p.id}">${p.state === 'active' || p.state === 'reviving' ? 'Assign / details' : 'Details'}</button>${favBtn(p)}</div></div></article>`; }).join('') || '<p class="muted">Nobody matches.</p>'}</div>`;
  host.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person)); wireFavs(host, () => draw()); };
  wireFinder(m, 'crew', draw); draw();
}
function viewManifest(m) {
  const f = UI.mfilter || 'all';
  let base = SIM.sleepers();
  if (f === 'failing') base = base.filter(p => p.podCondition < 50);
  base.sort((a, b) => (S.suggestion && b.id === S.suggestion.id) - (S.suggestion && a.id === S.suggestion.id) || a.podCondition - b.podCondition);
  m.innerHTML = `<h2>Manifest <span class="muted" style="font-size:.9rem">${SIM.sleepers().length} asleep</span></h2>
   <div class="row" role="group" aria-label="Filter">${(fleetLive() || stationList().length || (S.colonies || []).length) && window.SIM === HOME ? '<button class="btn small" id="sendmany">🚀 Send sleepers…</button>' : ''}<button class="btn small" data-f="all" aria-pressed="${f === 'all'}">All</button><button class="btn small" data-f="failing" aria-pressed="${f === 'failing'}">Failing pods</button></div>
   <p class="muted" style="font-size:.85rem">Waking costs 3 food and ${SIM.hasRoom('medbay') ? 2 : 3} medicine${SIM.hasRoom('medbay') ? '' : ' (2 with a med bay, and revival is gentler)'}. Corrupted fields recover as CAM's trust grows.</p>
   ${finderHTML('manifest', [['', "CAM's pick, then failing pods"], ['name', 'Name'], ['age', 'Age'], ['skill', 'Best skill'], ['pod', 'Worst pod first'], ['fav', 'Favorites first']])}
   <p class="muted" style="font-size:.8rem;margin:2px 0">Search and filters only see what the files show. Corrupted fields can't be searched until CAM's trust grows.</p><div id="plist"></div>`;
  const draw = full => { if (full) return renderMain(); const list = applyFinder('manifest', base, vis), host = m.querySelector('#plist');
  host.innerHTML = `<p class="muted" aria-live="polite" style="font-size:.85rem;margin:4px 0">${list.length === base.length ? '' : 'Showing ' + list.length + ' of ' + base.length}</p><div class="people">${list.map(p => {
     const v = vis(p), why = SIM.canWake(p.id), pick = S.suggestion && S.suggestion.id === p.id;
     return `<article class="card person${pick ? ' pick' : ''}">${v >= 40 ? pic(p, 64, false) : '<svg class="portrait" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><rect width="64" height="64" fill="#0b1120"/><text x="32" y="40" fill="#6d6253" font-size="24" text-anchor="middle">?</text></svg>'}<div>
       <h3 style="margin:0">${esc(nameFor(p))}${pick ? ' <span class="badge heir">CAM suggests</span>' : ''}</h3>
       <div class="muted" style="font-size:.85rem">Pod ${esc(p.pod)} · ${v >= 40 ? esc(p.earthProfession) : CORRUPT}</div>
       <div class="kv" style="margin:6px 0"><span>Pod</span>${bar(p.podCondition, 'Pod condition')}</div>
       <div style="font-size:.85rem">${v >= 60 ? Object.entries(p.skills).filter(([, l]) => l > 0).map(([k, l]) => esc(D.skills.find(s => s.id === k).label) + ' ' + l).join(' · ') : 'Skills: ' + CORRUPT}</div>
       <div class="row" style="margin-top:6px"><button class="btn small primary" data-wake="${p.id}"${why ? ' aria-disabled="true" title="' + esc(why) + '"' : ''}>Wake</button><button class="btn small" data-person="${p.id}">File</button>${favBtn(p)}</div>
       ${why ? `<div class="muted" style="font-size:.8rem">${esc(why)}</div>` : ''}</div></article>`; }).join('') || '<p class="muted">No pods match.</p>'}</div>`;
  host.querySelectorAll('[data-wake]').forEach(b => b.onclick = () => { const fl = SIM.flows(); if (fl.sum.air - 2 < 0 && (S.res.air || 0) < 60) toast('CAM: Waking another person tips our air further: we’d be at ' + (fl.sum.air - 2).toFixed(1) + '% a day. Ship status shows what helps.', 7000); else if (fl.sum.food - 1 < 0 && (S.res.food || 0) < 30 * Math.max(1, SIM.awake().length)) toast('CAM: Our food stores won’t last long with another mouth to feed.', 6000); act(SIM.wake(b.dataset.wake)); });
  host.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person)); wireFavs(host, () => draw()); };
  m.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { UI.mfilter = b.dataset.f; renderMain(); });
  const smb = m.querySelector('#sendmany'); if (smb) smb.onclick = () => openSendMany();
  wireFinder(m, 'manifest', draw); draw();
}
/* ---------- Space: the star map and missions ---------- */
/* v0.98: stations we keep or command: their tenant requests show on the station's card in Comms and in the inbox */
function stationEngine(id) { if (atHelm() && STA.id === id && STA.X) return STA.X; const k = STA.keep && STA.keep[id]; return k && k.X ? k.X : null; }
/* v0.98.1: fleet stations' requests and updates reach every captain. Whoever's game runs a station puts its open requests and latest
   updates in its check-in note; everyone reads the newest copy. Answers go to the station as mail in the fleet Sheet, where they wait
   until whichever game runs the station next picks them up (first answer wins). */
function myStationNotes() {
  const out = {}, add = (id, X) => { if (!X || !X.S || !X.leaseReqs) return; out[id] = { at: X.S.t, pl: X.stationPullNow ? Math.round(X.stationPullNow() * 10) / 10 : undefined, mv: X.stationMove ? X.stationMove() : undefined, ny: X.watchAlerts ? X.watchAlerts() : undefined, reqs: X.leaseReqs().slice(0, 8).map(r => ({ id: r.id, kind: r.kind, text: String(r.text).slice(0, 180), made: r.made })), news: (X.S.news || []).slice(-4).map(n => ({ id: n.id, t: n.t, text: String(n.text).slice(0, 160) })), bn: X.nextBarNight ? Object.assign(X.nextBarNight(), { party: X.partyNow ? X.partyNow() : false }) : null }; };
  for (const id in STA.keep || {}) if (!STA.keep[id].local) add(id, STA.keep[id].X);
  if (atHelm() && STA.X && !(HOME.S.localSt || {})[STA.id]) add(STA.id, STA.X);
  return out;
}
function fleetStNotes() {   // newest note per station from the other captains
  const F = HOME.S.fh, out = {}; if (!F || !F.joined) return out;
  for (const m of F.members || []) { if (m.id === F.id) continue; const st = (m.info || {}).st || {}; for (const id in st) { const n = st[id]; if (!n || typeof n !== 'object') continue; if (!out[id] || (+n.at || 0) > out[id].at) out[id] = { at: +n.at || 0, ny: Array.isArray(n.ny) ? n.ny.slice(0, 8) : [], reqs: Array.isArray(n.reqs) ? n.reqs : [], news: Array.isArray(n.news) ? n.news : [], bn: n.bn && typeof n.bn === 'object' ? { inDays: +n.bn.inDays || 0, start: +n.bn.start || 19, end: +n.bn.end || 25, party: !!n.bn.party } : null }; } }
  return out;
}
function fleetStReqs(force) {   // requests at fleet stations my game isn't running: [{ st, name, r, sent }]
  if (window.SIM !== HOME || (!force && UI.settings.fleetReqs === false)) return []; const F = HOME.S.fh, N = fleetStNotes(), out = []; F.sentReq = F.sentReq || {};
  for (const x of stationList()) { if (x.local || stationEngine(x.id)) continue; const n = N[x.id]; if (!n) continue; for (const r of n.reqs) out.push({ st: x.id, name: x.name, r, sent: F.sentReq[x.id + ':' + r.id] }); }
  for (const k in F.sentReq) if (Date.now() - F.sentReq[k] > 7 * 864e5) delete F.sentReq[k];
  return out;
}
async function answerFleetReq(stId, reqId, yes) {
  const F = HOME.S.fh; try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: stId, kind: 'gift', mid: newMid(), note: 'an answer to a tenant request', payload: JSON.stringify({ v: 1, sreq: { id: +reqId, yes: !!yes }, key: bankKeyMe(), who: 'the ' + HOME.bareShip(HOME.S.shipName) }) });
    if (!r.ok) return r.error || 'The hub said no.'; F.sentReq = F.sentReq || {}; F.sentReq[stId + ':' + reqId] = Date.now(); FST.next = 0; return ''; } catch (e) { return e.message || String(e); }
}
document.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-fsr]'); if (!b) return; e.preventDefault(); if (b.getAttribute('aria-disabled')) return; b.setAttribute('aria-disabled', 'true');
  const [st, id, yes] = b.dataset.fsr.split('|'), err = await answerFleetReq(st, id, yes === '1'); if (err) { b.removeAttribute('aria-disabled'); return toast(err); } AUDIO.play('click'); toast('Answer sent. It reaches the station at the next check-in of whoever runs it.'); renderAll(); });
function saveKept(id) { try { const k = STA.keep && STA.keep[id]; if (k && k.X) storeStation(id, k.X, false); } catch (e) {} }
/* v0.101: bar nights and parties at stations */
function stationNight(id) { const X = stationEngine(id); if (X && X.nextBarNight) return X.nextBarNight(); const n = fleetStNotes()[id]; return n && n.bn ? n.bn : null; }
function stationNightLine(x) { if (!D.leases || S.cfg.switches.mingle2 === false) return ''; const b = stationNight(x.id); if (!b) return ''; const f = h => String(h % 24).padStart(2, '0') + ':00';
  return `<div class="muted" style="font-size:.85rem;margin-top:2px">🍻 Bar night ${b.inDays === 0 ? '<strong>tonight</strong>' : b.inDays === 1 ? 'tomorrow' : 'in ' + b.inDays + ' days'}, ${f(b.start)}–${f(b.end)}${b.party ? ' · 🎉 party on now' : ''}</div>`; }
function partyCost() { return Math.round(150 * ((HOME.econ ? HOME.econ().price : 1) || 1)); }
function stationPartyBtn(x) { if (S.cfg.switches.mingle2 === false || window.SIM !== HOME && !(atHelm() && STA.id === x.id)) return ''; const d = HOME.S.fh && HOME.S.fh.dock, mine = (atHelm() && STA.id === x.id) || (d && d.station && d.fid === x.id); if (!mine) return '';
  return `<button class="btn small" data-stparty="${esc(x.id)}">🎉 Throw a party (${CR(partyCost())})</button>`; }
document.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-stparty]'); if (!b) return; e.preventDefault(); tip('panel:barnight'); const id = b.dataset.stparty, cost = partyCost(), G = HOME.econ ? HOME.econ() : null, by = 'the ' + HOME.bareShip(HOME.S.shipName);
  if (!G || G.treasury < cost) return toast('A party costs ' + cost + ' credits from the ship’s treasury.'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again: invite every docked crew (' + cost + ' credits)'; return; }
  const X = stationEngine(id); if (X && X.throwStationParty) { const er = X.throwStationParty(by, cost); if (er) return toast(er); G.treasury -= cost; saveKept(id); toast('🎉 Party tonight! Every docked crew is invited.'); renderAll(); return; }
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: id, kind: 'gift', mid: newMid(), note: 'a party for everyone docked', payload: JSON.stringify({ v: 1, party: { by, paid: cost }, key: bankKeyMe(), who: by }) }); if (!r.ok) return toast(r.error || 'The hub said no.'); G.treasury -= cost; FST.next = 0; toast('🎉 Sent. The party starts when the station’s game picks it up (usually a few minutes).'); renderAll(); } catch (er) { toast(er.message || String(er)); } });
function stationReqsHTML(id) { const X = stationEngine(id);
  if (!X) { const rq = fleetStReqs(true).filter(q => q.st === id); if (!rq.length) return '';
    return `<div data-fstreqs="${esc(id)}" style="border:1px solid #e0a03a;border-radius:8px;padding:6px 8px;margin-top:6px"><strong>Requests (${rq.length})</strong> <span class="muted" style="font-size:.82rem">Answers reach the station at the next check-in of whoever runs it.</span><ul class="plain">${rq.map(q => `<li style="display:block;margin:6px 0">${esc(q.r.text)} <span class="muted" style="font-size:.82rem">· day ${(q.r.made || 0) + 1}</span><div class="row" style="gap:6px;margin-top:3px">${q.sent ? '<span class="ok">✓ Answered, on its way to the station</span>' : `<button class="btn small primary" data-fsr="${esc(id)}|${q.r.id}|1">${q.r.kind === 'veto' ? 'Allow' : 'Accept'}</button><button class="btn small" data-fsr="${esc(id)}|${q.r.id}|0">${q.r.kind === 'veto' ? 'Veto' : 'Decline'}</button>`}</div></li>`).join('')}</ul></div>`; }
  if (!X.leaseReqs) return ''; const rq = X.leaseReqs(); if (!rq.length) return '';
  return `<div data-streqs="${esc(id)}" style="border:1px solid #e0a03a;border-radius:8px;padding:6px 8px;margin-top:6px"><strong>Requests (${rq.length})</strong><ul class="plain">${rq.map(r => reqItemHTML(r, X)).join('')}</ul></div>`; }
function keptStations() { if (window.SIM !== HOME) return []; return stationList().map(x => ({ x, X: stationEngine(x.id) })).filter(o => o.X); }
function crewAttention() {
  const out = [];
  if ((S.cases || []).length) out.push({ text: '⚖ ' + S.cases.length + ' case' + (S.cases.length > 1 ? 's' : '') + ' waiting for a ruling', go: { tab: 'crew', sub: 'authority' } });
  if (S.council && S.council.proposal) out.push({ text: '🏛 The council has a proposal for you', go: { tab: 'crew', sub: 'council' } });
  if (S.council && S.council.ultimatum) out.push({ text: '🏛 The council has an ultimatum', go: { tab: 'crew', sub: 'council' } });
  if (SIM.incidentsOpen) for (const i of SIM.incidentsOpen()) out.push({ text: '⚠ ' + esc(i.text), go: { tab: 'crew', sub: 'authority', focus: '#incidents' } });
  if (SIM.leaseReqs) for (const r of SIM.leaseReqs().filter(r => r.place === 'ship')) out.push({ text: (r.kind === 'join' ? '🧑‍🚀 ' : r.kind === 'raise' ? '💰 ' : '🏪 ') + esc(r.text), go: { tab: 'crew', sub: 'economy', focus: '#lreqs' } });
  return out;
}
function needsYou() { return inboxAll().filter(a => !a.under); }   // v0.167: everything waiting on you, every vessel; what's under way doesn't count
function vesselNeeds() {   // this engine's own list (the one S and SIM point at)
  return spaceAttention(true).map(a => ({ text: a.text, kind: a.kind, under: a.under || '', go: Object.assign({ tab: 'missions', sub: a.seg, colony: a.colony }, a.focus ? { focus: a.focus } : {}) })).concat(crewAttention()).concat(leaveItems()); }
function asVessel(E, fn) { const s0 = S, m0 = window.SIM; try { S = E.S; window.SIM = E; return fn(); } finally { S = s0; window.SIM = m0; } }
function vesselEngineOf(v) { return !v.id ? HOME : atHelm() && STA.id === v.id ? STA.X : stationEngine(v.id); }
function inboxVessels() { const L = vesselList(); return L.length ? L : [{ kind: S && S.station ? 'station' : 'ship', id: '', name: S && S.station ? S.station.name : 'The ' + SIM.bareShip(S.shipName), here: true }]; }
function inboxAll() {   // every vessel's items, each tagged with its vessel; cached briefly (the top bar asks often)
  const n = Date.now(); if (UI.ibAt && n - UI.ibAt < 1200 && UI.ibSim === window.SIM) return UI.ibL; const out = [], F = (HOME && HOME.S && HOME.S.fh) || {}; F.sentAlert = F.sentAlert || {};
  for (const v of inboxVessels()) { const E = vList1(v), vid = v.id || 'home', cur = !E || E === window.SIM;
    let L = []; try { L = cur ? vesselNeeds() : asVessel(E, vesselNeeds); } catch (e) { console.warn('inbox', e); }
    if (!cur) { L = L.filter(a => !['distress', 'mission', 'encounter'].includes(a.kind) || a.under); for (const a of L) { a.go = v.id ? { helm: v.id } : { home: true }; if (a.act) { const f = a.act; a.act = opt => { const r = asVessel(E, () => f(opt)); if (v.id) saveKept(v.id); return r; }; } }
      for (const w of (E.watchAlerts ? asVessel(E, () => E.watchAlerts()) : [])) { if (!w || !w.k || !Array.isArray(w.opts)) continue; const sent = F.sentAlert[(v.id || 'home') + ':' + w.k];
        L.push({ text: esc(w.text), st: v.id || 'home', k: w.k, opts: w.opts, pick: w.pick, here: true, urgent: !!w.urgent, go: v.id ? { helm: v.id } : { home: true }, under: sent ? 'answer sent: ' + (sent.label || '') : '' }); } }
    for (const a of L) { a.v = vid; a.vname = v.name; a.vkind = v.kind; } out.push(...L); }
  if (window.SIM === HOME && UI.settings.fleetReqs !== false) for (const x of stationList(true)) { if (stationEngine(x.id)) continue; const nt = (fleetStNotes() || {})[x.id];   // fleet stations someone else keeps
    for (const a of (nt && nt.ny) || []) { if (!a || !a.k || !Array.isArray(a.opts)) continue; const sent = F.sentAlert[x.id + ':' + a.k];
      out.push({ text: '🛰 <strong>' + esc(x.name) + '</strong>: ' + esc(a.text), st: x.id, k: a.k, opts: a.opts, pick: a.pick, here: false, urgent: !!a.urgent, go: { helm: x.id }, v: x.id, vname: x.name, vkind: 'station', under: sent ? 'answer sent: ' + (sent.label || '') : '' }); } }
  for (const k in F.sentAlert) if (Date.now() - (F.sentAlert[k].at || 0) > 3 * 864e5) delete F.sentAlert[k];
  UI.ibAt = n; UI.ibSim = window.SIM; UI.ibL = out; return out; }
function vList1(v) { try { return vesselEngineOf(v); } catch (e) { return null; } }
/* v0.115: station watch. Alerts from fleet stations (the ones this game keeps running, and the ones others keep) in everyone's inbox;
   answer here and it reaches the station directly, or at the next check-in of whoever runs it. First answer wins. */
function leaveItems() {   // v0.121: someone asking to leave
  const q = S && S.leaveReq, p = q && S.people[q.pid]; if (!p) return [];
  return [{ text: '🧳 <strong>' + esc(nameFor(p)) + '</strong> ' + esc(SIM.leaveText(q)) + '.', opts: [{ id: 'yes', label: 'Let them go' }, { id: 'no', label: 'Ask them to stay' }], act: opt => { tip('panel:leaving'); return SIM.answerLeave(opt === 'yes'); }, go: { tab: 'crew' } }];
}
function stationAlertItems() {
  if (window.SIM !== HOME) return []; const out = [], F = HOME.S.fh || {}; F.sentAlert = F.sentAlert || {};
  for (const x of stationList(true)) { const X = stationEngine(x.id); let L = null, here = false;
    if (X && X.watchAlerts) { L = X.watchAlerts(); here = true; } else if (!x.local && UI.settings.fleetReqs !== false) { const n = fleetStNotes()[x.id]; L = n ? n.ny : null; }
    for (const a of L || []) { if (!a || !a.k || !Array.isArray(a.opts)) continue; const sent = F.sentAlert[x.id + ':' + a.k];
      out.push({ text: '🛰 <strong>' + esc(x.name) + '</strong>: ' + esc(a.text) + (sent ? ' <span class="muted" style="font-size:.82rem">(answer sent: ' + esc(sent.label || '') + ')</span>' : ''), st: x.id, k: a.k, opts: a.opts, pick: a.pick, here, urgent: !!a.urgent, go: { helm: x.id } }); } }
  for (const k in F.sentAlert) if (Date.now() - (F.sentAlert[k].at || 0) > 3 * 864e5) delete F.sentAlert[k];
  return out;
}
async function answerStationAlert(stId, k, opt, label) {
  if (stId === 'home') { const e = HOME.answerAlert(k, opt); if (e) return e; UI.ibAt = 0; return ''; }
  const st = stationList(true).find(x => x.id === stId); if (!st) return 'That station isn’t on our charts.'; const X = stationEngine(stId) || (atHelm() && STA.id === stId ? STA.X : null), who = 'the ' + HOME.bareShip(HOME.S.shipName);
  if (X && X.answerAlert) { const e = X.answerAlert(k, opt); if (e) return e; if (X.news) X.news('Captain of ' + who + ' answered: ' + label + '.'); saveKept(stId); UI.ibAt = 0; return ''; }
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: stId, kind: 'gift', mid: newMid(), note: 'an answer for the station', payload: JSON.stringify({ v: 1, salert: { k: String(k), opt: String(opt), label: String(label).slice(0, 80) }, key: bankKeyMe(), who }) });
    if (!r.ok) return r.error || 'The hub said no.'; const F = HOME.S.fh; F.sentAlert = F.sentAlert || {}; F.sentAlert[stId + ':' + k] = { at: Date.now(), label: String(label).slice(0, 60) }; FST.next = 0; return ''; } catch (e) { return e.message || String(e); }
}
function watchAlertCheck() {   // the game running a station: something urgent there pauses this game (only this one) so someone can answer in time
  UI.stSeen = UI.stSeen || {}; const N = fleetStNotes(); let fresh = null;
  for (const x of stationList(true)) { const X = stationEngine(x.id), mine = !!(X && STA.keep[x.id]); const L = mine && X.watchAlerts ? X.watchAlerts() : (!X && !x.local && N[x.id] ? N[x.id].ny : []);
    for (const a of L || []) { const key = x.id + ':' + a.k; if (UI.stSeen[key]) continue; UI.stSeen[key] = 1; if (a.urgent && !fresh) fresh = { x, a, mine }; } }
  if (!fresh) return; AUDIO.play('alert'); const msg = '🛰 ' + fresh.x.name + ' needs an answer: ' + fresh.a.text;
  if (fresh.mine && UI.settings.pauseWarn !== false && !UI.paused) setPaused(true);
  toast(msg + ' Open the inbox to answer' + (fresh.mine ? ' (paused: this game is running the station).' : '.'), 8000); announce(msg);
}
function updatesAll() {   // non-action happenings, ours and our stations'
  const out = (S.news || []).map(n => Object.assign({ src: S.station ? (S.station.name || 'Station') : 'Ship', X: SIM, vid: atHelm() ? STA.id : 'home' }, n));
  if (window.SIM !== HOME && HOME.S) for (const n of HOME.S.news || []) out.push(Object.assign({ src: 'The ' + HOME.bareShip(HOME.S.shipName), X: HOME, vid: 'home' }, n));   // v0.154: at a station's helm, our own ship's news too
  for (const x of stationList(true)) { const X = stationEngine(x.id); if (!X || X === window.SIM) continue; for (const n of X.S.news || []) out.push(Object.assign({ src: x.name, X, st: x.id, vid: x.id }, n)); }   // and every other vessel we keep, wherever we stand
  if (window.SIM === HOME && UI.settings.fleetReqs !== false) { const F = HOME.S.fh || {}, N = fleetStNotes(); F.newsSt = F.newsSt || {};
    for (const x of stationList()) { if (x.local || stationEngine(x.id) || !N[x.id]) continue; for (const n of N[x.id].news) { const k = x.id + ':' + n.id, s = F.newsSt[k] || 0; out.push({ src: x.name, vid: x.id, fleet: k, id: n.id, t: n.t, text: n.text, read: s >= 1, gone: s >= 2 }); } } }
  return out.filter(n => !n.gone).sort((a, b) => b.t - a.t).slice(0, 80);
}
function updatesUnread() { return updatesAll().filter(n => !n.read).length; }
function openInbox(tab) {   // v0.167: a tab per vessel; Needs you / Under way / Updates
  UI.inboxTab = tab || UI.inboxTab || 'needs'; if (UI.inboxV == null) UI.inboxV = 'all'; tip('panel:inbox');
  const draw = () => { UI.ibAt = 0; const ALL = inboxAll(), VS = inboxVessels(), vsel = VS.some(v => (v.id || 'home') === UI.inboxV) ? UI.inboxV : 'all', inV = a => vsel === 'all' || a.v === vsel;
    const N = ALL.filter(a => !a.under && inV(a)), W = ALL.filter(a => a.under && inV(a)), U0 = updatesAll(), U = U0.filter(n => vsel === 'all' || (n.vid || 'home') === vsel), seg = UI.inboxTab, unread = U.filter(n => !n.read).length, day = t => 'Day ' + (Math.floor(t / SIM.DAY) + 1);
    const icon = k => k === 'station' ? '🛰' : k === 'seed' ? '🌱' : k === 'front' ? '🎭' : k === 'company' ? '🏢' : '🚀', cnt = id => ALL.filter(a => !a.under && (id === 'all' || a.v === id)).length;
    const vtab = (id, label, k) => { const n = cnt(id); return `<button class="ibv${vsel === id ? ' on' : ''}" role="tab" aria-selected="${vsel === id}" data-ibv="${esc(id)}">${k ? icon(k) + ' ' : ''}${esc(label)}${n ? ' <span class="badge" aria-label="' + n + ' need you">' + n + '</span>' : ''}</button>`; };
    const vbar = `<div class="ibvs" role="tablist" aria-label="Which vessel">${VS.length > 1 ? vtab('all', 'Everything', '') : ''}${VS.map(v => vtab(v.id || 'home', v.name + (v.here ? ' (here)' : ''), v.kind)).join('')}</div>`;
    const tag = a => vsel === 'all' && VS.length > 1 ? ` <span class="muted" style="font-size:.8rem">· ${icon(a.vkind)} ${esc(a.vname || '')}</span>` : '';
    const goLbl = a => a.go && a.go.helm ? 'Take the helm' : a.go && a.go.home ? 'Back to our ship' : 'Go';
    const needRow = (a, i) => a.opts ? `<li style="display:block;margin:8px 0" data-ibsta="${i}"><span>${a.text}${tag(a)}</span><div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${a.opts.map(o => `<button class="btn small${a.pick === o.id ? ' primary' : ''}" data-ibsa="${i}|${esc(o.id)}"${a.pick === o.id ? ' aria-pressed="true"' : ''}>${esc(o.label)}</button>`).join('')}<button class="btn small" data-ibgo="${i}">${goLbl(a)}</button></div></li>`
      : `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0"><span>${a.text}${tag(a)}</span><button class="btn small" data-ibgo="${i}">${goLbl(a)}</button></li>`;
    const body = seg === 'needs' ? (N.length ? `<ul class="plain" id="ibneeds">${N.map(needRow).join('')}</ul>` : '<p class="muted">Nothing needs you right now.</p>')
      : seg === 'under' ? (W.length ? `<ul class="plain" id="ibunder">${W.map((a, i) => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0"><span>⏳ ${a.text}${tag(a)}<br><span class="muted" style="font-size:.84rem">${esc(a.under)}</span></span><button class="btn small" data-ibwgo="${i}">${goLbl(a)}</button></li>`).join('')}</ul>` : '<p class="muted">Nothing under way.</p>')
      : (U.length ? `<ul class="plain" id="ibupdates">${U.map((n, i) => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0"><span>${!n.read ? '<span aria-label="new">● </span>' : ''}${esc(n.text)} <span class="muted" style="font-size:.82rem">· ${esc(n.src)} · ${day(n.t)}</span></span><span class="row" style="gap:4px">${n.go && !n.st && !n.fleet ? `<button class="btn small" data-ibugo="${i}">Go</button>` : ''}<button class="btn small" data-ibx="${i}" aria-label="Dismiss">✕</button></span></li>`).join('')}</ul>` : '<p class="muted">No updates yet.</p>');
    const segs = `<div class="pal" role="tablist" aria-label="Inbox" style="margin-bottom:8px"><button role="tab" aria-selected="${seg === 'needs'}" aria-pressed="${seg === 'needs'}" data-ibseg="needs">Needs you${N.length ? ' <span class="badge">' + N.length + '</span>' : ''}</button><button role="tab" aria-selected="${seg === 'under'}" aria-pressed="${seg === 'under'}" data-ibseg="under">Under way${W.length ? ' <span class="badge" style="background:#3a4a63">' + W.length + '</span>' : ''}</button><button role="tab" aria-selected="${seg === 'updates'}" aria-pressed="${seg === 'updates'}" data-ibseg="updates">Updates${unread ? ' <span class="badge" aria-label="' + unread + ' new">' + unread + '</span>' : ''}</button></div>`;
    const wide = isWide() && VS.length > 1;
    openSheet(`<h2>Inbox</h2>${wide ? `<div class="ibgrid"><div class="ibside">${vbar}</div><div>${segs}${body}</div></div>` : vbar + segs + body}
      <p class="muted" style="font-size:.82rem;margin-top:8px">Needs you lists everything waiting on you, on every vessel. Once you've answered something it moves to Under way until it's settled, and the count on ✉ only counts what still needs you. Updates are things worth knowing that don’t need an answer.</p>`, sh => {
      const box = sh.closest('.sheet') || sh.querySelector('.sheet'); if (box) box.classList.toggle('ibwide', wide);
      sh.querySelectorAll('[data-ibv]').forEach(b => b.onclick = () => { UI.inboxV = b.dataset.ibv; draw(); });
      sh.querySelectorAll('[data-ibseg]').forEach(b => b.onclick = () => { UI.inboxTab = b.dataset.ibseg; if (UI.inboxTab === 'updates') tip('panel:updates'); if (UI.inboxTab === 'under') tip('panel:underway'); draw(); });
      const go = a => { closeSheet(true); if (a.go && a.go.helm) { tip('panel:stationwatch'); if (!(atHelm() && STA.id === a.go.helm)) { takeHelm(a.go.helm); return; } } if (a.go && a.go.home) { leaveHelm(); return; } if (a.go && !a.go.helm) goTo(a.go); else renderAll(); };
      sh.querySelectorAll('[data-ibgo]').forEach(b => b.onclick = () => go(N[+b.dataset.ibgo]));
      sh.querySelectorAll('[data-ibwgo]').forEach(b => b.onclick = () => go(W[+b.dataset.ibwgo]));
      sh.querySelectorAll('[data-ibsa]').forEach(b => b.onclick = async () => { const [i, opt] = b.dataset.ibsa.split('|'), a = N[+i], o = a.opts.find(q => q.id === opt); if (!a.act) tip('panel:stationwatch'); b.setAttribute('aria-disabled', 'true');
        const e = a.act ? a.act(opt) : await answerStationAlert(a.st, a.k, opt, o ? o.label : opt); if (e) { AUDIO.play('error'); b.removeAttribute('aria-disabled'); return toast(e); } AUDIO.play('click'); toast(a.act || a.here ? 'Done.' : 'Answer sent. It reaches the station at the next check-in of whoever runs it.'); draw(); });
      sh.querySelectorAll('[data-ibugo]').forEach(b => b.onclick = () => { const n = U[+b.dataset.ibugo]; closeSheet(true); goTo(n.go); });
      sh.querySelectorAll('[data-ibx]').forEach(b => b.onclick = () => { const n = U[+b.dataset.ibx]; if (n.fleet) { HOME.S.fh.newsSt[n.fleet] = 2; draw(); return; } const src = (n.X.S.news || []).find(q => q.id === n.id); if (src) src.gone = 1; if (n.st) saveKept(n.st); draw(); });
    });
    if (seg === 'updates') for (const n of U) { if (n.fleet) { HOME.S.fh.newsSt[n.fleet] = Math.max(1, HOME.S.fh.newsSt[n.fleet] || 0); continue; } const src = (n.X.S.news || []).find(q => q.id === n.id); if (src && !src.read) { src.read = 1; if (n.st) saveKept(n.st); } }
    renderTop(); };
  draw();
}
/* everything under Space that is waiting on the captain (v0.58.1): the tab badge shows while any is left, and clears when they're handled */
/* v0.123: our flights out, and what we can do about them mid-flight */
function seedTargets() {   // seed ships under way, as paths on our clock
  if (window.SIM !== HOME) return []; const out = [];
  for (const id in (HOME.S.localSt || {})) { const x = HOME.S.localSt[id]; if (x.kind !== 'seed') continue; const X = stationEngine(id); if (!X || !X.S.map.trip || X.S.map.trip.stopped) continue; const tr = X.S.map.trip, d = S.t - X.S.t;
    out.push({ kind: 'seed', id, name: x.name, what: 'seed ship to ' + ((SIM_sys(tr.to) || {}).name || 'elsewhere'), path: { a: tr.from, b: tr.to, t0: tr.start + d, t1: tr.end + d } }); }
  return out;
}
function flightsCardHTML() {
  if (!SIM.flightsOut || window.SIM !== HOME) return ''; const L = SIM.flightsOut().map(f => Object.assign(f, { key: f.kind + ':' + f.id })).concat(seedTargets().map(f => Object.assign(f, { key: 'seed:' + f.id }))), mt = S.meets || []; if (!L.length && !mt.length) return '';
  return `<section class="card" id="ourflights"><h3 style="margin:0 0 4px">🚀 Our flights out</h3><ul class="plain">${L.map(f => `<li style="display:block;padding:4px 0;border-bottom:1px solid #ffffff14"><span>${f.kind === 'seed' ? '🌱' : '▲'} <strong>${esc(f.name)}</strong> <span class="muted" style="font-size:.85rem">· ${esc(f.what)}</span></span>
    <div class="row" style="gap:4px;flex-wrap:wrap;margin-top:3px">${f.kind !== 'seed' ? `<button class="btn small" data-fesc="${esc(String(f.id))}">🛡 Send an escort</button>` : ''}<button class="btn small" data-fmeet="${esc(f.key)}">🤝 Meet this flight</button></div></li>`).join('')}
    ${mt.map(m => { const c = S.fleet.find(q => q.id === m.craft); return `<li class="muted" style="font-size:.85rem;padding:3px 0">🤝 The ${esc(c ? c.name : 'craft')}: ${m.state === 'out' ? 'meeting in about ' + Math.max(1, Math.round((m.at - S.t) / 60)) + ' hours' : m.state === 'due' ? 'at the meeting point' : 'heading home, about ' + Math.max(1, Math.round((m.back - S.t) / 60)) + ' hours'}</li>`; }).join('')}</ul></section>`;
}
function openCatchUp(runId) {
  const f = SIM.flightsOut().find(x => x.id === runId); if (!f) return toast('That flight is done.'); tip('panel:meetups'); const cs = SIM.meetCraft().filter(c => (SIM.craftStats(c).defense || 0) + (SIM.craftStats(c).armor || 0) > 0);
  openSheet(`<h2>🛡 Send an escort: the ${esc(f.name)}</h2><p class="muted" style="font-size:.88rem">${esc(f.what)}. Pick an armed craft: it catches up and flies alongside for the rest of the run, or meets it at its stop if it can’t catch it on the way.</p>
    <ul class="plain">${cs.length ? cs.map(c => { const pl = SIM.interceptPlan(c, f.path), w = SIM.catchUpWhy(runId, c.id); return `<li style="display:flex;justify-content:space-between;gap:6px;align-items:center;padding:4px 0"><span><strong>${esc(c.name)}</strong> <span class="muted" style="font-size:.85rem">· ${w ? esc(w) : pl.atDest ? 'meets it at ' + esc((SIM_sys(f.path.b) || {}).name || 'its stop') + ', in about ' + Math.max(1, Math.round((pl.at - S.t) / 60)) + ' hours' : 'catches up in about ' + Math.max(1, Math.round((pl.at - S.t) / 60)) + ' hours'}</span></span>${w ? '' : `<button class="btn small primary" data-cug="${esc(String(c.id))}">Send</button>`}</li>`; }).join('') : '<li class="muted">No armed craft ready with a jump drive.</li>'}</ul>`, sh => {
    sh.querySelectorAll('[data-cug]').forEach(b => b.onclick = () => { const e = SIM.sendEscort(runId, +b.dataset.cug || b.dataset.cug); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('mission_launch'); closeSheet(); renderMain(); }); });
}
function openMeet(key) {
  const [kind, id0] = key.split(':'), id = kind === 'run' ? +id0 : id0, f = kind !== 'seed' ? SIM.flightsOut().find(x => x.id === id && x.kind === kind) : seedTargets().find(x => x.id === id); if (!f) return toast('That flight is done.'); tip('panel:meetups');
  const cs = SIM.meetCraft(), r = kind === 'run' ? (S.runs || []).find(x => x.id === id) : null, fr = kind === 'freight' ? SIM.flightObj(id) : null, X = kind === 'seed' ? stationEngine(id) : null, M = UI.meet = UI.meet && UI.meet.key === key ? UI.meet : { key, craft: cs[0] ? cs[0].id : null, give: { res: {}, people: [] }, take: { res: {}, people: [] } };
  const hold = r ? (r.leg === 'out' ? r.cargo || {} : r.got || {}) : fr ? fr.cargo || {} : X ? X.S.res : {}, theirs = r ? (r.people || []).map(pid => S.people[pid]).filter(Boolean) : X ? X.S.order.map(pid => X.S.people[pid]).filter(p => p && p.state === 'active' && !p.isCaptain) : [];
  const draw = () => { const target = kind !== 'seed' ? { kind, id } : { kind, id, path: f.path }, o = { target, craft: M.craft, give: M.give, take: M.take }, why = cs.length ? SIM.meetWhy(o) : 'No craft with a jump drive is ready.', c = cs.find(q => q.id === M.craft), pl = c ? SIM.interceptPlan(c, f.path) : null;
    const aw = S.order.map(pid => S.people[pid]).filter(p => p && p.state === 'active' && !p.isCaptain), RK = ['food', 'water', 'metals', 'parts', 'medicine', 'fuel'];
    openSheet(`<h2>🤝 Meet the ${esc(f.name)}</h2><p class="muted" style="font-size:.88rem">${esc(f.what)}. A craft flies out, meets it, swaps what you pick, and comes home; the flight carries on.</p>
      <label class="field fsel"><span>Who goes</span><select id="mtc">${cs.map(q => `<option value="${esc(String(q.id))}"${q.id === M.craft ? ' selected' : ''}>${esc(q.name)} · ${SIM.craftStats(q).cargo} cargo, ${SIM.craftStats(q).seats} seats</option>`).join('')}</select></label>
      ${pl ? `<p role="status" style="font-size:.9rem">${pl.atDest ? 'It can’t catch it on the way: they meet at ' + esc((SIM_sys(f.path.b) || {}).name || 'its stop') : 'They meet between the stars'} in about <strong>${Math.max(1, Math.round((pl.at - S.t) / 60))} hours</strong>; home about ${Math.max(1, Math.round((pl.back - S.t) / 60))} hours from now.</p>` : ''}
      <fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Send across</strong> <span class="muted" style="font-size:.82rem">(from our stores)</span></legend><div class="row" style="flex-wrap:wrap;gap:6px">${RK.map(k => `<label class="field" style="width:96px"><span>${k} <span class="muted">(${Math.floor(S.res[k] || 0)})</span></span><input type="number" min="0" data-mtg="${k}" value="${M.give.res[k] || 0}" inputmode="numeric"></label>`).join('')}</div>
        ${kind !== 'freight' ? `<details><summary>People to send (${M.give.people.length})</summary>${pkReg({ key: 'meetgive', attr: 'mtgp', people: aw, picked: M.give.people, cols: personCols(), sortDefault: 'name', onPick: ids => { M.give.people = ids; setTimeout(draw, 0); }, redraw: () => setTimeout(draw, 0) })}</details>` : ''}</fieldset>
      <fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Bring back</strong> <span class="muted" style="font-size:.82rem">(from what it carries)</span></legend><div class="row" style="flex-wrap:wrap;gap:6px">${Object.keys(hold).filter(k => (hold[k] || 0) >= 1 && k !== 'air').slice(0, 10).map(k => `<label class="field" style="width:96px"><span>${k} <span class="muted">(${Math.floor(hold[k])})</span></span><input type="number" min="0" data-mtt="${k}" value="${M.take.res[k] || 0}" inputmode="numeric"></label>`).join('') || '<span class="muted" style="font-size:.85rem">Nothing aboard to bring back.</span>'}</div>
        ${theirs.length ? `<details><summary>People to bring back (${M.take.people.length})</summary>${pkReg({ key: 'meettake', attr: 'mttp', people: theirs, picked: M.take.people, cols: personCols(), sortDefault: 'name', onPick: ids => { M.take.people = ids; setTimeout(draw, 0); }, redraw: () => setTimeout(draw, 0) })}</details>` : ''}</fieldset>
      ${why ? `<p class="warn" role="alert" style="font-size:.9rem">${esc(why)}</p>` : ''}
      <div class="row"><button class="btn primary" id="mtgo"${why ? ' aria-disabled="true"' : ''}>🤝 Send it</button><button class="btn" id="mtx">Not now</button></div>`, sh => {
      sh.querySelector('#mtx').onclick = () => closeSheet(); const sc = sh.querySelector('#mtc'); if (sc) sc.onchange = () => { M.craft = +sc.value || sc.value; setTimeout(draw, 0); };
      const num = (sel, obj, key) => sh.querySelectorAll(sel).forEach(i => i.onchange = () => { const n = Math.max(0, +i.value || 0); if (n) obj[i.dataset[key]] = n; else delete obj[i.dataset[key]]; setTimeout(draw, 0); });
      num('[data-mtg]', M.give.res, 'mtg'); num('[data-mtt]', M.take.res, 'mtt');
      sh.querySelectorAll('[data-mtgp]').forEach(x => x.onchange = () => { const v = x.dataset.mtgp; M.give.people = x.checked ? M.give.people.concat([v]) : M.give.people.filter(y => y !== v); setTimeout(draw, 0); });
      sh.querySelectorAll('[data-mttp]').forEach(x => x.onchange = () => { const v = x.dataset.mttp; M.take.people = x.checked ? M.take.people.concat([v]) : M.take.people.filter(y => y !== v); setTimeout(draw, 0); });
      sh.querySelector('#mtgo').onclick = () => { if (SIM.meetWhy(o)) return; const e = SIM.planMeet(o); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('mission_launch'); UI.meet = null; closeSheet(); renderMain(); };
    }); };
  draw();
}
let BKSEND = false;
async function bookingsTick() {   // v0.124: shuttle passengers to a fleet station move in through the usual crew transfer
  if (BKSEND || window.SIM !== HOME) return; const due = (HOME.S.bookings || []).filter(b => b.st && b.due); if (!due.length) return; BKSEND = true;
  try { for (const b of due) { const st = stationList().find(x => x.id === b.st); for (const id of b.people) { const p = HOME.S.people[id]; if (p) delete p.booked; }
    const e = st ? await fleetSendCrewStation(b.people, st) : 'that station isn’t on our charts'; HOME.bookingDone(b.id, !e, e); if (!e) HOME.S.log.push({ t: HOME.S.t, text: '🚌 The shuttle landed ' + b.people.length + ' passenger' + (b.people.length > 1 ? 's' : '') + ' at ' + b.stName + '. They live there now.', kind: 'good' }); } }
  finally { BKSEND = false; }
}
function meetsTick() {   // meetings with seed ships: the seed ship's game hands things across when our craft gets there
  if (window.SIM !== HOME && !atHelm()) return; for (const m of (HOME.S.meets || []).filter(x => x.state === 'due' && x.target.kind === 'seed')) { const X = stationEngine(m.target.id), x = (HOME.S.localSt || {})[m.target.id];
    let ok = false; if (X && x) { const tr = X.S.map.trip, P0 = tr ? X.tripPoint() : X.sysOf(X.S.map.here); ok = !!P0 && Math.hypot(P0.x - m.x, P0.y - m.y) < 4; }
    if (ok) { X.seedTakeAboard(HOME.meetPack(m)); const back = X.seedHandBack(m.take); HOME.meetDone(m.id, true, back); storeStation(m.target.id, X, false).catch(() => {}); } else HOME.meetDone(m.id, false); }
}
function findsHTML() {   // v0.120: deep-space finds near us
  const L = (S.finds || []).filter(f => f.state === 'open' || f.state === 'work'); if (!L.length) return ''; tip('panel:finds');
  return `<div id="finds" style="margin-top:8px"><h4 style="margin:4px 0">📡 Sensors</h4><ul class="plain">${L.map(f => { const K = SIM.findKind(f), o = f.state === 'open' ? SIM.findOptions(f.id) : null;
    return `<li style="display:block;padding:4px 0;border-bottom:1px solid #ffffff14"><span>${esc(K.label.replace(/^./, c => c.toUpperCase()))} <span class="muted" style="font-size:.82rem">· ${f.state === 'work' ? 'being worked, about ' + Math.max(1, Math.ceil((f.done - S.t) / 60)) + ' hours' : 'drifts out of range in about ' + Math.max(1, Math.ceil((f.until - S.t) / SIM.DAY)) + ' days'}</span></span>
      ${o ? `<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${o.craft.map(c => `<button class="btn small" data-fdgo="${esc(f.id)}|${esc(c.id)}">🚀 Send the ${esc(c.name)}</button>`).join('')}${o.gale ? `<button class="btn small" data-fdgo="${esc(f.id)}|gale">⛵ Bring the ship alongside</button>` : ''}<button class="btn small" data-fdgo="${esc(f.id)}|ignore">Ignore it</button></div>${!o.craft.length ? '<p class="muted" style="font-size:.82rem;margin:2px 0">No craft ready to send.' + (o.galeWhy ? ' Ship alongside: ' + esc(o.galeWhy) : '') + '</p>' : ''}` : ''}</li>`; }).join('')}</ul></div>`;
}
function spaceAttention(withUnder) {
  const out = [];
  if ((S.finds || []).some(f => f.state === 'open')) out.push({ seg: 'map', text: '📡 Sensors found something drifting nearby', focus: '#finds' });
  for (const x of S.missions) if (x.waiting) out.push({ seg: 'missions', kind: 'mission', text: '📻 The ' + esc((D.missions.find(d => d.id === x.type) || {}).label || 'away') + ' team needs a decision' });
  if (S.encounter) out.push({ seg: 'peoples', kind: 'encounter', text: '👽 An encounter is waiting for your answer' });
  if (S.razePending) out.push({ seg: 'factions', focus: '#razecard', text: '🔥 Decide what happens to the people' });
  if (S.landPending) out.push({ seg: 'factions', focus: '#landcard', text: '🏞 Decide about the people on our new land' });
  if (S.company && S.company.pending) out.push({ seg: 'factions', focus: '#cocard', text: '🏢 ' + esc(S.company.name) + ' needs a decision' });
  for (const t of (S.threats || [])) out.push({ seg: 'factions', focus: '#threats', text: esc(t.text.replace(/: Space → Factions\.?$/, '')) });   // v0.143
  for (const x of S.friendsHere || []) out.push({ seg: 'comms', focus: '#nearby', text: '📻 ' + esc(x.text) });
  const soOn = id => (S.sorties || []).find(x => x.target === id && x.state !== 'done'), soW = so => so ? (so.state === 'out' && so.arr > S.t ? 'help is on the way, there in about ' + Math.max(1, Math.round((so.arr - S.t) / 60)) + ' hours' : 'our people are there now') : '';   // v0.167: answered calls go under Under way
  for (const d of (S.distress || []).filter(d => S.t < d.until)) { const so = soOn(d.id); out.push({ seg: 'comms', focus: '#distress', kind: 'distress', under: so ? soW(so) : '', text: '🆘 Raiders are attacking the ' + esc(d.name.replace(/^the /, '')) }); }
  for (const w of (S.wrecks || []).filter(w => S.t < w.until)) { const so = soOn(w.id); out.push({ seg: 'comms', focus: '#distress', kind: 'wreck', under: so ? soW(so) : '', text: '✖ Survivors in the wreck of the ' + esc(w.name.replace(/^the /, '')) }); }
  if ((S.rescued || []).length) out.push({ seg: 'comms', focus: '#distress', text: '🛟 ' + S.rescued.length + ' rescued ' + (S.rescued.length > 1 ? 'people wait' : 'person waits') + ' for your decision' });
  for (const z of SIM.prizesHere()) if (!z.seen) out.push({ seg: 'missions', text: '✖ A disabled ship, the ' + esc(z.name) + ', is drifting nearby' });
  for (const c of S.colonies || []) { if (c.indep) continue;
    if (c.request) out.push({ seg: 'colonies', colony: c.id, under: c.request.coming ? 'supplies are on the way' : '', text: '🏘 ' + esc(c.name) + ' asks for ' + c.request.n + ' ' + esc(c.request.res) });
    if (c.proposal) out.push({ seg: 'colonies', colony: c.id, text: '🏘 ' + esc(c.name) + '’s governor proposes a ' + esc((D.colonies.buildings.find(b => b.id === c.proposal.type) || {}).label || 'building').toLowerCase() }); }
  if (FLON() && S.fh && S.fh.joined) for (const x of S.fh.inbox || []) out.push({ seg: 'comms', text: (x.kind === 'crew' ? '🧑‍🚀 Crew from the ' : '🎁 A gift from the ') + esc(x.fromName) + (x.kind === 'crew' ? ' want to come aboard' : '') });
  for (const g of S.captives || []) { const c = (S.colonies || []).find(q => q.id === g.colony); out.push({ seg: 'colonies', colony: g.colony, text: '⛓ ' + g.people.length + ' from ' + esc(c ? c.name : 'a colony') + ' held by raiders' }); }
  if (SIM.leaseReqs) for (const r of SIM.leaseReqs().filter(r => /^col:/.test(r.place))) out.push({ seg: 'colonies', colony: r.place.slice(4), focus: '#colreqs', text: '⛏ ' + esc(r.text) });
  const cn = id => ((S.fleet || []).find(q => q.id === id) || {}).name || 'a craft';
  for (const rt of S.routes || []) if (rt.hold) out.push({ seg: 'missions', focus: `[data-rthold="${rt.id}"]`, text: '🚀 The ' + esc(cn(rt.craft)) + '’s supply route is waiting: ' + esc(rt.hold.what.join('; ')) });
  for (const rt of S.froutes || []) if (rt.hold) out.push({ seg: 'colonies', colony: rt.from, focus: `[data-rthold="${rt.id}"]`, text: '📦 The ' + esc(cn(rt.craft)) + '’s freight schedule is waiting: ' + esc(rt.hold.what.join('; ')) });
  if (window.SIM === HOME) for (const { x, X } of keptStations()) for (const r of X.leaseReqs ? X.leaseReqs() : []) out.push({ seg: 'comms', focus: `[data-streqs="${x.id}"]`, text: '🛰 ' + esc(x.name) + ': ' + esc(r.text) });
  try { for (const q of fleetStReqs()) if (!q.sent) out.push({ seg: 'comms', focus: `[data-fstreqs="${q.st}"]`, text: '🛰 ' + esc(q.name) + ': ' + esc(q.r.text) }); } catch (e) {}
  return withUnder ? out : out.filter(a => !a.under);
}
function viewSpace(m) {
  const seg = UI.spaceSeg || 'map';
  if (seg === 'missions') for (const z of SIM.prizesHere()) z.seen = true;   // you've seen the prize: it stops nagging, but stays until it drifts off
  const att = spaceAttention(), segHas = k => att.some(a => a.seg === k);
  const segs = [['map', 'Star map'], ['missions', 'Missions'], ['codex', 'Codex'], ['peoples', 'Peoples'], ...(FACON() ? [['factions', 'Factions']] : []), ...(TRADEON() ? [['market', 'Market']] : []), ['colonies', 'Colonies' + ((S.colonies || []).length && !segHas('colonies') ? ' (' + S.colonies.length + ')' : '')], ...(FLON() || trafficOn() ? [['comms', 'Comms' + (FLON() && S.fh && S.fh.inbox && S.fh.inbox.length && !segHas('comms') ? ' (' + S.fh.inbox.length + ')' : '')]] : [])], attH = `   ${att.length ? `<section class="card" style="border-color:#e0a03a;padding:8px;margin-bottom:8px"><h3 style="margin:0 0 4px;font-size:1rem">Needs you (${att.length})</h3><ul class="plain">${att.map((a, i) => `<li><span>${a.text}</span><button class="btn small" data-attn="${i}">Go</button></li>`).join('')}</ul></section>` : ''}`;
  if (isWide()) {   // v0.94.1: the Space sections as a list on the left, grouped like the mockup
    const sub = { map: 'systems, travel, relays', missions: 'missions, requests, trails', colonies: 'colonies, freight, markets', peoples: 'peoples we know', factions: 'who runs what, your standing', market: 'prices across the galaxy', codex: 'species and discoveries', comms: 'fleet, mail, stations' };
    const grp = { map: 'Star map', missions: 'Operations', colonies: 'Settlements', peoples: 'Contacts', factions: 'Contacts', market: 'Contacts', codex: 'Contacts', comms: 'Comms' }; let last = '';
    const ORD = ['map', 'missions', 'colonies', 'peoples', 'factions', 'market', 'codex', 'comms']; setSides(`<nav aria-label="Space" class="snav">${segs.slice().sort((a, c) => ORD.indexOf(a[0]) - ORD.indexOf(c[0])).map(([k, l]) => { const g = grp[k], head = g !== last && (g === 'Contacts') ? `<h3 class="wtitle" style="margin:10px 0 4px">CONTACTS</h3>` : ''; last = g; return head + `<button class="snavb" data-msub="${k}" aria-current="${seg === k ? 'page' : 'false'}"><span><strong>${k === 'missions' ? 'Operations' : k === 'colonies' ? 'Settlements' : l.replace(/ \(\d+\)$/, '')}</strong><span class="muted" style="display:block;font-size:.8rem;font-weight:400">${sub[k] || ''}</span></span>${segHas(k) ? '<span class="badge" aria-label="needs you">!</span>' : (l.match(/\((\d+)\)$/) ? '<span class="badge">' + l.match(/\((\d+)\)$/)[1] + '</span>' : '')}</button>`; }).join('')}</nav>${attH}`, '');
    m.innerHTML = '<div id="spacebody"></div>';
  } else m.innerHTML = `<div class="pal" role="tablist" aria-label="Space" style="margin-bottom:8px">${segs.map(([k, l]) => `<button role="tab" aria-selected="${seg === k}" aria-pressed="${seg === k}" data-msub="${k}">${l}${segHas(k) ? ' <span class="badge" aria-label="needs you">!</span>' : ''}</button>`).join('')}</div>
   ${att.length ? `<section class="card" style="border-color:#e0a03a;padding:8px;margin-bottom:8px"><h3 style="margin:0 0 4px;font-size:1rem">Needs you (${att.length})</h3><ul class="plain">${att.map((a, i) => `<li><span>${a.text}</span><button class="btn small" data-attn="${i}">Go</button></li>`).join('')}</ul></section>` : ''}<div id="spacebody"></div>`;
  app.querySelectorAll('[data-attn]').forEach(b => b.onclick = () => { const a = att[+b.dataset.attn]; AUDIO.play('click'); goTo({ tab: 'missions', sub: a.seg, colony: a.colony, focus: a.focus || `[data-msub="${a.seg}"]` }); });
  app.querySelectorAll('[data-msub]').forEach(b => b.onclick = () => { UI.spaceSeg = b.dataset.msub; AUDIO.play('click'); renderMain(); focusSel(`[data-msub="${UI.spaceSeg}"]`); });
  const body = $('#spacebody');
  if (seg === 'missions') viewMissions(body); else if (seg === 'codex') viewCodex(body); else if (seg === 'peoples') viewPeoples(body); else if (seg === 'factions') viewFactions(body); else if (seg === 'market') viewMarketScreen(body); else if (seg === 'colonies') viewColonies(body); else if (seg === 'comms' && (FLON() || trafficOn())) viewComms(body); else viewMap(body);
  spaceSides(seg, body);
}
function wideAfter(m) {   // v0.94.1: move filters, stories and the paper into the side columns on wide screens
  if (!isWide()) return; const L = $('#wl'), R = $('#wr'); if (!L || !R) return;
  const moveTo = (col, sel, root) => { const el = (root || m).querySelector(sel); if (el) col.appendChild(el); return el; };
  if (UI.tab === 'crew' && (UI.crewSeg || 'people') === 'people') { L.insertAdjacentHTML('beforeend', '<h3 class="wtitle">FIND PEOPLE</h3>'); moveTo(L, '.qstrip'); moveTo(L, '.finder'); const lg = moveTo(L, 'details.legend'); if (lg && UI.legOpen) lg.open = true; if (lg) lg.ontoggle = () => { UI.legOpen = lg.open; }; }
  if (UI.tab === 'manifest') { L.insertAdjacentHTML('beforeend', '<h3 class="wtitle">FIND SLEEPERS</h3>'); moveTo(L, '[role="group"][aria-label="Filter"]'); m.querySelectorAll(':scope > p.muted').forEach(p => L.appendChild(p)); moveTo(L, '.finder'); }
  if (UI.tab === 'log' && (UI.logSeg || 'log') === 'log') {
    const fmt = t => 'Day ' + (Math.floor(t / SIM.DAY) + 1) + ' ' + String(Math.floor(t % SIM.DAY / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'), st = (S.stories || []).slice().reverse().slice(0, 60);
    const nl = (text, ids) => { let h = esc(text); for (const id of ids || []) { const q = S.people[id]; if (q) h = h.split(esc(nameFor(q))).join(`<button class="linkish" data-person="${id}">${esc(nameFor(q))}</button>`); } return h; };
    L.innerHTML = `<h3 class="wtitle">CREW STORIES</h3>${st.length ? `<ul class="log">${st.map(e => `<li class="${e.kind === 'tension' ? 'bad' : 'good'}"><span class="muted" style="font-size:.8rem">${fmt(e.t)}</span> <span aria-hidden="true">${e.kind === 'tension' ? '⚡' : '♥'}</span><br>${nl(e.text, e.ids)}</li>`).join('')}</ul>` : '<p class="muted">Nothing yet. Stories start once a few people share rooms.</p>'}`;
    R.innerHTML = `<h3 class="wtitle">THE DAILY GALE</h3><div class="wpaper">${paperHTML()}</div>`;
    for (const c of [L, R]) c.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
    R.querySelectorAll('[data-issue]').forEach(b => b.onclick = () => { UI.paperIssue = +b.dataset.issue; renderMain(); });
  }
}
function spaceSides(seg, body) {   // v0.94.1: wide screens put details and our craft in the right column
  if (!newLayout()) return;
  if (seg === 'missions') collapsify(body, 'mis');
  if (!isWide()) return; const R = $('#wr'); if (!R) return; const move = sel => { const el = body.querySelector(sel); if (el) R.appendChild(el); };
  if (seg === 'map') move('#syspanel');
  else if (seg === 'missions') { R.insertAdjacentHTML('beforeend', craftCardHTML() + runsHTML()); wireRuns(R); R.querySelectorAll('[data-crgo]').forEach(b => b.onclick = () => { UI.tab = 'ship'; B().view = 'fleet'; renderGame(); }); }
  else if (seg === 'colonies') { move('#colfreight'); move('#colbiz'); }
}
function craftCardHTML() {
  const fl = S.fleet || []; return `<details class="card" open><summary><strong>Our craft (${fl.length})</strong></summary>${fl.length ? `<ul class="plain" style="margin-top:6px">${fl.map(c => `<li style="display:block;margin:4px 0"><strong>${esc(c.name)}</strong> <span class="muted" style="font-size:.85rem">${esc((D.craft.classes.find(q => q.id === c.cls) || { label: '' }).label)}</span><br><span style="font-size:.85rem" class="${SIM.craftOut(c) ? 'warn' : 'ok'}">${SIM.craftOut(c) ? '◆ ' : '● '}${esc(craftStatus(c))}</span></li>`).join('')}</ul>` : '<p class="muted" style="margin:4px 0">No craft yet.</p>'}<button class="btn small" data-crgo>Shipyard and fleet…</button></details>`;
}
const STARSHAPE = {
  circle: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`,
  star: (x, y, r) => `<polygon points="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.5 : r * 1.3; return (x + Math.cos(a) * q).toFixed(2) + ',' + (y + Math.sin(a) * q).toFixed(2); }).join(' ')}"/>`,
  diamond: (x, y, r) => `<polygon points="${x},${y - r * 1.3} ${x + r},${y} ${x},${y + r * 1.3} ${x - r},${y}"/>`,
  burst: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.1}"/>` + [0, 1, 2, 3].map(i => { const a = i * Math.PI / 4; return `<line x1="${x - Math.cos(a) * r * 1.9}" y1="${y - Math.sin(a) * r * 1.9}" x2="${x + Math.cos(a) * r * 1.9}" y2="${y + Math.sin(a) * r * 1.9}" stroke-width="0.35"/>`; }).join(''),
  double: (x, y, r) => `<circle cx="${x - r * 0.6}" cy="${y}" r="${r * 0.75}"/><circle cx="${x + r * 0.7}" cy="${y}" r="${r * 0.55}"/>`,
  ring: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke-width="0.6"/>`,
};
function planetClass(p) { return p.biome === 'gas_giant' ? 'gas giant' : p.biome === 'ice' ? 'icy world' : 'rocky world'; }
function planetLine(p) {
  if (p.scan < 1) return p.size + ' ' + planetClass(p) + ' · not scanned';
  const b = D.planets.biomes.find(x => x.id === p.biome);
  const life = p.scan >= 2 ? SIM.faunaOf(p) : null;
  const ppl = p.people && S.peoples[p.people] && S.peoples[p.people].contact >= 1 ? ' · people: ' + D.peoples.peoples.find(x => x.id === p.people).name : '';
  return (ppl ? '' : '') + b.label + ppl + ' · ' + p.size + ' · ' + p.gravity + ' gravity · ' + p.atmosphere + ' air · ' + (b.exposure || 'no') + ' exposure · likely: ' + Object.keys(b.resources).join(', ') + (life ? ' · life: ' + (life.length ? life.length + ' species, ' + life.filter(x => x.known >= 1).length + ' seen' : 'none found') : '');
}
/* ---------- creatures: drawn from their body plan (shape, limbs, extras, eyes, colors) ---------- */
/* a person's picture: humans get a face; crew from other peoples are drawn with their own body, tinted by any body changes */
let glLostAt = 0;
document.addEventListener('webglcontextlost', e => { if (e.target && e.target.isConnected && Date.now() - glLostAt > 5000) glLostAt = Date.now(), setTimeout(() => { if (typeof renderMain === 'function') renderMain(); }, 300); }, true);
function pic(p, size, dead) {
  if (!(SIM.isAlien(p) && !SIM.humanBody(p))) return portrait(p.look, size, dead === undefined ? p.state === 'dead' : dead, mutMap(p));
  const P0 = D.peoples.peoples.find(x => x.id === p.species), ms = SIM.mutations(p), ML = ms.length && D.mutationLooks.types[ms[0].m.type];
  const svg = creatureSVG({ look: P0.look, hues: [P0.hues[0], ML ? ML.glow : P0.hues[1]], size: 2, known: 3, desc: nameFor(p) }, size);
  return `<span class="portrait alienpic" role="img" aria-label="${esc(nameFor(p) + ', one of ' + P0.name + (ms.length ? ', with body changes' : ''))}" style="display:inline-block${p.state === 'dead' ? ';opacity:.5;filter:grayscale(1)' : ''}">${svg}</span>`;
}
function creatureSVG(sp, size) {
  const L = sp.look, c1 = esc(sp.hues[0]), c2 = esc(sp.hues[1]), s = size || 80, unk = sp.known < 1;
  if (unk) return `<svg viewBox="0 0 80 60" width="${s}" height="${s * 0.75}" aria-hidden="true"><rect width="80" height="60" rx="6" fill="#0b1120"/><text x="40" y="38" text-anchor="middle" font-size="22" fill="#6d6253">?</text></svg>`;
  const sc = 0.7 + sp.size * 0.08, B = { round: [40, 32, 18, 13], long: [40, 32, 24, 10], flat: [40, 36, 22, 7], tall: [40, 28, 12, 17], blob: [40, 33, 17, 14], serpent: [40, 32, 26, 6] }[L.body] || [40, 32, 18, 12];
  const [cx, cy, rx, ry] = B, hx = cx + rx * 0.85, hy = cy - ry * 0.4, ex = L.extras || [];
  let back = '', front = '';
  // limbs
  if (L.limbs === 'legs' && L.n) { const n = L.n, span = rx * 1.6; for (let i = 0; i < n; i++) { const x = cx - span / 2 + (n > 1 ? span * i / (n - 1) : span / 2), fr = i % 2; { const lg = `<path d="M${x} ${cy + ry * 0.6} L${x + (fr ? 3 : -3)} ${cy + ry + 9}" stroke="${fr ? c1 : '#2a2a2a'}" stroke-width="2.4" stroke-linecap="round"/>`; if (fr) front += lg; else back += lg; } } }
  if (L.limbs === 'tentacles') for (let i = 0; i < Math.max(3, L.n); i++) { const x = cx - rx * 0.7 + i * (rx * 1.4 / Math.max(2, L.n - 1)); front += `<path d="M${x} ${cy + ry * 0.7} q ${i % 2 ? 4 : -4} 6 0 12 q ${i % 2 ? -4 : 4} 4 0 8" stroke="${c1}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`; }
  if (L.limbs === 'fins') { back += `<path d="M${cx - rx} ${cy} L${cx - rx - 10} ${cy - 8} L${cx - rx - 10} ${cy + 8}Z" fill="${c2}" opacity=".85"/>`; front += `<path d="M${cx - 4} ${cy + ry * 0.6} l -8 8 l 12 -3Z" fill="${c2}"/>`; }
  if (L.limbs === 'wings') back += `<path d="M${cx - 6} ${cy - ry * 0.5} Q ${cx - 22} ${cy - ry - 18} ${cx - 30} ${cy - 4} Q ${cx - 16} ${cy - 6} ${cx - 4} ${cy}Z" fill="${c2}" opacity=".8"/><path d="M${cx + 2} ${cy - ry * 0.5} Q ${cx - 4} ${cy - ry - 22} ${cx - 16} ${cy - ry - 6} Z" fill="${c2}" opacity=".6"/>`;
  // body
  let body = L.body === 'serpent' ? `<path d="M${cx - rx} ${cy + 4} Q ${cx - rx / 2} ${cy - 10} ${cx} ${cy} T ${cx + rx} ${cy - 4}" stroke="${c1}" stroke-width="${ry * 1.6}" fill="none" stroke-linecap="round"/>`
    : L.body === 'blob' ? `<path d="M${cx - rx} ${cy + ry * 0.6} Q ${cx - rx} ${cy - ry} ${cx} ${cy - ry} Q ${cx + rx} ${cy - ry} ${cx + rx} ${cy + ry * 0.6} Q ${cx} ${cy + ry * 1.1} ${cx - rx} ${cy + ry * 0.6}Z" fill="${c1}" stroke="#06070a" stroke-width="1.2"/>`
    : `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c1}" stroke="#06070a" stroke-width="1.2"/>`;
  if (ex.includes('shell')) body += `<path d="M${cx - rx} ${cy} Q ${cx} ${cy - ry * 2.2} ${cx + rx} ${cy}Z" fill="${c2}" opacity=".85" stroke="#06070a" stroke-width="1"/><path d="M${cx - rx * 0.5} ${cy - ry * 0.9} L${cx - rx * 0.4} ${cy} M${cx} ${cy - ry * 1.1} L${cx} ${cy} M${cx + rx * 0.5} ${cy - ry * 0.9} L${cx + rx * 0.4} ${cy}" stroke="#06070a" stroke-width=".8"/>`;
  if (ex.includes('plates')) body += `<path d="M${cx - rx * 0.6} ${cy - ry * 0.7} v ${ry * 1.4} M${cx} ${cy - ry} v ${ry * 2} M${cx + rx * 0.6} ${cy - ry * 0.7} v ${ry * 1.4}" stroke="#06070a" stroke-width=".8" opacity=".6"/>`;
  if (ex.includes('spikes')) for (let i = 0; i < 4; i++) { const x = cx - rx * 0.6 + i * rx * 0.4; body += `<path d="M${x - 2} ${cy - ry * 0.8} L${x} ${cy - ry - 7} L${x + 2} ${cy - ry * 0.8}Z" fill="${c2}"/>`; }
  if (ex.includes('sail')) body += `<path d="M${cx - rx * 0.6} ${cy - ry * 0.8} Q ${cx} ${cy - ry - 16} ${cx + rx * 0.4} ${cy - ry * 0.8}Z" fill="${c2}" opacity=".85"/>`;
  if (ex.includes('crystals')) body += `<path d="M${cx - 8} ${cy - ry} l3 -10 l3 10Z M${cx} ${cy - ry - 1} l3 -13 l3 13Z M${cx + 8} ${cy - ry} l2 -8 l3 8Z" fill="${c2}" stroke="#06070a" stroke-width=".6"/>`;
  if (ex.includes('glow')) body += `<circle cx="${cx - rx * 0.4}" cy="${cy}" r="2" fill="${c2}"/><circle cx="${cx + rx * 0.1}" cy="${cy + ry * 0.3}" r="1.6" fill="${c2}"/><circle cx="${cx - rx * 0.1}" cy="${cy - ry * 0.3}" r="1.4" fill="${c2}"/>`;
  // head and face
  let head = L.body === 'serpent' || L.body === 'blob' || L.body === 'flat' ? '' : `<circle cx="${hx}" cy="${hy}" r="${Math.max(5, ry * 0.6)}" fill="${c1}" stroke="#06070a" stroke-width="1.2"/>`;
  const fx = L.body === 'serpent' ? cx + rx : head ? hx : cx + rx * 0.5, fy = L.body === 'serpent' ? cy - 4 : head ? hy : cy - ry * 0.3;
  for (let i = 0; i < (L.eyes || 0); i++) head += `<circle cx="${fx - 1 + (i % 2) * 3}" cy="${fy - 2 + Math.floor(i / 2) * 2.6}" r="1.2" fill="${ex.includes('glow') ? c2 : '#06070a'}"/>`;
  if (ex.includes('antennae')) head += `<path d="M${fx} ${fy - 4} l -4 -9 M${fx + 2} ${fy - 4} l 5 -8" stroke="#06070a" stroke-width="1"/><circle cx="${fx - 4}" cy="${fy - 13}" r="1.4" fill="${c2}"/><circle cx="${fx + 7}" cy="${fy - 12}" r="1.4" fill="${c2}"/>`;
  if (ex.includes('horns')) head += `<path d="M${fx - 2} ${fy - 4} q -2 -8 -7 -9 M${fx + 3} ${fy - 4} q 2 -8 6 -9" stroke="${c2}" stroke-width="2" fill="none"/>`;
  if (ex.includes('frills')) head += `<path d="M${fx - 6} ${fy} l -5 -6 l 2 8 l -5 2Z" fill="${c2}" opacity=".85"/>`;
  if (ex.includes('claws_front')) front += `<path d="M${cx + rx * 0.8} ${cy + ry * 0.4} l 8 4 l -4 -1 l 3 4" stroke="${c2}" stroke-width="1.8" fill="none"/>`;
  const desc = sp.desc || describeCreature(sp);
  return `<svg viewBox="0 0 80 60" width="${s}" height="${s * 0.75}" role="img" aria-label="${esc(desc)}"><rect width="80" height="60" rx="6" fill="#0b1120"/><g transform="translate(${40 - 40 * sc} ${30 - 30 * sc}) scale(${sc})">${back}${body}${front}${head}</g></svg>`;
}
function describeCreature(sp) {
  if (sp.known < 1) return 'An unknown lifeform.';
  const f = D.fauna.families.find(x => x.id === sp.family) || { class: sp.cls || 'furred', move: 'lives here now' }, L = sp.look;
  const limbs = L.limbs === 'legs' ? L.n + ' legs' : L.limbs === 'tentacles' ? L.n + ' tentacles' : L.limbs === 'fins' ? 'fins' : L.limbs === 'wings' ? 'wings' : 'no limbs';
  const ex = (L.extras || []).map(e => ({ shell: 'a shell', plates: 'plating', spikes: 'spikes', sail: 'a back sail', crystals: 'crystal growths', glow: 'glowing spots', antennae: 'antennae', horns: 'horns', frills: 'frills', claws_front: 'big front claws' })[e]).filter(Boolean);
  return `A ${D.fauna.sizeWords[sp.size]} ${D.fauna.classes[f.class]} with ${limbs}${L.eyes ? ', ' + L.eyes + ' eye' + (L.eyes > 1 ? 's' : '') : ''}${ex.length ? ', ' + ex.join(', ') : ''}. It ${f.move}.`;
}
function speciesInfo(sp) {
  const f = D.fauna.families.find(x => x.id === sp.family) || { diet: 'what it finds', uses: sp.uses || [], class: sp.cls || '' }, out = [describeCreature(sp)];
  if (sp.introduced) out.push('Brought here by your crew.');
  if (sp.known >= 2) out.push('Diet: ' + f.diet + '. Temper: ' + D.fauna.temperWords[sp.temper] + '. Hardiness ' + sp.hardiness + ' of 5.');
  if (sp.known >= 3) out.push('Good for: ' + f.uses.map(u => D.fauna.useWords[u]).join(', ') + '. Tamability ' + Math.round(sp.tame * 100) + '%. Breeding rate ' + sp.fertility + ' of 5, smarts ' + sp.smarts + ' of 5. Class: ' + f.class + ' (breeds freely with its own family, sometimes with other ' + f.class + ' animals).');
  return out;
}
/* ---------- the peoples ---------- */
function consequences(kind, who, onYes) {
  const I = D.peoples.intervention[kind];
  openSheet(`<h2>${esc(I.title)}${who ? ': ' + esc(who) : ''}</h2><p><strong>What changes.</strong> ${esc(I.changes)}</p><h3>Risks</h3><ul>${I.risks.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p class="muted"><strong>CAM:</strong> ${esc(I.cam)}</p>
    <div class="row"><button class="btn primary" id="cqyes">Do it</button><button class="btn" id="cqno">Not now</button></div>`, sh => { sh.querySelector('#cqyes').onclick = () => { closeSheet(); onYes(); }; sh.querySelector('#cqno').onclick = () => closeSheet(); });
}
function viewPeoples(m) {
  const known = D.peoples.peoples.filter(p => S.peoples[p.id] && S.peoples[p.id].contact >= 1), enc = S.encounter;
  const att = a => { const w = SIM.attWord(a); return `<span class="${a <= -10 ? 'bad' : a >= 15 ? 'ok' : 'warn'}">${w}</span> (${Math.round(a)})`; };
  m.innerHTML = `${enc ? `<section class="card" style="border-color:#c8402a"><h3 style="margin:0 0 4px">▲ A Poignant ship is hailing us</h3><p style="margin:0 0 6px">${esc(D.peoples.poignant.hail)}</p><div class="row">${SIM.encounterOptions().map(o => `<button class="btn small${o.safe ? '' : ' primary'}" data-enc="${o.id}">${esc(o.label)}</button>`).join('')}</div><p class="muted" style="font-size:.8rem;margin:4px 0 0">No rush: they wait for an answer. If you're away, the steward gives them supplies if we can spare them. Refusing without guns or drones invites a boarding.</p></section>` : ''}
   <section class="card"><h3 style="margin:0 0 4px">Peoples</h3><p class="muted" style="margin:0;font-size:.88rem">Others live in this cluster. Surveys turn up signs of them; a first contact mission meets them; study lets us really talk. Most can't leave their worlds. Names are placeholders until Mat chooses them.</p></section>
   ${known.length ? known.map(p => { const st = S.peoples[p.id], here = SIM.peopleHere(p.id), L = D.peoples.languages[p.language];
     const worlds = st.worlds.map(w => SIM.planetById(w)).filter(Boolean).map(w => w.name + ' (' + SIM_sys(S.map.systems.find(x => x.planets.some(q => q.id === w.id)).id).name + ')');
     return `<article class="card" style="display:flex;gap:10px;align-items:flex-start">${creatureSVG({ look: p.look, hues: p.hues, size: 3, known: 3, desc: p.name }, 84)}<div style="flex:1"><strong>${esc(p.name)}</strong>
       <p style="margin:3px 0;font-size:.88rem">${esc(p.about)}</p>
       <p class="muted" style="margin:3px 0;font-size:.85rem">${st.contact >= 2 ? D.peoples.techWords[st.tech] + ' · they speak in ' + esc(L.label) + ' · ' : ''}${p.fleet ? 'ships based near ' + esc(SIM_sys(st.base).name) : 'worlds: ' + esc(worlds.join(', '))}</p>
       ${st.contact === 1 ? '<p style="font-size:.88rem;margin:3px 0">Only signs so far. Send a <strong>First contact</strong> mission from Missions when you are in their system.</p>' : ''}
       ${st.contact >= 2 ? `<p style="margin:3px 0;font-size:.9rem">Toward us: ${att(st.attitude)}${st.outcome ? ' · first contact: ' + esc(st.outcome) : ''}${st.techUntil ? ' · taking in our technology' : ''}</p>` : ''}
       ${st.contact >= 3 && p.crew ? (() => { const ab = SIM.aliensOf(p.id), o = st.offer, why = o ? SIM.canRecruit(p.id) : ''; return `<p style="margin:3px 0;font-size:.88rem">Aboard: ${ab.length ? esc(ab.map(nameFor).join(', ')) : 'none yet'}${st.attitude < D.peoples.crew.minAttitude ? ' · <span class="muted">they will offer volunteers once they are warm toward us</span>' : ''}</p>${o ? `<div class="card" style="margin:6px 0;border-color:#4fae6a"><strong>★ ${esc(nameFor(o.person))} asks to join the crew</strong><p style="margin:3px 0;font-size:.85rem">${esc(Object.entries(o.person.skills).map(([k, l]) => D.skills.find(x => x.id === k).label + ' ' + l).join(' · '))} · ${esc(D.stats.filter(x => o.person.stats[x.id] >= 4).map(x => x.label).join(', ') || 'no standout stats')}</p><p class="muted" style="margin:3px 0;font-size:.82rem">${esc(p.crew.note)} Waits ${Math.max(0, o.until - Math.floor(S.t / SIM.DAY))} more days${(() => { const w = SIM.peopleSystems(p.id); return w.length ? ', with their people in ' + w.map(x => `<button class="linkish slink" data-sys="${esc(x.id)}">${esc(x.name)}</button>`).join(' or ') : ''; })()}.</p><div class="row"><button class="btn small primary" data-recruit="${p.id}"${why ? ' aria-disabled="true"' : ''}>Bring aboard</button><button class="btn small" data-decline="${p.id}">Decline kindly</button></div>${why ? `<p class="muted" style="font-size:.8rem;margin:2px 0">${esc(why)}</p>` : ''}</div>` : ''}`; })() : ''}
       ${(() => { const F = D.peoples.crew.frictions, ff = F ? F.pairs.filter(x => x.includes(p.id)).map(x => x.find(y => y !== p.id)) : []; return ff.length && st.contact >= 3 ? `<p class="muted" style="font-size:.82rem;margin:3px 0">⚡ Aboard, they rub ${esc(ff.map(y => D.peoples.peoples.find(q => q.id === y).name).join(' and '))} the wrong way. Different shifts, separate habitats, a counselor or a commons host keep the peace.</p>` : ''; })()}
       ${st.ambassador && S.people[st.ambassador] ? `<p style="font-size:.88rem;margin:3px 0">Our envoy: <button class="linkish plink" data-pid="${st.ambassador}">${esc(nameFor(S.people[st.ambassador]))}</button> · dealings work from anywhere, on better terms <button class="btn small" data-recall="${p.id}">Bring them home</button></p>` : ''}
       ${p.seesUs && !/^TODO/.test(p.seesUs) && st.contact >= 2 ? `<p class="muted" style="font-size:.85rem;margin:3px 0"><em>How they see us:</em> ${esc(p.seesUs)}</p>` : ''}
       ${st.contact === 2 ? `<div class="row">${bar(st.lang, 'Language')}<button class="btn small" data-lang="${p.id}">Study their language (${D.peoples.language.research} research)</button></div>` : ''}
       ${st.contact >= 3 ? `<div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn small" data-gift="${p.id}">Gifts (${esc(costText(D.peoples.actions.gift.cost))})</button>${p.wants.map(w => `<button class="btn small" data-trade="${p.id}:${w}">Trade ${D.peoples.actions.trade.give} ${esc(w)}</button>`).join('')}${p.fleet ? '' : `<button class="btn small" data-share="${p.id}">Share technology…</button>`}</div>${here ? '' : '<p class="muted" style="font-size:.8rem;margin:2px 0">Dealings happen in their system.</p>'}` : ''}</div></article>`; }).join('') : '<p class="muted">No one yet. Survey worlds in other systems; some show signs of a people.</p>'}`;
  m.querySelectorAll('[data-enc]').forEach(b => b.onclick = () => { const e = SIM.answerEncounter(b.dataset.enc); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { const st0 = S.peoples[b.dataset.lang], was = st0 ? st0.lang : 0, e = SIM.studyLanguage(b.dataset.lang); if (e) return toast(e); AUDIO.play('confirm'); const st1 = S.peoples[b.dataset.lang]; toast(st1.contact >= 3 ? 'We can talk with them now.' : 'Language +' + Math.round(st1.lang - was) + '% (now ' + Math.round(st1.lang) + '%).'); renderMain(); focusSel(`[data-lang="${b.dataset.lang}"]`); });
  m.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => { const e = SIM.gift(b.dataset.gift); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-recruit]').forEach(b => b.onclick = () => { const e = SIM.recruit(b.dataset.recruit); if (e) return toast(e); AUDIO.play('confirm'); toast('Welcome aboard.'); renderAll(); });
  m.querySelectorAll('[data-recall]').forEach(b => b.onclick = () => { const e = SIM.recallAmbassador(b.dataset.recall); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-decline]').forEach(b => b.onclick = () => { SIM.declineOffer(b.dataset.decline); renderAll(); });
  m.querySelectorAll('[data-trade]').forEach(b => b.onclick = () => { const [p, w] = b.dataset.trade.split(':'); const e = SIM.trade(p, w); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-share]').forEach(b => b.onclick = () => { const id = b.dataset.share, w = SIM.canDeal(id, 'share_tech'); if (w) return toast(w); consequences('share_tech', D.peoples.peoples.find(x => x.id === id).name, () => { const e = SIM.shareTech(id); if (e) return toast(e); renderAll(); }); });
}
/* ---------- colonies (v0.42) ---------- */
const CRES = ['food', 'water', 'metals', 'parts', 'medicine'];
function viewColonies(m) {
  const C = D.colonies; if (!C || S.cfg.switches.colonies === false) { m.innerHTML = '<section class="card"><p class="muted" style="margin:0">Colonies are switched off (Menu → admin → switches).</p></section>'; return; }
  if (UI.colony && SIM.colonyById(UI.colony)) return viewColony(m, SIM.colonyById(UI.colony));
  const cols = S.colonies || [];
  m.innerHTML = `${cols.map(c => { const pl = SIM.planetById(c.planet), ps = SIM.colonistsOf(c); return `<section class="card"><h3 style="margin:0 0 2px">${esc(c.name)} <span class="muted" style="font-weight:400;font-size:.85rem">· ${esc(pl.name)} · founded day ${c.founded + 1}</span></h3>
     <p style="margin:2px 0;font-size:.9rem">${ps.length} people · food ${Math.floor(c.res.food || 0)} · water ${Math.floor(c.res.water || 0)} · ${c.buildings.filter(b => b.built).length} of ${c.buildings.length} buildings · loyalty ${Math.round(c.loyalty)}${SIM.colonyHere(c) ? ' · <span class="ok">the Gale is overhead</span>' : ''}</p>
     ${SIM.neighboursOf ? SIM.neighboursOf(c.id).map(n => `<p style="margin:2px 0;font-size:.88rem">${villageIcon(n.v)} Neighbours: <button class="btn small" data-village="${esc(n.v.id)}">${esc(n.v.name)}</button> <span class="muted">· ${esc(n.word)}</span></p>`).join('') : ''}
     ${c.proposal ? '<p class="warn" style="margin:2px 0">● The governor has a proposal for you.</p>' : ''}${c.request ? '<p class="warn" style="margin:2px 0">● They ask for ' + c.request.n + ' ' + esc(c.request.res) + '.</p>' : ''}
     <button class="btn small primary" data-colopen="${c.id}">Open ${esc(c.name)}</button>${TRADEON() && !c.indep ? ` <button class="btn small" data-colmk="${c.id}">🏪 Market</button>` : ''}</section>`; }).join('')}
   ${foundHTML()}
   ${seedHTML()}`;
  if (m.querySelector('[data-village]')) tip('panel:neighbours');
  wireSeeds(m);
  m.querySelectorAll('[data-colopen]').forEach(b => b.onclick = () => { UI.colony = b.dataset.colopen; renderMain(); focusSel('#colhead'); });
  wireFound(m);
}
function foundHTML() {
  const F = UI.found || (UI.found = { template: 'outpost', crew: [], wake: 8 }), C = D.colonies;
  if (S.map.trip) return '<section class="card"><h3 style="margin:0 0 4px">Found a colony</h3><p class="muted" style="margin:0">The Gale is between stars. Colonies are founded from orbit.</p></section>';
  const worlds = SIM_sys(S.map.here).planets.filter(p => p.biome !== 'gas_giant');
  const ok = worlds.filter(p => p.scan >= 2); if (!ok.some(p => p.id === F.planet)) F.planet = ok[0] ? ok[0].id : null;
  const pl = F.planet && SIM.planetById(F.planet), sites = pl ? SIM.sitesOf(pl) : []; if (!sites.some(x => x.id === F.site && !x.taken)) F.site = (sites.find(x => !x.taken) || {}).id;
  const crew = SIM.working().filter(p => !p.isCaptain); F.crew = F.crew.filter(id => crew.some(p => p.id === id));
  const o = { planet: F.planet, site: F.site, template: F.template, crew: F.crew, wake: F.wake }, need = pl ? SIM.foundingCheck(o) : [], warn = pl ? SIM.foundingWarnings(o) : [];
  const pct = v => Math.round(v * 100) + '%';
  return `<section class="card"><h3 style="margin:0 0 4px">Found a colony</h3>
   <p class="muted" style="font-size:.85rem;margin:0 0 6px">An outdoor town on a surveyed world. At least ${C.rules.minFounders} founders: crew, or sleepers woken straight from cryo on the ground. Once it's set up it runs on its own, wherever the Gale goes.</p>
   ${!ok.length ? `<p class="muted" style="margin:0">No surveyed worlds here. A survey landing maps a world's sites (${worlds.length ? worlds.map(p => esc(p.name)).join(', ') : 'none here'}).</p></section>` : `
   <label class="field"><span>World</span><select id="fworld">${ok.map(p => `<option value="${p.id}"${p.id === F.planet ? ' selected' : ''}>${esc(p.name)} · ${esc(D.planets.biomes.find(b => b.id === p.biome).label)} · ${esc(p.atmosphere)} air · ${esc(p.gravity)} gravity</option>`).join('')}</select></label>
   <fieldset class="hzstep"><legend>Site</legend><div class="optlist" role="radiogroup" aria-label="Site">${sites.map(x => `<button role="radio" aria-checked="${x.id === F.site}" data-fsite="${x.id}"${x.taken ? ' aria-disabled="true"' : ''}><strong>${esc(x.name)}</strong>${x.taken ? ' <span class="muted">· taken</span>' : ''}<br><span class="muted" style="font-size:.85rem">soil ${pct(x.fertility)} · water ${pct(x.water)} · ore ${pct(x.ore)} · natural shelter ${pct(x.shelter)}</span></button>`).join('')}</div></fieldset>
   <fieldset class="hzstep"><legend>Template</legend><div class="optlist" role="radiogroup" aria-label="Template">${C.templates.map(t => `<button role="radio" aria-checked="${t.id === F.template}" data-ftpl="${t.id}"><strong>${esc(t.label)}</strong> <span class="muted">· ${esc(t.about)}</span><br><span class="muted" style="font-size:.85rem">${esc(t.build.map(b => D.colonies.buildings.find(x => x.id === b).label).join(', '))} · kit ${esc(Object.entries(t.kit).map(([k, v]) => v + ' ' + k).join(', '))}</span></button>`).join('')}</div></fieldset>
   <fieldset class="hzstep"><legend>Founders: ${F.crew.length + F.wake}</legend>
     <label class="field"><span>Wake from cryo, on the ground</span><input type="number" id="fwake" min="0" max="60" value="${F.wake}"></label>
     <p class="muted" style="font-size:.82rem;margin:0 0 4px">CAM picks the best-suited sleepers in sound pods${F.wake ? ': ' + esc(SIM.pickSleepers(F.wake).map(id => nameFor(S.people[id])).slice(0, 6).join(', ')) + (F.wake > 6 ? '…' : '') : ''}.</p>
     ${crew.length ? `<p style="margin:4px 0 2px;font-size:.9rem">Crew who go down (they leave their posts on the Gale):</p>${pkReg({ key: 'found', attr: 'fcrew', people: crew, picked: F.crew, cols: personCols(['botany', 'repair', 'leadership']), sortDefault: 'name', teamLabel: 'Going down', onPick: ids => { F.crew = ids; renderMain(); } })}` : ''}</fieldset>
   <h4 style="margin:8px 0 2px">Check what we need</h4>
   ${need.length ? `<ul class="plain">${need.map(x => `<li style="display:block"><span class="bad">▲</span> ${esc(x)}</li>`).join('')}</ul>` : '<p class="ok" style="margin:0">● Everything the plan needs is here.</p>'}
   ${warn.length ? `<ul class="plain">${warn.map(x => `<li style="display:block"><span class="warn">●</span> ${esc(x)}</li>`).join('')}</ul>` : ''}
   <button class="btn primary" id="fgo"${need.length ? ' aria-disabled="true"' : ''} style="margin-top:8px">Found the colony</button></section>`}`;
}
function wireFound(m) {
  const F = UI.found; const re = (sel) => { renderMain(); if (sel) focusSel(sel); };
  const w = $('#fworld'); if (w) w.onchange = () => { F.planet = w.value; F.site = null; re('#fworld'); };
  m.querySelectorAll('[data-fsite]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled')) return; F.site = b.dataset.fsite; re(`[data-fsite="${F.site}"]`); });
  m.querySelectorAll('[data-ftpl]').forEach(b => b.onclick = () => { F.template = b.dataset.ftpl; re(`[data-ftpl="${F.template}"]`); });
  const wk = $('#fwake'); if (wk) wk.onchange = () => { F.wake = Math.max(0, Math.min(60, +wk.value || 0)); re('#fwake'); };
  m.querySelectorAll('[data-fcrew]').forEach(c => c.onchange = () => { const id = c.dataset.fcrew; F.crew = c.checked ? [...F.crew, id] : F.crew.filter(x => x !== id); re(`[data-fcrew="${id}"]`); });
  const go = $('#fgo'); if (go) go.onclick = () => { const e = SIM.foundColony({ planet: F.planet, site: F.site, template: F.template, crew: F.crew, wake: F.wake }); if (e) return toast(e); AUDIO.play('confirm'); UI.colony = S.colonies[S.colonies.length - 1].id; UI.found = null; renderAll(); focusSel('#colhead'); };
}
/* ---------- colonies part 3 (v0.58): growth, seat, raids and captives, independence, money ---------- */
function colony3HTML(c, here) {
  const X = D.colonies.part3; if (!X) return ''; const pop = SIM.colPop(c), K = S.council || { seats: {} }, seat = K.seats['col:' + c.id], st = SIM.colonyStats(c);
  const caps = (S.captives || []).filter(g => g.colony === c.id), day = Math.floor(S.t / SIM.DAY), I = c.indep, raids = (c.raids || []).slice(-4).reverse();
  const kids = SIM.colonistsOf(c).filter(p => SIM.ageOf(p) < 18).length, births = !c.laws || c.laws.births !== 'paused';
  const loyal = c.loyalty, low = X.independence.lowAt, lowLeft = !I && loyal < low ? Math.max(0, X.independence.days - (c.lowDays || 0)) : null;
  return `<section class="card"><h3 style="margin:0 0 4px">Growth and standing</h3>
   <div class="kv"><span>People</span><span>${pop}${kids ? ' (' + kids + ' children)' : ''} · beds ${st.beds}</span>
    <span>Births</span><span>${births ? 'Allowed' : '<span class="warn">Paused</span>' + (c.lawBy === 'governor' ? ' by the governor (no room, nothing to build with)' : '')}</span>
    <span>Council seat</span><span>${seat ? '🏛 ' + esc(nameFor(S.people[seat])) + ' speaks for them' : I ? 'None (independent)' : 'At ' + X.seat.at + ' people (' + Math.max(0, X.seat.at - pop) + ' to go)'}</span>
    <span>Defense</span><span>${st.defense || 0} from buildings${SIM.colonistsOf(c).some(p => p.cjob === 'guard') ? ' + guards' : ''}${c.raidedAt != null ? ' · last raid day ' + (c.raidedAt + 1) : ''}</span>
    <span>Money</span><span>${c.cur ? esc(c.cur.name) + ' · 1 = ' + c.cur.rate.toFixed(2) + ' Gale credits' : 'Gale credits and barter' + (pop >= X.money.pop ? ' (a market square would let them mint their own)' : '')}</span></div>
   ${I ? '' : `<label class="row" style="min-height:40px;gap:6px"><input type="checkbox" id="c3births"${births ? ' checked' : ''} style="width:22px;height:22px"> Colony law: families may have children</label>`}
   ${lowLeft != null ? `<p class="bad" style="font-size:.88rem;margin:4px 0">Loyalty is ${Math.round(loyal)}. If it stays under ${low} for ${lowLeft} more days, they will declare independence${(c.treat || 0) >= 0 ? ', probably as friends' : ', and after how they’ve been treated, not as friends'}.</p>` : ''}
   ${raids.length ? `<details><summary>Raids (${(c.raids || []).length})</summary><ul class="plain">${raids.map(r => `<li style="font-size:.88rem">Day ${r.day + 1}: ${r.won ? '<span class="ok">driven off</span>' : '<span class="bad">broke through</span>'} <span class="muted">(raiders ${r.strength} vs our ${r.def})</span></li>`).join('')}</ul></details>` : ''}
   ${caps.map(g => `<div class="card" style="border-color:#d9472b;padding:8px;margin-top:6px"><strong>⛓ Held by raiders:</strong> ${g.people.map(id => `<button class="linkish plink" data-pid="${id}">${esc(nameFor(S.people[id]))}</button>`).join(', ')}<br><span style="font-size:.88rem">Their camp is in ${esc((S.map.systems.find(q => q.id === g.camp) || {}).name || '?')}. They’ll be sold off on day ${g.until + 1} (${Math.max(0, g.until - day)} days). Ransom: ${SIM.credFmt(g.ransom)}.</span>
     <div class="row" style="margin-top:4px;flex-wrap:wrap"><button class="btn small" data-ransom="${g.id}">Pay the ransom</button><button class="btn small primary" data-rescue="${g.id}">Rescue them…</button></div></div>`).join('')}
   ${I ? `<div class="card" style="padding:8px;margin-top:6px;border-color:${I.stance === 'friendly' ? '#4fc2b2' : '#d9472b'}"><strong>${I.stance === 'friendly' ? '🤝 Independent, friendly' : '✊ Independent, hostile'}</strong> <span class="muted" style="font-size:.85rem">since day ${I.since + 1} · regard ${Math.round(I.regard)}/100</span>
     <p style="font-size:.88rem;margin:4px 0">${I.stance === 'friendly' ? 'They run themselves. They take supply runs as gifts, sell you their surplus, and still listen.' : 'They refuse supply runs, and unhappy crew may desert to them while the Gale is in this system.'}</p>
     <div class="row" style="flex-wrap:wrap"><button class="btn small" id="c3talk">Send envoys with gifts</button><button class="btn small" id="c3rejoin">Ask them to rejoin</button>${here ? '<button class="btn small danger" id="c3retake">Retake by force…</button>' : ''}</div></div>`
   : `<div class="row" style="margin-top:6px"><button class="btn small" id="c3grant">Grant independence</button></div>`}
  </section>`;
}
function wireColony3(m, c, re) {
  const b = m.querySelector('#c3births'); if (b) b.onchange = () => { const e = SIM.setColonyLaw(c.id, 'births', b.checked ? 'allowed' : 'paused'); if (e) return toast(e); re && re(); };
  m.querySelectorAll('[data-ransom]').forEach(x => x.onclick = () => { const e = SIM.payRansom(x.dataset.ransom); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-rescue]').forEach(x => x.onclick = () => openTeamSheet('Rescue the captives', 'Storm the raider camp. The Gale has to be in its system. Security skill matters most.', id => SIM.rescueOdds((S.captives || []).find(g => g.id === x.dataset.rescue), null, id), ids => SIM.canRescue(x.dataset.rescue, ids), ids => SIM.rescue(x.dataset.rescue, ids)));
  const g = m.querySelector('#c3grant'); if (g) g.onclick = () => openSheet(`<h2>Grant ${esc(c.name)} independence?</h2><p>They will govern themselves from now on. They’ll stay friendly: trading, taking your supply runs, and listening when you ask. You can ask them to rejoin later.</p><div class="row"><button class="btn primary" id="gyes">Grant it</button><button class="btn" id="gno">Not now</button></div>`, sh => { sh.querySelector('#gyes').onclick = () => { const e = SIM.grantIndependence(c.id); if (e) return toast(e); closeSheet(); renderAll(); }; sh.querySelector('#gno').onclick = () => closeSheet(); });
  const t = m.querySelector('#c3talk'); if (t) t.onclick = () => { const e = SIM.negotiate(c.id); if (e) return toast(e); toast('The envoys were welcomed.'); renderAll(); };
  const j = m.querySelector('#c3rejoin'); if (j) j.onclick = () => { const e = SIM.rejoin(c.id); if (e) return toast(e); renderAll(); };
  const r = m.querySelector('#c3retake'); if (r) r.onclick = () => openTeamSheet('Retake ' + c.name, 'Send security in to take the colony back. People will likely die, and trust aboard will fall hard.', () => null, ids => SIM.canRetake(c.id, ids), ids => SIM.retake(c.id, ids));
}
function openTeamSheet(title, about, oddsFn, canFn, goFn) {   // pick a few awake crew for a dangerous job
  const aw = SIM.working().filter(p => p.state === 'active' && !p.isCaptain).sort((a, b) => SIM.effSkill(b, 'security') - SIM.effSkill(a, 'security')); const pick = new Set(aw.slice(0, 3).map(p => p.id));
  const draw = () => { const ids = [...pick], why = canFn(ids), od = oddsFn(ids);
    openSheet(`<h2>${esc(title)}</h2><p class="muted" style="font-size:.88rem">${esc(about)}</p>${od != null ? `<p role="status">Chance of success: <strong>${Math.round(od * 100)}%</strong></p>` : ''}
      ${pkReg({ key: 'team', attr: 'tp', people: aw, picked: [...pick], cols: personCols(['security']), sortDefault: 'sk:security', onPick: ids => { pick.clear(); ids.forEach(x => pick.add(x)); draw(); }, redraw: () => draw() })}
      ${why ? `<p class="warn" role="alert">${whyH(why)}</p>` : ''}<div class="row"><button class="btn primary" id="tgo"${why ? ' aria-disabled="true"' : ''}>Go</button></div>`, sh => {
      sh.querySelectorAll('[data-tp]').forEach(i => i.onchange = () => { if (i.checked) pick.add(i.dataset.tp); else pick.delete(i.dataset.tp); draw(); const el = document.querySelector(`.sheet [data-tp="${i.dataset.tp}"]`); if (el) el.focus(); });
      sh.querySelector('#tgo').onclick = () => { const w = canFn([...pick]); if (w) return toast(w); const e = goFn([...pick]); closeSheet(); renderAll(); if (e && e !== 'failed') toast(e); else toast(e === 'failed' ? 'It failed. See the log.' : 'Done. See the log.'); };
    }); };
  draw();
}
function exchangeHTML() {
  const cur = SIM.currencies(); if (cur.length < 2) return `<section class="card"><h3 style="margin:0 0 4px">Exchange</h3><p class="muted" style="margin:0;font-size:.88rem">Only Gale credits so far. Colonies start minting their own money once they’re settled (about 15 people, a few months in, and a market square). Alien peoples’ money comes later.</p></section>`;
  return `<section class="card"><h3 style="margin:0 0 4px">Exchange</h3><table style="width:100%;font-size:.9rem"><thead><tr><th style="text-align:left">Money</th><th>In Gale credits</th><th>You hold</th><th></th></tr></thead><tbody>
    ${cur.slice(1).map(x => `<tr><td>${esc(x.name)}</td><td style="text-align:center">${x.rate.toFixed(2)} ${spark(x.hist || [], 50, 18, x.name + ' rate, last ' + (x.hist || []).length + ' days')}</td><td style="text-align:center">${Math.floor(x.held)}</td><td><button class="btn small" data-fxbuy="${x.code}" aria-label="Buy 100 ${esc(x.name)}">Buy 100</button><button class="btn small" data-fxsell="${x.code}" aria-label="Sell 100 ${esc(x.name)}"${x.held < 100 ? ' aria-disabled="true"' : ''}>Sell 100</button></td></tr>`).join('')}</tbody></table>
    <p class="muted" style="font-size:.82rem;margin:4px 0 0">Rates drift with each colony’s food, size and loyalty. Buying uses the treasury.</p></section>`;
}
function wireExchange(m) {
  m.querySelectorAll('[data-fxbuy]').forEach(b => b.onclick = () => { const e = SIM.exchange(b.dataset.fxbuy, 100); if (e) return toast(e); AUDIO.play('click'); renderMain(); focusSel(`[data-fxbuy="${b.dataset.fxbuy}"]`); });
  m.querySelectorAll('[data-fxsell]').forEach(b => b.onclick = () => { const e = SIM.exchange(b.dataset.fxsell, -100); if (e) return toast(e); AUDIO.play('click'); renderMain(); focusSel(`[data-fxsell="${b.dataset.fxsell}"]`); });
}
function govHTML(c, ps, here) {
  const G = D.colonies.governance; if (!G) return ''; const gov = c.governor && S.people[c.governor], day = Math.floor(S.t / SIM.DAY), live = ps.filter(p => p.state === 'colony');
  return `<section class="card"><h3 style="margin:0 0 4px">Running ${esc(c.name)}</h3>
   <p style="margin:0 0 6px">Loyalty: <strong class="${c.loyalty >= 55 ? 'ok' : c.loyalty >= 30 ? 'warn' : 'bad'}">${c.loyalty >= 55 ? '★' : c.loyalty >= 30 ? '●' : '▲'} ${SIM.loyaltyWord(c.loyalty)}</strong> (${Math.round(c.loyalty)}). Answering their requests and approving good plans builds it.</p>
   <label class="field"><span>Governor${gov ? ' · ' + `<button class="linkish" data-person="${gov.id}">${esc(nameFor(gov))}</button>` : ''}</span></label>${pickOneButton('cgov' + c.id, 'Governor', live, c.governor, id => { const e = SIM.setGovernor(c.id, id || null); if (e) toast(e); renderMain(); focusSel('[data-pkone="cgov' + c.id + '"]'); }, { none: 'No governor', cols: personCols(['leadership', 'diplomacy']), sortDefault: 'sk:leadership' })}
   <fieldset class="hzstep"><legend>How much you run it</legend><div class="optlist" role="radiogroup" aria-label="How much you run it">${G.modes.map(md => `<button role="radio" aria-checked="${c.mode === md.id}" data-cmodeg="${md.id}"${md.id !== 'build' && !gov ? ' aria-disabled="true"' : ''}><strong>${esc(md.label)}</strong><br><span class="muted" style="font-size:.85rem">${esc(md.about)}</span></button>`).join('')}</div></fieldset>
   <fieldset class="hzstep"><legend>Directives (up to ${G.maxDirectives})</legend>${G.directives.map(d => `<label style="display:flex;gap:10px;align-items:center;min-height:36px"><input type="checkbox" data-cdir="${d.id}"${(c.directives || []).includes(d.id) ? ' checked' : ''} style="width:22px;height:22px"> <span><strong>${d.icon} ${esc(d.label)}</strong> <span class="muted" style="font-size:.85rem">· ${esc(d.about)}</span></span></label>`).join('')}</fieldset>
   ${c.proposal ? `<div class="card" style="border-color:#e0a03a;padding:8px"><strong>● ${esc(gov ? gov.name.first : 'The governor')} proposes a ${esc(D.colonies.buildings.find(b => b.id === c.proposal.type).label.toLowerCase())}</strong>: ${esc(c.proposal.why)}. <span class="muted">Lapses in ${Math.max(0, c.proposal.until - day)} days.</span><div class="row" style="margin-top:4px"><button class="btn small primary" id="cpyes">Approve</button><button class="btn small" id="cpno">Not now</button></div></div>` : ''}
   ${c.request ? `<div class="card" style="border-color:#e0a03a;padding:8px"><strong>● They ask the Gale for ${c.request.n} ${esc(c.request.res)}</strong> ${esc(c.request.why)}. <span class="muted">${Math.max(0, c.request.until - day)} days to answer.</span><div class="row" style="margin-top:4px">${here ? '<button class="btn small primary" id="cryes">Send it</button>' : c.request.coming ? '<span class="ok" style="font-size:.88rem">A supply run is on its way.</span>' : `<button class="btn small primary" id="crrun">Send it by supply run…</button>`}<button class="btn small" id="crno">Turn it down</button></div></div>` : ''}
   ${!here ? `<div class="row" style="margin-top:6px"><button class="btn small" id="colrun">🚀 Send a supply run…</button></div>` : ''}
  </section>`;
}
function wireGov(m, c, re) {
  m.querySelectorAll('[data-cmodeg]').forEach(b => b.onclick = () => { const e = SIM.setColonyMode(c.id, b.dataset.cmodeg); if (e) return toast(e); re(`[data-cmodeg="${b.dataset.cmodeg}"]`); });
  m.querySelectorAll('[data-cdir]').forEach(x => x.onchange = () => { const list = [...m.querySelectorAll('[data-cdir]')].filter(y => y.checked).map(y => y.dataset.cdir), e = SIM.setDirectives(c.id, list); if (e) { x.checked = false; return toast(e); } re(`[data-cdir="${x.dataset.cdir}"]`); });
  const py = $('#cpyes'); if (py) { py.onclick = () => { const e = SIM.answerColonyProposal(c.id, true); if (e) return toast(e); AUDIO.play('build'); renderAll(); }; $('#cpno').onclick = () => { SIM.answerColonyProposal(c.id, false); renderAll(); }; }
  { const rr = $('#crrun'); if (rr) rr.onclick = () => openRunSheet({ colony: c.id, cargo: { [c.request.res]: c.request.n } }); const cr = $('#colrun'); if (cr) cr.onclick = () => openRunSheet({ colony: c.id }); }
  const crno = $('#crno'); if (crno) crno.onclick = () => { const e = SIM.answerColonyRequest(c.id, false); if (e) return toast(e); AUDIO.play('click'); toast('You turned down ' + c.name + '’s request.'); renderAll(); };   // v0.112: works whether or not the Gale is there
  const ry = $('#cryes'); if (ry) { ry.onclick = () => { if (ry.getAttribute('aria-disabled')) return toast('The Gale has to be in that system.'); const e = SIM.answerColonyRequest(c.id, true); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); }; if (false) $('#crno').onclick = () => { SIM.answerColonyRequest(c.id, false); renderAll(); }; }
}
/* ---------- the colony builder (v0.47): the same way of building as the ship: modes, a palette, tap to drop an outline,
   nudge and rotate, then "Build here"; paths are painted by dragging like corridors; move, take down, undo ---------- */
function CB() { return UI.cb || (UI.cb = { mode: 'look', pick: null, gx: 8, gy: 8, rot: 0, erase: false, moveUid: null }); }
function colonyGhost(c) {
  const b = CB(); let type = null, rot = b.rot, why = '';
  if (b.mode === 'build' && b.pick) { type = b.pick; why = SIM.canPlace(c.id, type, b.gx, b.gy, rot); }
  else if (b.mode === 'move' && b.moveUid) { const q = c.buildings.find(x => x.uid === b.moveUid); if (!q) return null; type = q.type; why = SIM.canMoveBld(c.id, q.uid, b.gx, b.gy, rot); }
  if (!type) return null; const [w, h] = SIM.bdims(type, rot), cells = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push([b.gx + i, b.gy + j]);
  return { type, cells, why, bad: !!why };
}
function colonyBuilderHTML(c) {
  const b = CB(), use3d = V3D.ok && !UI.settings.flat, g = colonyGhost(c), B = D.colonies.buildings.filter(x => !x.founding), letter = i => String.fromCharCode(65 + i);
  const pos = g ? `<div class="row" style="flex-wrap:nowrap;gap:6px"><label class="field" style="flex:1"><span>Column</span><select id="cbx">${Array.from({ length: c.size }, (_, i) => `<option value="${i}"${i === b.gx ? ' selected' : ''}>${letter(i)}</option>`).join('')}</select></label><label class="field" style="flex:1"><span>Row</span><select id="cby">${Array.from({ length: c.size }, (_, i) => `<option value="${i}"${i === b.gy ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label></div>
    <div class="row"><button class="btn small" data-cnudge="-1,0" aria-label="Move left">◀</button><button class="btn small" data-cnudge="0,-1" aria-label="Move up">▲</button><button class="btn small" data-cnudge="0,1" aria-label="Move down">▼</button><button class="btn small" data-cnudge="1,0" aria-label="Move right">▶</button><button class="btn small" id="cbrot">Rotate</button><button class="btn primary" id="cbplace">${b.mode === 'move' ? 'Move here' : 'Build here'}</button></div>
    <p class="${g.why ? 'warn' : 'ok'}" style="font-size:.88rem;margin:4px 0 0" aria-live="polite">${letter(b.gx)}${b.gy + 1}: ${esc(g.why || (b.mode === 'move' ? 'Clear. Moving costs a quarter of its metals.' : 'Clear ground, next to a path.'))}</p>` : '';
  const panel = b.mode === 'build' ? `<p class="muted" style="font-size:.85rem;margin:0 0 6px">Pick a building, then tap the map to drop it there. Nudge and rotate, then Build here. The colony pays from its own stores.</p>
      <div class="dgrid" role="radiogroup" aria-label="Building">${B.map(d => { const short = Object.entries(d.cost).some(([k, v]) => (c.res[k] || 0) < v); return `<button role="radio" aria-checked="${b.pick === d.id}" data-cpick="${d.id}" class="dtile"><strong>${d.icon} ${esc(d.label)}</strong><span class="muted" style="font-size:.8rem">${d.w}×${d.h} · ${esc(costText(d.cost))}${short ? ' · <span class="bad">short</span>' : ''}</span></button>`; }).join('')}</div>
      ${b.pick ? `<p class="muted" style="font-size:.85rem;margin:6px 0">${esc(D.colonies.buildings.find(x => x.id === b.pick).about)}</p>${pos}<button class="btn small" id="cauto" style="margin-top:6px">Or let the builders pick a spot</button>` : ''}`
    : b.mode === 'path' ? `<p class="muted" style="font-size:.85rem;margin:0 0 6px">Drag on the map to lay path, like corridors on the ship (${D.colonies.rules.pathCost.metals} metal a tile). Paths join buildings to the hub; anything not joined can't be reached.</p><div class="row"><button class="btn small" id="cerase" aria-pressed="${b.erase}">${b.erase ? '✓ Erasing' : 'Erase'}</button><button class="btn small" id="cgrow">Grow the claim (${esc(costText(D.colonies.rules.claimCost))})</button></div>`
    : b.mode === 'move' ? (b.moveUid ? `<p class="muted" style="font-size:.85rem;margin:0 0 6px">Moving the ${esc(D.colonies.buildings.find(x => x.id === (c.buildings.find(q => q.uid === b.moveUid) || {}).type).label.toLowerCase())}. Tap where it should go.</p>${pos}<button class="btn small" id="cmvcancel" style="margin-top:6px">Cancel</button>` : '<p class="muted" style="font-size:.85rem;margin:0">Tap a building on the map to pick it up.</p>')
    : `<p class="muted" style="font-size:.85rem;margin:0">Tap a building to see it, move it or take it down. Drag to slide the view, ⟲ ⟳ to turn, pinch or ＋/－ to zoom.</p>`;
  return `${use3d ? `<div class="deckwrap" id="townhost" style="touch-action:none"><div class="float-ctl" role="group" aria-label="Town camera"><button id="trotL" aria-label="Turn left">⟲</button><button id="trotR" aria-label="Turn right">⟳</button><button id="tzin" aria-label="Zoom in">＋</button><button id="tzout" aria-label="Zoom out">－</button><button id="tzhome" aria-label="Recenter">◎</button></div></div>` : `<div class="colmapwrap" id="colmap">${colonyMapSVG(c, g)}</div>`}
   <p class="legend">Everything on the map is also in the lists below.</p>
   <div class="modes" role="group" aria-label="Colony tool">${[['look', 'Look'], ['build', 'Build'], ['path', 'Path'], ['move', 'Move']].map(([k, l]) => `<button data-cbm="${k}" aria-pressed="${b.mode === k}">${l}</button>`).join('')}</div>
   <div class="row" style="justify-content:flex-end;margin:-2px 0 6px"><button class="btn small" id="cundo"${SIM.colonyUndoCount(c.id) ? '' : ' aria-disabled="true"'}>↶ Undo${SIM.colonyUndoCount(c.id) ? ' (' + SIM.colonyUndoCount(c.id) + ')' : ''}</button></div>
   <section class="card" id="cbpanel">${panel}</section>`;
}
function colonyTap(c, x, y) {
  const b = CB();
  if (b.mode === 'look') { const q = SIM.bldAt(c, x, y); if (q) openColonyBuilding(c, q); else if (c.path[y * c.size + x]) toast('Path. Use Path → Erase to lift it.'); return; }
  if (b.mode === 'move' && !b.moveUid) { const q = SIM.bldAt(c, x, y); if (!q) return; if (D.colonies.buildings.find(d => d.id === q.type).founding) return toast('The landing hub stays where it landed.'); b.moveUid = q.uid; b.rot = q.rot || 0; b.gx = q.x; b.gy = q.y; renderMain(); return; }
  if ((b.mode === 'build' && b.pick) || (b.mode === 'move' && b.moveUid)) { const g = colonyGhost(c), w = Math.max(...g.cells.map(q => q[0])) - b.gx + 1, h = Math.max(...g.cells.map(q => q[1])) - b.gy + 1; b.gx = Math.max(0, Math.min(c.size - w, x - Math.floor(w / 2))); b.gy = Math.max(0, Math.min(c.size - h, y - Math.floor(h / 2))); renderMain(); }
}
function openColonyBuilding(c, q) {
  const d = D.colonies.buildings.find(x => x.id === q.type), lk = SIM.bldLinked(c, q), slots = d.jobs ? Object.entries(d.jobs) : [];
  openSheet(`<h2>${d.icon} ${esc(d.label)}</h2><p>${esc(d.about)}</p>
    <p>${q.built ? (q.cond < 30 ? '<span class="bad">▲ Broken</span>' : '● Working') : 'Being built: ' + Math.round(q.progress / SIM.bldNeed(q) * 100) + '%'}${lk ? '' : ' · <span class="bad">▲ not joined to a path</span>'}</p>
    ${slots.length ? `<p>Jobs: ${slots.map(([j, n]) => n + ' ' + esc(D.colonies.jobs.find(x => x.id === j).label.toLowerCase())).join(', ')}.</p>` : ''}
    ${d.founding ? '' : `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" id="cbmove">Move it</button><button class="btn danger" id="cbdemo">${q.built ? 'Take it down (half the metals back)' : 'Cancel it (full refund)'}</button></div>`}`, sh => {
    const mv = sh.querySelector('#cbmove'); if (mv) mv.onclick = () => { closeSheet(); const b = CB(); b.mode = 'move'; b.moveUid = q.uid; b.rot = q.rot || 0; b.gx = q.x; b.gy = q.y; renderMain(); focusSel('#cbplace'); };
    const dm = sh.querySelector('#cbdemo'); if (dm) dm.onclick = () => { SIM.colonySnapshot(c.id, 'take down'); const e = SIM.demolishBld(c.id, q.uid); if (e) return toast(e); closeSheet(); AUDIO.play('click'); renderAll(); };
  });
}
function wireColonyBuilder(m, c) {
  const b = CB(), re = sel => { renderMain(); if (sel) focusSel(sel); }, g = colonyGhost(c);
  m.querySelectorAll('[data-cbm]').forEach(x => x.onclick = () => { b.mode = x.dataset.cbm; b.moveUid = null; b.erase = false; if (b.mode !== 'build') b.pick = null; AUDIO.play('click'); re(`[data-cbm="${b.mode}"]`); });
  m.querySelectorAll('[data-cpick]').forEach(x => x.onclick = () => { b.pick = x.dataset.cpick; b.rot = 0; const sp = SIM.autoSpot(c, b.pick); if (sp) { b.gx = sp.x; b.gy = sp.y; } re(`[data-cpick="${b.pick}"]`); });
  m.querySelectorAll('[data-cnudge]').forEach(x => x.onclick = () => { const [dx, dy] = x.dataset.cnudge.split(',').map(Number); b.gx = Math.max(0, Math.min(c.size - 1, b.gx + dx)); b.gy = Math.max(0, Math.min(c.size - 1, b.gy + dy)); re(`[data-cnudge="${x.dataset.cnudge}"]`); });
  const bx = $('#cbx'); if (bx) { bx.onchange = () => { b.gx = +bx.value; re('#cbx'); }; $('#cby').onchange = () => { b.gy = +$('#cby').value; re('#cby'); }; }
  const rt = $('#cbrot'); if (rt) rt.onclick = () => { b.rot = b.rot ? 0 : 1; re('#cbrot'); };
  const pl = $('#cbplace'); if (pl) pl.onclick = () => {
    if (b.mode === 'move') { SIM.colonySnapshot(c.id, 'move'); const e = SIM.moveBld(c.id, b.moveUid, b.gx, b.gy, b.rot); if (e) return toast(e); b.moveUid = null; AUDIO.play('build'); return re('[data-cbm="move"]'); }
    SIM.colonySnapshot(c.id, 'build'); const e = SIM.placeColony(c.id, b.pick, b.gx, b.gy, false, b.rot); if (e) return toast(e); AUDIO.play('build'); SIM.autoJobs(c); toast('Planned. Builders will get to it.'); re('#cbplace'); };
  const au = $('#cauto'); if (au) au.onclick = () => { SIM.colonySnapshot(c.id, 'build'); const e = SIM.placeColony(c.id, b.pick); if (e) return toast(e); AUDIO.play('build'); SIM.autoJobs(c); toast('Planned. Builders will get to it.'); re('#cauto'); };
  const cx = $('#cmvcancel'); if (cx) cx.onclick = () => { b.moveUid = null; re('[data-cbm="move"]'); };
  const er = $('#cerase'); if (er) er.onclick = () => { b.erase = !b.erase; re('#cerase'); };
  const gr = $('#cgrow'); if (gr) gr.onclick = () => { SIM.colonySnapshot(c.id, 'grow the claim'); const e = SIM.growClaim(c.id); if (e) return toast(e); toast('The claim grew.'); re('#cgrow'); };
  const un = $('#cundo'); if (un) un.onclick = () => { const e = SIM.colonyUndo(c.id); if (e) return toast(e); AUDIO.play('click'); renderAll(); focusSel('#cundo'); };
  const paint = (x, y) => { if (!UI.cpainting) { UI.cpainting = true; SIM.colonySnapshot(c.id, b.erase ? 'erase path' : 'lay path'); } SIM.setColonyPath(c.id, x, y, !b.erase); if (UI.townv) UI.townv.update(c, D, null); };
  const host = m.querySelector('#townhost');
  if (host) { if (UI.townv && (UI.townv.lost || UI.townvFor !== c.id)) { UI.townv.dispose(); UI.townv = null; }
    if (!UI.townv) { UI.townv = V3D.townView(host, SIM, { onTap: (x, y) => { const cc = SIM.colonyById(UI.townvFor); if (cc) colonyTap(cc, x, y); }, isPainting: () => CB().mode === 'path', onPaint: (x, y) => { const cc = SIM.colonyById(UI.townvFor); if (cc) paint(x, y); }, onPaintEnd: () => { UI.cpainting = false; renderMain(); } }); UI.townvFor = c.id; }
    else UI.townv.attach(host);
    if (UI.townv) { host.insertBefore(UI.townv.canvas, host.firstChild); try { UI.townv.update(c, D, g && { cells: g.cells, bad: g.bad }); } catch (e) { console.error('town view:', e); }
      $('#tzin').onclick = () => UI.townv.zoom(0.8); $('#tzout').onclick = () => UI.townv.zoom(1.25); $('#tzhome').onclick = () => UI.townv.home(); $('#trotL').onclick = () => UI.townv.turn(-1); $('#trotR').onclick = () => UI.townv.turn(1); } }
  const svg = m.querySelector('#colmap svg'); if (svg) {
    const cell = e => { const r = svg.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * c.size), Math.floor((e.clientY - r.top) / r.height * c.size)]; };
    let down = false; svg.addEventListener('pointerdown', e => { if (b.mode !== 'path') return; down = true; const [x, y] = cell(e); paint(x, y); });
    svg.addEventListener('pointermove', e => { if (down) { const [x, y] = cell(e); paint(x, y); } });
    svg.addEventListener('pointerup', e => { if (down) { down = false; UI.cpainting = false; renderMain(); return; } const [x, y] = cell(e); colonyTap(c, x, y); });
  }
}
function colonyMapSVG(c, ghost) {
  const T = 16, N = c.size, pl = SIM.planetById(c.planet), g = D.colonies.sites.ground[pl.biome] || '#55604a', a = (N - c.claim) / 2, net = SIM.colonyNet(c);
  let out = `<svg viewBox="0 0 ${N * T} ${N * T}" class="colmap" role="img" aria-label="Map of ${esc(c.name)}: ${c.buildings.length} buildings. The list below has everything on it."><rect width="${N * T}" height="${N * T}" fill="${g}"/>`;
  for (let i = 0; i < 40; i++) { const x = (SIM.colonyById ? (i * 73 + c.size * 13) % (N * T) : 0), y = (i * 151 + 29) % (N * T); out += `<circle cx="${x}" cy="${y}" r="${1 + (i % 3)}" fill="#000" opacity=".12"/>`; }
  out += `<path d="M0 0H${N * T}V${N * T}H0Z M${a * T} ${a * T}V${(a + c.claim) * T}H${(a + c.claim) * T}V${a * T}Z" fill="#000" opacity=".38" fill-rule="evenodd"/><rect x="${a * T}" y="${a * T}" width="${c.claim * T}" height="${c.claim * T}" fill="none" stroke="#f1e6d0" stroke-opacity=".35" stroke-dasharray="4 3"/>`;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (c.path[y * N + x]) out += `<rect x="${x * T}" y="${y * T}" width="${T}" height="${T}" fill="#c9b48a" opacity="${net.has(y * N + x) ? .9 : .5}"/>`;
  for (const b of c.buildings) { const d = D.colonies.buildings.find(x => x.id === b.type), [bw, bh] = SIM.bdims(b.type, b.rot), X = b.x * T + 1, Y = b.y * T + 1, W = bw * T - 2, H = bh * T - 2, linked = SIM.bldLinked(c, b, net);
    out += `<g opacity="${b.built ? 1 : .55}"><rect x="${X + 2}" y="${Y + 3}" width="${W}" height="${H}" rx="${b.type === 'dome' ? W / 2 : 3}" fill="#000" opacity=".3"/><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="${b.type === 'dome' ? W / 2 : 3}" fill="${d.color}" stroke="${linked ? '#1b1712' : '#d9472b'}" stroke-width="${linked ? 1 : 2}"${b.built ? '' : ' stroke-dasharray="3 2"'}/>`
      + (b.type !== 'dome' && b.type !== 'farm_field' && b.type !== 'well' ? `<rect x="${X}" y="${Y}" width="${W}" height="${Math.max(4, H * 0.32)}" rx="3" fill="#000" opacity=".22"/>` : '')
      + (b.type === 'farm_field' ? [1, 2, 3, 4].map(k => `<line x1="${X + 3}" x2="${X + W - 3}" y1="${Y + k * H / 5}" y2="${Y + k * H / 5}" stroke="#2f4a22" stroke-width="2"/>`).join('') : '')
      + `<text x="${X + W / 2}" y="${Y + H / 2 + 5}" text-anchor="middle" font-size="${Math.min(14, W * 0.6)}" fill="#fff8e8">${d.icon}</text>`
      + (b.built ? '' : `<rect x="${X + 2}" y="${Y + H - 4}" width="${(W - 4) * Math.min(1, b.progress / SIM.bldNeed(b))}" height="3" fill="#f0a63a"/>`) + `</g>`; }
  if (ghost) for (const [x, y] of ghost.cells) out += `<rect x="${x * T}" y="${y * T}" width="${T}" height="${T}" fill="${ghost.bad ? '#ff5a3a' : '#8fd18a'}" opacity=".5"/>`;
  return out + '</svg>';
}
/* make a page's cards collapsible (v0.58.1): each titled card after the first becomes a disclosure; open or closed is remembered */
function collapsify(root, page) {
  UI.fold = UI.fold || {}; const secs = [...root.querySelectorAll(':scope > section.card')];
  secs.forEach((sec, i) => {
    if (i === 0) return; const h = sec.querySelector(':scope > h3'); if (!h) return;
    const key = page + ':' + h.textContent.trim().replace(/[^A-Za-z ]/g, '').split(' ').slice(0, 2).join(' ').toLowerCase();
    const d = document.createElement('details'); d.className = sec.className + ' fold'; if (sec.getAttribute('style')) d.setAttribute('style', sec.getAttribute('style')); if (sec.id) d.id = sec.id; d.open = UI.fold[key] !== false;
    const sum = document.createElement('summary'); sum.appendChild(h); d.appendChild(sum); while (sec.firstChild) d.appendChild(sec.firstChild);
    d.addEventListener('toggle', () => { UI.fold[key] = d.open; }); sec.replaceWith(d);
  });
}
/* animals at colonies (v0.59) */
function colAnimalsHTML(c, here) {
  const pens = SIM.colPens(c), used = SIM.colPenUsed(c), herds = (c.herds || []).filter(h => h.count > 0), ship = (S.herds || []).filter(h => h.count > 0), ranchers = SIM.colonistsOf(c).filter(p => p.cjob === 'rancher').length, dom = D.husbandry.herds.domesticAt;
  if (!pens && !herds.length && !ship.length) return '';
  return `<section class="card"><h3 style="margin:0 0 4px">Animals</h3>
   <p style="font-size:.9rem;margin:0 0 4px">Pens ${used} of ${pens}${pens ? '' : ' <span class="muted">(build a ranch to keep animals)</span>'} · ${ranchers} rancher${ranchers === 1 ? '' : 's'}${pens && !ranchers ? ' <span class="warn">(nobody tending them)</span>' : ''}</p>
   ${herds.length ? `<ul class="plain">${herds.map(h => { const d = SIM.herdDef(h); return `<li style="display:block"><strong>${esc(d.label)}</strong> × ${h.count} <span class="muted" style="font-size:.85rem">· ${h.tame >= dom ? 'domesticated' : 'taming ' + Math.round(h.tame / dom * 100) + '%'} · health ${Math.round(h.health)} · ${esc(d.uses.join(', ') || 'no use yet')}</span>${here ? ` <button class="btn small" data-hup="${h.id}">Bring 1 up</button>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted" style="font-size:.88rem;margin:0">No herds here yet. Ranchers catch local animals on their own; send animals down from the Gale, or by supply run.</p>'}
   ${here && ship.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="field fsel"><span>From the Gale’s pens</span><select id="hdown">${ship.map(h => `<option value="${h.id}">${esc(SIM.herdDef(h).label)} (${h.count})</option>`).join('')}</select></label><label class="field" style="width:80px"><span>How many</span><input type="number" id="hdn" min="1" value="2" inputmode="numeric"></label><button class="btn small" id="hdgo">Send down</button></div>` : ''}
  </section>`;
}
function wireColAnimals(m, c) {
  const g = m.querySelector('#hdgo'); if (g) g.onclick = () => { const e = SIM.herdDown(+m.querySelector('#hdown').value, c.id, +m.querySelector('#hdn').value); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); };
  m.querySelectorAll('[data-hup]').forEach(b => b.onclick = () => { const e = SIM.herdUp(c.id, +b.dataset.hup, 1); if (e) return toast(e); AUDIO.play('click'); renderAll(); });
}
/* v0.91: colony freight. Craft based at a colony (sent there, or built in its spaceport) carry its goods anywhere we say. */
function colLeaseHTML(c) {   // v0.98: requests from the mining company with a claim here
  if (!D.leases || !SIM.leaseReqs) return ''; const rq = SIM.leaseReqs().filter(r => r.place === 'col:' + c.id); if (!rq.length) return '';
  return `<section class="card" id="colreqs" style="border-color:#e0a03a"><h3 style="margin:0 0 4px">Requests (${rq.length})</h3><ul class="plain">${rq.map(r => reqItemHTML(r, SIM)).join('')}</ul></section>`;
}
function colFreightHTML(c) {
  if (!D.freight || c.indep) return '';
  const F = D.freight, day = Math.floor(S.t / SIM.DAY), mine = S.fleet.filter(q => q.base === c.id), port = c.buildings.some(b => b.built && b.type === F.colonyCraft.building);
  const aboard = SIM.jumpCraft().filter(q => !SIM.craftOut(q)), sch = (S.froutes || []).filter(r => r.from === c.id), why = port ? SIM.canColonyCraft(c.id) : '';
  const st = q => !q.built ? 'being built in the spaceport (' + Math.round((q.cprog || 0) * 100) + '%)' : q.status === 'based' ? (S.t < (q.baseAt || 0) ? 'on its way here, arrives day ' + (Math.floor(q.baseAt / SIM.DAY) + 1) : 'ready') : SIM.craftWhere(q);
  return `<section class="card" id="colfreight"><h3 style="margin:0 0 4px">📦 Freight</h3>
    <p class="muted" style="font-size:.85rem;margin:0 0 6px">Craft based here carry the colony’s goods to the Gale, our other colonies, or a station. The colony always keeps a month’s food and water back.</p>
    ${mine.length ? `<ul class="plain">${mine.map(q => `<li style="display:block;margin:3px 0"><strong>${esc(q.name)}</strong> <span class="muted" style="font-size:.85rem">${esc(st(q))}</span>
      ${q.built && q.status === 'based' && S.t >= (q.baseAt || 0) ? `<div class="row" style="gap:6px;margin-top:3px"><button class="btn small primary" data-cfsend="${q.id}">Send freight…</button><button class="btn small" data-cfhome="${q.id}">Call home</button></div>` : ''}</li>`).join('')}</ul>` : '<p class="muted" style="font-size:.88rem;margin:2px 0">No craft based here yet.</p>'}
    ${sch.length ? `<h4 style="margin:8px 0 2px">Schedules</h4><ul class="plain">${sch.map(r => `<li style="display:block">${esc((S.fleet.find(q => q.id === r.craft) || {}).name || 'a craft')} → ${esc(SIM.destName(r.to))}: spare ${esc(Object.keys(r.cargo).join(', '))} every ${r.every} days <span class="muted" style="font-size:.85rem">· next day ${Math.max(day, r.next) + 1}${r.why ? ' · held: ' + esc(r.why) : ''}</span>${holdHTML(r)} <button class="btn small" data-cfstop="${r.id}">Stop</button></li>`).join('')}</ul>` : ''}
    ${aboard.length ? `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><label class="field fsel"><span>Base a craft here</span><select id="cfcraft">${aboard.map(q => `<option value="${q.id}">${esc(q.name)}</option>`).join('')}</select></label><button class="btn small" id="cfbase">Send it to be based here</button></div>` : ''}
    ${SIM.friendColonies().length ? `<div class="row" style="gap:6px;margin-top:6px"><button class="btn small" id="cftrade">⚖ Trade with a friend’s colony…</button></div>` : ''}
    ${port ? `<div class="row" style="gap:6px;margin-top:6px"><button class="btn small" id="cfbuild"${why ? ' aria-disabled="true"' : ''}>⛭ Build a long-range hauler here</button></div>${why ? `<p class="muted" style="font-size:.85rem;margin:2px 0">${esc(why)}</p>` : ''}` : `<p class="muted" style="font-size:.85rem;margin:6px 0 0">Build a spaceport here (needs the landing hub) and the colony can build haulers of its own.</p>`}
  </section>`;
}
function wireColFreight(m, c) {
  m.querySelectorAll('[data-cfsend]').forEach(b => b.onclick = () => openFreightSheet(c.id, +b.dataset.cfsend || b.dataset.cfsend));
  m.querySelectorAll('[data-cfhome]').forEach(b => b.onclick = () => { const e = SIM.recallCraft(+b.dataset.cfhome || b.dataset.cfhome); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-cfstop]').forEach(b => b.onclick = () => { SIM.dropFreightRoute(b.dataset.cfstop); toast('Schedule stopped. A flight already under way will finish.'); renderAll(); });
  const bs = m.querySelector('#cfbase'); if (bs) bs.onclick = () => { const id = +m.querySelector('#cfcraft').value || m.querySelector('#cfcraft').value, e = SIM.baseCraft(id, c.id); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); };
  const tr = m.querySelector('#cftrade'); if (tr) tr.onclick = () => openColTradeSheet(c.id);
  const bd = m.querySelector('#cfbuild'); if (bd) bd.onclick = () => { const e = SIM.colonyCraft(c.id); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); };
}
function freightDests(fromId) {
  const out = [{ v: 'gale', to: { kind: 'gale' }, label: 'The ' + SIM.bareShip(S.shipName) }];
  for (const q of S.colonies || []) if (q.id !== fromId) out.push({ v: 'col:' + q.id, to: { kind: 'colony', id: q.id }, label: q.name + ' (our colony)' });
  for (const st of stationList()) if (st.sys) { out.push({ v: 'st:' + st.id, to: { kind: 'station', id: st.id }, label: st.name + ' (station stores)' }); out.push({ v: 'bk:' + st.id, to: { kind: 'station', id: st.id, bank: true }, label: st.name + ' (our bank there)' }); }
  return out;
}
function openColTradeSheet(colId) {   // v0.91.1 / v0.93: freight to a friend's colony flies there for real, then their captain accepts it
  const c = (S.colonies || []).find(q => q.id === colId), fc = SIM.friendColonies(); if (!c || !fc.length) return;
  const craft = SIM.basedAt(colId).filter(q => q.status === 'based');
  const T = UI.ctr = Object.assign({ dest: 0, give: 'food', gn: 100, want: '', wn: 0, craft: craft[0] ? craft[0].id : null }, UI.ctr && UI.ctr.from === colId ? UI.ctr : {}, { from: colId });
  if (!craft.some(q => q.id === T.craft)) T.craft = craft[0] ? craft[0].id : null;
  const draw = () => {
    const d = fc[T.dest] || fc[0], want = T.want && T.wn > 0 ? { kind: 'res', res: T.want, n: Math.floor(T.wn) } : null;
    const o = { from: colId, craft: T.craft, to: { kind: 'friend', to: d.to, ship: d.ship, col: { n: d.n, p: d.p, s: d.s }, want }, cargo: { [T.give]: Math.floor(T.gn) } };
    const pl = T.craft ? SIM.freightPlan(o) : null, why = !craft.length ? 'A craft based at ' + c.name + ' carries it: send one to be based here first.' : !pl ? 'That colony is somewhere we can’t fly to yet.' : SIM.canFreight(o);
    openSheet(`<h2>⚖ ${esc(c.name)} → a friend’s colony</h2>
      <p class="muted" style="font-size:.86rem;margin:0 0 6px">A craft based here flies it over. When it lands, their captain gets it in the fleet post; accepting is their say-so. If they turn it down, it comes back.</p>
      <label class="field fsel"><span>To</span><select id="ctdest">${fc.map((x, i) => `<option value="${i}"${i === T.dest ? ' selected' : ''}>${esc(x.n)} (the ${esc(x.ship)}’s colony, ${x.pop || 0} people)</option>`).join('')}</select></label>
      ${craft.length ? `<label class="field fsel"><span>Craft</span><select id="ctcraft">${craft.map(q => `<option value="${q.id}"${q.id === T.craft ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap"><label class="field fsel"><span>We send</span><select id="ctgive">${RUNRES.map(k => `<option value="${k}"${k === T.give ? ' selected' : ''}>${esc(k)} (${SIM.colSpare(c, k)} spare)</option>`).join('')}</select></label><label class="field" style="width:100px"><span>How many</span><input id="ctgn" type="number" min="1" step="10" value="${T.gn}" inputmode="numeric"></label></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><label class="field fsel"><span>In return</span><select id="ctwant"><option value=""${!T.want ? ' selected' : ''}>Nothing: a gift</option>${RUNRES.map(k => `<option value="${k}"${k === T.want ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select></label>${T.want ? `<label class="field" style="width:100px"><span>How many</span><input id="ctwn" type="number" min="1" step="10" value="${T.wn || 100}" inputmode="numeric"></label>` : ''}</div>
      ${pl ? `<p style="font-size:.9rem;margin:6px 0" role="status">${pl.out.ly} light-years${pl.out.relay ? ' (relay hop)' : ''}: there in <strong>${pl.out.days} days</strong>. Fuel ${pl.fuel}.</p>${threatLine(pl.threat)}` : ''}
      ${why ? `<p class="warn" role="alert" style="font-size:.9rem">${whyH(why)}</p>` : ''}<p id="ctmsg" role="status" class="muted"></p>
      <div class="row"><button class="btn primary" id="ctgo"${why ? ' aria-disabled="true"' : ''}>${want ? '⚖ Fly the trade over' : '📦 Fly the gift over'}</button><button class="btn" id="ctx">Close</button></div>`, sh => {
      const re = () => { if (sh.isConnected) draw(); };
      sh.querySelector('#ctdest').onchange = e => { T.dest = +e.target.value; re(); };
      const cc = sh.querySelector('#ctcraft'); if (cc) cc.onchange = e => { T.craft = +e.target.value || e.target.value; re(); };
      sh.querySelector('#ctgive').onchange = e => { T.give = e.target.value; re(); };
      sh.querySelector('#ctgn').onchange = e => { T.gn = Math.max(1, Math.floor(+e.target.value || 1)); re(); };
      sh.querySelector('#ctwant').onchange = e => { T.want = e.target.value; if (T.want && !T.wn) T.wn = 100; re(); };
      const wn = sh.querySelector('#ctwn'); if (wn) wn.onchange = e => { T.wn = Math.max(1, Math.floor(+e.target.value || 1)); re(); };
      sh.querySelector('#ctx').onclick = () => closeSheet();
      sh.querySelector('#ctgo').onclick = () => { if (why) return toast(why); const e = SIM.sendFreight(o); if (e) return toast(e); UI.ctr = null; AUDIO.play('confirm'); closeSheet(); toast('On its way to ' + d.n + '.'); renderAll(); };
    });
  };
  draw();
}
function openFreightSheet(colId, craftId) {
  setTimeout(() => tip('panel:freight'), 0);
  const c = (S.colonies || []).find(q => q.id === colId); if (!c) return; const dests = freightDests(colId);
  const R = UI.frt = Object.assign({ from: colId, craft: craftId, dest: 'gale', cargo: {}, every: 0 }, UI.frt && UI.frt.keep && UI.frt.from === colId ? UI.frt : {}, { keep: false, craft: craftId });
  const draw = focus => {
    const d = dests.find(x => x.v === R.dest) || dests[0], o = { from: colId, craft: R.craft, to: d.to, cargo: R.cargo, hire: R.hire != null ? R.hire : undefined }, pl = SIM.freightPlan(o), why = SIM.canFreight(o);
    openSheet(`<h2>📦 Freight from ${esc(c.name)}</h2>
      <label class="field fsel"><span>To</span><select id="frdest">${dests.map(x => `<option value="${esc(x.v)}"${x.v === R.dest ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
      ${pl ? `<p style="font-size:.9rem;margin:6px 0" role="status">${pl.out.ly} light-years${pl.out.relay ? ' (relay hop)' : ''}: there in <strong>${pl.out.days} days</strong>, back in about ${pl.back.days} more. Fuel ${pl.fuel} (the colony’s first, then ours). Cargo ${pl.load} of ${pl.cap}.</p>${threatLine(pl.threat)}` : ''}
      <fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Send</strong> <span class="muted" style="font-size:.82rem">(spare after a month’s supply)</span></legend><div class="row" style="flex-wrap:wrap;gap:6px">${RUNRES.map(k => `<label class="field" style="width:96px"><span>${esc(k)} <span class="muted">(${SIM.colSpare(c, k)})</span></span><input type="number" min="0" step="10" data-fq="${k}" value="${R.cargo[k] || 0}" inputmode="numeric"></label>`).join('')}</div></fieldset>
      ${guardPick(R, colId)}
      <label class="row" style="min-height:40px;gap:6px"><input type="checkbox" id="frrep"${R.every ? ' checked' : ''} style="width:22px;height:22px"> Repeat every <input type="number" id="frevery" min="3" max="120" value="${R.every || 15}" style="width:70px" inputmode="numeric"> days (sends whatever is spare, up to these amounts)</label>
      ${why ? `<p class="warn" role="alert" style="font-size:.9rem">${whyH(why)}</p>` : ''}
      <div class="row"><button class="btn primary" id="frgo"${why ? ' aria-disabled="true"' : ''}>📦 Send</button><button class="btn" id="frx">Close</button></div>`, sh => {
      const re = sel => { if (!sh.isConnected || R.busy) return; R.busy = true; R.keep = true; try { draw(sel); } finally { R.busy = false; } };
      sh.querySelector('#frdest').onchange = e => { R.dest = e.target.value; re('#frdest'); };
      sh.querySelectorAll('[data-fq]').forEach(i => i.onchange = () => { R.cargo[i.dataset.fq] = Math.max(0, Math.floor(+i.value || 0)); re(`[data-fq="${i.dataset.fq}"]`); });
      wireGuardPick(sh, R, re);
      sh.querySelector('#frrep').onchange = e => { R.every = e.target.checked ? (+sh.querySelector('#frevery').value || 15) : 0; };
      sh.querySelector('#frevery').onchange = e => { if (R.every) R.every = +e.target.value || 15; };
      sh.querySelector('#frx').onclick = () => { UI.frt = null; closeSheet(); };
      sh.querySelector('#frgo').onclick = () => {
        const w = SIM.canFreight(o); if (w) return toast(w);
        const e = SIM.sendFreight(o); if (e) return toast(e);
        if (R.every) { const e2 = SIM.addFreightRoute({ from: colId, craft: R.craft, to: d.to, every: R.every, cargo: R.cargo, hire: R.hire }); if (e2) toast(e2); else { const rt = S.froutes[S.froutes.length - 1]; rt.next = Math.floor(S.t / SIM.DAY) + rt.every; rt.runs = 1; } }
        UI.frt = null; AUDIO.play('confirm'); closeSheet(); renderAll(); announce('The freight is on its way.');
      };
    });
    if (focus) { const el = document.querySelector('.sheet ' + focus); if (el) el.focus(); }
  };
  draw();
}
/* v0.92: the colony market: colonists' businesses, the colony treasury, and the tax and share we set */
function colBizHTML(c) {
  const B = D.economy && D.economy.business && D.economy.business.colony; if (!B || !S.econ) return '';
  const mk = c.buildings.some(b => b.built && b.type === B.needs), open = (c.biz || []).filter(b => b.open), R = SIM.econReport();
  const adults = SIM.colonistsOf(c).filter(p => p.state === 'colony' && SIM.ageOf(p) >= 18 && !open.some(b => b.owner === p.id));
  const z = UI.cbz && UI.cbz.col === c.id && !UI.cbz.done ? UI.cbz : (UI.cbz = { col: c.id, who: adults[0] ? adults[0].id : 'ship', kind: D.economy.business.kinds[0].id, by: 'ship', share: Math.round(D.economy.business.backing.defaultShare * 100) });
  const why = mk ? SIM.canColBiz(c.id, z.who, z.kind, { by: z.by, share: z.share / 100 }) : '';
  return `<section class="card" id="colbiz"><h3 style="margin:0 0 4px">🏪 Market and taxes</h3>
    <div class="kv"><span>Colony treasury</span><span><strong>${CR(c.treasury || 0)}</strong>${c.taxed ? ' · ' + CR(c.taxed) + ' tax yesterday' : ''}</span><span>Sent to the Gale</span><span>${CR(c.remitted || 0)} so far</span></div>
    ${c.indep ? '<p class="muted" style="font-size:.86rem;margin:4px 0">Independent: they set their own taxes now. Shares in businesses we backed still come to us.</p>' : `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end;margin-top:4px"><label class="field" style="width:120px"><span>Business tax %</span><input id="cbtax" type="number" min="0" max="${Math.round(B.taxMax * 100)}" step="1" value="${Math.round(SIM.colTax(c) * 100)}" inputmode="numeric"></label><label class="field" style="width:150px"><span>Weekly share to the Gale %</span><input id="cbremit" type="number" min="0" max="${Math.round(B.remitMax * 100)}" step="5" value="${Math.round(SIM.colRemit(c) * 100)}" inputmode="numeric"></label><button class="btn small" id="cbset">Set</button></div>
     <p class="muted" style="font-size:.82rem;margin:2px 0">Above ${Math.round(B.taxDefault * 100)}% tax or a ${Math.round(B.remitDefault * 100)}% share, colonists slowly grow less loyal.</p>`}
    ${!c.indep && D.commodities && D.commodities.surplus ? `<label class="row" style="min-height:40px;gap:6px"><input type="checkbox" data-surplus="${c.id}"${c.sellSurplus ? ' checked' : ''} style="width:22px;height:22px"> Sell our surplus on our own, once a week <span class="muted" style="font-size:.82rem">(keeps ${D.commodities.surplus.keepDays.food} days of food and water for everyone; ${c.surplusSold ? CR(c.surplusSold) + ' so far' : 'nothing sold yet'})</span></label>` : ''}
    ${open.length ? `<ul class="plain">${open.map(b => { const k = SIM.bizKind(b.kind), p = S.people[b.owner]; return `<li style="display:block;margin:4px 0"><strong>${esc(b.name)}</strong> <span class="muted" style="font-size:.85rem">${esc(k.label)} · ${b.company ? 'the Gale’s own' : 'run by ' + esc(p ? nameFor(p) : '?')}${b.backer ? ' · backed by ' + (b.backer === 'ship' ? 'the ship' : 'you') + ' for ' + Math.round(b.share * 100) + '%' : ''} · ${CR(b.today || 0)} yesterday</span> <button class="btn small danger" data-cbshut="${esc(b.id)}">Close</button></li>`; }).join('')}</ul>` : ''}
    ${mk ? `<details${UI.cbz && UI.cbz.col === c.id && UI.cbz.touched ? ' open' : ''}><summary>Start or back a business here</summary>${bizDealFields(z, adults, { captain: false, kinds: D.economy.business.kinds, cost: Math.round(B.startCost * R.price) })}${why ? `<p class="warn" style="font-size:.86rem;margin:4px 0" role="alert">${whyH(why)}</p>` : ''}<button class="btn small primary" id="bzgo"${why ? ' aria-disabled="true"' : ''}>Open it</button></details>` : `<p class="muted" style="font-size:.86rem;margin:4px 0">Build a market and colonists can open businesses here.</p>`}
  </section>`;
}
function wireColBiz(m, c) {
  const sp = m.querySelector('[data-surplus]'); if (sp) sp.onchange = () => { const e = SIM.setSurplus(c.id, sp.checked); if (e) return toast(e); AUDIO.play('confirm'); tip('panel:surplus'); renderMain(); focusSel('[data-surplus]'); };
  const st = m.querySelector('#cbset'); if (st) st.onclick = () => { const e = SIM.setColonyTax(c.id, (+m.querySelector('#cbtax').value || 0) / 100, (+m.querySelector('#cbremit').value || 0) / 100); if (e) return toast(e); AUDIO.play('confirm'); toast('Colony taxes set.'); renderMain(); };
  m.querySelectorAll('[data-cbshut]').forEach(b => b.onclick = () => { const e = SIM.closeColBiz(c.id, b.dataset.cbshut); if (e) return toast(e); renderMain(); });
  const z = UI.cbz; if (!z || z.col !== c.id) return; m.querySelectorAll('#colbiz select, #colbiz input').forEach(el => el.addEventListener('change', () => { z.touched = true; }));
  wireBizDeal(m, () => SIM.canColBiz(c.id, z.who, z.kind, { by: z.by, share: z.share / 100 }), () => SIM.openColBiz(c.id, z.who, z.kind, { by: z.by, share: z.share / 100 }), z);
}
function viewColony(m, c) {
  const pl = SIM.planetById(c.planet), st = SIM.colonyStats(c), ps = SIM.colonistsOf(c), here = SIM.colonyHere(c), net = SIM.colonyNet(c), slots = SIM.colonySlots(c), mode = CB().mode;
  const B = D.colonies.buildings.filter(b => !b.founding);
  m.innerHTML = `<button class="btn small" id="colback">← All colonies</button>
   <section class="card"><h3 id="colhead" tabindex="-1" style="margin:4px 0 2px">${esc(c.name)} <span class="muted" style="font-weight:400;font-size:.85rem">· ${esc(pl.name)} · ${esc(pl.atmosphere)} air · founded day ${c.founded + 1}</span></h3>
    <p style="margin:2px 0;font-size:.9rem">${ps.length} people · beds ${st.beds}${st.breathe ? '' : ' (' + st.sealedBeds + ' sealed)'}${st.tents ? ' · ' + st.tents + ' in pressure tents until homes are built' : ''} · power ${st.power >= 0 ? '+' : ''}${st.power} · water +${Math.round(st.water * 10) / 10}/day · defense ${st.defense} · loyalty ${Math.round(c.loyalty)}</p>
    <p style="margin:2px 0;font-size:.9rem">${Object.entries(c.res).filter(([, v]) => v >= 1).map(([k, v]) => k + ' ' + Math.floor(v)).join(' · ')}</p>
    ${st.power < 0 ? '<p class="bad" style="margin:2px 0">▲ Not enough power: everything works at 60%. Build a solar array.</p>' : ''}${!st.breathe && st.sealedBeds < ps.length ? '<p class="bad" style="margin:2px 0">▲ Not enough sealed beds for the air here: people are getting sick.</p>' : ''}</section>
   ${(() => { if (!SIM.colonyRelayWhy || !D.fleet || !D.fleet.relay) return ''; const RP = SIM.relayPoints(), mine = (S.relays || []).find(r => r.sys === c.sys), why = SIM.colonyRelayWhy(c.id);   // v0.118: settlement relays
     return `<section class="card" id="colrelay"><p style="margin:0">📡 ${mine && !mine.done ? 'Relay under construction: ' + Math.max(1, Math.ceil((mine.until - S.t) / SIM.DAY)) + ' days left' : RP[c.sys] ? '<strong>Relay point</strong> <span class="muted" style="font-size:.85rem">· hops to any other relay point take hours</span>' : why ? '<span class="muted" style="font-size:.88rem">Relay: ' + esc(why) + '</span>' : 'This settlement can build a relay from its own stores: ' + esc(Object.entries(D.fleet.relay.cost).map(([a, b]) => b + ' ' + a).join(', ')) + ', about ' + D.fleet.relay.settlement.buildDays + ' days.'}</p>${why === '' ? '<div class="row" style="margin-top:6px"><button class="btn small" id="colrelaygo">📡 Build a relay here</button></div>' : ''}</section>`; })()}
   ${colonyBuilderHTML(c)}
   ${govHTML(c, ps, here)}
   ${colony3HTML(c, here)}
   <section class="card"><h3 style="margin:0 0 4px">Buildings</h3><ul class="plain">${c.buildings.map(b => { const d = D.colonies.buildings.find(x => x.id === b.type), lk = SIM.bldLinked(c, b, net); return `<li style="display:block;margin:3px 0"><strong>${d.icon} ${esc(d.label)}</strong> <span class="muted" style="font-size:.85rem">· ${b.built ? (b.cond < 30 ? '<span class="bad">broken</span>' : 'working') : 'being built ' + Math.round(b.progress / SIM.bldNeed(b) * 100) + '%'}${lk ? '' : ' · <span class="bad">▲ not linked to a path</span>'}${d.jobs ? ' · jobs: ' + Object.entries(d.jobs).map(([j, n]) => n + ' ' + D.colonies.jobs.find(x => x.id === j).label.toLowerCase()).join(', ') : ''}</span></li>`; }).join('')}</ul></section>
   <section class="card"><h3 style="margin:0 0 4px">People</h3><p class="muted" style="font-size:.82rem;margin:0 0 6px">Jobs fill themselves as buildings finish; pick one by hand and it stays put. Places: ${Object.entries(slots).map(([j, n]) => n + ' ' + D.colonies.jobs.find(x => x.id === j).label.toLowerCase()).join(', ') || 'none yet'}; builders are always welcome.</p>
    ${(() => { const J = D.colonies.jobs, jl = id => (J.find(x => x.id === id) || {}).label || 'No job', used = [...new Set(ps.map(p => p.cjob).filter(Boolean))];   /* v0.161: the colony's people as a table: search, sort, filters, pages, portraits */
      return pkReg({ key: 'colppl:' + c.id, view: true, caption: c.name + ' people', people: ps, picked: [], sortDefault: 'job', sortDir: 1, empty: 'Nobody lives here yet.',
        cols: [{ id: 'job', label: 'Job', val: p => p.state === 'colony' ? jl(p.cjob) : '~', show: p => p.state === 'colony_reviving' ? '<span class="muted">waking up</span>' : esc(((J.find(x => x.id === p.cjob) || {}).icon || '') + ' ' + jl(p.cjob)) + (p.groggyUntil > S.t ? ' <span class="muted" style="font-size:.8rem">· groggy</span>' : '') }].concat(personCols()),
        onlyFilters: used.map(j => ['job:' + j, ((J.find(x => x.id === j) || {}).icon || '') + ' ' + jl(j), p => p.cjob === j]).concat([['hurt', 'Hurt or ill', p => !!p.injured || (p.health != null && p.health < 60)], ['low', 'Low mood', p => (p.morale == null ? 50 : p.morale) < 40]]),
        extraLabel: 'Set job', extra: p => p.state === 'colony' ? `<select data-cjob="${p.id}" aria-label="Job for ${esc(nameFor(p))}">${J.map(j => `<option value="${j.id}"${p.cjob === j.id ? ' selected' : ''}>${j.icon} ${esc(j.label)}</option>`).join('')}</select>${here ? ` <button class="btn small" data-cup="${p.id}">Up to the Gale</button>` : ''}` : '',
        onPick: () => {} }); })()}</section>
   ${colAnimalsHTML(c, here)}
   ${colLeaseHTML(c)}${colFreightHTML(c)}
   ${colBizHTML(c)}
   ${here ? `<section class="card"><h3 style="margin:0 0 4px">The Gale is overhead</h3><div class="row" style="gap:6px;flex-wrap:wrap"><select id="ctk">${CRES.map(k => `<option value="${k}">${k}</option>`).join('')}</select><input type="number" id="ctn" min="1" value="20" style="width:80px" aria-label="Amount"><button class="btn small" id="cdown">Send down</button><button class="btn small" id="cup">Bring up</button></div>
     ${SIM.working().filter(p => !p.isCaptain).length ? `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${(() => { UI.cmvPick = UI.cmvPick && SIM.working().some(p => p.id === UI.cmvPick && !p.isCaptain) ? UI.cmvPick : null; return pickOneButton('cmv', 'Who goes down to live here', () => SIM.working().filter(p => !p.isCaptain), UI.cmvPick, id => { UI.cmvPick = id; renderMain(); focusSel('#cmvgo'); }); })()}<input type="hidden" id="cmv" value="${esc(UI.cmvPick || '')}"><button class="btn small" id="cmvgo"${UI.cmvPick ? '' : ' aria-disabled="true"'}>Send down to live here</button></div>` : ''}</section>` : '<p class="muted" style="font-size:.85rem">When the Gale is in this system you can send supplies and people down, or bring them up.</p>'}
   <section class="card"><h3 style="margin:0 0 4px">Colony log</h3><ul class="plain" style="font-size:.88rem">${c.log.slice(-12).reverse().map(l => `<li style="display:block"><span class="muted">Day ${Math.floor(l.t / SIM.DAY) + 1}</span> ${linkNames(esc(l.text))}</li>`).join('')}</ul></section>`;
  collapsify(m, 'col');
  const re = sel => { renderMain(); if (sel) focusSel(sel); };
  wireGov(m, c, re);
  { const rb = $('#colrelaygo'); if (rb) rb.onclick = () => { const e = SIM.buildColonyRelay(c.id); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('build'); tip('panel:colonyrelay'); toast('📡 ' + c.name + ' is building a relay.'); re('#colrelay'); }; }
  wireColony3(m, c, re);
  wireColAnimals(m, c);
  wireColFreight(m, c); wireReqs(m, SIM);
  wireColBiz(m, c);
  wireColonyBuilder(m, c);
  $('#colback').onclick = () => { UI.colony = null; re(); };
  m.querySelectorAll('[data-cjob]').forEach(sl => sl.onchange = () => { SIM.setColonyJob(sl.dataset.cjob, sl.value); toast('Job set.'); });
  m.querySelectorAll('[data-cup]').forEach(b => b.onclick = () => { const e = SIM.moveToShip(b.dataset.cup); if (e) return toast(e); renderAll(); });
  m.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
  const dn = $('#cdown'); if (dn) { dn.onclick = () => { const e = SIM.shipToColony(c.id, $('#ctk').value, +$('#ctn').value); if (e) return toast(e); renderAll(); }; $('#cup').onclick = () => { const e = SIM.colonyToShip(c.id, $('#ctk').value, +$('#ctn').value); if (e) return toast(e); renderAll(); }; }
  const mv = $('#cmvgo'); if (mv) mv.onclick = () => { if (!$('#cmv').value) return toast('Choose who goes first.'); const e = SIM.moveToColony($('#cmv').value, c.id); if (e) return toast(e); UI.cmvPick = null; renderAll(); };
}
function viewCodex(m) {
  const all = SIM.allKnownSpecies(), studying = S.rooms.filter(r => r.type === 'xeno_lab' && r.study).map(r => SIM.speciesById(r.study)).filter(Boolean), cap = SIM.holdCap(), held = SIM.heldTotal();
  const byPlanet = {}; for (const sp of all) (byPlanet[sp.planet] = byPlanet[sp.planet] || []).push(sp);
  const LV = ['unseen', '◔ seen', '◑ sampled', '● studied'];
  m.innerHTML = `<section class="card"><h3 style="margin:0 0 4px">Codex</h3><p class="muted" style="margin:0;font-size:.88rem">Every species you've seen. Survey landings and scouting parties find them; sample collecting or a live capture lets the xenobiology lab study them (people on "Studying a specimen"). Studying reveals what they're good for and how tame they can become.</p>
    <p style="margin:6px 0 0;font-size:.9rem">${all.length} species known · holding ${held} of ${cap} live specimens${cap ? '' : ' (build a xenobiology lab to hold them)'} · ${studying.length ? 'studying ' + studying.map(f => esc(f.name) + ' (' + Math.round(f.study / D.fauna.study.need * 100) + '%)').join(', ') : 'no lab is studying anything'} · Crew → Animals → Labs</p></section>
   ${breedsHTML()}
   ${all.length ? Object.entries(byPlanet).map(([pid, list]) => { const pl = SIM.planetById(pid); return `<h3>${esc(pl.name)} <span class="muted" style="font-weight:400;font-size:.85rem">${esc(D.planets.biomes.find(b => b.id === pl.biome).label)}</span></h3>` + list.map(sp => `<article class="card" style="display:flex;gap:10px;align-items:flex-start">${creatureSVG(sp, 96)}<div style="flex:1"><strong>${esc(sp.name)}</strong> <span class="muted" style="font-size:.85rem">${LV[sp.known]}${sp.held ? ' · ' + sp.held + ' held' : ''}${sp.pop < 100 ? ' · wild numbers ' + sp.pop + '%' : ''}</span>${speciesInfo(sp).map(t => `<p style="margin:3px 0;font-size:.88rem">${esc(t)}</p>`).join('')}
      <div class="row" style="margin-top:4px">${sp.known === 2 || (sp.known < 3 && sp.held) ? `<button class="btn small" data-study="${sp.id}"${studying.includes(sp) ? ' aria-pressed="true"' : ''}>${studying.includes(sp) ? 'Being studied' : 'Study this'}</button>` : ''}${sp.pop > 0 ? `<button class="btn small" data-sphunt="specimen_hunt:${sp.id}">Capture</button><button class="btn small" data-sphunt="hunt:${sp.id}">Hunt</button>` : '<span class="bad" style="font-size:.85rem">Gone from the wild</span>'}${sp.held ? `<button class="btn small" data-release="${sp.id}">Release</button>` : ''}</div></div></article>`).join(''); }).join('') : '<p class="muted">No life found yet. Scan a world, then send a survey landing.</p>'}`;
  m.querySelectorAll('[data-brename]').forEach(b => b.onclick = () => { const k = b.dataset.brename, inp = m.querySelector(`[data-bname="${k}"]`), e = SIM.renameBreed(k, inp.value); if (e) return toast(e); toast('Named.'); renderMain(); });
  m.querySelectorAll('[data-bclone]').forEach(b => b.onclick = () => { const e = SIM.startClone(b.dataset.bclone); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-study]').forEach(b => b.onclick = () => { const e = SIM.setStudy(b.dataset.study); if (e) return toast(e); toast('The lab is on it. Assign someone to "Studying a specimen".'); renderMain(); });
  m.querySelectorAll('[data-sphunt]').forEach(b => b.onclick = () => { const [t, id] = b.dataset.sphunt.split(':'); UI.mission = Object.assign(UI.mission || { team: [], supplies: false }, { type: t, target: id }); UI.spaceSeg = 'missions'; renderMain(); focusSel(`[data-mt="${t}"]`); });
  m.querySelectorAll('[data-release]').forEach(b => b.onclick = () => { const e = SIM.releaseSpecimens(b.dataset.release); if (e) return toast(e); toast('Released.'); renderMain(); });
}
function breedsHTML() {
  const B = SIM.ourBreeds(); if (!B.length) return '';
  return `<section class="card"><h3 style="margin:0 0 4px">Our breeds</h3><p class="muted" style="margin:0 0 6px;font-size:.85rem">Animals that exist nowhere else: hybrids we made. Name them, clone them (a cloning lab), cross them again, eat them, or give them to other peoples. Sterile breeds sometimes turn fertile when cloned or exposed in the mutation lab. Every breed aboard lifts morale a little and adds research.</p>
   ${B.map(b => { const h = b.g.hybrid; return `<article class="card" style="display:flex;gap:10px;align-items:flex-start">${creatureSVG({ look: h.look, hues: h.hues, size: h.size, known: 3, desc: b.g.label }, 72)}<div style="flex:1;min-width:0"><strong>${esc(b.g.label)}</strong> <span class="muted" style="font-size:.85rem">· generation ${h.gen || 2} · ${b.count} aboard</span>
     <p style="margin:2px 0;font-size:.88rem"><span class="${h.fertile ? 'ok' : 'warn'}">${h.fertile ? '★ Fertile: breeds on its own' : '● Sterile: clone it to make more'}</span> · from ${esc((h.parents || []).join(' and '))}</p>
     <div class="row" style="gap:6px;flex-wrap:wrap"><input data-bname="${b.key}" value="${esc(b.g.label)}" maxlength="40" aria-label="Name for this breed" style="flex:1;min-width:120px"><button class="btn small" data-brename="${b.key}">Name it</button><button class="btn small" data-bclone="${b.key}">Clone (${esc(Object.entries(D.husbandry.genes.animal.cost).map(([k, v]) => v + ' ' + k).join(', '))})</button></div></div></article>`; }).join('')}</section>`;
}
function openShoreLeave() {
  const L = D.events.shoreLeave, pl = SIM.planetById(S.map.at), pick = new Set();
  const draw = sh => { const crew = SIM.working().filter(p => !p.isCaptain && !SIM.inBrig(p)), why = SIM.canShoreLeave([...pick]);
    sh.querySelector('#slbody').innerHTML = `<p>Up to ${L.max} crew go down to ${esc(pl.name)} for ${L.days} days. They come back happier (a little changed by the world, and now and then with a sprain).</p>
      ${pkReg({ key: 'shore', attr: 'sl', people: crew, picked: [...pick], max: L.max, cols: personCols(), sortDefault: 'morale', sortDir: -1, teamLabel: 'Going', onPick: ids => { pick.clear(); ids.forEach(x => pick.add(x)); draw(sh); }, redraw: () => draw(sh) })}
      <p class="${why ? 'warn' : 'ok'}" style="font-size:.88rem">${esc(why || pick.size + ' going.')}</p><button class="btn primary" id="slgo"${why ? ' aria-disabled="true"' : ''}>Send them down</button>`;
    sh.querySelectorAll('[data-sl]').forEach(x => x.onchange = () => { if (x.checked) pick.add(x.dataset.sl); else pick.delete(x.dataset.sl); draw(sh); focusSel(`[data-sl="${x.dataset.sl}"]`); });
    sh.querySelector('#slgo').onclick = () => { const e = SIM.shoreLeave([...pick]); if (e) return toast(e); AUDIO.play('confirm'); closeSheet(); renderAll(); }; };
  openSheet(`<h2>Shore leave on ${esc(pl.name)}</h2><div id="slbody"></div>`, sh => draw(sh));
}
function openWorld(pid) {
  const p = SIM.planetById(pid), M = S.map, sel = SIM_sys(M.here); if (!p) return;
  openSheet(`<h2 style="margin:0">${esc(p.name)}</h2><p class="muted" style="margin:2px 0 6px">${esc(planetLine(p))}${p.note ? ' · ' + esc(p.note) : ''}</p><div class="row">${planetActs(p, sel, M, M.trip)}</div>
    <p class="muted" style="font-size:.85rem">Only the world the Gale orbits can be scanned from the bridge. Craft missions can reach any world in this system.</p>`,
    sh => { sh.querySelectorAll('[data-fly]').forEach(b => b.onclick = () => { const e = SIM.flyTo(b.dataset.fly); if (e) return toast(e); AUDIO.play('confirm'); closeSheet(); renderAll(); });
      sh.querySelectorAll('[data-scan]').forEach(b => b.onclick = () => { closeSheet(); UI.mission = Object.assign(UI.mission || { team: [], supplies: false }, { type: 'orbital_scan', target: b.dataset.scan }); UI.spaceSeg = 'missions'; renderMain(); }); });
}
function planetActs(p, sel, M, tr) {
  if (sel.id !== M.here || tr) return '';
  if (M.hop && M.hop.to === p.id) return `<span class="warn" style="font-size:.85rem">▶ Under way · ${Math.max(1, Math.ceil((M.hop.end - S.t) / 60))}h</span>`;
  if (M.at === p.id) return `<span class="row" style="gap:4px"><span class="ok" style="font-size:.85rem">🛰 In orbit</span>${p.scan < 1 && !M.hop ? `<button class="btn small" data-scan="${p.id}">Scan</button>` : ''}${!M.hop && (D.events.shoreLeave.air.includes(p.atmosphere) && p.scan >= 1 || (S.colonies || []).some(c => c.planet === p.id)) ? `<button class="btn small" data-leave="${p.id}">Shore leave…</button>` : ''}</span>`;
  const h = SIM.hopFor(p.id); return h && !M.hop ? `<button class="btn small" data-fly="${p.id}">Fly here · ${h.hours}h${h.fuel ? ', ' + h.fuel + ' fuel' : ''}</button>` : '';
}
function mapBranch() { const b = SIM.brOf(SIM_sys(S.map.here)); return UI.mapBr != null ? UI.mapBr : (b === '*' ? '' : b); }
function viewMap(m) {
  const BR = mapBranch(), branches = SIM.fleetBranches ? SIM.fleetBranches() : [{ code: '' }], marks = SIM.fleetMarks ? SIM.fleetMarks() : [], showSys = sy => SIM.inBranch(sy, BR);
  const M = S.map, sel = SIM_sys(UI.sysSel) || SIM_sys(M.here), tr = M.trip, use3dMap = V3D.ok && !UI.settings.flat, mode = UI.mapMode || (tr ? 'cluster' : 'system');
  const W = D.cluster.size[0], H = D.cluster.size[1], hereS = SIM_sys(M.here), rng = SIM.sensorRange();
  let svg = `<svg id="starmap" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Star map of the cluster. Every system is also listed below." style="background:#0b1120;border-radius:12px;display:block">`;
  for (let i = 0; i < 70; i++) { const a = (i * 7919) % W, b = (i * 104729) % H; svg += `<circle cx="${a}" cy="${b}" r="0.18" fill="#f4ead2" opacity=".35"/>`; }
  if (!tr) svg += `<circle cx="${hereS.x}" cy="${hereS.y}" r="${rng}" fill="none" stroke="#4fc2b2" stroke-width="0.25" stroke-dasharray="1 1" opacity=".6"/>`;
  if (tr) { const a = tr.via || SIM_sys(tr.from), b = SIM_sys(tr.to), k = Math.min(1, (S.t - tr.start) / (tr.end - tr.start));
    svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#f0a63a" stroke-width="0.4" stroke-dasharray="1.2 0.8"/><polygon points="${a.x + (b.x - a.x) * k},${a.y + (b.y - a.y) * k - 1.2} ${a.x + (b.x - a.x) * k + 1},${a.y + (b.y - a.y) * k + 0.8} ${a.x + (b.x - a.x) * k - 1},${a.y + (b.y - a.y) * k + 0.8}" fill="#f0a63a"/>`; }
  else if (sel && sel.id !== M.here) svg += `<line x1="${hereS.x}" y1="${hereS.y}" x2="${sel.x}" y2="${sel.y}" stroke="#4fc2b2" stroke-width="0.3" stroke-dasharray="0.6 0.6"/>`;
  for (const sy of M.systems) {
    if (!showSys(sy)) continue;
    const lv = SIM.chartLevel(sy), st = D.cluster.starTypes.find(t => t.id === sy.star);
    const col = lv ? st.hex : '#6a6e6a', shape = lv ? STARSHAPE[st.shape] : STARSHAPE.circle;
    svg += `<g data-sys="${sy.id}" style="cursor:pointer" fill="${col}" stroke="${col}">${shape(sy.x, sy.y, lv ? 1.4 : 0.8)}<circle cx="${sy.x}" cy="${sy.y}" r="4" fill="transparent" stroke="none"/></g>`;
    if (SIM.knownVillages && lv) { const kv = SIM.knownVillages(sy.id); if (kv.length) svg += `<text aria-hidden="true" data-vmark="1" x="${sy.x + 1.9}" y="${sy.y - 1.3}" font-size="1.7" fill="#9fd36a" stroke="#0e1a1e" stroke-width="0.1">⌂${kv.length > 1 ? kv.length : ''}</text>`; }   // v0.105: places we've found
    if (sy.id === M.here && !tr) svg += `<circle cx="${sy.x}" cy="${sy.y}" r="3" fill="none" stroke="#f0a63a" stroke-width="0.5"/>`;
    if (sel && sy.id === sel.id) svg += `<circle cx="${sy.x}" cy="${sy.y}" r="3.8" fill="none" stroke="#f1e6d0" stroke-width="0.3" stroke-dasharray="0.8 0.5"/>`;
    svg += `<text x="${sy.x}" y="${sy.y + 4.6}" text-anchor="middle" font-size="2.3" fill="${lv ? '#f1e6d0' : '#8a8e8a'}">${lv ? esc(sy.name) : 'uncharted'}</text>`;
  }
  if (branches.length > 1 && SIM_sys(D.cluster.home.id)) { const hs = SIM_sys(D.cluster.home.id); svg += `<g aria-hidden="true"><circle cx="${hs.x + 2.6}" cy="${hs.y - 2.6}" r="1.3" fill="none" stroke="#b58cff" stroke-width="0.45"/><circle cx="${hs.x + 2.6}" cy="${hs.y - 2.6}" r="0.55" fill="#b58cff"/><text x="${hs.x + 4.4}" y="${hs.y - 2}" font-size="1.9" fill="#cdb4ff">portal</text></g>`; }
  for (const k of marks) { const sy = SIM_sys(k.sys); if (!sy || !showSys(sy)) continue;
    if (k.kind === 'ship') { let x = sy.x, y = sy.y; const to = k.to && SIM_sys(k.to); if (to && showSys(to)) { x = sy.x + (to.x - sy.x) * k.k; y = sy.y + (to.y - sy.y) * k.k; } svg += `<g aria-hidden="true"><polygon points="${x},${y - 2.4} ${x + 1.4},${y - 0.4} ${x - 1.4},${y - 0.4}" fill="#7fd3ff" stroke="#0b1120" stroke-width="0.2"/><text x="${x}" y="${y - 2.9}" text-anchor="middle" font-size="1.8" fill="#7fd3ff">${esc(k.ship)}</text></g>`; }
    else svg += `<rect aria-hidden="true" x="${sy.x - 2.6}" y="${sy.y + 1.2}" width="1.3" height="1.3" fill="#7fd3ff"/>`; }
  if (SIM.flightsOnMap) for (const f of SIM.flightsOnMap()) { const a = SIM_sys(f.a), b = SIM_sys(f.b); if (!a || !b || !showSys(a) || !showSys(b)) continue; const x = a.x + (b.x - a.x) * f.k, y = a.y + (b.y - a.y) * f.k;   // v0.93: our craft in flight
    svg += `<g aria-hidden="true" data-flight="1"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#7fd3ff" stroke-width="0.2" stroke-dasharray="0.5 0.7" opacity=".7"/><path d="M${x} ${y - 1} l0.9 1.6 l-1.8 0Z" fill="#7fd3ff" stroke="#0e1a1e" stroke-width="0.15"/></g>`; }
  if (trafficOn() && UI.mapTraffic !== 'none') for (const f of SIM.trafficNow()) { if (f.docked || (UI.mapTraffic && UI.mapTraffic !== 'all' && f.kind !== UI.mapTraffic)) continue; const a = SIM_sys(f.from), b = SIM_sys(f.to); if (!a || !b || !showSys(a) || !showSys(b)) continue; const K = D.traffic.kinds[f.kind] || {}, x = a.x + (b.x - a.x) * f.k, y = a.y + (b.y - a.y) * f.k;   // v0.104: traffic
    svg += `<g aria-hidden="true" data-traffic="1"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${K.color}" stroke-width="0.12" stroke-dasharray="0.3 0.9" opacity=".45"/><text x="${x}" y="${y + 0.6}" font-size="1.8" text-anchor="middle" fill="${K.color}" stroke="#0e1a1e" stroke-width="0.12">${K.icon}</text></g>`; }
  { const RP = SIM.relayPoints ? SIM.relayPoints() : {}; for (const id in RP) { const sy = SIM_sys(id); if (!sy || !showSys(sy)) continue; svg += `<g aria-hidden="true"><path d="M${sy.x - 3.4} ${sy.y - 1.2} l0.8 -1.2 l0.8 1.2 l0.8 -1.2" fill="none" stroke="#9fe6ff" stroke-width="0.35"/></g>`; } }
  const stns = STN() && window.SIM === HOME ? stationList().filter(x => x.sys || x.dest) : [];   // v0.83: stations on the star map
  for (const x of stns) { const sy = SIM_sys(x.moving ? x.dest : x.sys); if (!sy || !showSys(sy)) continue;
    svg += `<g aria-hidden="true"><path d="M${sy.x + 2.2} ${sy.y + 0.4} l1.1 1.1 l-1.1 1.1 l-1.1 -1.1Z" fill="${x.moving ? 'none' : '#f0a63a'}" stroke="#f0a63a" stroke-width="0.35"/><text x="${sy.x + 3.6}" y="${sy.y + 2.2}" font-size="1.7" fill="#f0c27a">${esc(x.name)}${x.moving ? ' (arriving)' : ''}</text></g>`; }
  svg += '</svg>';
  const mineHere = id => marks.filter(k => k.sys === id);
  const lv = SIM.chartLevel(sel), st = D.cluster.starTypes.find(t => t.id === sel.star), trip = SIM.tripFor(sel.id), why = SIM.canTravel(sel.id);
  m.innerHTML = `${tr ? `<section class="card" id="underway"><h3 style="margin:0 0 4px">${tr.stopped ? '⏸ Stopped in deep space' : 'Under way to ' + esc(SIM_sys(tr.to).name)}</h3>${bar((S.t - tr.start) / (tr.end - tr.start) * 100, 'Crossing')}<p class="muted" style="margin:4px 0 0;font-size:.88rem">${tr.stopped ? 'Holding between ' + esc((SIM_sys(tr.from) || {}).name || 'the stars') + ' and ' + esc(SIM_sys(tr.to).name) + '. Resume (' + (tr.owed || 0) + ' fuel), or pick any star on the map and set a new course from here.' : tr.ly + ' light-years. Arrives in about ' + Math.max(0, Math.ceil((tr.end - S.t) / 60)) + ' game hours. Missions wait until the ship arrives.'}</p>
     <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${tr.stopped ? '<button class="btn small primary" id="tresume">▶ Resume to ' + esc(SIM_sys(tr.to).name) + '</button>' : SIM.canStop && SIM.canStop() === '' ? '<button class="btn small" id="tstop">⏸ Stop here</button>' : ''}</div>${findsHTML()}</section>` : ''}
   ${!tr && M.hop ? `<section class="card" id="underway"><h3 style="margin:0 0 4px">${M.hop.stopped ? '⏸ Stopped between worlds' : 'Under way to ' + esc(SIM.planetById(M.hop.to).name)}</h3><div class="row" style="gap:6px;flex-wrap:wrap">${M.hop.stopped ? '<button class="btn small primary" id="tresume">▶ Resume</button>' + SIM_sys(M.here).planets.filter(p => p.id !== M.hop.to).map(p => `<button class="btn small" data-rehop="${p.id}">Head for ${esc(p.name)}</button>`).join('') : SIM.canStop() === '' ? '<button class="btn small" id="tstop">⏸ Stop here</button>' : ''}</div></section>` : ''}
   ${branches.length > 1 ? `<div class="pal" role="group" aria-label="Which galaxy" style="margin:0 0 6px">${branches.map(b => `<button aria-pressed="${BR === b.code}" data-mapbr="${esc(b.code)}">${b.code ? '🌀 The ' + esc(b.name) + '’s galaxy' + (b.live === false ? ' (signal lost)' : '') : '🏠 Our galaxy'}</button>`).join('')}</div>` : ''}
   ${use3dMap ? `<div class="row" role="group" aria-label="Map view" style="margin:0 0 6px">${[['cluster', '✦ Cluster'], ['system', '☀ System'], ['follow', '🛰 Follow the Gale']].map(([k, l]) => `<button class="btn small" data-mapmode="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div>
   <div id="sysview" class="deckwrap" style="touch-action:none"><div class="float-ctl" role="group" aria-label="Map camera"><button id="svin" aria-label="Zoom in">＋</button><button id="svout" aria-label="Zoom out">－</button><button id="svhome" aria-label="Recenter">◎</button></div></div>
   <p class="muted" style="font-size:.8rem;margin:4px 0 8px">${mode === 'cluster' ? (tr ? 'Under way to ' + esc(SIM_sys(tr.to).name) + '.' : 'Tap a star to see it below. The dashed ring is your sensor range.') : M.hop ? 'Under way to ' + esc(SIM.planetById(M.hop.to).name) + '.' : M.at ? 'In orbit of ' + esc(SIM.planetById(M.at).name) + '. Tap a world.' : ''} Drag to turn, two fingers to slide around (right-drag on a computer), pinch or scroll to zoom, ◎ to recenter. Everything here is also in the lists below.</p>` : svg}
   ${(() => { if (!trafficOn()) return ''; const all = SIM.trafficNow().filter(f => !f.docked && SIM_sys(f.from) && SIM_sys(f.to) && showSys(SIM_sys(f.from)) && showSys(SIM_sys(f.to))), sel = UI.mapTraffic || 'all', L = sel === 'all' ? all : sel === 'none' ? [] : all.filter(f => f.kind === sel); return `<details id="maptraffic" style="font-size:.85rem;margin:0 0 8px"${UI.mapTrafficOpen ? ' open' : ''}><summary><strong>Traffic</strong> (${all.length} ship${all.length === 1 ? '' : 's'} in flight)</summary><label class="field fsel" style="margin:4px 0"><span>Show on the map</span><select id="mtsel"><option value="all"${sel === 'all' ? ' selected' : ''}>All traffic</option>${Object.entries(D.traffic.kinds).map(([k, K]) => `<option value="${k}"${sel === k ? ' selected' : ''}>${esc(K.icon + ' ' + K.label)}</option>`).join('')}<option value="none"${sel === 'none' ? ' selected' : ''}>None</option></select></label><ul class="plain">${L.map(f => `<li>${trafficIcon(f)} ${esc(f.name)} <span class="muted">${esc(D.traffic.kinds[f.kind].label)} · ${esc(SIM_sys(f.from).name)} → ${esc(SIM_sys(f.to).name)}, ${Math.round(f.k * 100)}%</span></li>`).join('') || '<li class="muted">None showing.</li>'}</ul></details>`; })()}
   ${flightsCardHTML()}
   ${(() => { const fl = SIM.flightsOnMap ? SIM.flightsOnMap() : []; return fl.length ? `<p style="font-size:.85rem;margin:0 0 8px" id="mapflights"><strong>▲ Our craft in flight:</strong> ${fl.map(f => esc(f.name) + ' (' + esc(f.what) + ', ' + esc(SIM_sys(f.a).name) + ' → ' + esc(SIM_sys(f.b).name) + ', ' + Math.round(f.k * 100) + '%)').join('; ')}</p>` : ''; })()}
   <p class="legend"${use3dMap ? ' hidden' : ''}>Tap a star, or pick one from the list. Shapes show the kind of star: ● red dwarf, ★ yellow, ◆ white, ✷ blue giant, ●● binary, ○ dead star. The dashed circle is your sensor range (better sensors see farther).</p>
   <section class="card" id="syspanel"><h3 style="margin:0 0 4px">${lv ? esc(sel.name) : 'Uncharted system'}${sel.id === M.here && !tr ? ' <span class="muted" style="font-weight:400">· you are here</span>' : ''}</h3>
    <p style="margin:0 0 6px;font-size:.9rem">${lv ? esc(st.label) + '. ' + esc(st.about) : 'Too far for your sensors. Get closer, or improve sensors (hull dishes, comms rooms).'}${sel.br ? ' <span class="muted">In the ' + esc(sel.brName || 'friend') + '’s galaxy' + '.</span>' : ''}${SIM.chartedBy && SIM.chartedBy(sel.id) ? ' <span class="muted">Charted by the ' + esc(SIM.chartedBy(sel.id)) + '.</span>' : ''}</p>
    ${sel.id === D.cluster.home.id && branches.length > 1 ? `<div class="card" style="border-color:#b58cff;padding:8px;margin:0 0 8px"><strong>🌀 The portal</strong><p style="margin:2px 0 6px;font-size:.88rem">Every ark began here. The portal in orbit links to each ship in our fleet: crossing takes about ${Math.round((D.fleet.portal || { hours: 4 }).hours)} hours, then you fly their galaxy like ours. Jump-capable craft can run supplies through it too. A galaxy stays open for good once we’ve been linked, even if its ark goes offline or leaves.</p><div class="row" style="flex-wrap:wrap;gap:4px">${branches.filter(b => b.code).map(b => `<button class="btn small" data-mapbr="${esc(b.code)}">See the ${esc(b.name)}’s galaxy${b.live === false ? ' (signal lost)' : ''}</button>`).join('')}</div></div>` : ''}
    ${(() => { const RP = SIM.relayPoints ? SIM.relayPoints() : {}, mine = (S.relays || []).find(r => r.sys === sel.id), why = sel.id === M.here && !tr && SIM.canBuildRelay ? SIM.canBuildRelay() : null;
      return `<div class="row" style="justify-content:space-between;gap:6px;margin:0 0 6px;flex-wrap:wrap"><span>📡 ${mine && !mine.done ? 'Relay under construction: ' + Math.max(1, Math.ceil((mine.until - S.t) / SIM.DAY)) + ' days left' : RP[sel.id] ? '<strong>Relay point</strong> <span class="muted" style="font-size:.85rem">· ' + esc(RP[sel.id] === 'us' ? 'ours' : RP[sel.id]) + ' · hops to any other relay point take hours</span>' : '<span class="muted" style="font-size:.88rem">No relay here</span>'}</span>${why === '' ? '<button class="btn small" id="buildrelay">📡 Build a relay here</button>' : sel.id === M.here && why && !RP[sel.id] && !(mine && !mine.done) ? '<span class="muted" style="font-size:.82rem">Relay: ' + esc(why) + '</span>' : ''}</div>`
        + (() => { const pod = (S.pods || []).find(q => q.to === sel.id), pw = SIM.canLaunchPod && sel.id !== M.here && !tr && !RP[sel.id] && !mine ? SIM.canLaunchPod(sel.id) : null;   // v0.116: relay pods
          const going = (S.pods || []).filter(q => q.from === sel.id && sel.id === M.here);
          return (pod ? `<div class="muted" style="font-size:.88rem;margin:0 0 6px">📡 Our relay pod is on the way: about ${Math.max(1, Math.ceil((pod.end - S.t) / SIM.DAY))} days out, then ${D.fleet.relay.buildDays} days to set up.</div>` : '')
            + (going.length ? `<ul class="plain" style="font-size:.88rem;margin:0 0 6px">${going.map(q => `<li>📡 Relay pod for ${esc((SIM_sys(q.to) || {}).name || 'a system')}: about ${Math.max(1, Math.ceil((q.end - S.t) / SIM.DAY))} days out</li>`).join('')}</ul>` : '')
            + (pw === '' ? '<div class="row" style="margin:0 0 6px"><button class="btn small" id="sendpod">📡 Send a relay pod here</button></div>' : pw && !pod && D.fleet.relay.pod ? '<div class="muted" style="font-size:.82rem;margin:0 0 6px">Relay pod: ' + esc(pw) + '</div>' : ''); })(); })()}
    ${villageRows(sel)}
    ${factionRows(sel)}
    ${stns.filter(x => !x.moving && x.sys === sel.id).map(x => `<div class="row" style="justify-content:space-between;gap:6px;margin:0 0 6px"><span>🛰 <strong>${esc(x.name)}</strong> <span class="muted" style="font-size:.85rem">· a fleet station orbiting the sun here</span></span><button class="btn small" data-stopen="${esc(x.id)}">Open</button></div>`).join('')}
    ${mineHere(sel.id).length ? `<ul class="plain" style="margin:0 0 6px;font-size:.88rem">${mineHere(sel.id).map(k => `<li><span>${k.kind === 'ship' ? '⛵ The ' + esc(k.ship) + (k.to ? ' · leaving for ' + esc((SIM_sys(k.to) || {}).name || 'elsewhere') : ' · here') + ' <span class="muted">· as of ' + esc(agoText(k.seen || 0)) + '</span>' + ((S.fh.shipsAt || {})[k.fid] ? ` <button class="btn small" data-flvisit="${esc(k.fid)}">👁 View ship</button>` : '') : '🏘 ' + esc(k.name) + ' · the ' + esc(k.ship) + '’s colony' + (k.planet ? ' on ' + esc((SIM.planetById(k.planet) || {}).name || '') : '') + ' · ' + k.pop + ' people'}</span></li>`).join('')}</ul>` : ''}
    ${sel.id !== M.here || (tr && tr.stopped) ? `<p style="margin:0 0 6px;font-size:.9rem">${tr && tr.stopped ? 'From where we stopped: ' : ''}${trip.ly} light-years away · ${trip.relay ? '📡 relay hop: about ' + Math.max(1, Math.round(trip.days * 24)) + ' hours' : 'about ' + trip.days + ' days'} · ${trip.fuel} fuel (you have ${Math.floor(S.res.fuel)})</p><div class="row">${UI.settings.teleport ? '<button class="btn" id="tport">⚡ Teleport here</button>' : ''}<button class="btn primary" id="setcourse"${why ? ' aria-disabled="true"' : ''}>Set course</button> <span class="muted" style="font-size:.85rem">${whyH(why)}</span></div>` : ''}
    
    ${lv === 2 ? `<h4 style="margin:10px 0 4px">Worlds</h4>${sel.planets.length ? '<ul class="plain">' + sel.planets.map(p => `<li><span><strong>${esc(p.name)}</strong><br><span class="muted" style="font-size:.85rem">${esc(planetLine(p))}${p.note ? ' · ' + esc(p.note) : ''}</span></span>${planetActs(p, sel, M, tr)}</li>`).join('') + '</ul>' : '<p class="muted">No worlds here.</p>'}` : lv ? '<p class="muted" style="font-size:.88rem">Visit to see its worlds.</p>' : ''}
   </section>
   ${stns.length ? `<h3>Fleet stations</h3><ul class="plain" id="flstations">${stns.map(x => { const sy = SIM_sys(x.moving ? x.dest : x.sys); return `<li><span>🛰 <strong>${esc(x.name)}</strong> <span class="muted" style="font-size:.85rem">· ${x.moving ? 'on the move to ' : ''}${esc(sy ? sy.name : 'somewhere far away')}${sy && sy.br ? ' (the ' + esc(sy.brName || 'friend') + '’s galaxy)' : ''}</span></span><span class="row" style="gap:4px"><button class="btn small" data-flcol="${esc(sy ? sy.id : '')}">Show</button><button class="btn small" data-stopen="${esc(x.id)}">Open</button></span></li>`; }).join('')}</ul>` : ''}
   ${marks.some(k => k.kind === 'colony') ? `<h3>Fleet colonies</h3><ul class="plain" id="flcols">${marks.filter(k => k.kind === 'colony').map(k => { const sy = SIM_sys(k.sys); return `<li><span>🏕 <strong>${esc(k.name)}</strong> <span class="muted" style="font-size:.85rem">· the ${esc(k.ship)}’s · ${esc(sy ? sy.name : '?')}${sy && sy.br ? ' (the ' + esc(sy.brName || 'friend') + '’s galaxy)' : ''}${k.pop ? ' · ' + k.pop + ' people' : ''}</span></span><button class="btn small" data-flcol="${esc(k.sys)}">Show</button></li>`; }).join('')}</ul>` : ''}
   <h3>Systems${branches.length > 1 ? ' <span class="muted" style="font-weight:400;font-size:.9rem">· ' + (BR ? 'the ' + esc((branches.find(b => b.code === BR) || {}).name || '') + '’s galaxy' : 'our galaxy') + '</span>' : ''}</h3><div class="list-rooms">${M.systems.filter(showSys).slice().sort((a, b) => SIM.lyBetween(hereS, a) - SIM.lyBetween(hereS, b)).map(sy => { const l = SIM.chartLevel(sy), t = D.cluster.starTypes.find(q => q.id === sy.star);
     return `<button data-sysl="${sy.id}" aria-pressed="${sel.id === sy.id}"><strong>${l ? esc(sy.name) : 'Uncharted system'}</strong>${l && SIM.chartedBy && SIM.chartedBy(sy.id) ? ' <span class="muted" style="font-size:.8rem">· charted by the ' + esc(SIM.chartedBy(sy.id)) + '</span>' : ''} <span class="muted">${sy.id === M.here ? 'here' : SIM.lyBetween(hereS, sy) + ' ly'}</span><br><span class="muted" style="font-size:.85rem">${l ? esc(t.label) + (l === 2 ? ' · ' + sy.planets.length + ' worlds · ' + sy.planets.filter(p => p.scan >= 1).length + ' scanned' : ' · not visited') : 'beyond sensor range'}</span></button>`; }).join('')}</div>`;
   if (m.querySelector('#syspanel [data-village]')) tip('panel:villages');
   { const ms = m.querySelector('#mtsel'); if (ms) ms.onchange = () => { UI.mapTraffic = ms.value; renderMain(); focusSel('#mtsel'); }; const md = m.querySelector('#maptraffic'); if (md) md.ontoggle = () => { UI.mapTrafficOpen = md.open; if (md.open) tip('panel:traffic'); }; }
  m.querySelectorAll('[data-sys]').forEach(g => g.addEventListener('click', () => { UI.sysSel = g.dataset.sys; renderMain(); announce((SIM.chartLevel(SIM_sys(UI.sysSel)) ? SIM_sys(UI.sysSel).name : 'Uncharted system') + ' selected.'); }));
  m.querySelectorAll('[data-sysl]').forEach(b => b.onclick = () => { UI.sysSel = b.dataset.sysl; renderMain(); focusSel('#syspanel h3'); });
  m.querySelectorAll('[data-stopen]').forEach(b => b.onclick = () => openStationSheet(b.dataset.stopen));
  { const sp = m.querySelector('#sendpod'); if (sp) sp.onclick = () => { const f = SIM.podFor(sel.id); if (!f) return; tip('panel:relaypod');
    openSheet(`<h2>📡 Send a relay pod</h2><p>A one-time craft with no crew. It flies to ${esc(sel.name)} at about a station’s pace, about ${Math.max(1, Math.round(f.days))} days, then sets itself up as a relay in ${D.fleet.relay.buildDays} days. On the way it can be delayed, or lost to raiders. Once it’s a relay, every captain in the fleet can hop to it.</p><p>Costs ${esc(Object.entries(f.cost).map(([a, b]) => b + ' ' + a).join(', '))} and ${f.fuel} fuel. Counts toward our ${D.fleet.relay.maxPerShip} relays.</p><div class="row"><button class="btn primary" id="podgo">Send it</button><button class="btn" id="podx">Not now</button></div>`, sh => { sh.querySelector('#podx').onclick = () => closeSheet(); sh.querySelector('#podgo').onclick = () => { const e = SIM.launchPod(sel.id); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('mission_launch'); closeSheet(); toast('📡 The relay pod is on its way to ' + sel.name + '.'); renderAll(); }; }); }; }
  { const br = m.querySelector('#buildrelay'); if (br) br.onclick = () => { const R = D.fleet.relay; openSheet(`<h2>📡 Build a relay</h2><p>A relay here links to every other relay point (relays and stations) in this galaxy and, through the portal, the others. Trips between relay points take about ${R.hopHours} hours instead of weeks, for a quarter of the fuel. Supply runs use them too, and the whole fleet can use it.</p><p>Costs ${esc(Object.entries(R.cost).map(([a, b]) => b + ' ' + a).join(', '))}. Takes ${R.buildDays} days.</p><div class="row"><button class="btn primary" id="rlgo">Build it</button><button class="btn" id="rlx">Not now</button></div>`, sh => { sh.querySelector('#rlx').onclick = () => closeSheet(); sh.querySelector('#rlgo').onclick = () => { const e = SIM.buildRelay(); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('build'); closeSheet(); toast('📡 Relay under construction.'); renderAll(); }; }); }; }
  m.querySelectorAll('[data-flcol]').forEach(b => b.onclick = () => { const sy = SIM_sys(b.dataset.flcol); if (!sy) return; const br = SIM.brOf(sy); UI.mapBr = br === '*' ? '' : br; UI.sysSel = sy.id; renderMain(); focusSel('#syspanel h3'); });
  { const tp = $('#tport'); if (tp) tp.onclick = () => { const e = SIM.teleport(sel.id); if (e) return toast(e); AUDIO.play('confirm'); toast('Teleported to ' + sel.name + '.'); renderAll(); }; }
  m.querySelectorAll('[data-fesc]').forEach(b => b.onclick = () => openCatchUp(/^fr/.test(b.dataset.fesc) ? b.dataset.fesc : +b.dataset.fesc));
  m.querySelectorAll('[data-fmeet]').forEach(b => b.onclick = () => openMeet(b.dataset.fmeet));
  m.querySelectorAll('[data-fdgo]').forEach(b => b.onclick = () => { const [id, how] = b.dataset.fdgo.split('|'); const e = SIM.workFind(id, how); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play(how === 'ignore' ? 'click' : 'mission_launch'); renderMain(); focusSel('#underway h3'); });
  { const ts = $('#tstop'); if (ts) ts.onclick = () => { const e = SIM.stopTravel(); if (e) return toast(e); AUDIO.play('confirm'); tip('panel:stoptravel'); renderAll(); focusSel('#underway h3'); };
    const tg = $('#tresume'); if (tg) tg.onclick = () => { const e = SIM.resumeTravel(); if (e) return toast(e); AUDIO.play('mission_launch'); renderAll(); focusSel('#underway h3'); };
    m.querySelectorAll('[data-rehop]').forEach(b => b.onclick = () => { const e = SIM.retargetHop(b.dataset.rehop); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); }); }
  const sc = $('#setcourse'); if (sc) sc.onclick = () => { if (sc.getAttribute('aria-disabled')) return toast(SIM.canTravel(sel.id)); const e = SIM.travel(sel.id); if (e) return toast(e); UI.mapBr = null; AUDIO.play('mission_launch'); toast('Course set for ' + sel.name + '.'); renderAll(); };
  { const host = m.querySelector('#sysview'); if (host) { if (UI.sysv && UI.sysv.lost) { UI.sysv.dispose(); UI.sysv = null; } if (!UI.sysv) UI.sysv = V3D.systemView(host, SIM, { traffic: () => (trafficOn() && UI.mapTraffic !== 'none' ? SIM.trafficNow().filter(f => !UI.mapTraffic || UI.mapTraffic === 'all' || f.kind === UI.mapTraffic) : []).concat(SIM.flightsOnMap ? SIM.flightsOnMap().map((x, i) => ({ id: 'craft' + i, craft: true, from: x.a, to: x.b, k: x.k })) : []), onTapShip: id => { if (!String(id).startsWith('craft')) openShipCard('N:' + id); }, friends: () => (SIM.fleetMarks ? SIM.fleetMarks().filter(k => k.kind === 'ship') : []), shipOf: f => mapShipOf(f), stations: () => (STN() && window.SIM === HOME ? stationList().filter(x => !x.moving && x.sys) : []), onTapStation: id => openStationSheet(id), branch: () => mapBranch(), state: () => S, data: () => D, calm: () => UI.settings.calm, mode: () => UI.mapMode || (S.map.trip ? 'cluster' : 'system'), selected: () => UI.sysSel || S.map.here, onTap: pid => openWorld(pid), onTapSys: id => { UI.sysSel = id; renderMain(); const sp = $('#syspanel'); if (sp) sp.scrollIntoView({ block: 'nearest' }); announce((SIM.chartLevel(SIM_sys(id)) ? SIM_sys(id).name : 'Uncharted system') + ' selected.'); } }); else UI.sysv.attach(host); host.insertBefore(UI.sysv.canvas, host.firstChild); try { UI.sysv.update(S, D); } catch (e) { console.error('star map:', e); } $('#svin').onclick = () => UI.sysv.zoom(0.8); $('#svout').onclick = () => UI.sysv.zoom(1.25); $('#svhome').onclick = () => UI.sysv.home(); } }
  m.querySelectorAll('[data-flvisit]').forEach(b => b.onclick = () => openShipVisit(b.dataset.flvisit, `[data-flvisit="${b.dataset.flvisit}"]`));
  m.querySelectorAll('[data-mapbr]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return toast('That portal is closed: their ship isn’t in our fleet now.'); UI.mapBr = b.dataset.mapbr; UI.sysSel = D.cluster.home.id; AUDIO.play('click'); renderMain(); focusSel(`[data-mapbr="${UI.mapBr}"]`); announce(UI.mapBr ? 'Showing the ' + ((branches.find(x => x.code === UI.mapBr) || {}).name || '') + '’s galaxy.' : 'Showing our galaxy.'); });
  m.querySelectorAll('[data-mapmode]').forEach(b => b.onclick = () => { UI.mapMode = b.dataset.mapmode; if (UI.mapMode !== 'cluster') UI.sysSel = S.map.here; renderMain(); focusSel(`[data-mapmode="${UI.mapMode}"]`); });
  m.querySelectorAll('[data-fly]').forEach(b => b.onclick = () => { const e = SIM.flyTo(b.dataset.fly); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => openShoreLeave());
  m.querySelectorAll('[data-scan]').forEach(b => b.onclick = () => { UI.mission = Object.assign(UI.mission || { team: [], supplies: false }, { type: 'orbital_scan', target: b.dataset.scan }); UI.spaceSeg = 'missions'; renderMain(); focusSel('[data-mt="orbital_scan"]'); });
}
const SIM_sys = id => id && S.map.systems.find(q => q.id === id);
function noTargetWhy(t) {
  const md = SIM.MISSION_DEFS[t];
  if (md.target === 'prize') return SIM.prizesHere().length && !SIM.hasRoom(md.needs) ? 'needs an EVA airlock' : 'no disabled ship here: beat raiders in a fight first';
  if (S.map.trip) return 'the ship is between stars';
  if (md.craft && !S.fleet.some(c => !SIM.craftReady(c))) return 'needs a ready craft (Ship → Fleet)';
  if (md.target === 'lead') return 'no leads here; surveys and scouting turn them up';
  if (md.target === 'people') return 'no signs of a people here yet (surveys find them)';
  if (md.target === 'species') return md.capture && !SIM.holdCap() ? 'needs a xenobiology lab to hold them' : 'no species seen here yet (survey landings and scouting find them)';
  if (md.biomes) return 'needs a scanned ' + md.biomes.map(b => D.planets.biomes.find(x => x.id === b).label.toLowerCase()).join(' or ') + ' here';
  if (md.scanMin === 2) return 'needs a surveyed world here (survey landing first)';
  if (md.scanMin === 1) return 'needs a scanned world here (orbital scan first)';
  return 'nothing left to do here';
}
function realMin(gameMin) { return Math.max(1, Math.round(gameMin / SIM.DAY * PACE() / (UI.speed || 1))); }
function openFeed(uid) {
  const x = S.missions.find(q => q.uid === uid); if (!x) return; x.news = false; renderAll(true);
  const def = D.missions.find(d => d.id === x.type), pl = x.prep && x.prep.target && SIM.planetById(x.prep.target), ro = (x.prep && x.prep.roles) || {}, sp = SIM.specFor(x.type);
  const when = t => 'Day ' + (Math.floor(t / SIM.DAY) + 1) + ' ' + String(Math.floor(t % SIM.DAY / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  const role = id => id === ro.pilot ? ' (pilot)' : id === ro.lead ? ' (lead)' : id === ro.spec && sp ? ' (' + sp.label.toLowerCase() + ')' : '';
  const db = x.debrief;
  openSheet(`<h2 style="margin:0">${esc(def.label)}${pl ? ' · ' + esc(pl.name) : ''}</h2>
   <p class="muted" style="margin:2px 0 6px">${x.done ? 'Back' : esc(SIM.missionPhase(x))} · team: ${x.team.map(id => S.people[id] ? `<button class="linkish plink" data-pid="${id}">${esc(nameFor(S.people[id]))}</button>` + role(id) : '').join(', ')}${ro.pilot === 'cam' ? ' · CAM flying remotely' : ''}</p>
   ${!x.done ? bar(Math.min(100, (S.t - x.start) / (x.end - x.start) * 100), 'Progress') : ''}
   ${db ? `<section class="card" style="border-color:${/great|success/.test(db.result) ? '#4fae6a' : '#d9762a'}"><h3 style="margin:0 0 4px">Debrief: ${esc(db.result)}</h3><p style="margin:0 0 4px">${linkNames(esc(db.text))}</p>
     ${db.got.length ? `<p style="margin:2px 0"><strong>Brought back:</strong> ${esc(db.got.join(', '))}</p>` : '<p class="muted" style="margin:2px 0">Nothing brought back.</p>'}
     <ul class="plain">${db.team.map(t => `<li><span><button class="linkish plink" data-pid="${t.id}">${esc(t.name)}</button>${role(t.id)}</span><span class="${t.state === 'dead' ? 'bad' : t.health < 50 ? 'warn' : 'ok'}">${t.state === 'dead' ? 'did not come back' : t.health < 50 ? 'hurt (' + t.health + '%)' : 'fine'}</span></li>`).join('')}</ul>
     ${db.exposure && db.exposure.per ? `<p class="warn" style="font-size:.85rem;margin:2px 0">Exposure: about ${db.exposure.per} points to each person (${esc((D.exposures.types.find(t => t.id === db.exposure.type) || {}).name || db.exposure.type)}).</p>` : ''}
     <p class="muted" style="font-size:.8rem;margin:2px 0 0">Odds at launch ${db.odds}% · ${db.days} days out</p></section>` : ''}
   <h3 style="margin:10px 0 4px">Reports</h3><ol class="feed" aria-live="polite">${(x.feed || []).map(f => `<li class="f-${f.tone}"><span class="muted" style="font-size:.78rem">${when(f.t)}</span><br>${linkNames(esc(f.text))}</li>`).join('') || '<li class="muted">No word yet.</li>'}</ol>`);
}
function opsRow(x) {
  const def = D.missions.find(d => d.id === x.type), ph = SIM.missionPhase(x), pct = Math.min(100, (S.t - x.start) / (x.end - x.start) * 100), pl = x.prep && x.prep.target && SIM.planetById(x.prep.target);
  const cr = x.craft && S.fleet.find(c => c.id === x.craft), left = Math.max(0, x.end - S.t);
  const PH = { outbound: '▶ Outbound', 'on site': '■ On site', returning: '◀ Returning', waiting: '▲ Waiting for you' };
  let html = `<div style="margin:8px 0;padding-bottom:8px;border-bottom:1px solid rgba(241,230,208,.08)"><strong>${esc(def.label)}</strong>${pl ? ' <span class="muted">· ' + esc(pl.name) + '</span>' : ''} <span class="${ph === 'waiting' ? 'warn' : 'muted'}" style="font-size:.85rem">${PH[ph]}</span><br><span class="muted" style="font-size:.85rem">${x.team.map(id => `<button class="linkish plink" data-pid="${id}">${esc(nameFor(S.people[id]))}</button>`).join(', ')}${cr ? ' · aboard the ' + esc(cr.name) : ''}</span><br>${bar(pct, 'Progress')}`;
  if (ph === 'waiting' && (D.missionRules.decisions || []).some(e => e.id === x.event)) { const ev = D.missionRules.decisions.find(e => e.id === x.event);
    html += `<p style="margin:6px 0">${esc(ev.about)}</p><div class="row">${ev.options.map(o => `<button class="btn small${o.safe ? '' : ' primary'}" data-dec="${x.uid}:${o.id}">${esc(o.label)}${o.safe ? ' (safer)' : ''}</button>`).join('')}</div><p class="muted" style="font-size:.8rem;margin:4px 0 0">No rush: the team holds until you choose. If you're away, the steward picks the safer option.</p>`; }
  else html += `<span class="muted" style="font-size:.8rem">Back in about ${Math.ceil(left / 60)} game hours (about ${realMin(left)} min at ${UI.speed}×)</span>`;
  if (x.feed && x.feed.length) html += `<div style="margin-top:4px"><span class="muted" style="font-size:.85rem">Latest: ${linkNames(esc(x.feed[x.feed.length - 1].text))}</span> <button class="btn small" data-feed="${x.uid}">📻 Reports (${x.feed.length})${x.news ? ' <span class="badge">new</span>' : ''}</button></div>`;
  return html + '</div>';
}
function viewMissions(m) {
  const types = Object.keys(SIM.MISSION_DEFS);
  const sel = UI.mission || (UI.mission = { type: 'orbital_scan', team: [], supplies: false });
  const crew = SIM.working();
  sel.team = sel.team.filter(id => crew.some(p => p.id === id));
  const def = D.missions.find(x => x.id === sel.type), md = SIM.MISSION_DEFS[sel.type];
  const needCraft = !!SIM.MISSION_DEFS[sel.type].craft, ready = S.fleet.filter(c => !SIM.craftReady(c));
  if (needCraft && !ready.some(c => c.id === sel.craft)) sel.craft = ready[0] ? ready[0].id : null;
  const tkind = SIM.MISSION_DEFS[sel.type].target, targets = SIM.missionTargets(sel.type), needTarget = tkind !== 'system';
  if (needTarget && !targets.some(t => t.id === sel.target)) sel.target = targets[0] ? targets[0].id : null;
  sel.roles = sel.roles || {}; for (const k of ['pilot', 'lead', 'spec']) if (sel.roles[k] && sel.roles[k] !== 'cam' && !sel.team.includes(sel.roles[k])) delete sel.roles[k];
  if (needCraft && sel.team.length && !sel.roles.pilot) { const best = sel.team.filter(id => id !== sel.roles.lead && id !== sel.roles.spec).map(id => [id, SIM.roleEff('pilot', id)]).sort((a, b) => b[1] - a[1])[0]; sel.roles.pilot = best && best[1] >= SIM.roleEff('pilot', 'cam') ? best[0] : 'cam'; }
  if (!needCraft) delete sel.roles.pilot;
  sel.escorts = (sel.escorts || []).filter(id => needCraft && id !== sel.craft && ready.some(c => c.id === id));
  const prep = { approach: sel.approach || 'careful', supplies: sel.supplies, suits: !!sel.suits, craft: needCraft ? sel.craft : null, target: needTarget ? sel.target : null, roles: Object.assign({}, sel.roles), escorts: sel.escorts.slice() }; const teams = D.leases && S.cfg.switches.leases !== false && SIM.hireTeams ? SIM.hireTeams() : []; if (sel.hire != null && !teams.some(l => l.id === sel.hire)) sel.hire = null; if (sel.hire != null) prep.hire = sel.hire;
  const o = SIM.missionOdds(sel.type, sel.team, prep);
  const why = SIM.canLaunch(sel.type, sel.team, prep);
  const active = S.missions.filter(x => !x.done), recent = S.missions.filter(x => x.done).slice(-5).reverse();
  m.innerHTML = `<h2 class="sr-only">Missions</h2>
   <section class="card"><h3 style="margin:0 0 4px">Operations</h3>${active.length ? active.map(opsRow).join('') : '<p class="muted" style="margin:0">Nothing out right now.</p>'}</section>
   ${(S.leads || []).length ? `<section class="card"><h3 style="margin:0 0 4px">Leads</h3><ul class="plain">${S.leads.map(l => { const pl = l.planet && SIM.planetById(l.planet), sy = SIM_sys(l.sys); return `<li><span><strong>${esc(l.label)}</strong> <span class="muted">· ${esc(pl ? pl.name : sy.name)}</span><br><span class="muted" style="font-size:.85rem">${esc(l.about)}</span></span>${SIM.targetBusy(l.id) ? '<span class="warn" style="font-size:.85rem">A team is out on it</span>' : l.sys === S.map.here && !S.map.trip ? `<button class="btn small" data-lead="${l.id}">Investigate</button>` : '<span class="muted" style="font-size:.85rem">in ' + esc(sy.name) + '</span>'}</li>`; }).join('')}</ul></section>` : ''}
   ${(() => { const sy = SIM_sys(S.map.here); return !S.map.trip && sy && sy.planets && sy.planets.length && sy.planets.every(p => p.biome === 'gas_giant') ? '<p class="card muted" style="font-size:.88rem">No solid ground in this system: landings and scouting parties need a rocky or icy world. Once a gas giant is scanned, Gas skimming works here.</p>' : ''; })()}
   <section class="card"><h3>Plan a mission</h3>
    <div class="optlist" role="radiogroup" aria-label="Mission type">${types.map(t => { const d = D.missions.find(x => x.id === t), av = SIM.missionAvailable(t); return `<button role="radio" aria-checked="${sel.type === t}" data-mt="${t}"${av ? '' : ' aria-disabled="true"'}><strong>${esc(d.label)}</strong> <span class="muted">· team ${d.minTeam}–${d.maxTeam} · about ${SIM.MISSION_DEFS[t].days} day${SIM.MISSION_DEFS[t].days === 1 ? '' : 's'}${SIM.MISSION_DEFS[t].craft ? ' · needs a craft' : ''}</span><br><span class="muted" style="font-size:.85rem">${esc(d.about)}${av ? ' <span class="ok">· ' + SIM.missionTargets(t).length + ' here</span>' : ' <span class="muted">· ' + esc(noTargetWhy(t)) + '</span>'}</span></button>`; }).join('')}</div>
    <fieldset style="border:0;padding:0;margin:10px 0"><legend><strong>Team</strong> <span class="muted" style="font-size:.85rem">(skills: ${def.skills.map(s => esc(D.skills.find(x => x.id === s).label)).join(', ')})</span></legend>
     <div class="row" style="flex-wrap:wrap;gap:6px;margin:4px 0 8px"><label class="field fsel"><span>Pick for</span><select id="autohow">${[['best', 'Best results'], ['train', 'Training (one expert along)'], ['safe', 'Safest']].map(([v, l]) => `<option value="${v}"${(UI.autoHow || 'best') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label><button class="btn small primary" id="autofill">✨ Fill the team</button>${S.lastTeam && S.lastTeam[sel.type] ? '<button class="btn small" id="lastteam">↺ Last team</button>' : ''}${sel.team.length ? '<button class="btn small" id="clearteam">Clear</button>' : ''}</div>
     ${UI.autoNote ? `<p class="muted" style="font-size:.82rem;margin:0 0 6px" role="status">${UI.autoNote}</p>` : ''}
     ${(() => { const spc = SIM.specFor(sel.type), cols = [{ id: 'fit', label: 'Fit', val: p => def.skills.reduce((a, k) => a + SIM.effSkill(p, k), 0) / def.skills.length, show: p => { const v = def.skills.reduce((a, k) => a + SIM.effSkill(p, k), 0) / def.skills.length; return fitMark(v); } }]
         .concat(def.skills.map(k => ({ id: 'sk:' + k, label: D.skills.find(x => x.id === k).label, val: p => SIM.effSkill(p, k), show: p => SIM.effSkill(p, k).toFixed(1) })))
         .concat(needCraft ? [{ id: 'r:pilot', label: 'Pilot', val: p => SIM.roleEff('pilot', p.id), show: p => fitMark(SIM.roleEff('pilot', p.id)) }] : [])
         .concat([{ id: 'r:lead', label: 'Lead', val: p => SIM.roleEff('lead', p.id), show: p => fitMark(SIM.roleEff('lead', p.id)) }])
         .concat(spc ? [{ id: 'r:spec', label: spc.label, val: p => SIM.roleEff(spc.id, p.id), show: p => fitMark(SIM.roleEff(spc.id, p.id)) }] : []);
       tip('panel:picker'); return pkReg({ key: 'mission', caption: 'Who goes', people: crew, picked: sel.team, max: def.maxTeam, cols, sortDefault: 'fit', teamLabel: 'Team',
         onPick: (ids, id) => { sel.team = ids; renderMain(); focusSel(id != null ? `[data-pk="mission:${id}"]` : '#autofill'); } }); })()}
    </fieldset>
    ${sel.team.length ? (() => { const spc = SIM.specFor(sel.type), opt = (role, cur, withCam, none) => `${none ? `<option value="">${esc(none)}</option>` : ''}${withCam ? `<option value="cam"${cur === 'cam' ? ' selected' : ''}>CAM, flying remotely — ${fitMark(SIM.roleEff('pilot', 'cam'), true)}</option>` : ''}${sel.team.map(id => `<option value="${id}"${cur === id ? ' selected' : ''}>${esc(nameFor(S.people[id]))} — ${fitMark(SIM.roleEff(role, id), true)}</option>`).join('')}`;
      return `<fieldset class="roles" style="border:0;padding:0;margin:8px 0"><legend><strong>Roles</strong> <span class="muted" style="font-size:.85rem">one person, one role · ▲ good ● okay ▼ poor</span></legend>
      ${needCraft ? `<label class="field"><span>Pilot (required)</span><select data-role="pilot">${opt('pilot', sel.roles.pilot, true)}</select></label>` : ''}
      <label class="field"><span>Mission lead</span><select data-role="lead">${opt('lead', sel.roles.lead, false, 'Nobody in charge')}</select></label>
      ${spc ? `<label class="field"><span>${esc(spc.label)} <span class="muted" style="font-size:.8rem">(${esc(spc.about)})</span></span><select data-role="spec">${opt(spc.id, sel.roles.spec, false, 'None')}</select></label>` : ''}</fieldset>`; })() : ''}
    ${S.map.trip ? '' : `<fieldset style="border:0;padding:0;margin:10px 0"><legend><strong>${tkind === 'lead' ? 'Lead' : tkind === 'system' ? 'Where' : tkind === 'species' ? 'Species' : tkind === 'people' ? 'Who' : 'World'}</strong> <span class="muted" style="font-size:.85rem">(in ${esc(SIM_sys(S.map.here).name)})</span></legend>${tkind === 'system' ? `<p style="margin:0">${esc(SIM_sys(S.map.here).name)} and the space around it.</p>` : targets.length ? targets.map(t => { const pl = SIM.planetById(t.id), sp = !pl && SIM.speciesById(t.id); return `<label class="row" style="min-height:40px"><input type="radio" name="mtarget" data-mtg="${t.id}"${sel.target === t.id ? ' checked' : ''} style="width:22px;height:22px"> ${sp ? creatureSVG(sp, 48) : ''} ${esc(t.label)} <span class="muted" style="font-size:.85rem">${pl ? esc(planetLine(pl)) : sp ? esc(D.fauna.sizeWords[sp.size] + ', ' + (sp.known >= 2 ? D.fauna.temperWords[sp.temper] : 'temper unknown')) : ''}</span></label>`; }).join('') : `<p class="muted">${esc(noTargetWhy(sel.type))}</p>`}</fieldset>`}
    ${needCraft ? `<fieldset style="border:0;padding:0;margin:10px 0"><legend><strong>Craft</strong></legend>${S.fleet.length ? S.fleet.map(c => { const w = SIM.craftReady(c), cs = SIM.craftStats(c); return `<label class="row" style="min-height:40px"><input type="radio" name="mcraft" data-mc="${c.id}"${sel.craft === c.id ? ' checked' : ''}${w ? ' disabled' : ''} style="width:22px;height:22px"> ${esc(c.name)} <span class="muted" style="font-size:.85rem">${w ? esc(w) : esc(craftLine(cs))}</span></label>`; }).join('') : '<p class="muted">No craft yet. Build one in Ship → Fleet.</p>'}
     ${sel.craft ? `<p class="muted" style="font-size:.85rem;margin:2px 0">With this craft: about ${SIM.missionDays(sel.type, prep)} days, ${SIM.missionFuel(sel.type, prep)} fuel. More cargo brings more back; armor and guns help everyone come home.</p>` : ''}
     ${sel.craft && ready.filter(c => c.id !== sel.craft).length ? `<details${(sel.escorts || []).length ? ' open' : ''}><summary>Escorts (${(sel.escorts || []).length})</summary><p class="muted" style="font-size:.85rem;margin:4px 0">Extra craft fly alongside to guard the team. They raise the odds a little, scare off raiders on the way home, and burn half the mission’s fuel each.</p>${ready.filter(c => c.id !== sel.craft).map(c => { const cs = SIM.craftStats(c); return `<label class="row" style="min-height:40px;gap:6px"><input type="checkbox" data-mesc="${c.id}"${(sel.escorts || []).includes(c.id) ? ' checked' : ''} style="width:22px;height:22px"> ${esc(c.name)} <span class="muted" style="font-size:.82rem">guns ${cs.defense}, armour ${cs.armor}</span></label>`; }).join('')}</details>` : ''}</fieldset>` : ''}
    ${teams.length ? `<fieldset style="border:0;padding:0;margin:10px 0" id="mteams"><legend><strong>Hired team</strong></legend><label class="row" style="min-height:40px;gap:6px"><input type="radio" name="mhire" data-mhire=""${sel.hire == null ? ' checked' : ''} style="width:22px;height:22px"> None</label>${teams.map(l => { const c = SIM.leaseCo(l.co), w = SIM.teamReady(l.id, null), t = SIM.leaseTerms(l.co, l.deal); return `<label class="row" style="min-height:40px;gap:6px"><input type="radio" name="mhire" data-mhire="${l.id}"${sel.hire === l.id ? ' checked' : ''}${w && sel.hire !== l.id ? ' disabled' : ''} style="width:22px;height:22px"> ${leaseGlyph(c)} ${esc(c.name)} <span class="muted" style="font-size:.82rem">+${SIM.teamOdds(l.id, sel.type)}% odds · level ${l.lvl} · ${CR(t.job)} for the job${w ? ' · ' + esc(w) : ''}</span></label>`; }).join('')}<p class="muted" style="font-size:.85rem;margin:2px 0">A team adds its skills to the odds. They improve with each job, can be hurt, and may refuse jobs with poor odds.</p></fieldset>` : ''}
    ${SIM.MISSION_DEFS[sel.type].contact ? `<fieldset style="border:0;padding:0;margin:10px 0"><legend><strong>Approach</strong></legend>${Object.entries(D.peoples.contact.approaches).map(([k, a]) => `<label class="row" style="min-height:40px"><input type="radio" name="mapp" data-mapp="${k}"${(sel.approach || 'careful') === k ? ' checked' : ''} style="width:22px;height:22px"> ${esc(a.label)}${a.cost ? ' <span class="muted" style="font-size:.85rem">(' + esc(costText(a.cost)) + ')</span>' : ''}</label>`).join('')}<p class="muted" style="font-size:.85rem;margin:2px 0">How it goes depends on who they are. Proud peoples respect strength; patient and secretive ones don't.</p></fieldset>` : ''}
    ${(() => { const mx = SIM.missionExposure(sel.type, prep); return mx ? `<p class="warn" style="font-size:.9rem;margin:8px 0 2px">▲ ${esc(D.exposures.types.find(t => t.id === mx.type).name)} exposure: about ${mx.per} points to every body zone of each person on the team${prep.suits ? ' (with suits)' : ''}. Changes start at 25.</p><label class="row" style="min-height:40px"><input type="checkbox" id="msuits"${sel.suits ? ' checked' : ''} style="width:22px;height:22px"> Sealed suits (cut exposure by ${Math.round(D.exposureRules.suits.cut * 100)}%; ${D.exposureRules.suits.partsPerPerson} parts each)</label>` : ''; })()}
    <label class="row" style="min-height:40px"><input type="checkbox" id="msup"${sel.supplies ? ' checked' : ''} style="width:22px;height:22px"> Pack extra supplies (+odds; 4 food, 4 parts)</label>
    <p>Odds: <strong>${sel.team.length ? (o.exact ? o.odds + '%' : o.word) : '—'}</strong>${sel.team.length && o.notes && o.notes.length ? ' <span class="muted" style="font-size:.85rem">(' + esc(o.notes.join(', ')) + ')</span>' : ''} ${sel.team.length && !o.exact ? '<span class="muted" style="font-size:.85rem">(a pilot or navigator on the team, or more CAM trust, shows the exact number)</span>' : ''}</p>
    ${sel.team.includes(S.captain) ? '<p class="warn" style="font-size:.9rem">The captain is going. Leading from the front earns experience, but they can be hurt or killed. ' + (S.heir ? esc(nameFor(S.people[S.heir])) + ' (heir) will have the bridge.' : 'Name an heir first, or CAM will choose who holds the bridge.') + '</p>' : ''}
    <button class="btn primary" id="mgo"${why ? ' aria-disabled="true"' : ''}>Launch</button> <span class="muted" style="font-size:.85rem">${whyH(why)}</span>
   </section>
   ${recent.length ? `<section class="card"><h3>Recent</h3>${recent.map(x => `<div style="margin:4px 0">${esc(D.missions.find(d => d.id === x.type).label)}: <strong class="${x.result === 'disaster' || x.result === 'failure' ? 'bad' : 'ok'}">${x.result}</strong>${x.debrief ? ` <button class="btn small" data-feed="${x.uid}">Debrief${x.news ? ' <span class="badge">new</span>' : ''}</button>` : ''}${x.got && x.got.length ? '<br><span class="muted" style="font-size:.85rem">' + esc(x.got.join('; ')) + '</span>' : ''}</div>`).join('')}</section>` : ''}`;
  m.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => { sel.type = b.dataset.mt; UI.autoNote = ''; renderMain(); });
  { const ah = m.querySelector('#autohow'); if (ah) ah.onchange = () => { UI.autoHow = ah.value; };
    const af = m.querySelector('#autofill'); if (af) af.onclick = () => { const r = SIM.autoTeam(sel.type, prep, UI.autoHow || 'best'); if (!r.team.length) { UI.autoNote = 'Nobody free to send.'; renderMain(); focusSel('#autofill'); return; }
      sel.team = r.team; sel.roles = r.roles; const gr = {}; for (const x of r.left) (gr[x.why] = gr[x.why] || []).push(x.id);
      UI.autoNote = 'Picked ' + r.team.length + ' for ' + ({ best: 'the best results', train: 'training', safe: 'safety' })[UI.autoHow || 'best'] + '. Swap anyone below.' + (r.left.length ? ' Left home: ' + Object.entries(gr).map(([w, ids]) => ids.length + ' ' + w).join(', ') + '.' : '');
      AUDIO.play('confirm'); renderMain(); announce(UI.autoNote); focusSel('#autofill'); };
    const lt = m.querySelector('#lastteam'); if (lt) lt.onclick = () => { const L = S.lastTeam[sel.type], ids = L.team.filter(id => crew.some(p => p.id === id && !p.injured)); sel.team = ids; sel.roles = {}; for (const k in L.roles) if (L.roles[k] === 'cam' || ids.includes(L.roles[k])) sel.roles[k] = L.roles[k];
      UI.autoNote = ids.length === L.team.length ? 'Same team as last time.' : (L.team.length - ids.length) + ' from last time can’t go; the rest are picked.'; renderMain(); announce(UI.autoNote); focusSel('#lastteam'); };
    const ct = m.querySelector('#clearteam'); if (ct) ct.onclick = () => { sel.team = []; sel.roles = {}; UI.autoNote = ''; renderMain(); focusSel('#autofill'); }; }
  m.querySelectorAll('[data-feed]').forEach(b => b.onclick = () => openFeed(+b.dataset.feed));
  m.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { const [u, o] = b.dataset.dec.split(':'); const e = SIM.decide(+u, o); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-lead]').forEach(b => b.onclick = () => { sel.type = 'investigate_lead'; sel.target = b.dataset.lead; renderMain(); focusSel('[data-mt="investigate_lead"]'); });
  m.querySelectorAll('[data-mapp]').forEach(r => r.onchange = () => { sel.approach = r.dataset.mapp; renderMain(); focusSel(`[data-mapp="${sel.approach}"]`); });
  m.querySelectorAll('[data-mtg]').forEach(r => r.onchange = () => { sel.target = r.dataset.mtg; renderMain(); focusSel(`[data-mtg="${sel.target}"]`); });
  m.querySelectorAll('[data-role]').forEach(r => r.onchange = () => { const k = r.dataset.role; for (const o of ['pilot', 'lead', 'spec']) if (o !== k && sel.roles[o] === r.value) delete sel.roles[o]; if (r.value) sel.roles[k] = r.value; else delete sel.roles[k]; renderMain(); focusSel(`[data-role="${k}"]`); });
  m.querySelectorAll('[data-mc]').forEach(r => r.onchange = () => { sel.craft = +r.dataset.mc; renderMain(); focusSel(`[data-mc="${sel.craft}"]`); });
  const su = $('#msuits'); if (su) su.onchange = e => { sel.suits = e.target.checked; renderMain(); focusSel('#msuits'); };
  $('#msup').onchange = e => { sel.supplies = e.target.checked; renderMain(); focusSel('#msup'); };
  m.querySelectorAll('[data-mhire]').forEach(b => b.onchange = () => { sel.hire = b.dataset.mhire ? +b.dataset.mhire : null; renderMain(); focusSel(`[data-mhire="${b.dataset.mhire}"]`); }); if (m.querySelector('#mteams')) tip('panel:team');
  m.querySelectorAll('[data-mesc]').forEach(b => b.onchange = () => { const id = +b.dataset.mesc || b.dataset.mesc; sel.escorts = b.checked ? (sel.escorts || []).concat([id]) : (sel.escorts || []).filter(x => x !== id); renderMain(); focusSel(`[data-mesc="${b.dataset.mesc}"]`); });
  $('#mgo').onclick = () => { const r = SIM.launch(sel.type, sel.team, prep); if (!r) { sel.team = []; sel.escorts = []; sel.hire = null; AUDIO.play('mission_launch'); } act(r); };
  const pz = SIM.prizesHere(); if (pz.length) { m.insertAdjacentHTML('afterbegin', prizesHTML(pz)); wirePrizes(m, sel); }
  { const cts = (S.contracts || []).filter(c => S.t < c.until); if (cts.length) { const nm = t => (D.missions.find(x => x.id === t) || { label: t }).label;   // v0.90: missions that came to us
    m.insertAdjacentHTML('afterbegin', `<section class="card" style="border-color:#c98a2e" id="contracts"><h3 style="margin:0 0 4px">📋 Requests and trails</h3><ul class="plain">${cts.map(c => { const sy = SIM_sys(c.sys), here = c.sys === S.map.here && !S.map.trip;
      return `<li><span><strong>${esc(c.label)}</strong> <span class="muted" style="font-size:.85rem">· ${esc(nm(c.type))} · at ${esc(sy ? sy.name : '?')} · ${Math.max(1, Math.ceil((c.until - S.t) / SIM.DAY))} days left${here ? '' : ' · fly there first'}</span></span>${here ? `<button class="btn small" data-ctgo="${esc(c.type)}">Plan it</button>` : ''}</li>`; }).join('')}</ul></section>`);
    m.querySelectorAll('[data-ctgo]').forEach(b => b.onclick = () => { sel.type = b.dataset.ctgo; sel.target = null; renderMain(); }); } }
  m.insertAdjacentHTML('afterbegin', battleCardHTML()); wireBattleCard(m);
}
/* ---------- v0.125: turn-based battles (the fight runs in js/battle.js, the screen in js/battleview.js) ---------- */
function battleCardHTML() {
  if (!D.battle || !window.BATTLE || !window.BVIEW || window.SIM !== HOME) return ''; const why = SIM.battleWhy(); if (/switched off/.test(why)) return '';
  const region = SIM.battleSetup ? (['home', 'near', 'deep'][(SIM.battleSetup().tier || 1) - 1]) : 'home', tier = region === 'deep' ? 3 : region === 'near' ? 2 : 1, b = S.battles || { n: 0, won: 0 };
  return `<section class="card" id="battlecard"><h3 style="margin:0 0 4px">⚔ Battle stations</h3><p style="margin:0 0 6px;font-size:.9rem">Go looking for a fight: raiders and worse, out here. You command the ${esc(SIM.bareShip(S.shipName))} turn by turn in a 3D battle sphere; what you've built decides your moves. ${tier === 1 ? 'Near Landfall the fights are gentler.' : tier === 2 ? 'Out here, fights are harder.' : 'This deep, expect tough fights.'}</p>
    <p class="muted" style="font-size:.82rem;margin:0 0 6px">${b.n ? b.n + ' battle' + (b.n > 1 ? 's' : '') + ' fought, ' + b.won + ' won. ' : ''}The ship's other clocks wait while you fight; an hour passes aboard.${SIM.battlesLeft && SIM.battlesLeft() != null ? ' Fights left today: ' + SIM.battlesLeft() + '.' : ''}</p>
    ${(() => { const R = SIM.battleRank ? SIM.battleRank() : null, M = D.battle.medals || []; if (!R || !R.rank) return ''; const got = M.filter(m => R.medals[m.id]);
      return `<p style="margin:0 0 6px;font-size:.88rem">Battle Rank: <strong>${esc(R.rank.label)}</strong> (${R.pts} points${R.next ? ', ' + (R.next.at - R.pts) + ' to ' + esc(R.next.label) : ''}).${got.length ? ' Medals: ' + got.map(m => `<span title="${esc(m.about)}">${esc(m.icon + ' ' + m.label)}${R.medals[m.id] > 1 ? ' ×' + R.medals[m.id] : ''}</span>`).join(', ') + '.' : ''}</p>${M.length ? `<details><summary style="font-size:.85rem">All medals</summary><ul class="plain" style="font-size:.85rem">${M.map(m => `<li>${R.medals[m.id] ? '✔' : '○'} ${esc(m.icon + ' ' + m.label)}: ${esc(m.about)}</li>`).join('')}</ul></details>` : ''}`; })()}
    <div class="row"><button class="btn primary" id="btgo"${why ? ' aria-disabled="true"' : ''}>⚔ Seek a fight</button></div>${why ? '<p class="muted" style="font-size:.85rem">' + esc(why) + '</p>' : ''}
    ${fleetLive() && window.MPB ? (() => { const F = HOME.S.fh, ls = MPB.lobbies(F.members, F.id), M = UI.mp, mn = id => ((D.battle.missions || []).find(m => m.id === id) || { label: 'Skirmish', icon: '⚔' });
      return `<div class="card" style="padding:8px;margin:6px 0" id="fleetbattle"><strong>⚔ Fleet battle</strong> <span class="muted" style="font-size:.82rem">· fight together with your fleet</span>
        ${M ? `<p style="margin:4px 0;font-size:.9rem">${M.role === 'host' ? 'Your lobby is open' + (Object.keys(M.seats).length ? ': ' + Object.keys(M.seats).length + ' ready.' : '.') : 'You’re in the ' + esc(M.host.name) + '’s lobby.'}</p><div class="row"><button class="btn small primary" id="mpopen">Open the lobby</button><button class="btn small" id="mpquit">Leave</button></div>`
          : `${ls.length ? ls.map((l, i) => `<div class="row" style="justify-content:space-between;gap:6px;margin:4px 0"><span>The ${esc(l.host.name)} is gathering: ${esc(mn(l.cfg.mission).icon + ' ' + mn(l.cfg.mission).label)} · ${Object.keys(l.seats).length + 1} aboard${l.v !== SIM.VERSION ? ' · <span class="warn">different version</span>' : ''}</span><button class="btn small primary" data-mpjoin="${i}">Join</button></div>`).join('') : '<p class="muted" style="margin:4px 0;font-size:.85rem">No fleet battles open right now.</p>'}<div class="row"><button class="btn small" id="mphost">Host a fleet battle</button></div>`}</div>`; })() : ''}
    ${UI.settings.battleTutDone ? '<p style="margin:4px 0"><button class="btn small" id="bttut">Show CAM’s battle walkthrough again</button></p>' : ''}
    ${(S.battleReplays || []).length ? `<details><summary style="font-size:.85rem">▶ Watch again (${S.battleReplays.length})</summary><ul class="plain" style="font-size:.85rem">${S.battleReplays.map(r => { const mi = (D.battle.missions || []).find(m => m.id === r.mission) || {}; return `<li class="row" style="justify-content:space-between;gap:6px;margin:3px 0"><span>${esc(SIM.fmtTime ? SIM.fmtTime(r.t) : 'Day ' + Math.floor(r.t / SIM.DAY))} · ${esc((mi.icon || '') + ' ' + (mi.label || 'Skirmish'))}${r.vs ? ' vs ' + esc(r.vs) : ''}${r.fleet ? ' · fleet battle' : ''}${r.from ? ' · from the ' + esc(r.from) : ''} · ${esc(r.result === 'won' ? 'won' : r.result === 'lost' ? 'beaten back' : r.result === 'withdrew' ? 'withdrew' : 'they pulled back')} in ${r.rounds} rounds</span><span class="row" style="gap:4px"><button class="btn small" data-btrp="${esc(r.id)}">▶ Watch</button>${fleetLive() ? `<button class="btn small" data-btshare="${esc(r.id)}">Send</button>` : ''}</span></li>`; }).join('')}</ul></details>` : ''}</section>`;
}
function wireBattleCard(m) { const b = m.querySelector('#btgo'); if (b) b.onclick = () => openBattlePrep(); m.querySelectorAll('[data-btrp]').forEach(x => x.onclick = () => watchBattle(x.dataset.btrp));
  { const h = m.querySelector('#mphost'); if (h) h.onclick = () => mpHost(); const op = m.querySelector('#mpopen'); if (op) op.onclick = () => { if (UI.mp && UI.mp.role === 'client') mpWaitSheet(); else openBattlePrep({ mp: 'host' }); }; const q = m.querySelector('#mpquit'); if (q) q.onclick = () => { mpLeave(); renderAll(); };
    m.querySelectorAll('[data-mpjoin]').forEach(b => b.onclick = () => { const F = HOME.S.fh, l = MPB.lobbies(F.members, F.id)[+b.dataset.mpjoin]; if (l) mpJoin(l); });
    m.querySelectorAll('[data-btshare]').forEach(b => b.onclick = () => openShareReplay(b.dataset.btshare)); } { const tb = m.querySelector('#bttut'); if (tb) tb.onclick = () => { UI.settings.battleTutDone = false; applySettings(); toast('CAM will walk you through your next fight.'); renderAll(); }; } if (m.querySelector('#battlecard')) { tip('panel:battles'); if ((S.battles || {}).n) { tip('panel:battlerank'); tip('panel:battlehandbook'); } } }
/* v0.126: the prep screen before every battle (single player now; multiplayer will use the same one, with people joining) */
function openBattlePrep(o0) {
  if (window.SIM !== HOME) return toast('Battles launch from your own ship’s helm.'); const why = SIM.battleWhy(o0); if (why) { AUDIO.play('alert'); return toast(why); }
  const P = UI.bprep = UI.bprep && UI.bprep.o === o0 ? UI.bprep : { o: o0 || {}, loadout: null, wing: null, preset: 'balanced', setup: SIM.battleSetup(o0 || {}) };
  const BD = D.battle, cap = BD.rules.loadoutCap; tip('panel:battleprep'); tip('panel:battlemissions'); if (['tractor_beam', 'shield_projector', 'ecm_suite', 'harpoon_bay'].some(k => SIM.okRooms(k).length) || (S.parts || []).some(p => ['keel_lance', 'prow_spike', 'prow_hammer'].includes(p.part))) tip('panel:battlerooms');
  const draw = () => { const mag = SIM.mag(), mc = SIM.magCap(), crew = SIM.battleCrew(P.o), su = P.setup, pre = BATTLE.start(su, D), en = pre.ships.filter(s => s.side === 'them'), g = pre.ships[0], tier = BATTLE.tierFor(pre, g, en[0] || g), craft = su.gale.craft;
    if (!P.loadout) { P.loadout = {}; for (const k in mag) P.loadout[k] = Math.min(mag[k], cap); }
    const fac = (BD.factions.find(f => f.id === pre.faction) || {}).label || 'Unknown', cls = {}; for (const s of en) cls[s.cls] = (cls[s.cls] || 0) + 1;
    const MS = BD.missions || [], mi = MS.find(m => m.id === pre.mission) || {};
    openSheet(`<h2>⚔ Battle stations</h2>
      ${MS.length ? `<section class="card"><h3 style="margin:0 0 4px">Mission</h3><label class="field fsel"><span>What kind of fight</span><select id="bpmis"${P.o.mp === 'join' ? ' disabled' : ''}><option value="any"${P.o.mission === 'any' ? ' selected' : ''}>🎲 Any (take what comes)</option>${MS.map(m => `<option value="${m.id}"${(P.o.mission || 'skirmish') === m.id ? ' selected' : ''}>${esc(m.icon + ' ' + m.label)}</option>`).join('')}</select></label><p style="margin:4px 0 0;font-size:.88rem">${esc((mi.icon || '') + ' ' + (mi.label || ''))}: ${esc(mi.about || '')}</p></section>` : ''}
      ${P.o.mp ? (() => { const M = UI.mp; if (!M) return ''; if (P.o.mp === 'join') return `<section class="card"><h3 style="margin:0 0 4px">⚔ Fleet battle</h3><p style="margin:0;font-size:.9rem">Hosted by the ${esc(M.host.name)}. They picked the mission and they'll scout the enemy. Get your stock and power ready, then say you're ready.</p>${(M.cfg || {}).home ? `<p style="margin:4px 0 0;font-size:.88rem">Rewards go to the ${esc(M.cfg.home.name)} station: your share of the salvage into your own account there; any prize ship waits there.</p>` : ''}</section>`;
        const seats = Object.keys(M.seats); return `<section class="card" id="bplobby"><h3 style="margin:0 0 4px">⚔ Fleet battle lobby</h3><p style="margin:0 0 4px;font-size:.88rem">Fleet mates see this on their Battle stations card and can join until you start. More ships means more enemies; salvage is split between everyone.</p><p style="margin:0;font-size:.9rem">${seats.length ? 'Ready: ' + seats.map(f => '✔ ' + esc(M.seats[f].name)).join(', ') : 'Nobody has joined yet.'}</p>
        <label class="field fsel" style="margin-top:6px"><span>Rewards go to</span><select id="bphome"><option value="">Straight to each ship</option>${stationList().map(x => `<option value="${esc(x.id)}"${(M.cfg.home || {}).id === x.id ? ' selected' : ''}>The ${esc(x.name)} station (each player's own account; the prize waits there)</option>`).join('')}</select></label></section>`; })() : ''}
      <section class="card"><h3 style="margin:0 0 4px">Intel</h3><p style="margin:0;font-size:.9rem">${tier >= 2 ? esc(fac) + ': ' : 'Contacts: '}${en.length} ship${en.length > 1 ? 's' : ''}${tier >= 2 ? ' (' + Object.entries(cls).map(([k, n]) => n + ' ' + ((BD.classes.find(c => c.id === k) || {}).label || k).toLowerCase() + (n > 1 ? 's' : '')).join(', ') + ')' : ''}. ${tier >= 3 ? 'They fight ' + esc(((BD.personalities[en[0].personality] || {}).label || '').toLowerCase()) + '.' : ''}</p><p class="muted" style="margin:2px 0 0;font-size:.82rem">${tier < 3 ? 'Better sensors would tell us more.' : 'Our sensors read them well.'} Expect a ${['', 'gentle', 'hard', 'tough'][su.tier]} fight.</p></section>
      <section class="card"><h3 style="margin:0 0 4px">Crew check</h3>${crew.length ? crew.map(c => `<div style="margin:4px 0"><div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><span>${c.short ? '▲' : '✔'} ${esc(D.room[c.room] ? D.room[c.room].label : c.room)}${c.room === 'gun_pod' ? 's and missile racks' : ''}: ${c.crew} of ${c.rooms} manned</span>${c.short && c.idle.length ? `<label class="field fsel" style="min-width:200px"><span class="sr-only">Post someone for this fight</span><select data-bpman="${c.duty}"><option value="">Post someone for this fight…</option>${c.idle.map(p => `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.job)})</option>`).join('')}</select></label>` : c.short ? '<span class="muted" style="font-size:.82rem">nobody free</span>' : ''}</div>${c.posted.length ? `<div class="row" style="gap:4px;flex-wrap:wrap;font-size:.85rem">${c.posted.map(p => `<span class="chip">${esc(p.name)} · this fight <button class="btn small" data-bpunpost="${c.duty}:${esc(p.id)}" aria-label="Take ${esc(p.name)} off this station">✕</button></span>`).join('')}</div>` : ''}</div>`).join('') : '<p class="muted" style="margin:0;font-size:.88rem">No battle stations built yet: your ship fights with its own guns. Gun pods, missile racks, a drone bay and a hangar each add moves.</p>'}</section>
      <section class="card"><h3 style="margin:0 0 4px">Fabricate</h3><p class="muted" style="margin:0 0 4px;font-size:.82rem">Stock lives in the magazine (holds ${mc} of each). A fight takes up to ${cap} of each.</p>
        ${Object.keys(mag).map(k => { const I = BD.items[k], w1 = SIM.fabricateWhy(k, 1), w5 = SIM.fabricateWhy(k, 5); return `<div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap;margin:3px 0"><span>${esc(I.icon)} ${esc(I.label)}: <strong>${mag[k]}</strong> <span class="muted" style="font-size:.8rem">· ${esc(Object.entries(I.cost).map(([a, b]) => b + ' ' + a).join(', '))} each${(k === 'seekers' || k === 'hammers') && !SIM.okRooms('missile_rack').length ? ' · needs a missile rack to fire' : ''}</span></span><span class="row" style="gap:4px"><button class="btn small" data-bpfab="${k}|1"${w1 ? ' aria-disabled="true" title="' + esc(w1) + '"' : ''}>+1</button><button class="btn small" data-bpfab="${k}|5"${w5 ? ' aria-disabled="true" title="' + esc(w5) + '"' : ''}>+5</button></span></div>`; }).join('')}</section>
      <section class="card"><h3 style="margin:0 0 4px">Loadout</h3>${Object.keys(mag).map(k => `<label class="field" style="display:inline-block;width:128px;margin:2px 4px 2px 0"><span>${esc(BD.items[k].label)} (max ${Math.min(mag[k], cap)})</span><input type="number" min="0" max="${Math.min(mag[k], cap)}" data-bplo="${k}" value="${Math.min(P.loadout[k] || 0, mag[k], cap)}" inputmode="numeric"></label>`).join('')}
        <label class="field fsel"><span>Power to start with</span><select id="bppre">${BD.rules.pipPresets.map(p => `<option value="${p.id}"${P.preset === p.id ? ' selected' : ''}>${esc(p.label)} (W${p.w} S${p.s} E${p.e} N${p.n})</option>`).join('')}</select></label>
        ${SIM.okRooms && SIM.okRooms('hangar').length ? `<label class="field fsel"><span>Wingmate</span><select id="bpwing"><option value="">None</option>${craft.map(c => `<option value="${c.id}"${String(P.wing) === String(c.id) ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}</section>
      <div class="row"><button class="btn primary" id="bpgo">${P.o.mp === 'host' ? '⚔ Start the fleet battle' : P.o.mp === 'join' ? '✔ Ready: join the fight' : '⚔ Into battle'}</button><button class="btn" id="bpx">${P.o.mp ? 'Leave the lobby' : 'Not now'}</button></div>`, sh => {
      sh.querySelector('#bpx').onclick = () => { if (P.o.mp) mpLeave(); UI.bprep = null; closeSheet(); };
      sh.querySelectorAll('[data-bpman]').forEach(x => x.onchange = () => { if (!x.value) return; const k = x.dataset.bpman, po = Object.assign({}, P.o.posts || {}); po[k] = (po[k] || []).concat(x.value); P.o = Object.assign({}, P.o, { posts: po }); AUDIO.play('click'); P.setup = SIM.battleSetup(P.o); setTimeout(draw, 0); });   // v0.136: posted for this fight only
      sh.querySelectorAll('[data-bpunpost]').forEach(x => x.onclick = () => { const [k, id] = x.dataset.bpunpost.split(':'), po = Object.assign({}, P.o.posts || {}); po[k] = (po[k] || []).filter(q => String(q) !== id); P.o = Object.assign({}, P.o, { posts: po }); P.setup = SIM.battleSetup(P.o); setTimeout(draw, 0); });
      sh.querySelectorAll('[data-bpfab]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.bpfab.split('|'), e = SIM.fabricate(k, +n); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('build'); P.loadout[k] = Math.min(SIM.mag()[k], cap); setTimeout(draw, 0); });
      sh.querySelectorAll('[data-bplo]').forEach(i => i.onchange = () => { P.loadout[i.dataset.bplo] = Math.max(0, Math.min(+i.value || 0, +i.max)); });
      { const hm = sh.querySelector('#bphome'); if (hm) hm.onchange = () => { const x = stationList().find(q => q.id === hm.value); if (UI.mp) { UI.mp.cfg.home = x ? { id: x.id, name: x.name } : null; mpPoke(); } }; }
      const ms = sh.querySelector('#bpmis'); if (ms) ms.onchange = () => { P.o = Object.assign({}, P.o, { mission: ms.value }); if (UI.mp && UI.mp.role === 'host') { UI.mp.cfg.mission = ms.value; mpPoke(); } P.setup = SIM.battleSetup(P.o); setTimeout(draw, 0); };
      const pr = sh.querySelector('#bppre'); if (pr) pr.onchange = () => { P.preset = pr.value; }; const wg = sh.querySelector('#bpwing'); if (wg) wg.onchange = () => { P.wing = wg.value || null; };
      sh.querySelector('#bpgo').onclick = async () => { const o = Object.assign({}, P.o, { loadout: P.loadout, wing: P.wing, preset: P.preset });
        if (P.o.mp === 'host') return mpStartHost(P);
        if (P.o.mp === 'join') { const M = UI.mp; if (!M) return; const g0 = SIM.battleSetup(Object.assign({}, o, { mp: true })).gale; const e = await mpMail(M.host.id, { t: 'join', id: M.id, v: SIM.VERSION, name: mpMe().name, gale: g0 }); if (e) { AUDIO.play('error'); return toast('Couldn’t reach the host: ' + e); } UI.bprep = null; AUDIO.play('confirm'); mpPoke(); return mpWaitSheet(); }
        UI.bprep = null; startBattle(o, null, P.setup.seed); };
    }); };
  UI.lobbyRedraw = P.o.mp === 'host' ? () => { if (UI.bprep === P && UI.sheet) draw(); } : null;
  draw();
}
function startBattle(o, saved, seed) {
  if (window.SIM !== HOME) return toast('Battles launch from your own ship’s helm.'); const why = saved ? '' : SIM.battleWhy(o); if (why) { AUDIO.play('alert'); return toast(why); }
  let B; try { const su = saved ? null : SIM.battleSetup(o || {}); if (su && seed != null) su.seed = seed; B = saved ? BATTLE.revive(saved, D) : BATTLE.start(su, D); } catch (e) { console.warn(e); return toast('The battle couldn’t start: ' + (e.message || e)); }
  UI.inBattle = true; closeSheet(true); AUDIO.play('klaxon');
  BVIEW.open({ B, D, S: HOME.S, settings: UI.settings, sound: id => AUDIO.play(id), music: id => AUDIO.music(id), announce, toast, tutorial: !UI.settings.battleTutDone, tutorialDone: () => { UI.settings.battleTutDone = true; applySettings(); },
    save: x => { try { HOME.S.battleNow = JSON.stringify(x); } catch (e) {} },
    done: R => { delete HOME.S.battleNow; const res = HOME.battleFinish(R); save().catch(() => {}); return res; },
    closed: () => { UI.inBattle = false; delete HOME.S.battleNow; try { HOME.advance((D.battle.rules.hourOnReturn) || 60); } catch (e) { console.warn(e); } AUDIO.music('ship'); renderAll(); } });
}
/* ---------- v0.135: fleet battles. The station keeper's idea of a referee, done with check-ins and a little mail (js/mpbattle.js) ---------- */
function mpMe() { const F = HOME.S.fh; return { id: F.id, name: HOME.bareShip(HOME.S.shipName) }; }
function mpInfo() { const M = UI.mp; if (!M || !window.MPB) return null; return M.role === 'host' ? MPB.hostInfo(M) : MPB.clientInfo(M); }
function mpPoke() { if (!fleetLive()) return; FST.next = 0; if (FST.busy) FST.again = true; else fleetSync(); }
async function mpMail(to, bt) {
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to, kind: 'gift', mid: newMid(), note: '⚔ fleet battle', payload: JSON.stringify({ v: 1, bt }) }); if (!r.ok) throw new Error(r.error); return ''; }
  catch (e) { console.warn('fleet battle mail:', e); return e.message || String(e); }
}
async function mpAfterSync(F) {
  if (!window.MPB) return; const M = UI.mp, members = F.members || [];
  // battle mail: claim it so it leaves the hub, then hand it over
  const L = (UI.btMail || []).slice(); UI.btMail = [];
  for (const x of L) { let r; try { r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: x.id, accept: true }); } catch (e) { UI.btMail.push(x); continue; } if (!r || !r.ok) continue;
    const pl = HOME.fleetParse({ payload: r.payload || x.payload }), bt = pl && pl.bt; if (!bt) continue;
    if (bt.t === 'replay' && bt.rp) { HOME.S.battleReplays = HOME.S.battleReplays || []; HOME.S.battleReplays.unshift(Object.assign({}, bt.rp, { id: 'br' + HOME.S.uid++, from: x.fromName })); HOME.S.battleReplays.length = Math.min(HOME.S.battleReplays.length, (D.battle.rules.replaysKept || 5) + 3); toast('▶ The ' + x.fromName + ' sent you a battle to watch: Missions → Battle stations → Watch again.', 6000); continue; }
    if (!M || bt.id !== M.id) continue;
    if (M.role === 'host') { const reply = MPB.hostMail(M, x.from, x.fromName, bt); if (reply) await mpMail(reply.to, reply.bt); if (bt.t === 'join' && !reply) { toast('⚔ The ' + x.fromName + ' joined your fleet battle.', 5000); announce('The ' + x.fromName + ' joined your fleet battle.'); AUDIO.play('confirm'); } }
    else MPB.clientMail(M, x.from, bt);
  }
  // moves in check-ins
  if (M && M.role === 'host') { if (MPB.hostRead(M, members) && UI.mpView) UI.mpView.pump(); }
  else if (M && M.role === 'client') { const r = MPB.clientRead(M, members); if (M.phase === 'lobby' && !r.phase && !members.some(m => m.id === M.host.id && m.info && m.info.bt && m.info.bt.id === M.id)) { UI.mp = null; closeSheet(true); toast('The host closed that fleet battle.', 5000); } if (UI.mpView && r.changed) UI.mpView.pump(); }
  if (UI.mpView) UI.mpView.redraw();
  { const key = MPB.lobbies(members, F.id).map(l => l.id + ':' + Object.keys(l.seats).length).join(',') + '|' + (UI.mp ? UI.mp.id : ''); if (key !== UI.mpLsKey) { UI.mpLsKey = key; if (UI.tab === 'missions' && !UI.sheet && !UI.inBattle) renderAll(); } }
  // a fleet mate opened a lobby
  const ls = MPB.lobbies(members, F.id); UI.mpSeen = UI.mpSeen || {};
  for (const l of ls) if (!UI.mpSeen[l.id]) { UI.mpSeen[l.id] = 1; if (!UI.mp) { toast('⚔ The ' + l.host.name + ' is gathering a fleet battle: Missions → Battle stations to join.', 7000); announce('The ' + l.host.name + ' is gathering a fleet battle.'); } }
  if (UI.lobbyRedraw) UI.lobbyRedraw();
}
setInterval(() => { try { if (UI.mp && fleetLive() && !FST.busy && Date.now() - (FST.last || 0) > (D.fleet.battlePollSeconds || 3) * 1000) fleetSync(); } catch (e) {} }, 1000);   // fleet battles check in every few seconds, even while the ship's clocks wait
function mpHost() {
  if (!fleetLive()) return toast('Join a fleet first (Space → Comms).'); if (UI.mp) return openBattlePrep({ mp: UI.mp.role === 'host' ? 'host' : 'join' });
  const hs = stationList().find(x => x.sys && x.sys === HOME.S.map.here); UI.mp = MPB.hostOpen({ me: mpMe(), v: SIM.VERSION, cfg: { mission: 'skirmish', tier: SIM.battleSetup({}).tier, home: hs ? { id: hs.id, name: hs.name } : null }, hooks: { D, lobby: () => { if (UI.lobbyRedraw) UI.lobbyRedraw(); } } }); tip('panel:fleetbattle');
  mpPoke(); openBattlePrep({ mp: 'host' });
}
function mpJoin(l) {
  if (!fleetLive()) return; if (l.v !== SIM.VERSION) return toast('The ' + l.host.name + ' is on a different version (' + l.v + '; you have ' + SIM.VERSION + '). One of you needs to reload the page.', 7000);
  UI.mp = MPB.clientOpen({ me: mpMe(), v: SIM.VERSION, host: l.host, lobby: l.id, hooks: { D, started: mpStarted, refused: why => { UI.mp = null; closeSheet(true); toast(why, 7000); }, rejected: why => toast('The host couldn’t use that move: ' + why, 5000), resend: () => mpMail(l.host.id, { t: 'resend', id: l.id }) } });
  UI.mp.cfg = l.cfg; tip('panel:fleetbattle'); openBattlePrep({ mp: 'join', mission: l.cfg.mission || 'skirmish', tier: l.cfg.tier });
}
function mpLeave() { const M = UI.mp; if (!M) return; if (M.role === 'client' && M.phase === 'lobby') mpMail(M.host.id, { t: 'leave', id: M.id }); UI.mp = null; UI.lobbyRedraw = null; mpPoke(); }
function mpWaitSheet() {
  const M = UI.mp; if (!M) return; const mi = (D.battle.missions || []).find(m => m.id === (M.cfg || {}).mission) || {};
  openSheet(`<h2>⚔ Fleet battle</h2><p>You're in the ${esc(M.host.name)}'s fleet battle${mi.label ? ' (' + esc(mi.icon + ' ' + mi.label) + ')' : ''}. Waiting for them to start it…</p><p class="muted" style="font-size:.85rem">Keep this page open. When it starts, your ship's clocks wait until the fight is over.</p><div class="row"><button class="btn" id="mpleave">Leave the lobby</button></div>`, sh => { sh.querySelector('#mpleave').onclick = () => { mpLeave(); closeSheet(); }; });
}
function mapShipOf(f) {   // v0.150: a fleet mate's ship for the star map: whatever we've seen lately; ask the hub now and then
  const c = DOCKSNAP[f]; if (c) return c.S; if (!fleetLive()) return null; UI.mapAsk = UI.mapAsk || {}; if (UI.mapAsk[f] && Date.now() - UI.mapAsk[f] < 1800000) return null; UI.mapAsk[f] = Date.now();
  FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: f }).then(r => { if (r && r.ok && r.snap) DOCKSNAP[f] = { S: JSON.parse(r.snap), at: Date.now() }; }).catch(() => {}); return null; }
async function mpShips(B) {   // v0.136: fetch each fleet mate's ship (as when visiting) so every Gale shows as itself
  const out = {}, mine = (HOME.S.fh || {}).id, owners = BATTLE.players(B).map(s => s.owner).filter(f => f && f !== mine);
  await Promise.all(owners.map(async f => { try { const c = DOCKSNAP[f]; if (c && Date.now() - c.at < 600000) { out[f] = c.S; return; } const r = await Promise.race([FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: f }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 8000))]); if (r && r.ok && r.snap) { out[f] = JSON.parse(r.snap); DOCKSNAP[f] = { S: out[f], at: Date.now() }; } } catch (e) { console.warn('fleet mate ship:', f, e.message || e); } }));
  return out;
}
async function mpView(B, me, mpObj, done) {
  UI.inBattle = true; closeSheet(true); AUDIO.play('klaxon'); let ships = {}; try { ships = await mpShips(B); } catch (e) {}
  UI.mpView = BVIEW.open({ B, me, mp: mpObj, shipOf: f => ships[f] || null, D, S: HOME.S, settings: UI.settings, sound: id => AUDIO.play(id), music: id => AUDIO.music(id), announce, toast, tutorial: false,
    done, closed: () => { UI.inBattle = false; UI.mpView = null; UI.mp = null; mpPoke(); try { HOME.advance((D.battle.rules.hourOnReturn) || 60); } catch (e) { console.warn(e); } AUDIO.music('ship'); renderAll(); } });
}
function mpStartHost(P) {
  const M = UI.mp; if (!M || M.role !== 'host') return;
  const o = Object.assign({}, P.o, { loadout: P.loadout, wing: P.wing, preset: P.preset, mp: true }), su = SIM.battleSetup(o); su.seed = P.setup.seed;
  let starts; try { starts = MPB.hostStart(M, su); } catch (e) { console.warn(e); return toast('The fleet battle couldn’t start: ' + (e.message || e)); }
  UI.bprep = null; UI.lobbyRedraw = null; for (const x of starts) mpMail(x.to, x.bt); mpPoke();
  mpView(M.B, 'gale', { role: 'host', hostName: M.me.name, held: () => M.held, hold: v => { M.held = v; mpPoke(); }, auto: B => MPB.hostAuto(M, B), isAuto: sid => !!M.auto[sid], autoSet: (sid, v) => { M.auto[sid] = v; }, publish: mpPoke },
    R => { const h = M.setup && M.setup.home; const res = HOME.battleFinish(Object.assign(R, { mp: true, home: h ? h.id : null, homeName: h ? h.name : null })); save().catch(() => {}); stationDrops().catch(() => {}); return res; });
}
function mpStarted() {
  const M = UI.mp; if (!M || !M.B) return; AUDIO.play('alert'); announce('The fleet battle is starting.');
  mpView(M.B, M.sid, { role: 'client', hostName: M.host.name, send: inp => { MPB.clientSend(M, inp.k, inp.o); mpPoke(); }, limit: () => M.at, held: () => M.held, stale: () => MPB.clientStale(M), isAuto: () => false },
    R => { const h = M.setup && M.setup.home; const res = HOME.battleFinish(Object.assign(R, { mp: true, noPrize: true, home: h ? h.id : null, homeName: h ? h.name : null, replay: { setup: M.setup, rec: M.log.slice(), me: M.sid } })); save().catch(() => {}); stationDrops().catch(() => {}); return res; }).then(() => { if (UI.mpView) UI.mpView.pump(); });
}
function openShareReplay(id) {
  const F = HOME.S.fh, mates = (F.members || []).filter(x => x.id !== F.id && x.status === 'active'); if (!mates.length) return toast('No fleet mates to send it to.');
  openSheet(`<h2>▶ Send this fight</h2><p>Pick a fleet mate: it shows up in their Watch again list.</p>${mates.map(x => `<button class="btn" data-shto="${esc(x.id)}" style="margin:3px">${esc(x.ship)}</button>`).join('')}<div class="row" style="margin-top:8px"><button class="btn" id="shx">Not now</button></div>`, sh => {
    sh.querySelector('#shx').onclick = () => closeSheet();
    sh.querySelectorAll('[data-shto]').forEach(b => b.onclick = async () => { const e = await shareReplay(id, b.dataset.shto); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('confirm'); toast('Sent.'); closeSheet(); }); });
}
async function shareReplay(id, to) {   // v0.135: send a fight from Watch again to a fleet mate
  const rp = (HOME.S.battleReplays || []).find(r => r.id === id); if (!rp) return 'That replay is gone.';
  const payload = { setup: rp.setup, rec: rp.rec, me: rp.me || 'gale', result: rp.result, mission: rp.mission, rounds: rp.rounds, vs: rp.vs, t: rp.t };
  if (JSON.stringify(payload).length > 40000) return 'That fight is too long to send.';
  return mpMail(to, { t: 'replay', rp: payload });
}
function watchBattle(id) {   // v0.131: replay a past fight from its recorded inputs
  const rp = (HOME.S.battleReplays || []).find(r => r.id === id); if (!rp) return toast('That replay is gone.'); if (UI.inBattle) return;
  let B; try { B = BATTLE.replay(JSON.parse(JSON.stringify(rp)), D); } catch (e) { console.warn(e); return toast('That replay can’t play: ' + (e.message || e)); }
  UI.inBattle = true; tip('panel:battlereplay'); const mi = (D.battle.missions || []).find(m => m.id === rp.mission) || {};
  BVIEW.open({ B, me: rp.me || 'gale', D, S: HOME.S, settings: UI.settings, sound: x => AUDIO.play(x), music: x => AUDIO.music(x), announce, toast, replay: true, replayLabel: (mi.label || 'Skirmish') + (rp.vs ? ' vs ' + rp.vs : ''),
    closed: () => { UI.inBattle = false; AUDIO.music('ship'); renderAll(); } });
}
function prizesHTML(pz) {
  const air = SIM.hasRoom('eva_airlock');
  return `<section class="card" style="border-color:#c8402a"><h3 style="margin:0 0 4px">✖ Prizes: disabled ships</h3>${pz.map(z => { const busy = S.missions.some(m => !m.done && m.prep && m.prep.target === z.id), left = Math.max(1, Math.round((z.until - S.t) / 60));
    return `<div class="card" style="padding:8px;margin:6px 0"><strong>The ${esc(z.name)}</strong> <span class="muted">· ${esc(D.peoples.peoples.find(x => x.id === z.pid).name)} raiders · ${z.boarded ? 'boarded, ours' : z.crew + ' aboard'} · gone in about ${left} h</span>
     <p class="muted" style="font-size:.85rem;margin:2px 0">${z.cargoTaken ? 'Cargo taken.' : 'Cargo: ' + Object.entries(z.cargo).map(([k, v]) => v + ' ' + k).join(', ') + '.'}${busy ? ' <strong>Our boarding team is over there now.</strong>' : ''}</p>
     <div class="row" style="flex-wrap:wrap;gap:4px">${z.boarded ? `<button class="btn small primary" data-prize="${z.id}|strip">Strip it for metals and parts</button><button class="btn small" data-prize="${z.id}|keep">Keep it as a gunship</button><button class="btn small" data-ferry="p:${z.id}">🚀 Send it to…</button>${z.big ? hqGiveButtons({ kind: 'prize', id: z.id, name: 'the ' + z.name }) : ''}` : `<button class="btn small" data-prize="${z.id}|release">Let them go</button>${z.cargoTaken ? '' : `<button class="btn small" data-prize="${z.id}|cargo">Take their cargo</button>`}<button class="btn small primary" data-pboard="${z.id}"${busy || !air ? ' aria-disabled="true"' : ''}>Board it…</button>`}</div></div>`; }).join('')}
   <p class="muted" style="font-size:.8rem;margin:4px 0 0">Boarding is a mission: pick a team below. Win, and their crew go to the brig (${SIM.brigUsed()} of ${SIM.brigCap()} places used)${air ? '' : '. <strong>Boarding needs an EVA airlock</strong>'}. How we treat them, their people will remember.</p></section>`;
}
function wirePrizes(m, sel) {
  m.querySelectorAll('[data-prize]').forEach(b => b.onclick = () => { const [id, a] = b.dataset.prize.split('|'); const e = SIM.prizeAct(id, a); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-pboard]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled')) return toast(SIM.hasRoom('eva_airlock') ? 'A team is already over there.' : 'Boarding needs an EVA airlock.'); sel.type = 'board'; sel.target = b.dataset.pboard; renderMain(); focusSel('[data-mt="board"]'); announce('Boarding mission selected. Pick a team.'); });
}
function prisonersHTML() {
  const pr = S.prisoners || []; if (!pr.length && !SIM.brigCap()) return ''; if (FACON() && pr.some(x => x.fac)) tip('panel:captives');
  const MOOD = { bitter: ['▲', 'bad', 'Bitter'], wary: ['●', 'warn', 'Wary'], willing: ['★', 'ok', 'Wants to join'] }, known = Object.keys(S.peoples).filter(pid => S.peoples[pid].contact >= 2);
  return `<section class="card"><h3 style="margin:0 0 4px">Prisoners <span class="muted" style="font-weight:400;font-size:.85rem">· ${SIM.brigUsed()} of ${SIM.brigCap()} brig places</span></h3>
   ${pr.length ? pr.map(x => { const [sh, cl, w] = MOOD[x.mood], P0 = D.peoples.peoples.find(q => q.id === x.pid), others = known.filter(k => k !== x.pid);
     const fx = FACON() && D.factions.captives && x.fac ? SIM.factionById(x.fac) : null, rv = fx ? SIM.rivalsOf(fx) : [];
     return `<div class="card" style="padding:8px;margin:6px 0"><strong>${esc(x.name.first + ' ' + x.name.last)}</strong> <span class="muted">· ${esc(P0.name)} · from the ${esc(x.from)} · held ${Math.floor(S.t / SIM.DAY) - x.taken} days</span> <span class="${cl}">${sh} ${w}</span>${fx ? `<br><span style="font-size:.86rem">Belongs to <button class="linkish" data-faction="${esc(fx.id)}">${esc(fx.name)}</button>${x.rank ? ' · ' + esc(D.factions.captives.rank[x.rank].label) : ''}${x.demand ? ' · <span class="warn">waiting for their answer</span>' : ''}</span>` : ''}
      <div class="row" style="flex-wrap:wrap;gap:4px;margin-top:4px">${x.mood === 'willing' ? `<button class="btn small primary" data-pris="${x.id}|join">Welcome them aboard</button>` : ''}<button class="btn small" data-pris="${x.id}|parole">Parole</button>${fx ? `<button class="btn small" data-cap="${x.id}|demand"${x.demand ? ' disabled' : ''}>📨 Ransom demand (${SIM.captiveValue(x)})</button>` : `<button class="btn small" data-pris="${x.id}|ransom">Ransom</button>`}<button class="btn small" data-pris="${x.id}|return">Send home free</button>${fx && rv.length ? `<select data-caphand="${x.id}" aria-label="Hand over to their rivals"><option value="">Hand over to their rivals…</option>${rv.map(o => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}</select>` : ''}${FACON() && D.factions.captives ? `<button class="btn small" data-cap="${x.id}|maroon">🏝 Maroon</button>` : ''}${others.length ? `<select data-bto="${x.id}" aria-label="Bounty to"><option value="">Hand over for a bounty…</option>${others.map(k => `<option value="${k}">${esc(D.peoples.peoples.find(q => q.id === k).name)}</option>`).join('')}</select>` : ''}<button class="btn small" data-pris="${x.id}|release">Release</button></div></div>`; }).join('') : '<p class="muted" style="margin:0">Nobody held.</p>'}
   <p class="muted" style="font-size:.8rem;margin:4px 0 0">Prisoners eat. Bitter ones soften with time; some ask to join. Without a guard on the brig they may escape. Parolees work under watch for a month; bitter ones may run.</p></section>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cap]'); if (!b || !S || !SIM.demandRansom) return; e.preventDefault(); const [id, a] = b.dataset.cap.split('|');
  if (a === 'maroon' && !confirm('Put them down on a planet here and leave them?')) return; const er = a === 'demand' ? SIM.demandRansom(id) : SIM.maroon(id); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); });
document.addEventListener('change', e => { const sl = e.target.closest && e.target.closest('[data-caphand]'); if (!sl || !sl.value || !S) return; const er = SIM.handOverCaptive(sl.dataset.caphand, sl.value); if (er) { sl.value = ''; return toast(er); } AUDIO.play('confirm'); renderAll(); });
/* ---------- production (v0.55): what the ship makes and uses, at a glance and over the voyage ---------- */
const RESL = { food: 'Food', water: 'Water', air: 'Air', power: 'Power', fuel: 'Fuel', research: 'Research', parts: 'Parts', metals: 'Metals', organics: 'Organics' };
const num = v => (v > 0 ? '+' : '') + (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
function spark(series, w, h, label) {
  if (!series.length) return ''; const mx = Math.max(1, ...series.map(Math.abs)), x = i => series.length < 2 ? w / 2 : i / (series.length - 1) * (w - 4) + 2, y = v => h / 2 - v / mx * (h / 2 - 2);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" stroke="rgba(241,230,208,.25)"/><polyline fill="none" stroke="#f0b44c" stroke-width="2" points="${series.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}"/></svg>`;
}
function prodMark(r) {   // shape and color: ✓ fine, ▼ shrinking but holding, ! running out
  const n = SIM.awake().length || 1, per = { food: n, water: n * 0.6, fuel: 1, parts: 1, metals: 1, organics: 1, research: 1 }[r.k] || 1;
  if (r.k === 'air') return S.res.air < 40 ? ['bad', '!', 'air is low'] : r.avg < 0 ? ['warn', '▼', 'air is thinning'] : ['ok', '✓', 'air is steady'];
  if (r.k === 'power') return r.net < 0 || S.power.short ? ['bad', '!', 'not enough power'] : ['ok', '✓', 'enough power'];
  if (r.avg >= 0) return ['ok', '✓', 'holding or growing'];
  const days = r.stock / Math.max(0.01, -r.avg); return days < 10 ? ['bad', '!', 'runs out in about ' + Math.floor(days) + ' days'] : ['warn', '▼', 'shrinking; about ' + Math.floor(days) + ' days left'];
}
function prodHTML() {
  const R = SIM.prodReport(); if (!(S.prod && S.prod.days.length)) return '<h2>Production</h2><p class="muted">The first day’s numbers come in at dawn.</p>';
  const open = UI.prodOpen || null;
  return `<h2>Production</h2><p class="muted" style="font-size:.88rem;margin:0 0 6px">Today’s numbers, the 7-day trend and the whole voyage. Tap a resource for what makes and uses it; tap a source for its record. <span aria-hidden="true">✓</span> fine · <span aria-hidden="true">▼</span> shrinking · <span aria-hidden="true">!</span> trouble.</p>
   <div class="prodlist">${R.map(r => { const [cls, sh, why] = prodMark(r), tr = r.trend > 0.05 ? '↗' : r.trend < -0.05 ? '↘' : '→';
     return `<section class="card prodrow"><button class="prodhead" data-pres="${r.k}" aria-expanded="${open === r.k}"><span class="${cls} prodmark" aria-hidden="true">${sh}</span>${icon(r.k)}<span class="prodname"><strong>${RESL[r.k]}</strong><br><span class="muted" style="font-size:.8rem">${r.k === 'air' ? Math.round(S.res.air) + '%' : r.k === 'power' ? 'made and used each day' : Math.round(r.stock) + ' in store'}</span></span>
       <span class="prodnums"><span>${num(r.made)} made</span><span>${num(-r.used)} used</span><strong class="${r.net < 0 ? 'bad' : 'ok'}">${num(r.net)} today</strong></span>
       <span class="prodtrend">${spark(r.series.slice(-14), 70, 26, RESL[r.k] + ' net per day, last ' + Math.min(14, r.series.length) + ' days')}<span class="muted" style="font-size:.78rem">7-day ${num(r.avg)}/day ${tr}</span></span>
       <span class="sr-only">${why}</span></button>
       ${open === r.k ? `<p class="${cls}" style="font-size:.85rem;margin:6px 0 2px">${esc(why.replace(/^./, c => c.toUpperCase()))}. Over the voyage: ${Math.round(r.life.made)} made, ${Math.round(r.life.used)} used.</p>
        ${r.k === 'food' && SIM.pantryMix().length ? `<p style="font-size:.85rem;margin:4px 0"><strong>In the pantry:</strong> ${SIM.pantryMix().filter(x => x.n > 0).map(x => x.icon + ' ' + esc(x.label.toLowerCase()) + ' ' + Math.round(x.share * 100) + '%').join(' · ')}<br><span class="muted">A varied diet: ${SIM.dietVariety()} kind${SIM.dietVariety() === 1 ? '' : 's'} of food, ${SIM.dietMood() >= 0 ? '+' : ''}${SIM.dietMood()} morale. Hydroponics gives vegetables and grains, aquaculture fish, herds eggs and milk, butchering meat, alien herds alien foods.</span></p>` : ''}
        <ul class="plain">${r.srcs.sort((a, b) => Math.abs(b.week) - Math.abs(a.week)).map(x => `<li><button class="linkish" data-psrc="${esc(x.key)}">${esc(x.label)}</button><span class="muted" style="font-size:.82rem;text-align:right">today <strong class="${x.today < 0 ? 'bad' : x.today > 0 ? 'ok' : ''}">${num(x.today)}</strong> · week ${num(x.week)}${x.lastDay !== S.prod.days[S.prod.days.length - 1].day ? ' · <span class="warn">stopped</span>' : ''}</span></li>`).join('')}</ul>` : ''}</section>`; }).join('')}</div>`;
}
function wireProd(m) {
  m.querySelectorAll('[data-pres]').forEach(b => b.onclick = () => { UI.prodOpen = UI.prodOpen === b.dataset.pres ? null : b.dataset.pres; renderMain(); focusSel(`[data-pres="${b.dataset.pres}"]`); });
  m.querySelectorAll('[data-psrc]').forEach(b => b.onclick = () => openProdSource(b.dataset.psrc));
}
function openProdSource(key) {
  const x = S.prod && S.prod.src[key]; if (!x) return; const series = S.prod.days.map(r => r.src[key] || 0), today = S.prod.days[S.prod.days.length - 1].day;
  const room = S.rooms.find(r => D.room[r.type] && x.label.startsWith(D.room[r.type].label));
  openSheet(`<h2>${esc(x.label)}</h2><p class="muted">${RESL[x.k]} · since day ${x.first + 1}</p>
    <div class="kv"><span>Lifetime made</span><span>${Math.round(x.made * 10) / 10}</span><span>Lifetime used</span><span>${Math.round(x.used * 10) / 10}</span>
     <span>Days running</span><span>${x.days}</span><span>Average per day</span><span>${num((x.made - x.used) / Math.max(1, x.days))}</span>
     ${x.best ? `<span>Best day</span><span>${num(x.best)} on day ${x.bestDay + 1}</span>` : ''}
     <span>Latest</span><span>${num(x.last || 0)}${x.lastDay !== today ? ' <span class="warn">(stopped on day ' + (x.lastDay + 1) + ')</span>' : ''}</span>
     ${x.zero ? `<span>Times it stopped</span><span>${x.zero}</span>` : ''}</div>
    <h3>Last ${series.length} days</h3>${spark(series, 300, 70, x.label + ', per day: ' + series.map(v => Math.round(v * 10) / 10).join(', '))}
    <p class="muted" style="font-size:.85rem">If a source stops or dips: check the room is staffed, powered, linked and in good condition (Ship → overlays).</p>
    ${room ? `<button class="btn small" id="psroom">Open a ${esc(D.room[room.type].label.toLowerCase())}</button>` : ''}`, sh => { const b = sh.querySelector('#psroom'); if (b) b.onclick = () => openRoom(room.uid); });
}
/* ---------- challenges and achievements (v0.61) ---------- */
const RWI = { metals: '⬢', parts: '★', food: '■', water: '💧', fuel: '▲', medicine: '✚', research: '◆', exotics: '✦', credits: '₲', trust: '◎', festival: '🎉', embryos: '🧬', lead: '📍', recruit: '🧑' };
function rwText(r) { return (RWI[r.kind] || '•') + ' ' + (['festival', 'embryos', 'lead', 'recruit'].includes(r.kind) ? { festival: 'Festival day', embryos: 'Rare embryos', lead: 'A lead to explore', recruit: 'A new recruit' }[r.kind] : r.kind === 'credits' ? SIM.credFmt(r.amt) : r.kind === 'trust' ? '+' + r.amt + ' CAM trust' : r.amt + ' ' + r.kind); }
function renderTabsOnly() { const t = document.querySelector('nav.tabs [data-tab="log"]'); if (!t) return; let b = t.querySelector('.chalb'); if (UI.chalN && !b) { b = document.createElement('span'); b.className = 'badge chalb'; b.setAttribute('aria-label', 'rewards ready'); b.textContent = '🏅'; t.appendChild(b); } else if (!UI.chalN && b) b.remove(); }
function chalWatch() {
  if (!SIM.chalTick || !S || !S.order) return; const now = Date.now(); if (UI.chalAt && now - UI.chalAt < 5000) return; UI.chalAt = now;
  SIM.chalTick(new Date()); const n = SIM.chalReady(); if (n !== UI.chalN) { const was = UI.chalN; UI.chalN = n; if (was != null && n > was) { toast('🏅 A reward is ready to claim: Log → Challenges.'); AUDIO.play('confirm'); } renderTabsOnly(); }
}
function chalHTML() {
  if (!SIM.chalView) return ''; SIM.chalTick(new Date()); const V = SIM.chalView(); if (!V) return '<p class="muted">Challenges are switched off (Menu → admin switches).</p>';
  const left = () => { const n = new Date(), e = new Date(n); e.setHours(24, 0, 0, 0); const h = Math.floor((e - n) / 3600000), m = Math.floor((e - n) / 60000) % 60; return h + 'h ' + m + 'm'; };
  const bar = (have, need) => `<span class="cbar" role="img" aria-label="${have} of ${need}"><span style="width:${Math.round(have / Math.max(1, need) * 100)}%"></span></span>`;
  const row = (x, opts) => `<li class="crow${x.done ? ' done' : ''}"><span class="cmark" aria-hidden="true">${x.claimed ? '✔' : x.done ? '★' : '○'}</span><span class="ctext"><strong>${esc(x.label)}</strong>${x.about ? ` <span class="muted" style="font-size:.82rem">${esc(x.about)}</span>` : ''}<br>${bar(x.have, x.need)} <span class="muted" style="font-size:.8rem">${x.have} / ${x.need} · ${esc(rwText(x.reward))}</span></span>
     <span class="cact">${x.claimed ? '<span class="muted" style="font-size:.82rem">Claimed</span>' : x.done ? `<button class="btn small primary" data-claim="${esc(x.id)}">Claim</button>` : opts && opts.reroll ? `<button class="btn small" data-reroll="${esc(x.id.slice(2))}" aria-label="Swap “${esc(x.label)}” for another">↻ Swap</button>` : ''}</span></li>`;
  const ready = [].concat(V.day, V.prev, V.week, V.ach).filter(x => x.done && !x.claimed).length + V.season.tiers.filter(t => t.reached && !t.claimed).length;
  const tierW = 100 / V.season.tiers.length, maxStars = V.season.tiers[V.season.tiers.length - 1].stars, endsIn = V.season.ends - Math.floor(Date.now() / 86400000);
  const ach = V.ach, achDone = ach.filter(a => a.done).length, show = UI.achAll ? ach : ach.filter(a => a.done || a.have > 0).concat(ach.filter(a => !a.done && !a.have).slice(0, 4));
  return `<h2 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">Challenges ${ready ? `<button class="btn small primary" id="claimall">Claim all (${ready})</button>` : ''}</h2>
   <p class="muted" style="font-size:.85rem;margin:0 0 6px">Real-world goals that reset each day and week. Everyone gets the same ones. Rewards come as supply drops sized to your crew.</p>
   <section class="card"><h3 style="margin:0 0 4px">Today <span class="muted" style="font-weight:400;font-size:.85rem">· resets in ${left()} · ${V.rerolls} swap${V.rerolls === 1 ? '' : 's'} left</span></h3><ul class="plain">${V.day.map(x => row(x, { reroll: V.rerolls > 0 })).join('')}</ul></section>
   ${V.prev.length && V.prev.some(x => !x.claimed) ? `<section class="card"><h3 style="margin:0 0 4px">Yesterday’s <span class="muted" style="font-weight:400;font-size:.85rem">· finish them today for half the reward</span></h3><ul class="plain">${V.prev.map(x => row(x)).join('')}</ul></section>` : ''}
   <section class="card"><h3 style="margin:0 0 4px">This week</h3><ul class="plain">${V.week.map(x => row(x)).join('')}</ul></section>
   <section class="card"><h3 style="margin:0 0 4px">Season <span class="muted" style="font-weight:400;font-size:.85rem">· ${V.season.stars} ★ · ends in ${endsIn} day${endsIn === 1 ? '' : 's'}</span></h3>
    <p class="muted" style="font-size:.82rem;margin:0 0 4px">Daily challenges earn 1 ★, weekly 3 ★, achievements 2 ★.</p>
    <div class="ctrack" role="img" aria-label="${V.season.stars} of ${maxStars} stars"><span style="width:${Math.min(100, V.season.stars / maxStars * 100)}%"></span></div>
    <ul class="plain">${V.season.tiers.map(t => `<li class="crow${t.reached ? ' done' : ''}"><span class="cmark" aria-hidden="true">${t.claimed ? '✔' : t.reached ? '★' : '○'}</span><span class="ctext">Tier ${t.tier} <span class="muted" style="font-size:.8rem">at ${t.stars} ★ · ${esc(rwText(t.reward))}</span></span><span class="cact">${t.claimed ? '<span class="muted" style="font-size:.82rem">Claimed</span>' : t.reached ? `<button class="btn small primary" data-claim="s:${t.tier}">Claim</button>` : ''}</span></li>`).join('')}</ul></section>
   <section class="card"><h3 style="margin:0 0 4px">Achievements <span class="muted" style="font-weight:400;font-size:.85rem">· ${achDone} of ${ach.length}</span></h3><ul class="plain">${show.map(x => row(x)).join('')}</ul>
    <button class="btn small" id="achall">${UI.achAll ? 'Show fewer' : 'Show all ' + ach.length}</button></section>`;
}
function wireChal(m) {
  const re = sel => { renderMain(); if (sel) focusSel(sel); };
  m.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { const r = SIM.claimChal(b.dataset.claim); if (/^(Not|Already|Gone|Challenges)/.test(r)) return toast(r); AUDIO.play('confirm'); toast('📦 Supply drop: ' + r); announce('Claimed: ' + r); UI.chalN = null; renderAll(); focusSel('#claimall') || focusSel('[data-lseg="chal"]'); });
  const ca = m.querySelector('#claimall'); if (ca) ca.onclick = () => { const got = SIM.claimAllChal(); AUDIO.play('confirm'); toast('📦 ' + got.length + ' supply drop' + (got.length === 1 ? '' : 's') + ': ' + got.join('; ')); announce('Claimed ' + got.length + ' rewards.'); UI.chalN = null; renderAll(); focusSel('[data-lseg="chal"]'); };
  m.querySelectorAll('[data-reroll]').forEach(b => b.onclick = () => { const e = SIM.rerollChal(b.dataset.reroll); if (e) return toast(e); AUDIO.play('click'); re('[data-lseg="chal"]'); });
  const aa = m.querySelector('#achall'); if (aa) aa.onclick = () => { UI.achAll = !UI.achAll; re('#achall'); };
}
function viewLog(m) {
  const fmt = t => 'Day ' + (Math.floor(t / SIM.DAY) + 1) + ' ' + String(Math.floor(t % SIM.DAY / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  const seg = UI.logSeg || 'log', st = (S.stories || []).slice().reverse();
  const nameLinks = (text, ids) => { let h = esc(text); for (const id of ids || []) { const q = S.people[id]; if (q) h = h.split(esc(nameFor(q))).join(`<button class="linkish" data-person="${id}">${esc(nameFor(q))}</button>`); } return h; };
  m.innerHTML = `<div class="pal" role="tablist" aria-label="Log" style="margin-bottom:8px"><button role="tab" aria-selected="${seg === 'log'}" aria-pressed="${seg === 'log'}" data-lseg="log">Captain's log</button><button role="tab" aria-selected="${seg === 'prod'}" aria-pressed="${seg === 'prod'}" data-lseg="prod">Production</button><button role="tab" aria-selected="${seg === 'chal'}" aria-pressed="${seg === 'chal'}" data-lseg="chal">Challenges${SIM.chalReady && SIM.chalReady() ? ' <span class="badge" aria-label="rewards ready">!</span>' : ''}</button><button role="tab" aria-selected="${seg === 'stories'}" aria-pressed="${seg === 'stories'}" data-lseg="stories">Crew stories${st.length ? ' (' + st.length + ')' : ''}</button>${D.paper ? `<button role="tab" aria-selected="${seg === 'paper'}" aria-pressed="${seg === 'paper'}" data-lseg="paper">📰 ${esc(D.paper.name)}${paperUnread() ? ' <span class="badge">new</span>' : ''}</button>` : ''}${D.tips ? `<button role="tab" aria-selected="${seg === 'handbook'}" aria-pressed="${seg === 'handbook'}" data-lseg="handbook">📘 Handbook</button>` : ''}</div>
   ${seg === 'handbook' ? handbookHTML() : seg === 'chal' ? chalHTML() : seg === 'prod' ? prodHTML() : seg === 'paper' ? (FLON() ? `<div class="pal" role="group" aria-label="Which paper" style="margin-bottom:6px"><button aria-pressed="${!UI.galeFleet}" data-galef="0">Our Gale</button><button aria-pressed="${!!UI.galeFleet}" data-galef="1">Fleet${S.fh && Object.keys(S.fh.gales || {}).length ? ' (' + Object.keys(S.fh.gales).length + ')' : ''}</button></div>` : '') + (FLON() && UI.galeFleet ? galeFleetHTML() : paperHTML()) : seg === 'stories' ? `<h2 class="sr-only">Crew stories</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">Small moments from crew life: friendships, quarrels, kindnesses. Tap a name to open their file.</p>${st.length ? `<ul class="log">${st.slice(0, 150).map(e => `<li class="${e.kind === 'tension' ? 'bad' : 'good'}"><span class="muted" style="font-size:.8rem">${fmt(e.t)}</span> <span aria-hidden="true">${e.kind === 'tension' ? '⚡' : '♥'}</span><br>${nameLinks(e.text, e.ids)}</li>`).join('')}</ul>` : '<p class="muted">Nothing yet. Stories start once a few people share rooms.</p>'}`
   : `<h2>Captain's log</h2><ul class="log">${[...S.log].reverse().slice(0, 150).map(l => `<li class="${l.kind}"><span class="muted" style="font-size:.8rem">${fmt(l.t)}</span><br>${l.kind === 'cam' ? '<strong>CAM:</strong> ' : ''}${linkNames(esc(l.text.replace(/^CAM: /, '')))}</li>`).join('')}</ul>`}`;
  m.querySelectorAll('[data-lseg]').forEach(b => b.onclick = () => { UI.logSeg = b.dataset.lseg; renderMain(); focusSel(`[data-lseg="${UI.logSeg}"]`); });
  if (seg === 'paper') { const ps = S.papers || []; if (ps.length) UI.paperSeen = ps[ps.length - 1].issue; document.querySelectorAll('[data-tab="log"] .badge').forEach(b => b.remove()); m.querySelectorAll('[data-issue]').forEach(b => b.onclick = () => { UI.paperIssue = +b.dataset.issue; renderMain(); focusSel('#paperhead'); }); }
  m.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
  m.querySelectorAll('[data-galef]').forEach(b => b.onclick = () => { UI.galeFleet = b.dataset.galef === '1'; renderMain(); focusSel(`[data-galef="${b.dataset.galef}"]`); });
  m.querySelectorAll('[data-galeship]').forEach(b => b.onclick = () => { UI.galeShip = b.dataset.galeship; renderMain(); focusSel('#paperhead'); });
  if (seg === 'prod') wireProd(m);
  if (seg === 'chal') wireChal(m);
  if (seg === 'handbook') wireHandbook(m);
}
/* ---------- install to the home screen (v0.53) ---------- */
let INSTALL = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; if (UI.tab === 'menu') renderMain(); });
window.addEventListener('appinstalled', () => { INSTALL = null; toast('Installed. Open SPACED: Manifest from your home screen.'); if (UI.tab === 'menu') renderMain(); });
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installCard() {
  if (standalone()) return `<section class="card installcard"><img src="assets/icons/icon-192.png" alt="" width="56" height="56"><div><strong>Installed</strong><br><span class="muted" style="font-size:.88rem">You're playing the home-screen app.</span></div></section>`;
  return `<section class="card installcard"><img src="assets/icons/icon-192.png" alt="" width="56" height="56"><div style="flex:1"><strong>Play it like an app</strong><br><span class="muted" style="font-size:.88rem">Full screen, no browser bar, its own icon, and it opens even with a weak connection.</span></div><button class="btn primary" id="minstall">📲 Install</button></section>`;
}
function wireInstall(m) {
  const b = m.querySelector('#minstall'); if (!b) return;
  b.onclick = async () => {
    if (INSTALL) { INSTALL.prompt(); const r = await INSTALL.userChoice.catch(() => null); INSTALL = null; if (r && r.outcome === 'accepted') toast('Installing…'); renderMain(); return; }
    openSheet(`<h2>Add to your home screen</h2>${isIOS() ? `<ol><li>Tap the <strong>Share</strong> button <span aria-hidden="true">(the square with an arrow up)</span> at the bottom of Safari.</li><li>Scroll down and tap <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong>. The Manifest icon appears with your apps.</li></ol>`
      : `<ol><li>In Chrome or Edge, open the browser menu <span aria-hidden="true">(⋮)</span>.</li><li>Choose <strong>Install SPACED: Manifest</strong> (or <strong>Add to Home screen</strong> on Android).</li><li>Confirm. It opens in its own window from then on.</li></ol><p class="muted" style="font-size:.88rem">If you don't see the option, reload the page once and try again.</p>`}
      <p class="muted" style="font-size:.88rem">${isIOS() ? '<strong>Your save:</strong> on iPhone the home-screen app keeps its own save, separate from Safari. Before installing, use Menu → Export save file here, then Import save file inside the app.' : 'Your save carries over to the installed app.'}</p>`);
  };
}
function viewMenu(m) {
  const st = UI.settings;
  m.innerHTML = `<h2>Menu</h2>
  ${installCard()}
  <section class="card"><h3>Save</h3><div class="row"><button class="btn" id="msave">Save now</button><button class="btn" id="mexp">Export save file</button><button class="btn" id="mimp">Import save file</button></div>
   <p class="muted" style="font-size:.85rem">The game saves itself every game day and when you leave. Export a file to move between phone and computer.</p>
   <div class="row" style="flex-wrap:wrap"><button class="btn" id="mwhatsnew">📰 What’s new</button><button class="btn" id="mbugcopy">📋 Copy details for a bug report</button></div>
   <label class="row" style="min-height:40px"><input type="checkbox" id="swnpop"${UI.settings.whatsNewPopup !== false ? ' checked' : ''} style="width:22px;height:22px"> Show what’s new after each update</label>
   <div class="row"><button class="btn" id="mbak">Restore an older autosave</button><button class="btn danger" id="mnew">New game</button></div></section>
  <section class="card"><h3>Prototypes</h3><p class="muted" style="font-size:.85rem;margin:0 0 6px">Early tests of where the game is heading. They don't touch your save.</p><a class="btn" href="proto/deck.html">Try the ship-city deck builder</a></section>
  ${standingHTML()}
  ${balanceHTML()}
  <section class="card"><h3>Settings</h3>
   <p style="font-size:.9rem;margin:0 0 6px">Births aboard: <strong>${S.cfg.births === 'paused' ? 'paused' : 'allowed'}</strong>, set by law (Crew → Council).</p>
   <label class="field"><span>Life speed: real minutes per game day at 1×</span><select id="space">${[[2, '2 minutes (standard)'], [4, '4 minutes (relaxed)'], [8, '8 minutes (slow life, easy to follow people)'], [16, '16 minutes (very slow)']].map(([v, l]) => `<option value="${v}"${PACE() === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
   <p class="muted" style="font-size:.8rem;margin:0 0 6px">Slows everything together: people, building, travel and missions keep their proportions. Saved with this game.</p>
   <label class="row" style="min-height:40px"><input type="checkbox" id="sbig"${st.big ? ' checked' : ''} style="width:22px;height:22px"> Larger text</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="scalm"${st.calm ? ' checked' : ''} style="width:22px;height:22px"> Reduce motion</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="sflat"${st.flat ? ' checked' : ''}${V3D.ok ? '' : ' disabled'} style="width:22px;height:22px"> Flat 2D graphics (faster on older phones)${V3D.ok ? '' : ' — this device has no 3D support'}</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="spaper"${st.paperPop ? ' checked' : ''} style="width:22px;height:22px"> Open The Daily Gale each morning</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="sevs"${st.eventSlow !== false ? ' checked' : ''} style="width:22px;height:22px"> Slow to 1× while an event plays out</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="spw"${st.pauseWarn !== false ? ' checked' : ''} style="width:22px;height:22px"> Pause when sensors warn of a hazard</label>
   ${D.leases ? `<label class="row" style="min-height:40px"><input type="checkbox" id="sleases"${S.cfg.switches.leases !== false ? ' checked' : ''} style="width:22px;height:22px"> Tenants and charters (shops, shuttle lines, hired teams, mining claims, public visitors)</label>` : ''}
   ${D.freight ? `<label class="row" style="min-height:40px"><input type="checkbox" id="sraids"${S.cfg.switches.flightRaids !== false ? ' checked' : ''} style="width:22px;height:22px"> Raiders can attack our flights (supply runs, freight, escorts)</label>` : ''}
   ${FLON() ? `<label class="row" style="min-height:40px"><input type="checkbox" id="sfleet"${S.cfg.switches.fleet ? ' checked' : ''} style="width:22px;height:22px"> Fleet Hub: link with friends’ ships (set up in Space → Comms)</label>` : ''}
   ${D.tips && S.tips ? `<label class="row" style="min-height:40px"><input type="checkbox" id="stips"${S.tips.on ? ' checked' : ''} style="width:22px;height:22px"> Tips the first time you open each screen (this save)</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="swalk"${S.tips.walk.on ? ' checked' : ''} style="width:22px;height:22px"> CAM’s walkthrough for getting started (this save)</label>
   <div class="row" style="gap:6px;margin:2px 0 8px"><button class="btn small" id="stipreset">Show all tips again</button><button class="btn small" id="swalkreset">Restart the walkthrough</button></div>` : ''}
   <label class="field" style="max-width:320px"><span>Visitors aboard at once (ships, stations, colonies; 0 = none)</span><input type="number" id="svisit" min="0" max="80" step="5" value="${visitCap()}" inputmode="numeric"></label>
   ${S.station && SIM.barNightCfg && S.cfg.switches.mingle2 !== false ? (() => { const B = SIM.barNightCfg(), f = h => String(h % 24).padStart(2, '0') + ':00'; return `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="field fsel"><span>🍻 Bar night: day of the week</span><select id="sbnd">${[0, 1, 2, 3, 4, 5, 6].map(d => `<option value="${d}"${B.dow === d ? ' selected' : ''}>Day ${d + 1} of 7</option>`).join('')}</select></label><label class="field fsel"><span>From</span><select id="sbns">${[16, 17, 18, 19, 20, 21, 22].map(h => `<option value="${h}"${B.start === h ? ' selected' : ''}>${f(h)}</option>`).join('')}</select></label><label class="field fsel"><span>Until</span><select id="sbne">${[22, 23, 24, 25, 26, 27, 28].map(h => `<option value="${h}"${B.end === h ? ' selected' : ''}>${f(h)}</option>`).join('')}</select></label></div>`; })() : ''}
   ${S.station ? `<label class="row" style="min-height:40px"><input type="checkbox" id="sstbg"${S.cfg.bgRun ? ' checked' : ''} style="width:22px;height:22px"> Keep ${esc(S.station.name)} running when nobody is at the helm <span class="muted" style="font-size:.82rem">(off: it waits exactly where it was left)</span></label>` : ''}
   ${Object.keys(S.bans || {}).length ? `<div style="margin:6px 0"><strong>Banned from coming aboard</strong><ul class="plain">${Object.entries(S.bans).map(([k, b]) => `<li><span>${esc(b.name)} <span class="muted">(the ${esc(b.ship)}, since day ${b.day + 1})</span></span> <button class="btn small" data-unban="${esc(k)}">Lift the ban</button></li>`).join('')}</ul></div>` : ''}
   ${D.leases ? `<label class="row" style="min-height:40px"><input type="checkbox" id="sfleetreq"${UI.settings.fleetReqs !== false ? ' checked' : ''} style="width:22px;height:22px"> Show requests and updates from fleet stations in my inbox</label>` : ''}
   <label class="row" style="min-height:40px"><input type="checkbox" id="swide"${st.wide ? ' checked' : ''} style="width:22px;height:22px"> New layout (beta): side columns on wide screens and the new build menu</label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="spm"${st.pauseMenus ? ' checked' : ''} style="width:22px;height:22px"> Pause while a panel is open</label>
   <label class="field"><span>Music volume</span><input type="range" id="svm" min="0" max="1" step="0.05" value="${AUDIO.settings().music}"></label>
   <label class="field"><span>Sound effects volume</span><input type="range" id="svs" min="0" max="1" step="0.05" value="${AUDIO.settings().sfx}"></label>
   <label class="row" style="min-height:40px"><input type="checkbox" id="smute"${AUDIO.settings().muted ? ' checked' : ''} style="width:22px;height:22px"> Mute all sound</label>
   ${FACON() && D.factions.interdict ? `<label class="field"><span>When something pulls us out of transit</span><select id="six">${[['ask', 'Pause and ask me'], ['auto', 'Let CAM handle it'], ['run', 'Always try to run first']].map(([k, l]) => `<option value="${k}"${(S.cfg.interdict || (S.seedShip ? 'auto' : 'ask')) === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
   <label class="field"><span>While you're away</span><select id="soff">${D.config.offline.modes.map(x => `<option value="${x.id}"${S.cfg.offlineMode === x.id ? ' selected' : ''}>${x.id[0].toUpperCase() + x.id.slice(1)} — ${esc(x.note)}</option>`).join('')}</select></label></section>
  <section class="card"><details><summary>Admin tools (testing)</summary>
   <div class="row" style="margin-top:8px"><button class="btn small" data-ad="battle">⚔ Start a battle now</button><button class="btn small" data-ad="battle3">⚔ A deep-space battle</button><button class="btn small" data-ad="battleboss">♛ A boss battle</button><button class="btn small" data-ad="res">+50 of everything</button><button class="btn small" data-ad="trust">Trust +20</button><button class="btn small" data-ad="villages">Reveal villages here</button>${FACON() ? ' <button class="btn small" data-ad="facup">Factions: +20 standing here</button> <button class="btn small" data-ad="facclock">Factions: skip 12 hours</button><button class="btn small" data-ad="credits">+10,000 credits</button><button class="btn small" data-ad="election">🗳 An election here now</button>' : ''}${TRADEON() ? ' <button class="btn small" data-ad="cargo">Trade: test goods in the hold</button>' : ''}<button class="btn small" data-ad="day">Skip 1 day</button><button class="btn small" data-ad="colony">Found a test colony here</button><label class="row" style="min-height:40px;gap:6px"><input type="checkbox" id="sport"${UI.settings.teleport ? ' checked' : ''} style="width:22px;height:22px"> ⚡ Teleport on the star map (testing only)</label><button class="btn small" data-ad="week">Skip 7 days</button><button class="btn small" data-ad="wake">Wake CAM's pick instantly</button><button class="btn small" data-ad="build">Finish construction</button><button class="btn small" data-ad="heal">Heal everyone</button></div>
   ${S.station ? `<div class="card" style="margin-top:8px;padding:8px" id="strescue"><strong>🛰 ${esc(S.station.name)}</strong>${atHelm() && STA.size && STA.size[STA.id] ? `<p class="muted" style="font-size:.84rem;margin:2px 0" id="stsize">Save size: ${Math.round(STA.size[STA.id].packed / 1000)}k of ${Math.round(STA.size[STA.id].max / 1000)}k shared space (${Math.round(STA.size[STA.id].raw / 1000)}k before packing).</p>` : ''}<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><button class="btn small" data-ad="strestore">Restore the station (bring everyone back, repair everything)</button><button class="btn small" data-ad="stsupply">Restore starting supplies (top up only)</button><button class="btn small" data-ad="stbackups">Earlier copies on this device…</button></div></div>` : ''}
   <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap;align-items:flex-end"><label class="field" style="margin:0"><span>Trigger an event now</span><select id="adev">${(D.events && D.events.kinds || []).map(k => `<option value="${esc(k.id)}">${esc((k.icon || '') + ' ' + k.label)}</option>`).join('')}<option value="prize">🏴 A beaten raider to board (prize)</option><option value="colony_raid">🏕 A raid on one of our colonies</option><option value="comms_request">📡 A signal for the comms team to trace</option><option value="lab_request">🔬 A sample request from the lab</option><option value="raider_trail">🎯 A raider trail to follow</option><option value="convoy_request">🛡 A convoy that needs an escort</option></select></label><button class="btn small" id="adevgo">Trigger</button></div>
   ${[...new Set(Object.keys(SIM.SWITCH_DEFAULTS || {}).concat(Object.keys(S.cfg.switches)))].map(k => { const on = S.cfg.switches[k] != null ? !!S.cfg.switches[k] : !!(SIM.SWITCH_DEFAULTS || {})[k]; return `<label class="row" style="min-height:36px"><input type="checkbox" data-sw="${k}"${on ? ' checked' : ''}> ${esc(SWITCH_LABELS[k] || k)} <span class="muted" style="font-size:.8rem">(${esc(k)})</span></label>`; }).join('')}
   <p class="muted" style="font-size:.8rem">Version ${SIM.VERSION} · seed ${S.seed} · fingerprint ${SIM.fingerprint()}</p></details></section>`;
  $('#msave').onclick = async () => { await save(); toast('Saved.'); };
  { const eb = $('#adevgo'); if (eb) eb.onclick = () => { const k = $('#adev').value, e = SIM.adminEvent(k); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('confirm'); toast(/request|trail/.test(k) ? 'Posted: Space → Missions → Requests and trails.' : k === 'prize' ? 'A disabled raider is waiting: Space → Missions → Prizes.' : k === 'colony_raid' ? 'Raiders hit a colony: see its log.' : 'Triggered: it arrives in about 15 minutes of game time. Decide on the bridge.'); renderAll(); }; }
  $('#mexp').onclick = () => { if (atHelm()) return toast('Go back to your own ship first (the station saves itself).'); S.lastReal = Date.now(); STORE.exportFile(SIM.serialize(), 'spaced-manifest-day' + (Math.floor(S.t / SIM.DAY) + 1) + '.json'); };
  wireInstall(m);
  $('#mimp').onclick = async () => { if (atHelm()) return toast('Go back to your own ship first.'); try { const j = await STORE.importFile(); const o = JSON.parse(j); if (!o.people || !o.rooms) throw new Error('Not a SPACED: Manifest save'); SIM.load(o); S = SIM.S; await save(); renderGame(); toast('Save imported.'); } catch (e) { toast('Import failed: ' + e.message); } };
  $('#mwhatsnew').onclick = () => openWhatsNew(); $('#mbugcopy').onclick = () => copyBugReport(); $('#swnpop').onchange = e => { UI.settings.whatsNewPopup = e.target.checked; applySettings(); };
  $('#mbak').onclick = async () => { const list = await STORE.backups(); openSheet(`<h2>Older autosaves</h2><div class="optlist">${list.map((b, i) => `<button data-bk="${i}">Day ${b.day + 1} <span class="muted">· saved ${new Date(b.at).toLocaleString()}${b.v ? ' · version ' + esc(b.v) : ''}</span></button>`).join('') || '<p class="muted">None yet.</p>'}</div>`, sh => sh.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => { SIM.load(list[+b.dataset.bk].json); S = SIM.S; closeSheet(); renderGame(); toast('Restored.'); })); };
  $('#mnew').onclick = newGameConfirm;
  $('#space').onchange = e => { S.cfg.pace = +e.target.value; toast('A game day now takes ' + S.cfg.pace + ' real minutes at 1×.'); };
  $('#sbig').onchange = e => { st.big = e.target.checked; applySettings(); };
  $('#scalm').onchange = e => { st.calm = e.target.checked; applySettings(); };
  wireStanding($('#main'));
  $('#spaper').onchange = e => { st.paperPop = e.target.checked; applySettings(); };
  $('#sevs').onchange = e => { st.eventSlow = e.target.checked; applySettings(); };
  $('#spw').onchange = e => { st.pauseWarn = e.target.checked; applySettings(); };
  const sfl = $('#sfleet'); if (sfl) sfl.onchange = e => { S.cfg.switches.fleet = e.target.checked; FST.next = 0; toast(e.target.checked ? 'Fleet Hub on. Set it up in Space → Comms.' : 'Fleet Hub off. Your fleet membership is kept; the game just stops checking in.'); };
  $('#spm').onchange = e => { st.pauseMenus = e.target.checked; applySettings(); };
  { const t = $('#stips'); if (t) { t.onchange = e => { S.tips.on = e.target.checked; if (!S.tips.on) tipsClear(); toast(S.tips.on ? 'Tips on.' : 'Tips off.'); };
      $('#swalk').onchange = e => { S.tips.walk.on = e.target.checked; S.tips.walk.offered = true; renderMain(); };
      $('#stipreset').onclick = () => { S.tips.seen = {}; S.tips.on = true; toast('Every tip will show again, the first time you open each screen.'); renderMain(); };
      $('#swalkreset').onclick = () => { Object.assign(S.tips.walk, { on: true, step: 0, offered: true, done: false }); toast('CAM’s walkthrough starts again.'); renderMain(); }; } }
  wireBalance(document.getElementById('main') || document);
  document.querySelectorAll('[data-unban]').forEach(b => b.onclick = () => { SIM.unban(b.dataset.unban); toast('Ban lifted.'); renderMain(); });
  { const bn = () => { const e = SIM.setBarNight($('#sbnd').value, $('#sbns').value, $('#sbne').value); if (e) return toast(e); tip('panel:barnight'); toast('Bar night set.'); STA.savedAt = 0; }; ['#sbnd', '#sbns', '#sbne'].forEach(q => { const el = $(q); if (el) el.onchange = bn; }); }
  { const sb = $('#sstbg'); if (sb) sb.onchange = e => { S.cfg.bgRun = e.target.checked; STA.savedAt = 0; tip('panel:stationrun'); toast(e.target.checked ? S.station.name + ' will keep running in the background, with away-time safety (no one dies of shortages).' : S.station.name + ' will wait exactly where it was left when nobody is at the helm.', 6000); }; }
  { const fr = $('#sfleetreq'); if (fr) fr.onchange = e => { st.fleetReqs = e.target.checked; applySettings(); toast(e.target.checked ? 'Requests from fleet stations will show in your inbox.' : 'Requests from fleet stations are hidden. Their station cards in Comms still list them.'); renderAll(); }; }
  $('#svisit').onchange = e => { st.visitCap = Math.max(0, Math.min(80, Math.round(+e.target.value || 0))); applySettings(); UI.guestDay = null; syncGuests(true); toast('Up to ' + st.visitCap + ' visitors at once.'); };
  $('#swide').onchange = e => { st.wide = e.target.checked; applySettings(); toast(e.target.checked ? (isWide() ? 'New layout on. The Ship page uses the side columns.' : 'New layout on. Side columns need a wider window; the new build menu works everywhere.') : 'Classic layout.'); };
  $('#sflat').onchange = e => { st.flat = e.target.checked; applySettings(); if (st.flat && UI.deck) { UI.deck.dispose(); UI.deck = null; } };
  $('#soff').onchange = e => { S.cfg.offlineMode = e.target.value; };
  { const x = $('#six'); if (x) x.onchange = e => { S.cfg.interdict = e.target.value; }; }
  const keepAudio = () => { UI.settings.audio = AUDIO.settings(); applySettings(); };
  $('#svm').oninput = e => { AUDIO.setVolume('music', +e.target.value); keepAudio(); };
  $('#svs').oninput = e => { AUDIO.setVolume('sfx', +e.target.value); keepAudio(); };
  $('#svs').onchange = () => AUDIO.play('confirm');
  $('#smute').onchange = e => { AUDIO.setMuted(e.target.checked); keepAudio(); };
  m.querySelectorAll('[data-sw]').forEach(c => c.onchange = () => { S.cfg.switches[c.dataset.sw] = c.checked; });
  const sle = $('#sleases'); if (sle) sle.onchange = e => { S.cfg.switches.leases = e.target.checked; toast(e.target.checked ? 'Tenants and charters are back on.' : 'Tenants and charters are off. They and their visitors go home at the end of the day.'); };
  const sra = $('#sraids'); if (sra) sra.onchange = e => { S.cfg.switches.flightRaids = e.target.checked; toast(e.target.checked ? 'Raiders can attack our flights again.' : 'Our flights are safe from raiders.'); };
  { const tp = m.querySelector('#sport'); if (tp) tp.onchange = () => { UI.settings.teleport = tp.checked; applySettings(); toast(tp.checked ? 'Teleport is on: pick any star on the map.' : 'Teleport is off.'); }; }
  m.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => {
    const a = b.dataset.ad;
    if (a === 'res') for (const k in S.res) S.res[k] = k === 'air' ? 100 : S.res[k] + 50;
    if (a === 'trust') S.trust = Math.min(100, S.trust + 20);
    if (a === 'facup') { const fs = SIM.factionsIn(S.map.here); for (const x of fs) SIM.addStanding(x.f.id, 20, 'admin'); renderAll(); return toast(fs.length ? 'Standing +20 with ' + fs.length + ' faction' + (fs.length > 1 ? 's' : '') + ' here.' : 'No factions in this system.'); }
    if (a === 'credits') { const e = SIM.adminCredits(10000); if (e) return toast(e); renderAll(); return toast('+10,000 credits in the treasury.'); }
    if (a === 'election') { const r = SIM.adminElection(); renderAll(); return toast(/^(No|Owner)/.test(r) ? r : '🗳 ' + r + ' is holding an election: open its sheet to back a candidate. Use “Factions: skip 12 hours” to reach the vote.'); }
    if (a === 'cargo') { const n = SIM.adminCargo(); renderAll(); return toast('The hold now has ' + n + ' units of goods.'); }
    if (a === 'facclock') { S.fac = S.fac || { st: {}, rn: {}, rnDay: {}, log: [] }; S.fac.clockOff = (S.fac.clockOff || 0) + 12; renderAll(); return toast('Faction politics moved on 12 hours.'); }
    if (a === 'villages') { if (!SIM.villagesIn) return; const n = SIM.villagesIn(S.map.here).filter(v => SIM.discoverVillage(v, 'scan')).length; renderAll(); return toast(n ? 'Found ' + n + ' place' + (n > 1 ? 's' : '') + ' in this system.' : 'Nothing new to find here.'); }
    if (a === 'battle' || a === 'battle3' || a === 'battleboss') { closeSheet(true); return openBattlePrep(a === 'battleboss' ? { tier: 3, admin: true, mission: 'flagship' } : a === 'battle3' ? { tier: 3, admin: true } : { admin: true }); }
    if (a === 'colony') { const e = SIM.adminColony(); if (e) return toast(e); renderTop(); renderCam(); return toast('Test colony founded: Space → Colonies.'); }
    if (a === 'day') SIM.advance(SIM.DAY);
    if (a === 'week') SIM.advance(SIM.DAY * 7);
    if (a === 'wake' && S.suggestion) { const id = S.suggestion.id; S.res.food += 3; S.res.medicine += 3; SIM.wake(id); S.people[id].reviveLeft = 0; SIM.advance(SIM.DAY); }
    if (a === 'build') { const n = SIM.adminFinishAll(); toast(n ? 'Finished ' + n + ' construction job' + (n === 1 ? '' : 's') + ': ready to use.' : 'Nothing under construction.'); }
    if (a === 'heal') SIM.awake().forEach(p => { p.health = 100; p.morale = 80; });
    if (a === 'strestore' || a === 'stsupply') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to confirm'; return; } const r = a === 'strestore' ? SIM.adminRestoreStation() : SIM.adminStationSupplies(); if (r.error) return toast(r.error);
      STA.savedAt = 0; renderAll(); return toast(a === 'strestore' ? 'Restored: ' + r.back + ' brought back, ' + r.fixed + ' repairs.' : (r.got.length ? 'Topped up: ' + r.got.join(', ') + '.' : 'Nothing was below the founding package.')); }
    if (a === 'stbackups') return openStationBackups();
    renderTop(); renderCam(); toast('Done.');
  });
}
async function openStationBackups() {
  if (!atHelm() || !window.STORE || !STORE.get) return toast('Take the helm of a station first.'); const id = STA.id, list = ((await STORE.get('stbak:' + id)) || []).slice().reverse();
  openSheet(`<h2>Earlier copies of ${esc(vName(STA.X))}</h2><p class="muted" style="font-size:.88rem">This device keeps its last 3 daily copies of each station it runs. Restoring replaces the station as it is now.</p>
    ${list.length ? `<ul class="plain">${list.map((c, i) => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:6px 0"><span>Day ${c.day + 1} <span class="muted" style="font-size:.82rem">· saved ${esc(new Date(c.at).toLocaleString())}</span></span><button class="btn small" data-sbk="${i}">Restore this copy</button></li>`).join('')}</ul>` : '<p>No copies on this device yet.</p>'}
    <button class="btn" id="sbkx">Close</button>`, sh => {
    sh.querySelector('#sbkx').onclick = () => closeSheet();
    sh.querySelectorAll('[data-sbk]').forEach(b => b.onclick = async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to restore'; return; } const c = list[+b.dataset.sbk]; try { STA.X.load(JSON.parse(c.data)); window.SIM = STA.X; S = STA.X.S; } catch (e) { return toast('That copy wouldn’t load: ' + (e.message || e)); } closeSheet(); await saveHelm(); renderGame(); toast('Restored the copy from day ' + (c.day + 1) + '.'); });
  });
}
/* v0.103: What's new (newest first, with dates and search), once after each update, and details to paste into a bug report */
function openWhatsNew(since) {
  const all = (D.changes && D.changes.versions) || []; if (!all.length) return toast('No update notes in this build.'); tip('panel:whatsnew');
  const idx = since ? all.findIndex(v => v.v.replace(/^v/, '') === String(since).replace(/^v/, '')) : -1, list0 = since && idx > 0 ? all.slice(0, idx) : all;
  let q = '';
  const draw = () => { const L = q ? list0.filter(v => (v.v + ' ' + v.title + ' ' + v.items.join(' ')).toLowerCase().includes(q.toLowerCase())) : list0;
    openSheet(`<h2>${since && idx > 0 ? 'What’s new since you last played' : 'What’s new'}</h2>
      <label class="field"><span>Search the updates</span><input id="wnq" type="search" value="${esc(q)}" placeholder="e.g. tenants, bar night, hours"></label>
      <p class="muted" style="font-size:.85rem">This game is version ${esc(SIM.VERSION)}. Newest first.${since && idx > 0 ? ` <button class="btn small" id="wnall">Show every update</button>` : ''}</p>
      <div id="wnlist">${L.map((v, i) => `<details${i < 2 || q ? ' open' : ''} style="margin:6px 0"><summary><strong>${esc(v.v)}</strong> ${esc(v.title)} <span class="muted" style="font-size:.85rem">· ${esc(v.date)}</span></summary><ul style="margin:4px 0 0;padding-left:18px;font-size:.9rem">${v.items.map(x => `<li style="margin:3px 0">${esc(x)}</li>`).join('')}</ul></details>`).join('') || '<p class="muted">No update mentions that.</p>'}</div>
      <div class="row" style="margin-top:8px"><button class="btn" id="wnbug">📋 Copy details for a bug report</button><button class="btn primary" id="wnx">Close</button></div>`, sh => {
      const qi = sh.querySelector('#wnq'); qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; draw(); const n = document.querySelector('.sheet #wnq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } };
      sh.querySelector('#wnx').onclick = () => closeSheet(); sh.querySelector('#wnbug').onclick = () => copyBugReport();
      const a = sh.querySelector('#wnall'); if (a) a.onclick = () => { since = null; openWhatsNew(); };
    }); };
  draw();
}
function whatsNewOnce() {   // once per update: the first time a newer version opens
  if (UI.wnChecked) return; UI.wnChecked = true; const seen = UI.settings.seenVersion, now = SIM.VERSION;
  if (seen !== now) { UI.settings.seenVersion = now; applySettings(); if (seen && UI.settings.whatsNewPopup !== false && D.changes) setTimeout(() => { if (!UI.sheet) openWhatsNew(seen); }, 1500); }
}
function bugReportText() {
  const H = HOME.S, sw = H.cfg && H.cfg.switches || {}, off = Object.keys(sw).filter(k => sw[k] === false), bal = H.cfg && H.cfg.bal, F = H.fh || {};
  const lines = ['SPACED: Manifest bug report', 'Version: ' + HOME.VERSION, 'When: ' + new Date().toString(), 'Device: ' + navigator.userAgent, 'Screen: ' + innerWidth + '×' + innerHeight + (UI.settings.wide ? ' (wide layout on)' : ''),
    'Ship: ' + (H.shipName || '') + ' · day ' + (Math.floor(H.t / HOME.DAY) + 1) + ' · seed ' + (H.seed != null ? H.seed : '?') + (S.station ? ' · at the helm of ' + S.station.name : ''),
    'Switches off: ' + (off.join(', ') || 'none'), 'Resource sliders: ' + (bal && (Object.keys(bal.prod || {}).some(k => bal.prod[k] !== 1) || (bal.use || 1) !== 1) ? JSON.stringify(bal) : 'all 100%'),
    'Fleet: ' + (F.joined ? 'joined (' + (F.members || []).length + ' ships' + (F.dock ? ', docked with ' + (F.dock.station ? 'a station' : 'a ship') : '') + ')' : 'not joined'),
    'Last log lines:'].concat((S.log || []).slice(-15).map(l => '  · ' + String(l.text || l.t || l.msg || JSON.stringify(l)).slice(0, 200)));
  return lines.join('\n');
}
async function copyBugReport() {
  const txt = bugReportText(); try { await navigator.clipboard.writeText(txt); toast('Copied. Paste it into your message about the bug.'); return; } catch (e) {}
  openSheet(`<h2>Details for a bug report</h2><p class="muted">Select all of this and copy it.</p><textarea id="bugtxt" rows="14" style="width:100%;font-size:.8rem" readonly>${esc(txt)}</textarea><button class="btn" id="bugx">Close</button>`, sh => { const ta = sh.querySelector('#bugtxt'); ta.focus(); ta.select(); sh.querySelector('#bugx').onclick = () => closeSheet(); });
}
function newGameConfirm() {
  openSheet(`<h2>Start a new game?</h2><p>This ship and crew will be gone. Export a save first if you want to keep it.</p><div class="row"><button class="btn danger" id="yes">Start over</button><button class="btn" id="no">Cancel</button></div>`, sh => {
    sh.querySelector('#yes').onclick = async () => { if (atHelm()) { closeSheet(); return toast('Go back to your own ship first.'); } STA.keep = {}; await STORE.wipe(); closeSheet(); SIM.newGame((Date.now() % 2147483647) >>> 0); S = SIM.S; startIntro(); };
    sh.querySelector('#no').onclick = closeSheet;
  });
}

/* ---------- sheets (room, build, person) ---------- */
function openSheet(html, wire) {
  if (UI.overNext) { UI.overNext = false; UI.personNext = null; return openOver(html, wire); }
  const side = UI.sideWant && isWide() && (UI.tab === 'crew' || UI.tab === 'manifest'); UI.sideWant = false;
  if (side) {   // v0.94.1: on wide screens a person's file and the duty picker open in the right column, not over the page
    const pf = document.activeElement, fromP = !!(UI.sheet && (UI.sheet.person || UI.sheet.fromPerson)) && !UI.personNext; closeSheet(true); const wr = $('#wr'); if (!wr) return;
    const back = document.createElement('div'); back.id = 'sheetback'; back.className = 'sideback';
    back.innerHTML = `<div class="sheet sidesheet" role="region" aria-labelledby="sheettitle"><button class="btn small close" id="sheetclose" aria-label="Close">✕</button><div id="sheetbody">${html}</div></div>`;
    wr.innerHTML = ''; wr.appendChild(back); UI.sheet = { prevFocus: pf, side: true, tab: UI.tab, el: back, person: UI.personNext || null, fromPerson: fromP }; UI.personNext = null;
    const h = back.querySelector('h2'); if (h) h.id = 'sheettitle';
    back.querySelector('#sheetclose').onclick = () => closeSheet();
    back.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
    if (wire) wire(back); (back.querySelector('#sheetbody button:not([disabled]), #sheetbody select:not([disabled])') || back.querySelector('#sheetclose')).focus(); return;
  }
  const fromP = !!(UI.sheet && (UI.sheet.person || UI.sheet.fromPerson)) && !UI.personNext; closeSheet(true);
  UI.sheet = { prevFocus: document.activeElement, person: UI.personNext || null, fromPerson: fromP }; UI.personNext = null;
  const back = document.createElement('div'); back.className = 'sheet-back'; back.id = 'sheetback';
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheettitle"><button class="btn small close" id="sheetclose" aria-label="Close">✕</button><div id="sheetbody">${html}</div></div>`;
  document.body.appendChild(back);
  const h = back.querySelector('h2'); if (h) h.id = 'sheettitle';
  back.onclick = e => { if (e.target === back) closeSheet(); };
  back.querySelector('#sheetclose').onclick = () => closeSheet();
  back.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Tab') { const f = [...back.querySelectorAll('button, select, input, [tabindex="0"]')].filter(x => !x.disabled); if (!f.length) return; const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  });
  if (wire) wire(back);
  (back.querySelector('#sheetbody button:not([disabled]), #sheetbody select:not([disabled])') || back.querySelector('#sheetclose')).focus();
}
/* v0.162: a person's card opened from inside another window opens on top of it; closing it goes back to that window */
function openOver(html, wire) {
  const pf = UI.over ? UI.over.prevFocus : document.activeElement; const old = $('#sheetover'); if (old) old.remove();
  const back = document.createElement('div'); back.className = 'sheet-back sheetover'; back.id = 'sheetover';
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="overtitle"><button class="btn small close" data-overclose aria-label="Close">✕</button><div class="overbody">${html}</div></div>`;
  document.body.appendChild(back); UI.over = { prevFocus: pf, el: back };
  const h = back.querySelector('h2'); if (h) h.id = 'overtitle';
  back.onclick = e => { if (e.target === back) closeSheet(); };
  back.querySelector('[data-overclose]').onclick = () => closeSheet();
  back.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); }
    if (e.key === 'Tab') { const f = [...back.querySelectorAll('button, select, input, [tabindex="0"]')].filter(x => !x.disabled); if (!f.length) return; const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } });
  if (wire) wire(back);
  (back.querySelector('.overbody button:not([disabled]), .overbody select:not([disabled])') || back.querySelector('[data-overclose]')).focus();
}
function wantOver() { if (UI.over) return true; if (document.querySelector('.pkdlg')) return true; const b = $('#sheetback'); return !!(b && !b.classList.contains('sideback') && UI.sheet && !UI.sheet.person && !UI.sheet.fromPerson); }
function closeSheet(silent) {
  if (UI.over) { const o = UI.over; UI.over = null; if (o.el) o.el.remove(); if (UI.vp) { UI.vp.dispose(); UI.vp = null; } if (silent === true) { /* a new window replaces everything */ } else { if (o.prevFocus && document.contains(o.prevFocus)) o.prevFocus.focus(); return; } }
  if (UI.vp) { UI.vp.dispose(); UI.vp = null; }
  const b = $('#sheetback'); if (b) b.remove();
  const pf = UI.sheet && UI.sheet.prevFocus; UI.sheet = null;
  if (!silent) { renderAll(); if (pf && document.contains(pf)) pf.focus(); }
}
/* ---------- duty picker grid, staffing board, room staff (v0.25) ---------- */
function handAssign(id, duty, tr) { const e = SIM.assign(id, duty, tr); if (!e && D.managers) SIM.setLock(id, true); return e; }   // the captain's own assignments are locked: managers won't move them
function dutyRole(id) {   // crew, specialist, post (manager) or anywhere
  const st = D.stations; if (!st) return { kind: 'job', label: '' };
  if (st.managers.includes(id)) return { kind: 'post', label: 'Manager post' };
  if (st.anywhere[id]) return { kind: 'any', label: 'Anywhere', about: st.anywhere[id] };
  const room = SIM.stationOfDuty(id), stn = room && st.stations[room], e = st.effects[id] || {};
  if (stn && stn.crew === id) return { kind: 'crew', label: 'Station crew', about: e.about || 'Does the everyday work in the ' + D.room[room].label.toLowerCase() + '.' };
  if (stn) return { kind: 'spec', label: 'Specialist' + (e.label ? ': ' + e.label : ''), about: e.about || D.duty[id].output };
  return { kind: 'job', label: '' };
}
function dutyFit(p, d) { return dutyFit0(p, d) * SIM.bestAt(p, d.id); }
function dutyFit0(p, d) { if (!d.skill) return 2; const room = D.stations && SIM.stationOfDuty(d.id), stn = room && D.stations.stations[room], own = SIM.effSkill(p, d.skill); return stn && stn.crew === d.id ? Math.max(own, ...stn.skills.map(k => SIM.effSkill(p, k))) : own; }   // station crew use the best of the station's skills
function dutyWorkers(id) { return SIM.working().filter(q => q.duty === id); }
function openDutyPicker(pid, dept) {
  UI.sideWant = true;
  const p = S.people[pid]; if (!p) return; UI.dp = UI.dp || { sort: 'fit', q: '' }; const st = UI.dp; if (dept !== undefined) st.dept = dept;
  const avail = new Set(SIM.dutyOptions().map(d => d.id)), q = st.q.trim().toLowerCase();
  let list = D.duties.filter(d => !(D.stations && D.stations.aliases[d.id]) && (!st.dept || d.dept === st.dept) && (!q || (d.label + ' ' + (D.skills.find(k => k.id === d.skill) || {}).label + ' ' + D.departments.find(x => x.id === d.dept).label).toLowerCase().includes(q)));
  list = list.map(d => ({ d, v: dutyFit(p, d), ok: avail.has(d.id), n: dutyWorkers(d.id).length }));
  list.sort((a, b) => (b.ok - a.ok) || (st.sort === 'fit' ? b.v - a.v : st.sort === 'open' ? a.n - b.n || b.v - a.v : (a.d.dept > b.d.dept ? 1 : a.d.dept < b.d.dept ? -1 : b.v - a.v)));
  const tile = x => { const d = x.d, sk = D.skills.find(k => k.id === d.skill), dep = D.departments.find(k => k.id === d.dept), cur = p.duty === d.id;
    return `<button class="dtile${cur ? ' cur' : ''}" data-pick="${d.id}" style="border-left-color:${fitColor(x.v)}"${x.ok ? '' : ' aria-disabled="true"'} aria-label="${esc(d.label)}, ${esc(dep.label)}, fit ${fitTier(x.v)} ${x.v.toFixed(1)}${x.ok ? '' : ', needs a ' + esc((D.room[d.room] || {}).label || d.room)}${cur ? ', current duty' : ''}">
      <strong>${esc(d.label)}</strong><span class="muted">${esc(dep.label)}${sk ? ' · ' + esc(sk.label) : ''}</span>${(() => { const ro = dutyRole(d.id); return ro.label ? `<span class="drole drole-${ro.kind}">${esc(ro.label)}</span>${ro.about ? `<span class="muted" style="font-size:.76rem">${esc(ro.about)}</span>` : ''}` : ''; })()}
      <span>${fitMark(x.v)} <span class="muted">· ${x.n} working${cur ? ' · <b>current</b>' : ''}</span></span>${x.ok ? '' : `<span class="bad" style="font-size:.78rem">Needs a ${esc((D.room[d.room] || {}).label || d.room)}</span>`}</button>`; };
  openSheet(`<h2 style="margin:0 0 4px">Duty for ${esc(nameFor(p))}</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">Color and symbol show how well they'd do each job: ▲ good · ● okay · ▼ poor. Untrained people still help and learn.</p>
    <div class="finder"><label class="field" style="flex:1 1 160px"><span class="sr-only">Search duties</span><input type="search" id="dpq" value="${esc(st.q)}" placeholder="Search jobs, skills…"></label>
     <label class="field fsel"><span>Sort</span><select id="dpsort"><option value="fit"${st.sort === 'fit' ? ' selected' : ''}>Best fit</option><option value="dept"${st.sort === 'dept' ? ' selected' : ''}>Department</option><option value="open"${st.sort === 'open' ? ' selected' : ''}>Fewest working</option></select></label>
     <label class="field fsel"><span>Department</span><select id="dpdept"><option value="">All</option>${D.departments.map(x => `<option value="${x.id}"${st.dept === x.id ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label></div>
    <div class="row" style="margin:4px 0"><button class="btn small" data-pick="">No duty (rest)</button></div>
    <div class="dgrid">${list.map(tile).join('') || '<p class="muted">No jobs match.</p>'}</div>`,
    sh => {
      const re = () => openDutyPicker(pid);
      const qi = sh.querySelector('#dpq'); qi.oninput = () => { st.q = qi.value; clearTimeout(UI.dpT); UI.dpT = setTimeout(() => { re(); const n = $('#dpq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
      sh.querySelector('#dpsort').onchange = e => { st.sort = e.target.value; re(); }; sh.querySelector('#dpdept').onchange = e => { st.dept = e.target.value; re(); };
      sh.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return toast(b.querySelector('.bad').textContent); const e = handAssign(pid, b.dataset.pick || null, b.dataset.pick === 'train' ? (p.trainSkill || 'leadership') : undefined); if (e) return toast(e); AUDIO.play('confirm'); toast(b.dataset.pick ? p.name.first + ': ' + D.duty[b.dataset.pick].label : p.name.first + ' is off duty.'); renderAll(true); if (UI.dpBack) { const f = UI.dpBack; UI.dpBack = null; f(); } else openPerson(pid); });
    });
}
function managersHTML() {
  if (!D.managers) return ''; const g = SIM.mgrState(), M = D.managers, po = SIM.officer('personnel'), co = SIM.officer('cryo');
  const who = (o, duty) => (o ? `<strong>${esc(nameFor(o))}</strong> ${fitMark(SIM.effSkill(o, D.duty[duty].skill))} ` : `<span class="muted">Nobody yet.</span> `) + `<button class="btn small" data-appoint="${duty}">${o ? 'Change…' : 'Appoint…'}</button>`;
  const pol = (kind, cur) => `<select data-mpol="${kind}">${M[kind].policies.map(x => `<option value="${x.id}"${cur === x.id ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select>`;
  const about = (kind, cur) => esc((M[kind].policies.find(x => x.id === cur) || {}).about || '');
  return `<details class="card" id="mgrs"${(UI.mgrOpen == null ? !!(po || co) : UI.mgrOpen) ? ' open' : ''}><summary><strong>Managers</strong> <span class="muted" style="font-size:.85rem">${po || co ? 'running things by your policy' : 'none appointed'} · people you assign yourself are 🔒 locked</span></summary>
   <div class="mgr"><h4>Personnel officer <label class="row inl"><input type="checkbox" data-mon="personnel"${g.personnel.on ? ' checked' : ''}> on</label></h4><p style="margin:2px 0">${who(po, M.personnel.duty)}</p>
    <label class="field"><span>Policy</span>${pol('personnel', g.personnel.policy)}</label><p class="muted" style="font-size:.8rem;margin:2px 0">${about('personnel', g.personnel.policy)} Better leadership means more changes a day.</p>
    <details><summary>Department priority</summary><ol class="dorder">${g.personnel.order.map((d, i) => `<li><span>${esc((D.departments.find(x => x.id === d) || {}).label || d)}</span><span><button class="btn small" data-mup="${i}" aria-label="Move ${esc(d)} up"${i ? '' : ' disabled'}>▲</button><button class="btn small" data-mdn="${i}" aria-label="Move ${esc(d)} down"${i < g.personnel.order.length - 1 ? '' : ' disabled'}>▼</button></span></li>`).join('')}</ol></details></div>
    <details${UI.minOpen ? ' open' : ''} id="minbox"><summary>Minimums: always keep at least…</summary>
     ${Object.entries(g.personnel.mins || {}).map(([d, n]) => `<div class="row" style="gap:6px;align-items:center;margin:3px 0"><span style="flex:1">${n} on ${esc(D.duties.find(x => x.id === d).label.toLowerCase())} <span class="muted" style="font-size:.82rem">(now ${SIM.working().filter(p => p.duty === d).length})</span></span><button class="btn small" data-mindel="${d}" aria-label="Remove this minimum">✕</button></div>`).join('') || '<p class="muted" style="font-size:.85rem;margin:2px 0">No minimums set.</p>'}
     <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><select id="minduty" aria-label="Job">${D.duties.filter(d => d.id !== 'train').map(d => `<option value="${d.id}">${esc(d.label)}</option>`).join('')}</select><input type="number" id="minn" min="1" max="20" value="1" style="width:64px" aria-label="At least"><button class="btn small" id="minadd">Add</button></div>
     <p class="muted" style="font-size:.8rem;margin:2px 0">The officer fills these first, without emptying another minimum. People you assigned by hand (🔒) stay put.</p></details>
   <div class="mgr"><h4>Cryo officer <label class="row inl"><input type="checkbox" data-mon="cryo"${g.cryo.on ? ' checked' : ''}> on</label></h4><p style="margin:2px 0">${who(co, M.cryo.duty)}</p>
    <label class="field"><span>Policy</span>${pol('cryo', g.cryo.policy)}</label><p class="muted" style="font-size:.8rem;margin:2px 0">${about('cryo', g.cryo.policy)}</p>
    ${g.cryo.policy === 'dept' ? `<label class="field"><span>Department</span><select data-mdept>${D.departments.map(x => `<option value="${x.id}"${g.cryo.dept === x.id ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>` : ''}
    <label class="row" style="min-height:36px"><input type="checkbox" data-mchk="fillMins"${g.cryo.fillMins !== false ? ' checked' : ''}> Wake people trained for any job below its minimum first</label>
    <label class="field fsel"><span>Don't wake anyone if food is under this many days</span><input type="number" min="0" max="60" data-mnum="minFoodDays" value="${g.cryo.minFoodDays || 0}"></label>
    <div class="row" style="flex-wrap:wrap;gap:6px"><label class="field fsel"><span>Keep bunks free</span><input type="number" min="0" max="20" data-mnum="keepBunks" value="${g.cryo.keepBunks}"></label><label class="field fsel"><span>Stop below food</span><input type="number" min="0" max="500" data-mnum="minFood" value="${g.cryo.minFood}"></label><label class="field fsel"><span>Stop below medicine</span><input type="number" min="0" max="200" data-mnum="minMedicine" value="${g.cryo.minMedicine}"></label></div></div>
   ${g.log.length ? `<details><summary>Recent changes (${g.log.length})</summary><ul class="plain">${g.log.slice(0, 10).map(e => `<li style="font-size:.85rem">${linkNames(esc(e.text))}</li>`).join('')}</ul></details>` : ''}
   ${!po ? `<p class="muted" style="font-size:.8rem;margin:4px 0 0">With no personnel officer, people without a job sometimes volunteer for one they're trained for${S.cfg.switches.volunteer === false ? ' (switched off)' : ''}.</p>` : ''}</details>`;
}
function wireManagers(m) {
  const g = SIM.mgrState(), re = () => renderMain();
  const mg = m.querySelector('#mgrs'); if (mg) mg.ontoggle = () => { UI.mgrOpen = mg.open; };
  m.querySelectorAll('[data-appoint]').forEach(x => x.onclick = () => openStaffPicker(x.dataset.appoint, () => { closeSheet(); renderMain(); }));
  m.querySelectorAll('[data-mon]').forEach(x => x.onchange = () => SIM.setManager(x.dataset.mon, { on: x.checked }));
  m.querySelectorAll('[data-mpol]').forEach(x => x.onchange = () => { SIM.setManager(x.dataset.mpol, { policy: x.value }); re(); });
  const dd = m.querySelector('[data-mdept]'); if (dd) dd.onchange = () => SIM.setManager('cryo', { dept: dd.value });
  m.querySelectorAll('[data-mnum]').forEach(x => x.onchange = () => SIM.setManager('cryo', { [x.dataset.mnum]: Math.max(0, +x.value || 0) }));
  m.querySelectorAll('[data-mchk]').forEach(x => x.onchange = () => SIM.setManager('cryo', { [x.dataset.mchk]: x.checked }));
  const mb = m.querySelector('#minbox'); if (mb) mb.ontoggle = () => { UI.minOpen = mb.open; };
  const ma = m.querySelector('#minadd'); if (ma) ma.onclick = () => { const e = SIM.setMinimum($('#minduty').value, +$('#minn').value); if (e) return toast(e); UI.minOpen = true; re(); };
  m.querySelectorAll('[data-mindel]').forEach(x => x.onclick = () => { SIM.setMinimum(x.dataset.mindel, 0); UI.minOpen = true; re(); });
  const mv = (i, j) => { const o = g.personnel.order.slice(); [o[i], o[j]] = [o[j], o[i]]; SIM.setManager('personnel', { order: o }); re(); };
  m.querySelectorAll('[data-mup]').forEach(x => x.onclick = () => mv(+x.dataset.mup, +x.dataset.mup - 1));
  m.querySelectorAll('[data-mdn]').forEach(x => x.onclick = () => mv(+x.dataset.mdn, +x.dataset.mdn + 1));
}
function viewStaffing(m) {
  const ppl = SIM.working().concat(S.order.map(id => S.people[id]).filter(p => p.state === 'reviving'));
  const deps = D.departments, best = (p, dep) => Math.max(0, ...D.duties.filter(d => d.dept === dep.id).map(d => dutyFit(p, d)));
  m.innerHTML = managersHTML() + `<h2 class="sr-only">Staffing board</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">Each square is how well that person would do the best job in a department: ▲ good · ● okay · ▼ poor. The outlined square is their current department. Tap a square to pick a duty there.</p>
   <div class="sboard" role="region" aria-label="Staffing board" tabindex="0"><table><thead><tr><th scope="col">Person</th>${deps.map(d => `<th scope="col"><span>${esc(d.label)}</span></th>`).join('')}</tr></thead><tbody>
   ${ppl.map(p => { const cd = p.duty && D.duty[p.duty] ? D.duty[p.duty].dept : null; return `<tr><th scope="row"><button class="linkish" data-person="${p.id}">${esc(nameFor(p))}</button><br><span class="muted" style="font-size:.75rem">${p.duty && D.duty[p.duty] ? esc(D.duty[p.duty].label) : 'no duty'}</span></th>${deps.map(d => { const v = best(p, d), t = fitTier(v); return `<td><button class="scell${cd === d.id ? ' cur' : ''}" data-sb="${p.id}|${d.id}" style="background:${fitColor(v)}" aria-label="${esc(nameFor(p))}, ${esc(d.label)}: ${t} fit ${v.toFixed(1)}${cd === d.id ? ', current' : ''}">${t === 'good' ? '▲' : t === 'ok' ? '●' : '▼'}</button></td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  wireManagers(m);
  m.querySelectorAll('[data-sb]').forEach(b => b.onclick = () => { const [pid, dep] = b.dataset.sb.split('|'); UI.dpBack = () => { closeSheet(); renderMain(); }; openDutyPicker(pid, dep); });
  m.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
}
function roomStaffHTML(r) {
  if (!r.built) return ''; const stn = D.stations && D.stations.stations[r.type], ds = (stn ? SIM.stationDuties(r.type).concat(D.stations.managers.filter(id => D.duty[id].room === r.type)) : D.duties.filter(d => d.room === r.type).map(d => d.id)).map(id => D.duty[id]); if (!ds.length) return '';
  const sl = SIM.slots(r.type), n = ds.reduce((a, d) => a + dutyWorkers(d.id).length, 0);
  return `<h3 style="margin-top:10px">Staff <span class="muted" style="font-size:.85rem">${n} working · about ${sl} place${sl === 1 ? '' : 's'} in ${okCountText(r.type)}</span></h3>
   ${stn ? `<p style="font-size:.85rem;margin:2px 0" class="${SIM.staffed(r.type) ? 'ok' : 'warn'}">${SIM.staffed(r.type) ? '✓ Staffed: specialists count as crew too, and a staffed room wears more slowly.' : '▲ Nobody here. It runs on its own at a base level and wears faster.'}</p>` : ''}
   ${ds.map(d => { const ws = dutyWorkers(d.id), ro = dutyRole(d.id); return `<div class="card" style="padding:8px;margin:6px 0"><strong>${esc(d.label)}</strong> ${ro.label ? `<span class="drole drole-${ro.kind}">${esc(ro.label)}</span>` : ''} <span class="muted" style="font-size:.82rem">${esc((D.skills.find(k => k.id === d.skill) || {}).label || '')}</span>${ro.about ? `<br><span class="muted" style="font-size:.8rem">${esc(ro.about)}</span>` : ''}
     <ul class="plain">${ws.map(q => `<li><span><button class="linkish" data-person="${q.id}">${esc(nameFor(q))}</button> ${fitMark(dutyFit(q, d))}</span><button class="btn small" data-unstaff="${q.id}" aria-label="Take ${esc(nameFor(q))} off ${esc(d.label)}">✕</button></li>`).join('') || '<li class="muted">Nobody yet.</li>'}</ul>
     <button class="btn small" data-staff="${d.id}">+ Add someone</button></div>`; }).join('')}`;
}
function okCountText(type) { const n = S.rooms.filter(q => q.type === type && q.built).length; return n + ' ' + (D.room[type].label.toLowerCase()) + (n === 1 ? '' : ' rooms'); }
function openStaffPicker(dutyId, back) {
  const d = D.duty[dutyId], ppl = SIM.working().filter(p => p.duty !== dutyId).map(p => ({ p, v: dutyFit(p, d) })).sort((a, b) => b.v - a.v);
  openSheet(`<h2 style="margin:0 0 4px">${esc(d.label)}</h2><p class="muted" style="font-size:.85rem;margin:0 0 6px">Best fit first. Their current duty is shown; picking moves them here.</p>
   <ul class="plain">${ppl.map(x => `<li><span>${pic(x.p, 40)} <strong>${esc(nameFor(x.p))}</strong> ${fitMark(x.v)}<br><span class="muted" style="font-size:.8rem">now: ${x.p.duty && D.duty[x.p.duty] ? esc(D.duty[x.p.duty].label) : 'no duty'}</span></span><button class="btn small primary" data-take="${x.p.id}">Assign</button></li>`).join('') || '<li class="muted">Nobody is free.</li>'}</ul>`,
    sh => sh.querySelectorAll('[data-take]').forEach(b => b.onclick = () => { const e = handAssign(b.dataset.take, dutyId); if (e) return toast(e); AUDIO.play('confirm'); renderAll(true); back(); }));
}
/* what a room does, and what its staff add (v0.62): from rooms.json and stations.json */
function staffEffects(type) {
  const st = D.stations && D.stations.stations[type], E = (D.stations && D.stations.effects) || {}, out = [];
  if (st) { const cd = D.duties.find(d => d.id === st.crew); if (cd) out.push({ id: cd.id, label: cd.label, about: (E[cd.id] && E[cd.id].about) || ('Does the room’s everyday work: ' + cd.output + '.'), crew: true }); for (const sid of st.specialists || []) { const sd = D.duties.find(d => d.id === sid); if (sd) out.push({ id: sid, label: (E[sid] && E[sid].label) || sd.label, about: (E[sid] && E[sid].about) || sd.output }); } }
  else for (const d of D.duties.filter(x => x.room === type && !(D.stations && D.stations.aliases[x.id]))) out.push({ id: d.id, label: (E[d.id] && E[d.id].label) || d.label, about: (E[d.id] && E[d.id].about) || d.output });
  return out;
}
function roomAboutHTML(type, open) {
  const def = D.room[type]; if (!def || !def.about) return '';
  const fx = staffEffects(type), wall = /outside wall/i.test(def.notes || '');
  return `<details class="about"${open ? '' : ''}><summary>ⓘ About this room</summary>
    <p style="margin:4px 0"><strong>By itself:</strong> ${esc(def.about)}</p>
    <p style="margin:4px 0"><strong>Staff:</strong> ${esc(def.staffTip || '')}</p>
    ${fx.length ? `<ul class="plain" style="font-size:.88rem">${fx.map(f => `<li style="display:block"><strong>${esc(f.label)}</strong>${f.crew ? ' <span class="muted">(crew)</span>' : ''}: ${esc(f.about)}</li>`).join('')}</ul>` : ''}
    <p class="muted" style="font-size:.82rem;margin:4px 0">Power ${def.power > 0 ? '+' + def.power : def.power} per size${def.staff ? ' · ' + def.staff + ' staff slots per size' : ''}${wall ? ' · needs an outside wall' : ''}. Any room with staff wears out half as fast.</p></details>`;
}
function roomExtra(r) {   // v0.87: honest coverage for shared duties, the brig's prisoners, the cloning lab's tanks
  if (r.type === 'gun_pod') { const g = SIM.shipStats().val ? (SIM.gunneryInfo ? SIM.gunneryInfo() : null) : null; return g ? `<p style="font-size:.9rem">Gun crew work all pods together: <strong>${g.crew} of ${g.pods} pods manned</strong>${g.drone ? ', ' + g.drone + ' run by drones' : ''}${g.idle ? ', <span class="bad">' + g.idle + ' idle</span>' : ''}. One gunner mans one pod.</p>` : ''; }
  if (r.type === 'brig') { const ps = S.prisoners || [], cap = SIM.brigCap ? SIM.brigCap() : 0, gd = SIM.working().filter(p => p.duty === 'guard_brig').length;
    return `<p style="font-size:.9rem">${gd ? gd + ' guard' + (gd > 1 ? 's' : '') + ' covering every brig' : '<span class="bad">No guard on duty: prisoners can escape</span>'} · ${ps.length} of ${cap} cells in use.</p>
     <h3>Prisoners</h3>${ps.length ? '<ul class="plain">' + ps.map(x => `<li><span>${esc(x.name.first + ' ' + x.name.last)} <span class="muted" style="font-size:.85rem">· ${esc(x.mood)} · from the ${esc(x.from || 'raiders')}</span></span>${x.mood === 'willing' ? `<button class="btn small" data-rpris="${esc(x.id)}|join">Welcome aboard</button>` : ''}</li>`).join('') + '</ul><p class="muted" style="font-size:.85rem">More options in Crew → Authority → Prisoners.</p>' : '<p class="muted">Empty.</p>'}`; }
  if (r.type === 'cloning_lab') { const J = S.cloneJobs || [];
    return `<h3>Tanks</h3>${J.length ? '<ul class="plain">' + J.map(j => `<li><span>${esc(j.label)}</span><span class="muted">${j.queued ? 'waiting for a tank' : Math.max(0, Math.ceil((j.done - S.t) / SIM.DAY)) + ' days left' + (j.start != null ? ' · ' + Math.min(99, Math.round((S.t - j.start) / Math.max(1, j.done - j.start) * 100)) + '%' : '')}</span></li>`).join('') + '</ul>' : '<p class="muted">Nothing growing.</p>'}<button class="btn small" id="rclone">🧬 Clone from the gene vault…</button>`; }
  return '';
}
function openRoom(uid) {
  setTimeout(() => tip('panel:room'), 0);
  const r = S.rooms.find(x => x.uid === uid); if (!r) return;
  const def = D.room[r.type];
  const duties = D.duties.filter(d => d.room === r.type);
  const staff = SIM.working().filter(p => duties.some(d => d.id === p.duty));
  const v = SIM.variantOf(r.type, r.variant);
  openSheet(`<h2>${esc(def.label)}</h2><p class="muted">${esc(D.departments.find(d => d.id === def.dept).label)} · ${esc(deckName(r.deck || 0))} · ${esc(v.label)} · ${r.cells.length} cells at ${cellName(r.x, r.y)} · size ×${r.size} · power ${def.power > 0 ? '+' + def.power : Math.round(def.power * r.size * 10) / 10}</p>
   ${roomAboutHTML(r.type, true)}
   <p>${esc(def.notes)}</p><p class="${SIM.isLinked(r) ? 'muted' : 'bad'}" style="font-size:.9rem">Access: ${esc(viaText(r))}.</p>
   ${r.built ? `<div class="kv"><span>Condition</span>${bar(r.cond, 'Condition')}</div>${r.cond < 30 ? '<p class="bad">Broken: it does nothing until repaired. Assign someone to Repair rounds or Fixing a breakdown.</p>' : ''}` :
     `<p class="warn">Under construction: ${Math.round(r.progress / (r.cells.length * 3) * 100)}%. CAM's drones help a little; assign people to Construction to speed it up.</p><div class="row" role="group" aria-label="Build priority">${['high', 'normal', 'low'].map(p => `<button class="btn small" data-rprio="${p}" aria-pressed="${(r.prio || 'normal') === p}">${p === 'high' ? '▲ High priority' : p === 'low' ? '▼ Low' : '● Normal'}</button>`).join('')}</div>`}
   ${roomReport(r)}
   <h3>Duties here</h3>${duties.length ? '<ul>' + duties.map(d => `<li>${esc(d.label)} <span class="muted">(${esc(D.skills.find(s => s.id === d.skill).label)}) → ${esc(d.output)}</span></li>`).join('') + '</ul>' : '<p class="muted">No crew duties here yet.</p>'}
   <h3>On duty now</h3><p>${staff.map(p => esc(nameFor(p))).join(', ') || '<span class="muted">Nobody</span>'}</p>${roomExtra(r)}
   ${r.shaft ? `<h3>Lift stops</h3><ul>${SIM.shaftStatus(r.shaft).map(x => `<li>${esc(deckName(x.deck))}: ${esc(x.state)}</li>`).join('')}</ul>` : ''}
   ${D.through[r.type] ? (() => { const op = S.parts.find(p => p.room === r.uid); return `<h3>Outside</h3><p class="${r.sealedIn ? 'bad' : ''}">${r.sealedIn ? '▲ Sealed in: its outside wall is covered, so it does nothing. Move it to the edge of the hull.' : op ? esc(D.through[r.type].label) + ' on the ' + esc(FACE_NAME(op.face)) + ' (' + cellName(op.x, op.y) + '). See it in Exterior.' : 'Not placed yet.'}</p>${r.type === 'gun_pod' ? `<p class="muted">${(() => { const g = SIM.gunnery(); return 'All pods: ' + g.crew + ' crewed, ' + g.drone + ' run by drones, ' + g.idle + ' idle.'; })()}</p>` : ''}`; })() : ''}
   ${D.upgrades.never.includes(r.type) ? '' : (() => { const t = D.upgrades.tiers[(r.mk || 1) - 1], nt = D.upgrades.tiers[(r.mk || 1)], why = SIM.canUpgrade(r.uid);
     return `<h3>Upgrades</h3><p><strong>${esc(t.label)}</strong>${r.up ? ' · upgrading to ' + esc(D.upgrades.tiers[r.up - 1].label) + ': ' + Math.round(r.upProg / SIM.upgradeNeed(r) * 100) + '% (it keeps working meanwhile)' : ''}</p>
     ${nt && !r.up ? `<p style="font-size:.9rem">${esc(nt.label)}: makes ×${nt.out} (now ×${t.out}), ${nt.slots - t.slots > 0 ? '+' + (nt.slots - t.slots) + ' staff place, ' : ''}uses ×${nt.power} power. Cost: ${esc(costText(SIM.upgradeCost(r)))}. About ${Math.ceil(r.cells.length * nt.work)} build-days; people on Construction speed it up.</p><div class="row"><button class="btn small primary" id="rup"${why ? ' aria-disabled="true"' : ''}>Upgrade to ${esc(nt.label)}</button> <span class="muted" style="font-size:.85rem">${whyH(why)}</span></div>` : !nt ? '<p class="muted">Top mark.</p>' : ''}`; })()}
   ${roomStaffHTML(r)}
   ${r.type === 'habitat' ? (() => { const met = D.peoples.peoples.filter(q => S.peoples[q.id] && S.peoples[q.id].contact >= 2 && q.crew && q.crew.lives.includes('habitat')); return `<h3>Tuned for</h3><label class="field"><span class="sr-only">Habitat tuned for</span><select id="rtune"><option value="">Not tuned yet${met.length ? ' (tunes itself to whoever needs it)' : ''}</option>${met.map(q => `<option value="${q.id}"${r.tune === q.id ? ' selected' : ''}>${esc(q.name.replace(/^./, c => c.toUpperCase()))} (${SIM.aliensOf(q.id).length} aboard)</option>`).join('')}</select></label><p class="muted" style="font-size:.82rem;margin:2px 0">Holds 4 crew from that world. Others can't live in it while it's tuned this way.</p>`; })() : ''}
   ${r.built ? (() => { const sl = SIM.decorSlots(r), dl = r.decor || [], opts = D.decor.items.filter(it => !it.onlyIn || it.onlyIn.includes(r.type)).map(it => [it.id, it.label + ' (' + costText(it.cost) + ', +' + it.morale + ')']).concat(S.trophies.filter(t => !S.rooms.some(q => (q.decor || []).some(e => e.trophy === t.id))).map(t => [t.id, '🏆 ' + t.label]));
     return `<h3>Decor <span class="muted" style="font-weight:400;font-size:.85rem">${dl.length} of ${sl} · lifts whoever works here${r.type === 'captains_quarters' ? ' (and the captain)' : ''}</span></h3>${dl.length ? '<ul class="plain">' + dl.map((e, i) => `<li><span>${e.trophy ? '🏆 ' + esc((S.trophies.find(t => t.id === e.trophy) || {}).label || 'Trophy') : esc(D.decor.items.find(x => x.id === e.item).label) + (e.fish ? ' (' + esc(e.fish.label.toLowerCase()) + ')' : '')}</span><button class="btn small" data-rdec="${i}">Remove</button></li>`).join('') + '</ul>' : ''}
     ${dl.length < sl ? `<div class="row"><label class="field" style="flex:1"><span class="sr-only">Decor to add</span><select id="rdecadd">${opts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label><button class="btn small" id="rdecgo">Add</button></div>` : ''}`; })() : ''}
   <h3>Windows</h3><p>${SIM.windowsOf(r.uid).length ? SIM.windowsOf(r.uid).map(w => esc(windowName(w))).join('<br>') : 'None yet.'}</p><div class="row"><button class="btn small" id="rwin">Add a window</button></div>
   <h3>Finish</h3><div class="pal" role="radiogroup" aria-label="Finish">${D.ship.finishes.map(f => `<button role="radio" aria-checked="${f.id === r.finish}" aria-pressed="${f.id === r.finish}" data-rf="${f.id}">${esc(f.label)}</button>`).join('')}</div>
   ${(() => { const o = roomOpenText(r); if (!o) return ''; tip('panel:hours'); const sp = SIM.roomHours(r); return `<p style="margin:6px 0"><span class="${o[0] === '●' ? 'ok' : 'muted'}">${esc(o)}</span> <span class="muted" style="font-size:.85rem">· hours ${esc(SIM.hoursText(sp))}</span></p>`; })()}
   ${D.economy && D.economy.on && SIM.bizSlots(r) ? (() => { const bz = SIM.openBizIn(r); return `<h3 style="margin-top:10px">Businesses here <span class="muted" style="font-weight:400;font-size:.85rem">${bz.length} of ${SIM.bizSlots(r)} stalls</span></h3>${bz.length ? `<ul class="plain">${bz.map(b => `<li><span><strong>${esc(b.name)}</strong> <span class="muted" style="font-size:.85rem">${esc(SIM.bizKind(b.kind).label)} · ${b.ship ? 'run by the ship' : esc(nameFor(S.people[b.owner]))} · ${b.today} customers yesterday</span></span></li>`).join('')}</ul>` : '<p class="muted" style="font-size:.85rem;margin:0">Empty stalls. Crew with savings may open something here, or back someone in Crew → Credits.</p>'}`; })() : ''}
   <div class="row" style="margin-top:10px">${r.type === 'lift' ? '' : '<button class="btn small" id="rmove">Move</button><button class="btn small" id="rcopy">⧉ Copy</button>'}<button class="btn small danger" id="rdemo">${r.type === 'lift' ? 'Remove the whole shaft' : 'Take it apart'} (half the materials back)</button></div>`,
   sh => {
     sh.querySelector('#rdemo').onclick = () => { SIM.snapshot('take apart ' + def.label.toLowerCase()); const e = SIM.demolish(uid); if (e) { SIM.undo(true); toast(e); } else { closeSheet(); toast(def.label + ' taken apart. Undo is above the panel.'); } };
     sh.querySelectorAll('[data-rf]').forEach(x => x.onclick = () => { SIM.snapshot('repaint'); SIM.repaint(uid, x.dataset.rf); AUDIO.play('click'); openRoom(uid); });
     const rc = sh.querySelector('#rclone'); if (rc) rc.onclick = () => { closeSheet(); openVault(); };
     sh.querySelectorAll('[data-rpris]').forEach(b => b.onclick = () => { const [id, a] = b.dataset.rpris.split('|'); const e = SIM.prisonerAct(id, a); if (e) return toast(e); AUDIO.play('confirm'); closeSheet(); renderAll(); });
     const ru = sh.querySelector('#rup'); if (ru) ru.onclick = () => { if (ru.getAttribute('aria-disabled')) return toast(SIM.canUpgrade(uid)); SIM.snapshot('upgrade ' + def.label.toLowerCase()); const e = SIM.upgradeRoom(uid); if (e) { SIM.undo(true); return toast(e); } AUDIO.play('build'); toast('Upgrade started.'); openRoom(uid); renderAll(true); };
     sh.querySelectorAll('[data-staff]').forEach(x => x.onclick = () => openStaffPicker(x.dataset.staff, () => openRoom(uid)));
     sh.querySelectorAll('[data-unstaff]').forEach(x => x.onclick = () => { handAssign(x.dataset.unstaff, null); renderAll(true); openRoom(uid); });
     sh.querySelectorAll('.card [data-person]').forEach(x => x.onclick = () => openPerson(x.dataset.person));
     sh.querySelectorAll('[data-rprio]').forEach(x => x.onclick = () => { const e = SIM.setPriority(uid, x.dataset.rprio); if (e) return toast(e); openRoom(uid); renderAll(true); });
     const tn = sh.querySelector('#rtune'); if (tn) tn.onchange = () => { const e = SIM.tuneHabitat(uid, tn.value); if (e) return toast(e); renderAll(true); };
     sh.querySelectorAll('[data-rdec]').forEach(b => b.onclick = () => { SIM.snapshot('remove decor'); SIM.removeDecor(uid, +b.dataset.rdec); openRoom(uid); renderAll(true); });
     const dg = sh.querySelector('#rdecgo'); if (dg) dg.onclick = () => { const v = sh.querySelector('#rdecadd').value; SIM.snapshot('add decor'); const e = SIM.addDecor(uid, v); if (e) { SIM.undo(true); return toast(e); } AUDIO.play('confirm'); openRoom(uid); renderAll(true); focusSel('#rdecgo'); };
     sh.querySelector('#rwin').onclick = () => { const b = B(); b.view = 'deck'; b.mode = 'window'; b.deck = r.deck || 0; let c = null; for (const [x, y] of r.cells) if (!c && pickSide(x, y, b.deck)) c = [x, y]; c = c || [r.x, r.y]; b.gx = c[0]; b.gy = c[1]; b.side = pickSide(c[0], c[1], b.deck) || 'n'; UI.tab = 'ship'; closeSheet(true); renderGame(); toast('Pick a wall for the window, then Add window.'); };
     const cp = sh.querySelector('#rcopy'); if (cp) cp.onclick = () => { const b = B(); Object.assign(b, { view: 'deck', mode: 'build', type: r.type, variant: r.variant || D.ship.modules[r.type].variants[0].id, rot: r.rot || 0, finish: r.finish || 'standard', deck: r.deck || 0, copyPlan: SIM.copyPlan(uid) });
       let best = null; for (let d = 1; d < 30 && !best; d++) for (let dy = -d; dy <= d && !best; dy++) for (let dx = -d; dx <= d && !best; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue; if (!SIM.canBuild(r.type, r.x + dx, r.y + dy, { variant: b.variant, rot: b.rot, deck: b.deck })) best = [r.x + dx, r.y + dy]; }
       [b.gx, b.gy] = best || [r.x + 1, r.y]; UI.tab = 'ship'; closeSheet(true); renderGame(); focusSel('#bplace');
       toast('Copying the ' + D.room[r.type].label.toLowerCase() + (best ? '. The ghost sits in the nearest free spot; nudge it or tap Build here.' : '. Find a spot for it.') + ((r.mk || 1) > 1 || (r.decor || []).length ? ' Once built, it catches up to the original’s upgrades and decor.' : '')); };
     const mv = sh.querySelector('#rmove'); if (mv) mv.onclick = () => { const b = B(); b.mode = 'move'; b.moveUid = uid; b.gx = r.x; b.gy = r.y; b.rot = r.rot || 0; b.deck = r.deck || 0; UI.tab = 'ship'; closeSheet(true); renderGame(); toast('Moving ' + def.label + '. Tap a new spot or use the controls, then Move here.'); };
   });
}
const ROOMREP = {
  hydroponics: { res: 'food/day', base: 1.5, duty: 'tend_crops', per: 1.1, extra: 'Plants also add air for 2 people.' },
  aquaculture: { res: 'food/day', base: 1, duty: 'fish_tanks', per: 0.8 },
  reactor: { res: 'power', base: 30, duty: 'reactor_shift', per: 2, extra: 'Burns 0.6 fuel a day (0.4 with someone on Refueling).' },
  air_scrubber: { res: 'people of air', base: 4, duty: 'scrubber_maint', per: 1.5 },
  water_reclaimer: { res: '', base: 0, duty: 'water_reclaim', per: 0, extra: 'Recycles 80% of water used (+5% per extra reclaimer, +3% per crew skill point, max 97%).' },
  lab: { res: 'research/day', base: 0, duty: 'research_shift', per: 0.5 },
  fabricator: { res: 'parts/day (uses metals)', base: 0, duty: 'fab_parts', per: 1 },
  medbay: { res: '', base: 0, duty: 'med_shift', per: 0, extra: 'Heals 4 health a day for everyone (+3 per medic skill point). Waking costs less medicine and revival is gentler.' },
  galley: { res: '', base: 0, duty: 'cook_meals', per: 0, extra: 'With anyone cooking, meals waste nothing (otherwise +10% food) and morale goes up.' },
  power_storage: { res: '', base: 0, duty: '', per: 0, extra: 'Stores up to 30 spare power and spends it when demand is higher than the reactor makes.' },
  quarters: { res: '', base: 0, duty: '', per: 0, extra: 'Bunks for 4 people per 2 cells. More quarters = more people you can wake. Quarters need access to count.' },
};
function roomReport(r) {
  const R = ROOMREP[r.type]; if (!R || !r.built) return '';
  const slots = SIM.slots(r.type), d = R.duty && D.duties.find(x => x.id === R.duty);
  const workers = d ? SIM.working().filter(p => p.duty === R.duty) : [];
  const same = SIM.okCount(r.type);
  let h = '<div class="card" style="background:var(--panel2)">';
  if (R.base) h += `<p style="margin:0">Automatic output: <strong>${Math.round(R.base * r.size * 10) / 10} ${R.res}</strong> from this room (size ×${r.size})${same !== r.size ? '; ' + Math.round(R.base * same * 10) / 10 + ' from all working ' + esc(D.room[r.type].label.toLowerCase()) : ''}.</p>`;
  if (d && R.per) h += `<p style="margin:4px 0 0">Crew adds about <strong>${R.per} ${R.res} per skill point</strong>. Now on duty: ${workers.length} of ${slots} slots${workers.length ? ', adding ' + (SIM.shiftOutput(R.duty) * R.per).toFixed(1) : ''}. Beyond ${slots}, extra people help at 25%. Another room of this type adds more slots.</p>`;
  else if (d) h += `<p style="margin:4px 0 0">Crew slots: ${workers.length} of ${slots} filled.</p>`;
  if (R.extra) h += `<p style="margin:4px 0 0" class="muted">${esc(R.extra)}</p>`;
  return h + '</div>';
}
/* ---------- daily life on the person panel ---------- */
function followText() {
  const fb = $('#followbar'), p = UI.follow && S.people[UI.follow]; if (!fb) return;
  if (!p || !['active', 'reviving'].includes(p.state)) { UI.follow = null; fb.remove(); return; }
  const L = SIM.lifeOf(p), txt = `👁 <strong>${esc(p.name.first)}</strong>: <span aria-hidden="true">${p.act ? p.act.emo : ''}</span> ${esc(p.act ? p.act.label : '')}${L.roomLabel ? ' · ' + esc(L.roomLabel) : ''}`;
  if (fb.dataset.t !== txt) { fb.dataset.t = txt; fb.innerHTML = `<span>${txt}</span><span class="row" style="gap:4px"><button class="btn small" id="fbopen">File</button><button class="btn small" id="fbstop">✕ Stop following</button></span>`;
    fb.querySelector('#fbopen').onclick = () => openPerson(p.id); fb.querySelector('#fbstop').onclick = () => { UI.follow = null; fb.remove(); announce('Stopped following.'); }; }
}
/* ---------- v0.156: one people picker for everything. A sortable, searchable, paged table with small portraits,
   used wherever we choose people (a team, or one person). State per picker lives in UI.pk[key]. ----------
   o = { key, people, picked: [ids], max, single, cols: [{ id, label, val: p => number, show: p => html }], why: p => reason or '',
         tags: p => html, sortDefault, onPick(ids), filters: [[id, label, p => bool]] } */
const PK_PAGE = 25;
function pkState(key, o) { UI.pk = UI.pk || {}; return UI.pk[key] || (UI.pk[key] = { q: '', f: 'all', sort: o.sortDefault || (o.cols[0] ? o.cols[0].id : 'name'), dir: o.sortDir || 1, page: 0, open: null }); }
function pkFilters(o) { if (o.onlyFilters) return [['all', 'Everyone', () => true]].concat(o.onlyFilters); return [['all', 'Everyone', () => true], ['free', 'Free now', p => !p.duty && (!p.act || !/work|shift/i.test(p.act.label || ''))], ['hurt', 'Hurt or ill', p => !!p.injured || p.sick || (p.health != null && p.health < 60)], ['low', 'Low mood', p => (p.morale == null ? 50 : p.morale) < 40], ['council', 'Council', p => !!SIM.councilSeatOf(p.id)]].concat(o.filters || []); }   // v0.158: filters that narrow things down
function pkRows(o) {
  const st = pkState(o.key, o), F = pkFilters(o).find(f => f[0] === st.f) || pkFilters(o)[0], q = st.q.trim().toLowerCase();
  let L = o.people.filter(p => F[2](p) && (!q || SIM.fullName(p).toLowerCase().includes(q) || (p.duty && String(p.duty).toLowerCase().includes(q))));
  const col = o.cols.find(c => c.id === st.sort), v = p => st.sort === 'name' ? SIM.fullName(p) : col ? col.val(p) : 0;
  L.sort((a, b) => { const x = v(a), y = v(b); const r = typeof x === 'string' ? x.localeCompare(y) : (y - x); return st.dir * r || SIM.fullName(a).localeCompare(SIM.fullName(b)); });   // dir 1: names A→Z, numbers best first
  return L; }
function peoplePicker(o) {
  const st = pkState(o.key, o), L = pkRows(o), pages = Math.max(1, Math.ceil(L.length / PK_PAGE)); if (st.page >= pages) st.page = pages - 1;
  const shown = L.slice(st.page * PK_PAGE, st.page * PK_PAGE + PK_PAGE), picked = o.picked || [], full = o.max && picked.length >= o.max;
  const head = (id, label, i) => { const on = st.sort === id, asc = id === 'name' ? st.dir === 1 : st.dir === -1, arrow = on ? (asc ? ' ▲' : ' ▼') : ''; return `<th scope="col"${i ? ' class="pkcx"' : ''}${on ? ` aria-sort="${asc ? 'ascending' : 'descending'}"` : ''}><button class="pksort" data-pksort="${esc(o.key)}:${id}">${esc(label)}${arrow}</button></th>`; };
  const strip = !o.single && picked.length ? `<div class="pkteam" aria-label="Picked"><strong>${esc(o.teamLabel || 'Team')} (${picked.length}${o.max ? '/' + o.max : ''})</strong> ${picked.map(id => S.people[id]).filter(Boolean).map(p => `<button class="pkchip" data-pkdrop="${esc(o.key)}:${p.id}" aria-label="Take ${esc(SIM.fullName(p))} off">${pic(p, 26)}<span>${esc(SIM.fullName(p))}</span> ✕</button>`).join('')}</div>` : '';
  const row = p => { const on = picked.includes(p.id), why = o.why ? o.why(p) : '', dis = !!why && !on, info = st.open === p.id;
    return `<tr class="${on ? 'pkon' : ''}${dis ? ' pkdis' : ''}">${o.view ? '' : `<td class="pkck">`}${o.view ? '' : o.single ? `<input type="radio" name="pk-${esc(o.key)}" data-pk="${esc(o.key)}:${p.id}"${on ? ' checked' : ''}${dis ? ' disabled' : ''} aria-label="Pick ${esc(SIM.fullName(p))}">` : `<input type="checkbox" ${o.attr ? `data-${o.attr}="${p.id}"` : `data-pk="${esc(o.key)}:${p.id}"`}${on ? ' checked' : ''}${dis ? ' disabled' : ''} aria-label="Pick ${esc(SIM.fullName(p))}">`}${o.view ? '' : '</td>'}
      <td class="pkpic" aria-hidden="true">${pic(p, 34)}</td><td class="pkname">${o.view ? `<button class="linkish" data-person="${p.id}"><strong>${esc(SIM.fullName(p))}</strong></button>` : `<strong>${esc(SIM.fullName(p))}</strong>`}${o.tags ? o.tags(p) : roleBadges(p)}${why ? `<br><span class="muted pkwhy">${esc(why)}</span>` : p.duty ? `<br><span class="muted pkwhy">${esc(dutyLabel(p))}</span>` : ''}</td>
      ${o.cols.map((c, i) => `<td class="pkcol${i ? ' pkcx' : ''}" data-label="${esc(c.label)}">${c.show ? c.show(p) : esc(String(c.val(p)))}</td>`).join('')}
      ${o.extra ? `<td class="pkextra">${o.extra(p)}</td>` : ''}<td class="pkinfo"><button class="btn small" data-pkinfo="${esc(o.key)}:${p.id}" aria-expanded="${info}" aria-label="About ${esc(SIM.fullName(p))}">ⓘ</button></td></tr>${info ? `<tr class="pkcard"><td colspan="${o.cols.length + 4 + (o.extra ? 1 : 0) - (o.view ? 1 : 0)}">${pkCard(p)}</td></tr>` : ''}`; };
  return `<div class="pk" data-pkroot="${esc(o.key)}">${strip}
    <div class="row pkbar"><label class="field pksearch"><span class="sr-only">Search people</span><input type="search" data-pkq="${esc(o.key)}" value="${esc(st.q)}" placeholder="🔍 Search by name or job"></label><label class="field pksortsel"><span class="sr-only">Sort by</span><select data-pksortsel="${esc(o.key)}">${[['name', 'Sort: name']].concat(o.cols.map(c => [c.id, 'Sort: ' + c.label])).map(([v, l]) => `<option value="${esc(v)}"${st.sort === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="row pkf" role="group" aria-label="Show">${pkFilters(o).map(f => `<button class="btn small${st.f === f[0] ? ' primary' : ''}" aria-pressed="${st.f === f[0]}" data-pkf="${esc(o.key)}:${f[0]}">${esc(f[1])}</button>`).join('')}</div></div>
    ${full ? `<p class="muted pkfull" role="status">This team is full (${picked.length} of ${o.max}): take someone off to add another.</p>` : ''}
    <div class="pkwrap"><table class="pktab"><caption class="sr-only">${esc(o.caption || 'People')}, sorted by ${esc(st.sort === 'name' ? 'name' : (o.cols.find(c => c.id === st.sort) || {}).label || '')}</caption><thead><tr>${o.view ? '' : '<th scope="col"><span class="sr-only">Pick</span></th>'}<th scope="col"><span class="sr-only">Portrait</span></th>${head('name', 'Name')}${o.cols.map((c, i) => head(c.id, c.label, i)).join('')}${o.extra ? `<th scope="col">${esc(o.extraLabel || '')}</th>` : ''}<th scope="col"><span class="sr-only">More</span></th></tr></thead>
    <tbody>${shown.map(row).join('') || `<tr><td colspan="${o.cols.length + 5}" class="muted">${o.people.length ? 'Nobody matches.' : esc(o.empty || 'Nobody is free.')}</td></tr>`}</tbody></table></div>
    <div class="row pkpager"><span class="muted" role="status">${L.length ? `Showing ${st.page * PK_PAGE + 1}–${Math.min(L.length, st.page * PK_PAGE + PK_PAGE)} of ${L.length}` : '0 people'}</span>${pages > 1 ? `<button class="btn small" data-pkpg="${esc(o.key)}:-1"${st.page ? '' : ' disabled'}>◀ Back</button><span class="muted">Page ${st.page + 1} of ${pages}</span><button class="btn small" data-pkpg="${esc(o.key)}:1"${st.page < pages - 1 ? '' : ' disabled'}>Next ▶</button>` : ''}</div></div>`;
}
function dutyLabel(p) { const d = (D.duties || []).find && (D.duties || []).find(x => x.id === p.duty); return d ? d.label : String(p.duty || ''); }
function pkCard(p) {   // a person at a glance, without leaving the picker
  const sk = D.skills.map(s => [s.label, SIM.effSkill(p, s.id)]).sort((a, b) => b[1] - a[1]);
  return `<div class="row pkcardin" style="gap:12px;align-items:flex-start;flex-wrap:wrap"><div>${pic(p, 72)}</div><div style="flex:1;min-width:200px"><strong>${esc(SIM.fullName(p))}</strong>${roleBadges(p)}<br>
    <span class="muted" style="font-size:.85rem">${p.born != null ? 'Age ' + Math.floor(SIM.ageOf(p)) + ' · ' : ''}health ${Math.round(p.health == null ? 100 : p.health)} · morale ${Math.round(p.morale == null ? 50 : p.morale)}${p.duty ? ' · ' + esc(dutyLabel(p)) : ''}</span>
    <p style="margin:4px 0;font-size:.88rem">${sk.map(([l, v]) => `${esc(l)} <strong>${v.toFixed(1)}</strong>`).join(' · ')}</p>
    <button class="btn small" data-pkopen="${p.id}">Open their full card</button></div></div>`; }
/* one handler for every picker: o is looked up by key from UI.pkOpts, set when the picker is drawn */
function pkReg(o) { UI.pkOpts = UI.pkOpts || {}; UI.pkOpts[o.key] = o; return peoplePicker(o); }
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || !t.dataset.pksortsel || !UI.pkOpts) return; const key = t.dataset.pksortsel, o = UI.pkOpts[key]; if (!o) return; const st = pkState(key, o); st.sort = t.value; st.dir = 1; st.page = 0; announce('Sorted by ' + t.selectedOptions[0].textContent.replace(/^Sort: /, '')); pkRedraw(key, `[data-pksortsel="${key}"]`); });   // v0.169: phones sort from a list (the extra columns are hidden there)
function pkKeyOf(raw) { let best = null; for (const k in UI.pkOpts || {}) if (raw.startsWith(k + ':') && (!best || k.length > best.length)) best = k; return best; }   // v0.166: column ids can hold ':' (raw:marksmanship), so match the picker's own key
function pkRedraw(key, focus) { const o = UI.pkOpts && UI.pkOpts[key]; if (o && o.redraw) o.redraw(); else renderMain(); if (focus) focusSel(focus); }
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-pksort],[data-pkf],[data-pkpg],[data-pkinfo],[data-pkdrop],[data-pkopen]'); if (!t || !UI.pkOpts) return;
  if (t.dataset.pkopen) { openPerson(t.dataset.pkopen); return; }
  const raw = t.dataset.pksort || t.dataset.pkf || t.dataset.pkpg || t.dataset.pkinfo || t.dataset.pkdrop, key = pkKeyOf(raw), v = key == null ? '' : raw.slice(key.length + 1), o = key == null ? null : UI.pkOpts[key]; if (!o) return; const st = pkState(key, o); e.preventDefault();
  if (t.dataset.pksort) { if (st.sort === v) st.dir = -st.dir; else { st.sort = v; st.dir = 1; } st.page = 0; announce('Sorted by ' + (v === 'name' ? 'name' : (o.cols.find(c => c.id === v) || {}).label)); pkRedraw(key, `[data-pksort="${key}:${v}"]`); }
  else if (t.dataset.pkf) { st.f = v; st.page = 0; pkRedraw(key, `[data-pkf="${key}:${v}"]`); }
  else if (t.dataset.pkpg) { st.page = Math.max(0, st.page + +v); pkRedraw(key, `[data-pkpg="${key}:${v}"]`); }
  else if (t.dataset.pkinfo) { const id = v; st.open = st.open === id ? null : id; pkRedraw(key, `[data-pkinfo="${key}:${v}"]`); }
  else if (t.dataset.pkdrop) { const id = v; o.onPick((o.picked || []).filter(x => x !== id)); }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.pk || !UI.pkOpts) return; const raw = t.dataset.pk, i = raw.lastIndexOf(':'), key = raw.slice(0, i), id = raw.slice(i + 1), o = UI.pkOpts[key]; if (!o) return;
  if (o.single) { o.onPick([id]); return; } const cur = o.picked || [];
  if (t.checked && o.max && cur.length >= o.max) { t.checked = false; AUDIO.play('error'); toast('This team is full (' + cur.length + ' of ' + o.max + '): take someone off first.'); return; }
  o.onPick(t.checked ? cur.concat([id]) : cur.filter(x => x !== id), id);
});
document.addEventListener('input', e => { const t = e.target; if (!t.dataset || !t.dataset.pkq || !UI.pkOpts) return; const key = t.dataset.pkq, o = UI.pkOpts[key]; if (!o) return; const st = pkState(key, o); st.q = t.value; st.page = 0;
  clearTimeout(UI.pkT); UI.pkT = setTimeout(() => { const pos = t.selectionStart; pkRedraw(key); const n = document.querySelector(`[data-pkq="${key}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } }, 250); });
/* choosing one person, anywhere: a button that opens the picker in a sheet */
function pickOneButton(key, label, people, cur, onPick, extra) {
  const p = cur != null && S.people[cur]; UI.pk1 = UI.pk1 || {}; UI.pk1[key] = { label, people, onPick, extra: extra || {} };
  return `<button class="btn pkone" data-pkone="${esc(key)}" aria-haspopup="dialog">${p ? pic(p, 24) + ' ' + esc(SIM.fullName(p)) : esc((extra && extra.none) || 'Choose…')} <span class="muted">· ${esc(label)}</span></button>`; }
function openPickOne(key) {
  const R = UI.pk1 && UI.pk1[key]; if (!R) return; let chosen = null; const o = Object.assign({ key: 'one:' + key, single: true, picked: [], cols: personCols(), sortDefault: 'best' }, R.extra, { people: typeof R.people === 'function' ? R.people() : R.people });
  /* its own layer above everything, so it can open from inside a sheet without closing it */
  const back = document.activeElement, dl = document.createElement('div'); dl.className = 'pkdlg'; dl.setAttribute('role', 'dialog'); dl.setAttribute('aria-modal', 'true'); dl.setAttribute('aria-label', R.label);
  dl.innerHTML = `<div class="pkdlgin"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(R.label)}</h2><button class="btn small" id="pkonex" aria-label="Close">✕</button></div><div id="pkonebody"></div><div class="row"><button class="btn primary" id="pkonego" disabled>Choose</button>${R.extra.none ? `<button class="btn" id="pkonenone">${esc(R.extra.none)}</button>` : ''}<button class="btn" id="pkonecan">Cancel</button></div></div>`;
  document.body.appendChild(dl); const close = () => { dl.remove(); document.removeEventListener('keydown', esc1, true); if (back && back.focus) back.focus(); };
  const esc1 = e => { if (e.key === 'Escape' && !UI.over) { e.stopPropagation(); e.preventDefault(); close(); } }; document.addEventListener('keydown', esc1, true);
  const draw = () => { o.picked = chosen != null ? [chosen] : []; dl.querySelector('#pkonebody').innerHTML = pkReg(o); dl.querySelector('#pkonego').disabled = chosen == null; };
  o.onPick = ids => { chosen = ids[0]; draw(); const n = dl.querySelector(`[data-pk="${o.key}:${chosen}"]`); if (n) n.focus(); }; o.redraw = () => draw(); draw(); tip('panel:picker');
  dl.querySelector('#pkonex').onclick = close; dl.querySelector('#pkonecan').onclick = close; dl.querySelector('#pkonego').onclick = () => { if (chosen == null) return; close(); R.onPick(chosen); }; { const nb = dl.querySelector('#pkonenone'); if (nb) nb.onclick = () => { close(); R.onPick(null); }; }
  const f = dl.querySelector('[data-pkq]'); if (f) f.focus();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pkone]'); if (!b) return; e.preventDefault(); openPickOne(b.dataset.pkone); });
function personCols(skills) {   // general columns: their best skill, health and morale (or the given skills)
  const ks = skills || []; const cols = ks.map(id => { const s = D.skills.find(x => x.id === id); return { id: 'sk:' + id, label: s ? s.label : id, val: p => SIM.effSkill(p, id), show: p => `<span style="color:${fitColor(SIM.effSkill(p, id))}">${SIM.effSkill(p, id).toFixed(1)}</span>` }; });
  if (!ks.length) cols.push({ id: 'best', label: 'Best skill', val: p => Math.max(...D.skills.map(s => SIM.effSkill(p, s.id))), show: p => { const b = D.skills.map(s => [s.label, SIM.effSkill(p, s.id)]).sort((a, c) => c[1] - a[1])[0]; return `${esc(b[0])} <strong>${b[1].toFixed(1)}</strong>`; } });
  cols.push({ id: 'health', label: 'Health', val: p => p.health == null ? 100 : p.health, show: p => String(Math.round(p.health == null ? 100 : p.health)) });
  cols.push({ id: 'morale', label: 'Mood', val: p => p.morale == null ? 50 : p.morale, show: p => String(Math.round(p.morale == null ? 50 : p.morale)) });
  return cols; }
function roleLine(p, type, craft) {   // every role this person could take on this mission, at a glance
  const sp = SIM.specFor(type), r = [];
  if (craft) r.push('Pilot ' + fitMark(SIM.roleEff('pilot', p.id)));
  r.push('Lead ' + fitMark(SIM.roleEff('lead', p.id)));
  if (sp) r.push(esc(sp.label) + ' ' + fitMark(SIM.roleEff(sp.id, p.id)));
  return `<span style="flex-basis:100%;font-size:.8rem;padding-left:30px;margin-top:-6px">Roles: ${r.join(' · ')}</span>`;
}
function fitTier(v) { return v >= 3 ? 'good' : v >= 1.6 ? 'ok' : 'poor'; }
function fitMark(v, plain) { const t = fitTier(v), sym = t === 'good' ? '▲' : t === 'ok' ? '●' : '▼'; return plain ? sym + ' ' + v.toFixed(1) : `<span class="fit fit-${t}">${sym} ${v.toFixed(1)}</span>`; }
function fitColor(v) { const k = Math.max(0, Math.min(1, v / 4.5)); const a = [217, 71, 43], m = [224, 160, 58], g = [90, 209, 122], c = k < 0.5 ? a.map((x, i) => x + (m[i] - x) * k * 2) : m.map((x, i) => x + (g[i] - x) * (k - 0.5) * 2); return 'rgb(' + c.map(Math.round).join(',') + ')'; }
function nowText(p) { if (!SIM.LIFEON() || !p.act || !['active', 'reviving'].includes(p.state)) return ''; const L = SIM.lifeOf(p); return `<div class="nowline"><span class="emo" aria-hidden="true">${p.act.emo}</span> ${esc(p.act.label)}${L.roomLabel ? ' <span class="muted">· ' + esc(L.roomLabel) + (S.decks.length > 1 ? ', ' + esc(deckName(L.deck).toLowerCase()) : '') + '</span>' : ''}</div>`; }
function familyRows(p) {
  const link = id => { const q = S.people[id]; return q ? `<button class="linkish" data-fam="${id}">${esc(nameFor(q))}</button>${q.state === 'dead' ? ' <span class="muted">(died)</span>' : ''}` : ''; };
  let h = '';
  if (p.partner || p.pstat === 'widowed') h += `<span>Partner</span><span>${p.pstat === 'widowed' ? 'Widowed' : (p.pstat === 'married' ? '💍 Married to ' : p.engaged ? '💍 Engaged to ' : '♥ Seeing ') + link(p.partner)}${p.engaged ? ' · wedding on day ' + (p.engaged + 1) : ''}${p.pregUntil ? ' · 🍼 expecting' : ''}</span>`;
  const kids = (p.children || []).filter(id => S.people[id]); if (kids.length) h += `<span>Children</span><span>${kids.map(link).join(', ')}</span>`;
  const par = (p.parents || []).filter(id => S.people[id]); if (par.length) h += `<span>Parents</span><span>${par.map(link).join(', ')}</span>`;
  if (p.innate && p.innate.length) h += `<span>Born with</span><span class="ok">Tolerance to ${esc(p.innate.map(t => (D.exposures.types.find(x => x.id === t) || {}).name || t).join(', '))}</span>`;
  return h;
}
/* ---------- authority (v0.31): cases, the brig, the captain's reputation ---------- */
/* v0.102: trouble between our crew and visitors, waiting on the captain */
function incidentsHTML() {
  if (!SIM.incidentsOpen) return ''; const L = SIM.incidentsOpen(); if (!L.length) return '';
  return `<section class="card" id="incidents" style="border-color:#e0a03a"><h3 style="margin:0 0 4px">Trouble with visitors <span class="badge">${L.length}</span></h3><ul class="plain">${L.map(i => `<li style="display:block;margin:6px 0">⚠ ${esc(i.text)} <span class="muted" style="font-size:.82rem">· day ${i.day + 1}${i.ship ? ' · the ' + esc(i.ship) : ''}</span>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:3px">${i.kind === 'asked' || !i.guestStarted ? `<button class="btn small" data-inc="${i.id}|discipline">Discipline ${esc((S.people[i.crew] || { name: { first: 'them' } }).name.first)}</button>` : ''}${i.gid && i.kind !== 'asked' ? `<button class="btn small" data-inc="${i.id}|ban">Ban ${esc(i.gname.split(' ')[0])}</button><button class="btn small" data-inc="${i.id}|ask">Ask their captain</button>` : ''}<button class="btn small" data-inc="${i.id}|let">Let it go</button></div></li>`).join('')}</ul></section>`;
}
function viewAuthority(m) {
  const C = D.life.crime, cases = S.cases || [], R = SIM.rep(), brig = S.order.map(id => S.people[id]).filter(p => SIM.inBrig(p)), recs = S.order.map(id => S.people[id]).filter(p => (p.record || []).length);
  const meter = (v, lo, hi) => `<span class="meter"><span class="muted">${lo}</span>${bar((v + 100) / 2, lo + ' to ' + hi)}<span class="muted">${hi}</span></span>`;
  m.innerHTML = `<h2 class="sr-only">Authority</h2>
   <section class="card"><h3 style="margin:0 0 4px">The captain's reputation</h3><p style="margin:0 0 4px">The crew think the captain is <strong>${esc(SIM.repWord())}</strong>.</p>
    <div>${meter(-R.kind, 'kind', 'harsh')}${meter(-R.fair, 'fair', 'arbitrary')}</div>
    <p class="muted" style="font-size:.82rem;margin:4px 0 0">Each act is weighed by each person: kind crew prefer mercy; hard-nosed crew respect punishment, if it was deserved. Open anyone's file for the captain's hand.</p></section>
   ${incidentsHTML()}
   <section class="card"><h3 style="margin:0 0 4px">Cases ${cases.length ? '<span class="badge">' + cases.length + '</span>' : ''}</h3>
    ${cases.length ? cases.map(c => { const p = S.people[c.pid]; return p ? `<div class="card" style="padding:8px;margin:6px 0"><strong><button class="linkish" data-person="${p.id}">${esc(nameFor(p))}</button></strong> ${esc(c.text.replace(nameFor(p) + ' ', ''))} <span class="muted" style="font-size:.8rem">· day ${Math.floor(c.t / SIM.DAY) + 1}${(p.record || []).length ? ' · ' + p.record.length + ' earlier' : ' · first offense'}</span>
      <div class="row" style="flex-wrap:wrap;gap:4px;margin-top:4px">${C.sentences.map(x => { const no = x.needs && !SIM.hasRoom(x.needs); return `<button class="btn small${x.harsh >= 2 ? ' danger' : ''}" data-sent="${c.id}|${x.id}"${no ? ' aria-disabled="true"' : ''} title="${esc(x.about)}">${esc(x.label)}</button>`; }).join('')}<button class="btn small" data-hearing="${c.id}" title="Let a hearing decide: the council if it's seated, otherwise three crew.">⚖ Hold a hearing</button>${D.economy && D.economy.on ? `<button class="btn small" data-bribe="${c.id}" title="Pay witnesses to drop it. People may find out.">₲ Make it go away (${SIM.credFmt(D.life.orders.bribe.case * (S.econ ? S.econ.price : 1))})</button>` : ''}</div>${c.found && S.people[c.found] ? `<p class="muted" style="font-size:.82rem;margin:4px 0 0">Solved by ${esc(nameFor(S.people[c.found]))} after an investigation.</p>` : ''}</div>` : ''; }).join('') : '<p class="muted" style="margin:0">No cases. Security on patrol catches more of what goes on.</p>'}
    <p class="muted" style="font-size:.8rem;margin:4px 0 0">While you're away, the steward gives latrine duty.</p></section>
   <section class="card"><h3 style="margin:0 0 4px">The brig</h3>${SIM.hasRoom('brig') ? (brig.length ? `<ul class="plain">${brig.map(p => `<li><span><button class="linkish" data-person="${p.id}">${esc(nameFor(p))}</button></span><span class="muted">${Math.ceil((p.brigUntil - S.t) / SIM.DAY)} days left</span></li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Empty.</p>') + (SIM.out0 && SIM.out0('guard_brig') ? '' : '<p class="warn" style="font-size:.85rem;margin:4px 0 0">No guard on duty: prisoners may slip out.</p>') : '<p class="muted" style="margin:0">No brig built. Build one to lock people up.</p>'}</section>
   ${prisonersHTML()}
   ${recs.length ? `<section class="card"><h3 style="margin:0 0 4px">Records</h3><ul class="plain">${recs.map(p => `<li style="display:block"><button class="linkish" data-person="${p.id}">${esc(nameFor(p))}</button> <span class="muted" style="font-size:.82rem">${p.record.map(r => esc(r.text.replace(nameFor(p) + ' ', '')) + ' → ' + esc(r.sentence.toLowerCase())).join('; ')}</span></li>`).join('')}</ul></section>` : ''}`;
  m.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { const [id, how] = b.dataset.inc.split('|'); const e = SIM.answerIncident(+id, how); if (e) return toast(e); AUDIO.play('click'); renderAll(); }); if (m.querySelector('#incidents')) tip('panel:incidents');
  m.querySelectorAll('[data-bribe]').forEach(b => b.onclick = () => { const e = SIM.bribeCase(b.dataset.bribe); if (e) return toast(e); AUDIO.play('click'); renderAll(); });
  m.querySelectorAll('[data-hearing]').forEach(b => b.onclick = () => { const r = SIM.hearing(b.dataset.hearing); if (r.error) return toast(r.error); AUDIO.play('confirm'); renderAll(); toast(r.guilty ? 'Guilty: ' + r.who + ' chose the sentence.' : 'Not guilty. The case is closed.'); });
  m.querySelectorAll('[data-pris]').forEach(b => b.onclick = () => { const [id, a] = b.dataset.pris.split('|'); const e = SIM.prisonerAct(id, a); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-bto]').forEach(sl => sl.onchange = () => { if (!sl.value) return; const e = SIM.prisonerAct(sl.dataset.bto, 'bounty', sl.value); if (e) { sl.value = ''; return toast(e); } AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-sent]').forEach(b => b.onclick = () => { const [cid, sid] = b.dataset.sent.split('|'); const e = SIM.sentence(cid, sid); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
}
/* ---------- the council (v0.39) ---------- */
function viewCouncil(m) {
  const C = D.council; if (!C || S.cfg.switches.council === false) { m.innerHTML = '<section class="card"><p class="muted" style="margin:0">The council is switched off (Menu → admin → switches).</p></section>'; return; }
  const K = SIM.council(), day = Math.floor(S.t / SIM.DAY), upkeep = C.edicts.filter(e => K.edicts[e.id]).reduce((a, e) => a + e.upkeep, 0), gain = C.influence.perDay + S.trust * C.influence.perTrust;
  const gw = K.grievance >= C.mood.grievanceUltimatum * 0.7 ? ['▲', 'bad', 'Angry'] : K.grievance >= 2 ? ['●', 'warn', 'Restless'] : ['★', 'ok', 'Content'];
  const crew = SIM.working().filter(p => !p.isCaptain), seatOpts = (cur) => `<option value="">— empty —</option>${cur && S.people[cur] && !crew.some(p => p.id === cur) ? `<option value="${cur}" selected>${esc(nameFor(S.people[cur]))} (away: ${esc(stateText(S.people[cur]).toLowerCase())})</option>` : ''}${crew.map(p => `<option value="${p.id}"${p.id === cur ? ' selected' : ''}>${esc(nameFor(p))}${p.duty ? ' · ' + esc(D.duties.find(d => d.id === p.duty).label) : ''}${SIM.councilSeatOf(p.id) && p.id !== cur ? ' (holds another seat)' : ''}</option>`).join('')}`;
  const nm = id => { const p = S.people[id]; return p ? `<button class="linkish" data-person="${p.id}">${esc(nameFor(p))}</button>` : 'someone'; };
  const lawName = (l, o) => esc(C.laws.find(x => x.id === l).options.find(x => x.id === o).label);
  const last = K.votes[K.votes.length - 1];
  m.innerHTML = `<section class="card"><h3 style="margin:0 0 4px">Influence: ${Math.floor(K.influence)} <span class="muted" style="font-weight:400;font-size:.85rem">· +${gain.toFixed(1)}/day${upkeep ? ', edicts −' + upkeep.toFixed(1) + '/day' : ''}</span></h3>
     ${bar(Math.max(0, K.influence), 'Influence')}
     <p style="margin:6px 0 0">The council is <span class="${gw[1]}">${gw[0]} ${gw[2]}</span>.${K.slowUntil > S.t ? ' <span class="bad">They’re not cooperating: work slowed for ' + Math.ceil((K.slowUntil - S.t) / SIM.DAY) + ' more days.</span>' : ''}</p>
     <p class="muted" style="font-size:.82rem;margin:4px 0 0">Influence grows each day with CAM's trust and good outcomes. Spend it proposing laws (${C.influence.propose}), forcing one through (${C.influence.force} and trust), replacing a councillor (${C.influence.replace}) and keeping edicts running.</p></section>
   ${K.ultimatum ? `<section class="card" style="border-color:#c8402a"><h3 style="margin:0 0 4px">▲ Ultimatum</h3><p style="margin:0 0 6px">${nm(K.ultimatum.by)} speaks for the council: change <strong>${esc(C.laws.find(x => x.id === K.ultimatum.law).label.toLowerCase())}</strong> to <strong>${lawName(K.ultimatum.law, K.ultimatum.opt)}</strong> within ${Math.max(0, K.ultimatum.until - day)} days, or they stop cooperating (work slows, trust drops).</p><div class="row"><button class="btn small primary" id="cmeet">Give them this</button></div></section>` : ''}
   ${K.proposal ? `<section class="card" style="border-color:#e0a03a"><h3 style="margin:0 0 4px">● A proposal from the council</h3><p style="margin:0 0 6px">${nm(K.proposal.by)} proposes <strong>${lawName(K.proposal.law, K.proposal.opt)}</strong> (${esc(C.laws.find(x => x.id === K.proposal.law).label.toLowerCase())}). ${K.proposal.yes} of ${K.proposal.of} councillors back it. Lapses in ${Math.max(0, K.proposal.until - day)} days.</p><p class="muted" style="font-size:.85rem;margin:0 0 6px">${esc(C.laws.find(x => x.id === K.proposal.law).options.find(o => o.id === K.proposal.opt).note)}</p><div class="row"><button class="btn small primary" id="cacc">Accept</button><button class="btn small" id="cveto">Veto</button></div></section>` : ''}
   <section class="card"><h3 style="margin:0 0 4px">Seats</h3><p class="muted" style="font-size:.82rem;margin:0 0 6px">Councillors keep their regular jobs. Each votes from their personality, their department and how they feel about you.</p>
     ${C.seats.map(st => { const pid = K.seats[st.id], p = pid && S.people[pid]; return `<label class="field"><span>${esc(st.label)}${p ? ' · ' + nm(pid) + (p.state !== 'active' ? ' <span class="muted">(away, keeps the seat, can’t vote until back)</span>' : '') : ''}</span><select data-seat="${st.id}">${seatOpts(pid)}</select></label>`; }).join('')}${Object.keys(K.seats).filter(k => k.startsWith('col:')).map(k => { const col = (S.colonies || []).find(c => 'col:' + c.id === k), pid = K.seats[k]; return col ? `<p style="margin:6px 0 0;font-size:.9rem">🏘 <strong>${esc(col.name)}</strong> · ${pid ? nm(pid) : 'choosing someone'} <span class="muted" style="font-size:.82rem">(the colony picks its own)</span></p>` : ''; }).join('')}</section>
   <section class="card"><h3 style="margin:0 0 4px">Laws</h3>
     ${C.laws.map(L => { const cur = K.laws[L.id], lf = K.lastFailed && K.lastFailed.law === L.id;
       return `<div style="margin:8px 0;padding-top:6px;border-top:1px solid var(--line)"><strong>${esc(L.label)}:</strong> ${lawName(L.id, cur)} <span class="muted" style="font-size:.85rem">· ${esc(L.about)}</span>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><select data-lawsel="${L.id}" aria-label="Change ${esc(L.label)} to">${L.options.map(o => `<option value="${o.id}"${o.id === cur ? ' selected' : ''}>${esc(o.label)} — ${esc(o.note)}</option>`).join('')}</select><button class="btn small" data-propose="${L.id}">Put to a vote (${C.influence.propose})</button>${lf ? `<button class="btn small danger" data-force="${L.id}|${K.lastFailed.opt}">Force ${lawName(L.id, K.lastFailed.opt).toLowerCase()} through (${C.influence.force})</button>` : ''}</div>
        ${last && last.law === L.id && S.t - last.t < SIM.DAY * 2 ? `<ul class="plain" style="font-size:.85rem;margin:4px 0 0">${last.votes.map(v => `<li style="display:block"><span class="${v.yes ? 'ok' : 'bad'}">${v.yes ? '✓ yes' : '✗ no'}</span> ${nm(v.pid)} <span class="muted">· ${esc(v.why)}</span></li>`).join('') || '<li>No council seated: your word is law.</li>'}</ul>` : ''}</div>`; }).join('')}</section>
   <section class="card"><h3 style="margin:0 0 4px">Edicts</h3><p class="muted" style="font-size:.82rem;margin:0 0 6px">Your orders: no vote needed. Each costs influence every day it runs, and some councillors will resent them.</p>
     ${C.edicts.map(E => `<label style="display:flex;gap:10px;align-items:flex-start;min-height:40px;margin:6px 0"><input type="checkbox" data-edict="${E.id}"${K.edicts[E.id] ? ' checked' : ''} style="width:22px;height:22px;flex:none;margin-top:2px"> <span style="flex:1;min-width:0"><strong>${E.icon} ${esc(E.label)}</strong> <span class="muted">· ${E.upkeep}/day</span><br><span class="muted" style="font-size:.85rem">${esc(E.about)}</span></span></label>`).join('')}</section>`;
  m.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
  m.querySelectorAll('[data-seat]').forEach(sl => sl.onchange = () => { const e = SIM.appoint(sl.dataset.seat, sl.value || null); if (e) toast(e); else AUDIO.play('confirm'); renderAll(); focusSel(`[data-seat="${sl.dataset.seat}"]`); });
  m.querySelectorAll('[data-propose]').forEach(b => b.onclick = () => { const id = b.dataset.propose, opt = m.querySelector(`[data-lawsel="${id}"]`).value, r = SIM.proposeLaw(id, opt); if (r.error) return toast(r.error); AUDIO.play(r.passed ? 'confirm' : 'click'); announce(r.passed ? 'The law passed.' : 'The council voted it down.'); renderAll(); focusSel(`[data-propose="${id}"]`); });
  m.querySelectorAll('[data-force]').forEach(b => b.onclick = () => { const [id, o] = b.dataset.force.split('|'), e = SIM.forceLaw(id, o); if (e) return toast(e); AUDIO.play('confirm'); renderAll(); });
  m.querySelectorAll('[data-edict]').forEach(c => c.onchange = () => { const e = SIM.setEdict(c.dataset.edict, c.checked); if (e) { c.checked = !c.checked; return toast(e); } AUDIO.play('click'); renderAll(); focusSel(`[data-edict="${c.dataset.edict}"]`); });
  const cm = $('#cmeet'); if (cm) cm.onclick = () => { SIM.meetUltimatum(); AUDIO.play('confirm'); renderAll(); };
  const ca = $('#cacc'); if (ca) ca.onclick = () => { SIM.answerProposal(true); AUDIO.play('confirm'); renderAll(); };
  const cv = $('#cveto'); if (cv) cv.onclick = () => { SIM.answerProposal(false); AUDIO.play('click'); renderAll(); };
}
/* the captain's personal orders (v0.63) */
const ORDER_LIST = ['double', 'light', 'extra', 'short', 'praise', 'berate', 'promote', 'demote', 'aide', 'mentor', 'talk', 'gift', 'bonus', 'dayoff', 'confine', 'curfew', 'pardon'];
function ordersHTML(p, others) {
  const R = D.life.orders; if (!R) return ''; const o = SIM.ordersOf(p), day = Math.floor(S.t / SIM.DAY), sel = UI.ordSel || 'double', d = R[sel];
  const active = Object.entries(o).filter(([k]) => R[k]).map(([k, v]) => esc(R[k].label) + (v.until ? ' (to day ' + (v.until + 1) + ')' : '') + (k === 'mentor' && S.people[v.by] ? ' by ' + esc(nameFor(S.people[v.by])) : ''));
  return `<details class="lifebox"${UI.ordOpen ? ' open' : ''} id="ordbox"><summary>Captain's orders</summary>
    <p class="muted" style="font-size:.8rem;margin:2px 0">Your prerogative: no case, no record. How they take it depends on who they are, and how often you lean on them.</p>
    ${p.lead || S.aide === p.id || active.length ? `<p style="font-size:.88rem;margin:4px 0">${p.lead ? '★ Leads their department. ' : ''}${S.aide === p.id ? '◆ Your aide. ' : ''}${active.length ? 'Now: ' + active.join(', ') : ''}</p>` : ''}
    <div class="row" style="flex-wrap:wrap;gap:6px;align-items:flex-end">
     <label class="field fsel"><span>Order</span><select id="ordk">${ORDER_LIST.filter(k => R[k]).map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(R[k].label)}</option>`).join('')}</select></label>
     ${d.days ? `<label class="field fsel"><span>For</span><select id="ordd">${[1, 2, 3, 5, 7, 10, 14].map(n => `<option value="${n}"${n === (UI.ordDays || d.days) ? ' selected' : ''}>${n} day${n > 1 ? 's' : ''}</option>`).join('')}</select></label>` : ''}
     ${sel === 'mentor' ? `<div class="field fsel"><span>Mentor</span> ${pickOneButton('ordo', 'Who mentors them', others, others[0] && others[0].id, id => { const h = document.querySelector('#ordo'); if (h) h.value = id; const b = document.querySelector('[data-pkone="ordo"]'); if (b) b.innerHTML = pic(S.people[id], 24) + ' ' + esc(SIM.fullName(S.people[id])) + ' <span class="muted">· Who mentors them</span>'; })}<input type="hidden" id="ordo" value="${esc(others[0] ? others[0].id : '')}"></div>` : ''}
     ${sel === 'gift' || sel === 'bonus' ? `<label class="field" style="width:90px"><span>Credits</span><input type="number" id="orda" min="5" step="5" value="${d.credits}" inputmode="numeric"></label>` : ''}
     <button class="btn small primary" id="ordgo">Give the order</button></div>
    <p class="muted" style="font-size:.82rem;margin:4px 0">ⓘ ${esc(d.about)}</p></details>`;
}
function wireOrders(sh, p) {
  const k = sh.querySelector('#ordk'); if (!k) return; const box = sh.querySelector('#ordbox'); if (box) box.addEventListener('toggle', () => { UI.ordOpen = box.open; });
  const redraw = () => { openPerson(p.id); const el = document.querySelector('.sheet #ordk'); if (el) el.focus(); };
  k.onchange = () => { UI.ordSel = k.value; UI.ordDays = null; UI.ordOpen = true; redraw(); };
  const dd = sh.querySelector('#ordd'); if (dd) dd.onchange = () => { UI.ordDays = +dd.value; };
  sh.querySelector('#ordgo').onclick = () => { const o = sh.querySelector('#ordo'), a = sh.querySelector('#orda'); const e = SIM.giveOrder(p.id, k.value, dd ? +dd.value : 0, { other: o && o.value, amount: a && +a.value }); if (e) return toast(e); AUDIO.play('confirm'); toast('Order given.'); UI.ordOpen = true; renderAll(); openPerson(p.id); };
}
function handHTML(p) {
  const A = D.life.authority; if (!A || p.state !== 'active' || p.isCaptain) return '';
  const others = SIM.working().filter(q => q !== p && !q.isCaptain), busy = SIM.capBusy();
  const tsel = id => `<select data-htarget="${id}" aria-label="Who"><option value="">Who…</option>${others.map(q => `<option value="${q.id}">${esc(nameFor(q))}</option>`).join('')}</select>`;
  const btn = (kind, a, extra) => `<span class="row" style="gap:4px"><button class="btn small${(a.kind || 0) < 0 ? ' danger' : ''}" data-hand="${kind}|${a.id}" title="${esc(a.about)}"${a.needs && !SIM.hasRoom(a.needs) ? ' aria-disabled="true"' : ''}>${esc(a.label.replace('…', ''))}${extra || ''}</button>${a.target ? tsel(kind + a.id) : ''}</span>`;
  return `<details class="lifebox"><summary>Captain's hand${busy ? ' <span class="muted" style="font-weight:400">(busy ~' + busy + 'h)</span>' : ''}</summary><p class="muted" style="font-size:.8rem;margin:2px 0">Visible to everyone. Each takes the captain about ${Math.round(A.busyMinutes / 60 * 10) / 10} hours, and the crew react by personality.</p>
    <div class="row" style="flex-wrap:wrap;gap:4px">${A.hand.map(a => btn('cap', a)).join('')}</div></details>
   ${ordersHTML(p, others)}
   <details class="lifebox"><summary>CAM's hidden hand</summary><p class="muted" style="font-size:.8rem;margin:2px 0">Done quietly by CAM. Costs CAM's trust (now ${Math.round(S.trust)}), and the crew may find out.</p>
    <div class="row" style="flex-wrap:wrap;gap:4px">${A.cam.map(a => btn('cam', a, ' (−' + a.trust + ' trust)')).join('')}</div></details>
   ${S.cfg.switches.sandbox ? `<details class="lifebox"><summary>Sandbox powers</summary><div class="row" style="flex-wrap:wrap;gap:4px">${A.sandbox.map(a => btn('sb', a)).join('')}</div></details>` : ''}
   ${(p.record || []).length ? `<p style="font-size:.85rem;margin:6px 0 0"><strong>Record:</strong> ${p.record.map(r => esc(r.text.replace(nameFor(p) + ' ', '')) + ' → ' + esc(r.sentence.toLowerCase())).join('; ')}</p>` : ''}`;
}
function lifeHTML(p) {
  if (!SIM.LIFEON() || !['active', 'reviving'].includes(p.state) || !p.act) return '';
  const L = SIM.lifeOf(p), when = t => { const m = t % SIM.DAY; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const relCls = w => /friend/.test(w) ? 'ok' : /rival|enemy/.test(w) ? 'bad' : 'muted';
  return `<section class="lifebox" aria-labelledby="lifeh"><h3 id="lifeh" style="margin:10px 0 4px">Right now</h3>
   <p class="nowbig"><span class="emo" aria-hidden="true">${p.act.emo}</span> <strong>${esc(p.act.label)}</strong>${L.roomLabel ? ' · ' + esc(L.roomLabel) : ''}${p.act.why.length ? `<br><span class="muted" style="font-size:.85rem">Why: ${esc(p.act.why.join(', '))}</span>` : ''}</p>
   <div class="row"><button class="btn small" id="pfollow">👁 Follow on the deck</button><button class="btn small" id="pride">🎥 Ride along</button>${favBtn(p)}
    ${SIM.ageOf(p) < 14 ? '' : `<label class="field fsel"><span>Shift</span><select id="pshift">${D.life.shifts.map(sh => `<option value="${sh.id}"${p.shift === sh.id ? ' selected' : ''}>${esc(sh.label)} (${sh.start}:00–${sh.end}:00)</option>`).join('')}</select></label>`}</div>
   <details><summary>Needs</summary><div class="kv" style="margin:4px 0">${L.needs.map(n => `<span>${esc(n.label)}</span>${bar(n.v, n.label)}`).join('')}</div></details>
   <details><summary>Today so far</summary><ol class="trace">${L.trace.map(t => `<li><span class="muted">${when(t.t)}</span> <span aria-hidden="true">${t.emo}</span> ${esc(t.label)}${t.room ? ' <span class="muted">(' + esc(t.room) + ')</span>' : ''}${t.why.length ? '<br><span class="muted" style="font-size:.8rem">' + esc(t.why.join(', ')) + '</span>' : ''}</li>`).join('')}</ol></details>
   <details${L.rels.length ? ' open' : ''}><summary>People in their life (${L.rels.length})</summary>${L.rels.length ? `<ul class="plain">${L.rels.slice(0, 12).map(r => `<li><button class="linkish" data-person="${r.id}">${esc(r.name)}</button> <span class="${relCls(r.word)}">${esc(r.word)}</span> <span class="muted" style="font-size:.8rem">(likes ${r.a > 0 ? '+' : ''}${r.a}, knows ${r.f})</span></li>`).join('')}</ul>` : '<p class="muted" style="font-size:.85rem">Nobody yet. Put people in shared rooms: the mess hall, the lounge, the commons.</p>'}</details>
   ${contactsHTML(p)}
   ${L.moodlets.length ? `<details><summary>Moods</summary><ul class="plain">${L.moodlets.slice(0, 8).map(m => `<li><span class="${m.v > 0 ? 'ok' : 'bad'}">${m.v > 0 ? '▲' : '▼'} ${esc(m.text)}</span></li>`).join('')}</ul></details>` : ''}
   ${L.plog.length ? `<details><summary>Their story</summary><ul class="plain">${L.plog.slice(0, 12).map(e => `<li style="font-size:.88rem"><span class="muted">Day ${Math.floor(e.t / SIM.DAY) + 1}</span> ${linkNames(esc(e.text))}</li>`).join('')}</ul></details>` : ''}
  </section>`;
}
/* v0.53: the dead keep their whole file; everyone's file lists their times in the paper */
function memorialHTML(p) {
  const day = p.diedAt != null ? Math.floor(p.diedAt / SIM.DAY) + 1 : null, fu = (S.funerals || []).find(f => f.pid === p.id);
  const left = S.order.map(id => S.people[id]).filter(q => q && q.state !== 'dead' && q.rel && q.rel[p.id] && (['family', 'spouse', 'dating'].includes(q.rel[p.id].st) || q.rel[p.id].a > 40 || (q.parents || []).includes(p.id) || (p.parents || []).includes(q.id)));
  const L = SIM.lifeOf(p);
  return `<section class="card" style="margin-top:10px;border-left:4px solid #8a8f86"><h3 style="margin:0 0 4px">In memory</h3>
   <div class="kv"><span>Died</span><span>${day ? 'Day ' + day : 'Unknown'}${p.cause ? ', ' + esc(p.cause) : ''}</span><span>Aged</span><span>${Math.floor(SIM.ageOf(p))}</span>
   ${fu ? `<span>Farewell</span><span>${esc(fu.where.replace(/^./, c => c.toUpperCase()))}, day ${fu.day}</span>` : ''}
   <span>Left behind</span><span>${left.length ? left.map(q => `<button class="linkish plink" data-pid="${q.id}">${esc(nameFor(q))}</button>`).join(', ') : 'No one close aboard'}</span></div>
   ${L.rels.length ? `<details><summary>People in their life (${L.rels.length})</summary><ul class="plain">${L.rels.slice(0, 12).map(r => `<li><button class="linkish plink" data-pid="${r.id}">${esc(r.name)}</button> <span class="muted">${esc(r.word)}</span></li>`).join('')}</ul></details>` : ''}
   ${L.plog.length ? `<details open><summary>Their story</summary><ul class="plain">${L.plog.slice(0, 20).map(e => `<li style="font-size:.88rem"><span class="muted">Day ${Math.floor(e.t / SIM.DAY) + 1}</span> ${linkNames(esc(e.text))}</li>`).join('')}</ul></details>` : ''}</section>`;
}
function pressHTML(p) {
  const pr = p.press || []; if (!pr.length) return '';
  return `<details style="margin-top:8px"><summary>📰 In ${esc(D.paper.name)} (${pr.length})</summary><ul class="plain">${pr.map(x => `<li style="display:block;font-size:.88rem"><button class="linkish" data-pissue="${x.issue}">Day ${x.day}, issue ${x.issue}${x.front ? ' · front page' : ''}</button><br>${linkNames(esc(x.text))}</li>`).join('')}</ul></details>`;
}
function openPerson(id) {
  const p = S.people[id]; if (!p) return; UI.overNext = wantOver(); UI.sideWant = !UI.overNext; UI.personNext = id; if (p.guest || (p.state === 'colony' && p.visitDay != null && S.people[id].visitDay === Math.floor(S.t / SIM.DAY))) return openVisitor(p); setTimeout(() => tip('panel:person'), 0);
  const v = vis(p), asleep = p.state === 'asleep';
  const skills = Object.entries(p.skills).filter(([, l]) => l > 0);
  const zones = Object.entries((p.exposure && p.exposure.hollow) || {});
  const showExp = !asleep && SIM.hasRoom('medbay');
  const fam = (p.family || []).map(f => { const o = S.people[f.id]; return o ? esc(f.rel) + ': ' + esc(nameFor(o)) : ''; }).filter(Boolean);
  const groups = {};
  const canAssign = p.state === 'active' || p.state === 'reviving';
  if (canAssign) for (const d of SIM.dutyOptions()) (groups[d.dept] = groups[d.dept] || []).push(d);
  openSheet(`<div class="person">${v >= 40 ? (SIM.isAlien(p) && !SIM.humanBody(p) ? pic(p, 110) : SIM.mutations(p).length ? bodySVG(p, 170) : portrait(p.look, 64, p.state === 'dead')) : ''}<div><h2 style="margin:0">${esc(nameFor(p))}${roleBadges(p)}</h2>
    <div class="muted">${stateText(p)} · pod ${esc(p.pod)}</div></div></div>
   <div class="kv" style="margin-top:10px">
    <span>Profession</span><span>${v >= 40 ? esc(p.earthProfession) : CORRUPT}</span>${p.look && SIM.lookText && SIM.lookText(p.look) && !(SIM.isAlien(p) && !SIM.humanBody(p)) ? `
    <span>Looks</span><span>${esc(SIM.lookText(p.look))}</span>` : ''}${['active', 'reviving'].includes(p.state) && SIM.outfitOf ? `
    <span>Wearing</span><span>${esc(SIM.outfitOf(p).label.replace(/^./, c => c.toUpperCase()))}</span>` : ''}${SIM.habitOf && SIM.habitOf(p) ? `
    <span>Habit</span><span>${esc(SIM.habitOf(p).label.replace(/^./, c => c.toUpperCase()))}</span>` : ''}${D.economy && D.economy.on && p.cr != null && p.state !== 'asleep' ? `
    <span>Credits</span><span>${SIM.credFmt(p.cr)}${p.cr < 0 ? ' <span class="bad">(in debt)</span>' : ''}${SIM.wageOf(p) ? ' · earns ' + SIM.credFmt(SIM.wageOf(p)) + '/day' : ''} · <span class="muted">${esc(SIM.moneyHabit(p))}</span></span>${(() => { const b = SIM.bizOf(p.id); return b ? `
    <span>Business</span><span>${b.owner === p.id ? 'Runs' : 'Helps out at'} ${esc(b.name)}</span>` : ''; })()}` : ''}${p.shipRole && v >= 40 ? `
    <span>Aboard</span><span>${esc(p.shipRole.replace(/^./, c => c.toUpperCase()))}</span>` : ''}
    <span>Origin</span><span>${v >= 40 ? esc(p.origin) : CORRUPT}</span>
    ${SIM.isAlien(p) ? (() => { const P0 = D.peoples.peoples.find(x => x.id === p.species), C = P0.crew, home = SIM.hasHome(p); return `<span>People</span><span>${esc(P0.name.replace(/^./, c => c.toUpperCase()))}${p.state === 'active' ? ` <button class="btn small" id="penvoy"${SIM.canAmbassador(p.id) ? ' aria-disabled="true" title="' + esc(SIM.canAmbassador(p.id)) + '"' : ''}>Send home as our envoy</button>` : p.state === 'ambassador' ? ' · <strong>our envoy there</strong>' : ''}</span>${C.bestAt ? `<span>Best at</span><span>${esc(Object.entries(C.bestAt).map(([d, m]) => D.duty[d].label + ' ×' + m).join(', '))}. <span class="muted">${esc(C.bestWhy || '')}</span></span>` : ''}<span>Needs</span><span>${esc(Object.entries(C.diet).map(([k, v]) => v + ' ' + k).join(', '))} a day${C.air > 0 ? '; breathes out air' : ''}</span><span>Home</span><span class="${home ? 'ok' : 'bad'}">${C.lives.length ? (home ? '✓ ' : '✗ none: ') + esc(C.lives.map(t => D.rooms.find(r => r.id === t).label.toLowerCase()).join(' or ')) : 'anywhere aboard'}</span>`; })() : ''}
    <span>Age</span><span>${v >= 40 ? (p.born != null ? Math.floor(SIM.ageOf(p)) + ' (born aboard, day ' + (Math.floor(p.born / SIM.DAY) + 1) + ')' : Math.floor(SIM.ageOf(p)) + (Math.floor(SIM.ageOf(p)) !== p.ageAtSleep ? ' (' + p.ageAtSleep + ' at sleep)' : ' at sleep')) : CORRUPT}</span>
    ${familyRows(p)}
    <span>Stats</span><span>${v >= 75 ? STATS6.map(k => esc(D.stats.find(s => s.id === k).label) + ' ' + p.stats[k]).join(' · ') : CORRUPT}</span>
    <span>Skills</span><span>${v >= 60 ? skills.map(([k, l]) => esc(D.skills.find(s => s.id === k).label) + ' ' + l).join(' · ') || 'none' : CORRUPT}</span>
    <span>Family aboard</span><span>${v >= 90 ? (fam.join('; ') || 'none listed') : CORRUPT}</span>
    ${p.pet ? `<span>Pet</span><span>${esc(p.pet.name)}, a ${esc(p.pet.label.toLowerCase())} (${esc((D.husbandry.pets.personalities.find(x => x.id === p.pet.personality) || {}).label || '')})</span>` : p.griefUntil && p.griefUntil > Math.floor(S.t / SIM.DAY) ? '<span>Grieving</span><span>Lost a pet recently</span>' : ''}
    ${asleep ? `<span>Pod</span>${bar(p.podCondition, 'Pod condition')}` : `<span>Health</span>${bar(p.health, 'Health')}<span>Morale</span>${bar(p.morale, 'Morale')}`}
    ${S.trust >= 85 && p.secret ? `<span>CAM's note</span><span class="warn">${esc(p.secret)}</span>` : ''}
   </div>
   ${lifeHTML(p)}
   ${p.state === 'dead' ? memorialHTML(p) : ''}
   ${pressHTML(p)}
   ${handHTML(p)}
   ${(() => { const ms = SIM.mutations(p); return ms.length ? `<h3 style="margin-top:10px">Body changes</h3><ul class="plain">${ms.map(x => `<li><span><strong>${esc(x.label)}: ${esc(x.m.name)}</strong> <span class="muted">(${esc(x.m.typeLabel)}, tier ${x.m.tier})</span><br><span class="muted" style="font-size:.85rem">${esc(x.m.description.charAt(0).toUpperCase() + x.m.description.slice(1))}. +${D.exposures.tiers[x.m.tier - 1].statBonus} ${esc(D.exposures.zones.find(z => z.id === x.zone).stat)}. ${esc(x.m.drawback)}</span></span>${showExp && x.m.tier === 1 && !SIM.canReverse(p.id, x.m.type, x.zone) ? `<button class="btn small" data-rev="${x.m.type}:${x.zone}">Reverse (${D.exposureRules.reverse.cost.medicine} medicine)</button>` : ''}</li>`).join('')}</ul>` : ''; })()}
   ${p.clone ? `<p class="muted" style="font-size:.88rem">Grown in the cloning lab from ${esc((S.people[p.cloneOf] && nameFor(S.people[p.cloneOf])) || 'a banked sample')}. Same body, a life of their own.</p>` : ''}
   ${p.state !== 'dead' || S.genes['person:' + p.id] ? `<div class="row" style="margin:6px 0">${S.genes['person:' + p.id] ? `<span class="muted" style="font-size:.85rem">🧬 DNA on file.</span> <button class="btn small" id="pclone">Grow a clone</button>` : `<button class="btn small" id="pbank">🧬 Take a DNA sample now</button>`}</div>` : ''}
   ${showExp ? `<h3 style="margin-top:10px">Exposure scan</h3><div class="muted" style="font-size:.85rem">${Object.entries(p.exposure || {}).filter(([, z]) => Object.values(z).some(v => v >= 1)).map(([t, z]) => `<div><strong>${esc(D.exposures.types.find(x => x.id === t).name)}</strong>: ${D.exposures.zones.map(q => q.label.toLowerCase() + ' ' + Math.round(z[q.id] || 0)).join(' · ')}</div>`).join('') || 'Clean.'}<div style="margin-top:4px">Changes start at 25, become permanent at 60, and are complete at 100. ${SIM.tolerances(p).length ? 'Tolerant to: ' + SIM.tolerances(p).map(t => esc(D.exposures.types.find(x => x.id === t).name.toLowerCase())).join(', ') + ' (better odds on those worlds).' : ''}</div></div>` : (!asleep ? '<p class="muted" style="font-size:.85rem">A med bay can scan exposure in detail.</p>' : '')}
   ${canAssign && !p.isCaptain ? `<label class="row" style="min-height:40px"><input type="checkbox" id="pnoaway"${p.noAway ? ' checked' : ''} style="width:22px;height:22px"> Keep aboard: never auto-picked for missions</label>` : ''}
   ${canAssign ? `<h3 style="margin-top:10px">Duty</h3>${p.state === 'reviving' ? '<p class="muted" style="font-size:.85rem;margin:0">Still reviving. The duty starts as soon as they are on their feet.</p>' : ''}
    <button class="btn primary" id="pgrid" style="margin:4px 0">Choose a duty… <span class="muted" style="font-weight:400">(now: ${p.duty && D.duty[p.duty] ? esc(D.duty[p.duty].label) : 'none'}${p.duty && D.duty[p.duty] ? ' ' + fitMark(dutyFit(p, D.duty[p.duty]), true) : ''})</span></button>
    ${D.managers ? `<p style="font-size:.85rem;margin:2px 0">${p.lock ? '🔒 Locked: managers won’t move them.' : 'Unlocked: a personnel officer may move them.'} <button class="btn small" id="plock">${p.lock ? 'Unlock' : 'Lock'}</button></p>` : ''}
    <label class="field"><span>Or pick from the list</span><select id="pduty"><option value="">No duty (rest)</option>${Object.entries(groups).map(([dep, ds]) => `<optgroup label="${esc(D.departments.find(d => d.id === dep).label)}">${ds.map(d => `<option value="${d.id}"${p.duty === d.id ? ' selected' : ''}>${esc(d.label)}${d.id !== 'train' && SIM.isOffRole(p, d.id) ? ' (untrained)' : ''} — ${SIM.effSkill(p, d.skill).toFixed(1)}</option>`).join('')}</optgroup>`).join('')}</select></label>${p.duty ? (() => { const E = (D.stations && D.stations.effects) || {}, d = D.duties.find(x => x.id === p.duty), sid = D.stations && SIM.stationOfDuty(p.duty), st = sid && D.stations.stations[sid]; const txt = (E[p.duty] && E[p.duty].about) || (st && st.crew === p.duty ? 'Does the ' + D.room[sid].label.toLowerCase() + '’s everyday work: ' + d.output + '.' : d && d.output); return txt ? `<p class="muted" style="font-size:.85rem;margin:4px 0">ⓘ ${esc(txt)}</p>` : ''; })() : ''}
    <label class="field" id="ptrainwrap"${p.duty === 'train' ? '' : ' hidden'}><span>Skill to train</span><select id="ptrain">${D.skills.map(s => `<option value="${s.id}"${p.trainSkill === s.id ? ' selected' : ''}>${esc(s.label)} (now ${p.skills[s.id] || 0})</option>`).join('')}</select></label>
    <p class="muted" style="font-size:.82rem">The number is how well they'd do it. Untrained people still help, learn as they go, and slowly lose morale if they're stuck outside their calling.</p>
    <div class="row">${!p.isCaptain ? `<button class="btn" id="pheir"${S.heir === p.id ? ' disabled' : ''}>${S.heir === p.id ? 'Named heir' : 'Name as heir'}</button>` : ''}${['active', 'asleep'].includes(p.state) && !p.fleet && !p.isCaptain && (fleetLive() || stationList().length) && !atHelm() ? `<button class="btn" id="pfleet">🚀 Transfer to another ship or station…</button>` : ''}${p.state === 'active' && !p.isCaptain ? `<button class="btn" id="pfreeze"${SIM.canFreeze(p.id) ? ' aria-disabled="true"' : ''}>Back to cryo (${esc(costText(D.peoples.crew.freeze.cost))})</button>` : ''}</div>` : ''}
   ${asleep ? `<div class="row" style="margin-top:10px"><button class="btn primary" id="pwake"${SIM.canWake(p.id) ? ' aria-disabled="true"' : ''}>Wake ${esc(p.name.first)}</button><span class="muted">${esc(SIM.canWake(p.id))}</span></div>` : ''}`,
   sh => {
     const bk = sh.querySelector('#pbank'); if (bk) bk.onclick = () => { const e = SIM.bankDNA(p.id); if (e) return toast(e); toast('DNA banked.'); openPerson(id); };
     sh.querySelectorAll('[data-pissue]').forEach(b => b.onclick = () => { const x = (S.papers || []).find(q => q.issue === +b.dataset.pissue); if (!x) return toast('That issue has gone out of the archive.'); openSheet(`<section class="paper">${paperBody(x)}</section>`); });
     { const na = sh.querySelector('#pnoaway'); if (na) na.onchange = () => { SIM.setNoAway(p.id, na.checked); toast(na.checked ? 'Kept aboard: auto-fill will skip them.' : 'Auto-fill can pick them again.'); }; }
     const pc = sh.querySelector('#pclone'); if (pc) pc.onclick = () => { const e = SIM.startClone('person:' + p.id); if (e) return toast(e); toast('The cloning lab has started.'); openPerson(id); renderAll(true); };
     sh.querySelectorAll('[data-rev]').forEach(b => b.onclick = () => { const [t, z] = b.dataset.rev.split(':'); const e = SIM.reverseMutation(p.id, t, z); if (e) return toast(e); toast('Reversed.'); openPerson(id); renderAll(true); });
     sh.querySelectorAll('[data-fam]').forEach(x => x.onclick = () => openPerson(x.dataset.fam));
     wireOrders(sh, p);
     sh.querySelectorAll('[data-hand]').forEach(x => x.onclick = () => { const [kind, act] = x.dataset.hand.split('|'), ts = sh.querySelector(`[data-htarget="${kind + act}"]`), other = ts ? ts.value : null;
       if (ts && !other) return toast('Pick who first.'); const e = kind === 'cap' ? SIM.captainHand(p.id, act, other) : kind === 'cam' ? SIM.camHand(p.id, act, other) : SIM.sandbox(p.id, act, other); if (e) return toast(e); AUDIO.play('confirm'); renderAll(true); openPerson(id); });
     const pf = sh.querySelector('#pfleet'); if (pf) pf.onclick = () => { closeSheet(); openTransfer(p.id); };
     const en = sh.querySelector('#penvoy'); if (en) en.onclick = () => { const e = SIM.sendAmbassador(p.id); if (e) return toast(e); AUDIO.play('confirm'); closeSheet(); renderAll(); };
     const pl = sh.querySelector('#plock'); if (pl) pl.onclick = () => { SIM.setLock(p.id, !p.lock); openPerson(id); };
     const pg = sh.querySelector('#pgrid'); if (pg) pg.onclick = () => openDutyPicker(p.id);
     const d = sh.querySelector('#pduty');
     if (d) d.onchange = () => { sh.querySelector('#ptrainwrap').hidden = d.value !== 'train'; handAssign(p.id, d.value, sh.querySelector('#ptrain').value); renderAll(true); };
     const t = sh.querySelector('#ptrain'); if (t) t.onchange = () => { handAssign(p.id, 'train', t.value); };
     const h = sh.querySelector('#pheir'); if (h) h.onclick = () => { act(SIM.setHeir(p.id)); openPerson(id); };
     const rd = sh.querySelector('#pride'); if (rd) rd.onclick = () => { closeSheet(); startFirstPerson('ride', p.id); };
     const fo = sh.querySelector('#pfollow'); if (fo) fo.onclick = () => { UI.follow = p.id; const L = SIM.lifeOf(p); closeSheet(); UI.tab = 'ship'; const b = B(); b.view = 'deck'; if (L.deck != null) b.deck = L.deck; renderAll(); toast('Following ' + p.name.first + '. Tap ✕ Stop following to let go.'); };
     const ps = sh.querySelector('#pshift'); if (ps) ps.onchange = () => { const e = SIM.setShift(p.id, ps.value); if (e) return toast(e); toast(p.name.first + ' moves to the ' + ps.value + ' shift.'); };
     sh.querySelectorAll('.lifebox [data-person]').forEach(x => x.onclick = () => openPerson(x.dataset.person));
     sh.querySelectorAll('.lifebox [data-fav]').forEach(x => x.onclick = () => { S.favs = S.favs || {}; if (S.favs[x.dataset.fav]) delete S.favs[x.dataset.fav]; else S.favs[x.dataset.fav] = true; openPerson(id); });
     const fz = sh.querySelector('#pfreeze'); if (fz) fz.onclick = () => { const e = SIM.freeze(p.id); if (e) return toast(e); toast(p.name.first + ' is back in cryo.'); closeSheet(); renderAll(true); };
     const w = sh.querySelector('#pwake'); if (w) w.onclick = () => { const r = SIM.wake(p.id); if (r) toast(r); else { closeSheet(); toast(nameFor(p) + ' is waking.'); } };
   });
}

/* ---------- loop ---------- */
function act(err) { if (err) toast(err); renderAll(); }
function tabBadges() {   // v0.98: the "!" on Space and Crew follow the action items live (not only when the tab bar is redrawn)
  const set = (k, on, label) => { const b = document.querySelector(`nav.tabs [data-tab="${k}"]`); if (!b) return; let x = b.querySelector('.badge.act'); if (on && !x) { b.insertAdjacentHTML('beforeend', ` <span class="badge act" aria-label="${label}">!</span>`); } else if (!on && x) x.remove(); };
  try { set('missions', spaceAttention().length > 0, 'decision waiting'); set('crew', crewAttention().length > 0, 'something waiting'); const N = needsYou(); if (UI.needsN != null && N.length > UI.needsN && window.SIM === HOME) toast('✉ New in your inbox: ' + N[N.length - 1].text.replace(/<[^>]+>/g, '')); UI.needsN = N.length; const ib = document.getElementById('ibbtn'); if (ib) { const n = N.length; let c = ib.querySelector('.ibn'); if (n && !c) { ib.insertAdjacentHTML('beforeend', '<span class="ibn"></span>'); c = ib.querySelector('.ibn'); } if (c) { if (n) c.textContent = n; else c.remove(); } ib.setAttribute('aria-label', 'Inbox' + (n ? ', ' + n + ' waiting on you' : '')); } } catch (e) {}
}
function renderAll(keepMain) { if (!$('#top')) return; updateTop(); renderCam(); if (!keepMain) renderMain(); tabBadges(); if (!UI.wnChecked && S && S.captain) whatsNewOnce(); }
/* ---------- hazards (v0.36): a warning bar on every screen, the bridge decision, standing orders ---------- */
function hazLeft(h) { const m = Math.max(0, h.at - S.t); return m >= 60 ? 'about ' + Math.round(m / 60) + ' h' : Math.max(1, Math.round(m)) + ' min'; }
function setPaused(v) { UI.paused = v; document.querySelectorAll('[data-speed]').forEach(x => { const xv = +x.dataset.speed; x.setAttribute('aria-pressed', String(xv === 0 ? UI.paused : !UI.paused && UI.speed === xv)); }); }
function hazardWatch() {
  const el = $('#hazbar'); if (!el) return; const h = S.hazard;
  if (!h) { if (el.innerHTML) el.innerHTML = ''; UI.hazKey = ''; return; }
  const K = SIM.evKind(h.kind), chosen = Object.keys(h.picks || {}).length, key = h.uid + '|' + hazLeft(h) + '|' + chosen;
  if (h.uid !== UI.hazSeen) { UI.hazSeen = h.uid; if (UI.settings.pauseWarn !== false && !UI.paused && !S.offlineRun) { setPaused(true); toast('Sensors: ' + K.label.toLowerCase() + ' ahead. Paused so you can decide.'); } announce('Warning: ' + K.label + ' in ' + hazLeft(h) + '.'); }
  if (key === UI.hazKey) return; UI.hazKey = key;
  el.innerHTML = `<div class="hazbar" role="status"><span class="hzicon" aria-hidden="true">⚠ ${K.icon}</span><span style="flex:1;min-width:0"><strong>${esc(K.label)}</strong> in ${hazLeft(h)}${K.base.hits ? (h.faceKnown ? ' · from the ' + esc(faceName(h.face)) : ' · side unknown') : ''}. <span class="muted">${chosen ? 'Your orders are set.' : 'Standing orders will answer.'}</span></span><button class="btn small primary" id="hazgo">Decide</button></div>`;
  $('#hazgo').onclick = openHazard;
}
function faceName(f) { const x = D.events.faces.find(q => q.id === f); return x ? x.shape + ' ' + x.label : f; }
function stepHTML(kindId, st, cur, attr) {
  return `<fieldset class="hzstep"><legend>${esc(st.label)}</legend><div class="optlist" role="radiogroup" aria-label="${esc(st.label)}">${SIM.stepOptions(kindId, st.id).map(o => `<button role="radio" aria-checked="${o.id === cur}" ${attr}="${st.id}:${o.id}"><strong>${esc(o.label)}</strong>${o.id === st.default ? ' <span class="muted">· default</span>' : ''}<br><span class="muted" style="font-size:.85rem">${esc(o.note || '')}${o.evade ? ' Odds of getting away: ' + Math.round(SIM.evadeOdds(false) * 100) + '%.' : ''}</span></button>`).join('')}</div></fieldset>`;
}
function openHazard() {
  const h = S.hazard; if (!h) return; const K = SIM.evKind(h.kind), st = SIM.shipStats().val;
  openSheet(`<h2>${K.icon} ${esc(K.label)}</h2>
    <p>Arrives in <strong>${hazLeft(h)}</strong>${K.base.hits ? (h.faceKnown ? ', hitting our <strong>' + esc(faceName(h.face)) + '</strong>' : '. Our sensors can’t tell which side will be hit (better sensors would)') : ''}. Nothing is timed: take as long as you like${UI.paused ? ' (the game is paused)' : ''}.</p>
    ${K.base.hits ? `<p class="muted" style="font-size:.85rem">${h.faceKnown ? `Armor on that side ${SIM.faceArmor(h.face)} · shields ${st.shields} · defense ${st.defense}. Hits land on the rooms nearest that side: ${esc([...new Set(SIM.exposedRooms(h.face).map(r => D.rooms.find(x => x.id === r.type).label.toLowerCase()))].join(', ') || 'none')}.` : `Armor ${st.armor} overall · shields ${st.shields} · defense ${st.defense}. Hits land on the rooms nearest whichever side is hit (Ship → Exposure overlay shows which rooms are outer).`}</p>` : ''}
    ${K.base.fight ? `<p class="muted" style="font-size:.85rem">Their strength: roughly ${Math.round(h.str)}. Ours: ${Math.round(st.defense + st.armor * 0.5)} (guns, drones and half our armor).</p>` : ''}
    ${K.steps.map(x => stepHTML(K.id, x, SIM.hazardPick(h, x), 'data-hz')).join('')}
    <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:6px"><button class="btn" id="hzstand">Make these my standing orders for ${esc(K.label.toLowerCase())}</button><button class="btn primary" id="hzdone">Done${UI.paused ? ' · resume' : ''}</button></div>`, sh => {
    sh.querySelectorAll('[data-hz]').forEach(b => b.onclick = () => { const [a, o] = b.dataset.hz.split(':'); const e = SIM.pickHazard(a, o); if (e) return toast(e); AUDIO.play('click'); b.parentElement.querySelectorAll('[role=radio]').forEach(x => x.setAttribute('aria-checked', String(x === b))); UI.hazKey = ''; });
    $('#hzstand').onclick = () => { for (const x of K.steps) SIM.setStanding(K.id, x.id, SIM.hazardPick(S.hazard || h, x)); toast('Standing orders saved for ' + K.label.toLowerCase() + '.'); };
    $('#hzdone').onclick = () => { closeSheet(); setPaused(false); };
  });
}
function standingHTML() {
  if (!D.events) return '';
  const hist = (S.hazLog || []).slice(-5).reverse();
  return `<section class="card"><details id="standbox"><summary><strong>Standing orders</strong> <span class="muted">· what the crew does when you don't decide</span></summary>
   <p class="muted" style="font-size:.85rem">When sensors warn of a hazard you can decide on the bridge. If you don't, or you're away, these orders answer. ${S.cfg.switches.events === false ? '<strong>Events are switched off.</strong>' : ''}</p>
   ${D.events.kinds.map(K => `<h4 style="margin:10px 0 2px">${K.icon} ${esc(K.label)}</h4>${K.steps.map(x => `<label class="field"><span>${esc(x.label)}</span><select data-stand="${K.id}:${x.id}">${SIM.stepOptions(K.id, x.id).map(o => `<option value="${o.id}"${SIM.standingOf(K.id, x.id) === o.id ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`).join('')}`).join('')}
   ${hist.length ? `<h4 style="margin:12px 0 2px">Recent</h4>${hist.map(x => { const K = SIM.evKind(x.kind); return `<p style="margin:4px 0;font-size:.9rem"><span class="${x.outcome === 'good' ? 'ok' : 'bad'}">${x.outcome === 'good' ? '●' : '▲'}</span> Day ${Math.floor(x.t / SIM.DAY) + 1} · ${K.icon} ${esc(K.label)}${x.auto ? ' <span class="muted">(standing orders)</span>' : ''}: ${linkNames(esc(x.lines.join(' ')))}</p>`; }).join('')}` : ''}
  </details></section>`;
}
function wireStanding(m) { m.querySelectorAll('[data-stand]').forEach(sel => sel.onchange = () => { const [k, st] = sel.dataset.stand.split(':'); SIM.setStanding(k, st, sel.value); toast('Standing order changed.'); }); }
/* ---------- The Daily Gale (v0.41) ---------- */
function paperUnread() { const ps = S.papers || []; return ps.length && ps[ps.length - 1].issue !== UI.paperSeen; }
function paperWatch() {
  const ps = S.papers || []; if (!ps.length) return; const last = ps[ps.length - 1];
  if (last.issue !== UI.paperBadge) { UI.paperBadge = last.issue; const t = document.querySelector('[data-tab="log"]'); if (t && !t.querySelector('.badge')) renderTop0(); }
  if (UI.settings.paperPop && last.issue !== UI.paperSeen && !UI.sheet && !S.offlineRun) { UI.paperSeen = last.issue; openSheet(`<div class="paper">${paperBody(last)}</div><div class="row" style="margin-top:8px"><button class="btn primary" id="ppclose">Back to work</button></div>`, () => { $('#ppclose').onclick = () => closeSheet(); }); }
}
function renderTop0() { const n = document.querySelector('nav.tabs'); if (!n) return; n.querySelectorAll('[data-tab="log"]').forEach(b => { if (!b.querySelector('.badge')) b.insertAdjacentHTML('beforeend', ' <span class="badge" aria-label="new paper">📰</span>'); }); }
function paperBody(x) {
  return `<header class="paperhead"><div class="papername">${esc(D.paper.name)}</div><div class="muted" style="font-size:.8rem">Issue ${x.issue} · morning of day ${x.day + 1} · ${x.awake} awake · morale ${x.morale}% · food ${x.food}</div></header>
   <h3 id="paperhead" tabindex="-1" style="margin:8px 0 6px;font-size:1.15rem">${linkNames(esc(x.headline))}</h3>
   ${x.sections.map(sx => `<h4 style="margin:10px 0 2px">${esc(sx.title)}</h4><ul class="plain" style="margin:0">${sx.items.map(i => `<li style="display:block;margin:3px 0"><span class="${i.kind === 'bad' || i.kind === 'alert' ? 'bad' : i.kind === 'good' ? 'ok' : 'muted'}" aria-hidden="true">${i.kind === 'bad' || i.kind === 'alert' ? '▲' : i.kind === 'good' ? '●' : '·'}</span> ${linkNames(esc(i.text))}</li>`).join('')}</ul>`).join('')}
   ${x.gossip ? `<h4 style="margin:10px 0 2px">Overheard in the corridors</h4><p style="margin:0">${linkNames(esc(x.gossip))}</p>` : ''}
   ${x.quote ? `<p style="margin:10px 0 0;font-style:italic">${esc(x.quote)}</p>` : ''}
   <h4 style="margin:10px 0 2px">From CAM</h4><p style="margin:0">${esc(x.editorial)}</p>`;
}
function paperHTML() {
  const ps = S.papers || []; if (!ps.length) return `<p class="muted">The first issue of ${esc(D.paper.name)} comes out tomorrow morning.</p>`;
  const x = ps.find(p => p.issue === UI.paperIssue) || ps[ps.length - 1];
  return `<section class="card paper">${paperBody(x)}</section>
   <section class="card"><h3 style="margin:0 0 4px">Back issues</h3><div class="row" style="flex-wrap:wrap;gap:4px">${ps.slice().reverse().map(p => `<button class="btn small" data-issue="${p.issue}"${p === x ? ' aria-pressed="true"' : ''}>Day ${p.day + 1}</button>`).join('')}</div></section>`;
}
/* ---------- events play live (v0.51): every open 3D view shows it, sounds play, captions tell it, the game slows to 1× ---------- */
function eventWatch() {
  const L = S.hazLog || [], last = L[L.length - 1];
  if (UI.fxSeen == null) { UI.fxSeen = last ? last.uid : 0; return; }   // nothing replays on load
  if (!last) return;
  if (last.uid === UI.fxSeen) return; UI.fxSeen = last.uid; if (S.offlineRun || !last.fx) return;
  playHazard(last);
}
function playHazard(e) {
  const K = SIM.evKind(e.kind), spec = Object.assign({ kind: e.kind }, e.fx), calmNow = UI.settings.calm || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!calmNow) for (const v of [UI.hull, UI.deck, UI.vp]) { try { v && v.playEvent && v.playEvent(spec); } catch (err) { console.error('event view:', err); } }
  if (UI.settings.eventSlow !== false && !UI.paused && UI.speed > 1) { const was = UI.speed; UI.speed = 1; UI.fxRestore = was; setPaused(false); setTimeout(() => { if (UI.fxRestore && UI.speed === 1) { UI.speed = UI.fxRestore; setPaused(UI.paused); } UI.fxRestore = null; }, 14000); }
  // sound, timed to the pictures
  const sfx = (id, at) => setTimeout(() => AUDIO.play(id), at * 1000), hits = spec.hits || [];
  if (['meteor_shower', 'raiders', 'attack_witnessed', 'solar_flare', 'ion_cloud'].includes(e.kind)) sfx('klaxon', 0);
  if (e.kind === 'meteor_shower') hits.forEach((h, i) => { sfx(spec.shieldCut > 0.05 ? 'shield' : 'impact', 1.6 + i * 0.4); if (spec.shieldCut > 0.05) sfx('impact', 1.75 + i * 0.4); if (h.breach) sfx('vent', 1.9 + i * 0.4); });
  if (e.kind === 'raiders' || e.kind === 'attack_witnessed') { sfx('rumble', 0.4); for (let i = 0; i < 10; i++) sfx('laser', 3 + i * 0.55); hits.forEach((h, i) => { sfx('impact', 4.5 + i * 0.9); if (h.breach) sfx('vent', 4.7 + i * 0.9); }); if (spec.won && spec.weFired) sfx('explosion', 9.5); }
  if (e.kind === 'solar_flare') { sfx('flare', 0.6); (spec.zaps || []).forEach((z, i) => sfx('ion', 3 + i * 0.7)); }
  if (e.kind === 'ion_cloud') { for (let i = 0; i < 6; i++) sfx('ion', 1 + i * 1.6); }
  if (spec.anim === 'pulse') for (let i = 0; i < 6; i++) sfx('cam', 0.3 + i * 1.4); else if (spec.anim === 'swarm' || spec.anim === 'creature') sfx('rumble', 0.5); else if (spec.anim === 'glow') { sfx('ion', 1); sfx('ion', 5); } else if (spec.anim) sfx('cam', 0.5);   // v0.88
  hits.forEach((h, i) => { if (spec.anim) sfx('impact', 5 + i * 0.6); });
  if (e.kind === 'derelict' || e.kind === 'distress_call') { for (let i = 0; i < 4; i++) sfx('cam', 0.5 + i * 1.5); if (spec.trap) { sfx('klaxon', 7); sfx('rumble', 7.4); } }
  // captions: what happened, one line at a time
  const lines = [K.icon + ' ' + K.label + (spec.face && hits.length ? ': hits on the ' + (D.events.faces.find(f => f.id === spec.face) || {}).label : '')].concat(e.lines || []);
  clearInterval(UI.fxCapTimer); const t0 = Date.now(), end = lines.length * 3200 + 2500;
  const show = () => { const cap = $('#fxcap'); if (!cap) return; const el = Date.now() - t0; if (el > end) { cap.hidden = true; clearInterval(UI.fxCapTimer); return; }
    const k = Math.min(lines.length - 1, Math.floor(el / 3200)); if (cap.dataset.k !== String(t0 + ':' + k)) { cap.dataset.k = t0 + ':' + k; cap.innerHTML = linkNames(esc(lines[k])); } cap.hidden = false; };
  show(); UI.fxCapTimer = setInterval(show, 300);
}
/* ---------- first person (v0.52): walk the deck as the captain, ride along with someone, or fly a free camera ---------- */
function openFirstPerson() {
  const cap = S.captain && S.people[S.captain], capOk = cap && cap.state === 'active', here = S.order.map(id => S.people[id]).filter(p => p.state === 'active');
  openSheet(`<h2>First person</h2><p class="muted">See the ship at eye level. Thumbstick or W A S D to move, drag to look; or tap the floor to walk there, and use the buttons under the view. Tap a person to open their file.</p>
   <div class="stack">
    <button class="btn" id="fpcap"${capOk ? '' : ' aria-disabled="true"'}>🧑‍✈️ Walk as the captain${capOk ? '' : ' (the captain is not up and about)'}</button>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">Ride along with ${(() => { const cur = here.some(p => p.id === UI.follow) ? UI.follow : (here[0] || {}).id; return pickOneButton('fpwho', 'Who to ride along with', here, cur, id => { const h = document.querySelector('#fpwho'); if (h) h.value = id; const b = document.querySelector('[data-pkone="fpwho"]'); if (b) b.innerHTML = pic(S.people[id], 24) + ' ' + esc(SIM.fullName(S.people[id])) + ' <span class="muted">· Who to ride along with</span>'; }, { cols: [{ id: 'doing', label: 'Doing', val: p => p.act ? p.act.label : '', show: p => esc(p.act ? p.act.label : '') }].concat(personCols()), sortDefault: 'name' }) + `<input type="hidden" id="fpwho" value="${esc(cur || '')}">`; })()}</div>
    <button class="btn" id="fpride"${here.length ? '' : ' aria-disabled="true"'}>🎥 Ride along: see through their eyes as they go about their day</button>
    <button class="btn" id="fpfree">🛸 Free camera: fly anywhere, through walls</button>
   </div>`, sh => {
    sh.querySelector('#fpcap').onclick = () => { if (!capOk) return toast('The captain needs to be awake.'); closeSheet(); startFirstPerson('captain'); };
    sh.querySelector('#fpride').onclick = () => { const id = sh.querySelector('#fpwho').value; if (!id) return; closeSheet(); startFirstPerson('ride', id); };
    sh.querySelector('#fpfree').onclick = () => { closeSheet(); startFirstPerson('free'); };
  });
}
function startFirstPerson(mode, pid) {
  const b = B(); UI.tab = 'ship'; b.view = 'deck';
  if (mode === 'ride') { UI.follow = pid; const L = SIM.lifeOf(S.people[pid]); if (L.deck != null) b.deck = L.deck; }
  if (mode === 'captain') { const L = SIM.lifeOf(S.people[S.captain]); if (L && L.deck != null) b.deck = L.deck; }
  UI.fp = { mode, pid: pid || null }; if (UI.deck) UI.deck.fpExit();
  renderAll(); AUDIO.play('click');
  announce(mode === 'captain' ? 'Walking as the captain. Use the buttons under the view to step, turn, or walk to a room.' : mode === 'ride' ? 'Riding along with ' + SIM.fullName(S.people[pid]) + '.' : 'Free camera.');
}
function fpLeave() { if (UI.deck) UI.deck.fpExit(); if (UI.fp && UI.fp.mode === 'ride') UI.follow = null; UI.fp = null; renderMain(); announce('Back to the deck view.'); focusSel('#fpbtn'); }
function fpWatch() {
  const bar = $('#fpbar'); if (!bar || !UI.fp || !UI.deck) return;
  const I = UI.deck.fpInfo(); if (!I) return;
  if (I.mode === 'ride' && !(S.people[I.pid] && S.people[I.pid].state === 'active')) return fpLeave();
  const b = B(), room = I.room != null ? S.rooms.find(r => r.uid === I.room) : null, rl = room ? D.room[room.type].label : I.corridor ? 'Corridor' : 'Open deck';
  const lifts = room && room.type === 'lift' && UI.fp.mode !== 'ride' ? S.rooms.filter(r => r.type === 'lift' && r.shaft === room.shaft && (r.deck || 0) !== b.deck && r.built) : [];
  const who = I.mode === 'captain' ? '🧑‍✈️ Captain' : I.mode === 'ride' ? '🎥 ' + esc(S.people[I.pid].name.first) + (S.people[I.pid].act ? ' · ' + esc(S.people[I.pid].act.label) : '') : '🛸 Free camera';
  const near = I.near.slice(0, 3).map(id => S.people[id]).filter(Boolean);
  const sig = JSON.stringify([I.mode, I.pid, I.room, I.corridor, I.near.slice(0, 3), lifts.map(r => r.uid), b.deck, S.people[I.pid] && S.people[I.pid].act && S.people[I.pid].act.label]);
  if (bar.dataset.sig === sig) return; const roomChanged = bar.dataset.room !== String(I.room); bar.dataset.sig = sig; bar.dataset.room = String(I.room);
  const ae = document.activeElement, keep = ae && bar.contains(ae) ? (ae.dataset.fp ? `[data-fp="${ae.dataset.fp}"]` : ae.id ? '#' + ae.id : null) : null;
  const rooms = S.rooms.filter(r => (r.deck || 0) === b.deck && D.room[r.type]);
  const walk = I.mode !== 'ride';
  bar.innerHTML = `<div class="fpwhere">${who} · <strong>${esc(rl)}</strong> on ${esc(deckName(b.deck))}${near.length ? ' · nearby: ' + near.map(p => esc(p.name.first)).join(', ') : ''}</div>
    ${walk ? `<button class="btn small" data-fp="tl" aria-label="Turn left">⟲</button><button class="btn small" data-fp="fw" aria-label="Step forward">↑</button><button class="btn small" data-fp="bk" aria-label="Step back">↓</button><button class="btn small" data-fp="tr" aria-label="Turn right">⟳</button>` : `<button class="btn small" data-fp="tl" aria-label="Look left">⟲</button><button class="btn small" data-fp="tr" aria-label="Look right">⟳</button>`}
    ${I.mode === 'free' ? '<button class="btn small" data-fp="up" aria-label="Rise">⤒</button><button class="btn small" data-fp="dn" aria-label="Lower">⤓</button>' : ''}
    ${walk ? `<label class="row" style="gap:4px"><span class="sr-only">Walk to</span><select id="fpgo"><option value="">Walk to…</option>${rooms.map(r => `<option value="${r.uid}">${esc(D.room[r.type].label)}</option>`).join('')}</select></label>` : ''}
    ${room ? `<button class="btn small" data-fp="use">${esc(rl)}…</button>` : ''}
    ${near.length ? `<button class="btn small" data-fp="talk">Talk to ${esc(near[0].name.first)}</button>` : ''}
    ${I.mode === 'ride' ? `<button class="btn small" data-fp="file">${esc(S.people[I.pid].name.first)}'s file</button>` : ''}
    ${lifts.map(r => `<button class="btn small" data-fplift="${r.deck || 0}">⇅ Lift to ${esc(deckName(r.deck || 0))}</button>`).join('')}
    <button class="btn small" data-fp="exit">✕ Leave first person</button>`;
  bar.querySelectorAll('[data-fp]').forEach(x => x.onclick = () => { const a = x.dataset.fp, V = UI.deck;
    if (a === 'tl') V.fpTurn(1); else if (a === 'tr') V.fpTurn(-1); else if (a === 'fw') V.fpStep(1); else if (a === 'bk') V.fpStep(-1); else if (a === 'up') V.fpRise(1); else if (a === 'dn') V.fpRise(-1);
    else if (a === 'use') deckTap(I.cell[0], I.cell[1]); else if (a === 'talk') openPerson(near[0].id); else if (a === 'file') openPerson(I.pid); else if (a === 'exit') fpLeave(); });
  bar.querySelectorAll('[data-fplift]').forEach(x => x.onclick = () => { b.deck = +x.dataset.fplift; AUDIO.play('click'); renderMain(); announce('Took the lift to ' + deckName(b.deck) + '.'); focusSel('#fpbar [data-fp="fw"]'); });
  const go = bar.querySelector('#fpgo'); if (go) go.onchange = () => { const r = S.rooms.find(q => q.uid === +go.value); if (!r) return; const c = r.cells[Math.floor(r.cells.length / 2)];
    if (UI.deck.fpWalkTo(c[0], c[1])) announce('Walking to the ' + D.room[r.type].label.toLowerCase() + '.'); else toast("There's no way in from here."); };
  if (keep) { const k = bar.querySelector(keep); if (k) k.focus(); }
  if (roomChanged && I.mode !== 'ride') announce(rl + '.');
}
/* ---------- the gene vault (v0.53): everyone who has lived aboard is on file; filter, find, clone ---------- */
function openVault(keepFocus) {
  UI.vault = UI.vault || { grp: 'all', more: 0 };
  const V = UI.vault, G = SIM.geneList(), people = [], animals = [];
  for (const g of G) { if (g.kind === 'person') { const p = S.people[g.pid]; if (p) people.push([g, p]); } else animals.push(g); }
  const grpOf = p => p.state === 'dead' ? 'dead' : p.state === 'asleep' ? 'frozen' : ['colony', 'colony_reviving'].includes(p.state) ? 'colony' : SIM.inBrig && SIM.inBrig(p) || p.state === 'prisoner' ? 'prisoner' : ['mission', 'leave', 'ambassador', 'departed', 'garrison'].includes(p.state) ? 'away' : 'living';
  const GR = [['all', 'Everyone'], ['living', 'Living aboard'], ['frozen', 'Frozen'], ['dead', 'Dead'], ['away', 'Away'], ['colony', 'Colonists'], ['prisoner', 'Prisoners'], ['animals', 'Animals']];
  const cnt = k => k === 'animals' ? animals.length : k === 'all' ? people.length : people.filter(([, p]) => grpOf(p) === k).length;
  let list = V.grp === 'animals' ? [] : applyFinder('vault', people.filter(([, p]) => V.grp === 'all' || grpOf(p) === V.grp).map(x => x[1]), vis);
  const shown = list.slice(0, 40 + V.more);
  const row = p => { const k = 'person:' + p.id, why = SIM.canClone(k); return `<li><span style="display:flex;gap:8px;align-items:center">${pic(p, 36)}<span><button class="linkish plink" data-pid="${p.id}">${esc(nameFor(p))}</button><br><span class="muted" style="font-size:.8rem">${esc(stateText(p))}${p.state === 'dead' && p.cause ? ' · ' + esc(p.cause) : ''}</span></span></span><button class="btn small" data-vclone="${esc(k)}"${why ? ' aria-disabled="true"' : ''} aria-label="Clone ${esc(nameFor(p))}${why ? ': ' + esc(why) : ''}">Clone</button></li>`; };
  const arow = g => { const why = SIM.canClone(g.key); return `<li><span>${esc(g.label)} <span class="muted" style="font-size:.8rem">${esc(g.kind)}</span></span><button class="btn small" data-vclone="${esc(g.key)}"${why ? ' aria-disabled="true"' : ''} aria-label="Clone ${esc(g.label)}${why ? ': ' + esc(why) : ''}">Clone</button></li>`; };
  openSheet(`<h2>Gene vault</h2><p class="muted" style="font-size:.88rem">The ship samples the DNA of everyone who lives aboard or stays a day, and keeps it after they die. A cloning lab grows a body back: same genes, none of the memories.${S.cloneJobs.length ? '<br><strong>Growing:</strong> ' + S.cloneJobs.map(j => j.queued ? esc(j.label) + ' (waiting for a tank)' : esc(j.label) + ' (' + Math.max(0, Math.ceil((j.done - S.t) / SIM.DAY)) + ' days)').join(', ') : ''}</p>
    <div class="pal" role="radiogroup" aria-label="Show">${GR.map(([k, l]) => `<button role="radio" aria-checked="${V.grp === k}" aria-pressed="${V.grp === k}" data-vgrp="${k}">${esc(l)} (${cnt(k)})</button>`).join('')}</div>
    ${V.grp === 'animals' ? `<ul class="plain">${animals.map(arow).join('')}</ul>` : `${finderHTML('vault', [['', 'Manifest order'], ['name', 'Name'], ['age', 'Age'], ['skill', 'Best skill']])}
    <p class="muted" style="font-size:.85rem" role="status">${list.length} ${list.length === 1 ? 'person' : 'people'}</p><ul class="plain">${shown.map(row).join('')}</ul>
    ${list.length > shown.length ? `<button class="btn small" id="vmore">Show ${Math.min(40, list.length - shown.length)} more</button>` : ''}`}`, sh => {
    const redo = sel => { openVault(sel); };
    sh.querySelectorAll('[data-vgrp]').forEach(b => b.onclick = () => { V.grp = b.dataset.vgrp; V.more = 0; redo(`[data-vgrp="${V.grp}"]`); });
    if (V.grp !== 'animals') wireFinder(sh, 'vault', (hard) => redo(hard ? null : '[data-fk="q"]'));
    const mo = sh.querySelector('#vmore'); if (mo) mo.onclick = () => { V.more += 40; redo('#vmore'); };
    sh.querySelectorAll('[data-vclone]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return toast(b.getAttribute('aria-label').split(': ').slice(1).join(': ') || 'Not now.'); const e = SIM.startClone(b.dataset.vclone); if (e) return toast(e); AUDIO.play('confirm'); toast('Growing in the cloning lab.'); redo(); });
  });
  if (keepFocus) { const el = document.querySelector('.sheet ' + keepFocus) || document.querySelector(keepFocus); if (el) { el.focus(); if (el.type === 'search') { const v = el.value; el.value = ''; el.value = v; } } }
}
/* ---------- the fleet (v0.66): Space → Comms, friends' Daily Gales, gifts and crew transfers through a shared hub ---------- */
const FLON = () => !!(D.fleet && D.fleet.on);
const fleetLive = () => FLON() && HOME.S && HOME.fleetOn() && HOME.S.fh && HOME.S.fh.joined;
function fleetNameIdea() { const cap = HOME.S.captain && HOME.S.people[HOME.S.captain]; return /virgin/i.test(HOME.S.shipName) && cap ? HOME.S.shipName.replace(/virgin/i, cap.name.first) : HOME.S.shipName; }   // 'The Virgin Gale' → 'The Jerk Gale'
const FST = { busy: false, last: 0, next: 0, fails: 0, err: '', ok: 0 };
function newShipId() { const a = new Uint8Array(9); try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); } return 'sh' + Array.from(a, b => (b % 36).toString(36)).join(''); }
const newMid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const fleetCfg = () => ({ url: HOME.S.fh.url, pass: HOME.S.fh.pass });
function shipCard() { const cap = HOME.S.captain && HOME.S.people[HOME.S.captain]; return { id: HOME.S.fh.id, name: HOME.S.shipName, captain: cap ? 'Captain ' + HOME.fullName(cap) : '' }; }
const agoText = ms => { const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
const otherShips = () => (HOME.S.fh.members || []).filter(m => m.status === 'active' && m.id !== HOME.S.fh.id);
const shipName = id => { const m = (HOME.S.fh.members || []).find(x => x.id === id); return m ? HOME.bareShip(m.ship) : 'other ship'; };
async function fleetJoin(url, pass, name) {
  const F = HOME.fleetState(); if (!F.id) F.id = newShipId();
  const cfg = { url: String(url || '').trim(), pass: String(pass || '') };
  if (!cfg.url) throw new Error('Paste the hub link first.');
  const card = Object.assign(shipCard(), name ? { name } : {});
  const r = await FLEET.call(cfg, { act: 'join', ship: card });
  if (!r.ok) throw new Error(r.error || 'The hub said no.');
  if (name && name !== HOME.S.shipName) HOME.renameShip(name);
  UI.flMsg = ''; UI.flUrl = UI.flPass = UI.flName = null;
  Object.assign(F, { url: cfg.url, pass: cfg.pass, joined: true, members: (r.members || []).map(m => Object.assign(m, { ship: HOME.bareShip(m.ship) })), cursor: 0, galeAt: 0, galeSent: -1, feed: [], gales: {}, inbox: [] });
  const hz = HOME.S.hazLog || []; F.hazSent = hz.length ? hz[hz.length - 1].uid : -1;
  HOME.S.cfg.switches.fleet = true; FST.fails = 0; FST.err = ''; FST.next = 0;
  await fleetSync();
}
async function fleetSync() {
  if (!fleetLive()) return; if (FST.busy) { FST.again = true; return; } FST.busy = true; FST.again = false;
  const F = HOME.S.fh, ps = HOME.S.papers || [], last = ps[ps.length - 1], posts = F.outbox.slice(0, 6);
  const hz = (HOME.S.hazLog || []).filter(h => h.uid > F.hazSent).slice(-3);
  const auto = hz.map(h => { const K = HOME.evKind(h.kind) || { icon: '', label: h.kind }; return { kind: 'event:' + h.uid, text: (K.icon ? K.icon + ' ' : '') + K.label + ((h.lines || [])[0] ? ': ' + h.lines[0] : '') }; });
  const galeNew = last && last.issue !== F.galeSent ? last : null;
  const hereNow = HOME.S.map.trip ? null : HOME.S.map.here; if (F.hereId !== hereNow) { F.hereId = hereNow; F.hereSince = Date.now(); }
  { const g = {}; try { for (const id in STA.keep || {}) { const X = STA.keep[id].X; if (X && X.myGuns) g[id] = X.myGuns(); } if (atHelm() && STA.X && STA.X.myGuns) g[STA.id] = STA.X.myGuns(); } catch (e) {} F.myStGuns = Object.keys(g).length ? g : undefined; }
  try { const tell = (id, X) => { if (!X || !X.S) return; X.S.allyGuns = dockedHere(id).map(x => ({ name: x.name, guns: x.own ? HOME.myGuns() : +((F.members || []).find(m => m.id === x.id) || { info: {} }).info.guns || 0 })); };   // v0.94: the station knows who's docked to help it
    for (const id in STA.keep || {}) tell(id, STA.keep[id].X); if (atHelm() && STA.X) tell(STA.id, STA.X); } catch (e) {}
  try { for (const id in STA.keep || {}) stationGuests(id, STA.keep[id].X); if (atHelm() && STA.X) stationGuests(STA.id, STA.X); } catch (e) { console.warn('station visitors:', e); }   // v0.93: the stations we run lend their guns
  const info = HOME.fleetInfo(); if (info.loc) info.loc.since = hereNow ? F.hereSince : null;
  try { const st = myStationNotes(); if (Object.keys(st).length) { info.st = st; while (JSON.stringify(info).length > 15000 && Object.values(st).some(n => n.news.length || n.reqs.length > 3)) for (const n of Object.values(st)) { if (n.news.length) n.news.pop(); else if (n.reqs.length > 3) n.reqs.pop(); } if (JSON.stringify(info).length > 15000) delete info.st; } } catch (e) { console.warn('station notes:', e); }
  const eo = HOME.fleetEvOut(); if (eo && !(F.evOut || []).some(x => x.uid === eo.uid)) F.evOut = (F.evOut || []).concat([Object.assign(eo, { rt: Date.now() })]).slice(-5);
  info.ev = F.evOut || []; info.hz = HOME.fleetHzLog(); info.dock = HOME.fleetDockInfo();
  try { const bt = mpInfo(); if (bt) { info.bt = bt;   // v0.135: the fleet battle rides in the check-in. The hub ignores check-ins over its size limit, so make room: the battle comes first
      const big = () => JSON.stringify(info).length > 15000; if (big()) { delete info.hz; info.ev = []; } if (big() && info.st) delete info.st;
      while (big() && bt.lg && bt.lg.length > 8) { const cut = Math.ceil(bt.lg.length / 4); bt.lg = bt.lg.slice(cut); bt.s0 += cut; } } } catch (e) { console.warn('fleet battle info:', e); }
  const body = { act: 'sync', ship: shipCard(), info, posts: posts.concat(auto).slice(0, 10), since: F.cursor, galeSince: F.galeAt, watch: Object.keys(F.out) };
  if (galeNew) body.gale = JSON.stringify(Object.assign({}, galeNew, { ship: HOME.S.shipName }));
  let snapK = null; try { snapK = HOME.snapKey(); if (snapK !== F.snapKey || Date.now() - (FST.snapAt || 0) > 300000) { const sn = JSON.stringify(HOME.shipSnapshot()); if (sn.length <= 135000) body.snap = sn; } } catch (e) { console.warn('ship plans:', e); }
  try {
    const r = await FLEET.call(fleetCfg(), body);
    if (HOME.S.fh !== F) return;   // a different game was loaded meanwhile
    if (!r.ok) {
      if (r.code === 'removed' || r.code === 'member') { HOME.fleetLeave(); toast(r.code === 'removed' ? 'The fleet host removed this ship from the fleet.' : 'This ship is no longer in that fleet. Join again from Space → Comms.', 7000); fleetRefresh(true); return; }
      throw new Error(r.error || 'The hub said no.');
    }
    F.hubV = r.v || 1; F.stations = Array.isArray(r.stations) ? r.stations : F.stations || []; F.stMailIn = Array.isArray(r.stMail) ? r.stMail : []; F.shipsAt = r.ships || F.shipsAt || {}; if (body.snap) { F.snapKey = snapK; FST.snapAt = Date.now(); }
    F.outbox.splice(0, posts.length); if (hz.length) F.hazSent = hz[hz.length - 1].uid; if (galeNew) F.galeSent = galeNew.issue;
    F.members = Array.isArray(r.members) ? r.members.map(m => Object.assign(m, { ship: HOME.bareShip(m.ship) })) : F.members;
    const portals = HOME.fleetApply(); fleetRoller(F); fleetDockCheck(F); if (portals) { toast('🌀 A portal opened in orbit of ' + D.cluster.home.name + '. Star map → pick a friend’s galaxy.', 7000); announce('A portal opened to a friend’s galaxy.'); }
    const add = (r.feed || []).filter(x => x && x.n > F.cursor); F.feed = F.feed.concat(add).slice(-(D.fleet.feedKeep || 150)); F.cursor = Math.max(F.cursor, r.cursor || 0);
    for (const g of r.gales || []) { try { const x = JSON.parse(g.paper); if (x && typeof x === 'object') F.gales[g.id] = Object.assign(x, { at: g.at }); } catch (e) {} F.galeAt = Math.max(F.galeAt, g.at || 0); }
    const had = new Set(F.inbox.map(x => x.id));
    F.inbox = (r.inbox || []).filter(x => x && typeof x.id === 'string').map(x => ({ id: x.id, at: x.at, from: x.from, fromName: HOME.bareShip(x.fromName || 'other ship'), kind: x.kind, payload: x.payload }));
    UI.jobMail = F.inbox.filter(x => { const pl = HOME.fleetParse(x); return pl && pl.job; }); F.inbox = F.inbox.filter(x => !UI.jobMail.includes(x));   // v0.79: job messages are handled, not shown
    { const bm = F.inbox.filter(x => { const pl = HOME.fleetParse(x); return pl && pl.bt; }); F.inbox = F.inbox.filter(x => !bm.includes(x)); UI.btMail = (UI.btMail || []).concat(bm.filter(x => !(UI.btMail || []).some(y => y.id === x.id))); }   // v0.135: fleet battle mail
    const fresh = F.inbox.filter(x => !had.has(x.id));
    for (const mid in r.watch || {}) HOME.fleetResolve(mid, r.watch[mid]);
    FST.ok = Date.now(); FST.err = ''; FST.fails = 0;
    mpAfterSync(F).catch(e => console.warn('fleet battle:', e)); fleetJobsMail().catch(e => console.warn('jobs:', e)); fleetAuto().catch(e => console.warn('fleet auto:', e)); stationKeepers(F).catch(e => console.warn('stations:', e)); stationDrops().catch(e => console.warn('freight drops:', e)); friendDrops().catch(e => console.warn('friend drops:', e)); helmGuests().catch(e => console.warn('docked ships:', e));
    if (fresh.length) { const t = fresh.length === 1 ? (fresh[0].kind === 'crew' ? 'Crew from the ' + fresh[0].fromName + ' want to come aboard.' : 'A gift arrived from the ' + fresh[0].fromName + '.') : fresh.length + ' deliveries arrived from the fleet.'; toast('📡 ' + t + ' Space → Comms.', 6000); announce(t); AUDIO.play('confirm'); }
    fleetRefresh(fresh.length || portals ? 'mail' : add.length || Object.keys(r.watch || {}).some(k => r.watch[k] !== 'sent') || (r.gales || []).length);
  } catch (e) { FST.err = e.message || String(e); FST.fails++; fleetRefresh(false); }
  finally { FST.busy = false; FST.last = Date.now(); const base = (HOME.S.fh && HOME.S.fh.poll) || D.fleet.poll.default; FST.next = Date.now() + Math.min(D.fleet.poll.maxBackoff, base * Math.pow(2, Math.min(FST.fails, 4))) * 1000; if (FST.again && !FST.fails) FST.next = 0; }
}
function fleetDockCheck(F) {   // v0.70: stay docked while we're both still here; notice when a friend docks with us
  if (F.dock && F.dock.station) { const st = stationList().find(x => x.id === F.dock.fid), M = HOME.S.map, d = F.dock;
    if (st && st.moving && !M.trip) { const e = HOME.travel(st.dest); if (!e) { toast('🛰 ' + d.ship + ' is moving: we’re riding along.', 6000); return; } HOME.fleetDock(null); return toast('Undocked from ' + d.ship + ' (' + e + ').'); }
    const together = st && ((st.moving && M.trip && M.trip.to === st.dest) || (!st.moving && !M.trip && st.sys === M.here) || (!st.moving && M.trip && M.trip.to === st.sys));
    if (!together) { HOME.fleetDock(null); toast('Undocked from ' + d.ship + '.'); } else if (!M.trip) HOME.fleetDock({ fid: d.fid, ship: d.ship, rooms: d.rooms, station: true }); return; }
  const d = F.dock, mem = id => (F.members || []).find(x => x.id === id), here = L => L && L.s && !L.to && HOME.lidOf(String(L.s)) === HOME.S.map.here;
  if (d) { const m = mem(d.fid); if (!m || m.status !== 'active' || HOME.S.map.trip || HOME.S.map.here !== d.sys || !here((m.info || {}).loc)) { HOME.fleetDock(null); toast('Undocked from the ' + d.ship + '.'); if (UI.hull && UI.hull.setGuest) UI.hull.setGuest(null); UI.dockG = null; }
    else HOME.fleetDock({ fid: m.id, ship: m.ship, rooms: ((m.info || {}).dock || {}).rooms || [] }); return; }
  const m = (F.members || []).find(x => x.id !== F.id && x.status === 'active' && ((x.info || {}).dock || {}).with === F.id);
  if (m && F.allowDock !== false && HOME.fleetCanDock(m) === '') { HOME.fleetDock({ fid: m.id, ship: m.ship, rooms: m.info.dock.rooms || [] }); toast('🔗 The ' + HOME.bareShip(m.ship) + ' docked with us.', 6000); announce('The ' + HOME.bareShip(m.ship) + ' docked with us.'); }
}
/* v0.78: guests. While docked, a few of the other ship's crew stroll our social rooms, and a few of ours stroll theirs.
   Look only: nothing about them changes either game. Chosen fresh each day. */
function pickGuests(X, ship, day, host) {   // X: an engine, or a saved ship's raw state. host: where they're visiting (for shore leave)
  const S0 = X && X.S ? X.S : X; if (!S0 || !S0.people) return [];
  const P0 = id => S0.people[id], age = p => (X && X.ageOf ? X.ageOf(p) : (p.ageY != null ? p.ageY : p.ageAtSleep || 30)), nm = p => p.name.first + ' ' + p.name.last, lk = p => (X && X.outfitOf ? X.outfitOf(p).look : p.look);
  const h = t => { let x = 7; for (const c of String(t)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  const leave = host ? (S0.order || []).map(P0).filter(p => p && p.state === 'leave' && p.leaveShip && HOME.bareShip(p.leaveShip) === HOME.bareShip(host)).slice(0, 8) : [];
  const up = (X && X.working ? X.working().concat(X.awake()) : (S0.order || []).map(P0)).filter((p, i, a) => p && a.indexOf(p) === i && ['active', 'reviving'].includes(p.state) && !p.isCaptain && age(p) >= 16);
  const daily = up.sort((a, b) => h(a.id + day) - h(b.id + day)).slice(0, 3);
  return leave.concat(daily.filter(p => !leave.includes(p))).map(p => ({ id: p.id, name: nm(p), ship, look: lk(p), leave: p.state === 'leave' }));
}
async function loadGuestSrc() {
  const d = HOME.S.fh && HOME.S.fh.dock; if (!d) { UI.gsrc = null; return; }
  if (UI.gsrc && (UI.gsrc.fid === d.fid || UI.gsrc.busy === d.fid)) return;
  UI.gsrc = { busy: d.fid };
  try { let X;
    if (d.station) { const k = STA.keep[d.fid]; if (k && k.X) X = k.X; else { const st = stationList().find(x => x.id === d.fid); if (!st) throw new Error('station not listed'); X = await newEngine(); X.load(JSON.parse(await stationData(st))); } }
    else { const r = await FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: d.fid }); if (!r.ok) throw new Error(r.error); X = await FLEET.sandbox(); X.setData(D); X.load(JSON.parse(r.snap)); }
    if (!HOME.S.fh.dock || HOME.S.fh.dock.fid !== d.fid) return;
    UI.gsrc = { fid: d.fid, X, ship: d.ship }; syncGuests(true); if (UI.deck && window.SIM === HOME) renderMain();
  } catch (e) { console.warn('guests:', e); UI.gsrc = { fid: d.fid, X: null, ship: d.ship }; }
}
function dockVisitors() {   // v0.97: the docked ship's people visiting us: real visitors when intermingling is on
  const d = window.SIM === HOME && HOME.S.fh && HOME.S.fh.dock; if (!d) return [];
  if (HOME.S.cfg && HOME.S.cfg.switches && HOME.S.cfg.switches.intermingle !== false) { const from = (d.station ? 'st' : '') + d.fid, L = (HOME.S.guests || []).map(id => HOME.S.people[id]).filter(g => g && g.guest.from === from).map(g => ({ id: g.id, name: SIM.fullName ? SIM.fullName(g) : g.name.first })); L.real = true; return L; }
  return homeGuests();
}
function homeGuests() {   // their crew on our decks (picture-only; v0.97 real visitors replace this when intermingling is on)
  if (HOME.S.cfg && HOME.S.cfg.switches && HOME.S.cfg.switches.intermingle !== false) return [];
  const d = window.SIM === HOME && HOME.S.fh && HOME.S.fh.dock; if (!d || !UI.gsrc || UI.gsrc.fid !== d.fid || !UI.gsrc.X) return [];
  return pickGuests(UI.gsrc.X, d.ship, Math.floor(HOME.S.t || 0), HOME.S.shipName);
}
function visitGuests() {   // our crew on the ship we're docked with
  const v = UI.visit, d = HOME.S.fh && HOME.S.fh.dock; if (!v || !d || v.fid !== d.fid) return [];
  return pickGuests(HOME, HOME.bareShip ? HOME.bareShip(HOME.S.shipName) : HOME.S.shipName, Math.floor(HOME.S.t || 0), v.name);
}
/* v0.84: nobody in two places, and docked ships at the station's hub deck */
function homeHide() { const d = window.SIM === HOME && HOME.S.fh && HOME.S.fh.dock; if (!d) return []; return pickGuests(HOME, '', Math.floor(HOME.S.t || 0), d.ship).filter(g => !g.leave).map(g => g.id); }
function visitHide() { const v = UI.visit, d = HOME.S.fh && HOME.S.fh.dock; if (!v || !d || v.fid !== d.fid || !UI.gsrc || !UI.gsrc.X) return []; return pickGuests(UI.gsrc.X, '', Math.floor(HOME.S.t || 0), HOME.S.shipName).filter(g => !g.leave).map(g => g.id); }
function helmDocked() { if (!atHelm()) return []; const day = Math.floor((HOME.S.t || 0));
  return dockedHere(STA.id).map(x => { const GS = x.own ? HOME.S : (DOCKSNAP[x.id] || {}).S; if (!GS) return null; const away = new Set(pickGuests(x.own ? HOME : GS, x.name, day, vName(STA.X)).map(g => g.id));
    const crew = (GS.order || []).map(id => GS.people[id]).filter(p => p && ['active', 'reviving'].includes(p.state) && !away.has(p.id)).slice(0, 4).map(p => ({ name: p.name.first + ' ' + p.name.last, look: p.look }));
    return { id: x.id, name: x.name, S: GS, port: x.port, crew }; }).filter(Boolean); }
function helmGuestsOnDeck() { if (!atHelm()) return []; const day = Math.floor(HOME.S.t || 0); return dockedHere(STA.id).flatMap(x => { const GS = x.own ? HOME : (DOCKSNAP[x.id] || {}).S; return GS ? pickGuests(GS, x.name, day, vName(STA.X)).map(g => Object.assign(g, { id: x.id + ':' + g.id })) : []; }); }
async function loadDockSnaps() { if (!atHelm()) return; let got = 0;
  for (const x of dockedHere(STA.id)) { if (x.own) continue; const c = DOCKSNAP[x.id]; if (c && Date.now() - c.at < 180000) continue;
    try { const r = await FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: x.id }); if (r.ok) { DOCKSNAP[x.id] = { S: JSON.parse(r.snap), at: Date.now() }; got++; } } catch (e) {} }
  if (got && atHelm() && UI.deck) renderMain(); }
function guestTap(pid) { const L = homeGuests().concat(visitGuests(), helmGuestsOnDeck()); const g = L.find(x => 'g:' + x.id === pid); if (g) { const t = g.name + (g.leave ? ', on shore leave from the ' : ', visiting from the ') + g.ship + '.'; toast(t); announce(t); return true; } return false; }
function seedAlongView() {   // v0.162: the seed ship riding alongside, drawn as it's really built, off our side
  const h = UI.hull; if (!h || !h.setAlong) return; const id = window.SIM === HOME && HOME.S.seedYard && HOME.S.seedYard.alongside, X = id && stationEngine(id);
  if (!X) { if (h.hasAlong()) { h.setAlong(null); UI.alongK = null; } return; }
  const k = id + '|' + JSON.stringify([X.S.decks.map(d => d.hull.join('')), (X.S.parts || []).map(p => [p.part, p.deck, p.x, p.y, p.face]), (X.S.rooms || []).map(r => [r.type, r.built]), X.S.paint]);
  if (UI.alongK === k && UI.alongH === h && h.hasAlong()) return; UI.alongK = k; UI.alongH = h; h.setAlong(X.S, D, HOME.S); }
async function dockGuest() {   // the docked friend's real ship alongside ours in the exterior view
  if (window.SIM !== HOME) return;
  const d = HOME.S.fh && HOME.S.fh.dock, h = UI.hull; if (!h || !h.setGuest) return;
  if (!d) { if (UI.dockG) { UI.dockG = null; h.setGuest(null); } return; }
  const others = d.station ? dockedHere(d.fid).filter(x => !x.own) : [], okey = others.map(x => x.id).join();
  if (UI.dockG && UI.dockG.fid === d.fid && UI.dockG.hull === h && UI.dockG.okey === okey) return;
  UI.dockG = { fid: d.fid, hull: h, okey };
  if (d.station) { try { const st = stationList().find(x => x.id === d.fid); if (!st) return; const E = engineFor(d.fid), GS = E ? E.S : JSON.parse(await stationData(st));   // v0.83: the station, as it's really built
      const list = []; for (const x of others) { try { const c = DOCKSNAP[x.id]; let XS; if (c && Date.now() - c.at < 180000) XS = c.S; else { const r = await FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: x.id }); if (!r.ok) throw new Error(r.error); XS = JSON.parse(r.snap); DOCKSNAP[x.id] = { S: XS, at: Date.now() }; } list.push({ id: x.id, S: XS }); } catch (e) { console.warn('ship docked beside us:', e); } }   // v0.98.3: everyone else docked there too
      if (UI.hull !== h || !HOME.S.fh.dock) return; h.setGuest(GS, D, HOME.S, { collar: false, others: list }); } catch (e) { console.warn('docked station view:', e); } return; }
  try { const r = await FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: d.fid }); if (!r.ok) throw new Error(r.error); const X = await FLEET.sandbox(); X.setData(D); X.load(JSON.parse(r.snap));
    if (UI.hull !== h || !HOME.S.fh.dock) return; h.setGuest(X.S, D, HOME.S, { collar: HOME.S.rooms.some(q => q.type === 'docking_bay') && X.S.rooms.some(q => q.type === 'docking_bay') }); }
  catch (e) { console.warn('docked ship view:', e); }
}
/* v0.83: at a station's helm, the ships docked there sit at its ports in the exterior view, as they're really built */
const DOCKSNAP = {};
function dockedHere(id) {   // who's docked at this station: fleet ships (by their check-in) and our own ship
  const F = HOME.S.fh || {}, out = [];
  if (F.dock && F.dock.fid === id) out.push({ id: 'home', name: HOME.bareShip(HOME.S.shipName), own: true });
  for (const m of F.members || []) if (m.status === 'active' && m.id !== F.id && m.info && m.info.dock && m.info.dock.with === id) out.push({ id: m.id, name: HOME.bareShip(m.ship) });
  return out.slice(0, 6).map((x, i) => Object.assign(x, { port: i }));
}
async function helmGuests() {
  if (!atHelm() || !UI.hull || !UI.hull.setGuests) return; const h = UI.hull, L = dockedHere(STA.id), key = L.map(x => x.id).join();
  if (UI.helmG && UI.helmG.key === key && UI.helmG.hull === h) return; UI.helmG = { key, hull: h };
  const list = [];
  for (const x of L) { try { let GS;
      if (x.own) GS = HOME.S;
      else { const c = DOCKSNAP[x.id]; if (c && Date.now() - c.at < 180000) GS = c.S; else { const r = await FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: x.id }); if (!r.ok) throw new Error(r.error); GS = JSON.parse(r.snap); DOCKSNAP[x.id] = { S: GS, at: Date.now() }; } }
      list.push({ id: x.id, S: GS, port: x.port }); } catch (e) { console.warn('docked ship at station:', e); } }
  if (UI.hull !== h || !atHelm()) return; h.setGuests(list, D, S);
}
function dockedListHTML() { if (!atHelm()) return ''; const L = dockedHere(STA.id), P = ['east', 'south-east', 'south-west', 'west', 'north-west', 'north-east'];
  return `<p style="font-size:.88rem;margin:6px 0" id="dockedhere">🔗 Docked here: ${L.length ? L.map(x => 'the ' + esc(x.name) + ' (' + P[x.port] + ' port)').join(', ') : 'no ships right now'}.</p>`; }
async function goAboard(fid) {
  const stn = stationList().find(x => x.id === fid); if (stn) { await openStationVisit(stn); const v = UI.visit; if (!v) return; const rm = v.X.S.rooms.find(r => r.type === 'eva_airlock'); v.view = 'deck'; v.deck = rm ? (rm.deck || 0) : 0; v.fp = true; renderVisit(); return; }
  await openShipVisit(fid); const v = UI.visit; if (!v || v.fid !== fid) return;
  const rm = v.X.S.rooms.find(r => r.type === 'docking_bay') || v.X.S.rooms.find(r => r.type === 'eva_airlock'); v.view = 'deck'; v.deck = rm ? (rm.deck || 0) : 0; v.fp = true; renderVisit();
  announce('You crossed the airlock onto the ' + v.name + '. Use the buttons to step and turn.');
}
function openFleetLeave() {
  const d = HOME.S.fh.dock, K = D.fleet.dock, crew = HOME.working().filter(p => !p.isCaptain && p.state === 'active'), pick = [];
  const o = { key: 'fleetleave', people: crew, picked: pick, max: K.leaveMax, cols: personCols(), sortDefault: 'morale', sortDir: -1, teamLabel: 'Going', empty: 'Nobody is free.' };
  openSheet(`<h2>Shore leave aboard the ${esc(d.ship)}</h2><p>Up to ${K.leaveMax} crew cross the airlock for ${K.leaveDays} days: a change of scene, other people, rooms we don't have. They come back happier.</p>
    <div id="flvbody"></div>
    <p id="slmsg" role="status" class="muted"></p><div class="row"><button class="btn primary" id="slgo">Send them</button><button class="btn" id="slno">Cancel</button></div>`, sh => {
    const drawL = () => { o.picked = pick; sh.querySelector('#flvbody').innerHTML = pkReg(o); }; o.onPick = (ids, id) => { pick.length = 0; pick.push(...ids); drawL(); if (id) focusSel(`[data-pk="fleetleave:${id}"]`); }; o.redraw = drawL; drawL();
    sh.querySelector('#slno').onclick = () => closeSheet();
    sh.querySelector('#slgo').onclick = () => { const ids = pick.slice(), e = HOME.fleetShoreLeave(ids); if (e) { sh.querySelector('#slmsg').textContent = e; AUDIO.play('error'); return; } AUDIO.play('confirm'); closeSheet(); renderAll(); };
  });
}
function fleetRoller(F) {   // v0.69: one ship per system rolls the events; the one that's been there longest
  const here = F.hereId; F.roller = null; if (!here) { HOME.fleetEvFollow(null); return; }
  const now = Date.now(), cand = [{ id: F.id, since: F.hereSince || now }];
  for (const m of F.members || []) { if (m.id === F.id || m.status !== 'active' || now - (m.seen || 0) > 180000) continue; const L = (m.info || {}).loc;
    if (!L || L.to || !L.since || HOME.lidOf(String(L.s)) !== here) continue; cand.push({ id: m.id, since: +L.since, m }); }
  cand.sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1)); const top = cand[0];
  if (top.id === F.id) { HOME.fleetEvFollow(null); if (cand.length > 1) F.roller = F.id; return; }
  HOME.fleetEvFollow({ fid: top.id, sys: here }); F.roller = top.id;
  for (const e of (top.m.info.ev || [])) {
    if (!e || HOME.lidOf(String(e.sys)) !== here || !(e.rt > now - 600000) || e.rt < (F.hereSince || 0) - 60000) continue;
    if (HOME.fleetEventIn(Object.assign({ from: top.id }, e), top.m.ship)) { toast('📡 Incoming, shared with the ' + HOME.bareShip(top.m.ship) + ': we’re in the same system.', 6000); AUDIO.play('klaxon'); }
  }
}
async function fleetReplay(fid, uid) {
  const m = (HOME.S.fh.members || []).find(x => x.id === fid), e = m && ((m.info || {}).hz || []).find(x => String(x.uid) === String(uid)); if (!e) return toast('That replay isn’t available any more.');
  await openShipVisit(fid); const v = UI.visit; if (!v || v.fid !== fid) return;
  const K = HOME.evKind(e.kind) || { label: e.kind, icon: '' }, calmNow = UI.settings.calm || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const host = $('#visit'), cap = document.createElement('div'); cap.id = 'vcap'; cap.className = 'card'; cap.setAttribute('role', 'status'); cap.setAttribute('aria-live', 'polite'); cap.style.margin = '8px 0';
  cap.innerHTML = `<strong>▶ Replay: ${esc((K.icon ? K.icon + ' ' : '') + K.label)}</strong><ul class="plain" id="vcapl" style="margin:4px 0 0"></ul>`;
  const anchor = host.querySelector('#vhost'); anchor.parentNode.insertBefore(cap, anchor.nextSibling);
  if (!calmNow && UI.vhull && UI.vhull.playEvent) { try { UI.vhull.playEvent(Object.assign({ kind: e.kind }, e.fx || {})); } catch (err) { console.warn('replay:', err); } }
  AUDIO.play(['meteor_shower', 'raiders', 'attack_witnessed', 'solar_flare', 'ion_cloud'].includes(e.kind) ? 'klaxon' : 'confirm');
  const ul = cap.querySelector('#vcapl'); (e.lines || []).forEach((t, i) => setTimeout(() => { if (ul.isConnected) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); } }, calmNow ? 0 : 900 + i * 1400));
}
function fleetWatch() { if (fleetLive() && !FST.busy && Date.now() >= FST.next && !document.hidden) fleetSync(); else if (fleetLive()) { const st = $('#flstat'); if (st) st.textContent = fleetStatusText(); } }
function fleetStatusText() { return FST.busy ? 'Checking in…' : FST.err ? 'Can’t reach the hub: ' + FST.err + ' Trying again soon.' : FST.ok ? 'Last check ' + agoText(FST.ok) + '.' : 'Not checked yet.'; }
function fleetRefresh(changed) {
  const st = $('#flstat'); if (st) st.textContent = fleetStatusText();
  const onComms = UI.tab === 'missions' && UI.spaceSeg === 'comms';
  if ((!changed && !onComms) || UI.sheet) return;
  const a = document.activeElement, typing = a && $('#main') && $('#main').contains(a) && (a.tagName === 'SELECT' || (/INPUT|TEXTAREA/.test(a.tagName) && a.value));
  if (typing) return;
  const keep = a && a.id && $('#main') && $('#main').contains(a) ? '#' + a.id : null;
  if ((UI.tab === 'missions' && UI.spaceSeg === 'comms') || (UI.tab === 'log' && UI.logSeg === 'paper' && UI.galeFleet)) { renderMain(); if (keep && $(keep)) $(keep).focus(); }
  else if (UI.tab === 'missions' && changed === 'mail') renderMain();
}
async function fleetSendGift(to, gift, col, prepaid) {
  const mid = newMid(), why = HOME.fleetHold(mid, 'gift', prepaid ? Object.assign({}, gift, { prepaid: true }) : gift, to); if (why) return why;
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to, kind: 'gift', mid, note: col ? '📦 freight for ' + col.n : undefined, payload: JSON.stringify(Object.assign({ v: 1, ship: HOME.S.shipName, gift }, col ? { col } : {})) }); if (!r.ok) throw new Error(r.error); }
  catch (e) { HOME.fleetResolve(mid, 'failed'); return 'Not sent: ' + (e.message || e); }
  return '';
}
async function fleetSendCrew(pid, to) {   // v0.80: pid may be a list (several people in one shipment)
  const pids = [].concat(pid), why0 = HOME.fleetCanTransfer(pids[0], to) || HOME.fleetCanSend(pids); if (why0) return why0;
  const pk = HOME.fleetPackCrew(pids.length > 1 ? pids : pids[0]), payload = JSON.stringify(pk.payload);
  if (payload.length > 44000) return 'Their records are too big to send in one go. Send fewer people at a time.';
  const mid = newMid(), why = HOME.fleetHold(mid, 'crew', { lead: pids[0], ids: pk.ids, label: pk.label }, to); if (why) return why;
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to, kind: 'crew', mid, payload, note: pk.label }); if (!r.ok) throw new Error(r.error); }
  catch (e) { HOME.fleetResolve(mid, 'failed'); return 'Not sent: ' + (e.message || e); }
  return '';
}
/* v0.71: trades */
async function fleetSendTrade(to, give, want, route, col, prepaid) {
  const mid = newMid(), why = HOME.fleetHold(mid, 'trade', { give, want, route: route || null, prepaid: !!prepaid }, to); if (why) return why;
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to, kind: 'gift', mid, note: '⚖ trade offer, ' + HOME.giftText(give) + ' for ' + HOME.giftText(want), payload: JSON.stringify(Object.assign({ v: 1, ship: HOME.S.shipName, gift: give, trade: { want, route: route || null } }, col ? { col } : {})) }); if (!r.ok) throw new Error(r.error); }
  catch (e) { HOME.fleetResolve(mid, 'failed'); return 'Not sent: ' + (e.message || e); }
  return '';
}
async function fleetTakeTrade(id, always) {
  const mail = HOME.S.fh.inbox.find(x => x.id === id); if (!mail) return 'Already handled.';
  const why = HOME.fleetTradeCheck(mail); if (why) return why;
  const pl = HOME.fleetParse(mail); let r; try { r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: id, accept: true }); } catch (e) { return e.message; }
  HOME.S.fh.inbox = HOME.S.fh.inbox.filter(x => x.id !== id); if (!r.ok) return r.error;
  const e = HOME.fleetAccept(Object.assign({}, mail, { payload: r.payload || mail.payload }), mail.fromName); if (e) return e;
  if (always && pl.trade.route) { HOME.S.fh.autoRoute = HOME.S.fh.autoRoute || {}; HOME.S.fh.autoRoute[pl.trade.route] = true; }
  const tc = pl.col ? HOME.colonyForMail(pl.col) : null; HOME.S.fh.unpaid = (HOME.S.fh.unpaid || []).concat([{ to: mail.from, toName: mail.fromName, want: Object.assign({}, pl.trade.want, tc ? { src: tc.id } : {}), pay: id }]); await fleetPayQueue(); return '';
}
async function fleetPayQueue() {   // our side of trades we took; retried each check-in until it goes through
  const F = HOME.S.fh, left = [];
  for (const u of F.unpaid || []) { const mid = newMid(), why = HOME.fleetHold(mid, 'gift', u.want, u.to); if (why) { left.push(u); continue; }
    try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: u.to, kind: 'gift', mid, note: '⚖ trade payment', payload: JSON.stringify({ v: 1, ship: HOME.S.shipName, gift: Object.assign({}, u.want, { src: undefined }), pay: u.pay }) }); if (!r.ok) throw new Error(r.error); }
    catch (e) { HOME.fleetResolve(mid, 'failed'); left.push(u); } }
  F.unpaid = left;
}
/* ---------- v0.79: the fleet jobs board ---------- */
async function jobSend(to, job, gift, note) { const mid = newMid(); const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to, kind: 'gift', mid, note: '📋 ' + note, payload: JSON.stringify({ v: 1, ship: HOME.S.shipName, gift: gift || null, job }) }); if (!r.ok) throw new Error(r.error); }
async function fleetJobsMail() {
  const L = (UI.jobMail || []).slice(); UI.jobMail = []; let did = 0;
  for (const x of L) { const pl = HOME.fleetParse(x), J = pl.job || {}, id = String(J.id || '');
    let r; try { r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: x.id, accept: true }); } catch (e) { continue; } if (!r || !r.ok) continue; did++;
    const g = pl.gift && HOME.giftShape(pl.gift) === '' ? pl.gift : null;
    try {
      if (J.act === 'take') { const why = HOME.jobTakeIn(id, x.from, x.fromName); await jobSend(x.from, { act: why ? 'refused' : 'taken', id, why }, null, why ? 'job turned down' : 'job taken'); }
      else if (J.act === 'done') { const o = HOME.jobDoneIn(id, x.from, x.fromName, g);
        if (o.ok) { await jobSend(x.from, { act: 'paid', id, text: o.text }, o.pay, 'job paid'); toast('📋 The ' + x.fromName + ' finished a job: ' + o.text + '.', 6000); }
        else await jobSend(x.from, { act: 'refused', id, why: o.why }, g, 'job turned down'); }
      else { const F = HOME.S.fh;
        if (g) HOME.fleetAccept({ kind: 'gift', payload: JSON.stringify({ v: 1, gift: g }) }, x.fromName);
        if (J.act === 'taken') { HOME.jobTakenMark(x.from, id, 'yours'); toast('📋 The ' + x.fromName + ' says the job is yours.', 5000); }
        else if (J.act === 'refused') { HOME.jobTakenMark(x.from, id, null); HOME.jobNote('📋 The ' + x.fromName + ' turned the job down: ' + String(J.why || '').slice(0, 120) + (g ? ' What we delivered came back.' : ''), 'warn'); toast('📋 Job turned down by the ' + x.fromName + '.', 5000); }
        else if (J.act === 'paid') { HOME.jobTakenMark(x.from, id, null); F.jobsDone = (F.jobsDone || 0) + 1; toast('📋 Paid by the ' + x.fromName + (g ? ': ' + HOME.giftText(g) : '') + '.', 6000); AUDIO.play('confirm'); } }
    } catch (e) { console.warn('job reply:', e); } }
  if (did) fleetRefresh('mail');
}
function FDKON() { return !!(D.fleet && D.fleet.dock) && HOME.S.cfg.switches.fleet !== false; }
function jobsCard() {
  const F = HOME.S.fh, mine = HOME.jobsOf().filter(j => j.status === 'open' || j.status === 'taken').length;
  const theirs = (F.members || []).filter(m => m.status === 'active' && m.id !== F.id).reduce((a, m) => a + (((m.info || {}).jobs) || []).length, 0);
  return `<section class="card" id="jobscard"><h3 style="margin:0 0 4px">📋 Fleet jobs board</h3><p style="margin:0 0 6px;font-size:.88rem">${theirs} job${theirs === 1 ? '' : 's'} from other captains · ${mine} of yours posted${F.jobsDone ? ' · ' + F.jobsDone + ' done for others' : ''}.</p><button class="btn small" id="jobopen">Open the board</button></section>`;
}
function openJobs(msg) {
  const F = HOME.S.fh, H = HOME, G = D.fleet.gifts, JK = D.fleet.jobs;
  const others = (F.members || []).filter(m => m.status === 'active' && m.id !== F.id).flatMap(m => (((m.info || {}).jobs) || []).filter(j => j && j.id && JK.kinds[j.kind]).map(j => ({ m, j })));
  const sysOpts = (H.S.map.systems || []).filter(q => q.id !== D.cluster.home.id && (H.S.map.visited.includes(q.id) || q.br || (q.known))).slice(0, 200);
  const row = ({ m, j }) => { const st = (F.taken || {})[m.id + ':' + j.id], me = j.taker === F.id, why = H.jobCanHandIn(j);
    const state = j.status === 'taken' ? (me ? 'yours' : 'taken by the ' + esc(j.takerName || 'another ship')) : st === 'asked' ? 'asked; waiting for their game' : 'open';
    return `<li style="display:block"><div><strong>${esc(H.jobText(Object.assign({}, j, { ship: m.ship })))}</strong></div><div class="muted" style="font-size:.85rem">posted by the ${esc(m.ship)} · reward ${esc(H.giftText(j.pay))}${j.by === 'allowance' ? ' (fleet allowance)' : ''} · ${state}${st === 'handed' ? ' · handed in; waiting for their game' : ''}</div>
      <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap">${j.status === 'open' && !st ? `<button class="btn small" data-jtake="${esc(m.id)}|${esc(j.id)}">Take it</button>` : ''}${(j.status === 'open' || me) && st !== 'handed' ? `<button class="btn small primary" data-jdone="${esc(m.id)}|${esc(j.id)}"${why ? ' aria-disabled="true"' : ''}>Hand it in</button>` : ''}</div>${why && st !== 'handed' ? `<div class="muted" style="font-size:.82rem">To hand in: ${esc(why)}</div>` : ''}</li>`; };
  const mine = H.jobsOf().filter(j => j.status === 'open' || j.status === 'taken');
  openSheet(`<h2>📋 Fleet jobs board</h2><p style="font-size:.88rem;margin:0 0 6px">Post jobs for other captains, or do theirs for a reward. Their game checks the work and pays when it next checks in.</p>${msg ? `<p role="status" style="font-size:.9rem">${esc(msg)}</p>` : ''}
    <h3 style="margin:8px 0 4px">From other captains</h3><ul class="plain" id="jobtheirs">${others.map(row).join('') || '<li class="muted">No jobs posted yet.</li>'}</ul>
    <h3 style="margin:10px 0 4px">Yours on the board</h3><ul class="plain" id="jobmine">${mine.map(j => `<li><span>${esc(H.jobText(j))} <span class="muted" style="font-size:.85rem">· reward ${esc(H.giftText(j.pay))} · ${j.status === 'taken' ? 'taken by the ' + esc(j.takerName) : 'open'}</span></span><button class="btn small" data-jcancel="${esc(j.id)}">Cancel</button></li>`).join('') || '<li class="muted">None.</li>'}</ul>
    <details${mine.length ? '' : ' open'}><summary>Post a job</summary>
      <label class="field"><span>Job</span><select id="jkind">${Object.entries(JK.kinds).map(([k, v]) => `<option value="${k}">${v.icon} ${esc(v.label)}</option>`).join('')}</select></label>
      <div id="jdel"><label class="field"><span>Supply wanted</span><select id="jres">${G.res.map(r => `<option value="${r}">${esc(H.resLabel(r))}</option>`).join('')}</select></label><label class="field"><span>How many</span><input id="jn" type="number" min="1" step="1" value="200"></label></div>
      <div id="jsysw" hidden><label class="field"><span>Where</span><select id="jsys">${sysOpts.map(q => `<option value="${esc(q.id)}">${esc(q.name)}${q.br ? ' (the ' + esc(q.brName || 'friend') + '’s galaxy)' : ''}</option>`).join('')}</select></label></div>
      <label class="field"><span>Reward</span><select id="jpr">${G.res.map(r => `<option value="${r}">${esc(H.resLabel(r))} (we have ${Math.floor(H.S.res[r] || 0)})</option>`).join('')}</select></label>
      <label class="field"><span>How many</span><input id="jpn" type="number" min="1" step="1" value="100"></label>
      <label class="field"><span>Paid from</span><select id="jby"><option value="escrow">Our stores (held back now, returned if cancelled)</option><option value="allowance">Fleet allowance (${H.jobAllowLeft()} left this week)</option></select></label>
      <p id="jmsg" role="status" class="muted"></p><button class="btn primary" id="jpost">Post it</button></details>`, sh => {
    const kind = sh.querySelector('#jkind'), sync = () => { const k = kind.value; sh.querySelector('#jdel').hidden = k !== 'deliver'; sh.querySelector('#jsysw').hidden = k === 'deliver'; }; kind.onchange = sync; sync();
    sh.querySelector('#jpost').onclick = () => { const e = H.jobPost({ kind: kind.value, res: sh.querySelector('#jres').value, n: sh.querySelector('#jn').value, sys: sh.querySelector('#jsys').value, payRes: sh.querySelector('#jpr').value, payN: sh.querySelector('#jpn').value, by: sh.querySelector('#jby').value });
      if (e) { AUDIO.play('error'); sh.querySelector('#jmsg').textContent = e; return; } AUDIO.play('confirm'); FST.next = 0; fleetSync(); openJobs('Posted. It shows on the board at your next check-in.'); };
    sh.querySelectorAll('[data-jcancel]').forEach(b => b.onclick = () => { const e = H.jobCancel(b.dataset.jcancel); AUDIO.play(e ? 'error' : 'click'); openJobs(e || 'Taken off the board.'); });
    const find = v => { const [mid, jid] = v.split('|'); return others.find(o => o.m.id === mid && o.j.id === jid); };
    sh.querySelectorAll('[data-jtake]').forEach(b => b.onclick = async () => { const o = find(b.dataset.jtake); if (!o) return; b.disabled = true;
      try { await jobSend(o.m.id, { act: 'take', id: o.j.id }, null, 'taking a job'); H.jobTakenMark(o.m.id, o.j.id, 'asked'); AUDIO.play('confirm'); openJobs('Asked the ' + o.m.ship + '. Their game confirms when it checks in.'); } catch (e) { AUDIO.play('error'); openJobs('Not sent: ' + (e.message || e)); } });
    sh.querySelectorAll('[data-jdone]').forEach(b => b.onclick = async () => { const o = find(b.dataset.jdone); if (!o) return; const out = H.jobHandOut(o.j); if (out.why) { AUDIO.play('error'); return openJobs(out.why); } b.disabled = true;
      try { await jobSend(o.m.id, { act: 'done', id: o.j.id }, out.goods, 'handing in a job'); H.jobTakenMark(o.m.id, o.j.id, 'handed'); AUDIO.play('confirm'); openJobs('Handed in. The ' + o.m.ship + ' pays when their game checks in.'); renderAll(); }
      catch (e) { if (out.goods) H.putGift(out.goods); AUDIO.play('error'); openJobs('Not sent: ' + (e.message || e)); } });
  });
}
async function fleetAuto() {   // payments for our trades, and offers from routes we said to always accept
  const F = HOME.S.fh; let did = 0;
  for (const x of F.inbox.slice()) { const pl = HOME.fleetParse(x); if (!pl || x.kind !== 'gift') continue;
    if (pl.fromBank) { try { const r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: x.id, accept: true }); F.inbox = F.inbox.filter(y => y.id !== x.id); if (r.ok) { HOME.fleetAccept(Object.assign({}, x, { payload: r.payload || x.payload }), pl.fromBank + ' bank'); did++; } } catch (e) {} }
    else if (pl.pay && F.owed && F.owed[pl.pay]) { try { const r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: x.id, accept: true }); F.inbox = F.inbox.filter(y => y.id !== x.id); if (r.ok) { HOME.fleetTradePaid(Object.assign({}, x, { payload: r.payload || x.payload })); did++; } } catch (e) {} }
    else if (pl.trade && pl.trade.route && (F.autoRoute || {})[pl.trade.route] && HOME.fleetTradeCheck(x) === '') { if (!(await fleetTakeTrade(x.id, true))) did++; } }
  if ((F.unpaid || []).length) await fleetPayQueue();
  const now = Date.now();
  for (const rt of F.routes || []) { if (!rt.on || now < (rt.next || 0)) continue; rt.next = now + rt.every * 3600000;
    if (!(F.members || []).some(m => m.id === rt.to && m.status === 'active')) { rt.last = 'skipped: they’re not in the fleet'; continue; }
    if (Object.values(F.out).some(o => o.route === rt.id)) { rt.last = 'skipped: the last offer is still waiting'; continue; }
    const e = await fleetSendTrade(rt.to, rt.give, rt.want, rt.id); rt.last = e ? 'skipped: ' + e : 'offered ' + new Date().toLocaleString(); if (!e) did++; }
  if (did) fleetRefresh('mail');
}
function openTradeSheet(to, pre) {
  const G = D.fleet.gifts, eco = HOME.S.cfg.switches.economy !== false && D.economy && D.economy.on, cols = (HOME.S.colonies || []).filter(c => !c.indep);
  const earth = D.husbandry.earth, T0 = pre || {};
  const pick = (id, g, from) => { const k = (g || {}).kind || 'res'; return `<div class="row" style="gap:6px;flex-wrap:wrap"><select id="${id}k" aria-label="Kind">${[['res', 'Supplies'], ...(eco ? [['credits', 'Credits']] : []), ['embryos', 'Embryos'], ...(TRADEON() ? [['goods', 'Trade goods']] : [])].map(([v, l]) => `<option value="${v}"${k === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <select id="${id}w" aria-label="Which">${k === 'goods' ? Object.keys(D.commodities.goods).map(c => `<option value="${c}"${(g || {}).good === c ? ' selected' : ''}>${esc(D.commodities.goods[c].label)}${from && HOME.cargo()[c] ? ' (we have ' + HOME.cargo()[c] + ')' : ''}</option>`).join('') : k === 'embryos' ? earth.map(e => `<option value="${e.id}"${(g || {}).sp === e.id ? ' selected' : ''}>${esc(e.label)}</option>`).join('') : k === 'credits' ? '<option value="">credits</option>' : G.res.map(r => `<option value="${r}"${(g || {}).res === r ? ' selected' : ''}>${esc(HOME.resLabel(r))}</option>`).join('')}</select>
    <input id="${id}n" type="number" inputmode="numeric" min="1" step="1" value="${(g || {}).n || 10}" aria-label="How many" style="width:6em">
    ${from && k === 'res' && cols.length ? `<select id="${id}s" aria-label="From"><option value="">from the ship</option>${cols.map(c => `<option value="${esc(c.id)}"${(g || {}).src === c.id ? ' selected' : ''}>from ${esc(c.name)}</option>`).join('')}</select>` : ''}</div>`; };
  const read = (sh, id, from) => { const k = sh.querySelector('#' + id + 'k').value, w = sh.querySelector('#' + id + 'w').value, n = Math.floor(+sh.querySelector('#' + id + 'n').value), sv = sh.querySelector('#' + id + 's');
    const g = k === 'goods' ? { kind: 'goods', good: w, n } : k === 'res' ? { kind: 'res', res: w, n } : k === 'embryos' ? { kind: 'embryos', sp: w, n } : { kind: 'credits', n }; if (from && sv && sv.value) g.src = sv.value; return g; };
  const body = () => `<h3 style="margin:0 0 4px">We give</h3>${pick('tg', T0.give, true)}<h3 style="margin:10px 0 4px">We want</h3>${pick('tw', T0.want, false)}
    <label class="field" style="margin-top:10px"><span>How often</span><select id="trep"><option value="0">Just once</option><option value="1">Every hour (handy for testing)</option><option value="24">Every day</option><option value="72">Every 3 days</option><option value="168">Every week</option></select></label>
    <p class="muted" style="font-size:.82rem;margin:4px 0">Repeats run on real time (your clocks differ). What we give leaves our stores when the offer goes out and comes back if they turn it down.</p>
    <p id="tmsg" role="status" class="muted"></p><div class="row"><button class="btn primary" id="tsend">⚖ Offer the trade</button><button class="btn" id="tno">Cancel</button></div>`;
  const wire = sh => {
    ['tgk', 'twk', 'tgs'].forEach(i => { const e = sh.querySelector('#' + i); if (e) e.onchange = () => { T0.give = read(sh, 'tg', true); T0.want = read(sh, 'tw', false); sh.querySelector('#tbody').innerHTML = body(); wire(sh); }; });
    sh.querySelector('#tno').onclick = () => closeSheet();
    sh.querySelector('#tsend').onclick = async () => { const give = read(sh, 'tg', true), want = read(sh, 'tw', false), every = +sh.querySelector('#trep').value, msg = sh.querySelector('#tmsg');
      const pre1 = HOME.fleetGiftCheck(give, to) || HOME.giftShape(want); if (pre1) { msg.textContent = pre1; AUDIO.play('error'); return; }
      let route = null; if (every) { route = 'rt' + Date.now().toString(36); HOME.S.fh.routes = (HOME.S.fh.routes || []).concat([{ id: route, to, toName: shipName(to), give, want, every, next: Date.now() + every * 3600000, on: true, last: 'first offer sent' }]); }
      msg.textContent = 'Sending…'; const e = await fleetSendTrade(to, give, want, route); if (e) { msg.textContent = e; if (route) HOME.S.fh.routes = HOME.S.fh.routes.filter(r => r.id !== route); AUDIO.play('error'); return; }
      AUDIO.play('confirm'); closeSheet(); toast('Trade offered to the ' + shipName(to) + (route ? ', and it repeats.' : '.')); renderAll(); };
  };
  openSheet(`<h2>Trade with the ${esc(shipName(to))}</h2><div id="tbody">${body()}</div>`, wire);
}
async function fleetSendCrewStation(pid, st) {   // v0.73: move crew (and their family) to live aboard a station
  const pids = [].concat(pid), w0 = HOME.fleetCanSend(pids); if (w0) return w0;
  const pk = HOME.fleetPackCrew(pids.length > 1 ? pids : pids[0]), payload = JSON.stringify(pk.payload); if (payload.length > 44000) return 'Their records are too big to send in one go. Send fewer people at a time.';
  const mid = newMid(), why = HOME.fleetHoldStation(mid, { lead: pids[0], ids: pk.ids, label: pk.label }, st); if (why) return why;
  const E = (atHelm() && STA.id === st.id) ? STA.X : STA.keep[st.id] && STA.keep[st.id].X;
  if (E || st.local) { if (!E) { HOME.fleetResolve(mid, 'failed'); return 'Take the station’s helm once first.'; } const e = E.fleetAccept({ kind: 'crew', payload }, HOME.S.shipName); if (e) { HOME.fleetResolve(mid, 'failed'); return e; } E.stationNote('welcomed new residents from the ' + HOME.bareShip(HOME.S.shipName), 'the station'); HOME.fleetResolve(mid, 'claimed'); return ''; }
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'crew', mid, note: pk.label, payload }); if (!r.ok) throw new Error(r.error); }
  catch (e) { HOME.fleetResolve(mid, 'failed'); return 'Not sent: ' + (e.message || e); }
  return '';
}
async function fleetClaim(id, accept) {
  const mail = HOME.S.fh.inbox.find(x => x.id === id); if (!mail) return 'Already handled.';
  if (accept) { const why = HOME.fleetCheckIn(mail); if (why) return why; }
  let r; try { r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: id, accept }); } catch (e) { return e.message; }
  HOME.S.fh.inbox = HOME.S.fh.inbox.filter(x => x.id !== id);
  if (!r.ok) return r.error;
  if (!accept) return '';
  return HOME.fleetAccept(Object.assign({}, mail, { payload: r.payload || mail.payload }), mail.fromName);
}
async function fleetRecall(mid) {
  let r; try { r = await FLEET.call(fleetCfg(), { act: 'recall', ship: shipCard(), mid }); } catch (e) { return e.message; }
  if (r.ok) { HOME.fleetResolve(mid, 'recalled'); return ''; }
  if (['claimed', 'declined', 'returned'].includes(r.code)) HOME.fleetResolve(mid, r.code);
  return r.error;
}
async function fleetLeaveNow() { try { await FLEET.call(fleetCfg(), { act: 'leave', ship: shipCard() }); } catch (e) {} HOME.fleetLeave(); FST.ok = 0; }
/* v0.107: readable names for the admin switches (every switch shows, whatever the save's age) */
const SWITCH_LABELS = { fronts: 'Fronts: organisations that take the blame for our deeds (v0.165)', politics: 'Politics: council seats, lobbying, owned officials and laws (v0.172)', interdiction: 'Interdiction: being pulled out of transit by hunters, patrols or raiders (v0.155)', investigators: 'Investigators: trails left by our deeds and the people who follow them (v0.151)', trade: 'Trade goods: markets, the cargo hold and prices (v0.139)', factions: 'Factions: who runs each place, your standing and renown (v0.138)', battleLimits: 'Battle limits: a few fights a day (turn off to test with no limit)', crewLeave: 'Crew asking to leave: now and then someone asks to retire or move on', retireesGo: 'Standing order: let retirees go without asking', deepFinds: 'Deep-space finds: debris, comets, derelicts and pods between the stars', stationWatch: 'Station watch: alerts from running stations wait for anyone’s answer', traffic: 'Traffic: passing ships', villages: 'Villages, outposts and trading posts', npcCrews: 'Other ships’ crews, raids and rescues', pull: 'Ships drawn to our docks, businesses and colonies', incidents: 'Incidents and bans', mingle2: 'Bar nights, parties and shared life events', hours: 'Opening hours', leases: 'Tenants and charters', intermingle: 'Visitors between ships', flightRaids: 'Raiders on supply runs and flights', newsMood: 'News affects mood', podDecay: 'Sleeper pods wear down', breakdowns: 'Breakdowns and repairs', needs: 'Crew needs', heat: 'Heat', life: 'Daily life (needs, friendships, moods)', volunteer: 'Volunteers asking to join', crime: 'Crime, cases and the brig', events: 'Hazards and events', council: 'The council', colonies: 'Colonies', economy: 'Economy and money', challenges: 'Challenges', fleet: 'Fleet Hub (play with friends)', sandbox: 'Sandbox (admin tools for people)' };
/* v0.104: Nearby ships — everyone you could hail in this system: your own craft, fleet ships, stations, civilians and traders, raiders */
const trafficOn = () => !!(D.traffic && S.cfg.switches.traffic !== false && SIM.trafficNow);   // v0.112: at a station's helm too
function trafficIcon(f) { const K = D.traffic.kinds[f.kind] || {}; return `<span class="lglyph" role="img" aria-label="${esc(K.label || f.kind)}" style="background:#14181c;color:${esc(K.color || '#ccc')};border-color:${esc(K.color || '#ccc')}">${K.icon || '●'}</span>`; }
function galeNearRow() {   // v0.162: our own ship, seen from a seed ship's or station's helm
  const nm = HOME.bareShip(HOME.S.shipName), ss = S.seedShip, me = atHelm() ? STA.id : null;
  const st = ss ? (ss.alongside ? '<span class="ok" style="font-size:.84rem">● we’re riding alongside</span>' : ss.founded ? '' : `<button class="btn small primary" data-seedrejoin="${esc(me || '')}">🔗 Come alongside</button>`) : '<span class="muted" style="font-size:.84rem">in the system</span>';
  return `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:5px 0"><span>🏠 <strong>The ${esc(nm)}</strong> <span class="muted" style="font-size:.84rem">our ship</span></span>${st}</li>`; }
function nearbyHTML() {
  if (!trafficOn() || !(SIM.locSys ? SIM.locSys() : !S.map.trip)) return trafficOn() ? `<section class="card" id="nearby"><h3 style="margin:0 0 4px">📻 Nearby ships</h3><p class="muted">Between the stars, nobody’s close enough to hail.</p></section>` : '';
  const here = SIM.locSys ? SIM.locSys() : S.map.here, T = SIM.trafficHere(), F = HOME.fleetState ? HOME.fleetState() : {}, myG = HOME.gidOf ? HOME.gidOf(here) : here;
  const craft = (S.fleet || []).filter(c => c.built && !(SIM.craftOut && SIM.craftOut(c))), fleetShips = (F.joined ? (F.members || []) : []).filter(m => m.id !== F.id && m.status === 'active' && m.info && m.info.loc && m.info.loc.s === myG), stations = F.joined ? stationList().filter(x => !x.local && x.sys && (x.sys === here || x.sys === myG)) : [];
  const civ = T.filter(f => f.kind !== 'raider'), raid = T.filter(f => f.kind === 'raider'); let n = 0;
  const row = f => { n++; const where = f.docked ? 'in port' : f.arriving ? 'arriving from ' + ((SIM_sys(f.from) || {}).name || 'elsewhere') : 'leaving for ' + ((SIM_sys(f.to) || {}).name || 'elsewhere');
    const kn = SIM.knownAboard ? SIM.knownAboard(f).filter(x => x.word !== 'acquaintance') : [];
    return `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:5px 0"><span>${trafficIcon(f)} <strong>${esc(f.name)}</strong>${kn.length ? ` <span class="ok" style="font-size:.84rem">★ ${esc(kn.slice(0, 2).map(x => x.npc.name.first + ' (' + x.crew.name.first + '’s ' + x.word + ')').join(', '))}${kn.length > 2 ? ' and more' : ''}</span>` : ''} <span class="muted" style="font-size:.84rem">${esc(D.traffic.kinds[f.kind].label)} · ${esc(f.kind === 'tenant' ? f.company : SIM.peopleName(f.pid))} · ${esc(where)}</span></span><button class="btn small" data-hail="${esc(f.id)}" aria-keyshortcuts="${n <= 9 ? n : ''}">📡 Hail${n <= 9 ? ' <span class="muted">(' + n + ')</span>' : ''}</button></li>`; };
  const group = (title, inner) => inner ? `<h4 style="margin:8px 0 2px;font-size:.92rem">${title}</h4><ul class="plain">${inner}</ul>` : '';
  return `<section class="card" id="nearby"><h3 style="margin:0 0 4px">📻 Nearby ships in ${esc((SIM_sys(here) || {}).name || 'this system')}</h3>
    ${window.SIM !== HOME && HOME.S && !HOME.S.map.trip && (HOME.S.map.here === here || HOME.S.map.here === myG) ? group('Our ship', galeNearRow()) : ''}
    ${group('Your craft', craft.map(c => `<li>${esc(c.name)} <span class="muted" style="font-size:.84rem">${esc(c.status || 'docked')}</span></li>`).join(''))}
    ${group('Fleet ships', fleetShips.map(m => `<li>🚀 ${esc(HOME.bareShip(m.ship))} <span class="muted" style="font-size:.84rem">${m.info.loc.p ? 'in orbit' : 'in the system'}</span></li>`).join(''))}
    ${group('Stations', stations.map(x => `<li>🛰 ${esc(x.name)}</li>`).join(''))}
    ${group('Civilians and traders', civ.map(row).join(''))}
    ${group('Raiders', raid.map(row).join(''))}
    ${group('Villages, outposts and trading posts', (SIM.knownVillages ? SIM.knownVillages(here) : []).map(v => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:5px 0"><span>${villageIcon(v)} <strong>${esc(v.name)}</strong> <span class="muted" style="font-size:.84rem">${esc(D.villages.kinds[v.kind].label)} · ${esc(SIM.peopleName(v.pid))} · ${esc((SIM.planetById(v.planet) || {}).name || '')}</span></span><button class="btn small" data-village="${esc(v.id)}">Open</button></li>`).join(''))}
    ${!T.length ? '<p class="muted" style="margin:4px 0">No other ships in the system right now. Traffic comes and goes through the day.</p>' : '<p class="muted" style="font-size:.82rem;margin:4px 0">Number keys 1–9 hail a ship from this list.</p>'}</section>`;
}
/* ---------- v0.138: factions. Powers wear a shape and a symbol, never colour alone; standings read as words with numbers. ---------- */
const FACON = () => !!(D.factions && S.cfg.switches.factions !== false && SIM.facWorld);
const SHAPES = { circle: '<circle cx="12" cy="12" r="10"/>', triangle: '<path d="M12 2 L22 21 L2 21 Z"/>', 'triangle-down': '<path d="M2 3 L22 3 L12 22 Z"/>', square: '<rect x="2.5" y="2.5" width="19" height="19" rx="2"/>', hexagon: '<path d="M12 1.5 L21.5 7 L21.5 17 L12 22.5 L2.5 17 L2.5 7 Z"/>', diamond: '<path d="M12 1.5 L22.5 12 L12 22.5 L1.5 12 Z"/>', octagon: '<path d="M8 1.5 H16 L22.5 8 V16 L16 22.5 H8 L1.5 16 V8 Z"/>', star: '<path d="M12 1.5 L14.8 8.6 L22.5 9 L16.5 14 L18.6 21.8 L12 17.4 L5.4 21.8 L7.5 14 L1.5 9 L9.2 8.6 Z"/>' };
function powerBadge(pid, name) {
  const P = D.factions.powers[pid]; if (!P) return '';
  return `<svg class="pbadge" viewBox="0 0 24 24" width="22" height="22" role="img" aria-label="${esc((name || P.label) + ': ' + P.symbol)}" style="vertical-align:middle;flex:none"><g fill="#14181c" stroke="${esc(P.color)}" stroke-width="1.6">${SHAPES[P.shape] || SHAPES.circle}</g><text x="12" y="16" text-anchor="middle" font-size="10" fill="${esc(P.color)}">${P.glyph}</text></svg>`;
}
function typeIcon(t) { const T = D.factions.types[t] || {}; return `<span role="img" aria-label="${esc(T.label || t)}">${T.icon || '◆'}</span>`; }
function facStandingHTML(n) { const w = SIM.standingWord(n); return `<span class="${n <= -20 ? 'bad' : n >= 20 ? 'ok' : 'muted'}"><span aria-hidden="true">${w.shape}</span> ${esc(w.label)} (${n > 0 ? '+' : ''}${n})</span>`; }
function factionRow(x, opt) {
  const f = x.f, pw = SIM.powerOf(f), o = opt || {};
  return `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:4px 0"><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${typeIcon(f.type)} <button class="linkish" data-faction="${esc(f.id)}"><strong>${esc(f.name)}</strong></button>${pw ? ' ' + powerBadge(f.power, pw.name) : ' <span class="muted" style="font-size:.82rem">independent</span>'}</span><span style="font-size:.84rem;text-align:right">${x.share != null ? 'holds ' + x.share + '% · ' : ''}<span class="muted">our standing:</span> ${facStandingHTML(SIM.facStanding(f.id))}</span></li>`;
}
function factionRows(sel) {   // the star map: who runs the selected system (the factions of places we've found)
  if (!FACON() || !SIM.chartLevel(sel)) return ''; const fs = SIM.factionsIn(sel.id).filter(x => SIM.factionKnown(x.f)); if (!fs.length) return '';
  tip('panel:sysfactions');
  return `<div style="margin:0 0 6px"><h4 style="margin:6px 0 2px;font-size:.9rem">Who runs it</h4><ul class="plain" style="font-size:.88rem;margin:0">${fs.map(x => factionRow(x)).join('')}</ul>${sel.id === D.cluster.home.id ? '<p class="muted" style="font-size:.82rem;margin:2px 0">Landfall is a safe harbour: no bounties count here and its councils never change hands.</p>' : ''}<p class="muted" style="font-size:.82rem;margin:2px 0">Your renown here: ${esc(SIM.renownWord(SIM.renownOf(sel.id)))} (${SIM.renownOf(sel.id)}).</p></div>`;
}
function viewFactions(m) {
  if (!FACON()) { m.innerHTML = '<section class="card"><h3>Factions</h3><p class="muted">Factions are switched off in Settings → Admin.</p></section>'; return; }
  tip('space:factions');
  const branches = SIM.fleetBranches ? SIM.fleetBranches() : [{ code: '', name: 'Our galaxy' }], br = UI.facBr != null && branches.some(b => b.code === UI.facBr) ? UI.facBr : (SIM.brOf(SIM_sys(S.map.here)) === '*' ? '' : SIM.brOf(SIM_sys(S.map.here)) || '');
  const pw = SIM.powersIn(br), sys = S.map.systems.filter(sy => (sy.br || '') === br && sy.id !== D.cluster.home.id), Q = S.fac || { log: [] };
  const knownPw = pw.filter(p => sys.some(sy => SIM.factionsIn(sy.id).some(x => x.f.power === p.id && SIM.factionKnown(x.f))));
  const rows = sys.map(sy => ({ sy, fs: SIM.factionsIn(sy.id).filter(x => SIM.factionKnown(x.f)) })).filter(r => r.fs.length);
  m.innerHTML = `<section class="card"><h3 style="margin:0 0 4px">Factions</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">Who runs the places we've found, and what they think of us. Trading, gifts and driving off raiders change your standing; allies of a faction in the same system hear about it too, and their rivals take it the other way. Standing stays in its own galaxy.</p>
    ${branches.length > 1 ? `<div class="pal" role="group" aria-label="Galaxy" style="margin:0 0 6px">${branches.map(b => `<button data-facbr="${esc(b.code)}" aria-pressed="${b.code === br}">${esc(b.name)}</button>`).join('')}</div>` : ''}</section>
   ${threatsHTML()}${heldHTML()}${frontsHTML()}${politicsHTML()}${investigatorsHTML()}${shadyStatusHTML()}${residentsHTML()}${companyHTML()}${holdingsHTML()}${wantedHTML()}${myJobsHTML()}
   <section class="card" id="facland"><h3 style="margin:0 0 4px">Landfall</h3><ul class="plain">${SIM.factionsIn(D.cluster.home.id).map(x => factionRow(x)).join('')}</ul></section>
   <section class="card" id="facpowers"><h3 style="margin:0 0 4px">Powers in this galaxy</h3>${knownPw.length ? `<ul class="plain">${knownPw.map(p => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:5px 0"><span style="display:flex;gap:6px;align-items:center">${powerBadge(p.id, p.name)} <span><strong>${esc(p.name)}</strong><br><span class="muted" style="font-size:.82rem">${esc(p.P.label)} · ${esc(p.rank)} · ${p.share}% of the galaxy · ${p.systems} system${p.systems === 1 ? '' : 's'}</span></span></span><span style="font-size:.84rem;text-align:right"><span class="muted">our standing:</span> ${facStandingHTML(SIM.powerStanding(br, p.id))}</span></li>`).join('')}</ul>` : '<p class="muted" style="margin:0">None found yet. Find villages, outposts and trading posts to learn who they answer to.</p>'}</section>
   ${engineersHTML(br)}
   <section class="card" id="facsys"><h3 style="margin:0 0 4px">By system</h3>${rows.length ? rows.map(r => `<h4 style="margin:8px 0 2px;font-size:.92rem"><button class="linkish slink" data-sys="${esc(r.sy.id)}">${esc(r.sy.name)}</button> <span class="muted" style="font-weight:400;font-size:.82rem">· renown: ${esc(SIM.renownWord(SIM.renownOf(r.sy.id)))}</span></h4><ul class="plain" style="font-size:.88rem">${r.fs.map(x => factionRow(x)).join('')}</ul>`).join('') : '<p class="muted" style="margin:0">No factions found in this galaxy yet.</p>'}</section>
   ${(Q.log || []).length ? `<section class="card"><h3 style="margin:0 0 4px">Recent standing changes</h3><ul class="plain" style="font-size:.86rem">${Q.log.slice(0, 10).map(e => `<li>${esc(e.text)}</li>`).join('')}</ul></section>` : ''}`;
  m.querySelectorAll('[data-facbr]').forEach(b => b.onclick = () => { UI.facBr = b.dataset.facbr; renderMain(); });
}
function openFaction(fid) {
  const f = SIM.factionById(fid); if (!f) return; tip('panel:faction'); const T = D.factions.types[f.type] || {}, pw = SIM.powerOf(f), P = pw && pw.P, sy = SIM_sys(f.sys) || {}, g = SIM.galaxyOf(f.sys);
  const name = id => g && g.powers[id] ? g.powers[id].name + ' (' + D.factions.powers[id].label + ')' : null;
  const places = f.fixed ? [] : SIM.factionsAt(f.place);
  openSheet(`<h2>${typeIcon(f.type)} ${esc(f.name)}</h2><p class="muted" style="margin:0 0 6px">${esc(T.label || f.type)}${f.placeName ? ' · ' + esc(f.placeName) : ''} · ${esc(sy.name || '')} · ${esc(SIM.factionRank(f))}</p>
    <p style="margin:0 0 6px">Your standing: ${facStandingHTML(SIM.facStanding(f.id))}</p>
    ${f.about ? `<p style="margin:0 0 6px">${esc(f.about)}</p>` : ''}
    <p style="margin:0 0 6px;font-size:.9rem"><strong>Tends to:</strong> ${esc(T.tends || '')}.</p>
    ${places.length ? `<p style="margin:0 0 6px;font-size:.9rem">Holds ${places.find(x => x.f.id === f.id) ? places.find(x => x.f.id === f.id).share : 0}% of ${esc(f.placeName)}. ${places.filter(x => x.f.id !== f.id).length ? 'Shares it with ' + places.filter(x => x.f.id !== f.id).map(x => esc(x.f.name) + ' (' + x.share + '%)').join(', ') + '.' : ''}</p>` : ''}
    ${P ? `<div class="card" style="padding:8px;margin:0 0 6px"><p style="margin:0 0 4px;display:flex;gap:6px;align-items:center">${powerBadge(f.power, pw.name)} <span>Answers to <strong>${esc(pw.name)}</strong> (${esc(P.label)})</span></p><p style="margin:0 0 4px;font-size:.88rem">${esc(P.identity)} Values: ${esc(P.values)}. Hates: ${esc(P.hates)}.</p>
      <p style="margin:0;font-size:.86rem">Friends: ${esc((P.allies || []).map(name).filter(Boolean).join(', ') || 'none here')}. Rivals: ${esc((P.rivals || []).map(name).filter(Boolean).join(', ') || 'none here')}.</p></div>` : `<p class="muted" style="margin:0 0 6px;font-size:.88rem">Independent: answers to no Power.</p>`}
    <div class="row"><button class="btn small" id="facclose">Close</button></div>`);
  $('#facclose').onclick = () => closeSheet();
}
/* ---------- v0.139: markets and the cargo hold ---------- */
const TRADEON = () => !!(D.commodities && S.cfg.switches.trade !== false && SIM.marketOf);
function goodTag(G) { const g = D.commodities.groups[G.group] || {}; return `<span class="lglyph" role="img" aria-label="${esc(g.label || G.group)}" style="background:#14181c;border-color:#556;color:#cde">${g.shape || '●'}</span>`; }
function stateTag(st) { const T = D.commodities.states[st]; return T ? `<span class="warn"><span aria-hidden="true">${T.shape}</span> ${esc(T.label)}</span>` : ''; }
function trendTag(r) {   // against the galaxy average and the last few hours, in words as well as arrows
  if (r.vsAvg == null) return ''; const d = r.dir === 'up' ? '<span class="warn">▲ rising ' + r.trend + '%</span>' : r.dir === 'down' ? '<span class="muted">▼ falling ' + Math.abs(r.trend) + '%</span>' : '<span class="muted">▶ steady</span>';
  return `<span style="font-size:.82rem">(${r.vsAvg > 0 ? '+' : ''}${r.vsAvg}% vs average · ${d})</span>`;
}
function openMarket(vid) {
  tip('panel:market'); const draw = (msg) => {
    const m = SIM.marketInfo ? SIM.marketInfo(vid) : SIM.marketOf(vid); if (!m) return; const v = m.v, why = SIM.tradeWhy(vid), C = SIM.cargo(), used = SIM.cargoUsed(), cap = SIM.cargoCap(), cash = Math.floor(SIM.econ ? SIM.econ().treasury : 0);
    const eco = m.eco.map(e => { const E = D.commodities.economies[e] || {}; return `<span aria-hidden="true">${E.icon || ''}</span> ${esc(E.label || e)}`; }).join(' and ');
    const sells = m.rows.filter(r => r.made && (!r.banned || r.under)), wants = m.rows.filter(r => r.wanted && !r.G.rare && r.canSell), mine = Object.keys(C).map(g => m.rows.find(r => r.good === g)).filter(Boolean);
    const li = (r, inner) => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:4px 0;flex-wrap:wrap"><span>${goodTag(r.G)} <strong>${esc(r.G.label)}</strong>${r.under ? ' <span class="warn" style="font-size:.82rem">under the counter</span>' : ''}${r.banned && !r.under ? ' <span class="bad" style="font-size:.82rem">banned here</span>' : ''}</span>${inner}</li>`;
    openSheet(`<h2>🏪 Market: ${esc(v.name)}</h2><p class="muted" style="margin:0 0 4px">${v.ship ? 'A passing trader: goods from a ' + eco.toLowerCase() + ' port, a little dearer, and nothing banned' : eco + ' economy'}${m.state ? ' · ' + stateTag(m.state) : ''}</p>
      ${m.state ? `<p style="margin:0 0 6px;font-size:.9rem">“${esc(D.commodities.states[m.state].line)}”</p>` : ''}
      <p style="margin:0 0 6px;font-size:.9rem">📦 Hold: ${used} of ${cap} · treasury ${CR(cash)}</p>${(() => { const sm = SIM.standingMul ? SIM.standingMul(v) : { buy: 1 }; return sm.buy !== 1 ? `<p style="margin:0 0 6px;font-size:.88rem">${sm.buy < 1 ? 'They like us: we pay ' + Math.round((1 - sm.buy) * 100) + '% less and get ' + Math.round((sm.sell - 1) * 100) + '% more.' : 'They don’t like us: we pay ' + Math.round((sm.buy - 1) * 100) + '% more and get ' + Math.round((1 - sm.sell) * 100) + '% less.'}</p>` : ''; })()}${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}${why ? `<p class="muted">${esc(why)}</p>` : ''}
      <h4 style="margin:8px 0 2px">They sell</h4>${sells.length ? `<ul class="plain">${sells.map(r => li(r, `<span style="font-size:.88rem">${CR(r.buy)} each ${trendTag(r)} · ${r.stock} left <button class="btn small" data-mbuy="${r.good}" data-n="1"${why || !r.stock ? ' disabled' : ''}>Buy 1</button> <button class="btn small" data-mbuy="${r.good}" data-n="5"${why || r.stock < 5 ? ' disabled' : ''}>Buy 5</button></span>`)).join('')}</ul>` : '<p class="muted">Nothing for sale here right now.</p>'}
      <h4 style="margin:8px 0 2px">Your cargo</h4>${mine.length ? `<ul class="plain">${mine.map(r => li(r, `<span style="font-size:.88rem">${C[r.good]} aboard · ${r.canSell ? CR(r.sell) + ' each ' + trendTag(r) : 'no buyers'}${r.paid != null ? ' · paid ' + CR(r.paid) + (r.canSell ? ` (<span class="${r.sell >= r.paid ? 'ok' : 'bad'}">${r.sell >= r.paid ? '+' : ''}${CR((r.sell - r.paid) * C[r.good])}</span> if sold here)` : '') : ''}${r.best ? ` · best we know: ${CR(r.best.price)} at ${esc(r.best.name)}, <button class="linkish slink" data-sys="${esc(r.best.sys)}">${esc((SIM_sys(r.best.sys) || {}).name || '')}</button>` : ''} ${r.canSell ? `<button class="btn small" data-msell="${r.good}" data-n="1"${why ? ' disabled' : ''}>Sell 1</button> <button class="btn small" data-msell="${r.good}" data-n="${C[r.good]}"${why ? ' disabled' : ''}>Sell all</button>` : ''}</span>`)).join('')}</ul>` : '<p class="muted">The hold is empty.</p>'}
      <h4 style="margin:8px 0 2px">They pay well for</h4><p style="font-size:.88rem;margin:0">${wants.map(r => `${goodTag(r.G)} ${esc(r.G.label)} (${CR(r.sell)}${r.vsAvg ? ', ' + (r.vsAvg > 0 ? '+' : '') + r.vsAvg + '% on average' : ''})`).join(', ') || 'Nothing in particular.'}</p>
      <p class="muted" style="font-size:.82rem">A place sells what it makes cheaply and pays well for what it needs. Prices drift every hour and with the place's mood; selling a lot here lowers the price for a few days. Rare goods are worth more the farther you carry them.</p>
      <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn primary" id="mx">Close</button></div>`, sh => {
      sh.querySelector('#mx').onclick = () => { closeSheet(); renderMain(); };
      sh.querySelectorAll('[data-mbuy],[data-msell]').forEach(b => b.onclick = () => { const e = b.dataset.mbuy ? SIM.buyGood(vid, b.dataset.mbuy, +b.dataset.n) : SIM.sellGood(vid, b.dataset.msell, +b.dataset.n); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); draw('Done.'); });
    }); };
  draw();
}
function cargoHTML() {   // Ship status: the hold, with what can go to stores or the galley
  if (!TRADEON()) return ''; const C = SIM.cargo(), ks = Object.keys(C), used = SIM.cargoUsed(), cap = SIM.cargoCap();
  return `<details id="cargobox" style="margin:4px 0"><summary style="cursor:pointer">📦 Cargo hold: <strong>${used} of ${cap}</strong>${used > cap && (S.fleet || []).some(q => SIM.craftOut(q)) ? ' <span class="muted">(craft carrying the rest of the hold are away)</span>' : ''}${ks.length ? ' · ' + ks.length + ' kind' + (ks.length > 1 ? 's' : '') : ' · empty'}</summary>
    ${ks.length ? `<ul class="plain" style="font-size:.88rem;margin:4px 0">${ks.map(g => { const G = D.commodities.goods[g]; return `<li style="display:flex;justify-content:space-between;gap:6px;align-items:center;margin:3px 0;flex-wrap:wrap"><span>${goodTag(G)} ${esc(G.label)} × ${C[g]}</span><span>${G.stores ? `<button class="btn small" data-cgo="stores:${g}">${G.group === 'food' ? 'To the galley' : 'To stores'}</button> ` : ''}<button class="btn small" data-cgo="dump:${g}">Jettison 1</button></span></li>`; }).join('')}</ul>` : '<p class="muted" style="font-size:.86rem;margin:4px 0">Buy trade goods at a village, outpost or trading post market. Build a cargo hold for more room.</p>'}
    <p class="muted" style="font-size:.82rem;margin:2px 0">The corridors hold ${D.commodities.rules.cargoBase}; each cargo hold cell holds ${D.commodities.rules.holdPerCell} more (Mk II and III hold more)${SIM.craftHold() ? '; docked craft add ' + SIM.craftHold() : '; craft with cargo modules add room while docked'}.${used > cap ? ' <span class="warn">Over the limit while craft are away: no buying until there’s room.</span>' : ''}</p>
    <label class="row" style="gap:6px;font-size:.86rem;margin:2px 0"><input type="checkbox" id="cgather"${S.cfg.gather === false ? '' : ' checked'}> Crewed rooms gather goods (mining bay, gardens, husbandry, fabricator, labs)</label></details>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-shadyopen]'); if (!b || !S) return; e.preventDefault(); closeSheet(true); openShady(b.dataset.shadyopen); });
document.addEventListener('change', e => { if (e.target && e.target.id === 'cgather' && S) { S.cfg.gather = e.target.checked; toast(e.target.checked ? 'Crewed rooms will gather goods into the hold.' : 'Rooms stop gathering goods.'); } });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cgo]'); if (!b || !S || !SIM.toStores) return; e.preventDefault(); const [k, g] = b.dataset.cgo.split(':'); const er = k === 'stores' ? SIM.toStores(g, SIM.cargo()[g] || 0) : SIM.dumpGood(g, 1); if (er) return toast(er); AUDIO.play('confirm'); UI.cargoOpen = true; renderAll(); const c = document.querySelector('#cargobox'); if (c) c.open = true; });
/* ---------- v0.141: job boards, your jobs, selling charts ---------- */
function jobLine(j, act) {
  const T = D.factions.jobs.types[j.type] || {}, tierTxt = ['', ' · ★ Cordial', ' · ★★ Friendly'][j.tier] || '';
  return `<li class="card" style="padding:8px;margin:6px 0"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong><span aria-hidden="true">${T.icon || '📋'}</span> ${esc(T.label || j.type)}${tierTxt}</strong><span>${CR(j.pay)}${j.until ? ' · ' + Math.max(0, Math.ceil((j.until - S.t) / SIM.DAY)) + ' days left' : ' · about ' + j.days + ' days'}</span></div>
    <p style="margin:4px 0;font-size:.9rem">${esc(j.label)}</p><p class="muted" style="margin:0 0 4px;font-size:.84rem">For <button class="linkish" data-faction="${esc(j.poster)}">${esc(j.posterName)}</button> at ${esc(j.atName)}</p>${act || ''}</li>`;
}
function openBoard(vid) {
  tip('panel:board'); const draw = msg => {
    const v = SIM.villageById(vid); if (!v) return; const b = SIM.boardOf(vid), Q = SIM.fjobs(), mine = Q.active.filter(a => a.at === vid), ch = SIM.chartsFor(vid), why0 = SIM.tradeWhy(vid);
    const offers = b.filter(j => !Q.done[j.id] && !Q.active.some(a => a.id === j.id));
    openSheet(`<h2>📋 Job board: ${esc(v.name)}</h2>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}
      <p class="muted" style="margin:0 0 6px;font-size:.88rem">Work for the factions here. Done jobs pay credits, raise your standing and renown, and give the faction a little more pull. Better jobs open as they come to like you. The board changes every few hours.</p>
      ${mine.length ? `<h4 style="margin:8px 0 2px">Our jobs here</h4><ul class="plain">${mine.map(a => jobLine(a, (a.type === 'supply' || a.type === 'relief') ? `<button class="btn small" data-jhand="${a.id}">Hand over ${a.n} ${esc(D.commodities.goods[a.good].label.toLowerCase())}</button>` : a.shady === 'kidnap' ? `<button class="btn small" data-jcap="${a.id}">Hand over a captive of ${esc(a.targetFacName)}</button>` : '')).join('')}</ul>` : ''}
      <h4 style="margin:8px 0 2px">On offer</h4>${offers.length ? `<ul class="plain">${offers.map(j => { const w = SIM.jobWhy(j); return jobLine(j, `<button class="btn small" data-jtake="${j.id}"${w ? ' disabled' : ''}>Take the job</button>${w ? ` <span class="muted" style="font-size:.84rem">${esc(w)}</span>` : ''}`); }).join('')}</ul>` : '<p class="muted">Nothing right now.</p>'}
      <h4 style="margin:8px 0 2px">🗺 Charts</h4>${ch.list.length ? `<p style="margin:0 0 4px;font-size:.9rem">${esc(ch.buyer.f.name)} will buy our charts of ${ch.list.length} system${ch.list.length > 1 ? 's' : ''} they don't have (${ch.list.slice(0, 5).map(x => esc(x.name)).join(', ')}${ch.list.length > 5 ? '…' : ''}) for ${CR(ch.total)}.</p><button class="btn small" id="jcharts"${why0 ? ' disabled' : ''}>Sell the charts</button>` : '<p class="muted" style="font-size:.88rem">They already have every system we’ve visited.</p>'}
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="jx">Close</button></div>`, sh => {
      sh.querySelector('#jx').onclick = () => { closeSheet(); renderMain(); };
      sh.querySelectorAll('[data-jtake]').forEach(x => x.onclick = () => { const e = SIM.takeJob(vid, x.dataset.jtake); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); draw('Job taken. It’s in Space → Factions → Our jobs.'); });
      sh.querySelectorAll('[data-jhand]').forEach(x => x.onclick = () => { const e = SIM.handOver(x.dataset.jhand); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); draw('Handed over. Job done.'); });
      const c = sh.querySelector('#jcharts'); if (c) c.onclick = () => { const e = SIM.sellCharts(vid); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); draw('Charts sold.'); };
    }); };
  draw();
}
function myJobsHTML() {
  if (!FACON() || !SIM.fjobs) return ''; const Q = SIM.fjobs(); if (!Q.active.length) return '';
  tip('panel:fjobs');
  return `<section class="card" id="fjobs"><h3 style="margin:0 0 4px">Our jobs (${Q.active.length} of ${D.factions.jobs.maxActive})</h3><p class="muted" style="margin:0;font-size:.86rem">Deliveries, surveys and charting finish by themselves when we get there; rescues need the trip there and back; supplies are handed over on the board where they were asked for.</p><ul class="plain">${Q.active.map(a => jobLine(a, (a.type === 'rescue' ? `<span class="muted" style="font-size:.84rem">${a.picked ? '🛟 Aboard: take them home to ' + esc(a.atName) : '🛟 Not found yet'}</span> ` : '') + `${a.type === 'bounty' || a.type === 'defend' ? `<button class="btn small" data-jgo="${a.id}"${S.map.trip || S.map.here !== a.destSys ? ' disabled' : ''}>${a.type === 'defend' ? '⚔ Fight them off' : '🎯 Go after them'}</button> ` : ''}${a.type === 'hit' && a.shady !== 'kidnap' ? `<button class="btn small" data-shadyopen="${a.dest}"${S.map.trip || S.map.here !== a.destSys ? ' disabled' : ''}>⚠ Go to work</button> ` : ''}${a.type === 'hit' ? `<button class="btn small" data-jcross="${a.id}">🤫 Tip off the target</button> ` : ''}<button class="btn small" data-jdrop="${a.id}">Drop it</button>${(a.type === 'supply' || a.type === 'relief') ? ` <span class="muted" style="font-size:.84rem">We have ${SIM.cargo()[a.good] || 0} of ${a.n}.</span>` : a.type === 'cargo' ? ` <span class="muted" style="font-size:.84rem">${SIM.cargo()[a.good] || 0} of ${a.n} aboard.</span>` : ''}`)).join('')}</ul></section>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-jdrop]'); if (!b || !S || !SIM.dropJob) return; e.preventDefault(); if (!confirm('Drop this job? They’ll think less of us.')) return; const er = SIM.dropJob(b.dataset.jdrop); if (er) return toast(er); renderAll(); });
/* ---------- v0.142: bounties and engineers ---------- */
function engStatus(e) {   // what stands between us and this engineer, in plain words
  const top = (SIM.factionsAt(e.place)[0] || {}).f, have = SIM.cargo()[e.material] || 0, need = D.factions.engineers.mod.material, mat = D.commodities.goods[e.material].label.toLowerCase(), out = [];
  if (top && SIM.facStanding(top.id) < D.factions.engineers.unlockStanding) out.push('⛔ need Cordial with ' + esc(top.name));
  if (have < need) out.push('📦 bring ' + mat + ' (we have ' + have + ')');
  if (S.map.trip || S.map.here !== e.sys) out.push('📍 go to ' + esc((SIM_sys(e.sys) || {}).name || 'their system'));
  return out.length ? out.join(' · ') : '<span class="ok">✔ ready: we’re here</span>';
}
function openEngineer(eid) {
  tip('panel:engineer'); const draw = msg => {
    const e = SIM.engineerById(eid); if (!e) return; const E = D.factions.engineers, SP = E.specialties[e.spec], why = SIM.engineerWhy(e), st = SIM.engState(e.id), open = SIM.modsOpen(e), mat = D.commodities.goods[e.material], have = SIM.cargo()[e.material] || 0, fav = SIM.favourFor(e);
    const rooms = S.rooms.filter(r => r.built && (e.mk4.includes(r.type) || e.mods.some(m => SIM.modFits(m, r, e))));
    openSheet(`<h2>🔧 ${esc(e.name)}</h2><p class="muted" style="margin:0 0 6px">${SP.icon} ${esc(SP.label)} · ${esc(e.placeName)} · rapport ${st.rapport}</p>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}${why ? `<p class="warn">${esc(why)}</p>` : ''}
      <p style="margin:0 0 6px;font-size:.9rem"><strong>Mk IV plans for:</strong> ${e.mk4.map(t => esc(D.rooms.find(x => x.id === t).label)).join(', ')} (${CR(E.mk4.credits)} and ${E.mk4.material} ${esc(mat.label.toLowerCase())}; the room must be Mk III, then the crew do the upgrade).</p>
      <p style="margin:0 0 4px;font-size:.9rem"><strong>Signature mods</strong> (one per room; ${CR(E.mod.credits)} and ${E.mod.material} ${esc(mat.label.toLowerCase())} each):</p>
      <ul class="plain" style="font-size:.88rem">${e.mods.map(m => { const M = E.mods[m]; return `<li style="margin:3px 0;display:block">${open.includes(m) ? '✔' : '🔒'} <strong>${esc(M.label)}</strong>: ${esc(M.about)}${open.includes(m) ? '' : ' <span class="muted">(they’ll share it once they know us better)</span>'}</li>`; }).join('')}</ul>
      <p style="margin:0 0 6px;font-size:.88rem">We have ${have} ${esc(mat.label.toLowerCase())}. Every job and favour builds rapport; each step opens another mod.</p>
      <h4 style="margin:8px 0 2px">Our rooms they can work on</h4>${rooms.length ? `<ul class="plain">${rooms.map(r => { const lab = D.rooms.find(x => x.id === r.type).label; const btns = [];
        if (e.mk4.includes(r.type)) btns.push(r.mk4ok ? '<span class="muted" style="font-size:.84rem">Mk IV plans in hand</span>' : `<button class="btn small" data-emk4="${r.uid}"${why || (r.mk || 1) < 3 ? ' disabled' : ''}>Mk IV plans</button>`);
        for (const m of open) if (SIM.modFits(m, r, e) && r.mod !== m) btns.push(`<button class="btn small" data-emod="${r.uid}:${m}"${why ? ' disabled' : ''}>Fit ${esc(E.mods[m].label)}</button>`);
        return `<li style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin:4px 0"><span>${esc(lab)} · Mk ${['I', 'II', 'III', 'IV'][(r.mk || 1) - 1]}${r.mod ? ' · ' + esc(E.mods[r.mod].label) : ''}</span><span>${btns.join(' ')}</span></li>`; }).join('')}</ul>` : '<p class="muted" style="font-size:.88rem">None of our rooms are their line of work.</p>'}
      <h4 style="margin:8px 0 2px">A favour</h4><p style="margin:0 0 4px;font-size:.88rem">They could use ${fav.n} ${esc(D.commodities.goods[fav.good].label.toLowerCase())} (we have ${SIM.cargo()[fav.good] || 0}).</p><button class="btn small" id="efav"${why ? ' disabled' : ''}>Bring it</button>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="ex">Close</button></div>`, sh => {
      sh.querySelector('#ex').onclick = () => { closeSheet(); renderMain(); };
      const act = (fn, ok) => { const er = fn(); if (er) return toast(er); AUDIO.play('confirm'); renderTop(); draw(ok); };
      sh.querySelectorAll('[data-emk4]').forEach(b => b.onclick = () => act(() => SIM.buyMk4(eid, +b.dataset.emk4), 'Plans drawn. Upgrade the room from its card.'));
      sh.querySelectorAll('[data-emod]').forEach(b => b.onclick = () => { const [u, m] = b.dataset.emod.split(':'); act(() => SIM.fitMod(eid, +u, m), 'Fitted.'); });
      sh.querySelector('#efav').onclick = () => act(() => SIM.doFavour(eid), 'They’re grateful.');
    }); };
  draw();
}
function engineersHTML(br) {
  if (!FACON() || !SIM.engineersIn || !D.factions.engineers) return ''; const all = SIM.engineersIn(br), known = all.filter(e => SIM.vstate().known[e.place]); if (!all.length) return '';
  return `<section class="card" id="facengs"><h3 style="margin:0 0 4px">Engineers</h3><p class="muted" style="margin:0 0 4px;font-size:.86rem">This galaxy has ${all.length}. Each does Mk IV for a room type or two and fits signature mods. They work for you once whoever runs their home rates you Cordial; deal with them at their place (its card, or tap their name).</p>
    ${known.length ? `<ul class="plain" style="font-size:.88rem">${known.map(e => { const SP = D.factions.engineers.specialties[e.spec]; return `<li style="margin:4px 0;display:block"><button class="linkish" data-eng="${e.id}"><strong>${esc(e.name)}</strong></button> · ${SP.icon} ${esc(SP.label)} · ${esc(e.placeName)}, <button class="linkish slink" data-sys="${esc(e.sys)}">${esc((SIM_sys(e.sys) || {}).name || '')}</button> · Mk IV: ${e.mk4.map(t => esc(D.rooms.find(x => x.id === t).label)).join(', ')}<br><span style="font-size:.84rem">${engStatus(e)}</span></li>`; }).join('')}</ul>` : ''}
    ${all.length > known.length ? `<p class="muted" style="margin:0;font-size:.86rem">${all.length - known.length} more somewhere we haven’t found yet: outposts and trading posts.</p>` : ''}</section>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-eng]'); if (b && S && SIM.engineerById) { e.preventDefault(); if (UI.sheet) closeSheet(true); openEngineer(b.dataset.eng); return; }
  const g = e.target.closest && e.target.closest('[data-jgo]'); if (g && S && SIM.engageBounty) { e.preventDefault(); const er = SIM.engageBounty(g.dataset.jgo); if (er) return toast(er); const a = SIM.fjobs().active.find(x => x.id === g.dataset.jgo); openBattlePrep({ mission: a.type === 'defend' ? 'skirmish' : 'flagship', tier: Math.min(3, (a.tier || 0) + 1), faction: 'raiders' }); return; }
  const xc = e.target.closest && e.target.closest('[data-jcross]'); if (xc && S && SIM.doubleCross) { e.preventDefault(); if (!confirm('Warn the target? They’ll pay us something, and the one who hired us will want our heads.')) return; const er = SIM.doubleCross(xc.dataset.jcross); if (er) return toast(er); renderAll(); return; }
  const kc = e.target.closest && e.target.closest('[data-jcap]'); if (kc && S && SIM.handCaptiveJob) { e.preventDefault(); const er = SIM.handCaptiveJob(kc.dataset.jcap); if (er) return toast(er); AUDIO.play('confirm'); if (UI.sheet) closeSheet(); renderAll(); } });
/* ---------- v0.143: threats, bounties on us, Heat ---------- */
function threatsHTML() {
  if (!FACON() || !SIM.threats) return ''; const T = SIM.threats(); if (!T.length) return ''; tip('panel:threats'); if (T.some(t => t.kind === 'interdict')) tip('panel:interdiction');
  return `<section class="card" id="threats" style="border-color:#e0a03a"><h3 style="margin:0 0 4px">⚠ Trouble</h3>${T.map(t => { const hrs = Math.max(0, Math.round((t.until - S.t) / (SIM.DAY / 24)));
    const btn = (a, l, extra) => `<button class="btn small" data-thr="${t.id}:${a}"${extra || ''}>${l}</button>`;
    const ixPay = t.kind === 'interdict' ? (t.by === 'hunter' ? Math.round(((SIM.bounties ? SIM.bounties() : []).find(b => b.id === t.bounty) || { amount: 100 }).amount * D.factions.heat.bounty.hunterPay) : t.by === 'patrol' ? (t.fine || D.factions.heat.patrol.toll) : D.factions.interdict.raiderToll) : 0;
    const acts = t.kind === 'interdict' ? [btn('fight', '⚔ Fight'), btn('auto', '🎲 Let CAM handle it (' + Math.round(SIM.ixOdds(t) * 100) + '% to win)'), btn('run', '🏃 Run', t.cornered ? ' disabled' : ''), btn('pay', '💰 Pay ' + ixPay + (t.by === 'hunter' ? ' (settles the bounty)' : ''))].concat(t.by === 'patrol' ? [btn('submit', '🔍 Let them search us')] : []).concat(t.by === 'hunter' ? [btn('surrender', '🏳 Give up…')] : [])
      : t.kind === 'hunter' ? [btn('fight', '⚔ Fight'), btn('pay', '💰 Pay them off'), btn('run', '🏃 Run', t.cornered ? ' disabled' : ''), btn('surrender', '🏳 Give up…')]
      : t.kind === 'search' ? [btn('pay', '💰 Pay ' + t.fine + ' and hand over'), btn('dump', '🗑 Dump the goods'), btn('fight', '⚔ Run or fight')]
      : t.kind === 'rescue' ? [btn('fight', '⚔ Fight them off'), btn('hand', '🤝 Hand the captive over')]
      : t.kind === 'uprising' ? [btn('fight', '⚔ Put it down (be there)'), btn('leave', '🏳 Give it up')]
      : [btn('pay', '💰 Pay the toll'), btn('fight', '⚔ Fight')];
    return `<div style="margin:6px 0"><p style="margin:0 0 4px">${esc(t.text.replace(/: Space → Factions\.?$/, '.'))}</p>${t.kind === 'search' ? `<p class="muted" style="margin:0 0 4px;font-size:.86rem">Goods: ${Object.keys(t.goods).map(g => t.goods[g] + ' ' + esc(D.commodities.goods[g].label.toLowerCase())).join(', ')}.</p>` : ''}<div class="row" style="gap:6px;flex-wrap:wrap">${acts.join('')}</div><p class="muted" style="margin:4px 0 0;font-size:.82rem">Answer within about ${hrs} hours, or they decide for us.</p></div>`; }).join('')}</section>`;
}
/* v0.155: giving up to a bounty hunter, and the people we handed over */
function openSurrender(id) {
  const t = SIM.threats().find(x => x.id === id); if (!t) return; const X = D.factions.interdict.surrender, crew = SIM.awake().filter(p => !p.isCaptain && p.state === 'active' && S.heir !== p.id);
  const rivals = (() => { const seen = {}, out = []; for (const sy of S.map.systems) for (const x of SIM.factionsIn(sy.id)) if (!x.f.fixed && x.f.id !== t.f && !seen[x.f.id]) { seen[x.f.id] = 1; out.push(x.f); } return out.slice(0, 12); })();
  const row = (how, title, body, ctl) => { const why = SIM.surrenderWhy(id, how, how === 'scapegoat' ? (crew[0] || {}).id : how === 'sellout' ? (rivals[0] || {}).id : null); return `<div class="card" style="margin:6px 0;padding:8px"><strong>${title}</strong><p class="muted" style="margin:2px 0 6px;font-size:.86rem">${body}</p>${ctl || ''}<button class="btn small" data-sur="${how}"${why && !ctl ? ' aria-disabled="true"' : ''}>${title}</button>${why && !ctl ? `<p class="muted" style="font-size:.82rem;margin:4px 0 0">${esc(why)}</p>` : ''}</div>`; };
  openSheet(`<h2>🏳 Give up to ${esc(t.name || 'the hunter')}</h2><p style="margin:0 0 6px">Whatever we choose, any goods banned here go with them.</p>
    ${row('cargo', '📦 Hand over the cargo', 'Half of everything in the hold, and a smaller fine. Enough of it settles the bounty; otherwise they halve it.')}
    ${row('scapegoat', '🧍 Hand over a scapegoat', 'Someone takes the blame. Only believable for smaller bounties. The crew will remember, and their friends most of all.', crew.length ? `${pickOneButton('surp', 'Who takes the blame', crew, crew[0].id, id => { const h = document.querySelector('#surp'); if (h) h.value = id; const b = document.querySelector('[data-pkone="surp"]'); if (b) b.innerHTML = pic(S.people[id], 24) + ' ' + esc(SIM.fullName(S.people[id])) + ' <span class="muted">· Who takes the blame</span>'; })}<input type="hidden" id="surp" value="${esc(crew[0].id)}"> ` : '')}
    ${row('sellout', '🗡 Sell someone out', 'Give them another faction’s secrets: the bounty is cut, that faction will hate us, and word may get around.', rivals.length ? `<select id="surf" aria-label="Who to sell out">${rivals.map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select> ` : '')}
    ${row('captain', '👤 Hand over the captain', 'The bounty is settled and our heir takes command. What happens to the captain depends on who wanted them: prison, a labour camp, a ransom, or, with the worst of them, death.')}
    <p id="surm" role="status" class="muted"></p><div class="row"><button class="btn" id="surx">Back</button></div>`, sh => {
    tip('panel:surrender'); sh.querySelector('#surx').onclick = () => closeSheet();
    sh.querySelectorAll('[data-sur]').forEach(b => b.onclick = () => { const how = b.dataset.sur, arg = how === 'scapegoat' ? (sh.querySelector('#surp') || {}).value : how === 'sellout' ? (sh.querySelector('#surf') || {}).value : null, e = SIM.surrender(id, how, arg);
      if (e) { sh.querySelector('#surm').textContent = e; AUDIO.play('error'); return; } AUDIO.play('confirm'); closeSheet(); renderAll(); });
  });
}
/* v0.172: F3 politics */
function politicsSystems() { const out = new Set(); for (const h of S.holdings || []) { const v = SIM.villageById(h.vid); if (v) out.add(v.sys); } if (SIM.companyReachList) SIM.companyReachList().forEach(x => out.add(x)); for (const F of SIM.fronts ? SIM.fronts() : []) SIM.frontReachList(F).forEach(x => out.add(x));
  if (!S.map.trip && S.map.here) out.add(S.map.here); return [...out].filter(id => SIM_sys(id) && SIM.villagesIn(id).length); }
function politicsHTML() {
  if (!SIM.sysCouncil || !D.fac || !D.fac.politics || S.cfg.switches.politics === false || window.SIM !== HOME) return ''; const P0 = D.fac.politics, L = politicsSystems(); if (!L.length) return ''; tip('panel:politics');
  const fr = SIM.fronts().filter(F => !F.dormant);
  const rows = L.map(sid => { const c = SIM.sysCouncil(sid), maj = SIM.hasMajority(sid), laws = SIM.lawsIn(sid), nm = esc(SIM_sys(sid).name), banned = [...new Set(SIM.villagesIn(sid).flatMap(v => [...SIM.placeBans(v)]))];
    const bar = c.total ? `<span class="polbar" role="img" aria-label="${c.ours} of ${c.total} seats"><span style="width:${Math.round(c.ours / c.total * 100)}%"></span></span>` : '';
    return `<div class="polrow"><div><strong>${nm}</strong> <span class="muted" style="font-size:.84rem">· ${c.ours} of ${c.total} seat${c.total === 1 ? '' : 's'}${maj ? ' · <span class="ok">▲ majority</span>' : ''}</span>${bar}
        <span class="muted" style="font-size:.82rem;display:block">${[c.held ? c.held + ' from land we run' : '', c.lobby ? '1 lobbied' : '', c.officials ? c.officials + ' owned official' + (c.officials > 1 ? 's' : '') : ''].filter(Boolean).join(' · ') || 'No seats yet'}</span>
        ${laws.length ? `<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:2px">${laws.map(e => `<span class="lawchip">⚖ ${esc((P0.laws.find(l => l.id === e.law) || {}).label || e.law)}${e.g ? ': ' + esc((D.commodities.goods[e.g] || {}).label || e.g) : ''}${maj ? ` <button class="btn small" data-polrep="${esc(sid)}|${esc(e.law)}|${esc(e.g || '')}" aria-label="Repeal">✕</button>` : ''}</span>`).join('')}</div>` : ''}</div>
      <div class="row" style="gap:4px;flex-wrap:wrap;align-items:flex-end">${S.company ? `<button class="btn small" data-pollob="${esc(sid)}"${SIM.lobbyWhy(sid) ? ' aria-disabled="true" title="' + esc(SIM.lobbyWhy(sid)) + '"' : ''}>🏢 Lobby (${P0.lobbyCost})</button>` : ''}
        ${fr.length ? `<select data-polfr="${esc(sid)}" aria-label="Which front">${fr.map(F => `<option value="${esc(F.id)}">${esc(F.name)}</option>`).join('')}</select><button class="btn small" data-polown="${esc(sid)}">🎭 Own an official (${P0.ownCost})</button>` : ''}
        ${maj ? `<select data-pollaw="${esc(sid)}" aria-label="Which law">${P0.laws.map(l => `<option value="${l.id}">${esc(l.label)}</option>`).join('')}</select>${banned.length ? `<select data-polgood="${esc(sid)}" aria-label="Which good to legalise">${banned.map(g => `<option value="${esc(g)}">${esc((D.commodities.goods[g] || {}).label || g)}</option>`).join('')}</select>` : ''}<button class="btn small primary" data-polpass="${esc(sid)}">⚖ Pass it</button>` : ''}</div></div>`; }).join('');
  return `<section class="card" id="polcard"><h3 style="margin:0 0 4px">🏛 Politics</h3><p class="muted" style="margin:0 0 6px;font-size:.86rem">Each system's council has a seat per place with someone running its land. Run a place and its seat is ours; ${S.company ? 'our company can lobby for a seat’s worth of say (legal);' : 'a company could lobby for say;'} a front can own an official (crooked, and it can be traced). A majority passes laws for the whole system, and friends who visit live under them too.</p><div class="polgrid">${rows}</div></section>`; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pollob],[data-polown],[data-polpass],[data-polrep]'); if (!b || !S || !SIM.passLaw) return; e.preventDefault(); let er = '';
  if (b.dataset.pollob) er = SIM.lobby(b.dataset.pollob);
  else if (b.dataset.polown) { const sid = b.dataset.polown, f = (document.querySelector(`[data-polfr="${sid}"]`) || {}).value; er = SIM.ownOfficial(f, sid); }
  else if (b.dataset.polpass) { const sid = b.dataset.polpass, law = (document.querySelector(`[data-pollaw="${sid}"]`) || {}).value, g = law === 'legalise' ? (document.querySelector(`[data-polgood="${sid}"]`) || {}).value : null; er = SIM.passLaw(sid, law, g); }
  else { const [sid, law, g] = b.dataset.polrep.split('|'); if (!confirm('Repeal this law?')) return; er = SIM.repealLaw(sid, law, g || null); }
  if (er) { AUDIO.play('error'); return toast(er); } AUDIO.play('confirm'); renderAll(); });
/* v0.165: fronts */
function asFrontHTML(sid) { if (!SIM.fronts || !SIM.fronts().length) return ''; const L = SIM.fronts(), cur = S.asFront || '';
  return `<label class="field fsel" style="margin:4px 0"><span>🎭 Do it as</span><select data-asfront>${['<option value="">Us, openly</option>'].concat(L.map(F => `<option value="${esc(F.id)}"${cur === F.id ? ' selected' : ''}${F.dormant ? ' disabled' : ''}>${esc(F.name)}${F.dormant ? ' (shut down)' : sid && !SIM.frontReach(F, sid) ? ' (not known here: easier to trace)' : ''}</option>`)).join('')}</select></label>`; }
function frontsHTML() {
  if (!SIM.fronts || !D.fac || !D.fac.fronts || S.cfg.switches.fronts === false || window.SIM !== HOME) return ''; const R = D.fac.fronts, L = SIM.fronts(), here = S.map.trip ? null : S.map.here, why = SIM.frontWhy('x', here);
  return `<section class="card" id="frontscard"><h3 style="margin:0 0 4px">🎭 Fronts <span class="muted" style="font-size:.85rem;font-weight:400">· ${L.length} of ${R.maxFronts}</span></h3>
    <p class="muted" style="margin:0 0 6px;font-size:.86rem">A front takes the bounty, the standing hit and the trail for deeds done as it, within ${R.reachLy} light years of its hideout. Each deed may still be traced back to us. Upkeep ${R.upkeepWeek} credits a week each.</p>
    ${L.length ? asFrontHTML(here) + `<ul class="plain" style="font-size:.9rem">${L.map(F => { const sy = SIM_sys(F.hq), h = SIM.frontHeat(F), tv = SIM.frontTrail(F);
      return `<li style="margin:6px 0;padding:6px 0;border-top:1px solid #ffffff14"><strong>🎭 ${esc(F.name)}</strong> <span class="${F.dormant ? 'bad' : 'ok'}" style="font-size:.84rem">${F.dormant ? '■ shut down' : '● running'}</span><br><span class="muted" style="font-size:.85rem">Hideout at ${esc(sy ? sy.name : '?')} · ${F.deeds} deed${F.deeds === 1 ? '' : 's'} · ${h ? h + ' credits on its head' : 'no bounty'} · trail ${esc(SIM.trailWord(tv) || 'cold')}${F.traced ? ' · traced to us ' + F.traced + '×' : ''}${F.captured ? ' · ' + F.captured + ' of its people caught' : ''}</span>
        <br><span style="font-size:.85rem">📍 Known in: ${(() => { const L = SIM.frontReachList ? SIM.frontReachList(F) : []; return L.length ? L.slice(0, 6).map(id => esc((SIM_sys(id) || {}).name || id)).join(', ') + (L.length > 6 ? ' and ' + (L.length - 6) + ' more' : '') : 'nowhere yet'; })()}</span>
        ${SIM.launder ? `<div class="row" style="gap:6px;align-items:flex-end;flex-wrap:wrap;margin-top:4px"><span style="font-size:.88rem">💰 Dirty money: <strong>${Math.floor(F.cash || 0)}</strong></span>${(F.cash || 0) > 0 ? `<label class="field" style="margin:0;width:110px"><span>Launder</span><input type="number" min="1" data-frlamt="${esc(F.id)}" value="${Math.min(Math.floor(F.cash || 0), Math.max(0, SIM.launderCap(F) - (F.laundered || 0)))}"></label><button class="btn small" data-frlaunder="${esc(F.id)}">🧺 Through ${esc((S.company || {}).name || 'the company')}</button>` : ''}</div>` : ''}
        ${hqShipLine(F, 'front')}${frontServicesHTML(F)}<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${F.dormant ? `<button class="btn small primary" data-frpay="${esc(F.id)}">Pay its upkeep (${R.upkeepWeek})</button>` : ''}<button class="btn small" data-frcut="${esc(F.id)}">✂ Cut it loose</button></div></li>`; }).join('')}</ul>` : ''}
    <details${L.length ? '' : ' open'}><summary style="font-size:.9rem">Set up a front here</summary><div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end;margin-top:4px"><label class="field" style="margin:0;flex:1;min-width:160px"><span>Its name</span><input id="frname" maxlength="40" placeholder="A name that sounds harmless"></label><button class="btn small primary" id="frgo"${why && !/name/.test(why) ? ' aria-disabled="true"' : ''}>Set it up (${R.cost} credits)</button></div>${why && !/name/.test(why) ? `<p class="muted" style="font-size:.85rem;margin:4px 0">${esc(why)}</p>` : `<p class="muted" style="font-size:.85rem;margin:4px 0">Its hideout will be here, at ${esc((SIM_sys(here) || {}).name || 'this system')}.</p>`}</details></section>`; }
document.addEventListener('change', e => { const t = e.target.closest && e.target.closest('[data-asfront]'); if (!t || !S || !SIM.setAsFront) return; const er = SIM.setAsFront(t.value || null); if (er) return toast(er); tip('panel:fronts'); const F = t.value && SIM.frontById(t.value); toast(F ? '🎭 Deeds are done as ' + F.name + ' now.' : 'Deeds are done openly, as us.'); document.querySelectorAll('[data-asfront]').forEach(x => { if (x !== t) x.value = t.value; }); });
function frontServicesHTML(F) {   // v0.171: smuggling runs, bribes, the haven
  if (!SIM.frontAddRoute) return ''; const R = D.fac.fronts, reach = SIM.frontReachList(F), nm = id => esc((SIM_sys(id) || {}).name || id), open = UI.frSvc === F.id;
  const opts = sel => reach.map(id => `<option value="${esc(id)}"${sel === id ? ' selected' : ''}>${nm(id)}</option>`).join('');
  return `<details class="fold" data-frsvc="${esc(F.id)}"${open ? ' open' : ''} style="margin:4px 0"><summary style="font-size:.9rem">🧰 Services · ${(F.routes || []).length} run${(F.routes || []).length === 1 ? '' : 's'}, ${Object.keys(F.bribes || {}).length} bribe${Object.keys(F.bribes || {}).length === 1 ? '' : 's'}${F.haven ? ', raider haven' : ''}</summary>
    <div class="frsvc"><div><h4 style="margin:6px 0 2px">📦 Smuggling runs <span class="muted" style="font-size:.8rem">(${R.routeIncome} a week each, into its strongbox)</span></h4>
      ${(F.routes || []).map(r => `<div class="row" style="justify-content:space-between;gap:6px;font-size:.88rem"><span>${nm(r.from)} ⇄ ${nm(r.to)} <span class="muted">· ${r.runs} runs, ${r.busts} seized</span></span><button class="btn small" data-frrtx="${esc(F.id)}|${esc(r.id)}">Stop</button></div>`).join('') || '<p class="muted" style="font-size:.85rem;margin:0">None yet.</p>'}
      ${reach.length > 1 && (F.routes || []).length < R.maxRoutes ? `<div class="row" style="gap:4px;flex-wrap:wrap;align-items:flex-end;margin-top:4px"><label class="field fsel" style="margin:0"><span>From</span><select data-frrtf="${esc(F.id)}">${opts(reach[0])}</select></label><label class="field fsel" style="margin:0"><span>To</span><select data-frrtt="${esc(F.id)}">${opts(reach[1])}</select></label><button class="btn small" data-frrt="${esc(F.id)}">Start the run</button></div>` : reach.length < 2 ? '<p class="muted" style="font-size:.84rem;margin:2px 0">It needs to be known in two systems to run goods between them.</p>' : ''}</div>
      <div><h4 style="margin:6px 0 2px">🤝 Bribes <span class="muted" style="font-size:.8rem">(${R.bribeWeek} a week each: deeds and runs there are seen half as often)</span></h4>
      ${reach.map(id => `<label class="row" style="min-height:32px;font-size:.88rem"><input type="checkbox" data-frbr="${esc(F.id)}|${esc(id)}"${(F.bribes || {})[id] != null ? ' checked' : ''}> An official at ${nm(id)}</label>`).join('') || '<p class="muted" style="font-size:.85rem;margin:0">Nowhere it’s known.</p>'}
      <h4 style="margin:6px 0 2px">🏴 Raider haven</h4><label class="row" style="min-height:32px;font-size:.88rem"><input type="checkbox" data-frhv="${esc(F.id)}"${F.haven ? ' checked' : ''}> Raiders welcome at its hideout (${R.havenWeek} a week; the law at ${nm(F.hq)} cools on us)</label></div></div></details>`; }
document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.frsvc) UI.frSvc = d.open ? d.dataset.frsvc : (UI.frSvc === d.dataset.frsvc ? null : UI.frSvc); }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-frrt],[data-frrtx]'); if (!b || !S || !SIM.frontAddRoute) return; e.preventDefault(); let er;
  if (b.dataset.frrt) { const id = b.dataset.frrt, f = (document.querySelector(`[data-frrtf="${id}"]`) || {}).value, t = (document.querySelector(`[data-frrtt="${id}"]`) || {}).value; er = SIM.frontAddRoute(id, f, t); if (!er) tip('panel:frontsvc'); }
  else { const [id, rid] = b.dataset.frrtx.split('|'); er = SIM.frontDropRoute(id, rid); } if (er) { AUDIO.play('error'); return toast(er); } AUDIO.play('confirm'); renderAll(); });
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || !S || !SIM.setBribe) return; let er = null;
  if (t.dataset.frbr) { const [id, sid] = t.dataset.frbr.split('|'); er = SIM.setBribe(id, sid, t.checked); } else if (t.dataset.frhv) er = SIM.setHaven(t.dataset.frhv, t.checked); else return;
  if (er) { t.checked = !t.checked; AUDIO.play('error'); return toast(er); } tip('panel:frontsvc'); AUDIO.play('click'); renderAll(); });
function openCutFront(F) {   // v0.170: what happens to its ship
  const ship = (HOME.S.localSt || {})[F.ship], co = S.company, can = co && !co.ship;
  openSheet(`<h2>✂ Cut ${esc(F.name)} loose</h2><p>Its bounty and its enemies go with it, but some of its trail may lead back to us. What about its ship, the ${esc(ship ? ship.name : 'ship')}?</p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" id="cfgo">Let the ship go with it</button>${can ? `<button class="btn" id="cfco">🏢 ${esc(co.name)} keeps the ship (twice as likely to be traced)</button>` : ''}<button class="btn" id="cfx">Not now</button></div>${!can ? `<p class="muted" style="font-size:.84rem">${co ? esc(co.name) + ' already has a ship.' : 'With a company of our own, it could keep the ship.'}</p>` : ''}`, sh => {
    const go = keep => { const sid = F.ship, er = SIM.cutFront(F.id, keep); if (er) return toast(er); const X = stationEngine(sid);
      if (!(HOME.S.localSt || {})[sid]) { if (atHelm() && STA.id === sid) leaveHelm(true); delete STA.keep[sid]; } else if (X && X.S.hqShip) { X.S.hqShip.org = HOME.S.localSt[sid].org; storeStation(sid, X, false).catch(() => {}); }
      AUDIO.play('confirm'); closeSheet(); renderAll(); };
    sh.querySelector('#cfgo').onclick = () => go(false); const c2 = sh.querySelector('#cfco'); if (c2) c2.onclick = () => go(true); sh.querySelector('#cfx').onclick = () => closeSheet(); }); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-frlaunder]'); if (!b || !S || !SIM.launder) return; e.preventDefault(); const id = b.dataset.frlaunder, n = +((document.querySelector(`[data-frlamt="${id}"]`) || {}).value || 0), er = SIM.launder(id, n); if (er) { AUDIO.play('error'); return toast(er); } tip('panel:launder'); AUDIO.play('confirm'); renderAll(); });
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#frgo,[data-frpay],[data-frcut]'); if (!t || !S || !SIM.foundFront) return; e.preventDefault(); let er = '';
  if (t.id === 'frgo') { const n = ($('#frname') || {}).value || ''; er = SIM.foundFront(n, S.map.trip ? null : S.map.here); if (!er) tip('panel:fronts'); }
  else if (t.dataset.frpay) er = SIM.payFront(t.dataset.frpay);
  else { const F = SIM.frontById(t.dataset.frcut); if (!F) return; if (F.ship) return openCutFront(F); if (!confirm('Cut ' + F.name + ' loose? Its bounty and enemies go with it, but some of its trail may lead back to us.')) return; er = SIM.cutFront(t.dataset.frcut); }
  if (er) { AUDIO.play('error'); return toast(er); } AUDIO.play('confirm'); renderAll(); });
/* ---------- v0.168: headquarters ships for fronts and the company ---------- */
const HQON = () => !!(D.fleet && D.fleet.hq && SIM.hqStart && window.SIM === HOME);
function hqGiveButtons(give) {   // on a big boarded prize or a seed ship: make it a front's or the company's ship, or start one with it
  if (!HQON()) return ''; const out = [], g = esc(JSON.stringify(give)), fr = SIM.fronts ? SIM.fronts() : [], free = fr.filter(F => !F.ship);
  if (free.length) out.push(`<button class="btn small" data-hqset='{"org":{"kind":"front"},"give":${g}}'>🎭 Make it a front’s ship</button>`);
  else if (!fr.length && S.cfg.switches.fronts !== false && D.fac && D.fac.fronts) out.push(`<button class="btn small" data-hqset='{"org":{"kind":"newfront"},"give":${g}}'>🎭 Start a front with it</button>`);
  if (S.company && !S.company.ship) out.push(`<button class="btn small" data-hqset='{"org":{"kind":"company"},"give":${g}}'>🏢 Make it the company’s ship</button>`);
  else if (!S.company && SIM.foundCompanyWhy && SIM.foundCompanyWhy() === '') out.push(`<button class="btn small" data-hqset='{"org":{"kind":"newcompany"},"give":${g}}'>🏢 Start a company with it</button>`);
  return out.join(''); }
function hqMaskSVG(L, sel) { const K = D.fleet.hq, [w, h] = K.grid, c = 5, inM = (x, y) => L.open.some(([a, b, cc, d]) => x >= a && x < a + cc && y >= b && y < b + d) && !L.holes.some(([a, b, cc, d]) => x >= a && x < a + cc && y >= b && y < b + d); let r = '';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inM(x, y)) r += `<rect x="${x * c}" y="${y * c}" width="${c - 0.6}" height="${c - 0.6}" fill="${sel ? '#e0b25a' : '#8a95a8'}"/>`;
  return `<svg viewBox="0 0 ${w * c} ${h * c}" width="150" height="${Math.round(150 * h / w)}" role="img" aria-label="${esc(L.label)} layout seen from above">${r}</svg>`; }
function openHQSetup(o0) {
  if (!HQON()) return toast('Set this up from our own ship’s helm.'); const K = D.fleet.hq, here = S.map.trip ? null : S.map.here; tip('panel:hqship');
  const st = UI.hqs && UI.hqs.key === JSON.stringify(o0) ? UI.hqs : (UI.hqs = { key: JSON.stringify(o0), org: Object.assign({}, o0.org), give: o0.give || null, layout: K.layouts[0].id, share: 50, name: '', orgName: '' });
  const draw = () => { const fr = SIM.fronts().filter(F => !F.ship), gives = SIM.hqGiveOptions(), c = SIM.hqCost(st.share / 100, !!st.give);
    if (st.org.kind === 'front' && !st.org.id && fr[0]) st.org.id = fr[0].id;
    const orgRow = st.org.kind === 'newfront' ? `<label class="field"><span>The front’s name</span><input id="hqon" maxlength="40" value="${esc(st.orgName)}" placeholder="A name that sounds harmless"></label><p class="muted" style="font-size:.84rem;margin:0 0 6px">Setting up the front costs ${D.fac.fronts.cost} credits on top, with its hideout here.</p>`
      : st.org.kind === 'newcompany' ? `<label class="field"><span>The company’s name</span><input id="hqon" maxlength="40" value="${esc(st.orgName)}"></label>`
      : st.org.kind === 'front' ? `<label class="field fsel"><span>For which front</span><select id="hqof">${fr.map(F => `<option value="${esc(F.id)}"${st.org.id === F.id ? ' selected' : ''}>🎭 ${esc(F.name)}</option>`).join('')}</select></label>` : `<p style="margin:0 0 6px">For 🏢 <strong>${esc((S.company || {}).name || 'the company')}</strong>.</p>`;
    const srcRow = `<fieldset class="card" style="padding:8px;margin:6px 0"><legend>Where the ship comes from</legend><label class="row" style="min-height:36px"><input type="radio" name="hqsrc" value=""${!st.give ? ' checked' : ''}> Build a new one</label>${gives.map((g, i) => `<label class="row" style="min-height:36px"><input type="radio" name="hqsrc" value="${i}"${st.give && st.give.kind === g.kind && st.give.id === g.id ? ' checked' : ''}> Refit ${esc(g.name)} <span class="muted" style="font-size:.84rem">· ${esc(g.about)}</span></label>`).join('')}</fieldset>`;
    const lays = `<div class="hqlays" role="radiogroup" aria-label="Layout">${K.layouts.map(L => `<button class="hqlay${st.layout === L.id ? ' on' : ''}" role="radio" aria-checked="${st.layout === L.id}" data-hqlay="${esc(L.id)}">${hqMaskSVG(L, st.layout === L.id)}<strong>${st.layout === L.id ? '✔ ' : ''}${esc(L.label)}</strong><span class="muted" style="font-size:.82rem">${esc(L.about)}</span></button>`).join('')}</div>`;
    const cost = Object.entries(c).filter(([, v]) => v > 0).map(([k, v]) => { const have = k === 'credits' ? Math.floor(SIM.econ().treasury) : Math.floor(S.res[k] || 0); return `${v} ${esc(k)} <span class="${have >= v ? 'ok' : 'bad'}">(${have >= v ? '✓' : '▲ have ' + have})</span>`; }).join(' · ') || 'nothing';
    const why = st.org.kind === 'newfront' || st.org.kind === 'newcompany' ? '' : SIM.hqWhy({ org: st.org, layout: st.layout, share: st.share / 100, give: st.give, name: st.name || 'x' });
    openSheet(`<h2>🚀 A headquarters ship</h2><p class="muted" style="margin:0 0 6px;font-size:.88rem">A ship of its own, about the size of a seed ship, with two decks and the basics built. It grows with hull blocks like ours, and you take its helm from 🚢 Vessels.</p>
      <div class="hqgrid"><div>${orgRow}${srcRow}<label class="field"><span>The ship’s name</span><input id="hqnm" maxlength="40" value="${esc(st.name)}"></label>
        <label class="field"><span>Paid in credits: ${st.share}% <span class="muted">(the rest in materials)</span></span><input type="range" id="hqsh" min="0" max="100" step="10" value="${st.share}" aria-valuetext="${st.share}% in credits"></label>
        <p style="margin:4px 0">Cost${st.give ? ' (a refit)' : ''}: ${cost}</p></div><div>${lays}</div></div>
      ${why ? `<p class="muted" role="status">${esc(why)}</p>` : ''}<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn" id="hqx">Not now</button><button class="btn primary" id="hqgo">Set it up</button></div>`, sh => {
      const box = sh.querySelector('.sheet'); if (box) box.classList.toggle('hqwide', isWide());
      sh.querySelector('#hqx').onclick = () => { UI.hqs = null; closeSheet(); };
      const keep = () => { const n = sh.querySelector('#hqnm'); if (n) st.name = n.value; const on = sh.querySelector('#hqon'); if (on) st.orgName = on.value; };
      sh.querySelectorAll('[data-hqlay]').forEach(b => b.onclick = () => { keep(); st.layout = b.dataset.hqlay; draw(); focusSel(`[data-hqlay="${st.layout}"]`); });
      sh.querySelectorAll('input[name="hqsrc"]').forEach(r => r.onchange = () => { keep(); const g = r.value === '' ? null : gives[+r.value]; st.give = g ? { kind: g.kind, id: g.id, name: g.name } : null; draw(); });
      const of = sh.querySelector('#hqof'); if (of) of.onchange = () => { keep(); st.org.id = of.value; draw(); };
      const sl = sh.querySelector('#hqsh'); sl.onchange = () => { keep(); st.share = +sl.value; draw(); focusSel('#hqsh'); };
      sh.querySelector('#hqgo').onclick = async () => { keep(); if (!st.name.trim()) return toast('Give the ship a name.'); let org = st.org;
        if (org.kind === 'newfront') { const e = SIM.foundFront(st.orgName, here); if (e) { AUDIO.play('error'); return toast(e); } const F = SIM.fronts()[SIM.fronts().length - 1]; org = st.org = { kind: 'front', id: F.id }; }
        else if (org.kind === 'newcompany') { const e = SIM.foundCompany(st.orgName); if (e) { AUDIO.play('error'); return toast(e); } org = st.org = { kind: 'company' }; }
        const e = await createHQ({ org, layout: st.layout, share: st.share / 100, give: st.give, name: st.name }); if (e) { AUDIO.play('error'); return toast(e); } UI.hqs = null; closeSheet(); renderAll(); };
    }); };
  draw();
}
async function createHQ(o) {
  let people = [], extraRes = {}; const g = o.give; if (g && g.kind === 'seed') { if (atHelm() && STA.id === g.id) return 'Go back to our own ship first.'; const X = stationEngine(g.id); if (!X) return 'That seed ship is still loading. Try again in a moment.';
    people = X.S.order.map(id => X.S.people[id]).filter(p => p && !p.isCaptain && ['active', 'asleep'].includes(p.state)).map(p => JSON.parse(JSON.stringify(p))); for (const k in X.S.res) if (X.S.res[k] > 0 && k !== 'air') extraRes[k] = X.S.res[k]; }
  const r = HOME.hqStart(o); if (r.error) return r.error;
  if (g && g.kind === 'seed') { delete STA.keep[g.id]; delete HOME.S.localSt[g.id]; }
  const X = await newEngine(); X.newGame(((HOME.S.seed ^ [...r.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11)) >>> 0) || 11); X.createCaptain(Object.assign({}, D.fleet.hq.captain));
  const pack = Object.assign({}, r.pack, { people }); for (const k in extraRes) pack.res[k] = (pack.res[k] || 0) + extraRes[k];
  const e = X.makeHQShip(pack); if (e) { HOME.hqDrop(r.id); return e; } X.S.cfg.bgRun = true; X.S.cfg.offlineMode = 'paused';
  const H = HOME.S; H.localSt = H.localSt || {}; H.localSt[r.id] = { kind: 'hq', name: r.pack.name, org: r.pack.org, sys: X.S.map.here, founder: HOME.bareShip(H.shipName), data: X.serialize(), at: Date.now() };
  STA.keep[r.id] = { X, local: true, savedAt: Date.now() }; AUDIO.play('confirm'); toast('🚀 The ' + r.pack.name + ' is ' + r.pack.org.name + '’s ship now. Take its helm from 🚢 Vessels.', 7000); return ''; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hqset]'); if (!b || !S) return; e.preventDefault(); let o; try { o = JSON.parse(b.dataset.hqset); } catch (er) { return; } closeSheet(true); openHQSetup(o); });
function hqShipLine(org, kind) {   // on the Fronts card and the company card
  if (!HQON() || !org) return ''; const x = org.ship && (HOME.S.localSt || {})[org.ship];
  if (x) { const sy = HOME.sysOf(String(x.sys || '').replace(/^>/, '')); return `<p style="margin:4px 0;font-size:.88rem">🚀 Ship: <strong>the ${esc(x.name)}</strong> <span class="muted">· ${String(x.sys || '').startsWith('>') ? 'under way to ' : 'at '}${esc(sy ? sy.name : 'a star')}</span> <button class="btn small" data-hqhelm="${esc(org.ship)}">Take the helm</button> <button class="btn small" data-hqcrew="${esc(org.ship)}">👥 Crew…</button></p>`; }
  return `<p style="margin:4px 0;font-size:.88rem">🚀 No ship yet. <button class="btn small" data-hqset='${esc(JSON.stringify(kind === 'company' ? { org: { kind: 'company' } } : { org: { kind: 'front', id: org.id } }))}'>Get it a ship…</button></p>`; }
function openHQCrew(id) {   // v0.169: crew for a headquarters ship: from ours, willing prisoners, or cartel hires
  const x = (HOME.S.localSt || {})[id], X = stationEngine(id); if (!x || !X) return toast('That ship is still loading.'); if (window.SIM !== HOME) return toast('Do this from our own ship’s helm.'); tip('panel:hqcrew');
  const sys = String(x.sys || '').startsWith('>') ? null : x.sys, pick = [], wp = [], here = !HOME.S.map.trip && sys === HOME.S.map.here, R = D.fleet.hq;
  const ppl = S.order.map(q => S.people[q]).filter(p => p && !p.isCaptain && S.heir !== p.id && ['active', 'asleep'].includes(p.state)), wil = (S.prisoners || []).filter(q => q.mood === 'willing');
  const o = { key: 'hqsend', people: ppl, picked: pick, cols: [{ id: 'st', label: 'Now', val: p => p.state === 'asleep' ? 'asleep' : 'awake', show: p => p.state === 'asleep' ? '❄ Asleep' : '● Awake' }].concat(personCols()), sortDefault: 'name', teamLabel: 'Crossing over', onPick: ids => { pick.length = 0; pick.push(...ids); draw(); }, redraw: () => draw() };
  const draw = () => { const hw = SIM.hqHireWhy(1, sys);
    openSheet(`<h2>👥 Crew for the ${esc(x.name)}</h2>${here ? '' : `<p class="warn">It’s ${sys ? 'at ' + esc((SIM_sys(sys) || {}).name || 'another system') : 'under way'}: bring it to us (or go to it) to move people. Hires come where it is.</p>`}
      <div class="hqgrid"><div><h3 style="margin:6px 0 2px">From our crew</h3>${pkReg(o)}<button class="btn small primary" id="hqsgo"${here && pick.length ? '' : ' aria-disabled="true"'}>Send ${pick.length || ''} over</button>
      <p class="muted" style="font-size:.84rem">Sleepers need a cryo bay aboard it first.</p></div><div>
      <h3 style="margin:6px 0 2px">Willing prisoners</h3>${wil.length ? wil.map(q => `<label class="row" style="min-height:36px"><input type="checkbox" data-hqw="${esc(q.id)}"${wp.includes(q.id) ? ' checked' : ''}> ${esc(q.name.first + ' ' + q.name.last)} <span class="muted" style="font-size:.82rem">· ${esc(SIM.peopleName ? SIM.peopleName(q.pid) : q.pid)}, from the ${esc(q.from)}</span></label>`).join('') + `<button class="btn small" id="hqwgo"${here && wp.length ? '' : ' aria-disabled="true"'}>They sign on</button>` : '<p class="muted">Nobody in our brig has asked to join.</p>'}
      <h3 style="margin:10px 0 2px">Cartel hires</h3><p class="muted" style="font-size:.84rem;margin:0 0 4px">${R.hireCost} credits a head, from whichever cartel works this system.</p><div class="row" style="gap:6px;align-items:flex-end"><label class="field" style="margin:0;width:90px"><span>How many</span><input type="number" id="hqhn" min="1" max="10" value="2"></label><button class="btn small" id="hqhgo"${hw && !/How many|credits/.test(hw) ? ' aria-disabled="true"' : ''}>Hire</button></div>${hw && !/How many|credits/.test(hw) ? `<p class="muted" style="font-size:.84rem">${esc(hw)}</p>` : ''}</div></div>`, sh => {
      const box = sh.querySelector('.sheet'); if (box) box.classList.toggle('hqwide', isWide());
      const give = async (recs, undo) => { const e = X.hqTakePeople(recs); if (e) { if (undo) HOME.hqUndo(recs); AUDIO.play('error'); return toast(e); } storeStation(id, X, false).catch(() => {}); AUDIO.play('confirm'); toast('👥 ' + recs.length + ' aboard the ' + x.name + '.'); pick.length = 0; wp.length = 0; draw(); };
      sh.querySelector('#hqsgo').onclick = () => { const r = HOME.hqSendPeople(pick.slice(), id, x.name, sys); if (r.error) return toast(r.error); give(r.people, true); };
      sh.querySelectorAll('[data-hqw]').forEach(c => c.onchange = () => { const v = c.dataset.hqw; if (c.checked) wp.push(v); else wp.splice(wp.indexOf(v), 1); draw(); });
      const wg = sh.querySelector('#hqwgo'); if (wg) wg.onclick = () => { const r = HOME.hqCaptives(wp.slice(), sys); if (r.error) return toast(r.error); give(r.people, false); };
      sh.querySelector('#hqhgo').onclick = () => { const n = Math.max(1, Math.min(10, +sh.querySelector('#hqhn').value || 1)), r = HOME.hqHire(n, sys); if (r.error) return toast(r.error); give(r.people, false); };
    }); };
  draw(); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hqcrew]'); if (!b || !S) return; e.preventDefault(); openHQCrew(b.dataset.hqcrew); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hqhelm]'); if (!b || !S) return; e.preventDefault(); takeHelm(b.dataset.hqhelm); });
function heldHTML() {
  if (!FACON() || !SIM.heldPeople) return ''; const H = SIM.heldPeople(), B = (S.heldBack || []).map(id => S.people[id]).filter(Boolean); if (!H.length && !B.length) return '';
  const fateW = { prison: 'in prison', camp: 'in a labour camp', ransom: 'held for ransom' };
  return `<section class="card" id="heldcard"><h3 style="margin:0 0 4px">⚖ Our people held</h3><ul class="plain" style="font-size:.9rem">${H.map(p => `<li style="margin:4px 0">${p.isCaptain ? '👤' : '🧍'} <strong>${esc(SIM.fullName(p))}</strong>${p.line ? ' (once our captain)' : ''}: ${fateW[p.held.fate] || 'held'} by ${esc(p.held.fname)}${p.held.until ? ', about ' + Math.max(1, Math.ceil((p.held.until - S.t) / SIM.DAY / 30)) + ' months left' : ''}. <button class="btn small" data-buyback="${p.id}">💰 Buy them back (${p.held.ransom})</button>${(() => { const c = (S.contracts || []).find(x => x.type === 'breakout' && x.pid === p.id); if (!c) return ''; const sy = SIM_sys(c.sys), here = c.sys === S.map.here && !S.map.trip;
      return here && window.SIM === HOME ? ` <button class="btn small" data-breakgo="${esc(c.id)}">🔓 Plan a breakout</button>` : `<br><span class="muted" style="font-size:.84rem">🔓 Held at ${esc(sy ? sy.name : 'their home system')}: fly there to plan a breakout (a crime there).</span>`; })()}</li>`).join('')}
    ${B.map(p => `<li style="margin:6px 0">🎉 <strong>${esc(SIM.fullName(p))}</strong> is back (${esc(p.heldBack.why)}).${p.line && !p.isCaptain ? ` <button class="btn small primary" data-wb="${p.id}:1">Take command again</button> <button class="btn small" data-wb="${p.id}:0">Serve as crew</button>` : ` <button class="btn small primary" data-wb="${p.id}:0">Welcome them back</button>`}</li>`).join('')}</ul></section>`;
}
document.addEventListener('click', e => {
  { const g = e.target.closest && e.target.closest('[data-breakgo]'); if (g && S) { e.preventDefault(); UI.mission = Object.assign(UI.mission || { team: [], supplies: false }, { type: 'breakout', target: g.dataset.breakgo }); UI.tab = 'missions'; UI.spaceSeg = 'missions'; tip('panel:breakout'); renderGame(); return; } }
  const r = e.target.closest && e.target.closest('[data-buyback]'); if (r && S && SIM.buyBackHeld) { e.preventDefault(); const er = SIM.buyBackHeld(r.dataset.buyback); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); return; }
  const w = e.target.closest && e.target.closest('[data-wb]'); if (w && S && SIM.welcomeBack) { e.preventDefault(); const [id, c] = w.dataset.wb.split(':'); const er = SIM.welcomeBack(+id || id, c === '1'); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); }
});
function ixWatch() {   // something pulled us out of transit: by default, pause and ask
  if (!SIM.threats || !FACON()) return; UI.ixSeen = UI.ixSeen || {}; const t = SIM.threats().find(x => x.kind === 'interdict' && !UI.ixSeen[x.id]); if (!t) return; UI.ixSeen[t.id] = 1;
  AUDIO.play('alert'); if ((S.cfg.interdict || 'ask') === 'ask' && !UI.paused) setPaused(true); toast(t.text.replace(/: Space → Factions\.?$/, '.') + ' Answer in Space → Factions.', 8000); announce(t.text);
}
/* v0.151: trails and investigators */
function investigatorsHTML() {
  if (!FACON() || !SIM.trailsList || !D.factions.trails || S.cfg.switches.investigators === false) return ''; const L = SIM.trailsList().filter(x => x.word !== 'cold' || x.inv); if (!L.length) return ''; tip('panel:investigators');
  const T = D.factions.trails, sysN = id => esc((SIM_sys(id) || {}).name || 'somewhere'), mark = { hot: '▲▲ hot', clear: '▲ clear', faint: '△ faint', cold: '▽ cold' };
  const others = fid => { const seen = {}; return (S.map.trip ? [] : SIM.factionsIn(S.map.here)).map(x => x.f).concat(L.map(x => x.f)).filter(f => f.id !== fid && !f.fixed && !seen[f.id] && (seen[f.id] = 1)); };
  return `<section class="card" id="investigators"><h3 style="margin:0 0 4px">🔎 Our trail</h3><p class="muted" style="margin:0 0 6px;font-size:.86rem">What each faction could pin on us, and where. Deeds in one place add up fast; deeds spread far apart don’t. Lying low lets a trail fade.</p>
    <ul class="plain" style="font-size:.9rem">${L.map(x => { const i = x.inv, P = i && SIM.invPers(i), btn = (a, l, dis) => `<button class="btn small" data-inv="${i ? i.id : ''}:${a}"${dis ? ' aria-disabled="true"' : ''}>${l}</button>`;
      return `<li style="margin:6px 0;padding:6px 0;border-bottom:1px solid #ffffff14"><strong>${esc(x.f.name)}</strong><br><span>Trail ${mark[x.word]} (${Math.round(x.v)}) around ${sysN(x.sys)}</span>
      ${i ? `<p style="margin:4px 0">${i.payroll ? '💰' : '🔎'} <strong>${esc(i.name)}</strong> · ${esc(P.label)} (${esc(P.about)}) · ${i.payroll ? 'on our payroll (' + T.retainer + ' credits a week)' : (i.stage === 'case' ? 'has a case: ' : 'asking questions: ') + Math.min(100, Math.round(i.prog / T.exposure * 100)) + '% of the way to making it public'} · in ${sysN(i.sys)}</p>
        <div class="row" style="gap:6px;flex-wrap:wrap">${i.payroll ? btn('stop', 'Stop paying them') : `${btn('bribe', '💰 Bribe (' + T.bribeCost * (i.stage === 'case' ? 2 : 1) + ')')}${btn('scare', '😠 Lean on them')}${others(x.f.id).length ? `<select data-invframe="${i.id}" aria-label="Who to frame">${others(x.f.id).slice(0, 8).map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select>${btn('frame', '🃏 Frame them (' + T.frameCost + ')')}` : ''}${btn('remove', '⚔ Remove them', SIM.invRemoveWhy(i.id))}`}</div>${!i.payroll && SIM.invRemoveWhy(i.id) ? `<p class="muted" style="margin:4px 0 0;font-size:.82rem">To remove them: ${esc(SIM.invRemoveWhy(i.id))}</p>` : ''}` : `<span class="muted" style="font-size:.84rem"> · ${x.word === 'faint' ? 'rumours: nobody’s asking yet' : x.word === 'cold' ? 'fading' : 'someone will start asking soon'}</span>`}</li>`; }).join('')}</ul></section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-inv]'); if (!b || !S || !SIM.invBribe) return; e.preventDefault(); const [id, a] = b.dataset.inv.split(':');
  if (a === 'remove') { const why = SIM.invRemoveWhy(id); if (why) return toast(why); const o = SIM.invBattle(id); SIM.invRemove(id); if (o) openBattlePrep(o); return; }
  const fr = document.querySelector(`[data-invframe="${id}"]`), er = a === 'bribe' ? SIM.invBribe(id) : a === 'scare' ? SIM.invScare(id) : a === 'frame' ? SIM.invFrame(id, fr && fr.value) : a === 'stop' ? SIM.invStopPaying(id) : '';
  if (er) { AUDIO.play('error'); return toast(er); } AUDIO.play('confirm'); renderAll(); focusSel('#investigators');
});
function wantedHTML() {
  if (!FACON() || !SIM.liveBounties) return ''; const L = SIM.liveBounties(); if (!L.length) return ''; tip('panel:wanted');
  const here = S.map.trip ? [] : SIM.factionsIn(S.map.here).map(x => x.f), cartel = here.some(f => f.type === 'cartel');
  return `<section class="card" id="wanted"><h3 style="margin:0 0 4px">🎯 Wanted (Heat ${SIM.heat()})</h3><p class="muted" style="margin:0 0 4px;font-size:.86rem">Bounties on our heads. Hunters come where the poster or its friends are; the more Heat, the more often. A bounty ends when its hunters give up, when enough time passes without trouble, or when we pay.</p><ul class="plain" style="font-size:.88rem">${L.map(b => `<li style="margin:5px 0"><strong>${b.amount} credits</strong> from <button class="linkish" data-faction="${esc(b.f)}">${esc(b.fname)}</button> (${esc(b.why.replace(/_/g, ' '))}) · ${b.tries} hunter${b.tries === 1 ? '' : 's'} willing<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:3px">${here.some(f => f.id === b.f) ? `<button class="btn small" data-bpay="${b.id}:full">⚖ Settle with them (${b.amount})</button>` : ''}${cartel ? `<button class="btn small" data-bpay="${b.id}:cartel">🃏 Through the cartel (${Math.round(b.amount * D.factions.heat.bounty.cartelMul)})</button>` : ''}</div></li>`).join('')}</ul></section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-thr]'); if (b && S && SIM.threatAnswer) { e.preventDefault(); const [id, a] = b.dataset.thr.split(':');
    if (a === 'fight') { const o = SIM.threatBattle(id); SIM.threatAnswer(id, 'fight'); if (o) openBattlePrep(o); return; }
    if (a === 'surrender') return openSurrender(id);
    const er = SIM.threatAnswer(id, a); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); return; }
  const p = e.target.closest && e.target.closest('[data-bpay]'); if (p && S && SIM.payBounty) { e.preventDefault(); const [id, how] = p.dataset.bpay.split(':'); const er = SIM.payBounty(id, how === 'cartel' ? 'cartel' : 'full'); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); }
});
/* ---------- v0.145: the shady side: places and traders ---------- */
const SHADYON = () => FACON() && !!D.factions.shady && !!SIM.deedWhy;
function openShady(vid) {
  tip('panel:shady'); const v = SIM.villageById(vid); if (!v) return; const held = (S.holdings || []).some(h => h.vid === vid), why = SIM.deedWhy(vid), f = (SIM.factionsAt(vid)[0] || {}).f, pop = v.size || 0, rk = (S.rackets || {})[vid];
  const row = (id, icon, label, about, extra) => `<div class="card" style="padding:8px;margin:6px 0"><strong>${icon} ${label}</strong><p style="margin:4px 0;font-size:.88rem">${about}</p><button class="btn small" data-shady="${id}"${why || extra ? ' disabled' : ''}>${label}</button>${extra ? ` <span class="muted" style="font-size:.84rem">${esc(extra)}</span>` : ''}</div>`;
  openSheet(`<h2>⚠ ${esc(v.name)}: the shady side</h2>${asFrontHTML(v.sys || S.map.here)}<p class="muted" style="margin:0 0 6px;font-size:.88rem">About ${pop} ${esc(SIM.peopleName ? SIM.peopleName(v.pid) : v.pid)} live here${f ? ', run mostly by ' + esc(f.name) : ''}. Anything here is a crime against them if it’s seen. Their friends will turn on us, their rivals may quietly approve, and the crew will have feelings about it.</p>${why ? `<p class="warn">${esc(why)}</p>` : ''}
    ${row('racket', '💰', 'Protection racket', 'Demand ' + SIM.racketAmount(v) + ' credits now and every week, collected in person. They may pay, or their defenders come out (a fight).', rk ? 'They already pay us.' : '')}
    ${row('raid', '⚔', 'Raid', 'Fight their defenders, then take their stock, some credits, and maybe captives. Their output drops for days.')}
    ${row('blockade', '⛔', 'Blockade', 'Sit in their system so nothing gets in or out. Prices there soar and they starve while we stay.', S.blockade ? 'We’re already blockading somewhere.' : '')}
    ${row('sabotage', '🔧', 'Sabotage', 'Slip people in and wreck one of their works. Quiet, and hard to see.')}
    ${row('occupy', '🏴', 'Occupy', 'Fight their defenders, then leave ' + D.factions.shady.hold.occupy.garrison + ' crew as a garrison. A share of what they make is ours to collect. They’ll resist over time.', held ? 'We already hold it.' : SIM.garrisonWhy('occupy'))}
    ${row('commandeer', '🏴', 'Commandeer', 'Fight their defenders and take it over: all its output, worked by the people who choose to stay. Needs ' + D.factions.shady.hold.commandeer.garrison + ' crew as a garrison; the strongest resistance and response.', held ? 'We already hold it.' : SIM.garrisonWhy('commandeer'))}
    ${row('raze', '🔥', 'Raze', 'Fight their defenders, then burn it to the ground. We decide what happens to the people. There’s no undoing it.')}
    ${(() => { if (!SIM.coupWhy || !(SIM.fronts && SIM.fronts().length)) return ''; const F = S.asFront && SIM.frontById(S.asFront); const cw = F ? SIM.coupWhy(F.id, vid) : 'Pick a front under Do it as first: coups are done through a front.';
      return `<div class="card" style="padding:8px;margin:6px 0"><strong>🗳 Coup</strong><p style="margin:4px 0;font-size:.88rem">Pay the angry to rise up${F ? ', with ' + esc(F.name) + ' behind it' : ''}, and take the land from whoever holds it. Only where people are unhappy or worse. ${F && !cw ? 'Cost ' + SIM.coupCost(vid) + ' credits (dirty money first); chance about ' + Math.round(SIM.coupChance(F, vid) * 100) + '%.' : ''} Fail, and they know who paid.</p><button class="btn small" id="shcoup"${cw ? ' disabled' : ''}>🗳 Back a coup</button>${cw ? ` <span class="muted" style="font-size:.84rem">${esc(cw)}</span>` : ''}</div>`; })()}
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="shx">Close</button></div>`, sh => {
    sh.querySelector('#shx').onclick = () => closeSheet();
    { const cb = sh.querySelector('#shcoup'); if (cb) cb.onclick = () => { const F = SIM.frontById(S.asFront); if (!F || !confirm('Back a coup at ' + v.name + ' through ' + F.name + '?')) return; const er = SIM.coup(F.id, vid); if (er) { AUDIO.play('error'); return toast(er); } tip('panel:frontsvc'); AUDIO.play('confirm'); closeSheet(); renderAll(); }; }
    sh.querySelectorAll('[data-shady]').forEach(b => b.onclick = () => { const k = b.dataset.shady;
      const warn = { racket: 'Start a protection racket on ' + v.name + '? The ' + SIM.peopleName(v.pid) + ' will remember it, and anyone watching will tell.', raid: 'Raid ' + v.name + '? It starts a fight with their defenders.', blockade: 'Blockade ' + v.name + '? People there will go hungry while we stay.', sabotage: 'Sabotage ' + v.name + '?', raze: 'Raze ' + v.name + '? About ' + pop + ' people live there. It starts a fight; if we win, the place is gone for good.', occupy: 'Occupy ' + v.name + '? It starts a fight; if we win, crew stay behind as a garrison.', commandeer: 'Take over ' + v.name + '? It starts a fight; if we win, crew stay behind and the place works for us.' }[k];
      if (!confirm(warn)) return; let er = '';
      if (k === 'racket') { er = SIM.startRacket(vid); if (er === 'fight') { closeSheet(true); toast('They refuse. Their defenders are coming out.'); return openBattlePrep(SIM.deedBattle('racket', vid)); } }
      else if (k === 'blockade') er = SIM.startBlockade(vid); else if (k === 'sabotage') er = SIM.sabotage(vid);
      else { er = SIM.startDeed(k, vid); if (!er) { closeSheet(true); return openBattlePrep(SIM.deedBattle(k, vid)); } }
      if (er) return toast(er); AUDIO.play('alert'); closeSheet(); renderAll(); });
  });
}
function holdingsHTML() {
  const H = S.holdings || []; if (!SHADYON() || !H.length) return ''; tip('panel:holdings');
  return `<section class="card" id="holdcard"><h3 style="margin:0 0 4px">🏴 Holdings</h3><ul class="plain" style="font-size:.88rem">${H.map(h => { const v = SIM.villageById(h.vid), st = Object.keys(h.store), n = st.reduce((a, g) => a + h.store[g], 0), here = !S.map.trip && v && S.map.here === v.sys;
    return `<li style="margin:6px 0;display:block"><strong>${esc(v ? v.name : h.vid)}</strong> · ${holdKindText(h)} · garrison ${h.garrison.length} · ${h.kind === 'owned' || h.kind === 'business' ? 'contentment ' + Math.round(h.content == null ? 60 : h.content) + ', unrest ' + Math.round(h.resist) : 'resistance ' + Math.round(h.resist)} of ${D.factions.shady.hold.uprising}<br><span class="muted">${n ? n + ' units waiting: ' + st.map(g => h.store[g] + ' ' + esc(D.commodities.goods[g].label.toLowerCase())).join(', ') : 'Nothing waiting yet.'}</span>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:3px"><button class="btn small" data-hold="${h.id}:collect"${here && n ? '' : ' disabled'}>Collect${here ? '' : ' (be there)'}</button>${OWNON() ? `<button class="btn small" data-holdopen="${h.id}">Manage</button>` : ''}${OWNON() && h.empty && !h.charter && D.commodities.charters ? Object.keys(D.commodities.charters.types).map(k => { const T = D.commodities.charters.types[k], w = SIM.charterWhy(h.id, k); return `<button class="btn small" data-charter="${h.id}:${k}"${w ? ` disabled title="${esc(w)}"` : ''}>${T.icon} Charter: ${esc(T.label)}</button>`; }).join('') : ''}${h.charter ? ` <span class="muted">${esc(D.commodities.charters.types[h.charter].icon + ' ' + D.commodities.charters.types[h.charter].label)}</span>` : ''}<button class="btn small" data-hold="${h.id}:give">Give it up</button></div></li>`; }).join('')}</ul><p class="muted" style="margin:0;font-size:.82rem">Resistance grows every day; a bigger garrison slows it. At the top they rise: be there to fight, or lose it.</p></section>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hold]'); if (!b || !S || !SIM.collectHolding) return; e.preventDefault(); const [vid, a] = b.dataset.hold.split(':'); if (a === 'give' && !confirm('Give it up and bring the garrison home?')) return; const er = a === 'give' ? SIM.giveUpHolding(vid, false) : SIM.collectHolding(vid); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); });
function shadyStatusHTML() {
  if (!SHADYON()) return ''; const out = [];
  if (S.razePending) { const v = SIM.villageById(S.razePending); out.push(`<section class="card" id="razecard" style="border-color:#e05050"><h3 style="margin:0 0 4px">🔥 ${esc(v ? v.name : 'The place')}: the people</h3><p style="margin:0 0 6px;font-size:.9rem">The defenders are beaten. What happens to the people who live there?</p><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" data-raze="flee">Let them flee</button><button class="btn small" data-raze="prisoners">Take prisoners (as many as the brig holds)</button><button class="btn small" data-raze="none">No quarter</button></div><p class="muted" style="margin:4px 0 0;font-size:.82rem">Some may die even when fleeing. No quarter is the worst for our name, our standing and the crew.</p></section>`); }
  if (S.blockade) { const v = SIM.villageById(S.blockade.vid); out.push(`<section class="card" id="blockcard"><h3 style="margin:0 0 4px">⛔ Blockading ${esc(v ? v.name : '')}</h3><p style="margin:0 0 6px;font-size:.88rem">Day ${Math.floor((S.t - S.blockade.since) / SIM.DAY) + 1}. It holds while we stay in this system.</p><button class="btn small" data-blift="1">Lift the blockade</button></section>`); }
  const R = S.rackets || {}, ks = Object.keys(R); if (ks.length) out.push(`<section class="card" id="racketcard"><h3 style="margin:0 0 4px">💰 Paying us</h3><ul class="plain" style="font-size:.88rem">${ks.map(k => { const v = SIM.villageById(k), r = R[k], due = S.t >= r.next; return `<li style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin:4px 0"><span>${esc(v ? v.name : k)}: ${r.amount} credits a week${due ? ' · <strong>due</strong>' : ' · next in ' + Math.ceil((r.next - S.t) / SIM.DAY) + ' days'}</span><span><button class="btn small" data-rk="${k}:collect"${due ? '' : ' disabled'}>Collect</button> <button class="btn small" data-rk="${k}:drop">Stop</button></span></li>`; }).join('')}</ul></section>`);
  return out.join('');
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-raze],[data-blift],[data-rk],[data-trd]'); if (!t || !S || !SIM.razeChoose) return; e.preventDefault(); let er = '';
  if (t.dataset.raze) { if (t.dataset.raze === 'none' && !confirm('No quarter? Almost everyone there will die.')) return; er = SIM.razeChoose(t.dataset.raze); }
  else if (t.dataset.blift) er = SIM.liftBlockade('we lifted it'); else if (t.dataset.rk) { const [k, a] = t.dataset.rk.split(':'); er = a === 'collect' ? SIM.collectRacket(k) : SIM.dropRacket(k); }
  else if (t.dataset.trd) { const [a, fid] = t.dataset.trd.split('|'); if (a === 'shake') { if (!confirm('Demand their cargo?')) return; er = SIM.shakeDown(fid); if (er && /refuse/.test(er)) { toast(er); closeSheet(); return renderAll(); } }
    else { if (!confirm(a === 'destroy' ? 'Destroy them? It starts a fight, and nobody aboard survives if we win.' : 'Attack them for their cargo? It starts a fight.')) return; er = SIM.startTraderDeed(a, fid); if (!er) { closeSheet(true); return openBattlePrep({ mission: 'skirmish', tier: 1, faction: 'merchants', deed: a }); } } }
  if (er) return toast(er); AUDIO.play('alert'); if (UI.sheet) closeSheet(); renderAll(); });
/* ---------- v0.147: the Galaxy Market, buying in, holdings to run, the residents' choice ---------- */
const OWNON = () => FACON() && TRADEON() && !!(D.commodities.own) && !!SIM.stakeValue;
function viewMarketScreen(m) {
  if (!TRADEON()) { m.innerHTML = '<section class="card"><p class="muted">Trade goods are switched off in Settings → Admin.</p></section>'; return; }
  tip('space:market'); const sy = SIM_sys(S.map.here) || {}, br = sy.br && sy.br !== '*' ? sy.br : '', known = SIM.vstate().known, places = [];
  for (const q of S.map.systems) if ((q.br || '') === br && q.id !== D.cluster.home.id) for (const v of SIM.villagesIn(q.id)) if (known[v.id] && !SIM.isRuined(v.id)) { const mk = SIM.marketOf(v.id); if (mk) places.push({ v, mk }); }
  if (!br) for (const c of S.colonies || []) if (!c.indep) { const mk = SIM.marketOf('col:' + c.id); if (mk) places.push({ v: mk.v, mk }); }
  const grp = UI.mkGroup || 'all', goods = Object.keys(D.commodities.goods).filter(g => grp === 'all' || D.commodities.goods[g].group === grp), C = SIM.cargo();
  const rows = goods.map(g => { let lo = null, hi = null, makers = 0; for (const x of places) { const r = x.mk.rows.find(y => y.good === g); if (!r) continue; if (r.made && r.stock > 0 && (!r.banned || r.under)) { makers++; if (!lo || r.buy < lo.p) lo = { p: r.buy, v: x.v }; } if (r.canSell && (!hi || r.sell > hi.p)) hi = { p: r.sell, v: x.v }; } return { g, G: D.commodities.goods[g], lo, hi, makers, sc: SIM.scarcity(br, g) }; });
  const news = SIM.ledgerAll().filter(e => (e.k === 'out' || e.k === 'ruin') && e.p).slice(0, 6).map(e => { const v = SIM.villageById(e.p); return v ? `${e.k === 'ruin' ? '🔥 ' + esc(v.name) + ' lies in ruins' : '📉 ' + esc(v.name) + ' is making less' + (e.g ? ' ' + esc(D.commodities.goods[e.g].label.toLowerCase()) : '')}` : ''; }).filter(Boolean);
  m.innerHTML = `<section class="card"><h3 style="margin:0 0 4px">Galaxy market</h3><p class="muted" style="margin:0 0 6px;font-size:.88rem">Prices at the ${places.length} market${places.length === 1 ? '' : 's'} we've found in this galaxy. Buy where it's cheap, sell where it's dear. A good made less anywhere gets dearer everywhere.</p>
    <div class="pal" role="group" aria-label="Group" style="flex-wrap:wrap">${['all'].concat(Object.keys(D.commodities.groups)).map(k => `<button data-mkgrp="${k}" aria-pressed="${grp === k}">${k === 'all' ? 'All' : esc(D.commodities.groups[k].shape + ' ' + D.commodities.groups[k].label)}</button>`).join('')}</div></section>
    <section class="card" id="mkhold">${cargoHTML().replace('<details id="cargobox"', '<details id="cargobox2"')}</section>
    ${shareExchangeHTML(br)}
    ${news.length ? `<section class="card"><h3 style="margin:0 0 4px">News</h3><ul class="plain" style="font-size:.88rem">${news.map(n => `<li>${n}</li>`).join('')}</ul></section>` : ''}
    <section class="card" id="mktable"><ul class="plain">${rows.map(x => `<li style="margin:6px 0;display:block"><strong>${goodTag(x.G)} ${esc(x.G.label)}</strong>${C[x.g] ? ` <span class="muted">· ${C[x.g]} aboard</span>` : ''}${x.sc > 1.05 ? ` <span class="warn">· scarce ×${x.sc.toFixed(1)}</span>` : ''}<br><span style="font-size:.86rem">${x.lo ? `Cheapest: ${CR(x.lo.p)} at ${esc(x.lo.v.name)}, <button class="linkish slink" data-sys="${esc(x.lo.v.sys)}">${esc((SIM_sys(x.lo.v.sys) || {}).name || '')}</button>` : '<span class="muted">Nobody we know sells it</span>'} · ${x.hi ? `Best price: ${CR(x.hi.p)} at ${esc(x.hi.v.name)}, <button class="linkish slink" data-sys="${esc(x.hi.v.sys)}">${esc((SIM_sys(x.hi.v.sys) || {}).name || '')}</button>` : '<span class="muted">nobody we know buys it</span>'}${x.makers ? ` · <span class="muted">made at ${x.makers} place${x.makers === 1 ? '' : 's'} we know</span>` : ''}</span></li>`).join('')}</ul></section>`;
  m.querySelectorAll('[data-mkgrp]').forEach(b => b.onclick = () => { UI.mkGroup = b.dataset.mkgrp; renderMain(); });
}
function openStakes(vid) {
  tip('panel:stakes'); const draw = msg => {
    const v = SIM.villageById(vid); if (!v) return; const O = D.commodities.own, land = SIM.landHolder(vid), fs = SIM.factionsAt(vid).map(x => x.f), sat = SIM.satisfaction(vid);
    openSheet(`<h2>💼 Buy in: ${esc(v.name)}</h2>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}<p style="margin:0 0 6px;font-size:.88rem">People here are <strong>${esc(SIM.satisfactionWord(sat))}</strong> with how they're run (${sat}/100). The land holder rules the place; businesses run their own work. Buy a stake in either, and buy more later: 50% or more and it's ours to run. Stakes pay a weekly dividend. Friends sell to Friendly captains; control needs Allied, unless they're desperate.</p>
      ${fs.length ? '' : '<p class="muted">Nobody here is selling: Landfall’s councils aren’t for sale.</p>'}<ul class="plain">${fs.map(f => { const have = (SIM.stakes()[f.id] || 0), val = SIM.stakeValue(f.id), left = 100 - have; const btn = pct => { const w = SIM.stakeWhy(f.id, pct); return `<button class="btn small" data-stk="${f.id}:${pct}"${w ? ` disabled title="${esc(w)}"` : ''}>+${Math.min(pct, left)}% (${CR(Math.round(val * Math.min(pct, left) / 100))})</button>`; }; const w0 = SIM.stakeWhy(f.id, O.steps[0]);
        return `<li class="card" style="padding:8px;margin:6px 0;display:block"><strong>${typeIcon(f.type)} ${esc(f.name)}</strong>${land && land.id === f.id ? ' · 🏞 <strong>the land</strong>' : ' · business'} · we hold ${have}% · whole worth about ${CR(val)}<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${left > 0 ? O.steps.filter(p => p < left).map(btn).join('') + btn(left).replace('>+' + left + '%', '>The rest: ' + left + '%') : '<span class="ok">✔ All ours</span>'}${have ? ` <button class="btn small" data-stksell="${f.id}">Sell ${Math.min(10, have)}% back</button>` : ''}</div>${w0 && left > 0 ? `<p class="muted" style="margin:4px 0 0;font-size:.84rem">${esc(w0)}</p>` : ''}</li>`; }).join('')}</ul>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="stx">Close</button></div>`, sh => {
      sh.querySelector('#stx').onclick = () => { closeSheet(); renderMain(); };
      sh.querySelectorAll('[data-stk]').forEach(b => b.onclick = () => { const [fid, pct] = b.dataset.stk.split(':'); const e = SIM.buyStake(fid, +pct); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); if (S.landPending) { closeSheet(); return renderAll(); } draw('Done.'); });
      sh.querySelectorAll('[data-stksell]').forEach(b => b.onclick = () => { if (!confirm('Sell part of our stake back for less than it’s worth?')) return; const e = SIM.sellStake(b.dataset.stksell, 10); if (e) return toast(e); renderTop(); draw('Sold.'); });
    }); };
  draw();
}
function openHolding(vid) {
  tip('panel:holding'); const draw = msg => {
    const h = (S.holdings || []).find(x => x.id === vid) || (S.holdings || []).find(x => x.vid === vid), v = h && SIM.villageById(h.vid); if (!h || !v) return closeSheet(); const M = D.commodities.own.manage, m = SIM.marketOf(vid), made = m ? m.rows.filter(r => r.made && !r.G.live) : [], cost = M.levelCost[h.level || 0];
    openSheet(`<h2>🏴 ${esc(v.name)}</h2>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}<p class="muted" style="margin:0 0 6px;font-size:.88rem">${holdKindText(h)} · legitimacy ${h.legit || 0}/100${h.content != null && (h.kind === 'owned' || h.kind === 'business') ? ' · contentment ' + Math.round(h.content) + '/100' : ''} · output ×${SIM.holdingOut(h).toFixed(2)}</p>
      <p style="margin:0 0 4px"><strong>Invest</strong> (level ${h.level || 0} of ${M.levels}): ${cost ? Object.keys(cost).map(k => k === 'credits' ? CR(cost[k]) : cost[k] + ' ' + esc(D.commodities.goods[k].label.toLowerCase())).join(', ') + ` <button class="btn small" id="hinv">Invest</button>` : '<span class="ok">fully built up</span>'}</p>
      <label class="field"><span>Focus</span><select id="hfocus"><option value="">Make a bit of everything</option>${made.map(r => `<option value="${r.good}"${h.focus === r.good ? ' selected' : ''}>Mostly ${esc(r.G.label.toLowerCase())}</option>`).join('')}</select></label>
      <label class="field"><span>How we treat them</span><select id="htreat">${['generous', 'fair', 'harsh'].map(t => `<option value="${t}"${(h.treat || 'fair') === t ? ' selected' : ''}>${{ generous: 'Generously: content, a little less made', fair: 'Fairly', harsh: 'Harshly: more made, more unrest' }[t]}</option>`).join('')}</select></label>
      <label class="row" style="gap:6px;font-size:.9rem;margin:4px 0"><input type="checkbox" id="hauto"${h.autosell ? ' checked' : ''}> A local manager sells the goods here each week (credits come to the treasury)</label>
      <p style="margin:6px 0 4px">Garrison: ${h.garrison.length} <button class="btn small" id="hgplus">+1</button> <button class="btn small" id="hgminus"${h.garrison.length ? '' : ' disabled'}>−1</button></p>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="hx">Close</button></div>`, sh => {
      const act = (fn, ok) => { const e = fn(); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); draw(ok); };
      sh.querySelector('#hx').onclick = () => { closeSheet(); renderMain(); };
      const inv = sh.querySelector('#hinv'); if (inv) inv.onclick = () => act(() => SIM.investHolding(vid), 'Invested.');
      sh.querySelector('#hfocus').onchange = e => act(() => SIM.setHolding(vid, 'focus', e.target.value), 'Focus set.');
      sh.querySelector('#htreat').onchange = e => act(() => SIM.setHolding(vid, 'treat', e.target.value), 'Done.');
      sh.querySelector('#hauto').onchange = e => act(() => SIM.setHolding(vid, 'autosell', e.target.checked), e.target.checked ? 'The manager will sell each week.' : 'Goods will wait for us.');
      sh.querySelector('#hgplus').onclick = () => act(() => SIM.garrisonAdjust(vid, 1), 'Posted.'); sh.querySelector('#hgminus').onclick = () => act(() => SIM.garrisonAdjust(vid, -1), 'Recalled.');
    }); };
  draw();
}
function holdKindText(h) { return h.kind === 'commandeer' ? 'ours by force (' + h.stayed + ' people stayed)' : h.kind === 'owned' ? (h.empty ? 'our land, empty' : 'our land (' + h.stayed + ' people live here)') : h.kind === 'business' ? 'a business we control' : 'occupied (' + Math.round(h.share * 100) + '% of its output)'; }
function residentsHTML() {
  if (!S.landPending || !OWNON()) return ''; const v = SIM.villageById(S.landPending.vid); if (!v) return '';
  return `<section class="card" id="landcard" style="border-color:#e0a03a"><h3 style="margin:0 0 4px">🏞 ${esc(v.name)}: the people who live there</h3><p style="margin:0 0 6px;font-size:.9rem">The land is ours to run now. About ${v.size || 50} people live here. Who stays depends on how we got it, how they feel about us and how we treat them.</p><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" data-land="stay">Let them stay (taxes, their work)</button><button class="btn small" data-land="resettle">Resettle them fairly (${CR((v.size || 50) * D.commodities.own.residents.resettlePer)})</button><button class="btn small" data-land="evict">Evict them</button></div></section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-land],[data-stkopen],[data-holdopen]'); if (!b || !S || !SIM.residentsChoose) return; e.preventDefault();
  if (b.dataset.stkopen) { if (UI.sheet) closeSheet(true); return openStakes(b.dataset.stkopen); } if (b.dataset.holdopen) { if (UI.sheet) closeSheet(true); return openHolding(b.dataset.holdopen); }
  if (b.dataset.land === 'evict' && !confirm('Drive them off their land? That’s a crime if anyone sees, and their people will remember.')) return; const er = SIM.residentsChoose(b.dataset.land); if (er) return toast(er); AUDIO.play('confirm'); renderAll(); });
/* ---------- v0.148: the Exchange, our company, charters, elections ---------- */
function shareExchangeHTML(br) {
  if (!OWNON() || !D.commodities.exchange) return ''; const L = SIM.listedCompanies(br); if (!L.length) return ''; const here = SIM.exchangeHere(), X = D.commodities.exchange;
  return `<section class="card" id="exch"><h3 style="margin:0 0 4px">📈 Exchange</h3><p class="muted" style="margin:0 0 6px;font-size:.86rem">Shares in companies and co-ops we've found: small stakes (up to ${X.max}% here) that pay a weekly dividend and rise and fall with how the company does. Hurt a rival and ours go up. ${here ? 'We’re at an exchange.' : 'Trade them at an Exchange: a trading post, or Landfall.'}</p><ul class="plain" style="font-size:.88rem">${L.map(f => { const p = SIM.sharePrice(f.id), p0 = SIM.sharePrice(f.id, X.trendHours), d = Math.round(100 * (p - p0) / Math.max(1, p0)), have = SIM.stakes()[f.id] || 0;
    const tr = d >= 5 ? '<span class="warn">▲ up ' + d + '% today</span>' : d <= -5 ? '<span class="muted">▼ down ' + Math.abs(d) + '% today</span>' : '<span class="muted">▶ steady</span>';
    return `<li style="margin:5px 0;display:block"><button class="linkish" data-faction="${esc(f.id)}"><strong>${esc(f.name)}</strong></button> <span class="muted">· ${esc(f.placeName)}</span><br>${CR(p)} per 1% · ${tr}${have ? ' · <strong>we hold ' + have + '%</strong>' : ''}<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:3px"><button class="btn small" data-shr="${f.id}:1"${here && !SIM.shareWhy(f.id, 1) ? '' : ' disabled'}>Buy 1%</button><button class="btn small" data-shr="${f.id}:5"${here && !SIM.shareWhy(f.id, 5) ? '' : ' disabled'}>Buy 5%</button>${have ? `<button class="btn small" data-shs="${f.id}"${here ? '' : ' disabled'}>Sell 1%</button>` : ''}</div></li>`; }).join('')}</ul></section>`;
}
function companyHTML() {
  if (!OWNON() || !D.commodities.company) return ''; const co = S.company, C = D.commodities.company;
  if (!co) { const why = SIM.foundCompanyWhy(); return `<section class="card" id="cofound"><h3 style="margin:0 0 4px">🏢 A company of our own</h3><p class="muted" style="margin:0 0 6px;font-size:.86rem">A company runs the businesses and land we control: it sells what they make each week, grows within a budget, and brings us decisions. It costs ${CR(C.found.credits)} to found.</p>${why ? `<p class="muted" style="font-size:.86rem">${esc(why)}</p>` : `<label class="field"><span>Name</span><input id="coname" maxlength="40" placeholder="Name it"></label><label class="field"><span>Symbol</span><select id="coshape">${C.shapes.map(x => `<option value="${x}">${x}</option>`).join('')}</select></label><label class="field"><span>Mark</span><select id="coglyph">${C.glyphs.map(x => `<option value="${x}">${x}</option>`).join('')}</select></label><button class="btn small primary" id="cogo">Found it</button>`}</section>`; }
  tip('panel:company'); const crew = SIM.working().filter(p => !p.isCaptain), P = co.pending, E = P && C.events.find(e => e.id === P.id);
  return `<section class="card" id="cocard"><h3 style="margin:0 0 4px">🏢 ${esc(co.name)} <span aria-hidden="true">${esc(co.glyph)}</span></h3>${hqShipLine(co, 'company')}${SIM.companyReachList ? `<p style="margin:2px 0;font-size:.85rem">📍 Known in: ${SIM.companyReachList().map(id => esc((SIM_sys(id) || {}).name || id)).join(', ') || 'nowhere yet'}</p>` : ''}<p class="muted" style="margin:0 0 6px;font-size:.86rem">Runs our ${(S.holdings || []).filter(h => h.kind === 'business' || h.kind === 'owned').length} controlled holding(s). Last weeks: ${(co.log || []).slice(0, 4).map(l => CR(l.rev)).join(', ') || 'no report yet'}.</p>
    ${P && E ? `<div class="card" style="padding:8px;border-color:#e0a03a"><p style="margin:0 0 6px">${esc(P.text || E.text)}</p><div class="row" style="gap:6px;flex-wrap:wrap">${(P.choices || E.choices).map(c => `<button class="btn small" data-codec="${c.id}">${esc(c.label)}</button>`).join('')}</div></div>` : ''}
    <div class="field"><span>Manager</span> ${pickOneButton('comgr', 'Who manages the company', () => (co.manager && S.people[co.manager] && !crew.includes(S.people[co.manager]) ? [S.people[co.manager]] : []).concat(crew), co.manager, id => { const er = SIM.setCompany('manager', id || ''); if (er) toast(er); renderAll(); }, { none: 'Nobody (we run it ourselves)', cols: personCols(['leadership', 'diplomacy']), sortDefault: 'sk:leadership' })}</div>
    <label class="field"><span>How honest</span><select id="cohon"><option value="honest"${co.honesty === 'honest' ? ' selected' : ''}>Honest</option><option value="corners"${co.honesty === 'corners' ? ' selected' : ''}>Cut corners (more profit, risk of scandal)</option></select></label>
    <label class="field"><span>Growth budget (credits it may spend buying more stakes)</span><input id="cobud" type="number" min="0" step="100" value="${co.budget || 0}"></label></section>`;
}
function openElection(vid) {
  tip('panel:election'); const draw = msg => { const v = SIM.villageById(vid); if (!v) return; const why = SIM.electionWhy(vid), E = D.commodities.elections, c = (S.campaigns || {})[vid], fs = SIM.factionsAt(vid).map(x => x.f), sup = c ? SIM.electionSupport(vid) : 0;
    openSheet(`<h2>🗳 ${esc(v.name)} votes</h2>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}${why ? `<p class="warn">${esc(why)}</p>` : ''}<p style="margin:0 0 6px;font-size:.88rem">People here are ${esc(SIM.satisfactionWord(SIM.satisfaction(vid)))}: the unhappier they are, the more they want a change. Our standing and renown, help we've given, and campaigning all add support. Win and the land changes hands peacefully.</p>
      ${c ? `<p style="margin:0 0 6px">We're backing <strong>${esc(c.who === 'us' ? 'ourselves' : (SIM.factionById(c.who) || {}).name)}</strong>: about ${sup}% support (${E.needed}% wins, give or take). The vote is in ${Math.max(0, Math.round((c.until - Date.now()) / 3600e3))} hours or so.${c.rig ? ' <strong>The count is fixed.</strong>' : ''}</p>${!c.rig && SIM.rigWhy && SIM.fronts().length ? `<div class="row" style="gap:6px;align-items:flex-end;flex-wrap:wrap;margin:0 0 6px"><label class="field fsel" style="margin:0"><span>🎭 Rig it through</span><select id="elrigf">${SIM.fronts().map(F => `<option value="${esc(F.id)}">${esc(F.name)}</option>`).join('')}</select></label><button class="btn small" id="elrig">Fix the count (${D.fac.politics.rigCost})</button></div>` : ''}` : ''}
      <label class="field"><span>Candidate</span><select id="elwho"><option value="us">Ourselves${S.company ? ' (' + esc(S.company.name) + ')' : ''}</option>${fs.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Campaign (each step ${CR(E.spendPer)})</span><input id="elspend" type="number" min="0" max="${E.spendMax}" value="5"></label>
      <div class="row" style="gap:6px;justify-content:flex-end"><button class="btn small primary" id="elgo"${why ? ' disabled' : ''}>Campaign</button><button class="btn small" id="elx">Close</button></div>`, sh => {
      sh.querySelector('#elx').onclick = () => { closeSheet(); renderMain(); };
      { const rb = sh.querySelector('#elrig'); if (rb) rb.onclick = () => { const e = SIM.rigElection(vid, sh.querySelector('#elrigf').value); if (e) { AUDIO.play('error'); return toast(e); } tip('panel:politics'); AUDIO.play('confirm'); draw('The count is fixed.'); }; }
      sh.querySelector('#elgo').onclick = () => { const e = SIM.backCandidate(vid, sh.querySelector('#elwho').value, +sh.querySelector('#elspend').value); if (e) return toast(e); AUDIO.play('confirm'); renderTop(); draw('Campaigning.'); };
    }); };
  draw();
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-shr],[data-shs],[data-codec],#cogo,[data-charter],[data-claim],[data-elect],[data-colmk]'); if (!t || !S || !SIM.buyShares) return; e.preventDefault(); let er = '';
  if (t.dataset.shr) { const [f, n] = t.dataset.shr.split(':'); er = SIM.buyShares(f, +n); } else if (t.dataset.shs) er = SIM.sellShares(t.dataset.shs, 1);
  else if (t.dataset.codec) er = SIM.companyDecide(t.dataset.codec); else if (t.id === 'cogo') er = SIM.foundCompany(($('#coname') || {}).value, ($('#coshape') || {}).value, ($('#coglyph') || {}).value);
  else if (t.dataset.charter) { const [vid, type] = t.dataset.charter.split(':'); if (!confirm('Build ' + D.commodities.charters.types[type].label.toLowerCase() + ' here?')) return; er = SIM.charter(vid, type); }
  else if (t.dataset.claim) er = SIM.claimRuins(t.dataset.claim); else if (t.dataset.elect) { if (UI.sheet) closeSheet(true); return openElection(t.dataset.elect); } else if (t.dataset.colmk) { return openMarket('col:' + t.dataset.colmk); }
  if (er) return toast(er); AUDIO.play('confirm'); if (UI.sheet) closeSheet(); renderAll(); });
document.addEventListener('change', e => { const t = e.target; if (!t || !S || !SIM.setCompany) return; let er = null;
  if (t.id === 'comgr') er = SIM.setCompany('manager', t.value); else if (t.id === 'cohon') er = SIM.setCompany('honesty', t.value); else if (t.id === 'cobud') er = SIM.setCompany('budget', t.value); else return; if (er) toast(er); renderAll(); });
/* v0.105: villages, outposts and trading posts */
function villageIcon(v) { const K = D.villages.kinds[v.kind] || {}; return `<span class="lglyph" role="img" aria-label="${esc(K.label || v.kind)}" style="background:#14181c;color:${esc(K.color || '#ccc')};border-color:${esc(K.color || '#ccc')}">${K.icon || '⌂'}</span>`; }
function villageRows(sel) {
  if (!SIM.knownVillages || !D.villages || S.cfg.switches.villages === false || !SIM.chartLevel(sel)) return ''; const kv = SIM.knownVillages(sel.id), all = SIM.villageCount(sel.id), here = sel.id === S.map.here && !S.map.trip;
  if (!kv.length && !(here && all)) return '';
  return `<div style="margin:0 0 6px"><ul class="plain" style="font-size:.88rem;margin:0">${kv.map(v => `<li style="display:flex;gap:6px;justify-content:space-between;align-items:center;margin:3px 0"><span>${villageIcon(v)} <strong>${esc(v.name)}</strong> <span class="muted">· ${esc(D.villages.kinds[v.kind].label.toLowerCase())} of the ${esc(SIM.peopleName(v.pid))} on ${esc((SIM.planetById(v.planet) || {}).name || '')}</span></span><button class="btn small" data-village="${esc(v.id)}">Open</button></li>`).join('')}</ul>
    ${here && all > kv.length ? `<p class="muted" style="font-size:.84rem;margin:2px 0">The sensors hint at ${kv.length ? 'more' : 'someone'} living in this system. Stay a few days, or scan its worlds, to find them.</p>` : ''}</div>`;
}
function openVillage(vid) {
  const v = SIM.villageById(vid); if (!v) return; tip('panel:village'); const K = D.villages.kinds[v.kind], pl = SIM.planetById(v.planet) || {}, met = SIM.trafficMet(v.pid);
  const draw = (msg) => { const o = SIM.villageOffer(vid), nb = (S.colonies || []).map(c => ({ c, n: SIM.neighboursOf(c.id).find(x => x.v.id === vid) })).filter(x => x.n);
    const row = (b, side) => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:3px 0"><span>${side === 'buy' ? 'Buy' : 'Sell'} ${b.n} ${esc(b.res)} for ${CR(side === 'buy' ? b.cost : b.pay)} <span class="muted">(${b.left >= b.n ? (side === 'buy' ? b.left + ' in stock' : 'want ' + b.left) : side === 'buy' ? 'sold out for now' : 'have enough for now'}${side === 'sell' ? ', you have ' + Math.floor(S.res[b.res] || 0) : ''})</span></span><button class="btn small" data-v${side}="${esc(b.res)}"${b.left < b.n || !o.here || !met ? ' disabled' : ''}>${side === 'buy' ? 'Buy' : 'Sell'}</button></li>`;
    openSheet(`<h2>${villageIcon(v)} ${esc(v.name)}</h2><p class="muted" style="margin:0 0 6px">${esc(K.label)} of the ${esc(SIM.peopleName(v.pid))} · ${esc(pl.name || '')} · about ${v.size} people</p>${OWNON() && !SIM.isRuined(vid) ? `<p style="margin:0 0 6px;font-size:.88rem">People here are <strong>${esc(SIM.satisfactionWord(SIM.satisfaction(vid)))}</strong> with how they’re run (${SIM.satisfaction(vid)}/100).</p>` : ''}${FACON() && SIM.factionsAt(vid).length ? `<p style="margin:0 0 6px;font-size:.9rem">Run by: ${SIM.factionsAt(vid).map(x => `<button class="linkish" data-faction="${esc(x.f.id)}">${esc(x.f.name)}</button> (${x.share}%)`).join(', ')}</p>` : ''}
      <p style="font-size:.92rem">${esc(K.about)}</p>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}
      ${nb.map(x => `<p style="font-size:.9rem">🏘 Neighbours of ${esc(x.c.name)}: ${esc(x.n.word)}.</p>`).join('')}
      ${TRADEON() || FACON() ? `<div class="row" style="margin:8px 0 0;gap:6px;flex-wrap:wrap">${TRADEON() ? '<button class="btn" id="vmarket">🏪 Market: trade goods</button>' : ''}${FACON() && SIM.engineersAt ? SIM.engineersAt(vid).map(e => `<button class="btn" data-eng="${e.id}">🔧 ${esc(e.name)}</button>`).join('') : ''}${OWNON() && !SIM.isRuined(vid) && SIM.factionsAt(vid).length ? `<button class="btn" data-stkopen="${vid}">💼 Buy in…</button>` : ''}${OWNON() && SIM.isRuined(vid) && !(S.holdings || []).some(h => h.vid === vid) ? `<button class="btn" data-claim="${vid}">🏞 Claim the ruins</button>` : ''}${OWNON() && !SIM.isRuined(vid) && SIM.placeState(v) === 'election' ? `<button class="btn" data-elect="${vid}">🗳 Election: back a candidate</button>` : ''}${SHADYON() && !SIM.isRuined(vid) ? `<button class="btn" data-shadyopen="${vid}">⚠ Shady…</button>` : ''}${FACON() && SIM.boardOf ? `<button class="btn" id="vboard">📋 Job board (${SIM.boardOf(vid).filter(j => !SIM.fjobs().done[j.id] && !SIM.fjobs().active.some(a => a.id === j.id)).length})</button>` : ''}</div>` : ''}<h4 style="margin:8px 0 4px">Trade</h4>${!met ? `<p class="muted">Nobody aboard speaks their language yet. Make contact with the ${esc(SIM.peopleName(v.pid))} first (Space → Peoples).</p>` : !o.here ? '<p class="muted">You can trade with them while you’re in their system.</p>' : ''}
      <ul class="plain">${o.buy.map(b => row(b, 'buy')).join('')}${o.sell.map(b => row(b, 'sell')).join('')}</ul>
      <p class="muted" style="font-size:.82rem">Stock comes back every few days. Each people values goods differently: they sell what they make cheaply and pay well for what they need.</p>
      <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn primary" id="vx">Close</button></div>`, sh => {
      sh.querySelector('#vx').onclick = () => { closeSheet(); renderMain(); }; { const mb = sh.querySelector('#vmarket'); if (mb) mb.onclick = () => { closeSheet(true); openMarket(vid); }; const jb = sh.querySelector('#vboard'); if (jb) jb.onclick = () => { closeSheet(true); openBoard(vid); }; }
      sh.querySelectorAll('[data-vbuy],[data-vsell]').forEach(b => b.onclick = () => { const e = SIM.villageTrade(vid, b.dataset.vbuy ? 'buy' : 'sell', b.dataset.vbuy || b.dataset.vsell); if (e) return toast(e); AUDIO.play('confirm'); draw('Done.'); });
    }); };
  draw();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-village]'); if (!b) return; e.preventDefault(); openVillage(b.dataset.village); });
/* v0.109: tap a ship that isn't ours: a card first (who they are), then the choice to view their ship, hail, trade or invite */
function npcDockedList() { const L = (S.npcDock || []), base = atHelm() ? helmDocked().length : 0; return L.map((n, i) => ({ id: 'N:' + n.id, name: n.name, npc: n, port: base + i })); }
function openShipCard(id) {
  if (String(id).startsWith('N:')) {   // an NPC ship
    const fid = String(id).slice(2), f = SIM.trafficHere().find(x => x.id === fid) || SIM.trafficNow().find(x => x.id === fid); if (!f) return toast('That ship has moved on.');
    const K = (D.traffic.kinds[f.kind] || {}), kn = SIM.knownAboard ? SIM.knownAboard(f) : [], here = SIM.trafficHere().some(x => x.id === fid), crew = f.kind !== 'raider' && SIM.crewOf ? SIM.crewOf(f) : [];
    const where = f.docked ? 'Docked' + (f.to === S.map.here ? ' here' : ' at ' + ((SIM_sys(f.to) || {}).name || 'a port')) : 'Under way to ' + ((SIM_sys(f.to) || {}).name || 'the far reaches');
    openSheet(`<h2>${trafficIcon(f)} ${esc(f.name.replace(/^the /, 'The '))}</h2><p class="muted" style="margin:0 0 6px">${esc(K.label || f.kind)} · ${esc(SIM.peopleName(f.pid))}${f.home && SIM_sys(f.home) ? ' · home port ' + esc(SIM_sys(f.home).name) : ''}${f.regular ? ' · a regular on these lanes' : ''}</p>
      <p style="margin:0 0 6px">${esc(where)}.</p>${f.kind === 'raider' ? '<p class="warn">Raiders. They don’t answer hails.</p>' : `<p style="font-size:.9rem;margin:0 0 4px"><strong>Crew:</strong> ${crew.map(x => esc(x.person.name.first + ' ' + x.person.name.last)).join(', ')}${f.crew > crew.length ? ' and ' + (f.crew - crew.length) + ' more' : ''}.</p>`}
      ${kn.map(x => `<p style="font-size:.88rem;margin:2px 0">${x.word === 'rival' ? '⚡' : '★'} ${esc(x.npc.name.first + ' ' + x.npc.name.last)} · ${esc(x.crew.name.first)}’s ${esc(x.word)}</p>`).join('')}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${here && f.kind !== 'raider' ? '<button class="btn primary" id="scHail">📡 Hail</button>' : ''}${here && SIM.canInvite && SIM.canInvite(fid) === '' ? '<button class="btn" id="scInv">🤝 Invite aboard</button>' : ''}<button class="btn" id="scX">Close</button></div>`, sh => {
      tip('panel:shipcard'); sh.querySelector('#scX').onclick = () => closeSheet(); const hb = sh.querySelector('#scHail'); if (hb) hb.onclick = () => { closeSheet(); openHail(fid); };
      const ib = sh.querySelector('#scInv'); if (ib) ib.onclick = () => { const e = SIM.inviteAboard(fid); if (e) return toast(e); AUDIO.play('confirm'); closeSheet(); renderAll(); }; });
    return;
  }
  const F = HOME.S.fh || {}, m = (F.members || []).find(x => x.id === id), name = m ? HOME.bareShip(m.ship) : 'that ship', i = (m && m.info) || {};
  openSheet(`<h2>🚀 The ${esc(name)}</h2><p class="muted" style="margin:0 0 6px">A fleet ship${m && m.captain ? ' · ' + esc(m.captain) : ''}</p>
    ${m ? `<ul class="plain" style="font-size:.92rem"><li>Crew awake: ${+i.awake || 0}${i.asleep ? ', ' + i.asleep + ' asleep' : ''}${i.morale != null ? ' · morale ' + i.morale : ''}</li><li>${esc(i.here ? 'Now ' + i.here : '')}</li>${i.colonies ? '<li>Colonies: ' + i.colonies + '</li>' : ''}${i.headline ? '<li class="muted">“' + esc(i.headline) + '”</li>' : ''}${Array.isArray(i.wd) && i.wd.length ? '<li>🎯 Wanted: ' + i.wd.map(w => (+w.n || 0) + ' credits by ' + esc(String(w.by || ''))).join(', ') + ' <span class="muted">(fleet mates can’t claim it)</span></li>' : ''}<li class="muted">Last checked in ${m.seen ? agoText(m.seen) : 'a while ago'}.</li></ul>` : '<p class="muted">No word from them yet.</p>'}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn primary" id="scView">👀 View their ship</button><button class="btn" id="scComms">📻 Comms</button><button class="btn" id="scX">Close</button></div>`, sh => {
    tip('panel:shipcard'); sh.querySelector('#scX').onclick = () => closeSheet(); sh.querySelector('#scView').onclick = () => { closeSheet(); openShipVisit(id); };
    sh.querySelector('#scComms').onclick = () => { closeSheet(); goTo({ tab: 'missions', sub: 'comms' }); }; });
}
/* v0.106: distress calls, wrecks with survivors, and the people we rescued */
function distressHTML() {   // v0.111: calls, wrecks, our missions under way, and the people we brought back
  const Ds = (S.distress || []).filter(d => S.t < d.until), Ws = (S.wrecks || []).filter(w => S.t < w.until), Rs = S.rescued || [], So = S.sorties || []; if (!Ds.length && !Ws.length && !Rs.length && !So.length) return '';
  const sysN = id => esc((SIM_sys(id) || {}).name || 'a nearby system'), left = t => { const h = Math.max(1, Math.ceil((t - S.t) / 60)); return h >= 36 ? Math.ceil(h / 24) + ' days' : h === 1 ? 'an hour' : h + ' hours'; };
  const going = id => So.find(s => s.target === id), soLine = s => { const who = [s.gale ? 'the Gale' : null].concat(s.craft.map(id => 'the ' + ((S.fleet.find(q => q.id === id) || {}).name || 'craft'))).filter(Boolean).join(' and ');
    return s.state === 'out' ? '🚀 ' + esc(who) + ' arrive' + (s.craft.length + (s.gale ? 1 : 0) > 1 ? '' : 's') + ' in about ' + left(s.arr) : '↩ ' + esc(who) + ' heading home' + (s.carry.length ? ' with ' + s.carry.length + ' survivor' + (s.carry.length > 1 ? 's' : '') : '') + ', about ' + left(s.home); };
  const quick = (kind, id) => { const o = SIM.autoSortie(kind, id), why = SIM.canSortie(o), pl = why ? null : SIM.sortiePlan(o); return { why, pl, o }; };
  return `<section class="card" id="distress" style="border-color:#ff6a5a"><h3 style="margin:0 0 4px">🆘 Calls for help</h3>
    ${Ds.map(d => { const g = going(d.id), q = g ? null : quick('fight', d.id); return `<div style="margin:6px 0;padding:6px 0;border-top:1px solid #333"><p style="margin:0 0 4px"><strong>Raiders are attacking the ${esc(d.name.replace(/^the /, ''))}</strong> <span class="muted">· ${esc(SIM.peopleName(d.pid))} · ${d.sys === S.map.here ? 'right here' : 'in ' + sysN(d.sys)} · they’ll be done in about ${left(d.until)}</span></p>
      ${g ? `<p style="margin:0;font-size:.88rem">${soLine(g)}.</p>` : `<p style="margin:0 0 4px;font-size:.88rem">${q.pl ? 'Ready to go: ' + q.pl.parts.map(x => esc(x[0])).join(', ') + ' · there in ' + (q.pl.hours >= 36 ? Math.round(q.pl.hours / 24) + ' days' : Math.max(1, Math.round(q.pl.hours)) + 'h') + (q.pl.inTime ? '' : ' <span class="warn">(too late for the fight)</span>') + ' · chance to stop them about <strong>' + Math.round(q.pl.odds * 100) + '%</strong>' : '<span class="muted">' + esc(q.why) + '</span>'}</p>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small primary" data-sortie="fight|${esc(d.id)}">🛡 Plan a response</button>${q.pl ? `<button class="btn small" data-dsans="${esc(d.id)}">⚡ Send what’s ready</button>` : ''}<button class="btn small" data-dsgo="${esc(d.id)}">Let it go</button></div>`}</div>`; }).join('')}
    ${Ws.map(w => { const g = going(w.id), q = g ? null : quick('rescue', w.id); return `<div style="margin:6px 0;padding:6px 0;border-top:1px solid #333"><p style="margin:0 0 4px"><strong>✖ The wreck of the ${esc(w.name.replace(/^the /, ''))}</strong> <span class="muted">· ${w.n} survivor${w.n > 1 ? 's' : ''} · ${w.sys === S.map.here ? 'here' : 'in ' + sysN(w.sys)} · they can hold out about ${left(w.until)}</span></p>
      ${g ? `<p style="margin:0;font-size:.88rem">${soLine(g)}.</p>` : `${q.pl ? `<p style="margin:0 0 4px;font-size:.88rem">Ready to go: ${q.pl.parts.length ? q.pl.parts.map(x => esc(x[0])).join(', ') : 'the Gale'} · there in ${q.pl.hours >= 36 ? Math.round(q.pl.hours / 24) + ' days' : Math.max(1, Math.round(q.pl.hours)) + 'h'}${q.pl.inTime ? '' : ' <span class="warn">(too late)</span>'} · room for ${q.o.gale ? 'everyone' : q.pl.seats}</p>` : `<p class="muted" style="margin:0 0 4px;font-size:.86rem">${esc(q.why)}</p>`}
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small primary" data-sortie="rescue|${esc(w.id)}">🛟 Plan a rescue</button>${q.pl ? `<button class="btn small" data-wrres="${esc(w.id)}">⚡ Send what’s ready</button>` : ''}</div>`}</div>`; }).join('')}
    ${So.filter(s => s.state === 'back').map(s => `<p style="margin:6px 0;padding-top:6px;border-top:1px solid #333;font-size:.88rem">${soLine(s)}.</p>`).join('')}
    ${Rs.map(x => `<div style="margin:6px 0;padding:6px 0;border-top:1px solid #333"><p style="margin:0 0 4px"><strong>${esc(x.person.name.first + ' ' + x.person.name.last)}</strong> <span class="muted">· ${esc(SIM.peopleName(x.pid))}, rescued from the ${esc(x.ship.replace(/^the /, ''))}</span>${x.wants ? ' · <span class="ok">would like to stay with us</span>' : ' · <span class="muted">would rather go home</span>'}</p>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" data-rsc="${esc(x.id)}|join">Join the crew</button><button class="btn small" data-rsc="${esc(x.id)}|home">Take them home</button>${FACON() && D.factions.captives ? `<button class="btn small" data-rsc="${esc(x.id)}|keep">⛓ Hold them in the brig</button>` : ''}</div></div>`).join('')}</section>`;
}
function openSortie(kind, target) {   // v0.111: plan a response or a rescue: craft, crew, a guard team, or the Gale
  const o0 = SIM.autoSortie(kind, target), o = { kind, target, craft: o0.craft.slice(), crew: o0.crew.slice(), hire: o0.hire, gale: o0.gale }; tip('panel:sortie');
  const draw = () => { const T = kind === 'rescue' ? (S.wrecks || []).find(w => w.id === target) : (S.distress || []).find(d => d.id === target); if (!T) { closeSheet(); return toast('That has ended.'); }
    const here = T.sys === (SIM.locSys ? SIM.locSys() : S.map.here), pl = SIM.sortiePlan(o), why = SIM.canSortie(o), crafts = S.fleet.filter(c => c.built), ppl = SIM.awake().filter(p => !p.isCaptain && p.state === 'active'), teams = SIM.hireTeams ? SIM.hireTeams() : [];
    const sk = p => ((p.skills || {}).marksmanship || 0) + ((p.skills || {}).piloting || 0);
    openSheet(`<h2>${kind === 'rescue' ? '🛟 Rescue: the wreck of ' : '🛡 Answer the call: '}${esc(T.name.replace(/^the /, 'the '))}</h2>
      <p class="muted" style="margin:0 0 6px">${here ? 'Right here in our system.' : 'In ' + esc((SIM_sys(T.sys) || {}).name || 'another system') + '. Craft need a jump drive.'} ${kind === 'rescue' ? T.n + ' survivors, holding out about ' + Math.max(1, Math.ceil((T.until - S.t) / 60 / 24)) + ' days.' : 'The raiders will be done in about ' + Math.max(1, Math.ceil((T.until - S.t) / 60)) + ' hours.'}</p>
      ${here ? `<label class="row" style="min-height:40px"><input type="checkbox" id="soGale"${o.gale ? ' checked' : ''}> ${S.station ? 'Use the station' : 'Take the Gale'} (our guns${kind === 'rescue' ? ', and room for everyone' : ''})</label>` : ''}
      <h4 style="margin:8px 0 2px">Craft</h4>${crafts.length ? crafts.map(c => { const r = SIM.craftReady(c), st = SIM.craftStats(c), bad = r || (!here && !st.jump ? 'no jump drive' : (c.cond || 100) < 30 ? 'too damaged' : ''); return `<label class="row" style="min-height:36px"><input type="checkbox" data-soc="${c.id}"${o.craft.includes(c.id) ? ' checked' : ''}${bad ? ' disabled' : ''}> ${esc(c.name)} <span class="muted" style="font-size:.82rem">· ${st.seats || 0} seats · defence ${st.defense || 0}${c.cond != null && c.cond < 100 ? ' · condition ' + Math.round(c.cond) + '%' : ''}${bad ? ' · ' + esc(bad) : ''}</span></label>`; }).join('') : '<p class="muted">No craft.</p>'}
      <div class="row" style="justify-content:space-between;align-items:center;gap:6px;margin:8px 0 2px"><h4 style="margin:0">Who goes</h4><button class="btn small" id="soFill">✨ Fill the team</button></div>${pkReg({ key: 'sortie', attr: 'sow', people: ppl, why: p => p.duty ? dutyLabel(p) : '', picked: o.crew, cols: [['marksmanship', 'Gunnery'], ['piloting', 'Flying'], ['medicine', 'Medicine']].map(([k, l]) => ({ id: 'raw:' + k, label: l, val: p => (p.skills || {})[k] || 0, show: p => String((p.skills || {})[k] || 0) })), sortDefault: 'raw:marksmanship', onPick: ids => { o.crew = ids; draw(); }, redraw: () => draw() })}
      ${kind !== 'rescue' && SIM.divertWhy ? (() => { const fo = SIM.flightsOut().filter(f => f.leg === 'out'); return fo.length ? `<h4 style="margin:8px 0 2px">Or turn a flight aside</h4>${fo.map(f => { const w = SIM.divertWhy(f.id, target); return `<div class="row" style="justify-content:space-between;gap:6px;min-height:36px"><span>🚀 ${esc(f.name)} <span class="muted" style="font-size:.82rem">· ${esc(f.what)}${w ? ' · ' + esc(w) : ''}</span></span>${w ? '' : `<button class="btn small" data-sodiv="${esc(String(f.id))}">Turn aside</button>`}</div>`; }).join('')}` : ''; })() : ''}
      ${teams.length ? `<label class="field fsel" style="margin-top:6px"><span>Guard team</span><select id="soTeam"><option value="">None</option>${teams.map(l => `<option value="${l.id}"${o.hire === l.id ? ' selected' : ''}>${esc((SIM.leaseCo(l.co) || {}).name || 'Team')}</option>`).join('')}</select></label>` : ''}
      <div class="card" style="margin-top:8px;padding:8px" role="status" id="soPlan">${pl ? `There in about <strong>${pl.hours >= 36 ? Math.round(pl.hours / 24) + ' days' : Math.max(1, Math.round(pl.hours)) + ' hours'}</strong>${pl.inTime ? '' : ' <span class="warn">(too late: ' + (kind === 'rescue' ? 'they won’t last' : 'the raiders will be done; you’d find a wreck') + ')</span>'}.${kind === 'fight' ? ' Chance to stop them: <strong>' + Math.round(pl.odds * 100) + '%</strong>' + (pl.parts.length ? ' (' + pl.parts.map(x => esc(x[0]) + ' ' + x[1]).join(', ') + ')' : '') + '.' : ' Room for ' + (o.gale ? 'everyone' : pl.seats) + ' of ' + pl.survivors + '.'}${pl.fuel ? ' Fuel ' + pl.fuel + '.' : ''}` : ''}${why ? `<p class="warn" style="margin:4px 0 0">${esc(why)}</p>` : ''}</div>
      <div class="row" style="gap:6px;justify-content:flex-end;margin-top:8px"><button class="btn" id="soX">Cancel</button><button class="btn primary" id="soGo"${why ? ' disabled' : ''}>${kind === 'rescue' ? '🛟 Launch the rescue' : '🛡 Send them'}</button></div>`, sh => {
      sh.querySelector('#soX').onclick = () => closeSheet();
      const g = sh.querySelector('#soGale'); if (g) g.onchange = () => { o.gale = g.checked; draw(); };
      sh.querySelectorAll('[data-soc]').forEach(b => b.onchange = () => { const id = +b.dataset.soc || b.dataset.soc; o.craft = b.checked ? o.craft.concat([id]) : o.craft.filter(x => String(x) !== String(id)); draw(); });
      { const fb = sh.querySelector('#soFill'); if (fb) fb.onclick = () => { const a2 = SIM.fillSortie(o); o.crew = (a2.crew || []).slice(); o.craft = (a2.craft || []).slice(); AUDIO.play('click'); announce(o.crew.length + ' picked'); draw(); }; }
      const tm = sh.querySelector('#soTeam'); if (tm) tm.onchange = () => { o.hire = tm.value === '' ? null : (+tm.value || tm.value); draw(); };
      sh.querySelectorAll('[data-sodiv]').forEach(b => b.onclick = () => { const e = SIM.divertRun(+b.dataset.sodiv || b.dataset.sodiv, target); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('mission_launch'); tip('panel:meetups'); closeSheet(); renderAll(); });
      sh.querySelector('#soGo').onclick = () => { const e = SIM.launchSortie(o); if (e) return toast(e); AUDIO.play('mission_launch'); closeSheet(); renderAll(); focusSel('#distress'); };
    }); };
  draw();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dsans],[data-dsgo],[data-wrres],[data-rsc],[data-sortie]'); if (!b) return; e.preventDefault();
  if (b.dataset.sortie) { const [k, id] = b.dataset.sortie.split('|'); return openSortie(k, id); }
  if (b.dataset.dsans) { const r = SIM.answerDistress(b.dataset.dsans); if (r.error) return toast(r.error); AUDIO.play('mission_launch'); toast(r.text); }
  else if (b.dataset.dsgo) { const e2 = SIM.letDistressGo(b.dataset.dsgo); if (e2) return toast(e2); }
  else if (b.dataset.wrres) { const r = SIM.rescueWreck(b.dataset.wrres); if (r.error) return toast(r.error); AUDIO.play('mission_launch'); toast('The rescue is on its way.'); }
  else { const [id, act] = b.dataset.rsc.split('|'); const e2 = act === 'keep' ? SIM.keepSurvivor(id) : SIM.decideRescued(id, act); if (e2) return toast(e2); AUDIO.play('click'); }
  renderAll(); focusSel('#distress'); });
function openHail(fid) {
  const h = SIM.hailShip(fid); if (h.error) { toast(h.error); renderMain(); return; } tip('panel:hail'); if (h.f && h.f.regular) tip('panel:crewchange'); const f = h.f;
  const draw = (msg) => { const h2 = SIM.hailShip(fid); if (h2.error) { closeSheet(); toast(h2.error); return; } const o = h2.can.includes('trade') ? SIM.tradeOffer(fid) : null;
    openSheet(`<h2>${trafficIcon(f)} ${esc(f.name)}</h2><p class="${h2.tone}" style="font-size:.95rem">${esc(h2.text)}</p>${msg ? `<p class="ok" role="status">${esc(msg)}</p>` : ''}
      ${o ? `<h4 style="margin:8px 0 4px">Trade <span class="muted" style="font-size:.82rem">(one deal per ship)</span></h4><ul class="plain">${o.buy.map(b => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:3px 0"><span>Buy ${b.n} ${esc(b.res)} for ${CR(b.cost)}</span> <button class="btn small" data-tbuy="${esc(b.res)}">Buy</button></li>`).join('')}${o.sell.map(b => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:3px 0"><span>Sell ${b.n} ${esc(b.res)} for ${CR(b.pay)} <span class="muted">(you have ${Math.floor(S.res[b.res] || 0)})</span></span> <button class="btn small" data-tsell="${esc(b.res)}">Sell</button></li>`).join('')}</ul>` : ''}
      ${f.kind !== 'raider' && SIM.crewNames && h2.can.length ? `<p class="muted" style="font-size:.86rem;margin:6px 0">Crew: ${(SIM.crewOf ? SIM.crewOf(f) : []).map(x => esc(x.person.name.first + ' ' + x.person.name.last) + (SIM.npcTaken && SIM.npcTaken((f.ship || f.id) + ':' + x.cid) ? ' <span class="ok">(' + esc(SIM.npcTaken((f.ship || f.id) + ':' + x.cid)) + ')</span>' : '')).join(', ')}${f.crew > 6 ? ' and others' : ''}.${f.regular ? ' A regular on these lanes.' : ''}</p>${(SIM.knownAboard ? SIM.knownAboard(f) : []).map(x => `<p style="font-size:.88rem;margin:2px 0">${x.word === 'rival' ? '⚡' : '★'} ${esc(x.npc.name.first + ' ' + x.npc.name.last)} · ${esc(x.crew.name.first + ' ' + x.crew.name.last)}’s ${esc(x.word)}</p>`).join('')}` : ''}
      ${f.kind === 'raider' && SIM.attackWhy && D.battle && window.BATTLE ? (window.SIM === HOME ? `<p class="muted" style="font-size:.86rem;margin:6px 0">You can take the fight to them: a battle with this ship${SIM.attackWhy(fid) ? '. ' + esc(SIM.attackWhy(fid)) : ', and maybe a wingmate. Win, and a disabled ship stays behind to board, scrap or free.'}</p>` : '<p class="muted" style="font-size:.86rem;margin:6px 0">Battles launch from our own ship’s helm.</p>') : ''}
      ${SHADYON() && SIM.traderOf && SIM.traderOf(fid) ? asFrontHTML(SIM.locSys ? SIM.locSys() : S.map.here) : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${f.kind === 'raider' && SIM.attackWhy && D.battle && window.BATTLE && window.SIM === HOME ? `<button class="btn primary" id="hattack"${SIM.attackWhy(fid) ? ' aria-disabled="true"' : ''}>⚔ Attack them</button>` : ''}${TRADEON() && h2.can.includes('trade') && SIM.mkPlace('ship:' + fid) ? '<button class="btn" id="hgoods">🏪 Trade goods</button>' : ''}${SHADYON() && SIM.traderOf(fid) ? `<button class="btn" data-trd="shake|${fid}">💰 Shake them down</button><button class="btn" data-trd="plunder|${fid}">⚔ Plunder</button><button class="btn" data-trd="destroy|${fid}">💥 Destroy</button>` : ''}${h2.can.includes('news') ? '<button class="btn" id="hnews">📰 Swap news</button>' : ''}${SIM.canInvite && SIM.canInvite(fid) === '' ? '<button class="btn" id="hinvite">🤝 Invite them aboard</button>' : ''}<button class="btn primary" id="hx">Close</button></div>`, sh => {
      sh.querySelector('#hx').onclick = () => { closeSheet(); renderMain(); };
      const ha = sh.querySelector('#hattack'); if (ha) ha.onclick = () => { const w = SIM.attackWhy(fid); if (w) { AUDIO.play('alert'); return toast(w); } const o = SIM.attackSetup(fid); if (!o) return toast('That ship has moved on.'); tip('panel:attack'); closeSheet(true); openBattlePrep(o); };
      const iv = sh.querySelector('#hinvite'); if (iv) iv.onclick = () => { const e = SIM.inviteAboard(fid); if (e) return toast(e); AUDIO.play('confirm'); tip('panel:invite'); draw('They’re coming aboard for a visit.'); };
      const hg = sh.querySelector('#hgoods'); if (hg) hg.onclick = () => { closeSheet(true); openMarket('ship:' + fid); };
      const nw = sh.querySelector('#hnews'); if (nw) nw.onclick = () => { const r = SIM.swapNews(fid); if (r.error) return toast(r.error); AUDIO.play('click'); draw(r.text); };
      sh.querySelectorAll('[data-tbuy],[data-tsell]').forEach(b => b.onclick = () => { const e = SIM.tradeWith(fid, b.dataset.tbuy ? 'buy' : 'sell', b.dataset.tbuy || b.dataset.tsell); if (e) return toast(e); AUDIO.play('confirm'); draw('Done. Pleasure doing business.'); });
    }); };
  draw();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-seedrejoin]'); if (!b || !atHelm()) return; e.preventDefault(); const id = STA.id, here = S.map.here;
  const w1 = HOME.seedRejoinWhy(id, here); if (w1) return toast(w1); const w2 = SIM.seedComeAlong(HOME.bareShip(HOME.S.shipName), HOME.S.map.here); if (w2) return toast(w2);
  HOME.seedRejoin(id, here); seedSave(id); AUDIO.play('confirm'); toast('🔗 Riding alongside the ' + HOME.bareShip(HOME.S.shipName) + ' again. People and supplies cross over at once.'); renderAll(); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hail]'); if (!b) return; e.preventDefault(); openHail(b.dataset.hail); });
document.addEventListener('keydown', e => { if (UI.sheet || UI.tab !== 'missions' || UI.spaceSeg !== 'comms' || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return; const n = +e.key; if (n >= 1 && n <= 9) { const b = document.querySelectorAll('#nearby [data-hail]')[n - 1]; if (b) { e.preventDefault(); openHail(b.dataset.hail); } } });
function viewComms(m) {
  if (!FLON()) { m.innerHTML = '<h2 class="sr-only">Comms</h2>' + distressHTML() + nearbyHTML(); if (m.querySelector('#nearby')) tip('panel:nearby'); if (m.querySelector('#nearby .ok')) tip('panel:regulars'); if (m.querySelector('#distress')) tip('panel:distress'); return; }
  viewFleetComms(m); m.insertAdjacentHTML('afterbegin', distressHTML() + nearbyHTML()); if (m.querySelector('#nearby [data-hail]')) tip('panel:nearby'); if (m.querySelector('[data-seedrejoin]')) tip('panel:comealong'); if (m.querySelector('#nearby .ok')) tip('panel:regulars'); if (m.querySelector('#distress')) tip('panel:distress');
}
function viewFleetComms(m) {
  const F = HOME.fleetState(), G = D.fleet;
  if (!F.joined) {
    m.innerHTML = `<h2 class="sr-only">Comms</h2><section class="card"><h3 style="margin-top:0">📡 Fleet Hub</h3>
      <p style="font-size:.92rem">Link the ${esc(HOME.bareShip(HOME.S.shipName))} with friends’ ships. Each ark stays its own nation in its own game, but you see each other’s news and Daily Gale, and can send gifts and crew. Up to ${G.cap} ships per fleet.</p>
      <p class="muted" style="font-size:.85rem">Your fleet’s host makes a Google Sheet hub and gives everyone the link and password. Nothing arrives in your save until you accept it.</p>
      <label class="field"><span>Your ship’s name in the fleet (every ark starts as the Virgin Gale, so yours takes your captain’s name; change it if you like)</span><input id="flname" maxlength="40" autocomplete="off" value="${esc(UI.flName != null ? UI.flName : fleetNameIdea())}"></label>
      <label class="field"><span>Hub link (ends in /exec)</span><input id="flurl" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(UI.flUrl != null ? UI.flUrl : F.url || '')}"></label>
      <label class="field"><span>Fleet password</span><input id="flpass" type="password" autocomplete="off" value="${esc(UI.flPass != null ? UI.flPass : F.pass || '')}"></label>
      <div class="row"><button class="btn primary" id="fljoin">Join the fleet</button></div><p id="flmsg" role="status" class="muted" style="font-size:.88rem;margin:6px 0 0">${esc(UI.flMsg || '')}</p></section>
      <section class="card"><details id="fltry"${UI.flTry ? ' open' : ''}><summary>Try it alone first</summary><p style="font-size:.88rem">Uses a pretend hub inside the game, with one pretend ship that sends a gift and two crew. Nothing leaves your device, but anything you accept really joins this save.</p><button class="btn" id="flmock">Try with a pretend fleet</button></details></section>`;
    const say = t => { UI.flMsg = t; const e = $('#flmsg'); if (e) e.textContent = t; };
    const go = async (url, pass, mock) => { const nm = $('#flname').value.trim().slice(0, 40); say('Linking…'); try { if (!nm) throw new Error('Give your ship a name.'); await fleetJoin(url, pass, nm); if (mock) { const e = await FLEET.mockFriend(HOME.S, D); if (e) throw new Error(e); FST.next = 0; await fleetSync(); } AUDIO.play('confirm'); renderMain(); focusSel('#flhead'); } catch (e) { say(e.message || String(e)); AUDIO.play('error'); } };
    $('#fltry').ontoggle = e => { UI.flTry = e.target.open; };
    $('#flname').oninput = e => { UI.flName = e.target.value; }; $('#flurl').oninput = e => { UI.flUrl = e.target.value; }; $('#flpass').oninput = e => { UI.flPass = e.target.value; };
    m.insertAdjacentHTML('beforeend', stationsCard()); wireStations(m);
    $('#fljoin').onclick = () => go($('#flurl').value, $('#flpass').value);
    $('#flmock').onclick = () => go('mock:', 'test', true);
    return;
  }
  const ships = otherShips(), outs = Object.entries(F.out), feed = F.feed.slice().reverse().slice(0, 60), poll = F.poll || G.poll.default;
  const online = s => Date.now() - (s.seen || 0) < (poll * 2 + 30) * 1000;
  const shipRow = s => { const i = s.info || {}; return `<li style="display:block;padding:6px 0;border-bottom:1px solid #ffffff14"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><span><strong>⛵ The ${esc(s.ship)}</strong> <span class="${online(s) ? 'ok' : 'muted'}" style="font-size:.82rem">${online(s) ? '● online now' : '○ last seen ' + agoText(s.seen)}</span><br><span class="muted" style="font-size:.85rem">${esc(s.captain || '')}${i.day ? ' · Day ' + esc(i.day) : ''}${i.awake != null ? ' · ' + esc(i.awake) + ' awake, ' + esc(i.asleep) + ' asleep' : ''}${i.here ? ' · ' + esc(i.here) : ''}${i.morale != null ? ' · morale ' + esc(i.morale) + '%' : ''}${i.colonies ? ' · ' + esc(i.colonies) + ' colon' + (i.colonies > 1 ? 'ies' : 'y') : ''}</span>${i.headline ? `<br><span style="font-size:.85rem">📰 “${esc(i.headline)}”</span>` : ''}</span>
     <span class="row" style="gap:4px"><button class="btn small" data-flsend="${esc(s.id)}">🎁 Send…</button><button class="btn small" data-fltrade="${esc(s.id)}">⚖ Trade…</button>${F.gales[s.id] ? `<button class="btn small" data-flgale="${esc(s.id)}">📰 Their Gale</button>` : ''}${(F.shipsAt || {})[s.id] ? `<button class="btn small" data-flvisit="${esc(s.id)}">👁 View their ship</button>` : ''}${window.SIM !== HOME ? '<span class="muted" style="font-size:.82rem">🔗 Docking with fleet ships is done from our own ship’s helm</span>' : ''}${window.SIM === HOME && !F.dock && HOME.fleetCanDock(s) === '' ? `<button class="btn small primary" data-fldock="${esc(s.id)}">🔗 Dock</button>` : ''}${!F.dock && HOME.fleetCanDock(s) !== '' && FDKON() ? `<span class="muted" style="font-size:.82rem" data-fldockwhy="${esc(s.id)}">🔗 Can’t dock: ${esc(HOME.fleetCanDock(s))}</span>` : ''}${F.dock && F.dock.fid === s.id ? '<span class="ok" style="font-size:.85rem">🔗 docked</span>' : ''}</span></div>${(F.shipsAt || {})[s.id] ? '' : `<p class="muted" style="font-size:.8rem;margin:2px 0 0">Their ship plans arrive the next time they open the game.</p>`}</li>`; };
  const mailRow = x => { const pl = HOME.fleetParse(x); if (pl && pl.trade) { const bad = HOME.fleetCheckIn(x) || HOME.fleetTradeCheck(x);
      return `<li style="display:block;padding:6px 0"><span>⚖ The ${esc(x.fromName)} offers <strong>${esc(HOME.giftText(pl.gift))}</strong> for <strong>${esc(HOME.giftText(pl.trade.want))}</strong>${pl.trade.route ? ' <span class="muted" style="font-size:.82rem">· a repeating route</span>' : ''}</span>${bad ? `<br><span class="bad" style="font-size:.85rem">▲ ${esc(bad)}</span>` : ''}
      ${pl.trade.route ? `<label class="row" style="gap:6px;font-size:.85rem;min-height:36px"><input type="checkbox" data-flalways="${esc(x.id)}" style="width:20px;height:20px"> Always accept this route</label>` : ''}
      <div class="row" style="gap:4px;margin-top:4px"><button class="btn small primary" data-fltake="${esc(x.id)}"${bad ? ' aria-disabled="true"' : ''}>Accept trade</button><button class="btn small" data-flcounter="${esc(x.id)}">Counter…</button><button class="btn small" data-flno="${esc(x.id)}">Decline</button></div></li>`; }
    const bad = HOME.fleetCheckIn(x), txt = HOME.fleetMailText(x); return `<li style="display:block;padding:6px 0"><span>${x.kind === 'crew' ? '🧑‍🚀 <strong>' + esc(txt) + '</strong> want' + (/ and /.test(txt) ? '' : 's') + ' to come aboard from the ' + esc(x.fromName) : '🎁 A gift from the ' + esc(x.fromName) + ': <strong>' + esc(txt) + '</strong>'}</span>${bad ? `<br><span class="bad" style="font-size:.85rem">▲ ${esc(bad)}</span>` : ''}
     <div class="row" style="gap:4px;margin-top:4px">${x.kind === 'crew' && !bad ? `<button class="btn small" data-flview="${esc(x.id)}">Their files</button>` : ''}<button class="btn small primary" data-flok="${esc(x.id)}"${bad ? ' aria-disabled="true"' : ''}>${x.kind === 'crew' ? 'Welcome aboard' : 'Accept'}</button><button class="btn small" data-flno="${esc(x.id)}">Decline</button></div></li>`; };
  m.innerHTML = `<h2 class="sr-only">Comms</h2>
   ${(F.hubV || 4) < 4 ? `<section class="card" style="border-color:#e0a03a"><p style="margin:0">▲ The fleet’s hub script is an older version, so the newest fleet features (friends’ galaxies, colonies, ship viewing) can’t all come through. The host should paste the new Code.gs into Apps Script, then Deploy → Manage deployments → Edit → New version.</p></section>` : ''}
   ${HOME.fleetOn() ? '' : `<section class="card" style="border-color:#e0a03a"><p style="margin:0 0 6px">The Fleet Hub is switched off, so the game isn’t checking in.</p><button class="btn small" id="flon">Switch it back on</button></section>`}
   <section class="card"><h3 id="flhead" tabindex="-1" style="margin:0 0 4px">📡 Fleet Hub</h3><p style="margin:0;font-size:.9rem">Linked · ${ships.length + 1} ship${ships.length ? 's' : ''} in the fleet</p><p id="flstat" class="muted" style="margin:2px 0 6px;font-size:.85rem">${esc(fleetStatusText())}</p>
    <div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn small" id="flnow">↻ Check now</button><label class="row" style="gap:6px;font-size:.85rem">Check every <select id="flpoll">${G.poll.choices.map(v => `<option value="${v}"${poll === v ? ' selected' : ''}>${v < 60 ? v + ' seconds' : v / 60 + ' minute' + (v > 60 ? 's' : '')}</option>`).join('')}</select></label><button class="btn small danger" id="flleave">Leave the fleet</button></div>${F.roller ? `<p class="muted" style="margin:6px 0 0;font-size:.85rem">📡 Other ships are in this system with us. ${F.roller === F.id ? 'We’ve been here longest, so our sensors call the events for everyone here.' : 'The ' + esc(shipName(F.roller)) + ' has been here longest, so its sensors call the events for all of us.'}</p>` : ''}${HOME.S.hazard || ((HOME.S.hazLog || []).slice(-1)[0] || { t: -1e9 }).t > HOME.S.t - 1440 ? `<button class="btn small" id="fldistress" style="margin-top:6px">🆘 Call the fleet for help</button>` : ''}</section>
   ${F.dock ? `<section class="card" style="border-color:#7fd3ff"><h3 style="margin:0 0 4px">🔗 Docked with the ${esc(F.dock.ship)}</h3><p style="margin:0 0 6px;font-size:.9rem">${HOME.dockShared().length ? 'Our crew can use their ' + esc(HOME.dockShared().map(t => (D.room[t] || { label: t }).label.toLowerCase()).join(', ')) + '.' : 'They have no rooms we don’t, but new faces lift spirits.'} Morale +${HOME.dockMood()} while we’re docked. We undock when either ship leaves.</p>
     <div class="row" style="flex-wrap:wrap;gap:6px">${(F.shipsAt || {})[F.dock.fid] ? `<button class="btn small" id="flaboard">🚶 Go aboard</button>` : ''}<button class="btn small" id="flsl">🏖 Shore leave aboard</button><button class="btn small" id="flundock">Undock</button></div>${(() => { const L = dockVisitors(); return L.length ? `<p style="margin:6px 0 0;font-size:.88rem" id="flguests">Visiting your ship: ${L.map(g => esc(g.name)).join(', ')} <span class="muted">(${L.real ? 'aboard 08:00–22:00; tap them on the deck' : 'strolling the common rooms'})</span></p>` : ''; })()}</section>` : ''}
   ${F.inbox.length ? `<section class="card" style="border-color:#e0a03a"><h3 style="margin:0 0 4px">Deliveries (${F.inbox.length})</h3><ul class="plain">${F.inbox.map(mailRow).join('')}</ul></section>` : ''}
   <section class="card"><h3 style="margin:0 0 4px">Ships</h3>${ships.length ? `<ul class="plain">${ships.map(shipRow).join('')}</ul>` : '<p class="muted" style="margin:0">No other ships yet. Send your friends the hub link and password.</p>'}${atHelm() && STA.X && STA.X.S.station ? `<ul class="plain" id="flmine"><li style="display:block;padding:6px 0"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><span><strong>⛵ The ${esc(HOME.bareShip(HOME.S.shipName))}</strong> <span class="muted" style="font-size:.82rem">· your own ship${HOME.S.fh && HOME.S.fh.dock && HOME.S.fh.dock.fid === STA.id ? ' · 🔗 docked here' : ''}</span></span><span class="row" style="gap:4px"><button class="btn small" data-mysupply="1">📦 Send supplies…</button></span></div></li></ul>` : ''}
    <p class="muted" style="font-size:.82rem;margin:6px 0 0">To send crew, open their file and choose 🚀 Transfer to another ship. Their family and pet go with them. To dock, both ships need a docking bay or an EVA airlock and must be in the same system.</p>
    <label class="row" style="min-height:40px;font-size:.88rem"><input type="checkbox" id="flallow"${F.allowDock !== false ? ' checked' : ''} style="width:22px;height:22px"> Let fleet ships dock with us, even while I’m away</label></section>
   ${outs.length ? `<section class="card"><h3 style="margin:0 0 4px">On the way</h3><ul class="plain">${outs.map(([mid, o]) => `<li><span>${o.kind === 'crew' ? '🧑‍🚀 ' : '🎁 '}${esc(o.label)} → the ${esc(o.toName)} <span class="muted" style="font-size:.82rem">· waiting for them to accept</span></span><button class="btn small" data-flback="${esc(mid)}">Call back</button></li>`).join('')}</ul></section>` : ''}
   ${(F.routes || []).length ? `<section class="card"><h3 style="margin:0 0 4px">Trade routes</h3><ul class="plain">${F.routes.map(rt => `<li style="display:block;padding:4px 0"><span>⚖ ${esc(HOME.giftText(rt.give))} for ${esc(HOME.giftText(rt.want))} with the ${esc(rt.toName)} <span class="muted" style="font-size:.82rem">· every ${rt.every < 24 ? rt.every + ' hour' + (rt.every > 1 ? 's' : '') : rt.every / 24 + ' day' + (rt.every > 24 ? 's' : '')} · ${rt.on ? 'next ' + esc(agoText(2 * Date.now() - rt.next).replace(' ago', '') ) : 'paused'} · ${esc(rt.last || '')}</span></span>
     <div class="row" style="gap:4px;margin-top:2px"><button class="btn small" data-flrt="${esc(rt.id)}">${rt.on ? 'Pause' : 'Resume'}</button><button class="btn small" data-flrtx="${esc(rt.id)}">Remove</button></div></li>`).join('')}</ul></section>` : ''}
   <section class="card"><h3 style="margin:0 0 4px">Fleet chatter</h3>
    <div class="row" style="gap:6px;flex-wrap:nowrap"><label class="sr-only" for="flmsgin">Message the fleet</label><input id="flmsgin" maxlength="${G.messageMax}" placeholder="Message the fleet…" style="flex:1;min-width:0" value="${esc(UI.flDraft || '')}"><button class="btn small" id="flpost">Send</button></div>
    ${F.outbox.length ? `<p class="muted" style="font-size:.82rem;margin:4px 0 0">${F.outbox.length} message${F.outbox.length > 1 ? 's' : ''} waiting for the next check-in.</p>` : ''}
    ${feed.length ? `<ul class="log" style="margin-top:6px">${feed.map(f => { const ev = /^event/.test(f.kind || ''), uid = ev ? String(f.kind).split(':')[1] : null, mem = (F.members || []).find(x => x.id === f.from && x.id !== F.id), canReplay = uid && mem && ((mem.info || {}).hz || []).some(x => String(x.uid) === uid) && (F.shipsAt || {})[mem.id];
      return `<li class="${ev || f.kind === 'distress' ? 'alert' : f.kind === 'mail' ? 'good' : 'info'}"><span class="muted" style="font-size:.8rem">${esc(agoText(f.at))} · ${esc(f.fromName)}</span><br>${esc(f.text)}${canReplay ? ` <button class="btn small" data-flreplay="${esc(f.from)}|${esc(uid)}">▶ Replay</button>` : ''}${f.kind === 'distress' && mem ? ` <button class="btn small primary" data-flsend="${esc(f.from)}">🎁 Send help</button>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted" style="margin:6px 0 0">Quiet so far.</p>'}</section>`;
  const fon = $('#flon'); if (fon) fon.onclick = () => { HOME.S.cfg.switches.fleet = true; FST.next = 0; renderMain(); };
  const dz = $('#fldistress'); if (dz) dz.onclick = () => { const h = HOME.S.hazard || (HOME.S.hazLog || []).slice(-1)[0], K = h && HOME.evKind(h.kind); const need = ['food', 'water', 'medicine', 'parts', 'fuel'].filter(k => (HOME.S.res[k] || 0) < 60).map(k => HOME.resLabel(k).toLowerCase());
    F.outbox.push({ kind: 'distress', text: '🆘 The ' + HOME.bareShip(HOME.S.shipName) + ' calls for help' + (K ? ': ' + K.label.toLowerCase() : '') + (need.length ? '. Running low on ' + need.join(', ') + '.' : '.') }); FST.next = 0; fleetSync(); AUDIO.play('confirm'); toast('Distress call sent to the fleet.'); renderMain(); };
  { const hub = m.querySelector('#flhead'), sec = hub && hub.closest('section'); if (sec) sec.insertAdjacentHTML('afterend', stationsCard()); else m.insertAdjacentHTML('beforeend', stationsCard()); } wireStations(m);   // v0.117: stations right under the Fleet Hub
  m.insertAdjacentHTML('beforeend', jobsCard()); const jo = $('#jobopen'); if (jo) jo.onclick = () => openJobs();
  m.querySelectorAll('[data-fldock]').forEach(b => b.onclick = () => { const mm = (F.members || []).find(x => x.id === b.dataset.fldock), why = HOME.fleetCanDock(mm); if (why) return toast(why);
    HOME.fleetDock({ fid: mm.id, ship: mm.ship, rooms: ((mm.info || {}).dock || {}).rooms || [] }); FST.next = 0; fleetSync(); AUDIO.play('confirm'); renderAll(); focusSel('#flhead'); });
  const fa = $('#flallow'); if (fa) fa.onchange = e => { F.allowDock = e.target.checked; FST.next = 0; toast(e.target.checked ? 'Fleet ships can dock with us.' : 'Docking is closed for now.'); };
  const ab = $('#flaboard'); if (ab) ab.onclick = () => goAboard(F.dock.fid);
  const sl = $('#flsl'); if (sl) sl.onclick = () => openFleetLeave();
  if (HOME.S.fh && HOME.S.fh.dock) loadGuestSrc();
  const ud = $('#flundock'); if (ud) ud.onclick = () => { UI.gsrc = null; HOME.fleetDock(null); if (UI.hull && UI.hull.setGuest) UI.hull.setGuest(null); UI.dockG = null; FST.next = 0; fleetSync(); renderAll(); };
  m.querySelectorAll('[data-fltrade]').forEach(b => b.onclick = () => openTradeSheet(b.dataset.fltrade));
  m.querySelectorAll('[data-fltake]').forEach(b => b.onclick = () => busy(b, () => { const al = m.querySelector(`[data-flalways="${b.dataset.fltake}"]`); return fleetTakeTrade(b.dataset.fltake, al && al.checked); }));
  m.querySelectorAll('[data-flcounter]').forEach(b => b.onclick = () => { const x = F.inbox.find(y => y.id === b.dataset.flcounter), pl = x && HOME.fleetParse(x); if (!pl) return; const g = Object.assign({}, pl.gift); delete g.src; openTradeSheet(x.from, { give: Object.assign({}, pl.trade.want), want: g }); });
  m.querySelectorAll('[data-flrt]').forEach(b => b.onclick = () => { const rt = (F.routes || []).find(r => r.id === b.dataset.flrt); if (rt) { rt.on = !rt.on; if (rt.on) rt.next = Date.now(); } renderMain(); focusSel(`[data-flrt="${b.dataset.flrt}"]`); });
  m.querySelectorAll('[data-flrtx]').forEach(b => b.onclick = () => { F.routes = (F.routes || []).filter(r => r.id !== b.dataset.flrtx); toast('Route removed.'); renderMain(); });
  m.querySelectorAll('[data-flreplay]').forEach(b => b.onclick = () => { const [fid, uid] = b.dataset.flreplay.split('|'); fleetReplay(fid, uid); });
  $('#flnow').onclick = () => { FST.next = 0; fleetSync(); const st = $('#flstat'); if (st) st.textContent = 'Checking in…'; };
  $('#flpoll').onchange = e => { F.poll = +e.target.value; FST.next = Date.now() + F.poll * 1000; toast('Checking in every ' + e.target.selectedOptions[0].textContent + '.'); };
  $('#flleave').onclick = () => openSheet(`<h2>Leave the fleet?</h2><p>The other ships fade from your screens. Anything still on the way comes back to you. Crew and gifts you already accepted stay yours.</p><p class="muted" style="font-size:.88rem">You can join this fleet or another one later.</p><div class="row"><button class="btn danger" id="flbye">Leave the fleet</button><button class="btn" id="flstay">Stay</button></div>`, sh => {
    sh.querySelector('#flstay').onclick = () => closeSheet();
    sh.querySelector('#flbye').onclick = async () => { await fleetLeaveNow(); closeSheet(); renderMain(); toast('You left the fleet.'); };
  });
  const msgIn = $('#flmsgin'); msgIn.oninput = () => { UI.flDraft = msgIn.value; };
  const post = () => { const t = msgIn.value.trim().slice(0, G.messageMax); if (!t) return; F.outbox.push({ kind: 'chat', text: t }); UI.flDraft = ''; FST.next = 0; AUDIO.play('click'); renderMain(); focusSel('#flmsgin'); fleetSync(); };
  $('#flpost').onclick = post; msgIn.onkeydown = e => { if (e.key === 'Enter') post(); };
  m.querySelectorAll('[data-flsend]').forEach(b => b.onclick = () => openGiftSheet(b.dataset.flsend));
  m.querySelectorAll('[data-mysupply]').forEach(b => b.onclick = () => { const st = stationList(true).find(x => x.id === STA.id); if (st) openShipDrop(st, 'me'); else toast('Open the station’s card in Comms → Stations.'); });
  m.querySelectorAll('[data-flgale]').forEach(b => b.onclick = () => { UI.tab = 'log'; UI.logSeg = 'paper'; UI.galeFleet = true; UI.galeShip = b.dataset.flgale; renderAll(); focusSel('#paperhead'); });
  m.querySelectorAll('[data-flview]').forEach(b => b.onclick = () => openArrivalFiles(b.dataset.flview));
  m.querySelectorAll('[data-flvisit]').forEach(b => b.onclick = () => openShipVisit(b.dataset.flvisit, `[data-flvisit="${b.dataset.flvisit}"]`));
  const busy = async (b, fn) => { if (b.getAttribute('aria-disabled') === 'true') return; b.disabled = true; const e = await fn(); if (e) { toast(e); AUDIO.play('error'); } else AUDIO.play('confirm'); renderAll(); };
  m.querySelectorAll('[data-flok]').forEach(b => b.onclick = () => busy(b, () => fleetClaim(b.dataset.flok, true)));
  m.querySelectorAll('[data-flno]').forEach(b => b.onclick = () => busy(b, () => fleetClaim(b.dataset.flno, false)));
  m.querySelectorAll('[data-flback]').forEach(b => b.onclick = () => busy(b, () => fleetRecall(b.dataset.flback)));
}
function openArrivalFiles(id) {
  const mail = HOME.S.fh.inbox.find(x => x.id === id), pl = mail && HOME.fleetParse(mail); if (!pl) return;
  const row = o => { const st = o.stats || {}, sk = o.skills || {}; return `<li style="display:block;margin:6px 0"><strong>${esc(o.name.first + ' ' + o.name.last)}</strong> <span class="muted">· ${esc(Math.floor(o.ageY != null ? o.ageY : o.ageAtSleep || 0))} · ${esc(o.earthProfession || '')}${o.species ? ' · ' + esc((D.peoples.peoples.find(x => x.id === o.species) || {}).name || '') : ''}</span><br>
    <span style="font-size:.85rem">${D.stats.map(s => esc(s.label || s.id) + ' ' + esc(st[s.id] != null ? st[s.id] : '?')).join(' · ')}</span><br><span class="muted" style="font-size:.85rem">${Object.keys(sk).length ? Object.keys(sk).map(k => esc(((D.skills.find(x => x.id === k) || {}).label || k)) + ' ' + esc(sk[k])).join(' · ') : 'No trained skills'}${o.pet && o.pet.name ? ' · brings ' + esc(o.pet.name) + ', a ' + esc(String(o.pet.label || 'pet').toLowerCase()) : ''}${o.cr ? ' · ' + esc(HOME.credFmt ? HOME.credFmt(o.cr) : o.cr) + ' savings' : ''}</span></li>`; };
  openSheet(`<h2>From the ${esc(mail.fromName)}</h2><p class="muted" style="font-size:.88rem">They’d live aboard for good. Anyone without a free bunk waits in cryo until there’s room.</p><ul class="plain">${(pl.people || []).map(row).join('')}</ul><div class="row"><button class="btn primary" id="arok">Welcome aboard</button><button class="btn" id="arno">Not now</button></div>`, sh => {
    sh.querySelector('#arno').onclick = () => closeSheet();
    sh.querySelector('#arok').onclick = async () => { const e = await fleetClaim(id, true); closeSheet(); if (e) { toast(e); AUDIO.play('error'); } else AUDIO.play('confirm'); renderAll(); };
  });
}
const herdLabel = (X, h) => h.src === 'earth' ? ((D.husbandry.earth.find(e => e.id === h.sp) || {}).label || h.sp) : ((X.herdDef(h) || {}).label || 'Animals');   // v0.149
function openGiftSheet(to) {
  const G = D.fleet.gifts, eco = HOME.S.cfg.switches.economy !== false && D.economy && D.economy.on, vault = Object.keys(HOME.S.vault || {}).filter(k => HOME.S.vault[k] > 0 && D.husbandry.earth.some(e => e.id === k));
  const herds = HOME.giftableHerds();
  const kinds = [['res', 'Supplies'], ...(eco ? [['credits', 'Credits']] : []), ...(vault.length ? [['embryos', 'Embryos']] : []), ...(herds.length ? [['animals', 'Live animals']] : []), ...(TRADEON() && Object.keys(HOME.cargo()).length ? [['goods', 'Trade goods']] : [])];
  UI.giftKind = kinds.some(k => k[0] === UI.giftKind) ? UI.giftKind : 'res';
  const body = () => { const k = UI.giftKind; return `<div class="pal" role="group" aria-label="What to send" style="margin-bottom:8px">${kinds.map(([id, l]) => `<button aria-pressed="${k === id}" data-gk="${id}">${l}</button>`).join('')}</div>
    ${k === 'res' ? `<label class="field"><span>Supply</span><select id="gwhat">${G.res.map(r => `<option value="${r}">${esc(HOME.resLabel(r))} (we have ${Math.floor(HOME.S.res[r] || 0)})</option>`).join('')}</select></label>`
    : k === 'embryos' ? `<label class="field"><span>Embryos</span><select id="gwhat">${vault.map(e => `<option value="${e}">${esc(D.husbandry.earth.find(x => x.id === e).label)} (we have ${HOME.S.vault[e]})</option>`).join('')}</select></label>`
    : k === 'goods' ? `<label class="field"><span>Goods</span><select id="gwhat">${Object.keys(HOME.cargo()).map(g => `<option value="${g}">${esc(D.commodities.goods[g].label)} (we have ${HOME.cargo()[g]})</option>`).join('')}</select></label><p class="muted" style="font-size:.82rem;margin:0 0 6px">From the hold, up to ${D.fleet.gifts.maxGoods || 100} at once. They need room in their hold.</p>`
    : k === 'animals' ? `<label class="field"><span>Animals</span><select id="gwhat">${herds.map(h => `<option value="${h.id}">${h.src === 'earth' ? '' : '👽 '}${esc(herdLabel(HOME, h))} (we have ${h.count})</option>`).join('')}</select></label><p class="muted" style="font-size:.82rem;margin:0 0 6px">Any herd, up to ${D.fleet.gifts.maxAnimals || 10} at once: alien animals and crossbreeds bring their description with them. They need pen room at the other end; until then they wait, fed, in the post.</p>`
    : `<p style="font-size:.9rem;margin:0 0 6px">From the treasury (${esc(HOME.credFmt(HOME.econReport().treasury))}). Exchange rates come later: for now a credit is a credit.</p>`}
    <label class="field"><span>How many</span><input id="gn" type="number" inputmode="numeric" min="1" step="1" value="10"></label>
    <p id="gmsg" role="status" class="muted" style="font-size:.88rem;margin:4px 0"></p>
    <div class="row"><button class="btn primary" id="gsend">Send to the ${esc(shipName(to))}</button><button class="btn" id="gcancel">Cancel</button></div>
    <p class="muted" style="font-size:.82rem">It leaves our stores now. If they decline, or you call it back before they accept, it comes home.</p>`; };
  const wire = sh => {
    sh.querySelectorAll('[data-gk]').forEach(b => b.onclick = () => { UI.giftKind = b.dataset.gk; sh.querySelector('#gbody').innerHTML = body(); wire(sh); });
    sh.querySelector('#gcancel').onclick = () => closeSheet();
    sh.querySelector('#gsend').onclick = async () => { const k = UI.giftKind, n = Math.floor(+sh.querySelector('#gn').value), w = sh.querySelector('#gwhat');
      const gift = k === 'goods' ? { kind: 'goods', good: w.value, n } : k === 'res' ? { kind: 'res', res: w.value, n } : k === 'embryos' ? { kind: 'embryos', sp: w.value, n } : k === 'animals' ? (HOME.herdGift(w.value, n) || { kind: 'animals', sp: '', n }) : { kind: 'credits', n };
      const pre = HOME.fleetGiftCheck(gift, to), msg = sh.querySelector('#gmsg'); if (pre) { msg.textContent = pre; AUDIO.play('error'); return; }
      msg.textContent = 'Sending…'; sh.querySelector('#gsend').disabled = true;
      const e = await fleetSendGift(to, gift); if (e) { msg.textContent = e; sh.querySelector('#gsend').disabled = false; AUDIO.play('error'); return; }
      AUDIO.play('confirm'); closeSheet(); toast('Sent ' + HOME.giftText(gift) + ' to the ' + shipName(to) + '.'); renderAll(); };
  };
  openSheet(`<h2>Send to the ${esc(shipName(to))}</h2><div id="gbody">${body()}</div>`, wire);
}
/* v0.80: send several people (sleepers, or crew) in one shipment, to a friend's ship, a station or one of our colonies */
function openSendMany(pre) {
  const H = HOME, U = UI.sendM = UI.sendM || { sel: [], q: '' }; if (pre) U.sel = pre;
  const ships = fleetLive() ? otherShips() : [], sts = stationList(), cols = (H.S.colonies || []).filter(c => !c.indep);
  const pool = H.sleepers().filter(p => !p.fleet).concat(H.working().filter(p => !p.isCaptain && !p.fleet)).filter((p, i, a) => a.indexOf(p) === i);
  const q = U.q.toLowerCase(), shown = pool.filter(p => !q || H.fullName(p).toLowerCase().includes(q) || String(p.earthProfession || '').toLowerCase().includes(q)).slice(0, 80);
  const why = U.sel.length ? H.fleetCanSend(U.sel) : '', n = U.sel.length ? new Set(U.sel.flatMap(id => H.fleetGroup(id).map(x => x.id))).size : 0;
  const dest = U.dest || (ships[0] ? ships[0].id : sts[0] ? sts[0].id : cols[0] ? 'col:' + cols[0].id : '');
  const stD = sts.find(x => x.id === dest), E = stD ? engineFor(stD.id) : null, lacks = E ? ['cryo_bay', 'medbay'].filter(t => !E.S.rooms.some(r => r.type === t && r.built)).map(t => (D.room[t] || { label: t }).label.toLowerCase()) : [];
  openSheet(`<h2>🚀 Send sleepers and crew</h2><p style="font-size:.88rem;margin:0 0 6px">Sleepers travel in their pods, with nothing to feed on the way, and are woken at the other end. Families go together. Up to ${H.S.fh ? (D.fleet.sleepMax || 20) : 20} people if everyone’s asleep, ${D.fleet.crewMax} if anyone’s awake.</p>
    <label class="field"><span>To</span><select id="smto">${ships.map(x => `<option value="${esc(x.id)}"${dest === x.id ? ' selected' : ''}>The ${esc(x.ship)}</option>`).join('')}${sts.map(x => `<option value="${esc(x.id)}"${dest === x.id ? ' selected' : ''}>🛰 ${esc(x.name)}</option>`).join('')}${cols.map(c => `<option value="col:${esc(c.id)}"${dest === 'col:' + c.id ? ' selected' : ''}>🏕 Our colony ${esc(c.name)}</option>`).join('')}</select></label>
    ${dest.startsWith('col:') ? `<p style="font-size:.9rem">Our colonies take sleepers by supply run: a jump-capable craft carries them and they’re woken on the ground.</p><button class="btn primary" id="smrun">Plan a supply run with ${n || 'some'} sleeper${n === 1 ? '' : 's'}</button>`
      : `${lacks.length ? `<p class="bad" style="font-size:.88rem">${esc(stD.name)} has no ${lacks.join(' or ')} yet: sleepers stay safely frozen there until it does.</p>` : ''}
    <label class="field"><span>Find</span><input id="smq" type="search" value="${esc(U.q)}" placeholder="Name or job"></label>
    <p class="muted" style="font-size:.85rem;margin:2px 0" aria-live="polite">${U.sel.length} picked${n > U.sel.length ? ' (' + n + ' with family)' : ''}${why ? ' · ' + esc(why) : ''}</p>
    <ul class="plain" id="smlist" style="max-height:40vh;overflow:auto">${shown.map(p => `<li><label style="display:flex;gap:8px;align-items:center;width:100%"><input type="checkbox" data-smp="${esc(p.id)}"${U.sel.includes(p.id) ? ' checked' : ''}><span>${esc(nameFor(p))} <span class="muted" style="font-size:.85rem">· ${p.state === 'asleep' ? '❄ in a pod' : 'awake'}${vis(p) >= 40 && p.earthProfession ? ' · ' + esc(p.earthProfession) : ''}</span></span></label></li>`).join('') || '<li class="muted">Nobody matches.</li>'}</ul>
    <p id="smmsg" role="status" class="muted"></p><div class="row"><button class="btn primary" id="smgo"${!U.sel.length || why ? ' aria-disabled="true"' : ''}>🚀 Send ${n || ''}</button><button class="btn" id="smx">Close</button></div>`}`, sh => {
    sh.querySelector('#smto').onchange = e => { U.dest = e.target.value; openSendMany(); };
    const run = sh.querySelector('#smrun'); if (run) run.onclick = () => { const c = U.dest ? U.dest.slice(4) : cols[0] && cols[0].id; closeSheet(); openRunSheet({ colony: c, sleepers: n || 0 }); };
    const x = sh.querySelector('#smx'); if (x) x.onclick = () => closeSheet();
    const qi = sh.querySelector('#smq'); if (qi) qi.onchange = () => { U.q = qi.value; openSendMany(); focusSel('#smq'); };
    sh.querySelectorAll('[data-smp]').forEach(c => c.onchange = () => { const id = c.dataset.smp; U.sel = c.checked ? U.sel.concat(id) : U.sel.filter(y => y !== id); openSendMany(); focusSel(`[data-smp="${id}"]`); });
    const go = sh.querySelector('#smgo'); if (go) go.onclick = async () => { if (!U.sel.length || why) return toast(why || 'Pick someone first.'); go.disabled = true; const msg = sh.querySelector('#smmsg'); msg.textContent = 'Sending…';
      const st = sts.find(y => y.id === dest), e = st ? await fleetSendCrewStation(U.sel, st) : await fleetSendCrew(U.sel, dest);
      if (e) { msg.textContent = e; go.disabled = false; AUDIO.play('error'); return; } AUDIO.play('confirm'); const k = n; U.sel = []; closeSheet(); toast(k + ' on their way.'); renderAll(); };
  });
}
function openTransfer(pid) {
  const p = HOME.S.people[pid], why0 = HOME.fleetCanTransfer(pid), why = stationList().length && /Join a fleet|No other ships|switched off/.test(why0) ? '' : why0; if (why) return toast(why);
  const grp = HOME.fleetGroup(pid), ships = fleetLive() ? otherShips() : [];
  openSheet(`<h2>Transfer ${esc(HOME.fullName(p))}</h2><p>They’ll leave the ${esc(HOME.bareShip(HOME.S.shipName))} to live aboard another ark${p.state === 'asleep' ? ', still asleep in their pod (no food needed on the way); they’re woken there' : ''}. ${grp.length > 1 ? 'Their family goes with them:' : 'They go alone (no family aboard).'}</p>
    <ul class="plain">${grp.map(q => `<li><span>${esc(HOME.fullName(q))} <span class="muted" style="font-size:.85rem">· ${esc(stateText(q))}${q.pet ? ' · with ' + esc(q.pet.name) : ''}</span></span>${(() => { const sk = Object.entries(p.skills || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => ((D.skills.find(x => x.id === k) || {}).label || k) + ' ' + v); return `<div style="margin:2px 0 6px 28px;font-size:.82rem" class="muted">${sk.length ? esc(sk.join(' · ')) : 'no trained skills yet'} · age ${Math.round(HOME.ageOf ? HOME.ageOf(p) : (p.ageY || 30))} · health ${Math.round(p.health == null ? 100 : p.health)}% <button class="btn small plink" data-pid="${esc(p.id)}" aria-label="Full card for ${esc(nameFor(p))}">Card</button></div>`; })()}</li>`).join('')}</ul>
    <label class="field"><span>To</span><select id="trto">${ships.map(s => `<option value="${esc(s.id)}">The ${esc(s.ship)}${s.captain ? ' (' + esc(s.captain) + ')' : ''}</option>`).join('')}${stationList().map(x => `<option value="${esc(x.id)}">🛰 Live aboard ${esc(x.name)}</option>`).join('')}</select></label>
    <p class="muted" style="font-size:.88rem">Once the other ship welcomes them, they’re gone from this game for good (their DNA stays in our vault). Until then you can call them back from Space → Comms.</p>
    <p id="trmsg" role="status" class="muted" style="font-size:.88rem"></p>
    <div class="row"><button class="btn primary" id="trgo">🚀 Send them</button><button class="btn" id="trno">Keep them here</button></div>`, sh => {
    sh.querySelector('#trno').onclick = () => closeSheet();
    sh.querySelector('#trgo').onclick = async () => { const b = sh.querySelector('#trgo'), msg = sh.querySelector('#trmsg'); b.disabled = true; msg.textContent = 'Sending…';
      const dest = sh.querySelector('#trto').value, stn = stationList().find(x => x.id === dest); const e = stn ? await fleetSendCrewStation(pid, stn) : await fleetSendCrew(pid, dest); if (e) { msg.textContent = e; b.disabled = false; AUDIO.play('error'); return; }
      AUDIO.play('confirm'); closeSheet(); toast(grp.length > 1 ? 'They’re on their way.' : HOME.fullName(p) + ' is on the way.'); renderAll(); };
  });
}
function galeFleetHTML() {
  const F0 = HOME.S.fh || {}, gales = Object.assign({}, F0.gales || {});
  for (const sid of Object.keys(STA.keep).concat(atHelm() ? [STA.id] : [])) { const E = engineFor(sid), ps = E && E.S.papers, x = ps && ps[ps.length - 1]; if (x) gales['st:' + sid] = Object.assign({}, x, { ship: (E.S.station && E.S.station.name) || E.S.shipName || 'a station', at: Date.now() }); }   /* v0.145: a seed ship kept here has no station name */
  const F = Object.assign({}, F0, { gales }), ids = Object.keys(gales).filter(id => gales[id] && (id.startsWith('st:') || (F.members || []).some(m => m.id === id && m.status !== 'removed')));
  if (!ids.length) return `<section class="card"><p class="muted" style="margin:0">${fleetLive() ? 'No friend’s paper has come through yet. Each ship sends its Gale when a new issue prints.' : 'Join a fleet in Space → Comms to read your friends’ Daily Gales here.'}</p></section>`;
  const id = ids.includes(UI.galeShip) ? UI.galeShip : ids[0], x = F.gales[id], ship = HOME.bareShip(x.ship || shipName(id));
  const T = v => esc(String(v == null ? '' : v)), secs = Array.isArray(x.sections) ? x.sections : [];
  return `<div class="row" style="flex-wrap:wrap;gap:4px;margin-bottom:6px" role="group" aria-label="Whose paper">${ids.map(k => `<button class="btn small" data-galeship="${esc(k)}"${k === id ? ' aria-pressed="true"' : ''}>The ${T(HOME.bareShip((F.gales[k] || {}).ship || shipName(k)))}</button>`).join('')}</div>
   <section class="card paper"><header class="paperhead"><div class="papername">${esc(D.paper.name)}</div><div class="muted" style="font-size:.8rem">Aboard the ${T(ship)} · issue ${T(x.issue)} · day ${T((+x.day || 0) + 1)} · ${T(x.awake)} awake · morale ${T(x.morale)}% · arrived ${T(agoText(x.at || 0))}</div></header>
   <h3 id="paperhead" tabindex="-1" style="margin:8px 0 6px;font-size:1.15rem">${T(x.headline)}</h3>
   ${secs.slice(0, 12).map(sx => `<h4 style="margin:10px 0 2px">${T(sx && sx.title)}</h4><ul class="plain" style="margin:0">${(Array.isArray(sx && sx.items) ? sx.items : []).slice(0, 20).map(i => `<li style="display:block;margin:3px 0"><span class="${i.kind === 'bad' || i.kind === 'alert' ? 'bad' : i.kind === 'good' ? 'ok' : 'muted'}" aria-hidden="true">${i.kind === 'bad' || i.kind === 'alert' ? '▲' : i.kind === 'good' ? '●' : '·'}</span> ${T(i && i.text)}</li>`).join('')}</ul>`).join('')}
   ${x.gossip ? `<h4 style="margin:10px 0 2px">Overheard in their corridors</h4><p style="margin:0">${T(x.gossip)}</p>` : ''}
   ${x.editorial ? `<h4 style="margin:10px 0 2px">From their CAM</h4><p style="margin:0">${T(x.editorial)}</p>` : ''}</section>`;
}
/* ---------- v0.68: a friend's ship, look-only: their real decks, hull and crew, in a frozen copy of the engine ---------- */
async function openShipVisit(fid, from) {
  const m = (HOME.S.fh.members || []).find(x => x.id === fid); if (!m) return;
  UI.visitFrom = from || null; toast('Opening the ' + HOME.bareShip(m.ship) + '…', 2500);
  let r, snap, X;
  try { r = await FLEET.call(fleetCfg(), { act: 'ship', ship: shipCard(), id: fid }); if (!r.ok) throw new Error(r.error); snap = JSON.parse(r.snap); }
  catch (e) { AUDIO.play('error'); return toast(e.message || String(e), 7000); }
  try { X = await FLEET.sandbox(); X.setData(D); X.load(snap); }
  catch (e) { console.warn('visit:', e); AUDIO.play('error'); return toast('Their ship plans didn’t load. They may be on a different version of the game: both reload, then try again.', 7000); }
  closeVisit(true);
  UI.visit = { fid, X, name: HOME.bareShip(m.ship), view: 'ext', deck: 0, at: r.at, fp: false };
  renderVisit(); AUDIO.play('confirm'); announce('Viewing the ' + UI.visit.name + '. Look only: nothing here changes either game.');
}
function closeVisit(quiet) {
  const v = UI.visit; if (!v) return;
  if (UI.vdeck) { UI.vdeck.dispose(); UI.vdeck = null; } if (UI.vhull) { UI.vhull.dispose(); UI.vhull = null; }
  const el = $('#visit'); if (el) el.remove(); document.removeEventListener('keydown', visitKey); UI.visit = null;
  if (!quiet) { renderAll(); if (UI.visitFrom) focusSel(UI.visitFrom); }
}
function visitKey(e) { if (e.key === 'Escape' && UI.visit) { e.preventDefault(); closeVisit(); } }
function renderVisit() {
  const v = UI.visit; if (!v) return; const XS = v.X.S, deckN = i => (XS.decks[i] && XS.decks[i].name) || 'Deck ' + (i + 1);
  let el = $('#visit'); if (!el) { el = document.createElement('div'); el.id = 'visit'; el.className = 'visit'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'vhead'); document.body.appendChild(el); document.addEventListener('keydown', visitKey); }
  if (UI.vdeck) { UI.vdeck.dispose(); UI.vdeck = null; } if (UI.vhull) { UI.vhull.dispose(); UI.vhull = null; }
  const crew = v.X.working().concat(v.X.awake()).filter((p, i, a) => a.indexOf(p) === i), rooms = XS.rooms.filter(r => (r.deck || 0) === v.deck);
  const where = p => { const L = v.X.lifeOf ? v.X.lifeOf(p) : null; const rm = L && L.room != null ? XS.rooms.find(q => q.uid === L.room) : null; return rm ? (D.room[rm.type] || { label: rm.type }).label : ''; };
  el.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><div><h2 id="vhead" tabindex="-1" style="margin:0">⛵ The ${esc(v.name)}</h2><p class="muted" style="margin:2px 0 0;font-size:.85rem">Look only · their ship as of ${esc(agoText(v.at))} · nothing here changes either game</p></div><button class="btn" id="vclose" aria-label="Close and return to your ship">✕ Back to my ship</button></div>
    <div class="pal" role="group" aria-label="What to look at" style="margin:8px 0">${`<button aria-pressed="${v.view === 'ext'}" data-vv="ext">Exterior</button>` + XS.decks.map((d, i) => `<button aria-pressed="${v.view === 'deck' && v.deck === i}" data-vdk="${i}">${esc(deckN(i))}</button>`).join('')}</div>
    <div class="deckwrap" id="vhost">${V3D.ok && !UI.settings.flat ? '' : '<p class="muted" style="padding:12px">3D is off on this device (flat mode). Everything aboard is listed below.</p>'}<div class="float-ctl" role="group" aria-label="Camera"><button id="vrl" aria-label="Turn left">⟲</button><button id="vrr" aria-label="Turn right">⟳</button><button id="vzi" aria-label="Zoom in">+</button><button id="vzo" aria-label="Zoom out">−</button><button id="vhome" aria-label="Recenter">◎</button>${v.view === 'deck' ? `<button id="vwalk" aria-pressed="${v.fp}" aria-label="${v.fp ? 'Stop walking' : 'Walk around this deck'}">👁</button>` : ''}</div></div>
    ${v.view === 'deck' && v.fp ? `<div class="fpbar" role="group" aria-label="Walking controls" style="margin-top:6px"><button class="btn small" data-vf="tl" aria-label="Turn left">⟲ Turn</button><button class="btn small" data-vf="fw" aria-label="Step forward">▲ Forward</button><button class="btn small" data-vf="bk" aria-label="Step back">▼ Back</button><button class="btn small" data-vf="tr" aria-label="Turn right">Turn ⟳</button></div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${v.view === 'deck' ? `<button class="btn small" id="vwalk2">${v.fp ? 'Stop walking' : '🚶 Walk around this deck'}</button>` : `<button class="btn small" data-vdk="0">Go aboard: ${esc(deckN(0))}</button>`}</div>
    <h3 style="margin:12px 0 4px">${v.view === 'deck' ? 'Rooms on ' + esc(deckN(v.deck)) : 'Aboard'}</h3>
    ${v.view === 'deck' ? `<ul class="plain">${rooms.map(r => `<li><span>${esc((D.room[r.type] || { label: r.type }).label)}${r.by ? ' <span class="muted" style="font-size:.82rem">· built by ' + esc(r.by) + '</span>' : ''}</span></li>`).join('') || '<li class="muted">Nothing built here yet.</li>'}</ul>`
      : `<p style="margin:0;font-size:.9rem">${XS.decks.length} deck${XS.decks.length > 1 ? 's' : ''} · ${XS.rooms.length} rooms · ${crew.length} crew up and about.</p>`}
    ${visitGuests().length ? `<h3 style="margin:12px 0 4px">Your crew visiting</h3><ul class="plain" id="vguests">${visitGuests().map(g => `<li><span>${esc(g.name)} <span class="muted" style="font-size:.85rem">· strolling the common rooms</span></span></li>`).join('')}</ul>` : ''}
    <h3 style="margin:12px 0 4px">Their crew up and about</h3><ul class="plain">${crew.map(p => `<li><span>${esc(v.X.fullName(p))}${p.isCaptain ? ' <span class="muted">· captain</span>' : ''} <span class="muted" style="font-size:.85rem">· ${esc(where(p) || 'aboard')}</span></span></li>`).join('') || '<li class="muted">Everyone is asleep.</li>'}</ul>`;
  const host = $('#vhost');
  if (V3D.ok && !UI.settings.flat) {
    if (v.view === 'ext') { UI.vhull = V3D.hullView(host, v.X, { onTap: () => {} }); if (UI.vhull) { host.insertBefore(UI.vhull.canvas, host.firstChild); UI.vhull.update(XS, D, null); } }
    else { UI.vdeck = DECKVIEW.create(host, { paused: () => false, overlay: () => null, onTap: () => {}, isPainting: () => false, onPaint: () => {}, onPerson: pid => { if (guestTap(pid)) return; const p = XS.people[pid]; if (p) toast(v.X.fullName(p) + ' of the ' + v.name + '.'); }, guests: () => visitGuests(), hide: () => visitHide() });
      if (UI.vdeck) { UI.vdeck.attach(host); host.insertBefore(UI.vdeck.canvas, host.firstChild); UI.vdeck.update(XS, D, v.X, null, v.deck); if (v.fp) UI.vdeck.fpEnter('visit'); } }
  }
  const cam = () => UI.vhull || UI.vdeck;
  $('#vclose').onclick = () => closeVisit();
  $('#vrl').onclick = () => { const c = cam(); if (c) c.turn(-1); }; $('#vrr').onclick = () => { const c = cam(); if (c) c.turn(1); };
  $('#vzi').onclick = () => { const c = cam(); if (c) c.zoom(0.8); }; $('#vzo').onclick = () => { const c = cam(); if (c) c.zoom(1.25); }; $('#vhome').onclick = () => { const c = cam(); if (c) c.home(); };
  el.querySelectorAll('[data-vv]').forEach(b => b.onclick = () => { v.view = 'ext'; v.fp = false; renderVisit(); focusSel('[data-vv]'); });
  el.querySelectorAll('[data-vdk]').forEach(b => b.onclick = () => { v.view = 'deck'; v.deck = +b.dataset.vdk; v.fp = false; renderVisit(); focusSel(`[data-vdk="${v.deck}"]`); announce(deckN(v.deck) + ' of the ' + v.name + '.'); });
  const walk = () => { v.fp = !v.fp; renderVisit(); focusSel(v.fp ? '[data-vf="fw"]' : '#vwalk2'); announce(v.fp ? 'Walking aboard the ' + v.name + '. Use the buttons to step and turn, or tap the floor to walk there.' : 'Stopped walking.'); };
  const w1 = $('#vwalk'), w2 = $('#vwalk2'); if (w1) w1.onclick = walk; if (w2 && v.view === 'deck') w2.onclick = walk;
  el.querySelectorAll('[data-vf]').forEach(b => b.onclick = () => { const d = UI.vdeck; if (!d) return; const k = b.dataset.vf; if (k === 'tl') d.fpTurn(-1); else if (k === 'tr') d.fpTurn(1); else d.fpStep(k === 'fw' ? 1 : -1); });
  if (!el.dataset.focused) { el.dataset.focused = '1'; focusSel('#vhead'); }
}
/* ---------- space stations (v0.72): found one, take the helm (the whole interface swaps to it), keep it running ---------- */
const STA = { X: null, id: null, mode: null, savedAt: 0, keep: {} };   // keep: id → { X, local, savedAt } stations running in the background
UI.STA = STA;
const STN = () => (D.fleet && D.fleet.station) || null;
const atHelm = () => STA.mode === 'helm' && window.SIM !== HOME;
function vName(X) { return X && X.S ? (X.S.station ? X.S.station.name : X.S.shipName) : ''; }
function stationList(all) {   // v0.119: seed ships live alongside local stations; only listed when asked (all)
  const H = HOME.S, out = [];
  for (const id in (H.localSt || {})) { const x = H.localSt[id]; if ((x.kind === 'seed' || x.kind === 'hq') && !all) continue; out.push({ id, kind: x.kind || 'station', org: x.org || null, name: x.name, sys: String(x.sys || '').startsWith('>') ? '' : x.sys, founder: x.founder, local: true, moving: String(x.sys || '').startsWith('>'), dest: String(x.sys || '').startsWith('>') ? String(x.sys).slice(1) : null, helm: STA.id === id && STA.mode === 'helm' ? H.fh && H.fh.id || 'me' : '' }); }
  if (fleetLive()) for (const x of (H.fh.stations || [])) { const mv = String(x.sys || '').startsWith('>'); out.push(Object.assign({}, x, { sys: mv ? '' : HOME.lidOf(String(x.sys)), moving: mv, dest: mv ? HOME.lidOf(String(x.sys).slice(1)) : null, local: false })); }
  return out;
}
/* v0.118: every lived-in vessel we can command, in one list: our ship, fleet stations, and (later) our seed ships. Crewless craft never appear. */
function vesselList() {
  if (!HOME || !HOME.S || !D || !STN()) return []; const H = HOME.S, out = [{ kind: 'ship', id: '', name: 'The ' + HOME.bareShip(H.shipName), here: !atHelm(), where: H.map.trip ? 'under way to ' + ((HOME.sysOf(H.map.trip.to) || {}).name || 'elsewhere') : 'at ' + ((HOME.sysOf(H.map.here) || {}).name || 'a star') }];
  for (const x of stationList()) { const E = STA.keep[x.id]; out.push({ kind: 'station', id: x.id, name: x.name, here: atHelm() && STA.id === x.id, where: x.moving ? 'moving to ' + ((HOME.sysOf(x.dest) || {}).name || 'elsewhere') : 'at ' + ((HOME.sysOf(x.sys) || {}).name || 'a star'), runs: !!(E && E.X && E.X.S.cfg && E.X.S.cfg.bgRun) || (atHelm() && STA.id === x.id && SIM.S.cfg && SIM.S.cfg.bgRun) }); }
  for (const id in (H.localSt || {})) { const x = H.localSt[id]; if (x.kind !== 'hq') continue; const mv = String(x.sys || '').startsWith('>'); out.push({ kind: (x.org && x.org.kind) || 'front', hq: true, id, name: x.name, here: atHelm() && STA.id === id, where: mv ? 'under way to ' + ((HOME.sysOf(String(x.sys).slice(1)) || {}).name || 'elsewhere') : 'at ' + ((HOME.sysOf(x.sys) || {}).name || 'a star'), org: x.org }); }   // v0.168: fronts' and the company's ships
  for (const id in (H.localSt || {})) { const x = H.localSt[id]; if (x.kind !== 'seed') continue; const mv = String(x.sys || '').startsWith('>'); out.push({ kind: 'seed', id, name: x.name, here: atHelm() && STA.id === id, where: mv ? 'under way to ' + ((HOME.sysOf(String(x.sys).slice(1)) || {}).name || 'elsewhere') : 'at ' + ((HOME.sysOf(x.sys) || {}).name || 'a star') }); }
  return out;
}
function openVessels() {
  tip('panel:vessels'); const L = vesselList();
  openSheet(`<h2>🚢 Vessels</h2><p class="muted" style="font-size:.88rem;margin:0 0 8px">Every lived-in vessel you can command. Take one’s helm and the others carry on: your own ship keeps running, and a station set to Keep running runs too, sending alerts to your inbox.</p>
    <ul class="plain">${L.map((v, i) => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid #ffffff14"><span>${v.kind === 'ship' ? '⛵' : v.kind === 'seed' ? '🌱' : v.kind === 'front' ? '🎭' : v.kind === 'company' ? '🏢' : '🛰'} <strong>${esc(v.name)}</strong> <span class="muted" style="font-size:.85rem">· ${v.hq ? esc((v.org && v.org.name) || '') + ' · ' : ''}${esc(v.where)}${v.kind === 'station' ? (v.runs ? ' · keeps running' : '') : ''}</span></span>${v.here ? '<span style="font-size:.85rem;color:#7fd3ff">● You’re here</span>' : `<button class="btn small" data-vsgo="${i}">${v.kind === 'ship' ? 'Back to my ship' : 'Take the helm'}</button>`}</li>`).join('')}</ul>`, sh => {
    sh.querySelectorAll('[data-vsgo]').forEach(b => b.onclick = async () => { const v = L[+b.dataset.vsgo]; closeSheet(true); AUDIO.play('click'); if (v.kind === 'ship') await leaveHelm(); else if (v.kind === 'station') await takeHelm(v.id); else await takeHelm(v.id); renderAll(); });
  });
}
/* ---------- v0.119: seed ships (the game side). Each one is its own game kept on this device, always running in the background. ---------- */
function seedHTML() {
  const K = D.fleet && D.fleet.seed; if (!K || window.SIM !== HOME || S.station || S.seedShip) return ''; const Y = S.seedYard, why = SIM.seedBuildWhy(), mine = Object.entries(HOME.S.localSt || {}).filter(([id, x]) => x.kind === 'seed' && !(Y && Y.alongside === id)), past = (S.seedShips || []).filter(x => x.gone || x.colony);
  return `<section class="card" id="seedcard"><h3 style="margin:0 0 4px">🌱 Seed ships</h3><p class="muted" style="font-size:.85rem;margin:0 0 6px">A small two-deck ship with a skeleton crew and up to ${K.cryoCap} sleepers, sent to found a colony of ours somewhere else. It can’t grow, so choose what you build aboard with care. At most ${K.max} at a time.</p>
    ${Y ? (Y.ready && Y.alongside ? seedAlongHTML(Y) : Y.ready ? `<p style="margin:0 0 6px">The <strong>${esc(Y.name)}</strong> is ready in the docking bay.</p><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn primary" id="seedalong">🛠 Bring it alongside</button><button class="btn" id="seedload">🌱 Load and launch now</button></div><p class="muted" style="font-size:.84rem;margin:4px 0 0">Alongside, it becomes its own vessel riding with us: take its helm to build and equip it, send people and supplies over, then launch it when it’s ready. Or load and launch it straight away.</p>` : (() => { const I = SIM.seedYardInfo(); return `<p style="margin:0 0 4px">Building the <strong>${esc(Y.name)}</strong> in the docking bay: ${I.pct}% done, about ${I.days} day${I.days > 1 ? 's' : ''} left. ${['The frame is going up.', 'The hull plates are going on.', 'Decks and systems are going in.', 'Finishing touches.'][I.stage] || ''}</p>${bar(I.pct, 'Seed ship built')}<p class="muted" style="font-size:.82rem;margin:4px 0 0">It travels with us in the bay. When it’s done, it waits there until we load it.</p>`; })())
      : `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end"><label class="field" style="flex:1;min-width:160px"><span>Name</span><input id="seedname" maxlength="40" value="${esc(UI.seedName || '')}" placeholder="Seedling"></label><button class="btn" id="seedbuild"${why ? ' aria-disabled="true"' : ''}>Build one (${esc(Object.entries(K.cost).map(([a, b]) => b + ' ' + a).join(', '))}, ${K.buildDays} days)</button></div>${why ? '<p class="muted" style="font-size:.85rem;margin:4px 0 0">' + esc(why) + '</p>' : ''}`}
    ${mine.length ? `<ul class="plain" style="margin-top:8px">${mine.map(([id, x]) => { const mv = String(x.sys || '').startsWith('>'); return `<li style="display:flex;gap:8px;justify-content:space-between;align-items:center;padding:4px 0"><span>🌱 <strong>${esc(x.name)}</strong> <span class="muted" style="font-size:.85rem">· ${mv ? 'under way to ' + esc((SIM.sysOf(String(x.sys).slice(1)) || {}).name || 'elsewhere') : 'at ' + esc((SIM.sysOf(x.sys) || {}).name || 'a star')}</span></span><button class="btn small" data-seedhelm="${esc(id)}">Take the helm</button></li>`; }).join('')}</ul>` : ''}
    ${past.length ? `<ul class="plain muted" style="font-size:.85rem;margin-top:6px">${past.map(x => `<li>🌱 ${esc(x.name)}: ${x.gone ? esc(x.gone) : 'founded ' + esc((SIM.colonyById(x.colony) || {}).name || 'a colony')}</li>`).join('')}</ul>` : ''}</section>`;
}
function wireSeeds(m) {
  if (m.querySelector('#seedcard')) tip('panel:seedships');
  const nm = m.querySelector('#seedname'); if (nm) nm.oninput = () => { UI.seedName = nm.value; };
  const b = m.querySelector('#seedbuild'); if (b) b.onclick = () => { const e = SIM.startSeedBuild(UI.seedName || ''); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('build'); renderMain(); };
  const l = m.querySelector('#seedload'); if (l) l.onclick = () => openSeedLaunch();
  const al = m.querySelector('#seedalong'); if (al) al.onclick = async () => { const e = await bringSeedAlongside(); if (e) { AUDIO.play('error'); return toast(e, 7000); } renderAll(); };
  m.querySelectorAll('[data-seedact]').forEach(b => b.onclick = () => { const a = b.dataset.seedact, id = HOME.S.seedYard && HOME.S.seedYard.alongside; if (!id) return; if (a === 'helm') { takeHelm(id).then(renderAll); return; } if (a === 'send') return openSeedSend(id); if (a === 'back') return openSeedRecall(id); if (a === 'res') return openSeedSupplies(id); if (a === 'go') return openSeedCastOff(id); });
  m.querySelectorAll('[data-seedhelm]').forEach(x => x.onclick = () => takeHelm(x.dataset.seedhelm));
}
function openSeedLaunch() {
  const K = D.fleet.seed, R = UI.seedPlan = UI.seedPlan || { crew: [], n: Math.min(K.cryoCap, K.minColonists), dest: '', res: { fuel: 120, food: 300, water: 300, metals: 150, parts: 60, medicine: 20 } };
  const aw = S.order.map(id => S.people[id]).filter(p => p && p.state === 'active' && !p.isCaptain), here = S.map.here;
  const sys = S.map.systems.filter(sy => sy.id !== here && SIM.tripFor(sy.id)).map(sy => [sy, SIM.tripFor(sy.id)]).sort((a, b) => a[1].days - b[1].days).slice(0, 60);
  const draw = () => { const sl = SIM.pickSleepers(R.n || 0), o = { crew: R.crew, sleepers: sl, dest: R.dest, res: R.res }, why = SIM.seedLaunchWhy(o);
    openSheet(`<h2>🌱 Load and launch the ${esc(S.seedYard.name)}</h2>
      <label class="field fsel"><span>Where it’s going</span><select id="sdto"><option value="">— pick a system —</option>${sys.map(([sy, tr]) => `<option value="${esc(sy.id)}"${R.dest === sy.id ? ' selected' : ''}>${esc(sy.name)} · about ${Math.max(1, Math.round(tr.days))} days${(sy.planets || []).length ? ' · ' + sy.planets.length + ' world' + (sy.planets.length > 1 ? 's' : '') : ''}</option>`).join('')}</select></label>
      <details open><summary>Awake crew to fly it (${R.crew.length})</summary>${pkReg({ key: 'seedcrew', attr: 'sdp', people: aw, picked: R.crew, cols: personCols(['piloting', 'leadership']), sortDefault: 'sk:piloting', onPick: ids => { R.crew = ids; setTimeout(draw, 0); }, redraw: () => setTimeout(draw, 0) })}</details>
      <label class="field" style="width:220px"><span>Sleepers (best skills picked, up to ${K.cryoCap})</span><input type="number" id="sdn" min="0" max="${K.cryoCap}" value="${R.n}" inputmode="numeric"></label>
      <fieldset style="border:0;padding:0;margin:6px 0"><legend><strong>Supplies</strong> <span class="muted" style="font-size:.82rem">(from the Gale’s stores)</span></legend><div class="row" style="flex-wrap:wrap;gap:6px">${Object.keys(R.res).map(k => `<label class="field" style="width:110px"><span>${esc(k)} <span class="muted">(${Math.floor(S.res[k] || 0)})</span></span><input type="number" min="0" data-sdr="${esc(k)}" value="${R.res[k]}" inputmode="numeric"></label>`).join('')}</div></fieldset>
      <p class="muted" style="font-size:.85rem">${R.crew.length + sl.length} people aboard; a colony needs ${K.minColonists}. Everyone aboard signed up for a one-way trip.</p>
      ${why ? `<p class="warn" role="alert" style="font-size:.9rem">${esc(why)}</p>` : ''}
      <div class="row"><button class="btn primary" id="sdgo"${why ? ' aria-disabled="true"' : ''}>🚀 Launch</button><button class="btn" id="sdx">Not now</button></div>`, sh => {
      sh.querySelector('#sdx').onclick = () => closeSheet(); sh.querySelector('#sdto').onchange = e => { R.dest = e.target.value; setTimeout(draw, 0); };
      sh.querySelectorAll('[data-sdp]').forEach(c => c.onchange = () => { const id = c.dataset.sdp; R.crew = c.checked ? R.crew.concat([id]) : R.crew.filter(x => x !== id); setTimeout(draw, 0); });
      sh.querySelector('#sdn').onchange = e => { R.n = Math.max(0, Math.min(K.cryoCap, +e.target.value || 0)); setTimeout(draw, 0); };
      sh.querySelectorAll('[data-sdr]').forEach(i => i.onchange = () => { R.res[i.dataset.sdr] = Math.max(0, +i.value || 0); setTimeout(draw, 0); });
      sh.querySelector('#sdgo').onclick = async () => { if (SIM.seedLaunchWhy(o)) return; const e = await launchSeedShip(o); if (e) { AUDIO.play('error'); return toast(e, 7000); } UI.seedPlan = null; closeSheet(); renderAll(); };
    }); };
  draw();
}
async function launchSeedShip(o) {
  const r = HOME.launchSeed(o); if (r.error) return r.error; const X = await newEngine(); X.newGame(((HOME.S.seed ^ [...r.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)) >>> 0) || 7); const K = D.fleet.seed; X.createCaptain(Object.assign({}, K.captain));
  const e = X.makeSeedShip(r.pack); if (e) return e; X.S.cfg.bgRun = true; X.S.cfg.offlineMode = 'paused'; const te = X.travel(o.dest); if (te) X.log('🌱 Couldn’t set off yet: ' + te, 'bad');
  const H = HOME.S; H.localSt = H.localSt || {}; H.localSt[r.id] = { kind: 'seed', name: r.pack.name, sys: X.S.map.trip ? '>' + X.S.map.trip.to : X.S.map.here, founder: HOME.bareShip(H.shipName), data: X.serialize(), at: Date.now() };
  STA.keep[r.id] = { X, local: true, savedAt: Date.now() }; AUDIO.play('mission_launch'); toast('🌱 The ' + r.pack.name + ' is on its way. Take its helm from 🚢 Vessels or Colonies → Seed ships.', 7000); return '';
}
/* v0.159: the seed ship alongside */
function seedAlongHTML(Y) { const X = stationEngine(Y.alongside), n = X ? X.S.order.map(id => X.S.people[id]).filter(p => p && !p.isCaptain && ['active', 'asleep'].includes(p.state)) : [], aw = n.filter(p => p.state === 'active').length, why = X ? X.seedReadyWhy() : 'Loading…';
  return `<p style="margin:0 0 4px">The <strong>${esc(Y.name)}</strong> is riding alongside: ${n.length} aboard (${aw} awake), fuel ${Math.floor(X ? X.S.res.fuel || 0 : 0)}, food ${Math.floor(X ? X.S.res.food || 0 : 0)}.</p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small primary" data-seedact="helm">Take the helm</button><button class="btn small" data-seedact="send">👥 Send people over</button><button class="btn small" data-seedact="back">↩ Bring people back</button><button class="btn small" data-seedact="res">📦 Move supplies</button><button class="btn small" data-seedact="go"${why ? ' aria-disabled="true"' : ''}>🚀 Launch</button>${hqGiveButtons({ kind: 'seed', id: Y.alongside, name: 'the ' + Y.name })}</div>
    <p class="muted" style="font-size:.84rem;margin:4px 0 0">${why ? 'Before launch: ' + esc(why) : 'Ready to launch.'} It has its own stores and travels with us until it goes.</p>`; }
async function bringSeedAlongside() {
  const r = HOME.seedAlongside(); if (r.error) return r.error; const X = await newEngine(); X.newGame(((HOME.S.seed ^ [...r.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)) >>> 0) || 7); X.createCaptain(Object.assign({}, D.fleet.seed.captain));
  const e = X.makeSeedShip(r.pack); if (e) { HOME.S.seedYard.alongside = null; return e; } X.S.cfg.bgRun = true; X.S.cfg.offlineMode = 'paused';
  const H = HOME.S; H.localSt = H.localSt || {}; H.localSt[r.id] = { kind: 'seed', name: r.pack.name, sys: X.S.map.here, founder: HOME.bareShip(H.shipName), data: X.serialize(), at: Date.now() };
  STA.keep[r.id] = { X, local: true, savedAt: Date.now() }; AUDIO.play('confirm'); tip('panel:seedalong'); toast('🌱 The ' + r.pack.name + ' is alongside. Take its helm from 🚢 Vessels, or send people and supplies over from its card.', 7000); return '';
}
function seedSave(id) { const X = stationEngine(id), x = HOME.S.localSt && HOME.S.localSt[id]; if (X && x) { x.data = X.serialize(); x.at = Date.now(); x.sys = X.S.map.trip ? '>' + X.S.map.trip.to : X.S.map.here; } }
function openSeedSend(id) {
  const X = stationEngine(id); if (!X) return toast('The seed ship is still loading.'); const ppl = HOME.S.order.map(q => HOME.S.people[q]).filter(p => p && !p.isCaptain && ['active', 'asleep'].includes(p.state)), pick = [];
  const o = { key: 'seedsend', people: ppl, picked: pick, cols: [{ id: 'st', label: 'Now', val: p => p.state === 'asleep' ? 'asleep' : 'awake', show: p => p.state === 'asleep' ? '❄ Asleep' : '● Awake' }].concat(personCols()), sortDefault: 'name', teamLabel: 'Crossing over',
    filters: [['awake', 'Awake', p => p.state === 'active'], ['asleep', 'Asleep', p => p.state === 'asleep']] };
  openSheet(`<h2>👥 Send people over to the ${esc(X.S.shipName)}</h2><p class="muted" style="font-size:.88rem">It’s alongside, so they cross at once. Sleepers go in their pods to its cryo bay; awake crew go to work there.</p><div id="ssbody"></div><p id="ssm" role="status" class="muted"></p><div class="row"><button class="btn primary" id="ssgo">Send them over</button><button class="btn" id="ssx">Cancel</button></div>`, sh => {
    const drawL = () => { o.picked = pick; sh.querySelector('#ssbody').innerHTML = pkReg(o); }; o.onPick = (ids, pid) => { pick.length = 0; pick.push(...ids); drawL(); if (pid) focusSel(`[data-pk="seedsend:${pid}"]`); }; o.redraw = drawL; drawL(); sh.querySelector('#ssx').onclick = () => closeSheet();
    sh.querySelector('#ssgo').onclick = () => { const nS = pick.filter(q => HOME.S.people[q].state === 'asleep').length, room = X.seedRoomFor(nS), w = room || HOME.seedSendWhy(pick); if (w) { sh.querySelector('#ssm').textContent = w; AUDIO.play('error'); return; }
      const r = HOME.seedSendPeople(pick, X.S.order); if (r.error) { sh.querySelector('#ssm').textContent = r.error; return; } const e = X.seedTakePeople(r.people); if (e) toast(e); seedSave(id); AUDIO.play('confirm'); closeSheet(); toast('👥 ' + pick.length + ' crossed to the ' + X.S.shipName + '.'); renderAll(); }; });
}
function openSeedRecall(id) {
  const X = stationEngine(id); if (!X) return toast('The seed ship is still loading.'); const ppl = X.S.order.map(q => X.S.people[q]).filter(p => p && !p.isCaptain && ['active', 'asleep'].includes(p.state)), pick = [];
  const o = { key: 'seedback', people: ppl, picked: pick, cols: personCols(), sortDefault: 'name', teamLabel: 'Coming back', empty: 'Nobody aboard yet.' };
  openSheet(`<h2>↩ Bring people back from the ${esc(X.S.shipName)}</h2><div id="sbbody"></div><div class="row"><button class="btn primary" id="sbgo2">Bring them back</button><button class="btn" id="sbx2">Cancel</button></div>`, sh => {
    const drawL = () => { o.picked = pick; sh.querySelector('#sbbody').innerHTML = pkReg(o); }; o.onPick = ids => { pick.length = 0; pick.push(...ids); drawL(); }; o.redraw = drawL; drawL(); sh.querySelector('#sbx2').onclick = () => closeSheet();
    sh.querySelector('#sbgo2').onclick = () => { if (!pick.length) return toast('Pick who comes back.'); const recs = X.seedGiveBack(pick); HOME.seedRecall(recs); seedSave(id); AUDIO.play('confirm'); closeSheet(); renderAll(); }; });
}
function openSeedSupplies(id) {
  const X = stationEngine(id); if (!X) return toast('The seed ship is still loading.'); const RK = ['fuel', 'food', 'water', 'metals', 'parts', 'medicine'];
  openSheet(`<h2>📦 Supplies for the ${esc(X.S.shipName)}</h2><p class="muted" style="font-size:.88rem">It keeps its own stores. Move supplies across either way; it’s alongside, so it’s instant.</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end"><label class="field fsel"><span>What</span><select id="smk">${RK.map(k => `<option value="${k}">${esc(k)} (we have ${Math.floor(HOME.S.res[k] || 0)}, it has ${Math.floor(X.S.res[k] || 0)})</option>`).join('')}</select></label><label class="field" style="width:110px"><span>How many</span><input id="smn" type="number" min="1" value="100" inputmode="numeric"></label></div>
    <p id="smm" role="status" class="muted"></p><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn primary" id="smto">Send to it</button><button class="btn" id="smfrom">Bring back from it</button><button class="btn" id="smx">Done</button></div>`, sh => {
    const k = () => sh.querySelector('#smk').value, n = () => Math.floor(+sh.querySelector('#smn').value || 0), msg = t => { sh.querySelector('#smm').textContent = t; };
    sh.querySelector('#smx').onclick = () => { closeSheet(); renderAll(); };
    sh.querySelector('#smto').onclick = () => { const e = HOME.seedMoveRes(k(), n()); if (e) { AUDIO.play('error'); return msg(e); } X.S.res[k()] = (X.S.res[k()] || 0) + n(); seedSave(id); AUDIO.play('confirm'); msg('Sent ' + n() + ' ' + k() + '. It now has ' + Math.floor(X.S.res[k()]) + '.'); };
    sh.querySelector('#smfrom').onclick = () => { if (n() <= 0) return msg('Pick an amount.'); if ((X.S.res[k()] || 0) < n()) { AUDIO.play('error'); return msg('It only has ' + Math.floor(X.S.res[k()] || 0) + '.'); } X.S.res[k()] -= n(); HOME.seedMoveRes(k(), -n()); seedSave(id); AUDIO.play('confirm'); msg('Brought back ' + n() + ' ' + k() + '.'); }; });
}
function openSeedCastOff(id) {
  const X = stationEngine(id); if (!X) return toast('The seed ship is still loading.'); const why = X.seedReadyWhy(); if (why) return toast(why);
  const sys = X.S.map.systems.filter(sy => sy.id !== X.S.map.here && X.tripFor(sy.id)).map(sy => [sy, X.tripFor(sy.id)]).sort((a, b) => a[1].days - b[1].days).slice(0, 60);
  openSheet(`<h2>🚀 Launch the ${esc(X.S.shipName)}</h2><label class="field fsel"><span>Where it’s going</span><select id="scdest"><option value="">— pick a system —</option>${sys.map(([sy, tr]) => `<option value="${esc(sy.id)}">${esc(sy.name)} · about ${Math.max(1, Math.round(tr.days))} days${(sy.planets || []).length ? ' · ' + sy.planets.length + ' world' + (sy.planets.length > 1 ? 's' : '') : ''}</option>`).join('')}</select></label>
    <p class="muted" style="font-size:.86rem">Once it goes, people and supplies can still follow it, but only by sending a craft after it.</p><p id="scm" role="status" class="muted"></p><div class="row"><button class="btn primary" id="scgo">🚀 Launch</button><button class="btn" id="scx">Not yet</button></div>`, sh => {
    sh.querySelector('#scx').onclick = () => closeSheet();
    sh.querySelector('#scgo').onclick = () => { const d = sh.querySelector('#scdest').value; if (!d) return (sh.querySelector('#scm').textContent = 'Pick where it’s going.'); const e = X.seedDepart(d); if (e) { AUDIO.play('error'); return (sh.querySelector('#scm').textContent = e); }
      HOME.seedLaunchAlong(d); seedSave(id); AUDIO.play('mission_launch'); closeSheet(); toast('🌱 The ' + X.S.shipName + ' is on its way.', 6000); renderAll(); }; });
}
function openSeedBreak() {
  const X = STA.X; if (!X || !X.S.seedShip) return; const K = D.fleet.seed;
  openSheet(`<h2>🌱 Break up the ${esc(vName(X))}?</h2><p>Everyone aboard joins our colony in this system, with the ship’s stores and about ${Math.round(K.refundShare * 100)}% of what it cost. The ship is gone for good.</p><div class="row"><button class="btn primary" id="sbgo">Break it up</button><button class="btn" id="sbx">Not now</button></div>`, sh => {
    sh.querySelector('#sbx').onclick = () => closeSheet(); sh.querySelector('#sbgo').onclick = async () => { const pk = X.seedBreakUp(); if (pk.error) return toast(pk.error); const e = HOME.adoptSeedBreakUp(pk); if (e) { AUDIO.play('error'); return toast(e, 7000); }
      const id = STA.id; Object.assign(STA, { X: null, id: null, mode: null }); delete STA.keep[id]; delete HOME.S.localSt[id]; swapTo(HOME); closeSheet(); AUDIO.play('confirm'); toast('🌱 The seed ship is broken up; its people joined the colony.'); renderAll(); }; });
}
let SEEDLOAD = false;
async function seedsTick() {   // load seed ships after a reload, hand colonies over, and notice a voyage nobody survived
  const H = HOME.S; if (!H || !H.localSt) return;
  for (const id in H.localSt) { const x = H.localSt[id]; if (x.kind !== 'hq' || !x.org) continue; const X = stationEngine(id) || (atHelm() && STA.id === id ? STA.X : null); if (X && X.hqRoomCounts && HOME.hqSyncRooms) HOME.hqSyncRooms(x.org, X.hqRoomCounts()); }   // v0.169: its special rooms count at home
  UI.stBoot = UI.stBoot || {}; for (const id in H.localSt) { const x = H.localSt[id]; if (x.kind === 'seed' || UI.stBoot[id] || stationEngine(id)) continue; UI.stBoot[id] = 1;   // v0.154: a station kept only on this device, set to keep running, starts again after a reload
    try { const d = JSON.parse(x.data); if (d && d.cfg && d.cfg.bgRun && !(atHelm() && STA.id === id)) { const E = await newEngine(); E.load(d); catchUpStation(E, x.at); STA.keep[id] = { X: E, local: true, savedAt: Date.now() }; } } catch (e) { console.warn('station reload', e); } }
  for (const id in H.localSt) { const x = H.localSt[id]; if (x.kind !== 'seed') continue; const X = stationEngine(id);
    if (!X) { if (SEEDLOAD) continue; SEEDLOAD = true; try { const E = await newEngine(); E.load(JSON.parse(x.data)); catchUpStation(E, x.at); STA.keep[id] = { X: E, local: true, savedAt: Date.now() }; } catch (e) { console.warn('seed load', e); } SEEDLOAD = false; continue; }
    const pk = X.seedHandover(); if (pk) { const e = HOME.adoptSeedColony(pk); if (!e) { AUDIO.play('confirm'); toast('🌱 ' + pk.colony.name + ' is founded. The colony is ours: manage it from your ship’s Colonies.', 8000); announce(pk.colony.name + ' is founded.'); } }
    if (X.S.seedShip && X.S.seedShip.alongside) { X.seedFollow(H.map.trip ? H.map.trip.from : H.map.here); if (x.sys !== X.S.map.here) x.sys = X.S.map.here; if (STA.keep[id] && Date.now() - (STA.keep[id].savedAt || 0) > 180000) { STA.keep[id].savedAt = Date.now(); storeStation(id, X, false).catch(() => {}); } continue; }   // v0.159: riding alongside: it goes where we go
    if (!X.S.order.some(pid => { const p = X.S.people[pid]; return p && !p.isCaptain && !['dead', 'departed'].includes(p.state); }) && !X.S.colonies.length) { HOME.seedLost(id, 'nobody is left aboard'); if (atHelm() && STA.id === id) { Object.assign(STA, { X: null, id: null, mode: null }); swapTo(HOME); } delete STA.keep[id]; delete H.localSt[id]; toast('🌱 We lost the seed ship ' + x.name + ': nobody is left aboard.', 8000); renderAll(); continue; }
    if (STA.keep[id] && Date.now() - (STA.keep[id].savedAt || 0) > 180000) { STA.keep[id].savedAt = Date.now(); storeStation(id, X, false).catch(() => {}); }
  }
}
async function newEngine() { const X = await FLEET.sandbox(); X.setData(D); return X; }
/* v0.110.1: station saves are compressed (deflate, then URL-safe base64, 'Z1:' in front and '~' at the end so no Sheet cell can turn into a number or date).
   About 4–5 times smaller. Old uncompressed saves still load. */
async function stPack(json) {
  if (typeof CompressionStream === 'undefined') return json;
  const s = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw')), u = new Uint8Array(await new Response(s).arrayBuffer()); let bin = '';
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return 'Z1:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '~';
}
async function stUnpack(data) {
  if (typeof data !== 'string' || !data.startsWith('Z1:')) return data;
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser can’t open compressed station saves. Update it, then try again.');
  let b = data.slice(3).replace(/~$/, '').replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
window.STPACK = { pack: stPack, unpack: stUnpack };
async function stationData(st) {   // the station's saved game, from our save or the fleet's Sheet
  if (st.local) return HOME.S.localSt[st.id].data;
  const r = await FLEET.call(fleetCfg(), { act: 'stget', ship: shipCard(), id: st.id }); if (!r.ok) throw new Error(r.error); return await stUnpack(r.data);
}
function catchUpStation(X, since) {   // time the station spent unattended, only if it's set to keep running (v0.98.2: by default it simply waits)
  if (!(X.S.cfg && X.S.cfg.bgRun) || X.S.cfg.offlineMode === 'paused') return 0;   // v0.154: “While you're away: Paused” means paused
  const K = STN(), ms = Math.max(0, Date.now() - (since || Date.now())), perDay = ((D.config.time.realMinutesPerGameDayAt1x) || 2) * 60000;
  const min = Math.min(Math.floor(ms / perDay * X.DAY), (K.catchUpCapDays || 30) * X.DAY); if (min > 60) { X.S.offlineRun = true; X.advance(min); X.S.offlineRun = false; } return Math.floor(min / X.DAY);
}
async function saveHelm() {   // v0.98.2: if our hold on the helm lapsed (a sleeping tab), quietly take it back when nobody else has it
  if (!atHelm()) return; const id = STA.id, X = STA.X; let er = await storeStation(id, X, false);
  if (er && /helm|keep/i.test(er) && !(HOME.S.localSt || {})[id]) { try { const r = await FLEET.call(fleetCfg(), { act: 'sthelm', ship: shipCard(), id, take: true }); if (r.ok) er = await storeStation(id, X, false); } catch (e) {} }
  if (er) { if (/helm|keep/i.test(er)) { toast('Another captain took the helm of ' + X.S.station.name + ' while this game was asleep. Back aboard your ship.', 7000); Object.assign(STA, { X: null, id: null, mode: null }); swapTo(HOME); } else toast('The station couldn’t save: ' + er, 6000); } else STA.err = '';
}
document.addEventListener('visibilitychange', () => { try { if (document.hidden) { if (atHelm()) { STA.savedAt = Date.now(); saveHelm(); } } else if (atHelm()) { STA.savedAt = Date.now(); saveHelm(); } } catch (e) {} });   // save on leaving; refresh the helm on return
async function backupStation(id, X) {   // v0.98.2: each device keeps its last 3 daily copies of every station it runs
  try { if (!window.STORE || !STORE.put) return; const day = Math.floor(X.S.t / X.DAY), key = 'stbak:' + id, list = (await STORE.get(key)) || [];
    const t = X.S.t || 0, same = list.findIndex(c => c.day === day); if (list.some(c => (c.t || 0) > t && c.day >= day)) return;   // v0.110.1: never replace a newer copy with an older one
    if (same >= 0) list[same] = { day, t, at: Date.now(), data: X.serialize() }; else list.push({ day, t, at: Date.now(), data: X.serialize() }); list.sort((a, b) => (a.t || a.day * 1440) - (b.t || b.day * 1440));
    await STORE.put(key, list.slice(-3)); } catch (e) { console.warn('station backup:', e); }
}
async function storeStation(id, X, release) {   // save the station back where it lives
  const data = X.serialize(), H = HOME.S; backupStation(id, X);
  if (H.localSt && H.localSt[id]) { H.localSt[id].data = data; H.localSt[id].name = vName(X); H.localSt[id].at = Date.now(); H.localSt[id].sys = X.S.map.trip ? '>' + X.S.map.trip.to : X.S.map.here; return ''; }
  let packed; try { packed = await stPack(data); } catch (e) { packed = data; } const max = STN().maxSaveChars; STA.size = STA.size || {}; STA.size[id] = { raw: data.length, packed: packed.length, max };
  if (packed.length > max) { STA.err = X.S.station.name + ' has grown too big to store (' + Math.round(packed.length / 1000) + 'k of ' + Math.round(max / 1000) + 'k, packed). It’s kept on this device; tell Claude.'; return 'The station has grown too big to store.'; }
  if (packed.length > max * 0.8) STA.warn = X.S.station.name + '’s save is ' + Math.round(packed.length / max * 100) + '% full (' + Math.round(packed.length / 1000) + 'k of ' + Math.round(max / 1000) + 'k). Tell Claude before it fills.'; else STA.warn = '';
  try { const r = await FLEET.call(fleetCfg(), { act: 'stput', ship: shipCard(), id, data: packed, name: X.S.station.name, sys: X.stationSysGid(), release: !!release }); if (r.ok) { STA.err = ''; const L = (HOME.S.fh || {}).stations || []; const row = L.find(q => q.id === id); if (row) row.sys = X.stationSysGid(); } return r.ok ? '' : r.error; } catch (e) { return e.message || String(e); }
}
async function foundStation(name, solo) {
  const K = STN(), H = HOME.S; name = String(name || '').trim().slice(0, 40); if (!name) return 'Give the station a name.';
  if (atHelm()) return 'Go back to your own ship first.';
  if (H.map.trip) return 'Found it where you are: not while travelling.';
  for (const k in K.cost) if ((H.res[k] || 0) < K.cost[k]) return 'Founding takes ' + Object.entries(K.cost).map(([a, b]) => b + ' ' + a).join(' and ') + '.';
  const id = 'st' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), X = await newEngine(), cap = H.people[H.captain];
  X.newGame(((Date.now() % 2147483647) ^ 0x5a17) >>> 0); X.createCaptain({ first: 'Station', last: 'Master' });
  const who = cap ? 'Captain ' + HOME.fullName(cap) + ' of the ' + HOME.bareShip(H.shipName) : 'the fleet';
  const e = X.makeStation({ id, name, founder: who, map: H.map, sys: H.map.here, planet: H.map.at, peoples: H.peoples, code: !solo && fleetLive() ? HOME.brCode(H.fh.id) : null }); if (e) return e;
  X.S.cfg.offlineMode = 'paused'; const data = X.serialize();
  if (!solo && fleetLive()) { try { const r = await FLEET.call(fleetCfg(), { act: 'stfound', ship: shipCard(), id, name, sys: HOME.gidOf(H.map.here), data }); if (!r.ok) return r.error; } catch (err) { return err.message || String(err); }
    H.fh.stations = (H.fh.stations || []).concat([{ id, name, sys: HOME.gidOf(H.map.here), founder: H.shipName, helm: H.fh.id, keeper: '', at: Date.now() }]); }
  else { H.localSt = H.localSt || {}; H.localSt[id] = { name, sys: H.map.here, founder: who, data, at: Date.now() }; }
  for (const k in K.cost) H.res[k] -= K.cost[k];
  HOME.S.log.push({ t: H.t, text: '🛰 We founded the space station ' + name + ' here. Its stores hold the founding package.', kind: 'good' });
  await takeHelm(id, X); return '';
}
async function takeHelm(id, ready) {
  const st = stationList(true).find(x => x.id === id); if (!st) return toast('That station isn’t on our charts.');
  if (atHelm()) await leaveHelm(true);
  let X = ready || (STA.keep[id] && STA.keep[id].X) || null, days = 0;
  try {
    if (!st.local) { const r = await FLEET.call(fleetCfg(), { act: 'sthelm', ship: shipCard(), id, take: true }); if (!r.ok) throw new Error(r.error);
      if (!X) { X = await newEngine(); X.load(JSON.parse(await stUnpack(r.data))); days = catchUpStation(X, r.at); } }
    else if (!X) { X = await newEngine(); X.load(JSON.parse(HOME.S.localSt[id].data)); days = catchUpStation(X, HOME.S.localSt[id].at); }
  } catch (e) { AUDIO.play('error'); return toast(e.message || String(e), 7000); }
  if (X.stcBanned && X.stcBanned(bankKeyMe())) { if (!st.local) { try { await FLEET.call(fleetCfg(), { act: 'sthelm', ship: shipCard(), id, take: false }); } catch (e) {} } AUDIO.play('error'); return toast('The station’s council took away your helm rights. Ask them to vote them back.', 7000); }
  delete STA.keep[id];
  const cap = HOME.S.people[HOME.S.captain]; if (X.S.station) X.S.station.by = cap ? 'Captain ' + HOME.fullName(cap) : 'a captain';
  Object.assign(STA, { X, id, mode: 'helm', savedAt: Date.now() });
  swapTo(X); toast((X.S.seedShip ? '🌱' : X.S.hqShip ? '🚀' : '🛰') + ' You have the helm of ' + vName(X) + (days ? '. ' + days + ' days passed there while nobody was aboard.' : '.') + ' Everything you do now happens ' + (X.S.seedShip ? 'aboard the seed ship.' : 'on the station.'), 7000);
  announce('You have the helm of ' + vName(X) + '. Back to my ship is at the top.');
}
async function leaveHelm(quiet) {
  if (!atHelm()) return; const id = STA.id, X = STA.X;
  const e = await storeStation(id, X, true);
  if (e && /too big/.test(e)) { STA.keep[id] = { X, local: false, savedAt: Date.now(), stuck: true }; toast('The station is too big to share, so it’s kept on this device (and in its backups) while you go back to your ship. Others who open it now get the last copy that fit. Tell Claude.', 9000); }   // v0.110.1: never trapped at the helm
  else if (e) { toast('Couldn’t save the station: ' + e + ' It stays at your helm; try again.', 7000); return; }
  const local = !!(HOME.S.localSt && HOME.S.localSt[id]); if (local) STA.keep[id] = { X, local: true, savedAt: Date.now() };
  Object.assign(STA, { X: null, id: null, mode: null }); swapTo(HOME);
  if (!quiet) { toast('Back aboard the ' + HOME.bareShip(HOME.S.shipName) + '.'); announce('Back aboard your own ship.'); }
}
function swapTo(E) {   // the whole interface now reads and runs this engine
  for (const k of ['deck', 'hull', 'sysv', 'vp']) { if (UI[k] && UI[k].dispose) { try { UI[k].dispose(); } catch (e) {} } UI[k] = null; }
  UI.fp = null; UI.follow = null; UI.dockG = null; window.SIM = E; S = E.S; UI.lastLogLen = 0; UI.lastDay = -1; UI.tab = 'ship';
  renderGame(); AUDIO.play('confirm');
}
function feedPull() { try { const own = id => (HOME.stationPullNote ? HOME.stationPullNote(id) : null); if (atHelm() && STA.X && HOME.pullShare) STA.X.S.extPull = { m: HOME.pullShare(), own: own(STA.id) }; for (const id in STA.keep || {}) { const k = STA.keep[id]; if (k.X && HOME.pullShare) k.X.S.extPull = { m: HOME.pullShare(), own: own(id) }; } } catch (e) {} }   // v0.112
/* v0.153: sending a captured ship or a craft somewhere else */
function ferryDests() {
  const out = [], X = window.SIM, mine = atHelm() ? STA.id : null;
  for (const c of (X.S.colonies || []).filter(c => !c.failed && !c.indep)) out.push({ kind: 'colony', id: c.id, name: c.name, label: '🏠 ' + c.name + ' (based at the colony)' });
  if (X !== HOME) out.push({ kind: 'home', id: 'home', name: 'the ' + HOME.bareShip(HOME.S.shipName), sys: HOME.S.map.trip ? HOME.S.map.trip.to : HOME.S.map.here, label: '⛵ Our ship, the ' + HOME.bareShip(HOME.S.shipName) });
  for (const x of stationList(true)) if (x.id !== mine) { const lk = HOME.S.localSt && HOME.S.localSt[x.id] && HOME.S.localSt[x.id].kind, seed = lk === 'seed', hq = lk === 'hq', org = hq ? HOME.S.localSt[x.id].org || {} : null; out.push({ kind: seed ? 'seed' : hq ? 'hq' : 'station', id: x.id, name: x.name, sys: x.moving ? x.dest : x.sys, label: seed ? '🌱 ' + x.name : hq ? (org.kind === 'company' ? '🏢 ' : '🎭 ') + x.name + ' (' + (org.name || 'headquarters') + ')' : '🛰 ' + x.name }); }
  if (fleetLive()) for (const sh of otherShips().filter(q => !stationList(true).some(x => x.id === q.id))) out.push({ kind: 'mate', id: sh.id, name: 'The ' + sh.ship, label: '🤝 The ' + sh.ship + ' (a gift they accept)' });
  return out;
}
function openFerry(key) {
  const [t, id0] = key.split(':'), X = window.SIM, src = t === 'p' ? { prize: id0 } : { craft: +id0 || id0 }, z = t === 'p' ? X.prizeById(id0) : null, c = t === 'c' ? X.S.fleet.find(q => String(q.id) === String(id0)) : null;
  const nm = z ? 'the ' + z.name : c ? 'the ' + c.name.replace(/^the /i, '') : 'it', D0 = ferryDests(), pil = X.ferryPilots(); if (!D0.length) return toast('There’s nowhere else to send it yet: no colony, station, seed ship or fleet mate.');
  openSheet(`<h2>🚀 Send ${esc(nm)}</h2><p class="muted" style="font-size:.86rem;margin:0 0 6px">To a colony it goes to be based there, as craft do now. Anywhere else, one of our crew flies it over and comes home; it parks in a free berth there, or waits alongside until there is one.</p>
    <label class="field"><span>To</span><select id="fydest">${D0.map((d, i) => `<option value="${i}">${esc(d.label)}</option>`).join('')}</select></label>
    <div class="field" id="fypw"><span>Flown by</span> ${pickOneButton('fypil', 'Who flies it over', pil, pil[0] ? pil[0].id : null, id => { const h = document.querySelector('#fypil'); if (h) h.value = id; const b = document.querySelector('[data-pkone="fypil"]'); if (b) b.innerHTML = pic(S.people[id], 24) + ' ' + esc(SIM.fullName(S.people[id])) + ' <span class="muted">· Who flies it over</span>'; }, { cols: personCols(['piloting']), sortDefault: 'sk:piloting' })}<input type="hidden" id="fypil" value="${esc(pil[0] ? pil[0].id : '')}"></div>
    <p id="fym" role="status" class="muted"></p><div class="row"><button class="btn primary" id="fygo">Send</button><button class="btn" id="fyx">Cancel</button></div>`, sh => {
    tip('panel:ferry'); const upd = () => { const d = D0[+sh.querySelector('#fydest').value]; sh.querySelector('#fypw').style.display = d.kind === 'colony' ? 'none' : ''; };
    upd(); sh.querySelector('#fydest').onchange = upd; sh.querySelector('#fyx').onclick = () => closeSheet();
    sh.querySelector('#fygo').onclick = () => { const d = D0[+sh.querySelector('#fydest').value], pid = sh.querySelector('#fypil').value, e = X.ferrySend(src, d, pid);
      if (e) { sh.querySelector('#fym').textContent = e; AUDIO.play('error'); return; } AUDIO.play('mission_launch'); closeSheet(); toast('🚀 ' + nm[0].toUpperCase() + nm.slice(1) + ' is on its way to ' + d.name + '.'); renderAll(); };
  });
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ferry]'); if (!b || !S) return; e.preventDefault(); openFerry(b.dataset.ferry); });
async function ferryTick() {   // deliveries that have arrived: hand them over to wherever they were going
  if (UI.ferryBusy) return; const engines = [HOME].concat(keptEngines()); UI.ferryTry = UI.ferryTry || {};
  for (const X of engines) for (const f of (X.ferriesDue ? X.ferriesDue() : [])) {
    if (UI.ferryTry[f.id] && Date.now() - UI.ferryTry[f.id] < 30000) continue; UI.ferryTry[f.id] = Date.now(); UI.ferryBusy = true;
    try { const from = X.S.station ? X.S.station.name : 'the ' + HOME.bareShip(X.S.shipName); let e = '';
      if (f.dest.kind === 'home') e = HOME.takeCraftPack(f.pack, from);
      else if (f.dest.kind === 'mate') e = fleetLive() ? await fleetSendGift(f.dest.id, { kind: 'craft', n: 1, pack: f.pack }, null, true) : 'We’ve lost touch with the fleet.';
      else { const st = stationList(true).find(x => x.id === f.dest.id); if (!st) { X.ferryHome(f.id); continue; } e = await withStation(st, Y => Y.takeCraftPack(f.pack, from)); }
      if (e) X.ferryWait(f.id, e); else X.ferryDone(f.id, 'The ' + f.pack.name.replace(/^the /i, '') + ' reached ' + f.dest.name + (f.dest.kind === 'mate' ? ': it’s waiting for them to accept it.' : ' and docked.'));
    } catch (err) { console.warn('ferry', err); } finally { UI.ferryBusy = false; }
  }
}
function keptEngines() { const out = []; if (atHelm() && STA.X) out.push(STA.X); for (const id in STA.keep || {}) if (STA.keep[id].X && !out.includes(STA.keep[id].X)) out.push(STA.keep[id].X); return out.filter(X => X !== HOME); }
function stationTick(gameMin) {   // stations we keep: only those set to keep running, only while our own game is running, with away-time safety
  if (!UI.ferryAt || Date.now() - UI.ferryAt > 3000) { UI.ferryAt = Date.now(); ferryTick(); }
  if (!UI.pullAt || Date.now() - UI.pullAt > 5000) { UI.pullAt = Date.now(); feedPull(); }
  const running = !UI.paused && !(UI.sheet && !UI.sheet.side && UI.settings.pauseMenus);
  for (const id in STA.keep) { const k = STA.keep[id]; try { if (running && k.X.S.cfg && k.X.S.cfg.bgRun) { k.X.S.offlineRun = true; k.X.S.watch = HOME.S.cfg.switches.stationWatch !== false; try { k.X.advance(gameMin); } finally { k.X.S.offlineRun = false; delete k.X.S.watch; } } } catch (e) { console.warn('station', id, e); delete STA.keep[id]; continue; }
    if (Date.now() - (k.savedAt || 0) > (STN().saveEveryMinutes || 3) * 60000) { k.savedAt = Date.now(); storeStation(id, k.X, false).then(er => { if (er && !k.local && !/too big/.test(er)) { delete STA.keep[id]; } else if (!er && k.stuck) { delete STA.keep[id]; STA.err = ''; } }); } }   // a station too big to store stays in memory (and the warning stays up) rather than being dropped
  if (atHelm() && Date.now() - STA.savedAt > (STN().saveEveryMinutes || 3) * 60000) { STA.savedAt = Date.now(); saveHelm(); }
  if (HOME && HOME.S && HOME.S.localSt && (!UI.seedAt || Date.now() - UI.seedAt > 2000)) { UI.seedAt = Date.now(); seedsTick().catch(e => console.warn('seeds', e)); try { meetsTick(); } catch (e) { console.warn('meets', e); } }
  if (HOME && HOME.S && (HOME.S.bookings || []).some(b => b.due) && (!UI.bkAt || Date.now() - UI.bkAt > 2000)) { UI.bkAt = Date.now(); bookingsTick().catch(e => console.warn('bookings', e)); }
  if (window.SIM === HOME && HOME.S.cfg.switches.stationWatch !== false && (!UI.watchAt || Date.now() - UI.watchAt > 1500)) { UI.watchAt = Date.now(); try { watchAlertCheck(); } catch (e) { console.warn('station watch', e); } }
}
/* v0.91: colony freight that reached a station: into its stores, or our bank account there */
async function friendDrops() {   // v0.93: freight that flew to a friend's colony goes into the fleet post on arrival
  const H = HOME.S; if (!(H.friendDrops || []).length || UI.fdBusy) return; UI.fdBusy = true;
  try { for (const d of H.friendDrops.slice()) { const e = d.want ? await fleetSendTrade(d.to, d.give, d.want, null, d.col, true) : await fleetSendGift(d.to, d.give, d.col, true);
      if (!e || /Pick a ship/.test(e)) { H.friendDrops.splice(H.friendDrops.indexOf(d), 1); if (e) { HOME.putGift(d.give); HOME.S.log.push({ t: H.t, text: 'The ' + d.craft + '’s cargo came back to ' + d.from + ': that ship has left the fleet.', type: 'bad' }); } } } }
  finally { UI.fdBusy = false; }
}
async function stationDrops() {
  const H = HOME.S; if ((!(H.stationDrops || []).length && !(H.stationMailQ || []).length) || UI.dropBusy) return; UI.dropBusy = true;
  try { for (const d of H.stationDrops.slice()) { const st = stationList().find(x => x.id === d.station); if (!st) continue; const who = 'the ' + HOME.bareShip(H.shipName), gifts = Object.entries(d.cargo).filter(([, n]) => n > 0).map(([res, n]) => ({ kind: 'res', res, n: Math.floor(n) }));
      const put = X => { for (const g of gifts) { if (d.bank) X.bankDeposit(bankKeyMe(), who, g); else X.stationDonate(g, who + ' (freight from ' + d.from + ')'); } return ''; };
      let e = ''; const E0 = engineFor(st.id);
      if (E0 || st.local) e = await withStation(st, put);
      else { for (const g of gifts) { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid: newMid(), note: d.bank ? 'freight for our bank' : 'freight from ' + d.from, payload: JSON.stringify(d.bank ? { v: 1, gift: g, bank: bankKeyMe(), who } : { v: 1, gift: g }) }); if (!r.ok) { e = r.error || 'not sent'; break; } d.cargo[g.res] = 0; } }
      if (!e) H.stationDrops.splice(H.stationDrops.indexOf(d), 1); }
    for (const q of (H.stationMailQ || []).slice()) {   // v0.136: other things for a station (a prize ship, rescued crew), sent the same way, kept until they get through
      const st = stationList().find(x => x.id === q.station); if (!st) continue; let e = '';
      const put = X => q.payload.prize ? X.addStationPrize(q.payload.prize) : q.payload.rescued ? X.addRescued(+q.payload.rescued.n || 0, String(q.payload.rescued.pid), 'a fleet battle') : '';
      if (engineFor(st.id) || st.local) e = await withStation(st, put);
      else { try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid: newMid(), note: q.note || 'for the station', payload: JSON.stringify(q.payload) }); if (!r.ok) e = r.error || 'not sent'; } catch (x) { e = x.message || 'not sent'; } }
      if (!e) H.stationMailQ.splice(H.stationMailQ.indexOf(q), 1); } }
  finally { UI.dropBusy = false; }
}
async function stationKeepers(F) {   // after a check-in: keep a fleet station nobody's at the helm of, and take its donations
  const me = F.id, list = F.stations || [];
  for (const x of list) { const mine = STA.keep[x.id];
    if (x.helm && x.helm !== me && mine) { delete STA.keep[x.id]; continue; }   // someone took the helm: let go
    if (!x.helm && (!x.keeper || x.keeper === me) && !mine && !(atHelm() && STA.id === x.id) && Object.keys(STA.keep).filter(k => !STA.keep[k].local).length < 3) {
      try { const r = await FLEET.call(fleetCfg(), { act: 'stkeep', ship: shipCard(), id: x.id, want: true }); if (!r.ok || !r.data) continue;
        const X = await newEngine(); X.load(JSON.parse(await stUnpack(r.data))); catchUpStation(X, r.at); STA.keep[x.id] = { X, local: false, savedAt: Date.now() }; } catch (e) { console.warn('keep station:', e); } }
    else if (mine && !mine.local && x.keeper === me) { try { await FLEET.call(fleetCfg(), { act: 'stkeep', ship: shipCard(), id: x.id }); } catch (e) {} } }
  for (const m of F.stMailIn || []) { const E = (atHelm() && STA.id === m.to) ? STA.X : STA.keep[m.to] && STA.keep[m.to].X; if (!E) continue;
    try { const p0 = JSON.parse(m.payload || '{}'); if (p0.gift && p0.gift.kind === 'animals' && E.animalRoom && E.animalRoom(p0.gift.sp, p0.gift.n)) continue; if (p0.gift && p0.gift.kind === 'goods' && E.goodsRoom && E.goodsRoom(p0.gift.n)) continue; } catch (e) {}   // v0.137: animals wait in the post until the station has pen room
    if (m.kind === 'crew' && E.serialize().length + String(m.payload || '').length + 2000 > STN().maxSaveChars) { STA.err = 'Not enough room to store new residents at ' + E.S.station.name + ' yet: they wait safely in the fleet Sheet.'; continue; }   // v0.82.1: never take people in that we can't save
    try { const r = await FLEET.call(fleetCfg(), { act: 'claim', ship: shipCard(), mid: m.id, accept: true }); if (r.ok) { const mm = Object.assign({}, m, { payload: r.payload || m.payload }); if (m.kind === 'crew') { E.fleetAccept(mm, m.fromName); E.stationNote('welcomed new residents from the ' + HOME.bareShip(m.fromName), 'the station'); const sv = await storeStation(m.to, E, false); if (sv) STA.err = 'New residents arrived at ' + E.S.station.name + ' but it couldn’t save: ' + sv + ' Keep this game open.'; else { const k = STA.keep[m.to]; if (k) k.savedAt = Date.now(); } }
      else { const pl = JSON.parse(mm.payload);
        if (pl.stc) { const o = pl.stc; if (o.op === 'propose') E.stcPropose(o.kind, o.data, String(pl.key), pl.who, Date.now()); else if (o.op === 'vote') E.stcVote(String(o.id), String(pl.key), o.choice, Date.now()); }
        else if (pl.party && E.throwStationParty) { const er = E.throwStationParty(String(pl.party.by || 'a captain').slice(0, 60), Math.max(0, +pl.party.paid || 0)); if (er) E.news('A party from ' + String(pl.party.by || 'a captain').slice(0, 60) + ' couldn’t happen: ' + er); }
        else if (pl.salert && E.answerAlert) { const er = E.answerAlert(String(pl.salert.k), String(pl.salert.opt)); E.news(er ? HOME.bareShip(m.fromName) + '’s answer came too late: ' + er : 'Captain of the ' + HOME.bareShip(m.fromName) + ' answered: ' + String(pl.salert.label || pl.salert.opt).slice(0, 80) + '.'); }   // v0.115
        else if (pl.sreq && E.answerReq) { const had = E.leaseReqs().some(q => q.id === +pl.sreq.id); E.answerReq(+pl.sreq.id, !!pl.sreq.yes); if (had) E.news(HOME.bareShip(m.fromName) + '’s captain answered a tenant request (' + (pl.sreq.yes ? 'yes' : 'no') + ').'); }
        else if (pl.hallPost) { const id = E.hallPost(String(pl.key), pl.who, pl.hallPost.give, pl.hallPost.want); if (!/^h\d+$/.test(id)) E.bankDeposit(String(pl.key), pl.who, pl.hallPost.give); }
        else if (pl.hallBuy) { const rr = E.hallBuy(String(pl.hallBuy), String(pl.key), pl.who), back = rr.error ? pl.gift : rr.give; try { await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: String(pl.to || m.from), kind: 'gift', mid: newMid(), note: 'from the ' + E.S.station.name + ' trading hall', payload: JSON.stringify({ v: 1, ship: E.S.station.name, gift: back, fromBank: E.S.station.name }) }); } catch (e) {} }
        else if (pl.hallCancel) E.hallCancel(String(pl.hallCancel), String(pl.key));
        else if (pl.bankOut && pl.bank) { if (E.bankWithdraw(String(pl.bank), pl.who, pl.bankOut) === '') { try { await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: String(pl.to || m.from), kind: 'gift', mid: newMid(), note: 'from the ' + E.S.station.name + ' bank', payload: JSON.stringify({ v: 1, ship: E.S.station.name, gift: pl.bankOut, fromBank: E.S.station.name }) }); } catch (e) { E.bankDeposit(String(pl.bank), pl.who, pl.bankOut); } } }
        else if (pl.prize && E.addStationPrize) E.addStationPrize(pl.prize);   // v0.136: from a fleet battle
        else if (pl.rescued && E.addRescued) E.addRescued(+pl.rescued.n || 0, String(pl.rescued.pid), 'a fleet battle');
        else if (pl.bank) E.bankDeposit(String(pl.bank), pl.who, pl.gift);
        else E.stationDonate(pl.gift, 'the ' + HOME.bareShip(m.fromName)); } } } catch (e) {} }
  F.stMailIn = [];
}
async function donateToStation(st, g) {
  const why = HOME.fleetGiftCheck ? (HOME.giftShape(g) || '') : ''; if (why) return why;
  const H = HOME.S, have = g.kind === 'res' ? H.res[g.res] || 0 : g.kind === 'credits' ? (HOME.econReport ? HOME.econReport().treasury : 0) : g.kind === 'animals' ? ((H.herds || []).find(h => h.src === (g.hsrc || 'earth') && h.sp === g.sp) || { count: 0 }).count : (H.vault || {})[g.sp] || 0; if (have < g.n) return 'We don’t have that much.';
  if (st.local) { const E = (atHelm() && STA.id === st.id) ? STA.X : STA.keep[st.id] && STA.keep[st.id].X; if (!E) return 'Open the station once first.'; HOME.stationTake(g); E.stationDonate(g, 'the ' + HOME.bareShip(H.shipName)); return ''; }
  HOME.stationTake(g); const mid = newMid();
  try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid, note: HOME.giftText(g), payload: JSON.stringify({ v: 1, ship: H.shipName, gift: g }) }); if (!r.ok) throw new Error(r.error); }
  catch (e) { HOME.stationGiveBack(g); return 'Not sent: ' + (e.message || e); }
  return '';
}
async function openStationVisit(st) {
  let X; try { const data = await stationData(st); X = await newEngine(); X.load(JSON.parse(data)); } catch (e) { return toast('Can’t open it: ' + (e.message || e)); }
  closeVisit(true); UI.visit = { fid: st.id, station: true, X, name: X.S.station.name, view: 'ext', deck: 0, at: Date.now(), fp: false }; renderVisit(); announce('Viewing ' + X.S.station.name + '. Look only.');
}
async function checkLost(force) {   // v0.82.2: anyone we transferred to a station who isn't in its save?
  if (window.SIM !== HOME) return;
  const gone = HOME.S.order.map(id => HOME.S.people[id]).filter(p => p && p.state === 'departed' && p.fleet && p.fleet.status === 'gone'), key = gone.map(p => p.id).join();
  if (!force && key === UI.lostKey && UI.lostAt && Date.now() - UI.lostAt < 120000) return; UI.lostAt = Date.now(); UI.lostKey = key; if (!gone.length) { UI.lost = []; return; }
  const out = []; for (const st of stationList()) { if (!gone.some(p => HOME.bareShip(p.fleet.to) === HOME.bareShip(st.name))) continue;
    try { const E = engineFor(st.id), ppl = E ? E.S.people : (JSON.parse(await stationData(st)).people || {}); for (const p of HOME.lostTo(st.name, ppl)) out.push({ id: p.id, st: st.name }); } catch (e) { console.warn('lost check:', e); } }
  const was = JSON.stringify(UI.lost || []); UI.lost = out; if (JSON.stringify(out) !== was && UI.tab === 'missions') renderMain();
}
function openStationSheet(id) { const st = stationList().find(x => x.id === id); if (!st) return; openSheet(stationsCard(id), sh => wireStations(sh)); announce(st.name + ', a fleet space station.'); }
function stationsCard(only) {
  if (!STN()) return ''; if (!only) checkLost(); const lost = (UI.lost || []).filter(x => HOME.S.people[x.id] && HOME.S.people[x.id].state === 'departed');
  const lostH = !only && lost.length ? `<div class="card" role="alert" style="border-color:#d9472b;padding:8px;margin:0 0 8px"><strong>${lost.length} transfer${lost.length === 1 ? '' : 's'} never arrived</strong><p style="margin:2px 0 6px;font-size:.88rem">${lost.map(x => esc(HOME.fullName(HOME.S.people[x.id])) + ' (to ' + esc(x.st) + ')').join(', ')}. The station took them in but couldn’t save before it closed. Their records are safe here.</p><button class="btn small primary" id="stlostback">Bring them back aboard</button></div>` : '';
  const warn = STA.err ? `<p class="bad" role="alert" style="font-size:.9rem;margin:0 0 6px">⚠ ${esc(STA.err)}</p>` : STA.warn ? `<p class="warn" role="status" style="font-size:.9rem;margin:0 0 6px">⚠ ${esc(STA.warn)}</p>` : ''; const L = stationList().filter(x => !only || x.id === only), H = HOME.S, here = H.map && !H.map.trip ? H.map.here : null, K = STN();
  const where = id => { if (id === '') return 'on the move'; const q = (H.map.systems || []).find(s => s.id === id); return q ? q.name + (q.br ? ' (the ' + (q.brName || 'friend') + '’s galaxy)' : '') : 'somewhere far away'; };
  return `<section class="card" style="border-color:#c98a2e"><${only ? 'h2' : 'h3'} style="margin:0 0 4px">🛰 ${only && L[0] ? esc(L[0].name) : 'Space stations'}</${only ? 'h2' : 'h3'}>${warn}${lostH}
    ${L.length ? `<ul class="plain">${L.map(x => `<li style="display:block;padding:6px 0;border-bottom:1px solid #ffffff14"><strong>${esc(x.name)}</strong> <span class="muted" style="font-size:.85rem">· ${x.moving ? 'on the move to ' + esc(where(x.dest)) : 'at ' + esc(where(x.sys))}${x.local ? ' · ours alone' : ''} · ${atHelm() && STA.id === x.id ? 'you have the helm' : x.helm ? (x.helm === (H.fh && H.fh.id) || x.helm === 'me' ? 'you have the helm' : 'the ' + esc(shipName(x.helm)) + ' has the helm') : x.keeper ? 'running' : 'waiting for someone to come aboard'}</span>
      <div class="muted" style="font-size:.85rem;margin-top:2px" data-ststat="${esc(x.id)}" aria-live="polite">${esc(statText((UI.stStat || {})[x.id]))}</div>${stationStatus(x) && ''}${stationNightLine(x)}${stationReqsHTML(x.id)}
      <div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${atHelm() && STA.id === x.id ? `<button class="btn small primary" data-stleave>⬅ Back to my ship</button>` : `<button class="btn small primary" data-sthelm="${esc(x.id)}"${x.helm && x.helm !== (H.fh && H.fh.id) && x.helm !== 'me' ? ' aria-disabled="true"' : ''}>🛰 Take the helm <span style="font-weight:400;font-size:.8rem">(from anywhere)</span></button>`}<button class="btn small" data-stview="${esc(x.id)}">👁 View</button><button class="btn small" data-stgive="${esc(x.id)}">🎁 Donate…</button><button class="btn small" data-stbank="${esc(x.id)}">🏦 Bank</button><button class="btn small" data-sthall="${esc(x.id)}">⚖ Trading hall</button><button class="btn small" data-stcouncil="${esc(x.id)}">🏛 Council</button>${stationPartyBtn(x)}${(HOME.S.colonies || []).some(c => !c.indep) && (!atHelm() || STA.id === x.id) ? `<button class="btn small" data-stdrop="${esc(x.id)}">📦 Supply my colonies</button>` : ''}${!atHelm() || STA.id === x.id ? `<button class="btn small" data-stships="${esc(x.id)}">📦 Supply my ships</button>` : ''}${!atHelm() && !(H.fh && H.fh.dock) && ((here && x.sys === here) || x.moving) ? `<button class="btn small primary" data-stdock="${esc(x.id)}">🔗 Dock${x.moving ? ' and ride along' : ''}</button>` : ''}${x.moving && !atHelm() && !H.map.trip && HOME.relayPoints()[H.map.here] && !(H.fh && H.fh.dock && H.fh.dock.fid === x.id) ? `<button class="btn small primary" data-sthop="${esc(x.id)}">📡 Hop there and ride along</button>` : ''}${!atHelm() && !(H.fh && H.fh.dock && H.fh.dock.fid === x.id) && (x.moving ? !(H.map.trip && H.map.trip.to === x.dest) : x.sys !== here) && (x.moving ? x.dest : x.sys) ? `<button class="btn small" data-stfly="${esc(x.id)}">🧭 Fly to the station</button>` : ''}${H.fh && H.fh.dock && H.fh.dock.fid === x.id ? '<span class="ok" style="font-size:.85rem">🔗 docked</span>' : ''}</div></li>`).join('')}</ul>` : '<p class="muted" style="margin:0 0 6px">No stations yet.</p>'}
    ${atHelm() || only ? '' : `<details style="margin-top:6px"><summary>Found a station here${here ? ' at ' + esc(where(here)) : ''}</summary>
      <p style="font-size:.88rem">A round station, ${K.decks.length} decks, ${K.size} squares across, with ${K.ports} docking ports. It costs ${esc(Object.entries(K.cost).map(([a, b]) => b + ' ' + a).join(' and '))} from our stores, and opens with ${Object.values(K.package)[0]} of each basic supply in its own stores. ${fleetLive() ? 'The whole fleet can use it.' : 'It’s yours alone (join a fleet to share stations).'}</p>
      <label class="field"><span>Station name</span><input id="stname" maxlength="40" autocomplete="off" value="${esc(UI.stName || '')}"></label>
      <p id="stmsg" role="status" class="muted" style="font-size:.88rem"></p><button class="btn primary" id="stfound"${here ? '' : ' aria-disabled="true"'}>🛰 Found the station</button></details>`}</section>`;
}
function wireStations(m) {
  const lb = m.querySelector('#stlostback'); if (lb) lb.onclick = async () => { await checkLost(true); const ids = (UI.lost || []).map(x => x.id); const n = HOME.bringBack(ids); UI.lost = []; AUDIO.play(n ? 'confirm' : 'error'); toast(n ? n + ' back aboard. Sleepers are in their pods again.' : 'Nobody to bring back.'); renderAll(); };
  const sn = m.querySelector('#stname'); if (sn) sn.oninput = () => { UI.stName = sn.value; };
  const fb = m.querySelector('#stfound'); if (fb) fb.onclick = async () => { if (fb.getAttribute('aria-disabled') === 'true') return toast('Found it where you are: not while travelling.'); fb.disabled = true; const msg = m.querySelector('#stmsg'); if (msg) msg.textContent = 'Building the shell…';
    const e = await foundStation(m.querySelector('#stname').value, false); if (!e) HOME.newsMood('stationFounded'); if (e) { const mm = $('#stmsg'); if (mm) mm.textContent = e; fb.disabled = false; AUDIO.play('error'); } else UI.stName = ''; };
  m.querySelectorAll('[data-sthelm]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return toast('Someone else has the helm right now.'); takeHelm(b.dataset.sthelm); });
  m.querySelectorAll('[data-stleave]').forEach(b => b.onclick = () => leaveHelm());
  m.querySelectorAll('[data-stcouncil]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stcouncil); if (st) openCouncil(st); });
  m.querySelectorAll('[data-sthall]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.sthall); if (st) openHall(st); });
  m.querySelectorAll('[data-stbank]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stbank); if (st) openBank(st); });
  m.querySelectorAll('[data-streqs]').forEach(box => { const X = stationEngine(box.dataset.streqs); if (X) wireReqs(box, X, () => { saveKept(box.dataset.streqs); renderAll(); }); });
  m.querySelectorAll('[data-stdrop]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stdrop); if (st) openDrop(st); });
  m.querySelectorAll('[data-stships]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stships); if (st) openShipDrop(st); });
  m.querySelectorAll('[data-sthop]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.sthop); if (!st) return; const E = engineFor(st.id), mv = (E && E.stationMove ? E.stationMove() : null) || (fleetStNotes()[st.id] || {}).mv, t0 = HOME.tripFor(st.dest);   // v0.114
    const e = HOME.hopToStation(st.id, st.name, mv && mv.to ? mv.to : HOME.gidOf(st.dest), mv && mv.left != null ? mv.left : (t0 ? t0.days * 5 : 10)); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('mission_launch'); tip('panel:movingrelay'); renderAll(); });
  m.querySelectorAll('[data-stfly]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stfly); if (!st) return; const to = st.moving ? st.dest : st.sys; if (atHelm()) return toast('Go back to your own ship first.');
    const e = HOME.travel(to); if (e) { AUDIO.play('error'); return toast(e); } AUDIO.play('mission_launch'); toast('🧭 Course set for ' + st.name + (st.moving ? ': meeting it where it’s headed.' : '.')); renderAll(); });
  m.querySelectorAll('[data-stdock]').forEach(b => b.onclick = async () => { const st = stationList().find(x => x.id === b.dataset.stdock); if (!st) return; b.disabled = true;
    if (st.moving && !(HOME.S.map.trip && HOME.S.map.trip.to === st.dest)) { const e = HOME.travel(st.dest); if (e) { b.disabled = false; AUDIO.play('error'); return toast('Can’t ride along: ' + e); } }
    let rooms = []; try { const E = STA.keep[st.id] && STA.keep[st.id].X; rooms = E ? [...new Set(E.S.rooms.map(r => r.type))] : [...new Set(JSON.parse(await stationData(st)).rooms.map(r => r.type))]; } catch (e) {}
    let fee = 0; try { const E2 = engineFor(st.id); fee = ((E2 ? E2.S.stc : JSON.parse(await stationData(st)).stc) || { fees: {} }).fees.dock || 0; } catch (e) {}
    if (fee > 0) { const have = HOME.econReport ? HOME.econReport().treasury : 0; if (have >= fee) { const e = await donateToStation(st, { kind: 'credits', n: fee }); if (!e) toast('Paid the ' + fee + '-credit docking fee.'); } }
    HOME.fleetState(); HOME.fleetDock({ fid: st.id, ship: st.name, rooms, station: true }); AUDIO.play('confirm'); toast('🔗 Docked at ' + st.name + '. Repairs run much faster here.'); renderAll(); });
  m.querySelectorAll('[data-stview]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stview); if (st) openStationVisit(st); });
  m.querySelectorAll('[data-stgive]').forEach(b => b.onclick = () => { const st = stationList().find(x => x.id === b.dataset.stgive); if (!st) return;
    const hs = HOME.giftableHerds();
    openSheet(`<h2>Donate to ${esc(st.name)}</h2><label class="field"><span>Supply</span><select id="dgw">${D.fleet.gifts.res.map(r => `<option value="${r}">${esc(HOME.resLabel(r))} (we have ${Math.floor(HOME.S.res[r] || 0)})</option>`).join('')}${hs.map(h => `<option value="animal:${h.id}">🐾 Live ${esc(herdLabel(HOME, h).toLowerCase())} (we have ${h.count}; needs pen room there)</option>`).join('')}</select></label><label class="field"><span>How many</span><input id="dgn" type="number" min="1" step="1" value="100"></label><p id="dgm" role="status" class="muted"></p><div class="row"><button class="btn primary" id="dgo">Donate</button><button class="btn" id="dgx">Cancel</button></div>`, sh => {
      sh.querySelector('#dgx').onclick = () => closeSheet();
      sh.querySelector('#dgo').onclick = async () => { const wv = sh.querySelector('#dgw').value, n0 = Math.floor(+sh.querySelector('#dgn').value), g = wv.startsWith('animal:') ? (HOME.herdGift(wv.slice(7), n0) || { kind: 'animals', sp: '', n: n0 }) : { kind: 'res', res: wv, n: n0 }, e = await donateToStation(st, g); if (e) { sh.querySelector('#dgm').textContent = e; AUDIO.play('error'); return; } AUDIO.play('confirm'); closeSheet(); toast('Donated ' + HOME.giftText(g) + ' to ' + st.name + '.'); renderAll(); };
    }); });
}
/* v0.74: the station bank, and supplies from a station to our colonies */
const bankKeyMe = () => (HOME.S.fh && HOME.S.fh.id) || 'me';
const engineFor = id => (atHelm() && STA.id === id) ? STA.X : (STA.keep[id] && STA.keep[id].X) || null;
function openBank(st) {
  const E = engineFor(st.id), key = bankKeyMe(), who = 'the ' + HOME.bareShip(HOME.S.shipName), acct = E ? E.bankOf(key) : null, G = D.fleet.gifts;
  const lines = acct ? Object.entries(acct).filter(([k, v]) => k[0] !== '_' && v > 0).map(([k, v]) => `<li><span>${esc(k.startsWith('embryo:') ? k.slice(7) + ' embryos' : k === 'credits' ? 'credits' : HOME.resLabel(k))}</span><strong>${Math.floor(v)}</strong></li>`).join('') : '';
  openSheet(`<h2>🏦 ${esc(st.name)} bank</h2><p style="font-size:.9rem">Your own safe-deposit account. It’s kept apart from the station’s stores, so raiders who hit the station can’t touch it.</p>
    ${E ? `<h3 style="margin:6px 0">Your account</h3><ul class="plain">${lines || '<li class="muted">Empty.</li>'}</ul>` : `<p class="muted" style="font-size:.88rem">Another ship is running the station right now, so your balance isn’t shown here. Deposits and withdrawals still go through; they’re handled as that ship checks in.</p>`}
    <label class="field"><span>Supply</span><select id="bkw">${G.res.map(r => `<option value="${r}">${esc(HOME.resLabel(r))} (we have ${Math.floor(HOME.S.res[r] || 0)})</option>`).join('')}</select></label>
    <label class="field"><span>How many</span><input id="bkn" type="number" min="1" step="1" value="100"></label>
    <p id="bkm" role="status" class="muted"></p><div class="row"><button class="btn primary" id="bkin">Deposit</button><button class="btn" id="bkout">Withdraw</button><button class="btn" id="bkx">Close</button></div>`, sh => {
    const g = () => ({ kind: 'res', res: sh.querySelector('#bkw').value, n: Math.floor(+sh.querySelector('#bkn').value) }), say = t => { sh.querySelector('#bkm').textContent = t; };
    sh.querySelector('#bkx').onclick = () => closeSheet();
    sh.querySelector('#bkin').onclick = async () => { const gg = g(), why = HOME.giftShape(gg) || ((HOME.S.res[gg.res] || 0) < gg.n ? 'We don’t have that much.' : ''); if (why) return say(why);
      if (E) { HOME.stationTake(gg); E.bankDeposit(key, who, gg); AUDIO.play('confirm'); closeSheet(); toast('Deposited ' + HOME.giftText(gg) + '.'); return renderAll(); }
      HOME.stationTake(gg); const mid = newMid(); try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid, note: 'a bank deposit', payload: JSON.stringify({ v: 1, gift: gg, bank: key, who }) }); if (!r.ok) throw new Error(r.error); } catch (e) { HOME.stationGiveBack(gg); return say('Not sent: ' + (e.message || e)); }
      AUDIO.play('confirm'); closeSheet(); toast('Deposit on its way to the bank.'); renderAll(); };
    sh.querySelector('#bkout').onclick = async () => { const gg = g(), why = HOME.giftShape(gg); if (why) return say(why);
      if (E) { const e = E.bankWithdraw(key, who, gg); if (e) return say(e); HOME.stationGiveBack(gg); AUDIO.play('confirm'); closeSheet(); toast('Withdrew ' + HOME.giftText(gg) + '.'); return renderAll(); }
      const mid = newMid(); try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid, note: 'a bank withdrawal', payload: JSON.stringify({ v: 1, bankOut: gg, bank: key, who, to: HOME.S.fh.id }) }); if (!r.ok) throw new Error(r.error); } catch (e) { return say('Not sent: ' + (e.message || e)); }
      AUDIO.play('confirm'); closeSheet(); toast('Withdrawal requested: it arrives when the station’s ship checks in.'); };
  });
}
async function openHall(st) {   // v0.75: the station's trading hall: offers anyone can take; payment goes to the seller's bank account here
  const key = bankKeyMe(), who = 'the ' + HOME.bareShip(HOME.S.shipName), E = engineFor(st.id); let list = [];
  try { list = E ? E.hallList() : (JSON.parse(await stationData(st)).hall || []); } catch (e) { return toast('Can’t open the hall: ' + (e.message || e)); }
  const G = D.fleet.gifts, opt = (id, v) => `<select id="${id}w" aria-label="Which supply">${G.res.map(r => `<option value="${r}"${v === r ? ' selected' : ''}>${esc(HOME.resLabel(r))}</option>`).join('')}</select><input id="${id}n" type="number" min="1" step="1" value="50" aria-label="How many" style="width:6em">`;
  openSheet(`<h2>⚖ ${esc(st.name)} trading hall</h2><p style="font-size:.88rem">Offers anyone in the fleet can take. What you sell waits here; when someone buys, their payment goes into your bank account at this station.</p>
    <ul class="plain">${list.map(o => `<li style="display:block;padding:4px 0"><span>${esc(HOME.giftText(o.give))} for <strong>${esc(HOME.giftText(o.want))}</strong> <span class="muted" style="font-size:.82rem">· ${esc(o.who)}</span></span>
      <div class="row" style="gap:4px;margin-top:2px">${o.key === key ? `<button class="btn small" data-hx="${esc(o.id)}">Take it down</button>` : `<button class="btn small primary" data-hb="${esc(o.id)}">Buy</button>`}</div></li>`).join('') || '<li class="muted">No offers yet.</li>'}</ul>
    <h3 style="margin:10px 0 4px">Post an offer</h3><div class="row" style="gap:6px;flex-wrap:wrap">We sell ${opt('hg', 'metals')}</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">for ${opt('hw', 'food')}</div>
    <p id="hmsg" role="status" class="muted"></p><div class="row"><button class="btn primary" id="hpost">Post the offer</button><button class="btn" id="hclose">Close</button></div>`, sh => {
    const say = t => { sh.querySelector('#hmsg').textContent = t; }, rd = id => ({ kind: 'res', res: sh.querySelector('#' + id + 'w').value, n: Math.floor(+sh.querySelector('#' + id + 'n').value) });
    const via = async (payload, note) => { const mid = newMid(); const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid, note, payload: JSON.stringify(Object.assign({ v: 1, key, who, to: HOME.S.fh && HOME.S.fh.id }, payload)) }); if (!r.ok) throw new Error(r.error); };
    sh.querySelector('#hclose').onclick = () => closeSheet();
    sh.querySelector('#hpost').onclick = async () => { const give = rd('hg'), want = rd('hw'), why = HOME.giftShape(give) || HOME.giftShape(want) || ((HOME.S.res[give.res] || 0) < give.n ? 'We don’t have that much.' : ''); if (why) return say(why);
      HOME.stationTake(give);
      if (E) { const id = E.hallPost(key, who, give, want); if (!/^h\d+$/.test(id)) { HOME.stationGiveBack(give); return say(id); } }
      else { try { await via({ hallPost: { give, want } }, 'a trading hall offer'); } catch (e) { HOME.stationGiveBack(give); return say('Not sent: ' + (e.message || e)); } }
      AUDIO.play('confirm'); closeSheet(); toast('Offer posted in the ' + st.name + ' trading hall.'); renderAll(); };
    sh.querySelectorAll('[data-hb]').forEach(b => b.onclick = async () => { const o = list.find(x => x.id === b.dataset.hb); if (!o) return; if ((HOME.S.res[o.want.res] || 0) < o.want.n) return say('We need ' + HOME.giftText(o.want) + '.');
      HOME.stationTake(o.want);
      if (E) { const r = E.hallBuy(o.id, key, who); if (r.error) { HOME.stationGiveBack(o.want); return say(r.error); } HOME.stationGiveBack(r.give); }
      else { try { await via({ hallBuy: o.id, pay: null, gift: o.want }, 'a trading hall purchase'); } catch (e) { HOME.stationGiveBack(o.want); return say('Not sent: ' + (e.message || e)); } }
      AUDIO.play('confirm'); closeSheet(); toast(E ? 'Bought ' + HOME.giftText(o.give) + '.' : 'Purchase sent: the goods arrive when the station’s ship checks in.'); renderAll(); });
    sh.querySelectorAll('[data-hx]').forEach(b => b.onclick = async () => { if (E) { const e = E.hallCancel(b.dataset.hx, key); if (e) return say(e); } else { try { await via({ hallCancel: b.dataset.hx }, 'a trading hall change'); } catch (e) { return say(e.message || String(e)); } }
      AUDIO.play('confirm'); closeSheet(); toast('Taken down: the goods are in your bank account there.'); renderAll(); });
  });
}
async function openCouncil(st) {   // v0.76: the captains' council of a station
  const key = bankKeyMe(), who = 'the ' + HOME.bareShip(HOME.S.shipName), E = engineFor(st.id), now = Date.now(); let K;
  try { if (E) { E.stcTally(now); K = E.stc(); } else { const j = JSON.parse(await stationData(st)); K = j.stc || { props: [], fees: { dock: 0, hall: 0 }, banned: [] }; } } catch (e) { return toast('Can’t open the council: ' + (e.message || e)); }
  const C = STN().council, laws = (D.council && D.council.laws) || [], caps = (HOME.S.fh && HOME.S.fh.members || []).filter(m => m.status === 'active');
  const cnt = p => { const v = Object.values(p.votes || {}), y = v.filter(x => x === 'yes').length; return y + ' yes · ' + (v.length - y) + ' no'; };
  const txt = p => E ? E.stcText(p) : (p.kind === 'rename' ? 'Rename the station “' + p.data.name + '”' : p.kind === 'fee' ? (C.fees[p.data.fee] || {}).label + ' → ' + p.data.value : p.kind === 'helm' ? (p.data.allow ? 'Give back helm rights to ' : 'Take helm rights from ') + p.data.name : p.kind === 'law' ? (laws.find(l => l.id === p.data.law) || { label: 'A law' }).label + ': ' + p.data.opt : 'Move the station');
  const left = p => { const h = Math.max(0, Math.round((p.ends - now) / 3600000)); return p.status === 'open' ? (h ? h + 'h left' : 'closing soon') : p.status === 'done' ? 'carried out' : p.status + (p.result ? ' (' + p.result + ')' : ''); };
  openSheet(`<h2>🏛 ${esc(st.name)} council</h2><p style="font-size:.88rem">Every captain in the fleet votes, from anywhere. A vote runs a day; most votes cast wins, a tie fails. Votes are advice: whoever holds the helm carries them out, or can act without one.</p>
    <p class="muted" style="font-size:.85rem">Fees now: docking ${K.fees.dock || 0} credits · trading hall cut ${K.fees.hall || 0}%${(K.banned || []).length ? ' · helm rights taken from ' + K.banned.length + ' captain' + (K.banned.length > 1 ? 's' : '') : ''}</p>
    <ul class="plain">${(K.props || []).slice(0, 20).map(p => `<li style="display:block;padding:5px 0;border-bottom:1px solid #ffffff14"><strong>${esc(txt(p))}</strong> <span class="muted" style="font-size:.82rem">· ${esc(p.by)} · ${esc(cnt(p))} · ${esc(left(p))}</span>
      <div class="row" style="gap:4px;margin-top:3px">${p.status === 'open' ? `<button class="btn small" data-cv="${esc(p.id)}|yes" aria-pressed="${(p.votes || {})[key] === 'yes'}">Yes</button><button class="btn small" data-cv="${esc(p.id)}|no" aria-pressed="${(p.votes || {})[key] === 'no'}">No</button>` : ''}${atHelm() && STA.id === st.id && p.status !== 'done' ? `<button class="btn small primary" data-cc="${esc(p.id)}">${p.status === 'passed' ? 'Carry it out' : 'Do it anyway'}</button>` : ''}</div></li>`).join('') || '<li class="muted">No votes yet.</li>'}</ul>
    <h3 style="margin:10px 0 4px">Propose</h3>
    <label class="field"><span>What</span><select id="ck"><option value="law">A law (like the ship’s council)</option><option value="fee">A fee</option><option value="rename">Rename the station</option><option value="helm">Helm rights for a captain</option></select></label>
    <div id="cform"></div><p id="cmsg" role="status" class="muted"></p><div class="row"><button class="btn primary" id="cgo">Propose it</button><button class="btn" id="cx">Close</button></div>`, sh => {
    const form = () => { const k = sh.querySelector('#ck').value, f = sh.querySelector('#cform');
      f.innerHTML = k === 'law' ? `<label class="field"><span>Law</span><select id="cl">${laws.map(l => `<option value="${esc(l.id)}">${esc(l.label)}</option>`).join('')}</select></label><label class="field"><span>Set to</span><select id="co"></select></label>`
        : k === 'fee' ? `<label class="field"><span>Fee</span><select id="cf">${Object.entries(C.fees).map(([id, f2]) => `<option value="${id}">${esc(f2.label)}</option>`).join('')}</select></label><label class="field"><span>Amount</span><input id="cvv" type="number" min="0" step="1" value="0"></label>`
        : k === 'rename' ? `<label class="field"><span>New name</span><input id="cn" maxlength="40" value="${esc(st.name)}"></label>`
        : `<label class="field"><span>Captain</span><select id="cp">${caps.map(m => `<option value="${esc(m.id)}">The ${esc(HOME.bareShip(m.ship))}</option>`).join('')}</select></label><label class="field"><span>Helm rights</span><select id="ca"><option value="0">Take them away</option><option value="1">Give them back</option></select></label>`;
      const cl = sh.querySelector('#cl'); if (cl) { const fill = () => { sh.querySelector('#co').innerHTML = (laws.find(l => l.id === cl.value) || { options: [] }).options.map(o => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join(''); }; cl.onchange = fill; fill(); } };
    form(); sh.querySelector('#ck').onchange = form; sh.querySelector('#cx').onclick = () => closeSheet();
    const send = async stcOp => { if (E) return stcOp.op === 'propose' ? E.stcPropose(stcOp.kind, stcOp.data, key, who, Date.now()) : stcOp.op === 'vote' ? E.stcVote(stcOp.id, key, stcOp.choice, Date.now()) : '';
      try { const r = await FLEET.call(fleetCfg(), { act: 'send', ship: shipCard(), to: st.id, kind: 'gift', mid: newMid(), note: 'a council ' + stcOp.op, payload: JSON.stringify({ v: 1, stc: stcOp, key, who }) }); return r.ok ? 'sent' : r.error; } catch (e) { return e.message || String(e); } };
    sh.querySelector('#cgo').onclick = async () => { const k = sh.querySelector('#ck').value, q = id => sh.querySelector(id);
      const data = k === 'law' ? { law: q('#cl').value, opt: q('#co').value } : k === 'fee' ? { fee: q('#cf').value, value: +q('#cvv').value } : k === 'rename' ? { name: q('#cn').value } : { key: q('#cp').value, name: 'the ' + HOME.bareShip((caps.find(m => m.id === q('#cp').value) || {}).ship || ''), allow: q('#ca').value === '1' };
      const r = await send({ op: 'propose', kind: k, data }); if (r && !/^v\d+$/.test(r) && r !== 'sent') { q('#cmsg').textContent = r; AUDIO.play('error'); return; }
      AUDIO.play('confirm'); closeSheet(); toast(r === 'sent' ? 'Proposal sent: it appears once the station’s ship checks in.' : 'Proposed. Captains have a day to vote.'); renderAll(); };
    sh.querySelectorAll('[data-cv]').forEach(b => b.onclick = async () => { const [id, choice] = b.dataset.cv.split('|'), r = await send({ op: 'vote', id, choice }); if (r && r !== 'sent') { toast(r); return; } AUDIO.play('click'); closeSheet(); toast(r === 'sent' ? 'Vote sent.' : 'Voted ' + choice + '.'); openCouncil(st); });
    sh.querySelectorAll('[data-cc]').forEach(b => b.onclick = () => { const e = STA.X.stcCarry(b.dataset.cc, STA.X.S.station.by); if (e) return toast(e); AUDIO.play('confirm'); closeSheet(); toast('Done.'); renderAll(); });
  });
}
/* v0.85: give a station an order from anywhere, without taking over the screen. Uses the running copy if we have one;
   otherwise borrows the helm for a moment (load, act, save, hand back). Refused if another captain holds the helm. */
async function withStation(st, fn) {
  const E0 = engineFor(st.id); if (E0) { const r = fn(E0); return r || ''; }
  let X; try {
    if (st.local) { X = await newEngine(); X.load(JSON.parse(HOME.S.localSt[st.id].data)); catchUpStation(X, HOME.S.localSt[st.id].at); }
    else { const r = await FLEET.call(fleetCfg(), { act: 'sthelm', ship: shipCard(), id: st.id, take: true }); if (!r.ok) return r.error || 'Someone else has the helm right now.'; X = await newEngine(); X.load(JSON.parse(await stUnpack(r.data))); catchUpStation(X, r.at); }
  } catch (e) { return e.message || String(e); }
  const why = fn(X); const sv = await storeStation(st.id, X, true); return why || sv || '';
}
async function stationStatus(st) {   // a quick look, from the copy we're running or the saved one
  const c = UI.stStat = UI.stStat || {}; if (c[st.id] && Date.now() - c[st.id].at < 120000) return c[st.id];
  try { const E = engineFor(st.id), S0 = E ? E.S : JSON.parse(await stationData(st)), ppl = Object.values(S0.people || {});
    c[st.id] = { at: Date.now(), awake: ppl.filter(p => ['active', 'reviving'].includes(p.state)).length, asleep: ppl.filter(p => p.state === 'asleep').length, air: Math.round((S0.res || {}).air || 0), food: Math.floor((S0.res || {}).food || 0), water: Math.floor((S0.res || {}).water || 0), short: !!(S0.power && S0.power.short) };
  } catch (e) { c[st.id] = { at: Date.now(), err: true }; }
  if (UI.tab === 'missions') { const el = document.querySelector(`[data-ststat="${st.id}"]`); if (el) el.textContent = statText(c[st.id]); }
  return c[st.id];
}
function statText(x) { if (!x) return 'Checking on it…'; if (x.err) return 'No word from it right now.'; return x.awake + ' awake, ' + x.asleep + ' asleep · air ' + x.air + '% · food ' + x.food + ' · water ' + x.water + (x.short ? ' · ⚠ power short' : '') + (x.air < 25 ? ' · ⚠ air low' : ''); }
function openDrop(st) {   // from the station's stores to one of our colonies
  const E = engineFor(st.id), cols = (HOME.S.colonies || []).filter(c => !c.indep); if (!E && atHelm()) return toast('Go back to your own ship first.'); if (!cols.length) return toast('We have no colonies to supply yet.');
  openSheet(`<h2>📦 Supplies from ${esc(st.name)}</h2><p style="font-size:.9rem">A fast courier from the station’s stores to one of our colonies.</p>
    <label class="field"><span>To</span><select id="drc">${cols.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Supply</span><select id="drw">${D.fleet.gifts.res.map(r => `<option value="${r}">${esc(HOME.resLabel(r))}${E ? ' (station has ' + Math.floor(E.S.res[r] || 0) + ')' : ''}</option>`).join('')}</select></label>
    <label class="field"><span>How many</span><input id="drn" type="number" min="1" step="1" value="100"></label><p id="drm" role="status" class="muted"></p>
    <div class="row"><button class="btn primary" id="drgo">Send</button><button class="btn" id="drx">Cancel</button></div>`, sh => {
    sh.querySelector('#drx').onclick = () => closeSheet();
    sh.querySelector('#drgo').onclick = async () => { const g = { kind: 'res', res: sh.querySelector('#drw').value, n: Math.floor(+sh.querySelector('#drn').value) }, c = cols.find(x => x.id === sh.querySelector('#drc').value), msg = sh.querySelector('#drm');
      const w0 = HOME.giftShape(g); if (w0) { msg.textContent = w0; return; } msg.textContent = 'Sending the order…';
      const a = HOME.sysOf(st.sys), b = HOME.sysOf(c.sys), days = a && b ? Math.max(0.5, Math.round(HOME.lyBetween(a, b) / 10 * 10) / 10) : 3;
      const e = await withStation(st, X => { if ((X.S.res[g.res] || 0) < g.n) return 'The station only has ' + Math.floor(X.S.res[g.res] || 0) + '.'; X.stationTake(g); X.stationNote('sent ' + HOME.giftText(g) + ' to the colony ' + c.name, 'Captain of the ' + HOME.bareShip(HOME.S.shipName)); const e2 = HOME.scheduleDrop(c.id, g, days, st.name); if (e2) { X.stationGiveBack(g); return e2; } return ''; });
      if (e) { msg.textContent = e; AUDIO.play('error'); return; } if (UI.stStat) delete UI.stStat[st.id];
      AUDIO.play('confirm'); closeSheet(); toast('📦 On its way to ' + c.name + ': about ' + Math.max(1, Math.round(days)) + ' days.'); renderAll(); };
  });
}
/* v0.149: from a station's stores to our own ship (instant if we're docked there, otherwise a courier) or to a fleet mate (a gift they accept) */
function openShipDrop(st, to) {
  const E = engineFor(st.id); if (!E && atHelm()) return toast('Go back to your own ship first.'); tip('panel:shipdrop'); const H = HOME.S, docked = !!(H.fh && H.fh.dock && H.fh.dock.fid === st.id);
  const mates = fleetLive() ? otherShips().filter(x => !stationList(true).some(q => q.id === x.id)) : [], herds = E ? E.giftableHerds() : [];
  const hereOf = X => X.map.trip ? X.map.trip.to : X.map.here, a = HOME.sysOf(st.sys), b = HOME.sysOf(hereOf(H)), days = docked ? 0 : a && b ? Math.max(0.5, Math.round(HOME.lyBetween(a, b) / 10 * 10) / 10) : 3;
  UI.sdTo = to || UI.sdTo || 'me'; if (UI.sdTo !== 'me' && !mates.some(x => x.id === UI.sdTo)) UI.sdTo = 'me';
  openSheet(`<h2>📦 Supplies from ${esc(st.name)}</h2>
    <label class="field"><span>To</span><select id="sdto"><option value="me"${UI.sdTo === 'me' ? ' selected' : ''}>⛵ Our ship, the ${esc(HOME.bareShip(H.shipName))}</option>${mates.map(x => `<option value="${esc(x.id)}"${UI.sdTo === x.id ? ' selected' : ''}>The ${esc(x.ship)} (fleet)</option>`).join('')}</select></label>
    <p id="sdwhen" style="font-size:.88rem;margin:0 0 6px"></p>
    <label class="field"><span>What</span><select id="sdw">${D.fleet.gifts.res.map(r => `<option value="${r}">${esc(HOME.resLabel(r))}${E ? ' (station has ' + Math.floor(E.S.res[r] || 0) + ')' : ''}</option>`).join('')}${herds.map(h => `<option value="animal:${h.id}">🐾 Live ${esc(herdLabel(E, h).toLowerCase())} (station has ${h.count}; needs pen room)</option>`).join('')}</select></label>
    <label class="field"><span>How many</span><input id="sdn" type="number" min="1" step="1" value="100"></label><p id="sdm" role="status" class="muted"></p>
    <div class="row"><button class="btn primary" id="sdgo">Send</button><button class="btn" id="sdx">Cancel</button></div>`, sh => {
    const when = () => { const v = sh.querySelector('#sdto').value; UI.sdTo = v; sh.querySelector('#sdwhen').textContent = v === 'me' ? (docked ? 'We’re docked here: it comes aboard right away.' : 'A courier flies it out to us: about ' + Math.max(1, Math.round(days)) + ' day' + (Math.round(days) > 1 ? 's' : '') + '. Dock here and it’s instant.') : 'It goes as a gift from the station’s stores. They accept it when they like; it never expires, and several stack up. If they decline, it comes to our ship.'; };
    when(); sh.querySelector('#sdto').onchange = when; sh.querySelector('#sdx').onclick = () => closeSheet();
    sh.querySelector('#sdgo').onclick = async () => { const wv = sh.querySelector('#sdw').value, n = Math.floor(+sh.querySelector('#sdn').value), dest = sh.querySelector('#sdto').value, msg = sh.querySelector('#sdm');
      let g = { kind: 'res', res: wv, n }; if (wv.startsWith('animal:')) { if (!E) { msg.textContent = 'Open the station first.'; return; } g = E.herdGift(wv.slice(7), n); if (!g) { msg.textContent = 'Those animals can’t travel.'; return; } }
      const w0 = HOME.giftShape(g) || (dest === 'me' && docked && g.kind === 'animals' ? HOME.animalRoom(g.sp, g.n, g) : ''); if (w0) { msg.textContent = w0; AUDIO.play('error'); return; } msg.textContent = 'Sending…'; sh.querySelector('#sdgo').disabled = true;
      const has = X => g.kind === 'res' ? (X.S.res[g.res] || 0) : ((X.S.herds || []).find(h => h.src === (g.hsrc || 'earth') && h.sp === g.sp) || { count: 0 }).count;
      const who = 'Captain of the ' + HOME.bareShip(H.shipName); let sent = false;
      const e = await withStation(st, X => { if (has(X) < g.n) return 'The station only has ' + Math.floor(has(X)) + '.'; X.stationTake(g); X.stationNote('sent ' + HOME.giftText(g) + (dest === 'me' ? ' to the ' + HOME.bareShip(H.shipName) : ' to a fleet ship'), who); sent = true; return ''; });
      if (e) { msg.textContent = e; sh.querySelector('#sdgo').disabled = false; AUDIO.play('error'); return; }
      let e2 = ''; if (dest === 'me') e2 = docked ? HOME.shipDropNow(g, st.name) : HOME.shipDrop(g, days, st.name); else e2 = await fleetSendGift(dest, g, null, true);
      if (e2 && sent) { await withStation(st, X => { X.stationGiveBack(g); return ''; }); }
      if (e2) { msg.textContent = e2; sh.querySelector('#sdgo').disabled = false; AUDIO.play('error'); return; } if (UI.stStat) delete UI.stStat[st.id];
      AUDIO.play('confirm'); closeSheet(); toast(dest === 'me' ? (docked ? '📦 Aboard now: ' + HOME.giftText(g) + '.' : '📦 On its way to us: about ' + Math.max(1, Math.round(days)) + ' days.') : '📦 Sent to the ' + shipName(dest) + ' as a gift.'); renderAll(); };
  });
}
/* v0.111: our own ship while we hold a station's helm: its action items show at the helm, and anything urgent pauses the game with a way back */
function homeNeeds() { if (!atHelm() || !HOME) return []; const n = Date.now(); if (UI.hnAt && n - UI.hnAt < 2000) return UI.hn || []; UI.hnAt = n; const s0 = S, m0 = window.SIM; let L = [];
  try { S = HOME.S; window.SIM = HOME; L = vesselNeeds().filter(a => !a.under); } catch (e) { L = UI.hn || []; } finally { S = s0; window.SIM = m0; } UI.hn = L; return L; }
function homeUrgent() { if (!atHelm() || !HOME) return; const H = HOME.S, u = [];
  if (H.hazard) u.push(['h' + H.hazard.uid, 'Sensors warn of ' + ((HOME.evKind(H.hazard.kind) || {}).label || 'a hazard').toLowerCase() + ' ahead of your ship', { tab: 'missions', sub: 'map' }]);
  if (H.encounter) u.push(['e' + (H.encounter.id || H.encounter.at || 1), 'An encounter is waiting for your answer aboard your ship', { tab: 'missions', sub: 'peoples' }]);
  for (const d of (H.distress || []).filter(d => H.t < d.until && !(H.sorties || []).some(s => s.target === d.id))) u.push(['d' + d.id, 'Raiders are attacking the ' + d.name.replace(/^the /, '') + ' near your ship', { tab: 'missions', sub: 'comms', focus: '#distress' }]);
  UI.homeSeen = UI.homeSeen || {}; const fresh = u.filter(x => !UI.homeSeen[x[0]]); for (const x of u) UI.homeSeen[x[0]] = 1; UI.homeUrgent = u;
  if (fresh.length) { if (UI.settings.pauseWarn !== false && !UI.paused) setPaused(true); AUDIO.play('alert'); announce('Your ship needs you: ' + fresh[0][1] + '.'); UI.homeAlert = fresh[0]; }
}
function goHomeTo(go) { leaveHelm().then(() => { if (!atHelm() && go) goTo(go); }); }
function helmBar() {
  let el = $('#helmbar'); if (!atHelm()) { if (el) el.remove(); return; }
  homeUrgent(); const hn = homeNeeds(), ha = UI.homeAlert && (UI.homeUrgent || []).some(x => x[0] === UI.homeAlert[0]) ? UI.homeAlert : null;
  if (!el) { el = document.createElement('div'); el.id = 'helmbar'; el.className = 'helmbar'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Station helm'); const top = $('#top'); if (top) top.insertAdjacentElement('afterend', el); else return; }
  const t = (STA.X.S.seedShip ? '🌱' : '🛰') + ' At the helm of ' + vName(STA.X) + ' · your ship keeps running' + (STA.err ? ' · ⚠ ' + STA.err : STA.warn ? ' · ⚠ ' + STA.warn : '');
  const tk = t + '|' + hn.map(x => x.text).join('/') + '|' + (ha ? ha[0] : '');
  if (el.dataset.t !== tk) { el.dataset.t = tk; el.innerHTML = `<span>${esc(t)}</span> <button class="btn small" id="helmback">⬅ Back to my ship</button>
    ${STA.X.S.seedShip && !STA.X.S.map.trip ? '<button class="btn small" id="seedbreak">🌱 Break it up here</button>' : ''}
    ${ha ? `<div class="warn" role="alert" style="margin:4px 0;font-size:.9rem">⚠ ${esc(ha[1])}. <button class="btn small primary" id="helmgo">Go to my ship</button> <button class="btn small" id="helmok">Later</button></div>` : ''}
    ${hn.length ? `<details id="homeneeds" style="display:inline-block"><summary style="font-size:.85rem">🚀 Your ship: ${hn.length} need${hn.length === 1 ? 's' : ''} you</summary><ul class="plain" style="font-size:.85rem;max-height:30vh;overflow:auto">${hn.map((x, i) => `<li style="margin:3px 0">${x.text} <button class="btn small" data-hgo="${i}">Go</button></li>`).join('')}</ul></details>` : '<span class="muted" style="font-size:.85rem">🚀 Your ship: all quiet</span>'} ${STA.X.S.station ? `<details style="display:inline-block"><summary class="muted" style="font-size:.85rem">History</summary><ul class="plain" style="font-size:.85rem;max-height:30vh;overflow:auto">${(STA.X.S.station.hist || []).slice(0, 40).map(h => `<li>${esc(h.who)} ${esc(h.what)}</li>`).join('')}</ul></details>` : ''}`; el.querySelector('#helmback').onclick = () => leaveHelm();
    const hg = el.querySelector('#helmgo'); if (hg) hg.onclick = () => { const a = UI.homeAlert; UI.homeAlert = null; goHomeTo(a && a[2]); }; const hk = el.querySelector('#helmok'); if (hk) hk.onclick = () => { UI.homeAlert = null; el.dataset.t = ''; helmBar(); };
    el.querySelectorAll('[data-hgo]').forEach(b => b.onclick = () => { const x = hn[+b.dataset.hgo]; goHomeTo(x && x.go); }); { const sb = el.querySelector('#seedbreak'); if (sb) sb.onclick = () => openSeedBreak(); } if (!UI.hnTip) { UI.hnTip = 1; tip('panel:homeathelm'); } }
}
function tick() {
  if (!S || !(S.captain || S.station) || !$('#top')) return;   // v0.98.3: a station keeps time even without a captain
  const sheetPause = UI.sheet && !UI.sheet.side && UI.settings.pauseMenus;
  if (UI.inBattle) return;   // v0.125: the ship's clocks wait while you fight
  if (!UI.paused && !sheetPause && !S.over) {
    const perReal = SIM.DAY / (PACE() * 60);   // game min per real second
    SIM.advance(Math.round(perReal * 0.25 * UI.speed));
    if (atHelm()) HOME.advance(Math.round(perReal * 0.25 * UI.speed));   // our own ship keeps living while we run the station
  }
  if (STN() && !document.hidden) stationTick(Math.round(SIM.DAY / (PACE() * 60) * 0.25));
  const d = Math.floor(S.t / SIM.DAY);
  updateTop(); helmBar(); followText(); try { ixWatch(); } catch (e) {} hazardWatch(); paperWatch(); eventWatch(); fpWatch(); chalWatch(); fleetWatch();
  if (S.log.length !== UI.lastLogLen) { UI.lastLogLen = S.log.length; renderCam(); const ae = document.activeElement, typing = ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName) && $('#main') && $('#main').contains(ae); if (!UI.sheet && !typing && (UI.tab === 'log' || UI.tab === 'missions')) renderMain(); }
  if (d !== UI.lastDay) { UI.lastDay = d; if (!UI.sheet && UI.tab !== 'menu' && !(document.activeElement && /SELECT|INPUT/.test(document.activeElement.tagName))) renderMain(); save(); }
}
boot();
})();
