/* SPACED: Manifest — one person on a stand (v0.320), for the character creator and Edit appearance. FIGVIEW.open(host) → { set(look, muts, ML, act),
   aim('body' | 'face' | 'head'), mood(m), walk(on), turn(d), dispose }. Drag to turn. With reduced motion it only moves when you turn it. */
(function (root) {
'use strict';
const T = root.THREE; if (!T) { root.FIGVIEW = null; return; }
function open(host) {
  const c = document.createElement('canvas'); let r; try { r = new T.WebGLRenderer({ canvas: c, antialias: true }); } catch (e) { return null; }
  host.appendChild(c); c.setAttribute('aria-hidden', 'true'); r.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); const L = root.LOOK, s = new T.Scene(); L.stage(r, 1.12); s.background = new T.Color(0x1a1f26); s.fog = new T.Fog(0x1a1f26, 6, 13); L.env(r, s);
  s.add(new T.HemisphereLight(0xffeeda, 0x4a5468, 0.5)); L.key(s, { from: [2.6, 4.4, 4], power: 1.15, size: 2.2, map: 1024, color: 0xffe6c8 }); for (const [x, y, z, k, p] of [[-3, 1.6, 2, 0x9fc4e8, 0.25], [-2.4, 3, -3.4, 0x8fd8ff, 0.95]]) { const l = new T.DirectionalLight(k, p); l.position.set(x, y, z); s.add(l); }
  const fl = new T.Mesh(new T.CircleGeometry(14, 40), L.std(0x3a3f46, 0.7, 0.2, { map: L.tex('plate', 9) })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
  const st = new T.Mesh(new T.CylinderGeometry(0.62, 0.68, 0.07, 48), L.std(0x565e68, 0.4, 0.5)); st.position.y = 0.035; s.add(st); const ring = new T.Mesh(new T.TorusGeometry(0.64, 0.008, 8, 64), L.glow(0xf0a63a)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.071; s.add(ring); L.cast(s);
  const cam = new T.PerspectiveCamera(22, 1, 0.1, 40), P = { y: 0.7, d: 4.4 }, want = { y: 0.7, d: 4.4 }; let f = null, yaw = 0.42, vy = 0, t = 0, last = performance.now(), alive = true, act = null, mood = 'content', walk = false, aim = 'body', gone = 0, dirty = true, W = 0, H = 0, big = 1;
  const calm = () => document.body.classList.contains('calm') || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const goal = () => { const k = (f ? f.scale.y * f.userData.rig.inn.scale.y / 0.9 : 1), hd = f ? f.userData.rig.hipY - 0.52 : 0; if (aim === 'body') { want.y = (0.66 + hd * 0.5) * k; want.d = Math.max(4.3, 2.35 / Math.max(0.35, cam.aspect) ) * k * (1 + hd * 0.5); } else { want.y = (1.12 + hd * 0.9) * k; want.d = (aim === 'face' ? 1.55 : 1.95) * k * Math.max(1, 0.9 / Math.max(0.3, cam.aspect)); } };
  function set(look, muts, ML, a) { if (f) s.remove(f); f = root.PEOPLE.person(look || {}, muts || {}, ML, { q: 1 }); f.position.y = 0.07; f.rotation.y = yaw; L.cast(f); s.add(f); act = a || null; if (act && act.prop) root.V3D.hold(f, act.prop); goal(); dirty = true; }
  const kill = () => { if (!alive) return; alive = false; cancelAnimationFrame(raf); if (f) s.remove(f); fl.geometry.dispose(); try { r.dispose(); r.forceContextLoss(); } catch (e) {} c.remove(); }; let raf = 0, dg = null;
  c.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab'; c.onpointerdown = e => { dg = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (dg == null) return; yaw += (e.clientX - dg) * 0.011; dg = e.clientX; vy = 0; dirty = true; }; c.onpointerup = c.onpointercancel = () => { dg = null; };
  (function loop(now) { if (!alive) return; raf = requestAnimationFrame(loop); if (!c.isConnected) { if (!gone) gone = now; else if (now - gone > 2000) kill(); return; } gone = 0; if (document.hidden) { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000), still = calm(); last = now; t += dt; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; if (w !== W || h !== H) { W = w; H = h; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); goal(); dirty = true; }
    const k = still ? 1 : Math.min(1, dt * 7); if (Math.abs(want.d - P.d) + Math.abs(want.y - P.y) > 0.001) dirty = true; P.d += (want.d - P.d) * k; P.y += (want.y - P.y) * k; if (still && !dirty) return; dirty = false;
    if (f) { f.rotation.y += (yaw - f.rotation.y) * (still ? 1 : Math.min(1, dt * 10)); root.V3D.pose(f, walk && !still ? 'walk' : 'stand', still ? 0 : t, { mood, stride: 0.55, swing: 0.6 }, Object.assign({}, act)); if (!still) root.V3D.mutAnim(f, t, 0); }
    cam.position.set(0, P.y + P.d * 0.07, P.d); cam.lookAt(0, P.y, 0); r.render(s, cam); })(last);
  return { canvas: c, set, aim(a) { aim = a; goal(); dirty = true; }, mood(m) { mood = m; dirty = true; }, walk(on) { walk = on; dirty = true; }, turn(d) { yaw += d; dirty = true; }, dispose: kill, get yaw() { return yaw; } }; }
root.FIGVIEW = { open };
})(typeof window !== 'undefined' ? window : globalThis);
