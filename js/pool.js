/* SPACED: Manifest — pool (v0.217): the physics and the rules, no screen. Fixed time steps and only + − × ÷ and square roots
   inside the simulation, so the same shot gives the same result on every device (fleet games send the shot, not the result).
   Spin (follow, draw, side), jump shots, cushions, pockets. Games: 8-ball, 9-ball, cutthroat (3 players), and two from the
   original SPACED: Blitzards (don't break the bottles) and Space Pool (9-ball with fuses and chaos, counted in shots, not seconds). */
(function (root) {
'use strict';
const TB = { L: 2.24, W: 1.12, R: 0.028575, corner: 0.062, side: 0.068, dt: 1 / 300, g: 9.81, muS: 0.2, muR: 0.012, eBall: 0.95, eCush: 0.76, spinDecay: 0.985, vmax: 6.5, maxSteps: 300 * 25 };
const HL = TB.L / 2, HW = TB.W / 2;
const POCKETS = [{ x: -HL, y: -HW, r: TB.corner }, { x: 0, y: -HW - 0.01, r: TB.side }, { x: HL, y: -HW, r: TB.corner }, { x: -HL, y: HW, r: TB.corner }, { x: 0, y: HW + 0.01, r: TB.side }, { x: HL, y: HW, r: TB.corner }];
const PNAME = ['the bottom-left corner', 'the bottom side pocket', 'the bottom-right corner', 'the top-left corner', 'the top side pocket', 'the top-right corner'];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function ball(n, x, y, kind) { return { n, x, y, z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, side: 0, pocketed: false, pocket: -1, kind: kind || 'ball' }; }
function rack(game, seed) {   // where the balls start
  const R = TB.R, d = R * 2.002, row = d * 0.8660254, footX = HL / 2, R2 = rng(seed || 1), out = [ball(0, -HL / 2, 0)];
  const tri = (nums) => { let k = 0; for (let r = 0; r < 5 && k < nums.length; r++) for (let j = 0; j <= r && k < nums.length; j++) out.push(ball(nums[k++], footX + r * row, (j - r / 2) * d)); };
  const diamond = (nums) => { const rows = [1, 2, 3, 2, 1]; let k = 0; for (let r = 0; r < 5; r++) for (let j = 0; j < rows[r]; j++) out.push(ball(nums[k++], footX + r * row, (j - (rows[r] - 1) / 2) * d)); };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R2() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  if (game === 'nine' || game === 'space') { const mid = shuffle([2, 3, 4, 5, 6, 7, 8]); diamond([1, mid[0], mid[1], mid[2], 9, mid[3], mid[4], mid[5], mid[6]]); }
  else if (game === 'blitz') { const mid = shuffle([2, 3, 4, 5, 6, 7, 8]); diamond([1, mid[0], mid[1], mid[2], 9, mid[3], mid[4], mid[5], mid[6]]);
    const spots = [[-0.25, 0.32], [-0.25, -0.32], [0.12, 0.36], [0.12, -0.36]]; spots.forEach(([x, y], i) => out.push(ball(100 + i, x + (R2() - 0.5) * 0.1, y + (R2() - 0.5) * 0.08, 'bottle'))); }
  else { const order = shuffle([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]); order.splice(4, 0, 8);   // the 8 in the middle
    if ((order[10] < 8) === (order[14] < 8)) { const want = order[10] < 8 ? (n => n > 8) : (n => n < 8), k = order.findIndex((n, i) => i !== 4 && i !== 10 && i !== 14 && want(n)); if (k >= 0) [order[14], order[k]] = [order[k], order[14]]; }   // a solid and a stripe in the back corners
    tri(order); }
  return out;
}
/* ---------- physics ---------- */
function shoot(balls, sh) {   // sh: { dx, dy (aim, any length), power 0..1, tipX -1..1 (side), tipY -1..1 (follow + / draw −), elev 0..1 (jump) }
  const c = balls.find(b => b.n === 0 && !b.pocketed); if (!c) return; const L = Math.sqrt(sh.dx * sh.dx + sh.dy * sh.dy) || 1, ux = sh.dx / L, uy = sh.dy / L, v = Math.max(0.05, Math.min(1, sh.power)) * TB.vmax;
  c.vx = ux * v; c.vy = uy * v; const ty = Math.max(-1, Math.min(1, sh.tipY || 0)), tx = Math.max(-1, Math.min(1, sh.tipX || 0)), el = Math.max(0, Math.min(1, sh.elev || 0));
  c.fx = ux * v * ty * 1.25; c.fy = uy * v * ty * 1.25;   // spin, as a speed at the cloth: none for a centre hit, forward for follow, backward for draw
  c.side = tx * v * 0.5; if (el > 0.25 && ty < 0.2) { c.vz = v * el * 0.5; const k = 1 - el * 0.35; c.vx *= k; c.vy *= k; c.fx *= k; c.fy *= k; }
}
function step(S) {   // one fixed step, cut into smaller ones while anything moves fast (so a hit lands where it should)
  let vm = 0; for (const b of S.balls) if (!b.pocketed) { const v = Math.abs(b.vx) + Math.abs(b.vy); if (v > vm) vm = v; }
  const n = Math.max(1, Math.min(10, Math.ceil(vm * TB.dt / (TB.R * 0.15)))); for (let i = 0; i < n; i++) sub(S, TB.dt / n); for (const b of S.balls) b.side *= TB.spinDecay; }
function sub(S, dt) {
  const R = TB.R, B = S.balls, ev = S.ev;
  for (const b of B) { if (b.pocketed) continue;
    if (b.z > 0 || b.vz > 0) { b.vz -= TB.g * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; if (b.vz < -0.4) b.vz = -b.vz * 0.35; else b.vz = 0; } }
    if (b.z <= 0.0005) {   // on the cloth: sliding friction pulls speed toward the rolling speed, then rolling friction slows it
      const sx = b.vx - b.fx, sy = b.vy - b.fy, sl = Math.sqrt(sx * sx + sy * sy), sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sl > 0.01) { const a = TB.muS * TB.g * dt, k = Math.min(1, 3.5 * a / sl); b.vx -= sx * k * 0.2857; b.vy -= sy * k * 0.2857; b.fx += sx * k * 0.7143; b.fy += sy * k * 0.7143; }   // sliding: friction trades speed for spin until it rolls (at 5/7 of the slide speed plus 2/7 of the spin)
      else { if (sp > 0) { const d2 = Math.max(0, sp - TB.muR * TB.g * dt) / sp; b.vx *= d2; b.vy *= d2; } b.fx = b.vx; b.fy = b.vy; }
    }
    b.x += b.vx * dt; b.y += b.vy * dt; }
  // pockets
  for (const b of B) { if (b.pocketed) continue; for (let i = 0; i < 6; i++) { const P = POCKETS[i], dx = b.x - P.x, dy = b.y - P.y; if (dx * dx + dy * dy < P.r * P.r && b.z < R) { b.pocketed = true; b.pocket = i; b.vx = b.vy = b.vz = 0; ev.push({ k: 'pocket', n: b.n, kind: b.kind, p: i }); break; } } }
  // cushions (not across the pocket mouths)
  for (const b of B) { if (b.pocketed || b.z > R * 1.5) continue; const nearP = POCKETS.some(P => { const dx = b.x - P.x, dy = b.y - P.y; return dx * dx + dy * dy < (P.r + R * 1.3) * (P.r + R * 1.3); }); if (nearP) continue;
    if (b.x < -HL + R && b.vx < 0) { b.x = -HL + R; b.vx = -b.vx * TB.eCush; b.vy += b.side * 0.25; b.fx = -b.fx * 0.4; b.side *= 0.5; ev.push({ k: 'rail', n: b.n }); }
    if (b.x > HL - R && b.vx > 0) { b.x = HL - R; b.vx = -b.vx * TB.eCush; b.vy -= b.side * 0.25; b.fx = -b.fx * 0.4; b.side *= 0.5; ev.push({ k: 'rail', n: b.n }); }
    if (b.y < -HW + R && b.vy < 0) { b.y = -HW + R; b.vy = -b.vy * TB.eCush; b.vx -= b.side * 0.25; b.fy = -b.fy * 0.4; b.side *= 0.5; ev.push({ k: 'rail', n: b.n }); }
    if (b.y > HW - R && b.vy > 0) { b.y = HW - R; b.vy = -b.vy * TB.eCush; b.vx += b.side * 0.25; b.fy = -b.fy * 0.4; b.side *= 0.5; ev.push({ k: 'rail', n: b.n }); } }
  // ball against ball
  for (let i = 0; i < B.length; i++) { const a = B[i]; if (a.pocketed) continue; for (let j = i + 1; j < B.length; j++) { const b = B[j]; if (b.pocketed) continue; if (Math.abs(a.z - b.z) > R * 1.6) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = 2 * R; if (d2 >= m * m || d2 === 0) continue; const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    const ov = (m - d) / 2; a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov; if (rel <= 0) continue;
    const imp = rel * (1 + TB.eBall) / 2; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
    // the shooter keeps its spin: after contact it slides, and follow or draw takes it forward or back along the shot
    b.fx = 0; b.fy = 0; ev.push({ k: 'hit', a: a.n, b: b.n, ak: a.kind, bk: b.kind, speed: rel }); } }
}
function settle(S) { let n = 0; while (n++ < TB.maxSteps) { step(S); if (S.balls.every(b => b.pocketed || (Math.abs(b.vx) + Math.abs(b.vy) < 0.004 && b.z === 0 && Math.abs(b.vz) < 0.01))) break; } for (const b of S.balls) { b.vx = b.vy = b.vz = 0; b.fx = b.fy = 0; b.side = 0; } return n; }
function sim(balls, sh, opts) {   // the whole shot: a copy of the balls, the events, and (if asked) frames to animate
  const S = { balls: balls.map(b => Object.assign({}, b)), ev: [] }; shoot(S.balls, sh); const frames = []; let n = 0, every = (opts && opts.every) || 0;
  while (n++ < TB.maxSteps) { step(S); if (every && n % every === 0) frames.push(S.balls.map(b => [b.x, b.y, b.z, b.pocketed ? 1 : 0])); if (S.balls.every(b => b.pocketed || (Math.abs(b.vx) + Math.abs(b.vy) < 0.004 && b.z === 0 && Math.abs(b.vz) < 0.01))) break; }
  for (const b of S.balls) { b.vx = b.vy = b.vz = 0; b.fx = b.fy = 0; b.side = 0; } frames.push(S.balls.map(b => [b.x, b.y, b.z, b.pocketed ? 1 : 0])); return { balls: S.balls, ev: S.ev, frames, steps: n };
}
/* ---------- aiming help ---------- */
function ghost(cue, obj, P) {   // where the cue ball must be to send obj toward pocket P, and how hard that cut is
  const tx = P.x - obj.x, ty = P.y - obj.y, tl = Math.sqrt(tx * tx + ty * ty) || 1, gx = obj.x - tx / tl * 2 * TB.R, gy = obj.y - ty / tl * 2 * TB.R, ax = gx - cue.x, ay = gy - cue.y, al = Math.sqrt(ax * ax + ay * ay) || 1;
  const cut = (ax * tx + ay * ty) / (al * tl); return { gx, gy, dx: ax, dy: ay, cut, dist: al + tl }; }
function blocked(balls, x0, y0, x1, y1, skip) { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1; for (const b of balls) { if (b.pocketed || skip.includes(b)) continue; let t = ((b.x - x0) * dx + (b.y - y0) * dy) / L2; if (t < 0 || t > 1) continue; const px = x0 + dx * t - b.x, py = y0 + dy * t - b.y; if (px * px + py * py < (2 * TB.R) * (2 * TB.R) * 0.98) return b; } return null; }
function shots(balls, legal) {   // every simple shot at a legal ball into a pocket, best first
  const cue = balls.find(b => b.n === 0 && !b.pocketed); if (!cue) return []; const out = [];
  for (const o of balls) { if (o.pocketed || o.n === 0 || !legal(o)) continue; for (let i = 0; i < 6; i++) { const g = ghost(cue, o, POCKETS[i]); if (g.cut < 0.15) continue;
    if (blocked(balls, cue.x, cue.y, g.gx, g.gy, [cue, o]) || blocked(balls, o.x, o.y, POCKETS[i].x, POCKETS[i].y, [o])) continue;
    const ease = g.cut * g.cut / (0.4 + g.dist); out.push({ n: o.n, kind: o.kind, pocket: i, dx: g.dx, dy: g.dy, power: Math.min(1, 0.25 + g.dist / 3.2 + (1 - g.cut) * 0.25), ease, word: ease > 0.6 ? 'easy' : ease > 0.3 ? 'fair' : 'hard' }); } }
  return out.sort((a, b) => b.ease - a.ease);
}
function guide(balls, dx, dy) {   // the aim line: where the cue ball first touches something, and where both go after
  const cue = balls.find(b => b.n === 0 && !b.pocketed); if (!cue) return null; const L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L; let best = null, bt = 1e9;
  for (const b of balls) { if (b === cue || b.pocketed) continue; const fx = b.x - cue.x, fy = b.y - cue.y, t = fx * ux + fy * uy; if (t <= 0) continue; const px = fx - ux * t, py = fy - uy * t, h2 = px * px + py * py, r2 = 4 * TB.R * TB.R; if (h2 >= r2) continue; const tt = t - Math.sqrt(r2 - h2); if (tt < bt) { bt = tt; best = b; } }
  let wall = 1e9; for (const [lim, d] of [[HL - TB.R, ux], [-HL + TB.R, ux], [HW - TB.R, uy], [-HW + TB.R, uy]]) { const cur = d === ux ? cue.x : cue.y; if (d === 0) continue; const t = (lim - cur) / d; if (t > 0 && t < wall) wall = t; }
  if (!best || bt > wall) return { hit: null, x: cue.x + ux * wall, y: cue.y + uy * wall };
  const gx = cue.x + ux * bt, gy = cue.y + uy * bt, nx = best.x - gx, ny = best.y - gy, nl = Math.sqrt(nx * nx + ny * ny) || 1, on = (ux * nx + uy * ny) / nl, tx = ux - nx / nl * on, ty = uy - ny / nl * on;
  return { hit: best.n, kind: best.kind, x: gx, y: gy, ox: nx / nl, oy: ny / nl, cx: tx, cy: ty, full: on };
}
/* ---------- the games ---------- */
const GAMES = {
  eight: { label: '8-ball', players: [2, 2], about: 'Solids (1–7) or stripes (9–15), then the 8. Sink the 8 early, or scratch on it, and you lose.' },
  nine: { label: '9-ball', players: [2, 4], about: 'Always hit the lowest ball first. Sink the 9 on a legal shot to win.' },
  cutthroat: { label: 'Cutthroat', players: [3, 3], about: 'Three players, five balls each (1–5, 6–10, 11–15). Sink the others’ balls; the last with any left standing wins.' },
  blitz: { label: 'Blitzards', players: [2, 4], about: 'From the original SPACED. Sink numbered balls for a point each. Hit a void-bottle and it shatters: −2 and your turn ends. Pocket a bottle and you forfeit. First to 10.' },
  space: { label: 'Space Pool', players: [2, 4], about: 'From the original SPACED. 9-ball in order on a blacklight table. Each ball has a fuse of 6 shots: if it isn’t sunk in time it blows, nudging everything near it. Every few shots, chaos. A ball is 1 point, the 9 is 3. First to 6.' }
};
function newGame(game, players, seed) {   // players: [{ id, name }]
  const G = { game, seed: seed >>> 0, v: (p, one, many) => p.name === 'You' ? many : one, balls: rack(game, seed), players: players.map(p => Object.assign({ score: 0, group: null, out: false, fouls: 0 }, p)), turn: 0, inHand: false, open: true, over: null, shots: 0, log: [], fuse: 6, chaosIn: 4, chaos: null, R: rng((seed >>> 0) + 99) };
  if (game === 'cutthroat') G.players.forEach((p, i) => { p.group = [[1, 5], [6, 10], [11, 15]][i] || null; });
  return G; }
const lowest = G => { const L = G.balls.filter(b => !b.pocketed && b.n > 0 && b.kind === 'ball').map(b => b.n); return L.length ? Math.min(...L) : null; };
function legalFor(G, b) { const me = G.players[G.turn]; if (b.kind !== 'ball' || b.n === 0) return false;
  if (G.game === 'nine' || G.game === 'space') return b.n === lowest(G);
  if (G.game === 'eight') { if (!me.group) return b.n !== 8; const mine = G.balls.filter(x => !x.pocketed && x.n !== 0 && x.n !== 8 && (me.group === 'solids' ? x.n < 8 : x.n > 8)); return mine.length ? (me.group === 'solids' ? b.n < 8 : b.n > 8) && b.n !== 8 : b.n === 8; }
  if (G.game === 'cutthroat') return !(me.group && b.n >= me.group[0] && b.n <= me.group[1]);
  return b.n > 0; }
function play(G, sh) {   // take the shot for whoever's turn it is; apply the rules; return what happened (and frames to animate)
  if (G.over) return null; const me = G.players[G.turn], r = sim(G.balls, sh, { every: 6 }), first = r.ev.find(e => e.k === 'hit' && e.a === 0), sunk = r.ev.filter(e => e.k === 'pocket'), scratch = sunk.some(e => e.n === 0);
  const firstBall = first ? G.balls.find(b => b.n === first.b) : null; let foul = !first ? 'missed everything' : !legalFor(G, firstBall) ? 'hit the wrong ball first' : scratch ? 'scratched' : null; let keep = false; const lines = []; G.shots++;
  G.balls = r.balls; const nums = sunk.filter(e => e.kind === 'ball' && e.n > 0).map(e => e.n);
  if (G.game === 'eight') {
    if (nums.includes(8)) { const mineLeft = me.group ? G.balls.some(b => !b.pocketed && b.n !== 0 && b.n !== 8 && (me.group === 'solids' ? b.n < 8 : b.n > 8)) : true; G.over = (mineLeft || foul) ? { winner: G.players[(G.turn + 1) % 2].id, why: me.name + ' sank the 8 ' + (foul ? 'on a foul' : 'too early') } : { winner: me.id, why: me.name + ' sank the 8' }; }
    else { if (!me.group && !foul && nums.length) { const s = nums.filter(n => n < 8).length, t = nums.filter(n => n > 8).length; if (s !== t) { me.group = s > t ? 'solids' : 'stripes'; G.players[(G.turn + 1) % 2].group = me.group === 'solids' ? 'stripes' : 'solids'; lines.push(me.name + ' ' + G.v(me, 'takes', 'take') + ' ' + me.group + '.'); } }
      keep = !foul && nums.some(n => !me.group || (me.group === 'solids' ? n < 8 : n > 8)); } }
  else if (G.game === 'nine') { if (nums.includes(9)) { if (!foul) G.over = { winner: me.id, why: me.name + ' sank the 9' }; else { const nb = G.balls.find(b => b.n === 9); nb.pocketed = false; nb.x = HL / 2; nb.y = 0; lines.push('The 9 comes back up (it was a foul).'); } } keep = !foul && nums.length > 0; }
  else if (G.game === 'cutthroat') { keep = !foul && nums.some(n => G.players.some((p, i) => i !== G.turn && p.group && n >= p.group[0] && n <= p.group[1])); if (foul) { const back = G.players.find((p, i) => i !== G.turn && !p.out); if (back) { const b2 = G.balls.find(b => b.pocketed && b.n >= back.group[0] && b.n <= back.group[1]); if (b2) { b2.pocketed = false; b2.x = HL / 2; b2.y = 0; lines.push('Foul: one of ' + back.name + '’s balls comes back.'); } } }
    for (const p of G.players) if (!p.out && !G.balls.some(b => !b.pocketed && b.n >= p.group[0] && b.n <= p.group[1])) { p.out = true; lines.push(p.name + ' ' + G.v(p, 'has', 'have') + ' no balls left.'); }
    const left = G.players.filter(p => !p.out); if (left.length === 1) G.over = { winner: left[0].id, why: left[0].name + ' ' + G.v(left[0], 'is', 'are') + ' the last one standing' }; }
  else if (G.game === 'blitz') { const bottleHit = r.ev.find(e => e.k === 'hit' && (e.ak === 'bottle' || e.bk === 'bottle') && e.speed > 0.4), bottleSunk = sunk.find(e => e.kind === 'bottle');
    if (bottleSunk) { G.over = { winner: G.players[(G.turn + 1) % G.players.length].id, why: me.name + ' pocketed a void-bottle and ' + G.v(me, 'forfeits', 'forfeit') }; }
    else { me.score += nums.length; if (bottleHit) { const bt = G.balls.find(b => b.n === (bottleHit.ak === 'bottle' ? bottleHit.a : bottleHit.b)); if (bt) bt.pocketed = true; me.score = Math.max(0, me.score - 2); foul = foul || 'shattered a void-bottle'; lines.push('💥 A void-bottle shatters! −2.'); }
      keep = !foul && nums.length > 0; if (me.score >= 10 || !G.balls.some(b => !b.pocketed && b.kind === 'ball' && b.n > 0)) { const top = G.players.slice().sort((a, b) => b.score - a.score)[0]; G.over = { winner: top.id, why: top.name + ' reached ' + top.score }; } } }
  else if (G.game === 'space') { if (!foul) for (const n of nums) me.score += n === 9 ? 3 : 1; keep = !foul && nums.length > 0;
    G.fuse = nums.length ? 6 : G.fuse - 1;
    if (G.fuse <= 0) { const L = lowest(G), b = G.balls.find(x => x.n === L); if (b) { b.pocketed = true; lines.push('💣 The ' + L + '-ball’s fuse ran out: it blew!'); for (const x of G.balls) { if (x.pocketed || x === b) continue; const dx = x.x - b.x, dy = x.y - b.y, d = Math.sqrt(dx * dx + dy * dy); if (d < 0.25 && d > 0) { x.x = Math.max(-HL + TB.R, Math.min(HL - TB.R, x.x + dx / d * 0.08)); x.y = Math.max(-HW + TB.R, Math.min(HW - TB.R, x.y + dy / d * 0.08)); } } } G.fuse = 6; }
    G.chaosIn--; G.chaos = null; if (G.chaosIn <= 0) { G.chaosIn = 3 + Math.floor(G.R() * 3); const k = ['flip', 'swap', 'well'][Math.floor(G.R() * 3)]; G.chaos = k; const live = G.balls.filter(b => !b.pocketed && b.n > 0);
      if (k === 'flip') { for (const b of G.balls) if (!b.pocketed) b.x = -b.x; lines.push('🔄 CHAOS: the table flipped!'); }
      else if (k === 'swap' && live.length >= 2) { const a = live[Math.floor(G.R() * live.length)], c = live[Math.floor(G.R() * live.length)]; if (a !== c) { [a.x, c.x] = [c.x, a.x]; [a.y, c.y] = [c.y, a.y]; } lines.push('🔀 CHAOS: two balls swapped places!'); }
      else { const wx = (G.R() - 0.5) * HL, wy = (G.R() - 0.5) * HW; for (const b of live) { const dx = wx - b.x, dy = wy - b.y, d = Math.sqrt(dx * dx + dy * dy); if (d > 0.05) { b.x += dx / d * Math.min(0.1, d / 3); b.y += dy / d * Math.min(0.1, d / 3); } } lines.push('🌀 CHAOS: a gravity well pulled everything in!'); } }
    if (me.score >= 6 || lowest(G) === null) { const top = G.players.slice().sort((a, b) => b.score - a.score)[0]; G.over = { winner: top.id, why: top.name + ' reached ' + top.score }; } }
  if (scratch) { const c = G.balls.find(b => b.n === 0); c.pocketed = false; c.x = -HL / 2; c.y = 0; }
  if (foul && !G.over) lines.unshift('Foul: ' + me.name + ' ' + foul + '.');
  const sunkWords = nums.length ? me.name + ' sank ' + nums.map(n => 'the ' + n).join(', ') + '.' : null; if (sunkWords) lines.unshift(sunkWords);
  if (!G.over) { if (!keep) { let k = 0; do { G.turn = (G.turn + 1) % G.players.length; k++; } while (G.players[G.turn].out && k < 5); } G.inHand = !!foul; }
  G.log.push(...lines); return { frames: r.frames, ev: r.ev, foul, keep, lines, sunk: nums };
}
function placeCue(G, x, y) { const c = G.balls.find(b => b.n === 0); x = Math.max(-HL + TB.R, Math.min(HL - TB.R, x)); y = Math.max(-HW + TB.R, Math.min(HW - TB.R, y)); if (G.balls.some(b => b !== c && !b.pocketed && (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) < 4 * TB.R * TB.R)) return 'Too close to another ball.'; c.x = x; c.y = y; c.pocketed = false; G.inHand = false; return ''; }
function npcShot(G, skill, R) {   // the crew aim like they play: better aim with more skill, never perfect
  R = R || Math.random; const L = shots(G.balls, b => legalFor(G, b)); const s = Math.max(0.15, Math.min(0.97, skill)); let sh;
  if (L.length) { const pick = L[0]; const err = (1 - s) * 0.09 * (R() - 0.5) * 2, c = Math.cos(err), sn = Math.sin(err); sh = { dx: pick.dx * c - pick.dy * sn, dy: pick.dx * sn + pick.dy * c, power: Math.min(1, pick.power * (0.85 + R() * 0.3)), tipX: 0, tipY: (R() - 0.5) * 0.4, elev: 0, aim: pick }; }
  else { const c = G.balls.find(b => b.n === 0), t = G.balls.filter(b => !b.pocketed && legalFor(G, b)).sort((a, b) => ((a.x - c.x) ** 2 + (a.y - c.y) ** 2) - ((b.x - c.x) ** 2 + (b.y - c.y) ** 2))[0]; sh = t ? { dx: t.x - c.x + (R() - 0.5) * 0.01, dy: t.y - c.y + (R() - 0.5) * 0.01, power: G.shots === 0 ? 0.95 : 0.4 + R() * 0.2, tipX: 0, tipY: 0, elev: 0 } : { dx: 1, dy: 0.1, power: 0.3 }; }
  return sh; }
function replay(G, log) {   // v0.218: bring a fresh rack up to date from a fleet table's shot list (no frames kept)
  for (const e of log || []) { if (G.over) break; const sh = e.sh || e; if (G.inHand && sh.cx != null) placeCue(G, sh.cx, sh.cy); play(G, sh); } return G; }
const POOL = { replay, TB, POCKETS, PNAME, GAMES, rack, sim, shoot, step, settle, ghost, shots, guide, newGame, play, legalFor, lowest, placeCue, npcShot, rng };
root.POOL = POOL; if (typeof module !== 'undefined') module.exports = POOL;
})(typeof window !== 'undefined' ? window : globalThis);
