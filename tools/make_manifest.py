"""Builds: jobs_to_departments.csv (500 Earth professions -> ship skills),
activity_pool_triage.csv (the 500-activity source list), and manifest_v01.json
(30 sleepers for the first build). Deterministic: same seed, same manifest.
"""
import csv, json, os, sys, random, re
HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'data')
os.makedirs(D, exist_ok=True)
SKILLS = {s['id']: s for s in json.load(open(os.path.join(D, 'skills.json')))}

IND = {
 'Retail & Sales':['logistics','diplomacy'],'Food & Beverage':['cooking','botany'],
 'Office & Administration':['logistics','comms'],'Business & Management':['leadership','logistics'],
 'Accounting & Finance':['logistics','leadership'],'Human Resources & Recruiting':['diplomacy','counsel'],
 'Computers & IT':['electrical','comms'],'Data & Research':['research','comms'],
 'Healthcare Practitioners':['medicine','surgery'],'Healthcare Support & Services':['medicine','childcare'],
 'Mental Health & Social Services':['counsel','medicine'],'Education & Training':['teaching','childcare'],
 'Law, Government & Civic Work':['diplomacy','security'],'Public Safety & Security':['security','marksmanship'],
 'Construction & Building Trades':['repair','mining'],'Maintenance & Repair':['repair','electrical'],
 'Transportation & Logistics':['piloting','logistics'],'Manufacturing & Production':['fabricating','repair'],
 'Engineering & Architecture':['repair','fabricating'],'Science & Environment':['research','chemistry'],
 'Arts, Design & Media':['arts','comms'],'Entertainment, Sports & Recreation':['arts','survival'],
 'Personal Care & Hospitality':['counsel','cooking'],'Agriculture, Animals & Outdoors':['botany','animal_care'],
 'Marketing, Communications & Nonprofit':['comms','diplomacy'],
}
KEY = [
 (r'pilot|aviat|flight',['piloting','navigation']),(r'air traffic',['navigation','comms']),
 (r'astronom|astrophys',['astrogation','research']),(r'surgeon',['surgery','medicine']),
 (r'physical therap|occupational therap|respiratory therap',['medicine','counsel']),(r'nurse|physician|paramedic|\bemt\b|doctor',['medicine','surgery']),(r'veterinar|animal|zoo',['animal_care','breeding']),
 (r'chef|cook|baker',['cooking','botany']),(r'electric',['electrical','repair']),
 (r'teacher|instructor|professor|tutor',['teaching','research']),(r'police|officer|guard|detective',['security','marksmanship']),
 (r'\bminers?\b|mining|driller',['mining','eva']),(r'chemist|chemical',['chemistry','research']),
 (r'geolog',['geology','research']),(r'biolog|ecolog|microbio',['xenobiology','research']),
 (r'farm|agricult|botan|horticult|landscap|garden',['botany','animal_care']),
 (r'hvac|plumb|water treatment|wastewater',['life_systems','repair']),
 (r'weld|machinist|fabricat',['fabricating','repair']),(r'counsel|therap|social worker|chaplain|clergy|pastor',['counsel','diplomacy']),
 (r'child|nanny|daycare|preschool',['childcare','teaching']),(r'diver|lifeguard|fisher',['eva','aquaculture']),
 (r'software|developer|network|systems admin|it ',['electrical','comms']),(r'manager|director|executive|supervisor',['leadership','logistics']),
 (r'pharmac',['medicine','chemistry']),(r'firefight',['security','eva']),(r'dentist|hygienist',['medicine','surgery']),
 (r'mechanic|technician',['repair','electrical']),(r'truck|courier|dispatcher',['logistics','piloting']),
 (r'artist|designer|musician|actor|writer|photograph',['arts','comms']),
]
jobs = list(csv.DictReader(open(os.path.join(HERE,'500_distinct_US_job_roles.csv'), encoding='utf-8-sig')))
jrows = []
for j in jobs:
    t = j['Job role'].lower()
    sk = next((s for rx,s in KEY if re.search(rx, t)), IND[j['Industry / Field']])
    jrows.append({'job':j['Job role'],'industry':j['Industry / Field'],'skill1':sk[0],'skill2':sk[1],
                  'dept':SKILLS[sk[0]]['dept'],'match':'keyword' if any(re.search(rx,t) for rx,_ in KEY) else 'industry'})
with open(os.path.join(D,'jobs_to_departments.csv'),'w',newline='',encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(jrows[0])); w.writeheader(); w.writerows(jrows)

# ---- 500-activity source pool: category-level triage with keyword overrides
CAT = {
 'Transportation & Travel':('reskin','corridors / tram / shuttle travel'),'Yardwork & Gardening':('reskin','hydroponics & arboretum'),
 'Outdoor Recreation & Nature':('colony','planet-side'),'Entertainment, Events & Tourism':('reskin','theater, archive, commons'),
 'Shopping & Purchases':('reskin','commissary & swap meet'),'Errands & Appointments':('reskin','quartermaster, med bay, council'),
 'Business & Money Management':('reskin','ration credits'),'Phone, Messaging & Internet':('reskin','shipnet & intercom'),
 'Television, Movies & Audio':('reskin','holo-archive'),'Paid Work & Career':('keep','duty shifts'),
}
CUT = r'car\b|drive a car|motorcycle|airplane|ferry|carpool|gps|taxi|rideshare|lawn|gutter|insurance|loan|mechanic|notarized|renew identification|coupons|sunscreen|amusement park|book lodging'
COL = r'camp|fishing|hunting|kayak|sail|paddleboard|surf|snorkel|scuba|horseback|hike|swim laps|visit a park|sightseeing|historic site'
pool = list(csv.DictReader(open(os.path.join(HERE,'500_everyday_activities_with_durations.csv'), encoding='utf-8-sig')))
prow = []
for a in pool:
    t = a['Activity'].lower()
    dec, note = CAT.get(a['Category'], ('keep',''))
    if re.search(CUT, t): dec, note = 'cut', 'no place aboard'
    elif re.search(COL, t): dec, note = 'colony', 'planet-side'
    prow.append({'id':a['ID'],'category':a['Category'],'activity':a['Activity'],'typicalMin':a['Typical (min)'],
                 'decision':dec,'notes':note,'inGameAlready':''})
with open(os.path.join(D,'activity_pool_triage.csv'),'w',newline='',encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(prow[0])); w.writeheader(); w.writerows(prow)

# ---- manifest v0.1: 30 sleepers
R = random.Random(20261206)
FIRST_F = ['Amara','Lena','Priya','Sofia','Mei','Ines','Hana','Yara','Nadia','Grace','Rosa','Freya','Ayesha','Lucía','Keiko','Zainab','Ruth','Elif','Mara','June','Ada','Noor','Sana','Tova','Imani','Wren','Ilse','Dalia']
FIRST_M = ['Mateo','Kwame','Arjun','Jonah','Tariq','Wei','Diego','Elias','Omar','Rafael','Sven','Kenji','Malik','Theo','Ivan','Santiago','Femi','Hamid','Luca','Noah','Bram','Rhys','Jae','Caleb','Anton','Idris','Silas','Marco']
LAST = ['Okafor','Lindqvist','Raman','Moreau','Chen','Halvorsen','Nakamura','Haddad','Petrov','Alvarez','Mensah','Kowalski','Ibrahim','Sato','Reyes','Brennan','Adeyemi','Novak','Castillo','Varga','Osei','Fischer','Tanaka','Morales','Kaur','Dubois','Abara','Lund','Quispe','Farouk','Holt','Ferreira','Mwangi','Ozturk','Clay','Vance']
ORIGINS = ['Earth (Lagos)','Earth (Lima)','Earth (Osaka)','Earth (Ozarks)','Earth (Lisbon)','Mars (Tharsis)','Mars (Hellas Basin)','Luna (Shackleton)','Ceres Station','Titan (Kraken Shore)','Europa Under-ice','Proxima b','Kepler Belt habitats','Ganymede Yards']
TRAITS = ['social','ambition','kindness','impulse','creativity','drive','vice','romance']
INTERESTS = ['painting','music','writing','gaming','tv','gardening','fishing','cooking','fitness','reading','tinkering','internet','faith','volunteering','nightlife','dancing','collecting','outdoors']
GOALS = ['rich','artist','family','fame','helper','builder','explorer','peace']
STATS = ['might','agility','wit','grit','tech','presence']
SECRETS = ['', '', '', '', 'stowaway: not on the original roster', 'falsified medical record', 'AI flagged them for early waking and won\'t say why', 'was demoted before launch', 'carries a sealed personal relic', 'has a sibling listed as dead who is aboard']
# guarantee the first-act puzzle pieces exist
CORE = ['cryo_tech','medicine','repair','life_systems','botany','piloting','cooking','research','electrical','reactor_ops',
        'navigation','animal_care','teaching','security','mining','xenobiology','counsel','fabricating','logistics','surgery']
by_skill = {}
for r in jrows:
    if r['match']=='keyword': by_skill.setdefault(r['skill1'], []).append(r)
SAFE_EXTRA = [k for k in SKILLS if k not in ('surgery','reactor_ops','cryo_tech')]
used_first, used_last = set(), set()
def uniq(pool, used):
    c=[x for x in pool if x not in used] or pool
    v=R.choice(c); used.add(v); return v
secrets_pool = [x for x in SECRETS if x]; R.shuffle(secrets_pool)

people = []
for i in range(30):
    core = CORE[i] if i < len(CORE) else None
    if core == 'cryo_tech':
        job = {'job':'Cryogenics Technician','industry':'Healthcare Support & Services','skill1':'cryo_tech','skill2':'medicine','dept':'medical'}
    elif core and core in by_skill:
        pref = {'piloting':r'pilot','mining':r'mining|\bminer','medicine':r'nurse|physician|paramedic','cooking':r'chef|cook',
                'repair':r'mechanic|maintenance','security':r'police|security|guard'}.get(core)
        cands = [j for j in by_skill[core] if pref and re.search(pref, j['job'].lower())] or by_skill[core]
        job = R.choice(cands)
    elif core:
        job = {'job':SKILLS[core]['label']+' specialist','industry':'(ship-trained)','skill1':core,'skill2':'repair','dept':SKILLS[core]['dept']}
    else:
        job = R.choice(jrows)
    gender = R.choice(['woman','man'])
    first = uniq(FIRST_F if gender=='woman' else FIRST_M, used_first)
    stats = {s:1 for s in STATS}
    for _ in range(10): stats[R.choice(STATS)] += 1
    for sk in (job['skill1'], job['skill2']):
        st = SKILLS[sk]['stat']; stats[st] = min(5, stats[st]+1)
    skills = {job['skill1']: R.randint(3,5), job['skill2']: R.randint(1,3)}
    for _ in range(R.randint(0,2)):
        s = R.choice(SAFE_EXTRA); skills[s] = max(skills.get(s,0), R.randint(1,2))
    hollow = {z: R.randint(2,14) for z in ['head','torso','arms','legs','internal']}
    people.append({
     'id': f'S{i+1:03d}', 'pod': f'A-{(i//10)+1}-{(i%10)+1:02d}',
     'name': {'first':first,'last':uniq(LAST, used_last)}, 'gender':gender,
     'attraction': R.choice(['men','women','both']) if R.random()<0.25 else ('men' if gender=='woman' else 'women'),
     'ageAtSleep': R.randint(19,58), 'origin': R.choice(ORIGINS),
     'earthProfession': job['job'], 'industry': job['industry'], 'dept': job['dept'],
     'stats': stats, 'skills': skills,
     'traits': {t: R.randint(5,95) for t in TRAITS},
     'interests': R.sample(INTERESTS, R.randint(2,3)), 'goal': R.choice(GOALS),
     'podCondition': R.randint(45,100), 'fileIntegrity': R.randint(30,100),
     'revivalDays': R.randint(2,7), 'exposure': {'hollow': hollow},
     'family': [], 'secret': secrets_pool.pop() if (i%5==2 and secrets_pool) else '',
     'aiPriority': R.randint(0,100),
    })
# a few family links across pods
def link(a,b,rel,back):
    people[a]['family'].append({'id':people[b]['id'],'rel':rel}); people[b]['family'].append({'id':people[a]['id'],'rel':back})
link(3,17,'spouse','spouse'); link(8,22,'sibling','sibling'); link(12,27,'parent','child'); people[27]['ageAtSleep']=min(people[27]['ageAtSleep'],people[12]['ageAtSleep']-19) or 19
people[27]['ageAtSleep']=max(19,people[27]['ageAtSleep'])
people[12]['ageAtSleep']=max(people[12]['ageAtSleep'], people[27]['ageAtSleep']+19)
for p in (people[3],people[17]):
    p['attraction'] = 'both'
people[22]['name']['last']=people[8]['name']['last']; people[27]['name']['last']=people[12]['name']['last']
people[22]['secret']='listed as dead on the manifest; their sibling '+people[8]['name']['first']+' does not know they are aboard'
for p in people:
    if p['secret'].startswith('has a sibling listed'): p['secret']=''
# one failing pod to create early pressure
people[9]['podCondition'] = 18
json.dump({'version':'0.0.1-phase0','note':'First 30 of ~300. Captain (the player) is created separately and wakes first.','sleepers':people},
          open(os.path.join(D,'manifest_v01.json'),'w',encoding='utf-8'), indent=1, ensure_ascii=False)
from collections import Counter
print('jobs',len(jrows),'pool',Counter(r['decision'] for r in prow),'manifest',len(people),'depts',Counter(p['dept'] for p in people))
