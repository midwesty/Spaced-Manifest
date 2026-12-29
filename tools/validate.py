"""Cross-checks every Phase 0 data file. Run: python3 tools/validate.py data
Exits non-zero on any error so it can run before every commit."""
import json, re, csv, os, sys
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'data')
err, warn = [], []
J = lambda n: json.load(open(os.path.join(D, n), encoding='utf-8'))
C = lambda n: list(csv.DictReader(open(os.path.join(D, n), encoding='utf-8')))
def uniq(items, key, label):
    seen = set()
    for x in items:
        if x[key] in seen: err.append(f'{label}: duplicate id {x[key]}')
        seen.add(x[key])
    return seen

stats = uniq(J('stats.json'), 'id', 'stats')
depts = uniq(J('departments.json'), 'id', 'departments')
skills = J('skills.json'); skill_ids = uniq(skills, 'id', 'skills')
rooms = J('rooms.json'); room_ids = uniq(rooms, 'id', 'rooms')
SPECIAL = {'anywhere', 'quarters_other', 'colony'}
res_ids = uniq(J('resources.json'), 'id', 'resources')
for d in J('departments.json'):
    if d['homeRoom'] not in room_ids: err.append(f"department {d['id']}: home room {d['homeRoom']} missing")
for s in skills:
    if s['dept'] not in depts: err.append(f"skill {s['id']}: dept {s['dept']} missing")
    for k in ('stat', 'stat2'):
        if s[k] not in stats: err.append(f"skill {s['id']}: stat {s[k]} missing")
for r in rooms:
    if r['dept'] not in depts: err.append(f"room {r['id']}: dept missing")
    for k in r['cost']:
        if k not in res_ids: err.append(f"room {r['id']}: cost resource {k} missing")
duties = J('duties.json'); uniq(duties, 'id', 'duties')
for x in duties:
    if x['dept'] not in depts: err.append(f"duty {x['id']}: dept missing")
    if x['room'] not in room_ids | SPECIAL: err.append(f"duty {x['id']}: room {x['room']} missing")
    if x['skill'] not in skill_ids: err.append(f"duty {x['id']}: skill {x['skill']} missing")
for x in J('ship_leisure.json'):
    if x['room'] not in room_ids | SPECIAL: err.append(f"leisure {x['id']}: room {x['room']} missing")
for m in J('missions.json'):
    if m['dept'] not in depts: err.append(f"mission {m['id']}: dept missing")
    for s in m['skills']:
        if s not in skill_ids: err.append(f"mission {m['id']}: skill {s} missing")
    if m['minTeam'] > m['maxTeam']: err.append(f"mission {m['id']}: team size")

ex = J('exposures.json'); ex_ids = uniq(ex['types'], 'id', 'exposures')
zones = [z['id'] for z in ex['zones']]
if len(ex_ids) != 10: err.append(f'exposures: expected 10 types, got {len(ex_ids)}')
names = {}
for t in ex['types']:
    for z in zones:
        line = t['mutations'].get(z)
        if not line or len(line) != 3: err.append(f"exposure {t['id']}: zone {z} needs 3 tiers"); continue
        for m in line:
            key = m['name'].lower()
            if key in names: warn.append(f"mutation name '{m['name']}' used by {names[key]} and {t['id']}:{z}")
            names[key] = f"{t['id']}:{z}"
for c in J('colony_culture.json'):
    if c['exposure'] not in ex_ids: err.append(f"culture: exposure {c['exposure']} missing")
for b in J('planets.json')['biomes']:
    if b['exposure'] and b['exposure'] not in ex_ids: err.append(f"biome {b['id']}: exposure missing")
    for k in b['resources']:
        if k not in res_ids: err.append(f"biome {b['id']}: resource {k} missing")

DEC = {'keep', 'reskin', 'cut', 'colony', 'review'}
tri = C('activities_triage.csv'); uniq([dict(r, k=r['source']+':'+r['id']) for r in tri], 'k', 'triage')
for r in tri:
    if r['decision'] not in DEC: err.append(f"triage {r['id']}: bad decision {r['decision']}")
    if r['decision'] != 'cut' and r['room'] not in room_ids | SPECIAL: err.append(f"triage {r['id']}: room {r['room']} missing")
    if r['colony_tag'] and r['colony_tag'] not in ex_ids | {'any'}: err.append(f"triage {r['id']}: colony tag {r['colony_tag']}")
for r in C('activity_pool_triage.csv'):
    if r['decision'] not in DEC: err.append(f"pool {r['id']}: bad decision")
for r in C('jobs_to_departments.csv'):
    for k in ('skill1', 'skill2'):
        if r[k] not in skill_ids: err.append(f"job {r['job']}: skill {r[k]} missing")

man = J('manifest_v01.json')['sleepers']; ids = uniq(man, 'id', 'manifest')
pods = uniq([{'id': p['pod']} for p in man], 'id', 'pods')
for p in man:
    if set(p['stats']) != stats: err.append(f"{p['id']}: stats incomplete")
    if any(not 1 <= v <= 6 for v in p['stats'].values()): err.append(f"{p['id']}: stat out of range")
    for s in p['skills']:
        if s not in skill_ids: err.append(f"{p['id']}: skill {s} missing")
    if p['dept'] not in depts: err.append(f"{p['id']}: dept missing")
    if p['ageAtSleep'] < 18: err.append(f"{p['id']}: under 18 (manifest is adults only)")
    for z in p['exposure'].get('hollow', {}):
        if z not in zones: err.append(f"{p['id']}: zone {z} missing")
    for f in p['family']:
        if f['id'] not in ids: err.append(f"{p['id']}: family {f['id']} missing")
        back = next((x for x in man if x['id'] == f['id']), None)
        if back and not any(g['id'] == p['id'] for g in back['family']): err.append(f"{p['id']}: family link not mirrored")
        if f['rel'] == 'parent' and back and p['ageAtSleep'] - back['ageAtSleep'] < 18: err.append(f"{p['id']}: parent too young")
covered = {s for p in man for s, v in p['skills'].items() if v >= 3}
for need in ('cryo_tech', 'medicine', 'repair', 'life_systems', 'botany', 'piloting', 'cooking', 'reactor_ops'):
    if need not in covered: err.append(f'manifest: nobody skilled (3+) in {need}; first-act puzzle breaks')

sm = J('ship_modules.json')
for r in rooms:
    if r['id'] not in sm['modules']: err.append(f"ship_modules: no module for room {r['id']}")
for mid, m in sm['modules'].items():
    if mid not in room_ids: err.append(f'ship_modules: {mid} is not a room')
    for v in m['variants']:
        if '#' not in ''.join(v['mask']): err.append(f"ship_modules: {mid}/{v['id']} has an empty shape")
        if v.get('round') and (len(v['mask']) != len(v['mask'][0]) or '.' in ''.join(v['mask'])): err.append(f"ship_modules: {mid}/{v['id']} round shapes must be full squares")
gw, gh = sm['start']['grid']; occ = set()
def rect_cells(r): return {(x, y) for y in range(r[1], r[1] + r[3]) for x in range(r[0], r[0] + r[2])}
open_cells = set().union(*[rect_cells(r) for r in sm['start']['open']])
for t, x, y in sm['start']['rooms']:
    rm = next(r for r in rooms if r['id'] == t)
    cells = {(x + i, y + j) for i in range(rm['w']) for j in range(rm['h'])}
    if not cells <= open_cells: err.append(f'start layout: {t} is outside the open hull')
    if cells & occ: err.append(f'start layout: {t} overlaps another room')
    occ |= cells

# ship stats
ss = J('ship_stats.json')
stat_ids = {s['id'] for s in ss['stats']}
for k in ss['base']:
    if k not in stat_ids | {'thrust'}: err.append(f'ship_stats: base value {k} is not a stat')
for rid, c in ss['rooms'].items():
    if rid not in room_ids: err.append(f'ship_stats: {rid} is not a room')
    for k in c:
        if k not in stat_ids | {'heat', 'cool', 'thrust'}: err.append(f'ship_stats: {rid} adds unknown stat {k}')
for k in ('cost', 'outsideView', 'insideView', 'viewCap'):
    if k not in ss['windows']: err.append(f'ship_stats: windows missing {k}')

# hull parts and ship names
hp = J('hull_parts.json'); seen = set()
for prt in hp['parts']:
    if prt['id'] in seen: err.append(f"hull_parts: duplicate id {prt['id']}")
    seen.add(prt['id'])
    for f in prt['faces']:
        if f not in hp['faces']: err.append(f"hull_parts: {prt['id']} has unknown face {f}")
    for k in prt['stats']:
        if k not in stat_ids | {'heat', 'cool', 'thrust'}: err.append(f"hull_parts: {prt['id']} adds unknown stat {k}")
    for k in ('cost', 'mass', 'drag', 'power', 'label', 'note', 'shape'):
        if k not in prt: err.append(f"hull_parts: {prt['id']} missing {k}")
for k in ('main', 'trim'):
    if hp['paint']['default'][k] not in {c['id'] for c in hp['paint'][k]}: err.append(f'hull_parts: default {k} paint missing')
sn = J('ship_names.json'); alln = [n for v in sn['pools'].values() for n in v]
if len(alln) != len(set(alln)): err.append('ship_names: a name appears twice')
if sn['start'] in alln: err.append('ship_names: the start ship name is also in a pool')

# small craft
cr = J('craft.json'); cls = {c['id']: c for c in cr['classes']}; mods = {m['id']: m for m in cr['modules']}
for t in cr['templates']:
    c = cls.get(t['class'])
    if not c: err.append(f"craft: {t['id']} has unknown class"); continue
    if len(t['cells']) != c['w'] * c['h']: err.append(f"craft: {t['id']} needs {c['w'] * c['h']} cells")
    if 'cockpit' not in t['cells']: err.append(f"craft: {t['id']} has no cockpit")
    for k, m in enumerate(t['cells']):
        if m is None: continue
        if m not in mods: err.append(f"craft: {t['id']} uses unknown module {m}"); continue
        x = k % c['w']; o = mods[m].get('only')
        if (o == 'stern' and x != 0) or (o == 'nose' and x != c['w'] - 1): err.append(f"craft: {t['id']} has {m} outside its column")
for b in cr['berths']:
    if b not in room_ids: err.append(f'craft: berth {b} is not a room')

# upgrades and overlays
ug = J('upgrades.json')
if [t['mk'] for t in ug['tiers']] != list(range(1, len(ug['tiers']) + 1)): err.append('upgrades: tiers must be Mk 1, 2, 3 in order')
for r in ug['never']:
    if r not in room_ids: err.append(f'upgrades: {r} is not a room')
if len({o['id'] for o in ug['overlays']}) != len(ug['overlays']): err.append('upgrades: duplicate overlay id')

# the cluster
cl = J('cluster.json'); pl = J('planets.json'); biomes = {b['id'] for b in pl['biomes']}; stars = {t['id'] for t in cl['starTypes']}
for b in cl['biomeWeights']:
    if b not in biomes: err.append(f'cluster: biome weight for unknown biome {b}')
for p in cl['home']['planets']:
    if p['biome'] not in biomes: err.append(f"cluster: home planet {p['name']} has unknown biome")
if cl['home']['star'] not in stars: err.append('cluster: home star type unknown')

# mission rules
mr = J('mission_rules.json'); mids = {x['id'] for x in J('missions.json')}
for k, v in mr.items():
    if k.startswith('_') or k in ('decisions', 'leads', 'convert', 'roles', 'contracts'): continue
    if k not in mids: err.append(f'mission_rules: {k} is not in missions.json')
    if v.get('target') not in ('planet', 'system', 'lead', 'species', 'people', 'prize', 'contract'): err.append(f'mission_rules: {k} has a bad target')
    if not v.get('craft') and v.get('needs') not in room_ids: err.append(f'mission_rules: {k} needs an unknown room')
    for b in v.get('biomes', []) + v.get('notBiomes', []):
        if b not in biomes: err.append(f'mission_rules: {k} names unknown biome {b}')
for e in mr['decisions']:
    if not any(o.get('safe') for o in e['options']): err.append(f"mission_rules: decision {e['id']} has no safe option for the steward")

# exposure in play
xr = J('exposure_rules.json'); exids = {t['id'] for t in J('exposures.json')['types']}
for k, v in mr.items():
    if isinstance(v, dict) and v.get('exposure') and v['exposure'] not in xr['doses']: err.append(f'mission_rules: {k} exposure level unknown')
for d in J('duties.json'):
    e = d.get('exposure') or ''
    if e.count(':') == 2 and (e.split(':')[0] not in exids or e.split(':')[2] not in xr['doses']): err.append(f"duties: {d['id']} has a bad exposure {e}")
for b in J('planets.json')['biomes']:
    if b.get('exposure') and b['exposure'] not in exids: err.append(f"planets: {b['id']} exposure {b['exposure']} unknown")

# mutation looks
ml = J('mutation_looks.json')
for t in exids:
    if t not in ml['types']: err.append(f'mutation_looks: no look for {t}')
for t, v in ml['types'].items():
    for z in ('head', 'torso', 'arms', 'legs'):
        if v.get(z) not in ml['shapes'][z]: err.append(f'mutation_looks: {t} {z} shape {v.get(z)} is not in the library')

# planet life
fa = J('fauna.json'); fids = set()
for f in fa['families']:
    if f['id'] in fids: err.append(f"fauna: duplicate family {f['id']}")
    fids.add(f['id'])
    if f['class'] not in fa['classes']: err.append(f"fauna: {f['id']} has unknown class")
    for b in f['biomes']:
        if b not in biomes: err.append(f"fauna: {f['id']} lives in unknown biome {b}")
    for u in f['uses']:
        if u not in fa['useWords']: err.append(f"fauna: {f['id']} has unknown use {u}")
for b in biomes:
    if fa['perWorld'].get(b, [0, 0])[1] > 0 and not any(b in f['biomes'] for f in fa['families']): err.append(f'fauna: biome {b} expects life but no family lives there')

# husbandry
hb = J('husbandry.json'); duty_ids = {d['id'] for d in J('duties.json')}
for e in hb['earth']:
    if e['class'] not in fa['classes']: err.append(f"husbandry: {e['id']} has unknown class")
    for u in e['uses']:
        if u not in fa['useWords']: err.append(f"husbandry: {e['id']} has unknown use {u}")
for d in ('feed_herd', 'muck_pens', 'tame_specimen', 'slaughter'):
    if d not in duty_ids: err.append(f'husbandry: duty {d} missing')
for pz in hb['pets']['personalities']:
    for t in pz['stories']:
        if '{pet}' not in t: err.append(f"husbandry: a {pz['id']} story never names the pet")

# decor
dc = J('decor.json')
for k in dc['slots']:
    if k != 'default' and k not in room_ids: err.append(f'decor: slots for unknown room {k}')
for it in dc['items']:
    for r in it.get('onlyIn', []):
        if r not in room_ids: err.append(f"decor: {it['id']} only fits unknown room {r}")

# peoples
pe = J('peoples.json')
for p in pe['peoples']:
    if p['language'] not in pe['languages']: err.append(f"peoples: {p['id']} has unknown language")
    if p['family'] != 'human' and p['family'] not in fids: err.append(f"peoples: {p['id']} descends from unknown family {p['family']}")
    if p['cls'] not in fa['classes']: err.append(f"peoples: {p['id']} has unknown class")
    if p['temper'] not in pe['contact']['tempers']: err.append(f"peoples: {p['id']} temper has no contact rules")
    for b in p['biomes']:
        if b not in biomes: err.append(f"peoples: {p['id']} lives in unknown biome {b}")

# daily life (v0.24)
lf = J('life.json'); need_ids = {n['id'] for n in lf['needs']}
uniq(lf['acts'], 'id', 'life acts')
for a in lf['acts']:
    for r in a['rooms']:
        if r not in room_ids: err.append(f"life act {a['id']}: room {r} missing")
    if not a['rooms'] and not a.get('here'): err.append(f"life act {a['id']}: nowhere to do it")
    for k in a['fx']:
        if k not in need_ids: err.append(f"life act {a['id']}: unknown need {k}")
    if len(a['dur']) != 2 or a['dur'][0] > a['dur'][1]: err.append(f"life act {a['id']}: bad duration")
for sh in lf['shifts']:
    if not (0 <= sh['start'] < 24 and 0 <= sh['end'] <= 24): err.append(f"shift {sh['id']}: bad hours")
# mission roles (v0.25)
ro = mr.get('roles', {}); sk_ids = {x['id'] for x in J('skills.json')}
for k in ('pilot', 'lead'):
    if ro and ro[k]['skill'] not in sk_ids: err.append(f'roles: {k} skill missing')
for k, v in ro.get('spec', {}).items():
    if v['skill'] not in sk_ids: err.append(f'roles: specialist {k} skill missing')
for m, sp in ro.get('byMission', {}).items():
    if m not in mids: err.append(f'roles: {m} is not a mission')
    if sp not in ro.get('spec', {}): err.append(f'roles: {m} names unknown specialist {sp}')
# managers (v0.26)
mgj = J('managers.json'); duty_ids = {x['id'] for x in J('duties.json')}; dep_ids = {x['id'] for x in J('departments.json')}
for k in ('personnel', 'cryo'):
    if mgj[k]['duty'] not in duty_ids: err.append(f'managers: {k} duty missing')
    if mgj[k]['skill'] not in sk_ids: err.append(f'managers: {k} skill missing')
for d in mgj['personnel']['defaultOrder']:
    if d not in dep_ids: err.append(f'managers: unknown department {d}')
# stations (v0.29): every duty belongs somewhere and does something
stj = J('stations.json'); simsrc = open(os.path.join(os.path.dirname(D.rstrip('/')) or '.', 'js', 'sim.js')).read() if os.path.exists(os.path.join(os.path.dirname(D.rstrip('/')) or '.', 'js', 'sim.js')) else ''
covered = set(stj['aliases']) | set(stj['managers']) | set(stj['anywhere'])
for r, v in stj['stations'].items():
    if r not in room_ids: err.append(f'stations: unknown room {r}')
    for k in [v['crew']] + v['specialists']:
        covered.add(k)
        if k not in duty_ids: err.append(f'stations: {r} names unknown duty {k}')
    for k in v['skills']:
        if k not in sk_ids: err.append(f'stations: {r} unknown skill {k}')
for a, b in stj['aliases'].items():
    if b not in duty_ids: err.append(f'stations: alias {a} points at unknown duty {b}')
for k, v in J('husbandry.json')['habitats']['kinds'].items():   # v0.333: homes for animals
    if v['room'] not in {r['id'] for r in J('rooms.json')}: err.append(f'husbandry habitats: {k} names unknown room {v["room"]}')
    for d in v['crew']:
        if d not in duty_ids: err.append(f'husbandry habitats: {k} names unknown duty {d}')
EFFECT_KEYS = {'morale','air','water','power','research','travelTime','travelFuel','fuelSave','foodMul','heal','lowMorale','fade','medicine','suitCut','leadChance','ice','odds','xp','trainMul','calm','waste','kidXp','parentMorale','lang','fix','ore','griefCut','alienHealth','cloneSpeed'}
for d in J('duties.json'):
    i = d['id']
    if i not in covered: err.append(f'duty {i} is not part of any station (stations.json)')
    if i in stj['aliases'] or i in stj['managers']: continue
    if any(i in k['crew'] for k in J('husbandry.json')['habitats']['kinds'].values()): continue   # v0.333: they look after the animals there
    if f"'{i}'" not in simsrc and not (set(stj['effects'].get(i, {})) & EFFECT_KEYS): err.append(f'duty {i} does nothing: give it an effect in stations.json or use it in the sim')
# events and hazards (v0.36)
evj = J('events.json'); res_ids = {x['id'] for x in J('resources.json')} if isinstance(J('resources.json'), list) else set(J('resources.json').get('resources', {}) and [x['id'] for x in J('resources.json')['resources']])
face_ids = {f['id'] for f in evj['faces']}; ek = [k['id'] for k in evj['kinds']]
if len(ek) != len(set(ek)): err.append('events: duplicate kind ids')
exp_ids = {t['id'] for t in J('exposures.json')['types']}; star_ids = {t['id'] for t in J('cluster.json')['starTypes']}
for k in evj['kinds']:
    if k['where'] not in ('any', 'trip', 'orbit'): err.append(f"events: {k['id']} where must be any/trip/orbit")
    if k['base'].get('radType') and k['base']['radType'] not in exp_ids: err.append(f"events: {k['id']} radType unknown")
    for st in k.get('stars', {}):
        if st not in star_ids: err.append(f"events: {k['id']} star type {st} unknown")
    if k.get('people') and k['people'] not in {x['id'] for x in J('peoples.json')['peoples']}: err.append(f"events: {k['id']} people unknown")
    for st in k['steps']:
        if st.get('shields'): continue
        oids = [o['id'] for o in st['options']]
        if st['default'] not in oids: err.append(f"events: {k['id']}.{st['id']} default is not an option")
        for o in st['options']:
            for r in list(o.get('cost', {})) + list(o.get('loot', {})):
                if res_ids and r not in res_ids: err.append(f"events: {k['id']}.{st['id']}.{o['id']} unknown resource {r}")
# crew names (v0.81)
nmj = J('names.json')
for k, c in nmj['cultures'].items():
    for g in ('man', 'woman', 'last'):
        if len(c.get(g, [])) < 20: err.append(f'names: {k} needs at least 20 {g} names')
        if len(set(c.get(g, []))) != len(c.get(g, [])): err.append(f'names: {k} lists a {g} name twice')
for o, k in nmj['origins'].items():
    if k not in nmj['cultures']: err.append(f'names: origin {o} points at unknown culture {k}')
for p in J('manifest_v01.json')['sleepers']:
    if p['origin'].startswith('Earth') and p['origin'] not in nmj['origins']: err.append(f"names: Earth origin {p['origin']} has no culture")
# the fleet hub (v0.66)
flj = J('fleet.json'); rids = {x['id'] for x in J('resources.json')}
for r in flj['gifts']['res']:
    if r not in rids: err.append(f'fleet: gift resource {r} unknown')
    if r in ('air', 'power', 'credits', 'research'): err.append(f'fleet: {r} should not be sendable as a supply')
if flj['poll']['default'] not in flj['poll']['choices']: err.append('fleet: poll default must be one of the choices')
if not (2 <= flj['cap'] <= 20): err.append('fleet: cap must be 2 to 20')
for k in ('crewOut', 'crewGone', 'crewBack', 'crewIn', 'giftOut', 'giftTaken', 'giftBack', 'giftIn', 'cam'):
    if k not in flj['lines']: err.append(f'fleet: line {k} missing')
# v0.96: tips and CAM's Handbook. Every tip the game asks for (tip('...') in js/) must exist here, so each new feature brings its tip.
tj = J('tips.json'); tids = [t['id'] for t in tj['tips']]; cats = {c[0] for c in tj['cats']}
for t in tj['tips']:
    for k in ('id', 'cat', 'title', 'text'):
        if not t.get(k): err.append(f"tips: {t.get('id', '?')} missing {k}")
    if t.get('cat') not in cats: err.append(f"tips: {t['id']} has unknown category {t.get('cat')}")
if len(set(tids)) != len(tids): err.append('tips: duplicate ids')
import re as _re
_jsdir = os.path.join(os.path.dirname(D.rstrip('/')) or '.', 'js')
_uifiles = ['ui.js'] + sorted('ui/' + f for f in (os.listdir(os.path.join(_jsdir, 'ui')) if os.path.isdir(os.path.join(_jsdir, 'ui')) else []) if f.endswith('.js'))   # v0.291: the screens are split into js/ui/*.js
_js = ''.join(open(os.path.join(os.path.dirname(D.rstrip('/')) or '.', 'js', f), encoding='utf-8').read() for f in _uifiles if os.path.exists(os.path.join(os.path.dirname(D.rstrip('/')) or '.', 'js', f)))
_tk = _js[_js.find('const TIPKEYS = {'):]; _tk = _tk[:_tk.find('};')] if 'const TIPKEYS' in _js else ''
for k in sorted(set(_re.findall(r"\btip\('([a-z:_]+)'", _js)) | set(_re.findall(r"'([a-z_]+:[a-z_:]+)'", _tk))):
    if k not in tids: err.append(f"tips: the game shows tip '{k}' but tips.json has no entry for it")
# v0.356: every "other way to ask" belongs to a tip or an answer CAM has
cc = J('cam_chat.json'); ca = J('cam_asks.json'); cids = {i['id'] for i in cc['intents']} | {i['id'] for i in ca['faq']}
for k, v in ca['asks'].items():
    if k not in tids and k not in cids: err.append(f"cam_asks: '{k}' is not a tip or an answer")
    if not v or any(not x.strip() for x in v): err.append(f"cam_asks: '{k}' has an empty phrase")
for f in ca['faq']:
    if not f.get('q') or not f.get('a'): err.append(f"cam_asks: answer '{f.get('id')}' needs questions and an answer")
if len(cids) != len(cc['intents']) + len(ca['faq']): err.append('cam_asks: two answers share an id')
for k in [x for x in tj['fixes'] if not x.startswith('_')]:
    for r in tj['fixes'][k]['rooms']:
        if r not in {x['id'] for x in rooms}: err.append(f'tips: fix for {k} names unknown room {r}')
for r in rooms:
    if not r.get('about'): err.append(f"rooms: {r['id']} needs an 'about' line for the Handbook")
for m in J('missions.json'):
    if not m.get('about'): err.append(f"missions: {m['id']} needs an 'about' line for the Handbook")
# v0.141: no two top-level functions or consts with the same name in one script (a later one silently replaces the first)
for _js in ['sim.js'] + _uifiles:
    _p = os.path.join(os.path.dirname(os.path.abspath(D)), 'js', _js)
    if os.path.exists(_p):
        _seen = {}
        for _ln, _line in enumerate(open(_p, encoding='utf-8'), 1):
            _m = _re.match(r'^(?:async function\*? |function\*? |const |let )([A-Za-z_$][\w$]*)', _line)
            if _m:
                if _m.group(1) in _seen: err.append(f'js/{_js}: {_m.group(1)} is defined twice (lines {_seen[_m.group(1)]} and {_ln})')
                else: _seen[_m.group(1)] = _ln
# v0.138-0.139: factions and commodities
if os.path.exists(os.path.join(D, 'factions.json')):
    fj = J('factions.json'); _pw = set(fj['powers'])
    for k, P in fj['powers'].items():
        for a in P.get('allies', []) + P.get('rivals', []):
            if a not in _pw: err.append(f'factions: power {k} names unknown power {a}')
        if not P.get('name') and not P.get('body'): err.append(f'factions: power {k} needs name pieces')
        if not P.get('symbol') or not P.get('shape'): err.append(f'factions: power {k} needs a shape and a symbol (never colour alone)')
    for k, T in fj['types'].items():
        if len(T.get('templates', [])) < 3: err.append(f'factions: type {k} needs name templates')
        for t in T['templates']:
            for w in _re.findall(r'\{(\w+)\}', t):
                if w != 'Place' and w not in fj['fill']: err.append(f'factions: template "{t}" uses {{{w}}}, which has no fill words')
if os.path.exists(os.path.join(D, 'commodities.json')):
    cj = J('commodities.json'); _eco = set(cj['economies']); _res = {x['id'] for x in J('resources.json')}
    for g, G in cj['goods'].items():
        if G['tier'] not in cj['rules']['tiers']: err.append(f'commodities: {g} has unknown tier {G["tier"]}')
        if G['group'] not in cj['groups']: err.append(f'commodities: {g} has unknown group {G["group"]}')
        for e in G.get('makes', []) + G.get('wants', []):
            if e not in _eco: err.append(f'commodities: {g} names unknown economy {e}')
        if G.get('stores') and G['stores'] not in _res: err.append(f'commodities: {g} goes to unknown store {G["stores"]}')
        if not G.get('makes') and not G.get('rare'): err.append(f'commodities: nobody makes {g}')
    for e in _eco:
        if sum(1 for G in cj['goods'].values() if e in G.get('makes', [])) < 2: err.append(f'commodities: economy {e} makes fewer than 2 goods')
# v0.103: What's new must match the build log (run tools/changes.py)
try:
    import importlib.util as _iu
    _sp = _iu.spec_from_file_location('changes', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'changes.py')); _ch = _iu.module_from_spec(_sp); _sp.loader.exec_module(_ch)
    _want = json.dumps(_ch.build(), indent=1, ensure_ascii=False) + '\n'; _cp = os.path.join(D, 'changes.json')
    if not os.path.exists(_cp) or open(_cp, encoding='utf-8').read() != _want: err.append("changes.json is out of date with docs/build_log.md: run python3 tools/changes.py")
    # v0.132: the game's VERSION must match the newest build log entry
    import re as _re
    _root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); _sv = _re.search(r"^const VERSION = '([^']+)'", open(os.path.join(_root, 'js', 'sim.js'), encoding='utf-8').read(), _re.M)
    _bl = _re.search(r"^## v([0-9.]+)", open(os.path.join(_root, 'docs', 'build_log.md'), encoding='utf-8').read(), _re.M)
    if _sv and _bl and _sv.group(1) != _bl.group(1): err.append(f"js/sim.js VERSION is {_sv.group(1)} but the build log's newest entry is v{_bl.group(1)}: bump VERSION")
except Exception as _e: warn.append('could not check changes.json: ' + str(_e))
# v0.305: a screen file must not reuse the name of a page-wide engine (js/ui/herds.js once hid the Hot Dose engine, HD)
import re as _rg, glob as _gg
_rt = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); _glob = set()
for _f in _gg.glob(os.path.join(_rt, 'js', '*.js')): _glob |= set(_rg.findall(r"\broot\.([A-Z][A-Z0-9]+)\s*=[^=]", open(_f, encoding='utf-8').read()))
for _f in _gg.glob(os.path.join(_rt, 'js', 'ui', '*.js')) + [os.path.join(_rt, 'js', 'ui.js')]:
    _tx = open(_f, encoding='utf-8').read(); _own = set(_rg.findall(r"^(?:export )?(?:async )?(?:function|const|let|var|class) ([A-Za-z0-9_$]+)", _tx, _rg.M))
    for _im in _rg.findall(r"^import \{([^}]*)\}", _tx, _rg.M): _own |= {x.strip() for x in _im.split(',')}
    for _n in sorted(_own & _glob): err.append(f"{os.path.relpath(_f, _rt)} uses the name {_n}, which hides a page-wide engine: rename it")
# v0.289: Fleet Films: unique ids, every shot uses a set the player knows, every shot has a length
try:
    _fl = J('films.json'); _fids = set(); _root2 = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    _known = set(re.findall(r"^SETS\.([a-z]+) = ", open(os.path.join(_root2, 'js', 'films.js'), encoding='utf-8').read(), re.M))
    for f in _fl.get('films', []):
        if f['id'] in _fids: err.append(f"films: duplicate id {f['id']}")
        _fids.add(f['id'])
        if not f.get('shots'): err.append(f"films: {f['id']} has no shots")
        for i, sh in enumerate(f.get('shots', [])):
            if sh.get('set') not in _known: err.append(f"films: {f['id']} shot {i + 1} uses an unknown set '{sh.get('set')}' (known: {', '.join(sorted(_known))})")
            if not isinstance(sh.get('d'), (int, float)) or sh['d'] <= 0: err.append(f"films: {f['id']} shot {i + 1} needs a length d in seconds")
except Exception as _e: err.append('films.json: ' + str(_e))
print(f'checked {len(os.listdir(D))} files in {D}')
for w in warn: print('WARN ', w)
for e in err: print('ERROR', e)
print('OK' if not err else f'{len(err)} errors'); sys.exit(1 if err else 0)
