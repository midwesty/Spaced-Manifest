/* SPACED: Manifest — where pets live and who has them (v0.338). A pet stays at home and only comes along when its owner is off duty and takes it out; big ones have a
   stall in the bay, the tanks or the aviary. p.pet.herd keeps the animal itself (its breed and mutation levels), so it can go back to a herd or to somebody else. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const R = () => C.D.hb.pets, on = () => C.S.cfg.switches.petLife !== false, P = id => C.S.people[id], clone = o => JSON.parse(JSON.stringify(o)), DROP = ['id', 'name', 'cap', 'extra', 'yg', 'juvUntil', 'offered', 'at', 'pick', 'job', 'cond', 'rest', 'from'];
  /* the animal itself, as a herd of one */
  function animal(x) { const g = C.S.genes['hybrid:' + x.sp], h = x.herd ? clone(x.herd) : { exposure: {} }; Object.assign(h, { id: -1, src: x.src, sp: x.sp, count: 1, tame: 1, health: h.health || 90 }); if (!h.hybrid && g && g.hybrid) h.hybrid = g.hybrid; return h; }
  function keep(h) { const k = clone(Object.assign({}, h, { count: 1 })); for (const q of DROP) delete k[q]; return k; }   // what to remember of the herd it came from
  const def = x => C.herdDef(animal(x)), kindOf = x => { const d = def(x); return d.size >= R().bigFrom ? 'big' : d.cls === 'aquatic' ? 'fish' : x.sp === 'dog' && x.src === 'earth' ? 'dog' : x.sp === 'cat' && x.src === 'earth' ? 'cat' : d.size <= 1 ? 'small' : 'mid'; };
  const ACT = id => (C.D.life ? C.D.life.acts : []).find(a => a.id === id), petAct = p => { const a = p.act && ACT(p.act.id); return !!a && a.with === 'pet'; };
  /* is this pet right for that activity? (nobody washes a goldfish) */
  function fits(p, A) { const x = p.pet; if (!x || x.lost || x.ashore) return false; const k = kindOf(x), t = A.pet || 'any'; if (A.id === 'vet_visit') return true;
    if (t === 'big') return k === 'big' && !!stallRoom(p); if (k === 'big') return false; if (A.petOut && !roomOutside(p)) return false;
    return t === 'any' ? true : t === 'furry' ? k !== 'fish' : t === 'walks' ? k !== 'fish' && k !== 'dog' : t === 'small' ? k === 'small' : t === k; }
  const name = (p, label) => p.pet ? label.replace(/\bthe (dog|pets?|cat)\b/i, p.pet.name).replace('{pet}', p.pet.name) : label;
  /* out with its owner right now? Only a few at once, however many live aboard. */
  const isOut = p => !!(p.pet && !p.pet.lost && p.state === 'active' && petAct(p) && kindOf(p.pet) !== 'big' && kindOf(p.pet) !== 'fish' && p.act.room != null && p.act.room !== (C.homeRoom(p) || {}).uid);
  const list = () => C.S.order.map(P).filter(p => p && p.pet && !['dead', 'departed', 'colony', 'colony_reviving', 'deserted'].includes(p.state)), outNow = () => list().filter(isOut), roomOutside = p => isOut(p) || outNow().length < R().outMax;
  function stallRoom(p) { const h = animal(p.pet), K = C.hab().KINDS(), own = C.hab().allowed(h), okd = C.S.rooms.filter(r => r.built); for (const k of own.concat(K)) { const r = okd.find(q => q.type === C.hab().kind(k).room); if (r && (own.includes(k) || k === 'land')) return r; } return null; }
  function where(p) { const x = p.pet; if (!x) return null; const big = kindOf(x) === 'big', nm = p.name.first; if (x.lost) return { k: 'lost', text: 'Lost' }; if (x.ashore) return { k: 'ashore', text: 'Ashore with ' + nm };
    if (big) { const r = stallRoom(p); return r ? { k: 'stall', room: r, text: 'Has a stall in the ' + C.D.room[r.type].label.toLowerCase() } : { k: 'nowhere', text: 'Too big for quarters and has no stall yet: a husbandry bay would fix that' }; }
    const sit = x.sitter && P(x.sitter); if (sit) return { k: 'minded', room: C.homeRoom(sit), text: 'Staying with ' + sit.name.first }; if (isOut(p)) return { k: 'out', room: C.S.rooms.find(r => r.uid === p.act.room), text: 'Out with ' + nm + ' now' };
    const r = C.homeRoom(p); return { k: 'home', room: r, text: 'At home' + (r ? ' in ' + nm + '’s ' + C.D.room[r.type].label.toLowerCase() : '') }; }
  /* everything the 3D deck and the captain's quarters need to draw one */
  const look = p => { const d = def(p.pet); return { pid: p.id, name: p.pet.name, label: p.pet.label, look: d.look, hues: d.hues, size: d.size, kind: kindOf(p.pet), cls: d.cls, per: p.pet.personality }; };
  const inQuarters = () => { const r = C.quarters(); return r ? list().filter(p => { const w = where(p); return w && w.room && w.room.uid === r.uid && ['home', 'minded'].includes(w.k); }).map(look) : []; };

  /* ---------- giving one up: back to a herd, or to somebody else ---------- */
  function backWhy(pid) { const p = P(pid); if (!p || !p.pet) return 'No pet.'; if (p.pet.lost) return p.pet.name + ' is missing.'; if (p.pet.ashore) return p.pet.name + ' is ashore.'; const h = animal(p.pet); return C.hab().roomWhy(h, def(p.pet).size); }
  function toHerd(x) { const h = animal(x); delete h.id; if (x.ageDays) delete h.ageDays; return C.intoHerds(h); }
  function back(pid) { const w = backWhy(pid); if (w) return w; const p = P(pid), x = p.pet, h = toHerd(x); delete p.pet; if (!h.name) C.settle(h); C.moodlet(p, 'Gave up ' + x.name, R().gaveUp[0], R().gaveUp[1]); C.log('🐾 ' + x.name + ' the ' + x.label.toLowerCase() + ' went back to the herd. ' + p.name.first + ' visits.', 'info'); return ''; }
  function giveWhy(pid, to) { const p = P(pid), q = P(to); if (!p || !p.pet) return 'No pet.'; if (p.pet.lost) return p.pet.name + ' is missing.'; if (p.pet.ashore) return p.pet.name + ' is ashore.'; if (!q || q === p || q.state !== 'active' || q.robot) return 'Pick someone aboard.'; return q.pet ? C.fullName(q) + ' already has a pet.' : ''; }
  function give(pid, to) { const w = giveWhy(pid, to); if (w) return w; const p = P(pid), q = P(to), x = p.pet; delete p.pet; delete x.sitter; q.pet = x; C.moodlet(p, 'Gave up ' + x.name, R().gaveUp[0], R().gaveUp[1]); C.moodlet(q, 'New pet', 12, 3); C.relOf(q, p).a += 5; C.log('🐾 ' + C.fullName(p) + ' gave ' + x.name + ' the ' + x.label.toLowerCase() + ' to ' + C.fullName(q) + '.', 'good'); return ''; }

  /* ---------- the crew ask for a pet now and then ---------- */
  const ready = h => h.count && !h.job && h.tame >= C.D.hb.herds.domesticAt && C.herds().adultsOf(h) >= R().ask.leave + 1 && (u => u.includes('companion') || u.includes('fun'))(C.herdDef(h).uses || []);
  function day(today, roll) { const A = R().ask, q = C.S.petAsk; if (q && !(askText() && C.S.t < q.until)) C.S.petAsk = null; if (C.S.petAsk || !on() || C.S.cfg.switches.crewAsks === false || (C.S.lastPetAsk != null && today - C.S.lastPetAsk < A.gap) || roll('pet') >= A.chance) return;
    const H = (C.S.herds || []).filter(ready), who = C.S.order.map(P).filter(p => p && p.state === 'active' && !p.isCaptain && !p.pet && !p.robot && !p.leaving && C.ageOf(p) >= A.minAge && !(p.griefUntil > today) && !(p.petNo > today)); if (!H.length || !who.length) return;
    const fan = who.filter(p => (p.interests || []).includes('animals')), W = fan.length ? fan : who, p = W[Math.floor(roll('petwho') * W.length)], h = H[Math.floor(roll('petkind') * H.length)]; C.S.petAsk = { pid: p.id, hid: h.id, at: C.S.t, until: C.S.t + A.days * 1440, n: Math.floor(roll('petline') * A.lines.length) }; C.S.lastPetAsk = today; C.log('🐾 ' + C.fullName(p) + ' asks for a pet: ' + C.herdDef(h).label.toLowerCase() + '. The inbox has it.', 'info'); }
  function askText() { const q = C.S.petAsk, p = q && P(q.pid), h = q && (C.S.herds || []).find(x => x.id === q.hid); return p && h && h.count && p.state === 'active' && !p.pet ? C.fullName(p) + ' would like a pet: a ' + C.herdDef(h).label.toLowerCase() + ' from our ' + h.count + '. “' + R().ask.lines[q.n % R().ask.lines.length] + '”' : ''; }
  function answer(yes) { const q = C.S.petAsk; if (!q) return 'Nothing waiting.'; const p = P(q.pid), t = askText(); C.S.petAsk = null; if (!t) return ''; if (yes) return C.adopt(p.id, q.hid); C.moodlet(p, 'Wanted a pet', R().ask.no[0], R().ask.no[1]); p.petNo = Math.floor(C.S.t / 1440) + R().ask.again; C.log('🐾 No pet for ' + p.name.first + ' this time.', 'info'); return ''; }
  return { on, animal, keep, def, kindOf, fits, name, isOut, outNow, list, where, look, stallRoom, inQuarters, backWhy, back, toHerd, giveWhy, give, day, askText, answer };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.PETKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
