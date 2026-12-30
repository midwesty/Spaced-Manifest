/* SPACED: Manifest — picking an away team (v0.367): who's best for a job, teams filled in one tap, and what a team is missing. No page code here.
   A unit is what js/ui/away.js crewUnit() makes: { id, name, lead, hp, sk: { aim, melee, eva, med, tech }, powers: [] }. */
(function (root) {
'use strict';
const ROLES = ['security', 'medic', 'captain', 'engineer', 'spacewalker'];
const BASE = { security: u => Math.max(u.sk.aim, u.sk.melee) + 0.35 * Math.min(u.sk.aim, u.sk.melee), medic: u => u.sk.med + 0.2 * u.sk.aim, engineer: u => u.sk.tech + 0.2 * u.sk.aim, spacewalker: u => u.sk.eva + 0.35 * u.sk.aim, captain: u => (u.lead ? 6 + 0.3 * u.sk.aim : -99) };
const LIKE = { alive: { security: u => u.sk.melee * 1.2 + 0.3 * u.sk.aim }, loud: { security: u => u.sk.aim * 1.2 + 0.2 * u.sk.melee } };
const PLANS = {
  balanced: { name: 'Balanced', about: 'One of everything.', roles: ['security', 'medic', 'captain', 'engineer', 'spacewalker'], stun: true },
  alive: { name: 'Take them alive', about: 'Strong hands, cuffs and stun weapons.', roles: ['security', 'medic', 'captain', 'security', 'spacewalker'], stun: true, items: ['flash', 'foam'] },
  loud: { name: 'Go in loud', about: 'The best shots, lethal weapons, and fire.', roles: ['security', 'medic', 'captain', 'security', 'engineer'], stun: false, items: ['ember', 'shock'] },
  mutants: { name: 'Mutants', about: 'Everyone with powers of their own goes first.', roles: ['security', 'medic', 'captain', 'engineer', 'spacewalker'], powers: true } };
const hurt = u => (u.hp < 70 ? 1.5 : 0);
function score(u, role, plan) { const f = (LIKE[plan] || {})[role] || BASE[role]; return f(u) - hurt(u) + (plan === 'mutants' ? (u.powers || []).length * 12 : 0); }
const allowed = (u, r) => (r === 'captain' ? !!u.lead : true);
/* the best way to put these people in these places: tries the likeliest few for each place and keeps the best total */
function fill(plan, pool, max) {
  const P = PLANS[plan] || PLANS.balanced, lead = pool.some(u => u.lead), roles = P.roles.slice(0, max || 5).map(r => (r === 'captain' && !lead ? 'security' : r)), top = roles.map(r => pool.filter(u => allowed(u, r)).sort((a, b) => score(b, r, plan) - score(a, r, plan)).slice(0, 7));
  let best = null, now = [], used = new Set(); (function go(i, s) { if (i === roles.length) { if (!best || s > best.s) best = { s, L: now.slice() }; return; } let any = false; for (const u of top[i]) { if (used.has(u.id)) continue; any = true; used.add(u.id); now.push({ id: u.id, role: roles[i] }); go(i + 1, s + score(u, roles[i], plan)); now.pop(); used.delete(u.id); } if (!any) { now.push(null); go(i + 1, s - 20); now.pop(); } })(0, 0);
  return best ? best.L : []; }
/* these people, whoever they are: what should each of them do? As many different jobs as they can cover */
function assign(units) { let best = null; const now = []; (function go(i, s) { if (i === units.length) { if (!best || s > best.s) best = { s, L: now.slice() }; return; } for (const r of ROLES) { if (!allowed(units[i], r)) continue; const twice = now.filter(q => q.role === r).length; now.push({ id: units[i].id, role: r }); go(i + 1, s + score(units[i], r) - twice * 1.6); now.pop(); } })(0, 0); return best ? best.L : []; }
/* the best few for one place, leaving out anyone who's already going */
const forRole = (role, pool, out, n) => pool.filter(u => allowed(u, role) && !(out || []).includes(u.id)).sort((a, b) => score(b, role) - score(a, role)).slice(0, n || 6);
function words(u) {   // short, plain: what they're good at, and the one thing they aren't
  const good = [], g = (k, hi, a, b) => { const v = u.sk[k] || 0; if (v >= 4.5) good.push([v, a]); else if (v >= hi) good.push([v - 0.5, b]); }; g('aim', 3, 'Great shot', 'Good shot'); g('melee', 3, 'Great with fists', 'Good with fists'); g('med', 2.8, 'Great medic', 'Good medic'); g('tech', 3, 'Great with machines', 'Good with machines'); g('eva', 3, 'Great in space', 'Good in space'); good.sort((a, b) => b[0] - a[0]);
  return { good: good.map(q => q[1]).slice(0, 2), bad: (u.sk.aim || 0) < 1.5 ? 'Poor shot' : '' , hurt: u.hp < 70 }; }
const list = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]);
/* what a team can and can't do: [ok, text]. The gaps come last, so they're the last thing read */
function checks(T, roleOf) {
  if (!T.length) return [[false, 'Nobody’s going yet']]; const yes = [], no = [], who = f => T.filter(f).map(u => u.name), add = (L, good, bad) => (L.length ? yes.push([true, good(L.slice(0, 2), L.length)]) : no.push([false, bad]));
  const s = (n, a, b) => (n === 1 ? a : b);
  add(who(u => u.sk.med >= 2 || roleOf(u) === 'medic'), (L, n) => list(L) + ' can get people back up', 'Nobody’s trained to patch people up'); add(who(u => u.sk.tech >= 2 || roleOf(u) === 'engineer'), L => list(L) + ' can take terminals', 'Nobody knows terminals well'); add(who(u => roleOf(u) === 'spacewalker' || u.sk.eva >= 3.5), (L, n) => list(L) + ' can haul people in from space', 'Nobody’s quick to save someone pulled into space');
  add(who(u => u.sk.melee >= 3), (L, n) => list(L) + s(L.length, ' wins', ' win') + ' most fist fights', 'Nobody here is much good with their fists'); const aim = T.reduce((a, u) => a + u.sk.aim, 0) / T.length; if (aim < 2) no.push([false, 'Not many good shots here']); const h = who(u => u.hp < 70); if (h.length) no.push([false, h.length === T.length && h.length > 1 ? 'Everyone’s hurt already' : h.length > 2 ? h.length + ' of them are hurt already' : list(h) + s(h.length, ' is', ' are') + ' hurt already']); if (T.length <= 3) no.push([false, 'Only ' + T.length + ' going. Each gets two small moves a round']);
  return yes.concat(no); }
root.READYTEAM = { ROLES, PLANS, fill, assign, forRole, words, checks, score };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined' && module.exports) module.exports = (typeof window !== 'undefined' ? window : globalThis).READYTEAM;
