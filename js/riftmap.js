/* SPACED: Manifest — the edge of the cluster and the sleeping knot, drawn on the 3D star map (v0.347). Looks only; the words are in data/rift.json. */
(function (root) {
'use strict';
const T = root.THREE, LK = root.LOOK; if (!T || !LK) { root.RIFTMAP = null; return; }
const N = 300;
/* an uneven ring that keeps clear of every star: the same shape every time for the same galaxy */
function edge(pts, seed) {
  const c = new T.Vector3(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } c.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const P = pts.map(p => p.clone().sub(c)), n1 = LK.noise(8 + seed % 97), R1 = a => { let m = 26; for (const p of P) { const d = Math.cos(a - Math.atan2(p.z, p.x)); if (d > 0) m = Math.max(m, p.length() * Math.pow(d, 1.6) + 12); } return m; };
  const r = a => { let q = 0; for (let k = -6; k <= 6; k++) q += R1(a + k * 0.07); return q / 13 + 9 * (n1(Math.cos(a) * 1.7 + 3, Math.sin(a) * 1.7, 1, 2) - 0.5); }, L = []; for (let i = 0; i < N; i++) L.push(r(i / N * Math.PI * 2)); return { c, at: i => { const a = i / N * Math.PI * 2, q = L[i % N]; return new T.Vector3(Math.cos(a) * q, 0, Math.sin(a) * q).add(c); } }; }
function barrier(o) {   // o: { pts, seed, here, range, cfg }
  const E = edge(o.pts, o.seed || 1), K = o.cfg, pos = [], uv = [], al = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = E.at(i), d = Math.max(0, p.distanceTo(o.here) - o.range), k = K.base + K.near * Math.exp(-Math.pow(d / 26, 2)); for (const y of [0, 1]) { pos.push(p.x, y * K.height, p.z); uv.push(i / N * 90, y); al.push(k); } }
  for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('k', new T.Float32BufferAttribute(al, 1)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(K.color) }, t: { value: 0 } },
    vertexShader: 'attribute float k;varying float q;varying vec2 v;void main(){q=k;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float q;varying vec2 v;uniform vec3 c;uniform float t;float h(float x){return fract(sin(x*127.1)*43758.5);}float n(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}void main(){float w=.25+.75*n(v.x*2.2+t*.12)*n(v.x*5.+4.-t*.2)*1.7;float a=pow(1.-v.y,1.7)*w;float e=smoothstep(.09,.0,v.y);gl_FragColor=vec4(c*(a*.75+e*1.2)*q,1.);}' }));
  m.userData.tick = (t, calm) => { m.material.uniforms.t.value = calm ? 0 : t; }; m.userData.dispose = () => { g.dispose(); m.material.dispose(); }; return m; }
/* the knot: a small dark lens with a slow, broken rim */
function knot(seen) {
  const g = new T.Group(), c = new T.Color(0x7de8e2), dark = new T.Mesh(new T.SphereGeometry(1.25, 32, 24), new T.MeshBasicMaterial({ color: 0x020409 })); g.add(dark); const rims = [];
  for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.TorusGeometry(1.55 + i * 0.34, 0.035 - i * 0.008, 6, 72, Math.PI * (1.7 - i * 0.35)), new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(seen ? 0.9 - i * 0.22 : 0.35), transparent: true, opacity: seen ? 0.75 - i * 0.18 : 0.3, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); m.rotation.set(1.1 + i * 0.4, i * 0.9, i); g.add(m); rims.push(m); }
  const halo = new T.Mesh(new T.SphereGeometry(2.6, 24, 18), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: c }, o: { value: seen ? 0.5 : 0.2 } }, vertexShader: 'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n;varying vec3 p;uniform vec3 c;uniform float o;void main(){float d=max(0.,dot(n,p));gl_FragColor=vec4(c*pow(d,3.)*(1.-pow(d,7.))*o,1.);}' })); g.add(halo);
  const hit = new T.Mesh(new T.SphereGeometry(2.4, 10, 8), new T.MeshBasicMaterial({ visible: false })); hit.userData.knot = true; g.add(hit); g.userData.hit = hit;
  g.userData.tick = (t, calm) => { if (calm) return; rims.forEach((m, i) => { m.rotation.z = t * (0.05 + i * 0.03) * (i % 2 ? -1 : 1) + i; }); halo.scale.setScalar(1 + Math.sin(t * 0.7) * 0.06); }; return g; }
root.RIFTMAP = { barrier, knot, edge };
})(window);
