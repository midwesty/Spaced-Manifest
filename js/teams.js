/* SPACED: Manifest — saved away teams, On call and Temp crew (v0.350). A team is a name and up to five people, used on any mission. On call: off shift,
   rested and first in line. Temp crew: the personnel officer sends them to cover people who are away, and to basic jobs in between. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const X = () => C.D.teams || null, on = () => !!X() && C.S.cfg.switches.savedTeams !== false, all = () => (C.S.squads = C.S.squads || []), P = id => C.S.people[id], byId = id => all().find(t => String(t.id) === String(id));
  const okPerson = p => p && !p.isCaptain ? (p.state === 'dead' || p.state === 'departed' ? false : C.ageOf(p) >= 18) : !!p;
  /* ---------- teams ---------- */
  function nextName() { const N = X().names, have = new Set(all().map(t => t.name)); return N.find(n => !have.has(n)) || 'Team ' + (all().length + 1); }
  function save(o) {   // o: { id?, name, members }
    if (!on()) return 'Saved teams are switched off.'; const ids = [...new Set((o.members || []).map(String))].filter(id => okPerson(P(id))); if (!ids.length) return 'Pick at least one person.'; if (ids.length > X().maxMembers) return 'At most ' + X().maxMembers + ' in a team.'; const name = String(o.name || '').trim().slice(0, 28) || nextName(); if (all().some(t => t.name.toLowerCase() === name.toLowerCase() && String(t.id) !== String(o.id))) return 'There’s already a team called ' + name + '.';
    let t = o.id != null ? byId(o.id) : null; if (!t) { if (all().length >= X().maxTeams) return 'At most ' + X().maxTeams + ' teams.'; t = { id: 'sq' + C.S.uid++, roles: {}, made: C.S.t }; all().push(t); } const call = t.call; if (call) for (const id of t.members || []) if (!ids.includes(String(id))) offCall(P(id)); t.name = name; t.members = ids; if (call) for (const id of ids) putOnCall(P(id)); o.id = t.id; return ''; }
  function remove(id) { const t = byId(id); if (!t) return 'No such team.'; if (t.call) setCall(id, false); C.S.squads = all().filter(x => x !== t); return ''; }
  function why(p) { if (!p) return 'gone'; if (p.state === 'dead') return 'dead'; if (p.state === 'departed') return 'no longer aboard'; if (p.state === 'mission') return 'away already'; if (p.state === 'leave') return 'ashore'; if (p.state !== 'active') return 'not available'; if (p.injured) return 'hurt'; if (p.health < X().minHealth) return 'not well enough'; if (C.wontGo(p)) return C.wontGo(p); return ''; }
  /* the team as it stands: who can go, who can't and why, and a stand-in for each */
  function ready(id, type) {
    const t = byId(id); if (!t) return null; const out = { t, go: [], cant: [] }, taken = new Set(t.members); for (const m of t.members) { const p = P(m), w = why(p); if (w) out.cant.push({ id: m, name: p ? C.fullName(p) : 'Someone', why: w }); else out.go.push(m); }
    const md = type && C.D.mission[type], sk = p => { const L = md ? md.skills : X().skills; return L.reduce((a, k) => a + C.effSkill(p, k), 0) / L.length; };
    const pool = C.working().filter(p => !p.isCaptain && !taken.has(p.id) && C.ageOf(p) >= 18 && !why(p)).map(p => [p, sk(p) + (p.duty === 'on_call' ? 1.5 : 0) - (all().some(q => q !== t && q.members.includes(p.id)) ? 3 : 0)]).sort((a, b) => b[1] - a[1]);
    out.cant.forEach((c, i) => { const q = pool[i]; if (q) c.sub = { id: q[0].id, name: C.fullName(q[0]), v: Math.round(sk(q[0]) * 10) / 10, call: q[0].duty === 'on_call' }; }); return out; }
  /* ---------- on call ---------- */
  function putOnCall(p) { if (!p || p.isCaptain) return; if (p.state !== 'active') { if (p.prevDuty !== 'on_call') { p.callFrom = p.prevDuty || null; p.prevDuty = 'on_call'; } return; } if (p.duty === 'on_call') return; const from = p.temp ? null : p.mainDuty || p.duty || null; delete p.temp; p.callFrom = from; p.duty = 'on_call'; delete p.mainDuty; p.trainSkill = null; }
  function offCall(p) { if (!p) return; const b = p.callFrom || null; if (p.duty === 'on_call') p.duty = b; else if (p.prevDuty === 'on_call') p.prevDuty = b; delete p.callFrom; }
  function setCall(id, v) { const t = byId(id); if (!t) return 'No such team.'; t.call = !!v; for (const m of t.members) (v ? putOnCall : offCall)(P(m)); C.log(v ? '🔔 ' + t.name + ' is on call: off shift, rested and ready.' : '🔔 ' + t.name + ' stood down and went back to their own jobs.', 'info'); return ''; }
  function callDay() { if (!on()) return; const K = X().onCall, sim = C.okRooms('training_sim').length > 0, L = C.working().filter(p => p.duty === 'on_call'); for (const p of L) { const k = K.skills[(Math.floor(C.S.t / 1440) + C.hash(p.id)) % K.skills.length]; C.gainXp(p, k, K.xp * (sim ? K.simMul : 1)); } }
  /* ---------- temp crew ---------- */
  const temps = () => C.S.order.map(P).filter(p => p && p.temp && p.state === 'active'), away = p => ['mission', 'leave', 'garrison'].includes(p.state) && p.prevDuty && C.D.duty[p.prevDuty] && !['train', 'on_call', 'temp_crew'].includes(p.prevDuty) && C.D.duty[p.prevDuty].room !== 'anywhere';
  const gap = p => (p.temp ? 0 : 1);
  function wasTemp(p) { return !!p.temp; }
  function place(p, duty, cover) { p.duty = duty; p.temp.cover = cover || null; p.trainSkill = null; delete p.mainDuty; }
  function extraHands(p) {   // nobody to cover: a basic room that has a place free
    const open = C.openPlaces(), L = X().temp.basic.filter(d => open[d] > 0 && C.canWork(p, d)); if (!L.length) return 'temp_crew'; return L.sort((a, b) => C.effSkill(p, C.D.duty[b].skill) - C.effSkill(p, C.D.duty[a].skill))[0]; }
  function step() {   // hourly
    if (!on()) return; const T = temps(); for (const p of C.S.order.map(P)) if (p && p.temp && p.state === 'active' && p.temp.cover) { const q = P(p.temp.cover); if (!q || !away(q)) { if (q && q.state === 'active' && q.duty === p.duty) C.log('🧰 ' + C.fullName(q) + ' is back; ' + C.fullName(p) + ' (temp crew) went back to helping out.', 'info'); place(p, extraHands(p), null); } }
    if (!T.length) return; const of = C.officer(); if (of) { const covered = new Set(T.map(p => p.temp.cover).filter(Boolean)), rank = C.rank, L = C.S.order.map(P).filter(p => p && away(p) && !covered.has(p.id) && !wasTemp(p)).sort((a, b) => rank(b.prevDuty) - rank(a.prevDuty));
      for (const q of L) { const open = C.openPlaces()[q.prevDuty] || 0, c = T.filter(p => !p.temp.cover && C.canWork(p, q.prevDuty)).sort((a, b) => C.effSkill(b, C.D.duty[q.prevDuty].skill) - C.effSkill(a, C.D.duty[q.prevDuty].skill))[0]; if (!c || !(open > 0)) continue; place(c, q.prevDuty, q.id); C.log('🧰 ' + C.fullName(of) + ' sent ' + C.fullName(c) + ' (temp crew) to cover ' + C.fullName(q) + ': ' + C.D.duty[q.prevDuty].label.toLowerCase() + '.', 'info'); } }
    for (const p of T) if (!p.temp.cover && (p.duty === 'temp_crew' || !C.D.duty[p.duty])) { const d = extraHands(p); if (d !== p.duty) place(p, d, null); } }
  function assigned(p, dutyId) {   // called when a job is given by hand
    if (dutyId === 'temp_crew' && on()) { p.temp = { on: C.S.t, cover: null }; delete p.callFrom; place(p, extraHands(p), null); return; } delete p.temp; if (dutyId === 'on_call') { p.callFrom = p.callFrom || null; } else delete p.callFrom; void gap; }
  function tempText(p) { if (!p || !p.temp) return ''; const q = p.temp.cover && P(p.temp.cover); return q ? 'temp crew, covering ' + C.fullName(q) : 'temp crew, extra hands'; }
  const counts = () => { const T = temps(); return { temps: T.length, covering: T.filter(p => p.temp.cover).length, call: C.working().filter(p => p.duty === 'on_call').length }; };
  return { on, list: () => (on() ? all() : []), byId, save, remove, ready, why, setCall, putOnCall, offCall, callDay, step, assigned, tempText, temps, counts, nextName, max: () => X().maxMembers, room: () => all().length < X().maxTeams };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.TEAMKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
