// What a bare floor can become. Coordinates: x -12..12, z -7..7, entrance at the front (z = +7).
import * as THREE from 'three';
import { Kit, rand } from './kit.js';
import { person } from './people.js';

const OAK = '#b98d5f', OAK2 = '#9c7148', LINEN = '#e6ddce', CHAR = '#33363a', WHITE = '#f4f2ee', LEAF = ['#4f7548', '#648a52', '#3f6340'];

function plant(k, x, z, s = 1, seed = 1) {
  const r = rand(seed * 97);
  k.cyl(0.24 * s, 0.18 * s, 0.42 * s, '#d9d3c7', x, 0, z, 16);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, t = 0.25 + r() * 0.75, L = (0.55 + r() * 0.4) * s;
    k.geo(new THREE.SphereGeometry(1, 7, 5), LEAF[i % 3], x + Math.cos(a) * 0.22 * t * s, (0.55 + r() * 0.65) * s, z + Math.sin(a) * 0.22 * t * s, -a, 0, 0.5 + t * 0.5, [L * 0.42, 0.018 * s, 0.1 * s]);
  }
}
function chair(k, x, z, ry, col = CHAR) {
  const c = new Kit();
  c.soft(0.48, 0.08, 0.46, col, 0, 0.42, 0, 0, 0.04).soft(0.46, 0.46, 0.06, col, 0, 0.52, -0.22, 0, 0.03).cyl(0.03, 0.03, 0.4, '#8b8d8f', 0, 0.03, 0, 8);
  for (let i = 0; i < 5; i++) c.geo(new THREE.BoxGeometry(0.28, 0.035, 0.045), '#8b8d8f', Math.cos(i * 1.257) * 0.13, 0.04, Math.sin(i * 1.257) * 0.13, -i * 1.257);
  k.add(c, x, 0, z, ry);
}
function sofa(k, x, z, ry, w = 2, col = LINEN) {
  const c = new Kit();
  c.soft(w, 0.36, 0.85, col, 0, 0.1, 0, 0, 0.09).soft(w, 0.42, 0.24, col, 0, 0.36, -0.32, 0, 0.1).soft(0.22, 0.52, 0.85, col, -w / 2 + 0.1, 0.1, 0, 0, 0.09).soft(0.22, 0.52, 0.85, col, w / 2 - 0.1, 0.1, 0, 0, 0.09);
  k.add(c, x, 0, z, ry);
}
function deskBank(k, x, z, n) {
  for (let i = 0; i < n; i++) {
    const X = x + i * 1.6;
    k.box(1.56, 0.045, 1.5, '#d8b88f', X, 0.71, z).box(1.5, 0.32, 0.03, '#a9b3a2', X, 0.76, z);
    k.box(0.05, 0.71, 1.4, WHITE, X - 0.74, 0, z).box(0.05, 0.71, 1.4, WHITE, X + 0.74, 0, z);
    for (const s of [-1, 1]) {
      k.box(0.58, 0.34, 0.03, '#1f2225', X, 0.92, z + s * 0.24).box(0.05, 0.18, 0.05, '#8b8d8f', X, 0.755, z + s * 0.24).box(0.42, 0.012, 0.14, '#ecebe7', X, 0.757, z + s * 0.5);
      chair(k, X, z + s * 1.02, s > 0 ? Math.PI : 0, i % 2 ? '#5a6672' : CHAR);
    }
  }
}
function car(col) {
  const k = new Kit();
  k.soft(4.2, 0.56, 1.76, col, 0, 0.3, 0, 0, 0.22);
  const s = new THREE.Shape([[-1.5, 0], [-1.12, 0.52], [0.42, 0.55], [1.12, 0]].map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.34, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 3 });
  k.geo(g, '#2b3238', -0.1, 0.84, -0.67);
  k.soft(1.35, 0.06, 1.3, col, -0.42, 1.42, 0, 0, 0.03);
  for (const x of [-1.32, 1.32]) for (const z of [-0.82, 0.82]) k.geo(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 22), '#1b1d1f', x, 0.33, z, 0, Math.PI / 2).geo(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 14), '#b9bcbf', x, 0.33, z, 0, Math.PI / 2);
  k.box(0.05, 0.1, 0.36, '#fff3d6', 2.09, 0.56, 0.6).box(0.05, 0.1, 0.36, '#fff3d6', 2.09, 0.56, -0.6);
  return k;
}
export { car };

// Each fit-out returns: solid (furniture), tall (scaled with the walls), glow (lit surfaces), glass.
export function office() {
  const solid = new Kit(), tall = new Kit(), glow = new Kit(), glass = new Kit();
  solid.box(10.6, 0.02, 12.8, '#c7bfb0', -6.3, 0, 0).box(12.2, 0.02, 13.4, '#d8cfc0', 5.6, 0, 0);
  for (const z of [-4.6, -0.6, 3.6]) { deskBank(solid, -10.2, z, 3); deskBank(solid, -4.6, z, 2); }
  for (const z of [-2.6, 1.5]) {
    solid.soft(8.6, 0.5, 0.42, OAK2, -6.6, 0, z, 0, 0.03);
    const r = rand(z * 100 + 900);
    for (let i = 0; i < 46; i++) solid.geo(new THREE.SphereGeometry(1, 7, 5), LEAF[i % 3], -10.7 + r() * 8.3, 0.55 + r() * 0.3, z + (r() - 0.5) * 0.3, r() * 6, 0, 0.5 + r(), [0.2, 0.02, 0.07]);
  }
  // Meeting room
  solid.box(6, 0.025, 5.4, '#b9a88f', 8.4, 0, -3.8);
  solid.soft(3.7, 0.07, 1.35, OAK2, 8.4, 0.7, -3.8, 0, 0.03).box(0.5, 0.7, 0.8, CHAR, 7.3, 0, -3.8).box(0.5, 0.7, 0.8, CHAR, 9.5, 0, -3.8);
  for (const i of [-1, 0, 1]) { chair(solid, 8.4 + i * 1.1, -4.85, 0, LINEN); chair(solid, 8.4 + i * 1.1, -2.75, Math.PI, LINEN); }
  for (let i = 0; i < 40; i++) tall.box(0.07, 3.3, 0.06, i % 2 ? OAK : OAK2, 5.45 + i * 0.151, 0, -6.72);
  glass.box(0.05, 3.2, 5.4, '#cfe0e4', 5.35, 0, -3.8).box(5.0, 3.2, 0.05, '#cfe0e4', 7.9, 0, -1.05);
  for (const x of [5.35, 7.2, 9.05]) tall.box(0.06, 3.3, 0.06, CHAR, x, 0, -1.05);
  tall.box(0.06, 3.3, 0.06, CHAR, 5.35, 0, -3.8);
  glow.geo(new THREE.TorusGeometry(0.85, 0.03, 8, 48), '#fff1d6', 8.4, 1.9, -3.8, 0, Math.PI / 2);
  // Reception and lounge
  tall.box(3.6, 3.2, 0.14, OAK2, 2.6, 0, 0.4);
  for (let i = 0; i < 24; i++) tall.box(0.06, 3.2, 0.05, OAK, 0.87 + i * 0.15, 0, 0.5);
  solid.soft(3, 1.02, 0.72, '#efe9df', 2.6, 0, 2.1, 0, 0.05).box(3.1, 0.05, 0.85, WHITE, 2.6, 1.02, 2.1);
  glow.box(3, 0.03, 0.03, '#ffe6b8', 2.6, 0.06, 2.48);
  chair(solid, 2.4, 1.35, 0);
  solid.cyl(2.1, 2.1, 0.03, '#a7b2a2', 8.6, 0.01, 3.7, 48);
  sofa(solid, 8.6, 2.35, 0, 2.3); sofa(solid, 7.0, 4.1, Math.PI / 2, 1, '#8c9aa6'); sofa(solid, 10.4, 4.1, -Math.PI / 2, 1, '#8c9aa6');
  solid.cyl(0.52, 0.52, 0.05, OAK2, 8.6, 0.36, 4, 32).cyl(0.06, 0.2, 0.36, CHAR, 8.6, 0, 4);
  plant(solid, 11.2, 0, 1.4, 1); plant(solid, 11.2, 6.1, 1.5, 2); plant(solid, 5, 0.1, 1.3, 3); plant(solid, -0.7, 6.1, 1.4, 4); plant(solid, -11.2, 6.1, 1.4, 5); plant(solid, 4.7, -6, 1.2, 6);
  // Pantry
  solid.box(4.2, 0.9, 0.62, OAK2, 2, 0, -6.4).box(4.3, 0.05, 0.68, WHITE, 2, 0.9, -6.4);
  solid.soft(1.9, 0.06, 0.8, WHITE, 2, 0.95, -4.4, 0, 0.02).box(0.1, 0.95, 0.6, CHAR, 2, 0, -4.4);
  for (const x of [1.4, 2.6]) for (const z of [-3.7, -5.1]) solid.cyl(0.18, 0.18, 0.05, OAK, x, 0.66, z, 18).cyl(0.02, 0.02, 0.66, CHAR, x, 0, z, 6);
  return { solid, tall, glow, glass };
}

export function showroom() {
  const solid = new Kit(), tall = new Kit(), glow = new Kit(), glass = new Kit();
  solid.box(23.4, 0.02, 13.4, '#dedad2', 0, 0, 0);
  [['#e9e6df', -7.4, 2.2, 0.5], ['#6f8594', 0.4, -1.6, -0.35], ['#a4492f', 7.8, 2.4, 2.7]].forEach(([c, x, z, r]) => {
    solid.cyl(2.75, 2.75, 0.16, '#f6f4ef', x, 0.02, z, 64).add(car(c), x, 0.18, z, r);
    glow.geo(new THREE.TorusGeometry(2.76, 0.025, 6, 80), '#fff0cf', x, 0.06, z, 0, Math.PI / 2);
  });
  for (let i = 0; i < 60; i++) tall.box(0.09, 3.3, 0.07, i % 2 ? OAK : OAK2, -11.4 + i * 0.19, 0, -6.72);
  solid.soft(2.8, 1, 0.7, WHITE, 8.4, 0, -4.4, 0, 0.05); chair(solid, 8.4, -5.2, 0);
  sofa(solid, -8.6, -4.9, 0, 2.4, '#8c9aa6'); sofa(solid, -6.2, -3.7, -Math.PI / 2, 1.1); solid.cyl(0.5, 0.5, 0.05, OAK2, -8.3, 0.36, -3.4, 32).cyl(0.05, 0.2, 0.36, CHAR, -8.3, 0, -3.4);
  plant(solid, -11.1, 6, 1.6, 7); plant(solid, 11.1, 6, 1.6, 8); plant(solid, 11.1, -6, 1.5, 9); plant(solid, 3.6, 6, 1.4, 10);
  solid.add(person({ top: '#2f3c50', legs: '#2b2f36' }), 3.9, 0.02, 0.6, -1.4).add(person({ sari: '#b8a06a', top: '#7d4b3b', skin: 1 }), 4.1, 0.02, -0.5, -1.7);
  return { solid, tall, glow, glass };
}

export function warehouse() {
  const solid = new Kit(), tall = new Kit(), glow = new Kit(), glass = new Kit(), r = rand(5);
  solid.box(23.4, 0.02, 13.4, '#bdbbb4', 0, 0, 0);
  for (const z of [-5.6, -2.1, 1.4]) {
    for (let i = 0; i < 6; i++) solid.box(0.09, 2.7, 0.09, '#3f5f86', -10.6 + i * 2.7, 0, z - 0.5).box(0.09, 2.7, 0.09, '#3f5f86', -10.6 + i * 2.7, 0, z + 0.5);
    for (const y of [0.12, 1.0, 1.9]) {
      solid.box(13.5, 0.09, 0.07, '#c9763a', -3.85, y, z - 0.5).box(13.5, 0.09, 0.07, '#c9763a', -3.85, y, z + 0.5);
      for (let i = 0; i < 10; i++) if (r() > 0.14) solid.box(0.95 + r() * 0.2, 0.42 + r() * 0.34, 0.95, ['#c6a57a', '#b89163', '#d8c4a2', '#8fa0a8'][r() * 4 | 0], -9.9 + i * 1.34, y + 0.09, z);
    }
  }
  for (const z of [-3.85, -0.35, 3.2]) solid.box(14.6, 0.006, 0.08, '#e3b341', -3.8, 0.022, z);
  for (let i = 0; i < 6; i++) solid.box(1.15, 0.12, 1.1, OAK, 6.2 + (i % 3) * 1.9, 0.02, -5 + (i / 3 | 0) * 1.9).box(1.05, 0.5 + r() * 0.5, 1, ['#c6a57a', '#d8c4a2'][i % 2], 6.2 + (i % 3) * 1.9, 0.14, -5 + (i / 3 | 0) * 1.9);
  // Forklift
  const f = new Kit();
  f.soft(1.5, 0.75, 1, '#e0a32e', 0, 0.28, 0, 0, 0.1).box(0.06, 1.2, 0.06, CHAR, 0.5, 0.95, 0.42).box(0.06, 1.2, 0.06, CHAR, 0.5, 0.95, -0.42).box(0.06, 1.2, 0.06, CHAR, -0.6, 0.95, 0.42).box(0.06, 1.2, 0.06, CHAR, -0.6, 0.95, -0.42).box(1.3, 0.05, 1, CHAR, -0.05, 2.1, 0).box(0.1, 2.1, 0.1, '#55585c', 0.86, 0.1, 0.3).box(0.1, 2.1, 0.1, '#55585c', 0.86, 0.1, -0.3).box(1, 0.05, 0.12, '#55585c', 1.4, 0.2, 0.28).box(1, 0.05, 0.12, '#55585c', 1.4, 0.2, -0.28);
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) f.geo(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 18), '#1b1d1f', x, 0.27, z, 0, Math.PI / 2);
  solid.add(f, 6.6, 0.02, 2.2, 0.5).box(1.1, 0.12, 1.1, OAK, 8, 0.25, 1.45, 0.5).box(1, 0.75, 1, '#c6a57a', 8, 0.37, 1.45, 0.5);
  solid.box(2.2, 0.75, 0.8, '#d8b88f', -9.6, 0, 5.3).box(0.5, 0.3, 0.03, '#1f2225', -9.6, 0.85, 5.3);
  solid.add(person({ top: '#d9822b', legs: '#36414f' }), 3.7, 0.02, 4.4, 2.3).add(person({ top: '#d9822b', legs: '#36414f', skin: 1, tablet: true }), -8.2, 0.02, 4.6, 0.4);
  return { solid, tall, glow, glass };
}

export function factory() {
  const solid = new Kit(), tall = new Kit(), glow = new Kit(), glass = new Kit();
  solid.box(23.4, 0.02, 13.4, '#aebbb3', 0, 0, 0);
  for (const z of [-3.2, 2.6]) {
    solid.box(17, 0.16, 0.8, '#3a3f44', -1.8, 0.72, z).box(17, 0.1, 0.06, '#e3b341', -1.8, 0.86, z - 0.42).box(17, 0.1, 0.06, '#e3b341', -1.8, 0.86, z + 0.42);
    for (let i = 0; i < 9; i++) solid.box(0.08, 0.72, 0.7, '#7d858b', -10 + i * 2.05, 0, z);
    for (let i = 0; i < 12; i++) solid.box(0.5, 0.36, 0.46, i % 3 ? '#c6a57a' : '#7f9bb0', -9.6 + i * 1.4, 0.88, z);
    for (const x of [-7.2, -1.2, 4.6]) {
      solid.soft(1.7, 1.35, 1.6, '#e8e8e4', x, 0.95, z, 0, 0.08).box(1.72, 0.12, 1.62, '#3f6f8f', x, 2.0, z).box(0.7, 0.42, 0.04, '#20262b', x, 1.5, z + 0.81).soft(1.7, 0.6, 0.4, '#d5d5d0', x, 0, z + 0.62, 0, 0.04).soft(1.7, 0.6, 0.4, '#d5d5d0', x, 0, z - 0.62, 0, 0.04);
      glow.cyl(0.05, 0.05, 0.22, '#9be08a', x + 0.7, 2.3, z + 0.6, 10);
    }
  }
  for (let i = 0; i < 4; i++) solid.soft(1.6, 1.9, 1.3, i % 2 ? '#5f7f95' : '#e8e8e4', 9.9, 0.02, -5.3 + i * 2, 0, 0.06).box(0.04, 0.7, 0.8, '#20262b', 9.08, 0.8, -5.3 + i * 2);
  for (const z of [-5.75, -0.3, 5.4]) solid.box(20, 0.006, 0.1, '#e3b341', -1.4, 0.022, z);
  solid.add(person({ top: '#4a6a8a', legs: '#37404b' }), -4.2, 0.02, 4.1, 3.1).add(person({ top: '#4a6a8a', legs: '#37404b', skin: 2 }), 1.8, 0.02, 4.1, 3.3).add(person({ top: '#4a6a8a', legs: '#37404b', skin: 1, tablet: true }), 6.8, 0.02, -0.4, -1.4);
  return { solid, tall, glow, glass };
}
