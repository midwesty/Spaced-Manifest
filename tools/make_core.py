"""Builds the core Phase 0 data for SPACED: Manifest (departments, skills, rooms,
resources, duties, ship leisure, colony culture seeds, missions, planets, config).
All numbers are first-pass tuning values, meant to be edited in the Builder.
"""
import json, os, sys
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'data')
os.makedirs(D, exist_ok=True)
def save(name, obj):
    json.dump(obj, open(os.path.join(D, name), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

STATS = [
 {"id":"might","label":"Might","about":"strength, heavy labor"},
 {"id":"agility","label":"Agility","about":"speed, balance, piloting hands"},
 {"id":"wit","label":"Wit","about":"reasoning, research, navigation"},
 {"id":"grit","label":"Grit","about":"toughness, endurance, hazard resistance"},
 {"id":"tech","label":"Tech","about":"machines, repair, systems"},
 {"id":"presence","label":"Presence","about":"leadership, persuasion, care"},
]

DEPTS = [
 ("command","Command","bridge"),("helm","Helm & Navigation","bridge"),("flight","Flight","hangar"),
 ("engineering","Engineering","reactor"),("life_support","Life Support","air_scrubber"),
 ("agriculture","Agriculture","hydroponics"),("husbandry","Husbandry","husbandry"),
 ("medical","Medical","medbay"),("science","Science","lab"),("fabrication","Fabrication","fabricator"),
 ("logistics","Logistics","quartermaster"),("galley","Galley","galley"),("security","Security","brig"),
 ("education","Education","schoolroom"),("comms","Comms","comms"),("eva","EVA & Mining","mining_bay"),
 ("culture","Culture & Faith","chapel"),
]

# skill id, label, dept, primary stat, secondary stat
SKILLS = [
 ("leadership","Leadership","command","presence","wit"),("diplomacy","Diplomacy","command","presence","wit"),
 ("piloting","Piloting","flight","agility","wit"),("navigation","Navigation","helm","wit","tech"),
 ("astrogation","Astrogation","helm","wit","tech"),("reactor_ops","Reactor ops","engineering","tech","grit"),
 ("repair","Repair","engineering","tech","might"),("electrical","Electrical","engineering","tech","wit"),
 ("life_systems","Life systems","life_support","tech","wit"),("botany","Botany","agriculture","wit","grit"),
 ("aquaculture","Aquaculture","agriculture","wit","agility"),("animal_care","Animal care","husbandry","presence","grit"),
 ("breeding","Breeding","husbandry","wit","presence"),("medicine","Medicine","medical","wit","presence"),
 ("surgery","Surgery","medical","agility","wit"),("cryo_tech","Cryo tech","medical","tech","wit"),
 ("research","Research","science","wit","tech"),("xenobiology","Xenobiology","science","wit","grit"),
 ("geology","Geology","science","wit","might"),("chemistry","Chemistry","science","wit","tech"),
 ("fabricating","Fabricating","fabrication","tech","agility"),("logistics","Logistics","logistics","wit","presence"),
 ("cooking","Cooking","galley","agility","presence"),("security","Security","security","might","presence"),
 ("marksmanship","Marksmanship","security","agility","grit"),("teaching","Teaching","education","presence","wit"),
 ("childcare","Childcare","education","presence","grit"),("comms","Comms","comms","tech","presence"),
 ("eva","EVA","eva","agility","grit"),("mining","Mining","eva","might","grit"),
 ("survival","Survival","eva","grit","wit"),("counsel","Counsel","culture","presence","wit"),
 ("arts","Arts","culture","presence","agility"),
]

# id, label, dept, w, h, power(+gen/-use), staff, unlock act, builds(cost), notes
ROOMS = [
 ("cryo_bay","Cryo bay","medical",4,2,-6,2,1,{"metals":0},"Holds the sleepers. Already built; upgrades add batch waking."),
 ("medbay","Med bay","medical",3,2,-3,3,1,{"metals":20,"parts":10},"Revival sickness recovery, injuries, exposure scans."),
 ("quarters","Quarters","culture",2,1,-1,0,1,{"metals":10},"Bunks for 4; upgrade to family quarters."),
 ("galley","Galley","galley",2,2,-2,2,1,{"metals":15,"parts":5},"Turns raw food into meals; morale from good cooks."),
 ("mess_hall","Mess hall","galley",3,2,-1,0,2,{"metals":20},"Social hub; eating together raises morale."),
 ("commissary","Commissary","logistics",2,1,-1,1,2,{"metals":10},"Ration pickup; ration-credit economy."),
 ("hydroponics","Hydroponics","agriculture",3,2,-4,2,1,{"metals":20,"parts":10},"Plant food and air. Alien crops once studied."),
 ("aquaculture","Aquaculture","agriculture",3,2,-3,2,2,{"metals":25,"parts":10},"Fish and algae; uses water."),
 ("arboretum","Arboretum","agriculture",4,3,-3,1,3,{"metals":40,"organics":30},"Park deck. Big morale, some air."),
 ("water_reclaimer","Water reclaimer","life_support",2,2,-3,1,1,{"metals":15,"parts":10},"Recycles water; efficiency upgrades."),
 ("air_scrubber","Air scrubber","life_support",2,1,-2,1,1,{"metals":10,"parts":10},"Removes CO2; plants help."),
 ("water_reservoir","Reservoir","life_support",3,2,0,0,3,{"metals":30},"Water storage; doubles as a swimming pool."),
 ("reactor","Reactor","engineering",3,3,20,2,1,{"metals":0},"Main power. Fuel-hungry. Accidents are rare and bad."),
 ("power_storage","Power storage","engineering",2,1,0,0,2,{"metals":15,"parts":10},"Batteries; smooths shortages."),
 ("bridge","Bridge","command",3,2,-2,2,1,{"metals":0},"Helm, viewport, star map. Captain's station."),
 ("observation","Observation deck","culture",3,1,-1,0,2,{"metals":20,"crystals":5},"Big viewport. Morale; stargazing; dates."),
 ("comms","Comms","comms",2,1,-2,1,2,{"metals":10,"parts":10},"Messages to colonies (with delay); signals."),
 ("archive","Archive","education",2,2,-1,1,2,{"metals":10,"parts":5},"Earth's library. Cross-training courses."),
 ("schoolroom","Schoolroom","education",2,2,-1,1,3,{"metals":15},"Kids' schooling; adult classes."),
 ("nursery","Crèche","education",2,1,-1,1,3,{"metals":10},"Childcare so parents can work."),
 ("chapel","Chapel","culture",2,1,-1,0,3,{"metals":10},"Faith, funerals, weddings. Faiths change on colonies."),
 ("commons","Commons","culture",3,2,-1,0,2,{"metals":15},"Meetings, markets, fairs."),
 ("lounge","Lounge","culture",2,2,-1,1,3,{"metals":15,"organics":5},"Drinks, music, gambling."),
 ("gym","Gym","culture",2,1,-1,0,2,{"metals":15},"Fitness; offsets low-gravity bone loss."),
 ("rec_deck","Rec deck","culture",3,2,-1,0,3,{"metals":25},"Sports, arcade, ring-ball."),
 ("theater","Theater","culture",3,2,-1,0,4,{"metals":25},"Screenings, plays, concerts."),
 ("studio","Studio","culture",2,1,-1,0,3,{"metals":10},"Art, pottery, music."),
 ("swap_meet","Swap meet","logistics",2,1,0,0,3,{"metals":10},"Crew trade goods for credits."),
 ("quartermaster","Quartermaster","logistics",2,2,-1,1,1,{"metals":0},"Storage, credits, contracts."),
 ("council","Council chamber","command",2,2,-1,0,3,{"metals":20},"Government; tribunals; elections."),
 ("brig","Brig","security",2,1,-1,1,3,{"metals":20,"parts":5},"Holding cells."),
 ("memorial","Memorial wall","culture",1,1,0,0,2,{"metals":5},"Names of the dead. Ashes go to the reclaimers."),
 ("laundry","Laundry","life_support",1,1,-1,0,2,{"metals":10},"Water-hungry; recycles."),
 ("grooming","Grooming station","culture",1,1,-1,1,3,{"metals":5},"Haircuts, barber."),
 ("workshop","Workshop","engineering",2,1,-2,1,1,{"metals":10,"parts":5},"Repairs, parts, tinkering."),
 ("fabricator","Fabricator","fabrication",2,2,-4,1,2,{"metals":30,"parts":20},"Makes parts, gear, furniture, clothes."),
 ("hangar","Hangar","flight",4,2,-3,2,2,{"metals":50,"parts":20},"Shuttles and mission craft. Pilots need this."),
 ("eva_airlock","EVA airlock","eva",1,1,-1,0,2,{"metals":15,"parts":10},"Spacewalks, hull repair."),
 ("mining_bay","Mining bay","eva",3,2,-4,2,2,{"metals":40,"parts":20},"Refines ore and ice from missions."),
 ("lab","Research lab","science",2,2,-3,2,2,{"metals":20,"parts":15},"Research points; scans; tech."),
 ("xeno_lab","Xenobiology lab","science",3,2,-3,2,1,{"metals":30,"parts":20,"crystals":5},"Study captured species: materials, medicine, food."),
 ("husbandry","Husbandry bay","husbandry",3,2,-2,2,1,{"metals":40,"parts":10},"Domesticate and breed species; new meats."),
 ("mutation_lab","Mutation lab","science",2,2,-4,2,1,{"metals":40,"parts":30,"crystals":15,"exotics":5},"Targeted exposure experiments. Controversial."),
 ("training_sim","Training sim","education",2,1,-3,1,3,{"metals":20,"parts":20,"crystals":5},"Faster cross-training."),
 ("ai_core","AI core","command",2,2,-5,0,1,{"metals":0},"The AI. Glassform crystals upgrade it."),
 ("lift","Lift","logistics",1,1,-1,0,1,{"metals":10},"Links decks. People pass through it."),
 ("docking_bay","Docking bay","flight",2,2,-2,1,1,{"metals":40,"parts":15},"A docking collar through the hull: your shuttles and visiting craft tie up here. Needs an outside wall."),
 ("gun_pod","Gunner pod","security",1,1,-1,1,1,{"metals":30,"parts":15},"A crewed gun turret on the hull, reached through a hatch here. Drones can run it at half strength if no one is assigned. Needs an outside wall."),
 ("drone_bay","Drone bay","security",2,2,-3,1,1,{"metals":40,"parts":30},"CAM's drones launch from racks on the hull: they run unmanned gunner pods at half strength and patrol for damage. Needs an outside wall."),
 ("seed_vault","Seed vault","husbandry",2,1,-1,0,1,{"metals":40,"parts":20},"Frozen embryos and DNA of every Earth animal the ship carries. Irreplaceable."),
 ("captains_quarters","Captain's quarters","command",2,2,-1,0,1,{"metals":30,"parts":10},"The captain's own room: more space for decor, aquariums and trophies. Passes down the captain line. One per ship."),
 ("habitat","Alien habitat","culture",2,2,-3,1,1,{"metals":40,"parts":20,"chemicals":5},"A sealed room tuned to one people's home world: its heat, wet, soil or light. Crew from that world live here (4 per room). Retune it any time."),
 ("cloning_lab","Cloning lab","science",2,2,-4,1,1,{"metals":60,"parts":40,"crystals":10,"exotics":10},"Grows animals and people from the gene vault. Animals take days, people take weeks. A clone has the body, never the memories."),
]

RESOURCES = [
 ("air","Air","life","life support, plants","everyone, always",{"perPersonPerDay":1.0}),
 ("water","Water","life","reclaimer, ice, ocean worlds","drinking, hygiene, crops",{"perPersonPerDay":3.0}),
 ("food","Food","life","hydroponics, aquaculture, husbandry, missions","meals",{"perPersonPerDay":1.0}),
 ("power","Power","ship","reactor, storage, bioelectric worlds","every room",{}),
 ("fuel","Fuel","ship","gas giants, fuel ices (cryonic)","reactor, travel, shuttles",{}),
 ("metals","Metals","material","asteroids, magnetic & volcanic worlds","building, parts",{}),
 ("ice","Ice & volatiles","material","comets, cryonic worlds","water, fuel, coolant",{}),
 ("silicates","Silicates","material","rocky worlds, glassform","glass, optics, building",{}),
 ("organics","Organics","material","fungal & abyssal worlds, compost","crops, fabric, medicine",{}),
 ("chemicals","Chemicals","material","corrosive & volcanic worlds","medicine, fuel catalysts",{}),
 ("crystals","Crystals","rare","glassform worlds","optics, AI upgrades, training sim",{}),
 ("exotics","Exotics","rare","hollow relics, parasitic samples, xeno research","advanced tech, mutation lab",{}),
 ("parts","Spare parts","made","fabricator, salvage","repairs, upgrades; everything wears out",{}),
 ("medicine","Medicine","made","med bay, xeno lab","injuries, illness, exposure treatment",{}),
 ("research","Research","knowledge","labs, surveys, specimens","unlocks",{}),
 ("specimens","Specimens","knowledge","capture missions","xeno lab study, husbandry",{}),
 ("credits","Ration credits","social","issued by command","the crew's internal economy (Humanaquarium money system)",{}),
]

# id, label, dept, room, skill, shift hours, output, risk, exposure
DUTIES = [
 ("helm_watch","Standing helm watch","helm","bridge","navigation",8,"safe travel; event warnings","low",""),
 ("plot_course","Plotting a course","helm","bridge","astrogation",4,"faster, safer travel","low",""),
 ("command_watch","Standing command watch","command","bridge","leadership",8,"crew efficiency","low",""),
 ("council_session","Sitting in council","command","council","diplomacy",3,"policy, stability","low",""),
 ("reactor_shift","Reactor shift","engineering","reactor","reactor_ops",8,"power","medium","volcanic:internal:low"),
 ("refuel_reactor","Refueling the reactor","engineering","reactor","reactor_ops",3,"power uptime","medium",""),
 ("repair_rounds","Repair rounds","engineering","workshop","repair",6,"fewer breakdowns","low",""),
 ("fix_breakdown","Fixing a breakdown","engineering","anywhere","repair",3,"restores a room","medium",""),
 ("rewire","Rewiring a deck","engineering","anywhere","electrical",4,"power efficiency","medium","bioelectric:arms:low"),
 ("scrubber_maint","Scrubber maintenance","life_support","air_scrubber","life_systems",4,"air","low",""),
 ("water_reclaim","Water reclaim shift","life_support","water_reclaimer","life_systems",6,"water","low",""),
 ("leak_check","Checking for leaks","life_support","anywhere","life_systems",2,"prevents air/water loss","low",""),
 ("plant_beds","Planting grow beds","agriculture","hydroponics","botany",4,"food (later)","low",""),
 ("tend_crops","Tending crops","agriculture","hydroponics","botany",6,"food, air","low","fungal:internal:trace"),
 ("harvest_crops","Harvesting","agriculture","hydroponics","botany",4,"food","low",""),
 ("crossbreed_crops","Crossbreeding crops","agriculture","hydroponics","botany",4,"new crop strains","low",""),
 ("fish_tanks","Working the fish tanks","agriculture","aquaculture","aquaculture",6,"food","low",""),
 ("feed_herd","Feeding the herd","husbandry","husbandry","animal_care",3,"animal health","low",""),
 ("muck_pens","Mucking the pens","husbandry","husbandry","animal_care",3,"animal health, organics","low",""),
 ("tame_specimen","Taming a specimen","husbandry","husbandry","animal_care",4,"domestication progress","high","varies"),
 ("breed_animals","Breeding animals","husbandry","husbandry","breeding",4,"new breeds, meat, wool","medium","varies"),
 ("slaughter","Butchering","husbandry","husbandry","animal_care",3,"meat","low",""),
 ("med_shift","Med bay shift","medical","medbay","medicine",8,"healing","low",""),
 ("surgery_op","Performing surgery","medical","medbay","surgery",4,"saves lives","high",""),
 ("revive_sleeper","Reviving a sleeper","medical","cryo_bay","cryo_tech",6,"a new crew member","medium","hollow:internal:low"),
 ("pod_maint","Pod maintenance","medical","cryo_bay","cryo_tech",4,"slows pod failure","low","hollow:internal:trace"),
 ("exposure_scan","Running exposure scans","medical","medbay","medicine",2,"reveals EP; early warning","low",""),
 ("research_shift","Research shift","science","lab","research",6,"research","low",""),
 ("analyze_samples","Analyzing samples","science","lab","geology",4,"planet data","low","varies"),
 ("dissect_specimen","Studying a specimen","science","xeno_lab","xenobiology",6,"materials, medicine, food unlocks","medium","varies"),
 ("synth_medicine","Synthesizing medicine","science","xeno_lab","chemistry",4,"medicine","medium","corrosive:arms:low"),
 ("mutation_trial","Running a mutation trial","science","mutation_lab","xenobiology",6,"targeted mutation","high","chosen"),
 ("fab_parts","Fabricating parts","fabrication","fabricator","fabricating",6,"parts","low",""),
 ("fab_gear","Fabricating gear","fabrication","fabricator","fabricating",6,"suits, tools, weapons","low",""),
 ("inventory","Taking inventory","logistics","quartermaster","logistics",4,"fewer losses","low",""),
 ("ration_desk","Running the ration desk","logistics","commissary","logistics",6,"fair distribution, morale","low",""),
 ("cook_meals","Cooking for the crew","galley","galley","cooking",6,"meals, morale","low",""),
 ("bake_bread_duty","Baking for the crew","galley","galley","cooking",4,"morale","low",""),
 ("security_patrol","Security patrol","security","anywhere","security",8,"less crime","medium",""),
 ("guard_brig","Guarding the brig","security","brig","security",8,"holds prisoners","low",""),
 ("teach_class","Teaching class","education","schoolroom","teaching",6,"kids' skills","low",""),
 ("run_creche","Running the crèche","education","nursery","childcare",8,"frees parents to work","low",""),
 ("mentor_trainee","Training an apprentice","education","anywhere","teaching",4,"cross-trains someone","low",""),
 ("comms_watch","Comms watch","comms","comms","comms",8,"messages, signals","low",""),
 ("decode_signal","Decoding a signal","comms","comms","comms",4,"discoveries","low",""),
 ("hull_walk","Hull walk","eva","eva_airlock","eva",4,"hull repair","high","hollow:all:medium"),
 ("refine_ore","Refining ore","eva","mining_bay","mining",6,"metals","medium","magnetic:arms:low"),
 ("process_ice","Processing ice","eva","mining_bay","mining",6,"water, fuel","medium","cryonic:arms:low"),
 ("prep_mission","Prepping a mission","flight","hangar","piloting",4,"better mission odds","low",""),
 ("shuttle_maint","Shuttle maintenance","flight","hangar","repair",4,"fewer mission failures","low",""),
 ("flight_drills","Flight drills","flight","hangar","piloting",3,"pilot skill","medium",""),
 ("gun_crew","Manning a gunner pod","security","gun_pod","marksmanship",8,"defense","medium",""),
 ("drone_ops","Running the drones","security","drone_bay","electrical",8,"drone coverage, hull patrols","low",""),
 ("dock_crew","Working the docking bay","flight","docking_bay","logistics",6,"faster loading, more cargo","low",""),
 ("personnel_officer","Personnel officer","command","bridge","leadership",8,"staffs the ship by your policy","low",""),
 ("cryo_officer","Cryo officer","medical","cryo_bay","cryo_tech",8,"wakes sleepers by your policy","low",""),
 ("lead_service","Leading a service","culture","chapel","counsel",2,"morale, faith","low",""),
 ("counsel_crew","Counseling crew","culture","medbay","counsel",3,"mental health","low",""),
 ("ai_core_maint","AI core maintenance","command","ai_core","electrical",3,"AI efficiency; trust","low","glassform:head:trace"),
 ("construct","Construction","engineering","anywhere","repair",8,"builds rooms and hull sections","medium",""),
 ("train","Training","education","anywhere","teaching",6,"raises one chosen skill (groom your heir)","low",""),
]

SHIP_LEISURE = [
 ("cryo_vigil","Keeping vigil by a sleeping relative's pod","cryo_bay","One of the best story beats: family waiting for someone to be woken."),
 ("talk_to_ai","Talking with the ship's AI","anywhere","Some crew befriend it; some don't trust it."),
 ("earth_letters","Writing letters to Earth that will never be sent","quarters",""),
 ("earth_archive_night","Earth archive night","theater","Watching centuries-old Earth media together."),
 ("viewport_watch","Watching the stars go by","observation",""),
 ("new_world_watch","Staring at the new planet","observation","Only in orbit; big morale for first sightings."),
 ("ring_run","Running laps around the ring","gym",""),
 ("low_g_play","Playing in the low-gravity hub","rec_deck","Kids love it; Hollow-touched crew are naturals."),
 ("ring_ball","Playing ring-ball","rec_deck","The ship's own sport."),
 ("relic_hunt","Exploring the sealed old decks","anywhere","Risky; finds relics and story."),
 ("garden_plot","Tending their own grow box","quarters",""),
 ("specimen_watch","Watching the specimens in the xeno lab","xeno_lab",""),
 ("pet_alien","Visiting the domesticated alien animals","husbandry",""),
 ("memorial_visit","Reading names on the memorial wall","memorial",""),
 ("launch_day_story","Telling the launch story to the kids","quarters","Oral history; the story changes over generations."),
 ("ship_holiday","Celebrating a ship holiday","commons","Launch Day, Waking Day, First Landfall: holidays come from events."),
 ("still_run","Brewing hooch in secret","workshop","Illegal or tolerated, depending on council policy."),
 ("trade_rumors","Swapping rumors about the AI","lounge","Trust-level gossip."),
 ("colony_message","Recording a message to family on a colony","comms","Long delay; replies arrive later."),
 ("watch_launch","Watching a shuttle launch","observation",""),
 ("suit_mod","Customizing their EVA suit","workshop",""),
 ("mutation_mirror","Studying their own mutation in the mirror","quarters","Pride, fear, or both; depends on traits."),
 ("purist_meeting","At a purist meeting","commons","The anti-mutation faction."),
 ("adaptist_meeting","At an adaptist meeting","commons","The pro-adaptation faction."),
]

# colony culture seeds per exposure: activities, ritual, belief seed
CULTURE = {
 "volcanic":(["Soaking in the thermal baths","Ash farming","Forging by hand","Telling fire stories"],"The forge festival","The world tests you; heat proves you."),
 "fungal":(["Tending the spore gardens","Mushroom foraging","Sharing spores with a newborn","Composting the dead"],"The Bloom: a festival when spores release","Everything returns to the mycelium."),
 "magnetic":(["Ore prospecting","Compass-free wayfinding contests","Tuning lodestones","Hull-climbing"],"The Storm Watch, during magnetic storms","Iron remembers."),
 "abyssal":(["Free-diving","Kelp harvesting","Night swimming with the glow-squid","Pressure-singing"],"The Descent: a coming-of-age dive","The deep keeps what the surface forgets."),
 "cryonic":(["Ice carving","Long sleeps through storms","Ice fishing","Frost-reading"],"The Long Night, a winter hibernation together","Patience outlasts everything."),
 "corrosive":(["Brewing chemicals","Scavenging wrecks","Etching art into metal","Testing the air"],"The Cleansing, a ritual burn of old belongings","Nothing lasts, so make it count."),
 "bioelectric":(["Storm watching","Charge-sharing circles","Tinkering with salvaged electronics","Lightning races"],"The Strike: celebrating the first storm","We are the current."),
 "hollow":(["Silent meditation","Stargazing without suits","Zero-g dancing","Listening to the void"],"The Quiet, a day without speaking","We came from the dark and we carry it."),
 "glassform":(["Crystal tuning","Prism painting","Chime music","Polishing each other's growths"],"The Resonance: a crystal concert","Light passes through us."),
 "parasitic":(["Feeding the symbiotes","Host pairing","Swarm-listening","Sharing thoughts"],"The Joining, when a new host accepts a symbiote","No one is ever alone."),
}

MISSIONS = [
 ("orbital_scan","Orbital scan","Scan a planet from orbit.","helm",["navigation","research"],1,1,"low",["planet data","resource map"]),
 ("survey_landing","Survey landing","Land a small team to confirm what the scan found.","science",["geology","survival"],2,3,"medium",["research","exposure readings"]),
 ("scout_party","Scouting party","Explore a region and map it.","eva",["survival","navigation"],2,4,"medium",["map","specimens (sometimes)"]),
 ("mining_run","Mining run","Dig ore on a planet or asteroid.","eva",["mining","eva"],3,5,"medium",["metals","silicates","crystals"]),
 ("ice_harvest","Ice harvest","Cut ice from a comet or frozen moon.","eva",["mining","eva"],2,4,"medium",["ice","water","fuel"]),
 ("gas_skim","Gas skimming","Fly a craft through a gas giant's upper atmosphere.","flight",["piloting","astrogation"],1,2,"high",["fuel","chemicals"]),
 ("salvage","Salvage a derelict","Board a wreck or ruin and strip it.","eva",["eva","repair"],2,4,"high",["parts","exotics","story"]),
 ("specimen_hunt","Specimen capture","Find and capture a native species alive.","husbandry",["animal_care","xenobiology","survival"],2,4,"high",["specimens"]),
 ("sample_collect","Sample collection","Collect plants, spores and soil.","science",["xenobiology","botany"],1,3,"low",["specimens","organics"]),
 ("outpost_build","Build an outpost","Set up a mining or research outpost.","engineering",["repair","mining"],3,6,"medium",["outpost"]),
 ("colony_supply","Colony supply run","Deliver goods to a colony.","logistics",["piloting","logistics"],1,3,"low",["colony upkeep","colony goods"]),
 ("rescue","Rescue","Bring back a team in trouble.","flight",["piloting","medicine"],2,4,"high",["saved crew"]),
 ("investigate_lead","Investigating a lead","Follow up something strange a survey turned up.","science",["research","survival"],1,3,"medium",["research","finds"]),
 ("hunt","Hunting","Hunt a native species for meat, hide and materials.","husbandry",["survival","marksmanship"],2,4,"medium",["food","organics","hide"]),
 ("first_contact","First contact","Meet a people for the first time. How it goes will be remembered.","command",["diplomacy","survival"],2,4,"high",["contact","research"]),
]

PLANET = {
 "biomes": [
   {"id":"lava","label":"Lava world","exposure":"volcanic","resources":{"metals":3,"chemicals":2,"fuel":1}},
   {"id":"spore_jungle","label":"Spore jungle","exposure":"fungal","resources":{"organics":3,"chemicals":1,"specimens":3}},
   {"id":"iron_desert","label":"Iron desert","exposure":"magnetic","resources":{"metals":4,"silicates":1}},
   {"id":"ocean","label":"Ocean world","exposure":"abyssal","resources":{"ice":1,"organics":2,"specimens":3,"water":4}},
   {"id":"ice","label":"Ice world","exposure":"cryonic","resources":{"ice":4,"fuel":2}},
   {"id":"acid","label":"Acid world","exposure":"corrosive","resources":{"chemicals":4,"fuel":1}},
   {"id":"storm","label":"Storm world","exposure":"bioelectric","resources":{"power":3,"metals":1,"specimens":1}},
   {"id":"airless","label":"Airless moon","exposure":"hollow","resources":{"silicates":2,"exotics":1,"metals":1}},
   {"id":"crystal","label":"Crystal world","exposure":"glassform","resources":{"crystals":4,"silicates":2}},
   {"id":"infested","label":"Infested world","exposure":"parasitic","resources":{"specimens":4,"exotics":2,"organics":2}},
   {"id":"gas_giant","label":"Gas giant","exposure":"","resources":{"fuel":4,"chemicals":2},"note":"Can't land; skim only."},
   {"id":"temperate","label":"Temperate world","exposure":"","resources":{"organics":2,"water":2,"metals":1},"note":"Rare. Earth-like. Mild mixed exposure."},
 ],
 "traits": {
   "gravity":["low","normal","high"],
   "atmosphere":["none","thin","breathable","toxic","dense"],
   "notes":"Gravity is a planet trait, not an exposure: low gravity weakens bones and suits Hollow crew; high gravity strains everyone and punishes Hollow."},
 "generation":"Seeded random per cluster with hand-made anchor planets in the first cluster. No system has every resource; at least two needed resources are always missing per system.",
 "scanLevels":[
   {"level":0,"shows":"type and size"},
   {"level":1,"shows":"biome, gravity, atmosphere, exposure type (orbital scan)"},
   {"level":2,"shows":"resource map, hazards, life signs (survey landing)"},
   {"level":3,"shows":"species list, exact deposits, colony suitability (scouting + samples)"}],
}

CONFIG = {
 "names": {"game":"SPACED: Manifest","ship":"The Virgin Gale","ai":"CAM","aiExpansion":"Contrivance Automaton Machina (placeholder)","placeholder":True},
 "substances": {
  "vaping":"Replaces smoking aboard (no open flame). Nicotine and stim vapes; full addiction system kept.",
  "alcohol":"Ship hooch from the hydroponics still, plus rare real liquor from cargo.",
  "drugs":"Stims and other drugs, made in labs or smuggled from colonies; alien species add new ones.",
  "policy":"The council sets each one as legal, rationed or banned; that changes crime, morale and the black market.",
  "addiction":"Humanaquarium's addiction system carries over unchanged."},
 "time": {
  "clocks":"Two clocks, like Humanaquarium: a calendar clock and a separate aging clock.",
  "realMinutesPerGameDayAt1x":2,
  "speeds":[1,2,4,8],
  "lifespanPlayHoursAt1x":{"default":40,"min":10,"max":120,"note":"Player setting."},
  "travel":{"planetHopGameDays":[2,5],"neighborStarGameDays":[15,25],"clusterEdgeGameDays":[60,120]},
  "greatCrossing":{"gameYears":[20,60],"modes":["sleep through (skip, watch crew only ages)","live through (normal speed, fast-forward allowed)"]},
 },
 "offline": {
  "continues":["missions","crops","construction","travel","research"],
  "catchUpCapHours":12,
  "aiSafeMode":"While the player is away the AI rations, slows production and returns people to cryo before anyone would starve. No deaths while offline in the default mode.",
  "report":"'While you were away' report written in the AI's voice.",
  "modes":[{"id":"steward","default":True,"note":"safe offline"},{"id":"hardcore","note":"real consequences offline"},{"id":"paused","note":"clock stops when closed"}],
 },
 "failure": {
  "gameOver":["ship destroyed","no awake crew and no living sleepers"],
  "setbacks":["deaths","lost missions","pod failures","mutiny","colony independence (becomes a faction)"],
  "saves":"Rolling autosaves + export/import. Optional ironman (single save).",
 },
 "aiTrust": {
  "range":[0,100],"start":35,
  "levels":[
   {"min":0,"label":"Guarded","gates":"Shows rough mission odds only; personnel files partly corrupted; conservative while you're away."},
   {"min":30,"label":"Cooperative","gates":"Shows real mission odds; most files readable."},
   {"min":60,"label":"Trusting","gates":"Reveals hidden odds and risks; full files; runs the ship well while you're away."},
   {"min":85,"label":"Confiding","gates":"Shares its own mandate and secrets; story beats."}],
  "raisedBy":["keeping the mission on course","honesty in logs","maintaining the AI core","following its advice when it's right"],
  "loweredBy":["ignoring its warnings","risky mutation experiments (at first)","deleting logs","letting people die needlessly"],
  "succession":"Captain names an heir; if none, the AI names one (whoever best serves its mandate). The council can challenge an AI-picked heir.",
 },
 "offRole": {
  "rule":"Anyone can be assigned to any duty or mission.",
  "penalty":"Effective skill = own skill in that area, or (best related stat × 0.4) if untrained. Related-department work (e.g. pilot on navigation) gets half penalty.",
  "learnByDoing":"Each shift in an off-role duty gives skill XP; the penalty shrinks over time.",
  "morale":"People stuck outside their calling lose a little morale each week, scaled by the Ambition trait.",
  "dangerous":["surgery_op","reactor_shift","mutation_trial","hull_walk"],
  "dangerousRule":"Untrained people on dangerous duties risk serious failure; the game warns before assigning.",
 },
 "missionOdds": {
  "formula":"base by difficulty + team skill (best + average) + zone stats/tags + gear + prep spending + specialist bonus − hazards − exposure unshielded − fatigue",
  "prep":["extra supplies (+odds, costs resources)","research the target first (+odds, takes time)","assign a specialist (reveals hidden odds, like the old trade game's meteorologist)"],
  "costs":["fuel","wear on craft and gear","crew time away"],
  "outcomes":["great success","success","partial","failure","disaster (injury/death/lost craft)"],
 },
 "colonies": {
  "management":"Manage any colony from the ship. Visiting gives the full people-sim view.",
  "simDetail":"Full simulation when the ship is in orbit; lighter simulation otherwise.",
  "shipPresence": {
   "inOrbit":["+morale","+construction speed","+supply delivery (no shuttle delay)","colony issues resolved faster","full detail view"],
   "away":["slower decisions (message delay)","independence pressure grows","supply runs needed"],
   "shipCost":"While parked at one colony, the ship isn't exploring and other colonies get less attention."},
  "independence":"Low morale + long absence + strong colony identity can lead to independence. Independent colonies become factions: trade partners or rivals.",
 },
 "factions": [
  {"id":"purists","label":"Purists (placeholder)","stance":"Keep humanity human. Shield everyone."},
  {"id":"adaptists","label":"Adaptists (placeholder)","stance":"Let the stars change us."},
  {"id":"loyalists","label":"Ship loyalists (placeholder)","stance":"Trust the AI and the mandate."},
  {"id":"landers","label":"Landers (placeholder)","stance":"Get off the ship and settle down."},
 ],
}

save("stats.json", STATS)
save("departments.json", [{"id":a,"label":b,"homeRoom":c} for a,b,c in DEPTS])
save("skills.json", [{"id":a,"label":b,"dept":c,"stat":d,"stat2":e} for a,b,c,d,e in SKILLS])
save("rooms.json", [{"id":a,"label":b,"dept":c,"w":w,"h":h,"power":p,"staff":s,"unlockAct":u,"cost":cost,"notes":n} for a,b,c,w,h,p,s,u,cost,n in ROOMS])
save("resources.json", [{"id":a,"label":b,"category":c,"sources":d,"uses":e,**x} for a,b,c,d,e,x in RESOURCES])
save("duties.json", [{"id":a,"label":b,"dept":c,"room":r,"skill":s,"shiftHours":h,"output":o,"risk":k,"exposure":x} for a,b,c,r,s,h,o,k,x in DUTIES])
save("ship_leisure.json", [{"id":a,"label":b,"room":r,"notes":n} for a,b,r,n in SHIP_LEISURE])
save("colony_culture.json", [{"exposure":k,"activities":v[0],"ritual":v[1],"beliefSeed":v[2]} for k,v in CULTURE.items()])
save("missions.json", [{"id":a,"label":b,"about":c,"dept":d,"skills":s,"minTeam":mn,"maxTeam":mx,"risk":r,"rewards":rw} for a,b,c,d,s,mn,mx,r,rw in MISSIONS])
save("planets.json", PLANET)
save("game_config.json", CONFIG)
print('rooms',len(ROOMS),'skills',len(SKILLS),'duties',len(DUTIES),'leisure',len(SHIP_LEISURE),'missions',len(MISSIONS),'resources',len(RESOURCES))
