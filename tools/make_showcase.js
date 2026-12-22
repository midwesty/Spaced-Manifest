// Makes data/showcase.json from Mat's save: a cleaned, renamed copy of the ship for the intro reel.
// Usage (from the repo root): node tools/make_showcase.js /path/outside/the/repo/save.json
// Mat's save itself never goes in the repo; only the cleaned result (data/showcase.json) does. Strips the fleet hub (link, password, members), every log, paper, story, chat,
// news, and every person's history; renames the ship and every person; keeps the hull, decks, rooms, animals, robots.
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const SAVE = process.argv[2]; if (!SAVE) { console.log('Usage: node tools/make_showcase.js <save.json kept outside the repo>'); process.exit(1); }
if (path.resolve(SAVE).startsWith(ROOT + path.sep)) { console.log('Keep the save outside the repo.'); process.exit(1); }
const src = fs.readFileSync(path.join(ROOT, 'tests/sim_test.js'), 'utf8').split('\n').slice(3, 15).join('\n').replace("path.join(__dirname, '..')", "'" + ROOT + "'").replace(/require\('\.\.\/js\/sim\.js'\)/g, "require('" + ROOT + "/js/sim.js')").replace("require.resolve('../js/sim.js')", "require.resolve('" + ROOT + "/js/sim.js')");
eval(src + '\nglobalThis.__fresh = freshSim; globalThis.__data = data;');
const SIM = __fresh(), raw = JSON.parse(fs.readFileSync(SAVE, 'utf8'));
SIM.load(JSON.stringify(raw)); const S = SIM.S, N = __data().crewNames;
let h = 1234567; const r = () => { h = (h * 16807) % 2147483647; return h / 2147483647; }, pk = a => a[Math.floor(r() * a.length)];
const cults = Object.keys(N.cultures);
const lasts = c => N.cultures[c].last || N.cultures[c].surname || N.cultures[c].family || [].concat(...Object.values(N.cultures[c]).filter(Array.isArray));
for (const id in S.people) { const p = S.people[id]; const c = pk(cults), C = N.cultures[c]; const g = p.gender === 'man' || p.gender === 'male' ? 'man' : p.gender === 'woman' || p.gender === 'female' ? 'woman' : (r() < 0.5 ? 'man' : 'woman');
  const firstPool = C[g] || C.man || [].concat(...Object.values(C).filter(Array.isArray)); const L = lasts(c);
  if (p.robot) p.name = { first: pk(['Bolt', 'Cog', 'Rivet', 'Sprocket', 'Tinker', 'Gizmo', 'Ratchet', 'Widget', 'Spark', 'Dynamo']), last: '' };
  else p.name = { first: pk(firstPool), last: pk(L) };
  for (const k of ['plog', 'press', 'trace', 'recent', 'line', 'secret', 'contacts', 'pregBy', 'quitting', 'gamb', 'used']) if (k in p) p[k] = Array.isArray(p[k]) ? [] : (typeof p[k] === 'object' && p[k] !== null ? {} : null);
  if (p.pet && p.pet.name) p.pet.name = pk(['Biscuit', 'Nib', 'Pickle', 'Comet', 'Tuft', 'Moss']); }
S.shipName = 'FSV Exemplar';
delete S.fh; for (const k of ['log', 'papers', 'stories', 'hazLog', 'battleReplays', 'funerals', 'cases', 'colUndo', 'lines', 'brewSeen', 'unsolved', 'holidaysSeen', 'pressDone']) if (k in S) S[k] = Array.isArray(S[k]) ? [] : {};
for (const k of ['localSt', 'mgr', 'shipFate', 'vill', 'prizes', 'leads', 'runs', 'runId', 'lastTeam', 'chal', 'tally', 'encounter', 'battleNow', 'pitRun', 'hrRun', 'net', 'netPosts']) delete S[k];
S.colonies = (S.colonies || []).map((c, i) => Object.assign(c, { name: ['New Hope', 'Far Field', 'Driftmoor'][i % 3] }));
if (S.cfg) { delete S.cfg.ironman; S.cfg.switches = Object.assign({}, S.cfg.switches, { fleet: false }); }
delete S.npcEnds; S.prisoners = []; S.friendsHere = []; S.trophies = [];
for (const id in S.people) { const p = S.people[id]; p.moodlets = []; p.record = []; if (p.act && p.act.why) p.act.why = []; }
for (const c of S.colonies || []) c.log = [];
for (const k in S.genes || {}) if (/^person:/.test(k)) delete S.genes[k];
let out = SIM.serialize();
{ const oldN = new Set(); for (const p of Object.values(raw.people)) for (const x of [p.name && p.name.first, p.name && p.name.last]) if (x && x.length > 2) oldN.add(x);
  const newN = new Set(); for (const p of Object.values(S.people)) for (const x of [p.name.first, p.name.last]) if (x) newN.add(x);
  const pool = [...newN]; for (const n of [...oldN].filter(n => !newN.has(n)).sort((a, b) => b.length - a.length)) { const re = new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'); out = out.replace(re, pool[Math.floor(r() * pool.length)]); } }
const swaps = []; (raw.fh.members || []).forEach((m, i) => { swaps.push([m.ship, 'Sister Ship ' + (i + 1)]); if (m.captain) swaps.push([m.captain, 'a fleet captain']); swaps.push([m.id, 'sister' + (i + 1)]); });
swaps.push([raw.fh.id, 'exemplar']); swaps.push(['The Upset Tum', 'FSV Exemplar']); swaps.push(['Upset Tum', 'Exemplar']);
for (const [a, b] of swaps.filter(x => x[0] && String(x[0]).length > 3).sort((x, y) => String(y[0]).length - String(x[0]).length)) out = out.split(JSON.stringify(String(a)).slice(1, -1)).join(b);
const o = JSON.parse(out);
const txt = JSON.stringify(o); for (const bad of ['script.google', '/exec', raw.fh && raw.fh.pass, raw.fh && raw.fh.url, raw.fh && raw.fh.id, 'Upset Tum', ...(raw.fh.members || []).map(m => m.ship), ...(raw.fh.members || []).map(m => m.captain), ...(raw.fh.members || []).map(m => m.id)].filter(x => x && String(x).length > 3)) if (txt.includes(bad)) console.log('STILL CONTAINS:', String(bad).slice(0, 12) + '…');
fs.writeFileSync(path.join(ROOT, 'data/showcase.json'), JSON.stringify({ _about: 'v0.266: the showcase ship for the new-game orientation reel. A cleaned copy of a lived-in ship: renamed, no fleet hub, no logs or histories. Swap in a better ship later (same shots find the same kinds of rooms).', _placeholder: true, save: o }));
console.log('ok', (fs.statSync(path.join(ROOT, 'data/showcase.json')).size / 1e6).toFixed(2) + ' MB', 'people', Object.keys(o.people).length, 'rooms', o.rooms.length, 'ship', o.shipName);
