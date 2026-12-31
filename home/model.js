// The same room as a 3D model: furniture for each kind of business rises out of the floor.
import * as THREE from 'three';
import { office, showroom, warehouse, factory } from '../js/fitouts.js';
import { ROOMS } from './world.js';
const MAKE = { office, showroom, warehouse, factory }, r = ROOMS[2];
export class Model {
  constructor(scene) {
    this.g = new THREE.Group(); this.mid = r.cap.z - 17; this.g.position.set(0, 0.03, this.mid); this.g.scale.setScalar(0.84); this.g.visible = false; scene.add(this.g); this.sets = {}; this.kind = 'office';
    const sun = new THREE.DirectionalLight('#fff1d8', 2.5); sun.position.set(-9, 16, this.mid + 12); sun.target.position.set(0, 0, this.mid); scene.add(sun, sun.target, new THREE.HemisphereLight('#eaf6ff', '#b9a7c9', 2.1));
    const L = new THREE.MeshLambertMaterial({ vertexColors: true }); this.mats = { solid: L, tall: L, glow: new THREE.MeshBasicMaterial({ vertexColors: true }), glass: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false }) };
  }
  get(k) { if (this.sets[k]) return this.sets[k]; const o = new THREE.Group(), f = MAKE[k](); for (const n of ['solid', 'tall', 'glow', 'glass']) if (f[n].parts.length) { const m = new THREE.Mesh(f[n].merge(), this.mats[n]); o.add(m); } o.up = 0; o.visible = false; this.g.add(o); return this.sets[k] = o; }
  step(on, dt) { this.g.visible = on > 0.02; if (!this.g.visible) return; this.get(this.kind); for (const [k, o] of Object.entries(this.sets)) { const to = k === this.kind ? on : 0; o.up += (to - o.up) * (1 - Math.exp(-dt * (to ? 5 : 11))); if (window.snapTo) o.up = to; o.visible = o.up > 0.015; const u = o.up, e = u >= 1 ? 1 : 1 + Math.pow(u - 1, 3) * (1 - u * 1.4); o.scale.set(1, Math.max(0.001, e), 1); } }
}
