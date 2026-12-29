/* SPACED: Manifest — small craft in battle (v0.354): turns our shuttles, gunships and freighters into ships the battle engine can fly, one captain for all
   of them, and brings the damage home. Used when only fleet craft are in a fight, and for practice from the refit screen. No page code here. */
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function make(C) {
  const R = () => C.D.craft.battle, craft = id => (C.S.fleet || []).find(c => String(c.id) === String(id)), on = () => !!R() && C.S.cfg.switches.craftFights !== false;
  const ROOM = { gun: 'gun_pod', missile: 'missile_rack', dronebay: 'drone_bay', tractor: 'tractor_beam', harpoon: 'craft_harpoon', ecm: 'ecm_suite', ram: 'prow_spike', shield: 'shield_projector', clamp: 'boarding_clamp', booster: 'boosters' };
  /* what a craft is worth in a fight */
  function ship(c) {
    const B = R(), st = C.stats(c), rooms = {}, n = {}; for (const m of c.cells) { if (!m) continue; n[m] = (n[m] || 0) + 1; const k = ROOM[m]; if (k) (rooms[k] = rooms[k] || []).push({ mk: 1, out: m === 'gun' ? B.podOut : 1, crew: true }); }
    const hull = Math.round(B.hull[0] + st.armor * B.hull[1] + st.mass * B.hull[2]), col = C.colors(c);
    return { cls: 'craft', craftId: c.id, craftCls: c.cls, mods: c.cells.filter(Boolean), name: 'the ' + String(c.name).replace(/^the /i, ''), hull, hullNow: Math.max(1, Math.round(hull * (c.cond == null ? 100 : c.cond) / 100)), shield: Math.round(B.shield[0] + st.shield * B.shield[1]), guns: Math.round((B.guns[0] + st.defense * B.guns[1]) * 10) / 10,
      speed: clamp(Math.round((B.speed[0] + st.speed * B.speed[1]) * 100) / 100, B.speed[2], B.speed[3]), sensors: Math.round(st.sensors * 1.5), mass: 0, rooms, craft: [], ammo: { seekers: (n.missile || 0) * B.seekers, hammers: (n.missile || 0) * B.hammers, chaff: 1 }, preset: 'balanced', colors: col, size: B.size[c.cls] || 1 }; }
  /* put the craft in charge of a setup made for the Gale */
  function into(su, ids, fake) { const L = (fake || ids.map(craft)).filter(Boolean).slice(0, R().most); if (!L.length) return su; su.gale = ship(L[0]); su.allies = L.slice(1).map(ship); su.squad = L.map(c => c.id); return su; }
  const ready = () => (C.S.fleet || []).filter(c => C.ready(c) === '' && (c.cond || 100) >= 30 && ship(c).guns > R().guns[0] + 0.5);
  const power = ids => ids.map(craft).filter(Boolean).reduce((a, c) => { const st = C.stats(c); return a + (st.defense * 2 + st.armor + st.shield) * Math.max(0.4, (c.cond || 100) / 100); }, 0);
  /* after the fight: the hull each craft lost, and practice for whoever flew */
  function home(res, crew) { const out = []; for (const x of res.squad || []) { const c = craft(x.craftId); if (!c) continue; const was = c.cond == null ? 100 : c.cond; c.cond = Math.min(was, x.down ? R().downCond : Math.max(R().downCond, Math.round(x.hullFrac * 100))); out.push({ name: c.name, cond: c.cond, was, down: x.down }); } for (const p of crew || []) { C.gainXp(p, 'piloting', 5); C.gainXp(p, 'marksmanship', 4); } return out; }
  /* a practice fight for one craft: nothing it does is kept */
  function tryWhy(c) { if (!on()) return 'Craft battles are switched off.'; if (!c.cells.includes('cockpit')) return 'It needs a cockpit.'; return ''; }
  function trySetup(c) { const s = ship(Object.assign({}, c, { cond: 100 })), foes = s.guns > 16 ? [{ cls: 'gunship' }, { cls: 'skiff' }] : s.guns > 9 ? [{ cls: 'gunship', cond: 75 }] : [{ cls: 'skiff' }]; return into({ seed: (C.S.uid * 7919 + (c.cells.filter(Boolean).length * 31)) >>> 0, tier: 1, counts: false, practice: true, faction: 'raiders', foes, opening: 'standoff', mission: 'skirmish', crew: {}, system: null, gale: {} }, [], [Object.assign({}, c, { cond: 100 })]); }
  return { on, ship, into, ready, power, home, tryWhy, trySetup, max: () => R().most };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.SQUADKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
