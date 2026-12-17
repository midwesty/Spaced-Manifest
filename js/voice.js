/* SPACED: Manifest — live voice in the Game Room (v0.225). Fleetmates in the same room talk to each other directly, browser to
   browser (WebRTC). The fleet sheet's room check-in carries the setup messages (no audio ever goes through the sheet). Voices
   get quieter with distance in the room. Push to talk (hold V, or the button) or an open mic. With captions on, what you say
   is written out for everyone (the browser's own speech recognition, where it has one). */
(function (root) {
'use strict';
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
/* how loud someone is from d metres away: full inside `near`, silent past `far` */
function volumeAt(d, near, far) { near = near == null ? 2 : near; far = far == null ? 12 : far; return d <= near ? 1 : d >= far ? 0 : Math.round((1 - (d - near) / (far - near)) * 100) / 100; }
/* who starts the call between two people: the lower id (so only one side offers) */
const starts = (me, them) => String(me) < String(them);
function create(o) {   // o: { myId, onState(text), onCaption(fromId, text), onTalk(fromId, bool), iceServers, RTC (for tests), media (for tests) }
  const RTC = o.RTC || root.RTCPeerConnection, peers = new Map(), out = [], seen = new Set(); let stream = null, on = false, talking = false, mode = 'ptt', n = 0, cap = null, rec = null, wantCaps = false, master = 1;
  const state = t => { if (o.onState) o.onState(t); };
  async function start() { if (on) return ''; try { stream = await (o.media || navigator.mediaDevices).getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return 'No microphone (or permission was refused).'; }
    on = true; setTalk(mode === 'open'); state('Live voice is on.'); return ''; }
  function stop() { on = false; for (const id of [...peers.keys()]) drop(id); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; out.length = 0; capStop(); state('Live voice is off.'); }
  function setTalk(b) { talking = !!b && on; if (stream) stream.getAudioTracks().forEach(t => { t.enabled = talking; }); if (talking && wantCaps) capStart(); else if (!talking && mode !== 'open') capStop(); }
  function setMode(m) { mode = m === 'open' ? 'open' : 'ptt'; setTalk(mode === 'open'); }
  function drop(id) { const p = peers.get(id); if (!p) return; try { p.pc.close(); } catch (e) {} if (p.audio) p.audio.remove(); peers.delete(id); }
  const gathered = pc => new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
  function makePc(id) { const pc = new RTC({ iceServers: o.iceServers || ICE }), p = { pc, t0: Date.now(), audio: null, vol: 1 }; peers.set(id, p);
    if (stream) for (const tr of stream.getTracks()) pc.addTrack(tr, stream);
    pc.ontrack = e => { if (typeof document === 'undefined') return; if (!p.audio) { p.audio = document.createElement('audio'); p.audio.autoplay = true; p.audio.setAttribute('playsinline', ''); p.audio.hidden = true; document.body.appendChild(p.audio); } p.audio.srcObject = e.streams[0]; p.audio.volume = p.vol * master; const pr = p.audio.play && p.audio.play(); if (pr && pr.catch) pr.catch(() => {}); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') drop(id); else if (pc.connectionState === 'connected') state('Connected by voice.'); };
    return p; }
  const send = m => { out.push(Object.assign({ from: o.myId, n: ++n + ':' + Date.now() }, m)); while (out.length > 8) out.shift(); };
  async function offer(id) { const p = makePc(id); p.offering = true; try { const d = await p.pc.createOffer({ offerToReceiveAudio: true }); await p.pc.setLocalDescription(d); await gathered(p.pc); send({ to: id, k: 'offer', sdp: p.pc.localDescription.sdp }); p.n = out[out.length - 1].n; } catch (e) { drop(id); } }
  async function answer(id, m) { drop(id); const p = makePc(id); try { await p.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); const d = await p.pc.createAnswer(); await p.pc.setLocalDescription(d); await gathered(p.pc); send({ to: id, k: 'answer', sdp: p.pc.localDescription.sdp, re: m.n }); } catch (e) { drop(id); } }
  /* the room's check-ins: here = [{ id, d }]; d.vc = { on, talk, sig: [...], cap } */
  function inp(here) { const live = new Set();
    for (const x of here || []) { if (x.id === o.myId) continue; const v = (x.d || {}).vc; if (!v || !v.on) continue; live.add(x.id); if (o.onTalk) o.onTalk(x.id, !!v.talk);
      if (v.cap && v.cap.t && !seen.has('c' + x.id + v.cap.t)) { seen.add('c' + x.id + v.cap.t); if (o.onCaption) o.onCaption(x.id, v.cap.text); }
      if (!on) continue;
      for (const m of v.sig || []) { if (m.to !== o.myId || seen.has(m.n)) continue; seen.add(m.n);
        if (m.k === 'offer' && !starts(o.myId, x.id)) answer(x.id, m);
        else if (m.k === 'answer') { const p = peers.get(x.id); if (p && p.offering && p.n === m.re && !p.answered) { p.answered = true; p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => drop(x.id)); } } }
      const p = peers.get(x.id); if (starts(o.myId, x.id) && (!p || (p.offering && !p.answered && Date.now() - p.t0 > 25000))) { if (p) drop(x.id); offer(x.id); } }
    for (const id of [...peers.keys()]) if (!live.has(id)) drop(id); }
  function outp() { return on ? { on: 1, talk: talking ? 1 : 0, sig: out.slice(), cap } : null; }
  function setVol(id, v) { const p = peers.get(id); if (!p) return; p.vol = v; if (p.audio) p.audio.volume = Math.max(0, Math.min(1, v * master)); }
  // captions: what you say, written out (only while you're talking)
  function capStart() { const SR = root.SpeechRecognition || root.webkitSpeechRecognition; if (!SR || rec) return; try { rec = new SR(); rec.continuous = true; rec.interimResults = false; rec.onresult = e => { const r = e.results[e.results.length - 1]; if (r && r[0]) { cap = { t: Date.now(), text: String(r[0].transcript).trim().slice(0, 200) }; if (o.onCaption) o.onCaption(o.myId, cap.text); } }; rec.onend = () => { rec = null; if (talking && wantCaps) capStart(); }; rec.start(); } catch (e) { rec = null; } }
  function capStop() { if (rec) { const r = rec; rec = null; try { r.onend = null; r.stop(); } catch (e) {} } }
  return { start, stop, setTalk, setMode, inp, out: outp, setVol, captions: b => { wantCaps = !!b; if (!b) capStop(); else if (talking) capStart(); }, master: v => { master = v; for (const id of peers.keys()) setVol(id, peers.get(id).vol); },
    state: () => ({ on, talking, mode, peers: [...peers.entries()].map(([id, p]) => ({ id, conn: p.pc.connectionState, vol: p.vol })) }) };
}
root.LIVEV = { create, volumeAt, starts };
if (typeof module !== 'undefined') module.exports = root.LIVEV;
})(typeof window !== 'undefined' ? window : globalThis);
