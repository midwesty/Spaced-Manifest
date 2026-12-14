/* Sound and music. Every sound has a slot in data/audio.json: a file Mat supplies,
   or (when the file is empty) a placeholder made in code with the Web Audio API.
   Browsers only allow sound after the player taps something, so unlock() runs on the first tap. */
(function (root) {
'use strict';
let M = null, ctx = null, master = null, musicGain = null, sfxGain = null;
let vol = { music: 0.6, sfx: 0.8, muted: false };
let track = null, trackEl = null, synthTimer = null, synthNodes = [];
const buffers = {};

function init(manifest, saved) {
  M = manifest; vol.music = manifest.defaults.music; vol.sfx = manifest.defaults.sfx;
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
  master.gain.value = vol.muted ? 0 : 1; musicGain.gain.value = vol.music; sfxGain.gain.value = vol.sfx;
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
  impact: () => { tone(70, 0.6, 'sine', 0.5, 0, 32); noise(0.35, 0.45, 0, 2400); noise(1.2, 0.18, 0.05, 500); tone(140, 0.25, 'triangle', 0.15, 0.02, 60); },
  explosion: () => { tone(55, 1.8, 'sine', 0.6, 0, 22); noise(0.5, 0.6, 0, 3000); noise(2.6, 0.35, 0.1, 700); noise(3.2, 0.2, 0.4, 260); tone(90, 0.9, 'sawtooth', 0.08, 0.05, 30); },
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
async function play(id) {
  if (!ctx || !M || vol.muted) return;
  const s = M.sfx[id]; if (!s) return;
  if (s.file) {
    const b = await fileBuffer(s.file);
    if (b) { const n = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = s.volume == null ? 1 : s.volume; n.buffer = b; n.connect(g); g.connect(sfxGain); n.start(); return; }
  }
  if (SYNTH[s.synth]) { const g0 = sfxGain.gain.value; SYNTH[s.synth](); sfxGain.gain.value = g0; }
}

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
  victory: { step: 0.16, once: 12, bars: [[261.6, 329.6, 392, 523.3]], run(i, at, b) { const c = b[0]; if (i < 8) note(c[i % 4] * (i < 4 ? 1 : 2), at, 0.3, 'triangle', 0.09); else if (i === 8) for (const f of c) note(f, at, 1.8, 'sawtooth', 0.035); } },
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
root.AUDIO = { init, unlock, play, music, stopMusic, setVolume, setMuted, settings };
})(window);
