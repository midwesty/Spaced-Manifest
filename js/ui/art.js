/* SPACED: Manifest — pictures drawn in code: portraits, body pictures, icons, and the exposure chips. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { D, esc, pic, tip } from '../ui.js';
import { lineName, quirkLine } from './animals.js';
export { TABICON, bodySVG, expChip, expoEffects, genomeLine, icon, mutMap, portrait, strainChip };
/* ---------- art: portraits and icons ---------- */
/* v0.174: exposure chips: each type its own colour and shape, with its name; filled = born with it, outlined = picked up */
function expChip(t, tier, born) { const L = (D.mutationLooks.types || {})[t] || {}, nm = ((D.exposures.types || []).find ? ((D.exposures.types.find(x => x.id === t) || {}).name) : '') || t;
  return `<span class="expchip${born ? ' born' : ''}" style="--ec:${esc(L.glow || '#ccc')}" title="${esc(nm)} tier ${tier}${born ? ', born with it' : ''}"><span aria-hidden="true">${esc(L.glyph || '●')}</span> ${esc(nm)} ${tier}${born ? ' <span class="sr-only">(born with it)</span>' : ''}</span>`; }
function genomeLine(h) { if (!SIM.herdGenome) return ''; const g = SIM.herdGenome(h), born = g.born || {}, T = SIM.tiersOfHerd(h), ks = Object.keys(T); const ph = SIM.lookPhenotype(g), lin = Object.entries(g.lineage || {});
  return `<p style="margin:4px 0;font-size:.86rem">🧬 Generation ${g.gen || 0}${lin.length > 1 ? ' · ' + lin.map(([k, v]) => esc(lineName(k)) + ' ' + v + '%').join(', ') : ''} · coat ${ph.coat || '?'}, markings ${ph.mark || '?'}${ks.length ? ' · ' + strainChip(SIM.strainOf(T, born)) : ''}${(() => { const cb = SIM.herdDef(h).combo; return cb ? `<br>✦ <strong>${esc(cb.name)}</strong> <span class="muted">(a rare blend: ${esc(cb.text)})</span>` : ''; })()}</p>${ks.length ? expoEffects(T, true, SIM.herdDef(h).cls, SIM.herdDef(h).family) : ''}${quirkLine(h)}`; }
/* v0.175: how settled a body is with its exposures, in words and a shape (never colour alone). */
function strainChip(v) { setTimeout(() => tip('panel:strain'), 0); const b = SIM.strainBand(v), L = { stable: ['●', 'Stable'], strained: ['▲', 'Strained'], volatile: ['✸', 'Volatile'] }[b]; return `<span class="strain ${b}" title="Strain ${v}: picked-up exposure counts 1 a tier, born-with 0.5">${L[0]} ${L[1]} (${v})</span>`; }
function expoEffects(T, forHerd, cls, fam) { const X = D.husbandry.exposure; if (!X) return ''; const rows = Object.keys(T).map(t => { const E = forHerd ? X.effects[t] : (D.exposures.types.find(x => x.id === t) || {}).effects; if (!E) return ''; const rs = forHerd ? (((X.families || {})[fam] || {})[t] || (X.response[cls] || {})[t] || 'neutral') : '', nm = (D.exposures.types.find(x => x.id === t) || {}).name || t;
    return `<li><span>${expChip(t, T[t], false)} <span class="ok">▲ ${esc(E.upText)}</span> · <span class="bad">▼ ${esc(E.downText)}</span>${rs && rs !== 'neutral' ? ` <span class="muted">(${rs === 'immune' ? 'this kind of body shrugs it off: no good, no harm' : rs === 'thrives' ? 'this kind of body takes ' + esc(nm.toLowerCase()) + ' well' : 'this kind of body takes ' + esc(nm.toLowerCase()) + ' badly'})</span>` : ''}</span></li>`; }).join('');
  return rows ? `<ul class="plain expfx">${rows}</ul>` : ''; }
const MIXTOP = {   // v0.302: heads of other peoples on the small portrait (64 wide, the face centred at 32, 27)
  thallin: (c, g) => `<g stroke="#06070a" stroke-width="1"><path d="M20 16 L10 4 L25 11Z M27 12 L24 0 L33 10Z M35 11 L42 0 L41 13Z M43 15 L55 5 L47 20Z" fill="#6f9a44"/><path d="M29 12 L32 2 L36 12Z" fill="${g}"/></g><circle cx="32" cy="21" r="1.7" fill="${g}"/><path d="M22 31 Q24 38 22 42 M42 31 Q40 38 42 42" stroke="${c}" stroke-width="1.6" fill="none"/>`,
  cindrak: (c, g) => `<g stroke="#06070a" stroke-width="1.4"><path d="M18 22 Q18 9 32 9 Q46 9 46 22 L41 20 L32 22 L23 20Z" fill="${c}"/><path d="M20 14 Q12 10 8 1 Q20 2 26 11Z M44 14 Q52 10 56 1 Q44 2 38 11Z" fill="${g}"/><path d="M21 23 L43 23 L40 26 L24 26Z" fill="${g}"/></g>`,
  lumari: (c, g) => `<g stroke="#06070a" stroke-width="1.4"><path d="M17 26 Q13 3 32 2 Q51 3 47 26 Q42 15 32 15 Q22 15 17 26Z" fill="${c}"/><path d="M17 25 L4 19 L9 33 L18 33Z M47 25 L60 19 L55 33 L46 33Z" fill="${g}"/></g><g fill="${g}"><circle cx="26" cy="9" r="1.6"/><circle cx="33" cy="7" r="1.3"/><circle cx="39" cy="10" r="1.6"/></g><path d="M27 39 Q25 46 28 51 M37 39 Q39 46 36 51" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  poignant: (c, g) => `<g fill="${c}" stroke="#06070a" stroke-width=".9"><path d="M21 23 L30 24 L29 26 L22 25.5Z M43 23 L34 24 L35 26 L42 25.5Z M18.5 32 L22 33 L22 37 L19.5 35.5Z M45.5 32 L42 33 L42 37 L44.5 35.5Z"/></g>` };
const mixHue = (X, s) => ((X.hue || {})[s] || ['#8a8a82', '#c8c0a8']).map(esc);
function mixHead2(look) { const X = look && look.mix; if (!X || X.head === 'human' || !MIXTOP[X.head]) return null; const [c, g] = mixHue(X, X.head), own = X.head !== 'poignant'; return { top: MIXTOP[X.head](c, g), skin: own ? c : null, eyes: own ? (X.head === 'cindrak' ? '#ffb04a' : g) : null }; }
function mixBody2(X) {   // the rest of the body on the full figure (60 by 100)
  const at = (z, f) => { const s = X[z]; if (!s || s === 'human') return ''; const [c, g] = mixHue(X, s); return (f[s] || (() => ''))(c, g); }, st = 'stroke="#06070a" stroke-width=".9"';
  return at('legs', { lumari: (c, g) => `<rect x="20" y="57" width="20" height="33" fill="#0b1120"/><path d="M25 56 C18 70 28 78 14 95 M27 56 C26 72 32 80 24 96 M35 56 C42 70 32 78 46 95 M33 56 C34 72 28 80 36 96" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 72 h1 M38 72 h1 M20 84 h1 M41 84 h1" stroke="${g}" stroke-width="3" stroke-linecap="round"/>`,
      cindrak: (c, g) => `<path d="M20 56 H30 V88 H16 V84 L20 74Z M40 56 H30 V88 H44 V84 L40 74Z" fill="${c}" ${st}/><path d="M19 66 H28 V73 H20Z M41 66 H32 V73 H40Z" fill="${g}" ${st}/><path d="M16 88 l2 4 l2-4 l2 4 l2-4 M36 88 l2 4 l2-4 l2 4 l2-4" stroke="${g}" stroke-width="1.6" fill="none"/>`,
      thallin: (c, g) => `<rect x="20" y="57" width="20" height="33" fill="#0b1120"/><path d="M22 56 Q25 72 22 86 L27 86 Q29 70 29 56Z M38 56 Q35 72 38 86 L33 86 Q31 70 31 56Z" fill="${c}" ${st}/><path d="M23 86 l-7 8 M25 86 l0 9 M27 86 l4 8 M33 86 l-4 8 M35 86 l0 9 M37 86 l7 8" stroke="${c}" stroke-width="2.4"/><circle cx="25" cy="70" r="1.4" fill="${g}"/>`,
      poignant: c => `<path d="M22 68 H28 V78 H23Z M38 68 H32 V78 H37Z" fill="${c}" ${st}/>` })
    + at('torso', { cindrak: (c, g) => `<path d="M16 52 Q13 23 30 22 Q47 23 44 52 Q30 60 16 52Z" fill="${c}" ${st}/><path d="M20 33 H40 V39 H20Z M21 43 H39 V48 H21Z" fill="${g}" ${st}/>`,
      lumari: (c, g) => `<path d="M19 28 L9 40 L19 46Z M41 28 L51 40 L41 46Z" fill="${g}" ${st}/><path d="M19 32 H41 M19 40 H41 M19 48 H41" stroke="${c}" stroke-width="3"/><circle cx="26" cy="36" r="1.8" fill="${g}"/><circle cx="34" cy="44" r="1.8" fill="${g}"/><circle cx="29" cy="52" r="1.6" fill="${g}"/>`,
      thallin: (c, g) => `<path d="M20 27 H24 V56 H20Z M25.5 26 H29.5 V57 H25.5Z M31 26 H35 V57 H31Z M36.5 27 H40 V56 H36.5Z" fill="${c}" ${st}/><path d="M20 28 L10 18 L23 24Z M40 28 L50 18 L37 24Z" fill="#6f9a44" ${st}/><circle cx="33" cy="38" r="2" fill="${g}"/>`,
      poignant: c => `<path d="M21 31 L29 32 V41 L21 40Z M39 31 L31 32 V41 L39 40Z M22 43 L29 44 V51 L22 50Z M38 43 L31 44 V51 L38 50Z" fill="${c}" ${st}/>` })
    + at('arms', { lumari: (c, g) => `<rect x="10" y="27" width="9" height="31" fill="#0b1120"/><rect x="41" y="27" width="9" height="31" fill="#0b1120"/><path d="M18 30 C6 40 20 50 8 64 M42 30 C54 40 40 50 52 64" stroke="${c}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M12 42 h1 M14 52 h1 M47 42 h1 M46 52 h1" stroke="${g}" stroke-width="3" stroke-linecap="round"/>`,
      cindrak: (c, g) => `<path d="M8 28 Q13 23 19 28 V52 H9Z M52 28 Q47 23 41 28 V52 H51Z" fill="${c}" ${st}/><path d="M8 29 Q13 22 19 29 L18 35 H9Z M52 29 Q47 22 41 29 L42 35 H51Z" fill="${g}" ${st}/><path d="M9 52 L11 62 L14 55 L16 62 L18 52Z M42 52 L44 62 L46 55 L49 62 L51 52Z" fill="${g}" ${st}/>`,
      thallin: (c, g) => `<rect x="10" y="27" width="9" height="31" fill="#0b1120"/><rect x="41" y="27" width="9" height="31" fill="#0b1120"/><path d="M17 28 L12 54 M43 28 L48 54" stroke="${c}" stroke-width="4"/><path d="M14 40 L5 35 L13 44Z M46 40 L55 35 L47 44Z" fill="#6f9a44" ${st}/><path d="M12 54 l-3 7 M12 54 l0 8 M12 54 l3 7 M48 54 l-3 7 M48 54 l0 8 M48 54 l3 7" stroke="${c}" stroke-width="1.4"/><circle cx="14" cy="47" r="1.2" fill="${g}"/>`,
      poignant: c => `<path d="M11 32 H18 V37 H11Z M11 42 H18 V47 H11Z M42 32 H49 V37 H42Z M42 42 H49 V47 H42Z" fill="${c}" ${st}/>` }); }
function mutMap(p) { const o = {}; if (p && (p.exposure || p.bornT)) for (const x of SIM.mutations(p)) o[x.zone] = Object.assign({ tier: x.m.tier, type: x.m.type }, D.mutationLooks.types[x.m.type]); return o; }
/* Head changes on the small portrait: glowing eyes, the zone's color, and the tier 3 shape. */
function headFx(mz, look) {
  const M = mixHead2(look); if (M && !mz.head) return { eyes: M.eyes, skin: M.skin, top: '', mix: M.top };
  const H = mz.head; if (!H) return { eyes: '#06070a', skin: null, top: '' };
  const c = esc(H.color), g = esc(H.glow);
  const shapes = { crest: `<path d="M27 12 L32 0 L37 12Z" fill="${c}"/>`, caps: `<ellipse cx="22" cy="13" rx="6" ry="4" fill="${c}"/><ellipse cx="42" cy="13" rx="6" ry="4" fill="${c}"/>`,
    spikes: `<path d="M22 14 L24 3 L27 13Z M30 12 L32 1 L34 12Z M37 13 L40 3 L42 14Z" fill="${c}"/>`, frills: `<path d="M18 22 L6 14 L10 30Z M46 22 L58 14 L54 30Z" fill="${c}"/>`,
    horns: `<path d="M24 14 Q18 4 14 2 Q20 8 22 16Z M40 14 Q46 4 50 2 Q44 8 42 16Z" fill="${g}"/>`, antennae: `<path d="M27 12 L22 1 M37 12 L42 1" stroke="${c}" stroke-width="1.5"/><circle cx="22" cy="2" r="2" fill="${g}"/><circle cx="42" cy="2" r="2" fill="${g}"/>`,
    elongate: `<ellipse cx="32" cy="12" rx="11" ry="11" fill="${c}"/>`, facets: `<path d="M20 15 L25 5 L32 11 L39 5 L44 15Z" fill="${g}"/>`, tendrils: `<path d="M24 40 Q22 48 26 56 M40 40 Q42 48 38 56" stroke="${c}" stroke-width="2" fill="none"/>` };
  return { eyes: g, skin: H.tier >= 2 ? H.color : null, top: H.tier >= 3 ? (shapes[H.head] || '') : '' };
}
/* The full body, with every zone's changes. Used in the person panel. */
function bodyDraw(p, size) {
  const look = p.look || {}, mz = mutMap(p), s = size || 120, skin = esc(look.skin || '#c98d63'), suit = esc(look.suit || '#6e7a6a');
  const Z = z => mz[z], col = (z, base) => Z(z) && Z(z).tier >= 2 ? esc(Z(z).color) : base, H = headFx(mz, look), X = look.mix;
  const A = Z('arms'), L = Z('legs'), Tq = Z('torso'), I = Z('internal');
  const stilt = L && L.tier >= 3 && L.legs === 'stilts', tail = L && L.tier >= 3 && L.legs === 'tail', tent = A && A.tier >= 3 && A.arms === 'tentacles';
  let o = `<svg class="bodyfig" viewBox="0 0 60 100" width="${s * 0.6}" height="${s}" role="img" aria-label="${look.monster ? 'Monster. ' : ''}Full body of ${esc(p.name ? p.name.first : 'this person')}${Object.keys(mz).length ? ', with the changes listed beside it' : ''}"><rect width="60" height="100" fill="#0b1120" rx="4"/>`;
  // legs
  const tleg = L && L.tier >= 3 && L.legs === 'tentacles';
  if (tleg) o += `<path d="M25 56 C 20 70 30 80 18 94" stroke="${esc(L.color)}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M35 56 C 40 70 30 80 42 94" stroke="${esc(L.color)}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  else if (tail) o += `<path d="M30 56 Q30 80 46 92 Q50 95 52 90" stroke="${esc(L.color)}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  else { const lh = stilt ? 40 : 32, lw = stilt ? 5 : 7; o += `<rect x="${29 - lw}" y="56" width="${lw}" height="${lh}" fill="${col('legs', suit)}" stroke="#06070a"/><rect x="31" y="56" width="${lw}" height="${lh}" fill="${col('legs', suit)}" stroke="#06070a"/>`;
    const fy = 56 + lh; if (L && L.tier === 1) o += `<path d="M22 76 h7 M31 76 h7" stroke="${esc(L.glow)}" stroke-width="1.6"/><ellipse cx="25" cy="${fy}" rx="4" ry="2" fill="${esc(L.color)}"/><ellipse cx="35" cy="${fy}" rx="4" ry="2" fill="${esc(L.color)}"/>`;
    if (L && L.tier >= 3 && L.legs === 'roots') o += `<path d="M25 ${fy} l-5 6 M25 ${fy} l0 7 M25 ${fy} l5 6 M35 ${fy} l-5 6 M35 ${fy} l0 7 M35 ${fy} l5 6" stroke="${esc(L.color)}" stroke-width="1.5"/>`;
    if (L && L.tier >= 3 && L.legs === 'veins') o += `<path d="M25 58 L24 72 L26 86 M35 58 L36 72 L34 86" stroke="${esc(L.glow)}" stroke-width="1.4" fill="none"/>`;
    if (L && L.tier >= 3 && L.legs === 'webbing') o += `<path d="M22 70 L16 82 L22 84Z M38 70 L44 82 L38 84Z" fill="${esc(L.color)}"/>`; }
  // torso
  o += `<rect x="19" y="26" width="22" height="32" rx="4" fill="${col('torso', suit)}" stroke="${I && I.tier >= 2 ? esc(I.glow) : '#06070a'}" stroke-width="${I && I.tier >= 2 ? 1.5 : 1}"/>`;
  if (I && I.tier === 1) o += `<circle cx="30" cy="52" r="1.8" fill="${esc(I.glow)}"/>`;
  for (const [z, x, y] of [[Tq, 30, 30], [A, 14.5, 32], [A, 45.5, 32], [L, 26, 62], [L, 34, 62]]) if (z && z.tier >= 4) o += `<path d="M${x - 3} ${y} h6 M${x - 3} ${y + 3} h6${z.tier >= 5 ? ` M${x - 3} ${y + 6} h6` : ''}" stroke="${esc(z.glow)}" stroke-width="1.4"/>`;   // v0.309: born at level 4 or 5
  if (mz.head && mz.head.tier >= 4) o += `<ellipse cx="30" cy="3" rx="${mz.head.tier >= 5 ? 9 : 7}" ry="2" fill="none" stroke="${esc(mz.head.glow)}" stroke-width="1.4"/>`;
  if (Tq && Tq.tier === 1) o += `<ellipse cx="34" cy="38" rx="4" ry="3" fill="${esc(Tq.color)}"/>`;
  if (Tq && Tq.tier === 2) o += `<path d="M20 36 H40 M20 44 H40" stroke="#06070a" stroke-width=".8" opacity=".6"/>`;
  if (Tq && Tq.tier >= 3) o += ({ shell: `<path d="M17 50 Q16 22 30 22 Q44 22 43 50Z" fill="${esc(Tq.color)}" stroke="#06070a"/><path d="M20 32 H40 M19 40 H41" stroke="#06070a" stroke-width=".8"/>`, core: `<circle cx="30" cy="40" r="7" fill="${esc(Tq.glow)}" opacity=".35"/><circle cx="30" cy="40" r="3.5" fill="${esc(Tq.glow)}"/>`,
    growths: `<circle cx="24" cy="34" r="3" fill="${esc(Tq.color)}" stroke="#06070a"/><circle cx="35" cy="46" r="3.5" fill="${esc(Tq.color)}" stroke="#06070a"/><circle cx="33" cy="31" r="2" fill="${esc(Tq.color)}" stroke="#06070a"/>`,
    fins: `<path d="M41 30 L52 36 L41 46Z" fill="${esc(Tq.color)}" stroke="#06070a"/>`, frost: `<path d="M19 27 L15 20 L22 26 M41 27 L45 20 L38 26" stroke="${esc(Tq.glow)}" stroke-width="2"/>` })[Tq.torso] || '';
  // arms
  if (tent) o += `<path d="M18 30 C 8 40 20 48 10 62" stroke="${esc(A.color)}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M42 30 C 52 40 40 48 50 62" stroke="${esc(A.color)}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  else { o += `<rect x="11" y="28" width="7" height="24" rx="3" fill="${col('arms', suit)}" stroke="#06070a"/><rect x="42" y="28" width="7" height="24" rx="3" fill="${col('arms', suit)}" stroke="#06070a"/>`;
    if (A && A.tier === 1) o += `<path d="M11 47 h7 M42 47 h7" stroke="${esc(A.glow)}" stroke-width="1.6"/>`;
    const hc = A ? esc(A.color) : skin; o += `<circle cx="14.5" cy="54" r="3" fill="${hc}" stroke="#06070a"/><circle cx="45.5" cy="54" r="3" fill="${hc}" stroke="#06070a"/>`;
    if (A && A.tier >= 3) o += ({ claws: `<path d="M12 56 L13 62 L15 57 L16 62 L17 56Z M43 56 L44 62 L46 57 L47 62 L48 56Z" fill="${esc(A.glow)}"/>`, blades: `<path d="M11 38 L3 58 L12 50Z M49 38 L57 58 L48 50Z" fill="${esc(A.glow)}" stroke="#06070a" stroke-width=".6"/>`,
      sparks: `<path d="M12 30 L16 36 L12 42 L16 48 M48 30 L44 36 L48 42 L44 48" stroke="${esc(A.glow)}" stroke-width="1.2" fill="none"/>`, veins: `<path d="M14 30 L15 40 L13 50 M46 30 L45 40 L47 50" stroke="${esc(A.glow)}" stroke-width="1.4" fill="none"/>`, vines: `<path d="M11 32 Q18 36 11 40 Q18 44 11 48 M49 32 Q42 36 49 40 Q42 44 49 48" stroke="${esc(A.color)}" stroke-width="1.5" fill="none"/>` })[A.arms] || ''; }
  if (look.monster) { const mc = esc((Tq || A || L || mz.head || I || {}).color || '#5a4a6a'); o += `<path d="M19 28 Q16 20 12 19 Q15 25 15 30Z M41 28 Q44 20 48 19 Q45 25 45 30Z" fill="${mc}" stroke="#06070a" stroke-width=".8"/><path d="M19 34 L13 32 L19 38Z M41 34 L47 32 L41 38Z M19 42 L14 41 L19 46Z M41 42 L46 41 L41 46Z" fill="${mc}" stroke="#06070a" stroke-width=".6"/>`; }   // v0.310
  if (X) o += mixBody2(X);
  // head
  o += `<rect x="27" y="21" width="6" height="6" fill="${skin}" stroke="#06070a"/>`;
  if (H.top && mz.head.head === 'elongate') o += `<ellipse cx="30" cy="8" rx="8" ry="9" fill="${esc(mz.head.color)}" stroke="#06070a"/>`;
  o += `<circle cx="30" cy="15" r="9" fill="${H.skin ? esc(H.skin) : skin}" stroke="#06070a"/>${X && X.head !== 'human' && X.head !== 'poignant' ? '' : `<path d="M21 13 Q30 3 39 13 Q35 9 30 9 Q25 9 21 13Z" fill="${esc(look.hair || '#1c1a17')}"/>`}`; if (H.blend) o += `<g transform="translate(11.5 -0.6) scale(0.58)">${H.blend}</g>`;
  const fh = { beard: `<path d="M21 15 Q22 25 30 25 Q38 25 39 15 Q36 21 30 20 Q24 21 21 15Z" fill="${esc(look.hair || '#1c1a17')}"/>`, goatee: `<path d="M28 20 Q30 25 32 20Z" fill="${esc(look.hair || '#1c1a17')}"/>`, mustache: `<path d="M27 19 Q30 17.5 33 19Z" fill="${esc(look.hair || '#1c1a17')}"/>` }[look.face]; if (fh) o += fh;   // v0.82
  o += `<circle cx="27" cy="16" r="1.3" fill="${(Object.keys(mz).length || H.blend) && H.eyes ? H.eyes : esc(look.eyes || H.eyes || '#06070a')}"/><circle cx="33" cy="16" r="1.3" fill="${(Object.keys(mz).length || H.blend) && H.eyes ? H.eyes : esc(look.eyes || H.eyes || '#06070a')}"/>`;
  if (look.acc === 'glasses' || look.acc === 'round_glasses') o += `<g fill="none" stroke="#06070a" stroke-width=".8"><circle cx="27" cy="16" r="2.4"/><circle cx="33" cy="16" r="2.4"/><path d="M29.4 16 H30.6"/></g>`;
  if (H.top && mz.head.head !== 'elongate') o += `<g transform="translate(14 0) scale(0.5)">${H.top}</g>`;
  if (look.monster) o += `<path d="M22 12.5 L29 14.5 M38 12.5 L31 14.5" stroke="#06070a" stroke-width="2"/><circle cx="27" cy="16" r="1.7" fill="${esc((mz.head || Tq || A || {}).glow || '#ff5a3a')}"/><circle cx="33" cy="16" r="1.7" fill="${esc((mz.head || Tq || A || {}).glow || '#ff5a3a')}"/><path d="M26 20.5 L28 22 L30 20.5 L32 22 L34 20.5" stroke="#f4ecd8" stroke-width="1" fill="none"/>`;
  return o + '</svg>';
}
/* v0.320: photos of the 3D figure, with these drawings standing in until one is ready (and on a device with no 3D) */
const alt = s => esc(String(s));
function portrait(look, size, dead, mz, mood) { return window.FACES ? window.FACES.html('face', look, mz, { size: size || 64, dead, mood, ML: D.mutationLooks, svg: () => portraitSVG(look, size, dead, mz) }) : portraitSVG(look, size, dead, mz); }
function bodySVG(p, size) { if (p.species && SIM.isAlien(p) && !SIM.humanBody(p)) return pic(p, size || 120, undefined, true); const mz = mutMap(p), n = Object.keys(mz).length; return window.FACES ? window.FACES.html('body', p.look, mz, { size: size || 120, mood: p.look && p.look.monster ? 'angry' : SIM.S && p.id && SIM.faceOf ? SIM.faceOf(p) : 'content', ML: D.mutationLooks, label: (p.look && p.look.monster ? 'Monster. ' : '') + 'Full body of ' + alt(p.name ? p.name.first : 'this person') + (n ? ', with the changes listed beside it' : ''), svg: () => bodyDraw(p, size) }) : bodyDraw(p, size); }
function portraitSVG(look, size, dead, mz) {
  look = look || {}; const s = size || 64, hc = esc(look.hair || '#1c1a17');
  const capS = '<path d="M16 30 Q14 10 32 9 Q50 10 48 30 Q44 18 32 18 Q20 18 16 30Z"/>';
  const back = { long: '<path d="M14 50 Q10 10 32 9 Q54 10 50 50 L46 50 Q46 22 32 18 Q18 22 18 50Z"/>', afro: '<circle cx="32" cy="23" r="20"/>', locs: '<path d="M13 54 Q9 10 32 8 Q55 10 51 54 L46 54 L45 30 L19 30 L18 54Z"/>',
    ponytail: '<path d="M45 18 Q58 24 53 46 Q49 38 46 28Z"/>', bob: '<path d="M15 40 Q11 10 32 9 Q53 10 49 40 L45 40 Q46 22 32 19 Q18 22 19 40Z"/>', long_curly: '<circle cx="15" cy="34" r="6"/><circle cx="14" cy="45" r="6"/><circle cx="49" cy="34" r="6"/><circle cx="50" cy="45" r="6"/>', wavy: '<path d="M15 44 Q11 10 32 9 Q53 10 49 44 Q47 40 45 44 L45 26 L19 26 L19 44 Q17 40 15 44Z"/>' }[look.hairStyle] || '';   // v0.195: more styles
  const hair = {
    buzz: '<path d="M18 26 Q32 10 46 26 L46 22 Q32 6 18 22Z"/>', short: capS,
    long: '<path d="M16 30 Q14 10 32 9 Q50 10 48 30 Q44 18 32 18 Q20 18 16 30Z"/>',
    bun: '<circle cx="32" cy="8" r="7"/><path d="M17 28 Q16 11 32 11 Q48 11 47 28 Q42 18 32 18 Q22 18 17 28Z"/>',
    crest: '<path d="M27 4 L37 4 L36 24 L28 24Z"/>', bald: '',
    curly: '<circle cx="18" cy="23" r="5"/><circle cx="22" cy="15" r="5.5"/><circle cx="31" cy="11" r="6"/><circle cx="41" cy="14" r="5.5"/><circle cx="46" cy="22" r="5"/>',
    braids: capS + '<rect x="13" y="26" width="5" height="26" rx="2.5"/><rect x="46" y="26" width="5" height="26" rx="2.5"/>',
    ponytail: capS, mohawk: '<path d="M28 3 L36 3 L36 23 L28 23Z"/>',
    afro: '<path d="M17 26 Q17 14 32 13 Q47 14 47 26 Q42 19 32 19 Q22 19 17 26Z"/>',
    undercut: '<path d="M17 24 Q18 9 34 9 Q50 10 47 21 Q40 14 30 16 Q22 18 17 24Z"/>',
    locs: capS + '<path d="M19 30 L18 52 M24 30 L23 50 M40 30 L41 50 M45 30 L46 52" stroke="' + hc + '" stroke-width="3" fill="none"/>',
    pixie: '<path d="M16 28 Q15 10 32 9 Q49 10 48 26 Q42 16 30 21 Q22 21 16 28Z"/>',
    bob: capS, wavy: capS, long_curly: '<circle cx="20" cy="17" r="6"/><circle cx="32" cy="12" r="7"/><circle cx="44" cy="17" r="6"/>',
    spiky: '<path d="M17 26 L15 12 L22 18 L24 6 L29 16 L33 4 L36 16 L42 7 L42 18 L49 12 L47 26 Q32 16 17 26Z"/>',
    topknot: '<circle cx="32" cy="6" r="5"/><path d="M17 26 Q16 11 32 11 Q48 11 47 26 Q42 18 32 18 Q22 18 17 26Z"/>',
    twin_buns: '<circle cx="19" cy="10" r="6"/><circle cx="45" cy="10" r="6"/><path d="M17 26 Q16 11 32 11 Q48 11 47 26 Q42 18 32 18 Q22 18 17 26Z"/>',
    side_part: '<path d="M16 28 Q14 9 30 9 Q50 9 48 27 Q46 16 26 15 Q22 20 16 28Z"/>',
    shaved_sides: '<path d="M25 10 Q32 6 39 10 L38 20 Q32 17 26 20Z"/>',
  }[look.hairStyle] || '';
  const sh = { slim: 'M12 64 Q14 48 32 46 Q50 48 52 64Z', broad: 'M3 64 Q5 45 32 43 Q59 45 61 64Z', heavy: 'M1 64 Q1 41 32 41 Q63 41 63 64Z' }[look.build] || 'M8 64 Q10 46 32 44 Q54 46 56 64Z';
  const face = { stubble: `<path d="M20 34 Q32 47 44 34" stroke="${hc}" stroke-width="3.5" opacity=".35" fill="none"/>`, mustache: `<path d="M26.5 34.6 Q32 32 37.5 34.6 Q32 36 26.5 34.6Z" fill="${hc}"/>`,
    beard: `<path d="M18 30 Q19 47 32 47 Q45 47 46 30 Q44 40 37 38.5 Q32 40.5 27 38.5 Q20 40 18 30Z" fill="${hc}" stroke="#06070a" stroke-width="1"/>`, goatee: `<path d="M28 38.5 Q32 46 36 38.5 Q32 40.5 28 38.5Z" fill="${hc}"/>`, sideburns: `<path d="M17 24 L19 36 L21 35 L20 24Z M47 24 L45 36 L43 35 L44 24Z" fill="${hc}"/>`, handlebar: `<path d="M25 37 Q22 33 24 31 Q28 35 32 33.5 Q36 35 40 31 Q42 33 39 37 Q36 34 32 35.5 Q28 34 25 37Z" fill="${hc}"/>`, chin_strap: `<path d="M18 30 Q20 46 32 46 Q44 46 46 30 L44 30 Q42 43 32 43 Q22 43 20 30Z" fill="${hc}"/>` }[look.face] || '';
  const MH = mixHead2(look), eye = mz && !(MH && !mz.head) ? headFx(mz).eyes : MH ? MH.eyes : null, ec = esc(look.eyes || '#3b2a1a');
  const eyes = eye ? `<circle cx="26.5" cy="28" r="1.8" fill="${eye}"/><circle cx="37.5" cy="28" r="1.8" fill="${eye}"/>` : `<circle cx="26.5" cy="28" r="2" fill="${ec}"/><circle cx="37.5" cy="28" r="2" fill="${ec}"/><circle cx="26.5" cy="28" r=".85" fill="#06070a"/><circle cx="37.5" cy="28" r=".85" fill="#06070a"/>`;
  const acc = { glasses: '<g fill="none" stroke="#06070a" stroke-width="1.3"><rect x="22" y="25" width="9" height="6" rx="1.5"/><rect x="33" y="25" width="9" height="6" rx="1.5"/><path d="M31 27.5 H33"/></g>',
    round_glasses: '<g fill="none" stroke="#06070a" stroke-width="1.3"><circle cx="26.5" cy="28" r="4"/><circle cx="37.5" cy="28" r="4"/><path d="M30.5 28 H33.5"/></g>',
    earring: '<circle cx="18.4" cy="33.5" r="1.4" fill="#f0c040" stroke="#06070a" stroke-width=".6"/>',
    headband: '<path d="M18 20 Q32 12 46 20 L46.5 23.5 Q32 15.5 17.5 23.5Z" fill="#c9534a" stroke="#06070a" stroke-width="1"/>',
    eyepatch: '<path d="M18 22 L46 30" stroke="#06070a" stroke-width="1.2"/><ellipse cx="37.5" cy="28" rx="4.5" ry="3.8" fill="#1a1a1a" stroke="#06070a" stroke-width="1"/>',
    beanie: '<path d="M16 24 Q15 6 32 6 Q49 6 48 24Z" fill="#3a5a8a" stroke="#06070a" stroke-width="1.5"/><rect x="15" y="20" width="34" height="5" rx="2" fill="#2a4a7a" stroke="#06070a" stroke-width="1"/><circle cx="32" cy="5" r="3" fill="#e8e0d0" stroke="#06070a" stroke-width="1"/>',
    cap: '<path d="M16 22 Q16 8 32 8 Q48 8 48 22Z" fill="#b23a2e" stroke="#06070a" stroke-width="1.5"/><path d="M32 21 L56 23 Q52 26 32 24Z" fill="#8a2a20" stroke="#06070a" stroke-width="1"/>',
    headphones: '<path d="M15 28 Q14 6 32 6 Q50 6 49 28" fill="none" stroke="#2a2e34" stroke-width="3"/><rect x="11" y="25" width="7" height="11" rx="3" fill="#2a2e34"/><rect x="46" y="25" width="7" height="11" rx="3" fill="#2a2e34"/>',
    goggles: '<path d="M16 22 Q32 18 48 22" stroke="#5a4a3a" stroke-width="3" fill="none"/><circle cx="26" cy="21" r="4.5" fill="#7fc8ff" stroke="#3a3a3a" stroke-width="1.5"/><circle cx="38" cy="21" r="4.5" fill="#7fc8ff" stroke="#3a3a3a" stroke-width="1.5"/>',
    nose_ring: '<circle cx="33.5" cy="33" r="1.4" fill="none" stroke="#f0c040" stroke-width=".9"/>',
    bandana: '<path d="M17 21 Q32 11 47 21 L47 25 Q32 17 17 25Z" fill="#c04a3a" stroke="#06070a" stroke-width="1"/><path d="M46 22 L54 26 L50 28Z" fill="#c04a3a" stroke="#06070a" stroke-width=".8"/>' }[look.acc] || '';
  const scarf = look.acc === 'scarf' ? '<path d="M21 42 Q32 49 43 42 L45 48 Q32 55 19 48Z" fill="#c9534a" stroke="#06070a" stroke-width="1.5"/>' : '';
  return `<svg class="portrait" viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
<rect width="64" height="64" fill="#0b1120"/>
${back ? `<g fill="${hc}" stroke="#06070a" stroke-width="1.5">${back}</g>` : ''}<path d="${sh}" fill="${esc(look.suit || '#6e7a6a')}" stroke="#06070a" stroke-width="2"/>
<rect x="27" y="36" width="10" height="10" fill="${esc(look.skin || '#c98d63')}" stroke="#06070a" stroke-width="2"/>${scarf}
${(mz && mz.head && mz.head.tier >= 3 && mz.head.head === 'elongate') ? `<ellipse cx="32" cy="16" rx="12" ry="14" fill="${esc(mz.head.color)}" stroke="#06070a" stroke-width="2"/>` : ''}${(() => { const fs = { round: [15, 15, 0], square: [14, 15.5, 1], long: [12.5, 17.5, 0] }[look.faceShape] || [14, 16, 0], fc = esc((mz && mz.head && headFx(mz).skin) || (MH && MH.skin) || look.skin || '#c98d63'); return fs[2] ? `<rect x="${32 - fs[0]}" y="${27 - fs[1]}" width="${fs[0] * 2}" height="${fs[1] * 2}" rx="9" fill="${fc}" stroke="#06070a" stroke-width="2"/>` : `<ellipse cx="32" cy="27" rx="${fs[0]}" ry="${fs[1]}" fill="${fc}" stroke="#06070a" stroke-width="2"/>`; })()}
${face}<g fill="${hc}" stroke="#06070a" stroke-width="1.5">${hair}</g>
${eyes}${MH && !(mz && mz.head) ? MH.top : ''}${mz && headFx(mz).top && mz.head.head !== 'elongate' ? headFx(mz).top : ''}
<path d="M27 36 Q32 38 37 36" stroke="#06070a" stroke-width="1.6" fill="none"/>${acc}
${look.monster ? `<path d="M18 22 L29 26 M46 22 L35 26" stroke="#06070a" stroke-width="3"/><circle cx="26.5" cy="28.5" r="2.6" fill="${esc(((mz && (mz.head || mz.torso || mz.arms)) || {}).glow || '#ff5a3a')}"/><circle cx="37.5" cy="28.5" r="2.6" fill="${esc(((mz && (mz.head || mz.torso || mz.arms)) || {}).glow || '#ff5a3a')}"/><path d="M25 36 L28 39 L31 36 L34 39 L37 36" stroke="#f4ecd8" stroke-width="1.5" fill="none"/>` : ''}${dead ? '<path d="M6 6 L58 58" stroke="#ff6b4a" stroke-width="3"/>' : ''}</svg>`;
}
const ICON = {
  food: '<rect x="3" y="3" width="10" height="10" rx="2" fill="#8fd18a"/>',
  water: '<path d="M8 1 Q14 9 8 15 Q2 9 8 1Z" fill="#4fc2b2"/>',
  air: '<circle cx="8" cy="8" r="6" fill="none" stroke="#d9e8f0" stroke-width="2.5"/>',
  fuel: '<path d="M3 14 L8 2 L13 14Z" fill="#f0a63a"/>',
  metals: '<path d="M2 6 L8 2 L14 6 L14 12 L8 15 L2 12Z" fill="#9aa3a8"/>',
  parts: '<path d="M8 1 L10 5 L15 6 L11 9 L12 15 L8 12 L4 15 L5 9 L1 6 L6 5Z" fill="#c8a46a"/>',
  medicine: '<path d="M6 1 H10 V6 H15 V10 H10 V15 H6 V10 H1 V6 H6Z" fill="#ff6b4a"/>',
  research: '<path d="M8 1 L15 8 L8 15 L1 8Z" fill="#b48ad8"/>',
  power: '<path d="M9 1 L3 9 H8 L6 15 L13 6 H8Z" fill="#ffd24a"/>',
  people: '<circle cx="8" cy="5" r="3.5" fill="#f1e6d0"/><path d="M2 15 Q8 6 14 15Z" fill="#f1e6d0"/>',
  trust: '<circle cx="8" cy="8" r="6.5" fill="none" stroke="#4fc2b2" stroke-width="2"/><circle cx="8" cy="8" r="2.5" fill="#4fc2b2"/>',
};
const icon = k => `<svg viewBox="0 0 16 16" aria-hidden="true">${ICON[k] || ''}</svg>`;
const TABICON = {   // v0.345: the drawn set (js/icons.js)
  ship: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15l4-7h9l5 5-3 4H5z"/><path d="M9 8V5h4v3"/></g>',
  crew: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.500M18 14.500c2 .8 3 2.7 3.5 5.5"/></g>',
  manifest: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3M9.5 14h5M9.5 17h5"/></g>',
  missions: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="M3 16c-1.5 2 0 3 4 1.500s9-5 11.5-8S20 4.5 17 6"/></g>',
  log: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/></g>',
  menu: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h16M4 17h16"/></g>',
};
const DEPTCOL = { command: '#c98a2e', helm: '#d9a85a', flight: '#b5562b', engineering: '#7d6a4a', life_support: '#4f8a84', agriculture: '#6e8a4a',
  husbandry: '#8a6e4a', medical: '#a8504a', science: '#6a5a8a', fabrication: '#7a7a6a', logistics: '#5a6a7a', galley: '#a8783a',
  security: '#5a4a4a', education: '#4a6a8a', comms: '#3a7a8a', eva: '#6a6a6a', culture: '#8a5a7a' };
