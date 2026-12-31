// Renderer, soft shading and a frame loop that protects smoothness before sharpness.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export function makeStage(canvas, { near = 1, far = 400, fov = 30, ao = 1.1 } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer:coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  const mk = d => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: d ? 4 : 0 }); if (d) t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t; };
  const A = mk(true), B = mk(false), out = new OutputPass(); out.renderToScreen = true;
  const g = new GTAOPass(scene, camera, 4, 4); g.setGBuffer(A.depthTexture, undefined); g.updateGtaoMaterial({ radius: ao, distanceExponent: 1.4, thickness: 1.2, scale: 1.2, samples: 10, distanceFallOff: 1 }); g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 10 }); g.blendIntensity = 0.85;
  let W = 1, H = 1, useAO = !small, ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5);
  const st = { renderer, scene, camera, small, get W() { return W; }, get H() { return H; }, get tall() { return W / H < 0.85; }, info: () => ({ ratio, useAO, ms: ms.toFixed(1) }) };
  function size() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); const x = Math.round(W * ratio), y = Math.round(H * ratio); A.setSize(x, y); B.setSize(x, y); g.setSize(x, y); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  st.resize = size; addEventListener('resize', size); size();
  st.draw = () => { renderer.setRenderTarget(A); renderer.render(scene, camera); if (useAO) { g.render(renderer, B, A); out.render(renderer, null, B); } else out.render(renderer, null, A); };
  let ms = 16, slow = 0, last = 0, vis = true, t0 = 0;
  // Slow device: give up sharpness, then soft shading, before giving up smoothness.
  let seen = 0; st.tune = dt => { if (dt > 0.09) return; seen += dt; ms += (dt * 1000 - ms) * 0.05; if (seen < 3) return; slow = ms > 24 ? slow + 1 : 0; if (slow > 50) { slow = -120; ms = 16; if (ratio > 1.05) { ratio = Math.max(1, ratio - 0.25); size(); } else if (useAO) useAO = false; else if (ratio > 0.8) { ratio = 0.75; size(); } } };
  st.run = (step, el = canvas) => {
    new IntersectionObserver(e => vis = e.at(-1).isIntersecting).observe(el);
    const loop = now => {
      requestAnimationFrame(loop); if (!vis || document.hidden) { last = now; return; } const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; t0 += dt;
      st.tune(dt);
      step(t0, dt); st.draw();
    }; requestAnimationFrame(loop);
  };
  return st;
}
// The reflections every surface shares: a bright, simple sky.
export function softSky(renderer, scene, top = '#a9cbe0', low = '#f4f1ea', k = 0.5) {
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(low) } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 a, b; void main(){ float y = normalize(d).y; gl_FragColor = vec4(mix(b * (y < 0. ? .75 : 1.15), a * 1.2, smoothstep(.0, .7, y)), 1.); }' })));
  scene.environment = pm.fromScene(s, 0.02).texture; scene.environmentIntensity = k;
}
