/* SPACED: Manifest — herds at a glance (v0.331): what each herd is for, what's wrong, its numbers, and what kind of animal it is. The rules are in js/habitat.js. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { D, S, UI, esc, goTo, toast } from '../ui.js';
export { aboutHTML, herdState, initHerdInfo, numbersHTML, spaceBarHTML, stateChip };
const RW = { food: 'food', fiber: 'organics', research: 'research' }, WHY = { food: 'milk, eggs or honey', fiber: 'wool and fiber', research: 'lab work' };
const days = n => n + ' day' + (n === 1 ? '' : 's');
/* one state per row: { k: colour class, ic, word, why, bad: 2 stopped, 1 needs attention, 0 fine } */
function herdState(x) {
  const H = D.husbandry.herds, P = SIM.pens, st = (k, ic, word, why, bad) => ({ k, ic, word, why: why || '', bad: bad || 0 });
  if (x.kind === 'pet') return x.p.pet.lost ? st('red', '✖', 'Lost', 'Somebody should look for them.', 2) : st('pet', '♥', 'Pet');
  const hungry = !(S.res.food > 0), bay = SIM.roomOk('husbandry'), ci = SIM.careInfo(), short = ci.animals && ci.covered < ci.animals;
  if (x.kind === 'pen') { const p = x.pen, w = P.stall(p); if (hungry) return st('red', '✖', 'Hungry', 'We’re out of food.', 2); if (w && !/^Growing/.test(w)) return st('red', '✖', 'Pair stopped', w, 2); if (short && x.health < 70) return st('amber', '▲', 'Pair needs care', 'Not enough people looking after the animals.', 1); return st('pair', '🐣', w ? 'Pair, growing up' : 'Breeding pair', w); }
  const h = x.h, d = SIM.herdDef(h), yn = SIM.herds.youngOf(h), dom = h.tame >= H.domesticAt;
  if (hungry) return st('red', '✖', 'Hungry', 'We’re out of food.', 2); if (!bay) return st('red', '✖', 'No bay', 'The husbandry bay isn’t working.', 2); if (h.health <= 50) return st('red', '✖', 'Too weak', 'Under 50% health they stop breeding' + (short ? ', and nobody has time for them.' : '.'), 2);
  if (d.band === 'volatile') return st('amber', '▲', 'Volatile', 'Any week one could break out.', 1); if (short && h.health < 70) return st('amber', '▲', 'Needs care', 'Losing a little health every day.', 1);
  if (!dom) { const on = SIM.working().some(p => p.duty === 'tame_specimen'); return on ? st('young', '◐', 'Taming', Math.round(h.tame / H.domesticAt * 100) + '% there.') : st('amber', '▲', 'Wild', 'Nobody is taming them.', 1); }
  if (yn && yn === h.count) return st('young', '🐥', 'Youngsters', 'Grown in ' + days(Math.max(1, Math.ceil(((h.juvUntil && S.t < h.juvUntil ? h.juvUntil : Math.max(...h.yg.map(y => y.t))) - S.t) / SIM.DAY))) + '.');
  const N = SIM.habitat.numbers(h), mk = Object.keys(N.makes); return st('make', '●', mk.length ? 'Making ' + mk.map(k => RW[k]).join(', ') : d.uses.includes('food') ? 'Meat' : 'Kept', h.cap && h.count >= h.cap ? 'At the limit you set.' : '');
}
const stateChip = q => `<span class="anst an-${q.k}"${q.why ? ` title="${esc(q.why)}"` : ''}><span aria-hidden="true">${q.ic}</span> ${esc(q.word)}</span>`;
function spaceBarHTML() {   // one bar, not every row
  const cap = SIM.penSpace(), used = SIM.penUsed(), ci = SIM.careInfo(), out = []; if (!S.herds.some(h => h.count) && !SIM.pens.list().length) return '';
  if (used >= cap) out.push(`<div class="anfull" role="status"><strong><span aria-hidden="true">✖</span> ${cap ? 'No room left: ' + used + ' of ' + cap + ' pen space' : 'No working pens'}</strong><br><span>Nothing new can be born. Build or upgrade a husbandry bay, or make room.</span> ${buildLink('husbandry', 'Build one')}</div>`);
  if (ci.animals && ci.covered < ci.animals) out.push(`<div class="anfull anshort" role="status"><strong><span aria-hidden="true">▲</span> Care for ${ci.covered} of ${ci.animals} animals</strong><br><span>Everyone loses a little health each day until more people look after them.</span></div>`); return out.join(''); }
function numbersHTML(h, one) {   // one: a single animal in a breeding pen
  const N = SIM.habitat.numbers(h), n = one ? 1 : h.count, mk = Object.entries(one ? N.makes : N.makesAll), y = one ? 0 : SIM.herds.youngOf(h), bits = ['size ' + N.size]; if (N.food) bits.push(N.food + ' food each'); if (!one) for (const [k, v] of mk) bits.push('makes ' + v + ' ' + RW[k] + ' a day');
  if (one) return `<span class="muted">${bits.join(' · ')} · sells for ${SIM.credFmt(N.youngSale)} grown</span>`; bits.push('eats ' + N.eatsAll + ' a day');
  const row = (a, b, c) => `<li><span>${a}${c ? `<br><span class="muted">${c}</span>` : ''}</span><span style="text-align:right">${b}</span></li>`;
  return `<p class="small" style="margin:3px 0">${bits.join(' · ')}</p><details class="small" data-anfold="num"${(UI.anOpen || {}).num ? ' open' : ''}><summary style="cursor:pointer">The numbers</summary><ul class="plain annum">${row('Size', N.size + ' each', 'Bigger animals make more, eat more and need more room.')}${row('Pen space', N.space + ' of ' + SIM.penSpace())}${N.food ? row('Food if slaughtered', N.food + ' each', y ? 'Young ones give half.' : '') : ''}${mk.map(([k, v]) => row('Makes', v + ' ' + RW[k] + ' a day', WHY[k] + ', ' + N.makes[k] + ' each')).join('')}${row('Eats', N.eatsAll + ' food a day', N.eats + ' each')}${N.breedSale ? row('Sells for', SIM.credFmt(N.breedSale) + ' each', 'A registered breed, through our company.') : row('Worth', 'about ' + SIM.credFmt(N.youngSale) + ' each', 'Grown young sell straight from a breeding pen. Whole herds have no buyer yet.')}</ul></details>`; }
function aboutHTML(h) {
  const A = SIM.habitat.about(h), L = A.limbs || {}, lim = L.limbs === 'none' || !L.limbs ? 'none' : (L.n ? L.n + ' ' : '') + L.limbs, F = D.fauna, r = (a, b) => `<li><span>${a}</span><span style="text-align:right">${esc(b)}</span></li>`, IC = { land: '⛰ land', water: '🌊 water', air: '☁ air' };
  return `<details class="small" data-anfold="about"${(UI.anOpen || {}).about ? ' open' : ''}><summary style="cursor:pointer">About this animal</summary><ul class="plain annum">${r('Lives in', A.home.map(k => IC[k]).join(' or '))}${r('Breathes', A.breathes)}${r('Gets about', A.move)}${r('Eats', A.diet)}${r('Limbs', lim)}${r('Kind', F.classes[A.cls] || A.cls || '')}${r('Temper', F.temperWords[Math.round(A.temper)] || 'docile')}${r('Toughness', Math.max(0, Math.round(A.hardiness * 10) / 10) + ' (3 is ordinary)')}${r('Breeds', A.fertility >= 4 ? 'fast' : A.fertility >= 2.5 ? 'at a steady pace' : 'slowly')}${A.lifespan ? r('Lives about', days(A.lifespan)) : ''}</ul></details>`; }
/* v0.331: straight to building a room, from wherever the game says you need one */
const buildLink = (type, label) => `<button class="btn small" data-gobuild="${type}">🔨 ${esc(label || 'Build ' + D.rooms.find(r => r.id === type).label.toLowerCase())}</button>`;
function goBuild(type) { const r = D.rooms.find(q => q.id === type); if (r.unlockAct > S.act) return toast(r.label + ' isn’t unlocked yet.'); goTo({ tab: 'ship', mode: 'build', room: type, focus: '#bcat' }); toast('Pick a spot for the ' + r.label.toLowerCase() + ' on the deck.'); }
function initHerdInfo() { document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gobuild]'); if (!b || !S) return; e.preventDefault(); goBuild(b.dataset.gobuild); });
  document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.anfold) { UI.anOpen = UI.anOpen || {}; UI.anOpen[d.dataset.anfold] = d.open; } }, true); }
