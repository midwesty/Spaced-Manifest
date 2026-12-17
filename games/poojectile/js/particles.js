// ============================================================
// POOJECTILE — particles.js
//
// Pooled particle system. 500 slots preallocated, recycled.
// Uses additive blending ('lighter') so overlapping particles
// glow brighter — looks great for explosions.
//
// Public API on gs.particles:
//   spawn(opts)            single raw particle
//   burst(opts)            ring of particles in all directions
//   cone(opts)             directional spray
//   clear()
//
// opts (single particle):
//   { x, y, vx, vy, lifetime, size, color, glow, drag, gravityY }
//
// opts (burst):
//   { x, y, count, speedMin, speedMax, lifetime, size, color, glow }
//
// opts (cone):
//   { x, y, angle, spread, count, speedMin, speedMax, lifetime, size, color, glow }
// ============================================================

import { PHASES } from './engine.js';
import { createPool, resolveColor, hexAlpha } from './utils.js';

const POOL_SIZE = 500;

function makeParticle() {
  return {
    alive: false,
    x: 0, y: 0,
    vx: 0, vy: 0,
    age: 0,
    lifetime: 1,
    startSize: 4,
    size: 4,
    color: '#ffffff',
    glow: 0,
    drag: 0.7,        // velocity multiplier per second (0..1, lower = faster slow)
    gravityY: 0,
    // Extended render modes (Step 16a)
    mode: 'dot',      // 'dot' | 'ring' | 'text' | 'polygon'
    text: '',         // for mode:'text'
    font: '18px VT323, monospace',
    growth: 0,        // for mode:'ring' — pixels/second the ring expands
    lineWidth: 2,     // for mode:'ring'
    // Polygon mode (Step 16b — debris chunks)
    rotation: 0,
    rotationSpeed: 0,
    vertexCount: 4,
    jitters: [1, 1, 1, 1, 1, 1],   // per-vertex radius multipliers, up to 6 verts
  };
}

export const particlesSystem = {
  id: 'particles',
  priority: 80,         // renders above projectiles, below HUD
  phases: [
    PHASES.PLAYING, PHASES.PAUSED,
    PHASES.BOSS_WARNING, PHASES.BOSS_FIGHT,
    PHASES.LEVEL_COMPLETE, PHASES.GAME_OVER,
  ],

  init(gs) {
    const pool = createPool(POOL_SIZE, makeParticle);

    gs.particles = {
      pool,

      /** Spawn one raw particle. */
      spawn({ x, y, vx = 0, vy = 0, lifetime = 0.5, size = 4, color = '#ffffff',
              glow = 0, drag = 0.7, gravityY = 0,
              mode = 'dot', text = '', font = '18px VT323, monospace',
              growth = 0, lineWidth = 2,
              rotation = 0, rotationSpeed = 0, vertexCount = 4 }) {
        const p = pool.acquire();
        if (!p) return null;
        p.alive = true;
        p.x = x; p.y = y;
        p.vx = vx; p.vy = vy;
        p.age = 0;
        p.lifetime = lifetime;
        p.startSize = size;
        p.size = size;
        p.color = color;
        p.glow = glow;
        p.drag = drag;
        p.gravityY = gravityY;
        p.mode = mode;
        p.text = text;
        p.font = font;
        p.growth = growth;
        p.lineWidth = lineWidth;
        p.rotation = rotation;
        p.rotationSpeed = rotationSpeed;
        p.vertexCount = Math.max(3, Math.min(6, vertexCount | 0));
        // Randomize per-vertex jitter so debris pieces have irregular shapes
        if (mode === 'polygon') {
          for (let i = 0; i < 6; i++) {
            p.jitters[i] = 0.65 + Math.random() * 0.55;
          }
        }
        return p;
      },

      /** Convenience: spinning debris chunks scattered from a kill. */
      debris({ x, y, count = 5, color = '#888888', accentColor = null, size = 6, spread = 240, lifetime = 0.9 }) {
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = spread * (0.3 + Math.random() * 0.7);
          this.spawn({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 50,   // slight upward bias so pieces "pop"
            lifetime: lifetime * (0.7 + Math.random() * 0.6),
            size: size * (0.6 + Math.random() * 0.8),
            color: accentColor && Math.random() < 0.4 ? accentColor : color,
            glow: 0,
            drag: 0.4,
            gravityY: 180,     // physics-y fall so pieces arc downward
            mode: 'polygon',
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 14,
            vertexCount: 3 + Math.floor(Math.random() * 3),
          });
        }
      },

      /** Convenience: floating score popup ("+150"). Rises, fades, no additive blend. */
      scorePop({ x, y, text, color = '#ffffff' }) {
        return this.spawn({
          x, y,
          vx: 0, vy: -40,          // drift upward
          lifetime: 0.9,
          size: 18,
          color,
          drag: 1,                 // no drag — steady rise
          gravityY: 0,
          mode: 'text',
          text: String(text),
          font: 'bold 18px VT323, monospace',
        });
      },

      /** Convenience: expanding shockwave ring for medium/large explosions. */
      shockwave({ x, y, color = '#ffdd88', startRadius = 8, growth = 320, lifetime = 0.45, lineWidth = 3 }) {
        return this.spawn({
          x, y,
          lifetime,
          size: startRadius,        // starting radius
          color,
          glow: 12,
          drag: 1,
          mode: 'ring',
          growth,                   // pixels/second radius growth
          lineWidth,
        });
      },

      /** Spawn a ring of particles in all directions. */
      burst({ x, y, count = 12, speedMin = 100, speedMax = 220, lifetime = 0.6, size = 4, color = '#ffffff', glow = 6 }) {
        const lifeJitter = lifetime * 0.3;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
          const speed = speedMin + Math.random() * (speedMax - speedMin);
          const life = lifetime + (Math.random() - 0.5) * lifeJitter;
          this.spawn({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            lifetime: life,
            size: size + Math.random() * size * 0.5,
            color, glow,
          });
        }
      },

      /** Directional spray. angle in radians, spread in radians (half-angle). */
      cone({ x, y, angle = 0, spread = 0.6, count = 8, speedMin = 80, speedMax = 200, lifetime = 0.45, size = 3, color = '#ffffff', glow = 4 }) {
        for (let i = 0; i < count; i++) {
          const a = angle + (Math.random() - 0.5) * spread * 2;
          const speed = speedMin + Math.random() * (speedMax - speedMin);
          this.spawn({
            x, y,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            lifetime: lifetime * (0.6 + Math.random() * 0.8),
            size: size + Math.random() * size * 0.5,
            color, glow,
          });
        }
      },

      forEachAlive(fn) { pool.forEachAlive(fn); },
      countAlive()     { return pool.countAlive(); },
      clear()          { pool.clear(); },
    };
  },

  onExitPhase(gs, fromPhase, toPhase) {
    // Clear when leaving gameplay for the menu so we don't carry stale particles back
    if (toPhase === PHASES.MENU) gs.particles.clear();
  },

  update(gs, dt) {
    if (gs.phase === PHASES.PAUSED) return;
    gs.particles.forEachAlive((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravityY * dt;

      // Drag (velocity damping). Frame-rate independent.
      const dragFactor = Math.pow(p.drag, dt);
      p.vx *= dragFactor;
      p.vy *= dragFactor;

      p.age += dt;
      if (p.age >= p.lifetime) {
        gs.particles.pool.release(p);
        return;
      }

      // Size behaviour depends on mode
      if (p.mode === 'ring') {
        // Rings grow outward at `growth` px/sec
        p.size = p.startSize + p.growth * p.age;
      } else if (p.mode === 'text') {
        // Text keeps its font size — size unused for render
      } else if (p.mode === 'polygon') {
        // Debris chunks spin and shrink slowly (they're solid pieces, not sparks)
        p.rotation += p.rotationSpeed * dt;
        const t = p.age / p.lifetime;
        p.size = p.startSize * (1 - t * 0.4);
      } else {
        // Dots shrink linearly with age
        const t = p.age / p.lifetime;
        p.size = p.startSize * (1 - t);
      }
    });
  },

  render(gs, dt) {
    const { ctx } = gs;

    // First pass: additive dots and rings (bloom-friendly)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    gs.particles.forEachAlive((p) => {
      if (p.mode === 'text' || p.mode === 'polygon') return;   // handled in second pass
      const t = p.age / p.lifetime;
      const alpha = (1 - t) * (1 - t);
      const color = resolveColor(gs, p.color);

      if (p.glow > 0) {
        ctx.shadowColor = color;
        ctx.shadowBlur = p.glow;
      } else {
        ctx.shadowBlur = 0;
      }

      if (p.mode === 'ring') {
        ctx.strokeStyle = hexAlpha(color, alpha);
        ctx.lineWidth = p.lineWidth;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 'dot'
        ctx.fillStyle = hexAlpha(color, alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();

    // Second pass: polygons (debris) and text — normal blend for solidity/legibility
    ctx.save();
    gs.particles.forEachAlive((p) => {
      if (p.mode !== 'polygon') return;
      const t = p.age / p.lifetime;
      // Chunks fade slowly for most of life, then quickly at the end
      const alpha = t < 0.75 ? 1 : Math.max(0, 1 - (t - 0.75) / 0.25);
      const color = resolveColor(gs, p.color);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = hexAlpha(color, alpha);
      ctx.beginPath();
      const n = p.vertexCount;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = p.size * (p.jitters[i] || 1);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      // Dark outline for definition
      ctx.strokeStyle = `rgba(0,0,0,${alpha * 0.4})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();

    // Third pass: text particles (readable)
    ctx.save();
    gs.particles.forEachAlive((p) => {
      if (p.mode !== 'text') return;
      const t = p.age / p.lifetime;
      const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      const color = resolveColor(gs, p.color);
      ctx.font = p.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.fillStyle = hexAlpha(color, alpha);
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.restore();
  },
};
