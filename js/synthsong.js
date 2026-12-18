/* SPACED: Manifest — songs made from notes (v0.228). A jukebox song can be written as notes in data/jukebox.json ("synth")
   instead of an audio file: the game plays it itself, so there's nothing to download. Each song is rendered once into a small
   sound file in memory, then plays like any other song (volume, distance, the queue, fleet sync all work the same).
   Notes: "A4/1" is A in octave 4 for one beat, "-/2" a two-beat rest, "A3+C4+E4/4" a chord. Drums: k (kick), s (snare),
   h (hat), - (rest), each with a length: "k/0.5 h/0.5". A part shorter than its section repeats to fill it. */
(function (root) {
'use strict';
const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function freq(n) { const m = /^([A-G](?:#|b)?)(-?\d)$/.exec(n); if (!m) return 0; return 440 * Math.pow(2, (SEMI[m[1]] + (+m[2] + 1) * 12 - 69) / 12); }
function parse(str) { return String(str || '').trim().split(/\s+/).filter(Boolean).map(t => { const [p, d] = t.split('/'); return { p, d: +d || 1 }; }); }
/* the whole song as timed events: [{ part, t (s), d (s), notes: [Hz] | drum }] and its length */
function plan(spec) { const spb = 60 / (spec.bpm || 100), ev = []; let t0 = 0;
  for (const sec of spec.form || []) { const S = spec.sections[sec]; if (!S) continue; const beats = (S.bars || 4) * 4;
    for (const part in S.parts) { const seq = parse(S.parts[part]); if (!seq.length) continue; const len = seq.reduce((a, x) => a + x.d, 0); let b = 0;
      while (b < beats - 1e-6) { for (const x of seq) { if (b >= beats - 1e-6) break; const d = Math.min(x.d, beats - b); if (x.p !== '-') ev.push({ part, t: t0 + b * spb, d: d * spb, notes: spec.drums && spec.drums.includes(part) ? null : x.p.split('+').map(freq).filter(Boolean), drum: spec.drums && spec.drums.includes(part) ? x.p : null }); b += d; } if (len <= 0) break; } }
    t0 += beats * spb; }
  return { ev, len: t0 + 1.5 }; }
const cache = new Map();
async function render(spec, key) {
  if (key && cache.has(key)) return cache.get(key);
  const OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext; if (!OAC) throw new Error('no audio');
  const sr = 22050, P = plan(spec), ctx = new OAC(1, Math.ceil(P.len * sr), sr), out = ctx.createGain(); out.gain.value = spec.gain || 0.8; out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, sr, sr); { const d = noise.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 2147483648) - 1; } }
  for (const e of P.ev) { const I = (spec.instruments || {})[e.part] || {};
    if (e.drum) { const k = e.drum;
      if (k === 'k') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, e.t); o.frequency.exponentialRampToValueAtTime(42, e.t + 0.16); g.gain.setValueAtTime(I.gain || 0.9, e.t); g.gain.exponentialRampToValueAtTime(0.001, e.t + 0.22); o.connect(g); g.connect(out); o.start(e.t); o.stop(e.t + 0.25); }
      else { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; f.type = k === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = k === 'h' ? 7000 : 1800; const L = k === 'h' ? 0.05 : 0.16; g.gain.setValueAtTime((I.gain || 0.5) * (k === 'h' ? 0.35 : 1), e.t); g.gain.exponentialRampToValueAtTime(0.001, e.t + L); n.connect(f); f.connect(g); g.connect(out); n.start(e.t); n.stop(e.t + L + 0.02); }
      continue; }
    for (const hz of e.notes) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = I.wave || 'square'; o.frequency.value = hz; if (I.detune) o.detune.value = I.detune; let node = o;
      if (I.lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = I.lowpass; o.connect(f); node = f; }
      const a = I.attack || 0.01, r = I.release || 0.08, v = (I.gain || 0.15) / Math.sqrt(e.notes.length), end = e.t + e.d * (I.legato || 0.9);
      g.gain.setValueAtTime(0, e.t); g.gain.linearRampToValueAtTime(v, e.t + a); g.gain.setValueAtTime(v, Math.max(e.t + a, end - 0.005)); g.gain.linearRampToValueAtTime(0, end + r);
      if (I.vibrato) { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = I.vibrato; lfo.connect(lg); lg.connect(o.frequency); lfo.start(e.t); lfo.stop(end + r); }
      node.connect(g); g.connect(out); o.start(e.t); o.stop(end + r + 0.02); } }
  const buf = await ctx.startRendering(), url = URL.createObjectURL(new Blob([wav(buf.getChannelData(0), sr)], { type: 'audio/wav' }));
  if (key) cache.set(key, url); return url; }
function wav(d, sr) { const n = d.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true); } return b; }
const fmt = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
root.SYNTHSONG = { render, plan, freq, parse, length: spec => fmt(plan(spec).len) };
if (typeof module !== 'undefined') module.exports = root.SYNTHSONG;
})(typeof window !== 'undefined' ? window : globalThis);
