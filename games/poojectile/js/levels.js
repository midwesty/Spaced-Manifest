// ============================================================
// POOJECTILE — levels.js
//
// Level director. Reads levels.json and runs the active level:
//   - Tracks elapsed time within the level (paused during boss
//     phases, paused while game is PAUSED)
//   - Fires waves on schedule (spawn formations + boss triggers)
//   - Detects level completion based on completion.type
//   - Handles next-level vs game-complete routing
//
// Public API (after init):
//   gs.levels.startFirst()         — begin run from level 1
//   gs.levels.startLevel(idx)      — start specific level by index
//   gs.levels.advanceOrFinish()    — at LEVEL_COMPLETE end, go to
//                                    next level or end the run
//   gs.levels.hasNext()            — bool
//   gs.levels.activeIndex          — current level index
//   gs.level                       — convenience pointer to active def
// ============================================================

import { PHASES, transitionTo } from './engine.js';

export const levelsSystem = {
  id: 'levels',
  priority: 60,   // between player(50) and enemies(70)

  // Active in gameplay phases so wave timing keeps running through
  // PAUSED (we'll skip the actual tick when paused) and is fully
  // inert outside gameplay.
  phases: [
    PHASES.PLAYING, PHASES.PAUSED,
    PHASES.BOSS_WARNING, PHASES.BOSS_FIGHT,
    PHASES.LEVEL_COMPLETE,
  ],

  init(gs) {
    gs.levels = {
      list: [],            // ordered list of level definitions
      order: [],           // their string ids in play order
      activeIndex: -1,     // -1 means no active level
      runtime: makeRuntime(),

      loadFromData(data) {
        const order = Array.isArray(data?.order) ? data.order : Object.keys(data?.levels || {});
        this.order = order;
        this.list = order
          .map((id) => data.levels[id])
          .filter((def) => def && def.id);
      },

      startFirst() {
        if (this.list.length === 0) return false;
        this.startLevel(0);
        return true;
      },

      /** Start from a specific level id (e.g. 'level2'). Used by admin panel. */
      startAt(levelId) {
        const idx = this.list.findIndex((d) => d.id === levelId);
        if (idx < 0) return false;
        this.startLevel(idx);
        return true;
      },

      startLevel(index) {
        if (index < 0 || index >= this.list.length) return null;
        this.activeIndex = index;
        const def = this.list[index];
        gs.level = {
          id: def.id,
          number: def.number ?? index + 1,
          displayName: def.displayName ?? def.id,
          subtitle: def.subtitle ?? '',
          def,
        };
        // Reset runtime tracking
        this.runtime = makeRuntime();
        gs._wormholePairSeq = 0;   // fresh pair-id sequence per level
        gs.escortLost = false;     // fresh escort mission state per level
        gs.escortExitRequested = false;   // clear escort exit trigger
        gs.escapePhaseActive = false;     // clear escape sequence state
        return def;
      },

      hasNext() {
        return this.activeIndex >= 0 && this.activeIndex + 1 < this.list.length;
      },

      // Called by engine.js at end of LEVEL_COMPLETE — advance to next
      // level (transition PREGAME) or end the run (routeAfterRun).
      advanceOrFinish() {
        // Mark the completed level (the one we just finished playing)
        try {
          const completedDef = this.list[this.activeIndex];
          if (completedDef?.id) {
            const m = /^level(\d+)$/.exec(completedDef.id);
            if (m) {
              const n = parseInt(m[1], 10);
              const key = 'poojectile.highest_level_completed';
              const cur = parseInt(localStorage.getItem(key) || '0', 10) || 0;
              if (n > cur) localStorage.setItem(key, String(n));
            }
          }
        } catch (e) {}

        if (this.hasNext()) {
          const nextDef = this.list[this.activeIndex + 1];
          this.startLevel(this.activeIndex + 1);
          const goToPregame = () => transitionTo(gs.engine, PHASES.PREGAME);
          if (nextDef?.preCutscene && gs.playCutscene) {
            gs.playCutscene(nextDef.preCutscene, { onComplete: goToPregame });
          } else {
            goToPregame();
          }
        } else {
          // End of run = game complete
          if (typeof gs.routeAfterRun === 'function') {
            gs.routeAfterRun();
          } else {
            transitionTo(gs.engine, PHASES.MENU);
          }
        }
      },

      reset() {
        this.activeIndex = -1;
        this.runtime = makeRuntime();
        gs.level = null;
      },
    };

    // Auto-load from gs.data (set up by main.js before startEngine)
    if (gs.data?.levels) {
      gs.levels.loadFromData(gs.data.levels);
    }
  },

  onEnterPhase(gs, fromPhase, toPhase) {
    // Reset wave runtime each time we (re)enter PLAYING from PREGAME
    // (handles both initial start and inter-level transitions)
    if (toPhase === PHASES.PLAYING && fromPhase === PHASES.PREGAME) {
      gs.levels.runtime = makeRuntime();
    }
  },

  onExitPhase(gs, fromPhase, toPhase) {
    // Leaving the gameplay band entirely → clear level state.
    // GAME_OVER and MENU both qualify. HIGH_SCORE_ENTRY is fine to
    // keep level state through, since it returns to MENU after submit.
    if (toPhase === PHASES.MENU || toPhase === PHASES.GAME_OVER) {
      gs.levels.reset();
    }
  },

  update(gs, dt) {
    // Only tick wave time during PLAYING.
    if (gs.phase !== PHASES.PLAYING) return;

    const def = gs.level?.def;
    const rt = gs.levels.runtime;
    if (!def) return;

    rt.time += dt;

    // ----- Fire waves whose time has come -----
    const waves = def.waves || [];
    for (let i = 0; i < waves.length; i++) {
      if (rt.firedWaves[i]) continue;
      const w = waves[i];
      if (rt.time >= (w.at ?? 0)) {
        fireWave(gs, w);
        rt.firedWaves[i] = true;
        if (w.type === 'boss') rt.bossDispatched = true;
      }
    }

    // All non-boss waves accounted for?
    rt.allWavesFired = waves.every((_, i) => rt.firedWaves[i]);

    // ----- Completion detection (only for non-boss levels) -----
    // Boss levels complete via bosses.js finalBossExplosion → LEVEL_COMPLETE
    const compType = def.completion?.type;
    if (compType === 'wave_clear' && rt.allWavesFired) {
      // Wait until on-screen enemies clear, then a brief settle delay
      const enemiesLeft = gs.enemies?.countAlive ? gs.enemies.countAlive() : 0;
      if (enemiesLeft === 0) {
        rt.clearedTimer += dt;
        if (rt.clearedTimer >= 1.0 && !rt.completionTransitionFired) {
          rt.completionTransitionFired = true;
          gs._bossScoreGain = 0;   // no boss bonus for non-boss levels
          transitionTo(gs.engine, PHASES.LEVEL_COMPLETE);
        }
      } else {
        rt.clearedTimer = 0;
      }
    } else if (compType === 'timeout' && rt.time >= (def.completion?.value ?? 999)) {
      if (!rt.completionTransitionFired) {
        rt.completionTransitionFired = true;
        transitionTo(gs.engine, PHASES.LEVEL_COMPLETE);
      }
    } else if (compType === 'escape_after_boss' && gs.escapePhaseActive) {
      // Escape sequence — chaos spawns + effects for escapeSeconds after boss dies
      if (!rt.escapeStartTime) rt.escapeStartTime = rt.time;
      const elapsed = rt.time - rt.escapeStartTime;
      const escapeSeconds = def.completion?.escapeSeconds ?? 20;

      // Chaotic ambient effects — constant shake, flashes
      gs.shake?.(3, 0.05);
      if (Math.random() < 0.08) {
        gs.particles?.spawn?.({
          x: Math.random() * gs.fieldW,
          y: Math.random() * gs.fieldH,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          lifetime: 0.6, size: 4 + Math.random() * 4,
          color: '#ffcc44', glow: 12, drag: 0.5,
        });
      }

      // Continuous enemy spawns at accelerating rate
      rt.escapeSpawnTimer = (rt.escapeSpawnTimer || 0) + dt;
      const spawnRate = 0.6 - Math.min(0.35, elapsed * 0.015);   // faster over time
      if (rt.escapeSpawnTimer >= spawnRate) {
        rt.escapeSpawnTimer = 0;
        const pool = ['interceptor_small', 'kamikaze_diver', 'kamikaze_diver', 'homing_mine', 'chain_mine'];
        const typeId = pool[Math.floor(Math.random() * pool.length)];
        const x = 40 + Math.random() * (gs.fieldW - 80);
        gs.enemies?.spawn({ typeId, x, y: -30 });
      }

      // Timer expired — either chain into a second boss or complete the level
      if (elapsed >= escapeSeconds && !rt.completionTransitionFired) {
        rt.completionTransitionFired = true;
        gs.escapePhaseActive = false;
        const nextBossId = def.completion?.nextBoss;
        if (nextBossId) {
          // Chain into a second boss (the finale reveal)
          const spawnNextBoss = () => {
            gs._pendingBossTypeId = nextBossId;
            gs._pendingBossMusicTrack = def.completion?.nextBossMusic || 'boss1';
            transitionTo(gs.engine, PHASES.BOSS_WARNING);
          };
          // Optional pre-boss cutscene (e.g. Frozen Congregation reveal)
          const cutsceneId = def.completion?.nextBossCutscene;
          if (cutsceneId && gs.playCutscene) {
            gs.playCutscene(cutsceneId, { onComplete: spawnNextBoss });
          } else {
            spawnNextBoss();
          }
        } else {
          // Big celebration burst and complete the level
          gs.particles?.burst?.({
            x: gs.fieldW * 0.5, y: gs.fieldH * 0.5,
            count: 60, speedMin: 200, speedMax: 500,
            lifetime: 1.2, size: 4,
            color: '#ffdd66', glow: 16,
          });
          gs.audio?.play('levelComplete');
          transitionTo(gs.engine, PHASES.LEVEL_COMPLETE);
        }
      }
    }
  },
};

function makeRuntime() {
  return {
    time: 0,
    firedWaves: {},
    bossDispatched: false,
    allWavesFired: false,
    clearedTimer: 0,
    completionTransitionFired: false,
    escapeStartTime: 0,
    escapeSpawnTimer: 0,
  };
}

// ============================================================
// Wave firing
// ============================================================

function fireWave(gs, wave) {
  if (wave.type === 'boss') {
    gs._pendingBossTypeId = wave.bossId || 'asteroid_giant';
    gs._pendingBossMusicTrack = wave.musicTrack || 'boss1';
    transitionTo(gs.engine, PHASES.BOSS_WARNING);
    return;
  }

  if (wave.type === 'powerup') {
    // Scripted powerup drop — supports either a fixed powerupId OR
    // a `pool` of ids to pick from at random. Used to guarantee a
    // player weapon boost before a boss fight, etc.
    let id = wave.powerupId;
    if (!id && Array.isArray(wave.pool) && wave.pool.length > 0) {
      id = wave.pool[Math.floor(Math.random() * wave.pool.length)];
    }
    if (!id) return;
    const x = (wave.x != null) ? wave.x : gs.fieldW * 0.5;
    const y = (wave.y != null) ? wave.y : -30;
    gs.powerups?.spawn({ typeId: id, x, y });
    return;
  }

  if (wave.type === 'wormhole_pair') {
    // Spawn two wormholes with matching pair IDs.
    // Positions: entry {x, y} and exit {x, y} — both optional, default to
    // left-third and right-third of playfield at top.
    const pairId = ++gs._wormholePairSeq;
    const entry = wave.entry || { x: gs.fieldW * 0.28, y: -30 };
    const exit  = wave.exit  || { x: gs.fieldW * 0.72, y: -30 };
    gs.enemies?.spawn({ typeId: 'wormhole', x: entry.x, y: entry.y, extra: { pairId } });
    gs.enemies?.spawn({ typeId: 'wormhole', x: exit.x,  y: exit.y,  extra: { pairId } });
    return;
  }

  if (wave.type === 'escort_exit') {
    // Signal any active escort to accelerate upward and exit the field.
    gs.escortExitRequested = true;
    return;
  }

  if (wave.type !== 'spawn') return;

  const positions = computeFormation(gs, wave.formation, wave.count);
  for (const pos of positions) {
    // Optional wave.y override lets a wave place an enemy at a specific
    // Y (e.g. escort spawning near the player instead of off-screen top).
    const yFinal = (wave.y != null) ? wave.y : pos.y;
    gs.enemies?.spawn({ typeId: wave.enemyType, x: pos.x, y: yFinal });
  }
}

// ============================================================
// Formations — return {x, y} positions to spawn enemies at
// All spawn y values are above the playfield top so enemies
// scroll/drift in naturally.
// ============================================================

function computeFormation(gs, formation, count) {
  const fieldW = gs.fieldW;
  const c = Math.max(1, count | 0);
  const out = [];

  switch (formation) {
    case 'single': {
      out.push({ x: fieldW * 0.5, y: -40 });
      break;
    }

    case 'line_h': {
      // Even horizontal spread
      const margin = 60;
      const span = fieldW - margin * 2;
      const step = c > 1 ? span / (c - 1) : 0;
      for (let i = 0; i < c; i++) {
        out.push({ x: margin + step * i, y: -40 });
      }
      break;
    }

    case 'v': {
      // V formation pointing down (leader lowest, wings behind)
      const cx = fieldW * 0.5;
      const leaderY = -40;
      const sideSpacing = 60;     // horizontal offset per row
      const rowSpacing = 50;      // vertical setback per row
      // Leader
      out.push({ x: cx, y: leaderY });
      // Wings — alternate left/right, increasing offset
      for (let i = 1; i < c; i++) {
        const tier = Math.ceil(i / 2);
        const side = (i % 2 === 1) ? -1 : 1;
        out.push({
          x: cx + side * sideSpacing * tier,
          y: leaderY - rowSpacing * tier,
        });
      }
      break;
    }

    case 'random': {
      const margin = 40;
      for (let i = 0; i < c; i++) {
        out.push({
          x: margin + Math.random() * (fieldW - margin * 2),
          y: -40 - Math.random() * 220,    // staggered entry depth
        });
      }
      break;
    }

    // Corridor wall formations (Step 17a) — each returns positions for
    // wall_slab spawns. Slab width is 180, field is 540, so:
    //   center of slab at 90  = spans 0..180   (left edge to 1/3)
    //   center of slab at 270 = spans 180..360 (middle third)
    //   center of slab at 450 = spans 360..540 (right edge)
    // All wall formations spawn at y = -60 (above screen, drift in with level scroll).
    case 'wall_gap_left': {
      // Slab on RIGHT half — gap on LEFT
      out.push({ x: fieldW - 90, y: -60 });
      break;
    }
    case 'wall_gap_right': {
      // Slab on LEFT half — gap on RIGHT
      out.push({ x: 90, y: -60 });
      break;
    }
    case 'wall_gap_center': {
      // Slabs on both sides — gap in CENTER (180px wide)
      out.push({ x: 90,          y: -60 });
      out.push({ x: fieldW - 90, y: -60 });
      break;
    }
    case 'wall_gap_narrow_center': {
      // Tighter pinch — 80px gap. Uses the same 180-wide slabs positioned
      // closer to center so their inner edges are only 80px apart.
      // slab center at 140 → extends 50..230; slab center at 400 → 310..490
      out.push({ x: 140,           y: -60 });
      out.push({ x: fieldW - 140,  y: -60 });
      break;
    }
    case 'wall_full_row': {
      // Three slabs across — impassable, use sparingly (scripted moments)
      out.push({ x: 90,           y: -60 });
      out.push({ x: fieldW * 0.5, y: -60 });
      out.push({ x: fieldW - 90,  y: -60 });
      break;
    }

    // Pillar formations (Step 18b) — 60-wide vertical columns; multiple
    // pillars create gaps between them so the field feels segmented.
    case 'pillars_pair_wide': {
      // Two pillars split the field into three lanes
      out.push({ x: fieldW * 0.28, y: -80 });
      out.push({ x: fieldW * 0.72, y: -80 });
      break;
    }
    case 'pillars_triple': {
      // Three pillars, four narrow lanes — real navigation moment
      out.push({ x: fieldW * 0.22, y: -80 });
      out.push({ x: fieldW * 0.50, y: -80 });
      out.push({ x: fieldW * 0.78, y: -80 });
      break;
    }
    case 'pillar_offset_left': {
      // Single off-center pillar — asymmetric obstacle
      out.push({ x: fieldW * 0.30, y: -80 });
      break;
    }
    case 'pillar_offset_right': {
      out.push({ x: fieldW * 0.70, y: -80 });
      break;
    }

    // Tunnel formations (Step 19a) — persistent side walls that force
    // the player into a narrow channel. Walls are 200-235 wide and
    // 200-300 tall, so each segment takes 3-4 seconds to scroll past.
    // Chain multiple in sequence for a real "flying through a tunnel" feel.
    case 'tunnel_narrow': {
      // Standard tunnel — 200-wide walls at edges, 140px playable channel (~5 player widths)
      out.push({ x: 100,           y: -150 });
      out.push({ x: fieldW - 100,  y: -150 });
      break;
    }
    case 'tunnel_pinch': {
      // Tighter — 235-wide walls, 70px playable channel (~2.5 player widths). Tense.
      out.push({ x: 117,           y: -100 });
      out.push({ x: fieldW - 117,  y: -100 });
      break;
    }

    default: {
      out.push({ x: fieldW * 0.5, y: -40 });
    }
  }

  return out;
}
