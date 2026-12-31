// A crowd in five draw calls. Clothing colours are per person; walking is done on the graphics card.
import * as THREE from 'three';
import { Kit, rand } from '../../js/kit.js';

const SLOT = { top: '#ff0000', legs: '#00ff00', skin: '#0000ff', hair: '#ffff00', shoe: '#ff00ff', dev: '#00ffff' }, NAMES = Object.keys(SLOT);
const PIVOT = [0, 0.86, 0.86, 1.36, 1.36];

function figure({ sari = false, seated = false, arms = 'down' } = {}) {
  const out = [], lift = seated ? -0.42 : 0;
  const part = (limb, fn) => { const k = new Kit(); fn(k); for (const g of k.parts) { g.userData.limb = limb; out.push(g); } };
  const cap = (k, r, h, col, x, y, z, rx = 0, rz = 0, sz = 1) => k.geo(new THREE.CapsuleGeometry(r, h, 3, 8), SLOT[col], x, y, z, 0, rx, rz, [1, 1, sz]);
  const lathe = (k, pts, col, y = 0, s) => k.geo(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 14), SLOT[col], 0, y, 0, 0, 0, 0, s);
  if (sari) part(0, k => { if (seated) k.soft(0.4, 0.2, 0.55, SLOT.legs, 0, 0.46, 0.18, 0, 0.09).cyl(0.17, 0.2, 0.46, SLOT.legs, 0, 0, 0.4, 12); else lathe(k, [[0.001, 0], [0.24, 0], [0.225, 0.3], [0.19, 0.7], [0.165, 1.0], [0.001, 1.02]], 'legs'); });
  else if (seated) part(0, k => { for (const x of [-0.1, 0.1]) { cap(k, 0.075, 0.34, 'legs', x, 0.5, 0.2, Math.PI / 2); cap(k, 0.055, 0.34, 'legs', x, 0.26, 0.42); k.soft(0.09, 0.07, 0.24, SLOT.shoe, x, 0, 0.47, 0, 0.03); } });
  else for (const [l, x] of [[1, -0.095], [2, 0.095]]) part(l, k => { cap(k, 0.078, 0.72, 'legs', x, 0.46, 0); k.soft(0.1, 0.07, 0.24, SLOT.shoe, x, 0, 0.05, 0, 0.03); });
  part(0, k => {
    lathe(k, [[0.001, 0.86], [0.165, 0.87], [0.165, 1.0], [0.19, 1.25], [0.2, 1.38], [0.13, 1.46], [0.06, 1.49], [0.001, 1.49]], 'top', lift, [1, 1, 0.68]);
    if (sari) k.geo(new THREE.TorusGeometry(0.2, 0.06, 6, 18), SLOT.legs, 0, 1.2 + lift, 0, 0, Math.PI / 2, 0.75, [1, 0.8, 1.3]);
    k.cyl(0.05, 0.06, 0.12, SLOT.skin, 0, 1.45 + lift, 0, 8);
    k.geo(new THREE.SphereGeometry(0.105, 12, 10), SLOT.skin, 0, 1.64 + lift, 0.005, 0, 0, 0, [0.9, 1.15, 1]).geo(new THREE.SphereGeometry(0.112, 12, 10), SLOT.hair, 0, 1.675 + lift, -0.02, 0, 0, 0, [0.93, 1.02, 0.98]);
    if (sari) k.geo(new THREE.SphereGeometry(0.06, 8, 6), SLOT.hair, 0, 1.6 + lift, -0.12);
  });
  const bent = (k, x, s) => { cap(k, 0.045, 0.26, 'top', x, 1.23 + lift, 0.02, 0.35, 0.12 * s); cap(k, 0.036, 0.22, 'skin', x * 0.78, 1.05 + lift, 0.17, 1.35, -0.3 * s); };
  if (arms === 'down') for (const [l, x, s] of [[3, -0.235, -1], [4, 0.235, 1]]) part(l, k => { cap(k, 0.045, 0.5, 'top', x, 1.13, 0, 0, 0.08 * s); k.geo(new THREE.SphereGeometry(0.042, 8, 6), SLOT.skin, x + 0.03 * s, 0.82, 0); });
  else if (arms === 'phone') part(0, k => { bent(k, -0.23, -1); cap(k, 0.045, 0.24, 'top', 0.25, 1.24 + lift, 0.03, 0.3, 0.3); cap(k, 0.036, 0.24, 'skin', 0.24, 1.36 + lift, 0.1, -0.35, -0.5); k.box(0.02, 0.13, 0.07, SLOT.dev, 0.125, 1.55 + lift, 0.06); });
  else part(0, k => { bent(k, -0.23, -1); bent(k, 0.23, 1); if (arms === 'tablet') k.geo(new THREE.BoxGeometry(0.26, 0.015, 0.19), SLOT.dev, 0, 1.09 + lift, 0.32, 0, 0.45); });
  // Merge, keeping which limb and which garment each corner belongs to.
  const n = out.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2); let o = 0; const c = new THREE.Color(), key = NAMES.map(k => new THREE.Color(SLOT[k]));
  for (const g of out) { const p = g.attributes.position, q = g.attributes.normal, w = g.attributes.color; P.set(p.array, o * 3); N.set(q.array, o * 3); c.fromBufferAttribute(w, 0); const s = key.findIndex(k => Math.abs(k.r - c.r) + Math.abs(k.g - c.g) + Math.abs(k.b - c.b) < 0.1); for (let i = 0; i < p.count; i++) { T[(o + i) * 2] = g.userData.limb; T[(o + i) * 2 + 1] = s; } o += p.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aTag', new THREE.BufferAttribute(T, 2)); return g;
}

const POSES = {
  man: {}, sari: { sari: true }, sit: { seated: true, arms: 'desk' }, sariSit: { sari: true, seated: true, arms: 'desk' }, tablet: { arms: 'tablet' }, sariTablet: { sari: true, arms: 'tablet' }, phone: { arms: 'phone' }, call: { seated: true, arms: 'phone' },
};
const TOPS = ['#f1ece2', '#8fa3b3', '#b25a3f', '#f6f5f1', '#4f6478', '#cf9f45', '#6d9385', '#d9c7b0', '#2f4a5c', '#a7b7c4', '#7b3f4b', '#e6dccb'], LEGS = ['#323843', '#4d4640', '#262a31', '#5c5f63', '#3f4a5a'], SARIS = ['#b04a6b', '#2f7f79', '#d0902c', '#7a4b86', '#c2573f', '#3f6f9c'], SKINS = ['#7a4e36', '#8f5f42', '#6b4330', '#9d6c4c'];

export class Crowd {
  constructor(scene, material, { max = 200, seed = 5 } = {}) {
    this.r = rand(seed); this.people = []; this.sets = {}; this.scene = scene; this.max = max; this.clock = { value: 0 };
    const clock = this.clock; this.mat = material; const prev = material.onBeforeCompile;
    material.onBeforeCompile = (s, r) => {
      prev?.call(material, s, r); s.uniforms.uClock = clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aTag; attribute vec3 iTop, iLegs, iSkin; attribute vec2 iMove; uniform float uClock; varying vec3 vTint;
        mat3 swing() { float l = aTag.x; if (l < .5) return mat3(1.); float s = (l < 1.5 || l > 3.5) ? 1. : -1.; float a = sin(uClock * 7.2 + iMove.x) * iMove.y * s * (l < 2.5 ? .52 : .4); float c = cos(a), d = sin(a); return mat3(1., 0., 0., 0., c, d, 0., -d, c); }`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmat3 sw = swing(); objectNormal = sw * objectNormal;')
        .replace('#include <begin_vertex>', `vec3 transformed = position; { float pv = aTag.x < .5 ? 0. : aTag.x < 2.5 ? .86 : 1.36; transformed.y -= pv; transformed = swing() * transformed; transformed.y += pv; transformed.y += abs(cos(uClock * 7.2 + iMove.x)) * .035 * iMove.y;
          transformed.x += sin(uClock * .8 + iMove.x) * .012 * step(.9, position.y); }
          float t = aTag.y; vTint = t < .5 ? iTop : t < 1.5 ? iLegs : t < 2.5 ? iSkin : t < 3.5 ? vec3(.016, .011, .009) : t < 4.5 ? vec3(.02) : vec3(.03, .035, .04);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
    };
    const key = material.customProgramCacheKey?.bind(material); material.customProgramCacheKey = () => (key?.() ?? '') + 'crowd';
    // Soft contact shadow under every pair of feet
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#8a8a8a'); g.addColorStop(0.45, '#393939'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#141c1e', alphaMap: null, map: null, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), max); this.blob.material.alphaMap = new THREE.CanvasTexture(cv);
    this.blob.frustumCulled = false; this.blob.renderOrder = 1; scene.add(this.blob); this.o = new THREE.Object3D();
  }
  set(pose) {
    if (this.sets[pose]) return this.sets[pose];
    const g = figure(POSES[pose]), m = this.max, at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(m * k), k); g.setAttribute(n, a); return a; };
    const s = { top: at('iTop', 3), legs: at('iLegs', 3), skin: at('iSkin', 3), move: at('iMove', 2), n: 0, list: [] }; s.move.setUsage(THREE.DynamicDrawUsage);
    s.mesh = new THREE.InstancedMesh(g, this.mat, m); s.mesh.frustumCulled = false; s.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.mesh.receiveShadow = true; s.mesh.count = 0; s.mesh.userData.set = s; this.scene.add(s.mesh); return this.sets[pose] = s;
  }
  // pose, place, facing; `walk` is a list of points to stroll between.
  add({ pose = 'man', x = 0, y = 0, z = 0, ry = 0, top, legs, walk = null, speed, wait, tag = null, s = 1 } = {}) {
    const r = this.r, st = this.set(pose), sari = pose.startsWith('sari'), i = st.n++; const c = new THREE.Color();
    c.set(top ?? (sari ? TOPS[r() * 12 | 0] : TOPS[r() * 12 | 0])).toArray(st.top.array, i * 3); c.set(legs ?? (sari ? SARIS[r() * 6 | 0] : LEGS[r() * 5 | 0])).toArray(st.legs.array, i * 3); c.set(SKINS[r() * 4 | 0]).toArray(st.skin.array, i * 3);
    const p = { x, y, z, ry, s, on: 1, h: 0.94 + r() * 0.12, ph: r() * 6.28, amp: 0, st, i, walk, leg: 0, u: r(), speed: speed ?? 0.85 + r() * 0.45, wait: wait ?? 1 + r() * 4, rest: r() * 3, tag, tx: x, tz: z };
    st.list.push(p); st.mesh.count = st.n; this.people.push(p); for (const a of [st.top, st.legs, st.skin]) a.needsUpdate = true; return p;
  }
  // Send someone somewhere; they walk there and stay.
  go(p, pts, then) { p.route = pts.map(q => ({ x: q[0], z: q[1], y: q[2] ?? p.y })); p.then = then; }
  update(time, dt) {
    this.clock.value = time; dt = Math.min(dt, 0.05); const o = this.o; let b = 0;
    for (const p of this.people) {
      let target = null; if (p.route) { target = p.route[0]; if (!target) { p.route = null; p.then?.(p); } } else if (p.walk) { if (p.rest > 0) p.rest -= dt; else { const w = p.walk[p.leg]; target = { x: w[0], z: w[1], y: p.y }; } }
      let moving = 0;
      if (target && p.on > 0.02) {
        const dx = target.x - p.x, dz = target.z - p.z, d = Math.hypot(dx, dz), st = p.speed * (p.route ? 1.5 : 1) * dt;
        if (d <= st) { p.x = target.x; p.z = target.z; if (p.route) p.route.shift(); else { p.leg = (p.leg + 1) % p.walk.length; p.rest = p.wait; } } else { p.x += dx / d * st; p.z += dz / d * st; const want = Math.atan2(dx, dz); let a = want - p.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); p.ry += a * Math.min(1, dt * 9); moving = p.route ? 1.25 : 1; }
      }
      p.amp += (moving - p.amp) * Math.min(1, dt * 8);
      const k = p.on <= 0.02 ? 0 : p.on * p.s, h = k * p.h * (p.on < 1 ? 1 : 1); o.position.set(p.x, p.y, p.z); o.rotation.y = p.ry; o.scale.set(k, h, k); o.updateMatrix(); p.st.mesh.setMatrixAt(p.i, o.matrix); p.st.move.setXY(p.i, p.ph, p.amp);
      if (k > 0.05) { o.position.y += 0.03; o.rotation.y = 0; o.scale.setScalar(k); o.updateMatrix(); this.blob.setMatrixAt(b++, o.matrix); }
    }
    this.blob.count = b; this.blob.instanceMatrix.needsUpdate = true; for (const k in this.sets) { this.sets[k].mesh.instanceMatrix.needsUpdate = true; this.sets[k].move.needsUpdate = true; }
  }
  pick(ray) { let best = null; for (const k in this.sets) { const m = this.sets[k].mesh; m.computeBoundingSphere(); const h = ray.intersectObject(m, false)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, p: this.sets[k].list[h.instanceId] }; } return best; }
}
