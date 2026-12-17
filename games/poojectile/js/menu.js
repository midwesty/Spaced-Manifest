// ============================================================
// POOJECTILE — menu.js
//
// Menu phase system. Renders the in-canvas main menu and
// handles navigation (keyboard + pointer). This is the first
// "content" system using the registration pattern — future
// modules (player, enemies, etc.) follow the same shape.
//
// Menu items are declared in MENU_ITEMS. Each item has an
// action() that runs on select. Adding a new option = adding
// a new entry here; the renderer auto-spaces them.
// ============================================================

import { PHASES, transitionTo } from './engine.js';
import { getTopFor } from './highScores.js';

const ADMIN_PASSWORD = 'noodle77';
const START_LEVELS   = ['level1', 'level2', 'level3', 'level4', 'level5', 'level6', 'level7', 'level8', 'level9', 'level10'];
const START_WEAPONS  = ['basic', 'scatter', 'rapid', 'plasma'];
const START_LIVES    = [3, 5, 9];

// Persistent progress + settings storage keys
const KEY_HIGHEST_LEVEL   = 'poojectile.highest_level_completed';
const KEY_SEEN_CUTSCENES  = 'poojectile.seen_cutscenes';
const KEY_DRAG_PRESET     = 'poojectile.drag_offset_preset';
const KEY_SFX_ENABLED     = 'poojectile.sfx_enabled';
const KEY_MUSIC_ENABLED   = 'poojectile.music_enabled';

// Drag offset presets — mobile thumb clearance
const DRAG_OFFSET_PRESETS = [
  { id: 'off',      label: 'OFF',      value: 0    },
  { id: 'small',    label: 'SMALL',    value: -40  },
  { id: 'standard', label: 'STANDARD', value: -70  },
  { id: 'large',    label: 'LARGE',    value: -100 },
  { id: 'xlarge',   label: 'EXTRA LARGE', value: -130 },
];

// --- Progress tracking ---
export function getHighestLevelCompleted() {
  try {
    const raw = localStorage.getItem(KEY_HIGHEST_LEVEL);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch (e) { return 0; }
}
export function setHighestLevelCompleted(n) {
  try { localStorage.setItem(KEY_HIGHEST_LEVEL, String(n)); } catch (e) {}
}
export function markLevelCompleted(levelId) {
  // levelId like "level3" — extract number
  const m = /^level(\d+)$/.exec(levelId || '');
  if (!m) return;
  const n = parseInt(m[1], 10);
  const cur = getHighestLevelCompleted();
  if (n > cur) setHighestLevelCompleted(n);
}

// --- Seen cutscenes ---
export function getSeenCutscenes() {
  try {
    const raw = localStorage.getItem(KEY_SEEN_CUTSCENES);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch (e) { return new Set(); }
}
export function markCutsceneSeen(id) {
  try {
    const set = getSeenCutscenes();
    if (set.has(id)) return;
    set.add(id);
    localStorage.setItem(KEY_SEEN_CUTSCENES, JSON.stringify([...set]));
  } catch (e) {}
}

// --- Settings storage ---
function loadSettings(gs) {
  try {
    // Drag preset
    const preset = localStorage.getItem(KEY_DRAG_PRESET) || 'standard';
    const p = DRAG_OFFSET_PRESETS.find(x => x.id === preset) || DRAG_OFFSET_PRESETS[2];
    if (gs.config?.input) gs.config.input.mobileDragOffsetY = p.value;

    // SFX / music toggles
    const sfxOn = localStorage.getItem(KEY_SFX_ENABLED);
    const musicOn = localStorage.getItem(KEY_MUSIC_ENABLED);
    // These are stored as '0' or '1'. Default to enabled if never set.
    gs._sfxEnabled = sfxOn === null ? true : sfxOn === '1';
    gs._musicEnabled = musicOn === null ? true : musicOn === '1';
    if (gs.audio?.setSfxVolume) {
      gs.audio.setSfxVolume(gs._sfxEnabled ? (gs.config.audio.sfxVolume ?? 0.8) : 0);
    }
    if (gs.audio?.setMusicVolume) {
      gs.audio.setMusicVolume(gs._musicEnabled ? (gs.config.audio.musicVolume ?? 0.5) : 0);
    }
  } catch (e) {}
}

// Called from main.js at startup so preferences apply from first frame
export function loadSettingsInto(gs) { loadSettings(gs); }

function levelLabel(id) {
  const map = { level1: 'LEVEL 1', level2: 'LEVEL 2', level3: 'LEVEL 3', level4: 'LEVEL 4', level5: 'LEVEL 5', level6: 'LEVEL 6', level7: 'LEVEL 7', level8: 'LEVEL 8', level9: 'LEVEL 9', level10: 'LEVEL 10' };
  return map[id] || id.toUpperCase();
}

function levelSubtitle(gs, id) {
  const def = gs.levels?.list?.find?.(d => d.id === id);
  return def?.displayName || '';
}

const MENU_ITEMS = [
  {
    id: 'start',
    label: () => 'START NEW GAME',
    action: (gs) => {
      // Admin start-at-level override (only if admin unlocked)
      const startId = gs.admin?.unlocked ? (gs.admin.startLevel || 'level1') : 'level1';

      // Actual game launch — after any cutscene chain
      const launchGame = () => {
        gs._pendingFreshRun = true;
        if (startId !== 'level1' && gs.levels?.startAt) {
          gs.levels.startAt(startId);
        } else {
          gs.levels?.startFirst();
        }
        // Play level's preCutscene if defined, then PREGAME
        const startDef = gs.levels?.list?.find?.((d) => d.id === startId);
        const goToPregame = () => transitionTo(gs.engine, PHASES.PREGAME);
        if (startDef?.preCutscene && gs.playCutscene) {
          gs.playCutscene(startDef.preCutscene, { onComplete: goToPregame });
        } else {
          goToPregame();
        }
      };

      // First-time play → intro cutscene, then launch game
      const seenIntroKey = 'poojectile.seen_intro';
      let seenIntro = false;
      try { seenIntro = localStorage.getItem(seenIntroKey) === '1'; } catch (e) {}
      if (!seenIntro && gs.playCutscene) {
        try { localStorage.setItem(seenIntroKey, '1'); } catch (e) {}
        gs.playCutscene('intro', { onComplete: launchGame });
      } else {
        launchGame();
      }
    },
  },
  {
    id: 'levelSelect',
    label: () => 'LEVEL SELECT',
    // Only visible after L1 completed (see currentItems filter below)
    condition: () => getHighestLevelCompleted() >= 1,
    action: (gs) => { gs._menu.mode = 'levelSelect'; gs._menu.cursor = 0; },
  },
  {
    id: 'settings',
    label: () => 'SETTINGS',
    action: (gs) => { gs._menu.mode = 'settings'; gs._menu.cursor = 0; },
  },
  {
    id: 'cutscenes',
    label: () => 'CUTSCENES',
    action: (gs) => { gs._menu.mode = 'cutscenes'; gs._menu.cursor = 0; },
  },
  {
    id: 'admin',
    label: (gs) => gs.admin?.unlocked ? 'ADMIN PANEL' : 'ADMIN',
    action: (gs) => {
      if (gs.admin?.unlocked) {
        gs._menu.mode = 'admin';
        gs._menu.cursor = 0;
      } else {
        promptAdminPassword(gs);
      }
    },
  },
  {
    id: 'exit',
    label: () => 'EXIT TO LOBBY',
    action: (gs) => gs.close('menu-exit'),
  },
];

// Settings submenu
const SETTINGS_ITEMS = [
  {
    id: 'difficulty',
    label: (gs) => `DIFFICULTY: ${gs.difficulty.toUpperCase()}`,
    action: (gs) => {
      const order = ['easy', 'normal', 'hard'];
      const idx = order.indexOf(gs.difficulty);
      gs.difficulty = order[(idx + 1) % order.length];
      try {
        const key = gs.config.storage.settingsKey;
        const raw = localStorage.getItem(key);
        const obj = raw ? JSON.parse(raw) : {};
        obj.difficulty = gs.difficulty;
        localStorage.setItem(key, JSON.stringify(obj));
      } catch (err) {}
    },
  },
  {
    id: 'sfx',
    label: (gs) => `SOUND EFFECTS: ${gs._sfxEnabled ? 'ON' : 'OFF'}`,
    action: (gs) => {
      gs._sfxEnabled = !gs._sfxEnabled;
      try { localStorage.setItem(KEY_SFX_ENABLED, gs._sfxEnabled ? '1' : '0'); } catch (e) {}
      if (gs.audio?.setSfxVolume) {
        gs.audio.setSfxVolume(gs._sfxEnabled ? (gs.config.audio.sfxVolume ?? 0.8) : 0);
      }
    },
  },
  {
    id: 'music',
    label: (gs) => `MUSIC: ${gs._musicEnabled ? 'ON' : 'OFF'}`,
    action: (gs) => {
      gs._musicEnabled = !gs._musicEnabled;
      try { localStorage.setItem(KEY_MUSIC_ENABLED, gs._musicEnabled ? '1' : '0'); } catch (e) {}
      if (gs.audio?.setMusicVolume) {
        gs.audio.setMusicVolume(gs._musicEnabled ? (gs.config.audio.musicVolume ?? 0.5) : 0);
      }
    },
  },
  {
    id: 'dragOffset',
    label: (gs) => {
      const cur = gs.config?.input?.mobileDragOffsetY ?? -70;
      const p = DRAG_OFFSET_PRESETS.find(x => x.value === cur) || DRAG_OFFSET_PRESETS[2];
      return `THUMB CLEARANCE: ${p.label}`;
    },
    action: (gs) => {
      const cur = gs.config?.input?.mobileDragOffsetY ?? -70;
      let idx = DRAG_OFFSET_PRESETS.findIndex(x => x.value === cur);
      if (idx < 0) idx = 2;
      const next = DRAG_OFFSET_PRESETS[(idx + 1) % DRAG_OFFSET_PRESETS.length];
      if (gs.config?.input) gs.config.input.mobileDragOffsetY = next.value;
      try { localStorage.setItem(KEY_DRAG_PRESET, next.id); } catch (e) {}
    },
  },
  {
    id: 'resetProgress',
    label: (gs) => gs._menu.confirmReset ? 'TAP AGAIN TO CONFIRM' : 'RESET PROGRESS',
    action: (gs) => {
      if (!gs._menu.confirmReset) {
        gs._menu.confirmReset = true;
        // Auto-clear confirm state after a short window (handled in update tick)
        gs._menu.confirmResetAt = performance.now();
        return;
      }
      // Confirmed — clear all progress-related storage
      try {
        localStorage.removeItem(KEY_HIGHEST_LEVEL);
        localStorage.removeItem(KEY_SEEN_CUTSCENES);
        localStorage.removeItem('poojectile.seen_intro');
      } catch (e) {}
      gs._menu.confirmReset = false;
      gs._menu.resetJustCleared = performance.now();
    },
  },
  {
    id: 'back',
    label: () => 'BACK',
    action: (gs) => { gs._menu.mode = 'main'; gs._menu.cursor = 0; gs._menu.confirmReset = false; },
  },
];

// ---- Dynamic level select items (rebuilt each frame based on unlock state) ----
function buildLevelSelectItems(gs) {
  const highest = getHighestLevelCompleted();
  const items = [];
  for (let n = 1; n <= 10; n++) {
    const id = 'level' + n;
    // Level N is unlocked if you have completed level N-1 (or N === 1)
    const unlocked = n === 1 || (n - 1) <= highest;
    const name = levelSubtitle(gs, id);
    const label = unlocked
      ? `LEVEL ${n} \u2014 ${name || '?'}`
      : `LEVEL ${n} \u2014 [locked]`;
    items.push({
      id,
      label: () => label,
      locked: !unlocked,
      action: unlocked ? ((gs) => launchLevel(gs, id)) : (() => {}),
    });
  }
  items.push({ id: 'back', label: () => 'BACK',
               action: (gs) => { gs._menu.mode = 'main'; gs._menu.cursor = 0; } });
  return items;
}

function launchLevel(gs, levelId) {
  gs._pendingFreshRun = true;
  if (gs.levels?.startAt) gs.levels.startAt(levelId);
  const startDef = gs.levels?.list?.find?.((d) => d.id === levelId);
  const goToPregame = () => transitionTo(gs.engine, PHASES.PREGAME);
  if (startDef?.preCutscene && gs.playCutscene) {
    gs.playCutscene(startDef.preCutscene, { onComplete: goToPregame });
  } else {
    goToPregame();
  }
}

// ---- Dynamic cutscene browser items ----
const CUTSCENE_ORDER = [
  { id: 'intro',           label: 'INTRO' },
  { id: 'pre_level1',      label: 'PRE LEVEL 1' },
  { id: 'pre_level2',      label: 'PRE LEVEL 2' },
  { id: 'pre_level3',      label: 'PRE LEVEL 3' },
  { id: 'pre_level4',      label: 'PRE LEVEL 4' },
  { id: 'pre_level5',      label: 'PRE LEVEL 5' },
  { id: 'pre_level6',      label: 'PRE LEVEL 6' },
  { id: 'pre_level7',      label: 'PRE LEVEL 7' },
  { id: 'pre_level8',      label: 'PRE LEVEL 8' },
  { id: 'pre_level9',      label: 'PRE LEVEL 9' },
  { id: 'pre_level10',     label: 'PRE LEVEL 10' },
  { id: 'frozen_reveal',   label: 'FROZEN REVEAL' },
  { id: 'ending',          label: 'ENDING' },
  { id: 'credits',         label: 'CREDITS' },
];

function buildCutsceneItems(gs) {
  const seen = getSeenCutscenes();
  const items = CUTSCENE_ORDER.map((cs) => {
    const unlocked = seen.has(cs.id);
    return {
      id: cs.id,
      label: () => unlocked ? cs.label : `${cs.label} \u2014 [locked]`,
      locked: !unlocked,
      action: unlocked ? ((gs) => {
        gs.playCutscene(cs.id, {
          onComplete: () => transitionTo(gs.engine, PHASES.MENU),
        });
      }) : (() => {}),
    };
  });
  items.push({ id: 'back', label: () => 'BACK',
               action: (gs) => { gs._menu.mode = 'main'; gs._menu.cursor = 0; } });
  return items;
}

// Admin submenu — only reachable when gs.admin.unlocked === true
const ADMIN_ITEMS = [
  {
    id: 'godmode',
    label: (gs) => `GOD MODE: ${gs.admin.godMode ? 'ON' : 'OFF'}`,
    action: (gs) => { gs.admin.godMode = !gs.admin.godMode; saveAdmin(gs); },
  },
  {
    id: 'startLevel',
    label: (gs) => `START LEVEL: ${levelLabel(gs.admin.startLevel)}`,
    action: (gs) => {
      const i = START_LEVELS.indexOf(gs.admin.startLevel);
      gs.admin.startLevel = START_LEVELS[(i + 1) % START_LEVELS.length];
      saveAdmin(gs);
    },
  },
  {
    id: 'startWeapon',
    label: (gs) => `START WEAPON: ${gs.admin.startWeapon.toUpperCase()}`,
    action: (gs) => {
      const i = START_WEAPONS.indexOf(gs.admin.startWeapon);
      gs.admin.startWeapon = START_WEAPONS[(i + 1) % START_WEAPONS.length];
      saveAdmin(gs);
    },
  },
  {
    id: 'startLives',
    label: (gs) => `START LIVES: ${gs.admin.startLives}`,
    action: (gs) => {
      const i = START_LIVES.indexOf(gs.admin.startLives);
      gs.admin.startLives = START_LIVES[(i + 1) % START_LIVES.length];
      saveAdmin(gs);
    },
  },
  {
    id: 'showFPS',
    label: (gs) => `SHOW FPS: ${gs.config.debug.showFPS ? 'ON' : 'OFF'}`,
    action: (gs) => { gs.config.debug.showFPS = !gs.config.debug.showFPS; },
  },
  {
    id: 'showHitboxes',
    label: (gs) => `SHOW HITBOXES: ${gs.config.debug.showHitboxes ? 'ON' : 'OFF'}`,
    action: (gs) => { gs.config.debug.showHitboxes = !gs.config.debug.showHitboxes; },
  },
  {
    id: 'launch',
    label: () => '>>> START WITH THESE SETTINGS',
    action: (gs) => {
      const startId = gs.admin.startLevel || 'level1';
      gs._pendingFreshRun = true;
      if (startId !== 'level1' && gs.levels?.startAt) {
        gs.levels.startAt(startId);
      } else {
        gs.levels?.startFirst();
      }
      transitionTo(gs.engine, PHASES.PREGAME);
    },
  },
  {
    id: 'back',
    label: () => 'BACK',
    action: (gs) => { gs._menu.mode = 'main'; gs._menu.cursor = 0; },
  },
];

function currentItems(gs) {
  switch (gs._menu.mode) {
    case 'admin':       return ADMIN_ITEMS;
    case 'settings':    return SETTINGS_ITEMS;
    case 'levelSelect': return buildLevelSelectItems(gs);
    case 'cutscenes':   return buildCutsceneItems(gs);
    default: {
      // Filter main items by any condition() they define
      return MENU_ITEMS.filter(item => !item.condition || item.condition(gs));
    }
  }
}

function promptAdminPassword(gs) {
  // Native prompt() is blocked in sandboxed iframes (artifact viewer,
  // some embedded contexts). DOM overlay works everywhere and gives us
  // a proper mobile OS keyboard.
  if (document.getElementById('pj-admin-pw')) return;   // already open

  const backdrop = document.createElement('div');
  backdrop.id = 'pj-admin-pw';
  backdrop.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:100000',
    'display:flex', 'align-items:center', 'justify-content:center',
    'background:rgba(0,0,0,0.75)', 'font-family:VT323,monospace',
  ].join(';');

  const box = document.createElement('div');
  box.style.cssText = [
    'background:#0a0a0f', 'border:2px solid #ff9955',
    'padding:24px 28px', 'min-width:260px', 'max-width:90vw',
    'box-shadow:0 0 24px rgba(255,153,85,0.5)',
    'text-align:center', 'color:#e8e0d0',
  ].join(';');

  const title = document.createElement('div');
  title.textContent = 'ADMIN PASSWORD';
  title.style.cssText = 'color:#ff9955;font-size:20px;letter-spacing:3px;margin-bottom:16px;text-shadow:0 0 6px #ff6633;';
  box.appendChild(title);

  const input = document.createElement('input');
  input.type = 'password';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.style.cssText = [
    'width:100%', 'box-sizing:border-box', 'padding:10px 12px',
    'background:#050307', 'border:1px solid #7fff5c', 'outline:none',
    'color:#7fff5c', 'font-family:VT323,monospace', 'font-size:20px',
    'letter-spacing:4px', 'text-align:center',
  ].join(';');
  box.appendChild(input);

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:10px;margin-top:16px;justify-content:center;';
  const okBtn = mkBtn('OK', '#7fff5c');
  const cancelBtn = mkBtn('CANCEL', '#888');
  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(okBtn);
  box.appendChild(btnRow);

  backdrop.appendChild(box);
  document.body.appendChild(backdrop);

  // Focus after append (mobile OS keyboard will pop)
  setTimeout(() => input.focus(), 30);

  const cleanup = () => {
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
  };

  const submit = () => {
    const entered = input.value;
    cleanup();
    if (entered === ADMIN_PASSWORD) {
      gs.admin.unlocked = true;
      saveAdmin(gs);
      gs._menu.mode = 'admin';
      gs._menu.cursor = 0;
      gs.audio?.play('pickup');
    } else {
      gs.audio?.play('damage');
    }
  };

  okBtn.addEventListener('click', submit);
  cancelBtn.addEventListener('click', cleanup);

  // CRITICAL: game input system listens on window for keydown/keyup and
  // preventDefaults on movement keys (WASD, etc). Without stopping propagation
  // here, S/A/W/D/Space etc. never reach the input field.
  const stopKey = (ev) => { ev.stopPropagation(); };
  input.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter')  { ev.preventDefault(); submit(); }
    if (ev.key === 'Escape') { ev.preventDefault(); cleanup(); }
  });
  input.addEventListener('keyup',    stopKey);
  input.addEventListener('keypress', stopKey);

  // Tap outside cancels
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) cleanup();
  });
}

function mkBtn(text, color) {
  const b = document.createElement('button');
  b.textContent = text;
  b.style.cssText = [
    'padding:8px 20px', 'font-family:VT323,monospace', 'font-size:16px',
    `background:transparent`, `border:1px solid ${color}`, `color:${color}`,
    'letter-spacing:2px', 'cursor:pointer', 'touch-action:manipulation',
  ].join(';');
  return b;
}

function saveAdmin(gs) {
  try {
    const key = (gs.config.storage.adminKey) || 'poojectile.admin';
    localStorage.setItem(key, JSON.stringify(gs.admin));
  } catch (err) {}
}

/** Called from main.js during boot to load persisted admin state. */
export function loadAdminState(gs) {
  const defaults = {
    unlocked: false,
    godMode: false,
    startLevel: 'level1',
    startWeapon: 'basic',
    startLives: 3,
  };
  try {
    const key = (gs.config.storage.adminKey) || 'poojectile.admin';
    const raw = localStorage.getItem(key);
    if (raw) {
      const obj = JSON.parse(raw);
      gs.admin = Object.assign(defaults, obj);
      return;
    }
  } catch (err) {}
  gs.admin = defaults;
}

// Layout constants — relative to playfield height (0..1)
const TITLE_Y           = 0.18;
const MENU_START_Y      = 0.50;
const MENU_ITEM_SPACING = 0.08;
const MENU_HIT_PADDING  = 12;

export const menuSystem = {
  id: 'menu',
  priority: 100,
  phases: [PHASES.MENU],

  onEnterPhase(gs, fromPhase) {
    // Catch-all: ensure no gameplay/boss music lingers on the menu
    gs.audio?.music.stop();

    // Preserve mode if already set (returning from a submenu that switched mode);
    // otherwise default to main.
    const prevMode = gs._menu?.mode;
    gs._menu = {
      cursor: 0,
      hoverIndex: -1,
      lastInputWasPointer: false,
      mode: prevMode || 'main',
    };
  },

  update(gs, dt) {
    const m = gs._menu;
    const input = gs.input;

    // Auto-clear confirm-reset state after 3 seconds
    if (m.confirmReset && m.confirmResetAt && performance.now() - m.confirmResetAt > 3000) {
      m.confirmReset = false;
      m.confirmResetAt = 0;
    }

    // --- Keyboard nav ---
    const items = currentItems(gs);
    const findNextUnlocked = (start, dir) => {
      let i = start;
      for (let n = 0; n < items.length; n++) {
        i = (i + dir + items.length) % items.length;
        if (!items[i].locked) return i;
      }
      return start;
    };
    if (input.actionJustPressed('moveUp')) {
      m.cursor = findNextUnlocked(m.cursor, -1);
      m.lastInputWasPointer = false;
      gs.audio?.play('menuNav');
    }
    if (input.actionJustPressed('moveDown')) {
      m.cursor = findNextUnlocked(m.cursor, 1);
      m.lastInputWasPointer = false;
      gs.audio?.play('menuNav');
    }

    // Select with Space/Enter/'fire' action
    if (input.actionJustPressed('fire') || input.justPressed('Enter')) {
      const cur = items[m.cursor];
      if (cur && !cur.locked) {
        gs.audio?.play('menuSelect');
        activate(gs, m.cursor);
      }
    }

    // ESC closes overlay
    if (input.actionJustPressed('pause')) {
      // In a submenu, back out to main; else close
      if (m.mode !== 'main') {
        m.mode = 'main';
        m.cursor = 0;
        m.confirmReset = false;
      } else {
        gs.close('menu-escape');
      }
    }

    // --- Pointer ---
    const rects = computeItemRects(gs);
    let newHover = -1;
    for (let i = 0; i < rects.length; i++) {
      if (pointInRect(input.pointer.x, input.pointer.y, rects[i])) {
        newHover = i;
        break;
      }
    }
    m.hoverIndex = newHover;

    if (newHover !== -1 && input.pointer.justDown) {
      const cur = items[newHover];
      if (cur && !cur.locked) {
        m.cursor = newHover;
        gs.audio?.play('menuSelect');
        activate(gs, newHover);
        m.lastInputWasPointer = true;
      }
    } else if (newHover !== -1 && newHover !== m.cursor) {
      // Hover moves cursor visually but doesn't activate
      m.cursor = newHover;
      m.lastInputWasPointer = true;
    }
  },

  render(gs, dt) {
    const { ctx, fieldW, fieldH, elapsed } = gs;
    const palette = gs.config.palette;
    const m = gs._menu;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // --- Title ---
    const titlePulse = 0.85 + 0.15 * Math.sin(elapsed * 1.5);
    ctx.shadowColor = palette.toxicGreen;
    ctx.shadowBlur = 25 * titlePulse;
    ctx.fillStyle = palette.toxicGreen;
    ctx.font = 'bold 56px VT323, monospace';
    ctx.fillText(gs.config.title, fieldW / 2, fieldH * TITLE_Y);

    ctx.shadowBlur = 0;
    ctx.fillStyle = palette.bone;
    ctx.fillText(gs.config.title, fieldW / 2, fieldH * TITLE_Y);

    ctx.fillStyle = palette.boneDim;
    ctx.font = '18px VT323, monospace';
    ctx.fillText(`~  ${gs.config.tagline}  ~`, fieldW / 2, fieldH * (TITLE_Y + 0.07));

    if (m.mode === 'admin') {
      // ADMIN sub-header — replaces the high-scores panel
      ctx.shadowColor = '#ff6633';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff9955';
      ctx.font = 'bold 24px VT323, monospace';
      ctx.fillText('ADMIN PANEL', fieldW / 2, fieldH * (TITLE_Y + 0.16));
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette.boneDim;
      ctx.font = '14px VT323, monospace';
      ctx.fillText('all cheats persist between sessions', fieldW / 2, fieldH * (TITLE_Y + 0.20));
    } else if (m.mode === 'settings') {
      ctx.shadowColor = palette.toxicGreen;
      ctx.shadowBlur = 12;
      ctx.fillStyle = palette.toxicGreen;
      ctx.font = 'bold 24px VT323, monospace';
      ctx.fillText('SETTINGS', fieldW / 2, fieldH * (TITLE_Y + 0.16));
      ctx.shadowBlur = 0;
      if (m.resetJustCleared && performance.now() - m.resetJustCleared < 2500) {
        ctx.fillStyle = '#ffcc66';
        ctx.font = '14px VT323, monospace';
        ctx.fillText('progress cleared', fieldW / 2, fieldH * (TITLE_Y + 0.20));
      }
    } else if (m.mode === 'levelSelect') {
      ctx.shadowColor = palette.toxicGreen;
      ctx.shadowBlur = 12;
      ctx.fillStyle = palette.toxicGreen;
      ctx.font = 'bold 24px VT323, monospace';
      ctx.fillText('LEVEL SELECT', fieldW / 2, fieldH * (TITLE_Y + 0.16));
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette.boneDim;
      ctx.font = '14px VT323, monospace';
      const highest = getHighestLevelCompleted();
      ctx.fillText(
        highest >= 10 ? 'you have freed them all' : `${highest} / 10 completed`,
        fieldW / 2, fieldH * (TITLE_Y + 0.20)
      );
    } else if (m.mode === 'cutscenes') {
      ctx.shadowColor = palette.toxicGreen;
      ctx.shadowBlur = 12;
      ctx.fillStyle = palette.toxicGreen;
      ctx.font = 'bold 24px VT323, monospace';
      ctx.fillText('CUTSCENES', fieldW / 2, fieldH * (TITLE_Y + 0.16));
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette.boneDim;
      ctx.font = '14px VT323, monospace';
      const seenCount = getSeenCutscenes().size;
      ctx.fillText(`${seenCount} / ${CUTSCENE_ORDER.length} viewed`,
                   fieldW / 2, fieldH * (TITLE_Y + 0.20));
    } else {
      // --- High scores panel (main mode only) ---
      renderHighScoresPanel(ctx, gs);
    }

    // --- Menu items ---
    const items = currentItems(gs);
    const rects = computeItemRects(gs);
    // Denser modes (admin, level select, cutscenes, settings) use smaller font
    const denseModes = new Set(['admin', 'settings', 'levelSelect', 'cutscenes']);
    ctx.font = denseModes.has(m.mode) ? '20px VT323, monospace' : '28px VT323, monospace';
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isCursor = i === m.cursor;
      const isLocked = item.locked === true;
      const r = rects[i];
      const cy = r.y + r.h / 2;

      if (isCursor && !isLocked) {
        // Glow + bracket indicators
        ctx.shadowColor = palette.toxicGreen;
        ctx.shadowBlur = 16;
        ctx.fillStyle = palette.toxicGreen;
        // left bracket
        ctx.textAlign = 'right';
        ctx.fillText('>', r.x - 10, cy);
        // right bracket
        ctx.textAlign = 'left';
        ctx.fillText('<', r.x + r.w + 10, cy);
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.textAlign = 'center';
      if (isLocked) {
        ctx.fillStyle = 'rgba(200, 200, 220, 0.35)';   // dim locked items
      } else {
        ctx.fillStyle = isCursor ? palette.toxicGreen : palette.bone;
      }
      ctx.fillText(item.label(gs), fieldW / 2, cy);
    }
    ctx.shadowBlur = 0;

    // --- Footer hint ---
    ctx.fillStyle = palette.boneDim;
    ctx.globalAlpha = 0.5;
    ctx.font = '14px VT323, monospace';
    ctx.fillText('UP / DOWN \u2014 SELECT \u2014 ESC TO CLOSE', fieldW / 2, fieldH * 0.94);

    ctx.restore();
  },
};

// ============================================================
// Helpers
// ============================================================

function computeItemRects(gs) {
  const w = gs.fieldW;
  const h = gs.fieldH;
  const items = currentItems(gs);
  const itemW = w * 0.82;
  const itemH = h * 0.055;
  const denseModes = new Set(['admin', 'settings', 'levelSelect', 'cutscenes']);
  const isDense = denseModes.has(gs._menu.mode);
  const spacing = isDense ? 0.055 : MENU_ITEM_SPACING;
  const startY  = isDense ? 0.30  : MENU_START_Y;
  const rects = [];
  for (let i = 0; i < items.length; i++) {
    const cy = h * (startY + i * spacing);
    rects.push({
      x: (w - itemW) / 2,
      y: cy - itemH / 2 - MENU_HIT_PADDING / 2,
      w: itemW,
      h: itemH + MENU_HIT_PADDING,
    });
  }
  return rects;
}

function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function activate(gs, index) {
  const items = currentItems(gs);
  const item = items[index];
  if (item && item.action) item.action(gs);
}

// ============================================================
// High Scores Panel — top 5 entries between tagline and menu items
// ============================================================

function renderHighScoresPanel(ctx, gs) {
  const palette = gs.config.palette;
  const fieldW = gs.fieldW;
  const fieldH = gs.fieldH;

  const top = getTopFor(gs, 5);
  if (!top.length) return;

  // Header
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.toxicGreen;
  ctx.shadowColor = palette.toxicGreen;
  ctx.shadowBlur = 8;
  ctx.font = 'bold 18px VT323, monospace';
  ctx.fillText('HIGH SCORES', fieldW / 2, fieldH * 0.31);
  ctx.shadowBlur = 0;

  // Entries: rank | initials | score, monospaced columns
  const rowH    = 22;
  const startY  = fieldH * 0.34;
  const cx      = fieldW / 2;
  const colGap  = 18;

  ctx.font = '18px VT323, monospace';
  for (let i = 0; i < top.length; i++) {
    const e = top[i];
    const y = startY + i * rowH;
    const isTop = i === 0;

    const rankColor = isTop ? palette.toxicGreen : palette.bone;
    const scoreColor = isTop ? palette.toxicGreen : palette.bone;
    const initialsColor = isTop ? palette.toxicGreen : palette.bone;

    // Rank
    ctx.textAlign = 'right';
    ctx.fillStyle = rankColor;
    ctx.fillText(`${(i + 1).toString().padStart(2, ' ')}.`, cx - 76 - colGap, y);

    // Initials (centered)
    ctx.textAlign = 'center';
    ctx.fillStyle = initialsColor;
    ctx.fillText(e.initials, cx, y);

    // Score
    ctx.textAlign = 'left';
    ctx.fillStyle = scoreColor;
    ctx.fillText(e.score.toString().padStart(7, '0'), cx + colGap + 4, y);
  }
  ctx.restore();
}
