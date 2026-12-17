// ============================================================
// POOJECTILE — bosses.js
//
// Single-boss system (one boss active at a time, lives on gs.boss).
// Bosses have:
//   - Multi-phase state machine driven by hpThreshold in data
//   - Phase-specific movement, damage scaling, contact damage
//   - Optional weak point in later phases (rendering + double damage)
//   - Multi-second death sequence with cascading explosions
//
// Spawn: gs.bosses.spawn(typeId, x, y)
// Despawn: handled internally after death sequence -> LEVEL_COMPLETE
// ============================================================

import { PHASES, transitionTo } from './engine.js';
import { circleHit, dampLerp, resolveColor, hexAlpha } from './utils.js';

const VERTEX_COUNT = 16;       // bigger silhouette than regular asteroids
const CRACK_COUNT = 7;          // visible cracks in exposed phase
const CORE_PULSE_RATE = 4;      // Hz of weak-point pulse

function makeBoss() {
  const vertices = new Array(VERTEX_COUNT);
  for (let i = 0; i < VERTEX_COUNT; i++) vertices[i] = { r: 1, theta: 0 };
  const cracks = new Array(CRACK_COUNT);
  for (let i = 0; i < CRACK_COUNT; i++) {
    cracks[i] = { startA: 0, endA: 0, startR: 0, endR: 0 };
  }
  return {
    alive: false,
    typeId: null,
    typeDef: null,
    displayName: '',
    name: '',
    x: 0, y: 0,
    vx: 0, vy: 0,
    hp: 1,
    maxHp: 1,
    size: 60,
    age: 0,
    rotation: 0,
    flashTime: 0,
    phaseIndex: 0,
    phaseDef: null,
    phaseTime: 0,
    vertices,
    cracks,
    // Shoot state (per-phase, reset on phase transition)
    shootTimer: 0,
    shootReady: false,
    // Beam attack state (per-phase; only bosses with beamAttackInterval use it)
    beamTimer: 0,
    beamReady: false,
    activeBeam: null,
    // Damage-state FX timer (Step 16b)
    damageFXTimer: 0,
    // Death sequence
    dying: false,
    deathTimer: 0,
    deathDuration: 4.5,
    nextDeathExplosionAt: 0,
  };
}

export const bossesSystem = {
  id: 'bosses',
  priority: 75,   // between enemies (70) and particles (80)
  phases: [PHASES.BOSS_FIGHT, PHASES.PAUSED],

  init(gs) {
    const boss = makeBoss();
    // gs.boss is the live boss object (still has alive=false until spawn)
    gs.boss = null;
    gs._bossSlot = boss;   // private singleton slot

    gs.bosses = {
      spawn(typeId, x, y) {
        const def = gs.data?.bosses?.bosses?.[typeId];
        if (!def) {
          console.warn(`[Bosses] Unknown boss type "${typeId}"`);
          return null;
        }
        if (!def.phases?.length) {
          console.warn(`[Bosses] Boss "${typeId}" has no phases`);
          return null;
        }
        const b = gs._bossSlot;

        // Apply difficulty multipliers
        const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
        const hp = Math.max(10, Math.round(def.maxHp * (diff.enemyHpMultiplier ?? 1)));

        b.alive = true;
        b.typeId = typeId;
        b.typeDef = def;
        b.displayName = def.displayName || typeId;
        b.name = def.internalName || typeId;
        b.x = x;
        b.y = y;
        b.vx = 0; b.vy = 0;
        b.hp = hp;
        b.maxHp = hp;
        b.size = def.size;
        b.age = 0;
        b.rotation = 0;
        b.flashTime = 0;
        b.phaseIndex = 0;
        b.phaseDef = def.phases[0];
        b.phaseTime = 0;
        b.dying = false;
        b.deathTimer = 0;
        b.deathDuration = def.deathDuration ?? 4.5;
        b.nextDeathExplosionAt = 0;
        b.shootTimer = 0;
        b.shootReady = false;
        b.beamTimer = 0;
        b.beamReady = false;
        b.activeBeam = null;
        b.damageFXTimer = 0;

        // ---- Hub bosses: init orbital weak points ----
        b.weakPoints = null;
        if (def.renderStyle === 'hub' && def.weakPointConfig) {
          const cfg = def.weakPointConfig;
          const count = cfg.count ?? 4;
          b.weakPoints = [];
          for (let i = 0; i < count; i++) {
            b.weakPoints.push({
              alive: true,
              hp: cfg.nodeHp ?? 35,
              angle: (i / count) * Math.PI * 2,   // starting angle
              x: b.x, y: b.y,                     // will be updated by orbit
              flashTime: 0,
            });
          }
        }

        // ---- Mound bosses: init shrinking phase tracking ----
        b.moundPhase = 0;
        b.moundShedTimer = 0;

        // Randomize silhouette
        for (let i = 0; i < VERTEX_COUNT; i++) {
          b.vertices[i].r = 0.82 + Math.random() * 0.3;
          b.vertices[i].theta = (Math.PI * 2 * i) / VERTEX_COUNT
                              + (Math.random() - 0.5) * 0.18;
        }
        // Randomize crack positions
        for (let i = 0; i < CRACK_COUNT; i++) {
          const a = Math.random() * Math.PI * 2;
          b.cracks[i].startA = a;
          b.cracks[i].endA   = a + (Math.random() - 0.5) * 0.8;
          b.cracks[i].startR = 0.15 + Math.random() * 0.25;
          b.cracks[i].endR   = 0.7 + Math.random() * 0.25;
        }

        gs.boss = b;
        return b;
      },

      clear() {
        if (gs._bossSlot) gs._bossSlot.alive = false;
        gs.boss = null;
      },
    };
  },

  onExitPhase(gs, fromPhase, toPhase) {
    if (toPhase === PHASES.MENU || toPhase === PHASES.GAME_OVER) {
      gs.bosses.clear();
    }
  },

  update(gs, dt) {
    if (gs.phase === PHASES.PAUSED) return;
    const b = gs.boss;
    if (!b || !b.alive) return;

    b.age += dt;
    b.phaseTime += dt;
    b.rotation += (b.phaseDef.rotationSpeed ?? 0.5) * dt;
    if (b.flashTime > 0) b.flashTime = Math.max(0, b.flashTime - dt);

    // ---- Update orbital weak points (hub bosses) ----
    if (b.weakPoints) {
      const cfg = b.typeDef.weakPointConfig;
      const orbitR = cfg?.orbitRadius ?? 110;
      const orbitSpeed = cfg?.orbitSpeed ?? 0.7;
      for (const wp of b.weakPoints) {
        if (wp.flashTime > 0) wp.flashTime = Math.max(0, wp.flashTime - dt);
        if (!wp.alive) continue;
        wp.angle += orbitSpeed * dt;
        wp.x = b.x + Math.cos(wp.angle) * orbitR;
        wp.y = b.y + Math.sin(wp.angle) * orbitR;
      }
    }

    // ---- Mound bosses: shrink based on HP, ambient shed pieces ----
    if (b.typeDef.renderStyle === 'mound' && !b.dying) {
      const cfg = b.typeDef.moundConfig || {};
      const hpFrac = b.hp / b.maxHp;
      // Determine current shrink phase from HP threshold
      const thresholds = cfg.phaseHpThresholds || [1.0];
      const sizes      = cfg.phaseSizes || [b.typeDef.size];
      let phaseIdx = 0;
      for (let i = 0; i < thresholds.length; i++) {
        if (hpFrac <= thresholds[i]) phaseIdx = i;
      }
      // On phase change: big shed burst + ice crystal effect
      if (phaseIdx !== b.moundPhase && phaseIdx > b.moundPhase) {
        b.moundPhase = phaseIdx;
        moundPhaseTransition(gs, b);
      }
      b.size = sizes[b.moundPhase] ?? sizes[0];

      // Ambient shed piece spawner — sheds one piece every shedIntervalMs
      const shedIntMs = cfg.shedIntervalMs ?? 850;
      b.moundShedTimer += dt * 1000;
      if (b.moundShedTimer >= shedIntMs) {
        b.moundShedTimer = 0;
        moundShedPiece(gs, b);
      }
    }

    if (b.dying) {
      updateDeathSequence(gs, b, dt);
      return;
    }

    // ---- Movement (phase-driven) ----
    updateBossMovement(b, gs, dt);

    // ---- Damage-state visuals (Step 16b) ----
    updateBossDamageFX(gs, b, dt);

    // ---- Shooting (phase-driven) ----
    updateBossShooting(gs, b, dt);

    // ---- Beam attack (phase-driven, independent of regular shots) ----
    updateBossBeamAttack(gs, b, dt);

    // ---- Collisions ----
    runBossCollisions(gs, b);

    // ---- Phase transitions ----
    // Hub bosses transition via weak-point destruction, not HP threshold.
    if (!b.weakPoints) {
      const phases = b.typeDef.phases;
      const next = phases[b.phaseIndex + 1];
      if (next && (b.hp / b.maxHp) <= next.hpThreshold) {
        advancePhase(gs, b);
      }
    }
  },

  render(gs, dt) {
    const b = gs.boss;
    if (!b || !b.alive) return;
    renderBoss(gs, b);
  },
};

// ============================================================
// Movement
// ============================================================

function updateBossMovement(b, gs, dt) {
  const p = b.phaseDef;
  const anchorY = p.anchorY ?? 180;
  const amp = p.moveAmplitude ?? 120;
  const freq = p.moveFrequency ?? 0.5;

  switch (p.movePattern) {
    case 'sine_slow': {
      const cx = gs.fieldW / 2;
      b.x = cx + Math.sin(b.age * freq * Math.PI * 2) * amp;
      // Approach anchorY
      b.y = dampLerp(b.y, anchorY, 0.92, dt);
      break;
    }

    case 'erratic_drift': {
      // Two layered sines + slow drift toward player.x
      const cx = gs.fieldW / 2;
      const player = gs.player;
      const targetCx = player ? cx * 0.5 + player.x * 0.5 : cx;
      b._anchorCx = b._anchorCx === undefined ? cx : dampLerp(b._anchorCx, targetCx, 0.3, dt);
      const wob = Math.sin(b.age * freq * Math.PI * 2) * amp
                + Math.sin(b.age * freq * Math.PI * 5.3) * amp * 0.3;
      b.x = b._anchorCx + wob;
      // Vertical bob
      b.y = anchorY + Math.sin(b.age * 0.8) * 30;
      break;
    }

    default: {
      // stationary
      b.y = dampLerp(b.y, anchorY, 0.9, dt);
      break;
    }
  }

  // Soft clamp inside playfield
  const margin = b.size * 0.7;
  if (b.x < margin) b.x = margin;
  if (b.x > gs.fieldW - margin) b.x = gs.fieldW - margin;
}

// ============================================================
// Collisions
// ============================================================

function runBossCollisions(gs, b) {
  const dmgMulti = b.phaseDef.damageTakenMultiplier ?? 1.0;
  const exposed = b.phaseIndex > 0;
  const coreR = b.size * 0.25;   // weak point radius (in exposed phase)
  const coreBonusMulti = 1.8;    // weak-point hits do extra damage
  const isHub = b.typeDef.renderStyle === 'hub';

  // ----- Player projectiles -----
  gs.projectiles.forEachAlive((p) => {
    if (p.owner !== 'player') return;

    // ---- Hub bosses: check orbital weak points FIRST ----
    if (isHub && b.weakPoints) {
      for (let i = 0; i < b.weakPoints.length; i++) {
        const wp = b.weakPoints[i];
        if (!wp.alive) continue;
        const wpSize = b.typeDef.weakPointConfig?.nodeSize ?? 22;
        if (!circleHit(p.x, p.y, p.typeDef.size, wp.x, wp.y, wpSize)) continue;
        // Hit a weak point
        wp.hp -= p.damage;
        wp.flashTime = 0.18;
        gs.particles.burst({
          x: p.x, y: p.y, count: 6, speedMin: 100, speedMax: 240,
          lifetime: 0.3, size: 2, color: '#ff6688', glow: 12,
        });
        gs.audio?.play('hit');
        if (wp.hp <= 0) killWeakPoint(gs, b, wp, i);
        gs.projectiles.pool.release(p);
        return;
      }
    }

    if (!circleHit(p.x, p.y, p.typeDef.size, b.x, b.y, b.size)) return;

    // ---- Hub body: shots spark harmlessly while ANY weak point alive ----
    if (isHub && b.weakPoints && b.weakPoints.some((wp) => wp.alive)) {
      gs.particles.burst({
        x: p.x, y: p.y, count: 3, speedMin: 60, speedMax: 200,
        lifetime: 0.25, size: 2, color: '#ffcc88', glow: 6,
      });
      gs.audio?.play('hit');
      gs.projectiles.pool.release(p);
      return;
    }

    // Weak point check (exposed phase only — legacy for non-hub bosses)
    const onCore = exposed && circleHit(p.x, p.y, p.typeDef.size, b.x, b.y, coreR);

    const damage = p.damage * dmgMulti * (onCore ? coreBonusMulti : 1);
    b.hp -= damage;
    b.flashTime = onCore ? 0.18 : 0.10;

    // Mound bosses: chance to shed a piece on each hit
    if (b.typeDef.renderStyle === 'mound') {
      const shedChance = b.typeDef.moundConfig?.shedPerHit ?? 0;
      if (Math.random() < shedChance) {
        moundShedPiece(gs, b);
      }
    }

    // Sparks at hit
    gs.particles.burst({
      x: p.x, y: p.y,
      count: onCore ? 8 : 4,
      speedMin: 80, speedMax: 240,
      lifetime: 0.3,
      size: 2,
      color: onCore ? '#ff3b3b' : resolveColor(gs, p.typeDef.color),
      glow: onCore ? 14 : 8,
    });
    gs.audio?.play('hit');

    gs.projectiles.pool.release(p);

    if (b.hp <= 0) startBossDeath(gs, b);
  });

  // ----- Player contact damage -----
  if (gs.player && gs.player.iFrames <= 0) {
    if (circleHit(b.x, b.y, b.size * 0.85, gs.player.x, gs.player.y, gs.player.hitRadius)) {
      damagePlayerFromBoss(gs, b.phaseDef.contactDamage ?? 2);
    }
  }
}

function killWeakPoint(gs, b, wp, index) {
  wp.alive = false;
  // Big destruction burst at the node's position
  gs.particles.burst({
    x: wp.x, y: wp.y, count: 24, speedMin: 160, speedMax: 400,
    lifetime: 0.7, size: 3.5, color: '#ff6688', glow: 16,
  });
  gs.particles.burst({
    x: wp.x, y: wp.y, count: 12, speedMin: 80, speedMax: 220,
    lifetime: 0.9, size: 4, color: '#ffaa66', glow: 10,
  });
  gs.audio?.play('explosionMedium');
  gs.shake?.(8, 0.25);

  // Check if all weak points destroyed — trigger phase 2 (exposed)
  if (b.weakPoints.every((w) => !w.alive)) {
    // Body now vulnerable — switch to phase 2 (index 1)
    b.phaseIndex = 1;
    b.phaseDef = b.typeDef.phases[1];
    // Full damage taken now
    // Add dramatic burst at boss center
    gs.particles.burst({
      x: b.x, y: b.y, count: 40, speedMin: 200, speedMax: 500,
      lifetime: 0.9, size: 4, color: '#ff8844', glow: 20,
    });
    gs.audio?.play('explosionLarge');
    gs.shake?.(16, 0.4);
    // Reset shoot timer so phase 2 fires immediately
    b.shootTimer = 0;
  }
}

function damagePlayerFromBoss(gs, amount) {
  const p = gs.player;
  // Admin god mode
  if (gs.admin?.unlocked && gs.admin.godMode) {
    p.iFrames = 0.15;
    gs.particles?.burst({
      x: p.x, y: p.y,
      count: 8, speedMin: 40, speedMax: 120,
      lifetime: 0.2, size: 2,
      color: '#ffd733', glow: 10,
    });
    return;
  }
  // Shield absorb
  if (p.modifiers.shield_bubble) {
    p.modifiers.shield_bubble = false;
    p.iFrames = gs.config.player.invincibilityFramesOnRespawn / 60;
    gs.audio?.play('shieldBreak');
    gs.particles.burst({
      x: p.x, y: p.y,
      count: 22, speedMin: 120, speedMax: 320,
      lifetime: 0.6, size: 2.5, color: '#4af2ff', glow: 16,
    });
    return;
  }
  p.hp -= amount;
  p.iFrames = gs.config.player.invincibilityFramesOnRespawn / 60;
  gs.audio?.play('damage');
  gs.particles.burst({
    x: p.x, y: p.y,
    count: 14, speedMin: 80, speedMax: 240,
    lifetime: 0.55, size: 3, color: gs.config.palette.bloodRed, glow: 12,
  });
  if (p.hp <= 0) {
    p.lives -= 1;
    if (p.lives > 0) {
      p.hp = p.maxHp;
      const cfg = gs.config.player;
      p.x = gs.fieldW * cfg.startingX;
      p.y = gs.fieldH * cfg.startingY;
      p.vx = 0; p.vy = 0;
    } else {
      transitionTo(gs.engine, PHASES.GAME_OVER);
    }
  }
}

// ============================================================
// Phase transitions
// ============================================================

function advancePhase(gs, b) {
  b.phaseIndex++;
  b.phaseDef = b.typeDef.phases[b.phaseIndex];
  b.phaseTime = 0;

  // Reset shoot state so the new phase's pattern fires cleanly
  b.shootTimer = 0;
  b.shootReady = false;
  b.beamTimer = 0;
  b.beamReady = false;
  b.activeBeam = null;

  // "Crack open" effect
  gs.particles.burst({
    x: b.x, y: b.y,
    count: 28, speedMin: 80, speedMax: 320,
    lifetime: 0.8, size: 4,
    color: '#ff3b3b', glow: 14,
  });
  gs.particles.burst({
    x: b.x, y: b.y,
    count: 22, speedMin: 40, speedMax: 200,
    lifetime: 0.9, size: 5,
    color: b.typeDef.color, glow: 6,
  });
  gs.audio?.play('explosionMedium');
  triggerShake(gs, 14, 0.45);
}

// ============================================================
// Death sequence
// ============================================================

function startBossDeath(gs, b) {
  b.dying = true;
  b.deathTimer = 0;
  b.nextDeathExplosionAt = 0;
  b.hp = 0;
  triggerShake(gs, 8, 0.3);
}

function updateDeathSequence(gs, b, dt) {
  b.deathTimer += dt;

  // Mound bosses die peacefully — ascending motes, no violent explosions
  if (b.typeDef.renderStyle === 'mound') {
    // Continuous stream of upward-drifting ethereal motes
    if (b.deathTimer >= b.nextDeathExplosionAt) {
      b.nextDeathExplosionAt = b.deathTimer + 0.06;
      // Multiple motes per tick from around the mound
      const motes = 4;
      for (let i = 0; i < motes; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = b.size * (0.3 + Math.random() * 0.7);
        gs.particles?.spawn?.({
          x: b.x + Math.cos(a) * r,
          y: b.y + Math.sin(a) * r,
          vx: (Math.random() - 0.5) * 40,
          vy: -60 - Math.random() * 80,   // always ascending
          lifetime: 1.4 + Math.random() * 0.8,
          size: 2 + Math.random() * 2,
          color: Math.random() < 0.5 ? '#c8e8ff' : '#ffffff',
          glow: 12,
          drag: 0.3,
        });
      }
      // Occasional soft brightness pulse
      if (Math.random() < 0.15) {
        gs.particles?.burst?.({
          x: b.x + (Math.random() - 0.5) * b.size,
          y: b.y + (Math.random() - 0.5) * b.size,
          count: 6, speedMin: 30, speedMax: 100,
          lifetime: 0.8, size: 3,
          color: '#e8f8ff', glow: 14,
        });
      }
    }
    // Final release at end
    if (b.deathTimer >= b.deathDuration) {
      moundFinalRelease(gs, b);
    }
    return;
  }

  // Cascading small/medium explosions across the body
  if (b.deathTimer >= b.nextDeathExplosionAt) {
    b.nextDeathExplosionAt = b.deathTimer + (0.07 + Math.random() * 0.12);
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * b.size * 0.8;
    const ex = b.x + Math.cos(angle) * dist;
    const ey = b.y + Math.sin(angle) * dist;
    const big = Math.random() < 0.35;
    gs.particles.burst({
      x: ex, y: ey,
      count: big ? 22 : 12,
      speedMin: 60, speedMax: big ? 320 : 220,
      lifetime: big ? 0.7 : 0.5,
      size: big ? 4 : 3,
      color: big ? '#ffaa55' : b.typeDef.accentColor,
      glow: big ? 14 : 8,
    });
    if (big) {
      gs.audio?.play('explosionSmall');
      triggerShake(gs, 4, 0.12);
    }
  }

  // Final huge blast at the end
  if (b.deathTimer >= b.deathDuration) {
    finalBossExplosion(gs, b);
  }
}

function moundFinalRelease(gs, b) {
  // Big soft burst of white-cyan motes ascending — no violence, transcendence
  for (let ring = 0; ring < 3; ring++) {
    gs.particles?.burst?.({
      x: b.x, y: b.y,
      count: 40 - ring * 8,
      speedMin: 60 + ring * 40, speedMax: 200 + ring * 80,
      lifetime: 1.8 + ring * 0.3,
      size: 3 + ring * 0.5,
      color: ring === 0 ? '#ffffff' : '#c8e8ff',
      glow: 16,
    });
  }
  // Continuing upward mote stream that persists after boss removal
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * b.size;
    gs.particles?.spawn?.({
      x: b.x + Math.cos(a) * r,
      y: b.y + Math.sin(a) * r,
      vx: (Math.random() - 0.5) * 30,
      vy: -80 - Math.random() * 100,
      lifetime: 2.5 + Math.random() * 1.5,
      size: 2.5,
      color: '#c8e8ff', glow: 12, drag: 0.2,
    });
  }
  gs.audio?.play('levelComplete');
  gs.shake?.(6, 0.4);

  // Score + score popup, then hand off to level complete
  if (gs.player) {
    const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
    const scoreGain = Math.round((b.typeDef.scoreValue || 0) * (diff.scoreMultiplier ?? 1));
    if (scoreGain > 0) {
      gs.player.score += scoreGain;
      gs.particles?.scorePop?.({
        x: b.x, y: b.y - 20,
        text: 'FREED  +' + scoreGain,
        color: '#c8e8ff',
        lifetime: 3.0, size: 26,
      });
    }
  }

  gs.bosses.clear();

  // Mark this level as completed — Level 10 doesn't go through advanceOrFinish
  try {
    const levelId = gs.level?.def?.id;
    const m = /^level(\d+)$/.exec(levelId || '');
    if (m) {
      const n = parseInt(m[1], 10);
      const key = 'poojectile.highest_level_completed';
      const cur = parseInt(localStorage.getItem(key) || '0', 10) || 0;
      if (n > cur) localStorage.setItem(key, String(n));
    }
  } catch (e) {}

  // If the current level has an ending cutscene chain, play it now and
  // route to menu after credits — this is the game's final flow.
  const endingId = gs.level?.def?.endingCutscene;
  const creditsId = gs.level?.def?.creditsCutscene;
  if (endingId && gs.playCutscene) {
    const goToMenu = () => transitionTo(gs.engine, PHASES.MENU);
    const afterEnding = () => {
      if (creditsId && gs.playCutscene) {
        gs.playCutscene(creditsId, { onComplete: goToMenu });
      } else {
        goToMenu();
      }
    };
    gs.playCutscene(endingId, { onComplete: afterEnding });
    return;
  }

  transitionTo(gs.engine, PHASES.LEVEL_COMPLETE);
}

function finalBossExplosion(gs, b) {
  // Big bang
  gs.particles.burst({
    x: b.x, y: b.y,
    count: 60, speedMin: 200, speedMax: 600,
    lifetime: 1.2, size: 6,
    color: '#ffaa55', glow: 24,
  });
  gs.particles.burst({
    x: b.x, y: b.y,
    count: 40, speedMin: 100, speedMax: 400,
    lifetime: 1.4, size: 5,
    color: gs.config.palette.bloodRed, glow: 18,
  });

  // Two overlapping shockwaves for the "huge kill" feel
  gs.particles?.shockwave({
    x: b.x, y: b.y,
    color: '#ffdd88',
    startRadius: b.size * 0.5,
    growth: 500,
    lifetime: 0.75,
    lineWidth: 5,
  });
  gs.particles?.shockwave({
    x: b.x, y: b.y,
    color: '#ff7733',
    startRadius: b.size * 0.3,
    growth: 320,
    lifetime: 0.55,
    lineWidth: 3,
  });

  gs.audio?.play('explosionLarge');
  triggerShake(gs, 22, 0.7);

  // Award score
  const diff = gs.config.difficulty[gs.difficulty] || gs.config.difficulty.normal;
  const scoreMulti = gs.player.modifiers.score_multiplier > 0 ? 2 : 1;
  const scoreGain = Math.round((b.typeDef.scoreValue ?? 0) * (diff.scoreMultiplier ?? 1) * scoreMulti);
  gs.player.score += scoreGain;
  gs._bossScoreGain = scoreGain;     // for level complete display

  // Big score popup — larger font than enemy popups
  if (scoreGain > 0) {
    gs.particles?.spawn({
      x: b.x, y: b.y - 20,
      vx: 0, vy: -50,
      lifetime: 1.4,
      size: 30,
      color: gs.config.palette.toxicGreen,
      drag: 1,
      mode: 'text',
      text: '+' + scoreGain,
      font: 'bold 30px VT323, monospace',
    });
  }

  // Clear the boss
  gs.bosses.clear();

  // If the level has an "escape_after_boss" completion, don't finish
  // yet — hand control back to the level system so it can run the
  // escape sequence (chaos waves + timer) before LEVEL_COMPLETE.
  const compType = gs.level?.def?.completion?.type;
  if (compType === 'escape_after_boss') {
    gs.escapePhaseActive = true;
    gs.escapePhaseStartTime = 0;   // set on first tick in levels.js
    transitionTo(gs.engine, PHASES.PLAYING);
    return;
  }

  // Transition to level complete
  transitionTo(gs.engine, PHASES.LEVEL_COMPLETE);
}

// ============================================================
// Rendering
// ============================================================

function renderBoss(gs, b) {
  const style = b.typeDef?.renderStyle || 'asteroid';
  if (style === 'drone')     { renderDroneBoss(gs, b);     return; }
  if (style === 'warship')   { renderWarshipBoss(gs, b);   return; }
  if (style === 'geometric') { renderGeometricBoss(gs, b); return; }
  if (style === 'reactor')   { renderReactorBoss(gs, b);   return; }
  if (style === 'hub')       { renderHubBoss(gs, b);       return; }
  if (style === 'mound')     { renderMoundBoss(gs, b);     return; }
  renderAsteroidBoss(gs, b);
}

function renderAsteroidBoss(gs, b) {
  const ctx = gs.ctx;
  const palette = gs.config.palette;
  const exposed = b.phaseIndex > 0;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rotation);

  // Outer silhouette path
  ctx.beginPath();
  for (let i = 0; i < VERTEX_COUNT; i++) {
    const v = b.vertices[i];
    const r = b.size * v.r;
    const x = Math.cos(v.theta) * r;
    const y = Math.sin(v.theta) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();

  // Body fill
  const grad = ctx.createRadialGradient(-b.size * 0.3, -b.size * 0.3, 0, 0, 0, b.size);
  grad.addColorStop(0, lighten(b.typeDef.color, 0.2));
  grad.addColorStop(1, b.typeDef.accentColor);
  ctx.fillStyle = grad;
  ctx.fill();

  // Edge stroke
  ctx.strokeStyle = b.typeDef.accentColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Surface texture craters
  ctx.fillStyle = b.typeDef.accentColor;
  for (let i = 0; i < 5; i++) {
    const ang = i * (Math.PI * 2 / 5) + 0.4;
    const cx = Math.cos(ang) * b.size * 0.4;
    const cy = Math.sin(ang) * b.size * 0.4;
    const cr = b.size * (0.10 + (i % 3) * 0.04);
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Exposed phase: cracks + glowing core ----
  if (exposed) {
    // Red cracks emanating from center
    ctx.strokeStyle = b.typeDef.coreColor || '#ff3b3b';
    ctx.shadowColor = b.typeDef.coreColor || '#ff3b3b';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3;
    for (const cr of b.cracks) {
      const x1 = Math.cos(cr.startA) * b.size * cr.startR;
      const y1 = Math.sin(cr.startA) * b.size * cr.startR;
      const x2 = Math.cos(cr.endA)   * b.size * cr.endR;
      const y2 = Math.sin(cr.endA)   * b.size * cr.endR;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Pulsing core
    const corePulse = 0.85 + 0.15 * Math.sin(b.age * CORE_PULSE_RATE * Math.PI * 2);
    const coreR = b.size * 0.25 * corePulse;
    ctx.shadowBlur = 28 * corePulse;
    const coreColor = b.typeDef.coreColor || '#ff3b3b';
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
    // White hot spot
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }

  // Hit flash overlay
  if (b.flashTime > 0) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.55})`;
    ctx.beginPath();
    for (let i = 0; i < VERTEX_COUNT; i++) {
      const v = b.vertices[i];
      const r = b.size * v.r;
      const x = Math.cos(v.theta) * r;
      const y = Math.sin(v.theta) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Hitbox debug
  if (gs.config.debug.showHitboxes) {
    ctx.save();
    ctx.strokeStyle = '#ff3b3b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.size * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    if (exposed) {
      ctx.strokeStyle = '#ffff00';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ============================================================
// Helpers
// ============================================================

function lighten(hex, amount) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return hex;
  const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) + 255 * amount));
  const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) + 255 * amount));
  const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) + 255 * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function triggerShake(gs, intensity, duration) {
  if (gs.shake) gs.shake(intensity, duration);
}

// ============================================================
// Boss shooting AI
// Reads shoot config from the active phaseDef. Mirrors the enemy shoot
// system but bosses can fire larger volleys with bigger projectiles.
// ============================================================

function updateBossShooting(gs, b, dt) {
  const phase = b.phaseDef;
  if (!phase) return;
  const pattern = phase.shootPattern;
  if (!pattern || pattern === 'none') return;

  const intervalMs   = phase.shootInterval ?? 0;
  if (intervalMs <= 0) return;

  const firstDelayMs = phase.shootFirstDelayMs ?? 0;
  // Boss is always "in range" (it's the focus), so no minFireY check.
  if (b.phaseTime * 1000 < firstDelayMs) return;

  if (!b.shootReady) {
    b.shootReady = true;
    b.shootTimer = 0;
    fireBossShot(gs, b);
    return;
  }
  b.shootTimer += dt * 1000;
  if (b.shootTimer >= intervalMs) {
    b.shootTimer -= intervalMs;
    fireBossShot(gs, b);
  }
}

function fireBossShot(gs, b) {
  const phase = b.phaseDef;
  const pattern = phase.shootPattern;
  const projectileTypeId = phase.projectileType || 'enemy_orb';
  const projDef = gs.data?.weapons?.projectiles?.[projectileTypeId];
  if (!projDef) return;

  const player = gs.player;
  const speed = projDef.speed ?? 240;

  switch (pattern) {
    case 'aimed': {
      const v = bossAimAt(b.x, b.y, player.x, player.y, speed);
      spawnBossProjectile(gs, b, projectileTypeId, v.vx, v.vy);
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'spread': {
      const count = Math.max(2, phase.shotsPerBurst ?? 5);
      const spread = phase.shotSpreadAngle ?? 1.0;
      const v = bossAimAt(b.x, b.y, player.x, player.y, speed);
      const baseAngle = Math.atan2(v.vy, v.vx);
      const half = spread / 2;
      const step = count > 1 ? spread / (count - 1) : 0;
      for (let i = 0; i < count; i++) {
        const a = baseAngle - half + step * i;
        spawnBossProjectile(gs, b, projectileTypeId, Math.cos(a) * speed, Math.sin(a) * speed);
      }
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'burst': {
      const count = Math.max(2, phase.shotsPerBurst ?? 4);
      const v = bossAimAt(b.x, b.y, player.x, player.y, speed);
      const ux = v.vx / speed, uy = v.vy / speed;
      for (let i = 0; i < count; i++) {
        const off = i * 22;
        spawnBossProjectileAt(gs, b.x - ux * off, b.y - uy * off, projectileTypeId, v.vx, v.vy);
      }
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'spiral': {
      // Bosses fire a *ring* per spiral event — more dramatic than enemies.
      const RING = 6;
      const baseA = (b.shootTimer * 0.006 + (b.phaseTime * 0.7)) % (Math.PI * 2);
      for (let i = 0; i < RING; i++) {
        const a = baseA + (i * Math.PI * 2 / RING);
        spawnBossProjectile(gs, b, projectileTypeId, Math.cos(a) * speed, Math.sin(a) * speed);
      }
      gs.audio?.play('enemyShoot');
      break;
    }

    case 'predictive': {
      const dx = player.x - b.x;
      const dy = player.y - b.y;
      const dist = Math.hypot(dx, dy) || 1;
      const tToTarget = dist / speed;
      const leadX = player.x + (player.vx || 0) * tToTarget;
      const leadY = player.y + (player.vy || 0) * tToTarget;
      const v = bossAimAt(b.x, b.y, leadX, leadY, speed);
      spawnBossProjectile(gs, b, projectileTypeId, v.vx, v.vy);
      gs.audio?.play('enemyShoot');
      break;
    }
  }
}

function bossAimAt(fromX, fromY, toX, toY, speed) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  return { vx: (dx / len) * speed, vy: (dy / len) * speed };
}

function spawnBossProjectile(gs, b, typeId, vx, vy) {
  spawnBossProjectileAt(gs, b.x, b.y, typeId, vx, vy);
}

function spawnBossProjectileAt(gs, x, y, typeId, vx, vy) {
  gs.projectiles?.spawn({ typeId, x, y, vx, vy, owner: 'enemy' });
}

// ============================================================
// Maintenance Drone visual (Step 13) — boxy industrial chassis
// with four rotating arms, central pulsing eye, phase-2 sparks.
// ============================================================

function renderDroneBoss(gs, b) {
  const ctx = gs.ctx;
  const palette = gs.config.palette;
  const inPhase2 = b.phaseIndex > 0;

  ctx.save();
  ctx.translate(b.x, b.y);

  // Rotating arms
  ctx.save();
  ctx.rotate(b.rotation);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    drawArm(ctx, b, palette, inPhase2);
    ctx.restore();
  }
  ctx.restore();

  // Octagonal chassis
  const r = b.size * 0.55;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
  grad.addColorStop(0, lightenHex(b.typeDef.color, 0.25));
  grad.addColorStop(1, b.typeDef.accentColor);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = b.typeDef.accentColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Panel lines
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r * 0.3), Math.sin(a) * (r * 0.3));
    ctx.lineTo(Math.cos(a) * (r * 0.75), Math.sin(a) * (r * 0.75));
    ctx.stroke();
  }

  // Central eye
  const eyePulse = 0.85 + 0.15 * Math.sin(b.age * (inPhase2 ? 7 : 3));
  const eyeR = r * 0.3 * eyePulse;
  const eyeColor = b.typeDef.coreColor || '#ff8833';
  ctx.fillStyle = eyeColor;
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = inPhase2 ? 22 : 14;
  ctx.beginPath();
  ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, eyeR * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Phase-2 electrical sparks
  if (inPhase2 && Math.random() < 0.25) {
    ctx.strokeStyle = '#ffe44a';
    ctx.shadowColor = '#ffe44a';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.5;
    const ang = Math.random() * Math.PI * 2;
    const x1 = Math.cos(ang) * r * 0.5;
    const y1 = Math.sin(ang) * r * 0.5;
    const x2 = Math.cos(ang) * b.size * 0.95 + (Math.random() - 0.5) * 12;
    const y2 = Math.sin(ang) * b.size * 0.95 + (Math.random() - 0.5) * 12;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const midx = (x1 + x2) / 2 + (Math.random() - 0.5) * 14;
    const midy = (y1 + y2) / 2 + (Math.random() - 0.5) * 14;
    ctx.lineTo(midx, midy);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Hit flash overlay
  if (b.flashTime > 0) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.5})`;
    ctx.beginPath();
    ctx.arc(0, 0, b.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawArm(ctx, b, palette, inPhase2) {
  const r = b.size * 0.55;
  const armLen = b.size * 0.55;
  const armW = b.size * 0.22;
  ctx.fillStyle = b.typeDef.accentColor;
  ctx.fillRect(r - 2, -armW / 2, armLen + 2, armW);
  ctx.fillStyle = lightenHex(b.typeDef.color, 0.15);
  ctx.fillRect(r + 4, -armW / 2 + 4, armLen - 8, 4);
  ctx.fillStyle = b.typeDef.coreColor || '#ff8833';
  if (inPhase2) { ctx.shadowColor = b.typeDef.coreColor || '#ff8833'; ctx.shadowBlur = 8; }
  ctx.beginPath();
  ctx.moveTo(r + armLen, 0);
  ctx.lineTo(r + armLen - 8, -armW / 2 - 2);
  ctx.lineTo(r + armLen - 8, armW / 2 + 2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
}

// ============================================================
// Compliance Officer visual (Step 14) — bureaucratic warship.
// Rectangular chassis, central bridge tower, two side wings/pods,
// pulsing orange sensor eye, screens/lights, orange trim.
// Beam telegraph rendering is drawn separately in updateBossBeamAttack.
// ============================================================

function renderWarshipBoss(gs, b) {
  const ctx = gs.ctx;
  const inPhase2 = b.phaseIndex > 0;
  const s = b.size;

  ctx.save();
  ctx.translate(b.x, b.y);

  // Wide main chassis (rectangle)
  const bodyW = s * 1.8;
  const bodyH = s * 0.8;
  const grad = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2);
  grad.addColorStop(0, lightenHex(b.typeDef.color, 0.2));
  grad.addColorStop(1, b.typeDef.accentColor);
  ctx.fillStyle = grad;
  roundRectFill(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, 8);

  // Orange fluorescent trim
  ctx.strokeStyle = b.typeDef.coreColor || '#ff9933';
  ctx.shadowColor = b.typeDef.coreColor || '#ff9933';
  ctx.shadowBlur = inPhase2 ? 14 : 8;
  ctx.lineWidth = 2;
  roundRectStroke(ctx, -bodyW / 2 + 3, -bodyH / 2 + 3, bodyW - 6, bodyH - 6, 6);
  ctx.shadowBlur = 0;

  // Side pods (wings)
  const podW = s * 0.5;
  const podH = s * 0.35;
  for (const side of [-1, 1]) {
    const cx = side * (bodyW / 2 - podW * 0.3);
    ctx.fillStyle = b.typeDef.accentColor;
    roundRectFill(ctx, cx - podW / 2, -podH / 2, podW, podH, 4);
    // Little indicator light on each pod
    const lightPulse = 0.7 + 0.3 * Math.sin(b.age * (inPhase2 ? 8 : 3) + side);
    ctx.fillStyle = `rgba(255, 153, 51, ${lightPulse})`;
    ctx.beginPath();
    ctx.arc(cx, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central bridge/tower
  const bridgeW = s * 0.55;
  const bridgeH = s * 0.55;
  ctx.fillStyle = lightenHex(b.typeDef.color, 0.1);
  roundRectFill(ctx, -bridgeW / 2, -bridgeH / 2 - s * 0.05, bridgeW, bridgeH, 5);
  ctx.strokeStyle = b.typeDef.accentColor;
  ctx.lineWidth = 1.5;
  roundRectStroke(ctx, -bridgeW / 2, -bridgeH / 2 - s * 0.05, bridgeW, bridgeH, 5);

  // Central sensor eye
  const eyePulse = 0.85 + 0.15 * Math.sin(b.age * (inPhase2 ? 6 : 3));
  const eyeR = s * 0.15 * eyePulse;
  ctx.fillStyle = b.typeDef.coreColor || '#ff9933';
  ctx.shadowColor = b.typeDef.coreColor || '#ff9933';
  ctx.shadowBlur = inPhase2 ? 20 : 12;
  ctx.beginPath();
  ctx.arc(0, -s * 0.05, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -s * 0.05, eyeR * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Bottom screen strip (data readouts)
  ctx.fillStyle = 'rgba(20, 20, 30, 0.8)';
  ctx.fillRect(-bodyW * 0.35, bodyH * 0.2, bodyW * 0.7, 6);
  // Flickering data lines
  ctx.fillStyle = b.typeDef.coreColor || '#ff9933';
  const lineCount = 8;
  for (let i = 0; i < lineCount; i++) {
    const flicker = Math.sin(b.age * 20 + i * 1.7) > 0 ? 1 : 0.2;
    ctx.globalAlpha = flicker;
    const w = 4 + (i % 3) * 3;
    ctx.fillRect(-bodyW * 0.33 + i * (bodyW * 0.66 / lineCount), bodyH * 0.21, w, 4);
  }
  ctx.globalAlpha = 1;

  // Hit flash overlay
  if (b.flashTime > 0) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.5})`;
    roundRectFill(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, 8);
  }

  ctx.restore();

  // Beam telegraph/fire is a screen-space overlay, drawn separately
  if (b.activeBeam) {
    renderBossBeam(gs, b, b.activeBeam);
  }
}

function roundRectFill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y,     x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x,     y + h, rr);
  ctx.arcTo(x,     y + h, x,     y,     rr);
  ctx.arcTo(x,     y,     x + w, y,     rr);
  ctx.closePath();
  ctx.fill();
}

function roundRectStroke(ctx, x, y, w, h, r) {
  ctx.beginPath();
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y,     x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x,     y + h, rr);
  ctx.arcTo(x,     y + h, x,     y,     rr);
  ctx.arcTo(x,     y,     x + w, y,     rr);
  ctx.closePath();
  ctx.stroke();
}

function lightenHex(hex, amount) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return hex;
  const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) + 255 * amount));
  const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) + 255 * amount));
  const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) + 255 * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// ============================================================
// Boss beam attack (Step 14) — telegraphed AoE beam.
// Charge phase: thin pulsing warning line rendered along beam angle.
// Fire phase: thick bright beam that damages the player if hit.
// Blocked by indestructibles (ray-march sample stops early on blocker).
// ============================================================

function updateBossBeamAttack(gs, b, dt) {
  const phase = b.phaseDef;
  if (!phase) return;

  const intervalMs = phase.beamAttackInterval ?? 0;
  if (intervalMs <= 0) return;

  // Tick and manage active beam if present
  if (b.activeBeam) {
    const beam = b.activeBeam;
    beam.stateTime += dt * 1000;
    if (beam.state === 'charging' && beam.stateTime >= beam.chargeMs) {
      beam.state = 'firing';
      beam.stateTime = 0;
      gs.audio?.play('bomb');   // deep boom for beam release
      gs.shake?.(10, 0.25);
    } else if (beam.state === 'firing' && beam.stateTime >= beam.fireMs) {
      b.activeBeam = null;
      b.beamTimer = 0;   // reset cadence after beam completes
    }
    // Damage check runs EVERY FRAME during firing (not just once at transition).
    // The player's iFrames prevent multi-frame damage stacking after any hit,
    // so this is safe and gives the beam an accurate hitbox for its full duration.
    if (b.activeBeam && b.activeBeam.state === 'firing') {
      applyBeamDamage(gs, b, b.activeBeam);
    }
    return;   // don't queue a new beam while one is active
  }

  // Tick timer toward next beam
  b.beamTimer += dt * 1000;
  if (b.beamTimer >= intervalMs) {
    b.beamTimer = 0;
    triggerBossBeam(gs, b, phase);
  }
}

function triggerBossBeam(gs, b, phase) {
  const player = gs.player;
  if (!player) return;
  // Angle from boss to player at moment of trigger (fixed for the whole attack)
  const angle = Math.atan2(player.y - b.y, player.x - b.x);
  b.activeBeam = {
    state: 'charging',
    stateTime: 0,
    chargeMs: phase.beamChargeMs ?? 1500,
    fireMs: phase.beamFireMs ?? 300,
    width: phase.beamWidth ?? 40,
    damage: phase.beamDamage ?? 4,
    angle,
  };
  gs.audio?.play('bossWarning');  // rising alarm during charge
}

function applyBeamDamage(gs, b, beam) {
  // Ray-march from boss along beam angle. Stop at:
  //  - Indestructible blocker (cover)
  //  - Off-screen
  //  - Player hit (apply damage, done)
  const dx = Math.cos(beam.angle);
  const dy = Math.sin(beam.angle);
  const maxDist = Math.hypot(gs.fieldW, gs.fieldH);
  const step = 8;
  const halfW = beam.width / 2;

  for (let dist = b.size * 0.4; dist <= maxDist; dist += step) {
    const x = b.x + dx * dist;
    const y = b.y + dy * dist;

    // Off-screen? Stop.
    if (x < -20 || x > gs.fieldW + 20 || y < -20 || y > gs.fieldH + 20) return;

    // Blocked by indestructible? Stop.
    if (indestructibleAt(gs, x, y, halfW)) return;

    // Player in the beam band?
    const player = gs.player;
    if (player && player.iFrames <= 0) {
      const pdx = x - player.x;
      const pdy = y - player.y;
      const rr = halfW + player.hitRadius;
      if (pdx * pdx + pdy * pdy <= rr * rr) {
        // HIT
        damagePlayerFromBoss(gs, beam.damage);
        return;
      }
    }
  }
}

function indestructibleAt(gs, x, y, r) {
  if (!gs.enemies) return null;
  let found = null;
  gs.enemies.forEachAlive((e) => {
    if (found) return;
    if (e.typeDef.special !== 'indestructible') return;
    const dx = x - e.x, dy = y - e.y;
    const rr = r + e.size;
    if (dx * dx + dy * dy <= rr * rr) found = e;
  });
  return found;
}

function renderBossBeam(gs, b, beam) {
  const ctx = gs.ctx;
  const dx = Math.cos(beam.angle);
  const dy = Math.sin(beam.angle);
  const maxDist = Math.hypot(gs.fieldW, gs.fieldH);
  const startX = b.x;
  const startY = b.y;
  const endX = startX + dx * maxDist;
  const endY = startY + dy * maxDist;

  ctx.save();
  if (beam.state === 'charging') {
    const t = beam.stateTime / beam.chargeMs;
    const flick = 0.5 + 0.5 * Math.sin(beam.stateTime * 0.06);
    ctx.strokeStyle = `rgba(255, 100, 40, ${0.55 * flick + 0.15})`;
    ctx.lineWidth = 2 + t * 6;
    ctx.setLineDash([10, 8]);
    ctx.shadowColor = '#ff5522';
    ctx.shadowBlur = 12 + t * 12;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
  } else if (beam.state === 'firing') {
    // Outer bright band
    ctx.strokeStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.shadowColor = '#ff7733';
    ctx.shadowBlur = 24;
    ctx.lineWidth = beam.width;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    // Inner white core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = beam.width * 0.35;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// ============================================================
// Boss damage-state visuals (Step 16b)
// Below 66% HP: grey smoke trickles from random surface points.
// Below 33% HP: switch to orange sparks + occasional larger puffs.
// Rate escalates linearly with damage.
// ============================================================

function updateBossDamageFX(gs, b, dt) {
  if (!b || !b.alive || b.dying) return;
  const hpFrac = b.hp / b.maxHp;
  if (hpFrac >= 0.66) return;   // healthy — no effects

  const critical = hpFrac < 0.33;

  // Escalate emission rate as HP drops. 0.66 = slow trickle, 0.0 = fast belch.
  const damageT = 1 - (hpFrac / 0.66);   // 0..1 within damaged range
  const interval = critical ? 0.10 - damageT * 0.05     // 0.10 → 0.05 s
                            : 0.35 - damageT * 0.15;    // 0.35 → 0.20 s

  b.damageFXTimer += dt;
  if (b.damageFXTimer < interval) return;
  b.damageFXTimer = 0;

  // Random surface point around the boss
  const angle = Math.random() * Math.PI * 2;
  const dist = b.size * (0.35 + Math.random() * 0.55);
  const px = b.x + Math.cos(angle) * dist;
  const py = b.y + Math.sin(angle) * dist;

  if (critical) {
    // Orange sparks + hot core dot
    gs.particles?.spawn({
      x: px, y: py,
      vx: (Math.random() - 0.5) * 60,
      vy: -60 - Math.random() * 60,
      lifetime: 0.5 + Math.random() * 0.3,
      size: 2.5 + Math.random() * 1.5,
      color: Math.random() < 0.5 ? '#ff5533' : '#ffaa33',
      glow: 10,
      drag: 0.5,
      gravityY: 30,
    });
    // Occasional larger puff of dark smoke
    if (Math.random() < 0.35) {
      gs.particles?.spawn({
        x: px, y: py,
        vx: (Math.random() - 0.5) * 20,
        vy: -30 - Math.random() * 30,
        lifetime: 0.9,
        size: 5,
        color: '#444444',
        glow: 0,
        drag: 0.7,
      });
    }
  } else {
    // Grey smoke puff
    gs.particles?.spawn({
      x: px, y: py,
      vx: (Math.random() - 0.5) * 20,
      vy: -25 - Math.random() * 25,
      lifetime: 0.7 + Math.random() * 0.3,
      size: 3 + Math.random(),
      color: '#666666',
      glow: 2,
      drag: 0.6,
    });
  }
}

// ============================================================
// Query Engine visual — geometric wireframe polyhedron with
// cycling vertex glow. Reads as "abstract index of the machine."
// 10 outer vertices + inner counter-rotating polygon + pulsing core.
// Vertex glow cycles in sync with rotation to telegraph fire origin.
// ============================================================

function renderGeometricBoss(gs, b) {
  const ctx = gs.ctx;
  const inPhase2 = b.phaseIndex > 0;
  const s = b.size;
  const outerR = s * 0.95;
  const innerR = s * 0.55;
  const N = 10;               // 10 vertices

  ctx.save();
  ctx.translate(b.x, b.y);

  // ---- Outer polygon (wireframe) ----
  ctx.save();
  ctx.rotate(b.rotation);

  // Fill glass — subtle inner atmosphere
  const bodyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
  bodyGrad.addColorStop(0, 'rgba(58, 168, 184, 0.28)');
  bodyGrad.addColorStop(1, 'rgba(10, 40, 48, 0.05)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Wireframe edges
  ctx.strokeStyle = b.typeDef.color;
  ctx.shadowColor = b.typeDef.color;
  ctx.shadowBlur = inPhase2 ? 12 : 8;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Diagonal connecting struts — every other vertex connects across
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(58, 168, 184, 0.55)';
  ctx.shadowBlur = 4;
  for (let i = 0; i < N; i++) {
    const a1 = (i / N) * Math.PI * 2;
    const a2 = ((i + 3) / N) * Math.PI * 2;   // skip 3 vertices
    ctx.beginPath();
    ctx.moveTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // Vertex nodes — one lit brighter (the "active" one)
  // Active vertex cycles with rotation for the "processing" feel
  const activeVertex = Math.floor(((b.rotation / (Math.PI * 2)) * N + b.age * 1.5)) % N;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    const isActive = ((i - activeVertex + N) % N) === 0;
    if (isActive) {
      ctx.fillStyle = b.typeDef.coreColor || '#c8f8ff';
      ctx.shadowColor = b.typeDef.coreColor || '#c8f8ff';
      ctx.shadowBlur = inPhase2 ? 20 : 14;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = b.typeDef.color;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // ---- Inner polygon (counter-rotating) ----
  ctx.save();
  ctx.rotate(-b.rotation * 1.5);   // opposite direction, faster
  ctx.strokeStyle = 'rgba(200, 248, 255, 0.7)';
  ctx.shadowColor = b.typeDef.coreColor || '#c8f8ff';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const innerN = 6;
  for (let i = 0; i < innerN; i++) {
    const a = (i / innerN) * Math.PI * 2;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.restore();

  // ---- Central core — pulsing sphere ----
  const corePulse = 0.75 + 0.25 * Math.sin(b.age * (inPhase2 ? 8 : 3));
  const coreR = s * 0.18 * corePulse;
  const coreColor = b.typeDef.coreColor || '#c8f8ff';
  ctx.fillStyle = coreColor;
  ctx.shadowColor = coreColor;
  ctx.shadowBlur = inPhase2 ? 24 : 16;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // White hot center
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Hit flash
  if (b.flashTime > 0) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.4})`;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Beam telegraph/fire
  if (b.activeBeam) {
    renderBossBeam(gs, b, b.activeBeam);
  }
}

// ============================================================
// Purge Reactor visual — thermal/industrial cylindrical boss.
// Rounded vertical container with rotating outer shutter ring,
// visible glowing core, vent openings that pulse with heat.
// ============================================================

function renderReactorBoss(gs, b) {
  const ctx = gs.ctx;
  const inPhase2 = b.phaseIndex > 0;
  const s = b.size;

  ctx.save();
  ctx.translate(b.x, b.y);

  // ---- Outer chassis (vertical rounded rectangle) ----
  const bodyW = s * 1.3;
  const bodyH = s * 1.7;
  const grad = ctx.createLinearGradient(-bodyW / 2, 0, bodyW / 2, 0);
  grad.addColorStop(0, b.typeDef.accentColor);
  grad.addColorStop(0.4, b.typeDef.color);
  grad.addColorStop(0.6, b.typeDef.color);
  grad.addColorStop(1, b.typeDef.accentColor);
  ctx.fillStyle = grad;
  roundRectFill(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, 22);

  ctx.strokeStyle = b.typeDef.accentColor;
  ctx.lineWidth = 2.5;
  roundRectStroke(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, 22);

  // ---- Vertical seam plates (chassis divisions) ----
  ctx.strokeStyle = b.typeDef.accentColor;
  ctx.lineWidth = 1.5;
  for (let y = -bodyH * 0.35; y <= bodyH * 0.35; y += bodyH * 0.28) {
    ctx.beginPath();
    ctx.moveTo(-bodyW / 2 + 6, y);
    ctx.lineTo(bodyW / 2 - 6, y);
    ctx.stroke();
  }

  // ---- Rotating outer shutter ring ----
  // Rendered as arcs around the perimeter at rotation angle
  ctx.save();
  ctx.rotate(b.rotation);
  const shutterCount = 6;
  const shutterR = s * 0.9;
  for (let i = 0; i < shutterCount; i++) {
    const a = (i / shutterCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    // Small radial vent shape
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(shutterR * 0.72, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.typeDef.coreColor || '#ffcc44';
    if (inPhase2) {
      ctx.shadowColor = b.typeDef.coreColor || '#ffcc44';
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(shutterR * 0.72, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  ctx.restore();

  // ---- Central glowing column (visible through slits) ----
  const columnW = s * 0.35;
  const columnH = bodyH * 0.75;
  const coreColor = b.typeDef.coreColor || '#ffcc44';
  // Dark backing behind the column
  ctx.fillStyle = '#000000';
  ctx.fillRect(-columnW / 2 - 2, -columnH / 2 - 2, columnW + 4, columnH + 4);
  // Column glow
  const glowPulse = 0.7 + 0.3 * Math.sin(b.age * (inPhase2 ? 10 : 4));
  const columnGrad = ctx.createLinearGradient(0, -columnH / 2, 0, columnH / 2);
  columnGrad.addColorStop(0, hexAlphaColor(coreColor, 0.4 + glowPulse * 0.3));
  columnGrad.addColorStop(0.5, hexAlphaColor(coreColor, 0.9 * glowPulse));
  columnGrad.addColorStop(1, hexAlphaColor(coreColor, 0.4 + glowPulse * 0.3));
  ctx.fillStyle = columnGrad;
  ctx.shadowColor = coreColor;
  ctx.shadowBlur = inPhase2 ? 30 : 18;
  ctx.fillRect(-columnW / 2, -columnH / 2, columnW, columnH);
  ctx.shadowBlur = 0;
  // Bright horizontal energy bands scrolling up in column
  ctx.fillStyle = '#ffffff';
  const bandOffset = (b.age * 60) % 40;
  for (let y = -columnH / 2 + bandOffset - 40; y < columnH / 2; y += 40) {
    ctx.globalAlpha = 0.8;
    ctx.fillRect(-columnW / 2, y, columnW, 3);
  }
  ctx.globalAlpha = 1;

  // ---- Corner heat sinks (rivet clusters) ----
  ctx.fillStyle = b.typeDef.accentColor;
  const cornerInset = 12;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (let d = 0; d < 3; d++) {
      ctx.beginPath();
      ctx.arc(
        sx * (bodyW / 2 - cornerInset - d * 4),
        sy * (bodyH / 2 - cornerInset - d * 4),
        2, 0, Math.PI * 2
      );
      ctx.fill();
    }
  }

  // ---- Phase-2 heat shimmer particles from body edges ----
  if (inPhase2 && Math.random() < 0.5) {
    // (Handled by damage FX system; add extra spark for meltdown drama)
    ctx.fillStyle = '#ffaa33';
    ctx.shadowColor = '#ff6633';
    ctx.shadowBlur = 6;
    for (let i = 0; i < 3; i++) {
      const px = (Math.random() - 0.5) * bodyW;
      const py = (Math.random() - 0.5) * bodyH;
      ctx.beginPath();
      ctx.arc(px, py, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  // ---- Hit flash ----
  if (b.flashTime > 0) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.5})`;
    roundRectFill(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, 22);
  }

  ctx.restore();

  // Beam telegraph/fire
  if (b.activeBeam) {
    renderBossBeam(gs, b, b.activeBeam);
  }
}

// Small helper — hex to rgba string with custom alpha
function hexAlphaColor(hex, alpha) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ============================================================
// Data Hub visual (Step 21a) — central body with 4 orbital
// weak-point nodes. Body is shielded (opaque) while any node
// alive, becomes visibly cracked/exposed once all nodes down.
// Nodes glow red and are the only vulnerable targets initially.
// ============================================================

function renderHubBoss(gs, b) {
  const ctx = gs.ctx;
  const s = b.size;
  const cfg = b.typeDef.weakPointConfig || {};
  const nodeSize = cfg.nodeSize ?? 22;
  const nodeColor = cfg.nodeColor ?? '#ff6688';
  const nodeAccent = cfg.nodeAccentColor ?? '#5a0812';
  const anyNodeAlive = b.weakPoints && b.weakPoints.some((wp) => wp.alive);
  const exposed = !anyNodeAlive;

  ctx.save();
  ctx.translate(b.x, b.y);

  // ---- Connection tethers from body to each alive weak point ----
  if (b.weakPoints && anyNodeAlive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 102, 136, 0.55)';
    ctx.lineWidth = 2;
    ctx.shadowColor = nodeColor;
    ctx.shadowBlur = 6;
    for (const wp of b.weakPoints) {
      if (!wp.alive) continue;
      // Tether relative to boss center (we're translated to boss)
      const relX = wp.x - b.x;
      const relY = wp.y - b.y;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(relX, relY);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- Central body ----
  ctx.save();
  ctx.rotate(b.rotation);
  // Body — hexagonal chassis
  const bodyGrad = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s);
  if (exposed) {
    // Cracked / exposed — orange core visible
    bodyGrad.addColorStop(0, '#ffaa44');
    bodyGrad.addColorStop(0.5, b.typeDef.color);
    bodyGrad.addColorStop(1, b.typeDef.accentColor);
  } else {
    // Shielded — solid metallic
    bodyGrad.addColorStop(0, b.typeDef.color);
    bodyGrad.addColorStop(0.7, '#5a1020');
    bodyGrad.addColorStop(1, b.typeDef.accentColor);
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * s;
    const y = Math.sin(a) * s;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Body edge
  ctx.strokeStyle = b.typeDef.accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Shield indicator on the body when armored
  if (!exposed) {
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#88ccff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Central core — always visible, pulses
  const corePulse = 0.7 + 0.3 * Math.sin(b.age * (exposed ? 12 : 3));
  ctx.fillStyle = exposed ? '#ffff88' : (b.typeDef.coreColor || '#ff8844');
  ctx.shadowColor = exposed ? '#ffcc44' : (b.typeDef.coreColor || '#ff8844');
  ctx.shadowBlur = exposed ? 30 : 14;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.28 * corePulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // White hot inner
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.13 * corePulse, 0, Math.PI * 2);
  ctx.fill();

  // Hit flash on body
  if (b.flashTime > 0 && exposed) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.4})`;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a2 = (i / 6) * Math.PI * 2;
      const x = Math.cos(a2) * s;
      const y = Math.sin(a2) * s;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  ctx.restore();

  // ---- Weak-point nodes (in world coords, not translated) ----
  if (b.weakPoints) {
    for (const wp of b.weakPoints) {
      if (!wp.alive) continue;
      const wpFlash = wp.flashTime > 0 ? Math.min(1, wp.flashTime * 6) : 0;
      const wpPulse = 0.85 + 0.15 * Math.sin(b.age * 5 + wp.angle * 3);

      // Outer glow
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowGrad = ctx.createRadialGradient(wp.x, wp.y, 2, wp.x, wp.y, nodeSize * 2.2);
      glowGrad.addColorStop(0, hexAlphaBoss(nodeColor, 0.7));
      glowGrad.addColorStop(1, hexAlphaBoss(nodeColor, 0));
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, nodeSize * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Node body
      ctx.fillStyle = nodeColor;
      ctx.strokeStyle = nodeAccent;
      ctx.lineWidth = 2;
      ctx.shadowColor = nodeColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, nodeSize * wpPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Central bright dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, nodeSize * 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Node HP bar (thin, small, above node)
      const nodeMaxHp = (b.typeDef.weakPointConfig?.nodeHp ?? 35);
      const hpFrac = Math.max(0, wp.hp / nodeMaxHp);
      const barW = nodeSize * 1.8;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(wp.x - barW / 2 - 1, wp.y - nodeSize - 10, barW + 2, 4);
      ctx.fillStyle = hpFrac > 0.5 ? '#ff8888' : '#ffcc44';
      ctx.fillRect(wp.x - barW / 2, wp.y - nodeSize - 9, barW * hpFrac, 2);

      // Hit flash
      if (wpFlash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${wpFlash * 0.7})`;
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, nodeSize, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Beam telegraph/fire
  if (b.activeBeam) {
    renderBossBeam(gs, b, b.activeBeam);
  }
}

function hexAlphaBoss(hex, alpha) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ============================================================
// Frozen Congregation ("mound") boss (Step 22a)
// Passive frozen mound of discarded waste — the protagonist's kin.
// Shrinks visibly through 4 phase sizes as HP drops. Sheds broken
// pieces (kamikaze-style shards) on damage and on interval. Death
// sequence: transcendent ascending motes — the freed spirits.
// ============================================================

function moundShedPiece(gs, b) {
  if (!gs.enemies) return;
  // Spawn a frozen_shard near the boss surface, offset a bit
  const ang = Math.random() * Math.PI * 2;
  const dist = b.size * (0.5 + Math.random() * 0.4);
  const px = b.x + Math.cos(ang) * dist;
  const py = b.y + Math.sin(ang) * dist;
  gs.enemies.spawn({ typeId: 'frozen_shard', x: px, y: py });
  // Ice-crystal spatter at shed point
  gs.particles?.burst({
    x: px, y: py,
    count: 8, speedMin: 60, speedMax: 200,
    lifetime: 0.5, size: 2,
    color: '#c8e8ff', glow: 8,
  });
  gs.particles?.burst({
    x: px, y: py,
    count: 4, speedMin: 40, speedMax: 140,
    lifetime: 0.6, size: 3,
    color: b.typeDef.color, glow: 4,
  });
}

function moundPhaseTransition(gs, b) {
  // Big shed burst + ice crystal shower + shake
  for (let i = 0; i < 3; i++) moundShedPiece(gs, b);
  gs.particles?.burst({
    x: b.x, y: b.y,
    count: 40, speedMin: 120, speedMax: 380,
    lifetime: 0.9, size: 3,
    color: '#c8e8ff', glow: 14,
  });
  gs.particles?.burst({
    x: b.x, y: b.y,
    count: 20, speedMin: 60, speedMax: 240,
    lifetime: 1.1, size: 4,
    color: b.typeDef.color, glow: 8,
  });
  gs.audio?.play('explosionMedium');
  gs.shake?.(10, 0.3);
}

function renderMoundBoss(gs, b) {
  const ctx = gs.ctx;
  const s = b.size;
  const color = b.typeDef.color || '#8a5a3a';
  const accent = b.typeDef.accentColor || '#4a2818';
  const ice = b.typeDef.coreColor || '#c8e8ff';

  ctx.save();
  ctx.translate(b.x, b.y);

  // ---- Ice halo (subtle cool glow around the mound) ----
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, s * 0.6, 0, 0, s * 1.6);
  halo.addColorStop(0, hexAlphaBoss(ice, 0.28));
  halo.addColorStop(1, hexAlphaBoss(ice, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, s * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---- Main mound body — lumpy irregular blob ----
  // Use noise-like radial variation with rotation-locked seed so the
  // mound has a consistent silhouette between frames.
  ctx.save();
  ctx.rotate(b.rotation);
  const bodyGrad = ctx.createRadialGradient(0, -s * 0.2, s * 0.2, 0, 0, s);
  bodyGrad.addColorStop(0, '#a87548');
  bodyGrad.addColorStop(0.55, color);
  bodyGrad.addColorStop(1, accent);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  const lobes = 14;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    // Deterministic lumpy radius based on angle
    const r = s * (0.85 + 0.15 * Math.sin(a * 3 + 1.7) * Math.cos(a * 2 + 0.4));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // ---- Ice crystals — bright angular shapes on the surface ----
  ctx.fillStyle = ice;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.shadowColor = ice;
  ctx.shadowBlur = 6;
  const crystalCount = 5 + Math.floor(s / 30);
  for (let i = 0; i < crystalCount; i++) {
    const a = (i / crystalCount) * Math.PI * 2 + 0.4;
    const rr = s * (0.5 + 0.35 * Math.sin(a * 1.7));
    const cx = Math.cos(a) * rr;
    const cy = Math.sin(a) * rr;
    const crystalSize = s * 0.09 * (0.7 + 0.5 * Math.sin(a * 3));
    ctx.beginPath();
    ctx.moveTo(cx, cy - crystalSize);
    ctx.lineTo(cx + crystalSize * 0.6, cy);
    ctx.lineTo(cx, cy + crystalSize);
    ctx.lineTo(cx - crystalSize * 0.6, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // ---- Small dark specks (embedded pieces waiting to be freed) ----
  ctx.fillStyle = '#2a1808';
  const speckCount = 8 + Math.floor(s / 20);
  for (let i = 0; i < speckCount; i++) {
    const a = (i * 2.4) % (Math.PI * 2);
    const rr = s * (0.3 + 0.5 * ((i * 13) % 100) / 100);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ---- Hit flash overlay ----
  if (b.flashTime > 0) {
    const a = Math.min(1, b.flashTime * 6);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.35})`;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
