// ============================================================
// POOJECTILE — enemies.js
//
// Enemy entity system. Pool of 100 slots, recycled. Movement
// AI dispatched on movePattern string from enemies.json so
// patterns can be added by data without engine changes.
//
// Collision is also handled here: we iterate alive enemies
// once per frame and check them against projectiles + player.
// This is O(enemies × projectiles) but with the pools capped
// at sane sizes (100 enemies × 300 projectiles = 30k cmps/frame)
// it's well within budget on any device. Spatial partitioning
// can come later if profiling demands it.
//
// Public API on gs.enemies:
//   spawn({ typeId, x, y })   -> enemy or null
//   forEachAlive(fn)
//   clear()
//
// Difficulty multipliers (config.difficulty[level]) are applied
// at spawn time to hp/speed.
// ============================================================

import { PHASES, transitionTo } from './engine.js';
import { circleHit, circleHitsBox, createPool, dampLerp, resolveColor } from './utils.js';

const POOL_SIZE = 100;
const VERTEX_COUNT = 9;   // fixed for the asteroid polygon

// Off-screen cull margin (mostly for the bottom — enemies that
// scroll off the bottom of the screen disappear without reward)
const CULL_MARGIN_BOTTOM = 80;
const CULL_MARGIN_SIDES  = 60;

function makeEnemy() {
  // Preallocate everything an enemy might need — zero alloc during gameplay.
  const vertices = new Array(VERTEX_COUNT);
  for (let i = 0; i < VERTEX_COUNT; i++) vertices[i] = { r: 1, theta: 0 };
  return {
    alive: false,
    typeId: null,
    typeDef: null,
    x: 0, y: 0,
    vx: 0, vy: 0,
    hp: 1,
    maxHp: 1,
    age: 0,
    size: 14,
    rotation: 0,
    rotationSpeed: 0,
    flashTime: 0,         // brief white flash on hit
    vertices,
    // Pattern-specific scratch state
    pattern: {
      baseX: 0, amp: 0, freq: 1, phase: 0,
      targetVx: 0, nextChange: 0,
      anchorY: 0, atAnchor: false, holdT: 0,
      t: 0,
    },
    // Shooting state (initialized per-spawn)
    shootTimer: 0,         // counts UP until ready to fire
    shootReady: false,     // whether minFireY + firstShotDelay have passed
    spiralPhase: 0,        // running angle for spiral pattern
    // Proximity mine state
    mineTriggered: false,
    mineFuseTimer: 0,
    // Spawner state
    spawnerTimer: 0,
    spawnerReady: false,
    // Wormhole state
    pairId: 0,       // matches with the other wormhole in the pair
    wormholePhase: 0,   // rotation phase for visual
  };
}

export const enemiesSystem = {
  id: 'enemies',
  priority: 70,         // renders above projectiles
  phases: [PHASES.PLAYING, PHASES.PAUSED, PHASES.BOSS_FIGHT, PHASES.BOSS_WARNING],

  init(gs) {
    const pool = createPool(POOL_SIZE, makeEnemy);

    gs.enemies = {
      pool,

      spawn({ typeId, x, y, extra }) {
        const def = gs.data?.enemies?.enemies?.[typeId];
        if (!def) {
          console.warn(`[Enemies] Unknown type "${typeId}"`);
          return null;
        }
        const e = pool.acquire();
        if (!e) return null;

        // Apply difficulty multipliers: global (easy/normal/hard) + per-level ramp
        const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
        const levelDef = gs.level?.def;
        // Some entities shouldn't scale — they're environmental or friendly
        const nonScaling = def.special === 'indestructible' || def.special === 'wormhole' ||
                           def.special === 'gravity_well' || def.special === 'escort';
        const levelHpMult    = (!nonScaling && levelDef?.enemyHpMult)    ? levelDef.enemyHpMult    : 1;
        const levelSpeedMult = (!nonScaling && levelDef?.enemySpeedMult) ? levelDef.enemySpeedMult : 1;
        const hp = Math.max(1, Math.round(def.hp * (diff.enemyHpMultiplier ?? 1) * levelHpMult));
        const speed = def.speed * (diff.enemySpeedMultiplier ?? 1) * levelSpeedMult;

        e.alive = true;
        e.typeId = typeId;
        e.typeDef = def;
        e.x = x;
        e.y = y;
        e.vx = 0;
        e.vy = speed;
        e.hp = hp;
        e.maxHp = hp;
        e.age = 0;
        e.size = def.size;
        e.rotation = Math.random() * Math.PI * 2;
        e.rotationSpeed = (Math.random() - 0.5) * 1.2;
        e.flashTime = 0;

        // Shooting state reset
        e.shootTimer = 0;
        e.shootReady = false;
        e.spiralPhase = Math.random() * Math.PI * 2;

        // Random asteroid silhouette
        for (let i = 0; i < VERTEX_COUNT; i++) {
          e.vertices[i].r = 0.78 + Math.random() * 0.35;
          e.vertices[i].theta = (Math.PI * 2 * i) / VERTEX_COUNT
                              + (Math.random() - 0.5) * 0.25;
        }

        // Pattern init
        switch (def.movePattern) {
          case 'sine_wave':
            e.pattern.baseX = x;
            e.pattern.amp  = 40 + Math.random() * 40;
            e.pattern.freq = 1.0 + Math.random() * 1.2;
            e.pattern.phase = Math.random() * Math.PI * 2;
            e.pattern.t = 0;
            break;
          case 'random_drift':
            e.pattern.targetVx = (Math.random() - 0.5) * speed * 0.6;
            e.pattern.nextChange = 0.5 + Math.random() * 1.5;
            e.pattern.t = 0;
            break;
          case 'homing':
            // Slight initial downward drift; movement code steers toward player
            e.vx = (Math.random() - 0.5) * speed * 0.3;
            e.vy = speed * 0.45;
            e.pattern.t = 0;
            break;
          case 'formation':
            // Sweeping arc — bigger amplitude than sine_wave, slower freq
            e.pattern.baseX = x;
            e.pattern.amp = 110 + Math.random() * 60;
            e.pattern.freq = 0.7 + Math.random() * 0.4;
            e.pattern.phase = Math.random() * Math.PI * 2;
            e.pattern.t = 0;
            break;
          case 'stationary_turret':
            e.pattern.baseX = x;
            e.pattern.anchorY = 90 + Math.random() * 80;
            e.pattern.t = 0;
            e.pattern.atAnchor = false;
            e.pattern.holdT = 0;
            break;
          case 'kamikaze': {
            // Lock onto player position at spawn moment; dive at that angle.
            // No steering during dive — feels like a committed suicide run.
            const player = gs.player;
            let ang;
            if (player) {
              ang = Math.atan2(player.y - y, player.x - x);
            } else {
              ang = Math.PI / 2;   // straight down fallback
            }
            e.pattern.angle = ang;
            e.pattern.t = 0;
            // Start at half speed, ramp to full over ~0.6s
            e.vx = Math.cos(ang) * speed * 0.4;
            e.vy = Math.sin(ang) * speed * 0.4;
            break;
          }
          default:
            e.pattern.t = 0;
        }

        // Proximity-mine state
        e.mineTriggered = false;
        e.mineFuseTimer = 0;

        // Spawner state
        e.spawnerTimer = 0;
        e.spawnerReady = false;

        // Wormhole state
        e.pairId = extra?.pairId || 0;
        e.wormholePhase = Math.random() * Math.PI * 2;

        return e;
      },

      forEachAlive(fn) { pool.forEachAlive(fn); },
      countAlive()     { return pool.countAlive(); },
      clear()          { pool.clear(); },
    };
  },

  onExitPhase(gs, fromPhase, toPhase) {
    if (toPhase === PHASES.MENU || toPhase === PHASES.GAME_OVER) {
      gs.enemies.clear();
    }
  },

  onEnterPhase(gs, fromPhase, toPhase) {
    // (Wave timing + boss triggering now lives in levels.js)
  },

  update(gs, dt) {
    if (gs.phase === PHASES.PAUSED) return;

    // ---- Move + cull enemies ----
    const w = gs.fieldW, h = gs.fieldH;

    // Collect indestructibles once per frame — cheap since there are few,
    // and we need to check each non-indestructible enemy against all of them.
    const indestructibles = [];
    gs.enemies.forEachAlive((e) => {
      if (e.typeDef.special === 'indestructible') indestructibles.push(e);
    });

    gs.enemies.forEachAlive((e) => {
      updateMovement(e, dt, gs);
      e.rotation += e.rotationSpeed * dt;
      e.age += dt;
      if (e.flashTime > 0) e.flashTime = Math.max(0, e.flashTime - dt);

      // Shoot AI — pause during boss phases so the boss is the singular threat
      if (gs.phase === PHASES.PLAYING) {
        updateEnemyShooting(gs, e, dt);
      }

      // Proximity-mine logic (special enemies only)
      if (e.typeDef.special === 'proximity_mine') {
        updateProximityMine(gs, e, dt);
      }

      // Spawner logic (special enemies that emit children)
      if (e.typeDef.special === 'spawner') {
        updateSpawner(gs, e, dt);
      }

      // Wormhole logic — check for player entry, teleport to paired wormhole
      if (e.typeDef.special === 'wormhole') {
        updateWormhole(gs, e, dt);
      }

      // Escort logic — check for successful exit off the bottom of playfield
      if (e.typeDef.special === 'escort') {
        updateEscort(gs, e, dt);
      }

      // Gravity well logic — pull player toward center, damage on core contact
      if (e.typeDef.special === 'gravity_well') {
        updateGravityWell(gs, e, dt);
      }

      // ---- Enemy-vs-escort collision ----
      // Any non-friendly enemy contacting the escort damages it and dies.
      // Skip for escorts themselves, wormholes (intangible), gravity wells
      // (field effects), and indestructibles (they float through).
      if (e.typeDef.special !== 'escort' &&
          e.typeDef.special !== 'wormhole' &&
          e.typeDef.special !== 'gravity_well' &&
          e.typeDef.special !== 'indestructible' &&
          e.alive) {
        gs.enemies.forEachAlive((escort) => {
          if (!e.alive) return;
          if (escort.typeDef.special !== 'escort') return;
          if (!circleHit(e.x, e.y, e.size, escort.x, escort.y, escort.size)) return;
          // Damage the escort with the attacker's contact damage
          damageEscort(gs, escort, e.typeDef.contactDamage ?? 1);
          // Attacker dies from the collision
          killEnemy(gs, e);
        });
      }

      // ---- Enemy-vs-indestructible collision ----
      // Non-indestructible enemies crash on impact with massive debris.
      // Wormholes are exempt — they're intangible spatial anomalies.
      if (e.typeDef.special !== 'indestructible' &&
          e.typeDef.special !== 'wormhole' &&
          e.typeDef.special !== 'escort' &&
          e.typeDef.special !== 'gravity_well' &&
          indestructibles.length > 0) {
        for (const rock of indestructibles) {
          if (!rock.alive) continue;
          // Box collision for wall slabs, circle collision for rock chunks
          let hit;
          if (rock.typeDef.renderStyle === 'slab') {
            const bhw = (rock.typeDef.width  ?? 180) / 2;
            const bhh = (rock.typeDef.height ??  60) / 2;
            hit = circleHitsBox(e.x, e.y, e.size, rock.x, rock.y, bhw, bhh);
          } else {
            const dx = e.x - rock.x;
            const dy = e.y - rock.y;
            const r = e.size + rock.size;
            hit = dx * dx + dy * dy <= r * r;
          }
          if (hit) {
            gs.particles?.burst({
              x: e.x, y: e.y,
              count: 8, speedMin: 60, speedMax: 200,
              lifetime: 0.35, size: 3,
              color: e.typeDef.color, glow: 6,
            });
            gs.audio?.play('hit');
            gs.enemies.pool.release(e);
            return;
          }
        }
      }

      // Cull when fully off-screen on bottom or sides
      if (e.y - e.size > h + CULL_MARGIN_BOTTOM ||
          e.x + e.size < -CULL_MARGIN_SIDES ||
          e.x - e.size > w + CULL_MARGIN_SIDES) {
        gs.enemies.pool.release(e);
      }
    });

    // ---- Collisions ----
    runCollisions(gs);

    // (Spawning is now driven by levels.js based on wave timeline data)
  },

  render(gs, dt) {
    const { ctx } = gs;
    const palette = gs.config.palette;
    const showHB = gs.config.debug.showHitboxes;

    gs.enemies.forEachAlive((e) => {
      // Slabs have their own dedicated renderer — rectangular with stripes
      if (e.typeDef.renderStyle === 'slab') {
        renderSlab(gs, e);
        if (showHB) drawSlabHitbox(gs, e);
        return;
      }
      // Wormholes have their own vortex renderer
      if (e.typeDef.renderStyle === 'wormhole') {
        renderWormhole(gs, e);
        return;
      }
      // Escort ships have their own friendly-ship renderer + HP bar
      if (e.typeDef.renderStyle === 'escort') {
        renderEscort(gs, e);
        return;
      }
      // Gravity wells have a distinct swirl/pull renderer
      if (e.typeDef.renderStyle === 'gravity_well') {
        renderGravityWell(gs, e);
        return;
      }

      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rotation);

      const color = resolveColor(gs, e.typeDef.color);
      const accent = resolveColor(gs, e.typeDef.accentColor);

      // Outer silhouette path
      ctx.beginPath();
      for (let i = 0; i < VERTEX_COUNT; i++) {
        const v = e.vertices[i];
        const r = e.size * v.r;
        const x = Math.cos(v.theta) * r;
        const y = Math.sin(v.theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();

      // Body fill (radial gradient for depth)
      const grad = ctx.createRadialGradient(-e.size * 0.3, -e.size * 0.3, 0, 0, 0, e.size);
      grad.addColorStop(0, lighten(color, 0.25));
      grad.addColorStop(1, accent);
      ctx.fillStyle = grad;
      ctx.fill();

      // Dark edge stroke
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Inner crater (a few smaller dark dimples)
      for (let i = 0; i < 3; i++) {
        const ang = (e.rotation * 0 + i * 2.094 + e.vertices[i].theta) % (Math.PI * 2);
        const cr = e.size * 0.18 * (0.7 + e.vertices[i].r * 0.3);
        const cx = Math.cos(ang) * e.size * 0.35;
        const cy = Math.sin(ang) * e.size * 0.35;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hit flash (white overlay on top)
      if (e.flashTime > 0) {
        const a = Math.min(1, e.flashTime * 8);
        ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.6})`;
        ctx.beginPath();
        for (let i = 0; i < VERTEX_COUNT; i++) {
          const v = e.vertices[i];
          const r = e.size * v.r;
          const x = Math.cos(v.theta) * r;
          const y = Math.sin(v.theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();

      // Hitbox debug
      if (showHB) {
        ctx.save();
        ctx.strokeStyle = palette.bloodRed;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    });
  },
};

// ============================================================
// Movement patterns
// ============================================================

function updateMovement(e, dt, gs) {
  const def = e.typeDef;
  switch (def.movePattern) {

    case 'straight': {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      break;
    }

    case 'sine_wave': {
      e.pattern.t += dt;
      e.x = e.pattern.baseX + Math.sin(e.pattern.t * e.pattern.freq + e.pattern.phase) * e.pattern.amp;
      e.y += e.vy * dt;
      break;
    }

    case 'random_drift': {
      e.pattern.t += dt;
      if (e.pattern.t >= e.pattern.nextChange) {
        e.pattern.targetVx = (Math.random() - 0.5) * def.speed * 0.6;
        e.pattern.nextChange = e.pattern.t + 0.4 + Math.random() * 1.2;
      }
      e.vx = dampLerp(e.vx, e.pattern.targetVx, 0.92, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      break;
    }

    case 'homing': {
      // Slowly steer toward the player. Steering is dampened so quick
      // sideways player movement evades the homer.
      const player = gs?.player;
      if (player) {
        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredVx = (dx / dist) * def.speed;
        const desiredVy = (dy / dist) * def.speed;
        e.vx = dampLerp(e.vx, desiredVx, 0.65, dt);
        e.vy = dampLerp(e.vy, desiredVy, 0.65, dt);
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      break;
    }

    case 'formation': {
      // Sweeping arc — wider amplitude than sine_wave for a sinuous sweep
      e.pattern.t += dt;
      e.x = e.pattern.baseX + Math.sin(e.pattern.t * e.pattern.freq + e.pattern.phase) * e.pattern.amp;
      e.y += e.vy * dt;
      break;
    }

    case 'stationary_turret': {
      // Descend to anchor, hold position with a slow bob, then drift on
      const anchorY = e.pattern.anchorY ?? 180;
      const HOLD_SECONDS = 6;

      if (!e.pattern.atAnchor && e.y < anchorY - 1) {
        // Approaching anchor — slow descent
        e.y += e.vy * dt * 0.55;
      } else if (!e.pattern.atAnchor) {
        e.pattern.atAnchor = true;
        e.pattern.holdT = 0;
        e.y = anchorY;
      } else if (e.pattern.holdT < HOLD_SECONDS) {
        e.pattern.holdT += dt;
        e.y = anchorY + Math.sin(e.pattern.holdT * 2.5) * 4;
        e.x = e.pattern.baseX + Math.sin(e.pattern.holdT * 0.7) * 22;
      } else {
        // Hold time elapsed — drift down off-screen
        e.y += e.vy * dt;
      }
      break;
    }

    case 'kamikaze': {
      // Accelerating dive along locked angle. Reaches full speed at ~0.6s,
      // no steering — feels committed and predictable, so player can dodge.
      e.pattern.t += dt;
      const ramp = Math.min(1, e.pattern.t / 0.6);
      const speedFactor = 0.4 + ramp * 0.6;   // 0.4 → 1.0
      const spd = def.speed * speedFactor;
      e.vx = Math.cos(e.pattern.angle) * spd;
      e.vy = Math.sin(e.pattern.angle) * spd;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      // Point visual rotation at the direction of travel
      e.rotation = e.pattern.angle + Math.PI / 2;
      break;
    }

    default: {
      // Fallback: straight drift
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      break;
    }
  }
}

// ============================================================
// Collisions
// ============================================================

function runCollisions(gs) {
  const player = gs.player;
  if (!player) return;

  gs.enemies.forEachAlive((e) => {
    // ----- Projectile vs enemy -----
    gs.projectiles.forEachAlive((p) => {
      if (p.owner !== 'player') return;

      // Wormholes are intangible to projectiles — shots pass through cleanly
      if (e.typeDef.special === 'wormhole') return;
      // Escort is friendly — player shots pass through
      if (e.typeDef.special === 'escort') return;
      // Gravity wells are pure field effects — bullets pass through
      if (e.typeDef.special === 'gravity_well') return;

      // Collision shape depends on renderStyle
      let hit;
      if (e.typeDef.renderStyle === 'slab') {
        const bhw = (e.typeDef.width  ?? 180) / 2;
        const bhh = (e.typeDef.height ??  60) / 2;
        hit = circleHitsBox(p.x, p.y, p.typeDef.size, e.x, e.y, bhw, bhh);
      } else {
        hit = circleHit(p.x, p.y, p.typeDef.size, e.x, e.y, e.size);
      }
      if (!hit) return;

      // Indestructibles absorb shots — sparks fly, projectile is consumed,
      // but no damage and no death. Tells the player "dodge this."
      if (e.typeDef.special === 'indestructible') {
        gs.particles.burst({
          x: p.x, y: p.y,
          count: 5,
          speedMin: 100, speedMax: 260,
          lifetime: 0.22,
          size: 2,
          color: '#aaaaaa',
          glow: 6,
        });
        gs.audio?.play('hit');
        gs.projectiles.pool.release(p);
        return;
      }

      // Hit!
      e.hp -= p.damage;
      e.flashTime = 0.12;

      // Hit sparks at impact point
      gs.particles.burst({
        x: p.x, y: p.y,
        count: 4,
        speedMin: 60, speedMax: 180,
        lifetime: 0.25,
        size: 2,
        color: resolveColor(gs, p.typeDef.color),
        glow: 8,
      });

      gs.projectiles.pool.release(p);

      if (e.hp <= 0) {
        killEnemy(gs, e);
      } else {
        gs.audio?.play('hit');
      }
    });

    // ----- Enemy vs player (contact damage) -----
    if (!e.alive) return;       // killed by projectile loop above
    if (player.iFrames > 0) return;
    // Wormholes handle player contact themselves (teleport, not damage)
    if (e.typeDef.special === 'wormhole') return;
    // Escort is friendly — player can brush past it harmlessly
    if (e.typeDef.special === 'escort') return;
    // Gravity wells handle player pull + damage themselves
    if (e.typeDef.special === 'gravity_well') return;

    // Collision shape depends on renderStyle — slabs use accurate box hitbox
    let hit;
    if (e.typeDef.renderStyle === 'slab') {
      const bhw = (e.typeDef.width  ?? 180) / 2;
      const bhh = (e.typeDef.height ??  60) / 2;
      hit = circleHitsBox(player.x, player.y, player.hitRadius, e.x, e.y, bhw, bhh);
    } else {
      hit = circleHit(e.x, e.y, e.size, player.x, player.y, player.hitRadius);
    }
    if (hit) {
      damagePlayer(gs, e.typeDef.contactDamage ?? 1, e.x, e.y);
      // Indestructibles stay solid — they don't shatter from player contact.
      // Only breakable enemies (asteroids, drones) die on impact.
      if (e.typeDef.special !== 'indestructible') {
        killEnemy(gs, e);
      }
    }
  });
}

function killEnemy(gs, e) {
  const def = e.typeDef;

  // Score (with difficulty + score_multiplier modifier)
  const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
  const scoreMulti = gs.player.modifiers.score_multiplier > 0 ? 2 : 1;
  const scoreGain = Math.round((def.scoreValue ?? 0) * (diff.scoreMultiplier ?? 1) * scoreMulti);
  gs.player.score += scoreGain;

  // Score popup — arcade "+150" floating text. Green if multiplier active.
  if (scoreGain > 0) {
    gs.particles?.scorePop({
      x: e.x, y: e.y - 8,
      text: '+' + scoreGain,
      color: scoreMulti > 1 ? gs.config.palette.toxicGreen : '#f0e8d8',
    });
  }

  // Shockwave ring for medium and large deaths — visual weight for real kills
  const effect = def.deathEffect;
  if (effect === 'medium_explosion' || effect === 'large_explosion') {
    gs.particles?.shockwave({
      x: e.x, y: e.y,
      color: effect === 'large_explosion' ? '#ffaa55' : '#ffdd88',
      startRadius: e.size * 0.4,
      growth: effect === 'large_explosion' ? 420 : 320,
      lifetime: effect === 'large_explosion' ? 0.6 : 0.45,
      lineWidth: 3,
    });
  }

  // Debris chunks — spinning polygon fragments in enemy color.
  // Count and size scale with the enemy's own size and death weight.
  const debrisCount = effect === 'large_explosion' ? 7
                    : effect === 'medium_explosion' ? 5
                    : 3;
  gs.particles?.debris({
    x: e.x, y: e.y,
    count: debrisCount,
    size: Math.max(3, e.size * 0.18),
    color: def.color,
    accentColor: def.accentColor,
    spread: 180 + e.size * 4,
    lifetime: 0.9 + Math.random() * 0.3,
  });

  // Audio — matches the deathEffect "weight"
  const sfxByEffect = {
    small_pop: 'explosionSmall',
    medium_explosion: 'explosionMedium',
    large_explosion: 'explosionLarge',
  };
  gs.audio?.play(sfxByEffect[def.deathEffect] || 'explosionSmall');

  // Death effect
  spawnDeathEffect(gs, e);

  // Drop table — roll each entry independently, take first success
  const drops = def.dropTable || [];
  for (const drop of drops) {
    if (Math.random() < drop.chance) {
      gs.powerups?.spawn({
        typeId: drop.powerupId,
        x: e.x,
        y: e.y,
      });
      break;
    }
  }

  // Free the slot
  gs.enemies.pool.release(e);
}

function spawnDeathEffect(gs, e) {
  const palette = gs.config.palette;
  const c = resolveColor(gs, e.typeDef.color);
  const accent = resolveColor(gs, e.typeDef.accentColor);

  switch (e.typeDef.deathEffect) {

    case 'medium_explosion': {
      gs.particles.burst({
        x: e.x, y: e.y,
        count: 18,
        speedMin: 80, speedMax: 280,
        lifetime: 0.7,
        size: e.size * 0.32,
        color: palette.rustOrange,
        glow: 14,
      });
      gs.particles.burst({
        x: e.x, y: e.y,
        count: 12,
        speedMin: 40, speedMax: 160,
        lifetime: 0.55,
        size: e.size * 0.22,
        color: c,
        glow: 6,
      });
      break;
    }

    case 'large_explosion': {
      gs.particles.burst({
        x: e.x, y: e.y,
        count: 28,
        speedMin: 120, speedMax: 380,
        lifetime: 0.9,
        size: e.size * 0.34,
        color: palette.rustOrange,
        glow: 18,
      });
      gs.particles.burst({
        x: e.x, y: e.y,
        count: 18,
        speedMin: 60, speedMax: 220,
        lifetime: 0.75,
        size: e.size * 0.26,
        color: palette.bloodRed,
        glow: 10,
      });
      break;
    }

    case 'small_pop':
    default: {
      gs.particles.burst({
        x: e.x, y: e.y,
        count: 10,
        speedMin: 80, speedMax: 220,
        lifetime: 0.45,
        size: Math.max(2, e.size * 0.3),
        color: c,
        glow: 6,
      });
      gs.particles.burst({
        x: e.x, y: e.y,
        count: 5,
        speedMin: 30, speedMax: 120,
        lifetime: 0.55,
        size: Math.max(2, e.size * 0.22),
        color: accent,
        glow: 3,
      });
      break;
    }
  }
}

function damagePlayer(gs, amount, fromX, fromY) {
  const p = gs.player;
  const palette = gs.config.palette;

  // Admin god mode — no damage taken, invisible barrier flash for feedback
  if (gs.admin?.unlocked && gs.admin.godMode) {
    p.iFrames = 0.15;   // brief flash but no hp change
    gs.particles?.burst({
      x: p.x, y: p.y,
      count: 8, speedMin: 40, speedMax: 120,
      lifetime: 0.2, size: 2,
      color: '#ffd733', glow: 10,
    });
    return;
  }

  // Shield bubble absorbs one hit, no HP loss
  if (p.modifiers.shield_bubble) {
    p.modifiers.shield_bubble = false;
    p.iFrames = gs.config.player.invincibilityFramesOnRespawn / 60;
    gs.audio?.play('shieldBreak');
    gs.particles.burst({
      x: p.x, y: p.y,
      count: 22,
      speedMin: 120, speedMax: 320,
      lifetime: 0.6,
      size: 2.5,
      color: '#4af2ff',
      glow: 16,
    });
    return;
  }

  p.hp -= amount;
  p.iFrames = gs.config.player.invincibilityFramesOnRespawn / 60;
  gs.audio?.play('damage');

  // Red burst from player + directional spray away from the hit source
  gs.particles.burst({
    x: p.x, y: p.y,
    count: 14,
    speedMin: 80, speedMax: 240,
    lifetime: 0.55,
    size: 3,
    color: palette.bloodRed,
    glow: 12,
  });

  if (p.hp <= 0) {
    p.lives -= 1;
    if (p.lives > 0) {
      // Respawn at start
      p.hp = p.maxHp;
      const cfg = gs.config.player;
      p.x = gs.fieldW * cfg.startingX;
      p.y = gs.fieldH * cfg.startingY;
      p.vx = 0; p.vy = 0;
    } else {
      // Out of lives — game over
      transitionTo(gs.engine, PHASES.GAME_OVER);
    }
  }
}

// ============================================================
// Color helpers
// ============================================================

function lighten(hex, amount) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return hex;
  const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) + 255 * amount));
  const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) + 255 * amount));
  const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) + 255 * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// ============================================================
// Enemy shooting AI
// ============================================================

function updateEnemyShooting(gs, e, dt) {
  const def = e.typeDef;
  const pattern = def?.shootPattern;
  if (!pattern || pattern === 'none') return;

  // Per-level fire rate scaling — higher enemyFireMult = faster fire (shorter interval).
  // Environmental/friendly entities don't scale.
  const nonScaling = def.special === 'indestructible' || def.special === 'wormhole' ||
                     def.special === 'gravity_well' || def.special === 'escort';
  const levelFireMult = (!nonScaling && gs.level?.def?.enemyFireMult) ? gs.level.def.enemyFireMult : 1;
  const intervalMs = (def.shootInterval ?? 0) / levelFireMult;
  if (intervalMs <= 0) return;

  // Entry gate: BOTH delay AND screen-y check must pass before drone fires.
  const firstDelayMs = def.shootFirstDelayMs ?? 0;
  const minFireY     = def.shootMinFireY ?? 0;
  if (e.age * 1000 < firstDelayMs) return;
  if (e.y < minFireY) return;

  // First shot fires the instant entry conditions are met. Subsequent
  // shots wait intervalMs apart. This makes drones threatening
  // immediately upon entering range.
  if (!e.shootReady) {
    e.shootReady = true;
    e.shootTimer = 0;
    fireEnemyShot(gs, e, pattern);
    return;
  }
  e.shootTimer += dt * 1000;
  if (e.shootTimer >= intervalMs) {
    e.shootTimer -= intervalMs;
    fireEnemyShot(gs, e, pattern);
  }
}

function fireEnemyShot(gs, e, pattern) {
  const def = e.typeDef;
  const projectileTypeId = def.projectileType || 'enemy_pellet';
  const projDef = gs.data?.weapons?.projectiles?.[projectileTypeId];
  if (!projDef) return;

  const player = gs.player;
  const speed = projDef.speed ?? 380;

  switch (pattern) {
    case 'aimed': {
      const { vx, vy } = aimAt(e.x, e.y, player.x, player.y, speed);
      spawnEnemyProjectile(gs, e, projectileTypeId, vx, vy);
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'spread': {
      const count = Math.max(2, def.shotsPerBurst ?? 3);
      const spread = def.shotSpreadAngle ?? 0.5;
      const { vx, vy } = aimAt(e.x, e.y, player.x, player.y, speed);
      const baseAngle = Math.atan2(vy, vx);
      const half = spread / 2;
      const step = count > 1 ? spread / (count - 1) : 0;
      for (let i = 0; i < count; i++) {
        const a = baseAngle - half + step * i;
        spawnEnemyProjectile(gs, e, projectileTypeId, Math.cos(a) * speed, Math.sin(a) * speed);
      }
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'burst': {
      // Multiple shots at the same target in quick succession.
      // For simplicity here we fire them all this frame, slightly offset
      // along the aim ray so they form a "line" of shots.
      const count = Math.max(2, def.shotsPerBurst ?? 3);
      const { vx, vy } = aimAt(e.x, e.y, player.x, player.y, speed);
      const ux = vx / speed, uy = vy / speed;
      for (let i = 0; i < count; i++) {
        const offset = i * 14;
        const sx = e.x - ux * offset;
        const sy = e.y - uy * offset;
        spawnEnemyProjectileAt(gs, sx, sy, projectileTypeId, vx, vy);
      }
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'spiral': {
      // Single shot whose angle rotates each fire event
      e.spiralPhase += 0.55;
      const a = e.spiralPhase;
      spawnEnemyProjectile(gs, e, projectileTypeId, Math.cos(a) * speed, Math.sin(a) * speed);
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'predictive': {
      // Lead the target by an estimated time-to-target
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const tToTarget = dist / speed;
      const leadX = player.x + (player.vx || 0) * tToTarget;
      const leadY = player.y + (player.vy || 0) * tToTarget;
      const { vx, vy } = aimAt(e.x, e.y, leadX, leadY, speed);
      spawnEnemyProjectile(gs, e, projectileTypeId, vx, vy);
      gs.audio?.play('enemyShoot');
      break;
    }
  }
}

function aimAt(fromX, fromY, toX, toY, speed) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  return { vx: (dx / len) * speed, vy: (dy / len) * speed };
}

function spawnEnemyProjectile(gs, e, typeId, vx, vy) {
  spawnEnemyProjectileAt(gs, e.x, e.y, typeId, vx, vy);
}

function spawnEnemyProjectileAt(gs, x, y, typeId, vx, vy) {
  gs.projectiles?.spawn({
    typeId,
    x, y,
    vx, vy,
    owner: 'enemy',
  });
}

// ============================================================
// Proximity mine — drifts in slowly, triggers when player is close,
// fuse delay then explodes in a radial blast.
// ============================================================

function updateProximityMine(gs, e, dt) {
  const def = e.typeDef;
  const player = gs.player;
  if (!player) return;

  if (!e.mineTriggered) {
    // Check player proximity to trigger
    const triggerR = def.proximityTriggerRadius ?? 90;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    if (dx * dx + dy * dy <= triggerR * triggerR) {
      e.mineTriggered = true;
      e.mineFuseTimer = 0;
      gs.audio?.play('bossWarning');   // urgent alarm tone fits "fuse lit"
    }
    return;
  }

  // Triggered — tick fuse, flash visual via rotation pulse, then explode
  e.mineFuseTimer += dt * 1000;
  e.rotation += dt * 8;   // visible spin-up

  // Homing behavior: chase the player during the fuse burn
  if (def.mineHoming) {
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const homSpeed = def.mineHomingSpeed ?? 120;
    e.x += (dx / dist) * homSpeed * dt;
    e.y += (dy / dist) * homSpeed * dt;
  }

  const fuseMs = def.proximityFuseMs ?? 600;
  if (e.mineFuseTimer >= fuseMs) {
    detonateMine(gs, e);
  }
}

function detonateMine(gs, e) {
  const def = e.typeDef;
  const blastR = def.proximityBlastRadius ?? 130;
  const blastDmg = def.proximityBlastDamage ?? 4;

  // Big visual blast
  gs.particles?.burst({
    x: e.x, y: e.y,
    count: 36,
    speedMin: 180, speedMax: 480,
    lifetime: 0.7,
    size: 4,
    color: '#ff8844',
    glow: 18,
  });
  gs.particles?.burst({
    x: e.x, y: e.y,
    count: 24,
    speedMin: 80, speedMax: 280,
    lifetime: 0.9,
    size: 5,
    color: '#ffdd44',
    glow: 12,
  });
  gs.audio?.play('explosionMedium');
  gs.shake?.(12, 0.3);

  // Damage player if within blast radius
  const player = gs.player;
  if (player && player.iFrames <= 0) {
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    if (dx * dx + dy * dy <= blastR * blastR) {
      damagePlayer(gs, blastDmg, e.x, e.y);
    }
  }

  // Award a small score for surviving the proximity (or killing it preemptively)
  const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
  player.score += Math.round((def.scoreValue ?? 0) * (diff.scoreMultiplier ?? 1));

  // Chain reaction: if this mine has mineChainRadius set, trigger nearby mines.
  // Snapshot chain targets first so we don't mutate during iteration.
  const chainRadius = def.mineChainRadius ?? 0;
  const chainTargets = [];
  if (chainRadius > 0) {
    const chainR2 = chainRadius * chainRadius;
    gs.enemies.forEachAlive((other) => {
      if (other === e) return;
      if (other.typeDef.special !== 'proximity_mine') return;
      if (other.mineTriggered) return;   // already fusing — leave it alone
      const dx = other.x - e.x;
      const dy = other.y - e.y;
      if (dx * dx + dy * dy <= chainR2) chainTargets.push(other);
    });
  }

  // Remove the mine
  gs.enemies.pool.release(e);

  // Now trigger chain targets — start their fuses shortly after, staggered
  // so it reads as a chain reaction rather than one huge explosion.
  for (let i = 0; i < chainTargets.length; i++) {
    const other = chainTargets[i];
    other.mineTriggered = true;
    // Fast fuse for chained mines — 150ms + small stagger
    other.mineFuseTimer = Math.max(0, (other.typeDef.proximityFuseMs ?? 600) - 150 - i * 60);
  }
}

// ============================================================
// Spawner behavior (Step 17a)
// Emits child enemies periodically. Fields on typeDef:
//   spawnerChildType   — enemy id to spawn
//   spawnerInterval    — seconds between emissions
//   spawnerCount       — children per emission
//   spawnerFirstDelay  — seconds before first emission
//   spawnerMaxAge      — stop spawning after this age (0 = never stop)
// ============================================================

function updateSpawner(gs, e, dt) {
  const def = e.typeDef;
  const childType = def.spawnerChildType;
  if (!childType) return;

  const maxAge = def.spawnerMaxAge ?? 0;
  if (maxAge > 0 && e.age >= maxAge) return;   // exhausted

  const firstDelay = def.spawnerFirstDelay ?? 0;
  if (e.age < firstDelay) return;

  // First emission fires the instant delay passes; then every interval
  if (!e.spawnerReady) {
    e.spawnerReady = true;
    e.spawnerTimer = 0;
    emitSpawnerChildren(gs, e);
    return;
  }
  e.spawnerTimer += dt;
  const interval = def.spawnerInterval ?? 3.0;
  if (e.spawnerTimer >= interval) {
    e.spawnerTimer -= interval;
    emitSpawnerChildren(gs, e);
  }
}

function emitSpawnerChildren(gs, e) {
  const def = e.typeDef;
  const count = def.spawnerCount ?? 2;
  const childType = def.spawnerChildType;
  // Small emission burst — visual cue that something spawned
  gs.particles?.burst({
    x: e.x, y: e.y,
    count: 10, speedMin: 40, speedMax: 140,
    lifetime: 0.35, size: 2,
    color: def.color, glow: 8,
  });
  gs.audio?.play('hit');   // brief click — subtle audio cue
  // Scatter children in a small arc around the spawner
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 12 + Math.random() * 8;
    const x = e.x + Math.cos(angle) * dist;
    const y = e.y + Math.sin(angle) * dist;
    gs.enemies?.spawn({ typeId: childType, x, y });
  }
}

// ============================================================
// Slab renderer (Step 17a) — rectangular wall barrier with
// industrial detail (warning stripes, panel edges, corner bolts).
// ============================================================

function renderSlab(gs, e) {
  const ctx = gs.ctx;
  const def = e.typeDef;
  const w = def.width  ?? 180;
  const h = def.height ?? 60;
  const hw = w / 2, hh = h / 2;
  const color  = resolveColor(gs, def.color);
  const accent = resolveColor(gs, def.accentColor);
  const style  = def.surfaceStyle || 'striped';

  ctx.save();
  ctx.translate(e.x, e.y);

  // Main body
  ctx.fillStyle = color;
  ctx.fillRect(-hw, -hh, w, h);

  // Surface treatment
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, w, h);
  ctx.clip();

  if (style === 'grated') {
    // Horizontal grating bars — reads as a metal grille
    ctx.fillStyle = '#000000';
    const barSpacing = 6;
    for (let y = -hh; y < hh; y += barSpacing) {
      ctx.fillRect(-hw, y, w, 2);
    }
    // Vertical grate frame
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -hh); ctx.lineTo(0, hh);
    ctx.stroke();
  } else if (style === 'paneled') {
    // Segmented industrial panels — heavier, more mechanical
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    // Vertical panel divisions every ~40px
    const panelW = Math.max(28, w / Math.max(2, Math.floor(w / 42)));
    for (let x = -hw + panelW; x < hw; x += panelW) {
      ctx.beginPath();
      ctx.moveTo(x, -hh + 4); ctx.lineTo(x, hh - 4);
      ctx.stroke();
    }
    // Horizontal center seam
    ctx.beginPath();
    ctx.moveTo(-hw + 4, 0); ctx.lineTo(hw - 4, 0);
    ctx.stroke();
    // Small rivet bolts at each corner of each panel
    ctx.fillStyle = accent;
    for (let x = -hw + panelW / 2; x < hw; x += panelW) {
      ctx.beginPath();
      ctx.arc(x, -hh + 6, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.arc(x, hh - 6, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // 'striped' (default) — diagonal yellow warning stripes
    ctx.fillStyle = '#c8a02c';
    const stripeWidth = 14;
    const stripeSpacing = 30;
    const totalDiag = w + h + 20;
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    for (let x = -totalDiag; x < totalDiag; x += stripeSpacing) {
      ctx.fillRect(x, -totalDiag, stripeWidth, totalDiag * 2);
    }
    ctx.restore();
    // Darken overlay so stripes feel like paint on metal, not neon
    ctx.fillStyle = 'rgba(20, 30, 40, 0.55)';
    ctx.fillRect(-hw, -hh, w, h);
  }
  ctx.restore();

  // Panel border (all styles)
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(-hw + 1.5, -hh + 1.5, w - 3, h - 3);

  // Corner bolts
  ctx.fillStyle = accent;
  const boltR = 3;
  const inset = 8;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(sx * (hw - inset), sy * (hh - inset), boltR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central hazard chevron ID plate — only on striped variants
  if (style === 'striped' && w >= 100 && h >= 40) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(-16, -6, 32, 12);
    ctx.strokeStyle = '#c8a02c';
    ctx.lineWidth = 1;
    ctx.strokeRect(-16, -6, 32, 12);
  }

  ctx.restore();
}

function drawSlabHitbox(gs, e) {
  const ctx = gs.ctx;
  const def = e.typeDef;
  const w = def.width  ?? 180;
  const h = def.height ?? 60;
  ctx.save();
  ctx.strokeStyle = '#ff3b3b';
  ctx.lineWidth = 1;
  ctx.strokeRect(e.x - w / 2, e.y - h / 2, w, h);
  ctx.restore();
}

// ============================================================
// Wormhole behavior (Step 19b)
// Paired spatial portals. When player touches one, they're teleported
// to the paired one. Brief cooldown on the player prevents instant
// loop-back after teleport. Wormholes are intangible to projectiles
// and other enemies.
// ============================================================

function updateWormhole(gs, e, dt) {
  // Visual rotation
  e.wormholePhase += dt * 3.0;

  const player = gs.player;
  if (!player) return;
  // Cooldown after any teleport prevents loop-back
  if ((player.wormholeCooldown ?? 0) > 0) return;

  // Player entry check (bit generous — 90% of wormhole radius for forgiving edges)
  const r = e.size * 0.9 + player.hitRadius;
  const dx = e.x - player.x, dy = e.y - player.y;
  if (dx * dx + dy * dy > r * r) return;

  // Find the paired wormhole
  let pair = null;
  gs.enemies.forEachAlive((other) => {
    if (pair) return;
    if (other === e) return;
    if (other.typeDef.special !== 'wormhole') return;
    if (other.pairId !== e.pairId) return;
    pair = other;
  });
  if (!pair) return;   // orphaned wormhole (pair already left screen)

  // TELEPORT
  const exitX = pair.x;
  const exitY = pair.y;

  // Entry particle burst — spiral inward
  spawnWormholeBurst(gs, e.x, e.y, e.typeDef.color, 'inward');
  // Move player
  player.x = exitX;
  player.y = exitY;
  player.vx *= 0.4;   // slight velocity dampening
  player.vy *= 0.4;
  // Exit burst — spiral outward
  spawnWormholeBurst(gs, exitX, exitY, e.typeDef.color, 'outward');

  player.wormholeCooldown = 0.6;   // seconds
  player.iFrames = Math.max(player.iFrames, 0.4);   // brief grace after teleport
  gs.audio?.play('shieldBreak');   // reuse existing spatial "whoosh"-adjacent sfx
  gs.shake?.(6, 0.15);
}

function spawnWormholeBurst(gs, x, y, color, direction) {
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const speed = 200 + Math.random() * 120;
    const sx = Math.cos(a) * speed;
    const sy = Math.sin(a) * speed;
    // outward = normal, inward = reversed velocity so particles spiral INTO the point
    const factor = direction === 'inward' ? -1 : 1;
    gs.particles?.spawn({
      x: x - sx * 0.08 * factor,   // pre-position outward, then travel inward if inbound
      y: y - sy * 0.08 * factor,
      vx: sx * factor,
      vy: sy * factor,
      lifetime: 0.35,
      size: 3,
      color,
      glow: 10,
      drag: 0.4,
    });
  }
}

function renderWormhole(gs, e) {
  const ctx = gs.ctx;
  const s = e.size;
  const color = e.typeDef.color;
  const accent = e.typeDef.accentColor;

  ctx.save();
  ctx.translate(e.x, e.y);

  // Outer glow disc (soft radial gradient)
  const outerGrad = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 1.4);
  outerGrad.addColorStop(0, hexAlphaWH(color, 0.75));
  outerGrad.addColorStop(0.55, hexAlphaWH(color, 0.28));
  outerGrad.addColorStop(1, hexAlphaWH(color, 0));
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, s * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Rotating spiral arms — additive
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.rotate(e.wormholePhase);
  const armCount = 3;
  for (let a = 0; a < armCount; a++) {
    ctx.save();
    ctx.rotate((a / armCount) * Math.PI * 2);
    ctx.strokeStyle = hexAlphaWH(color, 0.8);
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    // Simple spiral arm — polyline of points
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = s * (0.2 + t * 0.9);
      const theta = t * Math.PI * 1.5;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Counter-rotating inner ring
  ctx.save();
  ctx.rotate(-e.wormholePhase * 1.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Dark central pupil (the "hole")
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
  // Bright central pinpoint
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.09, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function hexAlphaWH(hex, alpha) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ============================================================
// Escort behavior (Step 20b)
// Friendly VIP ship. Player must protect during transit.
// Slow drift down the field. Takes damage from enemy contact
// and enemy projectiles (see projectiles.js). Player projectiles
// pass through; player contact is harmless.
// Exit via bottom of playfield = successful escort (bonus).
// HP reaching zero = escort lost (level continues, no bonus).
// ============================================================

function updateEscort(gs, e, dt) {
  // Track spawn X on first tick so we can wander gently around that column
  if (e.escortSpawnX === undefined) e.escortSpawnX = e.x;

  const hoverY = gs.fieldH * 0.72;   // ~ y=690 on 960-tall field, just above player

  // ---- Exit sequence — escort accelerates upward off-screen ----
  if (gs.escortExitRequested) {
    e.escortExitTimer = (e.escortExitTimer || 0) + dt;
    const exitSpeed = 140 + e.escortExitTimer * 320;   // ramp up
    e.y -= exitSpeed * dt;
    // Engine flare while boosting
    if (Math.random() < 0.6) {
      gs.particles?.spawn({
        x: e.x + (Math.random() - 0.5) * 12,
        y: e.y + e.size * 0.9,
        vx: 0, vy: 240,
        lifetime: 0.35, size: 3,
        color: '#88ddff', glow: 8, drag: 0.5,
      });
    }
    if (e.y < -e.size * 2) {
      // SUCCESSFUL EXIT
      gs.particles?.burst({
        x: gs.fieldW * 0.5, y: gs.fieldH * 0.5,
        count: 32, speedMin: 120, speedMax: 320,
        lifetime: 1.1, size: 3,
        color: '#7ff0ff', glow: 14,
      });
      gs.particles?.scorePop?.({
        x: gs.fieldW * 0.5, y: gs.fieldH * 0.42,
        text: 'ESCORT SAFE  +2000', color: '#88ffcc',
        lifetime: 2.4, size: 22,
      });
      if (gs.player) {
        const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
        gs.player.score += Math.round(2000 * (diff.scoreMultiplier ?? 1));
      }
      gs.audio?.play('pickup');
      gs.enemies.pool.release(e);
    }
    return;
  }

  // ---- Normal hover behavior ----
  const dy = hoverY - e.y;
  if (Math.abs(dy) > 6) {
    // Move toward hover point at approach speed (faster when far)
    const approachSpeed = Math.min(140, Math.abs(dy) * 2.2);
    e.y += Math.sign(dy) * approachSpeed * dt;
  } else {
    // At hover — gentle sine bob and slow horizontal wander for life
    e.y = hoverY + Math.sin(e.age * 1.5) * 6;
    e.x = e.escortSpawnX + Math.sin(e.age * 0.65) * 40;
  }
}

function damageEscort(gs, e, amount) {
  e.hp -= amount;
  e.flashTime = 0.15;   // reuse if renderer picks it up
  gs.particles?.burst({
    x: e.x, y: e.y,
    count: 10, speedMin: 60, speedMax: 200,
    lifetime: 0.4, size: 2.5,
    color: '#ff6644', glow: 10,
  });
  gs.audio?.play('hit');
  gs.shake?.(4, 0.1);
  if (e.hp <= 0) {
    escortLost(gs, e);
  }
}

function escortLost(gs, e) {
  // Big explosion at escort position
  gs.particles?.burst({
    x: e.x, y: e.y,
    count: 40, speedMin: 200, speedMax: 500,
    lifetime: 0.9, size: 4,
    color: '#ff4422', glow: 20,
  });
  gs.particles?.burst({
    x: e.x, y: e.y,
    count: 20, speedMin: 100, speedMax: 260,
    lifetime: 1.1, size: 5,
    color: '#ffaa22', glow: 14,
  });
  gs.particles?.scorePop?.({
    x: gs.fieldW * 0.5, y: gs.fieldH * 0.42,
    text: 'ESCORT LOST', color: '#ff5533',
    lifetime: 2.6, size: 28,
  });
  gs.audio?.play('explosionLarge');
  gs.shake?.(18, 0.5);
  gs.escortLost = true;
  gs.enemies.pool.release(e);
}

function renderEscort(gs, e) {
  const ctx = gs.ctx;
  const s = e.size;
  const color = e.typeDef.color || '#7ab8ff';
  const accent = e.typeDef.accentColor || '#1a2a4a';
  const flash = e.flashTime > 0 ? Math.min(1, e.flashTime * 8) : 0;

  ctx.save();
  ctx.translate(e.x, e.y);

  // Engine glow trail (BELOW ship since it faces up like the player)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const trailGrad = ctx.createRadialGradient(0, s * 1.3, 2, 0, s * 1.3, s * 1.4);
  trailGrad.addColorStop(0, 'rgba(140, 220, 255, 0.7)');
  trailGrad.addColorStop(1, 'rgba(140, 220, 255, 0)');
  ctx.fillStyle = trailGrad;
  ctx.beginPath();
  ctx.arc(0, s * 1.3, s * 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ship body — elongated diamond pointing UP (matches player direction)
  ctx.fillStyle = color;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -s);             // nose (up)
  ctx.lineTo(s * 0.7, 0);        // right wing
  ctx.lineTo(s * 0.35, s * 0.8); // right tail
  ctx.lineTo(-s * 0.35, s * 0.8);// left tail
  ctx.lineTo(-s * 0.7, 0);       // left wing
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit orb (center) — bright blue
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#88ddff';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#4a90e2';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Wing indicator lights (friendly beacon)
  const beacon = (Math.sin(e.age * 4) * 0.5 + 0.5);
  ctx.fillStyle = `rgba(140, 220, 255, ${0.5 + beacon * 0.5})`;
  ctx.beginPath();
  ctx.arc(s * 0.55, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(-s * 0.55, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Hit flash overlay
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.6})`;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.7, 0);
    ctx.lineTo(s * 0.35, s * 0.8);
    ctx.lineTo(-s * 0.35, s * 0.8);
    ctx.lineTo(-s * 0.7, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // HP bar ABOVE the ship (in world coords, not translated)
  const hpFrac = Math.max(0, e.hp / (e.typeDef.hp || 20));
  const barW = 44;
  const barH = 5;
  const barX = e.x - barW / 2;
  const barY = e.y - s - 14;
  // Background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
  // Fill — color shifts green → yellow → red as HP drops
  let hpColor;
  if (hpFrac > 0.6)      hpColor = '#66ff88';
  else if (hpFrac > 0.3) hpColor = '#ffcc44';
  else                    hpColor = '#ff5533';
  ctx.fillStyle = hpColor;
  ctx.fillRect(barX, barY, barW * hpFrac, barH);
  // Label
  ctx.fillStyle = '#ffffff';
  ctx.font = '10px VT323, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ESCORT', e.x, barY - 3);
}

// ============================================================
// Gravity Well behavior (Step 21a)
// Persistent environmental hazard. Pulls the player toward its
// center when within pullRadius. Force falls off with (1-t)^2
// curve — subtle at edge, strong near core. Damages player on
// core contact. Not affected by projectiles (field effect, not
// a physical target).
// ============================================================

function updateGravityWell(gs, e, dt) {
  // Visual rotation
  e.wellRotation = (e.wellRotation || 0) + dt * 2.5;

  const player = gs.player;
  if (!player) return;

  const pullRadius   = e.typeDef.pullRadius   ?? 220;
  const pullStrength = e.typeDef.pullStrength ?? 460;
  const coreMul      = e.typeDef.corePullMultiplier ?? 3.2;

  const dx = e.x - player.x;
  const dy = e.y - player.y;
  const dist = Math.hypot(dx, dy);

  if (dist > pullRadius || dist < 0.5) return;

  // Force curve — inverse of distance/radius, squared so it ramps up sharply near core
  const t = 1 - (dist / pullRadius);
  const forceMag = pullStrength * t * t;
  const nx = dx / dist;
  const ny = dy / dist;
  // Apply force to player velocity
  player.vx += nx * forceMag * dt;
  player.vy += ny * forceMag * dt;

  // Core damage — if player enters the "damage core" (about 40% of pull radius)
  const coreR = e.size + player.hitRadius;
  if (dist < coreR && player.iFrames <= 0) {
    // Damage per tick — small per frame but adds up if you're stuck in the core
    damagePlayer(gs, e.typeDef.contactDamage ?? 3, e.x, e.y);
    // Extra hard yank toward center — visually feels like being "sucked in"
    player.vx += nx * forceMag * coreMul * dt;
    player.vy += ny * forceMag * coreMul * dt;
  }
}

function renderGravityWell(gs, e) {
  const ctx = gs.ctx;
  const s = e.size;
  const pullRadius = e.typeDef.pullRadius ?? 220;
  const color = e.typeDef.color || '#552288';
  const rot = e.wellRotation || 0;

  ctx.save();
  ctx.translate(e.x, e.y);

  // 1. Outer pull-zone visual — very subtle radial darkening + purple tint
  const pullGrad = ctx.createRadialGradient(0, 0, s * 0.3, 0, 0, pullRadius);
  pullGrad.addColorStop(0,  'rgba(90, 40, 140, 0.30)');
  pullGrad.addColorStop(0.4, 'rgba(50, 20, 90, 0.14)');
  pullGrad.addColorStop(1,  'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pullGrad;
  ctx.beginPath();
  ctx.arc(0, 0, pullRadius, 0, Math.PI * 2);
  ctx.fill();

  // 2. Concentric rotating arcs — spiral inward feel
  ctx.save();
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(180, 100, 240, 0.5)`;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = '#c866ff';
  ctx.shadowBlur = 6;
  for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
    const r = s * (2.5 - ringIdx * 0.7);
    const startA = (ringIdx * Math.PI * 0.7);
    const endA = startA + Math.PI * (1.2 - ringIdx * 0.15);
    ctx.beginPath();
    ctx.arc(0, 0, r, startA, endA);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Inner rotating pinwheel (opposite direction)
  ctx.save();
  ctx.rotate(-rot * 1.8);
  ctx.strokeStyle = 'rgba(220, 160, 255, 0.75)';
  ctx.lineWidth = 2;
  ctx.shadowBlur = 10;
  for (let arm = 0; arm < 4; arm++) {
    ctx.save();
    ctx.rotate((arm / 4) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(s * 0.35, 0);
    ctx.quadraticCurveTo(s * 0.9, s * 0.5, s * 1.4, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 4. Dark central singularity — pure black with faint purple edge
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.85, 0, Math.PI * 2);
  ctx.fill();
  // Faint hot-purple edge on the singularity
  ctx.strokeStyle = 'rgba(200, 102, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#c866ff';
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 5. Central bright pinpoint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
