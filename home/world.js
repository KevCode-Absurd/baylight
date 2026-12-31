// The painted world: every room is a real 3D box with its painting projected onto it from the spot it was painted from.
import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const A = 16 / 9, V = (x, y, z) => new THREE.Vector3(x, y, z), WALL = 0.7;
export const IMG = new URL('../img/home/', import.meta.url);

/* h: horizon, d: doorway (left, top, right, floor) as parts of the picture; w, H: half width and height of the room; e: eye height the picture was painted from.
   who: [cut-out, x, depth, height, flip, what they say] */
const ROOMS = [
  { k: 'wide', e: 4.5, h: 0.54, d: [0.4792, 0.5705, 0.5198, 0.6552], out: 1 },
  { k: '2', e: 1.6, h: 0.525, d: [0.4639, 0.3941, 0.5322, 0.5686], w: 6, H: 7.6, who: [['owner', -1.7, 7.2, 1.74, 0, 'So I just fill in one form?'], ['agent', -2.75, 7.9, 1.68, 0, "That's all. We take it from here."], ['measure', 2.7, 8.6, 1.02, 0, 'Two more walls and we are done.']] },
  { k: '3', e: 2.9, h: 0.54, d: [0.4634, 0.4253, 0.5347, 0.6484], w: 10.2, H: 9.2, who: [['camera', -3.3, 13.5, 2.95, 0, 'Hold that light. Lovely.'], ['light', 4.4, 15.5, 3.15, 0, 'A little more to the left?']] },
  { k: '5', e: 1.6, h: 0.59, d: [0.4707, 0.4679, 0.5298, 0.6519], w: 5, H: 8, tint: [1.02, 0.97, 0.93], who: [['couple', -2.15, 9.6, 1.72, 0, 'That would suit our second shop.'], ['reader', 1.75, 11.5, 1.66, 0, 'It says you can see it in 3D.'], ['elder', -3.3, 13, 1.7], ['walker', 2.7, 14.6, 1.72], ['sari', -1.7, 17.5, 1.66], ['vest', 2.0, 20, 1.72], ['keeper', -2.7, 22, 1.7]] },
  { k: '6', e: 1.6, h: 0.54, d: [0.4561, 0.3689, 0.5439, 0.625], w: 5.3, H: 5.9, who: [['callsl', -2.3, 7.8, 1.46], ['callsr', 2.35, 9, 1.46], ['coffee', -3.3, 12.6, 1.74, 0, 'Two coffees for the late shift.']] },
  { k: '7', e: 1.6, h: 0.55, d: [0.4673, 0.4358, 0.5317, 0.6007], w: 6, H: 6.7, who: [['shows', -2.0, 7.6, 1.72, 0, 'Forty seats fit along this side.'], ['tenants', 1.95, 8.6, 1.72, 0, 'When could we move in?'], ['listens', -3.5, 9.4, 1.7, 0, "I'll send you the plan today."]] },
  { k: '8', e: 1.6, h: 0.475, d: [0.4561, 0.3142, 0.541, 0.572], w: 4.3, H: 5.3, who: [['signing', -1.95, 9, 1.72, 0, 'Sign here, and it is done.']] },
  { k: '9', e: 1.6, h: 0.56, d: [0.4858, 0.5512, 0.5122, 0.625], w: 5.2, H: 5.2, tint: [1.05, 0.93, 0.88], who: [['desk', 3.1, 7.4, 1.45, 0, 'The Wi-Fi works. We are home.'], ['pair', -2.0, 7.6, 1.68, 0, 'Our first client is here at four.'], ['desk', -3.6, 11, 1.45, 1], ['screen', 1.9, 11.4, 1.32], ['coffee', -1.45, 13, 1.72, 1, 'Coffee?'], ['desk', 3.3, 15, 1.45], ['tenants', -2.4, 16.4, 1.7, 1], ['screen', 1.6, 18, 1.32, 1], ['desk', -3.2, 19.4, 1.45], ['sari', 1.4, 21, 1.66], ['vest', -1.2, 22, 1.7]] },
  { k: 'end', e: 4.5, h: 0.54, out: 1, d: null },
];
let z = 0; ROOMS.forEach((r, i) => { r.f = r.d ? r.d[3] : 0.6552; r.D = r.e / (r.f - r.h); r.b = i ? r.e / (1 - r.h) : 0; r.cap = V(0, r.e, i ? z + r.b : 0); r.zs = i ? z : 2; r.zd = r.cap.z - r.D; if (r.d) { const X = f => (f - 0.5) * A * r.D; r.hole = [X(r.d[0]), X(r.d[2]), r.e + (r.h - r.d[1]) * r.D]; } z = r.zd - WALL; });
export { ROOMS };

const PROJ = `uniform vec3 cap; uniform float hz; varying vec3 wp; vec2 shot(vec3 p){ vec3 r = p - cap; float d = max(-r.z, .05); return vec2(.5 + r.x / (1.777778 * d), 1. - hz + r.y / d); }`;
const VERT = 'varying vec3 wp; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const time = { value: 0 };
// The office windows, nine to a side on three floors. Each one can be switched on by itself.
const PANES = [[0.2701, 0.4641], [0.5355, 0.7307]], FLOORS = [0.4155, 0.4885, 0.5645, 0.642], panes = new Uint8Array(18 * 3 * 4), paneT = new THREE.DataTexture(panes, 18, 3), glowing = new Float32Array(54), wanted = new Float32Array(54);
export const paneAt = (u, v) => { const s = PANES.findIndex(q => u > q[0] && u < q[1]), f = v < FLOORS[0] || v > FLOORS[3] ? -1 : v < FLOORS[1] ? 0 : v < FLOORS[2] ? 1 : 2; return s < 0 || f < 0 ? -1 : f * 18 + s * 9 + Math.min(8, Math.floor((u - PANES[s][0]) / (PANES[s][1] - PANES[s][0]) * 9)); };
export const lightPane = (i, secs) => { if (i >= 0) wanted[i] = Math.max(wanted[i], secs); };
export function stepPanes(dt) { for (let i = 0; i < 54; i++) { wanted[i] = Math.max(0, wanted[i] - dt); glowing[i] += ((wanted[i] > 0 ? 1 : 0) - glowing[i]) * (1 - Math.exp(-dt * (wanted[i] > 0 ? 9 : 2.2))); panes[i * 4] = glowing[i] * 255; } paneT.needsUpdate = true; }
const PANE = `vec2 pane(vec2 u){ float y = 1. - u.y, s = step(.5, u.x); float f = y < .4885 ? 0. : y < .5645 ? 1. : 2.; float x = (u.x - mix(.2701, .5355, s)) / mix(.1940, .1952, s); return vec2(s * 9. + clamp(floor(x * 9.), 0., 8.), f); }`;
const LEAF = `float leaf(vec3 c){ return smoothstep(.02, .22, c.g - max(c.r * .92, c.b)); }`;
const roomMat = r => new THREE.ShaderMaterial({ uniforms: { map: { value: null }, cap: { value: r.cap }, hz: { value: r.h }, time, ink: { value: 0 }, glow: { value: 0 }, tint: { value: V(...(r.tint ?? [1, 1, 1])) } }, vertexShader: VERT, fragmentShader: `uniform sampler2D map; uniform float time, ink, glow; uniform vec3 tint; varying vec2 vUv; ${PROJ} ${LEAF}
  float lum(vec2 u){ return dot(texture2D(map, u).rgb, vec3(.35, .5, .15)); }
  void main(){ vec2 u = shot(wp); vec3 c = texture2D(map, u).rgb;
    float g = leaf(c); u += g * vec2(sin(time * 1.3 + wp.z * .9 + wp.y * 2.), cos(time * 1.1 + wp.x * 1.4)) * .0011; if (wp.y < .02) u.x += sin(time * .7 + wp.z * 2.2) * .0007; c = texture2D(map, u).rgb;
    c *= tint;
    if (ink > .001) { vec2 e = vec2(.0009, .0016); float a = lum(u - e), b = lum(u + e), p = lum(u + vec2(e.x, -e.y)), q = lum(u + vec2(-e.x, e.y)); float k = smoothstep(.05, .34, length(vec2(a - b, p - q)));
      vec3 paper = mix(vec3(.965, .985, .995), c, .2); vec3 draw = mix(paper, vec3(.09, .27, .42), k * (wp.y < .02 ? .25 : .8)); c = mix(c, draw, ink); }
    c = mix(c, vec3(1., .965, .89), glow);
    gl_FragColor = vec4(c, 1.); }` });
const outMat = (r, last) => new THREE.ShaderMaterial({ uniforms: { panes: { value: paneT }, map: { value: null }, near: { value: null }, eve: { value: null }, mask: { value: null }, sky: { value: null }, cap: { value: r.cap }, hz: { value: r.h }, time, glow: { value: 0 }, close: { value: 0 }, lit: { value: 0 }, dusk: { value: last ? 1 : 0 } }, vertexShader: VERT, fragmentShader: `uniform sampler2D map, near, eve, mask, sky; uniform float time, close, lit, dusk, glow; varying vec2 vUv; uniform sampler2D panes; ${PROJ} ${LEAF} ${PANE}
  float cell(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
  void main(){ vec2 u = shot(wp); vec3 m = texture2D(mask, clamp(u, .002, .998)).rgb; if (u.y > 1.) { m = vec3(1., 0., 0.); u.y = 1. - (.1 - abs(mod(u.y - 1., .2) - .1)); }

    vec3 c = texture2D(map, u).rgb; float g = leaf(c) * step(.36, u.y); vec2 sway = g * vec2(sin(time * 1.1 + u.x * 40.), cos(time * .9 + u.y * 50.)) * .0009; u += sway; c = texture2D(map, u).rgb;
    ${last ? `vec3 e = texture2D(eve, u).rgb; float cells = cell(pane(u) + 3.); float k = smoothstep(cells * .62, cells * .62 + .1, lit * .85); float all = smoothstep(.35, 1., lit);
      vec3 quiet = c * vec3(.50, .40, .70) + vec3(.03, .02, .06); c = mix(quiet, e, max(m.r, max(all, k * smoothstep(.1, .5, m.b)))); vec3 cloudTint = vec3(1.02, .62, .66);` : `if (m.b > .01) { float on = texture2D(panes, (pane(u) + .5) / vec2(18., 3.)).r; c = mix(c, texture2D(eve, u).rgb * 1.06, on * m.b * (1. - close)); }
      if (close > .001) { vec2 v = (u - vec2(.25, .2227)) / vec2(.4997, .4964); vec2 b = smoothstep(vec2(0.), vec2(.09, .06), v) * smoothstep(vec2(0.), vec2(.09, .06), 1. - v); c = mix(c, texture2D(near, v).rgb, close * b.x * b.y); } vec3 cloudTint = vec3(1.);`}
    if (m.r > .01) { float yy = u.y - .572, low = smoothstep(.0, .05, yy); vec4 s1 = texture2D(sky, vec2(fract(u.x * .62 + time * .0016), clamp(yy / .19, .01, .99))) * step(yy, .185); vec4 s2 = texture2D(sky, vec2(fract(u.x * 1.25 + .37 + time * .0009), clamp(yy / .1, .01, .99))) * step(yy, .098);
      c = mix(c, s2.rgb * cloudTint, s2.a * m.r * .75 * low); c = mix(c, s1.rgb * cloudTint, s1.a * m.r * low); }
    c = mix(c, vec3(1., .965, .89), glow);
    gl_FragColor = vec4(c, 1.); }` });
const spriteFrag = `uniform sampler2D map; uniform float time, seed, fade, kind; uniform vec3 tint; varying vec2 vUv; void main(){ vec2 u = vUv; float f = floor(time * 5.) + seed; u += .0013 * vec2(sin(u.y * 34. + f * 2.4), cos(u.x * 29. + f * 1.7)); vec4 t = texture2D(map, u); if (t.a < .01) discard;
  if (kind > 1.5) gl_FragColor = vec4(t.rgb * tint, t.a * fade * .3 * smoothstep(.55, 0., vUv.y)); else if (kind > .5) gl_FragColor = vec4(.13, .1, .36, t.a * fade * .42 * smoothstep(1.05, .0, vUv.y)); else gl_FragColor = vec4(t.rgb * tint, t.a * fade); }`;

export class World {
  constructor(canvas) {
    const g = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); g.setClearColor('#0d74e8'); this.small = Math.min(innerWidth, innerHeight) < 700;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(53, 1, 0.12, 260); this.tex = {}; this.rooms = []; this.mouse = V(0, 0, 0); this.lean = V(0, 0, 0); this.ray = new THREE.Raycaster(); this.queue = []; this.shiftY = 0.5;
    ROOMS.forEach((r, i) => this.rooms.push(this.build(r, i))); this.petals(); this.resize();
  }
  /* Pictures decode off the main thread, then go to the graphics card one at a time. */
  load(name, set, flat) {
    if (this.tex[name]) { if (set) this.tex[name].then(set); return this.tex[name]; }
    return this.tex[name] = (async () => { const b = await (await fetch(new URL(name + '.webp', IMG))).blob(), im = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }); const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = flat ? THREE.ClampToEdgeWrapping : THREE.MirroredRepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; t.ar = im.width / im.height; if (name === 'clouds') { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
      await new Promise(r => this.queue.push([t, r])); set?.(t); return t; })();
  }
  room(name) { return this.small ? name + '-s' : name; }
  async need(i) {
    const r = this.rooms[i]; if (!r) return; if (r.ready) return r.ready; const u = r.mat.uniforms;
    return r.ready = Promise.all(r.def.out ? [this.load(this.room('wide'), t => u.map.value = t), this.load('mask', t => u.mask.value = t, 1), this.load('clouds', t => u.sky.value = t, 1), i ? this.load(this.room('dusk'), t => u.eve.value = t) : this.load(this.room('front'), t => u.near.value = t).then(() => { this.load(this.room('dusk'), t => { u.eve.value = t; this.evening = true; }); })]
      : [this.load(this.room(r.def.k), t => u.map.value = t), ...r.people.map(p => this.load('p-' + p.n, t => { p.set(t); }, 1))]).then(() => { r.ok = true; });
  }
  quad(a, b, c, d, n = 1) { const g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5; p.setXYZ(i, ...a.clone().multiplyScalar((1 - u) * (1 - v)).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v).addScaledVector(d, (1 - u) * v).toArray()); } return g; }
  build(r, i) {
    const G = new THREE.Group(), mat = r.out ? outMat(r, i > 0) : roomMat(r), add = g => { const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; G.add(m); return m; }; const { zs, zd } = r, o = { def: r, G, mat, people: [], ok: false };
    const W = r.out ? 62 : r.w, H = r.out ? 60 : r.H, prev = ROOMS[i - 1]?.hole;
    add(this.quad(V(-W, 0, zs), V(W, 0, zs), V(W, 0, zd), V(-W, 0, zd)));
    if (prev) add(this.quad(V(prev[0], 0, zs + WALL), V(prev[1], 0, zs + WALL), V(prev[1], 0, zs), V(prev[0], 0, zs)));
    if (r.out && i) { o.apron = add(this.quad(V(-W, 0, r.cap.z + 1), V(W, 0, r.cap.z + 1), V(W, 0, zs), V(-W, 0, zs))); o.apron.visible = false; }
    if (!r.out) { add(this.quad(V(-W, 0, zs), V(-W, 0, zd), V(-W, H, zd), V(-W, H, zs))); add(this.quad(V(W, 0, zd), V(W, 0, zs), V(W, H, zs), V(W, H, zd))); o.roof = add(this.quad(V(-W, H, zd), V(W, H, zd), V(W, H, zs), V(-W, H, zs))); }
    if (!r.hole) add(this.quad(V(-W, 0, zd), V(W, 0, zd), V(W, H, zd), V(-W, H, zd)));
    if (r.hole) { const [a, b, t] = r.hole; add(this.quad(V(-W, 0, zd), V(a, 0, zd), V(a, H, zd), V(-W, H, zd))); add(this.quad(V(b, 0, zd), V(W, 0, zd), V(W, H, zd), V(b, H, zd))); add(this.quad(V(a, t, zd), V(b, t, zd), V(b, H, zd), V(a, H, zd)));
      const jm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: 'varying vec2 vUv; varying vec3 wp; void main(){ gl_FragColor = vec4(mix(vec3(.60,.47,.44), vec3(1.,.93,.82), vUv.x) * (.94 + .06 * sin(wp.y * 9.)), 1.); }' }), z2 = zd - WALL, jamb = g => G.add(new THREE.Mesh(g, jm));
      jamb(this.quad(V(a, 0, zd), V(a, 0, z2), V(a, t, z2), V(a, t, zd))); jamb(this.quad(V(b, 0, zd), V(b, 0, z2), V(b, t, z2), V(b, t, zd))); jamb(this.quad(V(a, t, zd), V(a, t, z2), V(b, t, z2), V(b, t, zd)));
      const card = (w, h, frag) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 } }, vertexShader: VERT, fragmentShader: `uniform float a; varying vec2 vUv; void main(){ ${frag} }` })); m.renderOrder = 4; G.add(m); return m; };
      o.white = card(b - a, t, 'gl_FragColor = vec4(1., .995, .97, a);'); o.white.position.set((a + b) / 2, t / 2, zd - 0.06);
      o.halo = card((b - a) * 4.4, t * 2.4, 'vec2 p = abs(vUv - .5) * vec2(4.4, 2.4); vec2 q = max(p - .5, 0.); gl_FragColor = vec4(1., .97, .88, a * .55 * exp(-length(q * vec2(1., 1.6)) * 4.2) * smoothstep(.5, .4, abs(vUv.x - .5)) * smoothstep(.5, .4, abs(vUv.y - .5)));'); o.halo.position.set((a + b) / 2, t / 2, zd + 0.08); }
    for (const [n, x, d, h, flip, say] of r.who ?? []) o.people.push(this.person(G, r, n, x, r.cap.z - d, h, flip, say)); G.visible = false; this.scene.add(G); return o;
  }
  person(G, r, n, x, zz, h, flip, say) {
    const seed = (x * 13.7 + zz) % 7, mk = kind => { const m = new THREE.Mesh(this.unit ??= new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: kind !== 2, side: THREE.DoubleSide, uniforms: { map: { value: null }, time, seed: { value: seed }, fade: { value: 0 }, kind: { value: kind }, tint: { value: V(...(r.tint ?? [1, 1, 1])) } }, vertexShader: VERT, fragmentShader: spriteFrag })); m.renderOrder = kind ? 1 : 2; G.add(m); return m; };
    const body = mk(0), sh = mk(1), re = mk(2), p = { n, x, z: zz, h, say, body, parts: [body, sh, re], r, on: 0, lift: 0, home: x };
    p.set = t => { const w = h * t.ar * (flip ? -1 : 1); p.w = Math.abs(w); body.scale.set(w, h, 1); body.position.set(x, 0, zz); re.scale.set(w, -h, 1); re.position.set(x, 0, zz + 0.01);
      sh.matrixAutoUpdate = false; const dx = 0.42 * h, dz = -0.5 * h; sh.matrix.set(w, dx, 0, x, 0, 0.0001, 1, 0.012, 0, dz, 0, zz, 0, 0, 0, 1); p.parts.forEach(m => m.material.uniforms.map.value = t); p.ok = true; };
    return p;
  }
  /* Bougainvillea petals (and, indoors, a little sunlit dust) that drift around the visitor. */
  petals() {
    const n = this.small ? 46 : 80, g = new THREE.InstancedBufferGeometry(), s = new THREE.CircleGeometry(0.5, 7); g.index = s.index; g.attributes.position = s.attributes.position; g.attributes.uv = s.attributes.uv; g.instanceCount = n; const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4));
    this.pet = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { time, amt: { value: 1 }, box: { value: V(9, 6, 14) } }, vertexShader: `attribute vec4 seed; uniform float time, amt; uniform vec3 box; varying vec3 c; varying float al; void main(){ vec3 p = seed.xyz * box; p.y -= time * (.22 + seed.w * .25); p.x += time * .16 + sin(time * .8 + seed.w * 40.) * .4; vec3 o = cameraPosition - vec3(box.x * .5, box.y * .5, box.z); p = o + mod(p - o, box); float t = time * (1. + seed.w * 1.6) + seed.x * 30.; vec3 q = position * mix(.045, .1, seed.w) * vec3(1., .72, 1.); q = vec3(q.x * cos(t), q.y, q.x * sin(t)); float k = t * .7; q = vec3(q.x, q.y * cos(k) - q.z * sin(k), q.y * sin(k) + q.z * cos(k)); float d = cameraPosition.z - p.z; al = step(seed.y, amt) * smoothstep(1., 2.6, d) * smoothstep(box.z, box.z * .7, d) * smoothstep(0., .1, p.y); c = mix(vec3(.80, .06, .40), vec3(.98, .30, .58), .5 + .5 * sin(t)); gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.); }`, fragmentShader: 'varying vec3 c; varying float al; void main(){ if (al < .02) discard; gl_FragColor = vec4(c, al); }' })); this.pet.frustumCulled = false; this.pet.renderOrder = 6; this.scene.add(this.pet);
  }
  /* Branches that hang in front of the lens at the start and the end. */
  async leaves() {
    this.fol = await Promise.all([['palm', -1, 1, 2.2, 4.6, 0, 1], ['palm', 1, 1, 1.75, 3.9, 1, 1]].map(async ([n, sx, sy, h, d, flip, end], i) => { const t = await this.load('p-' + n, null, 1), g = new THREE.PlaneGeometry(1, 1, 1, 1).translate(-sx / 2, -sy / 2, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: t }, time, seed: { value: i }, fade: { value: 1 }, kind: { value: 0 }, tint: { value: V(1, 1, 1) } }, vertexShader: VERT, fragmentShader: spriteFrag })); if (flip) { const u = g.attributes.uv; for (let j = 0; j < u.count; j++) u.setX(j, 1 - u.getX(j)); } m.renderOrder = 5; m.scale.set(h * t.ar, h, 1); this.scene.add(m); return { m, sx, sy, d, h, end, i }; }));
  }
  resize() { const w = this.W = innerWidth, h = this.H = this.gl.domElement.clientHeight || innerHeight; this.asp = w / h; this.dpr = Math.min(devicePixelRatio, this.small ? 1.6 : 1.75) * (this.slow ?? 1); this.gl.setPixelRatio(this.dpr); this.gl.setSize(w, h, false); this.port = smooth(1.35, 0.6, this.asp); }
  /* Half-height of the view for a room, so the painting always fills the window. */
  tv(i) { return mix(0.5 * Math.min(1, A / this.asp) * 0.965, ROOMS[i].out ? 0.74 : 0.6, this.port); }
  stopZ(i) { if (!i) return 0; const r = ROOMS[i], p = ROOMS[i - 1], T = this.tv(i); return r.zs + 0.9 * Math.max(0.6, Math.min(Math.min(-p.hole[0], p.hole[1]) / (T * this.asp), (p.hole[2] - r.e) / (T * 1.12))); }
  lens(T, h) { const c = this.cam, n = c.near, f = c.far, t = n * T, s = 2 * h - 1; c.projectionMatrix.makePerspective(-t * this.asp, t * this.asp, t * (1 + s), t * (s - 1), n, f); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  /* World point -> pixels. */
  px(v) { const q = v.clone().project(this.cam); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, ok: q.z < 1 && q.z > -1 }; }
  aim(x, y) { this.ray.setFromCamera(new THREE.Vector2(x / this.W * 2 - 1, 1 - y / this.H * 2), this.cam); return this.ray.ray; }
  ground(x, y) { const r = this.aim(x, y); if (r.direction.y > -0.02) return null; return r.origin.clone().addScaledVector(r.direction, -r.origin.y / r.direction.y); }
  /* Which office window is under the pointer. */
  pane(x, y) { const r = this.aim(x, y), d = ROOMS[0], k = (d.zd - r.origin.z) / r.direction.z; if (!(k > 0)) return -1; const q = r.origin.clone().addScaledVector(r.direction, k); return paneAt(0.5 + q.x / (A * d.D), d.h - (q.y - d.e) / d.D); }
  hit(x, y, i) { let best = null; for (const p of this.rooms[i].people) { if (!p.ok || !p.say || p.fade < 0.5) continue; const a = this.px(V(p.x - p.w / 2, 0, p.z)), b = this.px(V(p.x + p.w / 2, p.h, p.z)); if (a.ok && x > a.x && x < b.x && y > b.y && y < a.y && (!best || p.z > best.z)) best = p; } return best; }
  render(t, view) {
    time.value = t; if (this.queue.length) { const [tx, done] = this.queue.shift(); this.gl.initTexture(tx); done(); }
    const zc = this.cam.position.z, i = view.i;
    this.rooms.forEach((r, k) => { const vis = view.show(k); r.G.visible = vis; if (!vis) return; const d = r.def; if (r.white) { const q = (zc - d.zd) / d.D; const nextOk = this.rooms[k + 1].ok ? 1 : 0; r.white.material.uniforms.a.value = Math.max(1 - nextOk, smooth(0.26, 0.62, q)); r.halo.material.uniforms.a.value = smooth(0.1, 0.4, q) * (1 - (view.model ?? 0)); r.mat.uniforms.glow.value = k === i ? smooth(0.24, 0.06, q) * 0.3 * (1 - (view.model ?? 0)) : 0; }
      for (const p of r.people) { const dist = zc - p.z, near = smooth(0.7, 1.7, dist); p.fade = (p.ok ? 1 : 0) * near * (view.hide?.(k) ?? 1); p.lift += ((p.on ? 1 : 0) - p.lift) * 0.12; const [b, s, m] = p.parts; b.material.uniforms.fade.value = p.fade; s.material.uniforms.fade.value = p.fade; m.material.uniforms.fade.value = k === i || zc < d.zs ? p.fade : 0; if (p.ok) { const br = 1 + Math.sin(t * 1.5 + p.x * 3) * 0.004 + p.lift * 0.02; b.scale.y = p.h * br; } } });
    this.gl.render(this.scene, this.cam);
  }
}
