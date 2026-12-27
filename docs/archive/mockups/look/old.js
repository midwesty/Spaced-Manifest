/* Today's crew figures, poses and deck props, copied from SPACED: Manifest v0.314 for the comparison. */
(function(root){'use strict';const T=root.THREE,ok=true;
let GM = null, OLM = null;
function gradient() { if (GM) return GM; const d = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]); GM = new T.DataTexture(d, 3, 1, T.RGBAFormat); GM.minFilter = GM.magFilter = T.NearestFilter; GM.needsUpdate = true; return GM; }
const toon = (c, o) => new T.MeshToonMaterial(Object.assign({ color: c, gradientMap: gradient() }, o || {}));
const ink = () => OLM || (OLM = new T.MeshBasicMaterial({ color: 0x06070a, side: T.BackSide }));
const glow = c => new T.MeshBasicMaterial({ color: c });
function add(parent, geo, mat, pos, rot, ol) {
  const m = new T.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  if (ol !== 0) { const o = new T.Mesh(geo, ink()); o.scale.setScalar(ol || 1.05); m.add(o); }
  return m;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
function person(look, muts, ML) {
  look = look || {}; muts = muts || {}; const RIG = V3DX.look !== 'classic', MK = [];   // v0.186: jointed figures (Classic keeps the old one-piece figure)
  const hx = c => parseInt(String(c || '#6e7a6a').slice(1), 16);
  const g = new T.Group(), Z = z => muts[z] && ML && ML.types[muts[z].type] ? Object.assign({ t: muts[z].tier }, ML.types[muts[z].type]) : null;
  const X = look.mix || null, xs = z => X && X[z] !== 'human' && !muts[z] ? X[z] : '', xc = (s, i) => hx(((X.hue || {})[s] || ['#8a8a82', '#c8c0a8'])[i]);   // v0.302: whose head, whose hands (js/bodies.js)
  const XM = { h: xs('head'), t: xs('torso'), a: xs('arms'), l: xs('legs') };
  const H = Z('head'), Tq = Z('torso'), A = Z('arms'), L = Z('legs'), I = Z('internal');
  const col = (z, base) => z && z.t >= 2 ? hx(z.color) : hx(base);
  const stilt = L && L.t >= 3 && L.legs === 'stilts' ? 1.5 : 1, lift = (stilt - 1) * 0.36;
  // legs
  MK.push(['legs', g.children.length]);
  if (XM.l && XM.l !== 'poignant') mixLegs(g, XM.l, xc(XM.l, 0), xc(XM.l, 1));
  else if (L && L.t >= 3 && L.legs === 'tentacles') [-0.09, 0.09].forEach(x => { for (let i = 0; i < 4; i++) add(g, new T.SphereGeometry(0.07 - i * 0.01, 6, 5), toon(hx(L.color)), [x * (1 + i * 0.4), 0.3 - i * 0.08, 0.02 * i], null, 1.1); });
  else if (!(L && L.t >= 3 && L.legs === 'tail')) [-0.09, 0.09].forEach(x => { if (RIG) { add(g, new T.CylinderGeometry(0.075, 0.068, 0.19 * stilt, 6), toon(col(L, look.pants || look.suit)), [x, 0.27 * stilt, 0], null, 1.1); add(g, new T.CylinderGeometry(0.066, 0.058, 0.19 * stilt, 6), toon(col(L, look.pants || look.suit)), [x, 0.095 * stilt, 0], null, 1.1); add(g, box(0.1, 0.05, 0.16), toon(0x2a2622), [x, 0.025, 0.03], null, 0); } else add(g, new T.CylinderGeometry(0.07, 0.06, 0.36 * stilt, 6), toon(col(L, look.suit)), [x, 0.18 * stilt, 0], null, 1.1); });
  else add(g, new T.CylinderGeometry(0.13, 0.03, 0.75, 8), toon(hx(L.color)), [0, 0.22, -0.18], [0.9, 0, 0], 1.1);
  if (L && L.t === 1) [-0.09, 0.09].forEach(x => add(g, new T.SphereGeometry(0.07, 6, 5), toon(hx(L.color)), [x, 0.03, 0.03], null, 0));
  if (L && L.t === 1) [-0.09, 0.09].forEach(x => add(g, new T.CylinderGeometry(0.076, 0.076, 0.045, 8), glow(hx(L.glow)), [x, 0.22, 0], null, 0));   // v0.309: level 1 is easier to see
  if (L && L.t >= 4) [-0.09, 0.09].forEach(x => { for (let i = 0; i < L.t - 2; i++) add(g, new T.TorusGeometry(0.095, 0.012, 4, 12), glow(hx(L.glow)), [x, 0.1 + i * 0.1, 0], [Math.PI / 2, 0, 0], 0); });
  if (L && L.t >= 3 && L.legs === 'roots') [-0.12, 0, 0.12].forEach(x => add(g, new T.ConeGeometry(0.04, 0.2, 5), toon(hx(L.color)), [x, 0.05, 0.05], [Math.PI, 0, 0], 0));
  if (L && L.t >= 3 && L.legs === 'veins') [-0.09, 0.09].forEach(x => add(g, new T.CylinderGeometry(0.075, 0.065, 0.3, 6, 1, true), new T.MeshBasicMaterial({ color: hx(L.glow), wireframe: true }), [x, 0.18, 0], null, 0));
  if (L && L.t >= 3 && L.legs === 'webbing') add(g, box(0.3, 0.2, 0.02), toon(hx(L.color)), [0, 0.2, -0.06], null, 0);
  if (XM.l === 'poignant') [-0.09, 0.09].forEach(x => add(g, box(0.1, 0.12, 0.03), toon(xc('poignant', 0)), [x, 0.2, 0.075], null, 1.05));
  // torso
  MK.push(['torso', g.children.length]);
  const bw = { slim: 0.85, broad: 1.15, heavy: 1.27 }[look.build] || 1;   // v0.82: build
  const tm = add(g, new T.CylinderGeometry(0.2, 0.23, 0.5, 10), toon(col(Tq, look.suit)), [0, 0.6 + lift, 0], null, 1.08); tm.scale.set(bw, 1, look.build === 'heavy' ? 1.2 : bw > 1 ? 1.05 : bw);
  if (Tq && Tq.t === 1) add(g, new T.SphereGeometry(0.08, 6, 5), toon(hx(Tq.color)), [0.08, 0.62 + lift, 0.17], null, 0);
  if (Tq && Tq.t >= 3) { const sh = Tq.torso;
    if (sh === 'shell') { const m = add(g, new T.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(hx(Tq.color)), [0, 0.66 + lift, -0.08], [-0.4, 0, 0], 1.06); m.scale.set(1, 1.1, 0.8); }
    if (sh === 'core') add(g, new T.SphereGeometry(0.08, 8, 6), glow(hx(Tq.glow)), [0, 0.64 + lift, 0.2], null, 0);
    if (sh === 'growths') [[0.14, 0.7], [-0.12, 0.55], [0.05, 0.48]].forEach(([x, y]) => add(g, new T.SphereGeometry(0.07, 6, 5), toon(hx(Tq.color)), [x, y + lift, 0.16], null, 1.1));
    if (sh === 'fins') add(g, new T.ConeGeometry(0.12, 0.4, 3), toon(hx(Tq.color)), [0, 0.7 + lift, -0.22], [-0.3, 0, 0], 1.1);
    if (sh === 'frost') [-0.2, 0.2].forEach(x => add(g, new T.ConeGeometry(0.05, 0.22, 5), toon(hx(Tq.glow)), [x, 0.9 + lift, 0], [0, 0, x > 0 ? -0.5 : 0.5], 0)); }
  if (Tq && Tq.t === 1) add(g, box(0.05, 0.3, 0.02), glow(hx(Tq.glow)), [-0.09, 0.62 + lift, 0.192], [-0.05, 0, 0.25], 0);
  if (Tq && Tq.t >= 4) for (let i = 0; i < Tq.t; i++) add(g, new T.OctahedronGeometry(0.045), glow(hx(Tq.glow)), [Math.sin(i * 6.283 / Tq.t) * 0.33 * bw, 0.78 + lift, Math.cos(i * 6.283 / Tq.t) * 0.33], null, 0);
  if (I && I.t === 1) add(g, new T.SphereGeometry(0.035, 6, 5), glow(hx(I.glow)), [0, 0.52 + lift, 0.225], null, 0);
  if (I && I.t >= 4) add(g, new T.TorusGeometry(0.3, 0.02, 4, 20), glow(hx(I.glow)), [0, 0.5 + lift, 0], [Math.PI / 2, 0, 0], 0);
  if (I && I.t >= 2) add(g, new T.TorusGeometry(0.24, 0.015, 4, 20), glow(hx(I.glow)), [0, 0.6 + lift, 0], [Math.PI / 2, 0, 0], 0);
  if (XM.t) mixTorso(g, XM.t, xc(XM.t, 0), xc(XM.t, 1), lift, bw);
  // arms
  MK.push(['arms', g.children.length]);
  [-1, 1].forEach(sd => {
    if (XM.a && XM.a !== 'poignant') { mixArm(g, XM.a, xc(XM.a, 0), xc(XM.a, 1), sd, sd * (0.27 + (bw - 1) * 0.2), lift); return; }
    if (XM.a === 'poignant') [0.7, 0.56].forEach(y => add(g, box(0.12, 0.05, 0.12), toon(xc('poignant', 0)), [sd * (0.27 + (bw - 1) * 0.2), y + lift, 0], null, 1.05));
    if (A && A.t >= 3 && A.arms === 'tentacles') { for (let i = 0; i < 4; i++) add(g, new T.SphereGeometry(0.06 - i * 0.008, 6, 5), toon(hx(A.color)), [sd * (0.27 + i * 0.03), 0.75 - i * 0.12 + lift, 0.03 * i], null, 1.1); return; }
    if (RIG) { const ax = sd * (0.27 + (bw - 1) * 0.2); add(g, new T.CylinderGeometry(0.055, 0.05, 0.22, 6), toon(col(A, look.suit)), [ax, 0.71 + lift, 0], null, 1.1); add(g, new T.CylinderGeometry(0.05, 0.045, 0.22, 6), toon(col(A, look.suit)), [ax, 0.5 + lift, 0], null, 1.1); }
    else add(g, new T.CylinderGeometry(0.05, 0.05, 0.42, 6), toon(col(A, look.suit)), [sd * (0.27 + (bw - 1) * 0.2), 0.6 + lift, 0], [0, 0, sd * 0.12], 1.1);
    add(g, new T.SphereGeometry(0.055, 6, 5), toon(A && A.t >= 1 ? hx(A.color) : hx(look.skin || '#c98d63')), [sd * ((RIG ? 0.27 : 0.3) + (bw - 1) * 0.2), 0.37 + lift, 0], null, 0);
    if (A && A.t === 1) add(g, new T.CylinderGeometry(0.062, 0.062, 0.05, 8), glow(hx(A.glow)), [sd * (0.27 + (bw - 1) * 0.2), 0.45 + lift, 0], null, 0);
    if (A && A.t >= 4) for (let i = 0; i < A.t - 2; i++) add(g, new T.TorusGeometry(0.075, 0.012, 4, 12), glow(hx(A.glow)), [sd * (0.27 + (bw - 1) * 0.2), 0.48 + i * 0.1 + lift, 0], [Math.PI / 2, 0, 0], 0);
    if (A && A.t >= 3) { const sh = A.arms;
      if (sh === 'claws') add(g, new T.ConeGeometry(0.04, 0.16, 5), toon(hx(A.glow)), [sd * 0.31, 0.27 + lift, 0.03], [Math.PI, 0, 0], 0);
      if (sh === 'blades') add(g, box(0.02, 0.35, 0.08), toon(hx(A.glow)), [sd * 0.34, 0.5 + lift, 0], [0, 0, sd * 0.3], 0);
      if (sh === 'veins') add(g, new T.CylinderGeometry(0.058, 0.058, 0.4, 6, 1, true), new T.MeshBasicMaterial({ color: hx(A.glow), wireframe: true }), [sd * 0.27, 0.6 + lift, 0], [0, 0, sd * 0.12], 0);
      if (sh === 'sparks') add(g, new T.SphereGeometry(0.04, 5, 4), glow(hx(A.glow)), [sd * 0.31, 0.42 + lift, 0.05], null, 0);
      if (sh === 'vines') add(g, new T.TorusGeometry(0.07, 0.015, 4, 12), toon(hx(A.color)), [sd * 0.27, 0.6 + lift, 0], [Math.PI / 2, 0, 0], 0); }
  });
  // head
  MK.push(['head', g.children.length]);
  const hd = add(g, new T.SphereGeometry(0.19, 12, 10), toon(H && H.t >= 2 ? hx(H.color) : XM.h && XM.h !== 'poignant' ? xc(XM.h, 0) : hx(look.skin || '#c98d63')), [0, 1.03 + lift, 0], null, 1.08);
  if (XM.h) mixHead(g, hd, XM.h, xc(XM.h, 0), xc(XM.h, 1), lift);
  if (H && H.t >= 3 && H.head === 'elongate') hd.scale.set(0.9, 1.4, 0.9);
  else if (look.faceShape) hd.scale.set(...({ round: [1.06, 0.96, 1.04], square: [1.04, 1, 1.02], long: [0.92, 1.12, 0.95] }[look.faceShape] || [1, 1, 1]));   // v0.195: face shape
  { const hm = toon(hx(look.hair || '#1c1a17')), hy = 1.06 + lift, st = look.hairStyle;   // v0.82: hairstyles, facial hair, accessories
    if (st === 'afro') add(g, new T.SphereGeometry(0.27, 12, 9), hm, [0, hy + 0.04, -0.03], null, 0);
    else if (st !== 'bald' && st !== 'shaved_sides') add(g, new T.SphereGeometry(0.195, 12, 6, 0, 6.283, 0, st === 'buzz' ? 1.2 : 1.4), hm, [0, hy, 0], null, 0);
    if (st === 'bob' || st === 'wavy') add(g, new T.CylinderGeometry(0.2, 0.215, st === 'wavy' ? 0.3 : 0.22, 10, 1, true, Math.PI * 0.55, Math.PI * 0.9), hm, [0, hy - (st === 'wavy' ? 0.14 : 0.1), -0.01], null, 0);   // v0.195: more hair
    if (st === 'long_curly') [[-0.15, -0.1], [-0.16, -0.25], [0.15, -0.1], [0.16, -0.25], [0, -0.2]].forEach(([x, y]) => add(g, new T.SphereGeometry(0.075, 7, 5), hm, [x, hy + y, x ? -0.04 : -0.16], null, 0));
    if (st === 'spiky') [-0.1, -0.03, 0.04, 0.11].forEach((x, i) => add(g, new T.ConeGeometry(0.04, 0.14, 4), hm, [x, hy + 0.16 - Math.abs(x) * 0.3, (i % 2) * 0.04 - 0.02], [0, 0, -x * 2.5], 0));
    if (st === 'topknot') add(g, new T.SphereGeometry(0.075, 8, 6), hm, [0, hy + 0.21, -0.02], null, 0);
    if (st === 'twin_buns') [-1, 1].forEach(sd => add(g, new T.SphereGeometry(0.075, 8, 6), hm, [sd * 0.14, hy + 0.15, -0.02], null, 0));
    if (st === 'side_part') add(g, box(0.16, 0.05, 0.2), hm, [0.06, hy + 0.15, 0.03], [0, 0, -0.35], 0);
    if (st === 'shaved_sides') add(g, box(0.12, 0.09, 0.34), hm, [0, hy + 0.15, -0.02], null, 0);
    if (st === 'long' || st === 'locs' || st === 'braids') add(g, new T.CylinderGeometry(0.17, 0.15, 0.34, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8), hm, [0, hy - 0.2, -0.02], null, 0);
    if (st === 'bun') add(g, new T.SphereGeometry(0.08, 8, 6), hm, [0, hy + 0.16, -0.1], null, 0);
    if (st === 'ponytail') add(g, new T.ConeGeometry(0.06, 0.3, 6), hm, [0, hy - 0.08, -0.22], [0.35, 0, Math.PI], 0);
    if (st === 'mohawk' || st === 'crest') add(g, box(0.05, 0.12, 0.3), hm, [0, hy + 0.17, -0.02], null, 0);
    if (st === 'curly') [-0.12, 0, 0.12].forEach(x => add(g, new T.SphereGeometry(0.07, 7, 5), hm, [x, hy + 0.13, 0.02], null, 0));
    const fy = 1.03 + lift;
    if (look.face === 'beard') { const b = add(g, new T.SphereGeometry(0.16, 10, 7, 0, 6.283, Math.PI * 0.5, Math.PI * 0.4), hm, [0, fy - 0.02, 0.05], null, 0); b.scale.set(1, 1.1, 1); }
    if (look.face === 'goatee') add(g, new T.SphereGeometry(0.05, 6, 5), hm, [0, fy - 0.15, 0.13], null, 0);
    if (look.face === 'mustache') add(g, box(0.1, 0.025, 0.03), hm, [0, fy - 0.06, 0.18], null, 0);
    if (look.face === 'sideburns') [-1, 1].forEach(sd => add(g, box(0.03, 0.1, 0.05), hm, [sd * 0.18, fy - 0.02, 0.04], null, 0));
    if (look.face === 'handlebar') { add(g, box(0.12, 0.025, 0.03), hm, [0, fy - 0.06, 0.18], null, 0); [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.015, 0.06, 4), hm, [sd * 0.07, fy - 0.03, 0.17], [0, 0, sd * 0.5], 0)); }
    if (look.face === 'chin_strap') add(g, new T.TorusGeometry(0.16, 0.02, 4, 16, Math.PI), hm, [0, fy - 0.03, 0.02], [0, 0, Math.PI], 0);
    if (look.acc === 'eyepatch') { add(g, new T.CylinderGeometry(0.04, 0.04, 0.02, 8), toon(0x111111), [0.07, fy + 0.02, 0.18], [Math.PI / 2, 0, 0], 0); add(g, new T.TorusGeometry(0.195, 0.008, 4, 20), toon(0x111111), [0, fy + 0.05, 0], [Math.PI / 2, 0, 0.2], 0); }
    if (look.acc === 'beanie') { add(g, new T.SphereGeometry(0.205, 12, 6, 0, 6.283, 0, 1.3), toon(0x3a5a8a), [0, hy + 0.02, 0], null, 0); add(g, new T.SphereGeometry(0.05, 6, 5), toon(0xe8e0d0), [0, hy + 0.22, 0], null, 0); }
    if (look.acc === 'cap') { add(g, new T.SphereGeometry(0.205, 12, 6, 0, 6.283, 0, 1.2), toon(0xb23a2e), [0, hy + 0.02, 0], null, 0); add(g, box(0.2, 0.02, 0.14), toon(0x8a2a20), [0, hy + 0.07, 0.2], null, 0); }
    if (look.acc === 'headphones') { add(g, new T.TorusGeometry(0.21, 0.018, 5, 18, Math.PI), toon(0x2a2e34), [0, fy, 0], null, 0); [-1, 1].forEach(sd => add(g, new T.CylinderGeometry(0.06, 0.06, 0.04, 10), toon(0x2a2e34), [sd * 0.2, fy, 0], [0, 0, Math.PI / 2], 0)); }
    if (look.acc === 'goggles') [-1, 1].forEach(sd => add(g, new T.CylinderGeometry(0.045, 0.045, 0.03, 10), glow(0x7fc8ff), [sd * 0.07, fy + 0.1, 0.17], [Math.PI / 2, 0, 0], 0));
    if (look.acc === 'nose_ring') add(g, new T.TorusGeometry(0.015, 0.004, 4, 8), toon(0xf0c040), [0.02, fy - 0.04, 0.19], null, 0);
    if (look.acc === 'bandana') add(g, new T.TorusGeometry(0.195, 0.025, 5, 18), toon(0xc04a3a), [0, fy + 0.1, 0], [Math.PI / 2, 0, 0], 0);
    if (look.acc === 'glasses' || look.acc === 'round_glasses') add(g, box(0.26, 0.05, 0.02), toon(0x16181b), [0, fy + 0.02, 0.185], null, 0);
    if (look.acc === 'headband') add(g, new T.TorusGeometry(0.19, 0.022, 5, 18), toon(0xc9534a), [0, fy + 0.09, 0], [Math.PI / 2, 0, 0], 0);
    if (look.acc === 'scarf') add(g, new T.TorusGeometry(0.13, 0.045, 6, 16), toon(0xc9534a), [0, 0.87 + lift, 0], [Math.PI / 2, 0, 0], 0);
    if (look.acc === 'earring') [-1, 1].forEach(sd => add(g, new T.SphereGeometry(0.02, 5, 4), toon(0xf0c040), [sd * 0.19, fy - 0.04, 0], null, 0)); }
  if (H) [-0.07, 0.07].forEach(x => add(g, new T.SphereGeometry(0.03, 5, 4), glow(hx(H.glow)), [x, 1.05 + lift, 0.17], null, 0));
  if (H && H.t === 1) [-0.09, 0.09].forEach(x => add(g, box(0.05, 0.02, 0.02), glow(hx(H.glow)), [x, 0.97 + lift, 0.17], [0, x * 4, 0], 0));
  if (H && H.t >= 4) add(g, new T.TorusGeometry(H.t >= 5 ? 0.27 : 0.23, 0.014, 4, 22), glow(hx(H.glow)), [0, 1.34 + lift, 0], [Math.PI / 2, 0, 0], 0);
  if (H && H.t >= 3) { const sh = H.head, y = 1.2 + lift, hc = toon(hx(H.color));
    if (sh === 'crest') add(g, new T.ConeGeometry(0.06, 0.25, 4), hc, [0, y + 0.08, 0], null, 1.1);
    if (sh === 'caps') [-0.1, 0.1].forEach(x => add(g, new T.SphereGeometry(0.08, 8, 5, 0, 6.283, 0, 1.6), hc, [x, y, 0], null, 1.1));
    if (sh === 'spikes') [-0.1, 0, 0.1].forEach(x => add(g, new T.ConeGeometry(0.035, 0.16, 4), hc, [x, y + 0.02, 0], [0, 0, -x * 2], 0));
    if (sh === 'frills') [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.08, 0.2, 3), hc, [sd * 0.2, y - 0.15, 0], [0, 0, sd * 1.3], 0));
    if (sh === 'horns') [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.035, 0.22, 5), toon(hx(H.glow)), [sd * 0.1, y + 0.02, 0], [0, 0, -sd * 0.5], 0));
    if (sh === 'antennae') [-1, 1].forEach(sd => { add(g, new T.CylinderGeometry(0.01, 0.01, 0.25, 4), hc, [sd * 0.08, y + 0.05, 0], [0, 0, -sd * 0.3], 0); add(g, new T.SphereGeometry(0.03, 5, 4), glow(hx(H.glow)), [sd * 0.12, y + 0.17, 0], null, 0); });
    if (sh === 'facets') add(g, new T.OctahedronGeometry(0.1), toon(hx(H.glow)), [0, y + 0.02, 0], null, 1.1);
    if (sh === 'tendrils') [-0.08, 0.08].forEach(x => add(g, new T.CylinderGeometry(0.015, 0.008, 0.22, 4), hc, [x, 0.86 + lift, 0.12], null, 0)); }
  if (look.monster) {   // v0.310: someone who turned: spines down the back, a heavy brow, glowing eyes
    const c1 = toon(hx((Tq || A || H || L || I || {}).color || '#5a4a6a')), c2 = hx((H || Tq || A || L || I || {}).glow || '#ff5a3a'); for (let i = 0; i < 5; i++) add(g, new T.ConeGeometry(0.05, 0.2 - Math.abs(i - 2) * 0.03, 5), c1, [0, 0.45 + i * 0.11 + lift, -0.2], [-1.1, 0, 0], 1.08);
    [-1, 1].forEach(sd => { add(g, new T.SphereGeometry(0.12, 8, 6), c1, [sd * 0.25 * bw, 0.84 + lift, 0], null, 1.08); add(g, new T.ConeGeometry(0.04, 0.17, 5), c1, [sd * 0.31 * bw, 0.95 + lift, 0], [0, 0, -sd * 0.6], 0); add(g, new T.SphereGeometry(0.034, 6, 5), glow(c2), [sd * 0.07, 1.05 + lift, 0.18], null, 0); }); add(g, box(0.26, 0.045, 0.06), c1, [0, 1.105 + lift, 0.16], null, 1.05); }
  if (RIG && look.style) dress(g, look, { lift, bw, hx, H, Tq, A, L });
  if (RIG) { rigUp(g, MK, { lift, stilt, bw }); const R = g.userData.rig, mo = {}; for (const z of [H, Tq, A, L, I]) if (z && z.motion && z.t >= 1) for (const k in z.motion) mo[k] = Math.max(mo[k] || 0, z.motion[k] * (z.t / 3));
    R.motion = mo; R.glows = []; g.traverse(o => { if (o.isMesh && o.material && o.material.type === 'MeshBasicMaterial' && !o.userData.zone && !o.material.transparent && o.material.color) R.glows.push(o); });
    R.tent = { legs: !!(L && L.t >= 3 && L.legs === 'tentacles') || XM.l === 'lumari', arms: !!(A && A.t >= 3 && A.arms === 'tentacles') || XM.a === 'lumari' };
    if (mo.spark) { const sp = new T.Mesh(new T.OctahedronGeometry(0.035), glow(hx((A || H || Tq || I || L || {}).glow || '#ffd83a'))); sp.position.set(0, -0.04, 0.05); R.haR.add(sp); R.spark = sp; } }
  if (look.height && look.height !== 1) g.scale.multiplyScalar(Math.max(0.88, Math.min(1.12, look.height)));
  if (look.monster) { const k = Math.max(1, Math.min(1.7, look.monster)); g.scale.set(g.scale.x * k * 1.12, g.scale.y * k, g.scale.z * k * 1.12); }
  return g;
}


/* v0.188: clothes on the jointed figures. Each piece says which body zone it belongs to, so it moves with that part. */
/* v0.302: body parts from other peoples, on a human frame. Thallin: bark, leaves and roots. Cindrak: shell, plates and claws. Lumari: mantle, fins and tentacles. Poignant: grey skin, plating and spines. */
function mixLegs(g, s, c, c2) {
  [-0.09, 0.09].forEach(x => { const sd = x < 0 ? -1 : 1;
    if (s === 'lumari') { for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) add(g, new T.SphereGeometry(0.066 - i * 0.009, 6, 5), toon(i % 2 ? c2 : c), [x * (1 + i * (k ? 0.35 : 0.12)), 0.32 - i * 0.068, (k ? -0.03 : 0.03) * (1 + i * 0.5)], null, 1.08); }
    else if (s === 'cindrak') { add(g, new T.CylinderGeometry(0.1, 0.085, 0.2, 6), toon(c), [x, 0.27, 0], null, 1.08); add(g, new T.CylinderGeometry(0.085, 0.11, 0.2, 6), toon(c), [x, 0.1, 0], null, 1.08); add(g, new T.SphereGeometry(0.07, 7, 5, 0, 6.283, 0, 1.5), toon(c2), [x, 0.19, 0.06], [1.2, 0, 0], 0); [-0.05, 0, 0.05].forEach(z => add(g, new T.ConeGeometry(0.022, 0.07, 4), toon(c2), [x + z, 0.03, 0.11], [1.4, 0, 0], 0)); }
    else { add(g, new T.CylinderGeometry(0.055, 0.05, 0.2, 5), toon(c), [x, 0.27, 0], [0, 0, -sd * 0.08], 1.08); add(g, new T.CylinderGeometry(0.05, 0.06, 0.18, 5), toon(c), [x, 0.1, 0], [0, 0, sd * 0.1], 1.08); [[0.07, 0.02], [-0.03, 0.09], [-0.03, -0.08]].forEach(([rx, rz]) => add(g, new T.ConeGeometry(0.024, 0.16, 4), toon(c), [x + sd * rx, 0.035, rz], [rz * 14, 0, -sd * rx * 16], 0)); add(g, new T.SphereGeometry(0.03, 5, 4), glow(c2), [x, 0.2, 0.05], null, 0); } });
}
function mixTorso(g, s, c, c2, lift, bw) { const y = 0.6 + lift;
  if (s === 'cindrak') { const m = add(g, new T.SphereGeometry(0.29 * bw, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(c), [0, y + 0.06, -0.09], [-0.45, 0, 0], 1.06); m.scale.set(1, 1.15, 0.85); [0.14, 0.02, -0.1].forEach((d, i) => add(g, box((0.34 - i * 0.03) * bw, 0.09, 0.04), toon(i % 2 ? c2 : c), [0, y + d, 0.21], null, 1.04)); }
  else if (s === 'lumari') { [0.1, -0.02, -0.14].forEach((d, i) => add(g, new T.TorusGeometry((0.21 + i * 0.012) * bw, 0.022, 5, 18), toon(c), [0, y + d, 0], [Math.PI / 2, 0, 0], 0)); [[-0.07, 0.1], [0.08, 0.03], [-0.02, -0.07], [0.06, -0.15]].forEach(([x, d]) => add(g, new T.SphereGeometry(0.026, 6, 5), glow(c2), [x, y + d, 0.215], null, 0)); [-1, 1].forEach(sd => add(g, new T.ConeGeometry(0.1, 0.3, 3), toon(c2), [sd * 0.1, y + 0.04, -0.24], [-0.4, 0, -sd * 0.4], 1.05)); }
  else if (s === 'thallin') { [-0.14, -0.05, 0.05, 0.14].forEach((x, i) => add(g, box(0.06, 0.42 - (i % 2) * 0.08, 0.03), toon(c), [x, y, 0.2 - Math.abs(x) * 0.25], null, 1.04)); [[-0.16, 0.24], [0.17, 0.2], [0.02, 0.27]].forEach(([x, d], i) => add(g, new T.ConeGeometry(0.055, 0.2, 3), toon(i % 2 ? c2 : 0x6f9a44), [x, y + d - 0.02, -0.12], [-0.7, 0, -x * 4], 1.05)); add(g, new T.SphereGeometry(0.04, 6, 5), glow(c2), [0.05, y + 0.08, 0.215], null, 0); }
  else { [0.12, -0.02].forEach(d => [-1, 1].forEach(sd => add(g, box(0.15 * bw, 0.11, 0.03), toon(c), [sd * 0.085, y + d, 0.205], [0, sd * 0.25, 0], 1.04))); [0.2, 0.08, -0.04].forEach(d => add(g, new T.ConeGeometry(0.028, 0.11, 4), toon(c2), [0, y + d, -0.24], [-1.3, 0, 0], 0)); }
}
function mixArm(g, s, c, c2, sd, ax, lift) {
  if (s === 'lumari') { for (let i = 0; i < 6; i++) add(g, new T.SphereGeometry(0.06 - i * 0.007, 6, 5), toon(i % 2 ? c2 : c), [ax + sd * i * 0.018, 0.79 - i * 0.088 + lift, 0.012 * i * i * 0.35], null, 1.08); return; }
  const w = s === 'cindrak' ? 0.078 : 0.042; add(g, new T.CylinderGeometry(w, w * 0.9, 0.22, 6), toon(c), [ax, 0.71 + lift, 0], null, 1.08); add(g, new T.CylinderGeometry(w * 0.9, w * 0.95, 0.22, 6), toon(c), [ax, 0.5 + lift, 0], null, 1.08);
  if (s === 'cindrak') { add(g, new T.SphereGeometry(0.1, 8, 5, 0, 6.283, 0, 1.5), toon(c2), [ax, 0.79 + lift, 0], [0, 0, -sd * 0.5], 1.05); [-0.035, 0.035].forEach(z => add(g, new T.ConeGeometry(0.036, 0.15, 5), toon(c2), [ax + z * 0.4, 0.33 + lift, z + 0.02], [Math.PI, 0, 0], 1.05)); }
  else { [[0.76, 0.05], [0.6, -0.05], [0.5, 0.05]].forEach(([y, z], i) => add(g, new T.ConeGeometry(0.035, 0.13, 3), toon(i % 2 ? c2 : 0x6f9a44), [ax + sd * 0.05, y + lift, z], [0, 0, -sd * 1.1], 0)); [-0.03, 0, 0.03].forEach(z => add(g, new T.CylinderGeometry(0.009, 0.005, 0.11, 4), toon(c), [ax + z * 0.5, 0.34 + lift, z], null, 0)); }
}
function mixHead(g, hd, s, c, c2, lift) { const y = 1.03 + lift, eye = (x, dy, r, m) => add(g, new T.SphereGeometry(r, 7, 5), m, [x, y + dy, 0.165], null, 0);
  if (s === 'lumari') { hd.scale.set(1, 1.12, 1.08); const m = add(g, new T.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, 1.45), toon(c), [0, y + 0.05, -0.03], [-0.25, 0, 0], 1.05); m.scale.set(1, 1.35, 1.05); [-1, 1].forEach(sd => { add(g, new T.ConeGeometry(0.08, 0.24, 3), toon(c2), [sd * 0.21, y + 0.02, -0.03], [0, 0, sd * 1.35], 1.05); eye(sd * 0.085, 0.01, 0.045, glow(c2)); add(g, new T.CylinderGeometry(0.018, 0.008, 0.16, 5), toon(c), [sd * 0.05, y - 0.19, 0.13], null, 0); }); }
  else if (s === 'cindrak') { hd.scale.set(1.08, 0.94, 1.04); add(g, box(0.34, 0.07, 0.12), toon(c2), [0, y + 0.08, 0.14], [0.25, 0, 0], 1.05); add(g, new T.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, 1.25), toon(c), [0, y + 0.03, -0.02], null, 1.06); [-1, 1].forEach(sd => { add(g, new T.ConeGeometry(0.045, 0.24, 6), toon(c2), [sd * 0.15, y + 0.2, 0], [0, 0, -sd * 0.6], 1.05); eye(sd * 0.07, 0.01, 0.026, glow(0xffb04a)); }); add(g, box(0.16, 0.07, 0.06), toon(c), [0, y - 0.11, 0.15], null, 1.04); }
  else if (s === 'thallin') { hd.scale.set(0.9, 1.16, 0.92); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(g, new T.ConeGeometry(0.055, 0.24, 3), toon(i % 3 ? 0x6f9a44 : c2), [Math.sin(a) * 0.12, y + 0.22, Math.cos(a) * 0.12 - 0.02], [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7], 1.04); } add(g, new T.SphereGeometry(0.05, 7, 5), glow(c2), [0, y + 0.26, -0.01], null, 0); [-1, 0, 1].forEach(k => eye(k * 0.065, k ? 0.02 : 0.075, 0.02, glow(c2))); }
  else { [-0.06, 0.06].forEach(x => add(g, box(0.07, 0.035, 0.05), toon(c), [x, y + 0.07, 0.165], [0, 0, x > 0 ? -0.2 : 0.2], 0)); [0.19, 0.13, 0.04].forEach((d, i) => add(g, new T.ConeGeometry(0.024, 0.1, 4), toon(c2), [0, y + d, -0.08 - i * 0.055], [-0.5 - i * 0.4, 0, 0], 0)); }
}
function dress(g, look, o) {
  const lift = o.lift, bw = o.bw, hx = o.hx, Z = (zone, geo, m, pos, rot, ol) => { const q = add(g, geo, m, pos, rot, ol == null ? 0 : ol); q.userData.zone = zone; return q; };
  const dark = c => { const v = hx(c); return (((v >> 16 & 255) * 0.55) << 16) | (((v >> 8 & 255) * 0.55) << 8) | ((v & 255) * 0.55); }, st = look.style, suit = look.suit, hy = 1.03 + lift, ty = 0.6 + lift;
  const legs = (fn) => [-0.09, 0.09].forEach(fn), arms = (fn) => [-1, 1].forEach(sd => fn(sd, sd * (0.27 + (bw - 1) * 0.2)));
  const boots = c => legs(x => Z('legs', box(0.11, 0.07, 0.18), toon(c), [x, 0.035, 0.03], null, 1.05));
  if (st === 'tactical') { Z('torso', box(0.42 * bw, 0.3, 0.34), toon(0x2e3326), [0, ty + 0.05, 0], null, 1.04); [-0.1, 0.1].forEach(x => Z('torso', box(0.08, 0.08, 0.04), toon(0x3a4030), [x, ty - 0.02, 0.18], null, 0));
    Z('torso', new T.TorusGeometry(0.22 * bw, 0.025, 4, 16), toon(0x1e2018), [0, 0.38 + lift, 0], [Math.PI / 2, 0, 0], 0); legs(x => Z('legs', box(0.09, 0.07, 0.05), toon(0x2e3326), [x, 0.19, 0.07], null, 0)); boots(0x1a1a18);
    Z('head', new T.CylinderGeometry(0.17, 0.19, 0.06, 12), toon(dark(suit)), [0.02, hy + 0.15, 0], [0, 0, -0.15], 0); }
  if (st === 'coveralls') { [-0.08, 0.08].forEach(x => Z('torso', box(0.04, 0.32, 0.02), toon(dark(suit)), [x, ty + 0.08, 0.21], null, 0)); Z('torso', box(0.2, 0.14, 0.03), toon(dark(suit)), [0, ty - 0.08, 0.21], null, 0);
    Z('torso', new T.TorusGeometry(0.22 * bw, 0.022, 4, 16), toon(0x5a4632), [0, 0.39 + lift, 0], [Math.PI / 2, 0, 0], 0); Z('torso', box(0.08, 0.09, 0.05), toon(0x5a4632), [0.17, 0.36 + lift, 0.12], null, 0); boots(0x3a2e22);
    Z('head', new T.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.2), toon(suit && hx(suit)), [0, hy + 0.03, 0], null, 0); Z('head', box(0.2, 0.02, 0.12), toon(hx(suit)), [0, hy + 0.08, 0.18], null, 0); }
  if (st === 'coat') { Z('torso', new T.CylinderGeometry(0.22 * bw, 0.27 * bw, 0.62, 10, 1, true), toon(0xf4f4f0, { side: T.DoubleSide }), [0, ty - 0.08, 0], null, 0); Z('torso', box(0.14, 0.1, 0.03), toon(hx(suit)), [0, ty + 0.18, 0.2], null, 0);
    arms((sd, x) => { Z('arms', new T.CylinderGeometry(0.062, 0.058, 0.22, 6), toon(0xf4f4f0), [x, 0.71 + lift, 0], null, 0); Z('arms', new T.CylinderGeometry(0.058, 0.055, 0.2, 6), toon(0xf4f4f0), [x, 0.51 + lift, 0], null, 0); }); }
  if (st === 'scrubs') { Z('torso', box(0.12, 0.1, 0.02), toon(dark(suit)), [0, ty + 0.16, 0.21], [0, 0, Math.PI / 4], 0); Z('head', new T.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.25), toon(hx(suit)), [0, hy + 0.02, 0], null, 0); }
  if (st === 'apron') { Z('torso', box(0.32 * bw, 0.5, 0.02), toon(0xf4f4f0), [0, ty - 0.08, 0.22], null, 0); Z('head', new T.CylinderGeometry(0.15, 0.13, 0.2, 10), toon(0xf4f4f0), [0, hy + 0.22, 0], null, 0); Z('head', new T.SphereGeometry(0.17, 10, 6), toon(0xf4f4f0), [0, hy + 0.33, 0], null, 0); }
  if (st === 'street') { Z('torso', new T.TorusGeometry(0.12, 0.03, 5, 14), toon(dark(suit)), [0, 0.85 + lift, 0], [Math.PI / 2, 0, 0], 0); boots(0x2a2622); }
  if (st === 'pjs') { [0.45, 0.6, 0.75].forEach(y => Z('torso', new T.TorusGeometry(0.215 * bw, 0.012, 4, 16), toon(0xf4f4f0), [0, y + lift, 0], [Math.PI / 2, 0, 0], 0)); legs(x => Z('legs', new T.CylinderGeometry(0.07, 0.07, 0.02, 6), toon(0xf4f4f0), [x, 0.12, 0], null, 0)); }
  if (st === 'spacesuit') { Z('torso', new T.CylinderGeometry(0.26 * bw, 0.27 * bw, 0.52, 10), toon(0xe8e8e4), [0, ty, 0], null, 1.03); Z('torso', box(0.16, 0.1, 0.03), toon(hx(suit)), [0, ty + 0.06, 0.26], null, 0); Z('torso', box(0.3, 0.38, 0.16), toon(0xd0d0cc), [0, ty + 0.04, -0.25], null, 1.04);
    Z('head', new T.SphereGeometry(0.27, 14, 10), new T.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.32, depthWrite: false }), [0, hy, 0], null, 0); Z('torso', new T.TorusGeometry(0.2, 0.04, 6, 16), toon(0xb0b0ac), [0, 0.86 + lift, 0], [Math.PI / 2, 0, 0], 0); boots(0xd0d0cc);
    arms((sd, x) => Z('arms', new T.SphereGeometry(0.07, 6, 5), toon(0xd0d0cc), [x, 0.38 + lift, 0], null, 0)); }
  if (st === 'kids') { Z('torso', new T.CircleGeometry(0.05, 5), toon(0xfff0a0), [0.08, ty + 0.08, 0.215], null, 0); boots(0x3a6ab2); }
  if (st === 'formal') { Z('torso', box(0.05, 0.26, 0.02), toon(0xa02030), [0, ty + 0.05, 0.215], null, 0); Z('torso', box(0.12, 0.05, 0.022), toon(0xf4f4f0), [0, ty + 0.2, 0.21], null, 0); }
  if (st === 'blur') { const cs = [0xd8b090, 0xc09070, 0xe8c8a8, 0xb08060]; let k = 0;   // a pixel square for decency (the figures have nothing to hide; it's a joke)
    for (const zz of [0.245, -0.245]) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) Z('torso', box(0.095, 0.095, 0.03), new T.MeshBasicMaterial({ color: cs[k++ % cs.length] }), [-0.095 + c * 0.095, 0.38 + lift + r * 0.095, zz * bw], null, 0); }   // v0.290: sits clear of the widest part of the body, so nothing pokes through
}
/* v0.186: joints for the figures: the same parts, hung on hips, knees, shoulders, elbows, hands and a neck so they can walk, sit, reach and hold things */
function rigUp(g, MK, o) {
  const lift = o.lift, hipY = 0.36 + lift, kneeY = 0.18 * o.stilt, sx = 0.27 + (o.bw - 1) * 0.2, shY = 0.82 + lift, elY = 0.6 + lift, haY = 0.37 + lift, nkY = 0.86 + lift;
  const kids = g.children.slice(), at = (k, i) => { let z = 'legs'; for (const [n, s] of MK) if (i >= s) z = n; return z; };
  const G = (parent, x, y, z) => { const q = new T.Group(); q.position.set(x, y, z); parent.add(q); return q; };
  const torso = G(g, 0, hipY, 0), head = G(torso, 0, nkY - hipY, 0), hipL = G(g, -0.09, hipY, 0), hipR = G(g, 0.09, hipY, 0), knL = G(hipL, 0, kneeY - hipY, 0), knR = G(hipR, 0, kneeY - hipY, 0);
  const shL = G(torso, -sx, shY - hipY, 0), shR = G(torso, sx, shY - hipY, 0), elL = G(shL, 0, elY - shY, 0), elR = G(shR, 0, elY - shY, 0), haL = G(elL, 0, haY - elY, 0.02), haR = G(elR, 0, haY - elY, 0.02);
  const abs = new Map([[g, [0, 0, 0]], [torso, [0, hipY, 0]], [head, [0, nkY, 0]], [hipL, [-0.09, hipY, 0]], [hipR, [0.09, hipY, 0]], [knL, [-0.09, kneeY, 0]], [knR, [0.09, kneeY, 0]], [shL, [-sx, shY, 0]], [shR, [sx, shY, 0]], [elL, [-sx, elY, 0]], [elR, [sx, elY, 0]]]);
  kids.forEach((m, i) => { if (!m.isMesh) return; const z = m.userData.zone || at(0, i), P = m.position; let to = g;
    if (z === 'legs') { if (Math.abs(P.x) < 0.04 && P.y > 0.15) to = torso; else if (Math.abs(P.x) < 0.04) to = g; else { const L = P.x < 0; to = P.y >= kneeY ? (L ? hipL : hipR) : (L ? knL : knR); } }
    else if (z === 'torso') to = torso;
    else if (z === 'arms') { const L = P.x < 0; to = P.y >= elY - 0.01 ? (L ? shL : shR) : (L ? elL : elR); }
    else if (z === 'head') to = P.y < nkY + 0.02 && !(P.z > 0.08 && P.y > 0.8 + lift) ? torso : head;
    const A = abs.get(to); m.position.set(P.x - A[0], P.y - A[1], P.z - A[2]); to.add(m); });
  g.userData.rig = { torso, head, hipL, hipR, knL, knR, shL, shR, elL, elR, haL, haR, hipY }; return g; }
const V3DX = { look: 'new' };
/* Poses. t is time in seconds; gait carries how this person moves (stride, lean, limp, swing, speed); act is what they're doing: { pose, anim }. */
function pose(f, mode, t, gait, act) {
  const R = f && f.userData && f.userData.rig; if (!R) return; const G = gait || {}, st = G.stride == null ? 0.55 : G.stride, sw = G.swing == null ? 0.6 : G.swing, lean = G.lean || 0, A = act || {};
  const Z = (o, x, y, z) => o.rotation.set(x || 0, y || 0, z || 0); Z(R.torso, lean); Z(R.head, G.headDown || 0); for (const k of ['hipL', 'hipR', 'knL', 'knR', 'shL', 'shR', 'elL', 'elR']) Z(R[k]);
  const drop = d => { R.torso.position.y = R.hipY - d; R.hipL.position.y = R.hipY - d; R.hipR.position.y = R.hipY - d; }; drop(0); if (R.seat) R.seat.visible = false;
  if (mode === 'walk' || mode === 'run') { const run = mode === 'run', ph = t * (run ? 13 : 8.5) * (G.speed || 1), s = Math.sin(ph), sR = G.limp ? 0.45 : 1, S2 = run ? st * 1.4 : st;
    Z(R.hipL, -s * S2); Z(R.hipR, s * S2 * sR); Z(R.knL, Math.max(0, Math.cos(ph)) * S2 * 1.3); Z(R.knR, Math.max(0, -Math.cos(ph)) * S2 * 1.3 * sR);
    if (R.held && R.held.two) { Z(R.shL, -0.9); Z(R.shR, -0.9); Z(R.elL, -0.5); Z(R.elR, -0.5); } else { Z(R.shL, s * sw * (run ? 1.3 : 1), 0, -0.08); Z(R.shR, -s * sw * (run ? 1.3 : 1), 0, 0.08); Z(R.elL, -0.25 - (run ? 0.9 : 0)); Z(R.elR, -0.25 - (run ? 0.9 : 0)); }
    R.torso.rotation.x = lean + (run ? 0.18 : 0.04); if (G.limp) R.torso.rotation.z = Math.max(0, -s) * 0.1; return; }
  if (mode === 'lie') { Z(R.shL, 0, 0, -0.15); Z(R.shR, 0, 0, 0.15); return; }
  const P = A.pose || 'stand', b = Math.sin(t * 1.6 + (G.seed || 0));
  if (P === 'sit') { drop(0.16); Z(R.hipL, -1.5); Z(R.hipR, -1.5); Z(R.knL, 1.5); Z(R.knR, 1.5); seat(R).visible = true; }
  else if (P === 'kneel') { drop(0.19); Z(R.hipL, -1.45); Z(R.knL, 1.45); Z(R.hipR, 0.15); Z(R.knR, 1.6); R.torso.rotation.x = lean + 0.2; }
  else if (P === 'bend') { R.torso.rotation.x = lean + 0.75; Z(R.hipL, -0.1); Z(R.hipR, -0.1); Z(R.shL, -0.5); Z(R.shR, -0.5); }
  else if (P === 'reach') { Z(R.shL, -2.6, 0, -0.2); Z(R.shR, -2.6, 0, 0.2); Z(R.elL, -0.2); Z(R.elR, -0.2); }
  else { R.torso.rotation.x = lean + b * 0.015; Z(R.shL, b * 0.03, 0, -0.06); Z(R.shR, -b * 0.03, 0, 0.06); Z(R.elL, -0.12); Z(R.elR, -0.12);
    const shift = Math.sin(t * 0.37 + (G.seed || 0)) > 0.85 ? 0.08 : 0; R.torso.rotation.z = shift * 0.5; Z(R.knL, shift * 1.5); }
  if (P === 'phone') { Z(R.shR, -2.2, 0, 0.5); Z(R.elR, -2.0); }
  // hands: two-handed things are held in front; tools move with the job
  const an = A.anim || (R.held ? 'still' : ''), k = t * 4 + (G.seed || 0);
  if (R.held && R.held.two && an !== 'dance') { Z(R.shL, -0.95, 0, 0.15); Z(R.shR, -0.95, 0, -0.15); Z(R.elL, -0.55); Z(R.elR, -0.55); }
  if (an === 'hammer') { Z(R.shR, -1.3 - Math.max(0, Math.sin(k * 1.5)) * 0.9, 0, 0.1); Z(R.elR, -0.7); }
  else if (an === 'wipe') { Z(R.shL, -0.9, 0, 0.2); Z(R.shR, -0.7, 0, -0.1); R.torso.rotation.y = Math.sin(k * 0.8) * 0.35; }
  else if (an === 'type') { Z(R.shL, -1.0, 0, 0.1); Z(R.shR, -1.0, 0, -0.1); Z(R.elL, -0.9 - Math.max(0, Math.sin(k * 3)) * 0.12); Z(R.elR, -0.9 - Math.max(0, Math.sin(k * 3 + 1.7)) * 0.12); R.head.rotation.x = 0.2; }
  else if (an === 'stir') { Z(R.shR, -0.9 + Math.sin(k) * 0.12, Math.cos(k) * 0.2, 0); Z(R.elR, -0.9); Z(R.shL, -0.7); Z(R.elL, -0.6); R.head.rotation.x = 0.3; }
  else if (an === 'read') { Z(R.shL, -0.9, 0, 0.2); Z(R.shR, -0.9, 0, -0.2); Z(R.elL, -0.9); Z(R.elR, -0.9); R.head.rotation.x = 0.35 + Math.sin(k * 0.2) * 0.05; }
  else if (an === 'drink') { const up = Math.sin(k * 0.4) > 0.7; Z(R.shR, up ? -1.4 : -0.5, 0, 0.1); Z(R.elR, up ? -1.9 : -0.9); R.head.rotation.x = up ? -0.25 : 0; }
  else if (an === 'curl') { Z(R.elR, -0.3 - Math.max(0, Math.sin(k)) * 1.9); Z(R.elL, -0.3 - Math.max(0, Math.sin(k + Math.PI)) * 1.9); }
  else if (an === 'strum') { Z(R.shR, -0.6, 0, -0.3); Z(R.elR, -1.0 + Math.sin(k * 3) * 0.2); Z(R.shL, -1.1, 0, 0.5); Z(R.elL, -0.8); }
  else if (an === 'water') { Z(R.shR, -1.1, 0, 0.1); Z(R.elR, -0.3); if (R.held) R.held.rotation.x = 0.5 + Math.sin(k * 0.5) * 0.15; }
  else if (an === 'dance') { const s = Math.sin(k * 1.5); Z(R.shL, -2.4 + s * 0.5, 0, -0.3); Z(R.shR, -2.4 - s * 0.5, 0, 0.3); R.torso.rotation.z = s * 0.15; drop(Math.abs(s) * 0.05); }
  else if (an === 'talk') { Z(R.shR, -0.7 + Math.sin(k * 1.3) * 0.35, 0, -0.2); Z(R.elR, -1.1 + Math.sin(k * 2.1) * 0.3); Z(R.shL, -0.3 + Math.max(0, Math.sin(k * 0.9 + 2)) * 0.5); Z(R.elL, -0.6); R.head.rotation.x = Math.sin(k * 1.7) * 0.08; R.head.rotation.z = Math.sin(k * 0.6) * 0.08; }
  else if (an === 'argue') { const s = Math.sin(k * 2.2); Z(R.shL, -1.6 - s * 0.6, 0, -0.3); Z(R.shR, -1.6 + s * 0.6, 0, 0.3); Z(R.elL, -0.5); Z(R.elR, -0.5); R.torso.rotation.x = (G.lean || 0) + 0.18; R.head.rotation.x = -0.1; }
  else if (an === 'fight') { const j = Math.max(0, Math.sin(k * 3)); Z(R.shR, -1.5, 0, 0.1); Z(R.elR, -1.6 + j * 1.5); Z(R.shL, -1.3, 0, -0.1); Z(R.elL, -1.9); R.torso.rotation.x = (G.lean || 0) + 0.2; R.torso.rotation.y = Math.sin(k * 3) * 0.25; Z(R.hipL, -0.3); Z(R.knL, 0.3); }
  else if (an === 'give') { const s = Math.min(1, k % 6 / 1.2); Z(R.shR, -1.1 - s * 0.3, 0, 0.05); Z(R.elR, -0.4 + s * 0.3); R.torso.rotation.x = (G.lean || 0) + 0.1; R.head.rotation.x = 0.1; }   // v0.208: holding something out
  else if (an === 'take') { Z(R.shR, -1.0, 0, 0.05); Z(R.elR, -0.6); Z(R.shL, -0.9, 0, -0.05); Z(R.elL, -0.6); R.head.rotation.x = 0.15; }
  else if (an === 'shove') { const j = Math.max(0, Math.sin(k * 2)); Z(R.shL, -1.4 - j * 0.2, 0, -0.1); Z(R.shR, -1.4 - j * 0.2, 0, 0.1); Z(R.elL, -0.2 - (1 - j) * 0.8); Z(R.elR, -0.2 - (1 - j) * 0.8); R.torso.rotation.x = (G.lean || 0) + 0.15 + j * 0.15; }
  else if (an === 'cower') { Z(R.shL, -2.3, 0, -0.5); Z(R.shR, -2.3, 0, 0.5); Z(R.elL, -2.0); Z(R.elR, -2.0); R.head.rotation.x = 0.45; R.torso.rotation.x = (G.lean || 0) + 0.25; drop(0.05); }
  else if (an === 'snicker') { const s = Math.abs(Math.sin(k * 5)); Z(R.shR, -1.9, 0, 0.35); Z(R.elR, -2.2); R.torso.rotation.x = (G.lean || 0) + 0.12 + s * 0.06; R.head.rotation.x = 0.1 + s * 0.08; Z(R.shL, -0.3 - s * 0.1); }   // v0.209: laughing behind a hand
  else if (an === 'vape') { const ph = (k / 4) % 4, up = ph > 2.6 && ph < 3.4; Z(R.shR, up ? -1.5 : -0.5, 0, up ? 0.35 : 0.1); Z(R.elR, up ? -2.1 : -0.9); R.head.rotation.x = up ? -0.08 : 0.05; }   // v0.210: hand to mouth now and then
  else if (an === 'cards') { const s = Math.sin(k * 0.5); Z(R.shL, -0.8, 0, -0.15); Z(R.elL, -1.2); Z(R.shR, -0.9 + (s > 0.85 ? -0.3 : 0), 0, 0.2); Z(R.elR, -0.9); R.head.rotation.x = 0.3; }
  else if (an === 'stim') { const ph = (k / 3) % 3, up = ph > 2 && ph < 2.6; Z(R.shR, up ? -1.7 : -0.6, 0, up ? 0.6 : 0.1); Z(R.elR, up ? -2.2 : -0.8); R.head.rotation.z = up ? -0.25 : 0; }
  else if (an === 'jitter') { const j = Math.sin(t * 40) * 0.04; Z(R.shL, -0.4 + j, 0, -0.2); Z(R.shR, -0.4 - j, 0, 0.2); Z(R.elL, -1.6); Z(R.elR, -1.6); R.torso.rotation.z = j; R.head.rotation.x = 0.2; }   // v0.210: withdrawal shakes
  else if (an === 'wave') { const s = Math.sin(k * 2.4); Z(R.shR, -2.6, 0, 0.5 + s * 0.35); Z(R.elR, -0.5); }   // v0.212: emotes
  else if (an === 'point') { Z(R.shR, -1.55, 0, 0.05); Z(R.elR, -0.05); R.head.rotation.x = -0.05; }
  else if (an === 'laugh') { const s = Math.abs(Math.sin(k * 3)); R.torso.rotation.x = (G.lean || 0) - 0.12 + s * 0.12; R.head.rotation.x = -0.3 + s * 0.15; Z(R.shL, -0.6, 0, -0.3); Z(R.shR, -0.6, 0, 0.3); Z(R.elL, -1.4); Z(R.elR, -1.4); }
  else if (an === 'shrug') { const s = Math.min(1, (k % 5) / 1.2); Z(R.shL, -0.4, 0, -0.6 * s); Z(R.shR, -0.4, 0, 0.6 * s); Z(R.elL, -1.3 * s); Z(R.elR, -1.3 * s); R.head.rotation.z = 0.12 * s; }
  else if (an === 'facepalm') { Z(R.shR, -1.9, 0, 0.55); Z(R.elR, -2.3); R.head.rotation.x = 0.35; R.torso.rotation.x = (G.lean || 0) + 0.12; }
  else if (an === 'toast') { const up = Math.sin(k * 0.8) > 0; Z(R.shR, up ? -2.7 : -1.5, 0, 0.25); Z(R.elR, up ? -0.3 : -1.0); }
  else if (an === 'clap') { const s = Math.abs(Math.sin(k * 5)); Z(R.shL, -1.2, 0, -0.35 + s * 0.25); Z(R.shR, -1.2, 0, 0.35 - s * 0.25); Z(R.elL, -0.9); Z(R.elR, -0.9); }
  else if (an === 'chairdance') { const s = Math.sin(k * 1.6); R.torso.rotation.z = s * 0.18; Z(R.shL, -1.8 + s * 0.6, 0, -0.4); Z(R.shR, -1.8 - s * 0.6, 0, 0.4); Z(R.elL, -0.8); Z(R.elR, -0.8); R.head.rotation.z = -s * 0.1; }
  else if (an === 'cheer') { const s = Math.abs(Math.sin(k * 1.6)); drop(-s * 0.22); Z(R.shL, -2.8 + s * 0.4, 0, -0.35); Z(R.shR, -2.8 + s * 0.4, 0, 0.35); Z(R.elL, -0.3); Z(R.elR, -0.3); Z(R.knL, s * 0.6); Z(R.knR, s * 0.6); }
  else if (an === 'scratch') { Z(R.shR, -2.4, 0, 0.6); Z(R.elR, -1.6 + Math.sin(k * 6) * 0.15); R.head.rotation.z = 0.15; }
  else if (an === 'cough') { const k = Math.abs(Math.sin(t * 9)); Z(R.shR, -1.7, 0, 0.45); Z(R.elR, -2.2); R.head.rotation.x = 0.15 + k * 0.25; R.torso && (R.torso.rotation.x = k * 0.12); }   // v0.200: a sick cough
  else if (an === 'yawn') { Z(R.shR, -1.9, 0, 0.5); Z(R.elR, -2.1); R.head.rotation.x = -0.35; Z(R.shL, -2.6, 0, -0.3); }
  else if (an === 'wrist') { Z(R.shL, -1.0, 0, 0.4); Z(R.elL, -1.5); R.head.rotation.x = 0.35; }
  else if (an === 'stretch') { const s = Math.sin(k * 0.3); Z(R.shL, -2.9, 0, -0.2 - s * 0.3); Z(R.shR, -2.9, 0, 0.2 + s * 0.3); R.torso.rotation.z = s * 0.2; }
}
/* v0.189: mutations move: glowing parts throb, sparks flicker at the hands, tentacles sway, parasitic bodies twitch now and then */
function mutAnim(f, t, seed) {
  const R = f && f.userData && f.userData.rig; if (!R || !R.motion) return; const M = R.motion, sd = seed || 0;
  if (M.pulse && R.glows.length) { const k = 1 + Math.sin(t * 3 + sd) * M.pulse * 0.6; for (const o of R.glows) o.scale.setScalar(k); }
  if (R.spark) R.spark.visible = Math.sin(t * 23 + sd * 7) * Math.sin(t * 5.3 + sd) > 1 - M.spark * 0.35;
  if (M.sway) { const w = Math.sin(t * 2 + sd) * M.sway; if (R.tent.legs) { R.hipL.rotation.z += w * 0.5; R.hipR.rotation.z -= w * 0.5; } if (R.tent.arms) { R.shL.rotation.z += w; R.shR.rotation.z -= w; } }
  if (M.twitch && Math.sin(t * 0.9 + sd * 3) > 0.985) { R.head.rotation.z += 0.35 * M.twitch; R.shR.rotation.x -= 0.4 * M.twitch; }
}
function seat(R) { if (!R.seat) { const g = new T.Group(); add(g, box(0.36, 0.2, 0.32), toon(0x5a5048), [0, 0.1, -0.06], null, 1.06); R.torso.parent.add(g); R.seat = g; } return R.seat; }
/* Things people hold. Small, made of the same toy blocks. two = held in both hands in front. */
const PROPS = {
  snack: g => { add(g, new T.SphereGeometry(0.05, 8, 6), toon(0xd8a050), [0, 0.03, 0.03], null, 0); },   // v0.212
  bottle: g => { add(g, new T.CylinderGeometry(0.025, 0.03, 0.16, 8), toon(0x3a6a3a), [0, 0.06, 0.02], null, 0); },
  vape: g => { add(g, new T.CylinderGeometry(0.012, 0.012, 0.11, 6), toon(0x3a3f4a), [0, 0.03, 0.02], null, 0); add(g, new T.CylinderGeometry(0.013, 0.013, 0.02, 6), glow(0x7fd3ff), [0, 0.09, 0.02], null, 0); },   // v0.210
  cards: g => { for (let i = 0; i < 4; i++) { const c = add(g, box(0.05, 0.075, 0.003), toon(i % 2 ? 0xf0ece0 : 0xe8e0d0), [-0.03 + i * 0.02, 0.03, 0.02], null, 0); if (c) c.rotation.z = -0.4 + i * 0.25; } },
  injector: g => { add(g, new T.CylinderGeometry(0.015, 0.015, 0.1, 6), toon(0xd8dde4), [0, 0.03, 0.02], null, 0); add(g, new T.CylinderGeometry(0.008, 0.008, 0.03, 6), glow(0x9aff7a), [0, 0.09, 0.02], null, 0); },
  gift: g => { add(g, box(0.12, 0.1, 0.12), toon(0xc84a5a), [0, 0.02, 0.03], null, 0); add(g, box(0.13, 0.02, 0.03), toon(0xf2d27a), [0, 0.075, 0.03], null, 0); add(g, box(0.03, 0.105, 0.125), toon(0xf2d27a), [0, 0.02, 0.03], null, 0); },   // v0.208: a wrapped present
  chit: g => { add(g, box(0.08, 0.05, 0.006), glow(0xf2d27a), [0, 0.02, 0.02], null, 0); },   // v0.208: a credit chit
  parcel: g => { add(g, box(0.14, 0.06, 0.1), toon(0x8a7a5a), [0, 0.01, 0.03], null, 0); },   // v0.208: something borrowed
  clipboard: g => { add(g, box(0.15, 0.2, 0.02), toon(0x8a6a3a), [0, 0, 0], null, 0); add(g, box(0.12, 0.15, 0.022), toon(0xf0ece0), [0, -0.01, 0.002], null, 0); },
  tablet: g => { add(g, box(0.18, 0.13, 0.02), toon(0x22262e), [0, 0, 0], null, 0); add(g, box(0.15, 0.1, 0.022), glow(0x7fc8ff), [0, 0, 0.002], null, 0); },
  phone: g => { add(g, box(0.05, 0.09, 0.015), toon(0x22262e), [0, 0.02, 0], null, 0); },
  book: g => { add(g, box(0.18, 0.04, 0.13), toon(0xa23a2e), [0, 0, 0], null, 0); },
  mug: g => { add(g, new T.CylinderGeometry(0.04, 0.035, 0.08, 8), toon(0xe8e0d0), [0, 0.03, 0.03], null, 0); },
  tray: g => { add(g, box(0.32, 0.02, 0.2), toon(0x9aa0a8), [0, 0, 0], null, 0); add(g, new T.CylinderGeometry(0.05, 0.05, 0.02, 8), toon(0xe8e0d0), [-0.06, 0.02, 0], null, 0); add(g, new T.CylinderGeometry(0.03, 0.03, 0.06, 6), toon(0xc04030), [0.08, 0.04, 0], null, 0); },
  crate: g => { add(g, box(0.3, 0.22, 0.22), toon(0xa8823a), [0, 0, 0], null, 1.04); },
  pan: g => { add(g, new T.CylinderGeometry(0.09, 0.08, 0.03, 10), toon(0x30343a), [0, 0, 0.1], null, 0); add(g, box(0.02, 0.02, 0.14), toon(0x30343a), [0, 0, -0.02], null, 0); },
  wrench: g => { add(g, box(0.025, 0.2, 0.015), toon(0x9aa0a8), [0, -0.04, 0.03], null, 0); add(g, new T.TorusGeometry(0.03, 0.012, 4, 8, 4.5), toon(0x9aa0a8), [0, -0.15, 0.03], null, 0); },
  hammer: g => { add(g, box(0.025, 0.22, 0.025), toon(0x8a6a3a), [0, -0.05, 0.03], null, 0); add(g, box(0.1, 0.04, 0.04), toon(0x60646a), [0, -0.16, 0.03], null, 0); },
  mop: g => { add(g, new T.CylinderGeometry(0.012, 0.012, 0.9, 5), toon(0x8a6a3a), [0, -0.1, 0.12], [-0.35, 0, 0], 0); add(g, box(0.18, 0.05, 0.08), toon(0xd8d0b0), [0, -0.53, 0.27], null, 0); },
  medkit: g => { add(g, box(0.16, 0.12, 0.07), toon(0xf0f0f0), [0, -0.06, 0.03], null, 0); add(g, box(0.06, 0.02, 0.072), toon(0xd03030), [0, -0.06, 0.03], null, 0); add(g, box(0.02, 0.06, 0.072), toon(0xd03030), [0, -0.06, 0.03], null, 0); },
  rifle: g => { add(g, box(0.05, 0.06, 0.5), toon(0x2a2e34), [0, 0, 0], [0.3, 0.4, 0], 0); },
  can: g => { add(g, new T.CylinderGeometry(0.06, 0.07, 0.1, 8), toon(0x5a8a3a), [0, -0.05, 0.05], null, 0); add(g, new T.CylinderGeometry(0.008, 0.012, 0.12, 4), toon(0x5a8a3a), [0, -0.03, 0.14], [1.1, 0, 0], 0); },
  beaker: g => { add(g, new T.CylinderGeometry(0.035, 0.035, 0.09, 8), new T.MeshBasicMaterial({ color: 0x7fe8c0, transparent: true, opacity: 0.8 }), [0, 0, 0.03], null, 0); },
  guitar: g => { add(g, new T.SphereGeometry(0.1, 8, 6), toon(0xa86a2a), [0, 0, 0], null, 0); add(g, box(0.04, 0.03, 0.32), toon(0x5a3a1a), [0.05, 0.08, 0.18], [0.5, 0.6, 0], 0); },
  dumbbell: g => { add(g, box(0.02, 0.02, 0.14), toon(0x60646a), [0, -0.02, 0.03], null, 0); [-1, 1].forEach(sd => add(g, new T.SphereGeometry(0.035, 6, 5), toon(0x30343a), [0, -0.02, 0.03 + sd * 0.07], null, 0)); },
  rod: g => { add(g, new T.CylinderGeometry(0.008, 0.012, 1.0, 4), toon(0x8a6a3a), [0, 0.3, 0.25], [0.9, 0, 0], 0); },
  brush: g => { add(g, box(0.015, 0.14, 0.015), toon(0x8a6a3a), [0, -0.03, 0.04], null, 0); add(g, box(0.025, 0.03, 0.025), toon(0xd03050), [0, -0.1, 0.04], null, 0); },
};
const TWO = new Set(['book', 'tray', 'crate', 'rifle', 'guitar', 'tablet']);
root.OLD={person,pose};
(function(){const CELL=2;
const DEPT = { command: 0xc98a2e, helm: 0xd9a85a, flight: 0xb5562b, engineering: 0x8a7550, life_support: 0x4f8a84, agriculture: 0x6e8a4a, husbandry: 0x8a6e4a,
  medical: 0xa8504a, science: 0x6a5a8a, fabrication: 0x7a7a6a, logistics: 0x5a6a7a, galley: 0xa8783a, security: 0x5a4a4a, education: 0x4a6a8a, comms: 0x3a7a8a, eva: 0x6a6a6a, culture: 0x8a5a7a };
let gm = null; const MATS = {};
const toon = c => MATS[c] || (MATS[c] = new T.MeshToonMaterial({ color: c, gradientMap: gm || (gm = (() => { const t = new T.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })()) }));
const glow = c => MATS['g' + c] || (MATS['g' + c] = new T.MeshBasicMaterial({ color: c }));
let INK = null; const ink = () => INK || (INK = new T.MeshBasicMaterial({ color: 0x06070a, side: T.BackSide }));
const BOX = ok ? new T.BoxGeometry(1, 1, 1) : null;
function add(p, geo, m, x, y, z, ol) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); p.add(o); if (ol) { const k = new T.Mesh(geo, ink()); k.scale.setScalar(ol); o.add(k); } return o; }
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex();
function sprite(text, warn) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  let fs = 60; x.font = '700 ' + fs + 'px system-ui,sans-serif'; while (x.measureText(text).width > 460 && fs > 26) { fs -= 4; x.font = '700 ' + fs + 'px system-ui,sans-serif'; }
  const tw = x.measureText(text).width; x.fillStyle = warn ? 'rgba(90,20,10,.85)' : 'rgba(11,10,9,.8)'; x.beginPath(); (x.roundRect ? x.roundRect(256 - tw / 2 - 18, 22, tw + 36, 84, 16) : x.rect(256 - tw / 2 - 18, 22, tw + 36, 84)); x.fill();
  x.fillStyle = warn ? '#ffd0c4' : '#f1e6d0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(5.6, 1.4, 1); s.renderOrder = 10; return s;
}
function tiles(cells, h, m, y, wx, wz, scale) {
  const im = new T.InstancedMesh(BOX, m, Math.max(1, cells.length)); im.count = cells.length; const d = new T.Object3D();
  cells.forEach(([x, z], i) => { d.position.set(wx(x), y, wz(z)); d.scale.set(CELL * (scale || 0.98), h, CELL * (scale || 0.98)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.instanceMatrix.needsUpdate = true; return im;
}
function props(g, type, cells, col, wx, wz) {
  const cx = cells.reduce((a, c) => a + wx(c[0]), 0) / cells.length, cz = cells.reduce((a, c) => a + wz(c[1]), 0) / cells.length;
  const each = f => cells.forEach(([x, y], i) => f(wx(x), wz(y), i));
  const dark = toon(0x2e2a26), metal = toon(0x8a8f86);
  switch (type) {
    case 'arboretum': each((x, z, i) => { add(g, new T.CylinderGeometry(0.12, 0.15, 0.6, 6), toon(0x6a4a2a), x + (i % 2 ? .4 : -.3), 0.5, z + .2); add(g, new T.ConeGeometry(0.55, 1.2, 8), toon(i % 3 ? 0x5f9a48 : 0x7fb055), x + (i % 2 ? .4 : -.3), 1.3, z + .2, 1.06); }); break;
    case 'hydroponics': case 'aquaculture': each((x, z) => { for (let r = -1; r <= 1; r++) add(g, new T.BoxGeometry(1.6, 0.35, 0.3), toon(type === 'aquaculture' ? 0x3a8aa8 : 0x6fb04a), x, 0.35, z + r * 0.55); }); break;
    case 'quarters': each((x, z, i) => { add(g, new T.BoxGeometry(1.5, 1.0 + (i % 2) * 0.4, 1.5), toon(col), x, 0.65, z, 1.04); add(g, new T.BoxGeometry(1.52, 0.12, 1.52), glow(0xf0a63a), x, 0.85, z); }); break;
    case 'residence': each((x, z, i) => { add(g, new T.BoxGeometry(1.55, 0.95 + (i % 3) * 0.25, 1.4), toon([0x8a6a52, 0x6a7a8a, 0x7a8a5a][i % 3]), x, 0.62, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.62, 0.06), toon(0x3a2a20), x - .35, 0.45, z + .72); add(g, new T.BoxGeometry(0.4, 0.3, 0.05), glow(0xffd48a), x + .35, 0.75, z + .72); if (i % 2) add(g, new T.SphereGeometry(0.16, 7, 5), toon(0x5f9a48), x + .35, 0.42, z + .85); }); break;   // v0.304: front doors, lit windows, a plant or two
    case 'wardroom': each((x, z, i) => { const c = [0xc87a4a, 0x4a8a9a, 0x7fb055, 0x9a5a7a][i % 4]; for (const y of [0.3, 0.85]) add(g, new T.BoxGeometry(1.3, 0.22, 0.6), toon(c), x, y, z - .5, 1.04); add(g, new T.CylinderGeometry(0.5, 0.5, 0.04, 14), toon(0xe0c070), x, 0.16, z + .35); add(g, new T.BoxGeometry(0.2, 0.2, 0.2), toon(0xe0564a), x - .15, 0.28, z + .35); add(g, new T.SphereGeometry(0.13, 8, 6), toon(0x4a8ae0), x + .2, 0.3, z + .45); }); break;   // v0.305: bright bunks, a rug and toys
    case 'guest_cabin': each((x, z, i) => { for (const k of [-.42, .42]) { add(g, new T.BoxGeometry(0.62, 0.35, 1.3), toon(0xe8e0d0), x + k, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.62, 0.1, 0.8), toon(i % 2 ? 0x3a7a8a : 0xa8504a), x + k, 0.62, z + .22); } add(g, new T.BoxGeometry(0.16, 0.5, 0.3), toon(0x6a4a2a), x, 0.45, z - .5); add(g, new T.SphereGeometry(0.1, 7, 5), glow(0xffe08a), x, 0.82, z - .5); }); break;
    case 'lounge': case 'mess_hall': case 'commons': each((x, z) => { add(g, new T.CylinderGeometry(0.4, 0.4, 0.5, 10), toon(0x3a2a20), x, 0.4, z, 1.06); add(g, new T.SphereGeometry(0.12, 8, 6), glow(0xff8a3a), x, 0.8, z); }); break;
    case 'lease_shop': each((x, z, i) => { if (i === 0) add(g, new T.BoxGeometry(1.6, 0.9, 0.5), dark, x, 0.5, z - .5, 1.04); }); break;
    case 'visitor_terminal': each((x, z, i) => { add(g, new T.BoxGeometry(1.4, 0.06, 1.4), toon(0x3e4a52), x, 0.24, z); add(g, new T.BoxGeometry(0.3, 0.06, 1.2), glow(i % 2 ? 0xf0a63a : 0x4fc2b2), x + .55, 0.28, z); if (i === 0) { add(g, new T.BoxGeometry(1.2, 0.8, 0.4), metal, x, 0.6, z - .5, 1.04); add(g, new T.BoxGeometry(0.9, 0.3, 0.05), glow(0x9fe6ff), x, 1.15, z - .3); } }); break;
    case 'contractor_quarters': each((x, z, i) => { add(g, new T.BoxGeometry(1.4, 0.9, 0.6), toon(0x4a4f3a), x, 0.55, z - .35, 1.04); add(g, new T.BoxGeometry(0.5, 1.4, 0.4), metal, x + .45, 0.8, z + .4, 1.04); add(g, new T.BoxGeometry(0.08, 0.08, 0.3), glow(0xff6b4a), x + .45, 1.3, z + .62); }); break;
    case 'galley': each((x, z) => { add(g, new T.BoxGeometry(1.5, 0.6, 0.6), metal, x, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.05, 0.3), glow(0xff8a3a), x, 0.72, z); }); break;
    case 'robotics_bay': each((x, z, i) => { if (i % 3 === 0) { add(g, new T.BoxGeometry(0.7, 1.3, 0.25), metal, x, 0.65, z - .6, 1.04); add(g, new T.BoxGeometry(0.5, 0.06, 0.04), glow(0x4fc2b2), x, 1.1, z - .47); } else if (i % 3 === 1) { add(g, new T.BoxGeometry(1.3, 0.55, 0.6), dark, x, 0.35, z - .3, 1.04); add(g, new T.CylinderGeometry(0.05, 0.05, 0.6, 6), toon(0xf0a63a), x + .4, 0.9, z - .3); } else add(g, new T.CylinderGeometry(0.5, 0.5, 0.06, 16), glow(0x2c5f5a), x, 0.06, z); }); break;
    case 'medbay': each((x, z) => { add(g, new T.BoxGeometry(1.2, 0.35, 0.6), toon(0xd9d2c4), x, 0.35, z); add(g, new T.BoxGeometry(0.25, 0.25, 0.05), glow(0xff6b4a), x, 0.9, z - .6); }); break;
    case 'cryo_bay': each((x, z) => { add(g, new T.CylinderGeometry(0.35, 0.35, 1.5, 10), toon(0x1d3a3a), x - .4, 0.8, z, 1.05); add(g, new T.CylinderGeometry(0.35, 0.35, 1.5, 10), toon(0x1d3a3a), x + .4, 0.8, z, 1.05); add(g, new T.BoxGeometry(1.4, 0.06, 0.2), glow(0x4fc2b2), x, 1.6, z); }); break;
    case 'reactor': add(g, new T.CylinderGeometry(1.2, 1.5, 2.4, 16), metal, cx, 1.3, cz, 1.04); add(g, new T.CylinderGeometry(0.6, 0.6, 2.6, 14), glow(0x7af0ff), cx, 1.4, cz); break;
    case 'bridge': add(g, new T.BoxGeometry(cells.length > 3 ? 3.6 : 2, 0.6, 0.8), dark, cx, 0.4, cz, 1.04); add(g, new T.BoxGeometry(2.2, 0.06, 0.5), glow(0xf0a63a), cx, 0.74, cz); add(g, new T.CylinderGeometry(0.3, 0.35, 0.8, 10), metal, cx, 0.5, cz + 1.2, 1.05); break;
    case 'ai_core': add(g, new T.SphereGeometry(0.9, 16, 12), glow(0x4fc2b2), cx, 1.4, cz); add(g, new T.TorusGeometry(1.2, 0.1, 8, 24), glow(0xf0a63a), cx, 1.4, cz).rotation.x = Math.PI / 2; break;
    case 'water_reclaimer': case 'water_reservoir': each((x, z) => add(g, new T.CylinderGeometry(0.6, 0.6, 1.6, 14), toon(0x3a6a8a), x, 0.9, z, 1.04)); break;
    case 'air_scrubber': each((x, z) => { add(g, new T.CylinderGeometry(0.6, 0.6, 0.3, 16), metal, x, 1.0, z, 1.05); add(g, new T.CylinderGeometry(0.45, 0.45, 0.32, 16), glow(0x4fc2b2), x, 1.0, z); }); break;
    case 'quartermaster': case 'commissary': case 'swap_meet': each((x, z, i) => add(g, new T.BoxGeometry(0.8, 0.8, 0.8), toon(i % 2 ? 0xb5562b : 0x6e7a6a), x + (i % 2 ? .3 : -.3), 0.5, z, 1.05)); break;
    case 'workshop': case 'fabricator': case 'mining_bay': each((x, z) => { add(g, new T.BoxGeometry(1.5, 0.6, 0.7), dark, x, 0.4, z, 1.04); add(g, new T.BoxGeometry(0.4, 0.4, 0.4), metal, x - .3, 0.9, z); }); break;
    case 'lab': case 'xeno_lab': case 'mutation_lab': each((x, z, i) => { add(g, new T.BoxGeometry(1.4, 0.6, 0.6), toon(0xd9d2c4), x, 0.4, z); add(g, new T.CylinderGeometry(0.15, 0.15, 0.5, 8), glow(i % 2 ? 0xb48ad8 : 0x8fd18a), x, 1.0, z); }); break;
    case 'hangar': add(g, new T.BoxGeometry(2.6, 0.8, 1.2), toon(0xb5562b), cx, 0.6, cz, 1.04); add(g, new T.ConeGeometry(0.6, 1.1, 8), toon(0xb5562b), cx + 1.8, 0.6, cz, 1.04).rotation.z = -Math.PI / 2; break;
    case 'power_storage': each((x, z) => { add(g, new T.BoxGeometry(0.7, 1.4, 0.7), dark, x, 0.8, z, 1.05); add(g, new T.BoxGeometry(0.5, 0.1, 0.05), glow(0xffd24a), x, 1.2, z + .36); }); break;
    case 'lift': add(g, new T.CylinderGeometry(0.7, 0.7, 3.2, 12), toon(0x4f534e), cx, 1.6, cz, 1.05); add(g, new T.TorusGeometry(0.75, 0.08, 6, 20), glow(0xf0a63a), cx, 2.6, cz).rotation.x = Math.PI / 2; break;
    default: each((x, z, i) => { if (i % 2 === 0) add(g, new T.BoxGeometry(1.0, 0.6, 0.8), dark, x, 0.4, z, 1.04); });
  }
}

Object.assign(root.OLD,{DEPT,toon,glow,add,BOX,mix,tiles,props})})();
})(window);
