/* SPACED: Manifest — the look editor (v0.195), shared by the captain's record and Edit appearance on every card. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { D, S, UI, closeSheet, esc, focusSel, openSheet, renderAll, tip, toast } from '../ui.js';
import { portrait } from './art.js';
export { lookEditorHTML, lookPreviewHTML, lookPreviewRun, openLookEditor, randomLook, wireLookEditor };
/* ---------- v0.195: the look editor, shared by the captain's record and Edit appearance on anyone's card ---------- */
function lookEditorHTML(look, opts) {
  const L = D.story.looks, LB = L.labels || {}, lab = (k, v) => (LB[k] && LB[k][v]) || (v === 'none' ? 'None' : String(v).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())); opts = opts || {};
  const sw = (key, list, title) => `<h3 class="lehd">${title}</h3><div class="swatches" role="radiogroup" aria-label="${esc(title)}">${[...new Set(list)].map((col, i) => `<button type="button" class="swatch" role="radio" aria-checked="${look[key] === col}" aria-label="${esc(title)}: ${esc(((LB[key] || {})[col]) || 'option ' + (i + 1))}" data-lk="${key}" data-lv="${col}" style="background:${col}"></button>`).join('')}</div>`;
  const sel = (key, list, title) => `<label class="field"><span>${title}</span><select data-lsel="${key}">${[...new Set(list)].map(v => `<option value="${esc(v)}"${look[key] === v ? ' selected' : ''}>${esc(lab(key, v))}</option>`).join('')}</select></label>`;
  return `<div class="legrid">${sw('skin', L.skin, 'Skin')}${sw('hair', L.hair.concat(L.dyed || []), 'Hair colour')}
    <div class="row lerow">${sel('hairStyle', L.hairStyle, 'Hair style')}${sel('faceShape', L.faceShape || ['oval'], 'Face shape')}</div>
    ${sw('eyes', L.eyes || ['#3b2a1a'], 'Eye colour')}
    <div class="row lerow">${sel('build', L.build || ['average'], 'Build')}<label class="field"><span>Height <output id="lehv">${Math.round((look.height || 1) * 100)}%</output></span><input type="range" min="0.88" max="1.12" step="0.01" value="${look.height || 1}" data-lrange="height" aria-label="Height"></label></div>
    <div class="row lerow">${sel('face', L.face, 'Facial hair')}${sel('acc', L.acc, 'Accessory')}</div>
    ${sw('suit', L.suit, opts.suitTitle || 'Their own clothes (and suit) colour')}${L.pants ? sw('pants', L.pants, 'Trousers off duty') : ''}</div>`; }
function wireLookEditor(root, look, redraw) {
  root.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { look[b.dataset.lk] = b.dataset.lv; redraw(`[data-lk="${b.dataset.lk}"][data-lv="${b.dataset.lv}"]`); });
  root.querySelectorAll('[data-lsel]').forEach(x => x.onchange = () => { look[x.dataset.lsel] = x.value; redraw(`[data-lsel="${x.dataset.lsel}"]`); });
  root.querySelectorAll('[data-lrange]').forEach(x => x.oninput = () => { look[x.dataset.lrange] = +x.value; const o = root.querySelector('#lehv'); if (o) o.textContent = Math.round(+x.value * 100) + '%'; redraw(null, true); }); }
function randomLook(gender) { const L = D.story.looks, pick = a => a[Math.floor(Math.random() * a.length)];
  return { skin: pick(L.skin), hair: Math.random() < 0.08 && L.dyed ? pick(L.dyed) : pick(L.hair), hairStyle: pick(L.hairStyle), suit: pick(L.suit), pants: L.pants ? pick(L.pants) : undefined, build: pick(L.build || ['average']), height: Math.round((0.92 + Math.random() * 0.16) * 100) / 100, eyes: pick(L.eyes || ['#3b2a1a']), faceShape: pick(L.faceShape || ['oval']),
    face: gender === 'man' && Math.random() < 0.5 ? pick((L.face || ['none']).filter(f => f !== 'none')) : 'none', acc: pick(L.acc) }; }
const LPREV = [['own', 'Own clothes'], ['uniform', 'On shift'], ['sleep', 'Asleep'], ['space', 'Space suit']];
function previewLook(look, kind, pdept) {   // what they'd wear, for the preview
  const O = D.life.outfits || {}; if (kind === 'sleep') return Object.assign({}, look, { suit: O.sleep || '#8aa0c0', style: O.sleepStyle || 'pjs' });
  if (kind === 'space') return Object.assign({}, look, { suit: (O.uniform || {}).eva || '#d96a2e', style: 'spacesuit' });
  if (kind === 'uniform') { const d = pdept || 'command'; return Object.assign({}, look, { suit: (O.uniform || {})[d] || look.suit, style: (O.styles || {})[d] || 'jumpsuit' }); }
  return Object.assign({}, look, { style: 'street', pants: look.pants || (O.streetPants || ['#2e4a6e'])[0] }); }
function lookPreviewHTML(id) { return `<div class="lepreview"><div class="le3d" id="${id}"></div><div class="row" style="gap:6px;justify-content:center;flex-wrap:wrap;margin-top:4px"><label class="field" style="max-width:160px"><span class="sr-only">Preview outfit</span><select id="${id}w">${LPREV.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
  <label class="field" style="max-width:190px"><span class="sr-only">Preview a body change</span><select id="${id}m"><option value="">No body changes</option>${D.exposures.types.map(t => `<option value="${t.id}">Preview: ${esc(t.name)} tier 3</option>`).join('')}</select></label></div></div>`; }
function lookPreviewRun(root, id, getLook, dept, keepMuts) {   // starts (or refreshes) the turntable
  const host = root.querySelector('#' + id); if (!host || !window.V3D || !V3D.ok || !V3D.figureView) { if (host) host.remove(); return () => {}; }
  if (!host._fv) host._fv = V3D.figureView(host); const fv = host._fv; if (!fv) return () => {};
  const w = root.querySelector('#' + id + 'w'), m = root.querySelector('#' + id + 'm');
  const go = () => { const t = m && m.value, mz = t ? { head: { type: t, tier: 3 }, torso: { type: t, tier: 3 }, arms: { type: t, tier: 3 }, legs: { type: t, tier: 2 } } : (keepMuts || {}); fv.set(previewLook(getLook(), w ? w.value : 'own', dept), mz, D.mutationLooks); };
  if (w) w.onchange = go; if (m) m.onchange = go; go(); return go; }
function openLookEditor(pid) {   // Edit appearance: free, for anyone aboard
  const p = S.people[pid]; if (!p) return; const look = Object.assign({}, p.look || {}), dept = p.duty && D.duty[p.duty] && D.duty[p.duty].dept;
  const mz = {}; for (const x of SIM.mutations(p)) mz[x.zone] = { type: x.m.type, tier: x.m.tier };
  let refresh = () => {};
  const body = sh => `<h2>Edit appearance: ${esc(SIM.fullName(p))}</h2><div class="legrid2"><div class="lepane">${lookPreviewHTML('lefig')}<div style="display:flex;justify-content:center;margin-top:6px" id="leport">${portrait(look, 96)}</div></div>
     <div>${lookEditorHTML(look)}<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="lesave">Save</button><button class="btn" id="lerand">Randomize</button><button class="btn" id="lecancel">Cancel</button></div></div></div>`;
  openSheet(body(), sh => {
    const redraw = (focus, quick) => { const pp = sh.querySelector('#leport'); if (pp) pp.innerHTML = portrait(look, 96); if (!quick) { const ed = sh.querySelector('.legrid'); if (ed) { ed.outerHTML = lookEditorHTML(look); wireLookEditor(sh, look, redraw); } } refresh(); if (focus) focusSel(focus); };
    wireLookEditor(sh, look, redraw); refresh = lookPreviewRun(sh, 'lefig', () => look, dept, mz);
    sh.querySelector('#lesave').onclick = () => { const e = SIM.setLook(pid, look); if (e) return toast(e); if (UI.deck && UI.deck.relook) UI.deck.relook(); if (UI.inRoom && UI.room && UI.room.relookMe && pid === S.captain) UI.room.relookMe(); closeSheet(); renderAll(); toast('Saved.'); };
    sh.querySelector('#lerand').onclick = () => { Object.assign(look, randomLook(p.gender)); redraw('#lerand'); };
    sh.querySelector('#lecancel').onclick = () => closeSheet();
    setTimeout(() => tip('panel:lookedit'), 0); }); }
