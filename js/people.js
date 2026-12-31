// Scale figures, in the spirit of an architect's model: simple, upright, quietly dressed.
import { Kit } from './kit.js';
import * as THREE from 'three';

const SKIN = ['#7a4e36', '#8f5f42', '#6b4330'], HAIR = '#1d1815';

export function person({ top = '#f2efe8', legs = '#3b4350', skin = 0, sari = null, seated = false, tablet = false, reach = false } = {}) {
  const k = new Kit(), s = SKIN[skin % 3];
  const limb = (r1, r2, h, col, x, y, z, rx = 0, rz = 0) => k.geo(new THREE.CapsuleGeometry(r1, h, 4, 10), col, x, y, z, 0, rx, rz, [1, 1, r2 / r1]);
  const lift = seated ? -0.42 : 0;
  if (sari) {
    if (seated) k.soft(0.4, 0.2, 0.55, sari, 0, 0.46, 0.18, 0, 0.09).cyl(0.17, 0.2, 0.46, sari, 0, 0, 0.4);
    else k.geo(new THREE.LatheGeometry([[0.001, 0], [0.24, 0], [0.225, 0.3], [0.19, 0.7], [0.165, 1.0], [0.001, 1.02]].map(p => new THREE.Vector2(...p)), 20), sari, 0, 0, 0);
  } else if (seated) {
    limb(0.075, 0.075, 0.34, legs, -0.1, 0.5, 0.2, Math.PI / 2); limb(0.075, 0.075, 0.34, legs, 0.1, 0.5, 0.2, Math.PI / 2);
    limb(0.055, 0.055, 0.34, legs, -0.1, 0.26, 0.42); limb(0.055, 0.055, 0.34, legs, 0.1, 0.26, 0.42);
  } else {
    limb(0.078, 0.085, 0.72, legs, -0.095, 0.46, 0.04, 0.06); limb(0.078, 0.085, 0.72, legs, 0.095, 0.46, -0.04, -0.06);
    k.soft(0.1, 0.07, 0.24, '#2a2523', -0.095, 0, 0.08, 0, 0.03).soft(0.1, 0.07, 0.24, '#2a2523', 0.095, 0, 0, 0, 0.03);
  }
  k.geo(new THREE.LatheGeometry([[0.001, 0.86], [0.165, 0.87], [0.165, 1.0], [0.19, 1.25], [0.2, 1.38], [0.13, 1.46], [0.06, 1.49], [0.001, 1.49]].map(p => new THREE.Vector2(...p)), 20), top, 0, lift, 0, 0, 0, 0, [1, 1, 0.68]);
  if (sari) k.geo(new THREE.TorusGeometry(0.2, 0.06, 8, 24), sari, 0, 1.2 + lift, 0, 0, Math.PI / 2, 0.75, [1, 0.8, 1.3]);
  if (tablet || seated) {
    limb(0.045, 0.045, 0.26, top, -0.23, 1.23 + lift, 0.02, 0.35, -0.12); limb(0.045, 0.045, 0.26, top, 0.23, 1.23 + lift, 0.02, 0.35, 0.12);
    limb(0.036, 0.036, 0.22, s, -0.18, 1.05 + lift, 0.17, 1.35, 0.3); limb(0.036, 0.036, 0.22, s, 0.18, 1.05 + lift, 0.17, 1.35, -0.3);
    if (tablet) k.geo(new THREE.BoxGeometry(0.26, 0.015, 0.19), '#23272c', 0, 1.09 + lift, 0.32, 0, 0.45);
  } else {
    limb(0.045, 0.045, 0.5, top, -0.235, 1.13, 0, 0.06, -0.08);
    if (reach) limb(0.045, 0.045, 0.5, top, 0.42, 1.36, 0.08, 0, 1.45); else limb(0.045, 0.045, 0.5, top, 0.235, 1.13, 0, -0.06, 0.08);
    k.ball(0.042, s, -0.265, 0.82, 0.02);
    if (reach) k.ball(0.045, s, 0.73, 1.4, 0.08); else k.ball(0.042, s, 0.265, 0.82, -0.02);
  }
  k.cyl(0.05, 0.06, 0.12, s, 0, 1.45 + lift, 0, 12);
  k.ball(0.105, s, 0, 1.64 + lift, 0.005, [0.9, 1.15, 1]);
  k.ball(0.112, HAIR, 0, 1.675 + lift, -0.02, [0.93, 1.02, 0.98]);
  if (sari) k.ball(0.06, HAIR, 0, 1.6 + lift, -0.12);
  return k;
}
