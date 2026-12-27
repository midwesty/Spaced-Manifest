/* SPACED: Manifest — fewer draws (v0.317). BAKE(node, keep) joins every piece under node that never moves into one mesh per material,
   leaving the ones in the Set keep (joints, wheels, blades) as they are, each joined up inside itself. Same look, far less for the
   graphics card to do. Pictures, see-through and double-sided pieces stay separate. */
(function (root) {
'use strict';
const T = root.THREE; if (!T) return;
function bake(node, keep) { const bins = new Map(), later = []; const walk = (par, M) => { for (const o of par.children.slice()) { o.updateMatrix(); const W = M.clone().multiply(o.matrix);
      if (keep.has(o)) { if (par !== node) { W.decompose(o.position, o.quaternion, o.scale); node.add(o); } later.push(o); continue; }
      const m = o.material, ok = o.isMesh && !m.map && !m.transparent && m.side === T.FrontSide; if (ok) { const k = m.isMeshLambertMaterial || m.isMeshStandardMaterial ? m.uuid : m.type + m.color.getHex(); if (!bins.has(k)) bins.set(k, { m, L: [] }); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(W); bins.get(k).L.push(g); o.geometry.dispose(); }
      walk(o, W); if (ok || !o.isMesh) par.remove(o); else if (par !== node) { W.decompose(o.position, o.quaternion, o.scale); node.add(o); } } };
  walk(node, new T.Matrix4()); for (const { m, L } of bins.values()) { let n = 0; for (const g of L) n += g.attributes.position.count; const p = new Float32Array(n * 3), q = new Float32Array(n * 3); let i = 0; for (const g of L) { p.set(g.attributes.position.array, i); q.set(g.attributes.normal.array, i); i += g.attributes.position.array.length; g.dispose(); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('normal', new T.BufferAttribute(q, 3)); node.add(new T.Mesh(G, m)); }
  for (const o of later) bake(o, keep); }
root.BAKE = bake;
})(typeof window !== 'undefined' ? window : globalThis);
