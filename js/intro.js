/* SPACED: Manifest — the opening logos and the main menu (v0.242; v0.344: the logos play in 3D from js/logos.js, the ones drawn here are the fallback;
   the menu sits over js/menuscene.js).
   BOPware: the green sphere with its orbiting rings and the name (the logo only, no boot screen).
   Better Off Published: a vinyl record peels in from the left like a tyre, skidding and smoking; the words streak in from the
   right; they collide; the record drops flat behind the words and the needle drops; GAMES slides up and lights on the beat.
   Any key or tap skips. With reduce motion each logo simply fades in and out. Colours, words and timings are in data/opening.json. */
(function (root) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = () => document.body.classList.contains('calm') || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const wait = ms => new Promise(r => setTimeout(r, ms));
const anim = (el, kf, o) => el && el.animate ? el.animate(kf, Object.assign({ fill: 'forwards', easing: 'ease-out' }, o)) : null;

function logos(O, ui) {   // resolves when the logos are done or skipped
  return new Promise(resolve => {
    const ov = document.createElement('div'); ov.className = 'oplogo'; ov.setAttribute('role', 'img'); ov.setAttribute('aria-label', 'BOPware, then Better Off Published Games. Press any key to skip.'); document.body.appendChild(ov);
    let done = false; const finish = () => { if (done) return; done = true; document.removeEventListener('keydown', skip, true); ov.removeEventListener('pointerdown', skip); anim(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }); resolve(); setTimeout(() => ov.remove(), 260); };
    const skip = e => { if (e) { e.preventDefault(); e.stopPropagation(); } finish(); };
    document.addEventListener('keydown', skip, true); ov.addEventListener('pointerdown', skip);
    (async () => { let ok = false; if (root.LOGOS) try { ok = await root.LOGOS.play(ov, O, ui, () => done); } catch (e) { console.warn('logos:', e); } if (ok || done) return finish(); if (O.bopware) await bopware(ov, O.bopware, () => done); if (!done && O.bop) await bop(ov, O.bop, ui, () => done); finish(); })(); });
}

async function bopware(ov, B, gone) {
  const c = B.colors || {}; ov.style.background = c.bg || '#05080a';
  ov.innerHTML = `<div class="opbw" style="--bwp:${c.primary || '#39ff14'};--bwd:${c.dim || '#1a7a09'};--bwa:${c.accent || '#80ff60'};--bwg:${c.glow || 'rgba(57,255,20,.4)'}"><div class="opsphere"><div class="opcore"></div><div class="opring"></div><div class="opring"></div><div class="opring"></div></div><div class="opbwname">${esc(B.name || 'BOPWARE')}</div></div>`;
  const ms = B.ms || 3000, box = ov.querySelector('.opbw');
  if (calm()) { anim(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); await wait(ms - 400); if (gone()) return; anim(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }); await wait(400); return; }
  anim(ov.querySelector('.opsphere'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 800 });
  anim(ov.querySelector('.opbwname'), [{ opacity: 0, letterSpacing: '.8em' }, { opacity: 1, letterSpacing: '.3em' }], { duration: 600, delay: 300 });
  await wait(ms - 500); if (gone()) return; anim(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }); await wait(500);
}

async function bop(ov, B, ui, gone) {
  const c = B.colors || {}, snd = id => { if (ui && ui.sound) ui.sound(id); }, title = String(B.title || 'BETTER OFF PUBLISHED'), sub = String(B.sub || 'GAMES');
  ov.style.background = c.bg || '#0b0907';
  ov.innerHTML = `<div class="opbop" style="--cream:${c.cream || '#f3e6c8'};--red:${c.red || '#d0302a'};--vinyl:${c.vinyl || '#151313'};--smoke:${c.smoke || '#cfc6b8'}">
    <div class="opstage"><div class="opskid"></div><div class="opvinylwrap"><div class="opvinyl"><div class="oplabel"><span>${esc(B.label || 'BOP')}</span></div></div></div>
      <div class="optitle">${[...title].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}<i class="opspeed"></i></div>
      <div class="opsub">${[...sub].map((ch, i) => `<span style="--i:${i}">${esc(ch)}</span>`).join('')}</div><div class="oparm"></div><div class="opfx"></div></div></div>`;
  const q = s => ov.querySelector(s), ms = B.ms || 3500, stage = q('.opbop'), wrap = q('.opvinylwrap'), vinyl = q('.opvinyl'), t = q('.optitle'), subEl = q('.opsub'), arm = q('.oparm'), skid = q('.opskid'), fx = q('.opfx');
  if (calm()) { for (const el of [wrap, t]) anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); await wait(700); anim(subEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); await wait(ms - 1100); if (gone()) return; anim(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }); await wait(400); return; }
  const puff = (x, y, n, big) => { for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.className = 'opsmoke'; p.style.left = x + 'px'; p.style.top = y + 'px'; fx.appendChild(p); const dx = (Math.random() - (big ? 0.5 : 0.9)) * (big ? 140 : 80), dy = -20 - Math.random() * (big ? 70 : 40), s = 0.6 + Math.random() * (big ? 1.8 : 1);
      anim(p, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0.85 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${s})`, opacity: 0 }], { duration: 700 + Math.random() * 500, easing: 'ease-out' }); setTimeout(() => p.remove(), 1300); } };
  const spark = (x, y, n) => { for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.className = 'opspark'; p.style.left = x + 'px'; p.style.top = y + 'px'; fx.appendChild(p); const dx = -30 - Math.random() * 90, dy = -10 - Math.random() * 50;
      anim(p, [{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx}px, ${dy + 40}px)`, opacity: 0 }], { duration: 400 + Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)' }); setTimeout(() => p.remove(), 800); } };
  const W = ov.clientWidth || 800, R = vinyl.getBoundingClientRect(), recW = R.width || 180;
  t.style.opacity = '0'; subEl.style.opacity = '0';   // v0.260: hidden until their entrance, so they only arrive once
  // 1. the record peels out from the left on its edge, smoking, sparking, leaving a skid mark
  snd('screech'); anim(wrap, [{ transform: `translateX(${-W * 0.62}px)` }, { transform: 'translateX(-12px)', offset: 0.82 }, { transform: 'translateX(6px)' }], { duration: 1100, easing: 'cubic-bezier(.15,.7,.3,1)' });
  anim(vinyl, [{ transform: 'rotate(-1440deg)' }, { transform: 'rotate(-40deg)', offset: 0.8 }, { transform: 'rotate(8deg)', offset: 0.9 }, { transform: 'rotate(0deg)' }], { duration: 1100, easing: 'cubic-bezier(.15,.7,.3,1)' });
  anim(skid, [{ width: '0px', opacity: 0.9 }, { width: (W * 0.5) + 'px', opacity: 0.7 }], { duration: 1000, easing: 'cubic-bezier(.15,.7,.3,1)' });
  const smokeT = setInterval(() => { const r = wrap.getBoundingClientRect(), o = ov.getBoundingClientRect(); puff(r.left - o.left + 10, r.bottom - o.top - 8, 2, false); spark(r.left - o.left + recW * 0.4, r.bottom - o.top - 4, 2); }, 70);
  // 2. the words streak in from the right with speed lines
  setTimeout(() => { t.style.opacity = ''; anim(t, [{ transform: `translateX(${W * 0.7}px) skewX(-22deg)`, opacity: 0 }, { transform: 'translateX(0) skewX(-14deg)', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.3,.9,.4,1)' }); anim(q('.opspeed'), [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 300 }); }, 600);
  setTimeout(() => snd('scratch'), 820);
  await wait(1150); clearInterval(smokeT); if (gone()) return;
  // 3. collision: a smoke puff, a hit, a beat of stillness (no flash)
  { const r = t.getBoundingClientRect(), o = ov.getBoundingClientRect(); puff(r.left - o.left, r.top - o.top + r.height / 2, 14, true); } snd('impact'); stage.classList.add('ophit'); await wait(140); stage.classList.remove('ophit'); if (gone()) return;
  // 4. the record drops flat behind the words; the letters bounce and snap straight
  anim(wrap, [{ transform: 'translateX(6px)' }, { transform: 'translateX(0) translateY(-6px)' }], { duration: 380, easing: 'ease-in-out' }); wrap.classList.add('opflat');
  anim(vinyl, [{ transform: 'rotateX(0deg) scale(1)' }, { transform: 'rotateX(64deg) scale(1.8)' }], { duration: 420, easing: 'cubic-bezier(.4,1.4,.6,1)' });
  anim(t, [{ transform: 'skewX(-14deg)' }, { transform: 'skewX(6deg)', offset: 0.5 }, { transform: 'skewX(0deg)' }], { duration: 420, easing: 'ease-out' });
  t.querySelectorAll('span').forEach((s, i) => anim(s, [{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)', offset: 0.4 }, { transform: 'translateY(0)', offset: 0.75 }, { transform: 'translateY(-3px)', offset: 0.9 }, { transform: 'translateY(0)' }], { duration: 520, delay: i * 18, easing: 'ease-out' }));
  await wait(460); if (gone()) return;
  // 5. the record turns slowly; the needle drops with a crackle
  anim(vinyl, [{ transform: 'rotateX(64deg) scale(1.8) rotate(0deg)' }, { transform: 'rotateX(64deg) scale(1.8) rotate(140deg)' }], { duration: 2400, easing: 'linear' });
  anim(arm, [{ transform: 'rotate(-38deg)', opacity: 0 }, { transform: 'rotate(-4deg)', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.3,1.4,.6,1)' }); setTimeout(() => snd('crackle'), 300);
  await wait(420); if (gone()) return;
  // 6. GAMES slides up underneath and lights on the beat of a short guitar sting
  subEl.style.opacity = ''; anim(subEl, [{ transform: 'translateY(28px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,1.3,.5,1)' }); snd('sting');
  subEl.querySelectorAll('span').forEach((s, i) => setTimeout(() => s.classList.add('on'), 260 + i * 130));
  await wait(Math.max(600, ms - 1150 - 140 - 460 - 420 - 400)); if (gone()) return;
  anim(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }); await wait(400);
}

/* ---------- the main menu: the title over your own ship drifting in space ---------- */
function menu(o) {   // o: { O (opening data), save: { name, day } | null, ship (fn(host) → { where: [title, line], dispose }), version, on: { cont, newShip, saves, fleet, settings, help, whatsNew }, music(name|null) }
  const M = o.O.menu || {}, el = document.createElement('div'); el.className = 'mmenu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Main menu');
  const credits = (o.O.credits || []).map(c => `<li><span>${esc(c.role)}</span> <strong>${esc(c.name)}</strong></li>`).join('');
  const ic = (n, z) => root.GICON ? root.GICON(n, z || 22) : '', btn = (id, icon, label, sub, big, off) => `<button class="mmbtn${big ? ' primary' : ''}" id="${id}"${off ? ` disabled title="${esc(off)}"` : ''}>${ic(icon, big ? 28 : 22)}<span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
  el.innerHTML = `<div class="mmbg" id="mmbg"></div><div class="mmstars" aria-hidden="true"></div><div class="mmshade" aria-hidden="true"></div>
    <div class="mmbody"><h1 class="mmtitle"><span>${esc(M.title || 'SPACED')}</span><small>${esc(M.subtitle || 'MANIFEST')}</small></h1>${M.tagline ? `<p class="mmtag">${esc(M.tagline)}</p>` : ''}
      <nav class="mmnav" aria-label="Main menu">
        ${o.save ? btn('mmgo', 'play', 'Continue', o.save.name + (o.save.day != null ? ' · day ' + o.save.day : ''), true) : ''}
        ${btn('mmnew', 'plus', 'New ship', o.save ? '' : M.newLine || 'Wake up. Everyone else is asleep.', !o.save)}
        ${btn('mmsaves', 'save', 'Saved games')}
        ${btn('mmfleet', 'fleet', 'Fleet', '', false, o.save ? '' : 'Start or load a ship first')}
        <div class="mmhalf">${btn('mmset', 'gear', 'Settings')}${btn('mmproto', 'flask', 'Prototypes')}${btn('mmhelp', 'book', 'How to play')}${btn('mmnews', 'news', 'What’s new')}</div>
      </nav><p class="mmfoot"><span class="mmver">v${esc(o.version || '')}</span><button class="linkish" id="mmcred">Credits</button></p></div>
    <p class="mmwhere" id="mmwhere" hidden></p>
    <div class="mmcredits" id="mmcredits" hidden role="region" aria-label="Credits"><h2>Credits</h2><ul>${credits}</ul><button class="mmbtn" id="mmcredx"><span>Back</span></button></div>`;
  document.body.appendChild(el); document.body.classList.add('inmenu');
  let stopShip = null; try { stopShip = o.ship ? o.ship(el.querySelector('#mmbg')) : null; } catch (e) { stopShip = null; } if (!stopShip) el.classList.add('noship'); else if (stopShip.where) { const w = el.querySelector('#mmwhere'); w.hidden = false; w.innerHTML = `<b>${esc(stopShip.where[0])}</b>${esc(stopShip.where[1])}`; stopShip = stopShip.dispose; }
  if (o.music) o.music(M.music || 'menu');
  const close = () => { try { if (stopShip) stopShip(); } catch (e) {} if (o.music) o.music(null); document.body.classList.remove('inmenu'); el.remove(); document.removeEventListener('keydown', onKey, true); };
  const go = k => () => { if (k === 'cred') { el.querySelector('#mmcredits').hidden = false; el.querySelector('#mmcredx').focus(); return; } const f = o.on[k]; if (!f) return; if (k !== 'settings' && k !== 'saves' && k !== 'help' && k !== 'whatsNew' && k !== 'protos') close(); f(close); };
  const map = { mmgo: 'cont', mmnew: 'newShip', mmsaves: 'saves', mmproto: 'protos', mmfleet: 'fleet', mmset: 'settings', mmhelp: 'help', mmnews: 'whatsNew', mmcred: 'cred' };
  for (const id in map) { const b = el.querySelector('#' + id); if (b) b.onclick = go(map[id]); }
  el.querySelector('#mmcredx').onclick = () => { el.querySelector('#mmcredits').hidden = true; el.querySelector('#mmcred').focus(); };
  const onKey = e => { if (!document.body.contains(el) || document.querySelector('.sheet-back')) return; const bs = [...el.querySelectorAll('.mmnav .mmbtn:not([disabled]), #mmcred')]; const i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (bs[(i + 1) % bs.length] || bs[0]).focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); (bs[(i - 1 + bs.length) % bs.length] || bs[0]).focus(); }
    else if (e.key === 'Escape' && !el.querySelector('#mmcredits').hidden) { el.querySelector('#mmcredits').hidden = true; el.querySelector('#mmcred').focus(); } };
  document.addEventListener('keydown', onKey, true);
  const first = el.querySelector('.mmnav .primary'); if (first) first.focus();
  return { close, el };
}
root.INTRO = { logos, menu };
})(typeof window !== 'undefined' ? window : globalThis);
