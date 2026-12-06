"""Phase 0 triage of Humanaquarium's in-game activities for SPACED: Manifest.
Reads a read-only dump (ha_acts.json) and writes data/activities_triage.csv.
Decisions: keep (works aboard as-is), reskin (same behavior, ship version),
colony (planet-side only, tagged by biome/exposure), cut (no place in this game),
review (Mat's call).
"""
import json, csv, sys, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'data', 'activities_triage.csv')

# Humanaquarium place -> ship room id (default mapping)
PLACE = {
 'home':'quarters','here':'anywhere','friend':'quarters_other','neighbor':'quarters_other','parents':'quarters_other',
 'grandkid':'quarters_other','nursingfam':'medbay','library':'archive','gallery':'studio','cafe':'galley',
 'bakery':'galley','park':'arboretum','gym':'gym','diner':'mess_hall','restaurant':'mess_hall','fastfood':'mess_hall',
 'brewpub':'lounge','bar':'lounge','club':'lounge','grocery':'commissary','boutique':'swap_meet','thrift':'swap_meet',
 'record':'swap_meet','hardware':'fabricator','techshop':'fabricator','church':'chapel','shelter':'commons',
 'community':'commons','clinic':'medbay','hospital':'medbay','dentist':'medbay','eyecare':'medbay','physio':'medbay',
 'pharmacy':'medbay','salon':'grooming','barbershop':'grooming','spa':'grooming','tattoo':'lounge','school':'schoolroom',
 'theater':'theater','venue':'theater','bowling':'rec_deck','cityhall':'council','courthouse':'council','lawoffice':'council',
 'bank':'quartermaster','postoffice':'comms','laundromat':'laundry','vet':'husbandry','petshop':'husbandry','pound':'husbandry',
 'gas':'hangar','autoshop':'hangar','dealer':'hangar','prison':'brig','cemetery':'memorial','beach':'colony',
 'marina':'colony','farm':'colony','highway':'colony','hotel':'colony',
}

# id|decision|ship label|room|tags|note   (blank = keep the default)
T = """
sleep|keep||||
nap|keep||||
eat_home|keep|Eating in quarters|||
cook|reskin|Cooking on the quarters hotplate|||rations + whatever the galley lets you take
snack|reskin|Raiding the ration locker|||
tv|reskin|Watching the holo-archive|||Earth shows, centuries old
internet|reskin|On the shipnet|||
doomscroll|reskin|Doomscrolling the shipnet|||
gaming|keep||||
read|keep||||
paint|keep||||
guitar|keep||||
write|keep||||
garden|reskin|Tending hydroponics|hydroponics||also a duty when assigned
tinker|keep||workshop||
workout_home|keep||||
gym|keep||||
jog|reskin|Running the ring track|gym||spin gravity loop around the habitat ring
fish|reskin|Fishing the aquaculture tanks|aquaculture||
hang_park|reskin|Hanging out in the arboretum|||
play|keep||arboretum||
eat_out|reskin|Eating in the mess hall|||
coffee|reskin|Getting coffee in the galley|||real coffee is rare: luxury item
drink_bar|reskin|Drinking in the lounge|||
drink_home|reskin|Drinking alone in quarters|||ship hooch from the still; alcohol stays in the game
smoke|reskin|Vaping|||replaces smoking; nicotine/stim vapes keep the full addiction system; air scrubbers notice
groceries|reskin|Picking up rations|commissary||
shop|reskin|Requisitioning from the fabricator|||ship economy: ration credits, see schema notes
church|reskin|At chapel|chapel||faiths drift on colonies
volunteer|reskin|Volunteering in the commons|||
dance|keep||lounge||
sulk|keep||||
visit|keep||||
date|reskin|On a date|||lounge, observation deck, arboretum
gig|keep|Playing a gig in the lounge|||
panhandle|reskin|Begging for extra rations|commons||for crew cut off by the council or out of favor
steal|reskin|Pilfering from stores|commissary||crime system stays
clinic|reskin|At the med bay|||
shower|reskin|Taking a water-rationed shower|||water budget hook
bath|reskin|Taking a luxury bath|||big water cost; a privilege (rank, reward or council policy)
get_ready|keep||||
toilet|keep||||feeds water reclamation
haircut|keep||||
dishes|keep||||
laundry|keep||laundry||
vacuum|keep||||
tidy_up|keep||||
trash|reskin|Sorting waste for recycling|||everything is recycled
clean_bath|keep||||
make_bed|keep||||
water_plants|keep||||
mow|reskin|Trimming the arboretum lawn|arboretum||
rake|cut|||| no seasons aboard
shovel|cut|||| no snow aboard (colony: cryonic)
fridge_clean|keep|Cleaning out the cold locker|||
fix_leak|reskin|Patching a coolant leak|||
make_lunch|keep||||
bake|keep||||
bills|reskin|Checking ration-credit balance|||
email|reskin|Answering shipnet messages|||
taxes|reskin|Filing duty-hour logs|||
call|reskin|On the intercom|||
text|keep|Texting||||
video_call|reskin|On a deck-to-deck video call|||
social_media|reskin|Scrolling the ship board|||
online_shop|reskin|Browsing the fab catalog|||
coupons|cut||||
homework|keep||||
color|keep||||
pretend|keep||||
cartoons|reskin|Watching old Earth cartoons|||
tantrum|keep||||
sleepover|keep||||
knit|keep||||
puzzle|keep||||
crossword|keep||||
journal|keep||||
meditate|keep||||
yoga|keep||||
birdwatch|reskin|Watching the arboretum birds|||only if birds were brought; else colony
photo_walk|keep|Taking photos|observation||
woodwork|reskin|Working scrap in the workshop|workshop||wood is precious
board_games|keep||||
cards|keep||||
family_dinner|keep||||
host_party|keep||||
karaoke|keep||lounge||
people_watch|keep||||
daydream|keep||||
pray|keep||||
window_shop|reskin|Browsing the swap meet|||
side_hustle|reskin|Doing favors for extra credits|||
stroll|reskin|Walking the ring promenade|arboretum||
sunbathe|reskin|Lying under the grow lamps|hydroponics||
snowman|colony|Building a snowman||cryonic||
bank_errand|reskin|At the quartermaster|||
checkup|reskin|At a med bay checkup|||exposure scan happens here
therapy|keep||medbay||
furniture|reskin|Requesting new furniture|fabricator||
splurge|reskin|Splurging credits at the swap meet|||
garage_cleanout|reskin|Clearing out a storage locker|||
spring_clean|reskin|Deep-cleaning before inspection|||
gutters|cut||||
decorate|reskin|Decorating for a ship holiday|||ship has its own calendar of holidays
paint_room|keep|Painting their quarters|||
rearrange|keep||||
yard_sale|reskin|Running a swap-meet table|swap_meet||
babysit|keep||||
walk_dog|keep|Walking the dog|arboretum||if pets came aboard
feed_pet|keep||||
play_pet|keep||||
wash_dog|keep||||
clean_tank|keep||||
clean_litter|keep||||
clean_cage|keep||||
vet_visit|reskin|At the husbandry bay vet|||
pet_supplies|reskin|Requisitioning pet supplies|husbandry||
browse_pets|reskin|Visiting the husbandry bay|||alien species too
get_gas|cut||||
car_wash|cut||||
oil_change|cut||||
car_tinker|reskin|Working on a shuttle|hangar||hobby version of a duty
car_shopping|cut||||
cruise|reskin|Joyriding a cargo cart|hangar||
egg_hunt|keep||arboretum||
prom|reskin|At the coming-of-age dance|commons||
fireworks|reskin|Watching a light show|observation||no fire aboard
bbq|reskin|At a ship cookout|arboretum||
county_fair|reskin|At the harvest fair|commons||
trick_or_treat|keep||quarters_other||
hand_candy|keep||||
thanksgiving|reskin|At the Launch Day feast|mess_hall||ship holiday
go_home_holiday|keep|Home for the holidays|quarters_other||
presents|keep||||
nye|reskin|Ringing in the ship year|lounge||
football_game|reskin|At the ring-ball game|rec_deck||ship sport
farmers_market|reskin|At the hydroponics market|commons||
town_meeting|reskin|At the council assembly|council||
campaign|keep|Campaigning for council|||
vote|keep||council||
dating_app|keep||||
app_date|keep||||
post|keep||||
clothes_shop|reskin|Picking up fabbed clothes|fabricator||
skate|colony|Ice skating||cryonic||
movie|reskin|At a screening|theater||
bowl|reskin|Bowling on the rec deck|||
concert|keep||theater||
boating|colony|Out on the water||abyssal||
lake_fish|colony|Fishing||abyssal||
swim|reskin|Swimming in the reservoir|water_reservoir||water tank doubles as pool on big ships
beach_day|colony|At the shore||abyssal||
ice_fish|colony|Ice fishing||cryonic||
visit_nursing|reskin|Visiting family in the long-term ward|||
pay_respects|reskin|Visiting the memorial wall|||ashes go to the reclaimers
hospital_visit|keep||medbay||
buy_cigs|reskin|Picking up vape pods|commissary||
quit_aid|reskin|Getting quit patches from the med bay|medbay||
rest_bed|keep||||
couch_relax|keep||||
screen_break|keep||||
shave|keep||||
skincare|keep||||
makeup|keep||||
nails|keep||||
take_meds|keep||||
blood_pressure|keep||||
cook_breakfast|keep||||
eat_breakfast|keep||||
tea|keep||||
soda|reskin|Having a fizz ration|||
takeout|reskin|Eating a galley tray in quarters|||
picnic|keep||arboretum||
packed_lunch|keep||||
wipe_kitchen|keep||||
put_groceries|keep|Putting away rations|||
organize_pantry|keep||||
clean_oven|keep||||
leftovers|keep||||nothing is wasted
meal_plan|keep||||
grill|colony|Grilling over an open fire||any||no open flame aboard
soup|keep||||
bake_bread|keep||||
mop|keep||||
dust|keep||||
windows|reskin|Cleaning the viewports|observation||
deep_clean|keep||||
fold_laundry|keep||||
change_sheets|keep||||
laundromat|reskin|At the laundry deck|||
dry_cleaning|cut||||
mend|keep||||clothes are precious
donate_clothes|keep||||
assemble_furniture|keep||||
hang_pictures|keep||||
small_repairs|keep||||
smoke_detectors|reskin|Testing the air sensors|||
shelves|keep||||
weeding|reskin|Weeding the grow beds|hydroponics||
water_lawn|cut||||
plant_flowers|keep||arboretum||
hedges|keep||arboretum||
harvest|reskin|Picking from their grow box|||
compost|keep||hydroponics||
household_shop|reskin|Requisitioning supplies|commissary||
electronics_shop|reskin|Requisitioning electronics|fabricator||
gift_shop|reskin|Finding a gift at the swap meet|||
book_shop|reskin|Browsing the archive stacks|archive||
compare_prices|cut||||
pharmacy_run|reskin|At the med bay dispensary|||
post_office|reskin|Sending a message to a colony|comms||long delay comms
atm|cut||||
manicure|keep||||
massage|keep||||
tattoo_get|keep||||
barber|keep||||
city_errand|reskin|Filing a request with the council|||
notary|reskin|Registering a contract with the quartermaster|||
dentist_visit|keep||||
eye_exam|keep||||
physio_session|keep||||
flu_shot|reskin|Getting an exposure shot|||medicine from xenobiology
donate_blood|keep||||
feed_baby|keep||||
change_diaper|keep||||
bathe_kid|keep||||
bedtime_story|keep||||
play_kid|keep||||
help_homework|keep||||
school_dropoff|keep||||
school_event|keep||||
parent_teacher|keep||||
kid_lunches|keep||||
teach_kid|keep||||
comfort_kid|keep||||
groom_pet|keep||||
train_dog|keep||||
study_exam|keep||||
online_course|reskin|Taking an archive course|||how people cross-train
language|keep||||old Earth languages fade
study_group|keep||||
tutoring|keep||||
newspaper|reskin|Reading the ship bulletin|||the story finder's paper
magazine|keep||||
comics|keep||||
audiobook|keep||||
write_letter|keep||||
poetry|keep||||
browse_web|reskin|Browsing the archive|||
forum|reskin|Arguing on the ship board|||
marketplace|reskin|Browsing swap listings|||
personal_email|keep|Writing a personal message|||
movie_home|reskin|Watching an old Earth movie|||
stream_show|reskin|Watching a ship-made show|||
online_videos|keep||||
watch_news|reskin|Watching the AI's daily briefing|||the AI is the newscaster
watch_game|keep||||
cooking_show|keep||||
listen_music|keep||||
podcast|keep||||
radio_listen|reskin|Listening to ship radio|||
chess|keep||||
mobile_game|keep||||
trivia|keep||lounge||
billiards|keep||lounge||
darts|keep||lounge||
tabletop_rpg|keep||||
arcade|keep||rec_deck||
draw|keep||||
pottery|keep||studio||
scrapbook|keep||||
model_kit|keep||||
digital_art|keep||||
jewelry|keep||||scrap metals + glassform crystals
decorate_cake|keep||||
piano|keep||||
drums|keep||||
sing|keep||||
write_song|keep||||
band_practice|keep||||
open_mic|keep||||
standup|keep||||
record_podcast|keep||||
walk_exercise|keep||||
stretch|keep||||
pilates|keep||||
stationary_bike|keep||||feeds power? fun hook
hike|colony|Hiking||any||
basketball|keep||rec_deck||
soccer|keep||rec_deck||
tennis|keep||rec_deck||
softball|reskin|Playing ring-ball|rec_deck||
volleyball|keep||rec_deck||
martial_arts|keep||||
lift|keep||||
stargaze|reskin|Stargazing from the observation deck|observation||
nature_trail|keep|Walking the arboretum trail|||
horseback|colony|Riding native mounts||any|domesticated alien species|
hunting|colony|Hunting||any||xenobiology tie-in
geocache|reskin|Hunting relics in the old decks|||abandoned sections of the ship
canoe|colony|Canoeing||abyssal||
partner_time|keep||||
visit_family|keep||||
social_club|reskin|At a guild meeting|||department guilds
porch_sit|reskin|Sitting on the corridor bench|||
neighbor_chat|keep||||
dinner_party|keep||||
food_bank|reskin|Helping at the galley line|galley||
cleanup|reskin|Cleaning up the arboretum|arboretum||
mentor|keep||||
jury_duty|reskin|Serving on a tribunal|||
protest|keep||council||
bible_study|reskin|At scripture study|chapel||
gallery_visit|keep||||
see_play|keep||||
museum_trip|reskin|Touring the Earth museum deck|archive||
zoo_trip|reskin|Taking the kids to the menagerie|husbandry||
brewery_tour|reskin|Touring the hydroponics still|||
budget|reskin|Working on the household ration budget|||
bank_statements|cut||||
investments|reskin|Checking their colony shares|||late game
donate|reskin|Donating ration credits|||
plan_trip|reskin|Planning shore leave|||
photos|keep||||
todo_list|keep||||
visit_inmate|reskin|Visiting someone in the brig|||
send_money|reskin|Sending credits to the brig|||
community_service|keep||||
parole_checkin|reskin|Checking in with security|||
buy_locks|reskin|Rekeying their quarters|||
use_drugs|reskin|Using stims|||addiction stays
score_drugs|reskin|Meeting a dealer in the maintenance shafts|||
backroom|keep|Gambling in a back room|||
hotel_night|cut||||
hotel_brunch|cut||||
"""

SYS = """
work|keep|On shift|||duty system replaces jobs
school|keep||schoolroom||
study|keep||||
jail|reskin|In the brig|brig||
rough|cut|||| no homeless aboard; colony maybe
host|keep||||
idle|keep||||
funeral|keep||memorial||
wfh|cut||||
accident|keep||||EVA, reactor, hangar accidents
hospital|keep||medbay||
daycare|reskin|At the crèche|nursery||
crime|keep||||
court|reskin|At tribunal|council||
p_meal|keep||brig||
p_shower|keep||brig||
p_work|keep||brig||
p_class|keep||brig||
p_yard|keep||brig||
p_gym|keep||brig||
p_library|keep||brig||
p_chapel|keep||brig||
p_counsel|keep||brig||
p_rec|keep||brig||
p_cards|keep||brig||
p_phone|keep||brig||
p_visit|keep||brig||
p_cell|keep||brig||
p_solitary|keep||brig||
flee|keep||||
shaken|keep||||
callcops|reskin|Calling security|||
gawk|keep||||
wedding|keep||chapel||
getting_married|keep||||
crash_wedding|keep||||
watch_kids|keep||||
dropoff_kids|keep||nursery||
pickup_kids|keep||nursery||
home_kids|keep||||
cps_visit|reskin|Visited by the welfare officer|||
vacation|reskin|On shore leave|colony||
unpack|keep||||
camping|colony|Camping||any||
dog_park|keep|At the arboretum dog run|arboretum||
pet_sit|keep||||
pet_appt|reskin|At the husbandry bay vet|husbandry||
search_pet|keep||||
"""

def parse(block):
    out = {}
    for line in block.strip().splitlines():
        p = (line.split('|') + ['']*6)[:6]
        out[p[0].strip()] = [x.strip() for x in p]
    return out

acts = json.load(open(os.path.join(HERE, 'ha_acts.json')))
T_, S_ = parse(T), parse(SYS)
rows, missing = [], []
for a in acts:
    o = T_.get(a['id'])
    if not o: missing.append(a['id']); o = [a['id'],'review','','','','not yet triaged']
    room = o[3] or PLACE.get((a.get('at') or ['home'])[0], 'quarters')
    if o[1] == 'colony': room = 'colony'
    rows.append({'source':'activity','id':a['id'],'original':a['label'],'decision':o[1],
                 'ship_label':o[2] or a['label'], 'room': '' if o[1]=='cut' else room,
                 'colony_tag':o[4],'notes':o[5]})
for k,o in S_.items():
    rows.append({'source':'system','id':k,'original':k,'decision':o[1],'ship_label':o[2] or k,
                 'room':'' if o[1]=='cut' else (o[3] or 'anywhere'),'colony_tag':o[4],'notes':o[5]})
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT,'w',newline='',encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
from collections import Counter
print('rows',len(rows),Counter(r['decision'] for r in rows),'untriaged',missing)
