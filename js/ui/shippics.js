/* SPACED: Manifest — pictures of ships (v0.352): the photo of the real craft where there's 3D, the drawn shape where there isn't. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { D, HOME, S } from '../ui.js';
export { craftPic, craftSpec, shipPic };
function craftIcon(cls, size) {   // v0.159: a small picture for each class of craft: shape and outline both differ, so it reads without colour
  const s = size || 32, sh = { shuttle: '<path d="M6 20 L22 12 L42 14 L46 20 L42 26 L22 28 Z" /><rect x="38" y="17" width="5" height="6" fill="#9fe6ff" stroke="none"/>', gunship: '<path d="M4 20 L18 10 L40 16 L46 20 L40 24 L18 30 Z"/><path d="M18 10 L14 4 M18 30 L14 36" stroke-width="2.5"/><rect x="38" y="18" width="5" height="4" fill="#9fe6ff" stroke="none"/>', freighter: '<rect x="6" y="11" width="32" height="18" rx="2"/><path d="M38 13 L46 17 L46 23 L38 27 Z"/><path d="M14 11 L14 29 M22 11 L22 29 M30 11 L30 29" stroke-width="1"/><rect x="41" y="18" width="4" height="4" fill="#9fe6ff" stroke="none"/>' }[cls] || '<ellipse cx="25" cy="20" rx="20" ry="9"/>';
  return `<svg class="craftpic" width="${s}" height="${Math.round(s * 0.8)}" viewBox="0 0 50 40" aria-hidden="true" fill="#5c6f8a" stroke="#e8d9b5" stroke-width="1.5" stroke-linejoin="round">${sh}<circle cx="5" cy="20" r="2.5" fill="#ffb06a" stroke="none"/></svg>`;
}
/* a craft of ours, in the ship's paint (or its own), with its parts on it: c = a craft, or { cls, cells } for a template */
function craftSpec(c) { const S0 = HOME && HOME.S || {}, pm = D.hullParts.paint, P = c.paint || S0.paint || {}, hex = (L, id) => (L.find(x => x.id === id) || L[0]).hex, s = { kind: (window.SHIPS && window.SHIPS.OURS[c.cls]) || 'ourShuttle', c0: P.c0 || hex(pm.main, P.main), c1: P.c1 || hex(pm.trim, P.trim), mods: (c.cells || []).filter(Boolean).sort() }; return s; }
function craftPic(c, size) { if (typeof c === 'string') c = { cls: c }; const o = { size: size || 32, svg: () => craftIcon(c.cls, size) }; return window.FACES && window.FACES.ship && window.SHIPS && S.cfg.switches.shipModels !== false ? window.FACES.ship(craftSpec(c), o) : o.svg(); }
/* anyone else's ship: n = a flight from the traffic, a prize, or { kind, pid, faction, cls } */
function shipPic(n, size, alt) { const o = { size: size || 44, svg: () => alt || craftIcon(n.cls || 'freighter', size || 44) }; return window.FACES && window.FACES.ship && window.SHIPS && S.cfg.switches.shipModels !== false ? window.FACES.ship(window.SHIPS.specOf(n), o) : alt || ''; }
