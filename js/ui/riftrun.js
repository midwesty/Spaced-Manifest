/* SPACED: Manifest — going into the Rift's pockets for real (v0.391): the card with the four lights, the way in, the hunt with our own ship, and the short films between. The rules are js/riftrun.js, the words data/rift.json (go). */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { D, HOME, S, UI, announce, closeSheet, esc, focusSel, openSheet, renderAll, save, tip, toast } from '../ui.js';
import { boardWatch } from './boarding.js';
export { riftGoBtn, riftPockets, riftWatch, runGo, runMark };
const Q = () => (window.SIM && SIM.riftRun && SIM.riftRun.on() ? SIM.riftRun : null), W = () => D.rift.go.words;
/* ---------- the card: four places in a row, where we are in this one, and the button ---------- */
const WORD = { quiet: ['✓', 'Quiet'], awake: ['▶', 'Awake'], asleep: ['○', 'Asleep'] };
function riftGoBtn() { const R = Q(), p = R && R.next(); if (!p) return ''; const w = R.enterWhy(), on = R.peek().step === 'keepers'; return `<button class="btn small${w ? '' : ' primary'}" data-rift="go"${w ? ` aria-disabled="true" title="${esc(w)}"` : ''}>${on ? '⚔ ' + esc(W().on) : '🌀 ' + esc(W().go) + ': ' + esc(p.name)} · ${R.fuel()} fuel</button>`; }
function riftPockets(at) {
  const R = Q(); if (!R) return ''; setTimeout(() => tip('panel:riftpockets'), 0); const p = R.next(), s = R.peek(), w = R.enterWhy(), mw = R.markWhy(), L = R.row();
  return `<ul class="riftrow four" aria-label="The four places in the Rift">${L.map(q => `<li class="${q.k === 'quiet' ? 'got' : q.k === 'awake' ? 'now' : 'no'}"><span aria-hidden="true">${q.k === 'asleep' ? '?' : q.icon}</span><b>${q.k === 'asleep' ? 'Not yet' : esc(q.name)}</b><small>${WORD[q.k][0]} ${WORD[q.k][1]}</small></li>`).join('')}</ul>
    ${p ? `<p style="margin:0 0 6px">${esc(p.about)}</p>${p.parts ? `<ol class="plain riftparts">${p.parts.map((t, i) => { const d = s.step === 'keepers' && i === 0, n = s.step === 'keepers' ? i === 1 : i === 0; return `<li>${d ? '<span class="ok">✓</span>' : n ? '▶' : '○'} ${esc(t)}${d ? ' <span class="muted small">done</span>' : ''}</li>`; }).join('')}</ol>` : ''}<p class="muted small" style="margin:0 0 8px">${esc(W().time)}</p>` : `<p>${esc(W().allQuiet)}</p>`}
    ${p && p.built ? (at ? riftGoBtn() : '') + (w && at ? `<p class="muted small" style="margin:4px 0 0">${esc(w)}</p>` : '') : p ? `<p style="margin:0">CAM: “${esc(W().soonCam)}”</p>` : ''}
    ${R.canMark() ? `<div class="riftmark"><p class="small" style="margin:10px 0 4px">${esc(W().markAbout)}</p><button class="btn small" data-rift="mark"${mw ? ` aria-disabled="true" title="${esc(mw)}"` : ''}>◈ Take the Drive to Mark ${R.ROMAN[SIM.rift.mark()]} · ${Object.values(R.markCost())[0]} Shearglass</button>${mw ? `<p class="muted small" style="margin:4px 0 0">${esc(mw)}</p>` : ''}</div>` : ''}`; }
function runMark() { const R = Q(), w = R ? R.markUp() : 'Not now.'; if (w) { AUDIO.play('error'); return toast(w); } AUDIO.play('confirm'); renderAll(); focusSel('#riftcard'); }
/* ---------- the films. Each has its words; with no 3D the words come alone ---------- */
function film(mode, n, then) {
  const key = mode === 'enter' && Q() && Q().peek().step === 'keepers' ? 'again' : mode, lines = D.rift.go.scenes[key] || [], back = () => { UI.inBattle = false; if (then) then(); else renderAll(); }; closeSheet(true); UI.inBattle = true; if (mode === 'enter') tip('panel:riftpockets');
  if (window.RIFTJUMP && window.RIFTLIGHTS && V3D && V3D.ok && !UI.settings.flat) { AUDIO.play(mode === 'dock' ? 'rumble' : 'rift_jump'); try { return void window.RIFTJUMP.play({ mode: key, n, S, D, calm: UI.settings.calm, lines, done: back }); } catch (e) { console.warn('rift film:', e); } }
  UI.inBattle = false; openSheet(`<h2>🌀 The Rift</h2>${lines.map(l => `<p>${esc(l)}</p>`).join('')}<button class="btn primary" id="rlok">Go on</button>`, sh => { sh.querySelector('#rlok').onclick = () => { closeSheet(); back(); }; }); }
/* ---------- going in ---------- */
function runGo() { const R = Q(), w = R ? R.enter() : 'Not now.'; if (w) { AUDIO.play('error'); return toast(w); } save().catch(() => {}); const n = R.peek().clear; film('enter', n, () => (R.peek().step === 'keepers' ? aboard() : hunt())); }
function hunt() {
  const R = Q(); let B; try { B = BATTLE.start(R.huntSetup(), D); } catch (e) { console.warn(e); renderAll(); return toast('That couldn’t start: ' + (e.message || e)); } UI.inBattle = true; tip('panel:hunt'); AUDIO.play('klaxon');
  UI.huntNow = BVIEW.open({ B, D, S: HOME.S, settings: UI.settings, sound: id => AUDIO.play(id), music: id => AUDIO.music(id), announce, toast, done: r => { const out = R.hunted(r); save().catch(() => {}); return { rift: out }; }, closed: q => { UI.inBattle = false; UI.huntNow = null; AUDIO.music('ship'); if (q && q.hunt === 'on' && R.peek().step === 'keepers') return aboard(); renderAll(); setTimeout(riftWatch, 200); } }); }
function aboard() { const R = Q(); film('dock', 0, () => { const w = R.keepers(); renderAll(); if (w) return toast(w); save().catch(() => {}); UI.brdLater = null; boardWatch(); }); }
/* ---------- anything still to show: coming home, or being put back, then what we brought out to read ---------- */
function riftWatch() {
  const R = Q(); if (!R || window.SIM !== HOME || UI.inBattle || UI.sheet || (HOME.boarding && HOME.boarding.waiting())) return; const s = R.peek(); if (!s.show && !s.told) return;
  if (s.show) { const k = R.shown(); save().catch(() => {}); return film(k, k === 'out' ? Math.max(0, s.clear - 1) : s.clear, () => { renderAll(); setTimeout(riftWatch, 150); }); }
  const p = R.told(); save().catch(() => {}); if (!p || !p.page) return; AUDIO.play('mission_success'); openSheet(`<h2>${p.icon} ${esc(p.page.title)}</h2>${p.page.lines.map(l => `<p>${esc(l)}</p>`).join('')}<div class="row" style="gap:8px"><button class="btn primary" id="rlok">Done</button><button class="btn" id="rlcard">See the four places</button></div>`, sh => { sh.querySelector('#rlok').onclick = () => { closeSheet(); renderAll(); }; sh.querySelector('#rlcard').onclick = () => { closeSheet(); UI.tab = 'missions'; UI.spaceSeg = 'missions'; renderAll(); focusSel('#riftcard'); }; }); }
