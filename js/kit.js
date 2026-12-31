// Small modelling kit: collects simple solids, tints them, and merges them into one mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const c = new THREE.Color();
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);

export class Kit {
  constructor() { this.parts = []; }
  geo(g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s) {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s ? new THREE.Vector3(...s) : one);
    g.applyMatrix4(m);
    c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  // Boxes sit on y (their underside), so furniture can be placed by its feet.
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) { return this.geo(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry); }
  soft(w, h, d, color, x = 0, y = 0, z = 0, ry = 0, r = 0.08) { return this.geo(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color, x, y + h / 2, z, ry); }
  cyl(r1, r2, h, color, x = 0, y = 0, z = 0, n = 20) { return this.geo(new THREE.CylinderGeometry(r1, r2, h, n), color, x, y + h / 2, z); }
  ball(r, color, x = 0, y = 0, z = 0, s) { return this.geo(new THREE.SphereGeometry(r, 18, 14), color, x, y, z, 0, 0, 0, s); }
  add(kit, x = 0, y = 0, z = 0, ry = 0) {
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one);
    for (const p of kit.parts) this.parts.push(p.clone().applyMatrix4(m));
    return this;
  }
  merge() { return mergeGeometries(this.parts); }
}

export const rand = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
