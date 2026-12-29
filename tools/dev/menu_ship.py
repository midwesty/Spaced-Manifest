"""Makes data/menuship.json: the FSV Exemplar, cut down to only what its outside is built from, for the main menu before you have a ship.
Run it again if data/showcase.json's ship changes:  python3 tools/dev/menu_ship.py"""
import json, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
S = json.load(open(os.path.join(R, 'data/showcase.json')))['save']; S = json.loads(S) if isinstance(S, str) else S
KEEP = ['shipName', 'paint', 'decks', 'parts', 'windows', 'lights', 'fleet', 'cfg', 'seed', 'power', 'res']
out = {k: S[k] for k in KEEP if k in S}
ROOM = ['id', 'type', 'deck', 'x', 'y', 'w', 'h', 'rot', 'built', 'cond', 'on', 'level', 'uid', 'shape', 'cells', 'mask', 'tier', 'mk', 'variant', 'finish', 'size', '_fx']
out['rooms'] = [{k: r[k] for k in ROOM if k in r} for r in S['rooms']]; out['people'] = {}; out['order'] = []; out['t'] = S.get('t', 0)
json.dump({'_about': 'The FSV Exemplar for the main menu (made by tools/dev/menu_ship.py from data/showcase.json). Only the parts of a save that its outside is drawn from.', 'ship': out}, open(os.path.join(R, 'data/menuship.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print(os.path.getsize(os.path.join(R, 'data/menuship.json')), 'bytes')
