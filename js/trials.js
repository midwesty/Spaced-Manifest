/* SPACED: Manifest — mutating people (v0.309): what a change is good for (perks), volunteers, and people in the brig. Part of the
   simulation; js/sim.js hands it what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const mix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };   // v0.309: people with neighbouring ids no longer roll nearly the same number
  const DAY = 1440, X = () => (C.D.life || {}).trials, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), day = () => Math.floor(C.S.t / DAY), per = id => C.S.people[id], full = p => C.fullName(p), roll = k => mix(C.hash(C.S.seed + ':trial:' + day() + ':' + k));
  const st = () => { const S = C.S; if (!S.trials) S.trials = { pay: X().pay, trust: X().trust.start, list: [], done: 0, off: {} }; return S.trials; };
  const on = () => !!X() && C.S.cfg.switches.trials !== false && (C.council() ? C.edict('volunteer_trials') : !!(C.S.trials && C.S.trials.on));   // an edict, or the captain's own switch when there's no council

  /* ---------- perks: every changed body part is good for something ---------- */
  const perkOf = (type, zone) => { const T = C.D.exp.type[type]; return T && T.perks && T.perks[zone]; }, power = tier => (X() ? X().perk : [0, 0, 0.5, 1])[tier] || 0;
  function perks(p) { const o = { sk: {}, m: {}, heal: 0, fx: {}, list: [] }; if (!X() || !C.D.exp || !C.body(p) || p.robot || C.S.cfg.switches.trials === false) return o; for (const { zone, m } of C.mutations(p)) { const k = perkOf(m.type, zone), f = power(m.tier); if (!k || !f) continue; o.list.push({ zone, type: m.type, tier: m.tier, perk: k, f }); for (const s of k.sk || []) o.sk[s] = (o.sk[s] || 0) + k.v * f; for (const q of k.m || []) o.m[q] = (o.m[q] || 0) + k.v * f; if (k.heal) o.heal += k.heal * f; for (const q in k.fx || {}) o.fx[q] = (o.fx[q] || 0) + k.fx[q] * f; } return o; }
  function teamOdds(type, members) { let v = 0; for (const p of members) v += C.perks(p).m[type] || 0; return Math.min(X() ? X().capMission : 0, Math.round(v)); }
  function healDay() { if (!X()) return 0; let v = 0; const L = C.awake(); for (const p of L) if (p.state === 'active') v += C.perks(p).heal; v = Math.min(X().capHeal, v); if (v > 0) for (const p of L) if (p.state === 'active' && p.health < 100) p.health = Math.min(100, p.health + v); return v; }

  /* ---------- who ---------- */
  const fit = p => !!p && !p.robot && !p.guest && C.body(p) && p.state === 'active' && C.ageOf(p) >= X().minAge;
  function subject(id) { const p = per(id); if (p) return p; const x = (C.S.prisoners || []).find(q => q.id === id); if (!x) return null; if (!x.p) x.p = Object.assign(C.prisonerPerson(x), { id: x.id, exposure: {}, state: 'prisoner' }); return x.p; }
  const prisoner = id => (C.S.prisoners || []).find(q => q.id === id), jailed = p => !!p && (!!prisoner(p.id) || C.inBrig(p));
  function signs(p) { const G = X().sign, T = k => (C.trait(p, k) - 50) / 50, t = st(); let v = G.base + T('creativity') * G.creativity + T('impulse') * G.impulse + (C.wallet(p) < 50 ? G.broke : 0) + (Object.keys(C.tiersOf(p)).length ? G.changed : 0) + Math.min(1, t.pay / 200) * G.pay - Math.max(0, T('kindness')) * 0.02; return v * clamp((t.trust - 10) / 45, 0, 1.6); }
  function volunteers() { return on() ? st().list.map(x => per(x.id)).filter(p => fit(p) && !C.inBrig(p)) : []; }
  function brig() { if (!X()) return []; return (C.S.prisoners || []).filter(x => C.body({ species: x.pid })).map(x => subject(x.id)).concat(C.awake().filter(p => fit(p) && C.inBrig(p))); }
  function week() { const t = st(); t.list = t.list.filter(x => fit(per(x.id)) && !C.inBrig(per(x.id)) && day() - x.at < X().stay && C.band(per(x.id)) !== 'volatile'); if (!on() || t.trust <= 10) return; const have = new Set(t.list.map(x => x.id)); for (const p of C.awake()) { if (t.list.length >= X().signMax) break; if (p.isCaptain || !fit(p) || C.inBrig(p) || have.has(p.id) || C.band(p) === 'volatile') continue; if (roll('sign:' + p.id) < signs(p)) { t.list.push({ id: p.id, at: day() }); C.plog(p, 'Signed up for the volunteer trials.'); } } }
  function askNow() { if (on() && !st().list.length) week(); }

  /* ---------- a dose ---------- */
  const amount = () => C.D.hb.breeding.mutate.ep + C.output('mutation_trial') * 5, types = () => C.D.exp.types.filter(t => t.id !== 'hollow');
  function why(id, type, zone, how) {
    const p = subject(id); if (!X()) return 'Not available.'; if (!p) return 'Pick someone.'; const jail = jailed(p); if (!on() && !p.isCaptain && !jail) return 'Turn on the Volunteer trials edict first.'; if (!on()) return 'Turn on the Volunteer trials edict first.'; if (!C.okRooms('mutation_lab').length) return 'Needs a working mutation lab.'; if (C.ageOf(p) < X().minAge) return 'Nobody under 18.'; if (!C.body(p)) return 'The lab only knows human bodies for now.'; if (!jail && !fit(p)) return 'They’re not able to right now.';
    if (!jail && !p.isCaptain && !st().list.some(x => x.id === id)) return 'They haven’t signed up.'; if (p.trialRest && C.S.t < p.trialRest) return 'Resting from the last dose: ' + Math.max(1, Math.ceil((p.trialRest - C.S.t) / DAY)) + ' more days.'; if (!type || !zone) return 'Pick an exposure and a body part.'; if (type === 'hollow' || !C.D.exp.type[type]) return 'The lab can’t make that one.'; if (C.zoneEP(p, type, zone) >= 100) return C.D.exp.type[type].name + ' is already at the top level there. Levels 4 and 5 can only be born.';
    const pay = jail || p.isCaptain ? 0 : st().pay; if (pay && C.treasury() < pay) return 'The treasury can’t cover the pay (' + pay + ' credits).'; return C.afford(X().cost); }
  function preview(id, type, zone) { const p = subject(id); if (!p || !type || !zone) return null; const q = Object.assign({}, p, { exposure: JSON.parse(JSON.stringify(p.exposure || {})) }), e = q.exposure[type] = q.exposure[type] || {}, was = C.zoneOf(p, zone), at = C.zoneEP(p, type, zone); e[zone] = at + amount(); const now = C.zoneOf(q, zone), lv = Math.min(3, C.tierOf(e[zone])), T = C.D.exp.type[type], m = lv ? T.mutations[zone].find(x => x.tier === lv) : null;
    return { was, now, shows: !!now && now.type === type, level: lv, before: Math.min(3, C.tierOf(at)), next: [25, 60, 100].find(v => v > e[zone]) || null, at: Math.round(at), per: Math.round(amount()), change: m, perk: perkOf(type, zone), power: power(lv), strain0: C.strain(p), strain: C.strain(q), band0: C.band(p), band: C.band(q), look: q, effects: T.effects }; }
  function dose(id, type, zone, how) {
    const w = why(id, type, zone, how); if (w) return w; const S = C.S, t = st(), M = X().mood, p = subject(id), x = prisoner(id), jail = jailed(p), forced = jail && how !== 'agree', pay = jail || p.isCaptain ? 0 : t.pay, before = C.band(p); C.pay(X().cost); if (pay) C.payTo(p, pay);
    const pv = preview(id, type, zone); C.dose(p, type, zone, amount()); p.trialRest = S.t + X().rest * DAY; p.trials = (p.trials || 0) + 1; t.done++; delete p._xfx; C.learn(p); const band = C.band(p); p.health = Math.max(15, (p.health == null ? 100 : p.health) - (band === 'volatile' ? 15 : band === 'strained' ? 8 : 3));
    const mood = (q, k, nm) => { const [v, d, s] = M[k]; C.moodlet(q, s.replace('{name}', nm || ''), v, d, p.id); }, add = v => { t.trust = clamp(t.trust + v, 0, 100); };
    if (forced) { if (!x) mood(p, 'forced'); add(X().trust.forced); C.camTrust(X().brig.camTrust); if (x) { x.mood = 'bitter'; C.peopleFeel(x.pid, X().brig.people); } for (const q of C.awake()) if (q !== p && C.trait(q, 'kindness') >= 60) mood(q, 'kind'); C.story(full(p) + ' was mutated in the lab against their will, on the captain’s order.', x ? [] : [p.id], 'grim'); }
    else if (jail) { if (!x) { mood(p, 'agreed'); p.brigUntil = Math.max(S.t + 60, p.brigUntil - X().brig.daysOff * DAY); } else { x.deals = (x.deals || 0) + 1; if (x.deals >= X().brig.dosesToWilling && x.mood !== 'willing') { x.mood = 'willing'; C.log('⛓ ' + full(p) + ' has kept their side of the deal. They’d like to join us.', 'good'); } } add(X().trust.agreed); }
    else { if (band === 'stable') { mood(p, 'paid'); add(p.isCaptain ? X().trust.captain : X().trust.stable); } else if (p.isCaptain) add(X().trust.captain); }
    if (band !== 'stable') { if (!x) mood(p, band); add(X().trust[band]); if (band === 'volatile') for (const q of C.close(p)) mood(q, 'family', p.name.first); }
    t.last = { id, type, zone, at: S.t, name: full(p) }; C.log('🧪 ' + full(p) + ' took a dose of ' + C.D.exp.type[type].name.toLowerCase() + ' to the ' + C.zoneLabel(zone) + (pay ? ', for ' + pay + ' credits' : forced ? ', by order' : '') + (pv.level > pv.before && pv.change ? ': ' + pv.change.name + '.' : '.') + (band !== before && band !== 'stable' ? ' Their body is ' + band + ' now.' : ''), band === 'volatile' ? 'alert' : forced ? 'warn' : 'info'); return ''; }
  function set(k, v) { const t = st(); if (k === 'pay') { t.pay = clamp(Math.round(+v || 0), 0, X().payMax); return ''; } if (k === 'on') { if (C.council()) return C.setEdict('volunteer_trials', !!v); t.on = !!v; return ''; } return 'Unknown.'; }
  function trialDay() { if (!X()) return; healDay(); if (!C.S.trials && !on()) return; const t = st(); if (t.trust < X().trust.start) t.trust = Math.min(X().trust.start, t.trust + X().trust.drift); if (day() % 7 === 0 || (!t.list.length && on() && t.lastOn !== true)) week(); t.lastOn = on(); }
  const trustWord = v => v >= 75 ? 'They trust it' : v >= 45 ? 'They’re willing' : v >= 20 ? 'They’re wary' : 'Nobody trusts it';
  return { st, on, perks, perkOf, power, teamOdds, healDay, volunteers, brig, subject, jailed, prisoner, why, preview, dose, set, trialDay, trustWord, types, amount, askNow, signs, week, X };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.TRIALKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
