// One building, one landscape. The page scrolls; this file decides what the light, the section cut and the people do.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Kit, rand, clamp, smooth, mix } from './kit.js';
import { terrain, road, rainTree, palm, hedge, grassTuft, scatter, plantings, ROAD, height } from './nature.js';
import { office, showroom, warehouse, factory, car } from './fitouts.js';
import { person } from './people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOP = 13;

// Hours of the day the story passes through.
const HOURS = {
  dawn: { top: '#8abadb', fog: '#e8eff3', sun: '#ffd9b0', pow: 2.7, sky: 1.1, dir: [-58, 23, 36], den: 0.0036 },
  day: { top: '#8dc0de', fog: '#eef3f3', sun: '#fff0d8', pow: 2.9, sky: 1.05, dir: [-34, 52, 34], den: 0.0027 },
  late: { top: '#95bfd6', fog: '#f5f0e8', sun: '#ffe2b8', pow: 3.0, sky: 0.95, dir: [44, 40, 30], den: 0.0027 },
  gold: { top: '#7fa9cf', fog: '#f3dcd6', sun: '#ffc48c', pow: 3.6, sky: 0.95, dir: [58, 21, 38], den: 0.0032 },
};
// One entry per scene of the story: camera, target, height of the section cut, fit-out wipe, drawing wipe, mist, hour, lamps.
const S = [
  { p: [-5, 6.2, 80], a: [0, 11.5, 0], cut: TOP, fill: -13, draw: -13, mist: 0, h: 'dawn', lamp: 0, side: 0 },
  { p: [19, 23, 31], a: [0, 0, 0.4], cut: 1.35, fill: -13, draw: -13, mist: 1, h: 'day', lamp: 0, side: 1 },
  { p: [3, 32, 25], a: [0, 0, 0.5], cut: 1.35, fill: -13, draw: -13, mist: 1, h: 'day', lamp: 0, side: -1 },
  { p: [-19, 11.5, 19], a: [-3.2, 0.4, 0.6], cut: 1.35, fill: -13, draw: -13, mist: 1, h: 'day', lamp: 0, side: 1 },
  { p: [16.5, 7.4, 17.5], a: [2.2, 0.8, 0], cut: 1.35, fill: -13, draw: -13, mist: 1, h: 'day', lamp: 0, side: -1 },
  { p: [-18, 20, 27], a: [0, 0, 0], cut: 1.35, fill: -13, draw: 13, mist: 1, h: 'day', lamp: 0, side: 1 },
  { p: [13, 26, 33], a: [0, 0, 1], cut: 1.35, fill: -13, draw: 13, mist: 1, h: 'late', lamp: 0, side: -1 },
  { p: [-13, 12.5, 36], a: [0, 0.4, 8.6], cut: 1.35, fill: -13, draw: 13, mist: 1, h: 'late', lamp: 0, side: 1 },
  { p: [16, 9.5, 20], a: [2.8, 0.8, 1.6], cut: 1.35, fill: -13, draw: 13, mist: 1, h: 'late', lamp: 0.2, side: -1 },
  { p: [-15, 18, 25], a: [0, 0.2, 0], cut: 1.35, fill: 13, draw: 13, mist: 1, h: 'gold', lamp: 0.7, side: 1 },
  { p: [25, 6.4, 66], a: [0, 10.4, 0], cut: TOP, fill: 13, draw: -13, mist: 0, h: 'gold', lamp: 1, side: 0 },
];
export const SCENES = S.length;

export function createScene(canvas, { small = false, still = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 620);
  scene.fog = new THREE.FogExp2('#dfe4e2', 0.005);

  const U = { uMist: { value: 0 }, uNear: { value: 0 }, uTime: { value: 0 }, uSunCol: { value: new THREE.Color() }, uSunDir: { value: V(0, 1, 0) }, uTop: { value: new THREE.Color() }, uFog: { value: new THREE.Color() } };
  const GLOW = 'pow(max(dot(normalize(DIR), uSunDir), 0.), 5.) * .55';

  // Every surface shares the same air: distance haze, low mist, and a soft clearing around the model.
  function air(m, { cap, sway, glass, part } = {}) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime;')
        .replace('#include <fog_vertex>', 'vFogDepth = -mvPosition.z; vW = cameraPosition + mvPosition.xyz * mat3(viewMatrix);');
      if (sway) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; float bend = ${sway.toFixed(3)} * position.y;
        transformed.x += (sin(uTime * .9 + ph) + .4 * sin(uTime * 2.3 + ph * 3. + position.z)) * bend; transformed.z += cos(uTime * .7 + ph) * bend * .6;
        #endif`);
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uMist; uniform vec3 uSunCol; uniform vec3 uSunDir;')
        .replace('#include <fog_fragment>', `float dns = fogDensity * (1. + 2.4 * exp(-max(vW.y, 0.) * .1) * smoothstep(34., 110., vFogDepth));
          float hz = 1. - exp(-pow(vFogDepth * dns, 1.35)); hz = max(hz, uMist * smoothstep(15.5, 31., length((vW.xz - vec2(0., 2.)) * vec2(.8, 1.))));
          vec3 airCol = mix(fogColor, uSunCol, ${GLOW.replace('DIR', 'vW - cameraPosition')} * (1. - uMist));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, airCol, hz);`);
      if (cap) f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor = vec4(${new THREE.Color(cap).toArray().map(n => n.toFixed(4)).join(',')}, 1.);`);
      if (glass) f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.); gl_FragColor.a = mix(diffuseColor.a, .82, fr);');
      // Trees between the reader and the model step aside.
      if (part) s.vertexShader = s.vertexShader.replace('uniform float uTime;', 'uniform float uTime; uniform float uNear;').replace('#include <project_vertex>', `#ifdef USE_INSTANCING
        transformed *= smoothstep(uNear, uNear + 7., -(viewMatrix * vec4(instanceMatrix[3].xyz, 1.)).z);
        #endif
        #include <project_vertex>`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => [cap, sway, glass, part].join();
    return m;
  }
  const cutY = new THREE.Plane(V(0, -1, 0), TOP), fillX = new THREE.Plane(V(-1, 0, 0), -13), drawX = new THREE.Plane(V(-1, 0, 0), -13), restX = new THREE.Plane(V(1, 0, 0), 13);
  const std = (o, a) => air(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, ...o }), a);
  const M = {
    land: std({ roughness: 1 }), leaf: std({ roughness: 0.9, side: THREE.DoubleSide }, { sway: 0.011, part: true }), grass: std({ roughness: 1, side: THREE.DoubleSide }, { sway: 0.1, part: true }),
    shell: std({ side: THREE.DoubleSide, clippingPlanes: [cutY], clipShadows: true }, { cap: '#41504d' }),
    solid: std({ clippingPlanes: [fillX], clipShadows: true }), tall: std({ side: THREE.DoubleSide, clippingPlanes: [cutY, fillX], clipShadows: true }, { cap: '#6b4a30' }),
    upper: std({ clippingPlanes: [cutY, fillX] }), free: std({}),
    glass: air(new THREE.MeshStandardMaterial({ color: '#b9d2d6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [cutY] }), { glass: true }),
    inner: air(new THREE.MeshStandardMaterial({ color: '#d5e4e6', roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [cutY, fillX] }), { glass: true }),
    lamp: air(new THREE.MeshBasicMaterial({ color: '#000', clippingPlanes: [cutY] })), glow: air(new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: [cutY, fillX] })),
    line: air(new THREE.LineBasicMaterial({ color: '#1f6f8f', transparent: true, opacity: 0.62, depthWrite: false, clippingPlanes: [cutY, drawX, restX] })),
  };
  const mesh = (kit, m, cast = true) => { const o = new THREE.Mesh(kit.isBufferGeometry ? kit : kit.merge(), m); o.castShadow = cast; o.receiveShadow = true; return o; };

  // Sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p; }',
    fragmentShader: `varying vec3 d; uniform vec3 uTop, uFog, uSunCol, uSunDir; uniform float uTime, uMist;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ float a = 0., s = .5; for (int i = 0; i < 5; i++){ a += s*n(p); p = p*2.03 + 7.1; s *= .5; } return a; }
      void main(){ vec3 r = normalize(d); float g = ${GLOW.replace('DIR', 'd')} * (1. - uMist);
        vec3 c = mix(uFog, uTop, pow(smoothstep(.02, .62, r.y), .8)); c = mix(c, uSunCol, g);
        vec2 q = r.xz / max(r.y + .16, .05); float cl = smoothstep(.5, .86, fb(q * vec2(.62, 1.5) + vec2(uTime * .006, 0.)));
        c = mix(c, mix(vec3(1.), uSunCol, .28) * 1.02, cl * .62 * smoothstep(.03, .24, r.y));
        gl_FragColor = vec4(mix(c, uFog, uMist * (1. - smoothstep(.0, .3, r.y))), 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 34, bottom: -34, near: 1, far: 190 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3;
  const hemi = new THREE.HemisphereLight('#dbe9f2', '#b5ab98', 0.7), warm = [V(-6, 2.1, 0), V(6, 2.1, 1)].map(p => { const l = new THREE.PointLight('#ffc987', 0, 17, 1.7); l.position.copy(p); scene.add(l); return l; });
  scene.add(sun, sun.target, hemi);

  // Landscape
  scene.add(terrain(M.land, small ? 150 : 230), road(M.land, 3.0, 0.05, '#a7a88a'), road(M.land, 2.35, 0.1, '#c9c0ae'));
  const P = plantings(small ? 0.45 : 1);
  scene.add(scatter(rainTree(1, small ? 1300 : 2600), M.leaf, P.near), scatter(rainTree(2, small ? 420 : 760), M.leaf, P.far.filter((_, i) => i % 2)), scatter(rainTree(5, small ? 420 : 760), M.leaf, P.far.filter((_, i) => !(i % 2))));
  scene.add(scatter(palm(4), M.leaf, P.palms), scatter(grassTuft(), M.grass, P.grass, false));
  const beds = [], pink = []; for (let i = 0; i < 9; i++) { beds.push([-18.4 + i * 1.75, 17.9, 1, i, -0.2]); if (i > 1) beds.push([5.4 + i * 1.75, 17.9, 1, i * 2, -0.2]); }
  for (const x of [-13.6, -12.2, 13.7, 15.1]) pink.push([x, 9.2, 1.35, x, -0.15]); for (let i = 0; i < 6; i++) pink.push([-14.4, 6 - i * 2.3, 1.25, i, -0.35], [14.5, 5 - i * 2.3, 1.2, i * 3, -0.35]);
  scene.add(scatter(hedge(7, small ? 500 : 900, false), M.leaf, beds), scatter(hedge(8, small ? 500 : 900, true), M.leaf, pink));

  // Building
  const CON = '#e7e4dc', DARK = '#2f3a39', WOOD = '#a9794c';
  const base = new Kit(), shell = new Kit(), glass = new Kit(), lamps = new Kit();
  base.box(40, 0.32, 10.6, '#c2b8a5', 0, -0.46, 12.7).box(25.4, 0.5, 15.4, '#b9b4a8', 0, -0.52, 0).box(4.4, 0.12, 1.6, '#a89e8c', 2.6, -0.14, 8.4);
  for (let i = 0; i < 5; i++) base.box(0.09, 0.012, 4.2, '#f7f5ef', 8.6 + i * 2.7, -0.14, 13.2);
  const wall = (w, h, d, c, x, y, z) => shell.box(w, h, d, c, x, y, z);
  wall(24.6, 3.4, 0.24, CON, 0, 0, -7.12); wall(0.24, 3.4, 14.2, CON, -12.18, 0, 0); wall(0.24, 3.4, 5, CON, 12.18, 0, -4.6);
  for (let i = 0; i <= 4; i++) wall(0.36, 3.4, 0.36, CON, -12 + i * 6, 0, 7.02);
  wall(0.36, 3.4, 0.36, CON, 12.1, 0, 2.4);
  const mull = (x, y, z, h, d = 0.12) => wall(0.055, h, d, DARK, x, y, z);
  for (let x = -11; x <= 11; x++) if (Math.abs(x) % 6 && !(x > 1.4 && x < 3.9)) mull(x, 0, 7.02, 3.4);
  mull(1.4, 0, 7.02, 3.4); mull(3.9, 0, 7.02, 3.4); wall(24, 0.06, 0.1, DARK, 0, 2.55, 7.02);
  for (let z = -1; z <= 6; z += 1.2) mull(12.1, 0, z, 3.4);
  glass.box(13.2, 3.3, 0.03, '#fff', -5.4, 0.05, 7.02).box(7.9, 3.3, 0.03, '#fff', 8, 0.05, 7.02).box(0.03, 3.3, 8.8, '#fff', 12.12, 0.05, 2.4);
  // Two floors above, wrapped in timber fins
  for (const [f, y] of [[0, 3.4], [1, 6.95]]) {
    wall(25.8 + f * 0.5, 0.36, 16 + f * 0.6, '#f2f0ea', 0, y, 0.35);
    wall(23.6, 3.2, 0.22, CON, 0, y + 0.36, -6.9); wall(0.22, 3.2, 13.4, CON, -11.8, y + 0.36, -0.3);
    for (let i = 0; i <= 12; i++) mull(-11.8 + i * 1.966, y + 0.36, 6.3, 3.2);
    for (let i = 0; i < 7; i++) mull(11.8, y + 0.36, -6 + i * 2, 3.2);
    glass.box(23.6, 3.15, 0.03, '#fff', 0, y + 0.38, 6.3).box(0.03, 3.15, 13, '#fff', 11.82, y + 0.38, -0.2);
    const a = f ? -11.6 : -1.4, n = f ? 34 : 38; for (let i = 0; i < n; i++) wall(0.07, 3.2, 0.34, i % 3 ? WOOD : '#94683f', a + i * 0.345, y + 0.36, 7.35);
    if (f) for (let i = 0; i < 34; i++) wall(0.34, 3.2, 0.07, i % 3 ? WOOD : '#94683f', 12.65, y + 0.36, -6.5 + i * 0.26);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) lamps.box(2.6, 0.05, 0.16, '#fff', -9.4 + i * 4.7, y + 3.3, -4.6 + j * 4);
  }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) lamps.box(2.6, 0.04, 0.14, '#fff', -9.4 + i * 4.7, 3.34, -4.6 + j * 4.4);
  wall(26.8, 0.42, 17.2, '#f2f0ea', 0, 10.5, 0.6); wall(24, 0.5, 13.6, '#d6d2c7', 0, 10.92, -0.2); wall(7, 0.16, 2.6, WOOD, 2.6, 3.0, 8.4);
  scene.add(mesh(base, M.free), mesh(shell, M.shell), mesh(glass, M.glass, false), mesh(lamps, M.lamp, false));

  // Bare concrete, poured in bays
  const fc = document.createElement('canvas'); fc.width = 2048; fc.height = 1194; { const g = fc.getContext('2d'), r = rand(9); g.fillStyle = '#b3b0a8'; g.fillRect(0, 0, 2048, 1194);
    for (let i = 0; i < 900; i++) { const x = r() * 2048, y = r() * 1194, R = 30 + r() * 190, q = g.createRadialGradient(x, y, 0, x, y, R), c = r() > 0.5 ? '255,253,246' : '110,108,100'; q.addColorStop(0, `rgba(${c},.045)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
    for (let i = 0; i < 26000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(70,68,62,.09)' : 'rgba(255,255,255,.1)'; g.fillRect(r() * 2048, r() * 1194, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(70,72,68,.42)'; g.lineWidth = 2.4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 512, 0); g.lineTo(i * 512, 1194); g.stroke(); } g.beginPath(); g.moveTo(0, 597); g.lineTo(2048, 597); g.stroke(); }
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24.2, 14.1).rotateX(-Math.PI / 2), air(new THREE.MeshStandardMaterial({ map: ft, roughness: 0.7 }))); floor.position.y = 0.004; floor.receiveShadow = true; scene.add(floor);

  // The board at the gate
  const board = document.createElement('canvas'); board.width = 640; board.height = 400; const bt = new THREE.CanvasTexture(board); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8; let boardText = '';
  function setBoard(s) { if (s === boardText) return; boardText = s; const g = board.getContext('2d'); g.fillStyle = s === 'Let' ? '#17443c' : '#fff'; g.fillRect(0, 0, 640, 400); g.fillStyle = s === 'Let' ? '#fff' : '#17443c'; g.font = '500 210px Newsreader, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 320, 212); bt.needsUpdate = true; }
  const sign = new THREE.Group(), posts = new Kit().box(0.09, 2.6, 0.09, DARK, -1.05, 0, 0).box(0.09, 2.6, 0.09, DARK, 1.05, 0, 0).box(2.5, 1.56, 0.06, '#fff', 0, 1.15, 0.03);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.5), air(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.6 }))); face.position.set(0, 1.93, 0.075); sign.add(mesh(posts, M.free), face); sign.position.set(-9.2, -0.45, 24.5); sign.rotation.y = -0.16; scene.add(sign);

  // Fit-outs
  const makers = { office, showroom, warehouse, factory }, fits = {};
  function fit(k) {
    if (fits[k]) return fits[k];
    const f = makers[k](), g = new THREE.Group(), parts = [];
    for (const [n, m] of [['solid', M.solid], ['tall', M.tall], ['glass', M.inner], ['glow', M.glow]]) if (f[n].parts.length) { const o = mesh(f[n], m, n === 'solid' || n === 'tall'); g.add(o); if (n !== 'glow') parts.push(o); }
    g.lines = new THREE.Group(); for (const o of parts) g.lines.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), M.line));
    g.visible = false; g.lines.visible = false; scene.add(g, g.lines); return fits[k] = g;
  }
  const off = fit('office'), above = new THREE.Group();
  for (const y of [3.78, 7.33]) { const o = new THREE.Mesh(off.children[0].geometry, M.upper); o.position.set(0, y, -0.5); o.scale.set(0.96, 1, 0.9); above.add(o); } scene.add(above);

  // People and cars
  const actor = (o, x, z, ry = 0) => { const g = mesh(o instanceof Kit ? o : person(o), M.free); g.position.set(x, 0.01, z); g.rotation.y = ry; scene.add(g); return g; };
  const verify = [actor({ top: '#f4f2ec', legs: '#2f4a46', tablet: true }, -4.6, 1.2, 1.0), actor({ sari: '#2f7f79', top: '#e0a93f', skin: 1 }, -2.9, 2.1, -2.0)];
  const tripod = new Kit(); for (let i = 0; i < 3; i++) tripod.geo(new THREE.CylinderGeometry(0.018, 0.018, 1.36, 6), DARK, Math.cos(i * 2.09) * 0.2, 0.65, Math.sin(i * 2.09) * 0.2, -i * 2.09, 0, 0.3);
  tripod.soft(0.17, 0.13, 0.13, '#1d2022', 0, 1.3, 0, 0, 0.02).geo(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16), '#1d2022', 0, 1.365, 0.13, 0, Math.PI / 2);
  const film = [actor({ top: '#30465a', legs: '#2b2f36', skin: 2 }, 6.75, 3.9, -2.28), actor(tripod, 6.2, 3.42, -2.28)];
  const r7 = rand(77), tops = ['#e6ddce', '#8c9aa6', '#a9553f', '#f4f2ec', '#5a6672', '#c49a4a', '#6f8f86'], saris = ['#b04a6b', '#2f7f79', '#c98a2e'];
  const asks = Array.from({ length: 13 }, (_, i) => { const w = i % 4 === 1, x = -9 + (i % 7) * 2.7 + (i > 6 ? 1.2 : 0) + r7() * 0.5, z = 12 + (i > 6 ? 3 : 0) + r7() * 0.9; const g = actor(w ? { sari: saris[i % 3], top: tops[(i + 3) % 7], skin: i } : { top: tops[i % 7], legs: ['#3b4350', '#4d4640', '#2b2f36'][i % 3], skin: i }, x, z, Math.PI + (r7() - 0.5) * 0.7); g.home = g.position.clone(); g.home.y = -0.13; g.keep = [2, 4, 9].indexOf(i); return g; });
  const dest = [V(3.2, 0, 2.2), V(5.0, 0, 2.6), V(4.2, 0, 1.0)], agent = actor({ top: '#17443c', legs: '#2b2f36', reach: true }, 1.7, 1.7, -0.5);
  const cars = [['#e9e6df', 10], ['#5f7686', 12.7], ['#8d3f2c', 18.1]].map(([c, x]) => { const g = actor(car(c), x - 0.05, 13.4, Math.PI / 2); g.position.y = -0.14; return g; });
  const drive = actor(car('#f4f2ee'), 0, 0); const outs = [actor({ top: '#8c9aa6' }, -3.4, 11.4, 1.3), actor({ sari: '#b04a6b', top: '#e0a93f', skin: 1 }, -2.4, 11.8, 1.3), actor({ top: '#f4f2ec', legs: '#4d4640', skin: 2 }, 2.4, 9.9, 3.1)];

  // Reflections come from the scene's own sky
  { const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), d = HOURS.day; U.uTop.value.set(d.top); U.uFog.value.set(d.fog); U.uSunCol.value.set(d.sun); U.uSunDir.value.set(...d.dir).normalize();
    const e = new THREE.Mesh(sky.geometry, sky.material); e.frustumCulled = false; es.add(e); const g = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#a8a190' })); g.position.y = -14; es.add(g);
    scene.environment = pm.fromScene(es, 0, 0.1, 700).texture; }

  // Picture pipeline
  const mk = depth => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: depth ? 4 : 0 }); if (depth) t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t; };
  const A = mk(true), B = mk(false), out = new OutputPass(); out.renderToScreen = true;
  const ao = new GTAOPass(scene, camera, 4, 4); ao.setGBuffer(A.depthTexture, undefined); ao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12, distanceFallOff: 1 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); ao.blendIntensity = 0.9;
  { const b = ao.blendMaterial; b.uniforms.tZ = { value: A.depthTexture }; b.fragmentShader = b.fragmentShader.replace('void main() {', 'uniform sampler2D tZ; void main() { float z = 2. * 620. / (621. - (2. * texture2D(tZ, vUv).x - 1.) * 619.); float far = smoothstep(58., 96., z);').replace(/gl_FragColor = ([^;]+);/, 'gl_FragColor = $1; gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.), far);'); }
  let useAO = !small, W = 1, H = 1, ratio = 1, maxRatio = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.6);
  function size(w, h, r = ratio) { W = w; H = h; ratio = r; renderer.setPixelRatio(r); renderer.setSize(w, h, false); const x = Math.round(w * r), y = Math.round(h * r); A.setSize(x, y); B.setSize(x, y); ao.setSize(x, y); camera.aspect = w / h; }
  function draw() { renderer.setRenderTarget(A); renderer.render(scene, camera); if (useAO) { ao.render(renderer, B, A); out.render(renderer, null, B); } else out.render(renderer, null, A); }

  // Photographs taken from two of the story's camera positions, projected back on to the model so they move with real depth.
  const heroCam = new THREE.PerspectiveCamera(30, 1, 1, 620), PH = { tZ: { value: A.depthTexture }, tP: { value: null }, uInv: { value: new THREE.Matrix4() }, uPV: { value: new THREE.Matrix4() }, uR: { value: 0 }, uEye: { value: V(0, 0, 0) }, uTime: U.uTime, uMistCol: { value: new THREE.Color() }, uHaze: { value: 0 } };
  const photoMat = new THREE.ShaderMaterial({ uniforms: PH, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `
    varying vec2 vUv; uniform sampler2D tZ, tP; uniform mat4 uInv, uPV; uniform float uR, uTime, uHaze; uniform vec3 uEye, uMistCol;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec4 p = uInv * vec4(vUv * 2. - 1., texture2D(tZ, vUv).x * 2. - 1., 1.); p /= p.w; vec4 q = uPV * p; vec2 u = q.xy / q.w * .5 + .5;
      float a = smoothstep(uR - 16., uR + 16., min(length(p.xz) + ns(p.xz * .16) * 9., 150.)); vec2 e = smoothstep(vec2(-.09), vec2(-.03), u) * smoothstep(vec2(-.09), vec2(-.03), 1. - u); a *= e.x * e.y;
      vec3 c = texture2D(tP, u).rgb; float d = distance(p.xyz, uEye);
      float m = ns(p.xz * .021 + vec2(uTime * .05, 0.)) * ns(p.xz * .05 - vec2(uTime * .035, uTime * .01)); m *= smoothstep(150., 230., d) * smoothstep(46., 12., p.y) * step(d, 560.);
      gl_FragColor = vec4(mix(c, uMistCol, clamp(m * 1.3, 0., .4) * uHaze), a);
    }` });
  const quad = new FullScreenQuad(photoMat), photos = {}, tl = new THREE.TextureLoader(), pm4 = new THREE.Matrix4();
  // Each photograph remembers the exact camera it was made from.
  function photo(i, src, tall, onload) {
    const w = tall ? 944 : 2048, h = tall ? 2048 : 1152, a = V(...S[i].a), c = V(...S[i].p).sub(a).multiplyScalar(tall ? 1.72 : 1).add(a); heroCam.aspect = w / h; heroCam.position.copy(c); heroCam.lookAt(a); heroCam.setViewOffset(w, h, 0, tall ? -0.07 * h : 0, w, h); heroCam.updateMatrixWorld();
    const o = { pv: new THREE.Matrix4().multiplyMatrices(heroCam.projectionMatrix, heroCam.matrixWorldInverse), tex: null, tall }; photos[i] = o;
    return new Promise(done => tl.load(src, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; renderer.initTexture(t); o.tex = t; done(true); }, undefined, () => done(false)));
  }
  function drawPhoto() {
    if (view.mode !== 'story') return; const t = view.t, i = t < 5 ? 0 : S.length - 1, o = photos[i], gone = i ? 1 - smooth(9.7, 9.985, t) : smooth(0.06, 0.44, t); if (!o?.tex || gone > 0.999 || shooting) return;
    camera.updateMatrixWorld(); PH.uInv.value.copy(pm4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).invert(); PH.uPV.value.copy(o.pv); PH.tP.value = o.tex; PH.uR.value = mix(-18, 168, gone); PH.uEye.value.copy(camera.position); PH.uHaze.value = i ? 0 : 0.6; PH.uMistCol.value.setRGB(...(i ? [0.80, 0.70, 0.80] : [0.90, 0.94, 0.97]));
    renderer.setRenderTarget(null); const ac = renderer.autoClear; renderer.autoClear = false; quad.render(renderer); renderer.autoClear = ac;
  }
  let shooting = false;

  const cA = new THREE.Color(), pos = V(0, 0, 0), aim = V(0, 0, 0), tmp = V(0, 0, 0);
  const view = { mode: 'story', t: 0, fit: 'office', fill: 13, look: '3d', yaw: 0.62, pitch: 0.62, px: 0, py: 0 };
  let shadowKey = '';
  const show = (g, k) => { g.visible = k > 0.01; g.scale.setScalar(Math.max(k, 0.01)); };
  const span = (t, a, b, e = 0.18) => smooth(a, a + e, t) * (1 - smooth(b - e, b, t));

  const reach = i => i === 3 || i === 4 || i === 8 ? 72 : 108; // on phones: close on people, wide on the floor
  function apply() {
    const ex = view.mode === 'explore', t = ex ? 5 : view.t, i = Math.min(S.length - 2, Math.floor(t)), k = smooth(0.12, 0.88, t - i), a = S[i], b = S[i + 1], tall = W / H < 0.8;
    let cut = mix(a.cut, b.cut, k), mist = mix(a.mist, b.mist, k), lamp = mix(a.lamp, b.lamp, k), side = mix(a.side, b.side, k), fill = mix(a.fill, b.fill, k), lines = mix(a.draw, b.draw, k), ha = HOURS[a.h], hb = HOURS[b.h], hk = k, fov = 30;
    pos.set(...a.p).lerp(tmp.set(...b.p), k); aim.set(...a.a).lerp(tmp.set(...b.a), k);
    if (ex) {
      const inside = view.look === 'in', plan = view.look === 'plan'; ha = hb = HOURS.day; hk = 0; fill = view.fill; lines = 13; cut = inside ? TOP : 1.35; mist = inside ? 0 : 1; lamp = inside ? 0.6 : 0.1; side = 0;
      if (inside) { pos.set(-0.6, 1.62, 6.1); aim.set(pos.x + Math.sin(view.yaw) * 10 * Math.cos(view.pitch), pos.y - Math.sin(view.pitch) * 10, pos.z - Math.cos(view.yaw) * 10 * Math.cos(view.pitch)); fov = tall ? 74 : 56; }
      else { const R = plan ? 45 : 41, p = plan ? 1.5607 : clamp(view.pitch, 0.22, 1.35), y = plan ? 0 : view.yaw; aim.set(0, 0.2, 0.3); pos.set(Math.sin(y) * Math.cos(p) * R, Math.sin(p) * R, Math.cos(y) * Math.cos(p) * R).add(aim); }
    } else { pos.x += view.px * (mist ? 1.1 : 2.2); pos.y += view.py * 0.5; }
    if (!(ex && view.look === 'in')) {
      // Keep the whole building in frame on narrow screens by stepping back.
      const far = pos.distanceTo(aim), need = tall ? mix(1.72, Math.max(2.05, (ex ? 112 : mix(reach(i), reach(i + 1), k)) / far), mist) : mix(1, W / H < 1.35 ? 1.8 : 1.5, mist); pos.sub(aim).multiplyScalar(need).add(aim);
    }
    // Very wide windows crop the hero like a cover photograph.
    const own = tall ? 944 / 2048 : 1.7778; if (!ex && W / H > own) fov = mix(2 * Math.atan(Math.tan(fov * Math.PI / 360) * own / (W / H)) * 180 / Math.PI, fov, mist);
    if (view.cam) { pos.set(...view.cam.p); aim.set(...view.cam.a); fov = view.cam.f; }
    camera.fov = fov; camera.position.copy(pos); camera.lookAt(aim);
    const hero = 1 - mist, sx = tall ? 0 : -side * 0.17 * W, sy = ex ? 0 : tall ? mix(-0.07, 0.17, mist) * H : 0;
    camera.setViewOffset(W, H, sx, sy, W, H);
    cutY.constant = cut; fillX.constant = fill; drawX.constant = lines; restX.constant = -fill;
    // Air and light
    const L = (n, c) => c.set(ha[n]).lerp(cA.set(hb[n]), hk);
    L('top', U.uTop.value); L('fog', U.uFog.value); L('sun', U.uSunCol.value); scene.fog.color.copy(U.uFog.value); scene.fog.density = mix(ha.den, hb.den, hk) * (tall ? 0.62 : 1); U.uMist.value = mist; U.uNear.value = mist * (pos.distanceTo(aim) - 17);
    sun.position.set(...ha.dir).lerp(tmp.set(...hb.dir), hk).normalize(); U.uSunDir.value.copy(sun.position); sun.position.multiplyScalar(95); sun.color.copy(U.uSunCol.value); sun.intensity = mix(ha.pow, hb.pow, hk); scene.environmentIntensity = mix(ha.sky, hb.sky, hk) * 0.36; hemi.intensity = mix(ha.sky, hb.sky, hk) * 0.62; { const room = ex && view.look === 'in'; hemi.groundColor.set(room ? '#efe9de' : '#b5ab98'); if (room) { hemi.intensity = 2.3; scene.environmentIntensity = 0.6; } }
    if (ex) M.lamp.color.setRGB(3 * lamp + 0.1, 2.7 * lamp + 0.1, 2.2 * lamp + 0.1); else M.lamp.color.setRGB(3.2 * lamp + 0.1, 2.2 * lamp + 0.1, 1.15 * lamp + 0.1); M.glow.color.setScalar(0.7 + lamp * 1.6); for (const l of warm) l.intensity = lamp * (ex ? 9 : 30); M.upper.emissive.set('#ff9d45'); M.upper.emissiveIntensity = lamp * (hero > 0.5 ? 0.16 : 0);
    // Contents
    for (const n in fits) { const on = ex ? n === view.fit : n === 'office'; fits[n].visible = on && fill > -12.9; fits[n].lines.visible = on && lines > -12.9; }
    above.visible = !ex && fill > -12 && cut > 3.5; setBoard(t > 8.9 && !ex ? 'Let' : 'To let'); sign.visible = mist < 0.98;
    const T = ex ? -1 : t; for (const g of verify) show(g, span(T, 2.55, 3.5)); for (const g of film) show(g, span(T, 3.55, 4.5));
    for (const g of asks) {
      const j = g.keep, d = asks.indexOf(g) * 0.013;
      if (j < 0) { show(g, span(T, 6.4 + d, 7.32 + d, 0.14)); g.position.copy(g.home); continue; }
      show(g, span(T, 6.4 + d, 8.62)); const w = smooth(7.42, 8.0, T), door = tmp.set(2.6 + (j - 1) * 0.5, 0, 8.2), w1 = clamp(w * 2), w2 = clamp(w * 2 - 1);
      g.position.copy(g.home).lerp(door, w1); if (w2) g.position.copy(door).lerp(dest[j], w2); g.position.y = mix(-0.13, 0.01, smooth(0.8, 1, w1)) + Math.abs(Math.sin(w * 30)) * 0.03 * (w > 0 && w < 1); g.rotation.y = w < 1 ? Math.PI : [-1.5, -1.9, -1.0][j];
    }
    show(agent, span(T, 7.7, 8.62)); const fin = smooth(9.35, 9.8, T); cars.forEach((g, n) => show(g, clamp(fin * 1.6 - n * 0.2))); outs.forEach((g, n) => { show(g, fin); g.position.y = -0.13; });
    show(drive, fin); if (fin) { const u = clamp(0.3 + (T - 9.35) * 0.72, 0, 0.9), p = ROAD.getPointAt(u), q = ROAD.getTangentAt(u); drive.position.set(p.x - q.z * 1.1, height(p.x, p.z) + 0.1, p.z + q.x * 1.1); drive.rotation.y = Math.atan2(-q.z, q.x); }
    const key = [cut.toFixed(2), fill.toFixed(2), hk.toFixed(3), i, T > 0 ? T.toFixed(3) : 0, view.mode, view.fit].join(); if (key !== shadowKey) { shadowKey = key; renderer.shadowMap.needsUpdate = true; }
  }

  const p2 = V(0, 0, 0);
  return {
    view, scene, renderer, fit, people: asks,
    resize(w, h) { size(w, h, Math.min(maxRatio, ratio === 1 && W === 1 ? maxRatio : ratio)); },
    render(time) { U.uTime.value = still ? 0 : time; apply(); draw(); drawPhoto(); },
    // Drop detail one notch when a device cannot keep up.
    ease() { if (ratio > 1.05) { maxRatio = Math.max(1, ratio - 0.3); size(W, H, maxRatio); } else if (useAO) useAO = false; else if (ratio > 0.8) { maxRatio = 0.75; size(W, H, 0.75); } },
    info() { renderer.setRenderTarget(A); renderer.render(scene, camera); return { ratio, useAO, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, gpu: renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || 7937) }; },
    get side() { const i = Math.min(S.length - 2, Math.floor(view.t)), k = smooth(0.12, 0.88, view.t - i); return mix(S[i].side, S[i + 1].side, k); },
    project(x, y, z) { p2.set(x, y, z).project(camera); return [(p2.x * 0.5 + 0.5) * W, (0.5 - p2.y * 0.5) * H]; },
    shot(w, h, v) { const old = { ...view }, s = [W, H, ratio]; shooting = true; Object.assign(view, v); size(w, h, 1); apply(); draw(); const u = canvas.toDataURL('image/jpeg', 0.86); Object.assign(view, old); size(...s); shooting = false; return u; }, photo,
  };
}
