/* SPACED: Manifest — Take Command (v0.348): the pop-up when a fight reaches us, and the choice while planning. The rules are in js/command.js. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { HOME, UI, closeSheet, esc, openBattlePrep, openSheet, renderAll, tip } from '../ui.js';
import { intelCard } from './intel.js';
export { cmdBar, cmdPrefHTML, cmdWatch, hazardCmdHTML, wireCmd };
const C = () => HOME.command;
function cmdWatch() {   // the clock is waiting on a fight: ask, once nothing else is open
  if (!HOME || !HOME.S || !C() || !C().waiting() || UI.inBattle || UI.sheet || window.SIM !== HOME) return; if (!C().live() || UI.cmdLater === C().waiting().at + C().waiting().key) return; ask(); }
/* closed the pop-up without choosing: a bar keeps the question where the warning was, so you can look round first */
function cmdBar(el) { const w = C() && C().waiting(); if (!w || window.SIM !== HOME || UI.cmdLater !== w.at + w.key) return false; if (!el.querySelector('#cmdback')) { el.innerHTML = `<div class="hazbar" role="status"><span class="hzicon" aria-hidden="true">⚔</span><span style="flex:1;min-width:0"><strong>A fight is waiting for you.</strong> <span class="muted">Time stands still until you answer.</span></span><button class="btn small primary" id="cmdback">Answer</button></div>`; el.querySelector('#cmdback').onclick = () => { UI.cmdLater = null; ask(); }; } return true; }
function ask() {
  const w = C().waiting(), o = HOME.intel.find(w.key); UI.cmdLater = w.at + w.key; if (!o) { C().auto(); return; } const mate = w.src === 'sortie', so = mate && (HOME.S.sorties || []).find(s => s.id === w.id); AUDIO.play('klaxon'); tip('panel:command');
  openSheet(`<h2>⚔ ${mate ? 'We’re there' : 'They’re here'}</h2><p>${mate ? 'We’ve reached ' + esc(o.name) + '.' : esc(o.name.replace(/^./, c => c.toUpperCase())) + ' have reached us.'} Time waits while you decide.</p>${intelCard(w.key) || `<p>About ${HOME.intel.foes(w.key).length} ships.</p>`}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn primary" id="cmdgo">⚔ Take command</button><button class="btn" id="cmdauto">Let the crew handle it</button></div>
    <p class="muted small" style="margin:6px 0 0">In command, you fight it turn by turn, and winning pays about a quarter more. Lose or pull out and it counts. There are no second tries.</p>${w.planned || so ? '' : cmdPrefHTML()}`, sh => {
    const done = f => { closeSheet(); f(); };
    sh.querySelector('#cmdgo').onclick = () => done(() => openBattlePrep(C().setup())); sh.querySelector('#cmdauto').onclick = () => done(() => { AUDIO.play('confirm'); C().auto(); renderAll(); }); wireCmd(sh); }); }
/* the setting: three buttons */
function cmdPrefHTML() { if (!C() || !C().on()) return ''; return `<fieldset style="border:0;padding:0;margin:10px 0 0"><legend class="small"><strong>When a fight reaches us that we didn’t plan</strong></legend><div class="pal" role="radiogroup" aria-label="When a fight reaches us that we didn’t plan">${C().PREFS.map(([k, l]) => `<button role="radio" aria-checked="${C().pref() === k}" aria-pressed="${C().pref() === k}" data-cmdpref="${k}">${esc(l)}</button>`).join('')}</div></fieldset>`; }
/* on the bridge's decision, before they arrive */
function hazardCmdHTML(h, K) { if (!C() || !C().on() || !K.base.fight || window.SIM !== HOME) return ''; const v = h.cmd === true ? 'me' : h.cmd === false ? 'crew' : '', dflt = C().pref() === 'never' || (C().pref() === 'big' && !C().big(h.str)) ? 'crew' : 'me', cur = v || dflt;
  setTimeout(() => tip('panel:command'), 0); return `<fieldset class="hzstep"><legend>If it comes to a fight</legend><div class="optlist" role="radiogroup" aria-label="If it comes to a fight">${[['me', '⚔ I’ll command', 'You fight it turn by turn. Time waits, and winning pays about a quarter more.'], ['crew', 'Let the crew handle it', 'Settled in a moment, by our guns and armour against theirs.']].map(([k, l, n]) => `<button role="radio" aria-checked="${cur === k}" data-hzcmd="${k}"><strong>${l}</strong><br><span class="muted" style="font-size:.85rem">${n}</span></button>`).join('')}</div></fieldset>`; }
function wireCmd(sh) { const on = (sel, f) => sh.querySelectorAll(sel).forEach(b => b.onclick = () => { f(b); AUDIO.play('click'); b.parentElement.querySelectorAll('button').forEach(x => { x.setAttribute('aria-checked', String(x === b)); if (x.hasAttribute('aria-pressed')) x.setAttribute('aria-pressed', String(x === b)); }); });
  on('[data-cmdpref]', b => C().setPref(b.dataset.cmdpref)); on('[data-hzcmd]', b => { if (HOME.S.hazard) HOME.S.hazard.cmd = b.dataset.hzcmd === 'me'; }); }
