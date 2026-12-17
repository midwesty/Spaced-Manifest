// ============================================================
// Cutscenes System (Step 22b)
// Panel-comic style storytelling using canvas primitives.
// Data-driven from data/cutscenes.json.
//
// API:
//   gs.playCutscene(id, { onComplete })  — start a cutscene
//
// Player controls:
//   Tap/click       → advance to next panel (skip remaining time)
//   Hold 500ms      → skip whole cutscene
//   Escape / Space  → skip whole cutscene
//
// Composition primitives are functions in COMP_PRIMITIVES map.
// Each takes (ctx, elem, t, gs) and draws to canvas.
// ============================================================

import { PHASES, transitionTo } from './engine.js';

const PANEL_TRANSITION_MS = 500;   // fade in/out duration
const HOLD_TO_SKIP_MS = 500;       // press-and-hold time to skip whole cutscene
const HINT_DELAY_MS = 2000;        // delay before showing "TAP TO ADVANCE" hint

export const cutscenesSystem = {
  id: 'cutscenes',
  phases: [PHASES.CUTSCENE],
  priority: 50,

  init(gs) {
    gs.cutscene = {
      def: null,             // current cutscene definition
      panelIndex: 0,
      panelElapsedMs: 0,     // ms elapsed in current panel (post-transition-in)
      transitionMs: 0,       // 0 to PANEL_TRANSITION_MS
      transitionState: 'in', // 'in' | 'main' | 'out'
      onComplete: null,
      pressStartMs: null,    // when pointer/key was first held
      skipRequested: false,
      totalElapsedMs: 0,     // for hint fade-in
    };

    gs.playCutscene = (id, options) => {
      const def = gs.data?.cutscenes?.cutscenes?.[id];
      if (!def) {
        console.warn(`[Cutscenes] Unknown cutscene "${id}"`);
        // Immediately call onComplete so caller doesn't hang
        if (options?.onComplete) options.onComplete();
        return;
      }
      // Mark as seen — unlocks it in the cutscene browser
      try {
        const key = 'poojectile.seen_cutscenes';
        const raw = localStorage.getItem(key);
        const arr = raw ? JSON.parse(raw) : [];
        if (!arr.includes(id)) {
          arr.push(id);
          localStorage.setItem(key, JSON.stringify(arr));
        }
      } catch (e) {}
      gs.cutscene.def = def;
      gs.cutscene.panelIndex = 0;
      gs.cutscene.panelElapsedMs = 0;
      gs.cutscene.transitionMs = 0;
      gs.cutscene.transitionState = 'in';
      gs.cutscene.onComplete = options?.onComplete || null;
      gs.cutscene.pressStartMs = null;
      gs.cutscene.skipRequested = false;
      gs.cutscene.totalElapsedMs = 0;
      transitionTo(gs.engine, PHASES.CUTSCENE);
    };
  },

  update(gs, dt) {
    const cs = gs.cutscene;
    if (!cs.def) {
      finishCutscene(gs);
      return;
    }

    const dtMs = dt * 1000;
    cs.totalElapsedMs += dtMs;

    // ---- Input: pointer / keyboard ----
    const input = gs.input;
    // Tap/click detection — use pointer.justDown flag
    const tapNow = input?.pointer?.justDown || false;
    // Space/Escape/Enter for keyboard skip
    const skipKeyDown = input?.isDown?.('Escape') || input?.isDown?.('Space') ||
                        input?.isDown?.('Enter');

    // Detect hold-to-skip
    const pointerHeld = input?.pointer?.down || false;
    if (pointerHeld || skipKeyDown) {
      if (cs.pressStartMs === null) {
        cs.pressStartMs = cs.totalElapsedMs;
      } else if (cs.totalElapsedMs - cs.pressStartMs >= HOLD_TO_SKIP_MS) {
        cs.skipRequested = true;
      }
    } else {
      // Released — if it was a short tap and we didn't skip, advance
      if (cs.pressStartMs !== null) {
        const heldMs = cs.totalElapsedMs - cs.pressStartMs;
        if (heldMs < HOLD_TO_SKIP_MS && !cs.skipRequested) {
          advancePanel(gs);
        }
        cs.pressStartMs = null;
      }
    }

    if (cs.skipRequested) {
      finishCutscene(gs);
      return;
    }

    // ---- Update panel timing ----
    const panel = cs.def.panels[cs.panelIndex];
    if (!panel) {
      finishCutscene(gs);
      return;
    }

    if (cs.transitionState === 'in') {
      cs.transitionMs += dtMs;
      if (cs.transitionMs >= PANEL_TRANSITION_MS) {
        cs.transitionMs = PANEL_TRANSITION_MS;
        cs.transitionState = 'main';
      }
    } else if (cs.transitionState === 'main') {
      cs.panelElapsedMs += dtMs;
      const durationMs = (panel.duration ?? 3.0) * 1000;
      if (cs.panelElapsedMs >= durationMs) {
        // Auto-advance
        cs.transitionState = 'out';
        cs.transitionMs = PANEL_TRANSITION_MS;
      }
    } else if (cs.transitionState === 'out') {
      cs.transitionMs -= dtMs;
      if (cs.transitionMs <= 0) {
        advanceToNextPanelInternal(gs);
      }
    }
  },

  render(gs, dt) {
    const cs = gs.cutscene;
    if (!cs.def) return;
    const panel = cs.def.panels[cs.panelIndex];
    if (!panel) return;

    const ctx = gs.ctx;
    const w = gs.fieldW, h = gs.fieldH;

    // ---- Background: base color (or transparent to layer over previous) ----
    ctx.save();

    // Panel alpha based on transition state
    let panelAlpha = 1;
    if (cs.transitionState === 'in') {
      panelAlpha = cs.transitionMs / PANEL_TRANSITION_MS;
    } else if (cs.transitionState === 'out') {
      panelAlpha = cs.transitionMs / PANEL_TRANSITION_MS;
    }
    ctx.globalAlpha = panelAlpha;

    // ---- Panel background ----
    renderPanelBackground(ctx, panel, cs, gs);

    // ---- Composition elements ----
    if (panel.composition) {
      for (const elem of panel.composition) {
        renderCompositionElement(ctx, elem, cs, gs);
      }
    }

    // ---- Narration text ----
    if (panel.narration) {
      renderNarration(ctx, panel.narration, cs, gs);
    }

    ctx.restore();

    // ---- UI hints (always visible, not part of transition alpha) ----
    renderCutsceneHUD(ctx, cs, gs);
  },
};

// ============================================================
// Panel advancement
// ============================================================

function advancePanel(gs) {
  const cs = gs.cutscene;
  // Only allow skip during 'main' phase — mid-transition tap = no-op
  if (cs.transitionState === 'main') {
    cs.transitionState = 'out';
    cs.transitionMs = PANEL_TRANSITION_MS;
  }
}

function advanceToNextPanelInternal(gs) {
  const cs = gs.cutscene;
  cs.panelIndex++;
  if (cs.panelIndex >= cs.def.panels.length) {
    finishCutscene(gs);
    return;
  }
  cs.panelElapsedMs = 0;
  cs.transitionMs = 0;
  cs.transitionState = 'in';
}

function finishCutscene(gs) {
  const cs = gs.cutscene;
  const cb = cs.onComplete;
  cs.def = null;
  cs.onComplete = null;
  if (cb) cb();
}

// ============================================================
// Rendering — panel background
// ============================================================

function renderPanelBackground(ctx, panel, cs, gs) {
  const w = gs.fieldW, h = gs.fieldH;
  const bg = panel.background || { type: 'solid', color: '#050308' };
  const t = cs.panelElapsedMs / 1000;

  if (bg.type === 'solid') {
    ctx.fillStyle = bg.color || '#050308';
    ctx.fillRect(0, 0, w, h);
    renderBackgroundExtras(ctx, bg, t, gs);
    return;
  }

  if (bg.type === 'starfield') {
    // Solid backdrop + scrolling stars for a "space" feel
    ctx.fillStyle = bg.color || '#050308';
    ctx.fillRect(0, 0, w, h);
    // Deterministic star field — same seed each panel so it doesn't flicker
    ctx.fillStyle = bg.starColor || '#ffffff';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 37) % w);
      const sy = (((i * 71) % h) + t * (bg.scrollSpeed || 20)) % h;
      const size = (i % 3 === 0) ? 2 : 1;
      // Subtle twinkle
      const twinkleBase = 0.3 + ((i * 13) % 100) / 200;
      const twinkle = twinkleBase + Math.sin(t * 2 + i) * 0.15;
      ctx.globalAlpha = Math.max(0.1, twinkle);
      ctx.fillRect(sx, sy, size, size);
    }
    ctx.globalAlpha = 1;
    renderBackgroundExtras(ctx, bg, t, gs);
    return;
  }

  if (bg.type === 'nebula') {
    // Radial gradient nebula for atmosphere
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, h * 0.8);
    g.addColorStop(0, bg.color || '#1a0530');
    g.addColorStop(0.5, bg.midColor || '#0a0218');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // A few distant stars with twinkle
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 50; i++) {
      const sx = ((i * 41) % w);
      const sy = ((i * 83) % h);
      const twinkle = 0.25 + ((i * 17) % 100) / 300 + Math.sin(t * 1.7 + i * 0.3) * 0.2;
      ctx.globalAlpha = Math.max(0.05, twinkle);
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.globalAlpha = 1;
    renderBackgroundExtras(ctx, bg, t, gs);
    return;
  }

  if (bg.type === 'cold_space') {
    // Deep cold blue-black with faint icy tint
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bg.top || '#020814');
    g.addColorStop(1, bg.bottom || '#050b18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Sparse cold stars — twinkling
    ctx.fillStyle = '#88ccff';
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 43) % w);
      const sy = ((i * 89) % h);
      const twinkle = 0.3 + Math.sin(t * 2.2 + i * 0.5) * 0.2;
      ctx.globalAlpha = Math.max(0.1, twinkle);
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.globalAlpha = 1;
    renderBackgroundExtras(ctx, bg, t, gs);
    return;
  }

  // Fallback
  ctx.fillStyle = '#050308';
  ctx.fillRect(0, 0, w, h);
  renderBackgroundExtras(ctx, bg, t, gs);
}

// ============================================================
// Background extras — universal add-ons any panel can enable via bg fields
// ============================================================

function renderBackgroundExtras(ctx, bg, t, gs) {
  const w = gs.fieldW, h = gs.fieldH;

  // Nebula wisps — slow-drifting colored clouds
  if (bg.nebulaWisps) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wispColor = bg.wispColor || '#5a2088';
    const wispCount = bg.wispCount || 4;
    for (let i = 0; i < wispCount; i++) {
      const seed = i * 137.5;
      const cx = ((seed * 1.7) % w) + Math.sin(t * 0.2 + i) * 30;
      const cy = ((seed * 2.3) % h) + Math.cos(t * 0.15 + i) * 25;
      const r = 80 + (i % 3) * 40;
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, wispColor + '55');   // ~33% alpha
      gr.addColorStop(1, wispColor + '00');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Distant planet — a static circle with atmosphere shading
  if (bg.planet) {
    const p = bg.planet;
    const px = p.x ?? 80;
    const py = p.y ?? 130;
    const psize = p.size ?? 42;
    const pColor = p.color || '#4a5060';
    const pHi = p.highlight || '#88ccff';
    // Atmosphere halo
    if (p.atmosphere !== false) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(px, py, psize * 0.8, px, py, psize * 1.5);
      halo.addColorStop(0, pHi + '44');
      halo.addColorStop(1, pHi + '00');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, psize * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Planet body with terminator shading
    const g = ctx.createRadialGradient(
      px - psize * 0.35, py - psize * 0.35, psize * 0.1,
      px, py, psize
    );
    g.addColorStop(0, pHi);
    g.addColorStop(0.5, pColor);
    g.addColorStop(1, '#0a0810');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, psize, 0, Math.PI * 2);
    ctx.fill();
    // Ring (optional)
    if (p.ring) {
      ctx.strokeStyle = p.ringColor || '#a0a8c0';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, 0.3);
      ctx.beginPath();
      ctx.arc(0, 0, psize * 1.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // Shooting stars — periodic bright streaks across the field
  if (bg.shootingStars) {
    const period = bg.shootingStarPeriod || 2.2;    // one star every N seconds
    // Deterministic: figure out which "shot" we're in and progress within it
    const shotIndex = Math.floor(t / period);
    const localT = (t % period);
    // Each shot animates over first 1.4s of its window
    if (localT < 1.4) {
      // Seed the shot's start position and angle from index
      const seedX = (shotIndex * 47) % w;
      const seedY = (shotIndex * 31) % (h * 0.5);
      const angle = -0.5 + ((shotIndex * 13) % 100) / 100;   // roughly diagonal
      const distance = 400 * localT;
      const sx = seedX + Math.cos(angle) * distance;
      const sy = seedY + Math.sin(angle) * distance + distance * 0.6;
      // Fade in/out
      const fade = localT < 0.15
        ? localT / 0.15
        : Math.max(0, 1 - (localT - 0.15) / 1.25);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade;
      // Trail (thin line back toward start)
      const tailLen = 60;
      const tx = sx - Math.cos(angle) * tailLen;
      const ty = sy - (Math.sin(angle) + 0.6) * tailLen;
      const grad = ctx.createLinearGradient(tx, ty, sx, sy);
      grad.addColorStop(0, 'rgba(200, 220, 255, 0)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.9)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      // Bright head
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Aurora sweep — slow curve of colored light near top of sky
  if (bg.aurora) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auroraColor = bg.auroraColor || '#4488cc';
    const bandCount = 3;
    for (let b = 0; b < bandCount; b++) {
      const yOff = h * (0.15 + b * 0.08) + Math.sin(t * 0.5 + b) * 8;
      const grad = ctx.createLinearGradient(0, yOff - 40, 0, yOff + 40);
      grad.addColorStop(0, auroraColor + '00');
      grad.addColorStop(0.5, auroraColor + '55');
      grad.addColorStop(1, auroraColor + '00');
      ctx.fillStyle = grad;
      // Wavy band across the width
      ctx.beginPath();
      ctx.moveTo(0, yOff);
      for (let x = 0; x <= w; x += 20) {
        const wy = yOff + Math.sin((x / w) * Math.PI * 2 + t * 0.6 + b * 0.5) * 18;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(w, yOff + 60);
      ctx.lineTo(0, yOff + 60);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// ============================================================
// Composition primitives
// ============================================================

function renderCompositionElement(ctx, elem, cs, gs) {
  const fn = COMP_PRIMITIVES[elem.type];
  if (!fn) return;
  const t = cs.panelElapsedMs / 1000;
  fn(ctx, elem, t, gs);
}

const COMP_PRIMITIVES = {
  // ---- Corporate cruiser — side view (Sanitas Prime) ----
  cruiser_side(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.5;
    const scale = e.scale ?? 1.0;
    const vx = e.vx ?? 0;   // horizontal drift over time
    const vy = e.vy ?? 0;   // vertical drift over time

    ctx.save();
    ctx.translate(x + vx * t, y + vy * t);
    ctx.scale(scale, scale);

    // Main hull — long rectangle with pointed nose
    ctx.fillStyle = '#4a5060';
    ctx.strokeStyle = '#1a1e28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-140, -22);
    ctx.lineTo(100, -22);
    ctx.lineTo(150, 0);           // pointed nose
    ctx.lineTo(100, 22);
    ctx.lineTo(-140, 22);
    ctx.lineTo(-155, 8);          // tail
    ctx.lineTo(-155, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bridge / command tower
    ctx.fillStyle = '#5a6274';
    ctx.fillRect(20, -38, 44, 18);
    ctx.strokeRect(20, -38, 44, 18);

    // Engine glow at rear
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowSize = 12 + Math.sin(t * 4) * 2;
    const grad = ctx.createRadialGradient(-155, 0, 2, -155, 0, glowSize + 20);
    grad.addColorStop(0, 'rgba(120, 200, 255, 0.9)');
    grad.addColorStop(1, 'rgba(120, 200, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(-160, 0, glowSize + 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Windows — thin yellow strip
    ctx.fillStyle = '#f8dc60';
    for (let wx = -110; wx < 90; wx += 14) {
      ctx.fillRect(wx, -5, 6, 3);
    }

    // Corporate insignia — a small dark hex on the side
    ctx.fillStyle = '#1a1e28';
    ctx.beginPath();
    ctx.arc(-40, -8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8a04a';
    ctx.font = 'bold 8px VT323, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SA', -40, -8);

    ctx.restore();
  },

  // ---- Waste hatch — a rectangle opening on the ship, animates open ----
  hatch_open(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.5;
    // Openness animates from 0 to 1 over first 0.8s, holds
    const openness = Math.min(1, t / 0.8);

    ctx.save();
    ctx.translate(x, y);

    // Dark opening
    ctx.fillStyle = '#000000';
    ctx.fillRect(-16, 0, 32, 8);

    // Hatch panels sliding outward
    ctx.fillStyle = '#3a4050';
    ctx.strokeStyle = '#1a1e28';
    ctx.lineWidth = 1;
    const slide = openness * 12;
    ctx.fillRect(-20 - slide, 0, 16, 8);
    ctx.strokeRect(-20 - slide, 0, 16, 8);
    ctx.fillRect(4 + slide, 0, 16, 8);
    ctx.strokeRect(4 + slide, 0, 16, 8);

    ctx.restore();
  },

  // ---- Stream of ejected pieces (small brown blobs falling away) ----
  ejected_stream(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.5;
    const angle = e.angle ?? Math.PI * 0.5;   // direction of stream (default: down)
    const startAfter = e.startAfter ?? 0.5;
    if (t < startAfter) { return; }
    const streamT = t - startAfter;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#8a5a3a';
    ctx.strokeStyle = '#4a2818';
    ctx.lineWidth = 1;

    // 8 pieces at staggered distances
    for (let i = 0; i < 8; i++) {
      const stagger = i * 0.15;
      const localT = streamT - stagger;
      if (localT < 0) continue;
      const dist = localT * 80;
      const spread = ((i * 7) % 5) - 2;   // small lateral spread
      const size = 3 + (i % 3);
      const alpha = Math.max(0, 1 - localT / 3.5);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(spread, dist, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  },

  // ---- Our protagonist — brown blob with eyes ----
  poop_hero(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.5;
    const scale = e.scale ?? 1.0;
    const eyeColor = e.eyeColor ?? '#88ccff';   // 'angry' → red
    const eyeGlow = e.eyeGlow ?? true;
    // Optional drift
    const vx = e.vx ?? 0;
    const vy = e.vy ?? 0;
    // Slight bob for life
    const bob = Math.sin(t * 1.3) * 2 * scale;

    ctx.save();
    ctx.translate(x + vx * t, y + vy * t + bob);
    ctx.scale(scale, scale);

    // Body — brown irregular blob (deterministic lumpy shape)
    ctx.fillStyle = '#8a5a3a';
    ctx.strokeStyle = '#3a2818';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const lobes = 10;
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const r = 24 + Math.sin(a * 3 + 0.7) * 3 + Math.cos(a * 2) * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Highlight (top-left)
    ctx.fillStyle = '#a87548';
    ctx.beginPath();
    ctx.arc(-8, -8, 8, 0, Math.PI * 2);
    ctx.fill();

    // Eyes — two circles
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, -2, 5, 0, Math.PI * 2);
    ctx.arc(7, -2, 5, 0, Math.PI * 2);
    ctx.fill();

    // Pupils
    if (eyeGlow) {
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(-6, -2, 3, 0, Math.PI * 2);
    ctx.arc(7, -2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Optional angry brow lines
    if (e.angry) {
      ctx.strokeStyle = '#2a1408';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, -8);
      ctx.lineTo(-2, -5);
      ctx.moveTo(11, -8);
      ctx.lineTo(2, -5);
      ctx.stroke();
    }

    ctx.restore();
  },

  // ---- Large text overlay (title cards, sub-narration) ----
  text_large(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.4;
    const text = e.text ?? '';
    const size = e.size ?? 48;
    const color = e.color ?? '#ffffff';
    const font = e.font ?? `bold ${size}px VT323, monospace`;
    const glowColor = e.glowColor ?? color;
    const glow = e.glow ?? 12;
    const fadeIn = e.fadeIn ?? 0.3;
    // Fade in
    const alpha = fadeIn > 0 ? Math.min(1, t / fadeIn) : 1;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glow;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  },

  // ---- Subtitle text under main title ----
  text_small(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.5;
    const text = e.text ?? '';
    const size = e.size ?? 18;
    const color = e.color ?? '#a0a0b0';
    const fadeIn = e.fadeIn ?? 0.5;
    const alpha = fadeIn > 0 ? Math.min(1, t / fadeIn) : 1;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = `${size}px VT323, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  },

  // ---- Radial pulse (for emotion / drama emphasis) ----
  pulse(ctx, e, t, gs) {
    const x = e.x ?? gs.fieldW * 0.5;
    const y = e.y ?? gs.fieldH * 0.5;
    const color = e.color ?? '#ff3355';
    const period = e.period ?? 1.5;
    const maxRadius = e.maxRadius ?? 180;
    // Progress through pulse (0 to 1, repeating)
    const p = (t / period) % 1;
    const radius = maxRadius * p;
    const alpha = (1 - p) * 0.6;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  // ---- Ascending motes (freed spirits) — small bright particles drifting upward ----
  ascending_motes(ctx, e, t, gs) {
    const cx = e.x ?? gs.fieldW * 0.5;
    const cy = e.y ?? gs.fieldH * 0.5;
    const color = e.color ?? '#c8e8ff';
    const count = e.count ?? 30;
    const spread = e.spread ?? 180;
    const riseSpeed = e.riseSpeed ?? 40;
    const cycleTime = e.cycleTime ?? 4.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = color;

    for (let i = 0; i < count; i++) {
      // Each mote has its own phase offset for staggered spawning
      const phase = ((i / count) + t / cycleTime) % 1;
      // Horizontal position deterministic per mote index
      const xOff = ((i * 37) % 100) / 100 - 0.5;
      // Slight side-to-side wobble as it rises
      const wobble = Math.sin(t * 1.5 + i) * 6;
      const x = cx + xOff * spread + wobble;
      // Rise from cy upward, wrap when off screen
      const y = cy - phase * (cy + 100) + 60;
      // Fade at edges of life
      const alpha = phase < 0.15
        ? phase / 0.15
        : Math.max(0, 1 - (phase - 0.85) / 0.15);
      ctx.globalAlpha = alpha * 0.85;
      const size = 2 + (i % 3);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  // ---- Scrolling credits — vertical text scroll over panel duration ----
  credits_scroll(ctx, e, t, gs) {
    const lines = e.lines || [];
    const duration = e.duration ?? 20;
    const lineHeight = e.lineHeight ?? 26;
    const color = e.color ?? '#e8e0d0';
    const highlightColor = e.highlightColor ?? '#ffd766';
    const w = gs.fieldW;
    const h = gs.fieldH;

    // Total content height (all lines stacked)
    const totalHeight = lines.length * lineHeight;
    // Progress: start with content bottom-off-screen, scroll up so
    // content top is off top by the end
    const progress = t / duration;
    // Start Y = below screen (h). End Y = -(totalHeight)
    const startY = h + 40;
    const endY = -totalHeight - 40;
    const currentY = startY + (endY - startY) * progress;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const y = currentY + i * lineHeight;
      // Only draw if line is on-screen
      if (y < -30 || y > h + 30) continue;
      // Fade at very top/bottom of screen for smooth entry/exit
      let alpha = 1;
      const fadeZone = 40;
      if (y < fadeZone) alpha = Math.max(0, y / fadeZone);
      if (y > h - fadeZone) alpha = Math.max(0, (h - y) / fadeZone);
      ctx.globalAlpha = alpha;

      // Highlight larger lines (empty check + all-caps single-word titles)
      const isTitle = line === line.toUpperCase() && line.length > 3 && line.length < 20 && /^[A-Z ]+$/.test(line);
      if (isTitle) {
        ctx.font = 'bold 28px VT323, monospace';
        ctx.fillStyle = highlightColor;
        ctx.shadowColor = highlightColor;
        ctx.shadowBlur = 8;
      } else {
        ctx.font = '18px VT323, monospace';
        ctx.fillStyle = color;
        ctx.shadowBlur = 0;
      }
      ctx.fillText(line, w * 0.5, y);
    }
    ctx.restore();
  },
};

// ============================================================
// Narration text — bottom or top text block
// ============================================================

function renderNarration(ctx, narr, cs, gs) {
  const w = gs.fieldW, h = gs.fieldH;
  const text = narr.text || '';
  const position = narr.position || 'bottom';
  const delayIn = narr.delayIn ?? 0.3;

  const t = cs.panelElapsedMs / 1000;
  if (t < delayIn) return;
  const localT = t - delayIn;

  // Fade in over 0.4s
  const alpha = Math.min(1, localT / 0.4);

  // Wrap text to fit width
  ctx.font = '18px VT323, monospace';
  const maxLineWidth = w * 0.82;
  const lines = wrapText(ctx, text, maxLineWidth);
  const lineH = 24;
  const totalH = lines.length * lineH;

  // Position — bottom or top
  const boxPad = 16;
  const boxW = w * 0.88;
  const boxX = (w - boxW) / 2;
  let boxY;
  if (position === 'top') {
    boxY = h * 0.06;
  } else {
    boxY = h - h * 0.06 - totalH - boxPad * 2;
  }
  const boxH = totalH + boxPad * 2;

  // Dark backing box
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = 'rgba(200, 200, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  // Text
  ctx.fillStyle = '#e8e0d0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], w / 2, boxY + boxPad + i * lineH);
  }
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ============================================================
// HUD — advance/skip hints, panel indicator
// ============================================================

function renderCutsceneHUD(ctx, cs, gs) {
  const w = gs.fieldW, h = gs.fieldH;

  // Panel indicator — small in top-right
  ctx.save();
  ctx.font = '12px VT323, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(180, 180, 200, 0.55)';
  ctx.fillText(
    `${cs.panelIndex + 1} / ${cs.def.panels.length}`,
    w - 12, 12
  );
  ctx.restore();

  // Hints appear after a couple seconds without input
  if (cs.totalElapsedMs > HINT_DELAY_MS) {
    const hintAlpha = Math.min(0.7,
      (cs.totalElapsedMs - HINT_DELAY_MS) / 800 * 0.7);
    ctx.save();
    ctx.globalAlpha = hintAlpha;
    ctx.font = '11px VT323, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(200, 200, 220, 1)';
    ctx.fillText('TAP TO ADVANCE  \u00B7  HOLD TO SKIP', w / 2, h - 8);
    ctx.restore();
  }

  // Hold-to-skip progress bar
  if (cs.pressStartMs !== null) {
    const heldMs = cs.totalElapsedMs - cs.pressStartMs;
    if (heldMs > 150) {   // only show after slight hold, so quick taps don't flicker
      const p = Math.min(1, heldMs / HOLD_TO_SKIP_MS);
      const barW = 120;
      const barH = 4;
      const bx = (w - barW) / 2;
      const by = h * 0.5;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = '#ff9955';
      ctx.fillRect(bx, by, barW * p, barH);
      ctx.font = '10px VT323, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('SKIPPING...', w / 2, by - 8);
      ctx.restore();
    }
  }
}
