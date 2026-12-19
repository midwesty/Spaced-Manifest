/* SPACED: Manifest — the jukebox (v0.213), ported from the original SPACED's "Space Style Jams" (js/Jukebox.js, css/Jukebox.css):
   the same 2D panel, catalogue, queue, recently played, visualizer and gossip, now playing the built-in songs plus the fleet's
   music. A song costs a credit, which goes to whoever runs the place. How loud it is depends on how close you stand (and your
   own volume and mute); it keeps playing while you walk around the room. Reduced motion keeps the visualizer still. */
(function (root) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const J = { ov: null, o: null, ctx: null, gain: null, an: null, audio: null, src: null, queue: [], hist: [], cur: null, playing: false, prox: 1, anim: 0, vol: 1, mute: false };
function ensureCSS() { if (document.getElementById('jkStyles')) return; const l = document.createElement('link'); l.id = 'jkStyles'; l.rel = 'stylesheet'; l.href = 'css/jukebox.css'; document.head.appendChild(l); }
function audioCtx() { if (J.ctx) return J.ctx; const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null; J.ctx = new AC(); J.gain = J.ctx.createGain(); J.an = J.ctx.createAnalyser(); J.an.fftSize = 64; J.an.connect(J.gain); J.gain.connect(J.ctx.destination); return J.ctx; }
function level() { return J.mute ? 0 : J.vol * J.prox; }
function applyGain() { if (J.gain) J.gain.gain.value = level(); else if (J.audio) J.audio.volume = Math.min(1, level()); }
async function playSong(s, offset, refT0) {   // v0.271: refT0 (a guest following the host): where the host is, worked out when our file is ready, not before it loads
  const o = J.o; if (!o) return; J.cur = s; J.playing = false; J.refT0 = refT0 || null; J.t0 = Date.now() - (offset || 0) * 1000; render();
  let url; try { url = await o.fetchSong(s); } catch (e) { flash('Couldn’t load “' + s.title + '”.'); return next(); }
  if (J.cur !== s) return; if (J.audio) { try { J.audio.pause(); } catch (e) {} }
  const a = J.audio = new Audio(); a.src = url; a.crossOrigin = 'anonymous'; a._song = s.id; a.onended = () => { if (J.remote && J.refT0) J.endedKey = s.id + '|' + J.refT0; next(); };
  const c = audioCtx(); if (c) { try { if (c.state === 'suspended') await c.resume(); const src = c.createMediaElementSource(a); src.connect(J.an); } catch (e) {} }
  if (refT0) offset = Math.max(0, (Date.now() - refT0) / 1000);
  applyGain(); if (offset) { try { a.currentTime = offset; } catch (e) {} } try { await a.play(); J.playing = true; J.t0 = Date.now() - (a.currentTime || offset || 0) * 1000; } catch (e) { flash('This device can’t play that file.'); return next(); }   // the clock starts when the music does
  J.hist.unshift(s); J.hist = J.hist.slice(0, 5); if (o.announce) o.announce('Now playing ' + s.title + (s.artist ? ' by ' + s.artist : '')); if (o.onSong) o.onSong(s); render();
}
function next() { const s = J.queue.shift(); if (s) playSong(s); else { J.cur = null; J.playing = false; if (J.audio) { try { J.audio.pause(); } catch (e) {} } render(); if (J.o && J.o.onSong) J.o.onSong(null); } }
function pause() { if (J.audio && J.playing) { J.audio.pause(); J.playing = false; render(); } }
function resumeAt(t0) { if (!J.audio || J.playing || !J.cur) return; try { if (t0) J.audio.currentTime = Math.max(0, (Date.now() - t0) / 1000); } catch (e) {} J.audio.play().then(() => { J.playing = true; J.t0 = Date.now() - J.audio.currentTime * 1000; render(); }).catch(() => {}); }
function resume() { if (J.audio && !J.playing && J.cur) { J.audio.play().then(() => { J.playing = true; J.t0 = Date.now() - J.audio.currentTime * 1000; render(); }).catch(() => {}); } }
function queueSong(s, who, npc) { const o = J.o, cost = o.cost || 1; if (!npc) dropNpc();   // v0.235: a player's pick always beats the crew's if (J.queue.length >= (o.slots || 10)) return flash('The queue is full.');
  if (!who) { const er = o.spend(cost); if (er) return flash(er); if (o.remoteQueue) { o.remoteQueue(s); return flash('Queued “' + s.title + '” on the host’s jukebox.'); } }
  J.queue.push(Object.assign({}, s, { by: who || 'you', npc: !!npc })); flash((who ? who + ' put on ' : 'Queued ') + '“' + s.title + '”.'); if (!J.cur) next(); else render(); }
function dropNpc() { const had = J.queue.length; J.queue = J.queue.filter(x => !x.npc); if (J.cur && J.cur.npc) next(); else if (had !== J.queue.length) render(); }
const playerMusic = () => !!((J.cur && !J.cur.npc) || J.queue.some(x => !x.npc));
function flash(m) { const o = J.o; if (o && o.announce) o.announce(m); const el = J.ov && J.ov.querySelector('#jkFlash'); if (el) { el.textContent = m; el.classList.add('on'); clearTimeout(flash.t); flash.t = setTimeout(() => el.classList.remove('on'), 2500); } else if (o && o.toast) o.toast(m); }
function render() {
  const ov = J.ov; if (!ov) return; const o = J.o, cost = o.cost || 1, slots = o.slots || 10, full = J.queue.length >= slots, cr = o.creditsNum(), songs = o.songs();
  const lists = [...new Set(songs.map(s => s.list || 'House songs'))];
  ov.innerHTML = `<div class="jk-modal" role="dialog" aria-modal="true" aria-labelledby="jkTitle">
    <div class="jk-header"><div class="jk-neon-strip jk-neon-top"></div><div class="jk-header-inner"><div class="jk-logo-block"><div class="jk-logo-icon" aria-hidden="true">🎵</div><div class="jk-logo-text"><div class="jk-logo-title" id="jkTitle">SPACE STYLE JAMS</div><div class="jk-logo-sub">${esc(o.name)}${o.location ? ' · ' + esc(o.location) : ''}</div></div></div>
      <div class="jk-header-right"><div class="jk-credits-pill"><span class="jk-credits-icon" aria-hidden="true">◈</span><span class="jk-credits-val">${esc(o.credits())}</span><span class="jk-credits-label">CREDITS</span></div><button class="jk-close-btn" id="jkCloseBtn" aria-label="Close the jukebox">✕</button></div></div><div class="jk-neon-strip jk-neon-bot"></div></div>
    <div class="jk-now-playing-section"><div class="jk-visualizer-wrap" aria-hidden="true"><canvas id="jkVisCanvas" width="420" height="60"></canvas></div>
      <div class="jk-now-playing-info"><div class="jk-np-label">NOW PLAYING</div><div class="jk-np-title" aria-live="polite">${J.cur ? esc(J.cur.title) : '— Put a song on —'}</div><div class="jk-np-artist">${J.cur ? esc(J.cur.artist || '') + (J.cur.by && J.cur.by !== 'you' ? ' · put on by ' + esc(J.cur.by) : '') : ''}</div></div>
      <div class="jk-playback-controls"><button class="jk-ctrl-btn jk-play-btn" id="jkPlayBtn" aria-label="${J.playing ? 'Pause' : 'Play'}">${J.playing ? '⏸' : '▶'}</button><button class="jk-ctrl-btn" id="jkSkipBtn" aria-label="Skip to the next song">⏭</button></div></div>
    <div class="jk-vol" style="display:flex;gap:10px;align-items:center;padding:6px 14px;flex-wrap:wrap"><label style="display:flex;gap:6px;align-items:center;font-size:.85rem">Your volume <input type="range" id="jkVol" min="0" max="1" step="0.05" value="${J.vol}" aria-label="Your jukebox volume"></label><label style="display:flex;gap:6px;align-items:center;font-size:.85rem"><input type="checkbox" id="jkMute"${J.mute ? ' checked' : ''}> Mute for me</label><span class="muted" style="font-size:.78rem">Louder the closer you stand.</span><span id="jkFlash" class="jk-flash" role="status"></span></div>
    <div class="jk-body"><div class="jk-catalogue"><div class="jk-section-hdr"><span class="jk-section-icon" aria-hidden="true">📀</span>CATALOGUE${o.addSong ? '<button class="jk-add" id="jkAdd" title="Upload a song to the fleet’s music">➕ Add a song</button>' : ''}<span class="jk-section-note">${cost}¢ per song</span></div>
      <div class="jk-song-list">${songs.length ? lists.map(L => `<div class="jk-section-hdr" style="font-size:.75rem;opacity:.8">${esc(L)}</div>` + songs.filter(s => (s.list || 'House songs') === L).map(s => `<div class="jk-song-row${full ? ' jk-song-disabled' : ''}"><div class="jk-song-info"><div class="jk-song-title">${esc(s.title)}</div><div class="jk-song-artist">${esc(s.artist || 'Unknown artist')}${s.from ? ' · from the ' + esc(s.from) : ''}</div>${s.genre ? `<div class="jk-song-genre">${esc(s.genre)}</div>` : ''}</div><div class="jk-song-dur">${esc(s.duration || '')}</div><button class="jk-queue-btn" data-jq="${esc(s.id)}" ${full || cr < cost ? 'disabled' : ''} aria-label="Queue ${esc(s.title)} for ${cost} credit${cost === 1 ? '' : 's'}">${full ? 'FULL' : cr < cost ? 'NO¢' : '+' + cost + '¢'}</button></div>`).join('')).join('')
        : `<div class="jk-empty-slot"><div class="jk-empty-icon" aria-hidden="true">📻</div><div class="jk-empty-text">No songs here yet.</div><div class="jk-empty-sub">Add songs to the fleet’s music (Menu → Settings → 🎵 Fleet music) and they play here.</div></div>`}</div></div>
      <div class="jk-right-panel"><div class="jk-section-hdr"><span class="jk-section-icon" aria-hidden="true">📋</span>QUEUE<span class="jk-section-note">${J.queue.length}/${slots}</span></div>
        <div class="jk-queue-list">${J.queue.length ? J.queue.map((s, i) => `<div class="jk-queue-row"><span class="jk-queue-pos">${i + 1}</span><span class="jk-queue-title">${esc(s.title)}${s.by !== 'you' ? ' <span class="muted">(' + esc(s.by) + ')</span>' : ''}</span>${s.by === 'you' ? `<button class="jk-dequeue-btn" data-jx="${i}" aria-label="Take ${esc(s.title)} off the queue">✕</button>` : ''}</div>`).join('') : '<div class="jk-queue-empty">The queue is empty</div>'}</div>
        <div class="jk-section-hdr jk-hdr-history"><span class="jk-section-icon" aria-hidden="true">🕐</span>RECENTLY PLAYED</div>
        <div class="jk-history-list">${J.hist.length ? J.hist.map(s => `<div class="jk-history-row"><span class="jk-history-bullet" aria-hidden="true">◈</span><span class="jk-history-title">${esc(s.title)}</span><span class="jk-history-artist">${esc(s.artist || '')}</span></div>`).join('') : '<div class="jk-queue-empty">Nothing played yet</div>'}</div>
        ${(o.gossip || []).length ? `<div class="jk-gossip-block"><div class="jk-gossip-text">“${esc(o.gossip[Math.floor(Date.now() / 60000) % o.gossip.length])}”</div></div>` : ''}</div></div>
    <div class="jk-footer"><div class="jk-footer-left"><div class="jk-cost-hint">${cost}¢ per song · the queue holds ${slots}</div></div><div class="jk-footer-lights" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<div class="jk-foot-light" style="animation-delay:${i * 0.12}s"></div>`).join('')}</div></div>
    <div class="jk-side-strip jk-side-left"></div><div class="jk-side-strip jk-side-right"></div></div>`;
  const q = s => ov.querySelector(s);
  q('#jkCloseBtn').onclick = close; q('#jkPlayBtn').onclick = () => J.playing ? pause() : J.cur ? resume() : next(); q('#jkSkipBtn').onclick = () => { if (J.cur || J.queue.length) next(); };
  if (q('#jkAdd')) q('#jkAdd').onclick = () => o.addSong();   // v0.234
  q('#jkVol').oninput = e => { J.vol = +e.target.value; applyGain(); if (o.saveVol) o.saveVol(J.vol, J.mute); }; q('#jkMute').onchange = e => { J.mute = e.target.checked; applyGain(); if (o.saveVol) o.saveVol(J.vol, J.mute); };
  ov.querySelectorAll('[data-jq]').forEach(b => b.onclick = () => { const s = o.songs().find(x => x.id === b.dataset.jq); if (s) queueSong(s); });
  ov.querySelectorAll('[data-jx]').forEach(b => b.onclick = () => { J.queue.splice(+b.dataset.jx, 1); render(); });
  vis();
}
function vis() { cancelAnimationFrame(J.anim); const cv = J.ov && J.ov.querySelector('#jkVisCanvas'); if (!cv) return; const x = cv.getContext('2d'), W = cv.width, H = cv.height, N = 32;
  (function tick() { if (!J.ov) return; if (!calm()) J.anim = requestAnimationFrame(tick); x.clearRect(0, 0, W, H); const d = new Uint8Array(N);
    if (J.an && J.playing) J.an.getByteFrequencyData(d); else { const t = Date.now() * 0.001; for (let i = 0; i < N; i++) d[i] = J.playing ? Math.max(20, 40 + 80 * Math.sin(t * 2 + i * 0.4) * Math.sin(t * 0.7 + i * 0.2)) : 8 + 12 * Math.sin(t * 0.5 + i * 0.3); }
    const bw = W / N; for (let i = 0; i < N; i++) { const v = d[i] / 255, bh = Math.max(2, v * H), hue = (i / N * 200 + (calm() ? 0 : Date.now() * 0.05)) % 360, al = J.playing ? 0.85 : 0.3; x.fillStyle = `hsla(${hue},100%,60%,${al})`; x.fillRect(i * bw + 1, H / 2 - bh / 2, bw - 2, bh / 2); x.fillStyle = `hsla(${hue},100%,40%,${al * 0.5})`; x.fillRect(i * bw + 1, H / 2, bw - 2, bh / 2); }
    x.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1); })(); }
function open(o) { ensureCSS(); J.o = o; if (o.vol != null) J.vol = o.vol; if (o.mute != null) J.mute = !!o.mute; if (J.ov) J.ov.remove(); const ov = J.ov = document.createElement('div'); ov.className = 'jk-overlay'; ov.addEventListener('click', e => { if (e.target === ov) close(); }); ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }); document.body.appendChild(ov); render(); const b = ov.querySelector('.jk-queue-btn:not([disabled])') || ov.querySelector('#jkCloseBtn'); if (b) b.focus(); }
function close() { cancelAnimationFrame(J.anim); if (J.ov) { J.ov.remove(); J.ov = null; } if (J.o && J.o.onClose) J.o.onClose(); }
function setup(o) { J.o = o; if (o.vol != null) J.vol = o.vol; if (o.mute != null) J.mute = !!o.mute; }   // the room sets it up so others can queue songs without the panel open
function stop() { close(); J.queue = []; J.cur = null; J.playing = false; if (J.audio) { try { J.audio.pause(); } catch (e) {} J.audio = null; } J.o = null; }
function sync(ref) {   // a fleetmate's room: play what the host is playing, from where they are in it
  if (!J.o) return; if (!ref) { if (J.cur && J.remote) { J.cur = null; J.remote = false; if (J.audio) { try { J.audio.pause(); } catch (e) {} } render(); } return; }
  const s = J.o.songs().find(x => x.id === ref.id); if (!s) return;
  if (J.cur && J.cur.id === ref.id && J.remote && Math.abs((J.refT0 || 0) - ref.t0) < 60000) {   // v0.271: the same song: no catching up unless a minute out; a host's pause is a pause
    if (ref.paused) { if (J.playing) pause(); } else if (!J.playing && J.audio && J.audio._song === ref.id) { J.refT0 = ref.t0; resumeAt(ref.t0); } return; }
  if (!J.cur && J.endedKey === ref.id + '|' + ref.t0) return;   // we finished this one a little early: wait for the host's next song, don't play it again
  if (ref.paused) return; J.remote = true; J.queue = []; playSong(s, 0, ref.t0); }
root.JUKE = { open, setup, close, stop, sync, skip: () => { if (J.cur) next(); }, vol: (v, m) => { if (v != null) J.vol = Math.max(0, Math.min(1, v)); if (m != null) J.mute = !!m; applyGain(); if (J.o && J.o.saveVol) J.o.saveVol(J.vol, J.mute); }, getVol: () => ({ vol: J.vol, mute: J.mute }), now: () => J.cur && J.audio && J.audio._song === J.cur.id ? { id: J.cur.id, title: J.cur.title, t0: J.t0, paused: !J.playing } : null, queue: (s, who) => queueSong(s, who), queueNpc: (s, who) => queueSong(s, who, true), dropNpc, playerMusic, proximity: v => { J.prox = Math.max(0, Math.min(1, v)); applyGain(); }, state: () => ({ cur: J.cur && J.cur.title, playing: J.playing, queue: J.queue.length, level: level(), open: !!J.ov }), isOpen: () => !!J.ov };
})(typeof window !== 'undefined' ? window : globalThis);
