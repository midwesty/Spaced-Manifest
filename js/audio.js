/* Sound and music. Every sound has a slot in data/audio.json: a file Mat supplies,
   or (when the file is empty) a placeholder made in code with the Web Audio API.
   Browsers only allow sound after the player taps something, so unlock() runs on the first tap. */
(function (root) {
'use strict';
let M = null, ctx = null, master = null, musicGain = null, sfxGain = null, rduck = 1, rdT = 0;
let vol = { music: 0.6, sfx: 0.8, amb: 0.7, muted: false };
let track = null, trackEl = null, synthTimer = null, synthNodes = [];
const buffers = {};

function init(manifest, saved) {
  M = manifest; vol.music = manifest.defaults.music; vol.sfx = manifest.defaults.sfx; if (manifest.defaults.amb != null) vol.amb = manifest.defaults.amb;
  if (saved) Object.assign(vol, saved);
}
function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.connect(master); sfxGain = ctx.createGain(); sfxGain.connect(master);
  apply();
  if (track) { const t = track; track = null; music(t); }
}
function apply() {
  if (!ctx) return;
  master.gain.value = vol.muted ? 0 : 1; musicGain.gain.value = vol.music * duck * rduck; sfxGain.gain.value = vol.sfx; if (ambGain) ambGain.gain.value = vol.amb == null ? 0.7 : vol.amb;
  if (trackEl) trackEl.volume = vol.muted ? 0 : vol.music * ((M.music[track] || {}).volume || 1);
}
function setVolume(kind, v) { vol[kind] = v; apply(); }
function setMuted(m) { vol.muted = m; apply(); }
function settings() { return Object.assign({}, vol); }

/* ---- placeholder effects ---- */
function tone(freq, dur, type, gain, when, slideTo) {
  const t = ctx.currentTime + (when || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, gain, when, filterFreq) {
  const t = ctx.currentTime + (when || 0), n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
  const g = ctx.createGain(); g.gain.setValueAtTime(gain || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f); f.connect(g); g.connect(sfxGain); n.start(t);
}
const SYNTH = {
  click: () => tone(880, 0.05, 'square', 0.05),
  confirm: () => { tone(660, 0.1, 'triangle', 0.15); tone(990, 0.15, 'triangle', 0.12, 0.08); },
  wake: () => { noise(0.8, 0.12, 0, 900); tone(220, 1.2, 'sine', 0.15, 0, 440); },
  revived: () => { tone(523, 0.2, 'triangle', 0.15); tone(659, 0.2, 'triangle', 0.15, 0.12); tone(784, 0.35, 'triangle', 0.15, 0.24); },
  build: () => { for (let i = 0; i < 3; i++) noise(0.08, 0.2, i * 0.12, 3000); tone(392, 0.4, 'triangle', 0.15, 0.4); },
  alert: () => { tone(740, 0.18, 'square', 0.08); tone(554, 0.25, 'square', 0.08, 0.2); },
  cam: () => { tone(1320, 0.08, 'sine', 0.06); tone(1760, 0.12, 'sine', 0.05, 0.07); },
  launch: () => { noise(1.5, 0.2, 0, 400); tone(80, 1.5, 'sawtooth', 0.06, 0, 160); },
  back: () => { tone(392, 0.2, 'triangle', 0.12); tone(523, 0.3, 'triangle', 0.12, 0.15); },
  death: () => { tone(196, 1.2, 'sine', 0.15); tone(185, 1.4, 'sine', 0.1, 0.1); },
  pod: () => { noise(2.2, 0.25, 0, 700); tone(110, 2, 'sine', 0.12, 0.2, 55); },
  // v0.51: events
  cheer: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.07)); noise(0.5, 0.08, 0.05, 2500); },   // v0.192: people on the deck
  argue: () => { for (let i = 0; i < 4; i++) tone(180 + Math.random() * 120, 0.12, 'sawtooth', 0.04, i * 0.15, 140); },
  fight: () => { for (let i = 0; i < 3; i++) { noise(0.08, 0.25, i * 0.22, 600); tone(90, 0.1, 'sine', 0.2, i * 0.22, 50); } },
  choir: () => tone(220, 1.5, 'sine', 0.16),
  riftwake: () => { for (const [f, a] of [[41, 0], [61.7, 1.2], [82.4, 2.6], [123.5, 4], [185, 5.2]]) tone(f, 8.4 - a, 'sine', 0.16, a, f * 1.01); noise(7, 0.05, 0.5, 300); },
  riftjump: () => { tone(48, 9, 'sawtooth', 0.05, 0, 190); tone(96, 9, 'sine', 0.12, 0.4, 370); tone(144, 7, 'triangle', 0.05, 1.6, 540); noise(9, 0.07, 0.6, 900); tone(65, 3, 'sine', 0.2, 9, 49); },
  impact: () => { tone(70, 0.6, 'sine', 0.5, 0, 32); noise(0.35, 0.45, 0, 2400); noise(1.2, 0.18, 0.05, 500); tone(140, 0.25, 'triangle', 0.15, 0.02, 60); },
  explosion: () => { tone(55, 1.8, 'sine', 0.6, 0, 22); noise(0.5, 0.6, 0, 3000); noise(2.6, 0.35, 0.1, 700); noise(3.2, 0.2, 0.4, 260); tone(90, 0.9, 'sawtooth', 0.08, 0.05, 30); },
  // v0.242: the Better Off Published logo
  screech: () => { noise(0.9, 0.16, 0, 3200); tone(1900, 0.8, 'sawtooth', 0.025, 0, 1500); tone(2300, 0.7, 'square', 0.012, 0.05, 1800); },
  scratch: () => { for (let i = 0; i < 3; i++) { noise(0.09, 0.22, i * 0.11, i % 2 ? 900 : 2600); tone(i % 2 ? 180 : 520, 0.09, 'sawtooth', 0.05, i * 0.11, i % 2 ? 520 : 160); } },
  crackle: () => { for (let i = 0; i < 14; i++) noise(0.012, 0.06 + Math.random() * 0.08, Math.random() * 0.9, 4000 + Math.random() * 3000); noise(0.9, 0.025, 0, 1400); },
  sting: () => { const ch = [[196, 246.9, 293.7, 392], [220, 277.2, 329.6, 440], [246.9, 311.1, 370, 493.9]]; ch.forEach((c, k) => c.forEach((f, i) => tone(f, k === 2 ? 0.9 : 0.22, 'sawtooth', 0.035, k * 0.13 + i * 0.012, f * 1.002))); tone(98, 0.9, 'triangle', 0.08, 0.26); },
  // v0.240: Hot Dose's own sounds, one per kind of result
  gulp: () => { tone(300, 0.12, 'sine', 0.12, 0, 520); tone(520, 0.12, 'sine', 0.1, 0.1, 860); },
  fizz: () => { noise(0.6, 0.12, 0, 5200); tone(660, 0.5, 'sine', 0.06, 0.05, 1320); },
  thunk: () => { tone(120, 0.16, 'square', 0.08, 0, 80); noise(0.1, 0.12, 0, 700); },
  chime: () => { tone(1046, 0.25, 'triangle', 0.08); tone(784, 0.4, 'triangle', 0.07, 0.12); },
  heartbeat: () => { tone(62, 0.12, 'sine', 0.3, 0, 48); tone(56, 0.16, 'sine', 0.24, 0.2, 44); },
  roar: () => { noise(1.4, 0.24, 0, 320); tone(72, 1.4, 'sawtooth', 0.12, 0, 44); tone(110, 0.9, 'sawtooth', 0.06, 0.1, 70); },
  dart: () => { noise(0.22, 0.14, 0, 3800); tone(1400, 0.2, 'sine', 0.04, 0, 500); },
  pull: () => { tone(200, 0.35, 'sine', 0.08, 0, 700); noise(0.3, 0.05, 0.05, 1800); },
  // v0.363: the card table, slots and roulette
  error: () => { tone(220, 0.09, 'square', 0.05); tone(165, 0.14, 'square', 0.05, 0.08); },
  deal: () => { noise(0.07, 0.2, 0, 5200); noise(0.04, 0.12, 0.05, 1800); },
  flip: () => { noise(0.05, 0.16, 0, 6500); tone(520, 0.05, 'triangle', 0.03, 0.04); },
  chips: () => { for (let i = 0; i < 4; i++) { tone(2600 + Math.random() * 900, 0.035, 'triangle', 0.06, i * 0.045 + Math.random() * 0.02); noise(0.02, 0.08, i * 0.045, 7000); } },
  reel: () => { for (let i = 0; i < 12; i++) tone(300 + (i % 3) * 40, 0.03, 'square', 0.02, i * 0.07); },
  reelstop: () => { noise(0.06, 0.25, 0, 900); tone(140, 0.09, 'square', 0.07, 0, 90); },
  coins: () => { for (let i = 0; i < 12; i++) tone([1568, 1976, 2349, 2637][i % 4], 0.09, 'triangle', 0.06, i * 0.06); },
  ballroll: () => { noise(2.4, 0.05, 0, 2600); for (let i = 0; i < 16; i++) tone(1500, 0.02, 'sine', 0.018, i * i * 0.011); },
  balldrop: () => { for (let i = 0; i < 4; i++) { tone(1900 - i * 150, 0.03, 'triangle', 0.09, i * 0.09); noise(0.02, 0.1, i * 0.09, 5000); } },
  cuehit: () => { noise(0.03, 0.3, 0, 2200); tone(420, 0.05, 'triangle', 0.14, 0, 240); },
  poolclick: () => { tone(2300, 0.03, 'triangle', 0.1); noise(0.012, 0.16, 0, 6000); },
  poolclack: () => { tone(1900, 0.045, 'triangle', 0.2); tone(3100, 0.02, 'triangle', 0.08); noise(0.018, 0.35, 0, 5200); },
  poolbreak: () => { for (let i = 0; i < 9; i++) { const t = i * i * 0.006; tone(1700 + (i * 377) % 900, 0.04, 'triangle', 0.2 - i * 0.015, t); noise(0.02, 0.35 - i * 0.03, t, 5000); } },
  poolrail: () => { noise(0.05, 0.16, 0, 420); tone(130, 0.07, 'sine', 0.12, 0, 90); },
  poolpot: () => { noise(0.05, 0.25, 0.02, 900); tone(210, 0.1, 'triangle', 0.16, 0.03, 110); for (let i = 0; i < 3; i++) tone(520 - i * 60, 0.03, 'triangle', 0.05, 0.16 + i * 0.07); },
  turn: () => { tone(988, 0.08, 'sine', 0.06); tone(1319, 0.12, 'sine', 0.05, 0.08); },
  klaxon: () => { for (let i = 0; i < 3; i++) { tone(620, 0.32, 'square', 0.09, i * 0.75); tone(470, 0.32, 'square', 0.09, i * 0.75 + 0.36); } },
  shield: () => { tone(320, 0.7, 'sine', 0.18, 0, 480); tone(483, 0.6, 'sine', 0.1, 0.02, 720); noise(0.4, 0.08, 0, 6000); },
  laser: () => { tone(1900, 0.22, 'sawtooth', 0.07, 0, 240); tone(950, 0.18, 'square', 0.03, 0.01, 180); },
  flare: () => { noise(4.5, 0.32, 0, 900); tone(60, 4, 'sine', 0.2, 0, 90); noise(3, 0.15, 1, 4000); },
  ion: () => { for (let i = 0; i < 7; i++) noise(0.06 + Math.random() * 0.08, 0.25, i * 0.13 + Math.random() * 0.1, 5000); tone(2400, 0.08, 'square', 0.04, 0.3); },
  vent: () => { noise(3.5, 0.28, 0, 7000); noise(3.5, 0.12, 0, 1200); },
  rumble: () => { tone(42, 3, 'sawtooth', 0.12, 0, 60); noise(3, 0.12, 0, 220); },
};
async function fileBuffer(path) {
  if (buffers[path] !== undefined) return buffers[path];
  buffers[path] = null;
  try { const r = await fetch(path); buffers[path] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { buffers[path] = false; }
  return buffers[path];
}
async function play(id, mul) {   // mul (0..1): quieter when it happens further from the camera (v0.192)
  if (!ctx || !M || vol.muted) return;
  const s = M.sfx[id]; if (!s) return; const k = mul == null ? 1 : Math.max(0, Math.min(1, mul));
  if (s.file) {
    const b = await fileBuffer(s.file);
    if (b) { const n = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = (s.volume == null ? 1 : s.volume) * k; n.buffer = b; n.connect(g); g.connect(sfxGain); n.start(); return; }
  }
  if (SYNTH[s.synth]) { const g0 = sfxGain.gain.value; sfxGain.gain.value = g0 * k; SYNTH[s.synth](); setTimeout(() => { if (sfxGain) sfxGain.gain.value = vol.sfx; }, 1500); }
}

/* one note of a scale (v0.378, the Choir): n is 1 to 5. A file in data/audio.json is played faster or slower to fit; without one we hum it */
const SCALE = [0, 2, 4, 7, 9], HUM = { choir_crown: [440, 'triangle'], choir_tide: [220, 'sine'], choir_thorn: [330, 'triangle'], choir_ember: [261.6, 'sine'], choir_root: [110, 'sine'], choir_hush: [165, 'triangle'] };
async function sing(id, n) {
  if (!ctx || !M || vol.muted) return; const s = M.sfx[id] || {}, k = Math.pow(2, SCALE[Math.max(0, Math.min(4, (n || 1) - 1))] / 12), v = s.volume == null ? 1 : s.volume; if (s.file) { const b = await fileBuffer(s.file); if (b) { const q = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = v; q.buffer = b; q.playbackRate.value = k; q.connect(g); g.connect(sfxGain); q.start(); return; } }
  const [f, w] = HUM[id] || [220, 'sine']; tone(f * k, 1.7, w, 0.16 * v); tone(f * k * 2, 1.3, 'sine', 0.05 * v, 0.03); tone(f * k * 1.005, 1.9, 'sine', 0.07 * v, 0.02); }

/* ---- music: a file on loop, or a slow generated pad ---- */
function stopMusic() {
  if (trackEl) { trackEl.pause(); trackEl = null; }
  clearInterval(synthTimer); synthTimer = null;
  for (const n of synthNodes) { try { n.stop(ctx.currentTime + 2); } catch (e) {} }
  synthNodes = [];
}
const CHORDS = {
  drone: [[55, 82.4, 110], [51.9, 77.8, 103.8]],
  ambient: [[110, 164.8, 220, 277.2], [98, 146.8, 196, 246.9], [87.3, 130.8, 174.6, 220], [103.8, 155.6, 207.7, 261.6]],
};
function padChord(freqs, dur) {
  const t = ctx.currentTime, f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(musicGain);
  for (const fr of freqs) {
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.025, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
      o.connect(g); g.connect(f); o.start(t); o.stop(t + dur * 1.1); synthNodes.push(o);
    }
  }
  if (synthNodes.length > 60) synthNodes.splice(0, synthNodes.length - 60);
}
function music(name) {
  if (track === name && (trackEl || synthTimer)) return;
  track = name; if (!ctx) return;
  stopMusic();
  const m = M.music[name]; if (!m) return;
  if (m.file) {
    trackEl = new Audio(m.file); trackEl.loop = true; apply();
    trackEl.play().catch(() => { trackEl = null; startSynth(m.synth); });
    trackEl.onerror = () => { trackEl = null; startSynth(m.synth); };
  } else startSynth(m.synth);
}
/* v0.125: placeholder battle music: a driving bass and arpeggio, a short victory fanfare, a slow fall for defeat */
function note(freq, at, dur, type, gain) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(musicGain); o.start(at); o.stop(at + dur + 0.05); synthNodes.push(o); if (synthNodes.length > 120) synthNodes.splice(0, synthNodes.length - 120); }
const SEQ = {
  battle: { step: 0.125, bars: [[55, 82.4, 98, 110], [49, 73.4, 87.3, 98], [43.7, 65.4, 82.4, 98], [49, 73.4, 92.5, 110]], run(i, at, b) { const ch = b[Math.floor(i / 16) % b.length], s = i % 16; if (s % 2 === 0) note(ch[0], at, 0.16, 'sawtooth', 0.09); if (s % 4 === 2) note(ch[0] * 2, at, 0.08, 'square', 0.03); note(ch[1 + (s % 3)] * 4, at, 0.1, 'triangle', 0.035); if (s === 0 || s === 8) note(70, at, 0.25, 'sine', 0.22); } },
  race: { step: 0.1, bars: [[146.8, 220, 293.7, 370], [130.8, 196, 261.6, 329.6], [110, 164.8, 220, 277.2], [123.5, 185, 246.9, 311.1]], run(i, at, b) { const ch = b[Math.floor(i / 16) % b.length], s = i % 16;   // v0.269: placeholder race tune, upbeat and bouncy, until Mat's own tracks
    if (s % 4 === 0) note(60, at, 0.18, 'sine', 0.24); if (s % 8 === 4) note(1800, at, 0.03, 'square', 0.02); if (s % 2 === 1) note(ch[0], at, 0.09, 'sawtooth', 0.07); else note(ch[0] / 2, at, 0.09, 'square', 0.05);
    note(ch[[1, 2, 3, 2, 1, 3, 2, 3][s % 8]] * 2, at, 0.08, 'triangle', 0.045); if (s === 0 || s === 6 || s === 12) note(ch[3] * 2, at, 0.22, 'square', 0.025); } },
  victory: { step: 0.16, once: 12, bars: [[261.6, 329.6, 392, 523.3]], run(i, at, b) { const c = b[0]; if (i < 8) note(c[i % 4] * (i < 4 ? 1 : 2), at, 0.3, 'triangle', 0.09); else if (i === 8) for (const f of c) note(f, at, 1.8, 'sawtooth', 0.035); } },
  menu: { step: 0.36, bars: [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392], [164.8, 207.7, 246.9, 329.6]], run(i, at, b) { const ch = b[Math.floor(i / 8) % b.length], s = i % 8; note(ch[[0, 1, 2, 3, 2, 1, 2, 3][s]] * 2, at, 0.5, 'triangle', 0.045); if (s === 0) { note(ch[0] / 2, at, 2.8, 'sine', 0.06); for (const f of ch) note(f, at, 2.8, 'sine', 0.012); } } },   // v0.242: the main menu
  defeat: { step: 0.4, once: 6, bars: [[220, 207.7, 196, 174.6, 164.8, 146.8]], run(i, at, b) { note(b[0][i], at, 0.7, 'sine', 0.1); note(b[0][i] / 2, at, 0.9, 'triangle', 0.05); } },
};
function startSeq(kind) { const S0 = SEQ[kind]; let i = 0, t0 = ctx.currentTime + 0.05;
  const tick = () => { if (vol.muted) return; while (t0 < ctx.currentTime + 0.3) { if (S0.once && i >= S0.once) { clearInterval(synthTimer); synthTimer = null; if (kind !== 'battle') startSynth('ambient'); return; } S0.run(i, t0, S0.bars); i++; t0 += S0.step; } };
  tick(); synthTimer = setInterval(tick, 100); }
function startSynth(kind) {
  if (SEQ[kind]) return startSeq(kind);
  const ch = CHORDS[kind] || CHORDS.ambient, dur = kind === 'drone' ? 9 : 7; let i = 0;
  const next = () => { if (!vol.muted) padChord(ch[i++ % ch.length], dur); };
  next(); synthTimer = setInterval(next, dur * 1000 * 0.9);
}
/* ---- v0.191: room sound. Each room type has a background sound; the deck view says how close the camera is to each,
   and the nearest few play, louder the closer you are. A file in data/audio.json ambience replaces the built-in sound. ---- */
let ambGain = null; const AMB = {}; let duck = 1;
function ambBus() { if (!ambGain) { ambGain = ctx.createGain(); ambGain.connect(master); } ambGain.gain.value = vol.amb == null ? 0.7 : vol.amb; return ambGain; }
function nbuf(sec) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function loopNoise(out, type, freq, q) { const n = ctx.createBufferSource(); n.buffer = nbuf(2); n.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1; n.connect(f); f.connect(out); n.start(); return n; }
function osc(out, type, freq, gain) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = gain; o.connect(g); g.connect(out); o.start(); return o; }
function blip(out, f0, f1, dur, gain, type) { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05); }
function burst(out, dur, gain, ff, ft) { const t = ctx.currentTime, n = ctx.createBufferSource(); n.buffer = nbuf(dur + 0.05); const f = ctx.createBiquadFilter(); f.type = ft || 'highpass'; f.frequency.value = ff; const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(f); f.connect(g); g.connect(out); n.start(t); }
const AMBSYN = {   // built-in room sounds (the "about" words in data/audio.json ambience say what each one is meant to be)
  hum: o => ({ nodes: [osc(o, 'sine', 55, 0.25), osc(o, 'sine', 110, 0.08), loopNoise(o, 'lowpass', 180, 1)] }),
  bubbles: o => ({ every: 0.25, tick: () => { if (Math.random() < 0.6) blip(o, 300 + Math.random() * 500, 900 + Math.random() * 700, 0.09, 0.15); }, nodes: [loopNoise(o, 'lowpass', 300, 0.5)] }),
  fan: o => ({ nodes: [loopNoise(o, 'bandpass', 700, 0.7), osc(o, 'triangle', 90, 0.03)] }),
  sizzle: o => ({ every: 0.12, tick: () => { if (Math.random() < 0.5) burst(o, 0.05, 0.15, 4000); }, nodes: [loopNoise(o, 'highpass', 3500, 0.7)] }),
  buzz: o => ({ every: 2, tick: () => burst(o, 0.12, 0.25, 2500), nodes: [osc(o, 'square', 120, 0.03), osc(o, 'sine', 60, 0.12)] }),
  beeps: o => ({ every: 1.1, tick: () => { if (Math.random() < 0.5) blip(o, 1200 + Math.floor(Math.random() * 4) * 200, 1200 + Math.floor(Math.random() * 4) * 200, 0.08, 0.08, 'square'); }, nodes: [loopNoise(o, 'lowpass', 200, 1)] }),
  murmur: o => ({ nodes: [loopNoise(o, 'bandpass', 450, 1.5), loopNoise(o, 'bandpass', 900, 2)] }),
  birds: o => ({ every: 0.9, tick: () => { if (Math.random() < 0.35) { blip(o, 2400, 3200, 0.12, 0.07); blip(o, 3000, 2200, 0.1, 0.06); } }, nodes: [loopNoise(o, 'bandpass', 1200, 0.4)] }),
  machine: o => ({ every: 0.8, tick: () => { burst(o, 0.08, 0.3, 800, 'lowpass'); if (Math.random() < 0.3) burst(o, 0.4, 0.08, 5000); }, nodes: [osc(o, 'sawtooth', 70, 0.02)] }),
  steam: o => ({ nodes: [loopNoise(o, 'highpass', 2500, 0.5)] }),
  // v0.355: the Elsewhere
  crickets: o => ({ every: 0.36, tick: () => { if (Math.random() < 0.8) for (let i = 0; i < 3; i++) setTimeout(() => { try { blip(o, 4300 + Math.random() * 180, 4250, 0.035, 0.05); } catch (e) {} }, i * 48); }, nodes: [loopNoise(o, 'bandpass', 5200, 9)] }),
  nightair: o => ({ nodes: [loopNoise(o, 'lowpass', 260, 0.6)] }),
  waves: o => { const g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain(); g.gain.value = 0.5; l.frequency.value = 0.0875; a.gain.value = 0.42; l.connect(a); a.connect(g.gain); l.start(); g.connect(o); return { nodes: [loopNoise(g, 'lowpass', 900, 0.4), loopNoise(o, 'lowpass', 240, 0.5), l] }; },
  gulls: o => ({ every: 1.6, tick: () => { if (Math.random() < 0.28) for (let i = 0; i < 2 + Math.random() * 3; i++) setTimeout(() => { try { blip(o, 1500 + Math.random() * 200, 880, 0.24, 0.05, 'triangle'); } catch (e) {} }, i * 290); }, nodes: [] }),
  junglelife: o => ({ every: 0.55, tick: () => { const q = Math.random(); if (q < 0.25) { blip(o, 2100, 3100, 0.1, 0.05); setTimeout(() => { try { blip(o, 3100, 1900, 0.16, 0.05); } catch (e) {} }, 130); } else if (q < 0.45) blip(o, 190, 150, 0.12, 0.13, 'square'); else if (q < 0.52) for (let i = 0; i < 4; i++) setTimeout(() => { try { blip(o, 700 + i * 90, 1000 + i * 90, 0.09, 0.05); } catch (e) {} }, i * 130); }, nodes: [loopNoise(o, 'bandpass', 4400, 6)] }),
  falls: o => ({ nodes: [loopNoise(o, 'lowpass', 1300, 0.3), loopNoise(o, 'highpass', 2600, 0.3)] }),
  trouble: o => ({ every: 0.2, tick: () => { if (Math.random() < 0.35) burst(o, 0.06 + Math.random() * 0.1, 0.3, 3000); }, nodes: [] }),
};
function ambStart(key, spec) {
  const out = ctx.createGain(); out.gain.value = 0; out.connect(ambBus()); const a = { out, nodes: [], el: null, timer: null };
  if (spec.file) { const el = new Audio(spec.file); el.loop = true; try { const src = ctx.createMediaElementSource(el); src.connect(out); el.play().catch(() => {}); a.el = el; } catch (e) {} }
  else { const S0 = (AMBSYN[spec.synth] || AMBSYN.hum)(out); a.nodes = S0.nodes || []; if (S0.tick) a.timer = setInterval(() => { if (ctx.state === 'running' && out.gain.value > 0.003) S0.tick(); }, (S0.every || 1) * 1000); }
  AMB[key] = a; return a; }
function ambStop(key) { const a = AMB[key]; if (!a) return; try { a.out.gain.setTargetAtTime(0, ctx.currentTime, 0.2); } catch (e) {} setTimeout(() => { if (a.timer) clearInterval(a.timer); for (const n of a.nodes) try { n.stop(); } catch (e) {} if (a.el) { a.el.pause(); a.el.src = ''; } try { a.out.disconnect(); } catch (e) {} }, 600); delete AMB[key]; }
/* near: [{ type, near }] with near 0..1 (1 = right up close). Keeps the loudest few going. */
function ambient(near) {
  if (!ctx || !M || !M.ambience) return; const A = M.ambience, max = (M.ambienceMax || 4), want = {};
  for (const n of near || []) { const key = (A[n.type] ? n.type : null) || (A[(M.ambienceMap || {})[n.type]] ? M.ambienceMap[n.type] : null); if (!key) continue; want[key] = Math.max(want[key] || 0, n.near); }
  const keep = Object.entries(want).filter(([, v]) => v > 0.02).sort((a, b) => b[1] - a[1]).slice(0, max);
  for (const k of Object.keys(AMB)) if (!keep.some(([kk]) => kk === k)) ambStop(k);
  for (const [k, v] of keep) { const a = AMB[k] || ambStart(k, A[k]); a.out.gain.setTargetAtTime(v * (A[k].volume == null ? 0.5 : A[k].volume), ctx.currentTime, 0.3); }
  const close = keep.length ? keep[0][1] : 0; duck = 1 - 0.35 * close; if (musicGain) musicGain.gain.setTargetAtTime(vol.music * duck * rduck, ctx.currentTime, 0.5); return keep.map(([k]) => k); }
function ambientOff() { for (const k of Object.keys(AMB)) ambStop(k); duck = 1; if (musicGain) musicGain.gain.value = vol.music; }
/* rduck declared at the top */ // v0.235: the soundtrack steps aside while a jukebox song or the Game Room TV is playing, and comes back a few seconds after
function roomDuck(on) { clearTimeout(rdT); const apply = v => { rduck = v; if (musicGain && ctx) musicGain.gain.setTargetAtTime(vol.music * duck * rduck, ctx.currentTime, 0.8); };
  if (on) { if (rduck !== 0) apply(0); } else if (rduck !== 1) rdT = setTimeout(() => apply(1), 3000); }
function pluck(f) { if (!ctx || vol.muted) return; blip(ambBus(), f, f * 0.985, 0.5, 0.35, 'triangle'); burst(ambBus(), 0.03, 0.12, 900, 'lowpass'); }   // v0.355: the hollow log
root.AUDIO = { pluck, init, unlock, play, note: sing, music, stopMusic, roomDuck, setVolume, setMuted, settings, ambient, ambientOff, ambientInfo: () => Object.keys(AMB) };
})(window);
