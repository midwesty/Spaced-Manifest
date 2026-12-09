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

# ---- v0.45: the full manifest. The first 30 stay exactly as they are; 270 more are added with a real mix:
#      ~10% military, security and adventurers; 15% science and medicine; 20% engineers and techs;
#      15% farming, food and life support; 40% ordinary city jobs, each with a ship-tech version. Adults only.
R2 = random.Random(20261208)
FF = ['Aaliyah','Abena','Adaeze','Agnieszka','Aiko','Alejandra','Amaya','Anahí','Anja','Aroha','Astrid','Ayumi','Beatriz','Bisi','Camila','Carmen','Chiamaka','Chloé','Daniela','Darya','Dilnoza','Ebele','Elena','Esi','Farah','Fatima','Gabriela','Galina','Hadiza','Halima','Hiba','Ilse','Inga','Isabela','Jamila','Jia','Kalani','Kamala','Karin','Laila','Leilani','Liang','Lior','Lucia','Maali','Mahina','Malia','Mariam','Marisol','Meera','Mirela','Nalani','Nia','Noa','Nkechi','Olga','Paloma','Pania','Qing','Rania','Rewa','Sakura','Salma','Sanne','Saoirse','Shirin','Siobhan','Sun-hee','Svetlana','Tamar','Tanvi','Thandiwe','Tiponi','Ulla','Valentina','Vanessa','Xiomara','Yasmin','Yuki','Zara','Zeynep','Zhen','Zodwa']
FM = ['Abdi','Adebayo','Ahmed','Akira','Alejandro','Amir','Anders','Aryan','Bao','Bilal','Bongani','Bruno','Cheng','Chidi','Dawit','Dmitri','Emeka','Emre','Erik','Ezra','Faisal','Felipe','Gustavo','Haruto','Hemi','Hiroshi','Ibrahim','Ikaika','Isaac','Jabari','Jakub','Javier','Joaquín','Kai','Kamau','Karan','Kofi','Lars','Leandro','Levan','Liam','Lorenzo','Makoa','Manuel','Marek','Matías','Mehmet','Mikael','Minh','Nikolai','Nnamdi','Obinna','Oscar','Pablo','Paora','Quang','Rahim','Raúl','Reza','Rohan','Ruslan','Samir','Sebastián','Seo-jun','Sipho','Stefan','Tama','Tendai','Tomás','Tunde','Viktor','Wiremu','Xavier','Yaw','Yusuf','Zhiwei','Zoltan']
LL = ['Abara','Achterberg','Adewale','Afolabi','Agarwal','Ahn','Al-Masri','Andersen','Aoki','Asante','Bakr','Banerjee','Barros','Bauer','Bhatt','Boateng','Castro','Chaudhry','Cho','Cruz','Dahl','Diallo','Dlamini','Doğan','Dubois','Ekwueme','Eriksen','Espinoza','Farouk','Ferreira','Fujita','Gallo','García','Ghosh','Gonzaga','Grünwald','Gupta','Hakimi','Hansen','Herrera','Ho','Hussein','Iyer','Jansen','Jiménez','Kahale','Kapoor','Kariuki','Kato','Kaur','Khan','Kim','Kovač','Kumar','Lam','Larsen','Le','Lee','Lopes','Maher','Majumdar','Makoa','Mbeki','Medina','Mendes','Mohammed','Molina','Murphy','Mwale','Nair','Ng','Nguyen','Nieminen','Nwosu','Oduya','Ogunleye','Okonkwo','Olsen','Ortiz','Özdemir','Park','Patel','Pereira','Popescu','Quispe','Rahman','Ramírez','Rossi','Saito','Salazar','Santos','Schmidt','Sharma','Silva','Singh','Sokolov','Suzuki','Tanaka','Tau','Te Rangi','Torres','Tran','Uchenna','Usman','Vasquez','Wang','Watanabe','Wiśniewska','Wu','Yamamoto','Yilmaz','Zhang','Zulu']
ORIG2 = ORIGINS + ['Earth (Nairobi)','Earth (Manila)','Earth (Reykjavík)','Earth (São Paulo)','Earth (Mumbai)','Earth (Auckland)','Earth (Cairo)','Earth (Seoul)','Earth (Oaxaca)','Earth (Accra)','Earth (Kraków)','Earth (Hilo)','Mars (Valles Marineris)','Luna (Tranquility)','Callisto Deep','Vesta Mines']
TWIST = {
 'Retail & Sales':'runs a counter at the commissary', 'Food & Beverage':'works the galley synth-lines', 'Office & Administration':'keeps the ship’s records on a slate',
 'Business & Management':'organizes work crews', 'Accounting & Finance':'tracks ration credits and stores', 'Human Resources & Recruiting':'matches people to posts',
 'Computers & IT':'tends the shipnet and its terminals', 'Data & Research':'mines the ship’s sensor logs', 'Healthcare Practitioners':'works the med bay with a diagnostic bed',
 'Healthcare Support & Services':'helps in the med bay and cryo', 'Mental Health & Social Services':'counsels a crew far from home', 'Education & Training':'teaches with holo-lessons',
 'Law, Government & Civic Work':'helps the council and the steward', 'Public Safety & Security':'keeps order in the corridors', 'Construction & Building Trades':'builds decks and fittings',
 'Maintenance & Repair':'keeps the ship’s systems alive', 'Transportation & Logistics':'moves cargo between decks and craft', 'Manufacturing & Production':'runs the fabricators',
 'Engineering & Architecture':'designs refits and new modules', 'Science & Environment':'runs experiments in the labs', 'Arts, Design & Media':'makes holo-art and shows for the commons',
 'Entertainment, Sports & Recreation':'keeps the crew entertained', 'Personal Care & Hospitality':'looks after people in the lounges', 'Agriculture, Animals & Outdoors':'tends hydroponics and the pens',
 'Marketing, Communications & Nonprofit':'runs ship announcements and the Daily Gale',
}
MIL = [('Marine, Gale Defense Corps','security','marksmanship'),('Colonial scout','survival','eva'),('Expedition guide','survival','navigation'),('Search-and-rescue specialist','eva','medicine'),
       ('Drone operator','electrical','marksmanship'),('Ship’s armorer','fabricating','marksmanship'),('Boarding specialist','security','eva'),('Bounty tracker','security','survival'),
       ('Gunnery officer','marksmanship','electrical'),('Survival instructor','survival','teaching'),('Militia sergeant','leadership','marksmanship'),('Wilderness medic','medicine','survival')]
BUCKET = {'mil':{'security','marksmanship','survival','eva','piloting'}, 'sci':{'research','xenobiology','chemistry','geology','medicine','surgery','astrogation','cryo_tech'},
          'eng':{'repair','electrical','fabricating','reactor_ops','mining','life_systems','navigation'}, 'food':{'botany','animal_care','cooking','aquaculture','breeding'}}
def bucket_of(sk): return next((b for b,s in BUCKET.items() if sk in s), 'city')
pools = {b: [r for r in jrows if bucket_of(r['skill1']) == b] for b in ['mil','sci','eng','food','city']}
pools['mil'] += [{'job':j,'industry':'(ship-trained)','skill1':a,'skill2':b,'dept':SKILLS[a]['dept']} for j,a,b in MIL] * 2
PLAN = [('mil',27),('sci',40),('eng',54),('food',40),('city',109)]
SECRETS2 = ['stowaway: not on the original roster','falsified medical record','AI flagged them for early waking and won’t say why','was demoted before launch','carries a sealed personal relic',
            'paid someone to get a pod','was a fugitive on Earth','smuggled seeds aboard','is not who their file says','keeps a diary addressed to someone who stayed behind','swapped pods with a stranger at launch','was meant to be the captain']
TWIST_MIL = 'trained for the Gale’s defense and away teams'
new = []
used_full = {(p['name']['first'], p['name']['last']) for p in people}
idx = 30
order = [b for b,n in PLAN for _ in range(n)]; R2.shuffle(order)
for b in order:
    job = R2.choice(pools[b]) if pools[b] else R2.choice(jrows)
    gender = R2.choice(['woman','man'])
    while True:
        first = R2.choice(FF if gender == 'woman' else FM); last = R2.choice(LL)
        if (first, last) not in used_full: used_full.add((first, last)); break
    stats = {s:1 for s in STATS}
    for _ in range(10): stats[R2.choice(STATS)] += 1
    for sk in (job['skill1'], job['skill2']):
        st = SKILLS[sk]['stat']; stats[st] = min(5, stats[st]+1)
    skills = {job['skill1']: R2.randint(2,5), job['skill2']: R2.randint(1,3)}
    for _ in range(R2.randint(0,2)):
        s2 = R2.choice(SAFE_EXTRA); skills[s2] = max(skills.get(s2,0), R2.randint(1,2))
    bank, rack, slot = 'ABCDEFGHIJ'[idx // 30], (idx % 30) // 10 + 1, idx % 10 + 1
    pc = R2.randint(50,100) if R2.random() > 0.08 else R2.randint(22,48)
    new.append({
     'id': f'S{idx+1:03d}', 'pod': f'{bank}-{rack}-{slot:02d}', 'name': {'first':first,'last':last}, 'gender':gender,
     'attraction': R2.choice(['men','women','both']) if R2.random()<0.25 else ('men' if gender=='woman' else 'women'),
     'ageAtSleep': R2.randint(19,64), 'origin': R2.choice(ORIG2),
     'earthProfession': job['job'], 'industry': job['industry'], 'dept': job['dept'],
     'shipRole': TWIST_MIL if b == 'mil' and job['industry'] == '(ship-trained)' else TWIST.get(job['industry'], 'helps wherever they are needed'),
     'stats': stats, 'skills': skills, 'traits': {t: R2.randint(5,95) for t in TRAITS},
     'interests': R2.sample(INTERESTS, R2.randint(2,3)), 'goal': R2.choice(GOALS),
     'podCondition': pc, 'fileIntegrity': R2.randint(30,100), 'revivalDays': R2.randint(2,7),
     'exposure': {'hollow': {z: R2.randint(2,14) for z in ['head','torso','arms','legs','internal']}},
     'family': [], 'secret': R2.choice(SECRETS2) if R2.random() < 0.12 else '', 'aiPriority': R2.randint(0,100), 'mix': b,
    })
    idx += 1
for p in people: p.setdefault('shipRole', TWIST.get(p['industry'], 'trained for the ship'))
allp = people + new
def link2(a, b, rel, back):
    a['family'].append({'id': b['id'], 'rel': rel}); b['family'].append({'id': a['id'], 'rel': back})
free = new[:]; R2.shuffle(free)
def take(cond):
    for i, p in enumerate(free):
        if cond(p) and not p['family']: return free.pop(i)
for _ in range(14):   # couples
    a = take(lambda p: True); b = take(lambda p: p['gender'] != a['gender'] or R2.random() < 0.15)
    if not (a and b): break
    link2(a, b, 'spouse', 'spouse'); a['attraction'] = 'both' if a['attraction'] == 'both' else ('men' if b['gender'] == 'man' else 'women'); b['attraction'] = b['attraction'] if b['attraction'] == 'both' else ('men' if a['gender'] == 'man' else 'women')
    if R2.random() < 0.5: b['name']['last'] = a['name']['last']
for _ in range(8):    # siblings
    a = take(lambda p: True); b = take(lambda p: abs(p['ageAtSleep'] - a['ageAtSleep']) < 12)
    if not (a and b): break
    link2(a, b, 'sibling', 'sibling'); b['name']['last'] = a['name']['last']
for _ in range(5):    # a parent and their grown child
    c = take(lambda p: p['ageAtSleep'] <= 40); par = take(lambda p: p['ageAtSleep'] >= c['ageAtSleep'] + 20)
    if not (c and par): break
    link2(par, c, 'parent', 'child'); c['name']['last'] = par['name']['last']
json.dump({'version':'0.45','note':'300 sleepers. The first 30 are the original core; the rest are generated (same seed, same manifest). Adults only. The captain is created separately and wakes first.','sleepers':allp},
          open(os.path.join(D,'manifest_v01.json'),'w',encoding='utf-8'), indent=1, ensure_ascii=False)
print('full manifest', len(allp), Counter(p.get('mix','core') for p in allp), 'families', sum(len(p['family']) for p in allp) // 2)
