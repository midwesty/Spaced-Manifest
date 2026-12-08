"""Builds data/life.json: the crew's daily-life activities.

Source: tools/source/ha_acts_full.json, a read-only dump of Humanaquarium's activity
table (Humanaquarium itself is never changed). Town places are mapped to ship rooms,
town-only activities (cars, money, weather, elections) are dropped, labels get ship
tech, and the ship's own leisure activities (data/ship_leisure.json) are added.
Run from the repo root: python3 tools/make_life.py
"""
import json, re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(os.path.join(ROOT, 'tools/source/ha_acts_full.json')))
leis = json.load(open(os.path.join(ROOT, 'data/ship_leisure.json')))

PLACES = {
    'home': ['quarters'], 'friend': ['quarters'], 'neighbor': ['quarters'], 'parents': ['quarters'], 'grandkid': ['quarters'], 'nursingfam': ['medbay'],
    'park': ['arboretum', 'observation', 'rec_deck'], 'beach': ['rec_deck', 'arboretum'], 'marina': ['observation'], 'farm': ['hydroponics'],
    'bar': ['lounge'], 'brewpub': ['lounge'], 'club': ['lounge', 'rec_deck'], 'venue': ['theater', 'lounge'],
    'cafe': ['mess_hall', 'galley'], 'diner': ['mess_hall', 'galley'], 'restaurant': ['mess_hall'], 'fastfood': ['mess_hall', 'galley'], 'bakery': ['galley', 'mess_hall'],
    'community': ['commons'], 'cityhall': ['council', 'commons'], 'school': ['schoolroom'], 'library': ['archive'],
    'boutique': ['swap_meet', 'commissary'], 'thrift': ['swap_meet'], 'record': ['swap_meet', 'archive'], 'hardware': ['quartermaster', 'workshop'],
    'grocery': ['commissary'], 'techshop': ['workshop', 'quartermaster'], 'petshop': ['husbandry'],
    'gym': ['gym', 'rec_deck'], 'bowling': ['rec_deck'], 'church': ['chapel'], 'cemetery': ['memorial'],
    'clinic': ['medbay'], 'hospital': ['medbay'], 'pharmacy': ['medbay'], 'dentist': ['medbay'], 'eyecare': ['medbay'], 'physio': ['medbay', 'gym'], 'vet': ['husbandry'],
    'gallery': ['studio', 'theater'], 'theater': ['theater'], 'salon': ['grooming'], 'barbershop': ['grooming'], 'spa': ['grooming'], 'tattoo': ['grooming'],
    'laundromat': ['laundry'], 'shelter': ['husbandry'], 'pound': ['husbandry'], 'prison': ['brig'],
}
DROP_SPECIAL = {'event', 'kid', 'kidsad', 'email', 'post', 'groceries', 'gig', 'panhandle', 'steal', 'bills', 'taxes', 'homework', 'hustle', 'bankrun', 'furniture', 'splurge',
                'yardsale', 'babysit', 'petshop', 'gas', 'carwash', 'oilchange', 'cartinker', 'carshop', 'cruise', 'tot', 'famvisit', 'campaign', 'vote', 'app', 'appdate',
                'clothes', 'skate', 'boat', 'lakefish', 'swim', 'icefish', 'nursevisit', 'grave', 'hospvisit', 'cigs', 'quitaid', 'pharmacy', 'cityerrand', 'toilet', 'harvest', 'tattoo', 'famvisit2', 'neighbor', 'backroom'}
KEEP_SPECIAL = {'visit': 'friend', 'call': 'friend', 'date': 'partner', 'party': 'party', 'group': None, 'pet': 'pet', 'therapy': 'low', 'clinic': 'sick', 'checkup': None, 'study': None, 'dental': None, 'physio': None}
RELABEL = [
    (r'\bTV\b', 'holo-vids'), (r'television', 'holo-vids'), (r'video games?', 'holo-games'), (r'\bvideo game\b', 'holo-game'),
    (r'\bsmartphone\b', 'comm'), (r'\bphone\b', 'comm'), (r'\bthe internet\b', 'the shipnet'), (r'\binternet\b', 'shipnet'), (r'\bsocial media\b', 'the shipnet feeds'),
    (r'\bnewspaper\b', 'ship bulletin'), (r'\bthe paper\b', 'the ship bulletin'), (r'\bSmoking\b', 'Vaping'), (r'\bsmoking\b', 'vaping'), (r'\ba cigarette\b', 'a vape'), (r'\bcigarettes?\b', 'vape'),
    (r'\bthe mall\b', 'the swap meet'), (r'\bradio\b', 'ship radio'), (r'\bthe park\b', 'the arboretum'), (r'\bat the beach\b', 'on the holo-beach'), (r'\bthe beach\b', 'the holo-beach'),
    (r'\bchurch\b', 'chapel'), (r'\bthe grocery store\b', 'the commissary'), (r'\bgroceries\b', 'supplies'), (r'\byard\b', 'grow box'), (r'\blawn\b', 'grow box'),
    (r'\bbook\b', 'tablet book'), (r'\bmovie\b', 'Earth archive film'), (r'\bmovies\b', 'Earth archive films'), (r'\bthe bar\b', 'the lounge'), (r'\bat home\b', 'in quarters'),
    (r'\bpodcast\b', 'ship broadcast'), (r'\bdog park\b', 'pet run'), (r'\bdowntown\b', 'the promenade'), (r'\bweather\b', 'ship climate'),
]
TAGS = ['interest', 'social', 'fit', 'art', 'comfort', 'sub', 'chore', 'bias', 'tw', 'lowMood', 'hours', 'minAge', 'maxAge', 'pet', 'petNeed', 'outdoors', 'sickOnly', 'cat', 'pose', 'emo']

DROP_IDS = {'horseback', 'investments', 'donate', 'coupons', 'compare_prices', 'mentor'}
OVERRIDE = {
    'internet': {'label': 'On the shipnet'}, 'fish': {'label': 'Fishing in the aquaculture tanks', 'rooms': ['aquaculture']}, 'shop': {'label': 'Browsing the swap meet'},
    'online_shop': {'label': 'Browsing the shipnet market'}, 'woodwork': {'label': 'Woodworking', 'rooms': ['workshop', 'quarters']}, 'takeout': {'label': 'Eating galley takeout'},
    'dry_cleaning': {'label': 'Picking up laundry'}, 'marketplace': {'label': 'Browsing the shipnet swap board'}, 'watch_news': {'label': 'Watching ship news'},
    'partner_time': {'with': 'partner'}, 'protest': {'label': 'At a protest outside the council chamber'}, 'plan_trip': {'label': 'Planning their next shore leave'},
}

def relabel(s):
    for a, b in RELABEL: s = re.sub(a, b, s)
    return s.replace('a Earth', 'an Earth').replace('an shipnet', 'a shipnet')

acts, dropped = [], []
for a in src:
    sp = a.get('special')
    if a['id'] in DROP_IDS or sp in DROP_SPECIAL or a.get('needCar') or a.get('needKid') or a.get('needStudent') or a.get('v13') or a.get('v14') or a.get('eid') or a.get('season') or a.get('wx') or a.get('proj') or a.get('need') or a.get('day') is not None or a.get('days'):
        dropped.append(a['id']); continue
    here = 'here' in a['at']
    rooms = []
    for pl in a['at']:
        for r in PLACES.get(pl, []):
            if r not in rooms: rooms.append(r)
    if not rooms and not here: dropped.append(a['id']); continue
    o = {'id': a['id'], 'label': relabel(a['label']), 'rooms': rooms, 'here': here, 'fx': {k: v for k, v in a['fx'].items() if k in ('energy', 'hunger', 'fun', 'social', 'comfort', 'hygiene')}, 'dur': a['dur']}
    for t in TAGS:
        if t in a and a[t] is not None: o[t] = a[t]
    if sp in KEEP_SPECIAL and KEEP_SPECIAL[sp]: o['with'] = KEEP_SPECIAL[sp]
    if a.get('family'): o['family'] = True
    if a.get('needPartner'): o['with'] = 'partner'
    o.update(OVERRIDE.get(a['id'], {}))
    acts.append(o)

# the ship's own leisure (phase 0); ids kept, effects set here
LEIS_FX = {
    'cryo_vigil': ({'comfort': 6, 'social': 4}, [40, 90], 'sit', '🕯️', {'with': 'sleeper'}), 'talk_to_ai': ({'social': 12, 'fun': 4}, [15, 40], 'stand', '🤖', {}),
    'earth_letters': ({'comfort': 10, 'fun': 2}, [30, 60], 'sit', '✉️', {'art': 3}), 'earth_archive_night': ({'fun': 18, 'social': 8}, [90, 150], 'sit', '🎞️', {'social': 1, 'hours': [18, 24]}),
    'viewport_watch': ({'comfort': 12, 'fun': 8}, [20, 60], 'stand', '🌌', {'outdoors': 1}), 'new_world_watch': ({'fun': 20, 'comfort': 10}, [20, 50], 'stand', '🪐', {'orbit': True, 'bias': 10}),
    'ring_run': ({'fun': 6, 'energy': -10, 'comfort': 4}, [30, 60], 'run', '🏃', {'fit': 6, 'interest': 'fitness'}), 'low_g_play': ({'fun': 18, 'energy': -6}, [30, 60], 'stand', '🤸', {'social': 1}),
    'ring_ball': ({'fun': 16, 'social': 10, 'energy': -10}, [45, 90], 'run', '🏐', {'social': 1, 'fit': 4, 'interest': 'fitness'}), 'relic_hunt': ({'fun': 14, 'energy': -6}, [60, 120], 'stand', '🔦', {'bias': -6}),
    'garden_plot': ({'comfort': 10, 'fun': 6}, [30, 60], 'kneel', '🌱', {'interest': 'gardening'}), 'specimen_watch': ({'fun': 12, 'comfort': 4}, [20, 50], 'stand', '🦎', {'interest': 'animals'}),
    'pet_alien': ({'fun': 12, 'comfort': 8}, [20, 40], 'kneel', '🐾', {'interest': 'animals'}), 'memorial_visit': ({'comfort': 8}, [20, 40], 'stand', '🕊️', {'lowMood': 1}),
    'launch_day_story': ({'social': 10, 'fun': 6}, [30, 60], 'sit', '📖', {'social': 1}), 'ship_holiday': ({'fun': 20, 'social': 16}, [90, 180], 'stand', '🎉', {'social': 1, 'bias': -20}),
    'still_run': ({'fun': 10}, [40, 80], 'stand', '⚗️', {'sub': 'alcohol', 'bias': -8}), 'trade_rumors': ({'social': 14, 'fun': 6}, [30, 60], 'sit', '🗣️', {'social': 1, 'interest': 'nightlife'}),
    'colony_message': ({'social': 8, 'comfort': 4}, [15, 30], 'sit', '📡', {'bias': -30}), 'watch_launch': ({'fun': 12}, [10, 25], 'stand', '🚀', {'bias': -10}),
    'suit_mod': ({'fun': 10}, [40, 90], 'stand', '🔧', {'interest': 'tinkering'}), 'mutation_mirror': ({'comfort': -4}, [5, 15], 'stand', '🪞', {'changed': True, 'bias': 4}),
    'purist_meeting': ({'social': 10}, [45, 90], 'sit', '✊', {'social': 1, 'bias': -25}), 'adaptist_meeting': ({'social': 10}, [45, 90], 'sit', '🧬', {'social': 1, 'bias': -25}),
}
for l in leis:
    fx, dur, pose, emo, extra = LEIS_FX[l['id']]
    o = {'id': l['id'], 'label': l['label'], 'rooms': [] if l['room'] == 'anywhere' else [l['room']], 'here': l['room'] == 'anywhere', 'fx': fx, 'dur': dur, 'pose': pose, 'emo': emo, 'cat': 'ship', 'minAge': 6}
    o.update(extra); acts.append(o)

life = {
    '_note': 'Generated by tools/make_life.py from Humanaquarium activity data (read only) plus the ship leisure list. Do not edit by hand; edit the tool.',
    'version': 1,
    'needs': [
        {'id': 'energy', 'label': 'Energy', 'perHour': 4.2, 'word': 'tired'}, {'id': 'hunger', 'label': 'Fed', 'perHour': 5.5, 'word': 'hungry'},
        {'id': 'fun', 'label': 'Fun', 'perHour': 3.0, 'word': 'bored'}, {'id': 'social', 'label': 'Social', 'perHour': 2.6, 'word': 'lonely'},
        {'id': 'comfort', 'label': 'Comfort', 'perHour': 1.8, 'word': 'uncomfortable'}, {'id': 'hygiene', 'label': 'Hygiene', 'perHour': 2.4, 'word': 'grubby'},
    ],
    'shifts': [{'id': 'day', 'label': 'Day shift', 'start': 7, 'end': 15}, {'id': 'swing', 'label': 'Swing shift', 'start': 15, 'end': 23}, {'id': 'night', 'label': 'Night shift', 'start': 23, 'end': 7}],
    'tick': 10, 'pickTop': 3, 'repeatPenalty': 6, 'lateHours': [23, 6],
    'moraleFromNeeds': {'low': 30, 'perLow': -3, 'allGood': 60, 'bonus': 4},
    'social': {'meetPerTick': 0.25, 'likeStep': 1.6, 'familiarStep': 1.2, 'clashChance': 0.04, 'friendAt': 30, 'closeAt': 60, 'rivalAt': -25, 'maxRel': 30},
    'traits': json.load(open(os.path.join(ROOT, 'tools/source/ha_extra.json')))['traits'],
    'acts': acts,
    'crime': {
        '_note': 'Ported in spirit from Humanaquarium: pressure (low morale, grudges, vice, impulse, low kindness) against restraint (security, the captain\'s reputation); caught crimes become cases for the captain.',
        'base': 0.012, 'cap': 0.08, 'scale': 11, 'minAge': 13, 'cooldownDays': 4, 'theftFloor': 30,
        'kinds': [
            {'id': 'theft', 'label': 'stole from the stores', 'w': 'need', 'take': {'food': 2, 'parts': 2, 'medicine': 1}},
            {'id': 'hooch', 'label': 'ran an illegal still', 'w': 'vice', 'take': {'food': 2, 'organics': 1}},
            {'id': 'vandalism', 'label': 'smashed up a room', 'w': 'grudge', 'damage': 25},
            {'id': 'assault', 'label': 'attacked', 'w': 'temper', 'hurt': 25},
            {'id': 'harassment', 'label': 'kept harassing', 'w': 'grudge', 'mood': -12}],
        'detect': {'base': 0.3, 'perSecurity': 0.1, 'cap': 0.9},
        'sentences': [
            {'id': 'warn', 'label': 'A warning', 'harsh': 0, 'about': 'Talk to them. Kind crew like it; some think it too soft.'},
            {'id': 'latrines', 'label': 'Latrine duty (5 days)', 'harsh': 1, 'days': 5, 'mood': -10, 'about': 'Unpleasant work: a lesson without losing them.'},
            {'id': 'demote', 'label': 'Take their post', 'harsh': 1, 'about': 'Off duty until you assign them again.'},
            {'id': 'brig', 'label': 'The brig (8 days)', 'harsh': 2, 'days': 8, 'needs': 'brig', 'about': 'Locked up: no work, low morale. Needs a brig; guards stop escapes.'},
            {'id': 'cryo', 'label': 'Back into cryo', 'harsh': 3, 'about': 'Out of everyone\'s hair, for as long as you like.'}],
        'brigPer': 4, 'escapeChance': 0.06, 'stewardSentence': 'latrines',
    },
    'authority': {
        '_note': "The captain's hand (visible; crew react by personality; costs the captain's time) and CAM's hidden hand (secret; costs CAM's trust; may be discovered). The sandbox switch unlocks raw god powers.",
        'busyMinutes': 90,
        'hand': [
            {'id': 'commend', 'label': 'Commend them', 'kind': 1, 'self': 8, 'about': 'Public praise.'},
            {'id': 'rations', 'label': 'Extra rations', 'kind': 1, 'self': 6, 'cost': {'food': 3}, 'about': 'A treat from the stores.'},
            {'id': 'leave', 'label': 'Shore leave (a day off)', 'kind': 1, 'self': 5, 'about': 'A full day off; needs refilled.'},
            {'id': 'party', 'label': 'Throw them a party', 'kind': 1, 'self': 10, 'room': 5, 'cost': {'food': 8}, 'about': 'Everyone nearby joins in.'},
            {'id': 'reprimand', 'label': 'Reprimand them', 'kind': -1, 'self': -6, 'about': 'A dressing-down in front of the crew.'},
            {'id': 'latrines', 'label': 'Latrine duty', 'kind': -1, 'self': -10, 'about': 'Dirty work for 5 days.'},
            {'id': 'brig', 'label': 'Send to the brig', 'kind': -2, 'self': -15, 'needs': 'brig', 'about': 'Locked up for 8 days.'},
            {'id': 'pair', 'label': 'Pair them with…', 'kind': 0, 'target': True, 'about': 'Same shift and quarters duty: they get to know each other.'},
            {'id': 'separate', 'label': 'Keep them apart from…', 'kind': 0, 'target': True, 'about': 'Different shifts; tempers cool.'}],
        'cam': [
            {'id': 'spoil', 'label': 'Spoil their rations', 'trust': 2, 'about': 'A bad meal. Small and petty.'},
            {'id': 'rumor', 'label': 'Start a rumor about them', 'trust': 3, 'about': 'A few people think less of them.'},
            {'id': 'nudge', 'label': 'Nudge them toward…', 'trust': 2, 'target': True, 'about': 'Lights dim, music plays. Romance may follow.'},
            {'id': 'critter', 'label': 'Let a specimen loose in their quarters', 'trust': 3, 'needsHeld': True, 'about': 'Chaos. It gets caught eventually.'},
            {'id': 'secret', 'label': 'Expose their secret', 'trust': 5, 'about': 'Everyone learns it.'}],
        'discover': 0.15, 'discoverRep': -15, 'discoverTrust': -5,
        'sandbox': [
            {'id': 'lightning', 'label': 'Lightning strike (an arc from a conduit)'}, {'id': 'youth', 'label': 'Fountain of youth (−10 years)'},
            {'id': 'talent', 'label': 'Sudden talent (+2 in a skill)'}, {'id': 'smitten', 'label': 'Make them fall for…', 'target': True},
            {'id': 'feud', 'label': 'Start a feud with…', 'target': True}, {'id': 'fire', 'label': 'Fire in their quarters'}, {'id': 'badhair', 'label': 'Bad hair day'}],
    },
    'family': {
        '_note': 'Ported from Humanaquarium: romance, couples, children, aging, deaths and funerals. Years pass only for people awake (cryo pauses aging).',
        'daysPerYear': 120, 'adultAge': 18, 'workAge': 14, 'schoolAges': [6, 18], 'stages': [[3, 'baby'], [13, 'child'], [18, 'teen'], [66, 'adult'], [999, 'elder']],
        'flirt': {'romanceStep': 8, 'datingAt': [35, 25, 8], 'affairChance': 0.1},
        'marry': {'afterYears': 0.75, 'minAge': 20, 'aff': [45, 40], 'romance': 60, 'chancePerDay': 0.017},
        'breakupAt': -5,
        'pregnancy': {'ages': [19, 45], 'years': 0.75, 'wantChance': 0.035, 'doneChance': 0.0015, 'datingMul': 0.5, 'fert': [[35, 1], [40, 0.6], [45, 0.25]]},
        'embryo': {'chancePerDay': 0.008, 'needs': 'seed_vault'},
        'mortality': {'baby': 0.004, 'young': 0.0007, 'base': 0.00045, 'k': 0.088, 'from': 30},
        'oldCauses': ['peacefully in their sleep', 'of heart failure', 'after a long life', 'in their favorite chair in the observation lounge'],
        'youngCauses': ['in a workshop accident', 'after a fall in the lift shaft', 'of a sudden illness', 'of an aneurysm'],
        'funeral': {'rooms': ['chapel', 'memorial', 'observation', 'commons'], 'start': 12.5, 'end': 14.5, 'grief': [-15, 5], 'familyGrief': [-30, 8]},
        'kidFood': 0.5, 'innateFromTier': 2,
        'babyActs': {'sleep': [90, 240], 'play': [30, 60]},
    },
}
json.dump(life, open(os.path.join(ROOT, 'data/life.json'), 'w'), indent=1, ensure_ascii=False)
print(f'life.json: {len(acts)} activities ({len(acts) - len(leis)} from Humanaquarium, {len(leis)} ship), dropped {len(dropped)}')
