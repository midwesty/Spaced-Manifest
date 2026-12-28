/* SPACED: Manifest — crystal and cyborg animals: which worlds have them (v0.340). Worked out from the galaxy itself, once, the same in a new game and an old one:
   about half the worlds that suit them have a kind, and every kind lives somewhere. On a world already surveyed they show as new life signs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const KINDS = () => ((C.D.fauna || {}).families || []).filter(f => f.rare), R = () => C.D.fauna.rare, worlds = () => ((C.S.map || {}).systems || []).flatMap(s => s.planets), fits = p => KINDS().filter(f => f.biomes.includes(p.biome)), roll = s => (C.hash(s) >>> 0) / 4294967296;
  /* a friend's galaxy is grown from their seed, so both games work out the same answer; the shared home system rolls for itself */
  const home = () => ((C.D.cluster || {}).home || {}).id, seedOf = p => (p.seed != null ? p.seed : C.S.seed), key = p => 'rare:' + seedOf(p) + ':' + (p.lid || p.id), sig = () => C.hash(C.S.map.systems.slice(0, 6).map(s => s.id + ':' + s.x + ',' + s.y).join('|')) >>> 0;
  function map() { const S = C.S; if (!S.map || !KINDS().length) return {}; const n0 = S.map.systems.length; if (!S.rareLife || S.rareLife.b !== sig()) S.rareLife = { b: sig(), m: {}, g: {}, n: 0 }; const Q = S.rareLife, M = Q.m; if (Q.n === n0) return M; Q.n = n0;
    const groups = {}; for (const s of S.map.systems) for (const p of s.planets) if (M[p.id] === undefined && fits(p).length) { const g = s.id === home() ? '*' : String(seedOf(p)); (groups[g] = groups[g] || []).push(p); }
    for (const g in groups) { const W = groups[g]; for (const p of W) { const F = fits(p); M[p.id] = roll(key(p)) < R().chance ? F[Math.floor(roll(key(p) + ':k') * F.length)].id : 0; }
      if (g === '*' || Q.g[g]) continue; Q.g[g] = 1; const count = k => W.filter(p => M[p.id] === k).length;
      for (const f of KINDS()) if (!count(f.id)) {   // every kind lives somewhere: it takes the place of a kind with another home, or else an empty world
        const L = W.filter(p => f.biomes.includes(p.biome)).sort((x, y) => roll(key(x) + f.id) - roll(key(y) + f.id)), p = L.find(q => M[q.id] && count(M[q.id]) > 1) || L.find(q => !M[q.id]); if (p) M[p.id] = f.id; } }
    return M; }
  const on = () => C.S.cfg.switches.rareLife !== false;
  function make1(p, f) { let s = C.hash(key(p) + ':a') >>> 0; const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, ri = (a, b) => a + Math.floor(r() * (b - a + 1)), W = C.D.fauna.words, size = ri(f.size[0], f.size[1]), temper = ri(f.temper[0], f.temper[1]), sw = (W.size[String(size)] || ['']), nm = [sw[Math.floor(r() * sw.length)], W.color[Math.floor(r() * W.color.length)], f.label].filter(Boolean).join(' ').toLowerCase();
    return { id: p.id + '_sx', planet: p.id, family: f.id, rare: true, name: nm.charAt(0).toUpperCase() + nm.slice(1), size, temper, hardiness: ri(3, 5), fertility: ri(f.fertility[0], f.fertility[1]), smarts: ri(1, 4), tame: Math.round(Math.max(0.05, Math.min(1, f.tame + (r() - 0.5) * 0.2)) * 100) / 100, hues: f.hues.slice(), look: JSON.parse(JSON.stringify(f.look)), pop: C.D.fauna.study.wildPop, known: 0, study: 0, held: 0 }; }
  /* add it to a world's life, if that world has one and doesn't list it yet */
  function add(p, list) { const k = on() && map()[p.id]; if (k && !list.some(x => x.id === p.id + '_sx')) list.push(make1(p, KINDS().find(f => f.id === k))); return list; }
  const sign = p => p.scan >= 2 && (C.S.fauna[p.id] || []).some(x => x.rare && x.known < 1), signs = () => (on() ? worlds().filter(sign) : []);
  /* on load: worlds we'd already looked at get theirs too, and CAM says so once */
  function setup() { const S = C.S; if (!S.map || !S.fauna || !on()) return; for (const p of worlds()) if (S.fauna[p.id]) add(p, S.fauna[p.id]); if (S.rareTold) return; S.rareTold = 1; const L = signs(); if (!L.length) return; const t = 'New life signs on ' + L.length + ' world' + (L.length === 1 ? '' : 's') + ' we’ve already surveyed: ' + L.slice(0, 4).map(p => p.name).join(', ') + (L.length > 4 ? ' and ' + (L.length - 4) + ' more' : '') + '. A scouting party could find out what it is.'; C.log('CAM: ' + t + ' The list is in the Codex.', 'cam'); C.news(t, { tab: 'missions', sub: 'codex' }); }
  return { KINDS, map, add, sign, signs, setup, on, special: cls => !!((C.D.hb.bodies || {})[cls] || {}).lab };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.RAREKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
