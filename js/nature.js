// Landscape: Western Ghats foothills, palms, rain trees and flowering hedges, all generated here.
import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand, smooth, clamp, mix } from './kit.js';

const noise = new SimplexNoise({ random: rand(11) });
const fbm = (x, y) => noise.noise(x, y) * 0.55 + noise.noise(x * 2.1, y * 2.1) * 0.28 + noise.noise(x * 4.3, y * 4.3) * 0.14;

export const ROAD = new THREE.CatmullRomCurve3([[-46, 112], [-22, 84], [9, 66], [15, 48], [-3, 34], [-2, 24], [2.6, 15.5]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
const roadPts = ROAD.getSpacedPoints(160);
const roadDist = (x, z) => { let d = 1e9; for (const p of roadPts) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d); };

export function height(x, z) {
  const r = Math.hypot(x * 0.82, z);
  const out = smooth(24, 95, r);
  let h = fbm(x * 0.017, z * 0.017) * 5.5 * out;
  const back = smooth(38, 175, -z + Math.abs(x) * 0.28);
  h += back * (26 + 38 * Math.pow(Math.abs(fbm(x * 0.0062 + 4, z * 0.0062)), 0.8) + 9 * fbm(x * 0.022, z * 0.022));
  h += smooth(58, 170, Math.abs(x)) * (15 + 13 * fbm(x * 0.009 + 9, z * 0.009));
  if (z > 10 && z < 120 && Math.abs(x) < 70) h *= smooth(2.5, 17, roadDist(x, z)) * 0.94 + 0.06;
  return h - 0.42;
}

export function terrain(material, detail) {
  const g = new THREE.PlaneGeometry(520, 520, detail, detail).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  // Pull vertices toward the middle so detail sits where the camera does.
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 260, v = p.getZ(i) / 260;
    const x = Math.sign(u) * Math.pow(Math.abs(u), 1.55) * 330, z = Math.sign(v) * Math.pow(Math.abs(v), 1.55) * 330 - 20;
    p.setXYZ(i, x, height(x, z), z);
  }
  g.computeVertexNormals();
  const c = new Float32Array(p.count * 3), n = g.attributes.normal;
  const a = new THREE.Color('#7f9d5c'), b = new THREE.Color('#a9b56f'), d = new THREE.Color('#47694a'), e = new THREE.Color('#557b8c'), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), f = fbm(x * 0.05, z * 0.05) * 0.5 + 0.5;
    k.copy(a).lerp(b, clamp(f)).lerp(d, clamp(smooth(4, 30, p.getY(i)) * 0.85 + (1 - n.getY(i)) * 1.1)).lerp(e, smooth(16, 62, p.getY(i)) * 0.8);
    k.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; return mesh;
}

export function road(material, half = 2.5, lift = 0.1, color = '#d3cec2') {
  const N = 180, pos = [], col = [], idx = [], c = new THREE.Color(color);
  for (let i = 0; i <= N; i++) {
    const p = ROAD.getPointAt(i / N), t = ROAD.getTangentAt(i / N), h = height(p.x, p.z) + lift;
    for (const s of [-1, 1]) { const x = p.x - t.z * half * s, z = p.z + t.x * half * s; pos.push(x, Math.max(h, height(x, z) + lift), z); col.push(c.r, c.g, c.b); }
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
}

// Leaves are small rhombi that borrow the normal of the crown they sit on, so crowns shade softly.
function leaves(blobs, count, size, palette, r) {
  const pos = new Float32Array(count * 18), nor = new Float32Array(count * 18), col = new Float32Array(count * 18);
  const total = blobs.reduce((s, b) => s + b[3] ** 2, 0), cols = palette.map(c => new THREE.Color(c)), k = new THREE.Color();
  const v = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), n2 = new THREE.Vector3();
  let i = 0;
  for (const [bx, by, bz, R, sq = 0.78] of blobs) {
    const n = Math.min(count - i, Math.ceil(count * R * R / total));
    for (let j = 0; j < n; j++, i++) {
      v.set(r() * 2 - 1, r() * 1.7 - 0.7, r() * 2 - 1).normalize();
      const q = R * (0.8 + r() * 0.26);
      o.set(bx + v.x * q, by + v.y * q * sq, bz + v.z * q);
      n2.copy(v).add(t.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.3)).normalize();
      t.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n2).normalize(); b.crossVectors(n2, t);
      const L = size * (0.65 + r() * 0.7), W = L * 0.52;
      const P = [t.clone().multiplyScalar(L), b.clone().multiplyScalar(W), t.clone().multiplyScalar(-L), b.clone().multiplyScalar(-W)];
      k.copy(cols[r() * cols.length | 0]).multiplyScalar(0.7 + 0.42 * clamp(v.y * 0.6 + 0.45) + r() * 0.1);
      [0, 1, 2, 0, 2, 3].forEach((w, m) => {
        const a = (i * 6 + m) * 3;
        pos[a] = o.x + P[w].x; pos[a + 1] = o.y + P[w].y; pos[a + 2] = o.z + P[w].z;
        nor[a] = v.x; nor[a + 1] = v.y + 0.25; nor[a + 2] = v.z;
        col[a] = k.r; col[a + 1] = k.g; col[a + 2] = k.b;
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, i * 18), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, i * 18), 3)); g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, i * 18), 3));
  return g;
}
function tint(g, color) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function branch(a, b, r1, r2) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return tint(g, '#6d5a48');
}
export function rainTree(seed, n) {
  const r = rand(seed), V = (x, y, z) => new THREE.Vector3(x, y, z), parts = [], blobs = [], fork = V((r() - 0.5) * 0.5, 2.3, (r() - 0.5) * 0.5);
  parts.push(branch(V(0, -0.4, 0), fork, 0.27, 0.19));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.28 + r(), d = 1.5 + r() * 1.1, e = V(Math.cos(a) * d, 4 + r() * 1.1, Math.sin(a) * d);
    parts.push(branch(fork, e, 0.12, 0.04)); blobs.push([e.x, e.y + 0.5, e.z, 1.25 + r() * 0.5, 0.62]);
  }
  blobs.push([0, 5.6, 0, 1.8, 0.62]);
  parts.push(leaves(blobs, n, n < 1000 ? 0.27 : 0.15, ['#5d8248', '#6d9350', '#4d7345', '#83a25a'], r));
  return mergeGeometries(parts);
}
export function hedge(seed, n, flower) {
  const r = rand(seed), blobs = [];
  for (let i = 0; i < 4; i++) blobs.push([(r() - 0.5) * 1.5, 0.35 + r() * 0.25, (r() - 0.5) * 0.7, 0.5 + r() * 0.2, 0.9]);
  return leaves(blobs, n, 0.085, flower ? ['#c23c78', '#d65b91', '#b52f69', '#5d8248', '#e08fb1'] : ['#5d8248', '#6d9350', '#4d7345'], r);
}
export function palm(seed) {
  const r = rand(seed), parts = [], H = 7.2 + r() * 1.6, lean = (r() - 0.5) * 1.4, pts = [];
  for (let i = 0; i <= 7; i++) pts.push(new THREE.Vector3(lean * (i / 7) ** 2, H * i / 7 - 0.3, 0));
  for (let i = 0; i < 7; i++) parts.push(branch(pts[i], pts[i + 1], 0.17 - i * 0.012, 0.158 - i * 0.012));
  const pos = [], nor = [], col = [], c = new THREE.Color(), top = pts[7], F = 17;
  for (let f = 0; f < F; f++) {
    const a = f / F * 6.28 + r() * 0.3, up = 0.35 + (f % 3) * 0.42, L = 2.7 + r() * 0.5, dx = Math.cos(a), dz = Math.sin(a);
    const at = s => new THREE.Vector3(top.x + dx * L * s * 0.95, top.y + up * s * 1.7 - 2.5 * s * s, top.z + dz * L * s * 0.95);
    for (let i = 1; i < 26; i++) {
      const s = i / 26, p = at(s), p2 = at(s + 0.05), w = 0.62 * Math.sin(Math.PI * Math.min(1, s * 0.85 + 0.12));
      for (const q of [-1, 1]) {
        const tip = new THREE.Vector3(p.x - dz * w * q + dx * 0.28, p.y - w * 0.42, p.z + dx * w * q + dz * 0.28);
        c.set(f % 3 === 0 ? '#5a7c45' : '#7a9a53').multiplyScalar(0.8 + r() * 0.3);
        for (const v of [p, p2, tip]) { pos.push(v.x, v.y, v.z); nor.push(dx * 0.3, 0.95, dz * 0.3); col.push(c.r, c.g, c.b); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  parts.push(g); return mergeGeometries(parts);
}
export function grassTuft() {
  const r = rand(3), pos = [], nor = [], col = [], c = new THREE.Color();
  for (let i = 0; i < 11; i++) {
    const a = r() * 6.28, d = r() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.2 + r() * 0.3, w = 0.022, l = 0.14 * (r() - 0.5);
    c.set(i % 3 ? '#86a562' : '#b3bf78').multiplyScalar(0.95 + r() * 0.3);
    pos.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x + l, h, z + l);
    for (let j = 0; j < 3; j++) { nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

export function scatter(geometry, material, spots, shadow = true) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z, s, ry, y], i) => { o.position.set(x, y ?? height(x, z), z); o.rotation.y = ry; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(0.88 + ((i * 7919) % 100) / 420)); });
  m.castShadow = shadow; m.receiveShadow = shadow; m.computeBoundingSphere(); return m;
}

export function plantings(q) {
  const r = rand(21), near = [], far = [], palms = [], grass = [];
  const keep = (x, z, m) => (Math.abs(x) > 20 || z < -13 || z > 24) && roadDist(x, z) > m;
  for (const [x, z, s] of [[-19, 13.5, 1.15], [-22, 3, 1.3], [-20, -9, 1.2], [23, -8, 1.35], [27, 5, 1.1], [-9, -13, 1.2], [6, -14, 1.35], [16, -13, 1.1], [-21, 24, 1.15], [23, 24, 1.1]]) near.push([x, z, s, r() * 6]);
  for (let i = 0; i < 2400 && far.length < 520 * q; i++) { const x = (r() - 0.5) * 230, z = 85 - r() * 210; if (Math.hypot(x, z) > 32 && keep(x, z, 7) && !(z > 18 && Math.abs(x) < 40)) far.push([x, z, (z < -45 ? 0.55 : 0.85) + r() * 0.5, r() * 6]); }
  for (const [x, z] of [[-19.5, 10.5], [-18, 19], [20.5, 8.5], [22, 16], [-25, 30], [27, 34], [-24, 44], [27, 47], [-29, -4], [31, -6], [-3, -16], [12, -17]]) palms.push([x, z, 0.9 + r() * 0.35, r() * 6]);
  for (let i = 0; i < 16000 * q; i++) { const x = (r() - 0.5) * 84, z = 90 - r() * 104; if (keep(x, z, 2.9)) grass.push([x, z, 0.5 + r() * 0.7, r() * 6]); }
  return { near, far, palms, grass };
}
